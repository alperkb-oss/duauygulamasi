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
- Voice direction: exclusively light, peaceful, pastel aesthetics; warm ivory/natural cream surfaces; no dark mode anywhere in newly branded or themed areas.

## Visual design & UX direction

- **Natural theme (Phase 3J.2, applied globally)**: light pastel design system replaced the dark theme app-wide. Approved palette tokens as CSS variables + `natural` scale in Tailwind config: bg #F8F6EF, sage #E8EFE5, mint #E4F0EC, sand #F3EBDD, sky #EDF1F5, ivory #FFFDF8, teal accent #176E65, text #344A43, secondary #526B5D, border #E0E5DC, muted gold #B5A052.
- **Quick-access surface tokens (Phase 3J.3, user-specified)**: Quran #F0E3CE, Tasbih #DCECE5, Qibla Finder #DFEAF3, Prayer Library #F1E9D9, Reading Plans #E0E9D8, Quran Stories #EBE3F0 — integrated into centralized tokens (stylesheet + Tailwind config), not hardcoded in components.
- Dashboard quick-access cards use distinct pastel backgrounds (never identical ivory); icons ~28px in small ivory badges; visual hierarchy: logo header → quick-access band → daily plan/progress, each with section labels.
- Logo prominence improved via sizing only; original asset untouched. Shadows minimized app-wide.
- Daily quote placeholder hidden on dashboard (component kept intact, no translation keys removed); no unfinished features or fabricated content shown anywhere.
- Token architecture prepared for future light themes (default: Natural); no theme selector implemented.
- Strategy: existing color class names re-pointed to light values (role-aware mapping where names were "inverted"); built-in `emerald` scale also remapped pastel. Avoid hardcoded colors in components.
- Surface semantics: Quran/reading → ivory/sand; dhikr/tasbih → soft mint; plans/progress → sage; prayer times/location → sky blue.
- Teal reserved for icons, selected states, links, small accents; compact primary buttons may use solid teal for accessibility. Tasbih pulse animation glows soft teal; count digits plain ink (no glow).
- Style rules: soft rounded corners, subtle borders, minimal shadows, no neon/strong gradients/excessive decoration; warm ivory over pure white; visible keyboard focus states; WCAG AA contrast for text/buttons/forms on every pastel surface. Dark overlays → translucent warm ink veil.
- Amiri font covers Arabic-script languages via `html[dir='rtl']`; Inter covers Latin/Cyrillic; bn/pa use system fallbacks. Arabic religious text stays RTL regardless of UI language; logical CSS properties prevent clipping/overflow.
- RTL: five RTL languages (ar, prs, fa, ps, ur); `document.documentElement.dir` toggles; back-chevrons flip via Tailwind `rtl:rotate-180`.
- Brand assets: original `public/wird_logo.png` (2000×2000, untouched); derived `icon-192.png`, `icon-512.png`.
- Lucide icons, Tailwind classes, `@/` path alias.

## Decisions, constraints & rationale

- Single i18n system: `I18nProvider` (lang/setLang/t/isRTL), `'app-language'` localStorage, `detectLanguage()`; 230 keys × 15 locales with type-enforced parity; 2 pre-existing harmless duplicate keys in `TranslationKey` union.
- Locale dictionaries: tr/en/ar/de/fr in `src/lib/translations.ts`; other 10 in `src/lib/locales/`.
- Locale-aware dates via shared `localeTag()` helper in `src/lib/i18n.tsx`.
- Stack: React 18 + Vite 5 + TypeScript, JSX + Tailwind + lucide-react only; Supabase backend.
- Phase 3J.1 (complete): branding applied to `AuthModal.tsx`, `Dashboard.tsx`, translations, locale files, `index.html`, `manifest.json`, `sw.js`.
- Phase 3J.2 (complete): global light pastel Natural theme. Central token layer in stylesheet + Tailwind config; hardcoded dark one-offs converted in auth modals, dhikr counter (progress ring strokes), tasbih (mint LCD-style card, teal circle button with gold ring), plans/prayer times/personal library/settings/confirm dialog/personal entry form (error states lightened, amber chips → sand). Fixes applied for duplicate className props in Tasbih. No theme selector added.
- Phase 3J.3 (visual additions applied): six quick-access surface tokens added centrally; Dashboard quick-access cards restyled with distinct pastels + 28px icons; header logo enlarged; shadows softened; DailyQuote usage removed from dashboard rendering (component preserved). Typecheck + build pass.
- Standing restrictions honored: no DB/Supabase/migration/RLS changes, no auth/counter/plan/progress/prayer-time logic changes, no home page redesign, no nav item changes, no religious content or localization architecture changes.
- DB state (as of Phase 3I): 14 migration files vs 13 applied; Quran tables created outside migration history; reconciliation migration (incl. REVOKE ALL on five Quran tables) written but **not executed**.
- Quran tables live: `quran_sources` (16), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872); ~95,350 rows have no seed migration or backup (restore documented in `supabase/seed_data/README.txt`).
- Known gap: `quran_translations` lacks FK to verses/basmala; RLS enabled with zero policies (default deny).
- Workflow discipline: phases restrict changes to named files; no DB writes, no migration application, no publishing, no auto-advancing phases.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck` — both pass (pre-existing >500 kB chunk + Browserslist warnings).

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm unspecified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in UI (reader deferred); multi-translation selection implied by 88k+ rows?
- Open: FK from `quran_translations` to verses/basmala; Quran data backfill as seed migration vs documented restore step.
- Open: Phase 3K scope; pending reconciliation migration still unexecuted.
- Open: visual verification of Natural theme + 3J.3 dashboard changes (pastel contrast per surface, RTL rendering, icon sizing, logo prominence) — no browser in env; typecheck + build only. User should verify in Preview.
- Open: future light themes beyond Natural — token architecture ready, selector not yet requested.
- Open: when real daily content becomes available, reintroduce the hidden DailyQuote component.