import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Check, AlertCircle, Loader2, Pause, Play, BookCheck, BookOpen } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import type { QuranProgressRow, QuranReadingPlanRow, QuranSource, QuranSurah } from '@/lib/supabase';
import {
  fetchBasmalaPronunciation,
  fetchQuranSources,
  fetchSurahList,
  fetchTranslations,
  fetchVerses,
} from '@/lib/quranService';
import { quranDbLanguageCode } from '@/lib/quranLanguages';
import {
  buildSummary,
  isoWeekdayOf,
  planLocalDate,
  quranRpcErrorKey,
  recordQuranProgress,
  refetchPlan,
  type QuranRpcResponse,
} from '@/lib/quranPlanService';

const WINDOW_SIZE = 3;

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; messageKey: TranslationKey }
  | {
      status: 'ready';
      surah: QuranSurah;
      startAyah: number;
      verses: { ayah: number; arabic: string; pronunciation: string | null }[];
      translations: { ayah: number; text: string }[];
      basmalaTranslation: string | null;
      basmalaPronunciation: string | null;
      source: QuranSource | null;
    };

type Props = {
  plan: QuranReadingPlanRow;
  progressRows: QuranProgressRow[];
  onClose: () => void;
  onPlanStateRefreshed: (plan: QuranReadingPlanRow, progress: QuranProgressRow[]) => void;
  onPlanUpdated: (plan: QuranReadingPlanRow) => void;
};

