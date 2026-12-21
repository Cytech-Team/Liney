# Flathub submission draft

`com.cyoriasmp.liney.yml` is a self-contained manifest for a PR to `flathub/flathub`
(issue #80). Open items before submitting:

- Test with `flatpak-builder --user --install --force-clean build com.cyoriasmp.liney.yml`.
- aarch64: the release publishes x86_64 only, so the manifest is x86_64-only.
- App ID `com.cyoriasmp.liney` needs a domain/namespace Flathub can verify.
- The metainfo `<releases>` list is stale (0.1.5) and the license is `LicenseRef-proprietary`
  while the repo ships TLL-1.1; Flathub reviewers will check both.
- `--no-sandbox` in `liney-electron.sh` and the PipeWire filesystem access will be questioned in review.
- Flathub PRs must be opened from the maintainers' own GitHub account.
