"""Build the Tachyon Node Part 2 (BLFS) guidebook from the template and BLFS 13.1 data.
Adapted from the IPRPS OS pipeline (build_iprps.py)."""
import json, re, sys
sys.path.insert(0, '/home/claude')
import tachyon_sections as B
from lxml import etree

st = json.load(open('/home/claude/tachyon_stages.json'))['stages']
units = json.load(open('/home/claude/blfs_units.json'))
built = {p for c, n, o in st for p in o} | {'shadow', 'systemd', 'initramfs'}
STAGE = {c: (n, o) for c, n, o in st}
PART = {'A': 3, 'B': 5, 'C': 6, 'D': 7, 'E': 8, 'F': 10, 'G': 11, 'H': 12}

# Kernel options BLFS lists for the packages in this build
def kernel_syms():
    root = B.root
    syms = {}
    for p in sorted(built):
        n = B.node_of(p)
        if n is None:
            continue
        for k in n.xpath('.//*[@role="kernel"]'):
            for scr in k.xpath('.//screen'):
                for line in ''.join(scr.itertext()).splitlines():
                    s = line.strip()
                    if not s or s.startswith('#'):
                        continue
                    if s.startswith('[ ]') or s.startswith('< >') or s.startswith('[ /*]') or s.startswith('< /*/M>'):
                        continue
                    m = re.search(r'\[([A-Z0-9_]+)\]\s*$', s)
                    if m:
                        syms.setdefault(m.group(1), set()).add(p)
    return {k: sorted(v) for k, v in syms.items()}
ksyms = kernel_syms()

INTRO = {
 'A': ('Security and administration basics: Linux-PAM (login security), **sudo**, certificates (make-ca), download tools (Wget, cURL), Git, OpenSSH, Polkit, disk tools, and the build tools later stages need (CMake, LLVM, Rust).',
       '> **Warning:** **LLVM** and **Rust** are among the heaviest builds in this guide. Use the job limits from 0.3 (halve them while IPRPS is compiling), and add `-D LLVM_PARALLEL_LINK_JOBS=1` to LLVM\'s `cmake` command.\n\n'
       '> **Side note:** The first seven packages (up to and including **Wget**) download with `~/fetch`; their download commands already say so. After installing **Linux-PAM**, BLFS asks you to **rebuild Shadow and systemd** so they use it; those two rebuilds follow right after Linux-PAM below.'),
 'B': ('The X Window System, Mesa (OpenGL and Vulkan drivers for Intel, AMD and NVIDIA open-source drivers), and the font and image libraries the desktop builds on. SDR waterfalls (SDR++) and Stellarium draw with OpenGL, so Mesa matters more on Tachyon Node than on most desktops.', ''),
 'C': ('Sound: ALSA, PipeWire and WirePlumber, plus **libsndfile** and **libsamplerate**, which the digital-mode programs (fldigi, Dire Wolf, WSJT-X) use to read, write and resample audio. On a ham station the sound card *is* the modem, so this stage is the foundation of everything in Part 13.', ''),
 'D': ('Wired, **wireless** and Bluetooth networking with NetworkManager, wpa_supplicant, iw and BlueZ.', ''),
 'E': ('The Xfce desktop, the LightDM login screen, file management (Thunar), disks and removable media (UDisks, GVfs), power management, notifications, and the network applet. Part 9 turns it into the **Tachyon Desktop**.',
       '> **Side note:** This stage also builds GTK 3 and GTK 4, which the Wi-Fi applet needs. It\'s the longest stage by package count, but most packages are small.'),
 'F': ('The local web server (**Apache**), **PHP** (as PHP-FPM) and the **MariaDB** database. The Tachyon apps (Part 14), the station logbook, the space-weather history and the exoplanet database all live on this stack.', ''),
 'G': ('Everyday apps: **Firefox** (it also opens every Tachyon web app), **Evince** (PDF), **Parole** (music) and **mpv** (video, and the player behind Radio Streams). Building Evince and mpv pulls in **Qt 6**, **FFmpeg** and **Boost**, which the radio apps in Part 13 need anyway.',
       '> **Warning:** Firefox and Qt 6 are very large builds. Give WSL its full memory, limit jobs as in 0.3, and don\'t run them while IPRPS compiles something big. Expect several hours each.'),
 'H': ('The remaining libraries the radio, SDR and science apps need: **FFTW** (fast Fourier transforms: every waterfall and decoder uses it), **FLTK** (fldigi\'s toolkit), **GSL** (numerics), **NumPy** and Python\'s **Requests**. Qt 6, Boost, libusb and FFmpeg are already in place from earlier stages.', ''),
}

def title(p):
    return (units.get(p, {}).get('title') or p)

def render_stage(code):
    name, order = STAGE[code]
    intro, extra = INTRO[code]
    out = [intro, '']
    if extra:
        out += [extra, '']
    out += [f'**{len(order)} packages, in build order:** ' + ', '.join(title(p) for p in order) + '.', '']
    fetch_until = order.index('wget') if (code == 'A' and 'wget' in order) else -1
    for i, p in enumerate(order):
        out.append(B.render_package(p, code, built, use_fetch=(i <= fetch_until)))
        if p == 'gdk-pixbuf':
            out.append(GLYCIN2)
        out.append('')
        if p == 'linux-pam':
            note = '> **Side note:** BLFS asks for this rebuild after installing Linux-PAM, so that the package uses PAM.'
            for rp in ('shadow', 'systemd'):
                out.append(B.render_package(rp, code, built, extra_note=note, rebuild=True))
                out.append('')
    return '\n'.join(out)

