import { supabase } from '@/lib/supabase';
import type { QuranSource, QuranSurah, QuranTranslation, QuranVerse } from '@/lib/supabase';

const MAX_CACHE_ENTRIES = 600;

const verseCache = new Map<string, QuranVerse>();
const translationCache = new Map<string, QuranTranslation>();
const basmalaCache = new Map<number, string>();

function putBounded<K, V>(map: Map<K, V>, key: K, value: V) {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next();
    if (!oldest.done) map.delete(oldest.value);
  }
  map.set(key, value);
}

export async function fetchQuranSources(): Promise<QuranSource[]> {
  const { data, error } = await supabase
    .from('quran_sources')
    .select(
      'source_id, language_code, language_name, direction, author, source_platform, license, publication_approved'
    )
    .eq('publication_approved', true);
  if (error) throw error;
  return (data ?? []) as QuranSource[];
}

export async function fetchSurahList(): Promise<QuranSurah[]> {
  const { data, error } = await supabase
    .from('quran_surahs')
    .select('surah_number, name_ar, name_latin, verse_count, has_opening_basmala')
    .order('surah_number');
  if (error) throw error;
  return (data ?? []) as QuranSurah[];
}

export async function fetchVerses(
  surahNumber: number,
  ayahNumbers: number[]
): Promise<Map<number, QuranVerse>> {
  const result = new Map<number, QuranVerse>();
  const missing: number[] = [];
  for (const ayah of ayahNumbers) {
    const cached = verseCache.get(`${surahNumber}:${ayah}`);
    if (cached) result.set(ayah, cached);
    else missing.push(ayah);
  }
  if (missing.length > 0) {
    const { data, error } = await supabase
      .from('quran_verses')
      .select('surah_number, ayah_number, arabic_text, pronunciation, has_embedded_basmala')
      .eq('surah_number', surahNumber)
      .in('ayah_number', missing);
    if (error) throw error;
    for (const row of (data ?? []) as QuranVerse[]) {
      result.set(row.ayah_number, row);
      putBounded(verseCache, `${surahNumber}:${row.ayah_number}`, row);
    }
  }
  return result;
}

export async function fetchTranslations(
  surahNumber: number,
  languageCode: string,
  ayahNumbers: number[]
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const missing: number[] = [];
  for (const ayah of ayahNumbers) {
    const cached = translationCache.get(`${languageCode}:${surahNumber}:${ayah}`);
    if (cached) result.set(ayah, cached.translation_text);
    else missing.push(ayah);
  }
  if (missing.length > 0) {
    const { data, error } = await supabase
      .from('quran_translations')
      .select('surah_number, ayah_number, language_code, source_id, translation_text')
      .eq('surah_number', surahNumber)
      .eq('language_code', languageCode)
      .in('ayah_number', missing);
    if (error) throw error;
    for (const row of (data ?? []) as QuranTranslation[]) {
      result.set(row.ayah_number, row.translation_text);
      putBounded(translationCache, `${languageCode}:${surahNumber}:${row.ayah_number}`, row);
    }
  }
  return result;
}

export async function fetchBasmalaPronunciation(surahNumber: number): Promise<string | null> {
  const cached = basmalaCache.get(surahNumber);
  if (cached != null) return cached;
  const { data, error } = await supabase
    .from('quran_opening_basmala')
    .select('surah_number, pronunciation')
    .eq('surah_number', surahNumber)
    .maybeSingle();
  if (error) throw error;
  const pronunciation = (data as { surah_number: number; pronunciation: string } | null)?.pronunciation ?? null;
  if (pronunciation != null) putBounded(basmalaCache, surahNumber, pronunciation);
  return pronunciation;
}
