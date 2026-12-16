# Tachyon Node branding: wallpapers, icon theme, logo

Original artwork made for Tachyon Node, a communications and space-science distro
(ham radio, Morse, Winlink, SDR, space weather, NASA data, exoplanets, the AI Oracle).
Everything here is generated from the scripts in `source/`, so it can be re-rendered at any size.

## What's here

| Path | What it is |
|---|---|
| `wallpapers/signal-horizon/` | Concept A: Earth's limb, aurora, radio rings from a ground station (default) |
| `wallpapers/orbital-lattice/` | Concept B: exoplanet system, orbit ring that spells TACHYON NODE in Morse, transit light curve |
| `wallpapers/spectrum-waterfall/` | Concept C: SDR waterfall and FFT trace over the HF ham bands, solar field lines |
| `icons/Tachyon-Node/` | freedesktop icon theme (scalable SVG): folders, places, apps, menu categories |
| `logo/` | Mark and wordmark, SVG and PNG |
| `xfce-defaults/xsettings.xml` | Makes Tachyon-Node the default icon theme for every new user |
| `icon-preview.png` | Contact sheet of every unique icon |
| `source/` | `wall.py` (wallpapers), `icons.py` (icon theme), `sheet.py` (preview) |

Wallpaper sizes: 1366x768, 1920x1080, 1920x1200, 2560x1440, 2560x1600, 3440x1440, 3840x2160.

## Install on the Tachyon Node system (BLFS stage, as root)

Run these after Xfce (xfdesktop, xfconf, Thunar) and `gtk-update-icon-cache` (from GTK) are built.
`BR` is wherever this folder sits, for example a copy of the repo's `branding/` folder.

```bash
BR=/sources/tachyon-node/branding

# 1. Wallpapers
install -d /usr/share/backgrounds/tachyon-node
cp -v "$BR"/wallpapers/*/*.png /usr/share/backgrounds/tachyon-node/

# 2. Icon theme
cp -rv "$BR"/icons/Tachyon-Node /usr/share/icons/
gtk-update-icon-cache -f -t /usr/share/icons/Tachyon-Node

# 3. Logo (used by About dialogs, menus and the greeter)
install -Dm644 "$BR"/logo/tachyon-node-mark.svg  /usr/share/pixmaps/tachyon-node.svg
install -Dm644 "$BR"/logo/tachyon-node-wordmark.svg /usr/share/pixmaps/tachyon-node-wordmark.svg

# 4. Default icon theme for all new users
install -Dm644 "$BR"/xfce-defaults/xsettings.xml \
  /etc/xdg/xfce4/xfconf/xfce-perchannel-xml/xsettings.xml
```

### Make Signal Horizon the default wallpaper

xfdesktop shows its own built-in default image until a user picks one. The simplest
distro-wide fix is to point that default file at ours. Check the file name your Xfce
version uses first (4.18 and 4.20 use `xfce-shapes.svg`; older releases use `xfce-blue.jpg`):

```bash
ls /usr/share/backgrounds/xfce/
cd /usr/share/backgrounds/xfce
mv xfce-shapes.svg xfce-shapes.svg.orig
ln -s ../tachyon-node/tachyon-signal-horizon-1920x1080.png xfce-shapes.svg
```

xfdesktop reads the file by its contents, so a PNG behind an `.svg` name loads fine.
Use the 3840x2160 file instead if your target screens are 4K.

### Greeter background (if you build LightDM with lightdm-gtk-greeter)

```ini
# /etc/lightdm/lightdm-gtk-greeter.conf
[greeter]
background = /usr/share/backgrounds/tachyon-node/tachyon-signal-horizon-1920x1080.png
theme-name = Adwaita-dark
icon-theme-name = Tachyon-Node
default-user-image = /usr/share/pixmaps/tachyon-node.svg
```

## Try it as a normal user (no root)

```bash
mkdir -p ~/.local/share/icons ~/Pictures/Wallpapers
cp -r icons/Tachyon-Node ~/.local/share/icons/
cp wallpapers/*/*.png ~/Pictures/Wallpapers/
xfconf-query -c xsettings -p /Net/IconThemeName -s Tachyon-Node
```

Then pick a wallpaper in Settings > Desktop > Background.

## Tachyon Node workspace folders

The theme includes folder icons for the distro's own workspaces. Thunar shows them once a
folder carries the icon name as metadata (needs GIO/gvfs, which Thunar already pulls in):

```bash
for d in Radio:folder-radio SDR:folder-sdr Morse:folder-morse Winlink:folder-winlink \
         Logbook:folder-logbook Space-Weather:folder-spaceweather NASA:folder-nasa \
         Exoplanets:folder-exoplanets Code:folder-code AI-Models:folder-ai-models \
         www:folder-www Databases:folder-database Packages:folder-packages; do
  mkdir -p ~/"${d%%:*}"
  gio set ~/"${d%%:*}" metadata::custom-icon-name "${d##*:}"
done
```

To give every new user these folders, put the same loop in a first-login script
(for example `/etc/xdg/autostart/tachyon-first-login.desktop` calling a script that runs once).

## Icon names for Tachyon Node apps

Use these in each app's `.desktop` file (`Icon=` line):

| App | Icon= |
|---|---|
| AI Oracle (local GGUF or cloud models) | `tachyon-oracle` |
| Package manager / app store | `tachyon-packages` |
| Radio stream player | `tachyon-radio-streams` |
| SDR receiver / waterfall | `tachyon-sdr` |
| Ham station control (rig, CAT) | `tachyon-ham-station` |
| Morse trainer / keyer | `tachyon-morse` |
| Winlink / radio email | `tachyon-winlink` |
| Logbook | `tachyon-logbook` |
| Space weather | `tachyon-spaceweather` |
| NASA data | `tachyon-nasa-data` |
| Exoplanet database | `tachyon-exoplanets` |
| Space science workbench | `tachyon-space-science` |
| Code workspace | `tachyon-code` |
| Local web server | `tachyon-webserver` |
| MariaDB | `tachyon-mariadb` |
| Distro logo / menu button | `tachyon-node` (also `start-here`, `distributor-logo-tachyon-node`) |

Menu categories `applications-hamradio`, `applications-astronomy` and `applications-ai` are
included for custom Xfce menu sections. The theme also re-skins Terminal, Thunar, Mousepad,
Settings, Task Manager, web browser, and (best effort, by their usual icon names) Gqrx, fldigi,
WSJT-X, JS8Call, CQRLOG and Xastir. Anything else falls back to elementary-xfce-dark, then
Adwaita, then hicolor.

## Re-render

```bash
pip install cairosvg pillow          # needs the Inter Display font installed
python3 source/wall.py A 1920 1080 out.svg   # A, B or C, any width and height
python3 source/icons.py icons/Tachyon-Node
```

## License

Artwork © Mythical Legends Publishing, LLC, released under GPL-2.0-only like the rest of
Tachyon Node (see the repository's LICENSE). Change this if you prefer a Creative Commons
license for the art.