GLYCIN2 = '''### glycin — second pass (Tachyon Node)

*Required.* Now that gdk-pixbuf is installed, rebuild glycin **with all four loaders**, so SVG images and icons work. Without this pass the LightDM login screen crashes, and the Tachyon icon theme (which is all SVG) shows nothing.

**[BUILDER]** — glycin's folder from pass 1 (unpack it again if it was removed):

```bash
cd ~/src
ls -d glycin-2.1.5 2>/dev/null || tar -xf glycin-2.1.5.tar.xz
cd glycin-2.1.5
rm -rf build
mkdir build &&
cd    build &&
meson setup --prefix=/usr           \\
            --buildtype=release     \\
            -D libglycin-gtk4=false \\
            -D tests=false .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/glycin-2.1.5/build
ninja install
ls /usr/libexec/glycin-loaders/2+/
gdk-pixbuf-query-loaders --update-cache
update-mime-database /usr/share/mime
gtk-update-icon-cache -qtf /usr/share/icons/hicolor
```

`ls` must list four loaders, including **`glycin-svg`**.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf glycin-2.1.5
```
'''

def stagetable():
    rows = ['| Stage | Part | Contents | BLFS packages |', '|---|---|---|---|']
    for c, n, o in st:
        rows.append(f'| {c} | Part {PART[c]} | {n} | {len(o)} |')
    tot = sum(len(o) for _, _, o in st)
    rows.append(f'| | | **Total BLFS packages** | **{tot}** (+2 rebuilds) |')
    rows.append('| I | Part 13 | Radio, SDR, space-science, coding and AI apps from their own projects (not in BLFS) | {{upstream-count}} |')
    return '\n'.join(rows)

def kernel_check():
    syms = sorted(ksyms)
    lines = ['```bash', 'cd ~/src/linux-7.1.8', 'for s in \\']
    for i in range(0, len(syms), 6):
        lines.append('  ' + ' '.join(syms[i:i+6]) + ' \\')
    lines.append('  ; do')
    lines.append('  grep -qE "^CONFIG_${s}=(y|m)" .config || echo "not enabled: $s"')
    lines.append('done')
    lines.append('```')
    return '\n'.join(lines)

def kernel_table():
    rows = ['| Option | Needed by |', '|---|---|']
    for k in sorted(ksyms):
        rows.append(f'| `{k}` | ' + ', '.join(title(p) for p in ksyms[k]) + ' |')
    return '\n'.join(rows)

def package_lists():
    out = []
    for c, n, o in st:
        out += [f'### Stage {c}: {n} ({len(o)})', '', ', '.join(title(p) for p in o) + '.', '']
    return '\n'.join(out)

tpl = open(sys.argv[1]).read()
tpl = tpl.replace('{{stagetable}}', stagetable())
UP = len(re.findall(r'^### .*\(upstream\)$', tpl, flags=re.M))
tpl = tpl.replace('{{upstream-count}}', str(UP))
tpl = tpl.replace('{{kernel-check}}', kernel_check())
tpl = tpl.replace('{{kernel-pkg-count}}', str(len({q for v in ksyms.values() for q in v})))
tpl = tpl.replace('{{kernel-table}}', kernel_table())
tpl = tpl.replace('{{package-lists}}', package_lists())
tpl = tpl.replace('{{blfs-total}}', str(sum(len(o) for _, _, o in st)))
tpl = tpl.replace('{{pkg:initramfs}}', B.render_package('initramfs', 'K', built))
for c in STAGE:
    tpl = tpl.replace('{{stage:%s}}' % c, render_stage(c))

def snapshot_steps(m):
    line, name = m.group(0), m.group(1)
    block = (f"\n\n**[OPENSUSE ROOT]** — snapshot `{name}`. First stop any test VM (`poweroff`) and `exit` every chroot window:\n\n"
             "```bash\n"
             "pgrep -a qemu-system || echo \"No QEMU running\"\n"
             "bash /root/tachyon-leave.sh\n"
             "df -h / && du -h /root/tachyon-system.img\n"
             "mkdir -p /root/snapshots\n"
             f"cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-{name}.img && echo \"SNAPSHOT COMPLETE\"\n"
             f"ls -l /root/snapshots/tachyon-{name}.img     # must show 85899345920 bytes\n"
             "```\n\n"
             "Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.")
    return line + block
tpl = re.sub(r'^>.*?Take snapshot \*\*`([^`<>]+)`\*\*[^\n]*$', snapshot_steps, tpl, flags=re.M)
left = re.findall(r'\{\{[^}]+\}\}', tpl)
assert not left, left
misses = tpl.count('OVERRIDE MISS')
open(sys.argv[2], 'w').write(tpl)
print('written', sys.argv[2], len(tpl), 'chars; lines:', tpl.count('\n'), '; code blocks:', tpl.count('```') // 2,
      '; override misses:', misses, '; kernel options:', len(ksyms))
