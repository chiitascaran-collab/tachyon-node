#!/bin/bash
# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
# tachyon-release-clean.sh - Part 2 guide, 16.4
# Copies the build image to /root/release/tachyon-node-<version>.img and cleans the copy for
# release. The build image itself is never changed. Run as root in openSUSE (WSL), with the build
# chroot closed (tachyon-leave.sh).
set -eu
VER=${TACHYON_VERSION:-0.1}
SRC=${TACHYON_IMG:-/root/tachyon-system.img}
REL=/root/release
IMG=$REL/tachyon-node-$VER.img
MNT=/mnt/rel
INSIDE=/run/tachyon-release-inside.sh     # in openSUSE's /run, which the chroot sees: nothing lands in the image
LP=""; OK=0

say() { printf '\n\033[1;33m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mSTOPPED: %s\033[0m\n' "$*" >&2; exit 1; }

# Attach partition 3 (the root file system) by its offset: works without udev partition nodes.
p3_loop() {
  local s n
  read -r s n < <(sfdisk -d "$1" | sed -n 's/.*3 : start= *\([0-9]*\), size= *\([0-9]*\).*/\1 \2/p') || true
  [ -n "${s:-}" ] || return 1
  losetup -f --show -o $(( s * 512 )) --sizelimit $(( n * 512 )) "$1"
}

unmount_all() {
  cd /
  for d in run sys proc dev; do
    findmnt "$MNT/$d" >/dev/null 2>&1 && { umount -R "$MNT/$d" 2>/dev/null || umount -Rl "$MNT/$d"; }
  done
  if findmnt "$MNT" >/dev/null 2>&1; then
    umount "$MNT" || { echo "Still in use:"; fuser -vm "$MNT" || true; return 1; }
  fi
  [ -n "$LP" ] && losetup -d "$LP" 2>/dev/null; LP=""
  rm -f "$INSIDE"
}
on_exit() {
  [ "$OK" = 1 ] && return
  echo; echo "Undoing the mounts..."
  if findmnt "$MNT" >/dev/null 2>&1; then
    chroot "$MNT" mariadb-admin -u root shutdown >/dev/null 2>&1 || true; sleep 2
  fi
  unmount_all || true
  printf '\033[1;31mThe release copy is incomplete. Your build image is unchanged.\nFix the problem above, then run this script again (it starts from a fresh copy).\033[0m\n'
}
trap on_exit EXIT

# ---------------------------------------------------------------- checks
say "Checks"
[ "$(id -u)" = 0 ] || die "run this as root in openSUSE"
[ -f "$SRC" ] || die "$SRC not found"
findmnt /mnt/tachyon >/dev/null 2>&1 && die "the build image is open: leave the chroot (exit) and run /root/tachyon-leave.sh"
[ -z "$(losetup -j "$SRC")" ] || die "the build image is still attached ($(losetup -j "$SRC" | cut -d: -f1)): run /root/tachyon-leave.sh"
findmnt "$MNT" >/dev/null 2>&1 && die "$MNT is in use: unmount it first (see 16.4)"
pgrep -x mariadbd >/dev/null && die "a MariaDB server is running in openSUSE: stop it first"
pgrep -af qemu-system | grep -q "$(basename "$SRC")" && die "QEMU is using the build image: shut that VM down"
for t in sfdisk losetup fstrim; do command -v $t >/dev/null || die "$t is missing (zypper install util-linux)"; done
mkdir -p "$REL" "$MNT"
ls "$REL"/tachyon-node-"$VER".* >/dev/null 2>&1 && {
  echo "Old $VER release files in $REL:"; ls -lh "$REL"/tachyon-node-"$VER".*
  read -rp "Delete them and start fresh? [y/N] " a; [[ "$a" =~ ^[Yy] ]] || die "kept the old files"
  rm -f "$REL"/tachyon-node-"$VER".* "$REL"/SHA256SUMS-"$VER"
}
NEED=$(du -B1 "$SRC" | cut -f1); AVAIL=$(df -B1 --output=avail "$REL" | tail -1)
[ "$AVAIL" -gt $(( NEED + 2*1024*1024*1024 )) ] || die "not enough space in $REL: need $(( NEED/1073741824 + 2 )) GB, have $(( AVAIL/1073741824 )) GB"
echo "OK: build image closed, $(( AVAIL/1073741824 )) GB free."

