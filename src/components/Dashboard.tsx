import { useCallback, useEffect, useRef, useState } from 'react';
import { Sun, Moon, ChevronRight, Calendar, Sparkles, TrendingUp, Settings as SettingsIcon, BookOpen, Library as LibraryIcon, Clock, CircleDot, Compass, AlertCircle, RefreshCw, ChevronDown } from 'lucide-react';
import { IslamicDayInfo } from './IslamicDayInfo';
import { supabase } from '@/lib/supabase';
import type { ReadingPlan, PlanDetailWithProgress, UserDailyProgress } from '@/lib/supabase';
import { DhikrCounter } from './DhikrCounter';
import { PrayerTimesSummary } from './PrayerTimesSummary';
import { AuthModal } from './AuthModal';
import { useAuth, isAuthenticated } from '@/lib/auth';
import { localeTag, useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import { buildPlanViews, fetchQuranPlans, type QuranPlanView } from '@/lib/quranPlanService';
import {
  ensureDailyProgress,
  getDayStatus,
  getPlanDayNumber,
  toLocalDateString,
} from '@/lib/planProgress';

type DashboardProps = {
  onNavigate: (page: 'dashboard' | 'plans' | 'library' | 'settings' | 'prayer-times' | 'tasbih' | 'qibla' | 'quran') => void;
};

export function Dashboard({ onNavigate }: DashboardProps) {
  const { t, lang } = useI18n();
  const { authState } = useAuth();
  const [plans, setPlans] = useState<ReadingPlan[]>([]);
  const [activePlan, setActivePlan] = useState<ReadingPlan | null>(null);
  const [planDetails, setPlanDetails] = useState<PlanDetailWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);
  const [expandedDetailId, setExpandedDetailId] = useState<string | null>(null);
  const [counterState, setCounterState] = useState<{
    planDetailId: string;
    prayerName: string;
    prayerMeaning: string;
    arabicText: string | null;
    transliteration: string | null;
    targetCount: number;
    session: 'morning' | 'evening';
    progress: UserDailyProgress;
  } | null>(null);
  const [quranViews, setQuranViews] = useState<QuranPlanView[]>([]);

  const isAuthed = isAuthenticated(authState);
  const loadedDateRef = useRef<string | null>(null);

  const loadPlanDetails = useCallback(async (plan: ReadingPlan) => {
    const today = toLocalDateString(new Date());
    const fetchDetails = () =>
      supabase
        .from('plan_details')
        .select('*, prayers(*), user_daily_progress(*)')
        .eq('plan_id', plan.id)
        .eq('user_daily_progress.date', today)
        .order('sequence_order', { ascending: true });

    let { data, error } = await fetchDetails();

    if (!error && data) {
      const dayNumber = getPlanDayNumber(plan.start_date, today);
      const missing = (data as PlanDetailWithProgress[])
        .filter(
          (pd) =>
            pd.user_daily_progress.length === 0 &&
            getDayStatus(dayNumber, pd.target_days) === 'active'
        )
        .map((pd) => ({ planDetailId: pd.id, dayNumber }));

      if (missing.length > 0) {
        error = await ensureDailyProgress(missing, today);
        if (!error) ({ data, error } = await fetchDetails());
      }
    }

    if (error || !data) {
      setLoadError(true);
      setLoading(false);
      return;
    }

    loadedDateRef.current = today;
    setCounterState(null);
    setPlanDetails(data as PlanDetailWithProgress[]);
    setLoading(false);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { data: planData, error } = await supabase
      .from('reading_plans')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setLoadError(true);
      setLoading(false);
      return;
    }

    if (!planData || planData.length === 0) {
      setPlans([]);
      setLoading(false);
      await loadQuranPlanData();
      return;
    }

    setPlans(planData);
    const active = planData.find((p) => p.is_active) || planData[0];
    setActivePlan(active);
    await Promise.all([loadPlanDetails(active), loadQuranPlanData()]);
  }, [loadPlanDetails]);

  const loadQuranPlanData = useCallback(async () => {
    const result = await fetchQuranPlans();
    if (result) setQuranViews(buildPlanViews(result.plans, result.progress));
  }, []);

  useEffect(() => {
    if (authState.status === 'loading') return;
    if (!isAuthed) {
      loadedDateRef.current = null;
      setPlans([]);
      setActivePlan(null);
      setPlanDetails([]);
      setQuranViews([]);
      setLoading(false);
      setLoadError(false);
      return;
    }
    setLoadError(false);
    loadData();
  }, [authState.status, isAuthed, loadData]);

  useEffect(() => {
    const refreshIfDateChanged = () => {
      const loadedDate = loadedDateRef.current;
      if (loadedDate && loadedDate !== toLocalDateString(new Date())) {
        loadData();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refreshIfDateChanged();
    };
    window.addEventListener('focus', refreshIfDateChanged);
    document.addEventListener('visibilitychange', handleVisibility);
    const timer = window.setInterval(refreshIfDateChanged, 60_000);
    return () => {
      window.removeEventListener('focus', refreshIfDateChanged);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, [loadData]);

  const handlePlanSwitch = async (plan: ReadingPlan) => {
    setActivePlan(plan);
    setLoading(true);
    await loadPlanDetails(plan);
  };

  const handleProgressUpdate = (updated: UserDailyProgress) => {
    setPlanDetails((prev) =>
      prev.map((pd) => ({
        ...pd,
        user_daily_progress: pd.user_daily_progress.map((p) =>
          p.id === updated.id ? updated : p
        ),
      }))
    );
  };

  const today = toLocalDateString(new Date());
  const dayNumber = activePlan ? getPlanDayNumber(activePlan.start_date, today) : 0;
  const statusOf = (pd: PlanDetailWithProgress) => getDayStatus(dayNumber, pd.target_days);
  const isPlanCompleted =
    planDetails.length > 0 && planDetails.every((pd) => statusOf(pd) === 'completed');
  const isPlanNotStarted =
    planDetails.length > 0 && planDetails.every((pd) => statusOf(pd) === 'not_started');

  const currentDetail = selectedDetailId
    ? planDetails.find((pd) => pd.id === selectedDetailId) || null
    : planDetails.find((pd) => {
        if (statusOf(pd) !== 'active') return false;
        const progress = pd.user_daily_progress[0];
        if (!progress) return false;
        return !progress.is_morning_completed || !progress.is_evening_completed;
      }) || null;

  const activeDetails = planDetails.filter((pd) => statusOf(pd) === 'active');

  const dailyRepetitionsTarget = activeDetails.reduce(
    (total, pd) => total + pd.target_count_morning + pd.target_count_evening,
    0
  );

  const dailyRepetitionsDone = activeDetails.reduce((total, pd) => {
    const p = pd.user_daily_progress[0];
    if (!p) return total;
    return (
      total +
      Math.min(p.morning_count_done, pd.target_count_morning) +
      Math.min(p.evening_count_done, pd.target_count_evening)
    );
  }, 0);

  const dailyProgress =
    dailyRepetitionsTarget > 0
      ? Math.min(Math.round((dailyRepetitionsDone / dailyRepetitionsTarget) * 100), 100)
      : 0;

  const locale = localeTag(lang);

  const quranToday = quranViews.filter(
    (v) =>
      v.effectiveStatus === 'active' ||
      v.effectiveStatus === 'dailyDone' ||
      v.effectiveStatus === 'notScheduled'
  );

  const navCards: { key: TranslationKey; icon: typeof BookOpen; page: 'plans' | 'library' | 'prayer-times' | 'tasbih' | 'qibla' | 'quran'; bg: string; iconColor: string }[] = [
    { key: 'nav.myPlans', icon: BookOpen, page: 'plans', bg: 'bg-natural-surface-plans', iconColor: 'text-natural-teal' },
    { key: 'nav.prayerLibrary', icon: LibraryIcon, page: 'library', bg: 'bg-natural-surface-library', iconColor: 'text-natural-teal' },
    { key: 'nav.prayerTimes', icon: Clock, page: 'prayer-times', bg: 'bg-natural-surface-qibla', iconColor: 'text-natural-teal' },
    { key: 'nav.tasbihCounter', icon: CircleDot, page: 'tasbih', bg: 'bg-natural-surface-tasbih', iconColor: 'text-natural-teal' },
    { key: 'nav.qibla', icon: Compass, page: 'qibla', bg: 'bg-natural-surface-quran', iconColor: 'text-natural-teal' },
    { key: 'nav.quran', icon: BookOpen, page: 'quran', bg: 'bg-natural-surface-quran', iconColor: 'text-natural-teal' },
  ];

  if (loading || authState.status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gold-400/30 border-t-gold-400 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-6 pb-24 space-y-5 animate-fade-in">
      {/* Compact header with settings button */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl shadow-sm">
            <img
              src="/wird_logo.png"
              alt="wird"
              className="absolute left-1/2 top-1/2 h-[108px] w-[108px] max-w-none -translate-x-1/2 -translate-y-1/2 object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-midnight-400 uppercase tracking-wider font-medium truncate">
              {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <IslamicDayInfo />
          </div>
        </div>
        <button
          onClick={() => onNavigate('settings')}
          className="w-10 h-10 rounded-full bg-emerald-900/60 flex items-center justify-center text-midnight-300 hover:text-gold-400 transition-colors border border-emerald-800/40 shrink-0"
        >
          <SettingsIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Prayer-time summary (opens Prayer Times screen) */}
      <PrayerTimesSummary onOpen={() => onNavigate('prayer-times')} />

      {/* Quick navigation cards */}
      <div>
        <h2 className="text-sm font-semibold text-natural-secondary mb-3 px-1">{t('home.quickActions')}</h2>
        <div className="grid grid-cols-2 gap-3">
          {navCards.map(({ key, icon: Icon, page, bg, iconColor }) => (
            <button
              key={key}
              onClick={() => onNavigate(page)}
              className={`rounded-2xl border border-natural-border/70 ${bg} p-4 flex flex-col items-start gap-2.5 active:scale-95 transition-transform`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-natural-ivory/80 border border-natural-border/60">
                <Icon className={`h-7 w-7 ${iconColor}`} strokeWidth={1.8} />
              </span>
              <span className="text-sm font-medium text-natural-ink text-start">{t(key)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Daily quote placeholder hidden until real daily content is available */}

      {/* Quran reading plans (today's targets) */}
      {isAuthed && quranToday.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-midnight-200 mb-1 px-1">
            {t('quranPlans.dashboardTitle')}
          </h2>
          {quranToday.map((v) => {
            const dTarget = v.plan.daily_ayah_target ?? 0;
            const dAdd = v.plan.plan_type === 'daily_ayah' ? Math.max(v.summary.todayAyahs - dTarget, 0) : 0;
            const dAchieved =
              v.plan.plan_type === 'daily_ayah' && dTarget > 0 && v.summary.todayAyahs >= dTarget;
            return (
            <div key={v.plan.id} className="glass-card p-4 flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-gold-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-midnight-100 truncate">{v.plan.plan_name}</p>
                <p className="text-xs text-midnight-400">
                  {v.plan.plan_type === 'khatm'
                    ? `${v.summary.totalAyahs.toLocaleString()} / 6,236`
                    : v.plan.plan_type === 'surah_repeat'
                      ? `${v.summary.totalRepetitions} / ${v.plan.target_count}`
                      : v.plan.plan_type === 'daily_ayah'
                        ? `${v.summary.todayAyahs} / ${dTarget}`
                        : `${v.summary.totalRepetitions} ×`}
                </p>
                {dAchieved && (
                  <p className="text-[11px] text-emerald2-300 font-medium">
                    {t('quranPlans.targetAchieved')}
                    {dAdd > 0 ? ` · +${dAdd} ${t('quranPlans.additionalAyahs')}` : ''}
                  </p>
                )}
              </div>
              {v.effectiveStatus !== 'dailyDone' && (
                <button
                  onClick={() => onNavigate('plans')}
                  className="shrink-0 flex items-center gap-1 rounded-lg bg-gold-400/10 border border-gold-400/30 px-3 py-1.5 text-xs font-medium text-gold-200 active:scale-95 transition-transform"
                >
                  {t('quranPlans.continueReading')}
                  <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* Guest state: show sign-in prompt instead of personal plans/progress */}
      {!isAuthed ? (
        <div className="glass-card p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-gold-400/10 flex items-center justify-center mx-auto border border-gold-400/20">
            <BookOpen className="w-8 h-8 text-gold-400" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-gold-100 mb-2">
              {t('auth.guestDashboardTitle')}
            </h2>
            <p className="text-sm text-midnight-400 leading-relaxed">
              {t('auth.guestDashboardDesc')}
            </p>
          </div>
          <button
            onClick={() => setShowAuthModal(true)}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {t('auth.createAccount')}
          </button>
        </div>
      ) : loadError ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] px-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center border border-red-200">
            <AlertCircle className="w-8 h-8 text-red-700" />
          </div>
          <p className="text-sm text-midnight-400">{t('home.errorLoadPlans')}</p>
          <button onClick={() => loadData()} className="btn-primary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            {t('home.retry')}
          </button>
        </div>
      ) : plans.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-gold-400/10 flex items-center justify-center mb-4 border border-gold-400/20">
            <Sparkles className="w-8 h-8 text-gold-400" />
          </div>
          <h2 className="text-lg font-display font-bold text-gold-100 mb-2">
            {t('home.noPlanTitle')}
          </h2>
          <p className="text-sm text-midnight-400">{t('home.noPlanDesc')}</p>
        </div>
      ) : (
        <>
          {/* Plan selector */}
          {plans.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => handlePlanSwitch(plan)}
                  className={`shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                    activePlan?.id === plan.id
                      ? 'bg-gold-400 text-midnight-950'
                      : 'bg-midnight-800/60 text-midnight-300 border border-midnight-700/50'
                  }`}
                >
                  {plan.plan_name}
                </button>
              ))}
            </div>
          )}

          {/* Overall progress card */}
          {(isPlanCompleted || isPlanNotStarted) && (
            <div className="glass-card p-5 flex items-center gap-3">
              <Calendar className="w-5 h-5 text-gold-400 shrink-0" />
              <p className="text-sm text-midnight-200">
                {isPlanCompleted ? t('home.planCompleted') : t('home.planNotStarted')}
              </p>
            </div>
          )}

          {/* Overall progress card */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gold-400" />
                <span className="text-sm font-medium text-midnight-200">{t('home.overallProgress')}</span>
              </div>
              <span className="text-2xl font-display font-bold text-gold-100">{dailyProgress}%</span>
            </div>
            <div className="h-2 bg-midnight-700/50 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-gold-500 to-gold-300 rounded-full transition-all duration-500"
                style={{ width: `${dailyProgress}%` }}
              />
            </div>
            <p className="text-xs text-midnight-400 mt-2">
              {dailyRepetitionsDone} / {dailyRepetitionsTarget} {t('home.repetitionsCompleted')}
            </p>
          </div>

          {/* Prayer selection list */}
          <div>
            <h2 className="text-sm font-semibold text-midnight-200 mb-3 px-1">
              {t('home.allPrayers')}
            </h2>
            <div className="space-y-2">
              {planDetails.map((pd) => {
                const progress = pd.user_daily_progress[0];
                const morningDone = progress?.is_morning_completed || false;
                const eveningDone = progress?.is_evening_completed || false;
                const fullyDone = morningDone && eveningDone;
                const isCurrent = currentDetail?.id === pd.id;
                const isExpanded = expandedDetailId === pd.id;

                return (
                  <div
                    key={pd.id}
                    className={`glass-card overflow-hidden ${
                      isCurrent ? 'border-gold-400/30' : ''
                    }`}
                  >
                    <button
                      onClick={() => {
                        setSelectedDetailId(pd.id);
                        setExpandedDetailId(isExpanded ? null : pd.id);
                      }}
                      className={`w-full flex items-center gap-3 p-4 text-start ${
                        fullyDone ? 'opacity-50' : ''
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          fullyDone
                            ? 'bg-emerald2-500/20 text-emerald2-400'
                            : isCurrent
                              ? 'bg-gold-400 text-midnight-950'
                              : 'bg-midnight-700 text-midnight-400'
                        }`}
                      >
                        {fullyDone ? '✓' : pd.sequence_order}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-midnight-100 truncate">
                          {pd.prayers.name}
                        </h3>
                        <p className="text-xs text-midnight-400">
                          {pd.target_days} {t('plans.days')} · {t('home.morning')} {pd.target_count_morning}x · {t('home.evening')} {pd.target_count_evening}x
                        </p>
                      </div>
                      <div className="flex gap-1.5 shrink-0 items-center">
                        <div className={`w-2 h-2 rounded-full ${morningDone ? 'bg-emerald2-400' : 'bg-midnight-600'}`} />
                        <div className={`w-2 h-2 rounded-full ${eveningDone ? 'bg-emerald2-400' : 'bg-midnight-600'}`} />
                        <ChevronDown
                          className={`w-4 h-4 text-midnight-400 transition-transform ml-1 ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 space-y-3 animate-slide-up">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-midnight-400" />
                          <span className="text-sm text-midnight-300">
                            {statusOf(pd) === 'active' ? (
                              <>
                                {t('home.dayLabel')}{' '}
                                <span className="font-bold text-gold-100">
                                  {dayNumber}/{pd.target_days}
                                </span>
                              </>
                            ) : statusOf(pd) === 'completed' ? (
                              t('home.planCompleted')
                            ) : (
                              t('home.planNotStarted')
                            )}
                          </span>
                        </div>

                        {statusOf(pd) === 'active' && (
                        <div className="grid grid-cols-2 gap-3">
                          <SessionSlot
                            icon="morning"
                            label={t('home.morning')}
                            done={progress?.morning_count_done || 0}
                            target={pd.target_count_morning}
                            completed={morningDone}
                            onTap={() => {
                              const p = pd.user_daily_progress[0];
                              if (p) {
                                setCounterState({
                                  planDetailId: pd.id,
                                  prayerName: pd.prayers.name,
                                  prayerMeaning: pd.prayers.meaning || '',
                                  arabicText: pd.prayers.arabic_text,
                                  transliteration: pd.prayers.turkish_transliteration,
                                  targetCount: pd.target_count_morning,
                                  session: 'morning',
                                  progress: p,
                                });
                              }
                            }}
                          />
                          <SessionSlot
                            icon="evening"
                            label={t('home.evening')}
                            done={progress?.evening_count_done || 0}
                            target={pd.target_count_evening}
                            completed={eveningDone}
                            onTap={() => {
                              const p = pd.user_daily_progress[0];
                              if (p) {
                                setCounterState({
                                  planDetailId: pd.id,
                                  prayerName: pd.prayers.name,
                                  prayerMeaning: pd.prayers.meaning || '',
                                  arabicText: pd.prayers.arabic_text,
                                  transliteration: pd.prayers.turkish_transliteration,
                                  targetCount: pd.target_count_evening,
                                  session: 'evening',
                                  progress: p,
                                });
                              }
                            }}
                          />
                        </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Dhikr Counter overlay */}
      {counterState && (
        <DhikrCounter
          planDetailId={counterState.planDetailId}
          prayerName={counterState.prayerName}
          prayerMeaning={counterState.prayerMeaning}
          arabicText={counterState.arabicText}
          transliteration={counterState.transliteration}
          targetCount={counterState.targetCount}
          session={counterState.session}
          progress={counterState.progress}
          onProgressUpdate={handleProgressUpdate}
          onClose={() => setCounterState(null)}
        />
      )}

      {/* Auth modal for guest users */}
      <AuthModal open={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}

function SessionSlot({
  icon,
  label,
  done,
  target,
  completed,
  onTap,
}: {
  icon: 'morning' | 'evening';
  label: string;
  done: number;
  target: number;
  completed: boolean;
  onTap: () => void;
}) {
  const Icon = icon === 'morning' ? Sun : Moon;
  const percent = target > 0 ? Math.min((done / target) * 100, 100) : 0;

  return (
    <button
      onClick={onTap}
      className={`relative rounded-xl p-3 text-start transition-all active:scale-95 ${
        completed
          ? 'bg-emerald2-500/10 border border-emerald2-500/30'
          : 'bg-midnight-700/40 border border-midnight-600/30 hover:border-gold-400/30'
      }`}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Icon className={`w-3.5 h-3.5 ${completed ? 'text-emerald2-400' : 'text-gold-400'}`} />
        <span className={`text-xs font-medium ${completed ? 'text-emerald2-300' : 'text-midnight-200'}`}>
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className={`text-lg font-display font-bold ${completed ? 'text-emerald2-300' : 'text-gold-100'}`}>
          {done}
        </span>
        <span className="text-xs text-midnight-400">/ {target}</span>
      </div>
      <div className="h-1 bg-midnight-800/50 rounded-full mt-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            completed ? 'bg-emerald2-400' : 'bg-gold-400'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {!completed && (
        <ChevronRight className="absolute top-2.5 right-2.5 w-3 h-3 text-midnight-500" />
      )}
    </button>
  );
}
