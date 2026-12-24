# Flathub submission draft

**Do not submit `dev.cytechteam.Liney.yml` from this folder.** This manifest was
drafted with AI assistance and extracts the release DEB; Flathub does not accept
either for a source-available app.

Flathub requirements checked 2026-12-23
([for-app-authors/requirements](https://docs.flathub.org/docs/for-app-authors/requirements)):

- Flathub manifests must not contain AI-generated or AI-assisted content, and AI
  tools must not open or automate submission PRs or write their text. A
  maintainer has to write a new manifest by hand under their own GitHub account.
- AI-generated code or packaging material elsewhere in the app must be disclosed
  in the submission.
- Source-available apps must be built entirely from source, without network
  access during the build. Extracting the release DEB, as this draft does, is not
  accepted.

Open items for the maintainer-written manifest (issue #80):

- Build the Electron app, engine and all native helpers from source with every
  dependency declared as a source, then install license files to
  `/app/share/licenses/$FLATPAK_ID/`.
- Native helpers: use `npm run electron:helpers:source` (or the same Cargo
  builds), never `electron:helpers`, which downloads prebuilt binaries. The
  helper sources live in `native/liney-helpers` (MIT-licensed copy from tag
  `v0.1.3`, with its own `LICENSE`), `native/liney-screen-wayland` and
  `native/liney-screen-x11`; vendor the Cargo crates for the offline Flatpak
  build.
- Install the project `LICENSE` (TLL-1.1) and `native/liney-helpers/LICENSE`
  (MIT).
- Domain/App ID verification: use `dev.cytechteam.Liney` and publish
  `https://cytechteam.dev/.well-known/org.flathub.VerifiedApps.txt` listing that
  ID.
- Add at least one real screenshot to the metainfo, linked at a tag or commit.
  Metainfo license and release history are refreshed to TLL-1.1 and the latest
  release, but the screenshot is still missing.
- Justify or remove `--no-sandbox`, the PipeWire filesystem access, and
  `--filesystem=~/.var/app/com.cyoriasmp.liney` (only for the one-time data
  migration from the old app ID).
- aarch64 is not published yet; either declare the manifest x86_64-only or add
  aarch64 artifacts.
- Test with `flatpak-builder` and `flatpak-builder-lint` before opening the PR.
- Open the Flathub PR from a Cytech Team maintainer's own GitHub account.