# ---------------------------------------------------------------- copy and open
say "1/4 Copying the build image (a few minutes)"
cp --sparse=always "$SRC" "$IMG"
LP=$(p3_loop "$IMG") || die "no partition 3 found in $IMG"
mount "$LP" "$MNT"
[ -x "$MNT/bin/bash" ] || die "partition 3 doesn't look like the Tachyon system"
for d in dev proc sys run; do mount --rbind "/$d" "$MNT/$d"; done
mount --make-rslave "$MNT"
echo "Copy: $IMG (root file system on $LP)"

# Tachyon Updates needs the Tachyon repositories in pacman.conf (15.5 takes it from pacman.conf.pacnew)
if ! grep -q '^\[tachyon-core\]' "$MNT/etc/pacman.conf" 2>/dev/null; then
  if grep -q '^\[tachyon-core\]' "$MNT/etc/pacman.conf.pacnew" 2>/dev/null; then
    mv -f "$MNT/etc/pacman.conf.pacnew" "$MNT/etc/pacman.conf"
    echo "Fixed in the copy: /etc/pacman.conf now has the Tachyon repositories (from pacman.conf.pacnew). Fix the build image too (15.5)."
  else
    die "the image's /etc/pacman.conf has no Tachyon repositories, so Tachyon Updates can't work: redo 15.5 in the build image"
  fi
fi
grep -q '^Server *= *https://' "$MNT/etc/pacman.d/tachyon-mirrorlist" 2>/dev/null \
  || die "the image's /etc/pacman.d/tachyon-mirrorlist has no https Server line (a test line from 15.6 left in?): reinstall tachyon-base (15.5)"
PN=$(find "$MNT/etc" "$MNT/srv/www/tachyon" -name '*.pacnew' 2>/dev/null | sed "s|^$MNT||")
[ -z "$PN" ] || { echo "Note: these package files are waiting (15.5 takes them):"; echo "$PN"; }

# ---------------------------------------------------------------- the cleanup inside the copy
cat > "$INSIDE" << 'INSIDE_EOF'
#!/bin/bash
set -eu
VER=$1; DB_UP=0
say() { printf '\n\033[1;33m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mSTOPPED: %s\033[0m\n' "$*" >&2; exit 1; }
stop_db() {
  [ "$DB_UP" = 1 ] || return 0
  mariadb-admin -u root shutdown >/dev/null 2>&1 || true
  for i in $(seq 30); do pgrep -x mariadbd >/dev/null || break; sleep 1; done
  DB_UP=0
}
trap stop_db EXIT

