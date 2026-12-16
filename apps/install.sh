#!/bin/bash
# SPDX-License-Identifier: GPL-2.0-only
# Install the Tachyon apps: ./install.sh [DESTDIR]   (guidebook 14.1; the tachyon-apps package uses DESTDIR)
# Icons for the web pages come from ../branding, or from the installed Tachyon-Node icon theme.
set -euo pipefail
D=${1:-}
S=$(cd "$(dirname "$0")" && pwd)
ICONS="$S/../branding/icons/Tachyon-Node/scalable/apps"
[ -d "$ICONS" ] || ICONS=/usr/share/icons/Tachyon-Node/scalable/apps      # the theme Part 9 installed
install -dm755 "$D/srv/www/tachyon" "$D/usr/share/tachyon/lib" "$D/usr/bin" "$D/usr/sbin" "$D/usr/lib/tachyon" \
               "$D/usr/lib/systemd/system" "$D/usr/share/applications" "$D/etc/httpd/extra"
cp -r "$S/www/." "$D/srv/www/tachyon/"
install -dm755 "$D/srv/www/tachyon/assets/icons"
cp "$ICONS"/*.svg "$D/srv/www/tachyon/assets/icons/"
find "$D/srv/www/tachyon" -type d -exec chmod 755 {} + && find "$D/srv/www/tachyon" -type f -exec chmod 644 {} +
install -m644 "$S/lib/tachyon.php" "$D/usr/share/tachyon/lib/"
for f in tachyon-open tachyon-spacewx-fetch tachyon-exoplanets-sync tachyon-oracle-model; do install -m755 "$S/bin/$f" "$D/usr/bin/"; done
install -m755 "$S/bin/tachyon-oracle-llm" "$D/usr/lib/tachyon/"
install -m755 "$S/sbin/"* "$D/usr/sbin/"
install -m644 "$S/systemd/"* "$D/usr/lib/systemd/system/"
install -m644 "$S/applications/"*.desktop "$D/usr/share/applications/"
install -m644 "$S/tachyon-httpd.conf" "$D/etc/httpd/extra/tachyon.conf"
echo "Tachyon apps installed${D:+ into $D}"
