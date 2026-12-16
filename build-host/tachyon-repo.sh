#!/bin/bash
# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
# tachyon-repo.sh - the Tachyon Node package repository on the build host (openSUSE; Part 2 guide, Part 15)
#   tachyon-repo.sh tools                     copy repo-add and its libraries out of the mounted image (once per pacman version)
#   tachyon-repo.sh key                       create the signing key (once), back it up, export the public part
#   tachyon-repo.sh add <repo> <pkg files>    sign packages and add them to tachyon-core, tachyon-apps or tachyon-extra
#   tachyon-repo.sh remove <repo> <names>     take packages out of a repository
#   tachyon-repo.sh init                      an empty, signed list for each repository that has none yet
#   tachyon-repo.sh check                     signatures, overlapping files, /etc files, dependencies
#   tachyon-repo.sh list                      what each repository holds
#   tachyon-repo.sh stage                     copy the repository to H:\TachyonNode\repo-upload for uploading
#   tachyon-repo.sh serve                     serve it on port 8080, for a test VM (Server = http://10.0.2.2:8080/$repo/$arch)
#   tachyon-repo.sh online                    check what the web server serves against the local copy
# openSUSE has no pacman, so "tools" borrows repo-add (a bash script) and makepkg's shell libraries from
# the Tachyon image; signing uses openSUSE's own gpg. The private signing key lives only in openSUSE
# root's GnuPG keyring and its backup. Never in the image, never in Git.
set -u
REPO=${TACHYON_REPO_DIR:-/root/tachyon-repo/0}
UPLOAD=${TACHYON_REPO_UPLOAD:-/mnt/h/TachyonNode/repo-upload/0}
KEYBACKUP=${TACHYON_KEY_BACKUP:-/mnt/h/TachyonNode/keys}
SRC=${TACHYON_SRC:-/build/src/tachyon-node}
IMGROOT=${TACHYON_ROOT:-/mnt/tachyon}
TOOLS=/root/tachyon-tools
URL=${TACHYON_REPO_URL:-}
UID_NAME=${TACHYON_KEY_UID:-Tachyon Node Packages <packages@tachyon.invalid>}
REPOS="tachyon-core tachyon-apps tachyon-extra"
ARCH=x86_64
export LIBRARY=$TOOLS/makepkg
PATH=$TOOLS/bin:$PATH

die() { printf '\033[1;31mSTOPPED: %s\033[0m\n' "$*" >&2; exit 1; }
ok()  { printf '\033[1;32m%s\033[0m\n' "$*"; }
warn(){ printf '\033[1;33mWARNING: %s\033[0m\n' "$*"; }
need() { command -v "$1" >/dev/null || die "$1 is missing: zypper install $2"; }
fpr() {
  [ -s /root/.tachyon-signing-key ] || die "no signing key yet: run  $0 key"
  cat /root/.tachyon-signing-key
}
# repo-add/repo-remove are bash scripts that source makepkg's libraries: borrow both from the image
cmd_tools() {
  [ -x "$IMGROOT/usr/bin/repo-add" ] || die "no repo-add in $IMGROOT: mount the image (tachyon-enter.sh) after 15.2"
  need bsdtar bsdtar; need zstd zstd; need gpg gpg2
  rm -rf "$TOOLS"; mkdir -p "$TOOLS/bin"
  cp -a "$IMGROOT/usr/share/makepkg" "$TOOLS/"
  install -m755 "$IMGROOT/usr/bin/repo-add" "$TOOLS/bin/repo-add"
  ln -sf repo-add "$TOOLS/bin/repo-remove"
  sed -i "s|^LIBRARY=.*|LIBRARY=\${LIBRARY:-$TOOLS/makepkg}|" "$TOOLS/bin/repo-add"
  repo-add --version 2>&1 | head -2 && ok "repo-add ready in $TOOLS"
}
need_tools() { [ -x "$TOOLS/bin/repo-add" ] || die "run  $0 tools  first (with the image mounted)"; }
valid_repo() { case " $REPOS " in *" $1 "*) ;; *) die "repository must be one of: $REPOS" ;; esac; }