export function QuranPlanReader({
  plan,
  progressRows,
  onClose,
  onPlanStateRefreshed,
  onPlanUpdated,
}: Props) {
  const { t, lang } = useI18n();

  const [surahList, setSurahList] = useState<QuranSurah[] | null>(null);
  const [sources, setSources] = useState<QuranSource[] | null>(null);
  const [listError, setListError] = useState(false);

  const [viewSurah, setViewSurah] = useState<number | null>(null);
  const [viewStart, setViewStart] = useState<number | null>(null);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });

  const [showArabic, setShowArabic] = useState(true);
  const [showPronunciation, setShowPronunciation] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);

  // Local mirror of the plan row: the parent keeps the originally opened row,
  // so status/revision changes must be tracked locally to stay consistent.
  const [planState, setPlanState] = useState<QuranReadingPlanRow>(plan);
  const [progressState, setProgressState] = useState<QuranProgressRow[]>(progressRows);
  const [initDone, setInitDone] = useState(false);
  const [initError, setInitError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; messageKey: TranslationKey } | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const requestSeq = useRef(0);
  const recoveringRef = useRef(false);
  const userNavigatedRef = useRef(false);
  const initializedPlanRef = useRef<string | null>(null);

  const dbLang = quranDbLanguageCode(lang);
  const translationSource = useMemo(
    () => sources?.find((s) => s.language_code === dbLang && s.source_id !== 'ortak') ?? null,
    [sources, dbLang]
  );
  const translationDirection = translationSource?.direction === 'RTL' ? 'rtl' : 'ltr';
  const translationAvailable =
    dbLang !== 'ar' &&
    (sources === null || (!!translationSource && (load.status !== 'ready' || load.translations.length > 0)));

  const summary = buildSummary(planState, progressState, planLocalDate(planState.timezone));
  const today = planLocalDate(planState.timezone);

  // Single authoritative next-unread position. Falls back to the plan's
  // configured start (or legacy Al-Fatiha 1) only when no progress exists.
  const pos = summary.position ?? {
    surah: planState.surah_number ?? 1,
    ayah: planState.start_ayah ?? 1,
    round: 1,
  };
  const planSurah = planState.surah_number ?? 1;
  const rangeEnd =
    planState.end_ayah ?? (surahList?.find((s) => s.surah_number === planSurah)?.verse_count ?? null);
  const surahMeta = surahList?.find((s) => s.surah_number === viewSurah) ?? null;
  const verseCount = surahMeta?.verse_count ?? 7;

  // Window upper bound: plan boundaries and the recitable ayah
  const effectiveEnd = useMemo(() => {
    if (planState.plan_type === 'ayah_range' && viewSurah === planSurah && rangeEnd) return rangeEnd;
    if (
      (planState.plan_type === 'recurring_surah' || planState.plan_type === 'surah_repeat') &&
      viewSurah === planSurah &&
      surahMeta
    )
      return surahMeta.verse_count;
    return surahMeta?.verse_count ?? verseCount;
  }, [planState, viewSurah, planSurah, rangeEnd, surahMeta, verseCount]);

  const endAyah = useMemo(
    () => (viewStart != null ? Math.min(viewStart + WINDOW_SIZE - 1, effectiveEnd) : 0),
    [viewStart, effectiveEnd]
  );
  const hasOpeningBasmala = surahMeta?.has_opening_basmala === true && viewSurah !== 1;

  // Recording safety invariant: the authoritative next-unread ayah must sit
  // inside the currently displayed window AND its content must be loaded.
  const authDisplayed =
    viewSurah === pos.surah && viewStart != null && viewStart <= pos.ayah && endAyah >= pos.ayah;
  const contentMatches =
    load.status === 'ready' &&
    load.surah.surah_number === pos.surah &&
    load.verses.some((v) => v.ayah === pos.ayah);
  const nextRecordable = authDisplayed ? pos.ayah : null;

  const canRecordToday =
    planState.status === 'active' &&
    today >= planState.start_date &&
    !(planState.end_date && today > planState.end_date) &&
    !(planState.weekdays && !planState.weekdays.includes(isoWeekdayOf(today))) &&
    // daily_ayah target is a minimum, not a cap: keep reading after it is reached
    (planState.plan_type === 'daily_ayah' || summary.todayRepetitions < 1);

  // Handler-level invariant: identical conditions are re-checked inside
  // handleRecord before any RPC is sent.
  const canRecord =
    !!canRecordToday &&
    initDone &&
    !pending &&
    !refreshing &&
    load.status === 'ready' &&
    authDisplayed &&
    contentMatches;

  // Mount-time authoritative initialization: fetch fresh plan + progress so a
  // reopened reader starts at the persisted next-unread position, never at a
  // stale start anchor or an empty progressRows prop. A failed fetch surfaces
  // a localized error with a retry instead of an indefinite loading state.
  const runInit = useCallback(async () => {
    // One authoritative init cycle per plan opening: a ref guard breaks the
    // loop where an unstable parent callback identity would otherwise re-run
    // this effect after every parent re-render.
    if (initializedPlanRef.current === plan.id) return;
    initializedPlanRef.current = plan.id;
    setRefreshing(true);
    setInitError(false);
    try {
      const fresh = await refetchPlan(plan.id);
      if (fresh) {
        setPlanState(fresh.plan);
        setProgressState(fresh.progress);
        onPlanStateRefreshed(fresh.plan, fresh.progress);
      } else {
        setInitError(true);
      }
    } finally {
      setRefreshing(false);
      setInitDone(true);
    }
  }, [plan.id, onPlanStateRefreshed]);

  // Deliberate retry (user action) may reset the guard and re-run init.
  useEffect(() => {
    runInit();
  }, [runInit]);

  // Quran metadata (surah list + translation sources) for the reader.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [surahs, srcs] = await Promise.all([fetchSurahList(), fetchQuranSources()]);
        if (cancelled) return;
        setSurahList(surahs);
        setSources(srcs);
      } catch {
        if (!cancelled) setListError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Lock background scroll while the reader overlay is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (viewSurah == null || viewStart == null) return;
    const seq = ++requestSeq.current;
    const ayahs: number[] = [];
    for (let a = viewStart; a <= endAyah; a++) ayahs.push(a);
    const includeBasmala = hasOpeningBasmala && viewStart === 1;

    setLoad({ status: 'loading' });

    (async () => {
      try {
        const [verseMap, translationMap, basmalaPron] = await Promise.all([
          fetchVerses(viewSurah, ayahs),
          dbLang && dbLang !== 'ar' && translationSource
            ? fetchTranslations(viewSurah, dbLang, includeBasmala ? [0, ...ayahs] : ayahs)
            : Promise.resolve(new Map<number, string>()),
          includeBasmala ? fetchBasmalaPronunciation(viewSurah) : Promise.resolve(null),
        ]);
        if (seq !== requestSeq.current) return;
        if (verseMap.size === 0) {
          setLoad({ status: 'error', messageKey: 'quran.loadError' });
          return;
        }
        setLoad({
          status: 'ready',
          surah: surahMeta!,
          startAyah: viewStart,
          verses: ayahs.flatMap((a): { ayah: number; arabic: string; pronunciation: string | null }[] => {
            const v = verseMap.get(a);
            return v ? [{ ayah: a, arabic: v.arabic_text, pronunciation: v.pronunciation ?? null }] : [];
          }),
          translations: ayahs
            .filter((a) => translationMap.has(a))
            .map((a) => ({ ayah: a, text: translationMap.get(a)! })),
          basmalaTranslation: includeBasmala ? (translationMap.get(0) ?? null) : null,
          basmalaPronunciation: includeBasmala ? basmalaPron : null,
          source: translationSource,
        });
      } catch {
        if (seq === requestSeq.current) setLoad({ status: 'error', messageKey: 'quran.loadError' });
      }
    })();
  }, [viewSurah, viewStart, endAyah, hasOpeningBasmala, dbLang, translationSource, surahMeta, retryToken]);

  const goPrev = () => {
    userNavigatedRef.current = true;
    setViewStart((s) => (s != null && s > 1 ? s - 1 : s));
  };
  const goNext = () => {
    userNavigatedRef.current = true;
    setViewStart((s) => (s != null && s < effectiveEnd ? s + 1 : s));
  };

  const jumpToAuthoritative = () => {
    userNavigatedRef.current = false;
    setViewSurah(pos.surah);
    setViewStart(pos.ayah);
  };

  const refreshAuthoritative = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setRefreshing(true);
    try {
      const fresh = await refetchPlan(planState.id);
      if (fresh) {
        setPlanState(fresh.plan);
        setProgressState(fresh.progress);
        onPlanStateRefreshed(fresh.plan, fresh.progress);
      }
    } finally {
      recoveringRef.current = false;
      setRefreshing(false);
    }
  }, [planState.id, onPlanStateRefreshed]);

  const applyResponse = useCallback(
    (resp: QuranRpcResponse) => {
      // The server is authoritative: adopt next_surah/next_ayah immediately so
      // the displayed window follows the recorded position, then reconcile
      // with a full authoritative refresh.
      if (resp.next_surah != null && resp.next_ayah != null) {
        userNavigatedRef.current = false;
        setViewSurah(resp.next_surah);
        setViewStart(resp.next_ayah);
      }
      setPlanState((p) => ({
        ...p,
        revision: resp.revision,
        status: (resp.status as QuranReadingPlanRow['status']) ?? p.status,
      }));
      onPlanUpdated({
        ...planState,
        revision: resp.revision,
        status: (resp.status as QuranReadingPlanRow['status']) ?? planState.status,
      });
      refreshAuthoritative();
    },
    [planState, onPlanUpdated, refreshAuthoritative]
  );

  const handleError = useCallback(
    async (code: string) => {
      const recoverable =
        code === 'STALE_REVISION' ||
        code === 'UNEXPECTED_AYAH' ||
        code === 'DAILY_TARGET_COMPLETED' ||
        code === 'PLAN_COMPLETED';
      if (recoverable) await refreshAuthoritative();
      setFeedback({ kind: 'error', messageKey: quranRpcErrorKey(code) });
    },
    [refreshAuthoritative]
  );

  const handleRecord = useCallback(
    async (action: 'read_ayah' | 'manual_surah') => {
      // Recording safety invariant enforced at handler level: identical
      // conditions to the button's disabled state are re-checked here.
      if (pending || refreshing || !initDone) return;
      if (action === 'read_ayah') {
        if (!canRecord) return;
        if (viewSurah !== pos.surah || viewStart == null || pos.ayah < viewStart || pos.ayah > endAyah)
          return;
      }
      if (action === 'manual_surah' && !canRecordToday) return;
      setPending(true);
      setFeedback(null);
      const outcome = await recordQuranProgress(
        planState.id,
        planState.revision,
        action,
        action === 'read_ayah' ? pos.surah : undefined,
        action === 'read_ayah' ? pos.ayah : undefined
      );
      setPending(false);
      if (!outcome.ok) {
        await handleError(outcome.code);
        return;
      }
      applyResponse(outcome.data);
      setFeedback({ kind: 'success', messageKey: 'quranPlans.recorded' });
    },
    [
      pending,
      refreshing,
      initDone,
      canRecord,
      canRecordToday,
      viewSurah,
      viewStart,
      endAyah,
      pos.surah,
      pos.ayah,
      planState.id,
      planState.revision,
      handleError,
      applyResponse,
    ]
  );

  const handlePauseResume = useCallback(
    async (action: 'pause' | 'resume') => {
      if (pending || refreshing || !initDone) return;
      setPending(true);
      const outcome = await recordQuranProgress(planState.id, planState.revision, action);
      setPending(false);
      if (!outcome.ok) {
        await handleError(outcome.code);
        return;
      }
      applyResponse(outcome.data);
    },
    [pending, refreshing, initDone, planState.id, planState.revision, handleError, applyResponse]
  );

  // Initial position: once authoritative initialization and the surah list
  // are ready, open at the persisted next-unread position (never at a stale
  // start anchor). Validate against metadata; never render an invalid
  // position.
  useEffect(() => {
    if (initDone && surahList && viewSurah == null) {
      const meta = surahList.find((s) => s.surah_number === pos.surah);
      const maxAyah = meta?.verse_count ?? 0;
      if (!meta || pos.ayah < 1 || pos.ayah > maxAyah) {
        setListError(true);
        return;
      }
      userNavigatedRef.current = false;
      setViewSurah(pos.surah);
      setViewStart(pos.ayah);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initDone, surahList]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const progressLabel =
    planState.plan_type === 'khatm'
      ? `${summary.totalAyahs.toLocaleString()} / 6,236`
      : planState.plan_type === 'surah_repeat'
        ? `${summary.totalRepetitions} / ${planState.target_count}`
        : planState.plan_type === 'daily_ayah'
          ? `${summary.todayAyahs} / ${planState.daily_ayah_target}`
          : `${summary.totalRepetitions} ×`;

  const toggleArabic = () => {
    if (showArabic && !showPronunciation && !(showTranslation && translationAvailable)) return;
    setShowArabic((v) => !v);
  };
  const togglePronunciation = () => {
    if (showPronunciation && !showArabic && !(showTranslation && translationAvailable)) return;
    setShowPronunciation((v) => !v);
  };
  const toggleTranslation = () => {
    if (showTranslation && !showArabic && !showPronunciation) return;
    setShowTranslation((v) => !v);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-natural-background">
      <div className="max-w-md mx-auto px-4 pt-6 pb-24 space-y-4 animate-fade-in">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-emerald-900/60 flex items-center justify-center text-midnight-300 hover:text-gold-400 transition-colors border border-emerald-800/40"
            aria-label={t('common.back')}
          >
            <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-display font-bold text-gold-100 truncate">{planState.plan_name}</h1>
            <p className="text-xs text-midnight-400">{progressLabel}</p>
          </div>
        </div>

        {listError && (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="w-8 h-8 text-red-700" />
            <p className="text-sm text-midnight-300">{t('quran.loadError')}</p>
            <button
              onClick={() => {
                setListError(false);
                setViewSurah(null);
                setViewStart(null);
                setInitDone(false);
                initializedPlanRef.current = null;
                runInit();
              }}
              className="btn-primary px-6"
            >
              {t('home.retry')}
            </button>
          </div>
        )}

        {!listError && (
          <>
            {initError && (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <AlertCircle className="w-8 h-8 text-red-700" />
                <p className="text-sm text-midnight-300">{t('quran.loadError')}</p>
                <button
                  onClick={() => {
                    setInitDone(false);
                    initializedPlanRef.current = null;
                    runInit();
                  }}
                  className="btn-primary px-6"
                >
                  {t('home.retry')}
                </button>
              </div>
            )}

            {!initError && (
              <>
            {surahList && viewSurah != null && (
              <div className="glass-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-midnight-400">
                      {t('quran.surah')} {viewSurah}
                      {surahMeta ? ` — ${surahMeta.name_latin}` : ''}
                    </p>
                    <p className="text-sm font-medium text-natural-ink">
                      {t('quran.ayah')} {viewStart ?? '—'}
                      {endAyah > (viewStart ?? 0) ? `–${endAyah}` : ''} / {verseCount}
                    </p>
                  </div>
                  {planState.status !== 'completed' && (
                    <button
                      onClick={() => handlePauseResume(planState.status === 'paused' ? 'resume' : 'pause')}
                      disabled={pending || refreshing}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-900/60 border border-natural-border/60 px-3 py-2 text-xs font-medium text-natural-ink disabled:opacity-40"
                    >
                      {planState.status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      {planState.status === 'paused' ? t('quranPlans.resume') : t('quranPlans.pause')}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <PlanSectionToggle active={showArabic} onClick={toggleArabic} disabled={showArabic && !showPronunciation && !(showTranslation && translationAvailable)} label={t('quran.sectionArabic')} />
              <PlanSectionToggle active={showPronunciation} onClick={togglePronunciation} disabled={showPronunciation && !showArabic && !(showTranslation && translationAvailable)} label={t('quran.sectionPronunciation')} />
              <PlanSectionToggle active={showTranslation} onClick={toggleTranslation} disabled={showTranslation && !showArabic && !showPronunciation} label={t('quran.sectionTranslation')} />
            </div>

            {load.status === 'loading' && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-gold-400 animate-spin" />
              </div>
            )}

            {load.status === 'error' && (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <AlertCircle className="w-8 h-8 text-red-700" />
                <p className="text-sm text-midnight-300">{t(load.messageKey)}</p>
                <button
                  onClick={() => setRetryToken((n) => n + 1)}
                  className="btn-primary px-6"
                >
                  {t('home.retry')}
                </button>
              </div>
            )}

            {load.status === 'ready' && (
              <>
                {showArabic && (
                  <section className="glass-card p-4 space-y-4">
                    <h2 className="text-[11px] uppercase tracking-widest font-medium text-natural-teal">
                      {t('quran.sectionArabic')}
                    </h2>
                    {load.verses.map((v) => (
                      <div key={`ar-${v.ayah}`} className="space-y-1">
                        <p className={`text-[10px] font-medium uppercase tracking-widest ${nextRecordable === v.ayah ? 'text-gold-400' : 'text-midnight-500'}`}>
                          {t('quran.ayah')} {v.ayah}
                          {nextRecordable === v.ayah ? ` · ${t('quranPlans.nextRecordable')}` : ''}
                        </p>
                        <p dir="rtl" lang="ar" className="whitespace-pre-wrap text-right text-xl leading-loose text-natural-ink font-arabic">
                          {v.arabic}
                        </p>
                      </div>
                    ))}
                  </section>
                )}

                {showPronunciation && (
                  <section className="glass-card p-4 space-y-4">
                    <h2 className="text-[11px] uppercase tracking-widest font-medium text-natural-teal">
                      {t('quran.sectionPronunciation')}
                    </h2>
                    {load.basmalaPronunciation && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                          {t('quran.openingBasmala')}
                        </p>
                        <p dir="ltr" className="whitespace-pre-wrap text-left text-sm italic leading-relaxed text-midnight-200">
                          {load.basmalaPronunciation}
                        </p>
                      </div>
                    )}
                    {load.verses.map((v) => (
                      <div key={`pr-${v.ayah}`} className="space-y-1">
                        <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                          {t('quran.ayah')} {v.ayah}
                        </p>
                        <p dir="ltr" className="whitespace-pre-wrap text-left text-sm italic leading-relaxed text-midnight-200">
                          {v.pronunciation ?? '—'}
                        </p>
                      </div>
                    ))}
                  </section>
                )}

                {showTranslation && (
                  <section className="glass-card p-4 space-y-4">
                    <h2 className="text-[11px] uppercase tracking-widest font-medium text-natural-teal">
                      {t('quran.sectionTranslation')}
                    </h2>
                    {dbLang === 'ar' || !translationSource || load.translations.length === 0 ? (
                      <p className="text-sm text-midnight-400">{t('quran.translationUnavailable')}</p>
                    ) : (
                      <>
                        {load.basmalaTranslation && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                              {t('quran.openingBasmala')}
                            </p>
                            <p dir={translationDirection} className="whitespace-pre-wrap text-sm leading-relaxed text-midnight-200" style={{ textAlign: translationDirection === 'rtl' ? 'right' : 'left' }}>
                              {load.basmalaTranslation}
                            </p>
                          </div>
                        )}
                        {load.translations.map((tr) => (
                          <div key={`tr-${tr.ayah}`} className="space-y-1">
                            <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                              {t('quran.ayah')} {tr.ayah}
                            </p>
                            <p dir={translationDirection} className="whitespace-pre-wrap text-sm leading-relaxed text-midnight-200" style={{ textAlign: translationDirection === 'rtl' ? 'right' : 'left' }}>
                              {tr.text}
                            </p>
                          </div>
                        ))}
                      </>
                    )}
                  </section>
                )}

                <p className="px-1 text-[11px] leading-relaxed text-midnight-500">
                  {t('library.sources')}: {load.source?.language_name}
                  {load.source?.author ? ` — ${load.source.author}` : ''}
                </p>

                {/* Explicit record actions — nothing records automatically */}
                <div className="space-y-2">
                  {planState.status === 'active' && canRecordToday && nextRecordable != null && (
                    <button
                      onClick={() => handleRecord('read_ayah')}
                      disabled={!canRecord}
                      className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {pending || refreshing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      {t('quranPlans.ayahRead')} {nextRecordable}
                    </button>
                  )}
                  {(planState.plan_type === 'recurring_surah' || planState.plan_type === 'surah_repeat') &&
                    planState.status === 'active' &&
                    canRecordToday && (
                    <button
                      onClick={() => handleRecord('manual_surah')}
                      disabled={!canRecord}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-900/60 border border-gold-400/30 py-3 text-sm font-medium text-gold-200 hover:bg-emerald-800/60 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <BookCheck className="w-4 h-4" />
                      {t('quranPlans.manualSurah')}
                    </button>
                  )}
                  {!canRecordToday && planState.status === 'active' && (
                    <p className="text-center text-xs text-midnight-400 py-2">{t('quranPlans.notRecordableNow')}</p>
                  )}
                </div>
              </>
            )}

            {/* Window navigation */}
            <div className="flex items-center gap-3 pt-2">
              <NavBtn onClick={goPrev} disabled={viewStart == null || viewStart <= 1} label={t('quran.previous')} icon={<ChevronLeft className="w-4 h-4" />} />
              <span className="flex-1 text-center text-sm font-medium text-natural-ink tabular-nums">
                {viewStart === endAyah ? `${viewStart}` : `${viewStart}–${endAyah}`} / {verseCount}
              </span>
              <NavBtn onClick={goNext} disabled={viewStart == null || viewStart >= effectiveEnd} label={t('quran.next')} icon={<ChevronRight className="w-4 h-4" />} />
            </div>

            {/* Read-only browsing away from the authoritative position: offer a
                way back to the next unread ayah */}
            {surahList && viewSurah != null && !authDisplayed && canRecordToday && (
              <button
                onClick={jumpToAuthoritative}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-900/60 border border-natural-border/60 py-2.5 text-xs font-medium text-natural-ink active:scale-95 transition-transform"
              >
                <BookOpen className="w-4 h-4" />
                {t('quranPlans.continueReading')}
              </button>
            )}

            {feedback && (
              <div
                className={`flex items-center gap-2 px-4 py-3 rounded-xl ${
                  feedback.kind === 'success'
                    ? 'bg-emerald2-500/10 border border-emerald2-500/30'
                    : 'bg-red-50 border border-red-200'
                }`}
                role="status"
              >
                {feedback.kind === 'success' ? (
                  <Check className="w-4 h-4 text-emerald2-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                )}
                <p className="text-xs text-midnight-200">{t(feedback.messageKey)}</p>
              </div>
            )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PlanSectionToggle({ active, onClick, disabled, label }: { active: boolean; onClick: () => void; disabled: boolean; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
      className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? 'bg-natural-teal text-natural-ivory border-natural-teal'
          : 'bg-emerald-900/60 text-midnight-300 border-natural-border/60'
      }`}
    >
      {label}
    </button>
  );
}

function NavBtn({ onClick, disabled, label, icon }: { onClick: () => void; disabled: boolean; label: string; icon: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1 rounded-xl bg-emerald-900/60 border border-natural-border/60 px-4 py-2.5 text-sm font-medium text-natural-ink hover:bg-emerald-800/60 transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
    >
      {icon}
      {label}
    </button>
  );
}
