import { supabase } from '@/lib/supabase';
import type { QuranProgressRow, QuranReadingPlanRow, QuranSurah } from '@/lib/supabase';
import type { TranslationKey } from '@/lib/translations';

export type QuranPlanType = 'daily_ayah' | 'recurring_surah' | 'ayah_range' | 'khatm' | 'surah_repeat';
export type QuranPlanStatus = 'active' | 'paused' | 'completed';
export type QuranPlanEffectiveStatus =
  | 'upcoming'
  | 'active'
  | 'dailyDone'
  | 'notScheduled'
  | 'paused'
  | 'expired'
  | 'completed';

export type QuranPlanProgressSummary = {
  todayAyahs: number;
  totalAyahs: number;
  todayRepetitions: number;
  totalRepetitions: number;
  manualRepetitions: number;
  position: { surah: number; ayah: number; round: number } | null;
};

export type QuranPlanView = {
  plan: QuranReadingPlanRow;
  summary: QuranPlanProgressSummary;
  today: string;
  effectiveStatus: QuranPlanEffectiveStatus;
  totalTarget: number | null;
  recommendedDaily: number | null;
};

export type QuranPlanInput = {
  plan_name: string;
  plan_type: QuranPlanType;
  start_date: string;
  end_date: string | null;
  timezone: string;
  surah_number: number | null;
  start_ayah: number | null;
  end_ayah: number | null;
  target_count: number | null;
  daily_ayah_target: number | null;
  weekdays: number[] | null;
};

export type QuranRpcResponse = {
  success: boolean;
  revision: number;
  status?: string;
  daily_ayahs?: number;
  total_ayahs?: number;
  daily_repetitions?: number;
  total_repetitions?: number;
  manual_repetitions?: number;
  next_surah?: number;
  next_ayah?: number;
  current_round?: number;
  completed?: boolean;
};

export type QuranRpcOutcome = { ok: true; data: QuranRpcResponse } | { ok: false; code: string };

const KHATM_TOTAL = 6236;

const PLAN_COLUMNS =
  'id, user_id, plan_name, plan_type, start_date, end_date, timezone, surah_number, start_ayah, end_ayah, target_count, daily_ayah_target, weekdays, status, revision, created_at, updated_at';
const PROGRESS_COLUMNS =
  'id, plan_id, progress_date, ayahs_read, completed_repetitions, manual_repetitions, current_surah_number, current_ayah_number, current_round, revision';

export const KHATM_TOTAL_AYAHS = KHATM_TOTAL;

export function planLocalDate(timezone: string | null | undefined, date = new Date()): string {
  const opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
  try {
    return new Intl.DateTimeFormat('en-CA', timezone ? { ...opts, timeZone: timezone } : opts).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', opts).format(date);
  }
}