cmd_key() {
  need gpg gpg2
  if [ -s /root/.tachyon-signing-key ]; then
    echo "The signing key already exists: $(cat /root/.tachyon-signing-key)"
  else
    echo "Creating the Tachyon signing key for: $UID_NAME"
    echo "Choose a strong passphrase when asked, and keep it somewhere safe (a password manager)."
    gpg --quick-gen-key "$UID_NAME" ed25519 sign 5y || die "gpg could not create the key"
    gpg --list-secret-keys --with-colons "$UID_NAME" | awk -F: '/^fpr:/ {print $10; exit}' > /root/.tachyon-signing-key
    chmod 600 /root/.tachyon-signing-key
  fi
  local F; F=$(fpr)
  # Back up the private key (still protected by its passphrase) and a revocation certificate
  mkdir -p "$KEYBACKUP" || die "cannot create $KEYBACKUP"
  gpg --export-secret-keys --armor "$F" > "$KEYBACKUP/tachyon-signing-key-PRIVATE.asc" || die "export failed"
  cp -f "/root/.gnupg/openpgp-revocs.d/$F.rev" "$KEYBACKUP/tachyon-signing-key-revoke.rev" 2>/dev/null || true
  # The public part goes into the keyring package
  local K=$SRC/packages/tachyon-keyring
  [ -d "$K" ] || die "$K not found: copy the repository to /build/src/tachyon-node first (guide 14.2)"
  gpg --export --armor "$F" > "$K/tachyon.gpg"
  echo "$F:4:" > "$K/tachyon-trusted"
  mkdir -p "$KEYBACKUP/public" && cp -f "$K/tachyon.gpg" "$K/tachyon-trusted" "$KEYBACKUP/public/"
  ok "Signing key $F"
  echo "  private key backup: $KEYBACKUP/tachyon-signing-key-PRIVATE.asc  (keep it off the internet; copy it to a USB stick too)"
  echo "  public key:         $K/tachyon.gpg and tachyon-trusted (upload these two to Git: packages/tachyon-keyring/)"
}

