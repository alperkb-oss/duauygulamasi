# Project memory

## Product intent & audience

- Turkish-language mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- Audience: Turkish-speaking Muslim users seeking structured worship tracking and habit building.
- Quran data infrastructure exists in the backend, indicating a likely Quran reading/translation feature direction.

## Brand personality & voice

- Spiritual, calm, respectful; Turkish-language UI throughout.

## Visual design & UX direction

- Spiritual dark theme; mobile-first layout and interactions.
- React 18 + Vite 5 + TypeScript, Tailwind classes, lucide-react icons, `@/` path alias.

## Decisions, constraints & rationale

- PWA architecture for mobile installability/offline use.
- Manual completion bypass exists so users can correct missed prayers without streak-lock.
- Stack constrained to JSX + Tailwind + React hooks + lucide-react; no extra UI/icon packages unless needed.
- Supabase is the active backend data layer; read-only SQL inspection used for audits.
- Migrations: 13 repo migration files match the 13 applied DB migrations one-to-one. The five Quran tables were created **outside** migration history (drift).
- Quran tables (verified, live): `quran_sources` (16 rows), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872).
- DB types live in `src/lib/supabase.ts` (Prayer, PrayerPurposeLink, EducationalRow, PurposeGroup, PersonalLibraryEntry, ReadingPlan, PlanDetail, UserDailyProgress, etc.); no types exist for the five Quran tables. Only "quran" reference is the `RecommendationBasis` union value.
- Agreed non-destructive sync plan (not yet executed): idempotent `CREATE TABLE/INDEX IF NOT EXISTS` migration reproducing live schema + matching TS types in `supabase.ts`. Known blocker: row data (~95k records) has no seed migration; fresh DBs would have empty Quran tables.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck`; TypeScript typechecking is part of the workflow.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm not yet specified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in the UI (reader, verse lookup, translation display?) and whether 88k+ translation rows imply multi-translation selection.
- Unconfirmed: RLS policies on Quran tables; whether app reads go through the Supabase client.
- Open: whether the Quran data backfill will become a seed/data migration or a documented restore step.