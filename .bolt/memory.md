# Project memory

## Product intent & audience

- Turkish-language mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- Audience: Turkish-speaking Muslim users seeking structured worship tracking and habit building.

## Brand personality & voice

- Spiritual, calm, respectful; Turkish-language UI throughout.

## Visual design & UX direction

- Spiritual dark theme; mobile-first layout and interactions.
- Built with React 18 + Vite 5 + TypeScript, Tailwind classes, lucide-react icons, `@/` path alias.

## Decisions, constraints & rationale

- PWA architecture for mobile installability/offline use.
- Manual completion bypass exists so users can correct missed prayers without being locked out by streak logic.
- Stack constrained to JSX + Tailwind + React hooks + lucide-react; no extra UI/icon packages unless needed.
- Supabase client is a dependency — backend-as-a-service is the intended data layer (see assumptions).
- Tooling includes `dev`, `build` (tsc + production build), `preview`, `lint`, and `typecheck` scripts; TypeScript typechecking is part of the workflow.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm not yet specified).
- Assumed: data persists locally (storage backend unconfirmed); Supabase dependency suggests possible remote backend — needs clarification.
- Unresolved: whether offline sync, notifications, or prayer-time APIs are needed.