export function isoWeekdayOf(dateStr: string): number {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysInclusive(start: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.floor(ms / 86_400_000) + 1;
}

export async function fetchQuranPlans(): Promise<{
  plans: QuranReadingPlanRow[];
  progress: QuranProgressRow[];
} | null> {
  const { data: plans, error } = await supabase
    .from('quran_reading_plans')
    .select(PLAN_COLUMNS)
    .order('created_at', { ascending: false });
  if (error || !plans) return null;
  const rows = plans as QuranReadingPlanRow[];
  if (rows.length === 0) return { plans: [], progress: [] };
  const { data: progress, error: pErr } = await supabase
    .from('quran_reading_progress')
    .select(PROGRESS_COLUMNS)
    .in('plan_id', rows.map((r) => r.id));
  if (pErr) return null;
  return { plans: rows, progress: (progress ?? []) as QuranProgressRow[] };
}

export async function refetchPlan(
  planId: string
): Promise<{ plan: QuranReadingPlanRow; progress: QuranProgressRow[] } | null> {
  const { data: plan, error } = await supabase
    .from('quran_reading_plans')
    .select(PLAN_COLUMNS)
    .eq('id', planId)
    .maybeSingle();
  if (error || !plan) return null;
  const { data: progress, error: pErr } = await supabase
    .from('quran_reading_progress')
    .select(PROGRESS_COLUMNS)
    .eq('plan_id', planId);
  if (pErr) return null;
  return { plan: plan as QuranReadingPlanRow, progress: (progress ?? []) as QuranProgressRow[] };
}

export async function createQuranPlan(input: QuranPlanInput): Promise<QuranReadingPlanRow | null> {
  const { data, error } = await supabase
    .from('quran_reading_plans')
    .insert(input)
    .select(PLAN_COLUMNS)
    .single();
  return error || !data ? null : (data as QuranReadingPlanRow);
}

export async function updateQuranPlan(
  id: string,
  patch: Partial<QuranPlanInput>
): Promise<QuranReadingPlanRow | null> {
  const { data, error } = await supabase
    .from('quran_reading_plans')
    .update(patch)
    .eq('id', id)
    .select(PLAN_COLUMNS)
    .single();
  return error || !data ? null : (data as QuranReadingPlanRow);
}

export async function deleteQuranPlan(id: string): Promise<boolean> {
  const { error } = await supabase.from('quran_reading_plans').delete().eq('id', id);
  return !error;
}

export async function recordQuranProgress(
  planId: string,
  expectedRevision: number,
  action: 'read_ayah' | 'manual_surah' | 'pause' | 'resume',
  surahNumber?: number,
  ayahNumber?: number
): Promise<QuranRpcOutcome> {
  const { data, error } = await supabase.rpc('record_quran_reading_progress', {
    p_plan_id: planId,
    p_expected_revision: expectedRevision,
    p_action: action,
    p_surah_number: surahNumber ?? null,
    p_ayah_number: ayahNumber ?? null,
  });
  if (error) return { ok: false, code: (error.message ?? '').trim() };
  return { ok: true, data: data as QuranRpcResponse };
}

export function quranRpcErrorKey(code: string): TranslationKey {
  switch (code) {
    case 'STALE_REVISION':
      return 'quranPlans.error.stale';
    case 'UNEXPECTED_AYAH':
      return 'quranPlans.error.unexpectedAyah';
    case 'DAILY_TARGET_COMPLETED':
      return 'quranPlans.error.dailyCompleted';
    case 'PLAN_NOT_ACTIVE':
      return 'quranPlans.error.notActive';
    case 'PLAN_NOT_STARTED':
      return 'quranPlans.error.notStarted';
    case 'PLAN_EXPIRED':
      return 'quranPlans.error.expired';
    case 'NOT_SCHEDULED_TODAY':
      return 'quranPlans.error.notScheduled';
    case 'PLAN_NOT_FOUND':
      return 'quranPlans.error.notFound';
    case 'PLAN_COMPLETED':
      return 'quranPlans.error.completed';
    case 'MANUAL_SURAH_NOT_SUPPORTED':
      return 'quranPlans.error.manualNotSupported';
    default:
      return 'quranPlans.error.generic';
  }
}

function derivePosition(
  plan: QuranReadingPlanRow,
  rows: QuranProgressRow[]
): { surah: number; ayah: number; round: number } | null {
  const fromRow = (r: QuranProgressRow) =>
    r.current_surah_number != null && r.current_ayah_number != null
      ? { surah: r.current_surah_number, ayah: r.current_ayah_number, round: r.current_round ?? 1 }
      : null;

  if (plan.plan_type === 'recurring_surah' || plan.plan_type === 'ayah_range') {
    return null;
  }
  const latest = rows.reduce<QuranProgressRow | null>(
    (acc, r) => (!acc || r.progress_date >= acc.progress_date ? r : acc),
    null
  );
  return latest ? fromRow(latest) : null;
}

export function buildSummary(
  plan: QuranReadingPlanRow,
  rows: QuranProgressRow[],
  today: string
): QuranPlanProgressSummary {
  const own = rows.filter((r) => r.plan_id === plan.id);
  const todayRow = own.find((r) => r.progress_date === today) ?? null;
  const position =
    plan.plan_type === 'recurring_surah' || plan.plan_type === 'ayah_range'
      ? (todayRow &&
          todayRow.current_surah_number != null &&
          todayRow.current_ayah_number != null && {
            surah: todayRow.current_surah_number,
            ayah: todayRow.current_ayah_number,
            round: todayRow.current_round ?? 1,
          }) ||
        { surah: plan.surah_number ?? 1, ayah: plan.start_ayah ?? 1, round: 1 }
      : derivePosition(plan, own) ?? {
          surah: plan.surah_number ?? 1,
          ayah: plan.start_ayah ?? 1,
          round: 1,
        };
  return {
    todayAyahs: todayRow?.ayahs_read ?? 0,
    totalAyahs: own.reduce((s, r) => s + r.ayahs_read, 0),
    todayRepetitions: todayRow?.completed_repetitions ?? 0,
    totalRepetitions: own.reduce((s, r) => s + r.completed_repetitions, 0),
    manualRepetitions: own.reduce((s, r) => s + r.manual_repetitions, 0),
    position,
  };
}

export function deriveEffectiveStatus(plan: QuranReadingPlanRow, summary: QuranPlanProgressSummary, today: string): QuranPlanEffectiveStatus {
  if (plan.status === 'paused') return 'paused';
  if (plan.status === 'completed') return 'completed';
  if (today < plan.start_date) return 'upcoming';
  if (plan.end_date && today > plan.end_date) return 'expired';
  if (plan.weekdays && !plan.weekdays.includes(isoWeekdayOf(today))) return 'notScheduled';
  if (
    plan.plan_type === 'daily_ayah' &&
    summary.todayAyahs >= (plan.daily_ayah_target ?? 1)
  )
    return 'dailyDone';
  if (
    (plan.plan_type === 'recurring_surah' || plan.plan_type === 'ayah_range') &&
    summary.todayRepetitions >= 1
  )
    return 'dailyDone';
  return 'active';
}

export function buildPlanView(
  plan: QuranReadingPlanRow,
  progressRows: QuranProgressRow[],
  today?: string
): QuranPlanView {
  const t = today ?? planLocalDate(plan.timezone);
  const summary = buildSummary(plan, progressRows, t);
  const totalTarget =
    plan.plan_type === 'khatm'
      ? KHATM_TOTAL
      : plan.plan_type === 'surah_repeat'
        ? plan.target_count
        : null;
  let recommendedDaily: number | null = null;
  if (plan.plan_type === 'khatm') {
    const remaining = Math.max(KHATM_TOTAL - summary.totalAyahs, 0);
    const endDate = plan.end_date ?? addDays(plan.start_date, 29);
    const startFrom = t < plan.start_date ? plan.start_date : t;
    const daysLeft = Math.max(daysInclusive(startFrom, endDate), 1);
    recommendedDaily = Math.max(Math.ceil(remaining / daysLeft), 1);
  }
  return {
    plan,
    summary,
    today: t,
    effectiveStatus: deriveEffectiveStatus(plan, summary, t),
    totalTarget,
    recommendedDaily,
  };
}

export function buildPlanViews(
  plans: QuranReadingPlanRow[],
  progressRows: QuranProgressRow[]
): QuranPlanView[] {
  return plans.map((p) => buildPlanView(p, progressRows));
}

export function khatmDefaults(today: string): { start_date: string; end_date: string } {
  return { start_date: today, end_date: addDays(today, 29) };
}

export type QuranSurahMeta = QuranSurah;
