# Project memory

## Product intent & audience

- Turkish-origin mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- 15-language app: tr, en, ar, de, fr, bn, jv, prs, id, fa, ms, pa, ps, tg, ur — broad Muslim-world audience.
- Official brand name: lowercase `wird`, unchanged across all 15 languages.
- Quran data infrastructure exists in backend; Quran reading/translation feature explicitly deferred.

## Brand personality & voice

- Spiritual, calm, respectful; UI fully localized with native language names in the selector.
- Lowercase "wird" everywhere; supplied logo asset is authoritative — never redrawn, recolored, or recreated; must stay unchanged in every theme.
- Voice direction: exclusively light, peaceful, pastel aesthetics; warm ivory/cream surfaces; dark mode explicitly out of scope.

## Visual design & UX direction

- **Six selectable light pastel themes (Phase 3J.4, default Natural)**, exact approved IDs/values:
  - Natural (bg #F8F6EF, surface #E8EFE5, accent #176E65, Plans #E0E9D8, Library #F1E9D9, Prayer #DFEAF3, Tasbih #DCECE5)
  - Earth (#FAF5EC / #EDE1CF / #806447 / #E6DCC8 / #F1E2CE / #E9DFD4 / #E1E5D6)
  - Sky (#F3F7FA / #E0EAF1 / #416D86 / #DDE8EF / #E9EDF4 / #D4E4EF / #DDECE9)
  - Sage (#F2F6EF / #DCE9D8 / #496E50 / #D8E6D3 / #E9E9D9 / #DFE9E4 / #D2E6DB)
  - Lavender (#F7F4FA / #EAE2F1 / #75618D / #E5DDF0 / #F0E3E8 / #E0E5F2 / #E6E8F0)
  - Sunlight (#FFF9EC / #F3E6C7 / #876B32 / #F2E5C8 / #F5E0CB / #EEEBDD / #E5EBD5)
- Turkish theme names: Doğal, Toprak, Gökyüzü, Adaçayı, Lavanta, Gün Işığı; translated in all 15 locales.
- Architecture: one centralized CSS-variable token set; each theme redefines the full token block in single stylesheet blocks; Tailwind config and legacy aliases repointed to variables — no per-theme components, no hardcoded colors in components.
- Applied via `data-theme` attribute on root; instant switch, local persistence, Natural fallback on invalid value, anti-flash boot script before render.
- Approved dashboard design (Phase 3J.3) preserved — no redesign of approved cards, logo size, spacing, or plan sections. Hierarchy: logo header → prayer summary → quick-access band → daily plan/progress.
- State colors (success/error/warning/disabled/focus) semantically distinct from decorative theme colors; selected indicator uses check + ring, not color alone.
- Style rules: soft rounded corners, subtle borders, minimal shadows, no neon/strong gradients; warm ivory over pure white; visible focus states; WCAG AA contrast (4.5:1 / 3:1); dark overlays → translucent warm ink veil.
- Per-theme softer accent tones for hover/secondary where main accent too dark on pastel; body inks ~8:1+, secondary ≥4.5:1 (computed from palette).
- Surface semantics: Quran/reading → ivory/sand; dhikr/tasbih → mint; plans/progress → sage; prayer times/location → sky. Teal-family accents reserved for icons, selected states, links.
- Amiri for Arabic-script languages via `html[dir='rtl']`; Inter for Latin/Cyrillic; bn/pa system fallbacks. Five RTL languages (ar, prs, fa, ps, ur); back-chevrons flip via `rtl:rotate-180`; logical CSS properties.
- Brand assets: original `public/wird_logo.png` (2000×2000, untouched); derived icon-192/512.png.
- Lucide icons, Tailwind classes, `@/` path alias per `.bolt/prompt`.

## Decisions, constraints & rationale

- Cost discipline: no runtime AI/LLM calls; client-side calc where accurate; no unapproved paid services; dedupe simultaneous requests; reuse cached data; no uncontrolled retries; report new external dependencies.
- Single i18n system: `I18nProvider` (lang/setLang/t/isRTL), `'app-language'` localStorage, `detectLanguage()`; 15 locales with type-enforced parity; 2 pre-existing harmless duplicate keys. Dictionaries: tr/en/ar/de/fr in `src/lib/translations.ts`, other 10 in `src/lib/locales/`; shared `localeTag()` in `src/lib/i18n.tsx`.
- Stack: React 18 + Vite 5 + TypeScript, JSX + Tailwind + lucide-react only; Supabase backend. Theme system: CSS variables + Tailwind config + small registry/boot script; no new dependencies.
- **Phase 3J.5A — prayer-time bug fixed with live API evidence:**
  - Root cause: manual locations saved city+country only (no coordinates); app queried AlAdhan v1 `timings/{date}?city=...&country=...`, which rejects city lookups (HTTP 400 "Please specify a latitude and longitude."). AUTO (coordinate) path was always fine.
  - Fix: city lookups use `/timingsByCity/{date}` (verified 200 for Istanbul/Ankara/Berlin); in-flight request dedupe (dashboard + detail share one request); response validation (malformed timings/missing timezone throw, never cached as success); sequence tokens in hook prevent stale responses overwriting newer data; retry re-runs correct path; AUTO fallback reads latest location at resolution time.
  - Country-specific calculation methods preserved (e.g. method 13 Turkey, method 3 Germany); existing safeguards for unavailable times and tomorrow's Fajr intact.
- Prayer-time data: free AlAdhan API; one request per location per day plus tomorrow's, deduplicated, cached 7 days. No new services/costs.
- Standing restrictions: no DB/Supabase/migration/RLS changes, no auth/counter/plan/progress/prayer-calc/business-logic/service-worker changes, no dashboard redesign, no nav/route changes, no religious content changes, no reverse geocoding or countdowns yet, no deploy.
- DB state (as of Phase 3I): 14 migration files vs 13 applied; Quran tables created outside migration history; reconciliation migration (incl. REVOKE ALL on five Quran tables) written but not executed. Quran tables: sources 16, surahs 114, verses 6,236, basmala 112, translations 88,872; ~95,350 rows lack seed migration/backup (restore in `supabase/seed_data/README.txt`). `quran_translations` lacks FK; RLS enabled with zero policies.
- Workflow discipline: phases restrict changes to named files; no DB writes or auto-advancing phases.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck` — typecheck + build pass after 3J.5A; pre-existing >500 kB chunk + Browserslist warnings remain.

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm unspecified).
- Unresolved: offline sync, notifications, or additional prayer-time APIs needed?
- Unresolved: how Quran tables surface in UI (reader deferred); multi-translation selection implied by 88k+ rows?
- Open: FK from `quran_translations` to verses/basmala; Quran data backfill as seed migration vs documented restore; reconciliation migration still unexecuted.
- Open: Phase 3J.5 remainder (reverse geocoding + prayer countdown) pending.
- Open: user verification needed in Preview (no browser in env): location picker UI flow, geolocation permission, reload-with-saved-location, retry after real failure, dashboard/detail consistency, RTL rendering esp. ar/ur, all six themes visually, anti-flash behavior.
- Open: when real daily content becomes available, reintroduce the hidden DailyQuote component.