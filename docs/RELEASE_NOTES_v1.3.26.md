## Liney 1.3.26

### Fixed
- **Group chats: sending images and other media** no longer fails with `getLastE2EEPublicKeys ... E2EE_RETRY_PLAIN` ("member settings off"). When a group has a member with Letter Sealing off, Liney now falls back to LINE's plaintext media upload flow while keeping replies and forwards intact (#78).

### Verification
- 510 automated tests pass; release gate passes (typecheck, lint, engine bundle and Electron renderer build).

**Full Changelog**: https://github.com/Cytech-Team/Liney/compare/v1.3.25...v1.3.26
