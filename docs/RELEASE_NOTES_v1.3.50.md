# Liney 1.3.50

## Fixed
- Linux packages (pacman, DEB, RPM, AppImage) no longer ship group- or world-writable files. 1.3.48 and earlier builds could install `/opt/Liney/liney`, `chrome-sandbox` and other files as writable by every local user. Updating to 1.3.50 restores safe permissions.

## Packaging
- An `afterPack` step strips shared write bits, and release verification now fails if any package contains them.
