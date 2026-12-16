import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type ContentType = 'Dua' | 'Sure' | 'Ayet' | 'Zikir' | 'Esma' | 'Namaz' | 'Abdest';
export type RecommendationBasis = 'hadith' | 'quran' | 'ebced' | 'traditional' | 'unspecified';
export type VerificationStatus = 'verified' | 'pending' | 'unverified';

export type Prayer = {
  id: string;
  name: string;
  category: string;
  subcategory: string | null;
  content_type: ContentType | null;
  arabic_text: string | null;
  turkish_transliteration: string | null;
  meaning: string | null;
  source_reference: string | null;
  verification_status: VerificationStatus;
  recommendation_basis: RecommendationBasis;
  requires_counter: boolean;
  priority_score: number;
  suggested_count: string | null;
  suggested_time: string | null;
  count_note: string | null;
  purpose_note: string | null;
  created_at: string;
};

export type PrayerPurposeLink = {
  prayer_id: string;
  purpose_id: string;
  is_primary: boolean;
};

export type PrayerUsageType = 'farz' | 'sunnah' | 'common';

export type PrayerUsage = {
  id: string;
  prayer_id: string;
  usage_type: PrayerUsageType;
  stages: string[];
  recitation_method: string | null;
  explanation: string | null;
  source_reference: string | null;
  madhhab_note: string | null;
};

export type EducationalTopic = 'namaz' | 'abdest';
export type EducationalKind = 'title' | 'heading' | 'paragraph' | 'table_row';

export type EducationalRow = {
  id: string;
  topic: EducationalTopic;
  sort_order: number;
  kind: EducationalKind;
  cells: string[];
};

export type PurposeGroup = {
  id: string;
  code: string;
  name_tr: string;
  name_en: string | null;
  description_tr: string | null;
  sort_order: number;
};

export type PersonalLibraryEntry = {
  id: string;
  user_id: string;
  arabic_text: string | null;
  transliteration: string | null;
  meaning: string | null;
  purpose_id: string | null;
  category: string | null;
  sources: string | null;
  suggested_count: string | null;
  suggested_time: string | null;
  created_at: string;
};

export type ReadingPlan = {
  id: string;
  plan_name: string;
  is_active: boolean;
  start_date: string;
  created_at: string;
  user_id: string | null;
};

export type PlanDetail = {
  id: string;
  plan_id: string;
  prayer_id: string;
  target_days: number;
  target_count_morning: number;
  target_count_evening: number;
  sequence_order: number;
  created_at: string;
};

export type UserDailyProgress = {
  id: string;
  plan_detail_id: string;
  current_day_number: number;
  morning_count_done: number;
  evening_count_done: number;
  is_morning_completed: boolean;
  is_evening_completed: boolean;
  date: string;
  created_at: string;
};

export type PlanDetailWithPrayer = PlanDetail & {
  prayers: Prayer;
};

export type PlanDetailWithProgress = PlanDetailWithPrayer & {
  user_daily_progress: UserDailyProgress[];
};

export type QuranDirection = 'LTR' | 'RTL';

export type QuranLanguageCode =
  | 'tr'
  | 'en'
  | 'de'
  | 'fr'
  | 'bn'
  | 'jv'
  | 'prs'
  | 'id'
  | 'fa'
  | 'ms'
  | 'pa'
  | 'ps'
  | 'tg'
  | 'ur';

export type QuranSource = {
  source_id: string;
  language_code: string;
  language_name: string;
  direction: QuranDirection;
  author: string | null;
  source_platform: string | null;
  source_url: string | null;
  license: string | null;
  commercial_use_status: string | null;
  verification_status: string | null;
  publication_approved: boolean;
};

export type QuranSurah = {
  surah_number: number;
  name_ar: string;
  name_latin: string;
  verse_count: number;
  has_opening_basmala: boolean;
};

export type QuranVerse = {
  surah_number: number;
  ayah_number: number;
  arabic_text: string;
  pronunciation: string;
  has_embedded_basmala: boolean;
};

export type QuranOpeningBasmala = {
  surah_number: number;
  pronunciation: string;
};

export type QuranTranslation = {
  surah_number: number;
  ayah_number: number;
  language_code: QuranLanguageCode;
  source_id: string;
  translation_text: string;
};

export type QuranReadingPlanRow = {
  id: string;
  user_id: string | null;
  plan_name: string;
  plan_type: 'daily_ayah' | 'recurring_surah' | 'ayah_range' | 'khatm' | 'surah_repeat';
  start_date: string;
  end_date: string | null;
  timezone: string | null;
  surah_number: number | null;
  start_ayah: number | null;
  end_ayah: number | null;
  target_count: number | null;
  daily_ayah_target: number | null;
  weekdays: number[] | null;
  status: 'active' | 'paused' | 'completed';
  revision: number;
  created_at: string;
  updated_at: string;
};

export type QuranProgressRow = {
  id: string;
  plan_id: string;
  progress_date: string;
  ayahs_read: number;
  completed_repetitions: number;
  manual_repetitions: number;
  current_surah_number: number | null;
  current_ayah_number: number | null;
  current_round: number | null;
  revision: number;
};