cmd_add() {
  need_tools; need gpg gpg2
  local repo=${1:-}; shift || true
  valid_repo "$repo"; [ $# -gt 0 ] || die "name the package files to add"
  local F d; F=$(fpr); d=$REPO/$repo/$ARCH
  mkdir -p "$d"
  local added=()
  for p in "$@"; do
    [ -f "$p" ] || die "$p not found"
    case "$p" in *.pkg.tar.zst) ;; *) die "$p is not a package (.pkg.tar.zst)" ;; esac
    # A package belongs in exactly one repository: the system in tachyon-core, the apps in tachyon-apps
    local name other; name=$(bsdtar -xOf "$p" .PKGINFO 2>/dev/null | awk -F' = ' '$1=="pkgname"{print $2}')
    for other in $REPOS; do
      [ "$other" = "$repo" ] && continue
      [ -f "$REPO/$other/$ARCH/$other.db.tar.zst" ] || continue
      db_names "$REPO/$other/$ARCH/$other.db.tar.zst" | grep -qx "$name" && \
        die "$name is already in $other. Add it there, not to $repo (or take it out of $other first: $0 remove $other $name)"
    done
    cp -f "$p" "$d/" || die "copy failed: $p"
    rm -f "$d/${p##*/}.sig"
    gpg --batch --yes --detach-sign --no-armor -u "$F" "$d/${p##*/}" || die "signing failed: $p (wrong passphrase?)"
    # The same file already in the list: only the package file needed putting back. Running repo-add
    # --remove on it again could delete the file it has just copied (the old and new file names are the same).
    if [ -f "$d/$repo.db.tar.zst" ] && db_pkgs "$d/$repo.db.tar.zst" | grep -qx "${p##*/}"; then
      ok "${p##*/} is already in $repo's list: package file put back"
      continue
    fi
    added+=("$d/${p##*/}")
  done
  [ ${#added[@]} -gt 0 ] || { ok "Nothing new for $repo's list. Next: $0 check"; return 0; }
  # --remove deletes the replaced older version of each package; --sign signs the database too
  repo-add --sign --key "$F" --verify --remove "$d/$repo.db.tar.zst" "${added[@]}" || die "repo-add failed"
  ok "Added to $repo: ${#added[@]} package(s). Next: $0 check, then test (serve), then stage and upload."
}

cmd_init() {
  need_tools
  local F; F=$(fpr)
  for repo in $REPOS; do
    local d=$REPO/$repo/$ARCH
    if [ -f "$d/$repo.db.tar.zst" ]; then echo "$repo: has a list"; continue; fi
    mkdir -p "$d"
    # Every computer asks for all three lists: an empty repository still needs its (signed) list
    repo-add --sign --key "$F" "$d/$repo.db.tar.zst" >/dev/null || die "repo-add failed for $repo"
    ok "$repo: empty list created"
  done
}

cmd_remove() {
  need_tools
  local repo=${1:-}; shift || true
  valid_repo "$repo"; [ $# -gt 0 ] || die "name the packages to remove"
  local d=$REPO/$repo/$ARCH
  repo-remove --sign --key "$(fpr)" "$d/$repo.db.tar.zst" "$@" || die "repo-remove failed"
  for n in "$@"; do rm -fv "$d/$n"-[0-9]*.pkg.tar.zst "$d/$n"-[0-9]*.pkg.tar.zst.sig; done
}

# Package files listed in a repository database (newest versions only)
db_pkgs() { tar -xOf "$1" --wildcards '*/desc' 2>/dev/null | awk '/^%FILENAME%/{getline; print}'; }
# Package names listed in a repository database
db_names() { tar -xOf "$1" --wildcards '*/desc' 2>/dev/null | awk '/^%NAME%/{getline; print}'; }

cmd_check() {
  need bsdtar bsdtar; need gpg gpg2
  local bad=0 tmp; tmp=$(mktemp -d)
  for repo in $REPOS; do
    local d=$REPO/$repo/$ARCH db=$REPO/$repo/$ARCH/$repo.db.tar.zst
    [ -f "$db" ] || continue
    gpg --verify "$db.sig" "$db" 2>/dev/null || { warn "$repo: the database signature is bad or missing"; bad=1; }
    for f in $(db_pkgs "$db"); do
      [ -f "$d/$f" ] || { warn "$repo: $f is in the database but not in the folder"; bad=1; continue; }
      gpg --verify "$d/$f.sig" "$d/$f" 2>/dev/null || { warn "$repo: $f: signature bad or missing"; bad=1; }
      local name; name=$(bsdtar -xOf "$d/$f" .PKGINFO | awk -F' = ' '$1=="pkgname"{print $2}')
      bsdtar -tf "$d/$f" | grep -v '^\.\|/$' | sed "s|^|$repo $name |" >> "$tmp/files"
      local backup; backup=$(bsdtar -xOf "$d/$f" .PKGINFO | awk -F' = ' '$1=="backup"{print $2}')
      for e in $(bsdtar -tf "$d/$f" | grep '^etc/.*[^/]$'); do
        grep -qx "$e" <<< "$backup" || warn "$name: $e is in /etc but not in backup=() (users' changes would be lost)"
      done
      bsdtar -xOf "$d/$f" .PKGINFO | grep -q '^depend = tachyon-base' || \
        case "$name" in pacman|tachyon-base|tachyon-keyring) ;;
          *) warn "$name doesn't depend on tachyon-base (rule 1, packages/README.md)" ;; esac
    done
  done
  if [ -s "$tmp/files" ]; then
    local dup; dup=$(awk '{print $3}' "$tmp/files" | sort | uniq -d)
    if [ -n "$dup" ]; then
      bad=1; warn "files in more than one package (repository, package, file):"
      awk 'NR==FNR{d[$1]; next} ($3 in d)' <(echo "$dup") "$tmp/files" | sort -k3 | head -40
      # The same package in two repositories is the usual cause: say which, and how to fix it
      awk '{print $2, $1}' "$tmp/files" | sort -u | awk '{n[$1]=n[$1] " " $2; c[$1]++} END {for (p in c) if (c[p] > 1) print p ":" n[p]}' | sort | \
        while read -r line; do warn "${line%%:*} is in more than one repository:${line#*:}  (remove it from the wrong one: $0 remove <repository> ${line%%:*})"; done
    fi
  fi
  rm -rf "$tmp"
  [ $bad = 0 ] && ok "Repository check passed." || die "fix the problems above before publishing"
}

