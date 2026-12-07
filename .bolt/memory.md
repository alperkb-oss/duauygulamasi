# Project memory

## Product intent & audience

- Turkish-origin mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- Now a 15-language app: tr, en, ar, de, fr, bn, jv, prs, id, fa, ms, pa, ps, tg, ur — broad Muslim-world audience beyond Turkey.
- Quran data infrastructure in backend indicates a future Quran reading/translation feature (not yet built; explicitly deferred).

## Brand personality & voice

- Spiritual, calm, respectful; UI fully localized with native language names in the selector.
- Religious content kept distinct from interface translations; no fabricated or machine-translated scripture.

## Visual design & UX direction

- Spiritual dark theme (unchanged by mandate); mobile-first layout and interactions.
- Amiri font covers Arabic-script languages via `html[dir='rtl']` CSS rule; Inter covers Latin/Cyrillic; bn/pa use system fallbacks. No new fonts or dependencies.
- RTL support: exactly five RTL languages (ar, prs, fa, ps, ur); `document.documentElement.dir` toggles; back-chevron icons flip via Tailwind `rtl:rotate-180`.
- Arabic religious text stays RTL regardless of interface language (independent text direction).
- Lucide icons, Tailwind classes, `@/` path alias.

## Decisions, constraints & rationale

- Single i18n system extended, not duplicated: `I18nProvider` (lang/setLang/t/isRTL), `'app-language'` localStorage persistence, `detectLanguage()`.
- 230 translation keys × 15 locales with full parity enforced by typing each locale module as `TranslationDict`; `TranslationKey` union has 2 pre-existing harmless duplicates (`library.transliteration`, `library.basis`).
- Locale dictionaries: tr/en/ar/de/fr inline in `src/lib/translations.ts`; other 10 in `src/lib/locales/{bn,jv,id,ms,tg,pa,fa,prs,ps,ur}.ts`.
- Script requirements honored: pa = Gurmukhi, tg = Cyrillic, jv = Latin; fa and prs, id and ms are separate dictionaries.
- Locale-aware dates via shared `localeTag()` helper in `src/lib/i18n.tsx` (BCP47 tags + safe fallback), used by PrayerTimes, DailyQuote, Dashboard.
- No DB schema changes for localization; existing persistence mechanism preserved.
- Stack: React 18 + Vite 5 + TypeScript, JSX + Tailwind + lucide-react only; Supabase backend.
- DB state (from Phase 3I): 14 migration files vs 13 applied; Quran tables created outside migration history; reconciliation migration (incl. REVOKE ALL on five Quran tables) written but **not executed**.
- Quran tables live: `quran_sources` (16), `quran_surahs` (114), `quran_verses` (6,236), `quran_opening_basmala` (112), `quran_translations` (88,872); ~95,350 rows have no seed migration or backup file (only documented restore procedure in `supabase/seed_data/README.txt`).
- Known referential gap: `quran_translations` lacks FK to verses/basmala — silent orphaning risk.
- Security: RLS enabled with zero policies on Quran tables (default deny); privileges only `postgres`/`service_role`.
- Workflow discipline: phases restrict changes to named files; no DB writes, no migration application, no publishing, no auto-advancing to next phase.
- Phase 3J restrictions honored: no DB changes, no Quran reader, no business-logic changes, no theme redesign, no 3K start.
- Tooling: `dev`, `build`, `preview`, `lint`, `typecheck` — both typecheck and build pass (build's >500 kB chunk warning pre-existing).

## Open questions & assumptions

- Assumed: priority dashboard ranks plans by missed/stale status (algorithm unspecified).
- Unresolved: offline sync, notifications, or prayer-time APIs needed?
- Unresolved: how Quran tables surface in UI (reader deferred); whether multi-translation selection is implied by 88k+ translation rows.
- Open: FK from `quran_translations` to verses/basmala to close orphaning gap.
- Open: Quran data backfill as seed migration vs documented restore step.
- Open: Phase 3K scope; pending reconciliation migration still unexecuted.
- User to visually verify RTL rendering in Preview (env has no browser; verification was script-based only).