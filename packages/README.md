# Tachyon Node packages

Recipes (PKGBUILDs) for the Tachyon Node package repositories. Guide: **Part 2, Part 15** (setup and publishing).

| Folder | Builds | Repository |
|---|---|---|
| `pacman/` | pacman 7.1.0, so pacman can update itself | `tachyon-core` |
| `tachyon-keyring/` | the public signing key (`tachyon.gpg`, `tachyon-trusted`, made by `build-host/tachyon-repo.sh key`) | `tachyon-core` |
| `tachyon-base/` | pacman settings, Tachyon Updates, `tachyon-update`, the update timer, notifications, pacman hooks. Build with `TACHYON_REPO_URL` set | `tachyon-core` |
| `tachyon-apps/` | the Tachyon apps from `apps/` | `tachyon-apps` |

Third-party apps go in `tachyon-extra`, one folder each, following the rules below.

## Rules

1. **`depends=(tachyon-base)`.** The release's own libraries are always there. Name other packages only if they exist in the repositories.
2. **Never install onto the system while building.** `make install` becomes `make DESTDIR="$pkgdir" install` (`meson install --destdir`, `cmake --install --prefix` with `DESTDIR`).
3. **`/etc` files go in `backup=()`**, so users' changes are kept (`.pacnew`). `tachyon-repo.sh check` warns about any that aren't.
4. **No file in two packages.** `tachyon-repo.sh check` refuses to stage a repository where that happens.
5. **Library version changes** (`libfoo.so.3` to `.so.4`): rebuild and publish everything that uses the library at the same time.
6. **Raise the version for every change:** `pkgver` for new upstream or app versions, `pkgrel` for a rebuild of the same version.
7. **Test before publishing:** `tachyon-repo.sh serve` plus a test VM pointed at it (guide 15.6).
8. **The private signing key never leaves openSUSE root's GnuPG and its backup.** Not in the image, not in Git.