cmd_list() {
  for repo in $REPOS; do
    local db=$REPO/$repo/$ARCH/$repo.db.tar.zst
    echo "== $repo"
    [ -f "$db" ] && db_pkgs "$db" | sed 's/^/  /' || echo "  (empty)"
  done
}

cmd_stage() {
  need rsync rsync
  cmd_init
  cmd_check || exit 1
  mkdir -p "$UPLOAD" || die "cannot create $UPLOAD"
  # -L: the server gets real files instead of repo-add's .db -> .db.tar.zst links
  rsync -rtL --delete --info=stats1 "$REPO/" "$UPLOAD/" || die "copy failed"
  ok "Staged in $UPLOAD"
  echo "Upload its CONTENTS (the tachyon-core, tachyon-apps, tachyon-extra folders) to the server folder"
  echo "  that TACHYON_REPO_URL/0 points to (so that ${URL:-<TACHYON_REPO_URL>}/0/tachyon-core/x86_64/tachyon-core.db exists)"
  echo "with your FTP/SFTP program (FileZilla, WinSCP). Upload the packages first and the .db/.files/.sig files last."
  echo "Then: $0 online"
}

cmd_serve() {
  echo "Serving $REPO on port 8080. In a test VM (QEMU): Server = http://10.0.2.2:8080/\$repo/\$arch"
  echo "Stop with Ctrl+C."
  cd "$REPO" && exec python3 -m http.server 8080
}

cmd_online() {
  need curl curl
  [ -n "$URL" ] || die "set TACHYON_REPO_URL (the address tachyon-base was built with)"
  URL=${URL%/}/0
  local bad=0
  for repo in $REPOS; do
    local d=$REPO/$repo/$ARCH
    [ -f "$d/$repo.db.tar.zst" ] || { warn "$repo: no list here yet (run $0 stage, then upload)"; bad=1; continue; }
    local l r; l=$(sha256sum < "$d/$repo.db.tar.zst" | cut -c1-64)
    r=$(curl -fsSL "$URL/$repo/$ARCH/$repo.db" | sha256sum | cut -c1-64)
    if [ "$l" = "$r" ]; then ok "$repo: the server has the current database"; else warn "$repo: the server's database differs (not uploaded yet?)"; bad=1; fi
    curl -fsSI "$URL/$repo/$ARCH/$repo.db.sig" >/dev/null || { warn "$repo: $repo.db.sig is missing on the server"; bad=1; }
    for f in $(db_pkgs "$d/$repo.db.tar.zst"); do
      curl -fsSI "$URL/$repo/$ARCH/$f" >/dev/null || { warn "$repo: $f is missing on the server"; bad=1; }
    done
  done
  [ $bad = 0 ] && ok "Online repository matches." || exit 1
}

[ "$(id -u)" = 0 ] || die "run as root in openSUSE"
case "${1:-}" in
  tools) cmd_tools ;;
  key) cmd_key ;;
  init) cmd_init ;;
  add) shift; cmd_add "$@" ;;
  remove) shift; cmd_remove "$@" ;;
  check) cmd_check ;;
  list) cmd_list ;;
  stage) cmd_stage ;;
  serve) cmd_serve ;;
  online) cmd_online ;;
  *) sed -n '4,15p' "$0"; exit 1 ;;
esac
