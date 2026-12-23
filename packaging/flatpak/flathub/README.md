# Flathub submission draft

**Do not submit `com.cyoriasmp.liney.yml` from this folder.** Checked 2026-12-23
against the [Flathub requirements](https://docs.flathub.org/docs/for-app-authors/requirements):

- Flathub manifests must not contain AI-generated or AI-assisted content, and AI
  tools must not open or automate submission PRs or write their text. This draft
  was co-authored by an AI (commit a966f5f), so a maintainer has to write a new
  manifest by hand.
- AI-generated code or packaging material elsewhere in the app must be disclosed
  in the submission. Reviewers may reject based on its extent.
- Source-available apps must be built entirely from source, without network
  access during the build. Extracting the release DEB, as the draft does, is not
  accepted.

Open items (issue #80):

- Manifest written by a maintainer, building from source with all dependencies
  declared as sources.
- Native helpers: use `npm run electron:helpers:source` (or the same Cargo
  builds), never `electron:helpers`, which downloads prebuilt binaries.
- License files installed to `$FLATPAK_DEST/share/licenses/$FLATPAK_ID`.
- App ID: use `dev.cytechteam.liney` (the draft still has the old
  `com.cyoriasmp.liney`). Verification needs
  `https://cytechteam.dev/.well-known/org.flathub.VerifiedApps.txt`.
- Name and icon must not imply affiliation with LINE.
- At least one real screenshot in the metainfo, linked at a tag or commit.
- Justify or remove `--no-sandbox` and the PipeWire filesystem access.
- Test with `flatpak-builder` and `flatpak-builder-lint`.
