import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Copy, Share2, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import type { QuranSource, QuranSurah } from '@/lib/supabase';
import {
  fetchBasmalaPronunciation,
  fetchQuranSources,
  fetchSurahList,
  fetchTranslations,
  fetchVerses,
} from '@/lib/quranService';
import { quranDbLanguageCode } from '@/lib/quranLanguages';
import { getQuranReaderSession, updateQuranReaderSession } from '@/lib/quranReaderSession';

type QuranReaderProps = {
  onBack: () => void;
};

type WindowState = {
  surah: QuranSurah;
  startAyah: number;
};

type WindowContent = {
  verses: { ayah: number; arabic: string; pronunciation: string | null }[];
  translations: { ayah: number; text: string }[];
  basmalaTranslation: string | null;
  basmalaPronunciation: string | null;
  source: QuranSource | null;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; messageKey: TranslationKey }
  | { status: 'ready'; content: WindowContent };

const WINDOW_SIZE = 3;

export function QuranReader({ onBack }: QuranReaderProps) {
  const { t, lang } = useI18n();

  const [surahList, setSurahList] = useState<QuranSurah[] | null>(null);
  const [sources, setSources] = useState<QuranSource[] | null>(null);
  const [listError, setListError] = useState(false);

  const [window_, setWindow_] = useState<WindowState | null>(null);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });

  const [showArabic, setShowArabic] = useState(() => getQuranReaderSession().showArabic);
  const [showPronunciation, setShowPronunciation] = useState(() => getQuranReaderSession().showPronunciation);
  const [showTranslation, setShowTranslation] = useState(() => getQuranReaderSession().showTranslation);

  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; messageKey: TranslationKey } | null>(
    null
  );

  const requestSeq = useRef(0);
  const initialSessionRef = useRef(getQuranReaderSession());

  const dbLang = quranDbLanguageCode(lang);
  const arabicSource = useMemo(
    () => sources?.find((s) => s.language_code === 'ar') ?? null,
    [sources]
  );
  const translationSource = useMemo(
    () => sources?.find((s) => s.language_code === dbLang && s.source_id !== 'ortak') ?? null,
    [sources, dbLang]
  );
  const translationDirection = translationSource?.direction === 'RTL' ? 'rtl' : 'ltr';
  const translationAvailable =
    dbLang !== 'ar' &&
    (sources === null ||
      (!!translationSource && (load.status !== 'ready' || load.content.translations.length > 0)));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [surahs, srcs] = await Promise.all([fetchSurahList(), fetchQuranSources()]);
        if (cancelled) return;
        setSurahList(surahs);
        setSources(srcs);
        const saved = initialSessionRef.current;
        const restored =
          saved.surahNumber != null && saved.startAyah != null
            ? surahs.find((s) => s.surah_number === saved.surahNumber)
            : undefined;
        if (restored) {
          setWindow_({
            surah: restored,
            startAyah: Math.min(Math.max(1, saved.startAyah!), restored.verse_count),
          });
        } else {
          const first = surahs[0];
          if (first) setWindow_({ surah: first, startAyah: 1 });
          else setListError(true);
        }
      } catch {
        if (!cancelled) setListError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const surahNumber = window_?.surah.surah_number ?? null;
  const startAyah = window_?.startAyah ?? null;
  const verseCount = window_?.surah.verse_count ?? 0;
  const endAyah = window_ ? Math.min(startAyah! + WINDOW_SIZE - 1, verseCount) : 0;
  const hasOpeningBasmala = window_?.surah.has_opening_basmala === true && surahNumber !== 1;

  useEffect(() => {
    if (surahNumber == null || startAyah == null) return;
    const seq = ++requestSeq.current;
    const ayahs: number[] = [];
    for (let a = startAyah; a <= endAyah; a++) ayahs.push(a);
    const includeBasmala = hasOpeningBasmala && startAyah === 1;

    setLoad({ status: 'loading' });

    (async () => {
      try {
        const [verseMap, translationMap, basmalaPron] = await Promise.all([
          fetchVerses(surahNumber, ayahs),
          dbLang && dbLang !== 'ar' && translationSource
            ? fetchTranslations(surahNumber, dbLang, includeBasmala ? [0, ...ayahs] : ayahs)
            : Promise.resolve(new Map<number, string>()),
          includeBasmala ? fetchBasmalaPronunciation(surahNumber) : Promise.resolve(null),
        ]);
        if (seq !== requestSeq.current) return;

        const content: WindowContent = {
          verses: ayahs.flatMap((a): { ayah: number; arabic: string; pronunciation: string | null }[] => {
            const v = verseMap.get(a);
            return v ? [{ ayah: a, arabic: v.arabic_text, pronunciation: v.pronunciation ?? null }] : [];
          }),
          translations: ayahs
            .filter((a) => translationMap.has(a))
            .map((a) => ({ ayah: a, text: translationMap.get(a)! })),
          basmalaTranslation: includeBasmala ? (translationMap.get(0) ?? null) : null,
          basmalaPronunciation: includeBasmala ? basmalaPron : null,
          source: translationSource ?? arabicSource,
        };
        setLoad({ status: 'ready', content });
      } catch {
        if (seq === requestSeq.current) setLoad({ status: 'error', messageKey: 'quran.loadError' });
      }
    })();
  }, [surahNumber, startAyah, endAyah, hasOpeningBasmala, dbLang, translationSource, arabicSource]);

  const goPrev = useCallback(() => {
    setWindow_((w) => (w && w.startAyah > 1 ? { ...w, startAyah: w.startAyah - 1 } : w));
  }, []);

  const goNext = useCallback(() => {
    setWindow_((w) =>
      w && w.startAyah < w.surah.verse_count ? { ...w, startAyah: w.startAyah + 1 } : w
    );
  }, []);

  const selectSurah = useCallback(
    (num: number) => {
      const surah = surahList?.find((s) => s.surah_number === num);
      if (surah) setWindow_({ surah, startAyah: 1 });
    },
    [surahList]
  );

  const selectStartAyah = useCallback((ayah: number) => {
    setWindow_((w) => (w ? { ...w, startAyah: Math.min(Math.max(1, ayah), w.surah.verse_count) } : w));
  }, []);

  useEffect(() => {
    updateQuranReaderSession({ showArabic, showPronunciation, showTranslation });
  }, [showArabic, showPronunciation, showTranslation]);

  useEffect(() => {
    if (surahNumber != null && startAyah != null) {
      updateQuranReaderSession({ surahNumber, startAyah });
    }
  }, [surahNumber, startAyah]);

  useEffect(() => {
    if (!showArabic && !showPronunciation && !translationAvailable) {
      setShowArabic(true);
    }
  }, [showArabic, showPronunciation, translationAvailable]);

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

  const buildCopyText = useCallback(() => {
    if (load.status !== 'ready' || !window_) return null;
    const { startAyah: start, surah: s } = window_;
    const parts: string[] = [];

    if (showArabic) {
      const verse = load.content.verses.find((v) => v.ayah === start);
      if (verse) parts.push(verse.arabic);
    }
    if (showPronunciation) {
      const verse = load.content.verses.find((v) => v.ayah === start);
      const pron = verse?.pronunciation || (start === 1 ? load.content.basmalaPronunciation : null);
      if (pron) parts.push(pron);
    }
    if (showTranslation) {
      const tr = load.content.translations.find((tr) => tr.ayah === start);
      const text = tr?.text || (start === 1 ? load.content.basmalaTranslation : null);
      if (text) parts.push(text);
    }
    if (parts.length === 0) return null;

    const attribution: string[] = [
      `${t('quran.surah')} ${s.surah_number} — ${s.name_latin} (${s.name_ar}), ${t('quran.ayah')} ${start}`,
    ];
    const src = load.content.source;
    if (src) {
      const bits = [src.language_name, src.author].filter(Boolean).join(' — ');
      if (bits) attribution.push(bits);
      if (src.license) attribution.push(src.license);
    }
    return `${parts.join('\n\n')}\n\n${attribution.join('\n')}`;
  }, [load, window_, showArabic, showPronunciation, showTranslation, t]);

  const doCopy = useCallback(async () => {
    const text = buildCopyText();
    if (!text) {
      setFeedback({ kind: 'error', messageKey: 'quran.copyError' });
      return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setFeedback({ kind: 'success', messageKey: 'quran.copySuccess' });
        return;
      }
      throw new Error('no clipboard api');
    } catch {
      try {
        fallbackCopy(text);
        setFeedback({ kind: 'success', messageKey: 'quran.copySuccess' });
      } catch {
        setFeedback({ kind: 'error', messageKey: 'quran.copyError' });
      }
    }
  }, [buildCopyText]);

  const doShare = useCallback(async () => {
    const text = buildCopyText();
    if (!text) {
      setFeedback({ kind: 'error', messageKey: 'quran.shareError' });
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: 'wird', text });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      fallbackCopy(text);
      setFeedback({ kind: 'success', messageKey: 'quran.copySuccess' });
    } catch {
      setFeedback({ kind: 'error', messageKey: 'quran.shareError' });
    }
  }, [buildCopyText]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (listError) {
    return (
      <div className="px-4 pt-6 pb-24 space-y-4 animate-fade-in">
        <Header onBack={onBack} title={t('quran.title')} />
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <AlertCircle className="w-8 h-8 text-red-700" />
          <p className="text-sm text-midnight-300">{t('quran.loadError')}</p>
        </div>
      </div>
    );
  }

  if (!surahList || !window_) {
    return (
      <div className="px-4 pt-6 pb-24 space-y-4 animate-fade-in">
        <Header onBack={onBack} title={t('quran.title')} />
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="w-8 h-8 border-2 border-gold-400/30 border-t-gold-400 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6 pb-24 space-y-4 animate-fade-in">
      <Header onBack={onBack} title={t('quran.title')} />

      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <label htmlFor="quran-surah-select" className="text-xs font-medium text-natural-secondary w-16 shrink-0">
            {t('quran.surah')}
          </label>
          <select
            id="quran-surah-select"
            value={surahNumber!}
            onChange={(e) => selectSurah(Number(e.target.value))}
            className="flex-1 min-w-0 rounded-xl bg-emerald-900/60 border border-natural-border/60 px-3 py-2.5 text-sm text-natural-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            {surahList.map((s) => (
              <option key={s.surah_number} value={s.surah_number}>
                {s.surah_number}. {s.name_latin} — {s.name_ar}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="quran-ayah-select" className="text-xs font-medium text-natural-secondary w-16 shrink-0">
            {t('quran.ayah')}
          </label>
          <select
            id="quran-ayah-select"
            value={startAyah!}
            onChange={(e) => selectStartAyah(Number(e.target.value))}
            className="flex-1 min-w-0 rounded-xl bg-emerald-900/60 border border-natural-border/60 px-3 py-2.5 text-sm text-natural-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            {Array.from({ length: verseCount }, (_, i) => i + 1).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <SectionToggle
          active={showArabic}
          onClick={toggleArabic}
          disabled={showArabic && !showPronunciation && !(showTranslation && translationAvailable)}
          label={t('quran.sectionArabic')}
        />
        <SectionToggle
          active={showPronunciation}
          onClick={togglePronunciation}
          disabled={showPronunciation && !showArabic && !(showTranslation && translationAvailable)}
          label={t('quran.sectionPronunciation')}
        />
        <SectionToggle
          active={showTranslation}
          onClick={toggleTranslation}
          disabled={showTranslation && !showArabic && !showPronunciation}
          label={t('quran.sectionTranslation')}
        />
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
        </div>
      )}

      {load.status === 'ready' && (
        <>
          {showArabic && (
            <section className="glass-card p-4 space-y-4">
              <h2 className="text-[11px] uppercase tracking-widest font-medium text-natural-teal">
                {t('quran.sectionArabic')}
              </h2>
              {load.content.verses.map((v) => (
                <div key={`ar-${v.ayah}`} className="space-y-1">
                  <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                    {t('quran.ayah')} {v.ayah}
                  </p>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="whitespace-pre-wrap text-right text-xl leading-loose text-natural-ink font-arabic"
                  >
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
              {load.content.basmalaPronunciation && (
                <div className="space-y-1">
                  <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                    {t('quran.openingBasmala')}
                  </p>
                  <p dir="ltr" className="whitespace-pre-wrap text-left text-sm italic leading-relaxed text-midnight-200">
                    {load.content.basmalaPronunciation}
                  </p>
                </div>
              )}
              {load.content.verses.map((v) => (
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
              {dbLang === 'ar' || !translationSource || load.content.translations.length === 0 ? (
                <p className="text-sm text-midnight-400">{t('quran.translationUnavailable')}</p>
              ) : (
                <>
                  {load.content.basmalaTranslation && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                        {t('quran.openingBasmala')}
                      </p>
                      <p
                        dir={translationDirection}
                        className="whitespace-pre-wrap text-sm leading-relaxed text-midnight-200"
                        style={{ textAlign: translationDirection === 'rtl' ? 'right' : 'left' }}
                      >
                        {load.content.basmalaTranslation}
                      </p>
                    </div>
                  )}
                  {load.content.translations.map((tr) => (
                    <div key={`tr-${tr.ayah}`} className="space-y-1">
                      <p className="text-[10px] font-medium uppercase tracking-widest text-midnight-500">
                        {t('quran.ayah')} {tr.ayah}
                      </p>
                      <p
                        dir={translationDirection}
                        className="whitespace-pre-wrap text-sm leading-relaxed text-midnight-200"
                        style={{ textAlign: translationDirection === 'rtl' ? 'right' : 'left' }}
                      >
                        {tr.text}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </section>
          )}

          {load.content.source && (
            <p className="px-1 text-[11px] leading-relaxed text-midnight-500">
              {t('library.sources')}: {load.content.source.language_name}
              {load.content.source.author ? ` — ${load.content.source.author}` : ''}
              {load.content.source.license ? ` · ${load.content.source.license}` : ''}
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={doCopy}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-900/60 border border-gold-400/30 py-3 text-sm font-medium text-gold-200 hover:bg-emerald-800/60 transition-all active:scale-95"
            >
              <Copy className="w-4 h-4" />
              {t('quran.copy')}
            </button>
            <button
              onClick={doShare}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-900/60 border border-gold-400/30 py-3 text-sm font-medium text-gold-200 hover:bg-emerald-800/60 transition-all active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              {t('quran.share')}
            </button>
          </div>
          <p className="px-1 text-[11px] text-midnight-500">
            {t('quran.copyRefersTo')} {startAyah!}
          </p>
        </>
      )}

      <div className="flex items-center gap-3 pt-2">
        <NavButton
          onClick={goPrev}
          disabled={startAyah! <= 1}
          label={t('quran.previous')}
          icon={<ChevronLeft className="w-4 h-4" />}
        />
        <span className="flex-1 text-center text-sm font-medium text-natural-ink tabular-nums">
          {startAyah === endAyah ? `${startAyah}` : `${startAyah}–${endAyah}`}
          {' / '}
          {verseCount}
        </span>
        <NavButton
          onClick={goNext}
          disabled={startAyah! >= verseCount}
          label={t('quran.next')}
          icon={<ChevronRight className="w-4 h-4" />}
        />
      </div>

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
    </div>
  );
}

function Header({ onBack, title }: { onBack: () => void; title: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={onBack}
        className="w-10 h-10 rounded-full bg-emerald-900/60 flex items-center justify-center text-midnight-300 hover:text-gold-400 transition-colors border border-emerald-800/40"
        aria-label={t('common.back')}
      >
        <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
      </button>
      <h1 className="text-2xl font-display font-bold text-gold-100">{title}</h1>
    </div>
  );
}

function SectionToggle({
  active,
  onClick,
  disabled,
  label,
}: {
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  label: string;
}) {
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

function NavButton({
  onClick,
  disabled,
  label,
  icon,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  icon: ReactNode;
}) {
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

function fallbackCopy(text: string) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(ta);
  if (!ok) throw new Error('copy failed');
}
