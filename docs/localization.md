# Localization

## Supported locales

The interface uses `ru`, `en`, `ko`, `zh`, and `ja`. Keep short interface labels in `src/i18n.tsx`; do not put catalog descriptions in that dictionary.

## Catalog content

Long descriptions belong to content records and are localized independently from the interface. Album source copy supplied for SEVENTEEN is in `src/data/albumTranslations.ts`, keyed by release date. Add a locale entry there without replacing the Korean source or the existing Russian description. Album display resolves in this order:

1. A translation matching the selected locale.
2. The existing Russian description when Russian is selected.
3. The Korean source text when it is available.
4. The Russian description as a final fallback.

The album dialog identifies when it is showing Korean source text because the selected locale is not translated yet.

## Scaling the catalog

The date-keyed file is a bridge for the current built-in SEVENTEEN discography. For records managed in PostgreSQL, the durable model should store localized fields with each record (for example JSONB shaped as `{ "en": { "description": "..." }, "ko": { "description": "..." } }`). The admin editor should expose one locale tab per language and save only fields entered for that locale. Missing translations should remain empty and use the source-language fallback at display time; machine translations should be marked as drafts until reviewed.

Avoid duplicating unchanged names, track titles, dates, and credits into every locale. Keep those shared fields once, and translate only editorial copy and labels that need localization.
