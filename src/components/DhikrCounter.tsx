import { useState, useRef, useEffect } from 'react';
import { Check, RotateCcw, CheckCheck, Moon, Sun, ChevronLeft, BookOpen, AlertCircle } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { supabase } from '@/lib/supabase';
import type { UserDailyProgress } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

type DhikrCounterProps = {
  planDetailId: string;
  prayerName: string;
  prayerMeaning: string;
  arabicText?: string | null;
  transliteration?: string | null;
  targetCount: number;
  session: 'morning' | 'evening';
  progress: UserDailyProgress;
  onProgressUpdate: (progress: UserDailyProgress) => void;
  onClose: () => void;
};

export function DhikrCounter({
  planDetailId: _planDetailId,
  prayerName,
  prayerMeaning,
  arabicText,
  transliteration,
  targetCount,
  session,
  progress,
  onProgressUpdate,
  onClose,
}: DhikrCounterProps) {
  const { t } = useI18n();
  const isMorning = session === 'morning';
  const currentCount = isMorning ? progress.morning_count_done : progress.evening_count_done;
  const isCompleted = isMorning ? progress.is_morning_completed : progress.is_evening_completed;

  const [count, setCount] = useState(currentCount);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showReading, setShowReading] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [dbError, setDbError] = useState(false);
  const ringRef = useRef<SVGCircleElement>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    setCount(currentCount);
  }, [currentCount]);

  const progressPercent = Math.min(count / targetCount, 1);
  const circumference = 2 * Math.PI * 120;
  const strokeDashoffset = circumference * (1 - progressPercent);

  const handleTap = async () => {
    if (isCompleted || count >= targetCount) return;

    const prevCount = count;
    const newCount = count + 1;
    setCount(newCount);
    setDbError(false);
    setIsAnimating(true);
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    animationRef.current = requestAnimationFrame(() => setIsAnimating(false));

    const justCompleted = newCount >= targetCount;

    const updateData: Partial<UserDailyProgress> = {};
    if (isMorning) {
      updateData.morning_count_done = newCount;
      updateData.is_morning_completed = justCompleted;
    } else {
      updateData.evening_count_done = newCount;
      updateData.is_evening_completed = justCompleted;
    }

    const { data, error } = await supabase
      .from('user_daily_progress')
      .update(updateData)
      .eq('id', progress.id)
      .select()
      .single();

    if (error || !data) {
      setCount(prevCount);
      setDbError(true);
      return;
    }
    onProgressUpdate(data as UserDailyProgress);
  };

  const handleReset = async () => {
    setDbError(false);
    const updateData: Partial<UserDailyProgress> = {};
    if (isMorning) {
      updateData.morning_count_done = 0;
      updateData.is_morning_completed = false;
    } else {
      updateData.evening_count_done = 0;
      updateData.is_evening_completed = false;
    }

    const { data, error } = await supabase
      .from('user_daily_progress')
      .update(updateData)
      .eq('id', progress.id)
      .select()
      .single();

    if (error || !data) {
      setDbError(true);
      return;
    }
    setCount(0);
    onProgressUpdate(data as UserDailyProgress);
  };

  const handleMarkAllComplete = async () => {
    setShowConfirm(false);
    setDbError(false);
    const updateData: Partial<UserDailyProgress> = {};
    if (isMorning) {
      updateData.morning_count_done = targetCount;
      updateData.is_morning_completed = true;
    } else {
      updateData.evening_count_done = targetCount;
      updateData.is_evening_completed = true;
    }

    const { data, error } = await supabase
      .from('user_daily_progress')
      .update(updateData)
      .eq('id', progress.id)
      .select()
      .single();

    if (error || !data) {
      setDbError(true);
      return;
    }
    setCount(targetCount);
    onProgressUpdate(data as UserDailyProgress);
    onClose();
  };

  const SessionIcon = isMorning ? Sun : Moon;
  const sessionLabel = isMorning ? t('counter.morningSession') : t('counter.eveningSession');

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-natural-background/95 backdrop-blur-xl animate-fade-in overflow-y-auto">
      <div className="flex items-center justify-between px-5 pt-6 pb-2">
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-emerald-900/60 flex items-center justify-center text-midnight-300 hover:text-gold-400 transition-colors border border-emerald-800/40"
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
        </button>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-midnight-800/60 border border-midnight-700/50">
          <SessionIcon className="w-4 h-4 text-gold-400" />
          <span className="text-sm font-medium text-gold-100">{sessionLabel}</span>
        </div>
      </div>

      <div className="text-center px-6 pt-4 pb-2">
        <h2 className="text-2xl font-display font-bold text-gold-100">{prayerName}</h2>
      </div>

      {(arabicText || transliteration || prayerMeaning) && (
        <div className="px-5">
          <button
            onClick={() => setShowReading((v) => !v)}
            aria-expanded={showReading}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-emerald-900/60 border border-emerald-800/40 text-sm font-medium text-gold-200 hover:bg-emerald-800/60 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            {showReading ? t('counter.hideReading') : t('counter.showReading')}
          </button>
        </div>
      )}

      {(arabicText || transliteration || prayerMeaning) && showReading && (
        <div className="px-5 pt-3">
          <div className="glass-card rounded-2xl border border-natural-border/60 p-4 space-y-4 max-h-[40vh] overflow-y-auto">
            {arabicText && (
              <div>
                <p className="text-[10px] uppercase tracking-widest text-midnight-500 font-medium mb-1.5">
                  {t('library.arabic')}
                </p>
                <p
                  dir="rtl"
                  lang="ar"
                  className="whitespace-pre-wrap text-right leading-loose text-lg text-natural-ink"
                  style={{ fontFamily: 'Amiri, serif' }}
                >
                  {arabicText}
                </p>
              </div>
            )}
            {transliteration && (
              <div>
                <p className="text-[10px] uppercase tracking-widest text-midnight-500 font-medium mb-1.5">
                  {t('library.transliteration')}
                </p>
                <p
                  dir="ltr"
                  className="whitespace-pre-wrap text-left leading-relaxed text-sm italic text-gold-100"
                >
                  {transliteration}
                </p>
              </div>
            )}
            {prayerMeaning && (
              <div>
                <p className="text-[10px] uppercase tracking-widest text-midnight-500 font-medium mb-1.5">
                  {t('library.meaning')}
                </p>
                <p className="whitespace-pre-wrap leading-relaxed text-sm text-midnight-200">
                  {prayerMeaning}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-6">
        <div className="relative">
          <svg
            width="280"
            height="280"
            viewBox="0 0 280 280"
            className={isCompleted ? 'animate-pulse-gold' : ''}
          >
            <circle cx="140" cy="140" r="120" fill="none" className="stroke-natural-border" strokeWidth="6" />
            <circle
              ref={ringRef}
              cx="140"
              cy="140"
              r="120"
              fill="none"
              className={isCompleted ? 'stroke-natural-teal' : 'stroke-natural-gold'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 140 140)"
              style={{ transition: 'stroke-dashoffset 0.3s ease-out, stroke 0.3s' }}
            />
          </svg>

          <button
            onClick={handleTap}
            disabled={isCompleted}
            className={`absolute inset-0 m-auto w-[200px] h-[200px] rounded-full flex flex-col items-center justify-center transition-all duration-150 ${
              isCompleted
                ? 'bg-emerald2-500/10 cursor-default'
                : 'bg-emerald-900/80 hover:bg-emerald-800/80 active:scale-90 cursor-pointer border-2 border-gold-400/40'
            } ${isAnimating && !isCompleted ? 'scale-95' : ''}`}
          >
            {isCompleted ? (
              <>
                <Check className="w-12 h-12 text-emerald2-400 mb-2" strokeWidth={3} />
                <span className="text-lg font-display font-bold text-emerald2-400">{t('counter.completed')}</span>
                <span className="text-sm text-midnight-400 mt-1">{targetCount} {t('counter.times')}</span>
              </>
            ) : (
              <>
                <span className="text-5xl font-display font-bold text-natural-ink tabular-nums drop-shadow-sm">
                  {count}
                </span>
                <span className="text-sm text-midnight-400 mt-1">/ {targetCount}</span>
                <span className="text-xs text-midnight-500 mt-3">{t('counter.tap')}</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm text-midnight-400">
            {count === 0
              ? t('counter.tapToStart')
              : isCompleted
                ? t('counter.completed')
                : `${targetCount - count} ${t('counter.remaining')}`}
          </p>
        </div>
      </div>

      <div className="px-6 pb-8 space-y-3 safe-bottom">
        {dbError && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <p className="text-xs text-red-700">{t('counter.errorUpdate')}</p>
          </div>
        )}
        {!isCompleted && (
          <button
            onClick={() => setShowConfirm(true)}
            className="w-full flex items-center justify-center gap-2 bg-emerald-900/60 text-gold-200 font-medium rounded-xl py-3.5 border border-gold-400/30 hover:bg-emerald-800/60 transition-all active:scale-95"
          >
            <CheckCheck className="w-5 h-5" />
            {t('counter.markAllRead')}
          </button>
        )}
        <button
          onClick={handleReset}
          className="w-full flex items-center justify-center gap-2 text-midnight-400 text-sm hover:text-gold-400 transition-colors py-2.5 border border-emerald-800/30 rounded-xl"
        >
          <RotateCcw className="w-4 h-4" />
          {t('counter.reset')}
        </button>
      </div>

      <ConfirmDialog
        open={showConfirm}
        title={t('counter.confirmTitle')}
        message={t('counter.confirmMessage')}
        confirmText={t('counter.confirmYes')}
        cancelText={t('counter.confirmCancel')}
        onConfirm={handleMarkAllComplete}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  );
}
