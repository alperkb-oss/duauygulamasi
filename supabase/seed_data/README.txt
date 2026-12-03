STAGING ONLY — not approved for public release.
UTF-8 CSV. Arabic text copied verbatim from supplied Tanzil Uthmani 1.1; original file and copyright notice included. Preserve attribution and link https://tanzil.net/.
114 surahs, 6236 numbered verses, 112 opening basmala metadata rows, 88872 translations (14 x 6348, including ayah 0).
Translations with ayah_number=0 refer to opening basmala, not numbered verses; use a separate opening translation relation or a unified passage key table before adding foreign keys. Do not FK these directly to numbered verses.
Arabic first verse includes opening basmala for 112 surahs. Render the prefix separately without changing stored text; never duplicate it. Fatiha 1:1 is a numbered verse; surah 9 has no opening basmala.
Pronunciation and translations preserved verbatim from Excel. No semantic or license clearance implied. All publication_approved=false. Malay author spelling retained from workbook pending confirmation.
No existing database records modified. Import only into new staging tables with explicit mapping and validation.
