# Project memory

## Product intent & audience

- Turkish-language mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- Audience: Turkish-speaking Muslim users seeking structured worship tracking and habit building.
- Quran-related data infrastructure now exists in the backend (sources, surahs, verses, basmala variants, translations), indicating a likely Quran reading/translation feature direction.

## Brand personality & voice

- Spiritual, calm, respectful; Turkish-language UI throughout.

## Visual design & UX direction

- Spiritual dark theme; mobile-first layout and interactions.
- Built with React 18 + Vite 5 + TypeScript, Tailwind classes, lucide-react icons, `@/` path alias.

## Decisions, constraints & rationale

- PWA architecture for mobile installability/offline use.
- Manual completion bypass exists so users can correct missed prayers without being locked out by streak logic.
- Stack constrained to JSX + Tailwind + React hooks + lucide-react; no extra UI/icon packages unless needed.
- Supabase is the active backend data layer; direct SQL queries against it are used for inspection (read-only).
- Supabase public schema contains Quran data tables (verified): `quran_sources` (16 rows), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872) — counts match canonical Quran structure.
- Tooling includes `dev`, `build` (tsc + production build), `preview`, `lint`, and `typecheck` scripts; TypeScript typechecking is part of the workflow.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm not yet specified).
- Unresolved: whether offline sync, notifications, or prayer-time APIs are needed.
- Unresolved: how the Quran tables will surface in the UI (reader, verse lookup, translation display?) and whether translation rows (88k+) imply a multi-translation selection feature.
- Unconfirmed: RLS policies on the Quran tables; whether app reads go through Supabase client directly.