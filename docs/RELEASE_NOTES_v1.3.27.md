## Liney 1.3.27

### Fixed
- **Localization sweep**: restored Thai as the source language for screens that had been left on English keys (LINE albums, Notes, chat management and the image viewer), and removed the unused English fallback keys.
- Filled the remaining English and Traditional Chinese translations, including unknown-contact/block errors, emoji packs, updater states, settings/about labels, connection statuses, diagnostics, developer raw-message tools, auth copy and LINE service settings.
- Added English/Chinese rendering for engine-generated group activity messages and abuse-cooldown errors, and routed raw error displays through the translator.
- Added regression coverage for dictionary parity, placeholder preservation, Thai source keys and translator key coverage.

### Verification
- 516 automated tests pass; release gate passes (typecheck, lint, engine bundle and Electron renderer build).

**Full Changelog**: https://github.com/Cytech-Team/Liney/compare/v1.3.26...v1.3.27
