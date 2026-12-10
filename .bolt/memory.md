# Project memory

## Product intent & audience

- Turkish-origin mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- 15-language app: tr, en, ar, de, fr, bn, jv, prs, id, fa, ms, pa, ps, tg, ur — broad Muslim-world audience.
- Official brand name: lowercase `wird`, unchanged across all 15 languages.
- Quran data infrastructure exists in backend; Quran reading/translation feature explicitly deferred.

## Brand personality & voice

- Spiritual, calm, respectful; UI fully localized with native language names in the selector.
- Brand identity per Phase 3J.1: lowercase "wird" everywhere; supplied logo asset is authoritative — never redrawn, recolored, or recreated; original teal background preserved within the logo itself.
- Future design direction: exclusively light, peaceful, pastel colors; warm ivory/natural cream backgrounds; no dark mode; no dark full-screen backgrounds in newly branded areas.

## Visual design & UX direction

- Global spiritual dark theme remains unchanged for now (redesign deferred); newly branded surfaces (dashboard header, auth modal) use warm ivory styling.
- Amiri font covers Arabic-script languages via `html[dir='rtl']` CSS rule; Inter covers Latin/Cyrillic; bn/pa use system fallbacks.
- RTL: five RTL languages (ar, prs, fa, ps, ur); `document.documentElement.dir` toggles; back-chevrons flip via Tailwind `rtl:rotate-180`. Arabic religious text stays RTL regardless of interface language.
- Brand assets: original `public/wird_logo.png` (2000×2000, untouched); derived `public/icon-192.png` and `icon-512.png`; old SVG icons removed.
- Lucide icons, Tailwind classes, `@/` path alias.

## Decisions, constraints & rationale

- Single i18n system: `I18nProvider` (lang/setLang/t/isRTL), `'app-language'` localStorage, `detectLanguage()`; 230 keys × 15 locales with type-enforced parity; 2 pre-existing harmless duplicate keys in `TranslationKey` union.
- Locale dictionaries: tr/en/ar/de/fr in `src/lib/translations.ts`; other 10 in `src/lib/locales/`. Only app-name references changed for rebrand; no other translation content modified.
- Locale-aware dates via shared `localeTag()` helper in `src/lib/i18n.tsx`.
- Stack: React 18 + Vite 5 + TypeScript, JSX + Tailwind + lucide-react only; Supabase backend.
- Phase 3J.1 (complete): branding applied to `AuthModal.tsx`, `Dashboard.tsx`, `translations.ts`, 10 locale files, `index.html`, `manifest.json`, `sw.js`. Metadata/manifest use `wird`, ivory background/theme colors, PNG icons. SW cached-asset list updated; SW logic, routes, manifest ID, start URL, scope unchanged. No splash-screen implementation existed.
- Restrictions honored in 3J.1: no DB/Supabase/migration/RLS changes, no auth logic changes, no feature changes (prayer times, counters, plans, library), no home page redesign, no global theme redesign, no deployment.
- DB state (as of Phase 3I): 14 migration files vs 13 applied; Quran tables created outside migration history; reconciliation migration (incl. REVOKE ALL on five Quran tables) written but **not executed**.
- Quran tables live: `quran_sources` (16), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872); ~95,350 rows have no seed migration or backup (restore procedure documented in `supabase/seed_data/README.txt`).
- Known gap: `quran_translations` lacks FK to verses/basmala; RLS enabled with zero policies (default deny).
- Workflow discipline: phases restrict changes to named files; no DB writes, no migration application, no publishing, no auto-advancing phases.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck` — both pass (pre-existing >500 kB chunk + Browserslist warnings).

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm unspecified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in UI (reader deferred); multi-translation selection implied by 88k+ rows?
- Open: FK from `quran_translations` to verses/basmala; Quran data backfill as seed migration vs documented restore step.
- Open: Phase 3K scope; pending reconciliation migration still unexecuted.
- Open: visual verification of new branding and RTL rendering — no browser in env; script-based checks only. User should verify in Preview.