STAGING ONLY — not approved for public release.
UTF-8 CSV. Arabic text copied verbatim from supplied Tanzil Uthmani 1.1; original file and copyright notice included. Preserve attribution and link https://tanzil.net/.
114 surahs, 6236 numbered verses, 112 opening basmala metadata rows, 88872 translations (14 x 6348, including ayah 0).
Translations with ayah_number=0 refer to opening basmala, not numbered verses; use a separate opening translation relation or a unified passage key table before adding foreign keys. Do not FK these directly to numbered verses.
Arabic first verse includes opening basmala for 112 surahs. Render the prefix separately without changing stored text; never duplicate it. Fatiha 1:1 is a numbered verse; surah 9 has no opening basmala.
Pronunciation and translations preserved verbatim from Excel. No semantic or license clearance implied. All publication_approved=false. Malay author spelling retained from workbook pending confirmation.
No existing database records modified. Import only into new staging tables with explicit mapping and validation.

QURAN DATA BACKUP / RESTORE REQUIREMENT (Phase 3I)
The 95,350 Quran records (quran_sources 16, quran_surahs 114, quran_verses 6236,
quran_opening_basmala 112, quran_translations 88872) live only in the database.
The schema reconciliation migration (20261205120000_quran_schema_reconciliation.sql)
recreates structure only — it contains NO data. A separate, explicit backup and
restore procedure is required before any environment rebuild:
  1. Backup: dump the five quran_* tables with data (e.g. COPY or pg_dump
     --table 'quran_*' with --data-only) and store the dump with the rest of
     the project assets.
  2. Restore: after applying migrations to a fresh database, load the dump
     (data-only) in dependency order — quran_surahs, then quran_verses /
     quran_opening_basmala / quran_sources, then quran_translations — so FKs
     and validation triggers pass.
  3. Verify after restore: row counts must equal the figures above; spot-check
     that triggers accept valid rows (they fire on INSERT).
Never re-import from the CSVs as the primary restore path; the database dump is
the source of truth once imported.
