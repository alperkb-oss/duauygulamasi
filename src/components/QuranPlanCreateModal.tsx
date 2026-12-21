import { useEffect, useMemo, useState } from 'react';
import { X, Calendar, MapPin, Repeat, BookOpen, ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import type { QuranSurah } from '@/lib/supabase';
import { fetchSurahList } from '@/lib/quranService';
import {
  addDays,
  createQuranPlan,
  daysInclusive,
  khatmDefaults,
  planLocalDate,
  type QuranPlanInput,
  type QuranPlanType,
} from '@/lib/quranPlanService';
import type { QuranReadingPlanRow } from '@/lib/supabase';

const ALL_TYPES: QuranPlanType[] = [
  'daily_ayah',
  'recurring_surah',
  'ayah_range',
  'khatm',
  'surah_repeat',
];

const WEEKDAY_KEYS: TranslationKey[] = [
  'quranPlans.mon',
  'quranPlans.tue',
  'quranPlans.wed',
  'quranPlans.thu',
  'quranPlans.fri',
  'quranPlans.sat',
  'quranPlans.sun',
];

type TypeMeta = {
  type: QuranPlanType;
  icon: typeof Calendar;
  labelKey: TranslationKey;
};

const TYPE_META: TypeMeta[] = [
  { type: 'daily_ayah', icon: Calendar, labelKey: 'quranPlans.type.dailyAyah' },
  { type: 'recurring_surah', icon: Repeat, labelKey: 'quranPlans.type.recurringSurah' },
  { type: 'ayah_range', icon: MapPin, labelKey: 'quranPlans.type.ayahRange' },
  { type: 'khatm', icon: BookOpen, labelKey: 'quranPlans.type.khatm' },
  { type: 'surah_repeat', icon: Repeat, labelKey: 'quranPlans.type.surahRepeat' },
];

type Props = {
  onClose: () => void;
  onCreated: (plan: QuranReadingPlanRow) => void;
};

export function QuranPlanCreateModal({ onClose, onCreated }: Props) {
  const { t, lang } = useI18n();
  const [surahList, setSurahList] = useState<QuranSurah[]>([]);
  const [planType, setPlanType] = useState<QuranPlanType>('daily_ayah');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [useEndDate, setUseEndDate] = useState(false);
  const [dailyTarget, setDailyTarget] = useState('1');
  const [surahNumber, setSurahNumber] = useState(1);
  const [startAyah, setStartAyah] = useState(1);
  const [endAyah, setEndAyah] = useState(1);
  const [weekdaySel, setWeekdaySel] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [repeatTarget, setRepeatTarget] = useState('1');
  const [repeatEndDate, setRepeatEndDate] = useState('');
  const [khatmCustom, setKhatmCustom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);

  const today = planLocalDate(Intl.DateTimeFormat().resolvedOptions().timeZone);

  useEffect(() => {
    fetchSurahList().then(setSurahList).catch(() => setError('quranPlans.error.generic'));
  }, []);

  useEffect(() => {
    setStartDate(today);
    const k = khatmDefaults(today);
    setEndDate(k.end_date);
    setRepeatEndDate(addDays(today, 6));
  }, [today]);

  const surah = useMemo(
    () => surahList.find((s) => s.surah_number === surahNumber) ?? null,
    [surahList, surahNumber]
  );
  const verseCount = surah?.verse_count ?? 7;

  const isKhatmStandard = planType === 'khatm' && !khatmCustom;

  const buildInput = (): QuranPlanInput | TranslationKey => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const trimmedName = name.trim();
    if (!trimmedName) return 'quranPlans.error.nameRequired';
    const start = startDate || today;
    if (planType !== 'khatm' && useEndDate && endDate && endDate < start)
      return 'quranPlans.error.dateRange';
    if (planType === 'daily_ayah') {
      const target = parseInt(dailyTarget, 10);
      if (!Number.isFinite(target) || target < 1 || target > 6236)
        return 'quranPlans.error.invalidTarget';
      if (!surah) return 'quranPlans.error.invalidSurah';
      if (startAyah < 1 || startAyah > verseCount)
        return 'quranPlans.error.invalidRange';
      return {
        plan_name: trimmedName,
        plan_type: 'daily_ayah',
        start_date: start,
        end_date: useEndDate ? endDate : null,
        timezone: tz,
        surah_number: surah.surah_number,
        start_ayah: startAyah,
        end_ayah: null,
        target_count: null,
        daily_ayah_target: target,
        weekdays: null,
      };
    }
    if (planType === 'recurring_surah') {
      if (!surah) return 'quranPlans.error.invalidSurah';
      if (weekdaySel.length === 0) return 'quranPlans.error.weekdaysRequired';
      return {
        plan_name: trimmedName,
        plan_type: 'recurring_surah',
        start_date: start,
        end_date: useEndDate ? endDate : null,
        timezone: tz,
        surah_number: surah.surah_number,
        start_ayah: 1,
        end_ayah: null,
        target_count: null,
        daily_ayah_target: null,
        weekdays: [...weekdaySel].sort(),
      };
    }
    if (planType === 'ayah_range') {
      if (!surah) return 'quranPlans.error.invalidSurah';
      const s = startAyah;
      const e = endAyah;
      if (s < 1 || s > verseCount || e < 1 || e > verseCount || e < s)
        return 'quranPlans.error.invalidRange';
      return {
        plan_name: trimmedName,
        plan_type: 'ayah_range',
        start_date: start,
        end_date: useEndDate ? endDate : null,
        timezone: tz,
        surah_number: surah.surah_number,
        start_ayah: s,
        end_ayah: e,
        target_count: null,
        daily_ayah_target: null,
        weekdays: null,
      };
    }
    if (planType === 'khatm') {
      const end = isKhatmStandard ? khatmDefaults(start).end_date : endDate;
      if (!isKhatmStandard && (!end || end < start)) return 'quranPlans.error.dateRange';
      return {
        plan_name: trimmedName,
        plan_type: 'khatm',
        start_date: start,
        end_date: end,
        timezone: tz,
        surah_number: null,
        start_ayah: null,
        end_ayah: null,
        target_count: null,
        daily_ayah_target: null,
        weekdays: null,
      };
    }
    // surah_repeat
    if (!surah) return 'quranPlans.error.invalidSurah';
    const target = parseInt(repeatTarget, 10);
    if (!Number.isFinite(target) || target < 1) return 'quranPlans.error.invalidTarget';
    if (!repeatEndDate || repeatEndDate < start) return 'quranPlans.error.dateRange';
    return {
      plan_name: trimmedName,
      plan_type: 'surah_repeat',
      start_date: start,
      end_date: repeatEndDate,
      timezone: tz,
      surah_number: surah.surah_number,
      start_ayah: 1,
      end_ayah: null,
      target_count: target,
      daily_ayah_target: null,
      weekdays: null,
    };
  };

  const handleCreate = async () => {
    const input = buildInput();
    if (typeof input === 'string') {
      setError(input);
      return;
    }
    setError(null);
    setSaving(true);
    const created = await createQuranPlan(input);
    setSaving(false);
    if (!created) {
      setError('quranPlans.error.generic');
      return;
    }
    onCreated(created);
  };

  const toggleWeekday = (d: number) => {
    setWeekdaySel((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );
  };

  const inputCls =
    'w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 placeholder-midnight-500 focus:outline-none focus:border-gold-400/50 transition-colors';
  const labelCls = 'text-xs font-medium text-midnight-300';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-natural-ink/20 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-card max-w-md w-full p-6 animate-scale-in max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-display font-bold text-gold-100">
            {t('quranPlans.createTitle')}
          </h3>
          <button onClick={onClose} className="text-midnight-400 hover:text-midnight-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar pe-1">
          <div className="grid grid-cols-2 gap-2">
            {TYPE_META.map(({ type, icon: Icon, labelKey }) => (
              <button
                key={type}
                onClick={() => setPlanType(type)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors ${
                  planType === type
                    ? 'bg-gold-400/15 border-gold-400/50 text-gold-100'
                    : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {t(labelKey)}
              </button>
            ))}
            {isKhatmStandard && (
              <div className="rounded-xl px-3 py-2.5 text-xs font-medium border bg-gold-400/15 border-gold-400/50 text-gold-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 shrink-0" />
                {t('quranPlans.type.khatmStandard')}
              </div>
            )}
          </div>

          {planType === 'khatm' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setKhatmCustom(false)}
                className={`rounded-xl px-3 py-2 text-xs font-medium border ${
                  isKhatmStandard
                    ? 'bg-gold-400/15 border-gold-400/50 text-gold-100'
                    : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-300'
                }`}
              >
                {t('quranPlans.type.khatmStandard')}
              </button>
              <button
                onClick={() => setKhatmCustom(true)}
                className={`rounded-xl px-3 py-2 text-xs font-medium border ${
                  !isKhatmStandard
                    ? 'bg-gold-400/15 border-gold-400/50 text-gold-100'
                    : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-300'
                }`}
              >
                {t('quranPlans.type.khatmCustom')}
              </button>
            </div>
          )}

          <div>
            <label className={`${labelCls} block mb-1`}>{t('quranPlans.planName')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('plans.planNamePlaceholder')}
              className={inputCls}
              maxLength={150}
            />
          </div>

          <div>
            <label className={`${labelCls} block mb-1`}>
              {t('quranPlans.startDate')}
              {planType === 'khatm' && ` · ${t('quranPlans.type.khatmStandard')}`}
            </label>
            <input
              type="date"
              value={startDate}
              min={today}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputCls}
            />
          </div>

          {planType !== 'khatm' && (
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useEndDate}
                  onChange={(e) => setUseEndDate(e.target.checked)}
                  className="accent-gold-400"
                />
                <span className={labelCls}>{t('quranPlans.optionalEndDate')}</span>
              </label>
              {useEndDate && (
                <input
                  type="date"
                  value={endDate}
                  min={startDate || today}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputCls}
                />
              )}
            </div>
          )}

          {planType === 'khatm' && !isKhatmStandard && (
            <div>
              <label className={`${labelCls} block mb-1`}>{t('quranPlans.endDateShort')}</label>
              <input
                type="date"
                value={endDate}
                min={startDate || today}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          {planType === 'daily_ayah' && (
            <div>
              <label className={`${labelCls} block mb-1`}>{t('quranPlans.dailyTarget')}</label>
              <input
                type="number"
                min={1}
                max={6236}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          {planType !== 'khatm' && (
            <div>
              <label className={`${labelCls} block mb-1`}>
                {planType === 'daily_ayah' ? t('quranPlans.startSurah') : t('quran.surah')}
              </label>
              <select
                value={surahNumber}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setSurahNumber(n);
                  const s = surahList.find((x) => x.surah_number === n);
                  setEndAyah(Math.min(endAyah, s?.verse_count ?? 7));
                  if (planType === 'daily_ayah') setStartAyah(1);
                }}
                className={inputCls}
              >
                {surahList.map((s) => (
                  <option key={s.surah_number} value={s.surah_number}>
                    {s.surah_number}. {s.name_latin} — {s.name_ar} ({s.verse_count})
                  </option>
                ))}
              </select>
            </div>
          )}

          {planType === 'recurring_surah' && (
            <div>
              <label className={`${labelCls} block mb-1`}>{t('quranPlans.weekdays')}</label>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_KEYS.map((key, i) => {
                  const d = i + 1;
                  const active = weekdaySel.includes(d);
                  return (
                    <button
                      key={d}
                      onClick={() => toggleWeekday(d)}
                      className={`rounded-lg py-2 text-[10px] font-medium border transition-colors ${
                        active
                          ? 'bg-gold-400/20 border-gold-400/50 text-gold-100'
                          : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-400'
                      }`}
                    >
                      {t(key)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {planType === 'daily_ayah' && (
            <div>
              <label className={`${labelCls} block mb-1`}>{t('quranPlans.startAyah')}</label>
              <select
                value={startAyah}
                onChange={(e) => setStartAyah(Number(e.target.value))}
                className={inputCls}
              >
                {Array.from({ length: verseCount }, (_, i) => i + 1).map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          )}

          {planType === 'ayah_range' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`${labelCls} block mb-1`}>{t('quranPlans.startAyah')}</label>
                <select
                  value={startAyah}
                  onChange={(e) => setStartAyah(Number(e.target.value))}
                  className={inputCls}
                >
                  {Array.from({ length: verseCount }, (_, i) => i + 1).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`${labelCls} block mb-1`}>{t('quranPlans.endAyah')}</label>
                <select
                  value={endAyah}
                  onChange={(e) => setEndAyah(Number(e.target.value))}
                  className={inputCls}
                >
                  {Array.from({ length: verseCount }, (_, i) => i + 1).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {planType === 'surah_repeat' && (
            <div className="space-y-3">
              <div>
                <label className={`${labelCls} block mb-1`}>{t('quranPlans.repeatTarget')}</label>
                <input
                  type="number"
                  min={1}
                  value={repeatTarget}
                  onChange={(e) => setRepeatTarget(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={`${labelCls} block mb-1`}>{t('quranPlans.repeatEndDate')}</label>
                <input
                  type="date"
                  value={repeatEndDate}
                  min={startDate || today}
                  onChange={(e) => setRepeatEndDate(e.target.value)}
                  className={inputCls}
                />
              </div>
              {surah && parseInt(repeatTarget, 10) > 0 && (
                <p className="text-[11px] text-midnight-400">
                  {t('quranPlans.repeatHintPrefix')} {repeatTarget} × {surah.name_latin} ({surah.verse_count}{' '}
                  {t('quran.ayah').toLowerCase()}) ≈ {parseInt(repeatTarget, 10) * (surah?.verse_count ?? 0)}{' '}
                  {t('quranPlans.ayahsLabel')}
                </p>
              )}
            </div>
          )}

          {planType === 'khatm' && (
            <p className="text-[11px] text-midnight-400 leading-relaxed">
              {t('quranPlans.khatmHintPrefix')} 6,236 {t('quranPlans.ayahsLabel')} ·{' '}
              {daysInclusive(startDate || today, isKhatmStandard ? khatmDefaults(startDate || today).end_date : endDate)}{' '}
              {t('plans.days')}
            </p>
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs text-red-400">{t(error)}</p>
        )}

        <button
          onClick={handleCreate}
          disabled={saving}
          className="btn-primary w-full mt-4 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-4 h-4" />
          {t('plans.create')}
        </button>
      </div>
    </div>
  );
}
