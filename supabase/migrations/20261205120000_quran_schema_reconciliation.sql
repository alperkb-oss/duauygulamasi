-- Phase 3I: Quran schema reconciliation.
--
-- Reproduces the Quran schema that exists in the live database but was
-- originally created outside migration history. Statements are idempotent
-- (IF NOT EXISTS / CREATE OR REPLACE) so running this migration against the
-- existing live database is a no-op for tables, data, and security settings.
--
-- Security posture (must match live DB):
--   - RLS enabled on all five tables, no policies: anon/authenticated have no
--     access (default deny). Only service_role and postgres hold privileges.
--   - No grants to anon or authenticated are included, ever.

-- ============================================================================
-- Validation functions (created before tables so triggers can reference them)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.quran_validate_verse()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.quran_surahs s
        WHERE s.surah_number = NEW.surah_number
          AND NEW.ayah_number <= s.verse_count
    ) THEN
        RAISE EXCEPTION 'Invalid Quran verse number';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.quran_validate_translation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
    IF NEW.ayah_number = 0 THEN
        IF NOT EXISTS (
            SELECT 1
            FROM public.quran_opening_basmala b
            WHERE b.surah_number = NEW.surah_number
        ) THEN
            RAISE EXCEPTION 'Invalid basmala reference';
        END IF;
    ELSE
        IF NOT EXISTS (
            SELECT 1
            FROM public.quran_verses v
            WHERE v.surah_number = NEW.surah_number
              AND v.ayah_number = NEW.ayah_number
        ) THEN
            RAISE EXCEPTION 'Invalid verse reference';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- ============================================================================
-- Tables (order matters for foreign keys)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.quran_sources (
    source_id text NOT NULL,
    language_code text NOT NULL,
    language_name text NOT NULL,
    direction text NOT NULL,
    author text,
    source_platform text,
    source_url text,
    license text,
    commercial_use_status text,
    verification_status text,
    publication_approved boolean NOT NULL DEFAULT false,
    CONSTRAINT quran_sources_pkey PRIMARY KEY (source_id),
    CONSTRAINT quran_sources_source_id_language_code_key UNIQUE (source_id, language_code),
    CONSTRAINT quran_sources_direction_check CHECK (direction = ANY (ARRAY['LTR'::text, 'RTL'::text]))
);

CREATE TABLE IF NOT EXISTS public.quran_surahs (
    surah_number integer NOT NULL,
    name_ar text NOT NULL,
    name_latin text NOT NULL,
    verse_count integer NOT NULL,
    has_opening_basmala boolean NOT NULL,
    CONSTRAINT quran_surahs_pkey PRIMARY KEY (surah_number),
    CONSTRAINT quran_surahs_surah_number_check CHECK (surah_number >= 1 AND surah_number <= 114),
    CONSTRAINT quran_surahs_verse_count_check CHECK (verse_count >= 1 AND verse_count <= 286),
    CONSTRAINT quran_surahs_check CHECK (has_opening_basmala = (surah_number <> ALL (ARRAY[1, 9])))
);

CREATE TABLE IF NOT EXISTS public.quran_verses (
    surah_number integer NOT NULL,
    ayah_number integer NOT NULL,
    arabic_text text NOT NULL,
    pronunciation text NOT NULL,
    has_embedded_basmala boolean NOT NULL,
    CONSTRAINT quran_verses_pkey PRIMARY KEY (surah_number, ayah_number),
    CONSTRAINT quran_verses_arabic_text_check CHECK (length(btrim(arabic_text)) > 0),
    CONSTRAINT quran_verses_pronunciation_check CHECK (length(btrim(pronunciation)) > 0),
    CONSTRAINT quran_verses_ayah_number_check CHECK (ayah_number >= 1 AND ayah_number <= 286),
    CONSTRAINT quran_verses_check CHECK (has_embedded_basmala = ((ayah_number = 1) AND (surah_number <> ALL (ARRAY[1, 9])))),
    CONSTRAINT quran_verses_surah_number_fkey FOREIGN KEY (surah_number)
        REFERENCES public.quran_surahs(surah_number)
);

CREATE TABLE IF NOT EXISTS public.quran_opening_basmala (
    surah_number integer NOT NULL,
    pronunciation text NOT NULL,
    CONSTRAINT quran_opening_basmala_pkey PRIMARY KEY (surah_number),
    CONSTRAINT quran_opening_basmala_pronunciation_check CHECK (length(btrim(pronunciation)) > 0),
    CONSTRAINT quran_opening_basmala_surah_number_check CHECK (surah_number <> ALL (ARRAY[1, 9])),
    CONSTRAINT quran_opening_basmala_surah_number_fkey FOREIGN KEY (surah_number)
        REFERENCES public.quran_surahs(surah_number)
);

CREATE TABLE IF NOT EXISTS public.quran_translations (
    surah_number integer NOT NULL,
    ayah_number integer NOT NULL,
    language_code text NOT NULL,
    source_id text NOT NULL,
    translation_text text NOT NULL,
    CONSTRAINT quran_translations_pkey PRIMARY KEY (surah_number, ayah_number, language_code, source_id),
    CONSTRAINT quran_translations_translation_text_check CHECK (length(btrim(translation_text)) > 0),
    CONSTRAINT quran_translations_ayah_number_check CHECK (ayah_number >= 0 AND ayah_number <= 286),
    CONSTRAINT quran_translations_check CHECK (ayah_number > 0 OR surah_number <> ALL (ARRAY[1, 9])),
    CONSTRAINT quran_translations_language_code_check CHECK (language_code = ANY (ARRAY[
        'tr'::text, 'en'::text, 'de'::text, 'fr'::text, 'bn'::text, 'jv'::text,
        'prs'::text, 'id'::text, 'fa'::text, 'ms'::text, 'pa'::text, 'ps'::text,
        'tg'::text, 'ur'::text
    ])),
    CONSTRAINT quran_translations_source_id_language_code_fkey FOREIGN KEY (source_id, language_code)
        REFERENCES public.quran_sources(source_id, language_code),
    CONSTRAINT quran_translations_surah_number_fkey FOREIGN KEY (surah_number)
        REFERENCES public.quran_surahs(surah_number)
);

-- ============================================================================
-- Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS quran_translations_language_idx
    ON public.quran_translations USING btree (language_code, surah_number, ayah_number);

CREATE INDEX IF NOT EXISTS quran_translations_source_idx
    ON public.quran_translations USING btree (source_id);

-- ============================================================================
-- Triggers
-- ============================================================================

DROP TRIGGER IF EXISTS quran_verse_validation ON public.quran_verses;
CREATE TRIGGER quran_verse_validation
    BEFORE INSERT OR UPDATE ON public.quran_verses
    FOR EACH ROW
    EXECUTE FUNCTION public.quran_validate_verse();

DROP TRIGGER IF EXISTS quran_translation_validation ON public.quran_translations;
CREATE TRIGGER quran_translation_validation
    BEFORE INSERT OR UPDATE ON public.quran_translations
    FOR EACH ROW
    EXECUTE FUNCTION public.quran_validate_translation();

-- ============================================================================
-- Security configuration
-- ============================================================================

ALTER TABLE public.quran_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_surahs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_verses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_opening_basmala ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_translations ENABLE ROW LEVEL SECURITY;

-- Deliberately NO policies and NO grants to anon/authenticated.
-- Default deny under RLS: anon and authenticated cannot read or write.
-- Privileges on the live tables are held only by postgres and service_role
-- (implicit owner + Supabase default grant, not re-stated here to avoid
-- widening access).
