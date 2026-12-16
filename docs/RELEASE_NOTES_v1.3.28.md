## Liney 1.3.28

### Fixed
- **OpenChat tab**: the “Leave OpenChat room” action is back in the chat list context menu.
- **Merge duplicate chats**: the merge dialog now renders in a portal above the chat panels instead of being trapped under the chat list stacking context.
- **Chat context menu hover**: menu items now show a visible hover highlight in both light and dark themes (the missing `--hover` colour token also fixes New Chat hover states).

### Verification
- 518 automated tests pass; release gate passes (typecheck, lint, engine bundle and Electron renderer build).

**Full Changelog**: https://github.com/Cytech-Team/Liney/compare/v1.3.27...v1.3.28
