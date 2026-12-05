# Project memory

## Product intent & audience

- Turkish-language mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- Audience: Turkish-speaking Muslim users seeking structured worship tracking and habit building.
- Quran data infrastructure in backend indicates a likely Quran reading/translation feature direction.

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
- Repo has 14 migration files (13 applied in live DB) vs 13 applied; Quran tables were created outside migration history (drift); reconciliation migration written but **not executed** (Phase 3J pending).
- Quran tables (verified, live): `quran_sources` (16 rows), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872).
- DB types live in `src/lib/supabase.ts`; Quran table types appended during reconciliation prep.
- Known referential gap: `quran_translations` has FKs only to `quran_surahs` and `quran_sources(source_id, language_code)` — no FK to `quran_verses`/`quran_opening_basmala`; deleting verses/basmala keys orphans translations silently.
- Reconciliation migration now includes explicit `REVOKE ALL PRIVILEGES ... FROM PUBLIC, anon, authenticated` for all five Quran tables (added in Phase 3I, not yet applied). Live DB already safe via RLS-with-zero-policies (default deny).
- Security posture: RLS enabled with zero policies on Quran tables; privileges held only by `postgres`/`service_role`.
- Quran row data (~95k records) has no seed migration and **no backup file** — only a documented backup/restore procedure (`supabase/seed_data/README.txt`).
- Workflow discipline: phases restrict changes to named files only; no execution, no typecheck/build reruns unless requested.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck`.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm not yet specified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in the UI (reader, verse lookup, translation display?) and whether 88k+ translation rows imply multi-translation selection.
- Open: whether to add FK from `quran_translations` to verses/basmala (or soft-key enforcement) to close the orphaning gap.
- Open: whether the Quran data backfill will become a seed/data migration or a documented restore step.
- Open: Phase 3J execution of the pending reconciliation migration.