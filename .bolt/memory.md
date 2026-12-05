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
- Migrations: repo now has **14** migration files (13 original + `20261205120000_quran_schema_reconciliation.sql`, unapplied) vs 13 applied in live DB. The five Quran tables were originally created outside migration history (drift); reconciliation migration written but **not executed**.
- Quran tables (verified, live): `quran_sources` (16 rows), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872).
- DB types live in `src/lib/supabase.ts`; Quran table types appended in supabase.ts during reconciliation prep.
- Known referential gap (confirmed via audit): `quran_translations` has FKs only to `quran_surahs` and `quran_sources(source_id, language_code)` — no FK to `quran_verses`/`quran_opening_basmala`. Deleting/renaming a verse or basmala key orphans translations silently (validation trigger only fires on translation INSERT/UPDATE).
- Audit gap: the reconciliation migration contains **no explicit REVOKEs** (PUBLIC/anon/authenticated). Live DB is safe via RLS-with-zero-policies (default deny) and no grants to anon/authenticated, but the file itself lacks revokes.
- Security posture: RLS enabled with zero policies on Quran tables; privileges held only by `postgres`/`service_role`.
- Quran row data (~95k records) has no seed migration; **no backup file exists** — only a documented backup/restore procedure (`supabase/seed_data/README.txt`).
- Audit-confirmed clean scope: only the migration file, `src/lib/supabase.ts`, and `supabase/seed_data/README.txt` changed; no dependency or unrelated app file modifications.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck`; TypeScript typechecking is part of the workflow.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm not yet specified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in the UI (reader, verse lookup, translation display?) and whether 88k+ translation rows imply multi-translation selection.
- Open: whether explicit REVOKE statements should be added to the reconciliation migration before applying.
- Open: whether to add FK from `quran_translations` to verses/basmala (or soft-key enforcement) to close the orphaning gap.
- Open: whether the Quran data backfill will become a seed/data migration or a documented restore step.
- Open: Phase 3J execution of the pending reconciliation migration.