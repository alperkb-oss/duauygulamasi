# Project memory

## Product intent & audience

- Turkish-origin mobile-first PWA for tracking advanced Islamic prayer (namaz) plans, Esma-ul Husna, and dhikr routines.
- Core features: plan management, smart priority dashboard, advanced dhikr counter, manual completion bypass.
- 15-language app: tr, en, ar, de, fr, bn, jv, prs, id, fa, ms, pa, ps, tg, ur — broad Muslim-world audience.
- Official brand name: lowercase `wird`, unchanged across all 15 languages.
- Quran reading feature shipped in Phase 3K.2 (reader live; reading plans/progress deferred to Phase 3L).

## Brand personality & voice

- Spiritual, calm, respectful; UI fully localized with native language names in the selector.
- Lowercase "wird" everywhere; supplied logo asset authoritative — never redrawn or recolored.
- Light, peaceful, pastel aesthetics only; dark mode out of scope.

## Visual design & UX direction

- **Six light pastel themes (default Natural):** Natural (#F8F6EF/#E8EFE5/#176E65), Earth (#FAF5EC/#806447), Sky (#F3F7FA/#416D86), Sage (#F2F6EF/#496E50), Lavender (#F7F4FA/#75618D), Sunlight (#FFF9EC/#876B32); per-theme surface tints for Plans/Library/Prayer/Tasbih sections. Turkish names: Doğal, Toprak, Gökyüzü, Adaçayı, Lavanta, Gün Işığı; translated in all 15 locales.
- Architecture: centralized CSS-variable token set per theme in single stylesheet blocks; Tailwind config repointed to variables; no hardcoded colors in components. Applied via `data-theme` attribute, instant switch, local persistence, Natural fallback, anti-flash boot script.
- Approved dashboard design (Phase 3J.3) preserved — no redesign of cards, logo, spacing, plan sections. Hierarchy: logo header → prayer summary → quick-access band → daily plan/progress.
- Style rules: soft rounded corners, subtle borders, minimal shadows, no neon/gradients; warm ivory over pure white; WCAG AA (4.5:1/3:1); selected state = check + ring, not color alone.
- Surface semantics: Quran/reading → ivory/sand; dhikr → mint; plans → sage; prayer → sky. Teal accents for icons/selected states/links.
- Amiri for Arabic via `html[dir='rtl']`; Inter for Latin/Cyrillic; bn/pa system fallbacks. Five RTL UI languages (ar, prs, fa, ps, ur); back-chevrons flip via `rtl:rotate-180`; logical CSS properties.
- Lucide icons, Tailwind classes, `@/` path alias per `.bolt/prompt`.

## Decisions, constraints & rationale

- Cost discipline: no runtime AI/LLM calls, no unapproved paid services, dedupe requests, reuse caches, no uncontrolled retries, report new dependencies. No external Quran APIs.
- Single i18n system: `I18nProvider`, `'app-language'` localStorage, 15 locales with type-enforced parity; dictionaries in `src/lib/translations.ts` (tr/en/ar/de/fr) + `src/lib/locales/` (10 others). `t()` takes no interpolation args — compose strings inline.
- Stack: React 18 + Vite 5 + TS, Supabase backend; no new dependencies.
- Prayer-time fix (3J.5A): city lookups use AlAdhan `/timingsByCity/{date}`; coordinate lookups use `/timings/{date}`; dedupe, validation, sequence tokens. Country-specific methods preserved. AlAdhan free, cached 7 days.
- **Phase 3K.2 — Quran reader implemented:**
  - Files: `src/lib/quranService.ts` (bounded in-memory cache, FIFO max 600 entries/each, verses keyed `surah:ayah`, translations `lang:surah:ayah`), `src/lib/quranLanguages.ts` (UI→DB code identity map), `src/components/QuranReader.tsx` (single shared reader).
  - Entry points: Dashboard quick-access card (BookOpen) + Library "Kur'an" section, both opening the same page (`'quran'` in App.tsx).
  - Sliding 3-ayah window: selected ayah is always first; ±1 nav; clipped at surah end, never crosses surahs; Previous/Next disabled at boundaries; no auto surah transition.
  - Basmala: opening Arabic embedded in ayah 1 text (`has_embedded_basmala`) — never duplicated; pronunciation from `quran_opening_basmala` (112 rows), translation at ayah 0; labeled "Opening Basmala" block only when window starts at ayah 1 of a basmala surah (Al-Fatiha and At-Tawbah excluded; An-Naml 27:30 internal basmala untouched).
  - Copy/share: starting ayah only, visible sections only, with surah reference + translator + license; Clipboard API + `execCommand` fallback; Web Share API with AbortError handling and copy fallback; explicit 2.5 s success/error feedback, no silent success.
  - Guest access works (read-only).
  - 19 new translation keys (`nav.quran` + `quran.*`), parity across all 15 dictionaries.
  - Per navigation only 2–3 small queries (window verses, window translations + ayah 0 if basmala, basmala pronunciation); sequence token prevents stale responses.
- Standing restrictions: no DB/Supabase/migration/RLS changes, no auth/counter/plan/progress/prayer-calc/service-worker changes, no dashboard redesign, no nav/route changes, no religious content changes, no deploy. Phase 3L explicitly excludes reading plans/progress (displaying ayahs must not mark read or generate progress records).
- DB state: 14 migration files vs 13 applied; Quran tables created outside migration history; reconciliation migration (incl. REVOKE ALL on five Quran tables) written but unexecuted. Quran data: 16 sources, 114 surahs, 6,236 verses, basmala 112, translations 88,872; ~95,350 rows lack seed migration (restore docs in `supabase/seed_data/README.txt`). `quran_translations` lacks FK; RLS enabled, zero policies. All 16 sources `publication_approved = true`.
- Workflow: phases restrict changes to named files; no DB writes or auto-advancing phases.
- Tooling: typecheck + build pass after 3K.2; pre-existing >500 kB chunk + Browserslist warnings remain.

## Open questions & assumptions

- **Data discrepancy:** `pa` (Punjabi) Quran source stored as LTR Gurmukhi, not RTL Shahmukhi as brief anticipated; reader follows stored metadata — user decision pending.
- Unverified without live queries: whether every basmala surah's ayah 1 text actually embeds the basmala (reader trusts `has_embedded_basmala`).
- Browser verification pending in Preview: navigation/window boundaries, RTL rendering (esp. ar/ur), basmala blocks, copy/share on real devices, all six themes, anti-flash.
- Assumed: priority dashboard ranks plans by missed/stale status (algorithm unspecified).
- Unresolved: offline sync, notifications, additional prayer-time APIs.
- Open: FK for `quran_translations`; Quran data backfill as seed migration vs documented restore; reconciliation migration unexecuted.
- Open: Phase 3J.5 remainder (reverse geocoding + prayer countdown); Phase 3L (reading plans/progress) upcoming.
- Open: reintroduce hidden DailyQuote component when real daily content exists.