say "2/4 Databases and the Tachyon apps' data"
if [ -d /srv/mariadb/mysql ]; then
  install -dm755 -o mariadb -g mariadb /run/mariadb
  mariadbd-safe --user=mariadb >/dev/null 2>&1 &
  DB_UP=1
  for i in $(seq 120); do mariadb-admin -u root ping >/dev/null 2>&1 && break; sleep 1; done
  mariadb-admin -u root ping >/dev/null 2>&1 || die "MariaDB didn't start; see: tail /srv/mariadb/*.err"
  if mariadb -u root -N -e "SHOW DATABASES LIKE 'tachyon'" | grep -q .; then
    for t in $(mariadb -u root -N -e "SHOW TABLES" tachyon); do
      mariadb -u root -e "SET FOREIGN_KEY_CHECKS=0; TRUNCATE TABLE \`$t\`;" tachyon
    done
    echo "  emptied tachyon (test contacts, chats, settings and saved keys)"
  fi
  # The exoplanet catalog is public data: kept, so the app works offline from the first start
  N=$(mariadb -u root -N -e "SELECT COUNT(*) FROM tachyon_exoplanets.planets" 2>/dev/null || echo 0)
  echo "  exoplanet catalog kept: $N planets"
  if [ "$(mariadb -u root -N -e "SELECT COUNT(*) FROM mysql.user WHERE User='tachyon'")" != 0 ]; then
    mariadb -u root -e "ALTER USER 'tachyon'@'localhost' IDENTIFIED BY '$(openssl rand -hex 24)';"
    echo "  test password of the 'tachyon' database user retired"
  fi
  stop_db
  rm -f /srv/mariadb/*.err /srv/mariadb/*.pid
  echo "MariaDB stopped."
else
  echo "No MariaDB data folder: skipping the databases."
fi
# Each installation makes its own password and encryption key (16.1); downloaded AI models stay out of the image
rm -f /etc/tachyon/db.php /etc/tachyon/secret.key
rm -rf /var/lib/tachyon/models/* /var/lib/tachyon/oracle/*

say "Package manager: keyring and cache"
if command -v pacman >/dev/null 2>&1; then
  pacman -Dk 2>&1 | tail -3 || true
  rm -rf /etc/pacman.d/gnupg /var/cache/pacman/pkg/* /var/lib/tachyon-updates/*   # each computer makes its own keyring
else
  echo "pacman isn't installed (Part 15): this release has no package manager."
fi

say "3/4 General cleanup"
id builder >/dev/null 2>&1 && { userdel -r builder 2>/dev/null || userdel builder; rm -rf /home/builder; }
rm -f /etc/sudoers.d/90-builder-build-only /etc/sudoers.d/xorg
rm -rf /build /root/* /root/.bash_history /home/*/.bash_history /tmp/* /var/tmp/*
rm -f /etc/ssh/ssh_host_* /etc/resolv.conf
: > /etc/machine-id      # empty: a fresh ID at first boot, but not "first boot" (no systemd preset reset)
BROKEN=$(find /etc/systemd/system /etc/systemd/user -xtype l 2>/dev/null || true)
if [ -n "$BROKEN" ]; then echo "Removing broken service links:"; echo "$BROKEN" | sed 's/^/  /'; echo "$BROKEN" | xargs -r rm -f; fi
rm -rf /var/lib/tachyon/*-done /var/log/journal/*
passwd -l root >/dev/null
# Fresh system caches, so nothing is rebuilt per user at the first login
command -v fc-cache >/dev/null && fc-cache -sf
command -v update-mime-database >/dev/null && update-mime-database /usr/share/mime
command -v glib-compile-schemas >/dev/null && glib-compile-schemas /usr/share/glib-2.0/schemas
for t in /usr/share/icons/*/; do [ -f "$t/index.theme" ] && gtk-update-icon-cache -qf "$t"; done
command -v update-desktop-database >/dev/null && update-desktop-database -q /usr/share/applications
ldconfig
sed -i "s/^VERSION=.*/VERSION=\"$VER\"/; s/^VERSION_ID=.*/VERSION_ID=\"$VER\"/; s/^PRETTY_NAME=.*/PRETTY_NAME=\"Tachyon Node $VER\"/" /etc/os-release
[ -f /etc/lsb-release ] && sed -i "s/^DISTRIB_RELEASE=.*/DISTRIB_RELEASE=\"$VER\"/; s/^DISTRIB_DESCRIPTION=.*/DISTRIB_DESCRIPTION=\"Tachyon Node $VER\"/" /etc/lsb-release

echo
echo "Check:"
echo "  builder account:   $(id builder >/dev/null 2>&1 && echo 'STILL THERE' || echo removed)"
echo "  /root:             $( [ -z "$(ls /root)" ] && echo "empty (shell settings kept)" || ls /root | tr '\n' ' ')"
echo "  first-boot marks:  $(ls /var/lib/tachyon/ 2>/dev/null | grep -c done) left (0 expected)"
echo "  database settings: $( [ -e /etc/tachyon/db.php ] && echo 'STILL THERE' || echo removed)"
echo "  encryption key:    $( [ -e /etc/tachyon/secret.key ] && echo 'STILL THERE' || echo 'removed (each computer makes its own)')"
echo "  AI models:         $(ls /var/lib/tachyon/models 2>/dev/null | wc -l) (0 expected)"
echo "  root password:     $(passwd -S root | awk '{print ($2=="L"||$2=="LK")?"locked":"NOT LOCKED"}')"
echo "  machine ID:        $( [ -s /etc/machine-id ] && echo 'NOT EMPTY' || echo 'empty (new ID at first boot)')"
echo "  version:           $(grep ^PRETTY_NAME /etc/os-release)"
echo "  pacman keyring:    $( [ -d /etc/pacman.d/gnupg ] && echo 'STILL THERE' || echo 'removed (each computer makes its own)')"
echo "  first-boot units:  $(systemctl is-enabled tachyon-firstboot tachyon-setup tachyon-db-init tachyon-pacman-keyring 2>/dev/null | tr '\n' ' ')"
INSIDE_EOF
chmod 755 "$INSIDE"
chroot "$MNT" /bin/bash "$INSIDE" "$VER"

# ---------------------------------------------------------------- close
say "4/4 Trimming and closing the copy"
fstrim -v "$MNT" || true
unmount_all || die "the copy couldn't be unmounted (see the list above); close what uses it and run: umount $MNT; losetup -d \$(losetup -j $IMG | cut -d: -f1)"
OK=1
printf '\n\033[1;32mDone: %s is cleaned and closed.\033[0m\nNext (16.5): /root/tachyon-release-pack.sh\n' "$IMG"
