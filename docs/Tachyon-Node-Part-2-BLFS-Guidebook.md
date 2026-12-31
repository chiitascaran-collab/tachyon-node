# Tachyon Node — Distribution Guidebook, Part 2: BLFS, the Desktop and the Apps

## A Communications and Space-Science OS on Xfce — Built on LFS 13.1-systemd and BLFS 13.1 (openSUSE on WSL2, drive H:)

Part 1 ended with a Tachyon Node base that boots to `tachyon login:`. This part turns that base into the finished distribution: a **communications OS** with the Xfce desktop, ham radio (listening, monitoring, digital modes, Morse code and Winlink-style radio email), SDR and internet radio streams, space weather, NASA data and an exoplanet database, a coding workbench, a built-in **AI Oracle** (local GGUF models or cloud services), a local web server with MariaDB, and **Tachyon Updates**, a package manager through which users install third-party apps.

> **Side note:** Every BLFS command in this guide was extracted directly from the **BLFS 13.1 (systemd) book source**, with its download link, MD5 checksum and the sentence that introduces it. The build order was computed from BLFS's own dependency data. Explanations, Tachyon Node decisions, scripts and release steps are written for this guide, and much of the method comes from the IPRPS OS build, which proved it on the same PC. Where the two disagree, the BLFS book wins, except for the clearly marked **Tachyon Node release overrides**, which exist because of redistribution licensing. BLFS book: https://www.linuxfromscratch.org/blfs/view/13.1-systemd/

---

## How to Use This Guide

### What Tachyon Node 0.1 includes

| Area | What the user gets | How it's built |
|---|---|---|
| Desktop | **Xfce 4.20** with the Tachyon icon theme, wallpapers, logo, LightDM login screen and a *Tachyon Node* menu (radio, space, AI, coding) | BLFS (Stages B–E), branding from `branding/` (Part 9) |
| Ham radio: rig control | **Hamlib** (`rigctld`, `rotctld`) and **flrig**: one radio, shared by every program | Upstream (Part 13) |
| Ham radio: digital modes and Morse | **fldigi** (PSK, RTTY, Olivia, CW decode and send, and more), **JS8Call** (weak-signal keyboard chat), the **Morse Trainer** web app | Upstream + Tachyon app |
| Ham radio: packet and APRS | **Dire Wolf** software TNC (KISS and AGW) | Upstream |
| Radio email (Winlink) | **Pat** Winlink client (telnet, packet through Dire Wolf, HF through **ardopcf**) | Upstream |
| Listening | **SDR++** receiver for RTL-SDR dongles and network SDRs, the **Radio Streams** web app (internet radio, scanners, WebSDR links) played by mpv | Upstream + Tachyon app |
| Space | **Space Weather** station (NOAA SWPC data, band conditions), **NASA Data** desk, the **Exoplanet Database** (NASA Exoplanet Archive in MariaDB), **Gpredict** satellite tracking, **Stellarium** planetarium, a Python **science workbench** (Astropy, SunPy, JupyterLab) | Tachyon apps + upstream |
| Coding | Git, Python 3, Node.js, CMake, GCC, Vim, **Geany** IDE; VS Codium as an optional extra | LFS/BLFS + upstream |
| AI Oracle | Chat with a **local GGUF model** (llama.cpp, downloaded on demand) or with **Claude, Grok, Gemini, OpenAI or Kimi** using the user's own API keys | Upstream runtime + Tachyon app |
| Local server | **Apache + PHP-FPM + MariaDB**, local-only by default, for the Tachyon apps and the user's own projects | BLFS (Stage F) |
| Third-party apps | **Tachyon Updates**: signed package repositories (`tachyon-core`, `tachyon-apps`, `tachyon-extra`), a menu for updates and optional apps, and `tachyon-update` in the terminal | pacman, as in IPRPS OS (Part 15) |

> **Warning:** **Transmitting needs an amateur radio licence.** Tachyon Node ships every radio program ready to *receive* without one. Transmitting (fldigi, JS8Call, Dire Wolf beacons, Winlink over radio) is legal only for licensed operators, on their licence's bands and power, with their own call sign. Winlink over amateur radio also has content rules (no business traffic, no encryption). The software never fills in a call sign or enables transmit by itself.

### The constraints this guide is built around

| Constraint | How the guide meets it |
|---|---|
| Boots on most Intel and AMD PCs as-is | A distro-grade **generic kernel**, the full **linux-firmware** collection, all Intel and AMD **microcode**, and an **initramfs** (Part 4) |
| Radio hardware works when plugged in | USB sound cards, USB-serial CAT cables (FTDI, CP210x, CH34x, Prolific), CDC-ACM radios, RTL-SDR dongles and AX.25 are in the kernel; udev rules let the user's account use them (Part 4.4, 9.8) |
| RAM: 8 GB minimum, 16 GB recommended | Xfce, a database tuned for small memory, and a swap file sized at first boot. Local AI models are optional and sized to the machine |
| Built next to IPRPS OS on one PC | Separate WSL distro (openSUSE on `H:`), separate image, loop devices found by name, test VM on VNC port 5901, job counts halved while IPRPS compiles (0.3) |
| Users install more software later | `sudo`, compilers and Tachyon Updates are on every system |
| Downloadable | One compressed disk image (USB stick or internal disk), VM images, checksums and a source archive (16.8) |

### How the build is organized

You build **one** system in stages, inside **openSUSE on WSL** on your Windows PC, working in a chroot on the Tachyon disk image, the same way you built the LFS base. Stages A–H follow BLFS. Stage I (Part 13) builds the radio, SDR, space and AI programs that aren't in BLFS, straight from their projects. Parts 9, 14 and 15 add what makes it Tachyon Node: the desktop, the apps and the package manager.

| Stage | Part | Contents | BLFS packages |
|---|---|---|---|
| A | Part 3 | Foundations: downloads, security, admin tools and sudo | 49 |
| B | Part 5 | Graphics stack (X11 + Mesa) | 46 |
| C | Part 6 | Audio (ALSA + PipeWire) and sound libraries for radio software | 36 |
| D | Part 7 | Networking: wired, wireless and Bluetooth | 12 |
| E | Part 8 | The Tachyon Desktop (Xfce + LightDM) | 139 |
| F | Part 10 | Web server and database | 6 |
| G | Part 11 | Everyday apps: browser, documents, media | 28 |
| H | Part 12 | Libraries for the radio, SDR and science apps | 12 |
| | | **Total BLFS packages** | **328** (+2 rebuilds) |
| I | Part 13 | Radio, SDR, space-science, coding and AI apps from their own projects (not in BLFS) | 18 |

**Phased plan.** Each phase ends with a boot test and a snapshot, so a mistake costs one phase at most:

| Phase | Parts | Result you can see |
|---|---|---|
| 1. Groundwork | 0–3 | The chroot works, `sudo` and HTTPS downloads work |
| 2. Generic hardware | 4 | The image boots the distro kernel in QEMU |
| 3. Desktop | 5–9 | LightDM login, Xfce with the Tachyon look, sound, Wi-Fi |
| 4. Server and apps | 10–12 | Apache, PHP and MariaDB answer; Firefox, Evince, mpv run |
| 5. Radio and space | 13 | fldigi, JS8Call, SDR++, Pat, Gpredict, Stellarium and llama.cpp run |
| 6. Tachyon apps | 14 | The Hub, Space Weather, Exoplanets, NASA Data, Station Log, Radio Streams, Morse Trainer and the AI Oracle open from the menu |
| 7. Updates | 15 | Tachyon Updates checks, installs and removes packages from a signed repository |
| 8. Release | 16–17 | A first-boot setup screen, an installer, compressed images and checksums |

### Conventions

- **Every command block is labeled with the window it runs in.** Don't rely on prompt colors; read the label. The windows are explained in **0.5**:

| Label | What it is | How you get there | Prompt (typical) |
|---|---|---|---|
| **[WINDOWS POWERSHELL]** | Windows itself | Start menu, then PowerShell | `PS C:\Users\...>` |
| **[OPENSUSE ROOT]** | openSUSE in WSL, as root | Open openSUSE, then `sudo -i` | `<PC-NAME>:~ #` |
| **[TACHYON CHROOT]** | Root **inside the Tachyon image** | From OPENSUSE ROOT: `bash /root/tachyon-enter.sh` | `(tachyon chroot) root:/#` |
| **[BUILDER]** | The build user inside the image | From TACHYON CHROOT: `su - builder` | `(tachyon chroot) builder:~$` |
| **[TEST VM]** | The QEMU test machine | 1.4 | `tachyon login:` |
| **[RELEASE COPY CHROOT]** | Root inside a *release copy* of the image | 16.4 | `root:/#` |

- **Not sure where you are?** Run this. It's the only reliable test, since prompts can be changed:

**[ANY WINDOW]**

```bash
whoami; grep -q '^ID=tachyon-node' /etc/os-release && echo "TACHYON (chroot or test VM)" || echo "OPENSUSE (the host)"
```

- BLFS builds as a regular user (**BUILDER**) and installs as root (**TACHYON CHROOT**), in the **same folder** (0.5).
- **`~/src`** is BUILDER's build folder. It points to `/build/src`, the scratch space on openSUSE's own disk (1.3).
- **Placeholders** such as `<ROOT-UUID>` must be replaced, including the angle brackets.
- **(Optional)** blocks are documentation, tests or alternatives. Test suites are worth running for important libraries, but they're optional.
- Each package ends with **Clean up**. Delete the extracted folder every time, and start each package from a fresh extraction.
- A **Warning: Tachyon Node release override** marks the few places where this guide deliberately differs from BLFS so the result can be redistributed.
- Packages marked **(upstream)** aren't in BLFS. Their commands come from each project's own build instructions, checked against its source in December 2026.

> **Side note:** How to read the callouts. **Side note** = background. **Pro tip** = shortcut or best practice. **Warning** = read before running. **Checkpoint** = something to verify before moving on.

---

## Part 0 — Lessons Learned and the Build Machine

### 0.1 What earlier builds taught us

These rules come from the Tachyon Node base build and from IPRPS OS, which went through the same BLFS stages on this PC.

| What happened | Rule for this build |
|---|---|
| Building on a USB flash drive was slow, and swap on USB froze the machine | **Never build on USB flash.** Build in WSL on the SSD; USB is only for the *finished* image |
| LLVM ran out of memory with too many parallel jobs | About **one job per 2 GB of RAM**; one link job at a time for LLVM (0.3) |
| Typing into the wrong window (fstab, `make`, passwords) | Separate, **named tmux windows**; read the label and the prompt before every block |
| Example IDs pasted into fstab | Get IDs from `blkid`; the scripts in this guide fill them in |
| GRUB's fixed screen mode blanked QEMU's screen after the menu (Part 1, Phase 10) | `set gfxpayload=keep`, plus `console=tty0 console=ttyS0,115200` on the `linux` line (4.10) |
| WSLg windows never appeared for QEMU | QEMU with `-display none -vnc 0.0.0.0:1`, viewed with RealVNC at `<WSL address>:5901` (1.4) |
| An SVG loader was missing, so LightDM crashed and icons were blank (IPRPS) | glycin is built in two passes (Stage E). Tachyon's icon theme is all SVG, so this matters even more |
| `wsl --shutdown` stopped the IPRPS build too | Restart only openSUSE with `wsl --terminate <distro>` |
| IPRPS often holds `/dev/loop0` | Never type a loop number from memory: the scripts find the Tachyon image's own loop device with `losetup -j` |
| Hard power-off during a heavy build | **Snapshots** before every stage; always build inside `tmux` |

### 0.2 The build machine: openSUSE in WSL on drive H:

You build Tachyon Node where the LFS base lives: **openSUSE Leap 16.1 in WSL2**, on the 500 GB SSD (`H:`). All work happens in a **chroot** on the Tachyon disk image. QEMU is used only to **test-boot copies** of that image.

| Location | Windows path | Path inside openSUSE | Holds |
|---|---|---|---|
| openSUSE's Linux disk | `H:\WSL\openSUSE-Leap-16.1\ext4.vhdx` | `/` (everything in openSUSE) | `/root/tachyon-system.img`, `/root/snapshots`, `/root/release`, `/build` |
| Windows-side files | `H:\TachyonNode\` | `/mnt/h/TachyonNode/` | USB images for Rufus, release downloads |

> **Warning:** **Move openSUSE to `H:` before Part 1.** Part 1 of the guidebook gave you the commands (Phase 0.2: `wsl --terminate <distro>`, then `wsl --manage <distro> --move H:\WSL\openSUSE-Leap-16.1`). If openSUSE still lives on drive C:, the `/build` scratch space (80–120 GB at its peak) and the snapshots would fill C:. Check where it is with the `HKCU:\...\Lxss` command from Part 1, Phase 0.2. Do the move with the Tachyon image detached and nothing building.

> **Warning:** Inside openSUSE, `/mnt/h` is drive H: seen **through Windows file sharing**. It's slow and doesn't support Linux permissions or loop devices. Never put the working image, snapshots or `/build` there; they stay inside openSUSE's own disk, which is on H: anyway. `/mnt/g` belongs to the IPRPS build: never write there.

**Resources and space plan:**

| Resource | Setting |
|---|---|
| WSL memory (`%UserProfile%\.wslconfig`, shared with IPRPS) | `memory=24GB`, `swap=8GB` (Part 1, Phase 0.4) |
| WSL processors | All cores (WSL's default; shared with IPRPS) |
| System image | `/root/tachyon-system.img`, 80 GB (becomes the release image) |
| Scratch space | `/build` on openSUSE's own disk: sources and build folders, never released |
| Test VM | QEMU in openSUSE, VNC display `:1` (port 5901) so it never clashes with the IPRPS VM on 5900 |

| Item | Size |
|---|---|
| System image (sparse; grows as you build) | up to 80 GB |
| `/build` sources and build folders (peak, during Firefox, Qt 6 and Stellarium) | 80–120 GB |
| Image snapshots (keep the latest 3) | 40–90 GB |
| Release files (compressed images, VM images, source archive) | 20–40 GB |
| **Total at peak** | **about 220–330 GB** of the SSD's 465 GB free |

> **Warning:** WSL's virtual disk (`ext4.vhdx`) grows as files are added but **doesn't shrink by itself**. Clean `~/src` after every package (the Clean up steps), delete old snapshots, and with openSUSE stopped, enable automatic shrinking in PowerShell: `wsl --manage <distro> --set-sparse true`.

### 0.3 Parallel jobs and memory

WSL's 24 GB is shared with the IPRPS build. Choose the job count by what's running:

| Situation | `MAKEFLAGS` / `NINJAJOBS` | LLVM | Firefox, Qt 6, Rust, Stellarium |
|---|---|---|---|
| Tachyon alone (24 GB, 6 cores) | `-j6` | `-j5` with one link job | `-j4` |
| IPRPS is compiling too | `-j3` | `-j2` with one link job | wait, or `-j2` |

Set the default in the build user's `~/.bashrc` (2.3). Change it in one place when IPRPS starts or stops a build. For LLVM, add `-D LLVM_PARALLEL_LINK_JOBS=1` to its `cmake` command.

> **Warning:** Watch memory during the big builds in a second tmux window (`watch -n 5 free -h`). If "available" nears zero, stop the build with **Ctrl+C** and restart it with fewer jobs. It continues where it left off.

### 0.4 Snapshots

A snapshot is a complete copy of the build image, taken while **nothing** is using it. If a later stage goes wrong, you copy the snapshot back and lose only that stage's work. Every checkpoint in this guide names a snapshot and repeats these steps with the name filled in.

**Taking a snapshot**

1. **Stop any test VM.** In the VM: `poweroff`. Then check in **[OPENSUSE ROOT]** that QEMU is gone: `pgrep -a qemu-system || echo "No QEMU running"`.
2. **Leave every chroot window.** In BUILDER and TACHYON CHROOT, type `exit` until each shows the openSUSE prompt.
3. **Detach the image, check space, copy, and verify:**

**[OPENSUSE ROOT]**

```bash
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-<NAME>.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-<NAME>.img
```

- `tachyon-leave.sh` must end with **Image detached.**
- `df`'s **Avail** must be larger than `du`'s size.
- Wait for **SNAPSHOT COMPLETE**, then check that `ls -l` shows **85899345920** bytes (80 GiB). A smaller number means the copy was cut short: delete it and copy again.

4. **Re-enter** the TACHYON CHROOT and BUILDER windows (0.5) and continue.

**Restoring a snapshot** (do steps 1–2 first):

**[OPENSUSE ROOT]**

```bash
bash /root/tachyon-leave.sh
cp -v --sparse=always /root/snapshots/tachyon-<NAME>.img /root/tachyon-system.img && echo "RESTORE COMPLETE"
```

**Housekeeping.** `--sparse=always` makes each copy only as large as the data inside it (`du -h /root/snapshots/*` shows the real sizes). Keep the **latest three** and the `RELEASE-*` snapshot; delete older ones with `rm`. Snapshots cover the image only; `/build` (downloads and build folders) is separate and untouched by a restore.

### 0.5 The windows: how to open each one

Use `tmux` in openSUSE (`zypper install tmux` once), with one window per label, and **name them** (**Ctrl+B** then **,**) exactly like the labels: **OPENSUSE ROOT**, **TACHYON CHROOT** and **BUILDER**.

| Window | Open it with | Used for |
|---|---|---|
| **OPENSUSE ROOT** | Open openSUSE, then `sudo -i` | `zypper`, `qemu-img`, the enter/leave scripts, snapshots, release images |
| **TACHYON CHROOT** | In a new tmux window: `sudo -i`, then `bash /root/tachyon-enter.sh` | Every block labeled **[TACHYON CHROOT]**: root work inside the image, including the "As root" steps of each package |
| **BUILDER** | In a new tmux window: `sudo -i`, `bash /root/tachyon-enter.sh`, then `su - builder` | Every block labeled **[BUILDER]**: downloading, configuring, compiling |

**The "same folder as BUILDER" rule.** A package's root steps (`make install`, `ninja install`, ...) must run in the folder where BUILDER built it. Before each **[TACHYON CHROOT]** block inside a package section, check the folder in BUILDER with `pwd`, then go there in TACHYON CHROOT, for example `cd /build/src/libtasn1-4.21.0`. BUILDER's `~/src` is `/build/src`.

**Which install command:** if the BUILDER step ended with `ninja` (meson, or cmake with `-G Ninja`), install with `ninja install` inside the `build` subfolder; if it ended with `make`, install with `make install` in the same folder. "No rule to make target 'install'" or "loading 'build.ninja': No such file" means the wrong folder, the wrong command, or a build step that didn't finish.

**Rules for building in a chroot:**

- **Clean-up "Permission denied"** means root-built files are in the folder (common with Perl and Python modules): run the same `rm -rf` in TACHYON CHROOT with the `/build/src/...` path.
- **Anything in angle brackets** (`<VERSION>`, `<ROOT-UUID>`) is a placeholder: replace it, brackets included.
- **Skip steps that use the running hardware.** Mounting `efivarfs`, `systemctl start`, loading kernel modules and tests that create devices can't work in a chroot. Build and install steps are what matter; the hardware gets used at the boot tests.
- **Skip test suites** unless you're curious. Blocks marked **(Optional — skip if unsure)** are tests, documentation or extras.
- **Blocks marked "Example only — don't run"** show sample files or expected output.

> **Side note:** `su - builder` prints "cannot set terminal process group" and "no job control". That's a harmless chroot quirk. Inside BUILDER, `su` itself won't work ("must be run from a terminal"), which is why root work always happens in the TACHYON CHROOT window.

---

## Part 1 — The Base System: From the LFS Image to the Tachyon Image

You already have a working LFS 13.1-systemd system: `/root/tachyon-node-v1.img`, which boots to `tachyon login:` in QEMU. Keep that file as your known-good base and convert a **copy** into the Tachyon build image.

### 1.1 Make the build image

In openSUSE, as root (`sudo -i`), with the base image detached (Part 1's Appendix A reattach steps not run, or `losetup -j /root/tachyon-node-v1.img` printing nothing):

**[OPENSUSE ROOT]**

```bash
zypper install tmux qemu-tools rsync
mkdir -pv /root/snapshots
losetup -j /root/tachyon-node-v1.img          # must print nothing
cp -v --sparse=always /root/tachyon-node-v1.img /root/tachyon-system.img && echo "COPY COMPLETE"
sfdisk -l /root/tachyon-system.img
```

The listing shows the base layout: EFI (1), BIOS boot (2), root (3) and **swap (4)** at the end. The release layout has no swap partition (first boot makes a swap file), and the root partition must be **last** so it can grow at first boot. Remove the swap partition, grow root into the freed space, and grow the filesystem:

**[OPENSUSE ROOT]**

```bash
sfdisk --delete /root/tachyon-system.img 4
echo ", +" | sfdisk -N 3 /root/tachyon-system.img
sfdisk -l /root/tachyon-system.img
L=$(losetup -fP --show /root/tachyon-system.img); echo "attached as $L"
e2fsck -f ${L}p3
resize2fs ${L}p3
losetup -d $L
```

`sfdisk -l` should now show three partitions, with root taking the rest of the 80 GB. `$L` holds whichever loop device was free (often `/dev/loop1` when IPRPS holds `loop0`), so nothing is typed from memory.

### 1.2 Adjust the base system

Attach and mount it (the chroot comes in 1.3; these are plain file edits):

**[OPENSUSE ROOT]**

```bash
L=$(losetup -fP --show /root/tachyon-system.img); echo $L
mkdir -pv /mnt/tachyon
mount -v ${L}p3 /mnt/tachyon
cat /mnt/tachyon/etc/fstab
```

**Write a clean fstab.** The base's fstab names the swap partition you just removed and uses the LFS build's IDs; either can drop the first boot test into emergency mode. Replace it with exactly two lines, filled in from the real IDs:

**[OPENSUSE ROOT]**

```bash
cp -v /mnt/tachyon/etc/fstab /mnt/tachyon/etc/fstab.lfs
ROOT_UUID=$(blkid -s UUID -o value ${L}p3)
EFI_UUID=$(blkid -s UUID -o value ${L}p1)
echo "root: $ROOT_UUID   efi: $EFI_UUID"
cat > /mnt/tachyon/etc/fstab << EOF
# Begin /etc/fstab

# file system        mount-point  type   options                                  dump fsck
UUID=$ROOT_UUID  /            ext4   defaults                                 1    1
UUID=$EFI_UUID   /boot/efi    vfat   codepage=437,iocharset=iso8859-1,nofail  0    2

# End /etc/fstab
EOF
cat /mnt/tachyon/etc/fstab
```

The `echo` must show two IDs: a long one for root and a short one, like `87E8-3B4A`, for EFI. `nofail` keeps a missing EFI partition from ever causing emergency mode. Then check the identity and the kernel name:

**[OPENSUSE ROOT]**

```bash
cat /mnt/tachyon/etc/hostname /mnt/tachyon/etc/os-release
ls /mnt/tachyon/home                                  # remove test accounts if any
ls /mnt/tachyon/boot/vmlinuz-*
grep -n 'linux ' /mnt/tachyon/boot/grub/grub.cfg
umount /mnt/tachyon && losetup -d $L
```

`hostname` must say `tachyon` and `os-release` `NAME="Tachyon Node"` (Part 1, Phase 10.1). If they still say LFS, run Part 1's Phase 11.1 block inside the chroot later (1.3).

> **Side note:** The base kernel was configured for QEMU and your USB test. It stays for now, because Stages A–F run in the chroot and nothing boots until Part 4 installs the **generic** kernel. The old `grub.cfg` also still names the root by PARTUUID, which is unchanged by 1.1, so the base kernel would still boot a test copy.

### 1.3 The scratch space and the chroot entry script

The scratch space is a folder on openSUSE's own disk, made visible inside the chroot:

**[OPENSUSE ROOT]**

```bash
mkdir -pv /build/src /build/sources
cp -v /mnt/lfs/sources/*.tar.* /mnt/lfs/sources/*.patch /build/sources/ 2>/dev/null
ls /build/sources | wc -l
```

If your LFS sources live elsewhere (for example inside the image, in `/sources`), copy them from there after the first `tachyon-enter.sh`. They're part of your GPL source archive (16.7).

Save these two scripts. `tachyon-enter.sh` attaches the image (finding its own loop device, so the IPRPS image is never touched), mounts everything and enters the chroot. It's safe to run again for a second window. `TACHYON_IMG=<file>` in front of either script works on another image, such as a fix copy:

**[OPENSUSE ROOT]**

```bash
cat > /root/tachyon-enter.sh << "EOF"
#!/bin/bash
# Mount the Tachyon image and enter the chroot as root (openSUSE side)
IMG=${TACHYON_IMG:-/root/tachyon-system.img}; R=/mnt/tachyon
[ -f "$IMG" ] || { echo "No image at $IMG"; exit 1; }
case "$IMG" in *iprps*) echo "Refusing: that is an IPRPS image"; exit 1;; esac
L=$(losetup -j "$IMG" | cut -d: -f1 | head -1); [ -n "$L" ] || L=$(losetup -fP --show "$IMG")
mkdir -p $R; mountpoint -q $R || mount ${L}p3 $R
mkdir -p $R/boot/efi $R/build
mountpoint -q $R/boot/efi || mount ${L}p1 $R/boot/efi
mountpoint -q $R/build || mount --bind /build $R/build
mountpoint -q $R/dev || mount --bind /dev $R/dev
mountpoint -q $R/dev/pts || mount -t devpts devpts -o gid=5,mode=0620 $R/dev/pts
mountpoint -q $R/proc || mount -t proc proc $R/proc
mountpoint -q $R/sys || mount -t sysfs sysfs $R/sys
mountpoint -q $R/run || mount -t tmpfs tmpfs $R/run
mountpoint -q $R/dev/shm || mount -t tmpfs -o nosuid,nodev tmpfs $R/dev/shm
cp -L /etc/resolv.conf $R/etc/resolv.conf
exec chroot $R /usr/bin/env -i HOME=/root TERM=$TERM PATH=/usr/bin:/usr/sbin \
     PS1='\[\e[1;33m\](tachyon chroot)\[\e[0m\] \u:\w\$ ' /bin/bash --login
EOF
cat > /root/tachyon-leave.sh << "EOF"
#!/bin/bash
# Unmount everything and detach the Tachyon image (run in openSUSE, outside the chroot)
IMG=${TACHYON_IMG:-/root/tachyon-system.img}; R=/mnt/tachyon
cd /
pkill -f "gpg-agent --homedir $R" 2>/dev/null; pkill -f "dirmngr --homedir $R" 2>/dev/null
if fuser -sm "$R" 2>/dev/null; then
  echo "Still in use. Close these first (exit the chroot windows):"
  fuser -vm "$R" 2>&1 | tail -n +2
  exit 1
fi
rm -f "$R/etc/resolv.conf"
for m in dev/shm dev/pts dev proc sys run build boot/efi; do
  mountpoint -q "$R/$m" && umount -v "$R/$m"
done
mountpoint -q "$R" && umount -v "$R"
sync
for L in $(losetup -j "$IMG" | cut -d: -f1); do losetup -d "$L"; done
echo "Remaining mounts under $R:"; findmnt -R "$R" || echo "  none"
losetup -j "$IMG" | grep -q . && echo "STILL ATTACHED" || echo "Image detached."
EOF
chmod 755 /root/tachyon-enter.sh /root/tachyon-leave.sh
bash -n /root/tachyon-enter.sh && bash -n /root/tachyon-leave.sh && echo "Scripts OK"
```

The last line must print **Scripts OK**.

> **Side note:** The script copies WSL's `/etc/resolv.conf` into the image so downloads work inside the chroot; `tachyon-leave.sh` removes it again. `tachyon-leave.sh` refuses to run while anything is still inside the image and lists what's blocking it, usually a second chroot window: type `exit` there. It also stops GnuPG helpers that `pacman-key` leaves running (Part 15).

Enter the chroot. This window is now **TACHYON CHROOT**:

**[OPENSUSE ROOT]**

```bash
bash /root/tachyon-enter.sh
```

Confirm with the one-line test from the Conventions; it must print `TACHYON`. Then create the build user. It's removed before release:

**[TACHYON CHROOT]**

```bash
useradd -m -G users,wheel -s /bin/bash builder
passwd builder
chown -v builder: /build/src
ln -sv /build/src /home/builder/src
```

> **Side note:** openSUSE and the image have separate user lists. User number 1000 is probably your own openSUSE account outside, and `builder` inside. Files that openSUSE puts into `/build/src` for builder are therefore handed over by name, inside the chroot: `chown builder: /build/src/<file>`.

### 1.4 Boot-testing a copy (from Part 4 on)

Never boot the image while it's mounted; that corrupts it. To test, leave every chroot window, run `bash /root/tachyon-leave.sh`, and boot a **copy**, as in Part 1's Phase 10.4:

**[OPENSUSE ROOT]**

```bash
zypper install qemu-x86 qemu-ovmf-x86_64 openssh-clients
pgrep -a qemu-system || echo "No QEMU running"
rm -f /root/tachyon-test.img
cp -v --sparse=always /root/tachyon-system.img /root/tachyon-test.img && echo "COPY COMPLETE"
cp -v /usr/share/qemu/ovmf-x86_64-4m-vars.bin /root/tachyon-test-vars.bin
ls -l /root/tachyon-test.img          # must be 85899345920 bytes
```

Start the VM. From Part 5 on, the desktop needs a real graphics device, so this uses `-vga virtio`:

**[OPENSUSE ROOT]**

```bash
qemu-system-x86_64 -accel kvm -accel tcg -m 8G -smp 4 \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/qemu/ovmf-x86_64-4m-code.bin \
  -drive if=pflash,format=raw,file=/root/tachyon-test-vars.bin \
  -drive file=/root/tachyon-test.img,format=raw,if=virtio \
  -nic user,model=virtio-net-pci,hostfwd=tcp::2223-:22 \
  -audio none -vga virtio \
  -display none -vnc 0.0.0.0:1 \
  -serial mon:stdio
```

- **Screen:** in openSUSE run `hostname -I`, then connect RealVNC Viewer on Windows to **`<first address>:5901`**.
- **Serial console:** boot messages and a login prompt appear in this openSUSE window (the kernel line has `console=ttyS0` from Part 4.10). **Ctrl+A, then X** stops QEMU.
- **SSH** (once OpenSSH is in the image, Stage A): `ssh -p 2223 builder@localhost` from another openSUSE window. Port **2223** keeps clear of IPRPS's 2222. After each fresh test copy, `ssh-keygen -R "[localhost]:2223"`.
- **Test with 8 GB** (`-m 8G`), the Tachyon minimum. While IPRPS's VM runs too, use `-m 4G` for quick checks only.

**Booting to text mode once** (to debug a blank graphical screen): at the GRUB menu press `e`, add ` systemd.unit=multi-user.target` to the end of the `linux` line, and press **Ctrl+X**.

| Problem | Fix |
|---|---|
| `Failed to get "write" lock` | An old QEMU still runs: `pkill -f qemu-system-x86_64` |
| `Address already in use` (VNC) | Another VM uses display `:1`; use `-vnc 0.0.0.0:2` and port 5902 |
| `Could not set up host forwarding rule 'tcp::2223-:22'` | Port 2223 is taken by an old QEMU: `pkill -f qemu-system-x86_64` |
| GRUB: "attempt to read or write outside of disk" | The test copy is incomplete. Copy again and wait for COPY COMPLETE |
| A test shows a problem you already fixed | The test copy is **older** than your fix: `ls -l --time-style=+'%F %H:%M' /root/tachyon-system.img /root/tachyon-test.img`; re-copy after `tachyon-leave.sh` |

> **Checkpoint:** Take snapshot **`00-tachyon-base`** (0.4).

**[OPENSUSE ROOT]** — snapshot `00-tachyon-base`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-00-tachyon-base.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-00-tachyon-base.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 2 — BLFS Groundwork

### 2.1 BLFS shell startup files

BLFS packages install settings into `/etc/profile.d/`, which LFS's `/etc/profile` doesn't read. As root:

**[TACHYON CHROOT]**

```bash
cp -v /etc/profile /etc/profile.lfs-original
install --directory --mode=0755 --owner=root --group=root /etc/profile.d
cat > /etc/profile << "EOF"
# Begin /etc/profile
# Written for Beyond Linux From Scratch

pathremove () {
        local IFS=':'
        local NEWPATH
        local DIR
        local PATHVARIABLE=${2:-PATH}
        for DIR in ${!PATHVARIABLE} ; do
                if [ "$DIR" != "$1" ] ; then
                  NEWPATH=${NEWPATH:+$NEWPATH:}$DIR
                fi
        done
        export $PATHVARIABLE="$NEWPATH"
}

pathprepend () {
        pathremove $1 $2
        local PATHVARIABLE=${2:-PATH}
        export $PATHVARIABLE="$1${!PATHVARIABLE:+:${!PATHVARIABLE}}"
}

pathappend () {
        pathremove $1 $2
        local PATHVARIABLE=${2:-PATH}
        export $PATHVARIABLE="${!PATHVARIABLE:+${!PATHVARIABLE}:}$1"
}

export -f pathremove pathprepend pathappend

export PATH=/usr/bin

if [ ! -L /bin ]; then
        pathappend /bin
fi

if [ $EUID -eq 0 ] ; then
        pathappend /usr/sbin
        if [ ! -L /sbin ]; then
                pathappend /sbin
        fi
        unset HISTFILE
fi

export HISTSIZE=1000
export HISTIGNORE="&:[bf]g:exit"

export XDG_DATA_DIRS=${XDG_DATA_DIRS:-/usr/share}
export XDG_CONFIG_DIRS=${XDG_CONFIG_DIRS:-/etc/xdg}
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/tmp/xdg-$USER}

for script in /etc/profile.d/*.sh ; do
        if [ -r $script ] ; then
                . $script
        fi
done

unset script

# End /etc/profile
EOF
cat > /etc/profile.d/i18n.sh << "EOF"
# Set up i18n variables
for i in $(locale); do
  unset ${i%=*}
done

if [[ "$TERM" = linux ]]; then
  export LANG=C.UTF-8
else
  source /etc/locale.conf

  for i in $(locale); do
    key=${i%=*}
    if [[ -v $key ]]; then
      export $key
    fi
  done
fi
EOF
cat > /etc/profile.d/extrapaths.sh << "EOF"
if [ -d /usr/local/lib/pkgconfig ] ; then
        pathappend /usr/local/lib/pkgconfig PKG_CONFIG_PATH
fi
if [ -d /usr/local/bin ]; then
        pathprepend /usr/local/bin
fi
if [ -d /usr/local/sbin -a $EUID -eq 0 ]; then
        pathprepend /usr/local/sbin
fi
if [ -d /usr/local/share ]; then
        pathprepend /usr/local/share XDG_DATA_DIRS
fi
pathappend /usr/share/info INFOPATH
EOF
cat > /etc/profile.d/readline.sh << "EOF"
if [ -z "$INPUTRC" -a ! -f "$HOME/.inputrc" ] ; then
        INPUTRC=/etc/inputrc
fi
export INPUTRC
EOF
cat > /etc/profile.d/umask.sh << "EOF"
if [ "$(id -gn)" = "$(id -un)" -a $EUID -gt 99 ] ; then
  umask 002
else
  umask 022
fi
EOF
```

### 2.2 The Xorg build environment

**[TACHYON CHROOT]**

```bash
export XORG_PREFIX="/usr"
cat > /etc/profile.d/xorg.sh << EOF
XORG_PREFIX="$XORG_PREFIX"
XORG_CONFIG="--prefix=\$XORG_PREFIX --sysconfdir=/etc --localstatedir=/var --disable-static"
export XORG_PREFIX XORG_CONFIG
EOF
chmod 644 /etc/profile.d/xorg.sh
```

The sudo rule that keeps these variables comes after sudo is installed (Stage A).

### 2.3 Build-user settings

A login shell (which `su - builder` starts) reads `~/.bash_profile`, **not** `~/.bashrc`. So first make `.bash_profile` load `.bashrc`, then add the settings to `.bashrc`. Use the numbers from 0.3 (Tachyon alone: 6):

**[BUILDER]**

```bash
echo '[ -f ~/.bashrc ] && . ~/.bashrc' >> ~/.bash_profile
```



**[BUILDER]**

```bash
cat >> ~/.bashrc << "EOF"
export MAKEFLAGS=-j6
export NINJAJOBS=6
EOF
```

Then define BLFS's `as_root` helper, which the Xorg loops use, in the same file:

**[BUILDER]**

```bash
cat >> ~/.bashrc << "EOF"
as_root()
{
  if   [ $EUID = 0 ];        then $*
  elif [ -x /usr/bin/sudo ]; then sudo $*
  else                            su -c \\"$*\\"
  fi
}
export -f as_root
EOF
```

Log out and back in, then check: `echo $XORG_PREFIX $MAKEFLAGS`. When IPRPS starts a big build, change both numbers to `3` here (0.3).

### 2.4 First downloads before wget exists

LFS has no HTTPS download tool or certificate store. Until **make-ca** and **Wget** are installed (early in Stage A), download with this small helper. It uses Python without certificate checking, so **always check the MD5** printed in each package section:

**[BUILDER]**

```bash
cat > ~/fetch << "EOF"
#!/usr/bin/env python3
# fetch URL — bootstrap downloader (no certificate check: ALWAYS verify the MD5)
import ssl, sys, urllib.request, os
url = sys.argv[1]
name = os.path.basename(url.split('?')[0])
data = urllib.request.urlopen(url, context=ssl._create_unverified_context()).read()
open(name, 'wb').write(data)
print(f'{name}: {len(data)} bytes')
EOF
chmod +x ~/fetch
```

Stage A starts with the packages Wget needs, then Wget itself. Their download blocks **already use `~/fetch`** (and say so). Every later package uses plain `wget`.

### 2.5 The BLFS systemd units

Many BLFS packages enable their services with commands such as `make install-httpd`, which come from the **blfs-systemd-units** package. Download it once and **keep** the folder:

**[BUILDER]**

```bash
cd ~/src
~/fetch https://www.linuxfromscratch.org/blfs/downloads/13.1-systemd/blfs-systemd-units-20251204.tar.xz
tar -xf blfs-systemd-units-20251204.tar.xz
```

When a **Configure** step says to install a unit "included in the blfs-systemd-units package", run it from that folder: `cd ~/src/blfs-systemd-units-20251204`.

> **Checkpoint:** Take snapshot **`01-blfs-groundwork`**.

**[OPENSUSE ROOT]** — snapshot `01-blfs-groundwork`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-01-blfs-groundwork.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-01-blfs-groundwork.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 3 — Stage A: Foundations, Security and sudo

Security and administration basics: Linux-PAM (login security), **sudo**, certificates (make-ca), download tools (Wget, cURL), Git, OpenSSH, Polkit, disk tools, and the build tools later stages need (CMake, LLVM, Rust).

> **Warning:** **LLVM** and **Rust** are among the heaviest builds in this guide. Use the job limits from 0.3 (halve them while IPRPS is compiling), and add `-D LLVM_PARALLEL_LINK_JOBS=1` to LLVM's `cmake` command.

> **Side note:** The first seven packages (up to and including **Wget**) download with `~/fetch`; their download commands already say so. After installing **Linux-PAM**, BLFS asks you to **rebuild Shadow and systemd** so they use it; those two rebuilds follow right after Linux-PAM below.

**49 packages, in build order:** libtasn1-4.21.0, p11-kit-0.26.5, make-ca-1.16.1, libunistring-1.4.2, libidn2-2.3.8, libpsl-0.23.3, Wget-1.25.0, Linux-PAM-1.7.2, Sudo-1.9.17p2, icu-78.3, libxml2-2.15.3, nghttp2-1.70.0, cURL-8.21.0, libarchive-3.8.9, libuv-1.52.1, CMake-4.4.2, libssh2-1.11.1, LLVM-22.1.8, Rustc-1.97.1, Git-2.55.0, OpenSSH-10.5p1, cpio-2.15, Which-2.25 and Alternatives, Nano-9.2, Zip-3.0, dosfstools-4.2, libaio-0.3.113, LVM2-2.03.42, parted-3.7, efivar-39, Popt-1.19, efibootmgr-18, pciutils-3.15.0, libusb-1.0.30, usbutils-019, rsync-3.5.0, libtirpc-1.3.7, lsof-4.99.7, duktape-2.7.0, docutils-0.23, libxslt-1.1.45, GLib-2.88.3, Polkit-127, docbook-xml-4.5, CrackLib-2.10.3, docbook-xsl-nons-1.79.2, hwdata-0.410, libpwquality-1.4.5, shared-mime-info-2.5.1.

### libtasn1-4.21.0

*BLFS 13.1 · ID `libtasn1` · Stage A* · *Build time:* 0.5 SBU (with tests) · *Disk space:* 16 MB (with tests)

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://ftp.gnu.org/gnu/libtasn1/libtasn1-4.21.0.tar.gz
```

MD5 sum of `libtasn1-4.21.0.tar.gz`: `2ee1d9f3aa66f1e308c46a283aa9a8c2` (check with `md5sum libtasn1-4.21.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libtasn1-4.21.0.tar.gz
cd "$(tar -tf libtasn1-4.21.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libtasn1 by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you did not pass the --enable-gtk-doc parameter to the configure script, you can install the API documentation using the following command as the root user:

```bash
make -C doc/reference install-data-local
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libtasn1-4.21.0.tar.gz | head -1 | cut -d/ -f1)"
```


### p11-kit-0.26.5

*BLFS 13.1 · ID `p11-kit` · Stage A* · *Build time:* 0.5 SBU (with tests) · *Disk space:* 117 MB (with tests)

**Recommended (included):** `libtasn1`  
**Needed at runtime:** `make-ca`

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://github.com/p11-glue/p11-kit/releases/download/0.26.5/p11-kit-0.26.5.tar.xz
```

MD5 sum of `p11-kit-0.26.5.tar.xz`: `308306e889850bff08fae74ae7897a21` (check with `md5sum p11-kit-0.26.5.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf p11-kit-0.26.5.tar.xz
cd "$(tar -tf p11-kit-0.26.5.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Prepare the distribution specific anchor hook:

```bash
sed '20,$ d' -i trust/trust-extract-compat &&

cat >> trust/trust-extract-compat << "EOF"
# Copy existing anchor modifications to /etc/ssl/local
/usr/libexec/make-ca/copy-trust-modifications

# Update trust stores
/usr/sbin/make-ca -r
EOF
```

**[BUILDER]** — Install p11-kit by running the following commands:

```bash
mkdir p11-build &&
cd    p11-build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D trust_paths=/etc/pki/anchors &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
ln -sfv /usr/libexec/p11-kit/trust-extract-compat \
        /usr/bin/update-ca-certificates
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The p11-kit trust module (/usr/lib/pkcs11/p11-kit-trust.so) can be used as a drop-in replacement for /usr/lib/libnssckbi.so to transparently make the system CAs available to NSS aware applications, rather than the static list provided by…

```bash
ln -sfv ./pkcs11/p11-kit-trust.so /usr/lib/libnssckbi.so
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf p11-kit-0.26.5.tar.xz | head -1 | cut -d/ -f1)"
```


### make-ca-1.16.1

*BLFS 13.1 · ID `make-ca` · Stage A* · *Build time:* less than 0.1 SBU (with all runtime deps) · *Disk space:* 164 KB (with all runtime deps)

**Requires:** `p11-kit`

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://github.com/lfs-book/make-ca/archive/v1.16.1/make-ca-1.16.1.tar.gz
```

MD5 sum of `make-ca-1.16.1.tar.gz`: `bf9cea2d24fc5344d4951b49f275c595` (check with `md5sum make-ca-1.16.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf make-ca-1.16.1.tar.gz
cd "$(tar -tf make-ca-1.16.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — At first, remove the -t option from the mktemp commands in the script. This option is deprecated and it can cause unwanted effects if TMPDIR is set in the environment:

```bash
sed '/mktemp/s/-t //' -i make-ca
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install the various certificate stores, first install the make-ca script into the correct location. As the root user:

```bash
make install &&
install -vdm755 /etc/ssl/local
```

> **Warning (BLFS):** Technically, this package is already installed at this point. But most packages listing make-ca as a dependency actually require the system certificate store set up by this package, rather than the make-ca program itself. So the instructions for using make-ca for setting up the system certificate store are included in this section. You should make sure the required runtime dependency for make-ca is satisfied now, and continue to follow the instructions.

> **Side note (BLFS):** If running the script a second time with the same version of certdata.txt, for instance, to update the stores when make-ca is upgraded, or to add additional stores as the requisite software is installed, replace the -g switch with the -r switch in the command line. If packaging, run make-ca --help to see all available command line options.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, download the certificate source and prepare for system use with the following command:

```bash
/usr/sbin/make-ca -g
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — You should periodically update the store with the above command, either manually, or via a systemd timer. A timer is installed at /usr/lib/systemd/system/update-pki.timer that, if enabled, will check for updates weekly.Execute the following commands, as…

```bash
systemctl enable update-pki.timer
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you need to override trust values, or otherwise need to create an OpenSSL trusted certificate manually from a regular PEM encoded file, you need to add trust arguments to the openssl command, and create a new certificate. For example, using the CAcert…

```bash
wget http://www.cacert.org/certs/root.crt &&
wget http://www.cacert.org/certs/class3.crt &&
openssl x509 -in root.crt -text -fingerprint -setalias "CAcert Class 1 root" \
        -addtrust serverAuth -addtrust emailProtection -addtrust codeSigning \
        > /etc/ssl/local/CAcert_Class_1_root.pem &&
openssl x509 -in class3.crt -text -fingerprint -setalias "CAcert Class 3 root" \
        -addtrust serverAuth -addtrust emailProtection -addtrust codeSigning \
        > /etc/ssl/local/CAcert_Class_3_root.pem &&
/usr/sbin/make-ca -r
```

**[BUILDER]** — *(Optional — skip if unsure)* Occasionally, there may be instances where you don't agree with Mozilla's inclusion of a particular certificate authority. If you'd like to override the default trust of a particular CA, simply create a copy of the existing certificate in /etc/ssl/local…

```bash
openssl x509 -in /etc/ssl/certs/Makebelieve_CA_Root.pem \
             -text \
             -fingerprint \
             -setalias "Disabled Makebelieve CA Root" \
             -addreject serverAuth \
             -addreject emailProtection \
             -addreject codeSigning \
       > /etc/ssl/local/Disabled_Makebelieve_CA_Root.pem &&
/usr/sbin/make-ca -r
```

**Configure:**

**[BUILDER]** — To use the system certificates in Python3, you should set _PIP_STANDALONE_CERT to point to them, e.g for the bash shell:

```bash
export _PIP_STANDALONE_CERT=/etc/pki/tls/certs/ca-bundle.crt
```

> **Warning (BLFS):** If you have created virtual environments, for example when testing modules, and those include the Requests and Certifi modules in ~/.local/lib/python3.14/, then those local modules will be used instead of the system certificates unless you remove the local modules.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To use the system certificates in Python3 with the BLFS profiles, add the following variable to your system or personal profiles:

```bash
mkdir -pv /etc/profile.d &&
cat > /etc/profile.d/pythoncerts.sh << "EOF"
# Begin /etc/profile.d/pythoncerts.sh

export _PIP_STANDALONE_CERT=/etc/pki/tls/certs/ca-bundle.crt

# End /etc/profile.d/pythoncerts.sh
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf make-ca-1.16.1.tar.gz | head -1 | cut -d/ -f1)"
```


### libunistring-1.4.2

*BLFS 13.1 · ID `libunistring` · Stage A* · *Build time:* 0.6 SBU (add 0.3 SBU for tests; both using parallelism=4) · *Disk space:* 58 MB (add 46 MB for tests)

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://ftp.gnu.org/gnu/libunistring/libunistring-1.4.2.tar.xz
```

MD5 sum of `libunistring-1.4.2.tar.xz`: `e033195d90d0803063f3fecc77148124` (check with `md5sum libunistring-1.4.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libunistring-1.4.2.tar.xz
cd "$(tar -tf libunistring-1.4.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libunistring by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --docdir=/usr/share/doc/libunistring-1.4.2 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libunistring-1.4.2.tar.xz | head -1 | cut -d/ -f1)"
```


### libidn2-2.3.8

*BLFS 13.1 · ID `libidn2` · Stage A* · *Build time:* 0.1 SBU (add 0.6 SBU for tests) · *Disk space:* 21 MB (add 3 MB for tests)

**Recommended (included):** `libunistring`

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://ftp.gnu.org/gnu/libidn/libidn2-2.3.8.tar.gz
```

MD5 sum of `libidn2-2.3.8.tar.gz`: `a8e113e040d57a523684e141970eea7a` (check with `md5sum libidn2-2.3.8.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libidn2-2.3.8.tar.gz
cd "$(tar -tf libidn2-2.3.8.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libidn2 by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libidn2-2.3.8.tar.gz | head -1 | cut -d/ -f1)"
```


### libpsl-0.23.3

*BLFS 13.1 · ID `libpsl` · Stage A* · *Build time:* less than 0.1 SBU (including tests) · *Disk space:* 51 MB

**Recommended (included):** `libidn2`, `libunistring`

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://github.com/rockdaboot/libpsl/releases/download/0.23.3/libpsl-0.23.3.tar.gz
```

MD5 sum of `libpsl-0.23.3.tar.gz`: `596df43f3c2a8f1d4a677b032ccbc820` (check with `md5sum libpsl-0.23.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libpsl-0.23.3.tar.gz
cd "$(tar -tf libpsl-0.23.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libpsl by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libpsl-0.23.3.tar.gz | head -1 | cut -d/ -f1)"
```


### Wget-1.25.0

*BLFS 13.1 · ID `wget` · Stage A* · *Build time:* 0.3 SBU (add 0.4 SBU for tests) · *Disk space:* 38 MB (add 27 MB for tests)

**Recommended (included):** `libpsl`  
**Needed at runtime:** `make-ca`

> **Warning:** Wget isn't installed yet, so this package downloads with **`~/fetch`** (2.4). Always check the MD5 sum below.

**[BUILDER]** — Download:

```bash
cd ~/src
~/fetch https://ftp.gnu.org/gnu/wget/wget-1.25.0.tar.gz
```

MD5 sum of `wget-1.25.0.tar.gz`: `c70ba58b36f944e8ba1d655ace552881` (check with `md5sum wget-1.25.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf wget-1.25.0.tar.gz
cd "$(tar -tf wget-1.25.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, make a fix to make the package compatible with OpenSSL 4. The bash variable is for presentation purposes due to the long line.

```bash
NEW_LINE='#if !defined OPENSSL_NO_SSL3_METHOD '
NEW_LINE+='&& OPENSSL_VERSION_NUMBER < 0x40000000L'

sed -i "/SSL3/c $NEW_LINE" src/openssl.c

unset NEW_LINE
```

**[BUILDER]** — Install Wget by running the following commands:

```bash
./configure --prefix=/usr      \
            --sysconfdir=/etc  \
            --with-ssl=openssl &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf wget-1.25.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Linux-PAM-1.7.2

*BLFS 13.1 · ID `linux-pam` · Stage A* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 16 MB (with tests)

**Needed at runtime:** `shadow`, `systemd`, `libpwquality`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/linux-pam/linux-pam/releases/download/v1.7.2/Linux-PAM-1.7.2.tar.xz
wget https://anduin.linuxfromscratch.org/BLFS/Linux-PAM/Linux-PAM-1.7.2-docs.tar.xz
```

MD5 sum of `Linux-PAM-1.7.2.tar.xz`: `934c26eca3fada956356a30489e86291` (check with `md5sum Linux-PAM-1.7.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf Linux-PAM-1.7.2.tar.xz
cd "$(tar -tf Linux-PAM-1.7.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you've installed docbook-xml-5.0, docbook-xsl-ns-1.79.2, libxslt-1.1.45, and Lynx-2.9.3 and you wish to generate the plain text format of the documentations, modify meson.build to use Lynx-2.9.3 instead of W3m or Elinks that BLFS does not provide:

```bash
sed -e "s/'elinks'/'lynx'/"                       \
    -e "s/'-no-numbering', '-no-references'/      \
          '-force-html', '-nonumbers', '-stdin'/" \
    -i meson.build
```

**[BUILDER]** — Compile and link Linux PAM by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..        \
  --prefix=/usr       \
  --buildtype=release \
  -D docdir=/usr/share/doc/Linux-PAM-1.7.2 &&

ninja
```

> **Warning (BLFS):** If you have a system with Linux PAM installed and working, be careful when modifying the files in /etc/pam.d, since your system may become totally unusable. If you want to run the tests, you do not need to create another /etc/pam.d/other file. The existing file can be used for the tests.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For a first-time installation, create a configuration file by issuing the following commands as the root user:

```bash
install -v -m755 -d /etc/pam.d &&

cat > /etc/pam.d/other << "EOF"
auth     required       pam_deny.so
account  required       pam_deny.so
password required       pam_deny.so
session  required       pam_deny.so
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For a first-time installation, remove the configuration file created earlier by issuing the following command as the root user:

```bash
rm -fv /etc/pam.d/other
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
chmod -v 4755 /usr/sbin/unix_chkpwd
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you do not have the optional dependencies installed to build the documentation and downloaded the optional pre-built documentation, again as the root user:

```bash
tar -C / -xvf ../../Linux-PAM-1.7.2-docs.tar.xz
```

**Configure:**

*Example only — don't run:* Configuration information is placed in /etc/pam.d/. Here is a sample file:

```text
# Begin /etc/pam.d/other

auth            required        pam_unix.so     nullok
account         required        pam_unix.so
session         required        pam_unix.so
password        required        pam_unix.so     nullok

# End /etc/pam.d/other
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now create some generic configuration files. As the root user:

```bash
install -vdm755 /etc/pam.d &&
cat > /etc/pam.d/system-account << "EOF" &&
# Begin /etc/pam.d/system-account

account   required    pam_unix.so

# End /etc/pam.d/system-account
EOF

cat > /etc/pam.d/system-auth << "EOF" &&
# Begin /etc/pam.d/system-auth

auth      required    pam_unix.so

# End /etc/pam.d/system-auth
EOF

cat > /etc/pam.d/system-session << "EOF" &&
# Begin /etc/pam.d/system-session

session   required    pam_unix.so

# End /etc/pam.d/system-session
EOF

cat > /etc/pam.d/system-password << "EOF"
# Begin /etc/pam.d/system-password

# use yescrypt hash for encryption, use shadow, and try to use any
# previously defined authentication token (chosen password) set by any
# prior module.
password  required    pam_unix.so       yescrypt shadow try_first_pass

# End /etc/pam.d/system-password
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Next, add a restrictive /etc/pam.d/other configuration file. With this file, programs that are PAM aware will not run unless a configuration file specifically for that application exists.

```bash
cat > /etc/pam.d/other << "EOF"
# Begin /etc/pam.d/other

auth        required        pam_warn.so
auth        required        pam_deny.so
account     required        pam_warn.so
account     required        pam_deny.so
password    required        pam_warn.so
password    required        pam_deny.so
session     required        pam_warn.so
session     required        pam_deny.so

# End /etc/pam.d/other
EOF
```

> **Warning (BLFS):** You should now reinstall the Shadow-4.20.2 and Systemd-261.2 packages.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf Linux-PAM-1.7.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Shadow-4.20.2 (rebuild)

*BLFS 13.1 · ID `shadow` · Stage A* · *Build time:* 0.4 SBU · *Disk space:* 100 MB

> **Side note:** BLFS asks for this rebuild after installing Linux-PAM, so that the package uses PAM.

**Requires:** `linux-pam`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/shadow-maint/shadow/releases/download/4.20.2/shadow-4.20.2.tar.xz
```

MD5 sum of `shadow-4.20.2.tar.xz`: `f52e717bd330818c67bd57c897ec5a8e` (check with `md5sum shadow-4.20.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf shadow-4.20.2.tar.xz
cd "$(tar -tf shadow-4.20.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Warning (BLFS):** The installation commands shown below are for installations where Linux-PAM has been installed and Shadow is being reinstalled to support the Linux-PAM installation.

**[BUILDER]** — Reinstall Shadow by running the following commands:

```bash
find man -name Makefile.in -exec sed -i 's/getspnam\.3 / /' {} \; &&
find man -name Makefile.in -exec sed -i 's/passwd\.5 / /'   {} \; &&

sed -e 's@#ENCRYPT_METHOD DES@ENCRYPT_METHOD YESCRYPT@' \
    -e 's@/var/spool/mail@/var/mail@'                   \
    -e '/PATH=/{s@/sbin:@@;s@/bin:@@}'                  \
    -i etc/login.defs                                   &&

./configure --sysconfdir=/etc   \
            --disable-static    \
            --without-libbsd    \
            --with-{b,yes}crypt &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make exec_prefix=/usr pamddir= install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The man pages were installed in LFS, but if reinstallation is desired, run (as the root user):

```bash
make -C man install-man
```

**Configure:**

> **Side note (BLFS):** The rest of this page is devoted to configuring Shadow to work properly with Linux-PAM.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The login program currently performs many functions which Linux-PAM modules should now handle. The following sed command will comment out the appropriate lines in /etc/login.defs, and stop login from performing these functions (a backup file named…

```bash
install -v -m644 /etc/login.defs /etc/login.defs.orig &&
for FUNCTION in FAIL_DELAY               \
                FAILLOG_ENAB             \
                LASTLOG_ENAB             \
                MAIL_CHECK_ENAB          \
                OBSCURE_CHECKS_ENAB      \
                PORTTIME_CHECKS_ENAB     \
                QUOTAS_ENAB              \
                CONSOLE MOTD_FILE        \
                FTMP_FILE NOLOGINS_FILE  \
                ENV_HZ PASS_MIN_LEN      \
                SU_WHEEL_ONLY            \
                PASS_CHANGE_TRIES        \
                PASS_ALWAYS_WARN         \
                CHFN_AUTH ENCRYPT_METHOD \
                ENVIRON_FILE
do
    sed -i "s/^${FUNCTION}/# &/" /etc/login.defs
done
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, create the following Linux-PAM configuration files in the /etc/pam.d/ directory (or add the contents to the /etc/pam.conf file) using the following commands:

```bash
cat > /etc/pam.d/login << "EOF"
# Begin /etc/pam.d/login

# Set failure delay before next prompt to 3 seconds
auth      optional    pam_faildelay.so  delay=3000000

# Check to make sure that the user is allowed to login
auth      requisite   pam_nologin.so

# Check to make sure that root is allowed to login
# Disabled by default. You will need to create /etc/securetty
# file for this module to function. See man 5 securetty.
#auth      required    pam_securetty.so

# Additional group memberships - disabled by default
#auth      optional    pam_group.so

# include system auth settings
auth      include     system-auth

# check access for the user
account   required    pam_access.so

# include system account settings
account   include     system-account

# Set default environment variables for the user
session   required    pam_env.so

# Set resource limits for the user
session   required    pam_limits.so

# Display the message of the day - Disabled by default
#session   optional    pam_motd.so

# Check user's mail - Disabled by default
#session   optional    pam_mail.so      standard quiet

# include system session and password settings
session   include     system-session
password  include     system-password

# End /etc/pam.d/login
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cat > /etc/pam.d/passwd << "EOF"
# Begin /etc/pam.d/passwd

password  include     system-password

# End /etc/pam.d/passwd
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cat > /etc/pam.d/su << "EOF"
# Begin /etc/pam.d/su

# always allow root
auth      sufficient  pam_rootok.so

# Allow users in the wheel group to execute su without a password
# disabled by default
#auth      sufficient  pam_wheel.so trust use_uid

# include system auth settings
auth      include     system-auth

# limit su to users in the wheel group
# disabled by default
#auth      required    pam_wheel.so use_uid

# include system account settings
account   include     system-account

# Set default environment variables for the service user
session   required    pam_env.so

# include system session settings
session   include     system-session

# End /etc/pam.d/su
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cat > /etc/pam.d/chpasswd << "EOF"
# Begin /etc/pam.d/chpasswd

# always allow root
auth      sufficient  pam_rootok.so

# include system auth and account settings
auth      include     system-auth
account   include     system-account
password  include     system-password

# End /etc/pam.d/chpasswd
EOF

sed -e s/chpasswd/newusers/ /etc/pam.d/chpasswd >/etc/pam.d/newusers
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cat > /etc/pam.d/chage << "EOF"
# Begin /etc/pam.d/chage

# always allow root
auth      sufficient  pam_rootok.so

# include system auth and account settings
auth      include     system-auth
account   include     system-account

# End /etc/pam.d/chage
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
for PROGRAM in chfn chgpasswd chsh groupadd groupdel \
               groupmems groupmod useradd userdel usermod
do
    install -v -m644 /etc/pam.d/chage /etc/pam.d/${PROGRAM}
    sed -i "s/chage/$PROGRAM/" /etc/pam.d/${PROGRAM}
done
```

> **Warning (BLFS):** At this point, you should do a simple test to see if Shadow is working as expected. Open another terminal and log in as root, and then run login and login as another user. If you do not see any errors, then all is well and you should proceed with the rest of the configuration. If you did receive errors, stop now and double check the above configuration files manually. Any error is the sign of an error in the above procedure. You can also run the test suite from the Linux-PAM package to assist you in determining the problem. If you cannot find and fix the error, you should recompile Shadow adding the --without-libpam switch to the configure command in the above instructions (also move the /etc/login.defs.orig backup file to /etc/login.defs). If you fail to do this and the errors remain, you will be unable to log into your system.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Instead of using the /etc/login.access file for controlling access to the system, Linux-PAM uses the pam_access.so module along with the /etc/security/access.conf file. Rename the /etc/login.access file using the following command:

```bash
if [ -f /etc/login.access ]; then mv -v /etc/login.access{,.NOUSE}; fi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Instead of using the /etc/limits file for limiting usage of system resources, Linux-PAM uses the pam_limits.so module along with the /etc/security/limits.conf file. Rename the /etc/limits file using the following command:

```bash
if [ -f /etc/limits ]; then mv -v /etc/limits{,.NOUSE}; fi
```

> **Warning (BLFS):** Be sure to test the login capabilities of the system before logging out. Errors in the configuration can cause a permanent lockout requiring a boot from an external source to correct the problem.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf shadow-4.20.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Systemd-261.2 (rebuild)

*BLFS 13.1 · ID `systemd` · Stage A* · *Build time:* 1.2 SBU (with tests using 4 cores) · *Disk space:* 396 MB (with tests)

> **Side note:** BLFS asks for this rebuild after installing Linux-PAM, so that the package uses PAM.

**Recommended (included):** `linux-pam`  
**Needed at runtime:** `polkit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/systemd/systemd/archive/v261.2/systemd-261.2.tar.gz
```

MD5 sum of `systemd-261.2.tar.gz`: `e3f04ccc83a28ec5e80c5432bb8329f5` (check with `md5sum systemd-261.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf systemd-261.2.tar.gz
cd "$(tar -tf systemd-261.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Warning (BLFS):** If a previous version of systemd has been installed, remove a service that will generate errors on following boots. As the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If a previous version of systemd has been installed, remove a service that will generate errors on following boots. As the root user:

```bash
rm -fv /usr/lib/systemd/system/systemd-update-utmp-runlevel.service
```

**[BUILDER]** — Remove two unneeded groups, render and sgx, from the default udev rules:

```bash
sed -i -e 's/GROUP="render"/GROUP="video"/' \
       -e 's/GROUP="sgx", //' rules.d/50-udev-default.rules.in
```

**[BUILDER]** — Rebuild systemd by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=/usr            \
      --buildtype=release      \
      -D default-dnssec=no     \
      -D firstboot=false       \
      -D install-tests=false   \
      -D ldconfig=false        \
      -D man=auto              \
      -D sysusers=false        \
      -D rpmmacrosdir=no       \
      -D homed=disabled        \
      -D mode=release          \
      -D pam=enabled           \
      -D pamconfdir=/etc/pam.d \
      -D dev-kvm-mode=0660     \
      -D nobody-group=nogroup  \
      -D sysupdate=disabled    \
      -D ukify=disabled        \
      -D docdir=/usr/share/doc/systemd-261.2 &&

ninja
```

> **Side note (BLFS):** For the best test results, make sure you run the test suite from a system that is booted by the same systemd version you are rebuilding.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The /etc/pam.d/system-session file needs to be modified and a new file needs to be created in order for systemd-logind to work correctly. Run the following commands as the root user:

```bash
grep 'pam_systemd' /etc/pam.d/system-session ||
cat >> /etc/pam.d/system-session << "EOF"
# Begin Systemd addition

session  required    pam_loginuid.so
session  optional    pam_systemd.so

# End Systemd addition
EOF

cat > /etc/pam.d/systemd-user << "EOF"
# Begin /etc/pam.d/systemd-user

account  required    pam_access.so
account  include     system-account

session  required    pam_env.so
session  required    pam_limits.so
session  required    pam_loginuid.so
session  optional    pam_keyinit.so force revoke
session  optional    pam_systemd.so

auth     required    pam_deny.so
password required    pam_deny.so

# End /etc/pam.d/systemd-user
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, replace the running systemd manager (the init process) with the systemd executable newly built and installed:

```bash
systemctl daemon-reexec
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — A desktop environment often runs as a group of systemd user services. Those services are spawned by the systemd per-user instance, instead of the login shell. To ensure those services get the environment variables we've set via /etc/profile.d, as the root…

```bash
install -vdm755 /etc/systemd/user-environment-generators &&
cat > /etc/systemd/user-environment-generators/50-profile.sh << "EOF" &&
#!/usr/bin/env -S -i /usr/bin/bash
# SPDX-License-Identifier: MIT

. /etc/profile

# Systemd should have already set a better value for them.
unset XDG_RUNTIME_DIR
for i in $(locale); do
  unset ${i%=*}
done

# Some shell magic that we don't want to expose.
unset SHLVL

# Systemd does not want to pass functions to the environment
for i in $(declare -pF | awk '{print $3}'); do
  unset -f $i
done

python3 << _EOF
import os
for var in os.environ:
  # Simply unsetting them in shell does not work.
  if var in ['LC_CTYPE', '_']:
    continue

  print(var + '=' + os.environ[var])
_EOF
EOF

chmod -v 755 /etc/systemd/user-environment-generators/50-profile.sh
```

**[BUILDER]** — *(Optional — skip if unsure)* Read systemd.environment-generator(7) for details about the systemd environment generators. Note that if you've edited the content of /etc/profile.d when a desktop environment is running, you need to sync the change into the systemd per-user instance:

```bash
systemctl --user unset-environment \
  $(/etc/systemd/user-environment-generators/50-profile.sh | sed 's/=.*//')
systemctl --user daemon-reload
```

> **Warning (BLFS):** Now ensure Shadow-4.20.2 has been already rebuilt with Linux-PAM-1.7.2 support first, then logout, and login again. This will ensure that the running login session is registered with systemd-logind, and that a per-user systemd instance is running for each user owning a login session. Many BLFS packages listing systemd as a dependency need the systemd-logind integration and/or a running per-user systemd instance at runtime.

> **Warning (BLFS):** If you are upgrading from a previous version of systemd and an initrd is used for system boot, you should generate a new initrd before rebooting the system.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf systemd-261.2.tar.gz | head -1 | cut -d/ -f1)"
```


### Sudo-1.9.17p2

*BLFS 13.1 · ID `sudo` · Stage A* · *Build time:* 0.2 SBU (with parallelism=4; add 0.1 SBU for tests) · *Disk space:* 54 MB (add 10 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.sudo.ws/dist/sudo-1.9.17p2.tar.gz
```

MD5 sum of `sudo-1.9.17p2.tar.gz`: `dcbf46f739ae06b076e1a11cbb271a10` (check with `md5sum sudo-1.9.17p2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf sudo-1.9.17p2.tar.gz
cd "$(tar -tf sudo-1.9.17p2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix building sudo with openssl-4:

```bash
sed -e 's/\([->.a-zA-Z_]*\)->length/ASN1_STRING_length(\1)/' \
    -i lib/iolog/hostcheck.c
```

**[BUILDER]** — Install Sudo by running the following commands:

```bash
./configure --prefix=/usr         \
            --libexecdir=/usr/lib \
            --with-secure-path    \
            --with-env-editor     \
            --docdir=/usr/share/doc/sudo-1.9.17p2 \
            --with-passprompt="[sudo] password for %p: " &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — A couple of common configuration changes are to set the path for the super user and to allow members of the wheel group to execute all commands after providing their own credentials. Use the following commands to create the /etc/sudoers.d/00-sudo…

```bash
cat > /etc/sudoers.d/00-sudo << "EOF"
Defaults secure_path="/usr/sbin:/usr/bin"
%wheel ALL=(ALL) ALL
EOF
```

> **Side note (BLFS):** In very simple installations where there is only one user, it may be easier to just edit the /etc/sudoers file directly. In that case, the secure_path entry may not be needed and using sudo -E ... can import the non-privileged user's full environment into the privileged session. The files in the /etc/sudoers.d directory are parsed in sorted lexical order. Be careful that entries in an added file do not overwrite previous entries.

> **Side note (BLFS):** The Sudo developers highly recommend using the visudo program to edit the sudoers file. This will provide basic sanity checking like syntax parsing and file permission to avoid some possible mistakes that could lead to a vulnerable configuration.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If PAM is installed on the system, Sudo is built with PAM support. In that case, issue the following command as the root user to create the PAM configuration file:

```bash
cat > /etc/pam.d/sudo << "EOF"
# Begin /etc/pam.d/sudo

# include the default auth settings
auth      include     system-auth

# include the default account settings
account   include     system-account

# Set default environment variables for the service user
session   required    pam_env.so

# include system session defaults
session   include     system-session

# End /etc/pam.d/sudo
EOF
chmod 644 /etc/pam.d/sudo
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf sudo-1.9.17p2.tar.gz | head -1 | cut -d/ -f1)"
```


### icu-78.3

*BLFS 13.1 · ID `icu` · Stage A* · *Build time:* 0.5 SBU (Using parallelism=4; add 2.1 SBU for tests) · *Disk space:* 362 MB (add 48 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/unicode-org/icu/releases/download/release-78.3/icu4c-78.3-sources.tgz
```

MD5 sum of `icu4c-78.3-sources.tgz`: `a7b736b570ef0e180c96a31715a00c78` (check with `md5sum icu4c-78.3-sources.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf icu4c-78.3-sources.tgz
cd "$(tar -tf icu4c-78.3-sources.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package expands to the directory icu.

**[BUILDER]** — A part of a test cannot be run on i686. Avoid executing it when building for that platform:

```bash
case $(uname -m) in
  i?86) sed -e "s/U_PLATFORM_IS_LINUX_BASED/__X86_64__ \&\& &/" \
            -i source/test/intltest/ustrtest.cpp ;;
esac
```

**[BUILDER]** — Install ICU by running the following commands:

```bash
cd source                 &&
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf icu4c-78.3-sources.tgz | head -1 | cut -d/ -f1)"
```


### libxml2-2.15.3

*BLFS 13.1 · ID `libxml2` · Stage A* · *Build time:* less than 0.1 SBU (Using parallelism=4; with tests and documentation) · *Disk space:* 64 MB (add 27 MB for documentation and 17 MB for tests)

**Recommended (included):** `icu`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libxml2/2.15/libxml2-2.15.3.tar.xz
wget https://www.w3.org/XML/Test/xmlts20130923.tar.gz
```

MD5 sum of `libxml2-2.15.3.tar.xz`: `b7b0123654f86ebf630a5cbedaafdece` (check with `md5sum libxml2-2.15.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxml2-2.15.3.tar.xz
cd "$(tar -tf libxml2-2.15.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, remove an unnecessary call to git in meson.build:

```bash
sed -i "/'git'/,+3d" meson.build
```

**[BUILDER]** — Install libxml2 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D history=enabled  \
      -D icu=enabled      &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to build and install the manual pages and the documentation, you should have libxslt-1.1.45 and Doxygen-1.18.0 installed, and run:

```bash
sed -e "/^dir_doc/s/\$/ + '-' + meson.project_version()/" \
    -i ../meson.build                                     &&
meson configure -D docs=enabled                           &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you downloaded the test suite, issue the following command:

```bash
tar xf ../../xmlts20130923.tar.gz -C ..
```

> **Side note (BLFS):** The tests use http://localhost/ to test parsing of external entities. If the machine where you run the tests serves as a web site, the tests may hang, depending on the content of the file served. It is therefore recommended to shut down the server during the tests, as the root user:

**[BUILDER]** — *(Optional — skip if unsure)* The tests use http://localhost/ to test parsing of external entities. If the machine where you run the tests serves as a web site, the tests may hang, depending on the content of the file served. It is therefore recommended to shut down the server during…

```bash
systemctl stop httpd.service
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The xml2-config may return flags needed to link against the static library for the project, including the references to the icu-78.3 libraries. That would be pointless because we only install the shared library. To make things worse, that may cause some…

```bash
sed "s/--static/--shared/" -i /usr/bin/xml2-config
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxml2-2.15.3.tar.xz | head -1 | cut -d/ -f1)"
```


### nghttp2-1.70.0

*BLFS 13.1 · ID `nghttp2` · Stage A* · *Build time:* 0.1 SBU · *Disk space:* 29 MB

**Recommended (included):** `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/nghttp2/nghttp2/releases/download/v1.70.0/nghttp2-1.70.0.tar.xz
```

MD5 sum of `nghttp2-1.70.0.tar.xz`: `3df2b4b51caa13b76032bfd2d11d4ab2` (check with `md5sum nghttp2-1.70.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nghttp2-1.70.0.tar.xz
cd "$(tar -tf nghttp2-1.70.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install nghttp2 by running the following commands:

```bash
./configure --prefix=/usr     \
            --disable-static  \
            --enable-lib-only \
            --docdir=/usr/share/doc/nghttp2-1.70.0 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nghttp2-1.70.0.tar.xz | head -1 | cut -d/ -f1)"
```


### cURL-8.21.0

*BLFS 13.1 · ID `curl` · Stage A* · *Build time:* 0.3 SBU (add 4.1 SBU for tests (without valgrind, add 17 SBU with valgrind) all using parallelism=4) · *Disk space:* 51 64 MB (with tests)

**Recommended (included):** `libpsl`, `nghttp2`  
**Needed at runtime:** `make-ca`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://curl.se/download/curl-8.21.0.tar.xz
```

MD5 sum of `curl-8.21.0.tar.xz`: `230131079987135cbe1eadb77a04af57` (check with `md5sum curl-8.21.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf curl-8.21.0.tar.xz
cd "$(tar -tf curl-8.21.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install cURL by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --with-openssl   \
            --with-ca-path=/etc/ssl/certs &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&

rm -rf docs/examples/.deps &&

find docs \( -name Makefile\* -o  \
             -name \*.1       -o  \
             -name \*.3       -o  \
             -name CMakeLists.txt \) -delete &&

cp -v -R docs -T /usr/share/doc/curl-8.21.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf curl-8.21.0.tar.xz | head -1 | cut -d/ -f1)"
```


### libarchive-3.8.9

*BLFS 13.1 · ID `libarchive` · Stage A* · *Build time:* 1.1 SBU (with tests) · *Disk space:* 91 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libarchive/libarchive/releases/download/v3.8.9/libarchive-3.8.9.tar.xz
```

MD5 sum of `libarchive-3.8.9.tar.xz`: `535e3afec5f61d493f0b1b9e8bcf7539` (check with `md5sum libarchive-3.8.9.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libarchive-3.8.9.tar.xz
cd "$(tar -tf libarchive-3.8.9.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libarchive by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Still as the root user, create a symlink so we can use bsdunzip as unzip, instead of relying on the unmaintained Unzip package:

```bash
ln -sfv bsdunzip /usr/bin/unzip
```

> **Side note (BLFS):** As discussed in locale-wrong-filename-encoding, if the Zip archive to be extracted contains any file with a name containing any non-Latin characters, you need to manually specify the encoding of those characters or they will be turned into unreadable sequences in the extracted file name. For example, if a Zip archive created with WinZip, archive.zip, contains a file named with Simplified Chinese characters, the encoding should be CP936 and the -I cp936 option should be used. I.e. the command to extract the archive should be unzip -I cp936 archive.zip.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libarchive-3.8.9.tar.xz | head -1 | cut -d/ -f1)"
```


### libuv-1.52.1

*BLFS 13.1 · ID `libuv` · Stage A* · *Build time:* 0.5 SBU (with tests and man page) · *Disk space:* 33 MB (with tests and man page)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://dist.libuv.org/dist/v1.52.1/libuv-v1.52.1.tar.gz
```

MD5 sum of `libuv-v1.52.1.tar.gz`: `db711bbe3822dd4fe51fad0cd78baa57` (check with `md5sum libuv-v1.52.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libuv-v1.52.1.tar.gz
cd "$(tar -tf libuv-v1.52.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Warning (BLFS):** The sh autogen.sh command below fails if the ACLOCAL environment variable is set as specified in Introduction to Xorg-7. If it is used, ACLOCAL needs to be unset for this package and then reset for other packages.

**[BUILDER]** — Install libuv by running the following commands:

```bash
sh autogen.sh                              &&
./configure --prefix=/usr --disable-static &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you installed the optional Sphinx-9.1.0 python module, create the man page:

```bash
make man -C docs
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the man page, install it as the root user:

```bash
install -Dm644 docs/build/man/libuv.1 /usr/share/man/man1
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libuv-v1.52.1.tar.gz | head -1 | cut -d/ -f1)"
```


### CMake-4.4.2

*BLFS 13.1 · ID `cmake` · Stage A* · *Build time:* 2.2 SBU (add 4.3 SBU for tests, both using parallelism=4) · *Disk space:* 2.3 GB (with tests)

**Recommended (included):** `curl`, `libarchive`, `libuv`, `nghttp2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://cmake.org/files/v4.4/cmake-4.4.2.tar.gz
```

MD5 sum of `cmake-4.4.2.tar.gz`: `6911f0379d901db23619413f092b99ef` (check with `md5sum cmake-4.4.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cmake-4.4.2.tar.gz
cd "$(tar -tf cmake-4.4.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install CMake by running the following commands:

```bash
sed -i '/"lib64"/s/64//' Modules/GNUInstallDirs.cmake &&

./bootstrap --prefix=/usr        \
            --system-libs        \
            --mandir=/share/man  \
            --no-system-jsoncpp  \
            --no-system-cppdap   \
            --no-system-librhash \
            --docdir=/share/doc/cmake-4.4.2 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cmake-4.4.2.tar.gz | head -1 | cut -d/ -f1)"
```


### libssh2-1.11.1

*BLFS 13.1 · ID `libssh2` · Stage A* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 15 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.libssh2.org/download/libssh2-1.11.1.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/libssh2-1.11.1-security_fixes-1.patch
```

MD5 sum of `libssh2-1.11.1.tar.gz`: `38857d10b5c5deb198d6989dacace2e6` (check with `md5sum libssh2-1.11.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libssh2-1.11.1.tar.gz
cd "$(tar -tf libssh2-1.11.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix three security vulnerabilities in libssh2:

```bash
patch -Np1 -i ../libssh2-1.11.1-security_fixes-1.patch
```

**[BUILDER]** — Install libssh2 by running the following commands:

```bash
./configure --prefix=/usr          \
            --disable-docker-tests \
            --disable-static       &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libssh2-1.11.1.tar.gz | head -1 | cut -d/ -f1)"
```


### LLVM-22.1.8

*BLFS 13.1 · ID `llvm` · Stage A* · *Build time:* 13 SBU (Add 19 SBU for tests; both using parallelism=8) · *Disk space:* 4.7 GB (1.1 GB installed; add 23 GB for tests and 2.3 GB for documentation)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/llvm/llvm-project/releases/download/llvmorg-22.1.8/llvm-project-22.1.8.src.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/llvm-22.1.8-upstream_fix-1.patch
```

MD5 sum of `llvm-project-22.1.8.src.tar.xz`: `69065494ebcb1150b2a329c1b3db7584` (check with `md5sum llvm-project-22.1.8.src.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf llvm-project-22.1.8.src.tar.xz
cd "$(tar -tf llvm-project-22.1.8.src.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — At first, fix a bug causing wrong code on some conditions:

```bash
patch -Np1 -i ../llvm-22.1.8-upstream_fix-1.patch
```

**[BUILDER]** — There are many Python scripts in this package which use /usr/bin/env python to access the system Python which on LFS is Python-3.14.7. Use the following command to fix these scripts:

```bash
grep -rl '#!.*python$' | xargs sed -i '1s/python$/python3/'
```

**[BUILDER]** — *(Optional — skip if unsure)* Ensure installing the FileCheck program which is needed by the test suite of some packages (for example Rustc-1.97.1):

```bash
sed 's/utility/tool/' -i llvm/utils/FileCheck/CMakeLists.txt
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, create two configuration files to make gSSP enabled by default for clang and clang++, so the default configuration of their SSP feature will be consistent with GCC-16.2.0:

```bash
mkdir -pv /etc/clang &&
for i in clang clang++; do
  echo -fstack-protector-strong > /etc/clang/$i.cfg
done
```

> **Side note (BLFS):** Generally we only create the configuration files after installing the package in BLFS. However in this case the building system will build compiler-rt with clang and clang++, so we create the configuration files before compiling LLVM to ensure compiler-rt built with SSP.

**[BUILDER]** — Install LLVM by running the following commands:

```bash
mkdir -v llvm/build &&
cd       llvm/build &&

CC=gcc CXX=g++                               \
cmake -D CMAKE_INSTALL_PREFIX=/usr           \
      -D CMAKE_SKIP_INSTALL_RPATH=ON         \
      -D LLVM_ENABLE_FFI=ON                  \
      -D CMAKE_BUILD_TYPE=Release            \
      -D LLVM_BUILD_LLVM_DYLIB=ON            \
      -D LLVM_LINK_LLVM_DYLIB=ON             \
      -D LLVM_ENABLE_RTTI=ON                 \
      -D LLVM_TARGETS_TO_BUILD="host;AMDGPU" \
      -D LLVM_ENABLE_PROJECTS=clang          \
      -D LLVM_ENABLE_RUNTIMES=compiler-rt    \
      -D LLVM_BINUTILS_INCDIR=/usr/include   \
      -D LLVM_INCLUDE_BENCHMARKS=OFF         \
      -D CLANG_DEFAULT_PIE_ON_LINUX=ON       \
      -D CLANG_CONFIG_FILE_SYSTEM_DIR=/etc/clang \
      -W no-author -G Ninja ..               &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* LLVM test suite can produce many core dump files. They will occupy a large amount of disk space, and the core dump process can significantly slow down the testing. To test the results with core dump disabled, ensure Systemd-261.2 and Shadow-4.20.2 have…

```bash
systemctl   --user start dbus &&
systemd-run --user --pty -d -G -p LimitCORE=0 ninja check-all
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf llvm-project-22.1.8.src.tar.xz | head -1 | cut -d/ -f1)"
```


### Rustc-1.97.1

*BLFS 13.1 · ID `rust` · Stage A* · *Build time:* 10 SBU (including download time; add 15 SBU for tests, both using parallelism=8) · *Disk space:* 10 GB (324 MB installed); add 11 GB if running the tests

**Requires:** `cmake`, `curl`  
**Recommended (included):** `libssh2`, `llvm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://static.rust-lang.org/dist/rustc-1.97.1-src.tar.xz
```

MD5 sum of `rustc-1.97.1-src.tar.xz`: `c6fc3febcd3b1235cf4f00c3e05559b3` (check with `md5sum rustc-1.97.1-src.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf rustc-1.97.1-src.tar.xz
cd "$(tar -tf rustc-1.97.1-src.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install into the /opt directory, remove any existing /opt/rustc symlink and create a new directory (i.e. with a different name if trying a modified build of the same version). As the root user:

```bash
mkdir -pv /opt/rustc-1.97.1      &&
ln -svfn rustc-1.97.1 /opt/rustc
```

> **Side note (BLFS):** If multiple versions of Rust are installed in /opt, changing to another version only requires changing the /opt/rustc symbolic link and then running ldconfig.

**[BUILDER]** — Create a suitable bootstrap.toml file which will configure the build.

```bash
cat << EOF > bootstrap.toml
# See bootstrap.toml.example for more possible options,
# and see src/bootstrap/defaults/bootstrap.dist.toml for a few options
# automatically set when building from a release tarball
# (unfortunately, we have to override many of them).

# Tell x.py that the editors have reviewed the content of this file
# and updated it to follow the major changes of the building system,
# so x.py will not warn users to review that information.
change-id = 154587

[llvm]
# When using the system installed copy of LLVM, prefer the shared libraries
link-shared = true

# If building the shipped LLVM source, only enable the x86 target
# instead of all the targets supported by LLVM.
targets = "X86"

[build]
description = "for BLFS r13.1"

# Omit the documentation to save time and space (the default is to build them).
docs = false

# Only install these extended tools. Cargo, clippy, rustdoc, and rustfmt
# are installed by a default rustup installation, and rust-src is needed
# to build the Rust code in Linux kernel (in case you need such a kernel
# feature).
tools = ["cargo", "clippy", "rustdoc", "rustfmt", "src"]

[install]
prefix = "/opt/rustc-1.97.1"
docdir = "share/doc/rustc-1.97.1"

[rust]
channel = "stable"

# Enable the same optimizations as the official upstream build.
lto = "thin"
codegen-units = 1

# Don't build llvm-bitcode-linker which is only useful for the NVPTX
# backend that we don't enable.
llvm-bitcode-linker = false

[target.x86_64-unknown-linux-gnu]
llvm-config = "/usr/bin/llvm-config"

[target.i686-unknown-linux-gnu]
llvm-config = "/usr/bin/llvm-config"
EOF
```

**[BUILDER]** — Compile Rust by running the following commands:

```bash
export LIBSSH2_SYS_USE_PKG_CONFIG=1
export LIBSQLITE3_SYS_USE_PKG_CONFIG=1
./x.py build
```

> **Side note (BLFS):** The test suite will generate some messages in the systemd journal for traps on invalid opcodes, and for segmentation faults. In themselves these are nothing to worry about, and they are just a way for a test to be terminated.

**[BUILDER]** — *(Optional — skip if unsure)* If running the test suite, fake a Git executable to allow running the test suite without Git-2.55.0 installed (we are building from a release tarball instead of Git repository here so Git will not be really useful even if it's installed):

```bash
mkdir fake-git && ln -sv /usr/bin/false fake-git/git
```

**[BUILDER]** — *(Optional — skip if unsure)* To run the tests, issue:

```bash
PATH+=:$PWD/fake-git \
./x.py test --no-fail-fast | tee rustc-testlog
```

**[BUILDER]** — Therefore, you should determine the number of failures. The number of tests which passed and failed can be found by running:

```bash
grep '^test result:' rustc-testlog |
 awk '{sum1 += $4; sum2 += $6} END { print sum1 " passed; " sum2 " failed" }'
```

> **Side note (BLFS):** If sudo or su is invoked for switching to the root user, ensure LIBSSH2_SYS_USE_PKG_CONFIG and LIBSQLITE3_SYS_USE_PKG_CONFIG are correctly passed or the following command may rebuild cargo with shipped copies of libssh2 and sqlite. For sudo, use the --preserve-env=LIB{SSH2,SQLITE3}_SYS_USE_PKG_CONFIG option. For su, do not use the - or --login options.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user, install the package:

```bash
./x.py install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Still as the root user, fix the installation of the documentation, symlink a Zsh completion file into the correct location, and move a Bash completion file into the location recommended by the Bash completion maintainers:

```bash
rm -fv /opt/rustc-1.97.1/share/doc/rustc-1.97.1/*.old   &&
install -vm644 README.md                                \
               /opt/rustc-1.97.1/share/doc/rustc-1.97.1 &&

install -vdm755 /usr/share/zsh/site-functions      &&
ln -sfv /opt/rustc/share/zsh/site-functions/_cargo \
        /usr/share/zsh/site-functions

mv -v /etc/bash_completion.d/cargo /usr/share/bash-completion/completions
```

**[BUILDER]** — Finally, unset the exported environment variables:

```bash
unset LIB{SSH2,SQLITE3}_SYS_USE_PKG_CONFIG
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, create the /etc/profile.d/rustc.sh file:

```bash
cat > /etc/profile.d/rustc.sh << "EOF"
# Begin /etc/profile.d/rustc.sh

pathprepend /opt/rustc/bin           PATH

# End /etc/profile.d/rustc.sh
EOF
```

**[BUILDER]** — Immediately after installation, update the current PATH for your current shell as a normal user:

```bash
source /etc/profile.d/rustc.sh
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf rustc-1.97.1-src.tar.xz | head -1 | cut -d/ -f1)"
```


### Git-2.55.0

*BLFS 13.1 · ID `git` · Stage A* · *Build time:* 0.4 SBU (add 2.0 SBU for tests (disk speed dependent) and 1.0 SBU for building docs (all with parallelism=4) · *Disk space:* 403 MB (with tests and downloaded documentation; add 22 MB for building docs)

**Recommended (included):** `curl`, `rust`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.kernel.org/pub/software/scm/git/git-2.55.0.tar.xz
wget https://www.kernel.org/pub/software/scm/git/git-manpages-2.55.0.tar.xz
wget https://www.kernel.org/pub/software/scm/git/git-htmldocs-2.55.0.tar.xz
```

MD5 sum of `git-2.55.0.tar.xz`: `758c02a1b621cc0868ee0a0d99573e6b` (check with `md5sum git-2.55.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf git-2.55.0.tar.xz
cd "$(tar -tf git-2.55.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Git by running the following commands:

```bash
./configure --prefix=/usr                   \
            --with-gitconfig=/etc/gitconfig \
            --with-python=python3           \
            --with-libpcre2                 &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have installed Asciidoc-10.2.1 you can create the html version of the man pages and other docs:

```bash
make html
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have installed Asciidoc-10.2.1 and xmlto-0.0.29 you can create the man pages:

```bash
make man
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make perllibdir=/usr/lib/perl5/5.44/site_perl install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the man pages as the root user:

```bash
make install-man
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the html docs as the root user:

```bash
make htmldir=/usr/share/doc/git-2.55.0 install-html
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you downloaded the man pages untar them as the root user:

```bash
tar -xf ../git-manpages-2.55.0.tar.xz \
    -C /usr/share/man --no-same-owner --no-overwrite-dir
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you downloaded the html docs untar them as the root user:

```bash
mkdir -vp   /usr/share/doc/git-2.55.0 &&
tar   -xf   ../git-htmldocs-2.55.0.tar.xz \
      -C    /usr/share/doc/git-2.55.0 --no-same-owner --no-overwrite-dir &&

find        /usr/share/doc/git-2.55.0 -type d -exec chmod 755 {} \; &&
find        /usr/share/doc/git-2.55.0 -type f -exec chmod 644 {} \;
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For both methods, the html-docs include a lot of plain text files. Reorganize the files as the root user:

```bash
mkdir -vp /usr/share/doc/git-2.55.0/man-pages/{html,text}         &&
mv        /usr/share/doc/git-2.55.0/{git*.adoc,man-pages/text}    &&
mv        /usr/share/doc/git-2.55.0/{git*.,index.,man-pages/}html &&

mkdir -vp /usr/share/doc/git-2.55.0/technical/{html,text}         &&
mv        /usr/share/doc/git-2.55.0/technical/{*.adoc,text}       &&
mv        /usr/share/doc/git-2.55.0/technical/{*.,}html           &&

mkdir -vp /usr/share/doc/git-2.55.0/howto/{html,text}             &&
mv        /usr/share/doc/git-2.55.0/howto/{*.adoc,text}           &&
mv        /usr/share/doc/git-2.55.0/howto/{*.,}html               &&

sed -i '/^<a href=/s|howto/|&html/|' /usr/share/doc/git-2.55.0/howto-index.html &&
sed -i '/^\* link:/s|howto/|&html/|' /usr/share/doc/git-2.55.0/howto-index.adoc
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf git-2.55.0.tar.xz | head -1 | cut -d/ -f1)"
```


### OpenSSH-10.5p1

*BLFS 13.1 · ID `openssh` · Stage A* · *Build time:* 0.3 SBU (Using parallelism=4; running the tests takes about 11 minutes, irrespective of processor speed) · *Disk space:* 103 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.openbsd.org/pub/OpenBSD/OpenSSH/portable/openssh-10.5p1.tar.gz
```

MD5 sum of `openssh-10.5p1.tar.gz`: `a95119f402dfa0166c9dd1237239085c` (check with `md5sum openssh-10.5p1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf openssh-10.5p1.tar.gz
cd "$(tar -tf openssh-10.5p1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — OpenSSH runs as two processes when connecting to other computers. The first process is a privileged process and controls the issuance of privileges as necessary. The second process communicates with the network. Additional installation steps are necessary…

```bash
install -v -g sys -m700 -d /var/lib/sshd &&

groupadd -g 50 sshd        &&
useradd  -c 'sshd PrivSep' \
         -d /var/lib/sshd  \
         -g sshd           \
         -s /bin/false     \
         -u 50 sshd
```

**[BUILDER]** — Install OpenSSH by running the following commands:

```bash
./configure --prefix=/usr                            \
            --sysconfdir=/etc/ssh                    \
            --with-privsep-path=/var/lib/sshd        \
            --with-default-path=/usr/bin             \
            --with-superuser-path=/usr/sbin:/usr/bin \
            --with-pid-dir=/run                      &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m755    contrib/ssh-copy-id /usr/bin     &&

install -v -m644    contrib/ssh-copy-id.1 \
                    /usr/share/man/man1              &&
install -v -m755 -d /usr/share/doc/openssh-10.5p1    &&
install -v -m644    INSTALL LICENCE OVERVIEW README* \
                    /usr/share/doc/openssh-10.5p1
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — There are no required changes to any of these files. However, you may wish to view the /etc/ssh/ files and make any changes appropriate for the security of your system. One recommended change is that you disable root login via ssh. Execute the following…

```bash
echo "PermitRootLogin no" >> /etc/ssh/sshd_config
```

**[BUILDER]** — *(Optional — skip if unsure)* If you want to be able to log in without typing in your password, first create ~/.ssh/id_rsa and ~/.ssh/id_rsa.pub with ssh-keygen and then copy ~/.ssh/id_rsa.pub to ~/.ssh/authorized_keys on the remote computer that you want to log into. You'll need to…

```bash
ssh-keygen &&
ssh-copy-id -i ~/.ssh/id_ed25519.pub REMOTE_USERNAME@REMOTE_HOSTNAME
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Once you've got passwordless logins working it's actually more secure than logging in with a password (as the private key is much longer than most people's passwords). If you would like to now disable password logins, as the root user:

```bash
echo "PasswordAuthentication no" >> /etc/ssh/sshd_config &&
echo "KbdInteractiveAuthentication no" >> /etc/ssh/sshd_config
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If you added Linux-PAM support and you want ssh to use it then you will need to add a configuration file for sshd and enable use of LinuxPAM. Note, ssh only uses PAM to check passwords, if you've disabled password logins these commands are not needed. If…

```bash
sed 's@d/login@d/sshd@g' /etc/pam.d/login > /etc/pam.d/sshd &&
chmod 644 /etc/pam.d/sshd &&
echo "UsePAM yes" >> /etc/ssh/sshd_config
```

> **Side note (BLFS):** Changing the setting of ListenAddress in /etc/sshd/sshd_config is unsupported with the BLFS sshd systemd unit.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the SSH server at system boot, install the sshd.service unit included in the BLFS Systemd Units package.

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-sshd
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf openssh-10.5p1.tar.gz | head -1 | cut -d/ -f1)"
```


### cpio-2.15

*BLFS 13.1 · ID `cpio` · Stage A* · *Build time:* 0.3 SBU (with tests and docs) · *Disk space:* 21 MB (with tests and docs)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/cpio/cpio-2.15.tar.bz2
```

MD5 sum of `cpio-2.15.tar.bz2`: `3394d444ca1905ea56c94b628b706a0b` (check with `md5sum cpio-2.15.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cpio-2.15.tar.bz2
cd "$(tar -tf cpio-2.15.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Add a workaround for an issue shown by gcc15:

```bash
sed -e "/^extern int (\*xstat)/s/()/(const char * restrict,  struct stat * restrict)/" \
    -i src/extern.h
sed -e "/^int (\*xstat)/s/()/(const char * restrict,  struct stat * restrict)/" \
    -i src/global.c
```

**[BUILDER]** — Install cpio by running the following commands:

```bash
./configure --prefix=/usr \
            --enable-mt   \
            --with-rmt=/usr/libexec/rmt &&
make &&
makeinfo --html            -o doc/html      doc/cpio.texi &&
makeinfo --html --no-split -o doc/cpio.html doc/cpio.texi &&
makeinfo --plaintext       -o doc/cpio.txt  doc/cpio.texi
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have texlive-20260301-source installed and wish to create PDF or Postscript documentation, issue one or both of the following commands:

```bash
make -C doc pdf &&
make -C doc ps
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m755 -d /usr/share/doc/cpio-2.15/html &&
install -v -m644    doc/html/* \
                    /usr/share/doc/cpio-2.15/html &&
install -v -m644    doc/cpio.{html,txt} \
                    /usr/share/doc/cpio-2.15
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built PDF or Postscript documentation, install it by issuing the following commands as the root user:

```bash
install -v -m644 doc/cpio.{pdf,ps,dvi} \
                 /usr/share/doc/cpio-2.15
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cpio-2.15.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Which-2.25 and Alternatives

*BLFS 13.1 · ID `which` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 1.3 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/which/which-2.25.tar.gz
```

MD5 sum of `which-2.25.tar.gz`: `60140cb2637634e4f4e68c2e98c6a07b` (check with `md5sum which-2.25.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf which-2.25.tar.gz
cd "$(tar -tf which-2.25.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install which by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The second option (for those who don't want to install the package) is to create a simple script (execute as the root user):

```bash
cat > /usr/bin/which << "EOF"
#!/bin/bash
type -pa "$@" | head -n 1 ; exit ${PIPESTATUS[0]}
EOF
chmod -v 755 /usr/bin/which
chown -v root:root /usr/bin/which
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf which-2.25.tar.gz | head -1 | cut -d/ -f1)"
```


### Nano-9.2

*BLFS 13.1 · ID `nano` · Stage A* · *Build time:* 0.2 SBU · *Disk space:* 30 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.nano-editor.org/dist/v9/nano-9.2.tar.xz
```

MD5 sum of `nano-9.2.tar.xz`: `9bb0f37945afa964d16bffd9e4da3106` (check with `md5sum nano-9.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nano-9.2.tar.xz
cd "$(tar -tf nano-9.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Nano by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --enable-utf8     \
            --docdir=/usr/share/doc/nano-9.2 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m644 doc/{nano.html,sample.nanorc} /usr/share/doc/nano-9.2
```

**Configure:**

*Example only — don't run:* Example configuration (create as a system-wide /etc/nanorc or a personal ~/.nanorc file)

```text
set autoindent
set constantshow
set fill 72
set historylog
set multibuffer
set nohelp
set positionlog
set quickblank
set regexp
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nano-9.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Zip-3.0

*BLFS 13.1 · ID `zip` · Stage A* · *Build time:* 0.1 SBU · *Disk space:* 6.4 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/infozip/zip30.tar.gz
```

MD5 sum of `zip30.tar.gz`: `7b74551e63f8ee6aab6fbc86676c0d37` (check with `md5sum zip30.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf zip30.tar.gz
cd "$(tar -tf zip30.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Zip by running the following commands:

```bash
make -f unix/Makefile generic CC="gcc -std=gnu89"
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make prefix=/usr MANDIR=/usr/share/man/man1 -f unix/Makefile install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf zip30.tar.gz | head -1 | cut -d/ -f1)"
```


### dosfstools-4.2

*BLFS 13.1 · ID `dosfstools` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 4.5 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/dosfstools/dosfstools/releases/download/v4.2/dosfstools-4.2.tar.gz
```

MD5 sum of `dosfstools-4.2.tar.gz`: `49c8e457327dc61efab5b115a27b087a` (check with `md5sum dosfstools-4.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf dosfstools-4.2.tar.gz
cd "$(tar -tf dosfstools-4.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install dosfstools by running the following commands:

```bash
./configure --prefix=/usr            \
            --enable-compat-symlinks \
            --mandir=/usr/share/man  \
            --docdir=/usr/share/doc/dosfstools-4.2 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf dosfstools-4.2.tar.gz | head -1 | cut -d/ -f1)"
```


### libaio-0.3.113

*BLFS 13.1 · ID `libaio` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 1.1 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget -O libaio-0.3.113.tar.gz https://deb.debian.org/debian/pool/main/liba/libaio/libaio_0.3.113.orig.tar.gz
```

MD5 sum of `libaio-0.3.113.tar.gz`: `7d5be185f20eeaae15e267419950aaf7` (check with `md5sum libaio-0.3.113.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libaio-0.3.113.tar.gz
cd "$(tar -tf libaio-0.3.113.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node download fix.** libaio's original download server is gone. The download command above uses Debian's copy of the same release; its MD5 matches the BLFS book exactly.

**Build and install:**

**[BUILDER]** — First, disable the installation of the static library:

```bash
sed -i '/install.*libaio.a/s/^/#/' src/Makefile
```

**[BUILDER]** — *(Optional — skip if unsure)* Next, fix an issue in the test suite:

```bash
case "$(uname -m)" in
  i?86) sed -e "s/off_t/off64_t/" -i harness/cases/23.t ;;
esac
```

**[BUILDER]** — Build libaio by running the following command:

```bash
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, install the package as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libaio-0.3.113.tar.gz | head -1 | cut -d/ -f1)"
```


### LVM2-2.03.42

*BLFS 13.1 · ID `lvm2` · Stage A* · *Build time:* 0.4 SBU (add 9 to 48 SBU for tests, depending on disk speed and options enabled in the kernel) · *Disk space:* 40 MB (add up to 300 MB for transient files for tests in the /tmp directory)

**Requires:** `libaio`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://sourceware.org/ftp/lvm2/LVM2.2.03.42.tgz
```

MD5 sum of `LVM2.2.03.42.tgz`: `1cfc17fcbdc5103492b4504c5ddaa274` (check with `md5sum LVM2.2.03.42.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf LVM2.2.03.42.tgz
cd "$(tar -tf LVM2.2.03.42.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install LVM2 by running the following commands:

```bash
PATH+=:/usr/sbin                \
./configure --prefix=/usr       \
            --enable-cmdlib     \
            --enable-pkgconfig  \
            --enable-udev_sync  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* The tests use udev for logical volume synchronization, so the LVM udev rules and some utilities need to be installed before running the tests. If you are installing LVM2 for the first time, and do not want to install the full package before running the…

```bash
make -C tools install_tools_dynamic &&
make -C udev  install               &&
make -C libdm install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* The tests need the ability to create and remove device nodes in the /tmp directory. On systemd systems, the default is to mount /tmp with the nodev option. Rather than disabling this behavior permanently (since it does have valid security reasons to be…

```bash
mount -o remount,dev /tmp
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To test the results, issue, as the root user:

```bash
LC_ALL=en_US.UTF-8 make check_local
```

**[BUILDER]** — *(Optional — skip if unsure)* The tests do not implement the expected fail possibility and some test failures are expected by upstream. Most tests will fail if the kernel does not have all the device drivers listed above. More failures may happen because some kernel options are…

```bash
     --with-thin-check=    \
     --with-thin-dump=     \
     --with-thin-repair=   \
     --with-thin-restore=  \
     --with-cache-check=   \
     --with-cache-dump=    \
     --with-cache-repair=  \
     --with-cache-restore= \
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
make install_systemd_units
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The default configuration still references the obsolete /var/lock directory. This creates a deadlock at boot time. Change this (as the root user):

```bash
sed -e '/locking_dir =/{s/#//;s/var/run/}' \
    -i /etc/lvm/lvm.conf
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf LVM2.2.03.42.tgz | head -1 | cut -d/ -f1)"
```


### parted-3.7

*BLFS 13.1 · ID `parted` · Stage A* · *Build time:* 0.3 SBU (additional 3.6 SBU for the tests) · *Disk space:* 35 MB (additional 3 MB for the tests and additional 2 MB for optional PDF and Postscript documentation)

**Recommended (included):** `lvm2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/parted/parted-3.7.tar.xz
```

MD5 sum of `parted-3.7.tar.xz`: `b56ec0cf7bc89d61da1585f88fc8ef5e` (check with `md5sum parted-3.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf parted-3.7.tar.xz
cd "$(tar -tf parted-3.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Parted by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make &&

make -C doc html                                       &&
makeinfo --html      -o doc/html       doc/parted.texi &&
makeinfo --plaintext -o doc/parted.txt doc/parted.texi
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have texlive-20260301-source installed and wish to create PDF and Postscript documentation issue the following commands:

```bash
cp build-aux/texinfo.tex doc               &&
texi2pdf -o doc/parted.pdf doc/parted.texi &&
texi2dvi -o doc/parted.dvi doc/parted.texi &&
dvips    -o doc/parted.ps  doc/parted.dvi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To test the results, issue, as the root user:

```bash
make check
```

> **Side note (BLFS):** Many tests are skipped if not run as the root user.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m755 -d /usr/share/doc/parted-3.7/html &&
install -v -m644    doc/html/* \
                    /usr/share/doc/parted-3.7/html &&
install -v -m644    doc/{FAT,API.md,parted.{txt,html}} \
                    /usr/share/doc/parted-3.7
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the optional PDF and Postscript documentation by issuing the following command as the root user:

```bash
install -v -m644 doc/FAT doc/API doc/parted.{pdf,ps,dvi} \
                    /usr/share/doc/parted-3.7
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf parted-3.7.tar.xz | head -1 | cut -d/ -f1)"
```


### efivar-39

*BLFS 13.1 · ID `efivar` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 21 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/rhboot/efivar/archive/39/efivar-39.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/efivar-39-upstream_fixes-1.patch
```

MD5 sum of `efivar-39.tar.gz`: `a8fc3e79336cd6e738ab44f9bc96a5aa` (check with `md5sum efivar-39.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf efivar-39.tar.gz
cd "$(tar -tf efivar-39.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package cannot function properly on a 32-bit system with a 64-bit UEFI implementation. Don't install this package (or efibootmgr) on 32-bit system unless you are absolutely sure you have a 32-bit UEFI implementation, which is very rare in practice.

**[BUILDER]** — First, apply a patch to make this package compatible with glibc-2.43 and later:

```bash
patch -Np1 -i ../efivar-39-upstream_fixes-1.patch
```

**[BUILDER]** — Build efivar with the following commands:

```bash
make ENABLE_DOCS=0
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install ENABLE_DOCS=0 LIBDIR=/usr/lib
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To avoid a hard dependency on mandoc we used ENABLE_DOCS=0, but it causes all the man pages skipped from the installation even though most of them actually do not need mandoc. Still as the root user, install these man pages:

```bash
install -vm644 docs/efivar.1 /usr/share/man/man1 &&
install -vm644 docs/*.3      /usr/share/man/man3
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf efivar-39.tar.gz | head -1 | cut -d/ -f1)"
```


### Popt-1.19

*BLFS 13.1 · ID `popt` · Stage A* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 6.9 MB (includes installing documentation and tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.osuosl.org/pub/rpm/popt/releases/popt-1.x/popt-1.19.tar.gz
```

MD5 sum of `popt-1.19.tar.gz`: `eaa2135fddb6eb03f2c87ee1823e5a78` (check with `md5sum popt-1.19.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf popt-1.19.tar.gz
cd "$(tar -tf popt-1.19.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install popt by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen-1.18.0 installed and wish to build the API documentation, issue:

```bash
sed -i 's@\./@src/@' Doxyfile &&
doxygen
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the API documentation, install it using the following commands issued by the root user:

```bash
install -v -m755 -d /usr/share/doc/popt-1.19 &&
install -v -m644 doxygen/html/* /usr/share/doc/popt-1.19
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf popt-1.19.tar.gz | head -1 | cut -d/ -f1)"
```


### efibootmgr-18

*BLFS 13.1 · ID `efibootmgr` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 1.1 MB

**Requires:** `efivar`, `popt`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/rhboot/efibootmgr/archive/18/efibootmgr-18.tar.gz
```

MD5 sum of `efibootmgr-18.tar.gz`: `e170147da25e1d5f72721ffc46fe4e06` (check with `md5sum efibootmgr-18.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf efibootmgr-18.tar.gz
cd "$(tar -tf efibootmgr-18.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build efibootmgr with the following commands:

```bash
make EFIDIR=LFS EFI_LOADER=grubx64.efi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install EFIDIR=LFS
```

**Using efibootmgr:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — In order for efibootmgr to work, the EFI variable file system must be mounted beforehand. If you're still in a chroot and haven't rebooted, mount it as the root user:

```bash
mountpoint /sys/firmware/efi/efivars ||
  mount -v -t efivarfs efivarfs /sys/firmware/efi/efivars
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf efibootmgr-18.tar.gz | head -1 | cut -d/ -f1)"
```


### pciutils-3.15.0

*BLFS 13.1 · ID `pciutils` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 5.4 MB

**Needed at runtime:** `hwdata`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://mj.ucw.cz/download/linux/pci/pciutils-3.15.0.tar.gz
```

MD5 sum of `pciutils-3.15.0.tar.gz`: `20b8e936cce9784444961088c8801f68` (check with `md5sum pciutils-3.15.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pciutils-3.15.0.tar.gz
cd "$(tar -tf pciutils-3.15.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Prevent the installation of the pci.ids file to avoid a conflict with the hwdata-0.410 package:

```bash
sed -r '/INSTALL/{/PCI_IDS|update-pciids /d; s/update-pciids.8//}' \
    -i Makefile
```

**[BUILDER]** — Install PCI Utils by running the following commands:

```bash
make PREFIX=/usr                \
     SHAREDIR=/usr/share/hwdata \
     SHARED=yes
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make PREFIX=/usr                \
     SHAREDIR=/usr/share/hwdata \
     SHARED=yes                 \
     install install-lib        &&

chmod -v 755 /usr/lib/libpci.so
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pciutils-3.15.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libusb-1.0.30

*BLFS 13.1 · ID `libusb` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 7.8 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libusb/libusb/releases/download/v1.0.30/libusb-1.0.30.tar.bz2
```

MD5 sum of `libusb-1.0.30.tar.bz2`: `b0b0bacc2c6919515db8e863f0517db8` (check with `md5sum libusb-1.0.30.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libusb-1.0.30.tar.bz2
cd "$(tar -tf libusb-1.0.30.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libusb by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If Doxygen is installed and you wish to build the API documentation, issue the following commands:

```bash
pushd doc                &&
  doxygen -u doxygen.cfg &&
  make docs              &&
popd
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the API documentation, install it using the following commands as the root user:

```bash
install -v -d -m755 /usr/share/doc/libusb-1.0.30/apidocs &&
install -v -m644    doc/api-1.0/* \
                    /usr/share/doc/libusb-1.0.30/apidocs
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libusb-1.0.30.tar.bz2 | head -1 | cut -d/ -f1)"
```


### usbutils-019

*BLFS 13.1 · ID `usbutils` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 1.9 MB

**Requires:** `libusb`  
**Needed at runtime:** `hwdata`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://kernel.org/pub/linux/utils/usb/usbutils/usbutils-019.tar.xz
```

MD5 sum of `usbutils-019.tar.xz`: `67a8eb4782540058d0648f83ecabdf6c` (check with `md5sum usbutils-019.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf usbutils-019.tar.xz
cd "$(tar -tf usbutils-019.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install USB Utils by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf usbutils-019.tar.xz | head -1 | cut -d/ -f1)"
```


### rsync-3.5.0

*BLFS 13.1 · ID `rsync` · Stage A* · *Build time:* 0.6 SBU (with tests) · *Disk space:* 80 MB (with tests and documentation)

**Recommended (included):** `popt`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.samba.org/ftp/rsync/src/rsync-3.5.0.tar.gz
```

MD5 sum of `rsync-3.5.0.tar.gz`: `418db7651d1acf55364b0834234dbbfb` (check with `md5sum rsync-3.5.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf rsync-3.5.0.tar.gz
cd "$(tar -tf rsync-3.5.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For security reasons, running the rsync server as an unprivileged user and group is encouraged. If you intend to run rsync as a daemon, create the rsyncd user and group with the following commands issued by the root user:

```bash
groupadd -g 48 rsyncd &&
useradd -c "rsyncd Daemon" -m -d /home/rsync -g rsyncd \
    -s /bin/false -u 48 rsyncd
```

**[BUILDER]** — Install rsync by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-xxhash \
            --without-included-zlib &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen-1.18.0 installed and wish to build HTML API documentation, issue:

```bash
doxygen
```

**[BUILDER]** — *(Optional — skip if unsure)* To run the tests, issue:

```bash
make check
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the documentation, install it using the following commands as the root user:

```bash
install -v -m755 -d          /usr/share/doc/rsync-3.5.0/api &&
install -v -m644 dox/html/*  /usr/share/doc/rsync-3.5.0/api
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This is a simple download-only configuration to set up running rsync as a server. See the rsyncd.conf(5) man-page for additional options (i.e., user authentication).

```bash
cat > /etc/rsyncd.conf << "EOF"
# This is a basic rsync configuration file
# It exports a single module without user authentication.

motd file = /home/rsync/welcome.msg
use chroot = yes

[localhost]
    path = /home/rsync
    comment = Default rsync module
    read only = yes
    list = yes
    uid = rsyncd
    gid = rsyncd

EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the rsyncd.service unit included in the BLFS Systemd Units package.

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-rsyncd
```

> **Side note (BLFS):** This package comes with two types of units: A service file and a socket file. The service file will start rsync daemon once at boot and it will keep running until the system shuts down. The socket file will make systemd listen on rsync port (Default 873, needs to be edited for anything else) and will start rsync daemon when something tries to connect to that port and stop the daemon when the connection is terminated. This is called socket activation and is analogous to using {,x}inetd on a SysVinit based system. By default, the first method is used - rsync daemon is started at boot and stopped at shutdown. If the socket method is desired, you need to run as the root user: Note that socket method is only useful for remote backups. For local backups you'll need the service method.

**[BUILDER]** — *(Optional — skip if unsure)* This package comes with two types of units: A service file and a socket file. The service file will start rsync daemon once at boot and it will keep running until the system shuts down. The socket file will make systemd listen on rsync port (Default 873,…

```bash
systemctl stop rsyncd &&
systemctl disable rsyncd &&
systemctl enable rsyncd.socket &&
systemctl start rsyncd.socket
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf rsync-3.5.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libtirpc-1.3.7

*BLFS 13.1 · ID `libtirpc` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 6.8 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/libtirpc/libtirpc-1.3.7.tar.bz2
```

MD5 sum of `libtirpc-1.3.7.tar.bz2`: `74f97df306b8d6149d3d9898a1d44c6e` (check with `md5sum libtirpc-1.3.7.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libtirpc-1.3.7.tar.bz2
cd "$(tar -tf libtirpc-1.3.7.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If updating this package, you will also need to update any existing version of rpcbind-1.2.9

**[BUILDER]** — Install libtirpc by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --disable-static  \
            --disable-gssapi  &&

make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libtirpc-1.3.7.tar.bz2 | head -1 | cut -d/ -f1)"
```


### lsof-4.99.7

*BLFS 13.1 · ID `lsof` · Stage A* · *Build time:* 0.6 SBU (with tests) · *Disk space:* 14 MB (with tests)

**Requires:** `libtirpc`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/lsof-org/lsof/releases/download/4.99.7/lsof-4.99.7.tar.gz
```

MD5 sum of `lsof-4.99.7.tar.gz`: `46647a774bb8ba630eb738c3aa1b5275` (check with `md5sum lsof-4.99.7.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lsof-4.99.7.tar.gz
cd "$(tar -tf lsof-4.99.7.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install lsof by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* The tests should be run as the root user. They require that the POSIX message queues are enabled in the kernel, and that Nmap-7.991 be installed with a symbolic link /usr/bin/nc pointing to ncat.

```bash
make check
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lsof-4.99.7.tar.gz | head -1 | cut -d/ -f1)"
```


### duktape-2.7.0

*BLFS 13.1 · ID `duktape` · Stage A* · *Build time:* 0.3 SBU · *Disk space:* 25 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://duktape.org/duktape-2.7.0.tar.xz
```

MD5 sum of `duktape-2.7.0.tar.xz`: `b3200b02ab80125b694bae887d7c1ca6` (check with `md5sum duktape-2.7.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf duktape-2.7.0.tar.xz
cd "$(tar -tf duktape-2.7.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install duktape by running the following commands:

```bash
sed -i 's/-Os/-O2/' Makefile.sharedlibrary
make -f Makefile.sharedlibrary INSTALL_PREFIX=/usr
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make -f Makefile.sharedlibrary INSTALL_PREFIX=/usr install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf duktape-2.7.0.tar.xz | head -1 | cut -d/ -f1)"
```


### docutils-0.23

*BLFS 13.1 · ID `docutils` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 15 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/d/docutils/docutils-0.23.tar.gz
```

MD5 sum of `docutils-0.23.tar.gz`: `39d10acfd1fc81b87f5de84418b88be9` (check with `md5sum docutils-0.23.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf docutils-0.23.tar.gz
cd "$(tar -tf docutils-0.23.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — First, remove some files installed in a previous version that are no longer valid. As the root user:

```bash
for f in /usr/bin/rst*.py; do
  rm -fv /usr/bin/$(basename $f .py)
done
```

**[BUILDER]** — To build the Python 3 applications, run the following command:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install the Python applications run the following as the root user:

```bash
pip3 install --no-index --find-links dist --no-user docutils
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf docutils-0.23.tar.gz | head -1 | cut -d/ -f1)"
```


### libxslt-1.1.45

*BLFS 13.1 · ID `libxslt` · Stage A* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 33 MB (with tests)

**Requires:** `libxml2`  
**Needed at runtime:** `DocBook`, `docbook-xsl`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libxslt/1.1/libxslt-1.1.45.tar.xz
```

MD5 sum of `libxslt-1.1.45.tar.xz`: `84bb3f6ba7f5ee98af5dcd72e828c73e` (check with `md5sum libxslt-1.1.45.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxslt-1.1.45.tar.xz
cd "$(tar -tf libxslt-1.1.45.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxslt by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --without-python \
            --docdir=/usr/share/doc/libxslt-1.1.45 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxslt-1.1.45.tar.xz | head -1 | cut -d/ -f1)"
```


### GLib-2.88.3

*BLFS 13.1 · ID `glib2` · Stage A* · *Build time:* 0.7 SBU (add 0.5 SBU for tests; both using parallelism=4) · *Disk space:* 430 MB (with tests and documentation)

**Recommended (included):** `docutils`, `libxslt`  
**Needed at runtime:** `shared-mime-info`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/glib/2.88/glib-2.88.3.tar.xz
wget https://download.gnome.org/sources/gobject-introspection/1.86/gobject-introspection-1.86.0.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/glib-skip_warnings-1.patch
```

MD5 sum of `glib-2.88.3.tar.xz`: `b61c04cfbf55b0d24fbe64e4ac9e9d56` (check with `md5sum glib-2.88.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glib-2.88.3.tar.xz
cd "$(tar -tf glib-2.88.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — For instance export GLIB_LOG_LEVEL=4 will skip output of Warning and Notice messages (and Info/Debug messages if they are turned on). If GLIB_LOG_LEVEL is not defined, normal message output will not be affected.

```bash
patch -Np1 -i ../glib-skip_warnings-1.patch
```

> **Warning (BLFS):** If a previous version of glib is installed, move the headers out of the way so that later packages do not encounter conflicts:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If a previous version of glib is installed, move the headers out of the way so that later packages do not encounter conflicts:

```bash
if [ -e /usr/include/glib-2.0 ]; then
    rm -rf /usr/include/glib-2.0.old &&
    mv -vf /usr/include/glib-2.0{,.old}
fi
```

**[BUILDER]** — Install GLib by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                  \
      --prefix=/usr             \
      --buildtype=release       \
      -D introspection=disabled \
      -D glib_debug=disabled    \
      -D man-pages=enabled      \
      -D sysprof=disabled       &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, install this package for the first time to allow building GObject Introspection:

```bash
ninja install
```

**[BUILDER]** — Build GObject Introspection:

```bash
tar xf ../../gobject-introspection-1.86.0.tar.xz &&

meson setup gobject-introspection-1.86.0 gi-build \
            --prefix=/usr --buildtype=release     &&
ninja -C gi-build
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, install GObject Introspection for generating the introspection data of GLib libraries (required by various packages using Glib, especially some GNOME packages):

```bash
ninja -C gi-build install
```

**[BUILDER]** — Now generate the introspection data:

```bash
meson configure -D introspection=enabled &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "/docs_dir =/s|$| / 'glib-' + meson.project_version()|" \
    -i ../docs/reference/meson.build                        &&
meson configure -D documentation=true                       &&
ninja
```

> **Warning (BLFS):** Do not run the test suite as root or some tests will fail unexpectedly and leave some non-FHS-compliant directories in the /usr hierarchy.

> **Side note (BLFS):** If the GLIB_LOG_LEVEL environment variable is set, unset it before running the tests. Also one file that was created in the first install instruction above needs to be writable. As the root user, run chmod a+rw .ninja_log.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, install this package again for the introspection data (and optionally, the documentation):

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glib-2.88.3.tar.xz | head -1 | cut -d/ -f1)"
```


### Polkit-127

*BLFS 13.1 · ID `polkit` · Stage A* · *Build time:* 0.3 SBU (with tests; using parallelism=4) · *Disk space:* 7.8 MB (with tests)

**Requires:** `duktape`, `glib2`  
**Recommended (included):** `libxslt`, `linux-pam`  
**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/polkit-org/polkit/archive/127/polkit-127.tar.gz
```

MD5 sum of `polkit-127.tar.gz`: `2cc95f1b02fc1de6c9e52db986642ec4` (check with `md5sum polkit-127.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf polkit-127.tar.gz
cd "$(tar -tf polkit-127.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node change.** Manual pages and tests are switched off: the man pages need extra documentation tools, and the tests can't run in the chroot.

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — There should be a dedicated user and group to take control of the polkitd daemon after it is started. Issue the following commands as the root user:

```bash
groupadd -fg 27 polkitd &&
useradd -c "PolicyKit Daemon Owner" -d /etc/polkit-1 -u 27 \
        -g polkitd -s /bin/false polkitd
```

**[BUILDER]** — Install Polkit by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                   \
      --prefix=/usr              \
      --buildtype=release        \
      -D man=false               \
      -D session_tracking=logind \
      -D tests=false
```

**[BUILDER]** — Build the package:

```bash
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf polkit-127.tar.gz | head -1 | cut -d/ -f1)"
```


### docbook-xml-4.5

*BLFS 13.1 · ID `DocBook` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 1.2 MB

**Requires:** `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.docbook.org/xml/4.5/docbook-xml-4.5.zip
```

MD5 sum of `docbook-xml-4.5.zip`: `03083e288e87a7e829e437358da7ef9e` (check with `md5sum docbook-xml-4.5.zip`).

**[BUILDER]** — Unpack (this is a `.zip` with no folder inside, so Python unpacks it into a new folder):

```bash
cd ~/src && python3 -m zipfile -e docbook-xml-4.5.zip docbook-xml-4.5
cd docbook-xml-4.5 && pwd
```

**Build and install:**

> **Side note (BLFS):** The package source is distributed in zip format and you can use the python3 -m zipfile -e <name>.zip <name> command to extract it. The last parameter, <name>, ensures to extract the content of the zip archive into the directory named <name> (it will be automatically created if it does not exist yet), so after the package has been installed the removal of the source files will be easier.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install DocBook XML DTD by running the following commands as the root user:

```bash
install -v -d -m755 /usr/share/xml/docbook/xml-dtd-4.5 &&
install -v -d -m755 /etc/xml                           &&
cp -v -af --no-preserve=ownership                      \
    catalog.xml docbook.cat *.dtd ent/ *.mod           \
    /usr/share/xml/docbook/xml-dtd-4.5
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The shipped catalog.xml file handles the formal public identifiers of the DocBook-4.5 XML DTD. We need add some entries into its installation to handle the URLs of the DTD as well, by running the following commands as the root user:

```bash
xmlcatalog --noout --add "rewriteSystem"        \
    "http://www.oasis-open.org/docbook/xml/4.5" \
    "file:///usr/share/xml/docbook/xml-dtd-4.5" \
    /usr/share/xml/docbook/xml-dtd-4.5/catalog.xml &&

xmlcatalog --noout --add "rewriteURI"           \
    "http://www.oasis-open.org/docbook/xml/4.5" \
    "file:///usr/share/xml/docbook/xml-dtd-4.5" \
    /usr/share/xml/docbook/xml-dtd-4.5/catalog.xml
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Create (or update) and populate the /etc/xml/catalog catalog file by running the following commands as the root user:

```bash
if [ ! -e /etc/xml/catalog ]; then
    xmlcatalog --noout --create /etc/xml/catalog
fi &&

xmlcatalog --noout --add "delegatePublic"                   \
    "-//OASIS//ENTITIES DocBook XML"                        \
    "file:///usr/share/xml/docbook/xml-dtd-4.5/catalog.xml" \
    /etc/xml/catalog                                        &&

xmlcatalog --noout --add "delegatePublic"                   \
    "-//OASIS//DTD DocBook XML"                             \
    "file:///usr/share/xml/docbook/xml-dtd-4.5/catalog.xml" \
    /etc/xml/catalog                                        &&

xmlcatalog --noout --add "delegateSystem"                   \
    "http://www.oasis-open.org/docbook/"                    \
    "file:///usr/share/xml/docbook/xml-dtd-4.5/catalog.xml" \
    /etc/xml/catalog                                        &&

xmlcatalog --noout --add "delegateURI"                      \
    "http://www.oasis-open.org/docbook/"                    \
    "file:///usr/share/xml/docbook/xml-dtd-4.5/catalog.xml" \
    /etc/xml/catalog
```

**Configure:**

> **Warning (BLFS):** Various BLFS packages request DocBook XML DTD version 4.x before V4.5, so the following step must be done for those packages to be built successfully.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The above installation creates the files and updates the catalogs. In order to utilize DocBook XML DTD V4.5 when any version 4.x is requested in the System Identifier, you need to add additional statements to the catalog files. If you have any of the…

```bash
for DTDVERSION in 4.1.2 4.2 4.3 4.4
do
  xmlcatalog --noout --add "public"                                  \
    "-//OASIS//DTD DocBook XML V$DTDVERSION//EN"                     \
    "http://www.oasis-open.org/docbook/xml/$DTDVERSION/docbookx.dtd" \
    /usr/share/xml/docbook/xml-dtd-4.5/catalog.xml

  xmlcatalog --noout --add "rewriteSystem"              \
    "http://www.oasis-open.org/docbook/xml/$DTDVERSION" \
    "file:///usr/share/xml/docbook/xml-dtd-4.5"         \
    /usr/share/xml/docbook/xml-dtd-4.5/catalog.xml
  
  xmlcatalog --noout --add "rewriteURI"                 \
    "http://www.oasis-open.org/docbook/xml/$DTDVERSION" \
    "file:///usr/share/xml/docbook/xml-dtd-4.5"         \
    /usr/share/xml/docbook/xml-dtd-4.5/catalog.xml
done
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf ~/src/docbook-xml-4.5
```


### CrackLib-2.10.3

*BLFS 13.1 · ID `cracklib` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 5.0 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/cracklib/cracklib/releases/download/v2.10.3/cracklib-2.10.3.tar.xz
wget https://github.com/cracklib/cracklib/releases/download/v2.10.3/cracklib-words-2.10.3.xz
```

MD5 sum of `cracklib-2.10.3.tar.xz`: `e8ea2b86de774fc09fdd0f2829680b19` (check with `md5sum cracklib-2.10.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cracklib-2.10.3.tar.xz
cd "$(tar -tf cracklib-2.10.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node change.** BLFS adds `$(hostname)` to the extra-words list. Inside the WSL chroot that would be your Windows PC's name, so this guide adds `tachyon`, the system's hostname.

**Build and install:**

**[BUILDER]** — Install CrackLib by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --with-default-dict=/usr/lib/cracklib/pw_dict &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Issue the following commands as the root user to install the recommended word list and create the CrackLib dictionary. Other word lists (text based, one word per line) can also be used by simply installing them into /usr/share/dict and adding them to the…

```bash
xzcat ../cracklib-words-2.10.3.xz \
                       > /usr/share/dict/cracklib-words       &&
ln -v -sf cracklib-words /usr/share/dict/words                &&
echo tachyon >>         /usr/share/dict/cracklib-extra-words &&
install -v -m755 -d      /usr/lib/cracklib                    &&

create-cracklib-dict     /usr/share/dict/cracklib-words \
                         /usr/share/dict/cracklib-extra-words
```

**[BUILDER]** — *(Optional — skip if unsure)* If desired, check the proper operation of the library as an unprivileged user by issuing the following command:

```bash
make test
```

**[BUILDER]** — *(Optional — skip if unsure)* If desired, test the Python module with:

```bash
python3 -c 'import cracklib; cracklib.test()'
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cracklib-2.10.3.tar.xz | head -1 | cut -d/ -f1)"
```


### docbook-xsl-nons-1.79.2

*BLFS 13.1 · ID `docbook-xsl` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 58 MB (includes installing optional documentation)

**Needed at runtime:** `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/docbook/xslt10-stylesheets/releases/download/release/1.79.2/docbook-xsl-nons-1.79.2.tar.bz2
wget https://www.linuxfromscratch.org/patches/blfs/13.1/docbook-xsl-nons-1.79.2-stack_fix-1.patch
wget https://github.com/docbook/xslt10-stylesheets/releases/download/release/1.79.2/docbook-xsl-doc-1.79.2.tar.bz2
```

MD5 sum of `docbook-xsl-nons-1.79.2.tar.bz2`: `2666d1488d6ced1551d15f31d7ed8c38` (check with `md5sum docbook-xsl-nons-1.79.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf docbook-xsl-nons-1.79.2.tar.bz2
cd "$(tar -tf docbook-xsl-nons-1.79.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix a problem that causes stack overflows when doing recursion:

```bash
patch -Np1 -i ../docbook-xsl-nons-1.79.2-stack_fix-1.patch
```

**[BUILDER]** — *(Optional — skip if unsure)* If you downloaded the optional documentation tarball, unpack it with the following command:

```bash
tar -xf ../docbook-xsl-doc-1.79.2.tar.bz2 --strip-components=1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install DocBook XSL Stylesheets by running the following commands as the root user:

```bash
install -v -m755 -d /usr/share/xml/docbook/xsl-stylesheets-nons-1.79.2 &&

cp -v -R VERSION assembly common eclipse epub epub3 extensions fo        \
         highlighting html htmlhelp images javahelp lib manpages params  \
         profiling roundtrip slides template tests tools webhelp website \
         xhtml xhtml-1_1 xhtml5                                          \
    /usr/share/xml/docbook/xsl-stylesheets-nons-1.79.2 &&

ln -svf VERSION /usr/share/xml/docbook/xsl-stylesheets-nons-1.79.2/VERSION.xsl &&

install -v -m644 -D README \
                    /usr/share/doc/docbook-xsl-nons-1.79.2/README.txt &&

install -v -m644    RELEASE-NOTES* NEWS* \
                    /usr/share/doc/docbook-xsl-nons-1.79.2
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you downloaded the optional documentation tarball, install the documentation by issuing the following command as the root user:

```bash
cp -v -R doc/* /usr/share/doc/docbook-xsl-nons-1.79.2
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Create (or append) and populate the XML catalog file using the following commands as the root user (both http and https forms are used because upstream have had both in their documentation):

```bash
(set -e

 install -v -d -m755 /etc/xml
 [ -e /etc/xml/catalog ] || xmlcatalog --noout --create /etc/xml/catalog

 for uri in http{,s}://cdn.docbook.org/release/xsl-nons/{1.79.2,current} \
            http://docbook.sourceforge.net/release/xsl/current; do
   for rewrite in System URI; do
     xmlcatalog --noout --add "rewrite$rewrite"             \
       "$uri"                                               \
       "/usr/share/xml/docbook/xsl-stylesheets-nons-1.79.2" \
       /etc/xml/catalog
   done
 done)
```

**[BUILDER]** — *(Optional — skip if unsure)* Occasionally, you may find the need to install other versions of the XSL stylesheets as some projects reference a specific version. One example is BLFS-6.0, which required the 1.67.2 version. In these instances you should install any other required version…

```bash
xmlcatalog --noout --add "rewriteSystem"                          \
           "http://docbook.sourceforge.net/release/xsl/<version>" \
           "/usr/share/xml/docbook/xsl-stylesheets-<version>"     \
           /etc/xml/catalog &&

xmlcatalog --noout --add "rewriteURI"                             \
           "http://docbook.sourceforge.net/release/xsl/<version>" \
           "/usr/share/xml/docbook/xsl-stylesheets-<version>"     \
           /etc/xml/catalog
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf docbook-xsl-nons-1.79.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### hwdata-0.410

*BLFS 13.1 · ID `hwdata` · Stage A* · *Build time:* less than 0.1 SBU · *Disk space:* 21 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/vcrhonek/hwdata/archive/v0.410/hwdata-0.410.tar.gz
```

MD5 sum of `hwdata-0.410.tar.gz`: `07f1de937ff5b830280f6157221164eb` (check with `md5sum hwdata-0.410.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf hwdata-0.410.tar.gz
cd "$(tar -tf hwdata-0.410.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install hwdata by running the following commands:

```bash
./configure --prefix=/usr --disable-blacklist
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf hwdata-0.410.tar.gz | head -1 | cut -d/ -f1)"
```


### libpwquality-1.4.5

*BLFS 13.1 · ID `libpwquality` · Stage A* · *Build time:* 0.1 SBU · *Disk space:* 5.4 MB

**Requires:** `cracklib`  
**Recommended (included):** `linux-pam`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libpwquality/libpwquality/releases/download/libpwquality-1.4.5/libpwquality-1.4.5.tar.bz2
```

MD5 sum of `libpwquality-1.4.5.tar.bz2`: `6b70e355269aef0b9ddb2b9d17936f21` (check with `md5sum libpwquality-1.4.5.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libpwquality-1.4.5.tar.bz2
cd "$(tar -tf libpwquality-1.4.5.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libpwquality by running the following commands:

```bash
./configure --prefix=/usr                      \
            --disable-static                   \
            --with-securedir=/usr/lib/security \
            --disable-python-bindings          &&
make &&
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD/python
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
pip3 install --no-index --find-links dist --no-user pwquality
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — libpwquality is intended to be a functional replacement for the now-obsolete pam_cracklib.so PAM module. To configure the system to use the pam_pwquality module, execute the following commands as the root user:

```bash
mv /etc/pam.d/system-password{,.orig} &&
cat > /etc/pam.d/system-password << "EOF"
# Begin /etc/pam.d/system-password

# check new passwords for strength (man pam_pwquality)
password  required    pam_pwquality.so   authtok_type=UNIX retry=1 difok=1 \
                                         minlen=8 dcredit=0 ucredit=0      \
                                         lcredit=0 ocredit=0 minclass=1    \
                                         maxrepeat=0 maxsequence=0         \
                                         maxclassrepeat=0 gecoscheck=0     \
                                         dictcheck=1 usercheck=1           \
                                         enforcing=1 badwords=""           \
                                         dictpath=/usr/lib/cracklib/pw_dict

# use yescrypt hash for encryption, use shadow, and try to use any
# previously defined authentication token (chosen password) set by any
# prior module.
password  required    pam_unix.so        yescrypt shadow try_first_pass

# End /etc/pam.d/system-password
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libpwquality-1.4.5.tar.bz2 | head -1 | cut -d/ -f1)"
```


### shared-mime-info-2.5.1

*BLFS 13.1 · ID `shared-mime-info` · Stage A* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 32 MB (with tests)

**Requires:** `glib2`, `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/xdg/shared-mime-info/-/archive/2.5.1/shared-mime-info-2.5.1.tar.gz
```

MD5 sum of `shared-mime-info-2.5.1.tar.gz`: `5f8baa7bac254ea9e65782f754a2880b` (check with `md5sum shared-mime-info-2.5.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf shared-mime-info-2.5.1.tar.gz
cd "$(tar -tf shared-mime-info-2.5.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Shared Mime Info by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr         \
            --buildtype=release   \
            -D update-mimedb=true \
            -D build-tests=false  \
            -D build-spec=false   \
            .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — *(Optional — skip if unsure)* If want to run the tests, support files will automatically be downloaded from upstream. Build and run the tests with:

```bash
meson configure -D build-tests=true &&
ninja test
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf shared-mime-info-2.5.1.tar.gz | head -1 | cut -d/ -f1)"
```



### After Stage A: sudo for the build user

Allow the `wheel` group to use sudo (this rule ships in the release), and keep the Xorg variables:

**[TACHYON CHROOT]**

```bash
cat > /etc/sudoers.d/00-tachyon << "EOF"
Defaults secure_path="/usr/sbin:/usr/bin"
Defaults env_keep += XORG_PREFIX
Defaults env_keep += XORG_CONFIG
%wheel ALL=(ALL) ALL
EOF
```

**For the build only:** let `builder` use sudo **without a password**. The Xorg build loops (Stage B) call `sudo` from BUILDER, where there's no terminal to type a password into. This file is removed at release (16.4):

**[TACHYON CHROOT]**

```bash
echo 'builder ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/90-builder-build-only
chmod 440 /etc/sudoers.d/90-builder-build-only
visudo -c
```

Package root steps still go in the **TACHYON CHROOT** window as labeled; the password-free sudo is only for BLFS's `as_root` loops.

> **Checkpoint:** In BUILDER, `sudo whoami` prints `root` without asking for a password, and `wget -q -O /dev/null https://www.linuxfromscratch.org && echo OK` prints `OK`. Take snapshot **`A-foundations`**.

**[OPENSUSE ROOT]** — snapshot `A-foundations`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-A-foundations.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-A-foundations.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 4 — Generic Hardware Support: Kernel, Firmware, Microcode and Initramfs

This part replaces the base kernel (configured for QEMU and your USB test) with a **distribution kernel**: modules for nearly all hardware, the complete firmware collection, all CPU microcode, and an initramfs that loads the right drivers at boot. It also switches on what a radio station plugs in: USB sound cards, USB-serial CAT cables, SDR dongles and the AX.25 packet radio stack.

### 4.1 The strategy

| Piece | Choice | Why |
|---|---|---|
| Kernel configuration | Start from a **mainstream distribution's** configuration, then adapt it | Distro configs are tested on millions of machines; hand-picking drivers misses hardware |
| Drivers | **Modules**, loaded on demand | Works everywhere; firmware loads after the root filesystem is available |
| Firmware | Full **linux-firmware** collection, zstd-compressed | Wi-Fi, GPUs, Bluetooth and more work out of the box |
| CPU microcode | **All** Intel and AMD microcode, in the initramfs | Early CPU fixes on every machine, chosen automatically |
| Initramfs | BLFS **mkinitramfs** | Loads storage and filesystem modules before mounting root |
| Radio hardware | USB audio, USB serial, CDC-ACM, RTL2832 kept free for SDR, AX.25 | A radio, a CAT cable or an SDR works the moment it's plugged in |

### 4.2 Get the kernel source

Use the LFS 13.1 kernel (7.1.8). Build it in the scratch space as `builder`:

**[BUILDER]**

```bash
cd ~/src
tar -xf /build/sources/linux-7.1.8.tar.xz
cd linux-7.1.8
make mrproper
```

### 4.3 Choose a base configuration

**Option A (recommended): Arch Linux's kernel configuration.** Arch follows current kernel releases closely, so its configuration supports the newest hardware. Download the file named `config` (or `config.x86_64`) from Arch's `linux` package repository at https://gitlab.archlinux.org/archlinux/packaging/packages/linux, and save it as `/build/src/base-config` (from Windows: download it, then `cp /mnt/c/Users/<you>/Downloads/config /build/src/base-config` in OPENSUSE ROOT).

**Option B: openSUSE Leap 16.1's kernel configuration.** openSUSE's `kernel-default` package carries its configuration file. WSL runs Microsoft's own kernel, so the file isn't on your system; download the package without installing it and unpack the file:

**[OPENSUSE ROOT]**

```bash
mkdir -p /root/kconfig && cd /root/kconfig
zypper --pkg-cache-dir /root/kconfig download kernel-default
RPM=$(find /root/kconfig -name 'kernel-default-*.rpm' | head -1); echo $RPM
rpm2cpio "$RPM" | cpio -idm './usr/lib/modules/*/config'
ls usr/lib/modules/*/config
cp -v usr/lib/modules/*/config /build/src/base-config
```

openSUSE's kernel is older (6.12) than 7.1.8, so very new hardware may be missing, but it's a careful, well-tested configuration. Whichever option you use, hand the file to `builder`:

**[TACHYON CHROOT]**

```bash
chown -v builder: /build/src/base-config
```

### 4.4 Adapt it for Tachyon Node

**[BUILDER]**

```bash
cd ~/src/linux-7.1.8
cp -v ../base-config .config
scripts/config --set-str LOCALVERSION "-tachyon" --disable LOCALVERSION_AUTO \
  --enable DRM_SIMPLEDRM --enable SYSFB_SIMPLEFB --disable FB_EFI \
  --disable DEBUG_INFO_BTF --disable DEBUG_INFO_DWARF4 --disable DEBUG_INFO_DWARF5 \
  --disable DEBUG_INFO_DWARF_TOOLCHAIN_DEFAULT --enable DEBUG_INFO_NONE \
  --disable RUST \
  --disable MODULE_SIG --disable MODULE_SIG_ALL --set-str MODULE_SIG_KEY "" \
  --set-str SYSTEM_TRUSTED_KEYS "" --set-str SYSTEM_REVOCATION_KEYS "" \
  --disable MODULE_COMPRESS --disable MODULE_COMPRESS_GZIP \
  --disable MODULE_COMPRESS_XZ --disable MODULE_COMPRESS_ZSTD \
  --enable FW_LOADER_COMPRESS --enable FW_LOADER_COMPRESS_ZSTD --enable FW_LOADER_COMPRESS_XZ \
  --set-str EXTRA_FIRMWARE "" \
  --enable BLK_DEV_INITRD --enable RD_GZIP \
  --enable EFI --enable EFI_STUB --enable X86_X2APIC \
  --enable VIRTIO_PCI --enable VIRTIO_BLK --enable DRM_VIRTIO_GPU
```

Then the **radio station options**: sound cards and serial adapters as modules, the packet radio stack, and the SDR dongle's TV driver kept as a module so it can be blocked (9.8):

**[BUILDER]**

```bash
scripts/config --module SND_USB_AUDIO \
  --module USB_SERIAL --module USB_SERIAL_FTDI_SIO --module USB_SERIAL_CP210X \
  --module USB_SERIAL_CH341 --module USB_SERIAL_PL2303 --module USB_ACM \
  --enable HAMRADIO --module AX25 --enable AX25_DAMA_SLAVE --module NETROM --module ROSE \
  --module MKISS --module 6PACK --module BPQETHER \
  --module DVB_USB_RTL28XXU --module MEDIA_TUNER_R820T \
  --module HID_CMEDIA --enable GPIO_CDEV --enable PPS --module PPS_CLIENT_LDISC
make olddefconfig
grep -E '^CONFIG_(SND_USB_AUDIO|USB_SERIAL_CP210X|USB_SERIAL_CH341|USB_ACM|AX25|MKISS)=' .config
```

The `grep` must list six options, each `=m`.

| Change | Why |
|---|---|
| `LOCALVERSION "-tachyon"` | The kernel and its modules are named `7.1.8-tachyon` |
| Debug info and BTF off | BTF needs the `pahole` tool, which isn't in LFS, and debug info multiplies the build size |
| Rust off | The kernel's Rust support needs extra tools; nothing Tachyon Node needs uses it |
| Module signing off | Distro configs point to their own signing keys, which you don't have |
| Module compression off; firmware compression on | Simple module loading with LFS's `kmod`; the firmware collection is installed zstd-compressed (4.7) |
| SimpleDRM, virtio | A screen on every UEFI PC and in QEMU, even before or without a GPU driver |
| `SND_USB_AUDIO` | USB sound cards and the sound chips built into modern radios (IC-7300, IC-705, FT-991A, Digirig, SignaLink) |
| USB serial drivers, `USB_ACM` | CAT and PTT cables: FTDI, Silicon Labs CP210x (most Icom and Yaesu radios), WCH CH34x, Prolific, and radios that appear as `/dev/ttyACM*` |
| `HAMRADIO`, `AX25`, `NETROM`, `ROSE`, `MKISS`, `6PACK`, `BPQETHER` | The kernel's packet radio stack: Dire Wolf's KISS port can be attached as a real network interface for AX.25 tools |
| `DVB_USB_RTL28XXU` as a module | RTL-SDR dongles are sold as TV sticks; this TV driver must be a module so 9.8 can stop it grabbing the dongle |
| `HID_CMEDIA`, `GPIO_CDEV` | PTT through the GPIO pin of C-Media USB sound adapters (Dire Wolf and DRA boards) |
| `PPS`, `PPS_CLIENT_LDISC` | Precise time from a GPS receiver; FT8-style modes need the clock within a second |

> **Side note:** `make olddefconfig` silently accepts the default for any option the base configuration doesn't mention, which is what makes a configuration from another kernel version usable. Options it switches back off depend on something else that's off; the 4.5 check shows them.

### 4.5 Check the options BLFS packages need

BLFS lists kernel options for 20 of the packages in this build (Bluetooth, NetworkManager, PipeWire, and others). This loop reports any that aren't enabled:

```bash
cd ~/src/linux-7.1.8
for s in \
  ASYMMETRIC_KEY_TYPE ASYMMETRIC_PUBLIC_KEY_SUBTYPE AUDIT BIG_KEYS BLK_DEV BLK_DEV_DM \
  BLK_DEV_RAM BONDING BT BT_BNEP BT_BNEP_MC_FILTER BT_BNEP_PROTO_FILTER \
  BT_BREDR BT_HIDP BT_RFCOMM BT_RFCOMM_TTY CRYPTO CRYPTO_AES \
  CRYPTO_CCM CRYPTO_CMAC CRYPTO_RSA CRYPTO_SHA1 CRYPTO_SHA256 CRYPTO_TWOFISH \
  CRYPTO_USER CRYPTO_USER_API_AEAD CRYPTO_USER_API_HASH CRYPTO_USER_API_SKCIPHER CRYPTO_XTS CUSE \
  DM_CACHE DM_CRYPT DM_DELAY DM_MIRROR DM_SNAPSHOT DM_THIN_PROVISIONING \
  DM_ZERO DRM DRM_AMDGPU_CIK DRM_AMDGPU_SI DRM_AMD_DC DRM_SIMPLEDRM \
  DRM_VGEM DRM_XE_DISPLAY DRM_XE_FORCE_PROBE DUMMY EVENTFD FUSE_FS \
  HID HID_SUPPORT HID_WACOM INET INPUT INPUT_EVDEV \
  INPUT_MISC INPUT_UINPUT IPV6 IPV6_GRE IPV6_MULTIPLE_TABLES IPV6_SIT \
  IPVLAN IP_NF_IPTABLES IP_NF_NAT KEYS KEY_DH_OPERATIONS MACVLAN \
  MACVTAP MAGIC_SYSRQ MD MPTCP MPTCP_IPV6 NAMESPACES \
  NET NETDEVICES NETFILTER NETFILTER_ADVANCED NETFILTER_XTABLES NETFILTER_XTABLES_LEGACY \
  NETFILTER_XT_TARGET_LOG NET_CORE NET_IPGRE NET_IPGRE_DEMUX NET_IPIP NET_SCHED \
  NET_SCH_FQ_CODEL NET_SCH_INGRESS NET_SCH_SFQ NET_SCH_TBF NET_TEAM NET_VRF \
  NF_CONNTRACK POSIX_MQUEUE RFKILL SCSI_DEBUG SCSI_LOWLEVEL SECONDARY_TRUSTED_KEYRING \
  SND SOUND SYSFB_SIMPLEFB SYSTEM_BLACKLIST_KEYRING SYSTEM_TRUSTED_KEYRING TIMERFD \
  UDMABUF USB USB_HID USB_PCI USB_SUPPORT USER_NS \
  VETH VFAT_FS VLAN_8021Q VXLAN X509_CERTIFICATE_PARSER \
  ; do
  grep -qE "^CONFIG_${s}=(y|m)" .config || echo "not enabled: $s"
done
```

Enable anything reported that you need: `scripts/config --module NAME` for drivers, or `--enable NAME` for features. Then run `make olddefconfig` and the check again. Options that remain off after `olddefconfig` depend on something else being off, and some are only needed for test suites (for example `SCSI_DEBUG` and `DUMMY`), which is fine. Appendix D lists every option with the packages that need it.

> **Side note:** **Why SimpleDRM.** Distro configurations often use the old EFI framebuffer (`FB_EFI`), which gives console text but nothing X can use. **SimpleDRM** turns the firmware's display into a real DRM device (`/dev/dri/card0`) on every UEFI PC and VM. When a GPU's own driver loads, it takes over; when it can't, X still has a screen instead of "no screens found". Check: `grep -E '^CONFIG_DRM_SIMPLEDRM=y' .config`.

### 4.6 Build and install

This is a large build (a distro configuration builds thousands of modules). Expect one to several hours and about 20 GB on the scratch disk.

**[BUILDER]**

```bash
make
```

**[TACHYON CHROOT]**

```bash
cd /build/src/linux-7.1.8
make INSTALL_MOD_STRIP=1 modules_install
cp -v arch/x86/boot/bzImage /boot/vmlinuz-7.1.8-tachyon
cp -v System.map /boot/System.map-7.1.8-tachyon
cp -v .config /boot/config-7.1.8-tachyon
```

`INSTALL_MOD_STRIP=1` strips debugging data from the modules, which shrinks them considerably.

### 4.7 Firmware: the complete collection

Download the newest dated release of **linux-firmware** from kernel.org's download area (git.kernel.org's "snapshot" links refuse automated downloads with **400 Bad Request**). List the newest releases:

**[BUILDER]**

```bash
cd ~/src
wget -qO- https://cdn.kernel.org/pub/linux/kernel/firmware/ | grep -o 'linux-firmware-[0-9]*\.tar\.xz' | sort -u | tail -5
```

Download the newest one and check it. Replace `<YYYYMMDD>` with its date:

**[BUILDER]**

```bash
wget https://cdn.kernel.org/pub/linux/kernel/firmware/linux-firmware-<YYYYMMDD>.tar.xz
wget https://cdn.kernel.org/pub/linux/kernel/firmware/sha256sums.asc
grep linux-firmware-<YYYYMMDD>.tar.xz sha256sums.asc | sha256sum -c
tar -xf linux-firmware-<YYYYMMDD>.tar.xz
cd linux-firmware-<YYYYMMDD> && pwd
```

The `sha256sum` line must print `OK`. The unpacked folder is 1–2 GB.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make FIRMWAREDIR=/usr/lib/firmware install-zst
install -vdm755 /usr/share/licenses/linux-firmware
cp -v WHENCE LICEN[CS]E* /usr/share/licenses/linux-firmware/
```

> **Side note:** `install-zst` compresses each firmware file with zstd, cutting the installed size by more than half. The kernel decompresses them on demand thanks to `FW_LOADER_COMPRESS_ZSTD` (4.4). Upstream's optional `dedup` step needs `rdfind`, which isn't in LFS or BLFS, so it's skipped.

### 4.8 CPU microcode: all Intel and AMD

The AMD microcode came with linux-firmware. Add Intel's, using the release BLFS 13.1 lists:

**[BUILDER]**

```bash
cd ~/src
wget https://github.com/intel/Intel-Linux-Processor-Microcode-Data-Files/archive/microcode-20260812.tar.gz
tar -xf microcode-20260812.tar.gz
```

**[TACHYON CHROOT]**

```bash
cd /build/src
install -vdm755 /usr/lib/firmware/intel-ucode
install -vm644 Intel-Linux-Processor-Microcode-Data-Files-microcode-20260812/intel-ucode/* /usr/lib/firmware/intel-ucode/
find /usr/lib/firmware/intel-ucode /usr/lib/firmware/amd-ucode -name '*.zst' -exec zstd -d --rm {} \;
ls /usr/lib/firmware/intel-ucode | wc -l
ls /usr/lib/firmware/amd-ucode | head -3
```

> **Warning:** The microcode files **must stay uncompressed**. The initramfs script (4.9) collects `intel-ucode/*` and `amd-ucode/microcode_amd*.bin` and wouldn't find `.zst` files. That's what the `find ... zstd -d` line ensures.

### 4.9 The initramfs (BLFS mkinitramfs)

### About initramfs

*BLFS 13.1 · ID `initramfs` · Stage K*

**Needed at runtime:** `cpio`

**Building an initramfs:**

**[TACHYON CHROOT]** *(root; any folder)* — To install these scripts, run the following commands as the root user:

```bash
cat > /usr/sbin/mkinitramfs << "EOF"
#!/bin/bash
# This file based in part on the mkinitramfs script for the LFS LiveCD
# written by Alexander E. Patrakov and Jeremy Huntwork.

copy()
{
  local file

  if [ "$2" = "lib" ]; then
    file=$(PATH=/usr/lib type -p $1)
  else
    file=$(type -p $1)
  fi

  if [ -n "$file" ] ; then
    cp $file $WDIR/usr/$2
  else
    echo "Missing required file: $1 for directory $2"
    rm -rf $WDIR
    exit 1
  fi
}

if [ -z $1 ] ; then
  INITRAMFS_FILE=initrd.img-no-kmods
else
  KERNEL_VERSION=$1
  INITRAMFS_FILE=initrd.img-$KERNEL_VERSION
fi

if [ -n "$KERNEL_VERSION" ] && [ ! -d "/usr/lib/modules/$1" ] ; then
  echo "No modules directory named $1"
  exit 1
fi

printf "Creating $INITRAMFS_FILE... "

binfiles="sh cat cp dd killall ls mkdir mknod mount "
binfiles="$binfiles umount sed sleep ln rm uname"
binfiles="$binfiles readlink basename"

# Systemd installs udevadm in /bin. Other udev implementations have it in /sbin
if [ -x /usr/bin/udevadm ] ; then binfiles="$binfiles udevadm"; fi

sbinfiles="modprobe blkid switch_root"

# Optional files and locations
for f in mdadm mdmon udevd udevadm; do
  if [ -x /usr/sbin/$f ] ; then sbinfiles="$sbinfiles $f"; fi
done

# Add lvm if present (cannot be done with the others because it
# also needs dmsetup
if [ -x /usr/sbin/lvm ] ; then sbinfiles="$sbinfiles lvm dmsetup"; fi

unsorted=$(mktemp /tmp/unsorted.XXXXXXXXXX)

DATADIR=/usr/share/mkinitramfs
INITIN=init.in

# Create a temporary working directory
WDIR=$(mktemp -d /tmp/initrd-work.XXXXXXXXXX)

# Create base directory structure
mkdir -p $WDIR/{dev,run,sys,proc,usr/{bin,lib/{firmware,modules},sbin}}
mkdir -p $WDIR/etc/{modprobe.d,udev/rules.d}
touch $WDIR/etc/modprobe.d/modprobe.conf
ln -s usr/bin  $WDIR/bin
ln -s usr/lib  $WDIR/lib
ln -s usr/sbin $WDIR/sbin
ln -s lib      $WDIR/lib64

# Create necessary device nodes
mknod -m 640 $WDIR/dev/console c 5 1
mknod -m 664 $WDIR/dev/null    c 1 3

# Install the udev configuration files
if [ -f /etc/udev/udev.conf ]; then
  cp /etc/udev/udev.conf $WDIR/etc/udev/udev.conf
fi

for file in $(find /etc/udev/rules.d/ -type f) ; do
  cp $file $WDIR/etc/udev/rules.d
done

# Install any firmware present
cp -a /usr/lib/firmware $WDIR/usr/lib

# Copy the RAID configuration file if present
if [ -f /etc/mdadm.conf ] ; then
  cp /etc/mdadm.conf $WDIR/etc
fi

# Install the init file
install -m0755 $DATADIR/$INITIN $WDIR/init

if [  -n "$KERNEL_VERSION" ] ; then
  if [ -x /usr/bin/kmod ] ; then
    binfiles="$binfiles kmod"
  else
    binfiles="$binfiles lsmod"
    sbinfiles="$sbinfiles insmod"
  fi
fi

# Install basic binaries
for f in $binfiles ; do
  ldd /usr/bin/$f | sed "s/\t//" | cut -d " " -f1 >> $unsorted
  copy /usr/bin/$f bin
done

for f in $sbinfiles ; do
  ldd /usr/sbin/$f | sed "s/\t//" | cut -d " " -f1 >> $unsorted
  copy $f sbin
done

# Add udevd libraries if not in /usr/sbin
if [ -x /usr/lib/udev/udevd ] ; then
  ldd /usr/lib/udev/udevd | sed "s/\t//" | cut -d " " -f1 >> $unsorted
elif [ -x /usr/lib/systemd/systemd-udevd ] ; then
  ldd /usr/lib/systemd/systemd-udevd | sed "s/\t//" | cut -d " " -f1 >> $unsorted
fi

# Add module symlinks if appropriate
if [ -n "$KERNEL_VERSION" ] && [ -x /usr/bin/kmod ] ; then
  ln -s kmod $WDIR/usr/bin/lsmod
  ln -s kmod $WDIR/usr/bin/insmod
fi

# Add lvm symlinks if appropriate
# Also copy the lvm.conf file
if  [ -x /usr/sbin/lvm ] ; then
  ln -s lvm $WDIR/usr/sbin/lvchange
  ln -s lvm $WDIR/usr/sbin/lvrename
  ln -s lvm $WDIR/usr/sbin/lvextend
  ln -s lvm $WDIR/usr/sbin/lvcreate
  ln -s lvm $WDIR/usr/sbin/lvdisplay
  ln -s lvm $WDIR/usr/sbin/lvscan

  ln -s lvm $WDIR/usr/sbin/pvchange
  ln -s lvm $WDIR/usr/sbin/pvck
  ln -s lvm $WDIR/usr/sbin/pvcreate
  ln -s lvm $WDIR/usr/sbin/pvdisplay
  ln -s lvm $WDIR/usr/sbin/pvscan

  ln -s lvm $WDIR/usr/sbin/vgchange
  ln -s lvm $WDIR/usr/sbin/vgcreate
  ln -s lvm $WDIR/usr/sbin/vgscan
  ln -s lvm $WDIR/usr/sbin/vgrename
  ln -s lvm $WDIR/usr/sbin/vgck
  # Conf file(s)
  cp -a /etc/lvm $WDIR/etc
fi

# Install libraries
sort $unsorted | uniq | while read library ; do
# linux-vdso and linux-gate are pseudo libraries and do not correspond to a file
# libsystemd-shared is in /lib/systemd, so it is not found by copy, and
# it is copied below anyway
  if [[ "$library" == linux-vdso.so.1 ]] ||
     [[ "$library" == linux-gate.so.1 ]] ||
     [[ "$library" == libsystemd-shared* ]]; then
    continue
  fi

  copy $library lib
done

if [ -d /usr/lib/udev ]; then
  cp -a /usr/lib/udev $WDIR/usr/lib
fi
if [ -d /usr/lib/systemd ]; then
  cp -a /usr/lib/systemd $WDIR/usr/lib
fi
if [ -d /usr/lib/elogind ]; then
  cp -a /usr/lib/elogind $WDIR/usr/lib
fi

# Install the kernel modules if requested
if [ -n "$KERNEL_VERSION" ]; then
  find \
     /usr/lib/modules/$KERNEL_VERSION/kernel/{crypto,fs,lib}                      \
     /usr/lib/modules/$KERNEL_VERSION/kernel/drivers/{block,ata,nvme,md,firewire} \
     /usr/lib/modules/$KERNEL_VERSION/kernel/drivers/{scsi,message,pcmcia,virtio} \
     /usr/lib/modules/$KERNEL_VERSION/kernel/drivers/usb/{host,storage}           \
     -type f 2> /dev/null | cpio --make-directories -p --quiet $WDIR

  cp /usr/lib/modules/$KERNEL_VERSION/modules.{builtin,order} \
            $WDIR/usr/lib/modules/$KERNEL_VERSION
  if [ -f /usr/lib/modules/$KERNEL_VERSION/modules.builtin.modinfo ]; then
    cp /usr/lib/modules/$KERNEL_VERSION/modules.builtin.modinfo \
            $WDIR/usr/lib/modules/$KERNEL_VERSION
  fi

  depmod -b $WDIR $KERNEL_VERSION
fi

( cd $WDIR ; find . | cpio -o -H newc --quiet | gzip -9 ) > $INITRAMFS_FILE

# Prepare early loading of microcode if available
if ls /usr/lib/firmware/intel-ucode/* >/dev/null 2>&1 ||
   ls /usr/lib/firmware/amd-ucode/*   >/dev/null 2>&1; then

# first empty WDIR to reuse it
  rm -r $WDIR/*

  DSTDIR=$WDIR/kernel/x86/microcode
  mkdir -p $DSTDIR

  if [ -d /usr/lib/firmware/amd-ucode ]; then
    cat /usr/lib/firmware/amd-ucode/microcode_amd*.bin > $DSTDIR/AuthenticAMD.bin
  fi

  if [ -d /usr/lib/firmware/intel-ucode ]; then
    cat /usr/lib/firmware/intel-ucode/* > $DSTDIR/GenuineIntel.bin
  fi

  ( cd $WDIR; find . | cpio -o -H newc --quiet ) > microcode.img
  cat microcode.img $INITRAMFS_FILE > tmpfile
  mv tmpfile $INITRAMFS_FILE
  rm microcode.img
fi

# Remove the temporary directories and files
rm -rf $WDIR $unsorted
printf "done.\n"

EOF

chmod 0755 /usr/sbin/mkinitramfs
```

**[TACHYON CHROOT]** *(root; any folder)*

```bash
mkdir -p /usr/share/mkinitramfs &&
cat > /usr/share/mkinitramfs/init.in << "EOF"
#!/bin/sh

PATH=/usr/bin:/usr/sbin
export PATH

problem()
{
   printf "Encountered a problem!\n\nDropping you to a shell.\n\n"
   sh
}

no_device()
{
   printf "The device %s, which is supposed to contain the\n" $1
   printf "root file system, does not exist.\n"
   printf "Please fix this problem and exit this shell.\n\n"
}

no_mount()
{
   printf "Could not mount device %s\n" $1
   printf "Sleeping forever. Please reboot and fix the kernel command line.\n\n"
   printf "Maybe the device is formatted with an unsupported file system?\n\n"
   printf "Or maybe filesystem type autodetection went wrong, in which case\n"
   printf "you should add the rootfstype=... parameter to the kernel command line.\n\n"
   printf "Available partitions:\n"
}

do_mount_root()
{
   mkdir /.root
   [ -n "$rootflags" ] && rootflags="$rootflags,"
   rootflags="$rootflags$ro"

   case "$root" in
      /dev/*    ) device=$root ;;
      UUID=*    ) eval $root; device="/dev/disk/by-uuid/$UUID" ;;
      PARTUUID=*) eval $root; device="/dev/disk/by-partuuid/$PARTUUID" ;;
      LABEL=*   ) eval $root; device="/dev/disk/by-label/$LABEL" ;;
      ""        ) echo "No root device specified." ; problem ;;
   esac

   while [ ! -b "$device" ] ; do
       no_device $device
       problem
   done

   if ! mount -n -t "$rootfstype" -o "$rootflags" "$device" /.root ; then
       no_mount $device
       cat /proc/partitions
       while true ; do sleep 10000 ; done
   else
       echo "Successfully mounted device $root"
   fi
}

do_try_resume()
{
   case "$resume" in
      UUID=* ) eval $resume; resume="/dev/disk/by-uuid/$UUID"  ;;
      LABEL=*) eval $resume; resume="/dev/disk/by-label/$LABEL" ;;
   esac

   if $noresume || ! [ -b "$resume" ]; then return; fi

   ls -lH "$resume" | ( read x x x x maj min x
       echo -n ${maj%,}:$min > /sys/power/resume )
}

init=/sbin/init
root=
rootdelay=
rootfstype=auto
ro="ro"
rootflags=
device=
resume=
noresume=false

mount -n -t devtmpfs devtmpfs /dev
mount -n -t proc     proc     /proc
mount -n -t sysfs    sysfs    /sys
mount -n -t tmpfs    tmpfs    /run

read -r cmdline < /proc/cmdline

for param in $cmdline ; do
  case $param in
    init=*      ) init=${param#init=}             ;;
    root=*      ) root=${param#root=}             ;;
    rootdelay=* ) rootdelay=${param#rootdelay=}   ;;
    rootfstype=*) rootfstype=${param#rootfstype=} ;;
    rootflags=* ) rootflags=${param#rootflags=}   ;;
    resume=*    ) resume=${param#resume=}         ;;
    noresume    ) noresume=true                   ;;
    ro          ) ro="ro"                         ;;
    rw          ) ro="rw"                         ;;
  esac
done

# udevd location depends on version
if [ -x /sbin/udevd ]; then
  UDEVD=/sbin/udevd
elif [ -x /lib/udev/udevd ]; then
  UDEVD=/lib/udev/udevd
elif [ -x /lib/systemd/systemd-udevd ]; then
  UDEVD=/lib/systemd/systemd-udevd
else
  echo "Cannot find udevd nor systemd-udevd"
  problem
fi

${UDEVD} --daemon --resolve-names=never
udevadm trigger
udevadm settle

if [ -f /etc/mdadm.conf ] ; then mdadm -As                       ; fi
if [ -x /sbin/vgchange  ] ; then /sbin/vgchange -a y > /dev/null ; fi
if [ -n "$rootdelay"    ] ; then sleep "$rootdelay"              ; fi

do_try_resume # This function will not return if resuming from disk
do_mount_root

killall -w ${UDEVD##*/}

exec switch_root /.root "$init" "$@"

EOF
```

**Using an initramfs:**

**[TACHYON CHROOT]** *(root; any folder)* — *(Optional — skip if unsure)* To build an initramfs, run the following as the root user:

```bash
mkinitramfs [KERNEL VERSION]
```

**[BUILDER]** — *(Optional — skip if unsure)* Now edit /boot/grub/grub.cfg and add a new menuentry. Below are several examples.

```bash
# Generic initramfs and root fs identified by UUID
menuentry "LFS Dev (LFS-7.0-Feb14) initrd, Linux 3.0.4"
{
  linux  /vmlinuz-3.0.4-lfs-20120214 root=UUID=54b934a9-302d-415e-ac11-4988408eb0a8 ro
  initrd /initrd.img-no-kmods
}
```

**[BUILDER]** — *(Optional — skip if unsure)*

```bash
# Generic initramfs and root fs on LVM partition
menuentry "LFS Dev (LFS-7.0-Feb18) initrd lvm, Linux 3.0.4"
{
  linux  /vmlinuz-3.0.4-lfs-20120218 root=/dev/mapper/myroot ro
  initrd /initrd.img-no-kmods
}
```

**[BUILDER]** — *(Optional — skip if unsure)*

```bash
# Specific initramfs and root fs identified by LABEL
menuentry "LFS Dev (LFS-7.1-Feb20) initrd label, Linux 3.2.6"
{
  linux  /vmlinuz-3.2.6-lfs71-120220 root=LABEL=lfs71 ro
  initrd /initrd.img-3.2.6-lfs71-120220
}
```


> **Side note:** The "To install these scripts" block writes two script files to fixed paths, so it can run in **any** folder. Check the result in **[TACHYON CHROOT]** with `bash -n /usr/sbin/mkinitramfs && echo "mkinitramfs OK"`. The book's own "To build an initramfs" and GRUB examples are replaced by the Tachyon steps below.

**Tachyon addition: include SD/eMMC and keyboard drivers.** Many small laptops (popular for portable radio operating) boot from eMMC storage, and a working keyboard matters if the initramfs ever needs input. As root:

**[TACHYON CHROOT]**

```bash
sed -i 's|/kernel/drivers/usb/{host,storage}|/kernel/drivers/usb/{host,storage} /usr/lib/modules/$KERNEL_VERSION/kernel/drivers/{mmc,hid}|' /usr/sbin/mkinitramfs
grep -n 'drivers/{mmc,hid}' /usr/sbin/mkinitramfs
```

**Tachyon addition: load storage drivers at every boot.** The initramfs contains the disk drivers but doesn't always load them by itself (in IPRPS's first QEMU test the virtio disk only appeared after loading `virtio_pci` and `virtio_blk` by hand). This makes the initramfs load the common storage drivers for PCs and virtual machines:

**[TACHYON CHROOT]**

```bash
grep -n 'udevadm' /usr/share/mkinitramfs/init.in
sed -i '0,/udevadm settle/s//udevadm settle\nmodprobe -a -q virtio_pci virtio_blk virtio_scsi nvme ahci sd_mod usb_storage uas xhci_pci ehci_pci ohci_pci sdhci_pci sdhci_acpi mmc_block hv_vmbus hv_storvsc vmw_pvscsi ata_piix 2>\/dev\/null\nudevadm settle/' /usr/share/mkinitramfs/init.in
grep -n -A2 'udevadm settle' /usr/share/mkinitramfs/init.in | head -6
```

The last `grep` must show `udevadm settle`, then the `modprobe -a -q ...` line, then `udevadm settle` again.

**Create the initramfs** for the new kernel. The version name must match the folder in `/usr/lib/modules` (`ls /usr/lib/modules`):

**[TACHYON CHROOT]**

```bash
cd /boot
mkinitramfs 7.1.8-tachyon
ls -lh /boot/initrd.img-7.1.8-tachyon
```

### 4.10 GRUB: one menu for every machine

Install GRUB for both firmware types into the image. The image's loop device is the one `tachyon-enter.sh` attached; this finds it from inside the chroot:

**[TACHYON CHROOT]**

```bash
mountpoint -q /boot/efi || mount -v /boot/efi
DISK=/dev/$(lsblk -no PKNAME $(findmnt -no SOURCE /)); echo $DISK
grub-install --target=x86_64-efi --efi-directory=/boot/efi --removable
grub-install --target=i386-pc $DISK
```

`echo` must print the loop device (for example `/dev/loop1`), never `/dev/sda` or `/dev/sdb`: those are WSL's own disks. If it prints nothing, read the loop device from `losetup -j /root/tachyon-system.img` in OPENSUSE ROOT and use that.

Get the root partition's UUID into a variable, so nothing gets mistyped:

**[TACHYON CHROOT]**

```bash
ROOT_UUID=$(blkid -s UUID -o value $(findmnt -no SOURCE /)); echo $ROOT_UUID
grep ' / ' /etc/fstab
```

The UUID must match the root line of fstab. Write the menu, then fill in the UUID:

**[TACHYON CHROOT]**

```bash
cp -v /boot/grub/grub.cfg /boot/grub/grub.cfg.lfs
cat > /boot/grub/grub.cfg << "EOF"
set default=0
set timeout=5

insmod part_gpt
insmod ext2
insmod all_video
set gfxpayload=keep
search --no-floppy --fs-uuid --set=root <ROOT-UUID>

menuentry "Tachyon Node" {
        linux   /boot/vmlinuz-7.1.8-tachyon root=UUID=<ROOT-UUID> ro rootwait quiet console=tty0 console=ttyS0,115200
        initrd  /boot/initrd.img-7.1.8-tachyon
}

menuentry "Tachyon Node (safe graphics)" {
        linux   /boot/vmlinuz-7.1.8-tachyon root=UUID=<ROOT-UUID> ro rootwait nomodeset console=tty0 console=ttyS0,115200
        initrd  /boot/initrd.img-7.1.8-tachyon
}
EOF
sed -i "s/<ROOT-UUID>/$ROOT_UUID/g" /boot/grub/grub.cfg
grep -c "$ROOT_UUID" /boot/grub/grub.cfg             # must print 3
ls -l /boot/vmlinuz-7.1.8-tachyon /boot/initrd.img-7.1.8-tachyon /boot/efi/EFI/BOOT/BOOTX64.EFI
```

> **Side note:** With an initramfs, `root=UUID=` works, so the PARTUUID from Part 1 is no longer needed. `gfxpayload=keep` and the two `console=` options are the fixes from the first Tachyon boot: the screen keeps GRUB's mode, and the serial console shows every boot message in the QEMU window. **Safe graphics** (`nomodeset`) is the fallback for machines whose graphics driver misbehaves.

Leave the chroot, run `tachyon-leave.sh`, and boot-test a copy (1.4). In the test VM, check:

**[TEST VM]**

```bash
uname -r                                # 7.1.8-tachyon
dmesg | grep -i -E 'microcode|firmware' | head
lsmod | wc -l                           # dozens of modules loaded automatically
modinfo cp210x mkiss snd-usb-audio | grep -E '^filename'
```

> **Checkpoint:** The test copy boots the generic kernel and `uname -r` shows `7.1.8-tachyon`. Take snapshot **`kernel-generic`**.

**[OPENSUSE ROOT]** — snapshot `kernel-generic`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-kernel-generic.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-kernel-generic.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 5 — Stage B: Graphics Stack

The X Window System, Mesa (OpenGL and Vulkan drivers for Intel, AMD and NVIDIA open-source drivers), and the font and image libraries the desktop builds on. SDR waterfalls (SDR++) and Stellarium draw with OpenGL, so Mesa matters more on Tachyon Node than on most desktops.

**46 packages, in build order:** Mako-1.4.1, Cython-3.2.9, libyaml-0.2.5, PyYAML-6.0.3, Cbindgen-0.29.4, SPIRV-Headers-1.4.357.0, SPIRV-Tools-1.4.357.0, glslang-16.5.0, libpng-1.6.58, FreeType-2.14.3, Fontconfig-2.18.3, util-macros-1.20.2, xorgproto-2025.1, libXau-1.0.12, libXdmcp-1.1.5, xcb-proto-1.17.0, libxcb-1.17.0, Xorg Libraries, Libdrm-2.4.134, rust-bindgen-0.72.1, SPIRV-LLVM-Translator-22.1.5, Vulkan-Headers-1.4.357.0, Wayland-1.26.0, Vulkan-Loader-1.4.357.0, Wayland-Protocols-1.49, Mesa-26.1.7, libepoxy-1.5.10, libxcvt-0.1.3, Pixman-0.46.4, xbitmaps-1.1.4, xcb-util-0.4.1, Xorg Applications, xcursor-themes-1.0.7, Xorg Fonts, Xorg-Server-21.1.24, XKeyboardConfig-2.48, mtdev-1.1.7, Xorg Input Drivers, xinit-1.4.4, Graphite2-1.3.14, harfBuzz-14.3.1, libva-2.24.1, luit-20250912, twm-1.0.13.1, xclock-1.2.1, xterm-411.

### Mako-1.4.1

*BLFS 13.1 · ID `Mako` · Stage B* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 5.1 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/M/Mako/mako-1.4.1.tar.gz
```

MD5 sum of `mako-1.4.1.tar.gz`: `9c09a897c23a34df7ba614ec2d7229e1` (check with `md5sum mako-1.4.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mako-1.4.1.tar.gz
cd "$(tar -tf mako-1.4.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the module as the root user:

```bash
pip3 install --no-index --find-links dist --no-user Mako
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mako-1.4.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Cython-3.2.9

*BLFS 13.1 · ID `cython` · Stage B* · *Build time:* 1.1 SBU · *Disk space:* 186 MB (add 12 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/cython/cython/releases/download/3.2.9/cython-3.2.9.tar.gz
```

MD5 sum of `cython-3.2.9.tar.gz`: `775ad752cdb021193f3ef323228388d5` (check with `md5sum cython-3.2.9.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cython-3.2.9.tar.gz
cd "$(tar -tf cython-3.2.9.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user Cython
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cython-3.2.9.tar.gz | head -1 | cut -d/ -f1)"
```


### libyaml-0.2.5

*BLFS 13.1 · ID `libyaml` · Stage B* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 6.4 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/yaml/libyaml/releases/download/0.2.5/yaml-0.2.5.tar.gz
```

MD5 sum of `yaml-0.2.5.tar.gz`: `bb15429d8fb787e7d3f1c83ae129a999` (check with `md5sum yaml-0.2.5.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf yaml-0.2.5.tar.gz
cd "$(tar -tf yaml-0.2.5.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libyaml by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf yaml-0.2.5.tar.gz | head -1 | cut -d/ -f1)"
```


### PyYAML-6.0.3

*BLFS 13.1 · ID `PyYAML` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 8.6 MB

**Recommended (included):** `cython`, `libyaml`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/P/PyYAML/pyyaml-6.0.3.tar.gz
```

MD5 sum of `pyyaml-6.0.3.tar.gz`: `dbc6f815cd75160ccf12e470be1c8d6e` (check with `md5sum pyyaml-6.0.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pyyaml-6.0.3.tar.gz
cd "$(tar -tf pyyaml-6.0.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build PyYAML with the following command:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, install the module as the root user:

```bash
pip3 install --no-index --find-links dist --no-user PyYAML
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pyyaml-6.0.3.tar.gz | head -1 | cut -d/ -f1)"
```


### Cbindgen-0.29.4

*BLFS 13.1 · ID `cbindgen` · Stage B* · *Build time:* 0.4 SBU (add 0.2 SBU for tests), both on a 4-core machine · *Disk space:* 255 MB (with tests)

**Requires:** `rust`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/mozilla/cbindgen/archive/v0.29.4/cbindgen-0.29.4.tar.gz
```

MD5 sum of `cbindgen-0.29.4.tar.gz`: `7e790e024bc678ad1b4431b0350679e9` (check with `md5sum cbindgen-0.29.4.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cbindgen-0.29.4.tar.gz
cd "$(tar -tf cbindgen-0.29.4.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install cbindgen by running the following commands:

```bash
cargo build --release
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
install -Dm755 target/release/cbindgen /usr/bin/
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cbindgen-0.29.4.tar.gz | head -1 | cut -d/ -f1)"
```


### SPIRV-Headers-1.4.357.0

*BLFS 13.1 · ID `spirv-headers` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 8.5 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/SPIRV-Headers/archive/vulkan-sdk-1.4.357.0/SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz
```

MD5 sum of `SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz`: `085dd07d487c165c0ca7713d726eb6de` (check with `md5sum SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz
cd "$(tar -tf SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install SPIRV-Headers by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf SPIRV-Headers-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)"
```


### SPIRV-Tools-1.4.357.0

*BLFS 13.1 · ID `spirv-tools` · Stage B* · *Build time:* 0.6 SBU (with tests; both using parallelism=8) · *Disk space:* 80 MB

**Requires:** `cmake`, `spirv-headers`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/SPIRV-Tools/archive/vulkan-sdk-1.4.357.0/SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz
```

MD5 sum of `SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz`: `c357eec1e33bc95e650aa4c8efdd3b13` (check with `md5sum SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz
cd "$(tar -tf SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install SPIRV-Tools by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr     \
      -D CMAKE_BUILD_TYPE=Release      \
      -D SPIRV_WERROR=OFF              \
      -D BUILD_SHARED_LIBS=ON          \
      -D SPIRV_TOOLS_BUILD_STATIC=OFF  \
      -D SPIRV-Headers_SOURCE_DIR=/usr \
      -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf SPIRV-Tools-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)"
```


### glslang-16.5.0

*BLFS 13.1 · ID `glslang` · Stage B* · *Build time:* 0.4 SBU (with parallelism=4; with tests) · *Disk space:* 191 MB (with tests)

**Requires:** `cmake`, `spirv-tools`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/glslang/archive/16.5.0/glslang-16.5.0.tar.gz
```

MD5 sum of `glslang-16.5.0.tar.gz`: `79e949d6d50cc167e7d5307afb04c41a` (check with `md5sum glslang-16.5.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glslang-16.5.0.tar.gz
cd "$(tar -tf glslang-16.5.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Glslang by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr     \
      -D CMAKE_BUILD_TYPE=Release      \
      -D ALLOW_EXTERNAL_SPIRV_TOOLS=ON \
      -D BUILD_SHARED_LIBS=ON          \
      -D GLSLANG_TESTS=ON              \
      -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glslang-16.5.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libpng-1.6.58

*BLFS 13.1 · ID `libpng` · Stage B* · *Build time:* 0.4 SBU (with tests) · *Disk space:* 17 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/libpng/libpng-1.6.58.tar.xz
wget https://downloads.sourceforge.net/sourceforge/libpng-apng/libpng-1.6.58-apng.patch.gz
```

MD5 sum of `libpng-1.6.58.tar.xz`: `c6c372a9d7754c66e0b77a8d34987a3b` (check with `md5sum libpng-1.6.58.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libpng-1.6.58.tar.xz
cd "$(tar -tf libpng-1.6.58.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you want to patch libpng to support apng files, apply it here:

```bash
zcat ../libpng-1.6.58-apng.patch.gz | patch -p1
```

**[BUILDER]** — Install libpng by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -vDm644 README libpng-manual.txt -t /usr/share/doc/libpng-1.6.58
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libpng-1.6.58.tar.xz | head -1 | cut -d/ -f1)"
```


### FreeType-2.14.3

*BLFS 13.1 · ID `freetype2` · Stage B* · *Build time:* 0.2 SBU (with additional documentation) · *Disk space:* 51 MB (with additional documentation)

**Recommended (included):** `libpng`  
**Needed at runtime:** `harfbuzz`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/freetype/freetype-2.14.3.tar.xz
wget https://downloads.sourceforge.net/freetype/freetype-doc-2.14.3.tar.xz
```

MD5 sum of `freetype-2.14.3.tar.xz`: `5e78e6fdce5a61d3075e4c25e9852f84` (check with `md5sum freetype-2.14.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf freetype-2.14.3.tar.xz
cd "$(tar -tf freetype-2.14.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you downloaded the additional documentation, unpack it into the source tree using the following command:

```bash
tar -xf ../freetype-doc-2.14.3.tar.xz --strip-components=2 -C docs
```

**[BUILDER]** — Install FreeType2 by running the following commands:

```bash
sed -ri "s:.*(AUX_MODULES.*valid):\1:" modules.cfg &&

sed -r "s:.*(#.*SUBPIXEL_RENDERING) .*:\1:" \
    -i include/freetype/config/ftoption.h   &&

./configure --prefix=/usr            \
            --disable-static         \
            --enable-freetype-config \
            --with-harfbuzz=dynamic  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you downloaded the optional documentation, install it as the root user:

```bash
cp -v -R docs -T /usr/share/doc/freetype-2.14.3 &&
rm -v /usr/share/doc/freetype-2.14.3/freetype-config.1
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf freetype-2.14.3.tar.xz | head -1 | cut -d/ -f1)"
```


### Fontconfig-2.18.3

*BLFS 13.1 · ID `fontconfig` · Stage B* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 27 MB (with tests)

**Requires:** `freetype2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/api/v4/projects/890/packages/generic/fontconfig/2.18.3/fontconfig-2.18.3.tar.xz
```

MD5 sum of `fontconfig-2.18.3.tar.xz`: `ce819e229ca6fb7d1be47a192d6681a3` (check with `md5sum fontconfig-2.18.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fontconfig-2.18.3.tar.xz
cd "$(tar -tf fontconfig-2.18.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Fontconfig by running the following commands:

```bash
./configure --prefix=/usr        \
            --sysconfdir=/etc    \
            --localstatedir=/var \
            --disable-docs       \
            --docdir=/usr/share/doc/fontconfig-2.18.3 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you did not remove the --disable-docs parameter from the configure command, you can install the pre-generated documentation by using the following commands as the root user:

```bash
install -v -dm755 \
        /usr/share/{man/man{1,3,5},doc/fontconfig-2.18.3} &&
install -v -m644 fc-*/*.1         /usr/share/man/man1 &&
install -v -m644 doc/*.3          /usr/share/man/man3 &&
install -v -m644 doc/fonts-conf.5 /usr/share/man/man5 &&
install -v -m644 doc/*.{pdf,sgml,txt,html} \
                                  /usr/share/doc/fontconfig-2.18.3
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fontconfig-2.18.3.tar.xz | head -1 | cut -d/ -f1)"
```


### util-macros-1.20.2

*BLFS 13.1 · ID `util-macros` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 524 KB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/util/util-macros-1.20.2.tar.xz
```

MD5 sum of `util-macros-1.20.2.tar.xz`: `5f683a1966834b0a6ae07b3680bcb863` (check with `md5sum util-macros-1.20.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf util-macros-1.20.2.tar.xz
cd "$(tar -tf util-macros-1.20.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install util-macros by running the following commands:

```bash
./configure $XORG_CONFIG
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf util-macros-1.20.2.tar.xz | head -1 | cut -d/ -f1)"
```


### xorgproto-2025.1

*BLFS 13.1 · ID `xorgproto` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 8.4 MB

**Requires:** `util-macros`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://xorg.freedesktop.org/archive/individual/proto/xorgproto-2025.1.tar.xz
```

MD5 sum of `xorgproto-2025.1.tar.xz`: `15534fa6fb13a6a70afe7561c1424f3c` (check with `md5sum xorgproto-2025.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xorgproto-2025.1.tar.xz
cd "$(tar -tf xorgproto-2025.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xorgproto by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=$XORG_PREFIX .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
mv -v $XORG_PREFIX/share/doc/xorgproto{,-2025.1}
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xorgproto-2025.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libXau-1.0.12

*BLFS 13.1 · ID `libXau` · Stage B* · *Build time:* less than 0.1 SBU (with test) · *Disk space:* 2.9 MB (with test)

**Requires:** `xorgproto`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/lib/libXau-1.0.12.tar.xz
```

MD5 sum of `libXau-1.0.12.tar.xz`: `4c9f81acf00b62e5de56a912691bd737` (check with `md5sum libXau-1.0.12.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libXau-1.0.12.tar.xz
cd "$(tar -tf libXau-1.0.12.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libXau by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libXau-1.0.12.tar.xz | head -1 | cut -d/ -f1)"
```


### libXdmcp-1.1.5

*BLFS 13.1 · ID `libXdmcp` · Stage B* · *Build time:* less than 0.1 SBU (with test) · *Disk space:* 3.0 MB (with test)

**Requires:** `xorgproto`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/lib/libXdmcp-1.1.5.tar.xz
```

MD5 sum of `libXdmcp-1.1.5.tar.xz`: `ce0af51de211e4c99a111e64ae1df290` (check with `md5sum libXdmcp-1.1.5.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libXdmcp-1.1.5.tar.xz
cd "$(tar -tf libXdmcp-1.1.5.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libXdmcp by running the following commands:

```bash
./configure $XORG_CONFIG --docdir='${datadir}'/doc/libXdmcp-1.1.5 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libXdmcp-1.1.5.tar.xz | head -1 | cut -d/ -f1)"
```


### xcb-proto-1.17.0

*BLFS 13.1 · ID `xcb-proto` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 1.3 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://xorg.freedesktop.org/archive/individual/proto/xcb-proto-1.17.0.tar.xz
```

MD5 sum of `xcb-proto-1.17.0.tar.xz`: `c415553d2ee1a8cea43c3234a079b53f` (check with `md5sum xcb-proto-1.17.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xcb-proto-1.17.0.tar.xz
cd "$(tar -tf xcb-proto-1.17.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xcb-proto by running the following commands:

```bash
PYTHON=python3 ./configure $XORG_CONFIG
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you are upgrading from version 1.15.1 or lower, the old pkgconfig file needs to be removed. Issue, as the root user:

```bash
rm -f $XORG_PREFIX/lib/pkgconfig/xcb-proto.pc
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xcb-proto-1.17.0.tar.xz | head -1 | cut -d/ -f1)"
```


### libxcb-1.17.0

*BLFS 13.1 · ID `libxcb` · Stage B* · *Build time:* 0.2 SBU (with tests, add 1.4 SBU for doxygen docs) · *Disk space:* 30 MB (with tests, add 62 MB for doxygen docs)

**Requires:** `libXau`, `xcb-proto`  
**Recommended (included):** `libXdmcp`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://xorg.freedesktop.org/archive/individual/lib/libxcb-1.17.0.tar.xz
```

MD5 sum of `libxcb-1.17.0.tar.xz`: `96565523e9f9b701fcb35d31f1d4086e` (check with `md5sum libxcb-1.17.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxcb-1.17.0.tar.xz
cd "$(tar -tf libxcb-1.17.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxcb by running the following commands:

```bash
./configure $XORG_CONFIG      \
            --without-doxygen \
            --docdir='${datadir}'/doc/libxcb-1.17.0 &&
LC_ALL=en_US.UTF-8 make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If the package was built as a non-root user, the installed documentation is now owned by this user. As the root user, fix the ownership:

```bash
chown -Rv root:root $XORG_PREFIX/share/doc/libxcb-1.17.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxcb-1.17.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Xorg Libraries

*BLFS 13.1 · ID `xorg7-lib` · Stage B* · *Build time:* 1.8 SBU · *Disk space:* 274 MB (47 MB installed) - if source directories not deleted

**Requires:** `fontconfig`, `libxcb`

This page builds a **set of packages** from https://www.x.org/pub/individual/lib/ using the list and loop below.

**Download preparation:**

> **Side note (BLFS):** This package is known to build and work properly using an LFS 13.1 platform.

**Downloading Xorg Libraries:**

**[BUILDER]** — First, create a list of files to be downloaded. This file will also be used to verify the integrity of the downloads when complete:

```bash
cat > lib-7.md5 << "EOF"
6ad67d4858814ac24e618b8072900664  xtrans-1.6.0.tar.xz
b617a053d2003cc81309f4e13d01379c  libX11-1.8.13.tar.xz
ea8149187a26e9df6dbd94a60b3d8da0  libXext-1.3.7.tar.xz
c5cc0942ed39c49b8fcd47a427bd4305  libFS-1.0.10.tar.xz
d1ffde0a07709654b20bada3f9abdd16  libICE-1.1.2.tar.xz
3aeeea05091db1c69e6f768e0950a431  libSM-1.2.6.tar.xz
ec09c90a1cfd2c0630321d366a5e7203  libXScrnSaver-1.2.5.tar.xz
9acd189c68750b5028cf120e53c68009  libXt-1.3.1.tar.xz
1ef8065f0284e76c2238770365012ab2  libXmu-1.3.1.tar.xz
cdc7a83243dba674b1ea3c365a1deab1  libXpm-3.5.19.tar.xz
2a9793533224f92ddad256492265dd82  libXaw-1.0.16.tar.xz
baa39ada682dd524491a165bb0dfc708  libXfixes-6.0.2.tar.xz
132816d5efccb883bbc2bf45eb905770  libXcomposite-0.4.7.tar.xz
4c54dce455d96e3bdee90823b0869f89  libXrender-0.9.12.tar.xz
5ce55e952ec2d84d9817169d5fdb7865  libXcursor-1.2.3.tar.xz
72bb73f2a07f81784ad69a39d7df1da2  libXdamage-1.1.7.tar.xz
3cba344d6b351cf308114865afa0d91e  libfontenc-1.1.9.tar.xz
134b3f673f6ecd3e67c0e892dd1a89e8  libXfont2-2.0.9.tar.xz
d378be0fcbd1f689f9a132e0d642bc4b  libXft-2.3.9.tar.xz
2b1cde310bc361464df43276fb969adf  libXi-1.8.3.tar.xz
5f3f5754a40730d1518233a60ba5c48e  libXinerama-1.1.6.tar.xz
b550dfa388292a821aecdd52acecc94c  libXrandr-1.5.5.tar.xz
5014282a08b54ec0edfa73c5cf9ae2c1  libXres-1.2.3.tar.xz
b62dc44d8e63a67bb10230d54c44dcb7  libXtst-1.2.5.tar.xz
8a26503185afcb1bbd2c65e43f775a67  libXv-1.0.13.tar.xz
de4227c5722a8f5ca5748f3ef524aeee  libXvMC-1.0.15.tar.xz
543164f1239fbe92cc0a9128d8da88e9  libXxf86dga-1.1.7.tar.xz
bea9e3707fae6c3275769e771006fa0f  libXxf86vm-1.1.7.tar.xz
0c11ea502b531e59563a9aa7979146fc  libpciaccess-0.19.tar.xz
fa0faa5b6a8e726186c535d73712ccea  libxkbfile-1.2.0.tar.xz
9805be7e18f858bed9938542ed2905dc  libxshmfence-1.3.3.tar.xz
53b72ce969745f8d3e41175d6549ce0b  libXpresent-1.0.2.tar.xz
EOF
```

**[BUILDER]** — To download the needed files using Wget-1.25.0, use the following commands:

```bash
mkdir lib &&
cd lib &&
grep -v '^#' ../lib-7.md5 | awk '{print $2}' | wget -i- -c \
    -B https://www.x.org/pub/individual/lib/ &&
md5sum -c ../lib-7.md5
```

**Build and install:**

> **Side note (BLFS):** When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects the appropriate method. Once the command is set in the environment, it does not need to be set again.

**[BUILDER]** — *(Optional — skip if unsure)* When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects…

```bash
as_root()
{
  if   [ $EUID = 0 ];        then $*
  elif [ -x /usr/bin/sudo ]; then sudo $*
  else                            su -c \\"$*\\"
  fi
}

export -f as_root
```

**[BUILDER]** — *(Optional — skip if unsure)* Some libraries come with a test suite. If you wish to execute them, either comment out the rm -rf ... below, so that, after all libraries are installed, you can come back to the corresponding directory and run make check, or do individual builds, running…

```bash
grep -A9 summary *make_check.log
```

**[BUILDER]** — First, start a subshell that will exit on error:

```bash
bash -e
```

**[BUILDER]** — Install all of the packages by running the following commands:

```bash
for package in $(grep -v '^#' ../lib-7.md5 | awk '{print $2}')
do
  packagedir=${package%.tar.?z*}
  echo "Building $packagedir"

  tar -xf $package
  pushd $packagedir
  docdir="--docdir=$XORG_PREFIX/share/doc/$packagedir"

  do_build() { make; }
  do_test() { make check; }
  do_install() { as_root make install; }
  
  case $packagedir in
    libXfont2-[0-9]* )
      ./configure $XORG_CONFIG $docdir --disable-devel-docs
    ;;

    libXt-[0-9]* )
      ./configure $XORG_CONFIG $docdir \
                  --with-appdefaultdir=/etc/X11/app-defaults
    ;;

    libXpm-[0-9]* )
      ./configure $XORG_CONFIG $docdir --disable-open-zfile
    ;;
  
    libpciaccess* | libxkbfile* )
      meson setup --prefix=$XORG_PREFIX --buildtype=release build
      do_build()  { ninja -C build; }
      do_test() { ninja -C build test; }
      do_install() { as_root ninja -C build install; }
    ;;

    * )
      ./configure $XORG_CONFIG $docdir
    ;;
  esac

  do_build
  #do_test |& tee ../$packagedir-test.log
  do_install
  unset do_build do_test do_install

  popd
  rm -rf $packagedir
  as_root /sbin/ldconfig
done
```

**[BUILDER]** — Finally, exit the shell that was started earlier:

```bash
exit
```

**Configure:**

**[TACHYON CHROOT]** *(root; any folder)* — *(Optional — skip if unsure)* If you've chosen to install Xorg into /usr, then no further configuration is necessary and you can skip the rest of this section. If you've opted for an alternate prefix, you should create two symlinks to satisfy the expected environment of several…

```bash
ln -sv $XORG_PREFIX/lib/X11 /usr/lib/X11 &&
ln -sv $XORG_PREFIX/include/X11 /usr/include/X11
```


### Libdrm-2.4.134

*BLFS 13.1 · ID `libdrm` · Stage B* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 7.8 MB (with tests)

**Recommended (included):** `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://dri.freedesktop.org/libdrm/libdrm-2.4.134.tar.xz
```

MD5 sum of `libdrm-2.4.134.tar.xz`: `0e70607bb5c2f7ecbc411e6a2fab8b22` (check with `md5sum libdrm-2.4.134.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libdrm-2.4.134.tar.xz
cd "$(tar -tf libdrm-2.4.134.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libdrm by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=$XORG_PREFIX \
            --buildtype=release   \
            -D udev=true          \
            -D valgrind=disabled  \
            ..                    &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libdrm-2.4.134.tar.xz | head -1 | cut -d/ -f1)"
```


### rust-bindgen-0.72.1

*BLFS 13.1 · ID `rust-bindgen` · Stage B* · *Build time:* 0.4 SBU (with parallelism=8) · *Disk space:* 219 MB

**Requires:** `rust`  
**Needed at runtime:** `llvm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/rust-lang/rust-bindgen/archive/refs/tags/v0.72.1/rust-bindgen-0.72.1.tar.gz
```

MD5 sum of `rust-bindgen-0.72.1.tar.gz`: `49be3303557d072ce4c6987b2989be3c` (check with `md5sum rust-bindgen-0.72.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf rust-bindgen-0.72.1.tar.gz
cd "$(tar -tf rust-bindgen-0.72.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install rust-bindgen by running the following commands:

```bash
cargo build --release
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
install -v -m755 target/release/bindgen /usr/bin
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Still as the root user, install the Bash and Zsh completion support files:

```bash
bindgen --generate-shell-completions bash \
    > /usr/share/bash-completion/completions/bindgen
bindgen --generate-shell-completions zsh  \
    > /usr/share/zsh/site-functions/_bindgen
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf rust-bindgen-0.72.1.tar.gz | head -1 | cut -d/ -f1)"
```


### SPIRV-LLVM-Translator-22.1.5

*BLFS 13.1 · ID `spirv-llvm-translator` · Stage B* · *Build time:* 0.5 SBU (with parallelism=4) · *Disk space:* 48 MB

**Requires:** `libxml2`, `llvm`, `spirv-tools`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/SPIRV-LLVM-Translator/archive/v22.1.5/SPIRV-LLVM-Translator-22.1.5.tar.gz
```

MD5 sum of `SPIRV-LLVM-Translator-22.1.5.tar.gz`: `8bdf03a2f7d90da52e358ac78b3e9959` (check with `md5sum SPIRV-LLVM-Translator-22.1.5.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf SPIRV-LLVM-Translator-22.1.5.tar.gz
cd "$(tar -tf SPIRV-LLVM-Translator-22.1.5.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install SPIRV-LLVM-Translator by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr                   \
      -D CMAKE_BUILD_TYPE=Release                    \
      -D BUILD_SHARED_LIBS=ON                        \
      -D CMAKE_SKIP_INSTALL_RPATH=ON                 \
      -D LLVM_EXTERNAL_SPIRV_HEADERS_SOURCE_DIR=/usr \
      -G Ninja ..                                    &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf SPIRV-LLVM-Translator-22.1.5.tar.gz | head -1 | cut -d/ -f1)"
```


### Vulkan-Headers-1.4.357.0

*BLFS 13.1 · ID `vulkan-headers` · Stage B* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 122 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/Vulkan-Headers/archive/vulkan-sdk-1.4.357.0/Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz
```

MD5 sum of `Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz`: `64a23bb12e95a2017004d72569132929` (check with `md5sum Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz
cd "$(tar -tf Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Vulkan-Headers by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf Vulkan-Headers-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Wayland-1.26.0

*BLFS 13.1 · ID `wayland` · Stage B* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 9.0 MB (with tests)

**Requires:** `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/wayland/wayland/-/releases/1.26.0/downloads/wayland-1.26.0.tar.xz
```

MD5 sum of `wayland-1.26.0.tar.xz`: `64c593ccf6820635765a952ec5f34fbb` (check with `md5sum wayland-1.26.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf wayland-1.26.0.tar.xz
cd "$(tar -tf wayland-1.26.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Wayland by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D documentation=false &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf wayland-1.26.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Vulkan-Loader-1.4.357.0

*BLFS 13.1 · ID `vulkan-loader` · Stage B* · *Build time:* 0.4 SBU (with tests) · *Disk space:* 146 MB (with tests)

**Requires:** `cmake`, `vulkan-headers`, `xorg7-lib`  
**Recommended (included):** `wayland`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/KhronosGroup/Vulkan-Loader/archive/vulkan-sdk-1.4.357.0/Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz
```

MD5 sum of `Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz`: `ce35f16bee47e9faf0a50d682a2db77d` (check with `md5sum Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz
cd "$(tar -tf Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If this package is being installed on a system where Mesa has already been installed previously, please rebuild Mesa-26.1.7 after this package to install Vulkan graphics drivers.

**[BUILDER]** — Install Vulkan-Loader by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr   \
      -D CMAKE_BUILD_TYPE=Release    \
      -D CMAKE_SKIP_INSTALL_RPATH=ON \
      -G Ninja .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* To run the test suite, issue (note that the command will use Git-2.55.0 to download a copy of GoogleTest for building the test suite):

```bash
sed "s/'git', 'clone'/&, '--depth=1', '-b', self.commit/" \
    -i ../scripts/update_deps.py &&
cmake -D BUILD_TESTS=ON -D UPDATE_DEPS=ON .. &&
ninja &&
ninja test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf Vulkan-Loader-vulkan-sdk-1.4.357.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Wayland-Protocols-1.49

*BLFS 13.1 · ID `wayland-protocols` · Stage B* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 16 MB (with tests)

**Requires:** `wayland`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/wayland/wayland-protocols/-/releases/1.49/downloads/wayland-protocols-1.49.tar.xz
```

MD5 sum of `wayland-protocols-1.49.tar.xz`: `5685f769a227f2d4143d983ad07edaba` (check with `md5sum wayland-protocols-1.49.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf wayland-protocols-1.49.tar.xz
cd "$(tar -tf wayland-protocols-1.49.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Wayland-protocols by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf wayland-protocols-1.49.tar.xz | head -1 | cut -d/ -f1)"
```


### Mesa-26.1.7

*BLFS 13.1 · ID `mesa` · Stage B* · *Build time:* 3.4 SBU (with docs; add 1.6 SBU for tests; both with parallelism=4) · *Disk space:* 1.2 GB (with docs; add 570 MB for tests)

**Requires:** `xorg7-lib`, `libdrm`, `Mako`, `PyYAML`  
**Recommended (included):** `glslang`, `libva`, `llvm`, `wayland-protocols`, `spirv-llvm-translator`, `vulkan-loader`, `cbindgen`, `make-ca`, `rust-bindgen`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://mesa.freedesktop.org/archive/mesa-26.1.7.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/mesa-add_xdemos-5.patch
```

MD5 sum of `mesa-26.1.7.tar.xz`: `1a3ea044abc823e2db8c6041e5adcc4f` (check with `md5sum mesa-26.1.7.tar.xz`).

Additional reference: https://archive.mesa3d.org/demos/

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mesa-26.1.7.tar.xz
cd "$(tar -tf mesa-26.1.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node release override.** BLFS warns that `-D video-codecs=all` enables patent-encumbered video codecs, which matters when distributing. The command below already has that option removed; Mesa then uses its default, royalty-free codec set.

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you have downloaded the xdemos patch (needed if testing the Xorg installation per BLFS instructions), apply it by running the following command:

```bash
patch -Np1 -i ../mesa-add_xdemos-5.patch
```

**[BUILDER]** — Install Mesa by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=$XORG_PREFIX    \
      --buildtype=release      \
      -D platforms=x11,wayland \
      -D gallium-drivers=auto  \
      -D vulkan-drivers=auto   \
      -D valgrind=disabled     \
      -D libunwind=disabled    &&

ninja
```

> **Warning (BLFS):** Please ask your lawyer or remove the -D video-codecs=all option if you will distribute the compiled Mesa libraries and drivers to others.

**[BUILDER]** — *(Optional — skip if unsure)* To test the results, issue:

```bash
meson configure -D build-tests=true &&
ninja test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If desired, install the optional documentation by running the following commands as the root user:

```bash
cp -rv ../docs -T /usr/share/doc/mesa-26.1.7
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mesa-26.1.7.tar.xz | head -1 | cut -d/ -f1)"
```


### libepoxy-1.5.10

*BLFS 13.1 · ID `libepoxy` · Stage B* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 13 MB (with tests)

**Requires:** `mesa`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libepoxy/1.5/libepoxy-1.5.10.tar.xz
```

MD5 sum of `libepoxy-1.5.10.tar.xz`: `10c635557904aed5239a4885a7c4efb7` (check with `md5sum libepoxy-1.5.10.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libepoxy-1.5.10.tar.xz
cd "$(tar -tf libepoxy-1.5.10.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libepoxy by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libepoxy-1.5.10.tar.xz | head -1 | cut -d/ -f1)"
```


### libxcvt-0.1.3

*BLFS 13.1 · ID `libxcvt` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 440 KB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/lib/libxcvt-0.1.3.tar.xz
```

MD5 sum of `libxcvt-0.1.3.tar.xz`: `7fb9c51d33a680f724f34da41768b1d0` (check with `md5sum libxcvt-0.1.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxcvt-0.1.3.tar.xz
cd "$(tar -tf libxcvt-0.1.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxcvt by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=$XORG_PREFIX --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxcvt-0.1.3.tar.xz | head -1 | cut -d/ -f1)"
```


### Pixman-0.46.4

*BLFS 13.1 · ID `pixman` · Stage B* · *Build time:* 0.1 SBU (Using parallelism=4; with tests) · *Disk space:* 28 MB (With tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.cairographics.org/releases/pixman-0.46.4.tar.gz
```

MD5 sum of `pixman-0.46.4.tar.gz`: `c08173c8e1d2cc79428d931c13ffda59` (check with `md5sum pixman-0.46.4.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pixman-0.46.4.tar.gz
cd "$(tar -tf pixman-0.46.4.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Pixman by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pixman-0.46.4.tar.gz | head -1 | cut -d/ -f1)"
```


### xbitmaps-1.1.4

*BLFS 13.1 · ID `xbitmaps` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 1.4 MB

**Requires:** `util-macros`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/data/xbitmaps-1.1.4.tar.xz
```

MD5 sum of `xbitmaps-1.1.4.tar.xz`: `793992635c45250028eaec226af416fc` (check with `md5sum xbitmaps-1.1.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xbitmaps-1.1.4.tar.xz
cd "$(tar -tf xbitmaps-1.1.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xbitmaps by running the following commands:

```bash
./configure $XORG_CONFIG
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xbitmaps-1.1.4.tar.xz | head -1 | cut -d/ -f1)"
```


### xcb-util-0.4.1

*BLFS 13.1 · ID `xcb-util` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 2.6 MB

**Requires:** `libxcb`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://xcb.freedesktop.org/dist/xcb-util-0.4.1.tar.xz
```

MD5 sum of `xcb-util-0.4.1.tar.xz`: `34d749eab0fd0ffd519ac64798d79847` (check with `md5sum xcb-util-0.4.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xcb-util-0.4.1.tar.xz
cd "$(tar -tf xcb-util-0.4.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xcb-util by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xcb-util-0.4.1.tar.xz | head -1 | cut -d/ -f1)"
```


### Xorg Applications

*BLFS 13.1 · ID `xorg7-app` · Stage B* · *Build time:* 1.5 SBU (ignoring the time to download) · *Disk space:* 48 MB

**Requires:** `libpng`, `mesa`, `xbitmaps`, `xcb-util`

This page builds a **set of packages** from https://www.x.org/pub/individual/app/ using the list and loop below.

**Download preparation:**

> **Side note (BLFS):** This package is known to build and work properly using an LFS 13.1 platform.

**Downloading Xorg Applications:**

**[BUILDER]** — First, create a list of files to be downloaded. This file will also be used to verify the integrity of the downloads when complete:

```bash
cat > app-7.md5 << "EOF"
36936e5bcf04b982ea87b4556d082061  iceauth-1.0.11.tar.xz
83d943bbb0e3ab868cb0a7438e135544  mkfontscale-1.2.4.tar.xz
b9efe1d21615c474b22439d41981beef  sessreg-1.1.4.tar.xz
5a10223c3305f48bfb3b09e0a7a139d1  setxkbmap-1.3.5.tar.xz
6484cd8ee30354aaaf8f490988f5f6ef  smproxy-1.0.8.tar.xz
9cfdec89ad7bd86bcdfda150ae995955  xauth-1.1.5.tar.xz
37063ccf902fe3d55a90f387ed62fe1f  xcmsdb-1.0.7.tar.xz
f97e81b2c063f6ae9b18d4b4be7543f6  xcursorgen-1.0.9.tar.xz
700556957773d378fa16a65a4406be0a  xdpyinfo-1.4.0.tar.xz
830a54ef3ba338013e06a1b5b012b4bd  xdriinfo-1.0.8.tar.xz
6d2309b05267e31923b11ed2b83f33ae  xev-1.2.7.tar.xz
687e42aa5afaec37f14da3072651c635  xgamma-1.0.8.tar.xz
45c7e956941194e5f06a9c7307f5f971  xhost-1.0.10.tar.xz
8e4d14823b7cbefe1581c398c6ab0035  xinput-1.6.4.tar.xz
b8128ff6816897bd385ca437cd2886ee  xkbcomp-1.5.0.tar.xz
543c0535367ca30e0b0dbcfa90fefdf9  xkbevd-1.1.6.tar.xz
c572508053297094995f1fc4bc681624  xkbutils-1.0.7.tar.xz
294db9393a9d8e6613e1e3dd4fe0273f  xkill-1.0.7.tar.xz
a98d83568d19cc606b114b133d6ed8be  xlsatoms-1.1.5.tar.xz
cf2fc9e9d298c149253cfc77faaa475e  xlsclients-1.1.6.tar.xz
ba2dd3db3361e374fefe2b1c797c46eb  xmessage-1.0.7.tar.xz
4e6b8655260cca88252e86f5431041c0  xmodmap-1.0.12.tar.xz
ab6c9d17eb1940afcfb80a72319270ae  xpr-1.2.0.tar.xz
5ef4784b406d11bed0fdf07cc6fba16c  xprop-1.2.8.tar.xz
211abd989eef11708cc0a4978d101014  xrandr-1.5.4.tar.xz
44894ebd60a40c54ccc44c67ad3b7de8  xrdb-1.2.3.tar.xz
af26f2a7f128f27e0df30ef246687726  xrefresh-1.1.1.tar.xz
95fcb2ae70ee7e7ef7fe70b096b3d254  xset-1.2.6.tar.xz
33c80b7744f9a452bf9e39ea7303650e  xsetroot-1.1.4.tar.xz
5076c46fe4f6da29377e462ad25c893d  xvinfo-1.1.6.tar.xz
ee94a7722c8b9e37a28f1ac0fc371454  xwd-1.0.10.tar.xz
e24406c671ab09a7ab0e13a7d1ef2752  xwininfo-1.1.7.tar.xz
53d99fe7077b162b0cb87189f7ed71ce  xwud-1.0.8.tar.xz
EOF
```

**[BUILDER]** — To download the needed files using Wget-1.25.0, use the following commands:

```bash
mkdir app &&
cd app &&
grep -v '^#' ../app-7.md5 | awk '{print $2}' | wget -i- -c \
    -B https://www.x.org/pub/individual/app/ &&
md5sum -c ../app-7.md5
```

**Build and install:**

> **Side note (BLFS):** When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects the appropriate method. Once the command is set in the environment, it does not need to be set again.

**[BUILDER]** — *(Optional — skip if unsure)* When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects…

```bash
as_root()
{
  if   [ $EUID = 0 ];        then $*
  elif [ -x /usr/bin/sudo ]; then sudo $*
  else                            su -c \\"$*\\"
  fi
}

export -f as_root
```

**[BUILDER]** — First, start a subshell that will exit on error:

```bash
bash -e
```

**[BUILDER]** — Install all of the packages by running the following commands:

```bash
for package in $(grep -v '^#' ../app-7.md5 | awk '{print $2}')
do
  packagedir=${package%.tar.?z*}
  tar -xf $package
  pushd $packagedir
     ./configure $XORG_CONFIG
     make
     as_root make install
  popd
  rm -rf $packagedir
done
```

**[BUILDER]** — Finally, exit the shell that was started earlier:

```bash
exit
```

**[BUILDER]** — Unless you installed the optional dependencies, remove an undocumented script which is reported to be broken (xkeystone provided by the xrandr package).

```bash
as_root rm -f $XORG_PREFIX/bin/xkeystone
```


### xcursor-themes-1.0.7

*BLFS 13.1 · ID `xcursor-themes` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 15 MB

**Requires:** `xorg7-app`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/data/xcursor-themes-1.0.7.tar.xz
```

MD5 sum of `xcursor-themes-1.0.7.tar.xz`: `070993be1f010b09447ea24bab2c9846` (check with `md5sum xcursor-themes-1.0.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xcursor-themes-1.0.7.tar.xz
cd "$(tar -tf xcursor-themes-1.0.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** We explicitly install the cursor themes in /usr instead of $XORG_PREFIX so non-Xorg desktop environments can find them.

**[BUILDER]** — Install xcursor-themes by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xcursor-themes-1.0.7.tar.xz | head -1 | cut -d/ -f1)"
```


### Xorg Fonts

*BLFS 13.1 · ID `xorg7-font` · Stage B* · *Build time:* 0.1 SBU · *Disk space:* 8.8 MB

**Requires:** `xcursor-themes`

This page builds a **set of packages** from https://www.x.org/pub/individual/font/ using the list and loop below.

**Download preparation:**

> **Side note (BLFS):** This package is known to build and work properly using an LFS 13.1 platform.

**Downloading Xorg Fonts:**

**[BUILDER]** — First, create a list of files to be downloaded. This file will also be used to verify the integrity of the downloads when complete:

```bash
cat > font-7.md5 << "EOF"
42ea8cc91549e43e9251ccbd664e7864  font-util-1.4.2.tar.xz
a56b1a7f2c14173f71f010225fa131f1  encodings-1.1.0.tar.xz
dd1a744b97eb6d388d4e78b17011193e  font-alias-1.0.6.tar.xz
546d17feab30d4e3abcf332b454f58ed  font-adobe-utopia-type1-1.0.5.tar.xz
063bfa1456c8a68208bf96a33f472bb1  font-bh-ttf-1.0.4.tar.xz
51a17c981275439b85e15430a3d711ee  font-bh-type1-1.0.4.tar.xz
00f64a84b6c9886040241e081347a853  font-ibm-type1-1.0.4.tar.xz
fe972eaf13176fa9aa7e74a12ecc801a  font-misc-ethiopic-1.0.5.tar.xz
3b47fed2c032af3a32aad9acc1d25150  font-xfree86-type1-1.0.5.tar.xz
EOF
```

**[BUILDER]** — To download the needed files using Wget-1.25.0, use the following commands:

```bash
mkdir font &&
cd font &&
grep -v '^#' ../font-7.md5 | awk '{print $2}' | wget -i- -c \
    -B https://www.x.org/pub/individual/font/ &&
md5sum -c ../font-7.md5
```

**Build and install:**

> **Side note (BLFS):** When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects the appropriate method. Once the command is set in the environment, it does not need to be set again.

**[BUILDER]** — *(Optional — skip if unsure)* When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects…

```bash
as_root()
{
  if   [ $EUID = 0 ];        then $*
  elif [ -x /usr/bin/sudo ]; then sudo $*
  else                            su -c \\"$*\\"
  fi
}

export -f as_root
```

**[BUILDER]** — First, start a subshell that will exit on error:

```bash
bash -e
```

**[BUILDER]** — Install all of the packages by running the following commands:

```bash
for package in $(grep -v '^#' ../font-7.md5 | awk '{print $2}')
do
  packagedir=${package%.tar.?z*}
  tar -xf $package
  pushd $packagedir
    ./configure $XORG_CONFIG
    make
    as_root make install
  popd
  as_root rm -rf $packagedir
done
```

**[BUILDER]** — Finally, exit the shell that was started earlier:

```bash
exit
```

**[TACHYON CHROOT]** *(root; any folder)* — When all of the fonts have been installed, the system must be configured so that Fontconfig can find the TrueType fonts. Since the fonts are outside of the default search path of several packages if XORG_PREFIX is not /usr, make symlinks to the Xorg…

```bash
install -v -d -m755 /usr/share/fonts                               &&
ln -svfn $XORG_PREFIX/share/fonts/X11/OTF /usr/share/fonts/X11-OTF &&
ln -svfn $XORG_PREFIX/share/fonts/X11/TTF /usr/share/fonts/X11-TTF
```


### Xorg-Server-21.1.24

*BLFS 13.1 · ID `xorg-server` · Stage B* · *Build time:* 0.3 SBU (using parallelism=4; with tests) · *Disk space:* 199 MB (with tests)

**Requires:** `libxcvt`, `pixman`, `xorg7-font`  
**Recommended (included):** `libepoxy`, `libtirpc`  
**Needed at runtime:** `xkeyboard-config`, `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/xserver/xorg-server-21.1.24.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/xorg-server-21.1.24-tearfree_backport-1.patch
```

MD5 sum of `xorg-server-21.1.24.tar.xz`: `19c2d104a6c9ba85b4896ef75b2d1084` (check with `md5sum xorg-server-21.1.24.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xorg-server-21.1.24.tar.xz
cd "$(tar -tf xorg-server-21.1.24.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, if you need the TearFree option to work around screen tearing, apply the backported patch:

```bash
patch -Np1 -i ../xorg-server-21.1.24-tearfree_backport-1.patch
```

**[BUILDER]** — Install the server by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..              \
      --prefix=$XORG_PREFIX \
      --localstatedir=/var  \
      -D glamor=true        \
      -D xkb_output_dir=/var/lib/xkb &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now as the root user:

```bash
ninja install &&
mkdir -pv /etc/X11/xorg.conf.d
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xorg-server-21.1.24.tar.xz | head -1 | cut -d/ -f1)"
```


### XKeyboardConfig-2.48

*BLFS 13.1 · ID `xkeyboard-config` · Stage B* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 35 MB

**Requires:** `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/data/xkeyboard-config/xkeyboard-config-2.48.tar.xz
```

MD5 sum of `xkeyboard-config-2.48.tar.xz`: `575106aff79b589abe4aff6c4bff4782` (check with `md5sum xkeyboard-config-2.48.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xkeyboard-config-2.48.tar.xz
cd "$(tar -tf xkeyboard-config-2.48.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install XKeyboardConfig by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=$XORG_PREFIX --buildtype=release .. &&
ninja
```

> **Warning (BLFS):** If upgrading from version 2.44 or earlier, the installation will fail if some files are not symbolic links. To fix this, run as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If upgrading from version 2.44 or earlier, the installation will fail if some files are not symbolic links. To fix this, run as the root user:

```bash
if [ -d $XORG_PREFIX/share/X11/xkb ]; then
  rm -rf $XORG_PREFIX/share/X11/xkb
  rm -f  $XORG_PREFIX/share/man/man7/xkeyboard-config.7
  rm -f  $XORG_PREFIX/share/pkgconfig/xkeyboard-config.pc
fi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xkeyboard-config-2.48.tar.xz | head -1 | cut -d/ -f1)"
```


### mtdev-1.1.7

*BLFS 13.1 · ID `mtdev` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 2.5 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://bitmath.org/code/mtdev/mtdev-1.1.7.tar.bz2
```

MD5 sum of `mtdev-1.1.7.tar.bz2`: `483ed7fdf7c1e7b7375c05a62848cce7` (check with `md5sum mtdev-1.1.7.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mtdev-1.1.7.tar.bz2
cd "$(tar -tf mtdev-1.1.7.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install mtdev by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mtdev-1.1.7.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Xorg Input Drivers

*BLFS 13.1 · ID `xorg7-input-driver` · Stage B*

This page builds **6 packages**, in this order. Build and install each one completely before starting the next.

#### libevdev 1.13.6

*Build time:* less than 0.1 SBU (without tests) · *Disk space:* 5.0 MB (without tests

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://www.freedesktop.org/software/libevdev/libevdev-1.13.6.tar.xz
md5sum libevdev-1.13.6.tar.xz          # must print 4202ff132e3efe95fe9ca2c4f8f119f7
tar -xf libevdev-1.13.6.tar.xz
cd "$(tar -tf libevdev-1.13.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

*Kernel settings — for reference only, not commands. The generic kernel (Part 4) already includes them.* Enable the following options in the kernel configuration and recompile the kernel if necessary:

```text
Device Drivers --->
  Input device support --->
    -*-   Generic input layer (needed for keyboard, mouse, ...)          [INPUT]
    <*/M>   Event interface                                        [INPUT_EVDEV]
```

*Kernel settings — for reference only, not commands. The generic kernel (Part 4) already includes them.* If you want to test this package with full coverage, the following options are needed as well:

```text
Device Drivers --->
  Input device support --->
    -*- Generic input layer (needed for keyboard, mouse, ...)            [INPUT]
    [*]   Miscellaneous devices --->                                [INPUT_MISC]
      <*/M>   User level driver support                           [INPUT_UINPUT]
```

**[BUILDER]** — Install libevdev by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                  \
      --prefix=$XORG_PREFIX     \
      --buildtype=release       \
      -D documentation=disabled \
      -D tests=disabled         &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libevdev-1.13.6.tar.xz | head -1 | cut -d/ -f1)"
```

#### Xorg Evdev Driver-2.11.0

*Build time:* less than 0.1 SBU · *Disk space:* 3.7 MB

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://www.x.org/pub/individual/driver/xf86-input-evdev-2.11.0.tar.xz
md5sum xf86-input-evdev-2.11.0.tar.xz          # must print faa89be0ef86aebd6fd0a03eed23839c
tar -xf xf86-input-evdev-2.11.0.tar.xz
cd "$(tar -tf xf86-input-evdev-2.11.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**[BUILDER]** — Install Xorg Evdev Driver by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xf86-input-evdev-2.11.0.tar.xz | head -1 | cut -d/ -f1)"
```

#### libinput-1.31.3

*Build time:* 0.1 SBU (add 0.1 SBU for documentation and 0.3 SBU for minor tests) · *Disk space:* 15 MB (add 47 MB for documentation and tests)

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://gitlab.freedesktop.org/libinput/libinput/-/archive/1.31.3/libinput-1.31.3.tar.gz
md5sum libinput-1.31.3.tar.gz          # must print 022aa3838b0cf8b932c0e4a4dbeac150
tar -xf libinput-1.31.3.tar.gz
cd "$(tar -tf libinput-1.31.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

*Kernel settings — for reference only, not commands. The generic kernel (Part 4) already includes them.* If you wish to run the standard test suite, enable the following option in the kernel configuration and recompile the kernel if necessary:

```text
Device Drivers --->
  Input device support --->
    -*- Generic input layer (needed for keyboard, mouse, ...)            [INPUT]
    [*]   Miscellaneous devices --->                                [INPUT_MISC]
      <*/M>   User level driver support                           [INPUT_UINPUT]
```

**[BUILDER]** — Install libinput by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..              \
      --prefix=$XORG_PREFIX \
      --buildtype=release   \
      -D debug-gui=false    \
      -D tests=false        \
      -D libwacom=false     \
      -D udev-dir=/usr/lib/udev &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have passed -D documentation=true to meson, you can install the generated documentation by running the following commands as the root user:

```bash
install -v -dm755      /usr/share/doc/libinput-1.31.3/html &&
cp -rv Documentation/* /usr/share/doc/libinput-1.31.3/html
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libinput-1.31.3.tar.gz | head -1 | cut -d/ -f1)"
```

#### Xorg Libinput Driver-1.5.0

*Build time:* less than 0.1 SBU (with tests) · *Disk space:* 3.9 MB (with tests)

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://www.x.org/pub/individual/driver/xf86-input-libinput-1.5.0.tar.xz
md5sum xf86-input-libinput-1.5.0.tar.xz          # must print f8d0fb6987d843e688d597c2b66ec824
tar -xf xf86-input-libinput-1.5.0.tar.xz
cd "$(tar -tf xf86-input-libinput-1.5.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**[BUILDER]** — Install Xorg Libinput Driver by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xf86-input-libinput-1.5.0.tar.xz | head -1 | cut -d/ -f1)"
```

#### Xorg Synaptics Driver-1.10.0

*Build time:* less than 0.1 SBU · *Disk space:* 5.3 MB

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://www.x.org/pub/individual/driver/xf86-input-synaptics-1.10.0.tar.xz
md5sum xf86-input-synaptics-1.10.0.tar.xz          # must print 017383c13a0d0f4cb320be477ab25513
tar -xf xf86-input-synaptics-1.10.0.tar.xz
cd "$(tar -tf xf86-input-synaptics-1.10.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**[BUILDER]** — Install Xorg Synaptics Driver by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xf86-input-synaptics-1.10.0.tar.xz | head -1 | cut -d/ -f1)"
```

#### Xorg Wacom Driver-1.2.4

*Build time:* less than 0.1 SBU (with tests) · *Disk space:* 6.4 MB (with tests)

**[BUILDER]** — Download and unpack (the folder name is read from the tarball):

```bash
cd ~/src
wget https://github.com/linuxwacom/xf86-input-wacom/releases/download/xf86-input-wacom-1.2.4/xf86-input-wacom-1.2.4.tar.bz2
md5sum xf86-input-wacom-1.2.4.tar.bz2          # must print e22300fe7cf162fa2b1a6e64ef7341f3
tar -xf xf86-input-wacom-1.2.4.tar.bz2
cd "$(tar -tf xf86-input-wacom-1.2.4.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

*Kernel settings — for reference only, not commands. The generic kernel (Part 4) already includes them.* To use a Wacom tablet with USB interface, enable the following options in your kernel configuration and recompile. Note that other configuration options could be required for tablet with a serial or bluetooth interface:

```text
Device Drivers --->
  [*] HID bus support --->                                         [HID_SUPPORT]
    {*/M} HID bus core support                                             [HID]
      Special HID drivers --->
      <*/M>   Wacom Intuos/Graphire tablet support (USB)             [HID_WACOM]
    USB HID support --->
      <*/M> USB HID transport layer                                    [USB_HID]
  [*] USB support --->                                             [USB_SUPPORT]
    <*/M> Support for Host-side USB                                        [USB]
```

**[BUILDER]** — Install Xorg Wacom Driver by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xf86-input-wacom-1.2.4.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xinit-1.4.4

*BLFS 13.1 · ID `xinit` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 1.4 MB

**Requires:** `xorg7-lib`  
**Needed at runtime:** `twm`, `xclock`, `xterm2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/app/xinit-1.4.4.tar.xz
```

MD5 sum of `xinit-1.4.4.tar.xz`: `e7430a710261c9129b1280f26cb159a5` (check with `md5sum xinit-1.4.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xinit-1.4.4.tar.xz
cd "$(tar -tf xinit-1.4.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xinit by running the following commands:

```bash
./configure $XORG_CONFIG --with-xinitdir=/etc/X11/app-defaults &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
ldconfig
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xinit-1.4.4.tar.xz | head -1 | cut -d/ -f1)"
```


### Graphite2-1.3.14

*BLFS 13.1 · ID `graphite2` · Stage B* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 30 MB (with tests)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/silnrsi/graphite/releases/download/1.3.14/graphite2-1.3.14.tgz
```

MD5 sum of `graphite2-1.3.14.tgz`: `1bccb985a7da01092bfb53bb5041e836` (check with `md5sum graphite2-1.3.14.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf graphite2-1.3.14.tgz
cd "$(tar -tf graphite2-1.3.14.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Some tests fail if FontTools (Python 3 module) is not installed. These tests can be removed with:

```bash
sed -i '/cmptest/d' tests/CMakeLists.txt
```

**[BUILDER]** — Fix building this package with CMake 4.0 by updating its syntax to conform to newer versions of CMake:

```bash
sed -i '/cmake_policy(SET CMP0012 NEW)/d' CMakeLists.txt &&
sed -i 's/PythonInterp/Python3/' CMakeLists.txt          &&
find . -name CMakeLists.txt | xargs sed -i 's/VERSION 2.8.0 FATAL_ERROR/VERSION 4.0.0/'
```

**[BUILDER]** — Now fix a problem when building with gcc-15 or newer:

```bash
sed -i '/Font.h/i #include <cstdint>' tests/featuremap/featuremaptest.cpp
```

**[BUILDER]** — Install Graphite2 by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr .. &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to build the documentation, issue:

```bash
make docs
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the documentation, install, as the root user:

```bash
install -v -d -m755 /usr/share/doc/graphite2-1.3.14 &&

cp      -v -f    doc/{GTF,manual}.html \
                    /usr/share/doc/graphite2-1.3.14 &&
cp      -v -f    doc/{GTF,manual}.pdf \
                    /usr/share/doc/graphite2-1.3.14
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf graphite2-1.3.14.tgz | head -1 | cut -d/ -f1)"
```


### harfBuzz-14.3.1

*BLFS 13.1 · ID `harfbuzz` · Stage B* · *Build time:* 0.9 SBU (with tests; both using parallelism=4) · *Disk space:* 179 MB (with tests)

**Recommended (included):** `freetype2`, `glib2`, `graphite2`, `icu`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/harfbuzz/harfbuzz/releases/download/14.3.1/harfbuzz-14.3.1.tar.xz
```

MD5 sum of `harfbuzz-14.3.1.tar.xz`: `4baccda978c92e5f27702ed8b3ceefa7` (check with `md5sum harfbuzz-14.3.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf harfbuzz-14.3.1.tar.xz
cd "$(tar -tf harfbuzz-14.3.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install HarfBuzz by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..             \
      --prefix=/usr        \
      --buildtype=release  \
      -D graphite2=enabled &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf harfbuzz-14.3.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libva-2.24.1

*BLFS 13.1 · ID `libva` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 4.6 MB

**Requires:** `libdrm`  
**Recommended (included):** `mesa`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/intel/libva/archive/2.24.1/libva-2.24.1.tar.gz
```

MD5 sum of `libva-2.24.1.tar.gz`: `6de86c7c9d47963108c52a51af9ac191` (check with `md5sum libva-2.24.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libva-2.24.1.tar.gz
cd "$(tar -tf libva-2.24.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libva by running the following commands:

```bash
cd build &&

meson setup --prefix=$XORG_PREFIX --buildtype=release &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libva-2.24.1.tar.gz | head -1 | cut -d/ -f1)"
```


### luit-20250912

*BLFS 13.1 · ID `luit` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 1.8 MB

**Requires:** `xorg7-app`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://invisible-mirror.net/archives/luit/luit-20250912.tgz
```

MD5 sum of `luit-20250912.tgz`: `d03e636d2f919bb21e77aec16a53247d` (check with `md5sum luit-20250912.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf luit-20250912.tgz
cd "$(tar -tf luit-20250912.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install luit by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf luit-20250912.tgz | head -1 | cut -d/ -f1)"
```


### twm-1.0.13.1

*BLFS 13.1 · ID `twm` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 3.8 MB

**Requires:** `xorg-server`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/app/twm-1.0.13.1.tar.xz
```

MD5 sum of `twm-1.0.13.1.tar.xz`: `2a337b776c904eab5b874eddc0124d4f` (check with `md5sum twm-1.0.13.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf twm-1.0.13.1.tar.xz
cd "$(tar -tf twm-1.0.13.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install twm by running the following commands:

```bash
sed -i -e '/^rcdir =/s,^\(rcdir = \).*,\1/etc/X11/app-defaults,' src/Makefile.in &&
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf twm-1.0.13.1.tar.xz | head -1 | cut -d/ -f1)"
```


### xclock-1.2.1

*BLFS 13.1 · ID `xclock` · Stage B* · *Build time:* less than 0.1 SBU · *Disk space:* 2.0 MB

**Requires:** `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.x.org/pub/individual/app/xclock-1.2.1.tar.xz
```

MD5 sum of `xclock-1.2.1.tar.xz`: `73ae5b4b4b839e13891f9c7d6970b150` (check with `md5sum xclock-1.2.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xclock-1.2.1.tar.xz
cd "$(tar -tf xclock-1.2.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xclock by running the following commands:

```bash
./configure $XORG_CONFIG &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xclock-1.2.1.tar.xz | head -1 | cut -d/ -f1)"
```


### xterm-411

*BLFS 13.1 · ID `xterm2` · Stage B* · *Build time:* 0.2 SBU (with parallelism=4) · *Disk space:* 15 MB

**Requires:** `luit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://invisible-mirror.net/archives/xterm/xterm-411.tgz
```

MD5 sum of `xterm-411.tgz`: `08193f9b11db32c37aad00be4e386933` (check with `md5sum xterm-411.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xterm-411.tgz
cd "$(tar -tf xterm-411.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xterm by running the following commands:

```bash
sed -i '/v0/{n;s/new:/new:kb=^?:/}' termcap &&
printf '\tkbs=\\177,\n' >> terminfo &&

TERMINFO=/usr/share/terminfo \
./configure $XORG_CONFIG     \
            --with-app-defaults=/etc/X11/app-defaults &&

make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&

mkdir -pv /usr/share/applications &&
cp -v *.desktop /usr/share/applications/
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — In order for xterm to follow the locale settings in the environment, use TrueType fonts, and follow the Linux convention about the code sent by the Backspace key, add the following definitions as the root user:

```bash
cat >> /etc/X11/app-defaults/XTerm << "EOF"
*VT100*locale: true
*VT100*faceName: Monospace
*VT100*faceSize: 10
*backarrowKeyIsErase: true
*ptyInitialErase: true
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xterm-411.tgz | head -1 | cut -d/ -f1)"
```



> **Checkpoint:** `glxinfo` isn't installed, so check Mesa with `ls /usr/lib/dri/ /usr/lib/gbm/ 2>/dev/null` and `pkg-config --modversion gl`. Take snapshot **`B-graphics`**.

**[OPENSUSE ROOT]** — snapshot `B-graphics`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-B-graphics.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-B-graphics.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 6 — Stage C: Audio

Sound: ALSA, PipeWire and WirePlumber, plus **libsndfile** and **libsamplerate**, which the digital-mode programs (fldigi, Dire Wolf, WSJT-X) use to read, write and resample audio. On a ham station the sound card *is* the modem, so this stage is the foundation of everything in Part 13.

**36 packages, in build order:** alsa-lib-1.2.16.1, alsa-utils-1.2.16, alsa-plugins-1.2.12, Cairo-1.18.4, FriBidi-1.0.16, Pango-1.58.2, Graphviz-15.1.1, Vala-0.56.19, libical-4.0.5, BlueZ-5.87, CDParanoia-III-10.2, gstreamer-1.28.6, ISO Codes-4.20.1, libgudev-238, NASM-3.02, yasm-1.3.0, libjpeg-turbo-3.2.0, libogg-1.3.6, libvorbis-1.3.7, gst-plugins-base-1.28.6, FLAC-1.5.0, Opus-1.6.1, libsndfile-1.2.2, Class::Inspector-1.36, File::ShareDir::Install-0.14, File::ShareDir-1.118, XML::Parser-2.59, Speex-1.2.1, PulseAudio-17.0, SBC-2.2, GLU-9.0.3, v4l-utils-1.32.0, Pipewire-1.6.8, Lua-5.4.8, Wireplumber-0.5.15, libsamplerate-0.2.2.

### alsa-lib-1.2.16.1

*BLFS 13.1 · ID `alsa-lib` · Stage C* · *Build time:* 0.3 SBU (with tests and docs) · *Disk space:* 82 MB (with tests and docs)

**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.alsa-project.org/files/pub/lib/alsa-lib-1.2.16.1.tar.bz2
wget https://www.alsa-project.org/files/pub/lib/alsa-ucm-conf-1.2.16.1.tar.bz2
```

MD5 sum of `alsa-lib-1.2.16.1.tar.bz2`: `c14c9f94f78f76924c13668954997a33` (check with `md5sum alsa-lib-1.2.16.1.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf alsa-lib-1.2.16.1.tar.bz2
cd "$(tar -tf alsa-lib-1.2.16.1.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install ALSA Library by running the following commands:

```bash
./configure &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen installed and you wish to build the library API documentation, run the following commands from the top-level directory of the source tree:

```bash
make doc
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user, install the package and recommended configuration files:

```bash
make install &&
tar -C /usr/share/alsa --strip-components=1 -xf ../alsa-ucm-conf-1.2.16.1.tar.bz2
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To install the API documentation, run the following command as the root user:

```bash
install -v -d -m755 /usr/share/doc/alsa-lib-1.2.16.1/html/search &&
install -v -m644 doc/doxygen/html/*.* \
                /usr/share/doc/alsa-lib-1.2.16.1/html &&
install -v -m644 doc/doxygen/html/search/* \
                /usr/share/doc/alsa-lib-1.2.16.1/html/search
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf alsa-lib-1.2.16.1.tar.bz2 | head -1 | cut -d/ -f1)"
```


### alsa-utils-1.2.16

*BLFS 13.1 · ID `alsa-utils` · Stage C* · *Build time:* 0.2 SBU · *Disk space:* 22 MB

**Requires:** `alsa-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.alsa-project.org/files/pub/utils/alsa-utils-1.2.16.tar.bz2
```

MD5 sum of `alsa-utils-1.2.16.tar.bz2`: `570a1627d47b70ad683ef9f2429ddfca` (check with `md5sum alsa-utils-1.2.16.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf alsa-utils-1.2.16.tar.bz2
cd "$(tar -tf alsa-utils-1.2.16.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install ALSA Utilities by running the following commands:

```bash
./configure --disable-alsaconf \
            --disable-bat      \
            --disable-xmlto    \
            --with-curses=ncursesw &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* As the root user, apply the default setting for the sound card. Note that this command may return an exit code of 99 although the card is correctly initialized:

```bash
alsactl init
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The alsactl program is normally run from a standard udev rule. The first time it is run, it will complain that there is no state in /var/lib/alsa/asound.state. You can prevent this by running the following command as the root user:

```bash
alsactl -L store
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* On systems which have multiple sound cards, you may need to adjust the default audio device so that you can get output from your speakers. To set the default device, first check the /proc/asound/cards file to determine which number you need to set. After…

```bash
cat > /etc/asound.conf << "EOF"
# Begin /etc/asound.conf

defaults.pcm.card 1
defaults.ctl.card 1

# End /etc/asound.conf
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf alsa-utils-1.2.16.tar.bz2 | head -1 | cut -d/ -f1)"
```


### alsa-plugins-1.2.12

*BLFS 13.1 · ID `alsa-plugins` · Stage C* · *Build time:* less than 0.1 SBU · *Disk space:* 5.1 MB

**Requires:** `alsa-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.alsa-project.org/files/pub/plugins/alsa-plugins-1.2.12.tar.bz2
wget https://www.linuxfromscratch.org/patches/blfs/13.1/alsa-plugins-1.2.12-ffmpeg-9.0.patch
```

MD5 sum of `alsa-plugins-1.2.12.tar.bz2`: `71fce75baa38efab4e32e40db0a33716` (check with `md5sum alsa-plugins-1.2.12.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf alsa-plugins-1.2.12.tar.bz2
cd "$(tar -tf alsa-plugins-1.2.12.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Fix building this package with ffmpeg-9:

```bash
patch -Np1 -i ../alsa-plugins-1.2.12-ffmpeg-9.0.patch
```

**[BUILDER]** — Install ALSA Plugins by running the following commands:

```bash
./configure --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf alsa-plugins-1.2.12.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Cairo-1.18.4

*BLFS 13.1 · ID `cairo` · Stage C* · *Build time:* 0.2 SBU (Using parallelism=4) · *Disk space:* 95 MB

**Requires:** `libpng`, `pixman`  
**Recommended (included):** `fontconfig`, `glib2`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.cairographics.org/releases/cairo-1.18.4.tar.xz
```

MD5 sum of `cairo-1.18.4.tar.xz`: `db575fb41bbda127e0147e401f36f8ac` (check with `md5sum cairo-1.18.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cairo-1.18.4.tar.xz
cd "$(tar -tf cairo-1.18.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Cairo by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cairo-1.18.4.tar.xz | head -1 | cut -d/ -f1)"
```


### FriBidi-1.0.16

*BLFS 13.1 · ID `fribidi` · Stage C* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 22 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/fribidi/fribidi/releases/download/v1.0.16/fribidi-1.0.16.tar.xz
```

MD5 sum of `fribidi-1.0.16.tar.xz`: `333ad150991097a627755b752b87f9ff` (check with `md5sum fribidi-1.0.16.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fribidi-1.0.16.tar.xz
cd "$(tar -tf fribidi-1.0.16.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install FriBidi by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fribidi-1.0.16.tar.xz | head -1 | cut -d/ -f1)"
```


### Pango-1.58.2

*BLFS 13.1 · ID `pango` · Stage C* · *Build time:* less than 0.1 SBU (Using parallelism=4; with tests) · *Disk space:* 59 MB (with tests)

**Requires:** `fontconfig`, `freetype2`, `harfbuzz`, `fribidi`, `glib2`  
**Recommended (included):** `cairo`, `harfbuzz`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/pango/1.58/pango-1.58.2.tar.xz
```

MD5 sum of `pango-1.58.2.tar.xz`: `7b5640fd9adfa24554a88b2b9a6cd3f3` (check with `md5sum pango-1.58.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pango-1.58.2.tar.xz
cd "$(tar -tf pango-1.58.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Pango by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr            \
            --buildtype=release      \
            --wrap-mode=nofallback   \
            -D introspection=enabled \
            ..                       &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have docutils-0.23 installed and wish to build the manual pages for the installed programs, issue:

```bash
meson configure -D man-pages=true &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "/docs_dir =/s@\$@ / 'pango-1.58.2'@" -i ../docs/meson.build &&
meson configure -D documentation=true                            &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pango-1.58.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Graphviz-15.1.1

*BLFS 13.1 · ID `graphviz` · Stage C* · *Build time:* 0.3 SBU (using parallelism=4) · *Disk space:* 198 MB (6.8 MB installed)

**Requires:** `cmake`  
**Recommended (included):** `pango`, `cairo`, `xorg7-lib`, `fontconfig`, `libpng`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.com/graphviz/graphviz/-/archive/15.1.1/graphviz-15.1.1.tar.bz2
```

MD5 sum of `graphviz-15.1.1.tar.bz2`: `ec7f236467bcaeb57b69601d4913c5b7` (check with `md5sum graphviz-15.1.1.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf graphviz-15.1.1.tar.bz2
cd "$(tar -tf graphviz-15.1.1.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Now prevent hard coding library search paths (rpath) into the shared libraries. The libraries do not need the rpath for an installation into the standard location, and rpath may sometimes cause unwanted effects or even security issues. We cannot use -D…

```bash
sed '/ORIGIN/d' -i lib/CMakeLists.txt
```

**[BUILDER]** — Install Graphviz by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      ..                           &&

sed -i '/GZIP/s/:.*$/=/' CMakeCache.txt &&

make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf graphviz-15.1.1.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Vala-0.56.19

*BLFS 13.1 · ID `vala` · Stage C* · *Build time:* 0.4 SBU (add 0.9 SBU for tests; both using parallelism=4) · *Disk space:* 160 MB (add 16 MB for tests)

**Requires:** `glib2`  
**Recommended (included):** `graphviz`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/vala/0.56/vala-0.56.19.tar.xz
```

MD5 sum of `vala-0.56.19.tar.xz`: `a2dc825de503fad703584cfb0ed50302` (check with `md5sum vala-0.56.19.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf vala-0.56.19.tar.xz
cd "$(tar -tf vala-0.56.19.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Vala by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf vala-0.56.19.tar.xz | head -1 | cut -d/ -f1)"
```


### libical-4.0.5

*BLFS 13.1 · ID `libical` · Stage C* · *Build time:* 0.4 SBU (using parallelism=4; with tests and docs) · *Disk space:* 171 MB (with tests and docs)

**Requires:** `cmake`  
**Recommended (included):** `glib2`, `libxml2`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libical/libical/releases/download/v4.0.5/libical-4.0.5.tar.gz
```

MD5 sum of `libical-4.0.5.tar.gz`: `9896781cc82bad3b9a2c6c1ee8177347` (check with `md5sum libical-4.0.5.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libical-4.0.5.tar.gz
cd "$(tar -tf libical-4.0.5.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package may occasionally fail when building with multiple processors. See parallel-builds for more information.

**[BUILDER]** — Install libical by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr  \
      -D CMAKE_BUILD_TYPE=Release   \
      -D LIBICAL_STATIC=NO          \
      -D LIBICAL_BUILD_DOCS=false   \
      -D LIBICAL_GLIB_VAPI=true     \
      -D LIBICAL_JAVA_BINDINGS=OFF  \
      -D LIBICAL_GOBJECT_INTROSPECTION=true \
      .. &&
make -j1
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen-1.18.0, Graphviz-15.1.1, and GTK-Doc-1.36.1 installed and wish to build the API documentation, you should remove the -D LIBICAL_BUILD_DOCS=false switch and issue:

```bash
make docs
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to run the tests, issue:

```bash
cmake .. -D LIBICAL_BUILD_TESTING=ON &&
make &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have built the API documentation, install by issuing, as root user:

```bash
install -vdm755 /usr/share/doc/libical-4.0.5/html &&
cp -vr apidocs/html/* /usr/share/doc/libical-4.0.5/html
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libical-4.0.5.tar.gz | head -1 | cut -d/ -f1)"
```


### BlueZ-5.87

*BLFS 13.1 · ID `bluez` · Stage C* · *Build time:* 0.8 SBU (using parallelism=4; with tests) · *Disk space:* 146 MB (with tests)

**Requires:** `glib2`, `libical`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.kernel.org/pub/linux/bluetooth/bluez-5.87.tar.xz
```

MD5 sum of `bluez-5.87.tar.xz`: `6c6f8445ec3d2fa3cc570a671ccea9fa` (check with `md5sum bluez-5.87.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf bluez-5.87.tar.xz
cd "$(tar -tf bluez-5.87.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install BlueZ by running the following commands:

```bash
./configure --prefix=/usr         \
            --sysconfdir=/etc     \
            --localstatedir=/var  \
            --enable-library      &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
ln -svf ../libexec/bluetooth/bluetoothd /usr/sbin
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the main configuration file as the root user:

```bash
install -v -dm555 /etc/bluetooth &&
install -v -m644 src/main.conf /etc/bluetooth/main.conf
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If desired, install the API documentation as the root user:

```bash
install -v -dm755 /usr/share/doc/bluez-5.87 &&
install -v -m644 doc/*.txt /usr/share/doc/bluez-5.87
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — /etc/bluetooth/main.conf is installed automatically during the installation. Additionally, there are two supplementary configuration files. You can optionally install the following files as the root user:

```bash
cat > /etc/bluetooth/rfcomm.conf << "EOF"
# Start rfcomm.conf
# Set up the RFCOMM configuration of the Bluetooth subsystem in the Linux kernel.
# Use one line per command
# See the rfcomm man page for options


# End of rfcomm.conf
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cat > /etc/bluetooth/uart.conf << "EOF"
# Start uart.conf
# Attach serial devices via UART HCI to BlueZ stack
# Use one line per device
# See the hciattach man page for options

# End of uart.conf
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the bluetoothd daemon at boot, enable the previously installed systemd unit by running the following command as the root user:

```bash
systemctl enable bluetooth
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the obexd daemon for a user session (to support some Bluetooth programs using it), enable the previously installed systemd unit for all users by running the following command as the root user:

```bash
systemctl enable --global obex
```

> **Side note (BLFS):** Systemd will start the Bluetooth daemon only when a bluetooth device is detected on the system.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf bluez-5.87.tar.xz | head -1 | cut -d/ -f1)"
```


### CDParanoia-III-10.2

*BLFS 13.1 · ID `cdparanoia` · Stage C* · *Build time:* less than 0.1 SBU · *Disk space:* 2.9 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.xiph.org/releases/cdparanoia/cdparanoia-III-10.2.src.tgz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/cdparanoia-III-10.2-gcc_fixes-1.patch
```

MD5 sum of `cdparanoia-III-10.2.src.tgz`: `b304bbe8ab63373924a744eac9ebc652` (check with `md5sum cdparanoia-III-10.2.src.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cdparanoia-III-10.2.src.tgz
cd "$(tar -tf cdparanoia-III-10.2.src.tgz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package does not support parallel build.

**[BUILDER]** — Install CDParanoia by running the following commands:

```bash
patch -Np1 -i ../cdparanoia-III-10.2-gcc_fixes-1.patch &&
./configure --prefix=/usr --mandir=/usr/share/man &&
make -j1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
chmod -v 755 /usr/lib/libcdda_*.so.0.10.2 &&
rm -fv /usr/lib/libcdda_*.a
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cdparanoia-III-10.2.src.tgz | head -1 | cut -d/ -f1)"
```


### gstreamer-1.28.6

*BLFS 13.1 · ID `gstreamer10` · Stage C* · *Build time:* 0.3 SBU (Using parallelism=4; with tests) · *Disk space:* 73 MB (with tests)

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gstreamer.freedesktop.org/src/gstreamer/gstreamer-1.28.6.tar.xz
```

MD5 sum of `gstreamer-1.28.6.tar.xz`: `3d16d7912727ea85ab90b9e5f3bc6e8a` (check with `md5sum gstreamer-1.28.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gstreamer-1.28.6.tar.xz
cd "$(tar -tf gstreamer-1.28.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install gstreamer by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D gst_debug=false  &&
ninja
```

> **Warning (BLFS):** If you are reinstalling gstreamer from a previous version, it is best if you remove the prior version, including plugins, before installing the new version. If there is a mixture of versions installed, using processes may hang or not work properly. As the root user:

**[BUILDER]** — *(Optional — skip if unsure)* If you are reinstalling gstreamer from a previous version, it is best if you remove the prior version, including plugins, before installing the new version. If there is a mixture of versions installed, using processes may hang or not work properly. As the…

```bash
rm -rf /usr/bin/gst-* /usr/{lib,libexec}/gstreamer-1.0
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gstreamer-1.28.6.tar.xz | head -1 | cut -d/ -f1)"
```


### ISO Codes-4.20.1

*BLFS 13.1 · ID `iso-codes` · Stage C* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 114 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://salsa.debian.org/iso-codes-team/iso-codes/-/archive/v4.20.1/iso-codes-v4.20.1.tar.gz
```

MD5 sum of `iso-codes-v4.20.1.tar.gz`: `a8f16a62662ec13e55ca255a7c036ee3` (check with `md5sum iso-codes-v4.20.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf iso-codes-v4.20.1.tar.gz
cd "$(tar -tf iso-codes-v4.20.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install ISO Codes by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf iso-codes-v4.20.1.tar.gz | head -1 | cut -d/ -f1)"
```


### libgudev-238

*BLFS 13.1 · ID `libgudev` · Stage C* · *Build time:* less than 0.1 SBU · *Disk space:* 2.0 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libgudev/238/libgudev-238.tar.xz
```

MD5 sum of `libgudev-238.tar.xz`: `46da30a1c69101c3a13fa660d9ab7b73` (check with `md5sum libgudev-238.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libgudev-238.tar.xz
cd "$(tar -tf libgudev-238.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libgudev by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libgudev-238.tar.xz | head -1 | cut -d/ -f1)"
```


### NASM-3.02

*BLFS 13.1 · ID `nasm` · Stage C* · *Build time:* 0.2 SBU · *Disk space:* 72 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.nasm.us/pub/nasm/releasebuilds/3.02/nasm-3.02.tar.xz
wget https://www.nasm.us/pub/nasm/releasebuilds/3.02/nasm-3.02-xdoc.tar.xz
```

MD5 sum of `nasm-3.02.tar.xz`: `31ba022fff8de3065b5bc5ad5559188c` (check with `md5sum nasm-3.02.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nasm-3.02.tar.xz
cd "$(tar -tf nasm-3.02.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you downloaded the optional documentation, put it into the source tree:

```bash
tar -xf ../nasm-3.02-xdoc.tar.xz --strip-components=1
```

**[BUILDER]** — Install NASM by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you downloaded the optional documentation, install it with the following instructions as the root user:

```bash
install -m755 -d         /usr/share/doc/nasm-3.02/html  &&
cp -v doc/html/*.html    /usr/share/doc/nasm-3.02/html  &&
cp -v doc/*.{txt,ps,pdf} /usr/share/doc/nasm-3.02
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nasm-3.02.tar.xz | head -1 | cut -d/ -f1)"
```


### yasm-1.3.0

*BLFS 13.1 · ID `yasm` · Stage C* · *Build time:* 0.1 SBU (additional 0.1 SBU for the tests) · *Disk space:* 27 MB (additional 12 MB for the tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.tortall.net/projects/yasm/releases/yasm-1.3.0.tar.gz
```

MD5 sum of `yasm-1.3.0.tar.gz`: `fc9e586751ff789b34b1f21d572d96af` (check with `md5sum yasm-1.3.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf yasm-1.3.0.tar.gz
cd "$(tar -tf yasm-1.3.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix a problem when building with gcc-15:

```bash
sed -e 's/def __cplusplus/ defined(__cplusplus) || __STDC_VERSION__ >= 202311L/' \
    -i libyasm/bitvect.h
```

**[BUILDER]** — Install yasm by running the following commands:

```bash
sed -i 's#) ytasm.*#)#' Makefile.in &&

./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf yasm-1.3.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libjpeg-turbo-3.2.0

*BLFS 13.1 · ID `libjpeg` · Stage C* · *Build time:* 0.6 SBU (with tests; both using parallelism=4) · *Disk space:* 59 MB (with tests)

**Requires:** `cmake`  
**Recommended (included):** `nasm`, `yasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libjpeg-turbo/libjpeg-turbo/releases/download/3.2.0/libjpeg-turbo-3.2.0.tar.gz
```

MD5 sum of `libjpeg-turbo-3.2.0.tar.gz`: `a80f9f1c735b57d3cdd66daed1ba6bb4` (check with `md5sum libjpeg-turbo-3.2.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libjpeg-turbo-3.2.0.tar.gz
cd "$(tar -tf libjpeg-turbo-3.2.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libjpeg-turbo by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr        \
      -D CMAKE_BUILD_TYPE=RELEASE         \
      -D ENABLE_STATIC=FALSE              \
      -D CMAKE_INSTALL_DEFAULT_LIBDIR=lib \
      -D CMAKE_SKIP_INSTALL_RPATH=ON      \
      -D CMAKE_INSTALL_DOCDIR=/usr/share/doc/libjpeg-turbo-3.2.0 \
      .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libjpeg-turbo-3.2.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libogg-1.3.6

*BLFS 13.1 · ID `libogg` · Stage C* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 3.5 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.xiph.org/releases/ogg/libogg-1.3.6.tar.xz
```

MD5 sum of `libogg-1.3.6.tar.xz`: `529275432dff072f63d4ed0f1f961384` (check with `md5sum libogg-1.3.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libogg-1.3.6.tar.xz
cd "$(tar -tf libogg-1.3.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libogg by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --docdir=/usr/share/doc/libogg-1.3.6 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libogg-1.3.6.tar.xz | head -1 | cut -d/ -f1)"
```


### libvorbis-1.3.7

*BLFS 13.1 · ID `libvorbis` · Stage C* · *Build time:* 0.1 SBU · *Disk space:* 15 MB

**Requires:** `libogg`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.xiph.org/releases/vorbis/libvorbis-1.3.7.tar.xz
```

MD5 sum of `libvorbis-1.3.7.tar.xz`: `50902641d358135f06a8392e61c9ac77` (check with `md5sum libvorbis-1.3.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libvorbis-1.3.7.tar.xz
cd "$(tar -tf libvorbis-1.3.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libvorbis by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m644 doc/Vorbis* /usr/share/doc/libvorbis-1.3.7
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libvorbis-1.3.7.tar.xz | head -1 | cut -d/ -f1)"
```


### gst-plugins-base-1.28.6

*BLFS 13.1 · ID `gst10-plugins-base` · Stage C* · *Build time:* 0.9 SBU (Using parallelism=4; with tests) · *Disk space:* 122 MB (with tests)

**Requires:** `gstreamer10`  
**Recommended (included):** `alsa-lib`, `cdparanoia`, `glib2`, `iso-codes`, `libgudev`, `libjpeg`, `libogg`, `libpng`, `libvorbis`, `mesa`, `pango`, `wayland-protocols`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gstreamer.freedesktop.org/src/gst-plugins-base/gst-plugins-base-1.28.6.tar.xz
```

MD5 sum of `gst-plugins-base-1.28.6.tar.xz`: `cd0b2bd13e8196d5bfb20459c12a5d9b` (check with `md5sum gst-plugins-base-1.28.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gst-plugins-base-1.28.6.tar.xz
cd "$(tar -tf gst-plugins-base-1.28.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If you need a plugin for a given dependency, that dependency needs to be installed before this package.

**[BUILDER]** — Install GStreamer Base Plug-ins by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..               \
      --prefix=/usr          \
      --buildtype=release    \
      --wrap-mode=nodownload &&
ninja
```

> **Side note (BLFS):** When installing, the build process does some additional linking. If you do not have Xorg in /usr, the LIBRARY_PATH variable needs to be defined for the root user. If using sudo to assume root, use the -E option to pass your current environment variables for the install process.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gst-plugins-base-1.28.6.tar.xz | head -1 | cut -d/ -f1)"
```


### FLAC-1.5.0

*BLFS 13.1 · ID `flac` · Stage C* · *Build time:* 0.2 SBU (additional 0.2 SBU to run the test suite) · *Disk space:* 25 MB (additional 170 MB to run the test suite)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/xiph/flac/releases/download/1.5.0/flac-1.5.0.tar.xz
```

MD5 sum of `flac-1.5.0.tar.xz`: `0bb45bcf74338b00efeec121fff27367` (check with `md5sum flac-1.5.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf flac-1.5.0.tar.xz
cd "$(tar -tf flac-1.5.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install FLAC by running the following commands:

```bash
./configure --prefix=/usr            \
            --disable-thorough-tests \
            --docdir=/usr/share/doc/flac-1.5.0 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf flac-1.5.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Opus-1.6.1

*BLFS 13.1 · ID `opus` · Stage C* · *Build time:* 0.5 SBU (with tests) · *Disk space:* 41 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.xiph.org/releases/opus/opus-1.6.1.tar.gz
```

MD5 sum of `opus-1.6.1.tar.gz`: `67cafc438c430aa74eeb605eef670886` (check with `md5sum opus-1.6.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf opus-1.6.1.tar.gz
cd "$(tar -tf opus-1.6.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Opus by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr        \
            --buildtype=release  \
            -D docdir=/usr/share/doc/opus-1.6.1 &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf opus-1.6.1.tar.gz | head -1 | cut -d/ -f1)"
```


### libsndfile-1.2.2

*BLFS 13.1 · ID `libsndfile` · Stage C* · *Build time:* 0.3 SBU (add 0.3 SBU for tests) · *Disk space:* 12 MB (add 10 MB for tests)

**Recommended (included):** `flac`, `opus`, `libvorbis`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libsndfile/libsndfile/releases/download/1.2.2/libsndfile-1.2.2.tar.xz
```

MD5 sum of `libsndfile-1.2.2.tar.xz`: `04e2e6f726da7c5dc87f8cf72f250d04` (check with `md5sum libsndfile-1.2.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libsndfile-1.2.2.tar.xz
cd "$(tar -tf libsndfile-1.2.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Fix building with GCC-15:

```bash
sed -i '/typedef enum/,/bool ;/d' src/ALAC/alac_{en,de}coder.c
```

**[BUILDER]** — Install libsndfile by running the following commands:

```bash
./configure --prefix=/usr    \
            --docdir=/usr/share/doc/libsndfile-1.2.2 &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If running the test suite, disable the Opus tests which would fail with the recent Opus release and cause the test suite to bail out early:

```bash
sed '/ogg_opus/,+1s/HAVE_[A-Z_]*/0/' -i tests/lossy_comp_test.c
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libsndfile-1.2.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Class::Inspector-1.36

*BLFS 13.1 · ID `perl-class-inspector` · Stage C*

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://cpan.metacpan.org/authors/id/P/PL/PLICEASE/Class-Inspector-1.36.tar.gz
```

MD5 sum of `Class-Inspector-1.36.tar.gz`: `084c3aeec023639d21ecbaf7d4460b21` (check with `md5sum Class-Inspector-1.36.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf Class-Inspector-1.36.tar.gz
cd "$(tar -tf Class-Inspector-1.36.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This module uses the standard build and installation instructions: perl Makefile.PL && make && make test Now, as the root user: make install

```bash
perl Makefile.PL &&
make             &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf Class-Inspector-1.36.tar.gz | head -1 | cut -d/ -f1)"
```


### File::ShareDir::Install-0.14

*BLFS 13.1 · ID `perl-file-sharedir-install` · Stage C*

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://cpan.metacpan.org/authors/id/E/ET/ETHER/File-ShareDir-Install-0.14.tar.gz
```

MD5 sum of `File-ShareDir-Install-0.14.tar.gz`: `bac4d924f3d863b00648ab56ec0dcbdc` (check with `md5sum File-ShareDir-Install-0.14.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf File-ShareDir-Install-0.14.tar.gz
cd "$(tar -tf File-ShareDir-Install-0.14.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This module uses the standard build and installation instructions: perl Makefile.PL && make && make test Now, as the root user: make install

```bash
perl Makefile.PL &&
make             &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf File-ShareDir-Install-0.14.tar.gz | head -1 | cut -d/ -f1)"
```


### File::ShareDir-1.118

*BLFS 13.1 · ID `perl-file-sharedir` · Stage C*

**Requires:** `perl-class-inspector`, `perl-file-sharedir-install`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://cpan.metacpan.org/authors/id/R/RE/REHSACK/File-ShareDir-1.118.tar.gz
```

MD5 sum of `File-ShareDir-1.118.tar.gz`: `0084f730f4e3d4d89703d92b3ea82f54` (check with `md5sum File-ShareDir-1.118.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf File-ShareDir-1.118.tar.gz
cd "$(tar -tf File-ShareDir-1.118.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This module uses the standard build and installation instructions: perl Makefile.PL && make && make test Now, as the root user: make install

```bash
perl Makefile.PL &&
make             &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf File-ShareDir-1.118.tar.gz | head -1 | cut -d/ -f1)"
```


### XML::Parser-2.59

*BLFS 13.1 · ID `perl-xml-parser` · Stage C*

**Requires:** `perl-file-sharedir`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.cpan.org/authors/id/T/TO/TODDR/XML-Parser-2.59.tar.gz
```

MD5 sum of `XML-Parser-2.59.tar.gz`: `f483e6b8541d60a84e4bf50803e476bc` (check with `md5sum XML-Parser-2.59.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf XML-Parser-2.59.tar.gz
cd "$(tar -tf XML-Parser-2.59.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This module uses the standard build and installation instructions: perl Makefile.PL && make && make test Now, as the root user: make install

```bash
perl Makefile.PL &&
make             &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf XML-Parser-2.59.tar.gz | head -1 | cut -d/ -f1)"
```


### Speex-1.2.1

*BLFS 13.1 · ID `speex` · Stage C* · *Build time:* less than 0.1 SBU · *Disk space:* 7.8 MB

**Requires:** `libogg`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.xiph.org/releases/speex/speex-1.2.1.tar.gz
wget https://downloads.xiph.org/releases/speex/speexdsp-1.2.1.tar.gz
```

MD5 sum of `speex-1.2.1.tar.gz`: `fe7bf610883ff202092b92c72fe0fe3e` (check with `md5sum speex-1.2.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf speex-1.2.1.tar.gz
cd "$(tar -tf speex-1.2.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** This section builds **two** packages, Speex and then SpeexDSP: each has its own `make install`, in its own folder (`/build/src/speex-1.2.1`, then `/build/src/speexdsp-1.2.1`). Clean up both: `cd ~/src && rm -rf speex-1.2.1 speexdsp-1.2.1`.

**Build and install:**

**[BUILDER]** — Install Speex by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --docdir=/usr/share/doc/speex-1.2.1 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user:

```bash
make install
```

**[BUILDER]** — Now extract and install the speexdsp package:

```bash
cd ..                          &&
tar -xf speexdsp-1.2.1.tar.gz &&
cd speexdsp-1.2.1             &&

./configure --prefix=/usr    \
            --disable-static \
            --docdir=/usr/share/doc/speexdsp-1.2.1 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Again, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf speex-1.2.1.tar.gz | head -1 | cut -d/ -f1)"
```


### PulseAudio-17.0

*BLFS 13.1 · ID `pulseaudio` · Stage C* · *Build time:* 0.2 SBU (Using parallelism=4; add 0.2 SBU for tests) · *Disk space:* 42 MB (with tests)

**Requires:** `libsndfile`  
**Recommended (included):** `alsa-lib`, `glib2`, `speex`, `perl-xml-parser`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.freedesktop.org/software/pulseaudio/releases/pulseaudio-17.0.tar.xz
```

MD5 sum of `pulseaudio-17.0.tar.xz`: `c4a3596a26ff4b9dcd0c394dd1d4f8ee` (check with `md5sum pulseaudio-17.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pulseaudio-17.0.tar.xz
cd "$(tar -tf pulseaudio-17.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If you intend to use Pipewire-1.6.8 as the sound system instead of PulseAudio, you can pass the -D daemon=false option to only build the support libraries of this package. If so, those libraries will require Wireplumber-0.5.15 installed and pipewire-pulse.socket enabled to be really functional.

**[BUILDER]** — Install PulseAudio by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D database=gdbm    \
            -D doxygen=false    \
            -D bluez5=disabled  \
            -D tests=false      \
            ..                  &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Running PulseAudio as a system-wide daemon is possible but not recommended. See for more information. While still as the root user, remove the D-Bus configuration file for the system wide daemon to avoid creating unnecessary system users and groups:

```bash
rm /usr/share/dbus-1/system.d/pulseaudio-system.conf
```

> **Side note (BLFS):** If you have installed Wireplumber-0.5.15, make sure to follow the commands to disable the Pulseaudio server to prevent conflicts with Pipewire.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pulseaudio-17.0.tar.xz | head -1 | cut -d/ -f1)"
```


### SBC-2.2

*BLFS 13.1 · ID `sbc` · Stage C* · *Build time:* less than 0.1 SBU · *Disk space:* 3.2 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.kernel.org/pub/linux/bluetooth/sbc-2.2.tar.xz
```

MD5 sum of `sbc-2.2.tar.xz`: `f3f1a4e69249241801bc8ddd6050de23` (check with `md5sum sbc-2.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf sbc-2.2.tar.xz
cd "$(tar -tf sbc-2.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install SBC by running the following commands:

```bash
./configure --prefix=/usr --disable-static --disable-tester &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf sbc-2.2.tar.xz | head -1 | cut -d/ -f1)"
```


### GLU-9.0.3

*BLFS 13.1 · ID `glu` · Stage C* · *Build time:* 0.2 SBU · *Disk space:* 5.9 MB

**Requires:** `mesa`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.mesa3d.org/glu/glu-9.0.3.tar.xz
```

MD5 sum of `glu-9.0.3.tar.xz`: `06a4fff9179a98ea32ef41b6d83f6b19` (check with `md5sum glu-9.0.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glu-9.0.3.tar.xz
cd "$(tar -tf glu-9.0.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GLU by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..              \
      --prefix=$XORG_PREFIX \
      --buildtype=release   \
      -D gl_provider=gl     \
      --default-library=shared &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glu-9.0.3.tar.xz | head -1 | cut -d/ -f1)"
```


### v4l-utils-1.32.0

*BLFS 13.1 · ID `v4l-utils` · Stage C* · *Build time:* 0.3 SBU (using parallelism=4) · *Disk space:* 37 MB

**Recommended (included):** `alsa-lib`, `glu`, `libjpeg`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.linuxtv.org/downloads/v4l-utils/v4l-utils-1.32.0.tar.xz
```

MD5 sum of `v4l-utils-1.32.0.tar.xz`: `c484b0320a757bd08a785cad7b32147a` (check with `md5sum v4l-utils-1.32.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf v4l-utils-1.32.0.tar.xz
cd "$(tar -tf v4l-utils-1.32.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If you've installed both LLVM and libbpf (not in BLFS), either enable the BPF target (via -D LLVM_TARGETS_TO_BUILD=) when building LLVM, or disable the infrared remote control decoders based on BPF:

**[BUILDER]** — *(Optional — skip if unsure)* If you've installed both LLVM and libbpf (not in BLFS), either enable the BPF target (via -D LLVM_TARGETS_TO_BUILD=) when building LLVM, or disable the infrared remote control decoders based on BPF:

```bash
sed -i '/^ir_bpf_enabled/s/=.*/= false/' utils/keytable/meson.build
```

**[BUILDER]** — Install v4l-utils by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D gconv=disabled   \
      -D doxygen-doc=disabled &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If you also wish to install the contrib programs, add:

```bash
for prog in v4l2gl v4l2grab
do
   cp -v contrib/test/$prog /usr/bin
done
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf v4l-utils-1.32.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Pipewire-1.6.8

*BLFS 13.1 · ID `pipewire` · Stage C* · *Build time:* 0.7 SBU (with tests, both using parallelism=4) · *Disk space:* 110 MB (with tests)

**Recommended (included):** `bluez`, `gstreamer10`, `gst10-plugins-base`, `pulseaudio`, `sbc`, `v4l-utils`  
**Needed at runtime:** `wireplumber`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/pipewire/pipewire/-/archive/1.6.8/pipewire-1.6.8.tar.bz2
```

MD5 sum of `pipewire-1.6.8.tar.bz2`: `9ae75812a76951c93210a26272c90ef3` (check with `md5sum pipewire-1.6.8.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pipewire-1.6.8.tar.bz2
cd "$(tar -tf pipewire-1.6.8.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install pipewire by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=/usr            \
      --buildtype=release      \
      -D session-managers="[]" &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pipewire-1.6.8.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Lua-5.4.8

*BLFS 13.1 · ID `lua` · Stage C* · *Build time:* less than 0.1 SBU (with Basic tests) · *Disk space:* 3.7 MB (with Basic tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.lua.org/ftp/lua-5.4.8.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/lua-5.4.8-shared_library-1.patch
wget https://www.lua.org/tests/lua-5.4.8-tests.tar.gz
```

MD5 sum of `lua-5.4.8.tar.gz`: `81cf5265b8634967d8a7480d238168ce` (check with `md5sum lua-5.4.8.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lua-5.4.8.tar.gz
cd "$(tar -tf lua-5.4.8.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Some packages check for the pkg-config file for Lua, which is created with:

```bash
cat > lua.pc << "EOF"
V=5.4
R=5.4.8

prefix=/usr
INSTALL_BIN=${prefix}/bin
INSTALL_INC=${prefix}/include
INSTALL_LIB=${prefix}/lib
INSTALL_MAN=${prefix}/share/man/man1
INSTALL_LMOD=${prefix}/share/lua/${V}
INSTALL_CMOD=${prefix}/lib/lua/${V}
exec_prefix=${prefix}
libdir=${exec_prefix}/lib
includedir=${prefix}/include

Name: Lua
Description: An Extensible Extension Language
Version: ${R}
Requires:
Libs: -L${libdir} -llua -lm -ldl
Cflags: -I${includedir}
EOF
```

**[BUILDER]** — Install Lua by running the following commands:

```bash
patch -Np1 -i ../lua-5.4.8-shared_library-1.patch &&
make linux
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make INSTALL_TOP=/usr                \
     INSTALL_DATA="cp -d"            \
     INSTALL_MAN=/usr/share/man/man1 \
     TO_LIB="liblua.so liblua.so.5.4 liblua.so.5.4.8" \
     install &&

mkdir -pv                      /usr/share/doc/lua-5.4.8 &&
cp -v doc/*.{html,css,gif,png} /usr/share/doc/lua-5.4.8 &&

install -v -m644 -D lua.pc /usr/lib/pkgconfig/lua.pc
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lua-5.4.8.tar.gz | head -1 | cut -d/ -f1)"
```


### Wireplumber-0.5.15

*BLFS 13.1 · ID `wireplumber` · Stage C* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 100 MB (with tests)

**Requires:** `glib2`, `pipewire`  
**Recommended (included):** `lua`  
**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/pipewire/wireplumber/-/archive/0.5.15/wireplumber-0.5.15.tar.bz2
```

MD5 sum of `wireplumber-0.5.15.tar.bz2`: `dba978afa67ba317d99ef03285ad4733` (check with `md5sum wireplumber-0.5.15.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf wireplumber-0.5.15.tar.bz2
cd "$(tar -tf wireplumber-0.5.15.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Wireplumber by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release -D system-lua=true .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Finally, rename the documentation directory to a versioned directory as the root user:

```bash
mv -v /usr/share/doc/wireplumber{,-0.5.15}
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Pipewire now provides it's own Pulseaudio server implementation, which causes runtime conflicts with the server provided by Pulseaudio itself. This generally presents itself by applications hanging or malfunctioning when trying to play or record audio and…

```bash
rm -vf /etc/xdg/autostart/pulseaudio.desktop         &&
rm -vf /etc/xdg/Xwayland-session.d/00-pulseaudio-x11 &&
sed -e '$a autospawn = no' -i /etc/pulse/client.conf
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Next, configure Wireplumber to start when a desktop environment is started. Run the following commands as the root user to enable the systemd user units:

```bash
systemctl enable --global pipewire.socket       &&
systemctl enable --global pipewire-pulse.socket &&
systemctl enable --global wireplumber
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf wireplumber-0.5.15.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libsamplerate-0.2.2

*BLFS 13.1 · ID `libsamplerate` · Stage C* · *Build time:* less than 0.1 SBU (add 0.3 SBU for tests) · *Disk space:* 15 MB (add 2 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libsndfile/libsamplerate/releases/download/0.2.2/libsamplerate-0.2.2.tar.xz
```

MD5 sum of `libsamplerate-0.2.2.tar.xz`: `97c010fc25156c33cddc272c1935afab` (check with `md5sum libsamplerate-0.2.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libsamplerate-0.2.2.tar.xz
cd "$(tar -tf libsamplerate-0.2.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libsamplerate by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --docdir=/usr/share/doc/libsamplerate-0.2.2 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libsamplerate-0.2.2.tar.xz | head -1 | cut -d/ -f1)"
```



> **Side note:** PipeWire replaces the PulseAudio *daemon* while keeping PulseAudio's library, which Firefox, fldigi and the Xfce volume plugin use. Each user's PipeWire starts with their desktop session. A radio's USB sound card then appears as a normal input and output device that every program can pick by name.

> **Checkpoint:** Take snapshot **`C-audio`**.

**[OPENSUSE ROOT]** — snapshot `C-audio`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-C-audio.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-C-audio.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 7 — Stage D: Networking, Wireless and Bluetooth

Wired, **wireless** and Bluetooth networking with NetworkManager, wpa_supplicant, iw and BlueZ.

**12 packages, in build order:** iptables-1.8.13, libndp-1.9, slang-2.3.3, newt-0.52.25, NSPR-4.40, NSS-3.126, PyCairo-1.29.1, PyGObject-3.56.3, NetworkManager-1.58.1, libnl-3.12.0, wpa_supplicant-2.12, iw-6.17.

### iptables-1.8.13

*BLFS 13.1 · ID `iptables` · Stage D* · *Build time:* 0.1 SBU · *Disk space:* 16 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.netfilter.org/projects/iptables/files/iptables-1.8.13.tar.xz
```

MD5 sum of `iptables-1.8.13.tar.xz`: `81b5edf500e2672bfbc744581ff7dc3e` (check with `md5sum iptables-1.8.13.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf iptables-1.8.13.tar.xz
cd "$(tar -tf iptables-1.8.13.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node:** install the unit, but don't write the firewall script or enable `iptables` yet. The firewall policy is decided at release time (Part 13).

**Build and install:**

**[BUILDER]** — Install iptables by running the following commands:

```bash
./configure --prefix=/usr      \
            --disable-nftables \
            --enable-libipq    &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

> **Side note (BLFS):** In the following example configurations, LAN1 is used for the internal LAN interface, and WAN1 is used for the external interface connected to the Internet. You will need to replace these values with appropriate interface names for your system.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Below is a slightly modified version of Rusty Russell's recommendation from the Linux 2.4 Packet Filtering HOWTO. It is still applicable to the Linux 6.x kernels.

```bash
install -v -dm755 /etc/systemd/scripts

cat > /etc/systemd/scripts/iptables << "EOF"
#!/bin/sh

# Begin /etc/systemd/scripts/iptables

# Insert connection-tracking modules
# (not needed if built into the kernel)
modprobe nf_conntrack
modprobe xt_LOG

# Enable broadcast echo Protection
echo 1 > /proc/sys/net/ipv4/icmp_echo_ignore_broadcasts

# Disable Source Routed Packets
echo 0 > /proc/sys/net/ipv4/conf/all/accept_source_route
echo 0 > /proc/sys/net/ipv4/conf/default/accept_source_route

# Enable TCP SYN Cookie Protection
echo 1 > /proc/sys/net/ipv4/tcp_syncookies

# Disable ICMP Redirect Acceptance
echo 0 > /proc/sys/net/ipv4/conf/default/accept_redirects

# Do not send Redirect Messages
echo 0 > /proc/sys/net/ipv4/conf/all/send_redirects
echo 0 > /proc/sys/net/ipv4/conf/default/send_redirects

# Drop Spoofed Packets coming in on an interface, where responses
# would result in the reply going out a different interface.
echo 1 > /proc/sys/net/ipv4/conf/all/rp_filter
echo 1 > /proc/sys/net/ipv4/conf/default/rp_filter

# Log packets with impossible addresses.
echo 1 > /proc/sys/net/ipv4/conf/all/log_martians
echo 1 > /proc/sys/net/ipv4/conf/default/log_martians

# be verbose on dynamic ip-addresses  (not needed in case of static IP)
echo 2 > /proc/sys/net/ipv4/ip_dynaddr

# disable Explicit Congestion Notification
# too many routers are still ignorant
echo 0 > /proc/sys/net/ipv4/tcp_ecn

# Set a known state
iptables -P INPUT   DROP
iptables -P FORWARD DROP
iptables -P OUTPUT  DROP

# These lines are here in case rules are already in place and the
# script is ever rerun on the fly. We want to remove all rules and
# pre-existing user defined chains before we implement new rules.
iptables -F
iptables -X
iptables -Z

iptables -t nat -F

# Allow local-only connections
iptables -A INPUT  -i lo -j ACCEPT

# Free output on any interface to any ip for any service
# (equal to -P ACCEPT)
iptables -A OUTPUT -j ACCEPT

# Permit answers on already established connections
# and permit new connections related to established ones
# (e.g. port mode ftp)
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT

# Log everything else.
iptables -A INPUT -j LOG --log-prefix "FIREWALL:INPUT "

# End /etc/systemd/scripts/iptables
EOF
chmod 700 /etc/systemd/scripts/iptables
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — A Network Firewall has two interfaces, one connected to an intranet, in this example LAN1, and one connected to the Internet, here WAN1. To provide the maximum security for the firewall itself, make sure that there are no unnecessary servers running on it…

```bash
install -v -dm755 /etc/systemd/scripts

cat > /etc/systemd/scripts/iptables << "EOF"
#!/bin/sh

# Begin /etc/systemd/scripts/iptables

echo
echo "You're using the example configuration for a setup of a firewall"
echo "from Beyond Linux From Scratch."
echo "This example is far from being complete, it is only meant"
echo "to be a reference."
echo "Firewall security is a complex issue, that exceeds the scope"
echo "of the configuration rules below."

echo "You can find additional information"
echo "about firewalls in Chapter 4 of the BLFS book."
echo "https://www.linuxfromscratch.org/blfs"
echo

# Insert iptables modules (not needed if built into the kernel).

modprobe nf_conntrack
modprobe nf_conntrack_ftp
modprobe xt_conntrack
modprobe xt_LOG
modprobe xt_state

# Enable broadcast echo Protection
echo 1 > /proc/sys/net/ipv4/icmp_echo_ignore_broadcasts

# Disable Source Routed Packets
echo 0 > /proc/sys/net/ipv4/conf/all/accept_source_route

# Enable TCP SYN Cookie Protection
echo 1 > /proc/sys/net/ipv4/tcp_syncookies

# Disable ICMP Redirect Acceptance
echo 0 > /proc/sys/net/ipv4/conf/all/accept_redirects

# Don't send Redirect Messages
echo 0 > /proc/sys/net/ipv4/conf/default/send_redirects

# Drop Spoofed Packets coming in on an interface where responses
# would result in the reply going out a different interface.
echo 1 > /proc/sys/net/ipv4/conf/default/rp_filter

# Log packets with impossible addresses.
echo 1 > /proc/sys/net/ipv4/conf/all/log_martians

# Be verbose on dynamic ip-addresses  (not needed in case of static IP)
echo 2 > /proc/sys/net/ipv4/ip_dynaddr

# Disable Explicit Congestion Notification
# Too many routers are still ignorant
echo 0 > /proc/sys/net/ipv4/tcp_ecn

# Set a known state
iptables -P INPUT   DROP
iptables -P FORWARD DROP
iptables -P OUTPUT  DROP

# These lines are here in case rules are already in place and the
# script is ever rerun on the fly. We want to remove all rules and
# pre-existing user defined chains before we implement new rules.
iptables -F
iptables -X
iptables -Z

iptables -t nat -F

# Allow local connections
iptables -A INPUT  -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

# Allow forwarding if the initiated on the intranet
iptables -A FORWARD -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD ! -i WAN1 -m conntrack --ctstate NEW       -j ACCEPT

# Do masquerading
# (not needed if intranet is not using private ip-addresses)
iptables -t nat -A POSTROUTING -o WAN1 -j MASQUERADE

# Log everything for debugging
# (last of all rules, but before policy rules)
iptables -A INPUT   -j LOG --log-prefix "FIREWALL:INPUT "
iptables -A FORWARD -j LOG --log-prefix "FIREWALL:FORWARD "
iptables -A OUTPUT  -j LOG --log-prefix "FIREWALL:OUTPUT "

# Enable IP Forwarding
echo 1 > /proc/sys/net/ipv4/ip_forward

# The following sections allow inbound packets for specific examples
# Uncomment the example lines and adjust as necessary

# Allow ping on the external interface
#iptables -A INPUT  -p icmp -m icmp --icmp-type echo-request -j ACCEPT
#iptables -A OUTPUT -p icmp -m icmp --icmp-type echo-reply   -j ACCEPT

# Reject ident packets with TCP reset to avoid delays with FTP or IRC
#iptables -A INPUT  -p tcp --dport 113 -j REJECT --reject-with tcp-reset

# Allow HTTP and HTTPS to 192.168.0.2
#iptables -A PREROUTING -t nat -i WAN1 -p tcp --dport 80 -j DNAT --to 192.168.0.2
#iptables -A PREROUTING -t nat -i WAN1 -p tcp --dport 443 -j DNAT --to 192.168.0.2
#iptables -A FORWARD -p tcp -d 192.168.0.2 --dport 80 -j ACCEPT
#iptables -A FORWARD -p tcp -d 192.168.0.2 --dport 443 -j ACCEPT

# End /etc/systemd/scripts/iptables
EOF
chmod 700 /etc/systemd/scripts/iptables
```

> **Side note (BLFS):** Outlining specifically how to protect a server that offers services on the Internet goes far beyond the scope of this document. See the references in fw-extra-info for more information.

*Example only — don't run:* If you want to add services such as internal Samba or name servers that do not need to access the Internet themselves, the additional statements are quite simple and should still be acceptable from a security standpoint. Just add the following lines into…

```text
iptables -A INPUT  -i ! WAN1  -j ACCEPT
iptables -A OUTPUT -o ! WAN1  -j ACCEPT
```

*Example only — don't run:* If daemons, such as squid, have to access the Internet themselves, you could open OUTPUT generally and restrict INPUT.

```text
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -j ACCEPT
```

*Example only — don't run:* To accomplish this, you should restrict INPUT and OUTPUT on all ports except those that it's absolutely necessary to have open. Which ports you have to open depends on your needs: mostly you will find them by looking for failed accesses in your log files.

```text
iptables -A OUTPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT  -p tcp --sport 80 -m conntrack --ctstate ESTABLISHED \
  -j ACCEPT
```

*Example only — don't run:* expected output or file contents

```text
iptables -A OUTPUT -p udp --dport 53 -j ACCEPT
```

*Example only — don't run:* expected output or file contents

```text
iptables -A INPUT  -p icmp -m icmp --icmp-type echo-request -j ACCEPT
iptables -A OUTPUT -p icmp -m icmp --icmp-type echo-reply   -j ACCEPT
```

*Example only — don't run:* expected output or file contents

```text
iptables -A INPUT  -p tcp --dport 113 -j REJECT --reject-with tcp-reset
```

*Example only — don't run:* expected output or file contents

```text
iptables -I INPUT 0 -p tcp -m conntrack --ctstate INVALID \
  -j LOG --log-prefix "FIREWALL:INVALID "
iptables -I INPUT 1 -p tcp -m conntrack --ctstate INVALID -j DROP
```

*Example only — don't run:* expected output or file contents

```text
iptables -A INPUT -i WAN1 -s 10.0.0.0/8     -j DROP
iptables -A INPUT -i WAN1 -s 172.16.0.0/12  -j DROP
iptables -A INPUT -i WAN1 -s 192.168.0.0/16 -j DROP
```

*Example only — don't run:* expected output or file contents

```text
iptables -A INPUT  -i WAN1 -p udp -s 0.0.0.0 --sport 67 \
   -d 255.255.255.255 --dport 68 -j ACCEPT
```

*Example only — don't run:* expected output or file contents

```text
iptables -A INPUT -j REJECT
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To set up the iptables firewall at boot, install the iptables.service unit included in the BLFS Systemd Units package.

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-iptables
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf iptables-1.8.13.tar.xz | head -1 | cut -d/ -f1)"
```


### libndp-1.9

*BLFS 13.1 · ID `libndp` · Stage D* · *Build time:* less than 0.1 SBU · *Disk space:* 2.5 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget http://libndp.org/files/libndp-1.9.tar.gz
```

MD5 sum of `libndp-1.9.tar.gz`: `9d486750569e7025e5d0afdcc509b93c` (check with `md5sum libndp-1.9.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libndp-1.9.tar.gz
cd "$(tar -tf libndp-1.9.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libndp by running the following command:

```bash
./configure --prefix=/usr        \
            --sysconfdir=/etc    \
            --localstatedir=/var \
            --disable-static     &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libndp-1.9.tar.gz | head -1 | cut -d/ -f1)"
```


### slang-2.3.3

*BLFS 13.1 · ID `slang` · Stage D* · *Build time:* 0.4 SBU (add 0.5 SBU for tests) · *Disk space:* 22 MB (add 15 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.jedsoft.org/releases/slang/slang-2.3.3.tar.bz2
```

MD5 sum of `slang-2.3.3.tar.bz2`: `69015c8300088373eb65ffcc6ed4db8c` (check with `md5sum slang-2.3.3.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf slang-2.3.3.tar.bz2
cd "$(tar -tf slang-2.3.3.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package does not support parallel build.

**[BUILDER]** — Install slang by running the following commands:

```bash
./configure --prefix=/usr       \
            --sysconfdir=/etc   \
            --with-readline=gnu &&
make -j1 RPATH=
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install_doc_dir=/usr/share/doc/slang-2.3.3   \
     SLSH_DOC_DIR=/usr/share/doc/slang-2.3.3/slsh \
     RPATH= install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf slang-2.3.3.tar.bz2 | head -1 | cut -d/ -f1)"
```


### newt-0.52.25

*BLFS 13.1 · ID `newt` · Stage D* · *Build time:* less than 0.1 SBU · *Disk space:* 3.0 MB

**Requires:** `popt`, `slang`

**[BUILDER]** — Download:

```bash
cd ~/src
wget -O newt-0.52.25.tar.gz https://deb.debian.org/debian/pool/main/n/newt/newt_0.52.25.orig.tar.xz
```

MD5 sum of `newt-0.52.25.tar.gz`: `4857119244d34d18c67c5c6d6e2d746c` (check with `md5sum newt-0.52.25.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf newt-0.52.25.tar.gz
cd "$(tar -tf newt-0.52.25.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node fixes.** newt's pagure.io download is gone; this uses Debian's copy of the same release (it's xz-compressed inside, which `tar` detects automatically, so the MD5 differs from the book). `--with-gpm-support` is removed because GPM isn't part of Tachyon Node.

**Build and install:**

**[BUILDER]** — Install newt by running the following command:

```bash
sed -e '/install -m 644 $(LIBNEWT)/ s/^/#/' \
    -e '/$(LIBNEWT):/,/rv/ s/^/#/'          \
    -e 's/$(LIBNEWT)/$(LIBNEWTSH)/g'        \
    -i Makefile.in                          &&

./configure --prefix=/usr      &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf newt-0.52.25.tar.gz | head -1 | cut -d/ -f1)"
```


### NSPR-4.40

*BLFS 13.1 · ID `nspr` · Stage D* · *Build time:* less than 0.1 SBU · *Disk space:* 11 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.mozilla.org/pub/nspr/releases/v4.40/src/nspr-4.40.tar.gz
```

MD5 sum of `nspr-4.40.tar.gz`: `0c3c871158cc9af694f1f7d2b799ffd8` (check with `md5sum nspr-4.40.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nspr-4.40.tar.gz
cd "$(tar -tf nspr-4.40.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install NSPR by running the following commands:

```bash
cd nspr &&

sed -i '/^RELEASE/s|^|#|' pr/src/misc/Makefile.in &&
sed -i 's|$(LIBRARY) ||'  config/rules.mk         &&

./configure --prefix=/usr   \
            --with-mozilla  \
            --with-pthreads \
            $([ $(uname -m) = x86_64 ] && echo --enable-64bit) &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nspr-4.40.tar.gz | head -1 | cut -d/ -f1)"
```


### NSS-3.126

*BLFS 13.1 · ID `nss` · Stage D* · *Build time:* 0.8 SBU (with parallelism=4, add 8.4 SBU for tests) · *Disk space:* 406 MB (with tests)

**Requires:** `nspr`  
**Needed at runtime:** `p11-kit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.mozilla.org/pub/security/nss/releases/NSS_3_126_RTM/src/nss-3.126.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/nss-standalone-1.patch
```

MD5 sum of `nss-3.126.tar.gz`: `0ca322cec564a53ac5a59ce130d96f46` (check with `md5sum nss-3.126.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nss-3.126.tar.gz
cd "$(tar -tf nss-3.126.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install NSS by running the following commands:

```bash
patch -Np1 -i ../nss-standalone-1.patch &&

cd nss &&

make BUILD_OPT=1                      \
  NSPR_INCLUDE_DIR=/usr/include/nspr  \
  USE_SYSTEM_ZLIB=1                   \
  ZLIB_LIBS=-lz                       \
  NSS_ENABLE_WERROR=0                 \
  NSS_USE_SYSTEM_SQLITE=1             \
  $([ $(uname -m) = x86_64 ] && echo USE_64=1)
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
cd ../dist                                         &&

install -v -m755 Linux*/lib/*.so  /usr/lib         &&
install -v -m644 Linux*/lib/*.chk /usr/lib         &&

install -v -m755 -d               /usr/include/nss &&
cp -v -RL {public,private}/nss/*  /usr/include/nss &&

install -v -m755 Linux*/bin/{certutil,nss-config,pk12util} /usr/bin &&

install -v -m644 Linux*/lib/pkgconfig/nss.pc  /usr/lib/pkgconfig
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If p11-kit-0.26.5 is installed, the p11-kit trust module (/usr/lib/pkcs11/p11-kit-trust.so) can be used as a drop-in replacement for /usr/lib/libnssckbi.so to transparently make the system CAs available to NSS aware applications, rather than the static…

```bash
ln -sfv ./pkcs11/p11-kit-trust.so /usr/lib/libnssckbi.so
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nss-3.126.tar.gz | head -1 | cut -d/ -f1)"
```


### PyCairo-1.29.1

*BLFS 13.1 · ID `pycairo` · Stage D* · *Build time:* less than 0.1 SBU · *Disk space:* 5.0 MB

**Requires:** `cairo`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/pygobject/pycairo/releases/download/v1.29.1/pycairo-1.29.1.tar.gz
```

MD5 sum of `pycairo-1.29.1.tar.gz`: `fc7c3b4104e88df7dea34af4314b9d12` (check with `md5sum pycairo-1.29.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pycairo-1.29.1.tar.gz
cd "$(tar -tf pycairo-1.29.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install PyCairo by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pycairo-1.29.1.tar.gz | head -1 | cut -d/ -f1)"
```


### PyGObject-3.56.3

*BLFS 13.1 · ID `pygobject3` · Stage D* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 15 MB (with tests)

**Requires:** `glib2`  
**Recommended (included):** `pycairo`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/pygobject/3.56/pygobject-3.56.3.tar.gz
```

MD5 sum of `pygobject-3.56.3.tar.gz`: `7fe8fa9ff801a010eca0f0c79f59232b` (check with `md5sum pygobject-3.56.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pygobject-3.56.3.tar.gz
cd "$(tar -tf pygobject-3.56.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, if you do not have GTK-4.22.4 installed, remove two tests:

```bash
mv -v tests/test_gdbus.py{,.nouse}         &&
mv -v tests/test_overrides_gtk.py{,.nouse}
```

**[BUILDER]** — Install pygobject3 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pygobject-3.56.3.tar.gz | head -1 | cut -d/ -f1)"
```


### NetworkManager-1.58.1

*BLFS 13.1 · ID `NetworkManager` · Stage D* · *Build time:* 0.7 SBU (with tests, using parallelism=4) · *Disk space:* 327 MB (with tests and documentation)

**Requires:** `libndp`  
**Recommended (included):** `curl`, `glib2`, `iptables`, `libpsl`, `newt`, `nss`, `pygobject3`, `systemd`, `vala`  
**Needed at runtime:** `polkit`, `wpa_supplicant`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/NetworkManager/NetworkManager/-/releases/1.58.1/downloads/NetworkManager-1.58.1.tar.xz
```

MD5 sum of `NetworkManager-1.58.1.tar.xz`: `7b06b1dd7b56adffc1dbbf3d04bedf8e` (check with `md5sum NetworkManager-1.58.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf NetworkManager-1.58.1.tar.xz
cd "$(tar -tf NetworkManager-1.58.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Fix the python scripts so that they use Python 3:

```bash
grep -rl '^#!.*python$' | xargs sed -i '1s/python/&3/'
```

**[BUILDER]** — Install NetworkManager by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                    \
      --prefix=/usr               \
      --buildtype=release         \
      -D libaudit=no              \
      -D nmtui=true               \
      -D ovs=false                \
      -D ppp=false                \
      -D nbft=false               \
      -D selinux=false            \
      -D qt=false                 \
      -D session_tracking=systemd \
      -D nm_cloud_setup=false     \
      -D clat=false               \
      -D modem_manager=false      &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
rm -rf /usr/share/doc/NetworkManager-1.58.1 &&
mv -v /usr/share/doc/NetworkManager{,-1.58.1}
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have not passed the -D docs=true option to meson, you can install the pregenerated manual pages with (as the root user):

```bash
for file in $(echo ../man/*.[1578]); do
    section=${file##*.} &&
    install -vdm 755 /usr/share/man/man$section
    install -vm 644 $file /usr/share/man/man$section/
done
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have not used -D docs=true, the pregenerated HTML documentation can also be installed with (as the root user):

```bash
cp -Rv ../docs/{api,libnm} /usr/share/doc/NetworkManager-1.58.1
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For NetworkManager to work, at least a minimal configuration file must be present. Such a file is not installed with make install. Issue the following command as the root user to create a minimal NetworkManager.conf file:

```bash
cat >> /etc/NetworkManager/NetworkManager.conf << "EOF"
[main]
plugins=keyfile
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To allow polkit to manage authorizations, add the following configuration file:

```bash
cat > /etc/NetworkManager/conf.d/polkit.conf << "EOF"
[main]
auth-polkit=true
EOF
```

**[BUILDER]** — *(Optional — skip if unsure)* To prevent NetworkManager from updating the /etc/resolv.conf file, add the following configuration file:

```bash
cat > /etc/NetworkManager/conf.d/no-dns-update.conf << "EOF"
[main]
dns=none
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To allow regular users to configure network connections, you should add them to the netdev group, and create a polkit rule that grants access. Run the following commands as the root user:

```bash
groupadd -fg 86 netdev &&
/usr/sbin/usermod -a -G netdev <username>

cat > /usr/share/polkit-1/rules.d/org.freedesktop.NetworkManager.rules << "EOF"
polkit.addRule(function(action, subject) {
    if (action.id.indexOf("org.freedesktop.NetworkManager.") == 0 && subject.isInGroup("netdev")) {
        return polkit.Result.YES;
    }
});
EOF
```

> **Side note (BLFS):** If using Network Manager to manage an interface, any previous configuration for that interface should be removed, and the interface brought down prior to starting Network Manager.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the NetworkManager daemon at boot, enable the previously installed systemd unit by running the following command as the root user:

```bash
systemctl enable NetworkManager
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Starting in version 1.11.2 of NetworkManager, a systemd unit named NetworkManager-wait-online.service is enabled, which is used to prevent services that require network connectivity from starting until NetworkManager establishes a connection. To disable…

```bash
systemctl disable NetworkManager-wait-online
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf NetworkManager-1.58.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libnl-3.12.0

*BLFS 13.1 · ID `libnl` · Stage D* · *Build time:* 0.2 SBU (with API documentation) · *Disk space:* 32 MB (with API documentation)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/thom311/libnl/releases/download/libnl3_12_0/libnl-3.12.0.tar.gz
```

MD5 sum of `libnl-3.12.0.tar.gz`: `f9112ca215807fe65eecd583d8f180cc` (check with `md5sum libnl-3.12.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libnl-3.12.0.tar.gz
cd "$(tar -tf libnl-3.12.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libnl by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --disable-static  &&
make
```

> **Side note (BLFS):** If the make command was executed with multiple parallel jobs enabled, it might disrupt the terminal mode and cause some amusing visual effects. In the worst case, this issue may cause keyboard inputs not displayed on the screen at all (but you can still run any command if you can type it correctly). Run the reset command to fix such an issue.

*Kernel settings — for reference only, not commands. The generic kernel (Part 4) already includes them.* If you wish to run the tests, check that the following options are enabled in the kernel configuration and recompile the kernel if necessary. Some of them may not be strictly needed, but they should support a complete test coverage.

```text
General setup --->
  -*- Namespaces support --->                                       [NAMESPACES]
    [*] User namespace                                                 [USER_NS]
    [*] Network namespace                                               [NET_NS]

[*] Networking support --->                                                [NET]
  Networking options --->
    [*]   TCP/IP networking                                               [INET]
    [*]     IP: advanced router                             [IP_ADVANCED_ROUTER]
    [*]       IP: policy routing                            [IP_MULTIPLE_TABLES]
    <*/M>   IP: tunneling                                             [NET_IPIP]
    <*/M>   IP: GRE demultiplexer                              [NET_IPGRE_DEMUX]
    <*/M>   IP: GRE tunnels over IP                                  [NET_IPGRE]
    <*/M>   Virtual (secure) IP: tunneling                           [NET_IPVTI]
    <*>     The IPv6 protocol --->                                        [IPV6]
      <*/M>   IPv6: IPv6-in-IPv4 tunnel (SIT driver)                  [IPV6_SIT]
      <*/M>   IPv6: IP-in-IPv6 tunnel (RFC2473)                    [IPV6_TUNNEL]
      [*]     IPv6: Multiple Routing Tables               [IPV6_MULTIPLE_TABLES]
    [*]   Network packet filtering framework (Netfilter) --->        [NETFILTER]
      Core Netfilter Configuration --->
        <*/M> Netfilter nf_tables support                            [NF_TABLES]
        [*]     Netfilter nf_tables netdev tables support     [NF_TABLES_NETDEV]
        {*/M}   Netfilter packet duplication support             [NF_DUP_NETDEV]
        <*/M>   Netfilter nf_tables netdev packet forwarding support
                                                           ...  [NFT_FWD_NETDEV]
    <*/M> 802.1d Ethernet Bridging                                      [BRIDGE]
    <*/M> 802.1Q/802.1ad VLAN Support                               [VLAN_8021Q]
    -*-   L3 Master device support                           [NET_L3_MASTER_DEV]

Device Drivers --->
  [*] Network device support --->                                   [NETDEVICES]
    [*]   Network core driver support                                 [NET_CORE]
    <*/M>   Bonding driver support                                     [BONDING]
    <*/M>   Dummy net driver support                                     [DUMMY]
    <*/M>   Intermediate Functional Block support                          [IFB]
    <*/M>   MAC-VLAN support                                           [MACVLAN]
    <*/M>     MAC-VLAN based tap driver                                [MACVTAP]
    <*/M>   IP-VLAN support                                             [IPVLAN]
    <*/M>   Virtual eXtensible Local Area Network (VXLAN)                [VXLAN]
    <*/M>   IEEE 802.1AE MAC-level encryption (MACsec)                  [MACSEC]
    <*/M>   Virtual ethernet pair device                                  [VETH]
    <*/M>   Virtual Routing and Forwarding (Lite)                      [NET_VRF]
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you wish to install the API documentation, as the root user:

```bash
mkdir -vp /usr/share/doc/libnl-3.12.0 &&
tar -xf ../libnl-doc-3.12.0.tar.gz --strip-components=1 --no-same-owner \
    -C  /usr/share/doc/libnl-3.12.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libnl-3.12.0.tar.gz | head -1 | cut -d/ -f1)"
```


### wpa_supplicant-2.12

*BLFS 13.1 · ID `wpa_supplicant` · Stage D* · *Build time:* 0.3 SBU · *Disk space:* 46 MB

**Recommended (included):** `libnl`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://w1.fi/releases/wpa_supplicant-2.12.tar.gz
```

MD5 sum of `wpa_supplicant-2.12.tar.gz`: `3f1af56655ebca941d2035358331bbc9` (check with `md5sum wpa_supplicant-2.12.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf wpa_supplicant-2.12.tar.gz
cd "$(tar -tf wpa_supplicant-2.12.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node change.** Don't enable `wpa_supplicant@wlan0`. NetworkManager (Stage D) manages Wi-Fi and starts wpa_supplicant when needed. If you enabled it already: `systemctl disable wpa_supplicant@wlan0.service` in TACHYON CHROOT.

**Build and install:**

**[BUILDER]** — First you will need to create an initial configuration file for the build process. You can read wpa_supplicant/README and wpa_supplicant/defconfig for the explanation of the following options as well as other options that can be used. Create a build…

```bash
cat > wpa_supplicant/.config << "EOF"
CONFIG_BACKEND=file
CONFIG_CTRL_IFACE=y
CONFIG_DEBUG_FILE=y
CONFIG_DEBUG_SYSLOG=y
CONFIG_DEBUG_SYSLOG_FACILITY=LOG_DAEMON
CONFIG_DRIVER_NL80211=y
CONFIG_DRIVER_WEXT=y
CONFIG_DRIVER_WIRED=y
CONFIG_EAP_GTC=y
CONFIG_EAP_LEAP=y
CONFIG_EAP_MD5=y
CONFIG_EAP_MSCHAPV2=y
CONFIG_EAP_OTP=y
CONFIG_EAP_PEAP=y
CONFIG_EAP_TLS=y
CONFIG_EAP_TTLS=y
CONFIG_IEEE8021X_EAPOL=y
CONFIG_IPV6=y
CONFIG_LIBNL32=y
CONFIG_PEERKEY=y
CONFIG_PKCS12=y
CONFIG_READLINE=y
CONFIG_SMARTCARD=y
CONFIG_WPS=y
CFLAGS += -I/usr/include/libnl3
EOF
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to use WPA Supplicant with NetworkManager-1.58.1, WPA Supplicant build configuration file by running the following command:

```bash
cat >> wpa_supplicant/.config << "EOF"
CONFIG_CTRL_IFACE_DBUS=y
CONFIG_CTRL_IFACE_DBUS_NEW=y
CONFIG_CTRL_IFACE_DBUS_INTRO=y
EOF
```

**[BUILDER]** — Install WPA Supplicant by running the following commands:

```bash
cd wpa_supplicant &&
make BINDIR=/usr/sbin LIBDIR=/usr/lib
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
install -v -m755 wpa_{cli,passphrase,supplicant} /usr/sbin/ &&
install -v -m644 doc/docbook/wpa_supplicant.conf.5 /usr/share/man/man5/ &&
install -v -m644 doc/docbook/wpa_{cli,passphrase,supplicant}.8 /usr/share/man/man8/
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the systemd support files by running the following command as the root user:

```bash
install -v -m644 systemd/*.service /usr/lib/systemd/system/
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have built WPA Supplicant with D-Bus support, you will need to install D-Bus configuration files. Install them by running the following commands as the root user:

```bash
install -v -m644 dbus/fi.w1.wpa_supplicant1.service \
                 /usr/share/dbus-1/system-services/ &&
install -v -d -m755 /etc/dbus-1/system.d &&
install -v -m644 dbus/dbus-wpa_supplicant.conf \
                 /etc/dbus-1/system.d/wpa_supplicant.conf
```

> **Side note (BLFS):** You will need to restart the system D-Bus daemon before you can use the WPA Supplicant D-Bus interface.

**Configure:**

> **Warning (BLFS):** If you are using WPA Supplicant with NetworkManager-1.58.1 (or anything communicating with WPA Supplicant via D-Bus), this section should be skipped. Running a D-Bus connected WPA Supplicant instance and another WPA supplicant instance configured following this section simultaneously can cause subtle issues.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To connect to an access point that uses a password, you need to put the pre-shared key in /etc/wpa_supplicant/wpa_supplicant-wifi0.conf. SSID is the string that the access point/router transmits to identify itself. Run the following command as the root user:

```bash
install -v -dm755 /etc/wpa_supplicant &&
wpa_passphrase SSID | sed '/^\t#/d' > /etc/wpa_supplicant/wpa_supplicant-wifi0.conf
```

*Example only — don't run:* If you want to connect to an access point that isn't password protected, put an entry like this in /etc/wpa_supplicant/wpa_supplicant-wifi0.conf. Replace "Some-SSID" with the SSID of the access point/router.

```text
network={
  ssid="Some-SSID"
  key_mgmt=NONE
}
```

*Example only — don't run:* Connecting to a new access point that is not in the configuration file can be accomplished manually via the command line, but it must be done via a privileged user. To do that, add the following to the configuration file:

```text
ctrl_interface=DIR=/run/wpa_supplicant GROUP=<privileged group>
update_config=1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — You can connect to the wireless access point by running the following command as the root user:

```bash
# systemctl start wpa_supplicant@wlan0
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To connect to the wireless access point at boot, simply enable the appropriate wpa_supplicant service by running the following command as the root user:

```bash
# Tachyon Node: don't enable this. NetworkManager starts wpa_supplicant itself;
# an enabled per-interface unit makes every boot wait 90 s for wlan0.
# systemctl enable wpa_supplicant@wlan0
```

> **Side note (BLFS):** Ensure that the systemd-networkd service is enabled so that the system can reach the internet.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf wpa_supplicant-2.12.tar.gz | head -1 | cut -d/ -f1)"
```


### iw-6.17

*BLFS 13.1 · ID `iw` · Stage D* · *Build time:* less than 0.1 SBU · *Disk space:* 4.0 MB

**Requires:** `libnl`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.kernel.org/pub/software/network/iw/iw-6.17.tar.xz
```

MD5 sum of `iw-6.17.tar.xz`: `7323e43843f30068ffb6079e15e8e11a` (check with `md5sum iw-6.17.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf iw-6.17.tar.xz
cd "$(tar -tf iw-6.17.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — To install iw, use the following commands:

```bash
sed -i "/INSTALL.*gz/s/.gz//" Makefile &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf iw-6.17.tar.xz | head -1 | cut -d/ -f1)"
```



### Switch from systemd-networkd to NetworkManager

The base uses systemd-networkd. The desktop uses **NetworkManager**, which handles Wi-Fi and has the panel applet. In the chroot, as root (these only change what starts at boot):

**[TACHYON CHROOT]**

```bash
systemctl disable systemd-networkd.service systemd-networkd-wait-online.service
systemctl enable NetworkManager.service
systemctl enable bluetooth.service
```

You'll check networking at the next boot test (`nmcli general status`, `nmcli device`).

> **Checkpoint:** Take snapshot **`D-networking`**.

**[OPENSUSE ROOT]** — snapshot `D-networking`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-D-networking.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-D-networking.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 8 — Stage E: The Desktop (Xfce and LightDM)

The Xfce desktop, the LightDM login screen, file management (Thunar), disks and removable media (UDisks, GVfs), power management, notifications, and the network applet. Part 9 turns it into the **Tachyon Desktop**.

> **Side note:** This stage also builds GTK 3 and GTK 4, which the Wi-Fi applet needs. It's the longest stage by package count, but most packages are small.

**139 packages, in build order:** at-spi2-core-2.60.6, Little CMS-2.19.1, libaom-3.14.1, libde265-1.1.1, x265-4.2, libheif-1.23.1, brotli-1.2.0, giflib-6.1.3, highway-1.4.0, libjxl-0.12.0, cargo-c-0.10.24, librsvg-2.62.3, libseccomp-2.6.1, glycin-2.1.5, gdk-pixbuf-2.44.7, libxkbcommon-1.13.2, GTK-3.24.52, startup-notification-0.12, libxfce4util-4.20.1, Xfconf-4.20.0, libxfce4ui-4.20.2, Exo-4.20.0, lxml-6.1.1, itstool-2.0.7, Pathspec-1.1.1, vcs_versioning-2.2.4, Setuptools_scm-10.1.2, Pluggy-1.6.0, Poetry-core-2.4.1, Tomlkit-0.15.1, Trove-Classifiers-2026.6.1.19, Hatchling-1.32.0, Pygments-2.20.0, GTK-Doc-1.36.1, Intltool-0.51.0, libgpg-error-1.61, libgcrypt-1.12.2, libxklavier-5.4, lightdm-1.33.1, desktop-file-utils-0.28, libwnck-43.3, libdisplay-info-0.4.0, xfce4-dev-tools-4.20.0, libxfce4windowing-4.20.7, json-c-0.19, AccountsService-26.27.3, polkit-gnome-0.105, XScreenSaver-6.15, xfce4-session-4.20.4, Garcon-4.20.0, xfce4-panel-4.20.8, libnotify-0.8.8, thunar-4.20.9, thunar-volman-4.20.0, tumbler-4.20.2, xfce4-appfinder-4.20.0, UPower-1.91.3, xfce4-power-manager-4.20.1, libcanberra-0.30, xfce4-settings-4.20.5, Xfdesktop-4.20.2, Xfwm4-4.20.0, fast_float-8.2.10, fmt-12.2.0, Nettle-4.0, GnuTLS-3.8.13, glslc from shaderc-2026.3, Graphene-1.10.8, libdvdread-7.1.1, libdvdnav-7.0.0, SoundTouch-2.4.1, SVT-AV1-4.2.0, gst-plugins-bad-1.28.6, GTK-4.22.4, simdutf-9.0.0, VTE-0.84.1, xfce4-terminal-1.2.0, Aspell-0.60.8.2, enchant-2.8.19, gspell-1.14.4, gtksourceview4-4.8.4, mousepad-0.7.0, libexif-0.6.26, ristretto-0.14.0, xfce4-notifyd-0.9.7, keybinder-3.0-0.3.2, xfce4-pulseaudio-plugin-0.5.1, xarchiver-0.5.4.27, libassuan-3.0.2, libksba-1.8.0, npth-1.8, lmdb-1.0.1, Cyrus SASL-2.1.28, OpenLDAP-2.7.0, pinentry-1.3.3, GnuPG-2.5.21, libsecret-0.21.7, Gcr-4.4.0.1, libcdio-2.1.0, gsettings-desktop-schemas-50.1, glib-networking-2.80.1, libsoup-3.6.6, cryptsetup-2.8.7, keyutils-1.6.3, libatasmart-0.19, libbytesize-2.12, libnvme-1.16.2, libblockdev-3.5.0, UDisks-2.11.2, Gvfs-1.60.2, Lynx-2.9.3, xmlto-0.0.29, xdg-utils-1.2.1, Xdg-user-dirs-0.20, adwaita-icon-theme-50.0, gnome-themes-extra-3.28, TTF and OTF fonts, libmbim-1.34.0, libqmi-1.38.0, ModemManager-1.24.2, Gcr-3.41.2, libnma-1.10.6, network-manager-applet-1.34.0, Bubblewrap-0.11.2, Fuse-3.18.2, hicolor-icon-theme-0.18, XML::Simple-2.25, icon-naming-utils-0.8.90, gnome-icon-theme-3.12.0, gnome-keyring-50.0, LAME-3.100, libvpx-1.16.0, mpg123-1.33.7, gst-plugins-good-1.28.6, json-glib-1.10.8, lxde-icon-theme-0.5.1, sound-theme-freedesktop-0.8, xdg-desktop-portal-1.22.1, xdg-desktop-portal-gtk-1.15.3.

### at-spi2-core-2.60.6

*BLFS 13.1 · ID `at-spi2-core` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 22 MB (with tests)

**Requires:** `glib2`, `xorg7-lib`  
**Needed at runtime:** `gsettings-desktop-schemas`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/at-spi2-core/2.60/at-spi2-core-2.60.6.tar.xz
```

MD5 sum of `at-spi2-core-2.60.6.tar.xz`: `1082626c9a82694b7900f8283b20dfac` (check with `md5sum at-spi2-core-2.60.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf at-spi2-core-2.60.6.tar.xz
cd "$(tar -tf at-spi2-core-2.60.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install At-Spi2 Core by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                  \
      --prefix=/usr             \
      --buildtype=release       \
      -D gtk2_atk_adaptor=false &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf at-spi2-core-2.60.6.tar.xz | head -1 | cut -d/ -f1)"
```


### Little CMS-2.19.1

*BLFS 13.1 · ID `lcms2` · Stage E* · *Build time:* 0.2 SBU (with the tests) · *Disk space:* 17 MB (with the tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/mm2/Little-CMS/releases/download/lcms2.19.1/lcms2-2.19.1.tar.gz
```

MD5 sum of `lcms2-2.19.1.tar.gz`: `541978f73749499e9e0277bfe5a3c868` (check with `md5sum lcms2-2.19.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lcms2-2.19.1.tar.gz
cd "$(tar -tf lcms2-2.19.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Little CMS2 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lcms2-2.19.1.tar.gz | head -1 | cut -d/ -f1)"
```


### libaom-3.14.1

*BLFS 13.1 · ID `libaom` · Stage E* · *Build time:* 0.8 SBU (with parallelism=4) · *Disk space:* 124 MB

**Recommended (included):** `yasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://storage.googleapis.com/aom-releases/libaom-3.14.1.tar.gz
```

MD5 sum of `libaom-3.14.1.tar.gz`: `4a689bbc27ec095d253ed8d241077ad5` (check with `md5sum libaom-3.14.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libaom-3.14.1.tar.gz
cd "$(tar -tf libaom-3.14.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Prevent installing static versions of the libraries:

```bash
sed -i 's/aom aom_static/aom/' cmake/aom_install.cmake
```

**[BUILDER]** — Install libaom by running the following commands:

```bash
mkdir aom-build &&
cd    aom-build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D BUILD_SHARED_LIBS=1       \
      -D ENABLE_DOCS=no            \
      -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libaom-3.14.1.tar.gz | head -1 | cut -d/ -f1)"
```


### libde265-1.1.1

*BLFS 13.1 · ID `libde265` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 7.8 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/strukturag/libde265/releases/download/v1.1.1/libde265-1.1.1.tar.gz
```

MD5 sum of `libde265-1.1.1.tar.gz`: `e9a8ccb8185b5191e712b8a5fa1d1bfc` (check with `md5sum libde265-1.1.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libde265-1.1.1.tar.gz
cd "$(tar -tf libde265-1.1.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libde265 by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libde265-1.1.1.tar.gz | head -1 | cut -d/ -f1)"
```


### x265-4.2

*BLFS 13.1 · ID `x265` · Stage E* · *Build time:* 0.4 SBU (using parallelism=4) · *Disk space:* 49 MB

**Requires:** `cmake`  
**Recommended (included):** `nasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://bitbucket.org/multicoreware/x265_git/downloads/x265_4.2.tar.gz
```

MD5 sum of `x265_4.2.tar.gz`: `0a7edcf495aba9f320047d61647d610b` (check with `md5sum x265_4.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf x265_4.2.tar.gz
cd "$(tar -tf x265_4.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix building this package for 32-bit platforms:

```bash
sed -i 's/FORMAT_ELF/UNIX64 \&\& FORMAT_ELF/' source/common/x86/cpu-a.asm
```

**[BUILDER]** — Install x265 by running the following commands:

```bash
mkdir bld &&
cd    bld &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D GIT_ARCHETYPE=1           \
      -W no-author                 \
      ../source                    &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install the package, first remove any old library versions. After installation, remove a static library. As the root user:

```bash
make install &&
rm -vf /usr/lib/libx265.a
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf x265_4.2.tar.gz | head -1 | cut -d/ -f1)"
```


### libheif-1.23.1

*BLFS 13.1 · ID `libheif` · Stage E* · *Build time:* 0.6 SBU (with tests, parallelism=4) · *Disk space:* 49 MB (with tests)

**Recommended (included):** `libaom`, `libde265`, `x265`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/strukturag/libheif/releases/download/v1.23.1/libheif-1.23.1.tar.gz
```

MD5 sum of `libheif-1.23.1.tar.gz`: `26fd31d0591ab927ef1a638de64cb2da` (check with `md5sum libheif-1.23.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libheif-1.23.1.tar.gz
cd "$(tar -tf libheif-1.23.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libheif by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D WITH_GDK_PIXBUF=OFF       \
      -D WITH_OpenH264_DECODER=OFF \
      -G Ninja ..                  &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libheif-1.23.1.tar.gz | head -1 | cut -d/ -f1)"
```


### brotli-1.2.0

*BLFS 13.1 · ID `brotli` · Stage E* · *Build time:* 0.3 SBU (with python3 bindings; parallelism=4) · *Disk space:* 33 MB (with python3 bindings)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/google/brotli/archive/v1.2.0/brotli-1.2.0.tar.gz
```

MD5 sum of `brotli-1.2.0.tar.gz`: `8fbfae9a5ecbc278ae7f761ecb6d1285` (check with `md5sum brotli-1.2.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf brotli-1.2.0.tar.gz
cd "$(tar -tf brotli-1.2.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install brotli by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -G Ninja .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — *(Optional — skip if unsure)* If desired, build the Python3 bindings:

```bash
cd .. &&

sed -e '/libraries +=/s/=.*/= [required_system_library[3:]]/' \
    -e '/package_configuration/d'                             \
    -e '/pkgconfig/d'                                         \
    -i setup.py                                               &&

USE_SYSTEM_BROTLI=1 \
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the Python3 bindings as the root user:

```bash
pip3 install --no-index --find-links dist --no-user Brotli
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf brotli-1.2.0.tar.gz | head -1 | cut -d/ -f1)"
```


### giflib-6.1.3

*BLFS 13.1 · ID `giflib` · Stage E* · *Build time:* less than 0.1 SBU (with documentation) · *Disk space:* 4.2 MB (with documentation)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://sourceforge.net/projects/giflib/files/giflib-6.1.3.tar.gz
```

MD5 sum of `giflib-6.1.3.tar.gz`: `a70e90ff780e9ebee9cb84b82bbd46a7` (check with `md5sum giflib-6.1.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf giflib-6.1.3.tar.gz
cd "$(tar -tf giflib-6.1.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install giflib by running the following commands:

```bash
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make PREFIX=/usr \
     DOCDIR=/usr/share/doc/giflib-6.1.3 install &&

rm -fv /usr/lib/libgif.a
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf giflib-6.1.3.tar.gz | head -1 | cut -d/ -f1)"
```


### highway-1.4.0

*BLFS 13.1 · ID `highway` · Stage E* · *Build time:* 0.6 SBU (with parallelism=4) · *Disk space:* 41 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/google/highway/archive/1.4.0/highway-1.4.0.tar.gz
```

MD5 sum of `highway-1.4.0.tar.gz`: `9d335797777e17f827c7980b8313a34b` (check with `md5sum highway-1.4.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf highway-1.4.0.tar.gz
cd "$(tar -tf highway-1.4.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install highway by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D BUILD_TESTING=OFF         \
      -D BUILD_SHARED_LIBS=ON      \
      -G Ninja ..                  &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf highway-1.4.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libjxl-0.12.0

*BLFS 13.1 · ID `libjxl` · Stage E* · *Build time:* 1.0 SBU (with parallelism=4) · *Disk space:* 67 MB

**Requires:** `brotli`, `cmake`, `giflib`, `highway`, `lcms2`, `libjpeg`, `libpng`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libjxl/libjxl/archive/v0.12.0/libjxl-0.12.0.tar.gz
```

MD5 sum of `libjxl-0.12.0.tar.gz`: `a0fd3ac7b474525dadb99bbcb5d814f9` (check with `md5sum libjxl-0.12.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libjxl-0.12.0.tar.gz
cd "$(tar -tf libjxl-0.12.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libjxl by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr             \
      -D CMAKE_BUILD_TYPE=Release              \
      -D BUILD_TESTING=OFF                     \
      -D BUILD_SHARED_LIBS=ON                  \
      -D JPEGXL_ENABLE_SKCMS=OFF               \
      -D JPEGXL_ENABLE_SJPEG=OFF               \
      -D JPEGXL_ENABLE_PLUGINS=OFF             \
      -D JPEGXL_INSTALL_JARDIR=/usr/share/java \
      -G Ninja ..                              &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libjxl-0.12.0.tar.gz | head -1 | cut -d/ -f1)"
```


### cargo-c-0.10.24

*BLFS 13.1 · ID `cargo-c` · Stage E* · *Build time:* 0.7 SBU (add 5.2 SBU for tests) · *Disk space:* 1.4 GB (with tests)

**Requires:** `rust`  
**Recommended (included):** `libssh2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/lu-zero/cargo-c/archive/v0.10.24/cargo-c-0.10.24.tar.gz
```

MD5 sum of `cargo-c-0.10.24.tar.gz`: `b6247bf8f5eac962f001ee8a37f1c25f` (check with `md5sum cargo-c-0.10.24.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cargo-c-0.10.24.tar.gz
cd "$(tar -tf cargo-c-0.10.24.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, download a file to ensure that cargo uses the dependency versions specified by the upstream developers when this cargo-c version (0.10.24) was released. Without this, the latest versions of the dependencies would be used and they might cause breakages:

```bash
curl -fLO https://github.com/lu-zero/cargo-c/releases/download/v0.10.24/Cargo.lock
```

> **Side note (BLFS):** Normally we would put such a download into an Additional Downloads section. But in this case we cannot tell the package name and version from the file name Cargo.lock, so it's better not to put the ambiguously-named file outside the cargo-c-0.10.24 directory. We use curl here because the cURL-8.21.0 package should have been installed as a required dependency of Rustc-1.97.1. The md5sum of the file should be fd58412b6d608a57a7d9a7bf384dca03.

**[BUILDER]** — Install cargo-c by running the following commands:

```bash
export LIBSSH2_SYS_USE_PKG_CONFIG=1    &&
export LIBSQLITE3_SYS_USE_PKG_CONFIG=1 &&

cargo build --release
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
install -vm755 target/release/cargo-{capi,cbuild,cinstall,ctest} /usr/bin/
```

**[BUILDER]** — Finally, unset the exported environment variables:

```bash
unset LIB{SSH2,SQLITE3}_SYS_USE_PKG_CONFIG
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cargo-c-0.10.24.tar.gz | head -1 | cut -d/ -f1)"
```


### librsvg-2.62.3

*BLFS 13.1 · ID `librsvg` · Stage E* · *Build time:* 0.6 SBU (add 0.3 SBU for tests; both using parallelism=4) · *Disk space:* 2.0 GB (with tests; 18 MB installed)

**Requires:** `cairo`, `cargo-c`, `pango`  
**Recommended (included):** `gdk-pixbuf`, `glib2`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/librsvg/2.62/librsvg-2.62.3.tar.xz
```

MD5 sum of `librsvg-2.62.3.tar.xz`: `bf6d56ffe4cfa5426cf1a67bcabdf5ce` (check with `md5sum librsvg-2.62.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf librsvg-2.62.3.tar.xz
cd "$(tar -tf librsvg-2.62.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* First, fix the installation path of the API documentation:

```bash
sed -e "/OUTDIR/s|,| / 'librsvg-2.62.3', '--no-namespace-dir',|" \
    -e '/output/s|Rsvg-2.0|librsvg-2.62.3|'                      \
    -i doc/meson.build
```

**[BUILDER]** — Install librsvg by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the results, issue:

```bash
meson test -v
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf librsvg-2.62.3.tar.xz | head -1 | cut -d/ -f1)"
```


### libseccomp-2.6.1

*BLFS 13.1 · ID `libseccomp` · Stage E* · *Build time:* less than 0.1 SBU (additional 1.7 SBU for tests) · *Disk space:* 13 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/seccomp/libseccomp/releases/download/v2.6.1/libseccomp-2.6.1.tar.gz
```

MD5 sum of `libseccomp-2.6.1.tar.gz`: `33a3a5d4c526a739515ff4dc53cdc192` (check with `md5sum libseccomp-2.6.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libseccomp-2.6.1.tar.gz
cd "$(tar -tf libseccomp-2.6.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libseccomp by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libseccomp-2.6.1.tar.gz | head -1 | cut -d/ -f1)"
```


### glycin-2.1.5

*BLFS 13.1 · ID `glycin` · Stage E* · *Build time:* 3.3 SBU (with documentation, add 2.5 SBU for tests) · *Disk space:* 1.4 GB (with documentation, add 1 GB for tests)

**Requires:** `fontconfig`, `glib2`, `lcms2`, `libseccomp`, `rust`  
**Recommended (included):** `libheif`, `libjxl`, `librsvg`, `vala`  
**Needed at runtime:** `bubblewrap`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/glycin/2.1/glycin-2.1.5.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/glycin-2.1.5-xorg_prefix-1.patch
```

MD5 sum of `glycin-2.1.5.tar.xz`: `d9224a846ad1ed964d07e1ebb48d4458` (check with `md5sum glycin-2.1.5.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glycin-2.1.5.tar.xz
cd "$(tar -tf glycin-2.1.5.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node: build glycin in two passes.** Its SVG loader needs gdk-pixbuf, which comes next and itself uses glycin. **Pass 1 (here):** add `-D loaders=glycin-heif,glycin-image-rs,glycin-jxl` to the `meson setup` line (check the option name with `grep -n "option(" ../meson_options.txt ../meson.options 2>/dev/null`; in glycin 2.1 `glycin-loaders` is only an on/off switch). Install, and **keep the folder**. **Pass 2** comes right after gdk-pixbuf. Without pass 2, every SVG icon fails and the LightDM login screen crashes ("Unsupported image format").

**Build and install:**

**[BUILDER]** — If installing Xorg into /opt, download the needed Rust crates now and apply a patch to allow accessing $XORG_PREFIX/lib from the sandbox (note that the patch requires XORG_PREFIX to be set properly for both the current user and for root following xorg-env…

```bash
cargo vendor &&
patch -Np1 -i ../glycin-2.1.5-xorg_prefix-1.patch
```

**[BUILDER]** — Fix a build error when a system libglycin is not yet installed:

```bash
sed -e "s/get_option('libglycin-gtk4')/(& or get_option('glycin-thumbnailer'))/" \
    -i meson.build
```

**[BUILDER]** — Install glycin by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr           \
            --buildtype=release     \
            -D libglycin-gtk4=false \
            -D tests=false ..       &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have installed Gi-DocGen-2026.1, you can build the documentation by issuing:

```bash
sed "/install_dir:.*doc/s|,$| / 'glycin-' + meson.project_version()&|" \
    -i ../libglycin/meson.build &&

meson configure -D capi_docs=true &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glycin-2.1.5.tar.xz | head -1 | cut -d/ -f1)"
```


### gdk-pixbuf-2.44.7

*BLFS 13.1 · ID `gdk-pixbuf` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 68 MB (with tests)

**Requires:** `glib2`, `shared-mime-info`  
**Recommended (included):** `docutils`, `glycin`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gdk-pixbuf/2.44/gdk-pixbuf-2.44.7.tar.xz
```

MD5 sum of `gdk-pixbuf-2.44.7.tar.xz`: `2a12da2133476b7b36fbfcadd7133315` (check with `md5sum gdk-pixbuf-2.44.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gdk-pixbuf-2.44.7.tar.xz
cd "$(tar -tf gdk-pixbuf-2.44.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node checkpoint.** gdk-pixbuf must be built **after glycin pass 1 is installed**: its PNG/JPEG/GIF/TIFF loaders are switched off and glycin does all image loading. After `ninja install`, `ldd /usr/lib/libgdk_pixbuf-2.0.so.0 | grep glycin` must show `libglycin-2.so.0`. If it doesn't, gdk-pixbuf can't read any image: rebuild it.

**Build and install:**

**[BUILDER]** — Install Gdk Pixbuf by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                \
      --prefix=/usr           \
      --buildtype=release     \
      -D png=disabled         \
      -D gif=disabled         \
      -D jpeg=disabled        \
      -D tiff=disabled        \
      -D thumbnailer=disabled \
      --wrap-mode=nofallback  \
      $(pkgconf glycin-2 || echo -D glycin=disabled) &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "/docs_dir =/s@\$@ / 'gdk-pixbuf-2.44.7'@" -i ../docs/meson.build &&
meson configure -D gtk_doc=true                                        &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** If you installed the package on to your system using a DESTDIR method, an important file was not installed and should be copied and/or generated. Generate it using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package on to your system using a DESTDIR method, an important file was not installed and should be copied and/or generated. Generate it using the following command as the root user:

```bash
gdk-pixbuf-query-loaders --update-cache
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gdk-pixbuf-2.44.7.tar.xz | head -1 | cut -d/ -f1)"
```

### glycin — second pass (Tachyon Node)

*Required.* Now that gdk-pixbuf is installed, rebuild glycin **with all four loaders**, so SVG images and icons work. Without this pass the LightDM login screen crashes, and the Tachyon icon theme (which is all SVG) shows nothing.

**[BUILDER]** — glycin's folder from pass 1 (unpack it again if it was removed):

```bash
cd ~/src
ls -d glycin-2.1.5 2>/dev/null || tar -xf glycin-2.1.5.tar.xz
cd glycin-2.1.5
rm -rf build
mkdir build &&
cd    build &&
meson setup --prefix=/usr           \
            --buildtype=release     \
            -D libglycin-gtk4=false \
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


### libxkbcommon-1.13.2

*BLFS 13.1 · ID `libxkbcommon` · Stage E* · *Build time:* 0.4 SBU (with tests) · *Disk space:* 45 MB (with tests)

**Recommended (included):** `libxcb`, `wayland`, `wayland-protocols`  
**Needed at runtime:** `xkeyboard-config`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/lfs-book/libxkbcommon/archive/v1.13.2/libxkbcommon-1.13.2.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/libxkbcommon-1.13.2-upstream_fix-1.patch
```

MD5 sum of `libxkbcommon-1.13.2.tar.gz`: `07f838f575d62c267cfc53eaf5ee739b` (check with `md5sum libxkbcommon-1.13.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxkbcommon-1.13.2.tar.gz
cd "$(tar -tf libxkbcommon-1.13.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Fix an issue introduced in libxkbcommon-1.13.2:

```bash
patch -Np1 -i ../libxkbcommon-1.13.2-upstream_fix-1.patch
```

**[BUILDER]** — Install libxkbcommon by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..             \
      --prefix=/usr        \
      --buildtype=release  \
      -D enable-docs=false &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxkbcommon-1.13.2.tar.gz | head -1 | cut -d/ -f1)"
```


### GTK-3.24.52

*BLFS 13.1 · ID `gtk3` · Stage E* · *Build time:* 0.6 SBU (using parallelism=4; add 2.4 SBU for tests) · *Disk space:* 302 MB (with tests)

**Requires:** `at-spi2-core`, `gdk-pixbuf`, `libepoxy`, `pango`  
**Recommended (included):** `iso-codes`, `libxkbcommon`, `wayland`, `wayland-protocols`, `glib2`  
**Needed at runtime:** `adwaita-icon-theme`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gtk/3.24/gtk-3.24.52.tar.xz
```

MD5 sum of `gtk-3.24.52.tar.xz`: `4dfad1e56bf8ad25dfab58add17e7146` (check with `md5sum gtk-3.24.52.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gtk-3.24.52.tar.xz
cd "$(tar -tf gtk-3.24.52.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GTK3 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D man=true         \
      -D broadway_backend=true &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** If you installed the package on to your system using a DESTDIR method, an important file was not installed and must be copied and/or generated. Generate it using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package on to your system using a DESTDIR method, an important file was not installed and must be copied and/or generated. Generate it using the following command as the root user:

```bash
gtk-query-immodules-3.0 --update-cache
```

> **Side note (BLFS):** If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

```bash
glib-compile-schemas /usr/share/glib-2.0/schemas
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — GTK3 themes change the way a GTK3 application looks. An icon theme can be used to change the icons that appear on the application's toolbar. If you have installed a GTK3 theme (e.g. the Adwaita theme built in GTK3), an icon theme (such as…

```bash
mkdir -vp ~/.config/gtk-3.0
cat > ~/.config/gtk-3.0/settings.ini << "EOF"
[Settings]
gtk-theme-name = Adwaita
gtk-icon-theme-name = oxygen
gtk-font-name = DejaVu Sans 12
gtk-cursor-theme-size = 18
gtk-toolbar-style = GTK_TOOLBAR_BOTH_HORIZ
gtk-xft-antialias = 1
gtk-xft-hinting = 1
gtk-xft-hintstyle = hintslight
gtk-xft-rgba = rgb
gtk-cursor-theme-name = Adwaita
EOF
```

**[BUILDER]** — As part of GTK-3.0's redesign, the scroll bar buttons are no longer visible on the scrollbar in many applications. If this functionality is desired, modify the gtk.css file and restore them using the following command:

```bash
cat > ~/.config/gtk-3.0/gtk.css << "EOF"
*  {
   -GtkScrollbar-has-backward-stepper: 1;
   -GtkScrollbar-has-forward-stepper: 1;
}
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gtk-3.24.52.tar.xz | head -1 | cut -d/ -f1)"
```


### startup-notification-0.12

*BLFS 13.1 · ID `startup-notification` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 4 MB

**Requires:** `xorg7-lib`, `xcb-util`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.freedesktop.org/software/startup-notification/releases/startup-notification-0.12.tar.gz
```

MD5 sum of `startup-notification-0.12.tar.gz`: `2cd77326d4dcaed9a5a23a1232fb38e9` (check with `md5sum startup-notification-0.12.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf startup-notification-0.12.tar.gz
cd "$(tar -tf startup-notification-0.12.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install startup-notification by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m644 -D doc/startup-notification.txt \
    /usr/share/doc/startup-notification-0.12/startup-notification.txt
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf startup-notification-0.12.tar.gz | head -1 | cut -d/ -f1)"
```


### libxfce4util-4.20.1

*BLFS 13.1 · ID `libxfce4util` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 6.8 MB

**Requires:** `glib2`  
**Recommended (included):** `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/libxfce4util/4.20/libxfce4util-4.20.1.tar.bz2
```

MD5 sum of `libxfce4util-4.20.1.tar.bz2`: `8e30b7735333f74d80c379e15d9da145` (check with `md5sum libxfce4util-4.20.1.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxfce4util-4.20.1.tar.bz2
cd "$(tar -tf libxfce4util-4.20.1.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxfce4util by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxfce4util-4.20.1.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Xfconf-4.20.0

*BLFS 13.1 · ID `xfconf` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 10 MB

**Requires:** `libxfce4util`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfconf/4.20/xfconf-4.20.0.tar.bz2
```

MD5 sum of `xfconf-4.20.0.tar.bz2`: `ca596ff0a9be7fa655bb09cb05458644` (check with `md5sum xfconf-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfconf-4.20.0.tar.bz2
cd "$(tar -tf xfconf-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfconf by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfconf-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libxfce4ui-4.20.2

*BLFS 13.1 · ID `libxfce4ui` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 14 MB

**Requires:** `gtk3`, `xfconf`  
**Recommended (included):** `startup-notification`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/libxfce4ui/4.20/libxfce4ui-4.20.2.tar.bz2
```

MD5 sum of `libxfce4ui-4.20.2.tar.bz2`: `ce54074a9ed7964b4a3274e8ac74d949` (check with `md5sum libxfce4ui-4.20.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxfce4ui-4.20.2.tar.bz2
cd "$(tar -tf libxfce4ui-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxfce4ui by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxfce4ui-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Exo-4.20.0

*BLFS 13.1 · ID `exo` · Stage E* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 14 MB (with tests)

**Requires:** `gtk3`, `libxfce4ui`, `libxfce4util`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/exo/4.20/exo-4.20.0.tar.bz2
```

MD5 sum of `exo-4.20.0.tar.bz2`: `f059ec3d8686d4b322c42d19ebec0366` (check with `md5sum exo-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf exo-4.20.0.tar.bz2
cd "$(tar -tf exo-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Exo by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf exo-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### lxml-6.1.1

*BLFS 13.1 · ID `lxml` · Stage E* · *Build time:* 0.8 SBU · *Disk space:* 134 MB

**Requires:** `libxslt`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/l/lxml/lxml-6.1.1.tar.gz
```

MD5 sum of `lxml-6.1.1.tar.gz`: `6bbd3674ecba1340b08c9180afef1829` (check with `md5sum lxml-6.1.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lxml-6.1.1.tar.gz
cd "$(tar -tf lxml-6.1.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — To build the Python 3 module, run:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install the module, issue the following command as the root user:

```bash
pip3 install --no-index --find-links dist --no-user lxml
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lxml-6.1.1.tar.gz | head -1 | cut -d/ -f1)"
```


### itstool-2.0.7

*BLFS 13.1 · ID `itstool` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 688 KB

**Requires:** `DocBook`, `lxml`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/itstool/itstool/archive/2.0.7/itstool-2.0.7.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/itstool-2.0.7-lxml-1.patch
```

MD5 sum of `itstool-2.0.7.tar.gz`: `e759b258617a912acce630de3fa43957` (check with `md5sum itstool-2.0.7.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf itstool-2.0.7.tar.gz
cd "$(tar -tf itstool-2.0.7.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, apply a patch to use lxml-6.1.1 for handling the XML files instead of the deprecated (disabled by default) Python module from libxml2-2.15.3:

```bash
patch -Np1 -i ../itstool-2.0.7-lxml-1.patch
```

**[BUILDER]** — Install itstool by running the following commands:

```bash
PYTHON=/usr/bin/python3 ./autogen.sh --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf itstool-2.0.7.tar.gz | head -1 | cut -d/ -f1)"
```


### Pathspec-1.1.1

*BLFS 13.1 · ID `pathspec` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 1.7 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/p/pathspec/pathspec-1.1.1.tar.gz
```

MD5 sum of `pathspec-1.1.1.tar.gz`: `c762d0a00d6cfc9de003e02d5072b26a` (check with `md5sum pathspec-1.1.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pathspec-1.1.1.tar.gz
cd "$(tar -tf pathspec-1.1.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user pathspec
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pathspec-1.1.1.tar.gz | head -1 | cut -d/ -f1)"
```


### vcs_versioning-2.2.4

*BLFS 13.1 · ID `vcs_versioning` · Stage E* · *Build time:* less than 0.1 SBU (add 1.2 SBU for tests) · *Disk space:* 2.8 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/v/vcs_versioning/vcs_versioning-2.2.4.tar.gz
```

MD5 sum of `vcs_versioning-2.2.4.tar.gz`: `4379f311792d41c845f9b86975b1be18` (check with `md5sum vcs_versioning-2.2.4.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf vcs_versioning-2.2.4.tar.gz
cd "$(tar -tf vcs_versioning-2.2.4.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user vcs_versioning
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, issue (HOME= prevents the .gitconfig file in the home directory from interfering the tests):

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install pytest-timeout        &&
HOME= testenv/bin/python3 -m pytest
```

> **Side note (BLFS):** The test suite may cause keyboard inputs not displayed on the screen at all (but you can still run any command if you can type it correctly). Run the reset command to fix such an issue.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf vcs_versioning-2.2.4.tar.gz | head -1 | cut -d/ -f1)"
```


### Setuptools_scm-10.1.2

*BLFS 13.1 · ID `setuptools_scm` · Stage E* · *Build time:* less than 0.1 SBU (add 0.4 SBU for tests) · *Disk space:* 1.6 MB (add 118 MB for tests)

**Requires:** `vcs_versioning`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/s/setuptools_scm/setuptools_scm-10.1.2.tar.gz
```

MD5 sum of `setuptools_scm-10.1.2.tar.gz`: `fc7dfeae0b61636e3705547acc9f3276` (check with `md5sum setuptools_scm-10.1.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf setuptools_scm-10.1.2.tar.gz
cd "$(tar -tf setuptools_scm-10.1.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user setuptools_scm
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Pytest-9.1.1 and the other optional dependencies are installed and run (HOME= prevents the .gitconfig file in the home directory from interfering the tests):

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install --group test          &&
TZ=UTC HOME= testenv/bin/python3 -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf setuptools_scm-10.1.2.tar.gz | head -1 | cut -d/ -f1)"
```


### Pluggy-1.6.0

*BLFS 13.1 · ID `pluggy` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 588 KB (add 18 MB for tests)

**Recommended (included):** `setuptools_scm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/p/pluggy/pluggy-1.6.0.tar.gz
```

MD5 sum of `pluggy-1.6.0.tar.gz`: `54391218af778acb006c2d915085d469` (check with `md5sum pluggy-1.6.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pluggy-1.6.0.tar.gz
cd "$(tar -tf pluggy-1.6.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user pluggy
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pluggy-1.6.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Poetry-core-2.4.1

*BLFS 13.1 · ID `poetry-core` · Stage E* · *Build time:* less than 0.1 SBU (0.3 SBU for tests) · *Disk space:* 10 MB (add 28 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/p/poetry_core/poetry_core-2.4.1.tar.gz
```

MD5 sum of `poetry_core-2.4.1.tar.gz`: `6c4fb726467b1e270892f51c54c392ba` (check with `md5sum poetry_core-2.4.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf poetry_core-2.4.1.tar.gz
cd "$(tar -tf poetry_core-2.4.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user poetry-core
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Pytest-9.1.1 and build-1.5.1 are installed, then issue:

```bash
python3 -m venv --system-site-packages testenv                &&
testenv/bin/pip3 install pytest-{cov,mock} tomli-w virtualenv &&
testenv/bin/python -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf poetry_core-2.4.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Tomlkit-0.15.1

*BLFS 13.1 · ID `tomlkit` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 5.7 MB (add 17 MB for tests)

**Requires:** `poetry-core`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/t/tomlkit/tomlkit-0.15.1.tar.gz
```

MD5 sum of `tomlkit-0.15.1.tar.gz`: `8e5245fd4099c9a6f99774b24a4591ae` (check with `md5sum tomlkit-0.15.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf tomlkit-0.15.1.tar.gz
cd "$(tar -tf tomlkit-0.15.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user tomlkit
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Pytest-9.1.1 is installed, then issue:

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install pytest-cov            &&
testenv/bin/python -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf tomlkit-0.15.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Trove-Classifiers-2026.6.1.19

*BLFS 13.1 · ID `trove-classifiers` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 540 KB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/t/trove_classifiers/trove_classifiers-2026.6.1.19.tar.gz
```

MD5 sum of `trove_classifiers-2026.6.1.19.tar.gz`: `fb231b2e9492a5d34fb9bec0250f0f55` (check with `md5sum trove_classifiers-2026.6.1.19.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf trove_classifiers-2026.6.1.19.tar.gz
cd "$(tar -tf trove_classifiers-2026.6.1.19.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, hard code the package version into setup.py to work around an issue causing the generated wheel to contain an incorrect version string when the calver module is not installed:

```bash
sed -i '/calver/s/^/#/;$iversion="2026.6.1.19"' setup.py
```

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user trove-classifiers
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf trove_classifiers-2026.6.1.19.tar.gz | head -1 | cut -d/ -f1)"
```


### Hatchling-1.32.0

*BLFS 13.1 · ID `hatchling` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 1.1 MB

**Requires:** `pathspec`, `pluggy`, `tomlkit`, `trove-classifiers`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/h/hatchling/hatchling-1.32.0.tar.gz
```

MD5 sum of `hatchling-1.32.0.tar.gz`: `e5870c28ce4403c12b3d9a4a4f8866fe` (check with `md5sum hatchling-1.32.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf hatchling-1.32.0.tar.gz
cd "$(tar -tf hatchling-1.32.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user hatchling
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf hatchling-1.32.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Pygments-2.20.0

*BLFS 13.1 · ID `pygments` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 84 MB

**Requires:** `hatchling`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/P/Pygments/pygments-2.20.0.tar.gz
```

MD5 sum of `pygments-2.20.0.tar.gz`: `358297d0a1db8e4beff8eebc0620960e` (check with `md5sum pygments-2.20.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pygments-2.20.0.tar.gz
cd "$(tar -tf pygments-2.20.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the Python 3 module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To install the package run the following as the root user:

```bash
pip3 install --no-index --find-links dist --no-user Pygments
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Pytest-9.1.1 is installed and run:

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install wcag-contrast-ratio   &&
testenv/bin/python -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pygments-2.20.0.tar.gz | head -1 | cut -d/ -f1)"
```


### GTK-Doc-1.36.1

*BLFS 13.1 · ID `gtk-doc` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 16 MB (add 2.2 MB for tests)

**Requires:** `DocBook`, `docbook-xsl`, `glib2`, `itstool`, `libxslt`, `pygments`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gtk-doc/1.36/gtk-doc-1.36.1.tar.xz
```

MD5 sum of `gtk-doc-1.36.1.tar.xz`: `819b11aa730cf5108f1df3f0eec91cf9` (check with `md5sum gtk-doc-1.36.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gtk-doc-1.36.1.tar.xz
cd "$(tar -tf gtk-doc-1.36.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GTK-Doc by running the following commands:

```bash
mkdir -p build &&
cd       build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D tests=false      &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the results, ensure you have the python module parameterized installed, and issue:

```bash
meson configure -D tests=true &&
ninja test
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gtk-doc-1.36.1.tar.xz | head -1 | cut -d/ -f1)"
```


### Intltool-0.51.0

*BLFS 13.1 · ID `intltool` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 1.5 MB

**Requires:** `perl-xml-parser`

**[BUILDER]** — Download:

```bash
cd ~/src
wget http://launchpad.net/intltool/trunk/0.51.0/+download/intltool-0.51.0.tar.gz
```

MD5 sum of `intltool-0.51.0.tar.gz`: `12e517cac2b57a0121cda351570f1e63` (check with `md5sum intltool-0.51.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf intltool-0.51.0.tar.gz
cd "$(tar -tf intltool-0.51.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First fix a warning that is caused by perl-5.22 and later:

```bash
sed -i 's:\\\${:\\\$\\{:' intltool-update.in
```

> **Side note (BLFS):** The above regular expression looks unusual because of all the backslashes. What it does is add a backslash before the right brace character in the sequence '\${' resulting in '\$\{'.

**[BUILDER]** — Install Intltool by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m644 -D doc/I18N-HOWTO -t /usr/share/doc/intltool-0.51.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf intltool-0.51.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libgpg-error-1.61

*BLFS 13.1 · ID `libgpg-error` · Stage E* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 15 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/libgpg-error/libgpg-error-1.61.tar.bz2
```

MD5 sum of `libgpg-error-1.61.tar.bz2`: `c89a8c6825cb64c527d5c1c0fb36f245` (check with `md5sum libgpg-error-1.61.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libgpg-error-1.61.tar.bz2
cd "$(tar -tf libgpg-error-1.61.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libgpg-error by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -m644 -D README /usr/share/doc/libgpg-error-1.61/README
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libgpg-error-1.61.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libgcrypt-1.12.2

*BLFS 13.1 · ID `libgcrypt` · Stage E* · *Build time:* 0.2 SBU (with documentation; add 0.9 SBU for tests) · *Disk space:* 159 MB (with tests)

**Requires:** `libgpg-error`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/libgcrypt/libgcrypt-1.12.2.tar.bz2
```

MD5 sum of `libgcrypt-1.12.2.tar.bz2`: `4e98430cfc16d842a7231026c32418da` (check with `md5sum libgcrypt-1.12.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libgcrypt-1.12.2.tar.bz2
cd "$(tar -tf libgcrypt-1.12.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libgcrypt by running the following commands:

```bash
./configure --prefix=/usr &&
make                      &&

make -C doc html                                                       &&
makeinfo --html --no-split -o doc/gcrypt_nochunks.html doc/gcrypt.texi &&
makeinfo --plaintext       -o doc/gcrypt.txt           doc/gcrypt.texi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -dm755   /usr/share/doc/libgcrypt-1.12.2 &&
install -v -m644    README doc/{README.apichanges,fips*,libgcrypt*} \
                    /usr/share/doc/libgcrypt-1.12.2 &&

install -v -dm755   /usr/share/doc/libgcrypt-1.12.2/html &&
install -v -m644 doc/gcrypt.html/* \
                    /usr/share/doc/libgcrypt-1.12.2/html &&
install -v -m644 doc/gcrypt_nochunks.html \
                    /usr/share/doc/libgcrypt-1.12.2      &&
install -v -m644 doc/gcrypt.{txt,texi} \
                    /usr/share/doc/libgcrypt-1.12.2
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libgcrypt-1.12.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libxklavier-5.4

*BLFS 13.1 · ID `libxklavier` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 5.2 MB

**Requires:** `glib2`, `iso-codes`, `libxml2`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://people.freedesktop.org/~svu/libxklavier-5.4.tar.bz2
```

MD5 sum of `libxklavier-5.4.tar.bz2`: `13af74dcb6011ecedf1e3ed122bd31fa` (check with `md5sum libxklavier-5.4.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxklavier-5.4.tar.bz2
cd "$(tar -tf libxklavier-5.4.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxklavier by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxklavier-5.4.tar.bz2 | head -1 | cut -d/ -f1)"
```


### lightdm-1.33.1

*BLFS 13.1 · ID `lightdm` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 19 MB

**Requires:** `exo`, `libgcrypt`, `intltool`, `itstool`, `linux-pam`  
**Recommended (included):** `glib2`, `libxklavier`, `vala`  
**Needed at runtime:** `xorg-server`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/ubuntu/lightdm/archive/1.33.1/lightdm-1.33.1.tar.gz
wget https://github.com/Xubuntu/lightdm-gtk-greeter/releases/download/lightdm-gtk-greeter-2.0.9/lightdm-gtk-greeter-2.0.9.tar.gz
```

MD5 sum of `lightdm-1.33.1.tar.gz`: `1e228e940a9e97a59a4e67b07836ad17` (check with `md5sum lightdm-1.33.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lightdm-1.33.1.tar.gz
cd "$(tar -tf lightdm-1.33.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node checkpoints for LightDM.** LightDM's `autoreconf` needs **GTK-Doc** (built earlier in this stage). Its whole install block must complete: `ls -l /usr/bin/lightdm-session` (the session wrapper; without it every login closes at once, which looks like a wrong password) and `ls -ld /var/lib/lightdm-data` must both succeed. The greeter's `tar -xf ../lightdm-gtk-greeter-...` line only works straight after LightDM's install, from inside LightDM's folder. After the greeter: `ls /usr/share/xgreeters/` must list `lightdm-gtk-greeter.desktop`. `make install-lightdm` runs in the systemd units folder.

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — First, create a dedicated user and group to take control of the lightdm daemon after it is started. Issue the following commands as the root user:

```bash
groupadd -g 65 lightdm       &&
useradd  -c "Lightdm Daemon" \
         -d /var/lib/lightdm \
         -u 65 -g lightdm    \
         -s /bin/false lightdm
```

**[BUILDER]** — Install lightdm by running the following commands:

```bash
sed -i '/YELP_HELP/d' configure.ac help/Makefile.am    &&

autoreconf -fiv                                        &&

./configure --prefix=/usr                 \
            --libexecdir=/usr/lib/lightdm \
            --localstatedir=/var          \
            --sbindir=/usr/bin            \
            --sysconfdir=/etc             \
            --disable-static              \
            --disable-tests               \
            --with-greeter-user=lightdm   \
            --with-greeter-session=lightdm-gtk-greeter &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install                                                  &&

cp tests/src/lightdm-session /usr/bin                         &&
sed -i '1 s/sh/bash --login/' /usr/bin/lightdm-session        &&
rm -rf /etc/init                                              &&
install -v -dm755 -o lightdm -g lightdm /var/lib/lightdm      &&
install -v -dm755 -o lightdm -g lightdm /var/lib/lightdm-data &&
install -v -dm755 -o lightdm -g lightdm /var/cache/lightdm    &&
install -v -dm770 -o lightdm -g lightdm /var/log/lightdm
```

**[BUILDER]** — Now build the greeter:

```bash
tar -xf ../lightdm-gtk-greeter-2.0.9.tar.gz &&
cd lightdm-gtk-greeter-2.0.9                &&

./configure --prefix=/usr                 \
            --libexecdir=/usr/lib/lightdm \
            --sbindir=/usr/bin            \
            --sysconfdir=/etc             \
            --with-libxklavier            \
            --enable-kill-on-sigterm      \
            --disable-libido              \
            --disable-libindicator        \
            --disable-static              \
            --disable-maintainer-mode     &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
mv -v /usr/share/doc/lightdm-gtk-greeter{,-2.0.9}
```

> **Side note (BLFS):** If you installed Xorg in /opt, you will need to create a symbolic link so lightdm can find the Xorg server. As the root user:

**[BUILDER]** — *(Optional — skip if unsure)* If you installed Xorg in /opt, you will need to create a symbolic link so lightdm can find the Xorg server. As the root user:

```bash
ln -sf /opt/xorg/bin/Xorg /usr/bin/X
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the lightdm.service unit included in the BLFS Systemd Units package:

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-lightdm
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lightdm-1.33.1.tar.gz | head -1 | cut -d/ -f1)"
```


### desktop-file-utils-0.28

*BLFS 13.1 · ID `desktop-file-utils` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 1.2 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.freedesktop.org/software/desktop-file-utils/releases/desktop-file-utils-0.28.tar.xz
```

MD5 sum of `desktop-file-utils-0.28.tar.xz`: `dec5d7265c802db1fde3980356931b7b` (check with `md5sum desktop-file-utils-0.28.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf desktop-file-utils-0.28.tar.xz
cd "$(tar -tf desktop-file-utils-0.28.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Warning (BLFS):** If you are upgrading from a previous version of desktop-file-utils that used the Autotools method of installing and configuring the package, you must remove the desktop-file-edit symlink by using the following commands.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
rm -fv /usr/bin/desktop-file-edit
```

**[BUILDER]** — Install Desktop File Utils by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — When a package installs a .desktop file to a location in one of the base data directories, the database that maps MIME-types to available applications can be updated. For instance, the cache file at /usr/share/applications/mimeinfo.cache can be rebuilt by…

```bash
install -vdm755 /usr/share/applications &&
update-desktop-database /usr/share/applications
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf desktop-file-utils-0.28.tar.xz | head -1 | cut -d/ -f1)"
```


### libwnck-43.3

*BLFS 13.1 · ID `libwnck` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 9.8 MB

**Requires:** `gtk3`  
**Recommended (included):** `glib2`, `startup-notification`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libwnck/43/libwnck-43.3.tar.xz
```

MD5 sum of `libwnck-43.3.tar.xz`: `61938ba1c41f38c9c12033aca5706598` (check with `md5sum libwnck-43.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libwnck-43.3.tar.xz
cd "$(tar -tf libwnck-43.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libwnck by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libwnck-43.3.tar.xz | head -1 | cut -d/ -f1)"
```


### libdisplay-info-0.4.0

*BLFS 13.1 · ID `libdisplay-info` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 3.8 MB

**Requires:** `hwdata`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/emersion/libdisplay-info/-/releases/0.4.0/downloads/libdisplay-info-0.4.0.tar.xz
```

MD5 sum of `libdisplay-info-0.4.0.tar.xz`: `af9f07493bd5ff560a98b95ea4c5c129` (check with `md5sum libdisplay-info-0.4.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libdisplay-info-0.4.0.tar.xz
cd "$(tar -tf libdisplay-info-0.4.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libdisplay-info by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libdisplay-info-0.4.0.tar.xz | head -1 | cut -d/ -f1)"
```


### xfce4-dev-tools-4.20.0

*BLFS 13.1 · ID `xfce4-dev-tools` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 2.7 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget http://archive.xfce.org/src/xfce/xfce4-dev-tools/4.20/xfce4-dev-tools-4.20.0.tar.bz2
```

MD5 sum of `xfce4-dev-tools-4.20.0.tar.bz2`: `bea58046e67b4274c022fcff893fa350` (check with `md5sum xfce4-dev-tools-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-dev-tools-4.20.0.tar.bz2
cd "$(tar -tf xfce4-dev-tools-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install the Xfce4 Development Tools by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-dev-tools-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libxfce4windowing-4.20.7

*BLFS 13.1 · ID `libxfce4windowing` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 16 MB

**Requires:** `gtk3`, `libdisplay-info`, `libwnck`, `xfce4-dev-tools`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/libxfce4windowing/4.20/libxfce4windowing-4.20.7.tar.bz2
```

MD5 sum of `libxfce4windowing-4.20.7.tar.bz2`: `7f409dec4961e9340a29b273029453d2` (check with `md5sum libxfce4windowing-4.20.7.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libxfce4windowing-4.20.7.tar.bz2
cd "$(tar -tf libxfce4windowing-4.20.7.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libxfce4windowing by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --enable-x11      \
            --disable-debug   &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libxfce4windowing-4.20.7.tar.bz2 | head -1 | cut -d/ -f1)"
```


### json-c-0.19

*BLFS 13.1 · ID `json-c` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 12 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://s3.amazonaws.com/json-c_releases/releases/json-c-0.19.tar.gz
```

MD5 sum of `json-c-0.19.tar.gz`: `5678f1373ba51e0041b574c0411c696b` (check with `md5sum json-c-0.19.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf json-c-0.19.tar.gz
cd "$(tar -tf json-c-0.19.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install json-c by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D BUILD_STATIC_LIBS=OFF     \
      .. &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have installed Doxygen-1.18.0 and Graphviz-15.1.1, you can build the documentation by running the following command:

```bash
doxygen doc/Doxyfile
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the documentation, install it by running the following commands as the root user:

```bash
install -d -vm755 /usr/share/doc/json-c-0.19 &&
install -v -m644 doc/html/* /usr/share/doc/json-c-0.19
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf json-c-0.19.tar.gz | head -1 | cut -d/ -f1)"
```


### AccountsService-26.27.3

*BLFS 13.1 · ID `accountsservice` · Stage E* · *Build time:* 0.4 SBU (with tests) · *Disk space:* 11 MB (with tests)

**Requires:** `polkit`  
**Recommended (included):** `glib2`, `vala`  
**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/accountsservice/accountsservice/-/archive/26.27.3/accountsservice-26.27.3.tar.bz2
```

MD5 sum of `accountsservice-26.27.3.tar.bz2`: `61f56055b9d4564ad29bab799222e386` (check with `md5sum accountsservice-26.27.3.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf accountsservice-26.27.3.tar.bz2
cd "$(tar -tf accountsservice-26.27.3.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, Fix a test that fails if the en_IE.UTF-8 locale is not installed:

```bash
sed -i '/^SIMULATED_SYSTEM_LOCALE/s/en_IE.UTF-8/en_HK.iso88591/' tests/test-daemon.py
```

**[BUILDER]** — Install AccountsService by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D admin_group=adm
```

**[BUILDER]** — Build the package:

```bash
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To allow users in the adm group to be listed as Administrators, execute the following commands as the root user:

```bash
cat > /etc/polkit-1/rules.d/40-adm.rules << "EOF"
polkit.addAdminRule(function(action, subject) {
   return ["unix-group:adm"];
   });
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf accountsservice-26.27.3.tar.bz2 | head -1 | cut -d/ -f1)"
```


### polkit-gnome-0.105

*BLFS 13.1 · ID `polkit-gnome` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 5.0 MB

**Requires:** `accountsservice`, `gtk3`, `intltool`, `polkit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/polkit-gnome/0.105/polkit-gnome-0.105.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/polkit-gnome-0.105-consolidated_fixes-1.patch
```

MD5 sum of `polkit-gnome-0.105.tar.xz`: `50ecad37c8342fb4a52f590db7530621` (check with `md5sum polkit-gnome-0.105.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf polkit-gnome-0.105.tar.xz
cd "$(tar -tf polkit-gnome-0.105.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, apply some fixes that allow for the proper user icon to be used, as well as some security fixes:

```bash
patch -Np1 -i ../polkit-gnome-0.105-consolidated_fixes-1.patch
```

**[BUILDER]** — Install Polkit GNOME by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Issue the following commands as the root user to create a startup file for Polkit GNOME:

```bash
mkdir -p /etc/xdg/autostart &&
cat > /etc/xdg/autostart/polkit-gnome-authentication-agent-1.desktop << "EOF"
[Desktop Entry]
Name=PolicyKit Authentication Agent
Comment=PolicyKit Authentication Agent
Exec=/usr/libexec/polkit-gnome-authentication-agent-1
Terminal=false
Type=Application
Categories=
NoDisplay=true
OnlyShowIn=GNOME;XFCE;Unity;
AutostartCondition=GNOME3 unless-session gnome
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf polkit-gnome-0.105.tar.xz | head -1 | cut -d/ -f1)"
```


### XScreenSaver-6.15

*BLFS 13.1 · ID `xscreensaver` · Stage E* · *Build time:* 0.4 SBU (Using parallelism=4) · *Disk space:* 379 MB

**Requires:** `gtk3`, `intltool`, `xorg7-app`  
**Recommended (included):** `glu`

**[BUILDER]** — Download:

```bash
cd ~/src
wget -qO- https://www.jwz.org/xscreensaver/download.html | grep -o 'xscreensaver-[0-9.]*\.tar\.gz' | sort -u
wget https://www.jwz.org/xscreensaver/xscreensaver-<VERSION>.tar.gz    # the name the line above printed
```

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xscreensaver-6.15.tar.gz
cd "$(tar -tf xscreensaver-6.15.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node download and build fixes.** jwz.org keeps only the newest release, so 6.15 is gone. Download the current one (the first command shows its name) and use that version wherever this section says `6.15`. jwz.org publishes no MD5. XScreenSaver 6.16 ships a broken `configure` (`syntax error near unexpected token 'external'`); fix it before `./configure` with `sed -i 's/^AM_GNU_GETTEXT(external)$/:/' configure`. If `make` then stops in `po` ("No rule to make target 'default'"), remove `po` from the `SUBDIRS` lines of the top-level `Makefile` (`sed -n '9,10p' Makefile` shows them) and run `make` again: XScreenSaver then runs in English only. Check afterwards: `which xscreensaver-command` and `ls /etc/pam.d/xscreensaver` (the screen lock needs both).

**Build and install:**

**[BUILDER]** — Install XScreenSaver by running the following commands:

```bash
./configure --prefix=/usr --with-systemd &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Issue the following commands as the root user to create the configuration file for Linux PAM:

```bash
cat > /etc/pam.d/xscreensaver << "EOF"
# Begin /etc/pam.d/xscreensaver

auth    include system-auth
account include system-account

# End /etc/pam.d/xscreensaver
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xscreensaver-6.15.tar.gz | head -1 | cut -d/ -f1)"
```


### xfce4-session-4.20.4

*BLFS 13.1 · ID `xfce4-session` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 20 MB

**Requires:** `libwnck`, `libxfce4windowing`, `libxfce4ui`  
**Recommended (included):** `desktop-file-utils`, `xscreensaver`, `shared-mime-info`, `polkit-gnome`  
**Needed at runtime:** `xfdesktop`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfce4-session/4.20/xfce4-session-4.20.4.tar.bz2
```

MD5 sum of `xfce4-session-4.20.4.tar.bz2`: `048a3f838449dd75d358779b528b0a63` (check with `md5sum xfce4-session-4.20.4.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-session-4.20.4.tar.bz2
cd "$(tar -tf xfce4-session-4.20.4.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfce4 Session by running the following commands:

```bash
./configure --prefix=/usr       \
            --sysconfdir=/etc   \
            --disable-legacy-sm &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — When building an Xfce4 package, some configuration files are installed in /usr/share/applications, /usr/share/icons, and /usr/share/mime. In order to use those files in your Xfce4 session, you need to update various databases. Do that by running, as the…

```bash
update-desktop-database &&
update-mime-database /usr/share/mime
```

**Starting Xfce4:**

**[BUILDER]** — *(Optional — skip if unsure)* To start Xfce4 using xinit-1.4.4, run the following commands:

```bash
cat > ~/.xinitrc << "EOF"
dbus-launch --exit-with-x11 startxfce4
EOF

startx
```

**[BUILDER]** — *(Optional — skip if unsure)* The X session starts on the first unused virtual terminal, normally vt7. You can switch to another vtn simultaneously pressing the keys Ctrl-Alt-Fn (n=1, 2, ...). To switch back to the X session, normally started at vt7, use Ctrl-Alt-F7. The vt where the…

```bash
startx &> ~/.x-session-errors
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-session-4.20.4.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Garcon-4.20.0

*BLFS 13.1 · ID `garcon` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 8.6 MB

**Requires:** `libxfce4ui`, `gtk3`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/garcon/4.20/garcon-4.20.0.tar.bz2
```

MD5 sum of `garcon-4.20.0.tar.bz2`: `fe17e9cb15a62013e0086183a446e89e` (check with `md5sum garcon-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf garcon-4.20.0.tar.bz2
cd "$(tar -tf garcon-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Garcon by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf garcon-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xfce4-panel-4.20.8

*BLFS 13.1 · ID `xfce4-panel` · Stage E* · *Build time:* 0.2 SBU (Using parallelism=4) · *Disk space:* 62 MB

**Requires:** `cairo`, `exo`, `garcon`, `libwnck`, `libxfce4windowing`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfce4-panel/4.20/xfce4-panel-4.20.8.tar.bz2
```

MD5 sum of `xfce4-panel-4.20.8.tar.bz2`: `c4c7919a07c2c48cffea7a608ea86803` (check with `md5sum xfce4-panel-4.20.8.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-panel-4.20.8.tar.bz2
cd "$(tar -tf xfce4-panel-4.20.8.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfce4 Panel by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-panel-4.20.8.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libnotify-0.8.8

*BLFS 13.1 · ID `libnotify` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 2.2 MB

**Requires:** `gdk-pixbuf`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libnotify/0.8/libnotify-0.8.8.tar.xz
```

MD5 sum of `libnotify-0.8.8.tar.xz`: `35bef24dc1e9a336394556d09345e078` (check with `md5sum libnotify-0.8.8.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libnotify-0.8.8.tar.xz
cd "$(tar -tf libnotify-0.8.8.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node change.** `-D tests=false`: the test programs need GTK 4, which comes later in this stage.

**Build and install:**

**[BUILDER]** — Install libnotify by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D gtk_doc=false    \
            -D man=false        \
            -D tests=false      \
            ..                  &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "/docs_dir =/s@\$@ / 'libnotify'@" \
    -i ../docs/reference/meson.build   &&
meson configure -D gtk_doc=true        &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
if [ -e /usr/share/doc/libnotify ]; then
  rm -rf /usr/share/doc/libnotify-0.8.8
  mv -v  /usr/share/doc/libnotify{,-0.8.8}
fi
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libnotify-0.8.8.tar.xz | head -1 | cut -d/ -f1)"
```


### thunar-4.20.9

*BLFS 13.1 · ID `thunar` · Stage E* · *Build time:* 0.2 SBU (Using parallelism=4) · *Disk space:* 86 MB

**Requires:** `exo`  
**Recommended (included):** `libgudev`, `libnotify`  
**Needed at runtime:** `hicolor-icon-theme`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/thunar/4.20/thunar-4.20.9.tar.bz2
```

MD5 sum of `thunar-4.20.9.tar.bz2`: `7d6daadb0c241ebfaed2684950a67f74` (check with `md5sum thunar-4.20.9.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf thunar-4.20.9.tar.bz2
cd "$(tar -tf thunar-4.20.9.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Thunar by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --docdir=/usr/share/doc/thunar-4.20.9 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf thunar-4.20.9.tar.bz2 | head -1 | cut -d/ -f1)"
```


### thunar-volman-4.20.0

*BLFS 13.1 · ID `thunar-volman` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 7.0 MB

**Requires:** `exo`, `libgudev`  
**Recommended (included):** `libnotify`  
**Needed at runtime:** `gvfs`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/thunar-volman/4.20/thunar-volman-4.20.0.tar.bz2
```

MD5 sum of `thunar-volman-4.20.0.tar.bz2`: `34c8e0af77ea3894db7e3d164998f9bf` (check with `md5sum thunar-volman-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf thunar-volman-4.20.0.tar.bz2
cd "$(tar -tf thunar-volman-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install the Thunar Volume Manager by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf thunar-volman-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### tumbler-4.20.2

*BLFS 13.1 · ID `tumbler` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 17 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/tumbler/4.20/tumbler-4.20.2.tar.bz2
```

MD5 sum of `tumbler-4.20.2.tar.bz2`: `544cd05cf6ec8d16c8c812529d09b34b` (check with `md5sum tumbler-4.20.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf tumbler-4.20.2.tar.bz2
cd "$(tar -tf tumbler-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Tumbler by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf tumbler-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xfce4-appfinder-4.20.0

*BLFS 13.1 · ID `xfce4-appfinder` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 7.3 MB

**Requires:** `garcon`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfce4-appfinder/4.20/xfce4-appfinder-4.20.0.tar.bz2
```

MD5 sum of `xfce4-appfinder-4.20.0.tar.bz2`: `e60f6c2521a985c6cfe09057d4fb2d69` (check with `md5sum xfce4-appfinder-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-appfinder-4.20.0.tar.bz2
cd "$(tar -tf xfce4-appfinder-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfce4 Appfinder by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-appfinder-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### UPower-1.91.3

*BLFS 13.1 · ID `upower` · Stage E* · *Build time:* less than 0.1 SBU (add 0.8 SBU for tests) · *Disk space:* 12 MB (with tests)

**Requires:** `libgudev`, `libusb`  
**Recommended (included):** `polkit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/upower/upower/-/archive/v1.91.3/upower-v1.91.3.tar.bz2
```

MD5 sum of `upower-v1.91.3.tar.bz2`: `bf09da2eb695224e249e38077460414c` (check with `md5sum upower-v1.91.3.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf upower-v1.91.3.tar.bz2
cd "$(tar -tf upower-v1.91.3.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install UPower by running the following commands:

```bash
mkdir build               &&
cd    build               &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D gtk-doc=false    \
      -D man=false        &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf upower-v1.91.3.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xfce4-power-manager-4.20.1

*BLFS 13.1 · ID `xfce4-power-manager` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 26 MB

**Requires:** `libnotify`, `upower`, `xfce4-panel`  
**Recommended (included):** `polkit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfce4-power-manager/4.20/xfce4-power-manager-4.20.1.tar.bz2
```

MD5 sum of `xfce4-power-manager-4.20.1.tar.bz2`: `021ff5a9f6111e3bedfad87dddf91420` (check with `md5sum xfce4-power-manager-4.20.1.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-power-manager-4.20.1.tar.bz2
cd "$(tar -tf xfce4-power-manager-4.20.1.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfce4 Power Manager by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-power-manager-4.20.1.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libcanberra-0.30

*BLFS 13.1 · ID `libcanberra` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 7.5 MB

**Requires:** `libvorbis`  
**Recommended (included):** `alsa-lib`, `gstreamer10`, `gtk3`  
**Needed at runtime:** `sound-theme-freedesktop`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://0pointer.de/lennart/projects/libcanberra/libcanberra-0.30.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/libcanberra-0.30-wayland-1.patch
```

MD5 sum of `libcanberra-0.30.tar.xz`: `34cb7e4430afaf6f447c4ebdb9b42072` (check with `md5sum libcanberra-0.30.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libcanberra-0.30.tar.xz
cd "$(tar -tf libcanberra-0.30.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, apply a patch to fix an issue causing some applications to crash in Wayland-based desktop environments:

```bash
patch -Np1 -i ../libcanberra-0.30-wayland-1.patch
```

**[BUILDER]** — Install libcanberra by running the following commands:

```bash
./configure --prefix=/usr --disable-oss &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make docdir=/usr/share/doc/libcanberra-0.30 install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libcanberra-0.30.tar.xz | head -1 | cut -d/ -f1)"
```


### xfce4-settings-4.20.5

*BLFS 13.1 · ID `xfce4-settings` · Stage E* · *Build time:* 0.3 SBU · *Disk space:* 47 MB

**Requires:** `exo`, `garcon`  
**Recommended (included):** `libcanberra`, `libnotify`, `libxklavier`  
**Needed at runtime:** `gnome-icon-theme`, `lxde-icon-theme`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfce4-settings/4.20/xfce4-settings-4.20.5.tar.bz2
```

MD5 sum of `xfce4-settings-4.20.5.tar.bz2`: `681c73af0e2db6f0e13ff61db265556c` (check with `md5sum xfce4-settings-4.20.5.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-settings-4.20.5.tar.bz2
cd "$(tar -tf xfce4-settings-4.20.5.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfce4 Settings by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-settings-4.20.5.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Xfdesktop-4.20.2

*BLFS 13.1 · ID `xfdesktop` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 35 MB

**Requires:** `exo`, `libxfce4windowing`, `libwnck`  
**Recommended (included):** `libnotify`, `startup-notification`, `thunar`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfdesktop/4.20/xfdesktop-4.20.2.tar.bz2
```

MD5 sum of `xfdesktop-4.20.2.tar.bz2`: `8789870145b82f5ba4f35c8a6522db2e` (check with `md5sum xfdesktop-4.20.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfdesktop-4.20.2.tar.bz2
cd "$(tar -tf xfdesktop-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfdesktop by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfdesktop-4.20.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Xfwm4-4.20.0

*BLFS 13.1 · ID `xfwm4` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 26 MB

**Requires:** `libwnck`, `libxfce4ui`  
**Recommended (included):** `startup-notification`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/xfce/xfwm4/4.20/xfwm4-4.20.0.tar.bz2
```

MD5 sum of `xfwm4-4.20.0.tar.bz2`: `e74cfb30b6e9ebf9cbaac0827dd534e3` (check with `md5sum xfwm4-4.20.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfwm4-4.20.0.tar.bz2
cd "$(tar -tf xfwm4-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Xfwm4 by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfwm4-4.20.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### fast_float-8.2.10

*BLFS 13.1 · ID `fast_float` · Stage E* · *Build time:* less than 0.1 SBU (add 0.3 SBU for tests, depending on network connection) · *Disk space:* 1.5 MB (add 620 MB for tests)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/fastfloat/fast_float/archive/v8.2.10/fast_float-8.2.10.tar.gz
```

MD5 sum of `fast_float-8.2.10.tar.gz`: `ddcf64ffe15f1e1ed964a355db7a04f3` (check with `md5sum fast_float-8.2.10.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fast_float-8.2.10.tar.gz
cd "$(tar -tf fast_float-8.2.10.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install fast_float by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -G Ninja ..
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fast_float-8.2.10.tar.gz | head -1 | cut -d/ -f1)"
```


### fmt-12.2.0

*BLFS 13.1 · ID `fmt` · Stage E* · *Build time:* 0.4 SBU (using parallelism=4; with tests) · *Disk space:* 48 MB (with tests)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/fmtlib/fmt/archive/12.2.0/fmt-12.2.0.tar.gz
```

MD5 sum of `fmt-12.2.0.tar.gz`: `7be257d8bfad55bc9eabb1288ad895be` (check with `md5sum fmt-12.2.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fmt-12.2.0.tar.gz
cd "$(tar -tf fmt-12.2.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install fmt by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr     \
      -D CMAKE_INSTALL_LIBDIR=/usr/lib \
      -D BUILD_SHARED_LIBS=ON          \
      -D FMT_TEST=OFF                  \
      -G Ninja ..                      &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the results, issue:

```bash
cmake -D FMT_TEST=ON .. &&
ninja                   &&
ninja test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fmt-12.2.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Nettle-4.0

*BLFS 13.1 · ID `nettle` · Stage E* · *Build time:* 0.3 SBU (with tests; both using parallelism=4) · *Disk space:* 106 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/nettle/nettle-4.0.tar.gz
```

MD5 sum of `nettle-4.0.tar.gz`: `144401453f9f35e53938bcacfc59800e` (check with `md5sum nettle-4.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf nettle-4.0.tar.gz
cd "$(tar -tf nettle-4.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Nettle by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
chmod   -v   755 /usr/lib/lib{hogweed,nettle}.so &&
install -v -m755 -d /usr/share/doc/nettle-4.0 &&
install -v -m644 nettle.{html,pdf} /usr/share/doc/nettle-4.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf nettle-4.0.tar.gz | head -1 | cut -d/ -f1)"
```


### GnuTLS-3.8.13

*BLFS 13.1 · ID `gnutls` · Stage E* · *Build time:* 0.6 SBU (add 1.4 SBU for tests; both using parallelism=8) · *Disk space:* 336 MB (with tests)

**Requires:** `nettle`  
**Recommended (included):** `make-ca`, `libunistring`, `libtasn1`, `p11-kit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/gnutls/v3.8/gnutls-3.8.13.tar.xz
```

MD5 sum of `gnutls-3.8.13.tar.xz`: `a97671c1839340c6b43c23ccb3237180` (check with `md5sum gnutls-3.8.13.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gnutls-3.8.13.tar.xz
cd "$(tar -tf gnutls-3.8.13.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GnuTLS by running the following commands:

```bash
./configure --prefix=/usr \
            --docdir=/usr/share/doc/gnutls-3.8.13 \
            --with-default-trust-store-pkcs11="pkcs11:" &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, install the package as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gnutls-3.8.13.tar.xz | head -1 | cut -d/ -f1)"
```


### glslc from shaderc-2026.3

*BLFS 13.1 · ID `glslc` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 3.9 MB

**Requires:** `cmake`, `glslang`, `spirv-tools`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/google/shaderc/archive/v2026.3/shaderc-2026.3.tar.gz
```

MD5 sum of `shaderc-2026.3.tar.gz`: `5ce02d42b02a77e6165dbc476d1a334c` (check with `md5sum shaderc-2026.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf shaderc-2026.3.tar.gz
cd "$(tar -tf shaderc-2026.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, allow building with system glslang-16.5.0 and SPIRV-Tools-1.4.357.0:

```bash
sed '/build-version/d'   -i glslc/CMakeLists.txt            &&
sed '/third_party/d'     -i CMakeLists.txt                  &&
sed 's|SPIRV|glslang/&|' -i libshaderc_util/src/compiler.cc &&

echo '"2026.3"' > glslc/src/build-version.inc
```

**[BUILDER]** — Now install glslc by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D SHADERC_SKIP_TESTS=ON     \
      -G Ninja ..
ninja glslc/glslc
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
install -vm755 glslc/glslc /usr/bin
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf shaderc-2026.3.tar.gz | head -1 | cut -d/ -f1)"
```


### Graphene-1.10.8

*BLFS 13.1 · ID `graphene` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 7.6 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/graphene/1.10/graphene-1.10.8.tar.xz
```

MD5 sum of `graphene-1.10.8.tar.xz`: `169e3c507b5a5c26e9af492412070b81` (check with `md5sum graphene-1.10.8.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf graphene-1.10.8.tar.xz
cd "$(tar -tf graphene-1.10.8.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Graphene by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf graphene-1.10.8.tar.xz | head -1 | cut -d/ -f1)"
```


### libdvdread-7.1.1

*BLFS 13.1 · ID `libdvdread` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 2.0 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://get.videolan.org/libdvdread/7.1.1/libdvdread-7.1.1.tar.xz
```

MD5 sum of `libdvdread-7.1.1.tar.xz`: `bfd662e9180dabad03bae95292b38a50` (check with `md5sum libdvdread-7.1.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libdvdread-7.1.1.tar.xz
cd "$(tar -tf libdvdread-7.1.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* First, install the documentation in a versioned directory:

```bash
sed -i "/get_option/s/libdvdread/&-7.1.1/" meson.build
```

**[BUILDER]** — Install libdvdread by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            --default-library=shared .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libdvdread-7.1.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libdvdnav-7.0.0

*BLFS 13.1 · ID `libdvdnav` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 1.4 MB

**Requires:** `libdvdread`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://get.videolan.org/libdvdnav/7.0.0/libdvdnav-7.0.0.tar.xz
```

MD5 sum of `libdvdnav-7.0.0.tar.xz`: `e9e9f137cdd52828abc0c61b727ea579` (check with `md5sum libdvdnav-7.0.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libdvdnav-7.0.0.tar.xz
cd "$(tar -tf libdvdnav-7.0.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* First, install the documentation in a versioned directory:

```bash
sed -i "/get_option/s/libdvdnav/&-7.0.0/" meson.build
```

**[BUILDER]** — Install libdvdnav by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            --default-library=shared .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libdvdnav-7.0.0.tar.xz | head -1 | cut -d/ -f1)"
```


### SoundTouch-2.4.1

*BLFS 13.1 · ID `soundtouch` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 8.4 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.surina.net/soundtouch/soundtouch-2.4.1.tar.gz
```

MD5 sum of `soundtouch-2.4.1.tar.gz`: `6e8732dea92b6e65fc4ee75528ab0524` (check with `md5sum soundtouch-2.4.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf soundtouch-2.4.1.tar.gz
cd "$(tar -tf soundtouch-2.4.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** The tarball expands to 'soundtouch' instead of the expected 'soundtouch-2.4.1'

> **Warning (BLFS):** The bootstrap command below fails if the ACLOCAL environment variable is set as specified in Introduction to Xorg-7. If it is used, ACLOCAL needs to be unset for this package and then reset for other packages.

**[BUILDER]** — Install SoundTouch by running the following commands:

```bash
./bootstrap &&
./configure --prefix=/usr \
            --docdir=/usr/share/doc/soundtouch-2.4.1 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf soundtouch-2.4.1.tar.gz | head -1 | cut -d/ -f1)"
```


### SVT-AV1-4.2.0

*BLFS 13.1 · ID `svt-av1` · Stage E* · *Build time:* 0.7 SBU (using parallelism=4; add 31 SBU for tests) · *Disk space:* 79 MB (add 668 MB for tests)

**Requires:** `cmake`  
**Recommended (included):** `nasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.com/AOMediaCodec/SVT-AV1/-/archive/v4.2.0/SVT-AV1-v4.2.0.tar.gz
```

MD5 sum of `SVT-AV1-v4.2.0.tar.gz`: `a40beb25d550ed1ddf26aa372f2dca42` (check with `md5sum SVT-AV1-v4.2.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf SVT-AV1-v4.2.0.tar.gz
cd "$(tar -tf SVT-AV1-v4.2.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install SVT-AV1 by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr   \
      -D CMAKE_BUILD_TYPE=Release    \
      -D CMAKE_SKIP_INSTALL_RPATH=ON \
      -D BUILD_SHARED_LIBS=ON        \
      -W no-author -G Ninja .. &&

ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* The test suite is very long and doesn't provide meaningful results. If you want to test the results anyway, issue:

```bash
cmake .. -D BUILD_TESTING=ON &&
ninja                        &&
ninja TestVectors            &&
SVT_AV1_TEST_VECTOR_PATH=$PWD/../test/vectors \
ctest -V -O testlog.txt --timeout 10800
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf SVT-AV1-v4.2.0.tar.gz | head -1 | cut -d/ -f1)"
```


### gst-plugins-bad-1.28.6

*BLFS 13.1 · ID `gst10-plugins-bad` · Stage E* · *Build time:* 0.7 SBU (Using parallelism=4; with tests) · *Disk space:* 314 MB (with tests)

**Requires:** `gst10-plugins-base`  
**Recommended (included):** `libaom`, `libdvdread`, `libdvdnav`, `libva`, `svt-av1`, `soundtouch`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gstreamer.freedesktop.org/src/gst-plugins-bad/gst-plugins-bad-1.28.6.tar.xz
```

MD5 sum of `gst-plugins-bad-1.28.6.tar.xz`: `cdc3c30609d2d235d9322a676a5d4474` (check with `md5sum gst-plugins-bad-1.28.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gst-plugins-bad-1.28.6.tar.xz
cd "$(tar -tf gst-plugins-bad-1.28.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If you need a plugin for a given dependency, that dependency needs to be installed before this package.

**[BUILDER]** — Install GStreamer Bad Plug-ins by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D gpl=enabled      &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gst-plugins-bad-1.28.6.tar.xz | head -1 | cut -d/ -f1)"
```


### GTK-4.22.4

*BLFS 13.1 · ID `gtk4` · Stage E* · *Build time:* 1.5 SBU (using parallelism=4; with docs; add 2.1 SBU for tests) · *Disk space:* 1.4 GB (with docs and tests)

**Requires:** `gdk-pixbuf`, `graphene`, `iso-codes`, `libepoxy`, `librsvg`, `libxkbcommon`, `pango`, `pygobject3`, `wayland-protocols`  
**Recommended (included):** `gst10-plugins-bad`, `glslc`, `vulkan-loader`, `glib2`  
**Needed at runtime:** `adwaita-icon-theme`, `gst10-plugins-good`, `xdg-desktop-portal`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gtk/4.22/gtk-4.22.4.tar.xz
```

MD5 sum of `gtk-4.22.4.tar.xz`: `2420b9b289937c1c9f97332470db1889` (check with `md5sum gtk-4.22.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gtk-4.22.4.tar.xz
cd "$(tar -tf gtk-4.22.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GTK 4 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr            \
            --buildtype=release      \
            -D broadway-backend=true \
            -D introspection=enabled \
            -D vulkan=enabled        \
            .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "s@'doc'@& / 'gtk-4.22.4'@" -i ../docs/reference/meson.build &&
meson configure -D documentation=true                            &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* To run the tests, issue:

```bash
env -u{GALLIUM_DRIVER,MESA_LOADER_DRIVER_OVERRIDE}          \
    LIBGL_ALWAYS_SOFTWARE=1 VK_LOADER_DRIVERS_SELECT='lvp*' \
    dbus-run-session meson test --setup x11                 \
                                --no-suite=headless
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — GTK 4 themes change the way a GTK 4 application looks. An icon theme can be used to change the icons that appear on the application's toolbar. If you have installed a GTK 4 theme (e.g. the Adwaita theme built in GTK 4), an icon theme (such as…

```bash
mkdir -pv ~/.config/gtk-4.0
cat > ~/.config/gtk-4.0/settings.ini << "EOF"
[Settings]
gtk-theme-name = Adwaita
gtk-icon-theme-name = oxygen
gtk-font-name = DejaVu Sans 12
gtk-cursor-theme-size = 18
gtk-xft-antialias = 1
gtk-xft-hinting = 1
gtk-xft-hintstyle = hintslight
gtk-xft-rgba = rgb
gtk-cursor-theme-name = Adwaita
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gtk-4.22.4.tar.xz | head -1 | cut -d/ -f1)"
```


### simdutf-9.0.0

*BLFS 13.1 · ID `simdutf` · Stage E* · *Build time:* 0.3 SBU (add 1.1 SBU for tests) · *Disk space:* 44 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/simdutf/simdutf/archive/v9.0.0/simdutf-9.0.0.tar.gz
```

MD5 sum of `simdutf-9.0.0.tar.gz`: `a20af35e2a7c9737d97b7beae96e7146` (check with `md5sum simdutf-9.0.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf simdutf-9.0.0.tar.gz
cd "$(tar -tf simdutf-9.0.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install simdutf by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr  \
      -D CMAKE_BUILD_TYPE=Release   \
      -D BUILD_SHARED_LIBS=ON       \
      -G Ninja ..                   &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf simdutf-9.0.0.tar.gz | head -1 | cut -d/ -f1)"
```


### VTE-0.84.1

*BLFS 13.1 · ID `vte` · Stage E* · *Build time:* 0.7 SBU (using parallelism=4; with tests) · *Disk space:* 70 MB (with tests)

**Requires:** `libxml2`  
**Recommended (included):** `fast_float`, `fmt`, `icu`, `gnutls`, `glib2`, `gtk3`, `gtk4`, `simdutf`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.gnome.org/GNOME/vte/-/archive/0.84.1/vte-0.84.1.tar.gz
```

MD5 sum of `vte-0.84.1.tar.gz`: `9733f0218f72051999e42725fe5fbaa8` (check with `md5sum vte-0.84.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf vte-0.84.1.tar.gz
cd "$(tar -tf vte-0.84.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install VTE by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed -e "/docdir =/s@\$@/ 'vte-0.84.1'@" \
    -i ../doc/reference/meson.build     &&
meson configure -D docs=true            &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
rm -v /etc/profile.d/vte.*
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf vte-0.84.1.tar.gz | head -1 | cut -d/ -f1)"
```


### xfce4-terminal-1.2.0

*BLFS 13.1 · ID `xfce4-terminal` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 10 MB

**Requires:** `libxfce4ui`, `vte`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/apps/xfce4-terminal/1.2/xfce4-terminal-1.2.0.tar.xz
```

MD5 sum of `xfce4-terminal-1.2.0.tar.xz`: `1662d52f7ffdcfde7c4ef76fd2358947` (check with `md5sum xfce4-terminal-1.2.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-terminal-1.2.0.tar.xz
cd "$(tar -tf xfce4-terminal-1.2.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, work around a problem where functions from a package not in BLFS are used accidentally:

```bash
sed -e '570i #ifdef HAVE_GTK_LAYER_SHELL' \
    -e '574a #endif'                      \
    -i  terminal/terminal-window-dropdown.c
```

**[BUILDER]** — Install Xfce4 Terminal by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..      \
      --prefix=/usr \
      --buildtype=release &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-terminal-1.2.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Aspell-0.60.8.2

*BLFS 13.1 · ID `aspell` · Stage E* · *Build time:* 0.4 SBU · *Disk space:* 56 MB (Additional 8 MB for EN dictionary)

**Requires:** `which`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/aspell/aspell-0.60.8.2.tar.gz
wget https://ftp.gnu.org/gnu/aspell/dict/en/aspell6-en-2020.12.07-0.tar.bz2
```

MD5 sum of `aspell-0.60.8.2.tar.gz`: `bc3f30321db5d44f112ab66084421225` (check with `md5sum aspell-0.60.8.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf aspell-0.60.8.2.tar.gz
cd "$(tar -tf aspell-0.60.8.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Aspell by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
ln -svfn aspell-0.60 /usr/lib/aspell &&

install -v -m755 -d /usr/share/doc/aspell-0.60.8.2/aspell{,-dev}.html &&

install -v -m644 manual/aspell.html/* \
    /usr/share/doc/aspell-0.60.8.2/aspell.html &&

install -v -m644 manual/aspell-dev.html/* \
    /usr/share/doc/aspell-0.60.8.2/aspell-dev.html
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you do not plan to install Ispell, then copy the wrapper script ispell:

```bash
install -v -m 755 scripts/ispell /usr/bin/
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you do not plan to install Spell, then copy the wrapper script spell:

```bash
install -v -m 755 scripts/spell /usr/bin/
```

**Configure:**

**[BUILDER]** — After Aspell is installed, you must set up at least one dictionary. Install the English dictionary by running the following commands:

```bash
tar xf ../aspell6-en-2020.12.07-0.tar.bz2 &&
cd aspell6-en-2020.12.07-0                &&

./configure &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf aspell-0.60.8.2.tar.gz | head -1 | cut -d/ -f1)"
```


### enchant-2.8.19

*BLFS 13.1 · ID `enchant` · Stage E* · *Build time:* 0.2 SBU (add 0.8 SBU for tests) · *Disk space:* 69 MB (with tests)

**Requires:** `aspell`, `glib2`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/rrthomas/enchant/releases/download/v2.8.19/enchant-2.8.19.tar.gz
```

MD5 sum of `enchant-2.8.19.tar.gz`: `b06fe4ea79687202ec58ce58bd4f5867` (check with `md5sum enchant-2.8.19.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf enchant-2.8.19.tar.gz
cd "$(tar -tf enchant-2.8.19.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install enchant by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --disable-static  \
            --docdir=/usr/share/doc/enchant-2.8.19 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[BUILDER]** — You can test your installation and configuration by creating a test file and running the following commands (you can replace the en_GB dictionary by any other downloaded when installing Aspell-0.60.8.2):

```bash
cat > /tmp/test-enchant.txt << "EOF"
Tel me more abot linux
Ther ar so many commads
EOF

enchant-2 -d en_GB -l /tmp/test-enchant.txt &&
enchant-2 -d en_GB -a /tmp/test-enchant.txt
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf enchant-2.8.19.tar.gz | head -1 | cut -d/ -f1)"
```


### gspell-1.14.4

*BLFS 13.1 · ID `gspell` · Stage E* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 7.0 MB (with tests)

**Requires:** `enchant`, `icu`, `gtk3`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gspell/1.14/gspell-1.14.4.tar.xz
```

MD5 sum of `gspell-1.14.4.tar.xz`: `f2baf4a418c57e0dc044d50ffc0dcf62` (check with `md5sum gspell-1.14.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gspell-1.14.4.tar.xz
cd "$(tar -tf gspell-1.14.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install gspell by running the following commands:

```bash
mkdir gspell-build &&
cd    gspell-build &&

meson setup --prefix=/usr --buildtype=release -D gtk_doc=false .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gspell-1.14.4.tar.xz | head -1 | cut -d/ -f1)"
```


### gtksourceview4-4.8.4

*BLFS 13.1 · ID `gtksourceview4` · Stage E* · *Build time:* 0.1 SBU (with tests; both using parallelism=4) · *Disk space:* 71 MB (with tests)

**Requires:** `gtk3`  
**Recommended (included):** `glib2`, `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gtksourceview/4.8/gtksourceview-4.8.4.tar.xz
```

MD5 sum of `gtksourceview-4.8.4.tar.xz`: `2bf056caaae27654ec3a5930dd5597d3` (check with `md5sum gtksourceview-4.8.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gtksourceview-4.8.4.tar.xz
cd "$(tar -tf gtksourceview-4.8.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GtkSourceView by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gtksourceview-4.8.4.tar.xz | head -1 | cut -d/ -f1)"
```


### mousepad-0.7.0

*BLFS 13.1 · ID `mousepad` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 9.2 MB

**Requires:** `gtksourceview4`, `libxfce4ui`  
**Recommended (included):** `gspell`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/apps/mousepad/0.7/mousepad-0.7.0.tar.xz
```

MD5 sum of `mousepad-0.7.0.tar.xz`: `96c09736fd02da599ffedf215313328f` (check with `md5sum mousepad-0.7.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mousepad-0.7.0.tar.xz
cd "$(tar -tf mousepad-0.7.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Mousepad by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mousepad-0.7.0.tar.xz | head -1 | cut -d/ -f1)"
```


### libexif-0.6.26

*BLFS 13.1 · ID `libexif` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 24 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libexif/libexif/releases/download/v0.6.26/libexif-0.6.26.tar.bz2
```

MD5 sum of `libexif-0.6.26.tar.bz2`: `d659a750d1be6330105de54eb3bf627a` (check with `md5sum libexif-0.6.26.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libexif-0.6.26.tar.bz2
cd "$(tar -tf libexif-0.6.26.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libexif by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --with-doc-dir=/usr/share/doc/libexif-0.6.26 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libexif-0.6.26.tar.bz2 | head -1 | cut -d/ -f1)"
```


### ristretto-0.14.0

*BLFS 13.1 · ID `ristretto` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 5.5 MB

**Requires:** `libexif`, `libxfce4ui`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/apps/ristretto/0.14/ristretto-0.14.0.tar.xz
```

MD5 sum of `ristretto-0.14.0.tar.xz`: `63b94c3e3fab28c4533697f36ee6caa2` (check with `md5sum ristretto-0.14.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf ristretto-0.14.0.tar.xz
cd "$(tar -tf ristretto-0.14.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install ristretto by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf ristretto-0.14.0.tar.xz | head -1 | cut -d/ -f1)"
```


### xfce4-notifyd-0.9.7

*BLFS 13.1 · ID `xfce4-notifyd` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 12 MB

**Requires:** `libnotify`, `libxfce4ui`, `libcanberra`, `xfce4-dev-tools`, `xfce4-panel`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/apps/xfce4-notifyd/0.9/xfce4-notifyd-0.9.7.tar.bz2
```

MD5 sum of `xfce4-notifyd-0.9.7.tar.bz2`: `d5bfe1fd8e8da9d64367a1f520d88633` (check with `md5sum xfce4-notifyd-0.9.7.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-notifyd-0.9.7.tar.bz2
cd "$(tar -tf xfce4-notifyd-0.9.7.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install the Xfce4 Notification Daemon by running the following commands:

```bash
./configure --prefix=/usr --sysconfdir=/etc &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — *(Optional — skip if unsure)* You can test the notification daemon with the command notify-send, to be run in a graphical environment. But first, the daemon should be started:

```bash
/usr/lib/xfce4/notifyd/xfce4-notifyd &
notify-send -i info Information "Hi ${USER}, This is a Test"
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-notifyd-0.9.7.tar.bz2 | head -1 | cut -d/ -f1)"
```


### keybinder-3.0-0.3.2

*BLFS 13.1 · ID `keybinder3` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 2.6 MB

**Requires:** `gtk3`  
**Recommended (included):** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/kupferlauncher/keybinder/releases/download/keybinder-3.0-v0.3.2/keybinder-3.0-0.3.2.tar.gz
```

MD5 sum of `keybinder-3.0-0.3.2.tar.gz`: `97260321fda721fce799174ea6ba10cf` (check with `md5sum keybinder-3.0-0.3.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf keybinder-3.0-0.3.2.tar.gz
cd "$(tar -tf keybinder-3.0-0.3.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install keybinder-3.0 by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf keybinder-3.0-0.3.2.tar.gz | head -1 | cut -d/ -f1)"
```


### xfce4-pulseaudio-plugin-0.5.1

*BLFS 13.1 · ID `xfce4-pulseaudio-plugin` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 3.4 MB

**Requires:** `libnotify`, `pulseaudio`, `xfce4-panel`  
**Recommended (included):** `keybinder3`, `libcanberra`, `libxfce4windowing`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/panel-plugins/xfce4-pulseaudio-plugin/0.5/xfce4-pulseaudio-plugin-0.5.1.tar.xz
```

MD5 sum of `xfce4-pulseaudio-plugin-0.5.1.tar.xz`: `186a097794ced3612713c2098ec0b51c` (check with `md5sum xfce4-pulseaudio-plugin-0.5.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xfce4-pulseaudio-plugin-0.5.1.tar.xz
cd "$(tar -tf xfce4-pulseaudio-plugin-0.5.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install the Xfce4 Pulseaudio Plugin by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup  --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xfce4-pulseaudio-plugin-0.5.1.tar.xz | head -1 | cut -d/ -f1)"
```


### xarchiver-0.5.4.27

*BLFS 13.1 · ID `xarchiver` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 11 MB

**Requires:** `gtk3`, `intltool`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/ib/xarchiver/archive/0.5.4.27/xarchiver-0.5.4.27.tar.gz
```

MD5 sum of `xarchiver-0.5.4.27.tar.gz`: `8a6fb3ab5c0161e3fa05ec6a1faf2c12` (check with `md5sum xarchiver-0.5.4.27.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xarchiver-0.5.4.27.tar.gz
cd "$(tar -tf xarchiver-0.5.4.27.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — BLFS provides unzip as a symlink to bsdunzip from libarchive-3.8.9, but it doesn't work for xarchiver. Adapt xarchiver to use 7zip-26.02 for handling .zip files by default instead:

```bash
sed '/TOGGLE.*prefer_unzip/s/TRUE/FALSE/' -i src/pref_dialog.c
```

> **Side note (BLFS):** If you've already installed and run this package before (maybe in another distro if your /home is a partition shared with that distro), it's likely already configured to prefer unzip. Unset the Prefer unzip for zip files checkbox in the Action => Preferences dialog to change the configuration.

**[BUILDER]** — Install xarchiver by running the following commands:

```bash
./configure  --prefix=/usr               \
             --libexecdir=/usr/lib/xfce4 \
             --docdir=/usr/share/doc/xarchiver-0.5.4.27 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

> **Side note (BLFS):** This package installs icon files into the /usr/share/icons/hicolor hierarchy and desktop files into the /usr/share/applications hierarchy. You can improve system performance and memory usage by updating /usr/share/icons/hicolor/index.theme and /usr/share/applications/mimeinfo.cache. To perform the update you must have GTK-3.24.52 installed (for the icon cache) and desktop-file-utils-0.28 (for the desktop cache) and issue the following commands as the root user:

**[BUILDER]** — *(Optional — skip if unsure)* This package installs icon files into the /usr/share/icons/hicolor hierarchy and desktop files into the /usr/share/applications hierarchy. You can improve system performance and memory usage by updating /usr/share/icons/hicolor/index.theme and…

```bash
gtk-update-icon-cache -qtf /usr/share/icons/hicolor &&
update-desktop-database -q
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xarchiver-0.5.4.27.tar.gz | head -1 | cut -d/ -f1)"
```


### libassuan-3.0.2

*BLFS 13.1 · ID `libassuan` · Stage E* · *Build time:* 0.1 SBU (with tests and html documentation) · *Disk space:* 6.5 MB (with tests, add 3.4 MB for pdf documentation)

**Requires:** `libgpg-error`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/libassuan/libassuan-3.0.2.tar.bz2
```

MD5 sum of `libassuan-3.0.2.tar.bz2`: `c6f1bf4bd2aaa79cd1635dcc070ba51a` (check with `md5sum libassuan-3.0.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libassuan-3.0.2.tar.bz2
cd "$(tar -tf libassuan-3.0.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libassuan by running the following commands:

```bash
./configure --prefix=/usr &&
make                      &&

make -C doc html                                                       &&
makeinfo --html --no-split -o doc/assuan_nochunks.html doc/assuan.texi &&
makeinfo --plaintext       -o doc/assuan.txt           doc/assuan.texi
```

**[BUILDER]** — *(Optional — skip if unsure)* The above commands build the documentation in html and plaintext formats. If you wish to build alternate formats of the documentation, you must have texlive-20260301-source installed and issue the following commands:

```bash
make -C doc pdf ps
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&

install -v -dm755   /usr/share/doc/libassuan-3.0.2/html &&
install -v -m644 doc/assuan.html/* \
                    /usr/share/doc/libassuan-3.0.2/html &&
install -v -m644 doc/assuan_nochunks.html \
                    /usr/share/doc/libassuan-3.0.2      &&
install -v -m644 doc/assuan.{txt,texi} \
                    /usr/share/doc/libassuan-3.0.2
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built alternate formats of the documentation, install them by running the following commands as the root user:

```bash
install -v -m644  doc/assuan.{pdf,ps,dvi} \
                  /usr/share/doc/libassuan-3.0.2
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libassuan-3.0.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libksba-1.8.0

*BLFS 13.1 · ID `libksba` · Stage E* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 12 MB (with tests)

**Requires:** `libgpg-error`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/libksba/libksba-1.8.0.tar.bz2
```

MD5 sum of `libksba-1.8.0.tar.bz2`: `182951961170c12f6569454717a1383a` (check with `md5sum libksba-1.8.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libksba-1.8.0.tar.bz2
cd "$(tar -tf libksba-1.8.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Libksba by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libksba-1.8.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### npth-1.8

*BLFS 13.1 · ID `npth` · Stage E* · *Build time:* less than 0.1 SBU (with checks) · *Disk space:* 2.9 MB (with checks)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/npth/npth-1.8.tar.bz2
```

MD5 sum of `npth-1.8.tar.bz2`: `cb4fc0402be5ba67544e499cb2c1a74d` (check with `md5sum npth-1.8.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf npth-1.8.tar.bz2
cd "$(tar -tf npth-1.8.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install NPth by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf npth-1.8.tar.bz2 | head -1 | cut -d/ -f1)"
```


### lmdb-1.0.1

*BLFS 13.1 · ID `lmdb` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 8.7 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://git.openldap.org/openldap/openldap/-/archive/LMDB_1.0.1/openldap-LMDB_1.0.1.tar.bz2
```

MD5 sum of `openldap-LMDB_1.0.1.tar.bz2`: `f060b9e036cd5d998b7b3ca1498d7715` (check with `md5sum openldap-LMDB_1.0.1.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf openldap-LMDB_1.0.1.tar.bz2
cd "$(tar -tf openldap-LMDB_1.0.1.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install lmdb by running the following commands:

```bash
cd libraries/liblmdb &&
make                 &&
sed -i 's| liblmdb.a||' Makefile
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make prefix=/usr install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf openldap-LMDB_1.0.1.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Cyrus SASL-2.1.28

*BLFS 13.1 · ID `cyrus-sasl` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 28 MB

**Recommended (included):** `lmdb`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/cyrusimap/cyrus-sasl/releases/download/cyrus-sasl-2.1.28/cyrus-sasl-2.1.28.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/cyrus-sasl-2.1.28-gcc15_fixes-1.patch
```

MD5 sum of `cyrus-sasl-2.1.28.tar.gz`: `6f228a692516f5318a64505b46966cfa` (check with `md5sum cyrus-sasl-2.1.28.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cyrus-sasl-2.1.28.tar.gz
cd "$(tar -tf cyrus-sasl-2.1.28.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** This package does not support parallel build.

**[BUILDER]** — First, fix the package to be compatible with gcc-15 and later:

```bash
patch -Np1 -i ../cyrus-sasl-2.1.28-gcc15_fixes-1.patch &&
autoreconf -fiv
```

**[BUILDER]** — Also, fix a problem revealed by gcc-14 and later:

```bash
sed '/saslint/a #include <time.h>'       -i lib/saslutil.c &&
sed '/plugin_common/a #include <time.h>' -i plugins/cram.c
```

**[BUILDER]** — Install Cyrus SASL by running the following commands:

```bash
./configure --prefix=/usr                       \
            --sysconfdir=/etc                   \
            --enable-auth-sasldb                \
            --with-dblib=lmdb                   \
            --with-dbpath=/var/lib/sasl/sasldb2 \
            --with-sphinx-build=no              \
            --with-saslauthd=/var/run/saslauthd &&
make -j1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
install -v -dm755                          /usr/share/doc/cyrus-sasl-2.1.28/html &&
install -v -m644  saslauthd/LDAP_SASLAUTHD /usr/share/doc/cyrus-sasl-2.1.28      &&
install -v -m644  doc/legacy/*.html        /usr/share/doc/cyrus-sasl-2.1.28/html &&
install -v -dm700 /var/lib/sasl
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you need to run the saslauthd daemon at system startup, install the saslauthd.service unit included in the BLFS Systemd Units package using the following command:

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-saslauthd
```

> **Side note (BLFS):** You'll need to modify /etc/default/saslauthd and modify the MECHANISM parameter with your desired authentication mechanism. The default authentication mechanism is "shadow".

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cyrus-sasl-2.1.28.tar.gz | head -1 | cut -d/ -f1)"
```


### OpenLDAP-2.7.0

*BLFS 13.1 · ID `openldap` · Stage E* · *Build time:* 0.3 SBU (client), 0.8 SBU (server) · *Disk space:* 108 MB (client and server)

**Recommended (included):** `cyrus-sasl`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.openldap.org/software/download/OpenLDAP/openldap-release/openldap-2.7.0.tgz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/openldap-2.7.0-consolidated-1.patch
```

MD5 sum of `openldap-2.7.0.tgz`: `fcb40191baba83c1f237d79f85835283` (check with `md5sum openldap-2.7.0.tgz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf openldap-2.7.0.tgz
cd "$(tar -tf openldap-2.7.0.tgz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node: client libraries only.** GnuPG only needs OpenLDAP's client libraries. Follow the book's client-only instructions and skip the `slapd` server parts: the `ldap` user, the server build and configuration, and `make install-slapd`. Check: `ls /usr/lib/libldap.so /usr/lib/liblber.so`.

**Build and install:**

> **Side note (BLFS):** If you only need to install the client side ldap* binaries, corresponding man pages, libraries and header files (referred to as a client-only install), issue these commands instead of the following ones (no test suite available): Then, as the root user:

**[BUILDER]** — *(Optional — skip if unsure)* If you only need to install the client side ldap* binaries, corresponding man pages, libraries and header files (referred to as a client-only install), issue these commands instead of the following ones (no test suite available): Then, as the root user:

```bash
patch -Np1 -i ../openldap-2.7.0-consolidated-1.patch &&
autoconf &&

./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --disable-static  \
            --enable-dynamic  \
            --disable-debug   \
            --disable-slapd   &&

make depend &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you only need to install the client side ldap* binaries, corresponding man pages, libraries and header files (referred to as a client-only install), issue these commands instead of the following ones (no test suite available): Then, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — There should be a dedicated user and group to take control of the slapd daemon after it is started. Issue the following commands as the root user:

```bash
groupadd -g 83 ldap &&
useradd  -c "OpenLDAP Daemon Owner" \
         -d /var/lib/openldap -u 83 \
         -g ldap -s /bin/false ldap
```

**[BUILDER]** — Install OpenLDAP by running the following commands:

```bash
patch -Np1 -i ../openldap-2.7.0-consolidated-1.patch &&
autoconf &&

./configure --prefix=/usr         \
            --sysconfdir=/etc     \
            --localstatedir=/var  \
            --libexecdir=/usr/lib \
            --disable-static      \
            --disable-debug       \
            --with-tls=openssl    \
            --with-cyrus-sasl     \
            --without-systemd     \
            --enable-dynamic      \
            --enable-crypt        \
            --enable-spasswd      \
            --enable-slapd        \
            --enable-modules      \
            --enable-rlookups     \
            --enable-backends=mod \
            --disable-sql         \
            --disable-wt          \
            --enable-overlays=mod &&

make depend &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&

sed -e "s/\.la/.so/" -i /etc/openldap/slapd.{conf,ldif}{,.default} &&

install -v -dm700 -o ldap -g ldap /var/lib/openldap     &&

install -v -dm700 -o ldap -g ldap /etc/openldap/slapd.d &&
chmod   -v    640     /etc/openldap/slapd.{conf,ldif}   &&
chown   -v  root:ldap /etc/openldap/slapd.{conf,ldif}   &&

install -v -dm755 /usr/share/doc/openldap-2.7.0 &&
cp      -vfr      doc/{drafts,rfc,guide} \
                  /usr/share/doc/openldap-2.7.0
```

**Configure:**

> **Warning (BLFS):** The instructions above install an empty LDAP structure and a default /etc/openldap/slapd.conf file, which are suitable for testing the build and other packages using LDAP. Do not use them on a production server.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To automate the startup of the LDAP server at system bootup, install the slapd.service unit included in the BLFS Systemd Units package using the following command:

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-slapd
```

> **Side note (BLFS):** You'll need to modify /etc/default/slapd to include the parameters needed for your specific configuration. See the slapd man page for parameter information.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Start the LDAP server using systemctl:

```bash
systemctl start slapd
```

**[BUILDER]** — Verify access to the LDAP server with the following command:

```bash
ldapsearch -x -b '' -s base '(objectclass=*)' namingContexts
```

*Example only — don't run:* The expected result is:

```text
# extended LDIF
#
# LDAPv3
# base <> with scope baseObject
# filter: (objectclass=*)
# requesting: namingContexts
#

#
dn:
namingContexts: dc=my-domain,dc=com

# search result
search: 2
result: 0 Success

# numResponses: 2
# numEntries: 1
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf openldap-2.7.0.tgz | head -1 | cut -d/ -f1)"
```


### pinentry-1.3.3

*BLFS 13.1 · ID `pinentry` · Stage E* · *Build time:* 0.2 SBU · *Disk space:* 8.4 MB

**Requires:** `libassuan`, `libgpg-error`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/pinentry/pinentry-1.3.3.tar.bz2
```

MD5 sum of `pinentry-1.3.3.tar.bz2`: `59a65644180ac2a43a1235d698515b36` (check with `md5sum pinentry-1.3.3.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pinentry-1.3.3.tar.bz2
cd "$(tar -tf pinentry-1.3.3.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install PIN-Entry by running the following commands:

```bash
./configure --prefix=/usr          \
            --enable-pinentry-tty  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pinentry-1.3.3.tar.bz2 | head -1 | cut -d/ -f1)"
```


### GnuPG-2.5.21

*BLFS 13.1 · ID `gnupg2` · Stage E* · *Build time:* 0.7 SBU (with tests; both using parallelism=4) · *Disk space:* 181 MB (with tests)

**Requires:** `libassuan`, `libgcrypt`, `libksba`, `npth`, `openldap`  
**Recommended (included):** `gnutls`, `pinentry`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/gnupg/gnupg-2.5.21.tar.bz2
```

MD5 sum of `gnupg-2.5.21.tar.bz2`: `39311d55044c9548b5eb8f53466a86b5` (check with `md5sum gnupg-2.5.21.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gnupg-2.5.21.tar.bz2
cd "$(tar -tf gnupg-2.5.21.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GnuPG by running the following commands:

```bash
mkdir build &&
cd    build &&

../configure --prefix=/usr        \
             --localstatedir=/var \
             --sysconfdir=/etc    \
             --docdir=/usr/share/doc/gnupg-2.5.21 &&
make &&

makeinfo --html --no-split -I doc -o doc/gnupg_nochunks.html ../doc/gnupg.texi &&
makeinfo --plaintext       -I doc -o doc/gnupg.txt           ../doc/gnupg.texi &&
make -C doc html
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have texlive-20260301-source installed and you wish to create documentation in the pdf format, issue the following command:

```bash
make -C doc pdf
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Note that if you have already installed <application>GnuPG</application>, the instructions below will overwrite <filename>/usr/share/man/man1/gpg-zip.1</filename>. Now, as the root user:

```bash
make install &&

install -v -m755 -d /usr/share/doc/gnupg-2.5.21/html            &&
install -v -m644    doc/gnupg_nochunks.html \
                    /usr/share/doc/gnupg-2.5.21/html/gnupg.html &&
install -v -m644    ../doc/*.texi doc/gnupg.txt \
                    /usr/share/doc/gnupg-2.5.21 &&
install -v -m644    doc/gnupg.html/* \
                    /usr/share/doc/gnupg-2.5.21/html
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If you created the pdf format of the documentation, install them using the following command as the root user:

```bash
install -v -m644 doc/gnupg.pdf \
                 /usr/share/doc/gnupg-2.5.21
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gnupg-2.5.21.tar.bz2 | head -1 | cut -d/ -f1)"
```


### libsecret-0.21.7

*BLFS 13.1 · ID `libsecret` · Stage E* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 11 MB (with tests)

**Requires:** `glib2`  
**Recommended (included):** `libgcrypt`, `vala`  
**Needed at runtime:** `gnome-keyring`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libsecret/0.21/libsecret-0.21.7.tar.xz
```

MD5 sum of `libsecret-0.21.7.tar.xz`: `7a938a802a3c17df441fbd0358866e99` (check with `md5sum libsecret-0.21.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libsecret-0.21.7.tar.xz
cd "$(tar -tf libsecret-0.21.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libsecret by running the following commands:

```bash
mkdir bld &&
cd    bld &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D gtk_doc=false    \
            ..                  &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "s/api_version_major/'0.21.7'/"            \
    -i ../docs/reference/libsecret/meson.build &&
meson configure -D gtk_doc=true                &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libsecret-0.21.7.tar.xz | head -1 | cut -d/ -f1)"
```


### Gcr-4.4.0.1

*BLFS 13.1 · ID `gcr4` · Stage E* · *Build time:* 0.1 SBU (with tests; both using parallelism=4) · *Disk space:* 26 MB (with tests)

**Requires:** `glib2`, `libgcrypt`, `p11-kit`  
**Recommended (included):** `gnupg2`, `gtk4`, `libsecret`, `libxslt`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gcr/4.4/gcr-4.4.0.1.tar.xz
```

MD5 sum of `gcr-4.4.0.1.tar.xz`: `01da4445b5b16801c6dcc7d8945b4cc4` (check with `md5sum gcr-4.4.0.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gcr-4.4.0.1.tar.xz
cd "$(tar -tf gcr-4.4.0.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** Both gcr-3 and gcr-4 are coinstallable. This version of the package is used to support GTK-4 applications, such as gnome-shell-50.4 and Epiphany-50.6.

**[BUILDER]** — Install Gcr by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D gtk_doc=false    \
            ..                  &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed -e "/install_dir/s@,\$@ / 'gcr-4.4.0.1'&@" \
    -i ../docs/*/meson.build                 &&
meson configure -D gtk_doc=true              &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gcr-4.4.0.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libcdio-2.1.0

*BLFS 13.1 · ID `libcdio` · Stage E* · *Build time:* 0.2 SBU (using parallelism=4; both packages, including checks) · *Disk space:* 53 MB (both packages, including checks)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/libcdio/libcdio-2.1.0.tar.bz2
wget https://ftp.gnu.org/gnu/libcdio/libcdio-paranoia-10.2+2.0.2.tar.bz2
```

MD5 sum of `libcdio-2.1.0.tar.bz2`: `aa7629e8f73662a762f64c444b901055` (check with `md5sum libcdio-2.1.0.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libcdio-2.1.0.tar.bz2
cd "$(tar -tf libcdio-2.1.0.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — *(Optional — skip if unsure)* If you are building on an i686 system, fix a build issue caused by large file support: _cdio_generic.c:63:20: error: implicit declaration of function ‘lseek64’

```bash
case $(uname -m) in
   i?86)
      sed '/CDIO_LSEEK/s/lseek64/lseek/'  -i lib/driver/_cdio_generic.c &&
      sed '/CDIO_FSEEK/s/fseeko64/fseek/' -i lib/driver/_cdio_stdio.c   ;;
esac
```

**[BUILDER]** — Install libcdio by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Now install libcdio-paranoia:

```bash
tar -xf ../libcdio-paranoia-10.2+2.0.2.tar.bz2 &&
cd libcdio-paranoia-10.2+2.0.2 &&

./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libcdio-2.1.0.tar.bz2 | head -1 | cut -d/ -f1)"
```


### gsettings-desktop-schemas-50.1

*BLFS 13.1 · ID `gsettings-desktop-schemas` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 17 MB

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gsettings-desktop-schemas/50/gsettings-desktop-schemas-50.1.tar.xz
```

MD5 sum of `gsettings-desktop-schemas-50.1.tar.xz`: `b3851a1d2dd684f7ea1a1d032e2a7dfb` (check with `md5sum gsettings-desktop-schemas-50.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gsettings-desktop-schemas-50.1.tar.xz
cd "$(tar -tf gsettings-desktop-schemas-50.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GSettings Desktop Schemas by running the following commands:

```bash
sed -i -r 's:"(/system):"/org/gnome\1:g' schemas/*.in &&

mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

```bash
glib-compile-schemas /usr/share/glib-2.0/schemas
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gsettings-desktop-schemas-50.1.tar.xz | head -1 | cut -d/ -f1)"
```


### glib-networking-2.80.1

*BLFS 13.1 · ID `glib-networking` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 5.9 MB (with tests)

**Requires:** `glib2`, `gnutls`  
**Recommended (included):** `gsettings-desktop-schemas`, `make-ca`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/glib-networking/2.80/glib-networking-2.80.1.tar.xz
```

MD5 sum of `glib-networking-2.80.1.tar.xz`: `405e6c058723217a1307ba8415615f9d` (check with `md5sum glib-networking-2.80.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glib-networking-2.80.1.tar.xz
cd "$(tar -tf glib-networking-2.80.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GLib Networking by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup             \
   --prefix=/usr        \
   --buildtype=release  \
   -D libproxy=disabled \
   .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glib-networking-2.80.1.tar.xz | head -1 | cut -d/ -f1)"
```


### libsoup-3.6.6

*BLFS 13.1 · ID `libsoup3` · Stage E* · *Build time:* 0.4 SBU (Using parallelism=4; with tests) · *Disk space:* 42 MB (with tests)

**Requires:** `glib-networking`, `libpsl`, `libxml2`, `nghttp2`  
**Recommended (included):** `glib2`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libsoup/3.6/libsoup-3.6.6.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/libsoup-3.6.6-upstream_fixes-1.patch
```

MD5 sum of `libsoup-3.6.6.tar.xz`: `9e07742595800ecf301eafb52300dd89` (check with `md5sum libsoup-3.6.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libsoup-3.6.6.tar.xz
cd "$(tar -tf libsoup-3.6.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix a security vulnerability that could lead to credential leakage:

```bash
patch -Np1 -i ../libsoup-3.6.6-upstream_fixes-1.patch
```

**[BUILDER]** — *(Optional — skip if unsure)* Fix the installation path of API documentation:

```bash
sed 's/apiversion/soup_version/' -i docs/reference/meson.build
```

**[BUILDER]** — Install libsoup3 by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr          \
            --buildtype=release    \
            --wrap-mode=nofallback \
            ..                     &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libsoup-3.6.6.tar.xz | head -1 | cut -d/ -f1)"
```


### cryptsetup-2.8.7

*BLFS 13.1 · ID `cryptsetup` · Stage E* · *Build time:* 0.2 SBU (add 19 SBU for tests) · *Disk space:* 35 MB (add 5 MB for tests)

**Requires:** `json-c`, `lvm2`, `popt`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.kernel.org/pub/linux/utils/cryptsetup/v2.8/cryptsetup-2.8.7.tar.xz
```

MD5 sum of `cryptsetup-2.8.7.tar.xz`: `a9a19068e4db32f77c0ab95c378ab290` (check with `md5sum cryptsetup-2.8.7.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf cryptsetup-2.8.7.tar.xz
cd "$(tar -tf cryptsetup-2.8.7.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install cryptsetup by running the following commands:

```bash
./configure --prefix=/usr       \
            --disable-ssh-token \
            --disable-asciidoc  &&
make
```

*Example only — don't run:* To test the result, issue as the root user: make check. Some tests will fail if appropriate kernel configuration options are not set. Some additional options that may be needed for tests are: CONFIG_SCSI_LOWLEVEL, CONFIG_SCSI_DEBUG,…

```text
CONFIG_SCSI_LOWLEVEL,
CONFIG_SCSI_DEBUG,
CONFIG_BLK_DEV_DM_BUILTIN,
CONFIG_CRC_T10DIF,
CONFIG_CRYPTO_USER,
CONFIG_CRYPTO_CRYPTD,
CONFIG_CRYPTO_LRW,
CONFIG_CRYPTO_XTS,
CONFIG_CRYPTO_ESSIV,
CONFIG_CRYPTO_AES_TI,
CONFIG_CRYPTO_AES_NI_INTEL,
CONFIG_CRYPTO_BLOWFISH,
CONFIG_CRYPTO_CAST5,
CONFIG_CRYPTO_SERPENT,
CONFIG_CRYPTO_SERPENT_SSE2_X86_64,
CONFIG_CRYPTO_SERPENT_AVX_X86_64,
CONFIG_CRYPTO_SERPENT_AVX2_X86_64, and
CONFIG_CRYPTO_TWOFISH_X86_64
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf cryptsetup-2.8.7.tar.xz | head -1 | cut -d/ -f1)"
```


### keyutils-1.6.3

*BLFS 13.1 · ID `keyutils` · Stage E* · *Build time:* less than 0.1 SBU (add 0.4 SBU for tests) · *Disk space:* 2.6 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://git.kernel.org/pub/scm/linux/kernel/git/dhowells/keyutils.git/snapshot/keyutils-1.6.3.tar.gz
```

MD5 sum of `keyutils-1.6.3.tar.gz`: `6b70b2b381c1b6d9adfaf66d5d3e7c00` (check with `md5sum keyutils-1.6.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf keyutils-1.6.3.tar.gz
cd "$(tar -tf keyutils-1.6.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install keyutils by running the following commands:

```bash
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make NO_ARLIB=1 LIBDIR=/usr/lib BINDIR=/usr/bin SBINDIR=/usr/sbin install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* The test suite can only run after installing this package. A support file in the test suite needs to be adapted for File 5.48 or newer. To test the results, issue, as the root user:

```bash
sed 's/\$\$/self/' -i tests/toolbox.inc.sh &&
make -k test
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf keyutils-1.6.3.tar.gz | head -1 | cut -d/ -f1)"
```


### libatasmart-0.19

*BLFS 13.1 · ID `libatasmart` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 3 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://0pointer.de/public/libatasmart-0.19.tar.xz
```

MD5 sum of `libatasmart-0.19.tar.xz`: `53afe2b155c36f658e121fe6def33e77` (check with `md5sum libatasmart-0.19.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libatasmart-0.19.tar.xz
cd "$(tar -tf libatasmart-0.19.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libatasmart by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make docdir=/usr/share/doc/libatasmart-0.19 install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libatasmart-0.19.tar.xz | head -1 | cut -d/ -f1)"
```


### libbytesize-2.12

*BLFS 13.1 · ID `libbytesize` · Stage E* · *Build time:* less than 0.1 SBU (including tests) · *Disk space:* 3.6 MB

**Requires:** `pygments`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/storaged-project/libbytesize/releases/download/2.12/libbytesize-2.12.tar.gz
```

MD5 sum of `libbytesize-2.12.tar.gz`: `5314b773b20d1f3acdf3b2bf0c92549f` (check with `md5sum libbytesize-2.12.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libbytesize-2.12.tar.gz
cd "$(tar -tf libbytesize-2.12.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libbytesize by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libbytesize-2.12.tar.gz | head -1 | cut -d/ -f1)"
```


### libnvme-1.16.2

*BLFS 13.1 · ID `libnvme` · Stage E* · *Build time:* 0.1 SBU (including tests) · *Disk space:* 34 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/linux-nvme/libnvme/archive/v1.16.2/libnvme-1.16.2.tar.gz
```

MD5 sum of `libnvme-1.16.2.tar.gz`: `a6554fb50022d762021fc1e949e01520` (check with `md5sum libnvme-1.16.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libnvme-1.16.2.tar.gz
cd "$(tar -tf libnvme-1.16.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libnvme by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release -D libdbus=auto .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libnvme-1.16.2.tar.gz | head -1 | cut -d/ -f1)"
```


### libblockdev-3.5.0

*BLFS 13.1 · ID `libblockdev` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 19 MB

**Requires:** `glib2`  
**Recommended (included):** `cryptsetup`, `keyutils`, `libatasmart`, `libbytesize`, `libnvme`, `lvm2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/storaged-project/libblockdev/releases/download/3.5.0/libblockdev-3.5.0.tar.gz
```

MD5 sum of `libblockdev-3.5.0.tar.gz`: `68448042ea0a2073098fc4ae37b01cbf` (check with `md5sum libblockdev-3.5.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libblockdev-3.5.0.tar.gz
cd "$(tar -tf libblockdev-3.5.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libblockdev by running the following commands:

```bash
./configure --prefix=/usr      \
            --sysconfdir=/etc  \
            --with-python3     \
            --without-escrow   \
            --without-gtk-doc  \
            --without-lvm      \
            --without-lvm_dbus \
            --without-nvdimm   \
            --without-tools    \
            --without-smartmontools &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libblockdev-3.5.0.tar.gz | head -1 | cut -d/ -f1)"
```


### UDisks-2.11.2

*BLFS 13.1 · ID `udisks2` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 68 MB (with tests)

**Requires:** `libblockdev`, `libgudev`, `polkit`  
**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/storaged-project/udisks/releases/download/udisks-2.11.2/udisks-2.11.2.tar.bz2
```

MD5 sum of `udisks-2.11.2.tar.bz2`: `9e8e8c7f43257bc501b4896f43db9eb8` (check with `md5sum udisks-2.11.2.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf udisks-2.11.2.tar.bz2
cd "$(tar -tf udisks-2.11.2.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install UDisks by running the following commands:

```bash
./configure --prefix=/usr        \
            --sysconfdir=/etc    \
            --localstatedir=/var \
            --disable-static     \
            --enable-available-modules &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf udisks-2.11.2.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Gvfs-1.60.2

*BLFS 13.1 · ID `gvfs` · Stage E* · *Build time:* 0.1 SBU (using parallelism=4) · *Disk space:* 36 MB

**Requires:** `glib2`, `gcr4`, `libusb`, `libsecret`  
**Recommended (included):** `gtk3`, `libcdio`, `libgudev`, `libsoup3`, `udisks2`  
**Needed at runtime:** `systemd`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gvfs/1.60/gvfs-1.60.2.tar.xz
```

MD5 sum of `gvfs-1.60.2.tar.xz`: `467f7d017234e5aab24d8e0a4e09deff` (check with `md5sum gvfs-1.60.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gvfs-1.60.2.tar.xz
cd "$(tar -tf gvfs-1.60.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Gvfs by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup               \
      --prefix=/usr       \
      --buildtype=release \
      -D onedrive=false   \
      -D fuse=false       \
      -D gphoto2=false    \
      -D afc=false        \
      -D bluray=false     \
      -D nfs=false        \
      -D mtp=false        \
      -D smb=false        \
      -D dnssd=false      \
      -D goa=false        \
      ..                  &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

```bash
glib-compile-schemas /usr/share/glib-2.0/schemas
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gvfs-1.60.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Lynx-2.9.3

*BLFS 13.1 · ID `lynx` · Stage E* · *Build time:* 0.3 SBU · *Disk space:* 26 MB

**Recommended (included):** `brotli`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://invisible-mirror.net/archives/lynx/tarballs/lynx2.9.3.tar.bz2
```

MD5 sum of `lynx2.9.3.tar.bz2`: `faedd64b8e3cb87ae41197340cc3016a` (check with `md5sum lynx2.9.3.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lynx2.9.3.tar.bz2
cd "$(tar -tf lynx2.9.3.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Lynx by running the following commands:

```bash
./configure --prefix=/usr           \
            --sysconfdir=/etc/lynx  \
            --with-zlib             \
            --with-bzlib            \
            --with-ssl              \
            --with-screen=ncursesw  \
            --enable-ipv6           \
            --enable-locale-charset \
            --enable-nls            \
            --datadir=/usr/share/doc/lynx-2.9.3 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install-full
chgrp -v -R root /usr/share/doc/lynx-2.9.3/lynx_doc
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The proper way to get the display character set is to examine the current locale. However, Lynx does not do this by default. As the root user, change this setting:

```bash
sed -e '/#LOCALE/     a LOCALE_CHARSET:TRUE'     \
    -i /etc/lynx/lynx.cfg
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The built-in editor in Lynx locale-wrong-multibyte-characters. This issue manifests itself in multibyte locales, e.g., as the Backspace key not erasing non-ASCII characters properly, and as incorrect data being sent to the network when one edits the…

```bash
sed -e '/#DEFAULT_ED/ a DEFAULT_EDITOR:vi'       \
    -i /etc/lynx/lynx.cfg
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — By default, Lynx doesn't save cookies between sessions. Again as the root user, change this setting:

```bash
sed -e '/#PERSIST/    a PERSISTENT_COOKIES:TRUE' \
    -i /etc/lynx/lynx.cfg
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lynx2.9.3.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xmlto-0.0.29

*BLFS 13.1 · ID `xmlto` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 1.9 MB (with tests)

**Requires:** `DocBook`, `docbook-xsl`, `libxslt`

**[BUILDER]** — Download:

```bash
cd ~/src
wget -O xmlto-0.0.29.tar.gz https://deb.debian.org/debian/pool/main/x/xmlto/xmlto_0.0.29.orig.tar.bz2
```

MD5 sum of `xmlto-0.0.29.tar.gz`: `9d9e9b2ebfca1e453f5e1599b82c48cc` (check with `md5sum xmlto-0.0.29.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xmlto-0.0.29.tar.gz
cd "$(tar -tf xmlto-0.0.29.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node download fix.** pagure.io no longer serves xmlto. This is Debian's copy of the official 0.0.29 release tarball (bz2 inside; `tar` detects it), with a ready `configure`.

**Build and install:**

**[BUILDER]** — Install xmlto by running the following commands:

```bash
autoreconf -fiv                                  &&
LINKS="/usr/bin/links" ./configure --prefix=/usr &&

make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xmlto-0.0.29.tar.gz | head -1 | cut -d/ -f1)"
```


### xdg-utils-1.2.1

*BLFS 13.1 · ID `xdg-utils` · Stage E* · *Build time:* 2.5 SBU (with tests) · *Disk space:* 3.3 MB (with tests)

**Requires:** `xmlto`, `lynx`  
**Needed at runtime:** `xorg7-app`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/xdg/xdg-utils/-/archive/v1.2.1/xdg-utils-v1.2.1.tar.gz
```

MD5 sum of `xdg-utils-v1.2.1.tar.gz`: `4c72585a98ba8f775cb9e72b066cc0df` (check with `md5sum xdg-utils-v1.2.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xdg-utils-v1.2.1.tar.gz
cd "$(tar -tf xdg-utils-v1.2.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Compile xdg-utils with the following commands:

```bash
./configure --prefix=/usr &&
make
```

> **Warning (BLFS):** The tests for the scripts must be made from an X-Window based session. There are several run-time requirements to run the tests including a browser and an MTA. Running the tests as root user is not recommended.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now install it as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xdg-utils-v1.2.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Xdg-user-dirs-0.20

*BLFS 13.1 · ID `xdg-user-dirs` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 3.6 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/xdg/xdg-user-dirs/-/archive/v0.20/xdg-user-dirs-v0.20.tar.gz
```

MD5 sum of `xdg-user-dirs-v0.20.tar.gz`: `a80c6f2cc9fd3d9870fcda76d73ce3e6` (check with `md5sum xdg-user-dirs-v0.20.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xdg-user-dirs-v0.20.tar.gz
cd "$(tar -tf xdg-user-dirs-v0.20.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xdg-user-dirs by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D docs=false       \
            .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xdg-user-dirs-v0.20.tar.gz | head -1 | cut -d/ -f1)"
```


### adwaita-icon-theme-50.0

*BLFS 13.1 · ID `adwaita-icon-theme` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 31 MB

**Requires:** `gtk3`, `librsvg`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/adwaita-icon-theme/50/adwaita-icon-theme-50.0.tar.xz
```

MD5 sum of `adwaita-icon-theme-50.0.tar.xz`: `a03d8d68377a88fcf06e090ba6a6ec2f` (check with `md5sum adwaita-icon-theme-50.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf adwaita-icon-theme-50.0.tar.xz
cd "$(tar -tf adwaita-icon-theme-50.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Adwaita Icon Theme by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Remove any old icons and install the new ones. As the root user:

```bash
rm -rf /usr/share/icons/Adwaita/ &&
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf adwaita-icon-theme-50.0.tar.xz | head -1 | cut -d/ -f1)"
```


### gnome-themes-extra-3.28

*BLFS 13.1 · ID `gnome-themes-extra` · Stage E* · *Build time:* 0.3 SBU · *Disk space:* 40 MB

**Requires:** `gtk3`, `librsvg`, `intltool`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gnome-themes-extra/3.28/gnome-themes-extra-3.28.tar.xz
```

MD5 sum of `gnome-themes-extra-3.28.tar.xz`: `f9f2c6c521948da427f702372e16f826` (check with `md5sum gnome-themes-extra-3.28.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gnome-themes-extra-3.28.tar.xz
cd "$(tar -tf gnome-themes-extra-3.28.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GNOME Themes Extra by running the following commands:

```bash
./configure --prefix=/usr --disable-gtk2-engine &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gnome-themes-extra-3.28.tar.xz | head -1 | cut -d/ -f1)"
```


### TTF and OTF fonts

*BLFS 13.1 · ID `TTF-and-OTF-fonts` · Stage E*

**Configure:**

**[TACHYON CHROOT]** *(root; any folder)* — As a font installation example, consider the installation of the dejavu-fonts. In this particular package, the TTF files are in a subdirectory. From the unpacked source directory, run the following commands as the root user:

```bash
install -v -d -m755 /usr/share/fonts/dejavu &&
install -v -m644 ttf/*.ttf /usr/share/fonts/dejavu &&
fc-cache -v /usr/share/fonts/dejavu
```

> **Side note (BLFS):** Installation of the dejavu-fonts used to be strongly recommended, but the noto-fonts will be used in preference if both have been installed. The only likely reason to now prefer a DejaVu font is that DejaVu-Serif has an open 'g' (Both DejaVu Sans and Noto Sans also use an open 'g'). Other than that, Noto is more up to date with fuller coverage.


### libmbim-1.34.0

*BLFS 13.1 · ID `libmbim` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 23 MB (with tests)

**Recommended (included):** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/mobile-broadband/libmbim/-/archive/1.34.0/libmbim-1.34.0.tar.gz
```

MD5 sum of `libmbim-1.34.0.tar.gz`: `e5c2b38c6a79a047b93cb0c9510bd91f` (check with `md5sum libmbim-1.34.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libmbim-1.34.0.tar.gz
cd "$(tar -tf libmbim-1.34.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libmbim by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=/usr            \
      --buildtype=release      \
      -D bash_completion=false \
      -D man=false             &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libmbim-1.34.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libqmi-1.38.0

*BLFS 13.1 · ID `libqmi` · Stage E* · *Build time:* 0.4 SBU (Using parallelism=4; with tests) · *Disk space:* 75 MB (with tests)

**Requires:** `glib2`, `libgudev`  
**Recommended (included):** `libmbim`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/mobile-broadband/libqmi/-/archive/1.38.0/libqmi-1.38.0.tar.gz
```

MD5 sum of `libqmi-1.38.0.tar.gz`: `4ed2c13150611007f56f84b896449d46` (check with `md5sum libqmi-1.38.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libqmi-1.38.0.tar.gz
cd "$(tar -tf libqmi-1.38.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libqmi by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=/usr            \
      --buildtype=release      \
      -D bash_completion=false \
      -D qrtr=false            \
      -D man=false             &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libqmi-1.38.0.tar.gz | head -1 | cut -d/ -f1)"
```


### ModemManager-1.24.2

*BLFS 13.1 · ID `ModemManager` · Stage E* · *Build time:* 0.3 SBU (Using parallelism=4; with tests) · *Disk space:* 59 MB (with tests)

**Requires:** `libgudev`, `libxslt`  
**Recommended (included):** `glib2`, `libmbim`, `libqmi`, `polkit`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gitlab.freedesktop.org/mobile-broadband/ModemManager/-/archive/1.24.2/ModemManager-1.24.2.tar.gz
```

MD5 sum of `ModemManager-1.24.2.tar.gz`: `b72860c54670f362e947edba160fa98e` (check with `md5sum ModemManager-1.24.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf ModemManager-1.24.2.tar.gz
cd "$(tar -tf ModemManager-1.24.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install ModemManager by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..                 \
      --prefix=/usr            \
      --buildtype=release      \
      -D bash_completion=false \
      -D qrtr=false            &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the ModemManager daemon at boot, enable the previously installed systemd unit by running the following command as the root user:

```bash
systemctl enable ModemManager
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf ModemManager-1.24.2.tar.gz | head -1 | cut -d/ -f1)"
```


### Gcr-3.41.2

*BLFS 13.1 · ID `gcr` · Stage E* · *Build time:* 0.2 SBU (with tests; both using parallelism=4) · *Disk space:* 33 MB (with tests)

**Requires:** `glib2`, `libgcrypt`, `p11-kit`  
**Recommended (included):** `gnupg2`, `gtk3`, `libsecret`, `libxslt`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gcr/3.41/gcr-3.41.2.tar.xz
```

MD5 sum of `gcr-3.41.2.tar.xz`: `40a754ba44d5e95e4d07656d6302900c` (check with `md5sum gcr-3.41.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gcr-3.41.2.tar.xz
cd "$(tar -tf gcr-3.41.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, apply a fix for building without OpenSSH installed:

```bash
sed '/ssh.add/d; /ssh.agent/d' -i meson.build
```

**[BUILDER]** — Install Gcr by running the following commands:

```bash
sed -i 's:"/desktop:"/org:' schema/*.xml &&

mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D gtk_doc=false    \
            -D ssh_agent=false  \
            ..                  &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed -e "/install_dir/s@,\$@ / 'gcr-3.41.2'&@" \
    -i ../docs/*/meson.build                  &&
meson configure -D gtk_doc=true               &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gcr-3.41.2.tar.xz | head -1 | cut -d/ -f1)"
```


### libnma-1.10.6

*BLFS 13.1 · ID `libnma` · Stage E* · *Build time:* 0.1 SBU (Using parallelism=4; with test) · *Disk space:* 15 MB

**Requires:** `gcr`, `gtk3`, `iso-codes`, `NetworkManager`  
**Recommended (included):** `gtk4`, `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libnma/1.10/libnma-1.10.6.tar.xz
```

MD5 sum of `libnma-1.10.6.tar.xz`: `71c7ce674fea1fae8f1368a7fcb6ff43` (check with `md5sum libnma-1.10.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libnma-1.10.6.tar.xz
cd "$(tar -tf libnma-1.10.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libnma by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D gtk_doc=false    \
      -D libnma_gtk4=true \
      -D mobile_broadband_provider_info=false &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libnma-1.10.6.tar.xz | head -1 | cut -d/ -f1)"
```


### network-manager-applet-1.34.0

*BLFS 13.1 · ID `network-manager-applet` · Stage E* · *Build time:* 0.4 SBU (with tests) · *Disk space:* 46 MB (with tests)

**Requires:** `gtk3`, `libnma`, `libsecret`  
**Recommended (included):** `glib2`, `ModemManager`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/network-manager-applet/1.34/network-manager-applet-1.34.0.tar.xz
```

MD5 sum of `network-manager-applet-1.34.0.tar.xz`: `83ff059aff3a691766d5f0079209e5af` (check with `md5sum network-manager-applet-1.34.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf network-manager-applet-1.34.0.tar.xz
cd "$(tar -tf network-manager-applet-1.34.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install NetworkManager Applet by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D appindicator=no  \
      -D selinux=false    \
      -D team=false       &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf network-manager-applet-1.34.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Bubblewrap-0.11.2

*BLFS 13.1 · ID `bubblewrap` · Stage E* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 3.8 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/containers/bubblewrap/releases/download/v0.11.2/bubblewrap-0.11.2.tar.xz
```

MD5 sum of `bubblewrap-0.11.2.tar.xz`: `6376255e2e505100e01b20c2dafa7faf` (check with `md5sum bubblewrap-0.11.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf bubblewrap-0.11.2.tar.xz
cd "$(tar -tf bubblewrap-0.11.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Bubblewrap by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* Next, if you desire to run the test suite, fix an issue caused by the merged-/usr configuration in LFS:

```bash
sed 's@symlink usr/lib64@ro-bind-try /lib64@' -i ../tests/libtest.sh
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf bubblewrap-0.11.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Fuse-3.18.2

*BLFS 13.1 · ID `fuse3` · Stage E* · *Build time:* 0.1 SBU (add 1.0 SBU for tests) · *Disk space:* 97 MB (with tests and documentation)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libfuse/libfuse/releases/download/fuse-3.18.2/fuse-3.18.2.tar.gz
```

MD5 sum of `fuse-3.18.2.tar.gz`: `43c6f6cd2c1368d916f6fb080eb39cbb` (check with `md5sum fuse-3.18.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fuse-3.18.2.tar.gz
cd "$(tar -tf fuse-3.18.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Fuse by running the following commands:

```bash
sed -i '/^udev/,$ s/^/#/' util/meson.build &&

mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* The API documentation is included in the package, but if you have Doxygen-1.18.0 installed and wish to rebuild it, issue:

```bash
pushd .. &&
  doxygen doc/Doxyfile &&
popd
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To test the results, issue the following commands (as the root user):

```bash
python3 -m venv --system-site-packages testenv &&
source testenv/bin/activate                    &&
pip3 install looseversion                      &&
python3 -m pytest
deactivate
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install                  &&
chmod u+s /usr/bin/fusermount3 &&

cd ..                          &&
cp -Rv doc/html -T /usr/share/doc/fuse-3.18.2  &&
install -v -m644   doc/{README.NFS,kernel.txt} \
                   /usr/share/doc/fuse-3.18.2
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Some options regarding mount policy can be set in the file /etc/fuse.conf. To install the file run the following command as the root user:

```bash
cat > /etc/fuse.conf << "EOF"
# Set the maximum number of FUSE mounts allowed to non-root users.
# The default is 1000.
#
#mount_max = 1000

# Allow non-root users to specify the 'allow_other' or 'allow_root'
# mount options.
#
#user_allow_other
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fuse-3.18.2.tar.gz | head -1 | cut -d/ -f1)"
```


### hicolor-icon-theme-0.18

*BLFS 13.1 · ID `hicolor-icon-theme` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 644 KB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://icon-theme.freedesktop.org/releases/hicolor-icon-theme-0.18.tar.xz
```

MD5 sum of `hicolor-icon-theme-0.18.tar.xz`: `ef14f3af03bcde9ed134aad626bdbaad` (check with `md5sum hicolor-icon-theme-0.18.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf hicolor-icon-theme-0.18.tar.xz
cd "$(tar -tf hicolor-icon-theme-0.18.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install hicolor-icon-theme by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf hicolor-icon-theme-0.18.tar.xz | head -1 | cut -d/ -f1)"
```


### XML::Simple-2.25

*BLFS 13.1 · ID `perl-xml-simple` · Stage E*

**Recommended (included):** `perl-xml-parser`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.cpan.org/authors/id/G/GR/GRANTM/XML-Simple-2.25.tar.gz
```

MD5 sum of `XML-Simple-2.25.tar.gz`: `bb841dce889a26c89a1c2739970e9fbc` (check with `md5sum XML-Simple-2.25.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf XML-Simple-2.25.tar.gz
cd "$(tar -tf XML-Simple-2.25.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** During the configuration process, the build system will complain about missing the XML::SAX::Expat module. If XML::SAX is installed, this module is not necessary as XML::SAX will use the libxml2 package instead. However, if it is not installed, XML::Parser-2.59 will get used instead.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — This module uses the standard build and installation instructions: perl Makefile.PL && make && make test Now, as the root user: make install

```bash
perl Makefile.PL &&
make             &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf XML-Simple-2.25.tar.gz | head -1 | cut -d/ -f1)"
```


### icon-naming-utils-0.8.90

*BLFS 13.1 · ID `icon-naming-utils` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 440 KB

**Requires:** `perl-xml-simple`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://tango.freedesktop.org/releases/icon-naming-utils-0.8.90.tar.bz2
```

MD5 sum of `icon-naming-utils-0.8.90.tar.bz2`: `dd8108b56130b9eedc4042df634efa66` (check with `md5sum icon-naming-utils-0.8.90.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf icon-naming-utils-0.8.90.tar.bz2
cd "$(tar -tf icon-naming-utils-0.8.90.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install icon-naming-utils by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf icon-naming-utils-0.8.90.tar.bz2 | head -1 | cut -d/ -f1)"
```


### gnome-icon-theme-3.12.0

*BLFS 13.1 · ID `gnome-icon-theme` · Stage E* · *Build time:* 0.5 SBU · *Disk space:* 85 MB

**Requires:** `gtk3`, `hicolor-icon-theme`, `icon-naming-utils`, `intltool`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gnome-icon-theme/3.12/gnome-icon-theme-3.12.0.tar.xz
```

MD5 sum of `gnome-icon-theme-3.12.0.tar.xz`: `f14bed7f804e843189ffa7021141addd` (check with `md5sum gnome-icon-theme-3.12.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gnome-icon-theme-3.12.0.tar.xz
cd "$(tar -tf gnome-icon-theme-3.12.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GNOME Icon Theme by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gnome-icon-theme-3.12.0.tar.xz | head -1 | cut -d/ -f1)"
```


### gnome-keyring-50.0

*BLFS 13.1 · ID `gnome-keyring` · Stage E* · *Build time:* 0.1 SBU (Using parallelism=4; add 0.2 SBU for tests) · *Disk space:* 38 MB

**Requires:** `gcr`  
**Recommended (included):** `linux-pam`, `libxslt`, `openssh`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/gnome-keyring/50/gnome-keyring-50.0.tar.xz
```

MD5 sum of `gnome-keyring-50.0.tar.xz`: `406fb764c664de580a091527af059750` (check with `md5sum gnome-keyring-50.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gnome-keyring-50.0.tar.xz
cd "$(tar -tf gnome-keyring-50.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install GNOME Keyring by running the following commands:

```bash
sed -i 's:"/desktop:"/org:' schema/*.xml &&

mkdir build-gkr &&
cd    build-gkr &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gnome-keyring-50.0.tar.xz | head -1 | cut -d/ -f1)"
```


### LAME-3.100

*BLFS 13.1 · ID `lame` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 9.7 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/lame/lame-3.100.tar.gz
```

MD5 sum of `lame-3.100.tar.gz`: `83e260acbe4389b54fe08e0bdbf7cddb` (check with `md5sum lame-3.100.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lame-3.100.tar.gz
cd "$(tar -tf lame-3.100.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Prevent the source code directory from being mistakenly hardcoded as a shared library search path in the installed programs:

```bash
sed -i -e 's/^\(\s*hardcode_libdir_flag_spec\s*=\).*/\1/' configure
```

**[BUILDER]** — Install LAME by running the following commands:

```bash
./configure --prefix=/usr --enable-mp3rtp --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make pkghtmldir=/usr/share/doc/lame-3.100 install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lame-3.100.tar.gz | head -1 | cut -d/ -f1)"
```


### libvpx-1.16.0

*BLFS 13.1 · ID `libvpx` · Stage E* · *Build time:* 0.4 SBU (Using parallelism=4; add approx 11 SBU for tests using parallelism=4, including download time) · *Disk space:* 73 MB (add 1.7 GB for tests)

**Recommended (included):** `yasm`, `which`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/webmproject/libvpx/archive/v1.16.0/libvpx-1.16.0.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/libvpx-1.16.0-security_fix-1.patch
```

MD5 sum of `libvpx-1.16.0.tar.gz`: `fb51551487ecfdec93f3d243b7fb1a67` (check with `md5sum libvpx-1.16.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libvpx-1.16.0.tar.gz
cd "$(tar -tf libvpx-1.16.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — If upgrading from a previous version of libvpx, update the timestamps of all the files to prevent the build system from retaining the files from the old installation:

```bash
find -type f | xargs touch
```

**[BUILDER]** — Next, fix a security vulnerability:

```bash
patch -Np1 -i ../libvpx-1.16.0-security_fix-1.patch
```

**[BUILDER]** — Install libvpx by running the following commands:

```bash
sed -i 's/cp -p/cp/' build/make/Makefile &&

mkdir libvpx-build            &&
cd    libvpx-build            &&

../configure --prefix=/usr    \
             --enable-shared  \
             --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libvpx-1.16.0.tar.gz | head -1 | cut -d/ -f1)"
```


### mpg123-1.33.7

*BLFS 13.1 · ID `mpg123` · Stage E* · *Build time:* 0.2 SBU (with tests) · *Disk space:* 20 MB (with tests)

**Recommended (included):** `alsa-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/mpg123/mpg123-1.33.7.tar.bz2
```

MD5 sum of `mpg123-1.33.7.tar.bz2`: `46ceab9bfb0f04e739f010b88de5943d` (check with `md5sum mpg123-1.33.7.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mpg123-1.33.7.tar.bz2
cd "$(tar -tf mpg123-1.33.7.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install mpg123 by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mpg123-1.33.7.tar.bz2 | head -1 | cut -d/ -f1)"
```


### gst-plugins-good-1.28.6

*BLFS 13.1 · ID `gst10-plugins-good` · Stage E* · *Build time:* 0.6 SBU (Using parallelism=4; with tests) · *Disk space:* 130 MB (with tests)

**Requires:** `gst10-plugins-base`  
**Recommended (included):** `cairo`, `flac`, `gdk-pixbuf`, `lame`, `libsoup3`, `libvpx`, `mpg123`, `nasm`, `pulseaudio`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://gstreamer.freedesktop.org/src/gst-plugins-good/gst-plugins-good-1.28.6.tar.xz
```

MD5 sum of `gst-plugins-good-1.28.6.tar.xz`: `d84c17388909e98e7f7d81bb2717327c` (check with `md5sum gst-plugins-good-1.28.6.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gst-plugins-good-1.28.6.tar.xz
cd "$(tar -tf gst-plugins-good-1.28.6.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** If you need a plugin for a given dependency, that dependency needs to be installed before this package.

**[BUILDER]** — Install GStreamer Good Plug-ins by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gst-plugins-good-1.28.6.tar.xz | head -1 | cut -d/ -f1)"
```


### json-glib-1.10.8

*BLFS 13.1 · ID `json-glib` · Stage E* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 15 MB (with tests)

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/json-glib/1.10/json-glib-1.10.8.tar.xz
```

MD5 sum of `json-glib-1.10.8.tar.xz`: `95c3d5dd56d4ada808480739889b75bc` (check with `md5sum json-glib-1.10.8.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf json-glib-1.10.8.tar.xz
cd "$(tar -tf json-glib-1.10.8.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install json glib by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[BUILDER]** — If docutils-0.23 is installed, build the man pages:

```bash
meson configure -D man=true &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If Gi-DocGen-2026.1 is installed, build the API documentation:

```bash
sed "/json_docdir =/s|$| / 'json-glib-1.10.8'|" -i ../doc/meson.build &&
meson configure -D documentation=enabled &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf json-glib-1.10.8.tar.xz | head -1 | cut -d/ -f1)"
```


### lxde-icon-theme-0.5.1

*BLFS 13.1 · ID `lxde-icon-theme` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 18 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.sourceforge.net/lxde/lxde-icon-theme-0.5.1.tar.xz
```

MD5 sum of `lxde-icon-theme-0.5.1.tar.xz`: `7467133275edbbcc79349379235d4411` (check with `md5sum lxde-icon-theme-0.5.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf lxde-icon-theme-0.5.1.tar.xz
cd "$(tar -tf lxde-icon-theme-0.5.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install LXDE Icon Theme by running the following commands:

```bash
./configure --prefix=/usr
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you have installed one of the optional dependencies, run the following command as the root user:

```bash
gtk-update-icon-cache -qf /usr/share/icons/nuoveXT2
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf lxde-icon-theme-0.5.1.tar.xz | head -1 | cut -d/ -f1)"
```


### sound-theme-freedesktop-0.8

*BLFS 13.1 · ID `sound-theme-freedesktop` · Stage E* · *Build time:* less than 0.1 SBU · *Disk space:* 2 MB

**Requires:** `intltool`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://people.freedesktop.org/~mccann/dist/sound-theme-freedesktop-0.8.tar.bz2
```

MD5 sum of `sound-theme-freedesktop-0.8.tar.bz2`: `d7387912cfd275282d1ec94483cb2f62` (check with `md5sum sound-theme-freedesktop-0.8.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf sound-theme-freedesktop-0.8.tar.bz2
cd "$(tar -tf sound-theme-freedesktop-0.8.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Sound Theme Freedesktop by running the following commands:

```bash
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf sound-theme-freedesktop-0.8.tar.bz2 | head -1 | cut -d/ -f1)"
```


### xdg-desktop-portal-1.22.1

*BLFS 13.1 · ID `xdg-desktop-portal` · Stage E* · *Build time:* 0.1 SBU (add 0.1 SBU for tests; with parallelism=4) · *Disk space:* 36 MB (add 3 MB for tests)

**Requires:** `fuse3`, `gdk-pixbuf`, `json-glib`, `pipewire`  
**Recommended (included):** `bubblewrap`  
**Needed at runtime:** `xdg-desktop-portal-gtk`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/flatpak/xdg-desktop-portal/releases/download/1.22.1/xdg-desktop-portal-1.22.1.tar.xz
```

MD5 sum of `xdg-desktop-portal-1.22.1.tar.xz`: `edfbfffe55a35920a303404b6c5d49a0` (check with `md5sum xdg-desktop-portal-1.22.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xdg-desktop-portal-1.22.1.tar.xz
cd "$(tar -tf xdg-desktop-portal-1.22.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install xdg-desktop-portal by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release -D tests=disabled .. &&
ninja
```

**[BUILDER]** — If the optional dependencies are installed, you can test the results by running:

```bash
meson configure -D tests=enabled &&
ninja test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xdg-desktop-portal-1.22.1.tar.xz | head -1 | cut -d/ -f1)"
```


### xdg-desktop-portal-gtk-1.15.3

*BLFS 13.1 · ID `xdg-desktop-portal-gtk` · Stage E* · *Build time:* 0.1 SBU · *Disk space:* 6.6 MB

**Requires:** `gtk3`, `xdg-desktop-portal`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/flatpak/xdg-desktop-portal-gtk/releases/download/1.15.3/xdg-desktop-portal-gtk-1.15.3.tar.xz
```

MD5 sum of `xdg-desktop-portal-gtk-1.15.3.tar.xz`: `2d6e2ad2953c386a1db11618fa3803b0` (check with `md5sum xdg-desktop-portal-gtk-1.15.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf xdg-desktop-portal-gtk-1.15.3.tar.xz
cd "$(tar -tf xdg-desktop-portal-gtk-1.15.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node change.** The wallpaper portal needs GNOME Desktop, which Tachyon Node doesn't build (Xfce sets its own wallpapers). If `meson` still asks for `gnome-desktop-3.0`, also add `-D settings=disabled`.

**Build and install:**

**[BUILDER]** — Install xdg-desktop-portal-gtk by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release -D wallpaper=disabled .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf xdg-desktop-portal-gtk-1.15.3.tar.xz | head -1 | cut -d/ -f1)"
```



Enable the graphical login, as root:

**[TACHYON CHROOT]**

```bash
systemctl enable lightdm.service
systemctl set-default graphical.target
```

> **Checkpoint:** Boot-test a copy (1.4). The LightDM login screen appears on VNC, and logging in as `builder` opens Xfce. Take snapshot **`E-desktop`**.

**[OPENSUSE ROOT]** — snapshot `E-desktop`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-E-desktop.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-E-desktop.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 9 — The Tachyon Desktop

This is where Xfce becomes the **Tachyon Desktop**: the Tachyon icon theme, wallpapers and logo, a *Tachyon Node* menu organized by what an operator does, access to radio hardware for every user, and the same setup for every new account. Everything goes into system-wide defaults (`/etc/xdg`, `/etc/skel`, `/usr/share`), so each new user starts out fully set up.

The artwork is made in the repository's **`branding/`** folder (wallpapers, the `Tachyon-Node` icon theme, the logo and an Xfce defaults file; its `README.md` describes each piece). This part installs it. If the artwork changes later, repeat 9.2 and the steps that copy files; nothing else depends on the pictures themselves.

| Hook | Path in the image | Filled by |
|---|---|---|
| Wallpapers (three concepts, seven sizes each) | `/usr/share/backgrounds/tachyon-node/` | `branding/wallpapers/*/` |
| Default wallpaper | `/usr/share/backgrounds/tachyon-node/default.png` (a link) | 9.5 points it at the chosen concept |
| Icon theme | `/usr/share/icons/Tachyon-Node/` | `branding/icons/Tachyon-Node/` |
| Fallback icon theme | `/usr/share/icons/elementary-xfce-dark/` | 9.3 (upstream) |
| Logo | `/usr/share/pixmaps/tachyon-node.svg`, `tachyon-node-wordmark.svg` | `branding/logo/` |
| Theme defaults for new users | `/etc/xdg/xfce4/xfconf/xfce-perchannel-xml/xsettings.xml` | `branding/xfce-defaults/xsettings.xml` |
| Login screen background | `/etc/lightdm/lightdm-gtk-greeter.conf` | 9.6 |
| GRUB background (optional) | `/boot/grub/tachyon-grub.png` | 9.7 |

### 9.1 Identity

Part 1 (Phase 10.1) already wrote Tachyon Node's `os-release`, `lsb-release`, `issue` and hostname. Check them, and add the logo name that About dialogs and `hostnamectl` read:

**[TACHYON CHROOT]**

```bash
grep -E '^(NAME|ID|VERSION_ID|PRETTY_NAME)=' /etc/os-release
cat /etc/hostname
grep -q '^LOGO=' /etc/os-release || echo 'LOGO=tachyon-node' >> /etc/os-release
grep -q '^ANSI_COLOR=' /etc/os-release || echo 'ANSI_COLOR="1;36"' >> /etc/os-release
```

It must show `NAME="Tachyon Node"`, `ID=tachyon-node`, `VERSION_ID=0.1` and the hostname `tachyon`. If it still says LFS, run Part 1's Phase 11.1 block first. The release cleanup (16.4) sets the final `VERSION`.

### 9.2 Copy the branding files into the image

The branding comes as one archive, `tachyon-node-branding.tar.gz` (in the project files' `tachyon-node/branding/` folder and in the repository). Download it to your Windows **Downloads** folder, then:

**[OPENSUSE ROOT]**

```bash
cd /build/src
rm -rf branding
tar -xzf /mnt/c/Users/<you>/Downloads/tachyon-node-branding.tar.gz
ls branding
ls branding/icons/Tachyon-Node/scalable/apps | wc -l
```

`ls` lists `icons logo wallpapers xfce-defaults` (and `README.md`, `concepts`, `source`). The `wc -l` count is the number of app icons, about 60.

Then install it, in the chroot:

**[TACHYON CHROOT]**

```bash
BR=/build/src/branding
install -vdm755 /usr/share/backgrounds/tachyon-node /usr/share/tachyon
cp -v $BR/wallpapers/*/*.png /usr/share/backgrounds/tachyon-node/
chmod 644 /usr/share/backgrounds/tachyon-node/*.png
rm -rf /usr/share/icons/Tachyon-Node
cp -r $BR/icons/Tachyon-Node /usr/share/icons/
install -vDm644 $BR/logo/tachyon-node-mark.svg     /usr/share/pixmaps/tachyon-node.svg
install -vDm644 $BR/logo/tachyon-node-wordmark.svg /usr/share/pixmaps/tachyon-node-wordmark.svg
install -vDm644 $BR/xfce-defaults/xsettings.xml /etc/xdg/xfce4/xfconf/xfce-perchannel-xml/xsettings.xml
ls /usr/share/backgrounds/tachyon-node | wc -l
```

The last count is **21** (three concepts in seven sizes). `chmod 644` matters: the login screen runs as the `lightdm` user, which must be able to read its picture.

### 9.3 elementary-xfce-icon-theme 0.23 (upstream)

The Tachyon icon theme draws the icons that matter to Tachyon Node (folders, places, the radio and space apps, menu categories) and **inherits** everything else from `elementary-xfce-dark`, then Adwaita. Without elementary-xfce, those other icons come from Adwaita, which looks out of place on a dark panel.

**[BUILDER]**

```bash
cd ~/src
wget -O elementary-xfce-0.23.tar.gz https://github.com/shimmerproject/elementary-xfce/archive/refs/tags/v0.23.tar.gz
sha256sum elementary-xfce-0.23.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf elementary-xfce-0.23.tar.gz && cd elementary-xfce-0.23
./configure --prefix=/usr
make test
```

`make test` renders the few PNG-only icons (it needs the glycin SVG loader from Stage E). The project's plain `make` would then also run **optipng**, a size optimizer that isn't in LFS or BLFS; skipping it only costs a little disk space.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/elementary-xfce-0.23
make install
make icon-caches
gtk-update-icon-cache -f -t /usr/share/icons/Tachyon-Node
ls -d /usr/share/icons/elementary-xfce-dark /usr/share/icons/Tachyon-Node/icon-theme.cache
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf elementary-xfce-0.23
```

> **Side note:** **Checksums for upstream downloads.** BLFS publishes an MD5 for every package; most upstream projects in this guide publish nothing comparable for their GitHub tarballs. The `sha256sum ... | tee -a ~/src/SHA256SUMS-upstream` line records what you downloaded, so a later rebuild can prove it used the same file (`sha256sum -c ~/src/SHA256SUMS-upstream`), and the file goes into the source archive (16.7). Where a project does publish a checksum or signature, the section says so: compare them.

### 9.4 Theme check

`xsettings.xml` from 9.2 sets **Adwaita-dark** (from gnome-themes-extra, Stage E) and the **Tachyon-Node** icon theme for every new user. Check that both themes are complete:

**[TACHYON CHROOT]**

```bash
cat /etc/xdg/xfce4/xfconf/xfce-perchannel-xml/xsettings.xml
ls -d /usr/share/themes/Adwaita-dark
grep -E '^(Name|Inherits)=' /usr/share/icons/Tachyon-Node/index.theme
find /usr/share/icons/Tachyon-Node -xtype l | wc -l          # 0 broken links
```

`Inherits=` must name `elementary-xfce-dark,Adwaita,hicolor`.

> **Side note:** A user who logged in before the theme existed may keep their own saved setting. Change it in their desktop session with `xfconf-query -c xsettings -p /Net/IconThemeName -s Tachyon-Node`.

### 9.5 The default wallpaper

xfdesktop shows its own default picture until a user picks one. The simplest distro-wide fix is to point that default file at Tachyon's, through one link you can re-point later. The first concept, **Signal Horizon**, is the default until you choose another (change `signal-horizon` in the first line to `orbital-lattice` or `spectrum-waterfall`):

**[TACHYON CHROOT]**

```bash
ln -sfv tachyon-signal-horizon-1920x1080.png /usr/share/backgrounds/tachyon-node/default.png
ls /usr/share/backgrounds/xfce/
cd /usr/share/backgrounds/xfce
[ -f xfce-shapes.svg.orig ] || mv -v xfce-shapes.svg xfce-shapes.svg.orig
ln -sfv ../tachyon-node/default.png xfce-shapes.svg
ls -lL xfce-shapes.svg
```

Xfce 4.20 uses `xfce-shapes.svg`; if `ls` shows another default name (older releases used `xfce-blue.jpg`), use that name instead. xfdesktop reads the file by its contents, so a PNG behind an `.svg` name loads fine. `ls -lL` must show a PNG of about 1–3 MB.

**Every monitor, every machine.** On some systems xfdesktop has already saved per-monitor settings before the default applies. This one-time login script sets the wallpaper on every monitor and workspace, with the **Zoomed** style so it keeps its proportions, and only marks itself done once it worked:

**[TACHYON CHROOT]**

```bash
cat > /usr/bin/tachyon-wallpaper << "EOF"
#!/bin/bash
# Apply the Tachyon Node wallpaper on every monitor and workspace (once per user)
IMG=/usr/share/backgrounds/tachyon-node/default.png
DONE="$HOME/.config/tachyon/wallpaper-done"
[ -f "$DONE" ] && exit 0
for i in $(seq 1 30); do
  props=$(xfconf-query -c xfce4-desktop -l 2>/dev/null | grep last-image)
  [ -n "$props" ] && break
  sleep 1
done
for m in $(xrandr --listmonitors 2>/dev/null | awk "NR>1{print \$NF}"); do
  props="$props /backdrop/screen0/monitor$m/workspace0/last-image"
done
n=0
for p in $(echo $props | tr " " "\n" | sort -u); do
  xfconf-query -c xfce4-desktop -p "$p" -n -t string -s "$IMG" && n=$((n+1))
  xfconf-query -c xfce4-desktop -p "${p%last-image}image-style" -n -t int -s 5
done
[ "$n" -gt 0 ] && mkdir -p "$HOME/.config/tachyon" && touch "$DONE"
EOF
chmod 755 /usr/bin/tachyon-wallpaper
install -vdm755 /etc/xdg/autostart
cat > /etc/xdg/autostart/tachyon-wallpaper.desktop << "EOF"
[Desktop Entry]
Type=Application
Name=Tachyon Node Wallpaper
Exec=/usr/bin/tachyon-wallpaper
NoDisplay=true
EOF
```

### 9.6 Login screen (LightDM)

**[TACHYON CHROOT]**

```bash
cat > /etc/lightdm/lightdm-gtk-greeter.conf << "EOF"
[greeter]
background=/usr/share/backgrounds/tachyon-node/default.png
theme-name=Adwaita-dark
icon-theme-name=Tachyon-Node
default-user-image=/usr/share/pixmaps/tachyon-node.svg
font-name=DejaVu Sans 11
clock-format=%A %d %B, %H:%M  (%Z)
EOF
sudo -u lightdm test -r /usr/share/backgrounds/tachyon-node/default.png && echo "lightdm can read it"
grep -n -E '^\s*#?\s*(greeter-session|user-session)' /etc/lightdm/lightdm.conf
```

It must print **lightdm can read it**. If not: `chmod 755 /usr/share/backgrounds /usr/share/backgrounds/tachyon-node` and `chmod 644 /usr/share/backgrounds/tachyon-node/*.png`. In `/etc/lightdm/lightdm.conf`, under `[Seat:*]`, make sure `greeter-session=lightdm-gtk-greeter` and `user-session=xfce` are set (uncommented).

### 9.7 GRUB background (optional)

GRUB reads PNG files. Copy the 1920×1080 default and add four lines to `/boot/grub/grub.cfg`, right after `insmod all_video`:

**[TACHYON CHROOT]**

```bash
cp -vL /usr/share/backgrounds/tachyon-node/default.png /boot/grub/tachyon-grub.png
sed -i '/^insmod all_video/a insmod png\ninsmod gfxterm\nterminal_output gfxterm\nbackground_image /boot/grub/tachyon-grub.png' /boot/grub/grub.cfg
sed -n 1,14p /boot/grub/grub.cfg
```

> **Side note:** `terminal_output gfxterm` sends GRUB's menu to the screen only; the serial console still gets kernel messages (from the `console=` options) but no longer shows GRUB's own menu. Skip this step while you still need GRUB's menu over serial.

### 9.8 Radio hardware for every user

Programs reach a radio through three kinds of device: **serial ports** (CAT control and PTT: `/dev/ttyUSB*`, `/dev/ttyACM*`), **sound cards** (the audio to and from the radio) and **USB devices** (SDR dongles). Linux protects all three; these steps give the desktop user access, and stop the TV driver from grabbing RTL-SDR dongles.

**[TACHYON CHROOT]**

```bash
grep -E '^(dialout|audio|video|plugdev):' /etc/group
groupadd -f -r plugdev
cat > /etc/modprobe.d/tachyon-rtl-sdr.conf << "EOF"
# RTL-SDR dongles are sold as TV sticks. Keep the TV drivers away from them,
# so SDR++ and rtl_* tools can use the dongle (rtl-sdr's udev rule gives plugdev access).
blacklist dvb_usb_rtl28xxu
blacklist rtl2832
blacklist rtl2830
blacklist r820t
EOF
cat > /etc/udev/rules.d/70-tachyon-radio.rules << "EOF"
# Tachyon Node: stable names for common CAT/PTT cables, readable by group dialout.
# /dev/ttyUSB* and /dev/ttyACM* already belong to dialout (LFS udev rules); these add
# predictable links such as /dev/radio-cp210x-<serial>, so a radio keeps its name.
SUBSYSTEM=="tty", ENV{ID_VENDOR_ID}=="10c4", ENV{ID_MODEL_ID}=="ea60", SYMLINK+="radio-cp210x-$env{ID_SERIAL_SHORT}", GROUP="dialout", MODE="0660"
SUBSYSTEM=="tty", ENV{ID_VENDOR_ID}=="0403", SYMLINK+="radio-ftdi-$env{ID_SERIAL_SHORT}", GROUP="dialout", MODE="0660"
SUBSYSTEM=="tty", ENV{ID_VENDOR_ID}=="1a86", SYMLINK+="radio-ch34x-$env{ID_PATH_TAG}", GROUP="dialout", MODE="0660"
SUBSYSTEM=="tty", ENV{ID_VENDOR_ID}=="067b", SYMLINK+="radio-pl2303-$env{ID_PATH_TAG}", GROUP="dialout", MODE="0660"
EOF
udevadm verify /etc/udev/rules.d/70-tachyon-radio.rules 2>/dev/null || echo "(udevadm verify not available: the rule is checked at the boot test)"
```

`grep` lists `dialout`, `audio` and `video` (LFS creates them); `plugdev` is new. The first-boot setup (16.2) puts every new user in `dialout`, `audio`, `video` and `plugdev`. In a test VM with a radio passed through, `ls -l /dev/radio-*` shows the links.

> **Side note:** Icom's IC-7300, IC-705 and IC-9700 and Yaesu's FT-991A and FTDX10 show up as a CP210x serial port plus a USB sound card; the Digirig and many interface boxes are a CP210x or CH34x plus a C-Media sound chip. A radio with two serial ports (CAT and a second one for PTT or data) gets two links that differ in their last part.

### 9.9 The Tachyon Node menu

Xfce's menu already has a **Ham Radio** and an **Education/Science** section when apps say so. Tachyon Node adds a top-level **Tachyon Node** menu with four sections, using the freedesktop categories apps already carry (`HamRadio`, `Astronomy`, `Science`, `Development`) plus Tachyon's own (`X-Tachyon`, `X-Tachyon-AI`):

**[TACHYON CHROOT]**

```bash
install -vdm755 /etc/xdg/menus/applications-merged /usr/share/desktop-directories
d() { printf '[Desktop Entry]\nType=Directory\nName=%s\nIcon=%s\n' "$2" "$3" > /usr/share/desktop-directories/$1.directory; }
d tachyon       "Tachyon Node"       tachyon-node
d tachyon-radio "Radio and Comms"    applications-hamradio
d tachyon-space "Space Science"      applications-astronomy
d tachyon-ai    "AI Oracle"          applications-ai
d tachyon-code  "Code and Server"    applications-development
cat > /etc/xdg/menus/applications-merged/tachyon.menu << "EOF"
<!DOCTYPE Menu PUBLIC "-//freedesktop//DTD Menu 1.0//EN"
 "http://www.freedesktop.org/standards/menu-spec/1.0/menu.dtd">
<Menu>
  <Name>Applications</Name>
  <Menu>
    <Name>Tachyon Node</Name>
    <Directory>tachyon.directory</Directory>
    <Include><And><Category>X-Tachyon</Category><Not><Category>HamRadio</Category></Not>
      <Not><Category>Astronomy</Category></Not><Not><Category>X-Tachyon-AI</Category></Not>
      <Not><Category>Development</Category></Not></And></Include>
    <Menu>
      <Name>Radio and Comms</Name>
      <Directory>tachyon-radio.directory</Directory>
      <Include><Category>HamRadio</Category></Include>
    </Menu>
    <Menu>
      <Name>Space Science</Name>
      <Directory>tachyon-space.directory</Directory>
      <Include><Category>Astronomy</Category></Include>
    </Menu>
    <Menu>
      <Name>AI Oracle</Name>
      <Directory>tachyon-ai.directory</Directory>
      <Include><Category>X-Tachyon-AI</Category></Include>
    </Menu>
    <Menu>
      <Name>Code and Server</Name>
      <Directory>tachyon-code.directory</Directory>
      <Include><And><Category>X-Tachyon</Category><Category>Development</Category></And></Include>
    </Menu>
  </Menu>
</Menu>
EOF
grep -n -i 'MergeDir\|DefaultMergeDirs' /etc/xdg/menus/xfce-applications.menu
```

The last command must show a `DefaultMergeDirs` or `MergeDir` line, which tells Xfce to read merged menus. From Part 13 on, apps with `Categories=...;HamRadio;` appear under **Radio and Comms**, and so on. Upstream apps that only say `HamRadio` (fldigi, JS8Call) land there automatically. Apps that say `X-Tachyon;Development;` (Geany, the web server tools) go under **Code and Server**.

### 9.10 User folders

LFS doesn't create `/etc/skel` (the template for new home folders), so create it. The standard folders (Documents, Downloads, Music and so on) and Tachyon's **workspace folders** are created at **every desktop login** by a small script (a `.bashrc` line would only run in a terminal). Each workspace folder gets its Tachyon folder icon through GIO metadata, which Thunar shows:

**[TACHYON CHROOT]**

```bash
install -vdm755 /etc/skel
cat > /usr/bin/tachyon-folders << "EOF"
#!/bin/bash
# Create the standard and Tachyon Node workspace folders (safe to run at every login)
command -v xdg-user-dirs-update >/dev/null && xdg-user-dirs-update
for d in Radio:folder-radio Radio/Recordings:folder-radio SDR:folder-sdr Morse:folder-morse \
         Winlink:folder-winlink Logbook:folder-logbook Space-Weather:folder-spaceweather \
         NASA:folder-nasa Exoplanets:folder-exoplanets Code:folder-code AI-Models:folder-ai-models; do
  p="$HOME/${d%%:*}"
  [ -d "$p" ] || mkdir -p "$p"
  command -v gio >/dev/null && gio set "$p" metadata::custom-icon-name "${d##*:}" 2>/dev/null
done
exit 0
EOF
chmod 755 /usr/bin/tachyon-folders
cat > /etc/xdg/autostart/tachyon-folders.desktop << "EOF"
[Desktop Entry]
Type=Application
Name=Tachyon Node Folders
Exec=/usr/bin/tachyon-folders
NoDisplay=true
EOF
bash -n /usr/bin/tachyon-folders && echo "script OK"
```

### 9.11 Panel layout for every new user

The reliable way to ship an Xfce panel is to **design it once in a test VM, then make it the default**. Do this **after Part 14**, when the Tachyon launchers exist. Until then, new users get Xfce's normal panel.

1. Boot a fresh test copy and log in as `builder`. If Xfce asks about the panel, choose **Use default config**. Arrange the panel (right-click it → **Panel** → **Panel Preferences**). A good start for a station: the **Applications Menu** button with the Tachyon logo (its icon `tachyon-node`), launchers for **Tachyon Hub**, **SDR++**, **fldigi** and **AI Oracle**, a **clock showing UTC** (right-click the clock → Properties → Timezone `UTC`, format `%H:%M Z`) next to the local clock, then volume, network, battery and notifications. **Log out**, then shut the VM down.
2. Copy the layout from the test copy into the build image, with a TACHYON CHROOT window open (so the build image is mounted at `/mnt/tachyon`):

**[OPENSUSE ROOT]**

```bash
pgrep -a qemu-system || echo "No QEMU running"
L=$(losetup -fP --show -r /root/tachyon-test.img)
mkdir -p /mnt/tachyon-test && mount -o ro ${L}p3 /mnt/tachyon-test
P=/mnt/tachyon-test/home/builder/.config/xfce4
ls -l $P/xfconf/xfce-perchannel-xml/xfce4-panel.xml $P/panel/
install -vdm755 /mnt/tachyon/etc/xdg/xfce4/panel /mnt/tachyon/etc/skel/.config/xfce4/panel
cp -v $P/xfconf/xfce-perchannel-xml/xfce4-panel.xml /mnt/tachyon/etc/xdg/xfce4/panel/default.xml
cp -rv $P/panel/launcher-* /mnt/tachyon/etc/skel/.config/xfce4/panel/ 2>/dev/null || echo "(no launchers to copy)"
umount /mnt/tachyon-test && losetup -d $L
```

`-r` and `-o ro` keep the test copy untouched. The panel file and the `launcher-*` folders must be copied together: the layout refers to the launchers by those folder names.

> **Pro tip:** A UTC clock on the panel isn't decoration on a radio desktop: logbooks, FT8-style modes, Winlink and space-weather bulletins all use UTC.

> **Checkpoint:** Create a test user (`useradd -m -G users,wheel,dialout,audio,video,plugdev test`, then `passwd test`), boot-test a copy (1.4), log in as `test`, and confirm the theme, icons, wallpaper, the workspace folders in Thunar, and the Tachyon Node menu. Back in the chroot, delete the user with `userdel -r test`. Take snapshot **`desktop-tachyon`**.

**[OPENSUSE ROOT]** — snapshot `desktop-tachyon`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-desktop-tachyon.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-desktop-tachyon.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 10 — Stage F: Web Server and Database

The local web server (**Apache**), **PHP** (as PHP-FPM) and the **MariaDB** database. The Tachyon apps (Part 14), the station logbook, the space-weather history and the exoplanet database all live on this stack.

**6 packages, in build order:** Apr-1.7.6, Apr-Util-1.6.5, Apache-2.4.68, PHP-8.5.9, libevent-2.1.13, MariaDB-12.3.3.

### Apr-1.7.6

*BLFS 13.1 · ID `apr` · Stage F* · *Build time:* 0.2 SBU (add 1.7 SBU for tests) · *Disk space:* 11 MB (additional 4 MB for the tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.apache.org/dist/apr/apr-1.7.6.tar.bz2
```

MD5 sum of `apr-1.7.6.tar.bz2`: `2ebb58910e426e5a83af97bc94cae66d` (check with `md5sum apr-1.7.6.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf apr-1.7.6.tar.bz2
cd "$(tar -tf apr-1.7.6.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Apr by running the following commands:

```bash
./configure --prefix=/usr    \
            --disable-static \
            --with-installbuilddir=/usr/share/apr-1/build &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf apr-1.7.6.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Apr-Util-1.6.5

*BLFS 13.1 · ID `apr-util` · Stage F* · *Build time:* less than 0.1 SBU (add 0.3 SBU for tests) · *Disk space:* 9.4 MB (with tests)

**Requires:** `apr`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.apache.org/dist/apr/apr-util-1.6.5.tar.bz2
```

MD5 sum of `apr-util-1.6.5.tar.bz2`: `3897a2f32d365a8281fbb90d1c2794ac` (check with `md5sum apr-util-1.6.5.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf apr-util-1.6.5.tar.bz2
cd "$(tar -tf apr-util-1.6.5.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Apr Util by running the following commands:

```bash
./configure --prefix=/usr       \
            --with-apr=/usr     \
            --with-gdbm=/usr    \
            --with-openssl=/usr \
            --with-crypto &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf apr-util-1.6.5.tar.bz2 | head -1 | cut -d/ -f1)"
```


### Apache-2.4.68

*BLFS 13.1 · ID `apache` · Stage F* · *Build time:* 0.3 SBU (Using parallelism=4) · *Disk space:* 133 MB

**Requires:** `apr-util`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.apache.org/dist/httpd/httpd-2.4.68.tar.bz2
wget https://www.linuxfromscratch.org/patches/blfs/13.1/httpd-blfs_layout-1.patch
wget https://www.linuxfromscratch.org/patches/blfs/13.1/httpd-2.4.68-openssl4_fixes-1.patch
```

MD5 sum of `httpd-2.4.68.tar.bz2`: `f2f3121e9f1fb4838d433dbd494543f9` (check with `md5sum httpd-2.4.68.tar.bz2`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf httpd-2.4.68.tar.bz2
cd "$(tar -tf httpd-2.4.68.tar.bz2 | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For security reasons, running the server as an unprivileged user and group is strongly encouraged. Create the following group and user using the following commands as root:

```bash
groupadd -g 25 apache &&
useradd -c "Apache Server" -d /srv/www -g apache \
        -s /bin/false -u 25 apache
```

**[BUILDER]** — Now add a patch for compatibility with openssl4:

```bash
patch -Np1 -i ../httpd-2.4.68-openssl4_fixes-1.patch
```

**[BUILDER]** — Build and install Apache HTTPD by running the following commands:

```bash
patch -Np1 -i ../httpd-blfs_layout-1.patch             &&

sed '/dir.*CFG_PREFIX/s@^@#@' -i support/apxs.in       &&

sed -e '/HTTPD_ROOT/s:${ap_prefix}:/etc/httpd:'       \
    -e '/SERVER_CONFIG_FILE/s:${rel_sysconfdir}/::'   \
    -e '/AP_TYPES_CONFIG_FILE/s:${rel_sysconfdir}/::' \
    -i configure  &&

./configure --enable-authnz-fcgi                    \
            --enable-layout=BLFS                    \
            --enable-mods-shared="all cgi"          \
            --enable-mpms-shared=all                \
            --enable-suexec=shared                  \
            --with-apr=/usr/bin/apr-1-config        \
            --with-apr-util=/usr/bin/apu-1-config   \
            --with-suexec-bin=/usr/lib/httpd/suexec \
            --with-suexec-caller=apache             \
            --with-suexec-docroot=/srv/www          \
            --with-suexec-uidmin=100                \
            --with-suexec-userdir=public_html       \
            --with-suexec-logfile=/var/log/httpd/suexec.log &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install  &&

mv -v /usr/sbin/suexec /usr/lib/httpd/suexec &&
chgrp apache           /usr/lib/httpd/suexec &&
chmod 4754             /usr/lib/httpd/suexec &&

chown -v -R apache:apache /srv/www
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you want the Apache server to start automatically when the system is booted, install the httpd.service unit included in the BLFS Systemd Units package:

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-httpd
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf httpd-2.4.68.tar.bz2 | head -1 | cut -d/ -f1)"
```


### PHP-8.5.12

*BLFS 13.1 · ID `php` · Stage F* · *Build time:* 1.6 SBU (add 2.5 SBU for tests; both with parallelism=4) · *Disk space:* 651 MB (with tests)

**Recommended (included):** `apache`, `libxml2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.php.net/distributions/php-8.5.12.tar.xz
wget https://www.php.net/distributions/manual/php_manual_en.html.gz
wget https://www.php.net/distributions/manual/php_manual_en.tar.gz
```

Checksum of `php-8.5.12.tar.xz`: the SHA-256 listed on https://www.php.net/downloads.php under "Source Tarballs" (check with `sha256sum php-8.5.12.tar.xz`; both values must match exactly).

Additional reference: https://www.php.net/download-docs.php

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf php-8.5.12.tar.xz
cd "$(tar -tf php-8.5.12.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node changes: build PHP 8.5.12, with MariaDB support.**
>
> - **Version.** BLFS 13.1 has PHP 8.5.9, which is vulnerable to **CVE-2026-109618 and CVE-2026-109619** (critical remote code execution, fixed 21 Oct 2026). This section builds **8.5.12** instead; BLFS's commands are unchanged. Before every Tachyon Node release, check php.net for a newer 8.5 release and use that.
> - **Options.** BLFS's configuration has no MariaDB support. Tachyon Node adds `--with-mysqli=mysqlnd --with-pdo-mysql=mysqlnd` (the campaign database; `mysqlnd` is built in, so MariaDB doesn't need to be installed first), `--with-openssl` (secure tokens), `--with-curl` (the online AI apps) and `--enable-gd --with-freetype --with-jpeg` (image thumbnails). WebP isn't in the build, so `--with-webp` is left out. If `configure` stops on an image library, remove that one option.
> - **Check after `make install`:** `php -v` shows 8.5.12, and `php -m | grep -i -E 'mysqli|pdo_mysql|openssl|curl|gd'` lists all five.
> - The offline-manual and PEAR steps are optional; skip them.

**Build and install:**

> **Side note (BLFS):** PHP has many more configure options that will enable support for various things. You can use ./configure --help to see a full list of the available options. Also, use of the PHP web site is highly recommended, as their online docs are very good. An example of a configure command that utilizes many of the most common dependencies can be found at . If, for whatever reason, you don't have libxml2-2.15.3 installed, you need to add --disable-libxml to the configure command in the instructions below. Note that this will prevent the pear command from being built.

**[BUILDER]** — Install PHP by running the following commands:

```bash
./configure --prefix=/usr                \
            --sysconfdir=/etc            \
            --localstatedir=/var         \
            --datadir=/usr/share/php     \
            --mandir=/usr/share/man      \
            --enable-fpm                 \
            --without-pear               \
            --with-fpm-user=apache       \
            --with-fpm-group=apache      \
            --with-fpm-systemd           \
            --with-config-file-path=/etc \
            --with-zlib                  \
            --enable-bcmath              \
            --with-bz2                   \
            --enable-calendar            \
            --enable-dba=shared          \
            --with-gdbm                  \
            --with-gmp                   \
            --enable-ftp                 \
            --with-gettext               \
            --enable-mbstring            \
            --disable-mbregex            \
            --with-readline              \
            --with-mysqli=mysqlnd        \
            --with-pdo-mysql=mysqlnd     \
            --with-openssl               \
            --with-curl                  \
            --enable-gd                  \
            --with-freetype              \
            --with-jpeg                  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install                                     &&
install -v -m644 php.ini-production /etc/php.ini &&

install -v -m755 -d /usr/share/doc/php-8.5.12 &&
install -v -m644    CODING_STANDARDS* EXTENSIONS NEWS README* UPGRADING* \
                    /usr/share/doc/php-8.5.12
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — The default configuration files for the fastCGI process manager are installed only if they do not already exist on the system. If this is the first installation, they should be renamed, as the root user:

```bash
if [ -f /etc/php-fpm.conf.default ]; then
  mv -v /etc/php-fpm.conf{.default,} &&
  mv -v /etc/php-fpm.d/www.conf{.default,}
fi
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For the Single HTML file:

```bash
install -v -m644 ../php_manual_en.html.gz \
    /usr/share/doc/php-8.5.12 &&
gunzip -v /usr/share/doc/php-8.5.12/php_manual_en.html.gz
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For the Many HTML files tarball:

```bash
tar -xvf ../php_manual_en.tar.gz \
    -C /usr/share/doc/php-8.5.12 --no-same-owner
```

**[BUILDER]** — *(Optional — skip if unsure)* The bundled pear is not installed because of a bug which might pollute the filesystem with several hidden files and directories. If pear is needed, execute the following commands to install it:

```bash
wget https://pear.php.net/go-pear.phar
php ./go-pear.phar
```

**Configure:**

*Example only — don't run:* You may have noticed the following from the output of the make install command:

```text
You may want to add: /usr/lib/php to your php.ini include_path
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If desired, add the entry using the following command as the root user:

```bash
sed -i 's@php/includes"@&\ninclude_path = ".:/usr/lib/php"@' \
    /etc/php.ini
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To enable fastCGI support in the Apache web server, two LoadModule directives must be added to the httpd.conf file. They are commented out, so just issue the following command as root user:

```bash
sed -i -e '/proxy_module/s/^#//'      \
       -e '/proxy_fcgi_module/s/^#//' \
       /etc/httpd/httpd.conf
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Those modules accept various ProxyPass directives. One possibility is (as the root user):

```bash
echo \
'ProxyPassMatch ^/(.*\.php)$ fcgi://127.0.0.1:9000/srv/www/$1' >> \
/etc/httpd/httpd.conf
```

*Example only — don't run:* Additionally, it may be useful to add an entry for index.php to the DirectoryIndex directive of the httpd.conf file. Lastly, adding a line to set up the .phps extension to show highlighted PHP source may be desirable:

```text
AddType application/x-httpd-php-source .phps
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — To start the php-fpm daemon at boot, install the systemd unit from the BLFS Systemd Units package by running the following command as the root user:

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-php-fpm
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf php-8.5.12.tar.xz | head -1 | cut -d/ -f1)"
```


### libevent-2.1.13

*BLFS 13.1 · ID `libevent` · Stage F* · *Build time:* 0.3 SBU (add 11 SBU for tests) · *Disk space:* 23 MB (with tests and API docs)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libevent/libevent/releases/download/release-2.1.13-stable/libevent-2.1.13-stable.tar.gz
```

MD5 sum of `libevent-2.1.13-stable.tar.gz`: `eaa0bd3472b5d6a52ac6b9e0b7418b03` (check with `md5sum libevent-2.1.13-stable.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libevent-2.1.13-stable.tar.gz
cd "$(tar -tf libevent-2.1.13-stable.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix an issue that prevents event_rpcgen.py from working:

```bash
sed -i 's/python/&3/' event_rpcgen.py
```

**[BUILDER]** — Install libevent by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen-1.18.0 installed and wish to build API documentation, issue :

```bash
doxygen Doxyfile
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the API documentation, install it by issuing the following commands as the root user:

```bash
install -v -m755 -d /usr/share/doc/libevent-2.1.13/api &&
cp      -v -R       html/* \
                    /usr/share/doc/libevent-2.1.13/api
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libevent-2.1.13-stable.tar.gz | head -1 | cut -d/ -f1)"
```


### MariaDB-12.3.3

*BLFS 13.1 · ID `mariadb` · Stage F* · *Build time:* 6.4 SBU (with parallelism=8, add 2.6 SBU for tests) · *Disk space:* 3.6 GB (906 MB installed)

**Requires:** `cmake`  
**Recommended (included):** `libevent`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://downloads.mariadb.org/interstitial/mariadb-12.3.3/source/mariadb-12.3.3.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/mariadb-12.3.3-openssl4_fixes-1.patch
```

MD5 sum of `mariadb-12.3.3.tar.gz`: `83d962d0f5917a0445786cc31337b118` (check with `md5sum mariadb-12.3.3.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mariadb-12.3.3.tar.gz
cd "$(tar -tf mariadb-12.3.3.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node notes for MariaDB.**
>
> - Its `make install` runs as root, in **TACHYON CHROOT**, in `/build/src/mariadb-12.3.3/build`. Run as builder, it fails with "Permission denied".
> - **Don't set a root password** (the book's `mariadb-admin -u root password` step): each installation gets its own random password at first boot (`tachyon-db-init`, Part 13).
> - The test server (`mariadbd-safe ... &`) runs in the background and returns the prompt at once (press Enter). The data folder is **`/srv/mariadb`**. Inside the chroot it opens port 3306 on the WSL machine until Tachyon Node's `skip-networking` (Part 10) is in place, and it names its log files after your Windows PC: stop it with `mariadb-admin -u root shutdown` (check with `pgrep -a mariadbd`) and remove `/srv/mariadb/<PC-NAME>.*` before leaving the chroot.

**Build and install:**

> **Warning (BLFS):** MariaDB and MySQL cannot be installed on the same system without extensive changes to the build configuration of one of the two applications.

> **Warning (BLFS):** If you are upgrading MariaDB from 11.x to 12.x, please pay special attention to the upgrade notes later in this page. Users of existing MariaDB installations may want to consider staying on the 11.8.x LTS branch instead, especially if they rely on the Galera functionality which was removed from MariaDB-12.x.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — For security reasons, running the server as an unprivileged user and group is strongly encouraged. Issue the following (as root) to create the user and group:

```bash
groupadd -g 40 mariadb &&
useradd -c "MariaDB Server" -d /srv/mariadb -g mariadb -s /bin/false -u 40 mariadb
```

**[BUILDER]** — Fix runtime issues with OpenSSL-4.0 and later:

```bash
patch -Np1 -i ../mariadb-12.3.3-openssl4_fixes-1.patch
```

**[BUILDER]** — Install MariaDB by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_BUILD_TYPE=Release                       \
      -D CMAKE_INSTALL_PREFIX=/usr                      \
      -D GRN_LOG_PATH=/var/log/groonga.log              \
      -D INSTALL_DOCDIR=share/doc/mariadb-12.3.3        \
      -D INSTALL_DOCREADMEDIR=share/doc/mariadb-12.3.3  \
      -D INSTALL_MANDIR=share/man                       \
      -D INSTALL_MYSQLSHAREDIR=share/mariadb            \
      -D INSTALL_MYSQLTESTDIR=share/mariadb/test        \
      -D INSTALL_PAMDIR=lib/security                    \
      -D INSTALL_PAMDATADIR=/etc/security               \
      -D INSTALL_PLUGINDIR=lib/mariadb/plugin           \
      -D INSTALL_SBINDIR=sbin                           \
      -D INSTALL_SCRIPTDIR=bin                          \
      -D INSTALL_SQLBENCHDIR=share/mariadb/bench        \
      -D INSTALL_SUPPORTFILESDIR=share/mariadb          \
      -D MYSQL_DATADIR=/srv/mariadb                     \
      -D MYSQL_UNIX_ADDR=/run/mariadb/mariadb.sock      \
      -D WITH_EXTRA_CHARSETS=complex                    \
      -D WITH_EMBEDDED_SERVER=ON                        \
      -D SKIP_TESTS=ON                                  \
      -D TOKUDB_OK=0                                    \
      -W no-author                                      \
      .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Create a basic /etc/my.cnf file using the following command as the root user:

```bash
cat > /etc/my.cnf << "EOF"
# Begin /etc/my.cnf

# The following options will be passed to all MySQL clients
[client]
#password       = your_password
port            = 3306
socket          = /run/mariadb/mariadb.sock

# The MySQL server
[server]
port            = 3306
socket          = /run/mariadb/mariadb.sock
datadir         = /srv/mariadb
skip-external-locking
key_buffer_size = 16M
max_allowed_packet = 1M
sort_buffer_size = 512K
net_buffer_length = 16K
myisam_sort_buffer_size = 8M

# Don't listen on a TCP/IP port at all.
skip-networking

# required unique id between 1 and 2^32 - 1
server-id       = 1

# Uncomment the following if you are using BDB tables
#bdb_cache_size = 4M
#bdb_max_lock = 10000

# InnoDB tables are now used by default
innodb_data_home_dir = /srv/mariadb
innodb_log_group_home_dir = /srv/mariadb
# All the innodb_xxx values below are the default ones:
innodb_data_file_path = ibdata1:12M:autoextend
# You can set .._buffer_pool_size up to 50 - 80 %
# of RAM but beware of setting memory usage too high
innodb_buffer_pool_size = 128M
innodb_log_file_size = 48M
innodb_log_buffer_size = 16M
innodb_flush_log_at_trx_commit = 1
innodb_lock_wait_timeout = 50

[mariadbdump]
quick
max_allowed_packet = 16M

[mysql]
no-auto-rehash
# Remove the next comment character if you are not familiar with SQL
#safe-updates

[isamchk]
key_buffer = 20M
sort_buffer_size = 20M
read_buffer = 2M
write_buffer = 2M

[myisamchk]
key_buffer_size = 20M
sort_buffer_size = 20M
read_buffer = 2M
write_buffer = 2M

[mariadbhotcopy]
interactive-timeout

# End /etc/my.cnf
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — You can now install a database and change the ownership to the unprivileged user and group (perform as the root user):

```bash
mariadb-install-db --basedir=/usr --datadir=/srv/mariadb --user=mariadb &&
chown -R mariadb:mariadb /srv/mariadb
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Further configuration requires that the MariaDB server is running. Start the server using the following commands as the root user:

```bash
install -v -m755 -o mariadb -g mariadb -d /run/mariadb &&
mariadbd-safe --user=mariadb 2>&1 >/dev/null &
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — A default installation does not set up a password for the administrator, so use the following command as the root user to set one.

```bash
mariadb-admin -u root password
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Configuration of the server is now finished. Shut the server down using the following command as the root user:

```bash
mariadb-admin -p shutdown
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install the mariadb.service unit included in the BLFS Systemd Units package as the root user to start the MariaDB server during system boot-up.

```bash
cd /build/src/blfs-systemd-units-20251204    # the BLFS systemd units folder (kept since Part 2.5)
make install-mariadb
```

> **Warning (BLFS):** Upgrading MariaDB from version 11 to 12 requires a full backup, a clean shutdown, uninstalling the old binaries, installing the version 12 binaries, restarting the server, and running the mariadb-upgrade command to update system tables. Skipping this backup can result in unrecoverable data.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mariadb-12.3.3.tar.gz | head -1 | cut -d/ -f1)"
```



### 10.1 Tachyon web stack settings

The Tachyon apps run on this computer only. By default the web server and database are **never** reachable from the network. Users who want to publish their own site to their LAN can open Apache later (10.3); the database stays local either way.

**Apache: listen on localhost only.** As root:

**[TACHYON CHROOT]**

```bash
sed -i 's/^Listen 80$/Listen 127.0.0.1:80/' /etc/httpd/httpd.conf
grep -n '^Listen' /etc/httpd/httpd.conf
grep -q '^ServerName' /etc/httpd/httpd.conf || echo 'ServerName localhost' >> /etc/httpd/httpd.conf
install -vdm755 -o root -g apache /srv/www/tachyon
sed -i 's/DirectoryIndex index.html/DirectoryIndex index.php index.html/' /etc/httpd/httpd.conf
grep -n '^ *DirectoryIndex' /etc/httpd/httpd.conf
```

**MariaDB: already local-only and small.** BLFS's `/etc/my.cnf` uses `skip-networking` (no network port at all) and a 128 MB buffer pool. Add two more memory savers, and allow the bulk loading the Exoplanet Database uses (14.5):

**[TACHYON CHROOT]**

```bash
cat >> /etc/my.cnf << "EOF"

# Tachyon Node settings
[mysqld]
performance_schema = OFF
max_connections    = 50
local_infile       = 1
EOF
```

**PHP: use MariaDB's socket, allow larger uploads.** BLFS's MariaDB socket is `/run/mariadb/mariadb.sock`. ADIF logbooks and GGUF model metadata can be large, so raise the upload limits too:

**[TACHYON CHROOT]**

```bash
sed -i -e 's|^pdo_mysql.default_socket.*|pdo_mysql.default_socket = /run/mariadb/mariadb.sock|' \
       -e 's|^mysqli.default_socket.*|mysqli.default_socket = /run/mariadb/mariadb.sock|' \
       -e 's|^upload_max_filesize.*|upload_max_filesize = 64M|' \
       -e 's|^post_max_size.*|post_max_size = 64M|' /etc/php.ini
grep -n -E 'default_socket|upload_max_filesize|post_max_size' /etc/php.ini
```

> **Warning:** **Tachyon Node release override.** In Stage F, **skip** BLFS's `mariadb-admin -u root password` step, and shut the server down with `mariadb-admin -u root shutdown` instead of `mariadb-admin -p shutdown`. Without a password, the database's root account is reachable only by the computer's own root user, through the socket. Each installation gets its own random application password at first boot (16.1). A shared root password baked into every downloaded image would be a security hole.

Enable and test, as root:

**[TACHYON CHROOT]**

```bash
install -vdm755 -o mariadb -g mariadb /run/mariadb
mariadbd-safe --user=mariadb >/dev/null 2>&1 &
until mariadb-admin -u root ping >/dev/null 2>&1; do sleep 1; done; echo "MariaDB is up"
mariadb -u root -e 'SELECT VERSION();'
systemctl enable httpd.service php-fpm.service mariadb.service
```

Apache and PHP-FPM get their real test at the next boot test (`http://localhost/` in Firefox, Part 11). Leave MariaDB running for 10.2.

### 10.2 The Tachyon database

One database, **`tachyon`**, holds everything the Tachyon apps share: the station logbook, space-weather history, cached NASA data, saved radio streams, AI Oracle conversations and settings. The exoplanet catalog has its own database (`tachyon_exoplanets`, 14.5), because it's replaced in one piece at every refresh. Save the schema where first boot can find it:

**[TACHYON CHROOT]**

```bash
install -vdm755 /usr/share/tachyon/schema
cat > /usr/share/tachyon/schema/tachyon-core.sql << "EOF"
-- Tachyon Node core schema
SET NAMES utf8mb4;

-- Station profile(s): call sign, grid, rig (one per operator or station)
CREATE TABLE IF NOT EXISTS stations (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  callsign      VARCHAR(20)  NOT NULL,
  operator_name VARCHAR(100),
  grid          VARCHAR(10),
  latitude      DECIMAL(9,6),
  longitude     DECIMAL(9,6),
  rig           VARCHAR(120),
  antenna       VARCHAR(160),
  power_w       SMALLINT UNSIGNED,
  is_default    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Logbook: one row per contact, ADIF field names
CREATE TABLE IF NOT EXISTS qsos (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  station_id    INT UNSIGNED NULL,
  `call`        VARCHAR(20)  NOT NULL,   -- backticks: CALL is an SQL keyword
  qso_date      DATE         NOT NULL,
  time_on       TIME         NOT NULL,
  time_off      TIME,
  band          VARCHAR(10),
  freq_mhz      DECIMAL(12,6),
  mode          VARCHAR(20),
  submode       VARCHAR(20),
  rst_sent      VARCHAR(10),
  rst_rcvd      VARCHAR(10),
  gridsquare    VARCHAR(10),
  name          VARCHAR(100),
  qth           VARCHAR(120),
  country       VARCHAR(80),
  dxcc          SMALLINT UNSIGNED,
  comment       VARCHAR(255),
  source        VARCHAR(40),          -- fldigi, js8call, manual, adif-import
  adif_extra    JSON,                 -- any other ADIF fields, kept as they came
  UNIQUE KEY one_contact (`call`, qso_date, time_on, band, mode),
  KEY by_date (qso_date),
  FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Space weather: one row per reading from NOAA SWPC (14.3)
CREATE TABLE IF NOT EXISTS spacewx (
  observed_at   DATETIME     NOT NULL,
  metric        VARCHAR(32)  NOT NULL,   -- kp, sfi, xray_flux, sw_speed, sw_bz, proton_10mev, ...
  value         DOUBLE       NOT NULL,
  source        VARCHAR(160),
  PRIMARY KEY (metric, observed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS spacewx_alerts (
  id            VARCHAR(64)  PRIMARY KEY,  -- SWPC product id + issue time
  issued_at     DATETIME     NOT NULL,
  message       TEXT         NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- NASA Data desk: cached API answers (APOD, DONKI, NeoWs, ...)
CREATE TABLE IF NOT EXISTS nasa_cache (
  endpoint      VARCHAR(80)  NOT NULL,
  query_key     VARCHAR(190) NOT NULL,
  fetched_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  body          JSON         NOT NULL,
  PRIMARY KEY (endpoint, query_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Radio Streams: saved stations
CREATE TABLE IF NOT EXISTS streams (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(160) NOT NULL,
  url           VARCHAR(500) NOT NULL,
  kind          ENUM('broadcast','scanner','websdr','ham-net','other') NOT NULL DEFAULT 'broadcast',
  country       VARCHAR(80),
  tags          VARCHAR(255),
  favorite      BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY (url(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- AI Oracle: conversations and messages
CREATE TABLE IF NOT EXISTS oracle_chats (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title         VARCHAR(200),
  provider      VARCHAR(32)  NOT NULL,   -- local, anthropic, openai, xai, gemini, moonshot
  model         VARCHAR(120) NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS oracle_messages (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  chat_id       BIGINT UNSIGNED NOT NULL,
  role          ENUM('system','user','assistant') NOT NULL,
  content       MEDIUMTEXT   NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chat_id) REFERENCES oracle_chats(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Settings shared by the apps (key/value); API keys are stored encrypted (14.8)
CREATE TABLE IF NOT EXISTS settings (
  name          VARCHAR(100) PRIMARY KEY,
  value         TEXT,
  encrypted     BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
EOF
mariadb -u root -e 'CREATE DATABASE tachyon_test CHARACTER SET utf8mb4'
mariadb -u root tachyon_test < /usr/share/tachyon/schema/tachyon-core.sql
mariadb -u root -e 'SHOW TABLES' tachyon_test
mariadb -u root -e 'DROP DATABASE tachyon_test'
mariadb-admin -u root shutdown; sleep 3; pgrep -a mariadbd || echo "MariaDB stopped"
rm -fv /srv/mariadb/$(hostname).*
```

`SHOW TABLES` must list **9** tables. The test server names its log files after your Windows PC (the chroot's host name); the last line removes them.

> **Side note:** `qsos` uses ADIF's own field names (`call`, `qso_date`, `time_on`, `band`, `mode`, `rst_sent` ...), so imports from fldigi, JS8Call and other loggers map one to one, and the `UNIQUE` key stops the same contact from being imported twice. Fields the table doesn't have go into `adif_extra` as JSON, so an ADIF export gives back everything that came in.

### 10.3 Opening the web server to the LAN (users' choice, not the default)

Some users want to show their own pages (a station dashboard, a club site) to other machines at home. That's a one-line change they make themselves, and it never exposes the database (`skip-networking`) or the Tachyon apps' settings pages, which only answer requests from the machine itself (14.1). Document it in the release notes; don't do it in the image:

**Example only — don't run**

```text
# /etc/httpd/httpd.conf:  Listen 127.0.0.1:80   ->   Listen 80
# then: sudo systemctl restart httpd, and allow port 80 in the firewall if one is enabled
```

> **Checkpoint:** Take snapshot **`F-webstack`**.

**[OPENSUSE ROOT]** — snapshot `F-webstack`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-F-webstack.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-F-webstack.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 11 — Stage G: Everyday Apps

Everyday apps: **Firefox** (it also opens every Tachyon web app), **Evince** (PDF), **Parole** (music) and **mpv** (video, and the player behind Radio Streams). Building Evince and mpv pulls in **Qt 6**, **FFmpeg** and **Boost**, which the radio apps in Part 13 need anyway.

> **Warning:** Firefox and Qt 6 are very large builds. Give WSL its full memory, limit jobs as in 0.3, and don't run them while IPRPS compiles something big. Expect several hours each.

**28 packages, in build order:** dav1d-1.5.4, SDL3-3.4.14, sdl2-compat-2.32.70, tiff-4.7.2, libwebp-1.6.0, c-ares-1.34.8, Node.js-24.19.0, Firefox-153.2.0esr, libhandy-1.8.3, OpenJPEG-2.5.4, boost-1.92.0, Double-conversion-3.4.0, libass-0.17.5, x264-20250815, FFmpeg-9.0.1, XCB Utilities, Qt-6.11.2, Poppler-26.08.0, Evince-48.4, dbus-glib-0.114, utfcpp-4.1.1, Taglib-2.3.1, Parole-4.20.0, Glad-2.0.8, libplacebo-7.360.1, luajit-20260213, Uchardet-0.0.8, mpv-0.41.0.

### dav1d-1.5.4

*BLFS 13.1 · ID `dav1d` · Stage G* · *Build time:* 0.3 SBU (using parallelism=4; with tests) · *Disk space:* 26 MB (with tests)

**Recommended (included):** `nasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://code.videolan.org/videolan/dav1d/-/archive/1.5.4/dav1d-1.5.4.tar.gz
```

MD5 sum of `dav1d-1.5.4.tar.gz`: `af9b8fdb97f436a76b73425ed16b6239` (check with `md5sum dav1d-1.5.4.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf dav1d-1.5.4.tar.gz
cd "$(tar -tf dav1d-1.5.4.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install dav1d by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release --wrap-mode=nofallback .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf dav1d-1.5.4.tar.gz | head -1 | cut -d/ -f1)"
```


### SDL3-3.4.14

*BLFS 13.1 · ID `sdl3` · Stage G* · *Build time:* 0.3 SBU (Using parallelism=4; add 0.3 SBU for tests) · *Disk space:* 121 MB (add 105 MB for tests)

**Requires:** `cmake`  
**Recommended (included):** `alsa-lib`, `libusb`, `libxkbcommon`, `mesa`, `pipewire`, `pulseaudio`, `vulkan-loader`, `wayland-protocols`, `xorg7-lib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.libsdl.org/release/SDL3-3.4.14.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/SDL3-3.4.14-upstream_fixes-1.patch
```

MD5 sum of `SDL3-3.4.14.tar.gz`: `32968d1180d29903e70cd3f7fc38470b` (check with `md5sum SDL3-3.4.14.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf SDL3-3.4.14.tar.gz
cd "$(tar -tf SDL3-3.4.14.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Fix potential conflicts with getresuid by applying a patch:

```bash
patch -Np1 -i ../SDL3-3.4.14-upstream_fixes-1.patch
```

**[BUILDER]** — Install SDL3 by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D SDL_TEST_LIBRARY=OFF      \
      -D SDL_STATIC=OFF            \
      -D SDL_RPATH=OFF             \
      -W no-author -G Ninja ..     &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**Testing SDL3:**

**[BUILDER]** — *(Optional — skip if unsure)* If you want to build the tests, issue the following commands:

```bash
mkdir ../build-tests &&
cd    ../build-tests &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D SDL_STATIC=OFF            \
      -D SDL_RPATH=OFF             \
      -D SDL_TESTS=ON              \
      -D SDL_INSTALL_TESTS=ON      \
      -W no-author -G Ninja ..     &&

ninja &&
DESTDIR=$PWD/TESTS ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf SDL3-3.4.14.tar.gz | head -1 | cut -d/ -f1)"
```


### sdl2-compat-2.32.70

*BLFS 13.1 · ID `sdl2` · Stage G* · *Build time:* 0.1 SBU (add 0.1 SBU for tests) · *Disk space:* 63 MB (add 29 MB for tests)

**Requires:** `cmake`, `sdl3`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.libsdl.org/release/sdl2-compat-2.32.70.tar.gz
```

MD5 sum of `sdl2-compat-2.32.70.tar.gz`: `ba9179f09652a6395b3673e4ce8c473b` (check with `md5sum sdl2-compat-2.32.70.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf sdl2-compat-2.32.70.tar.gz
cd "$(tar -tf sdl2-compat-2.32.70.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install sdl2-compat by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr   \
      -D CMAKE_BUILD_TYPE=Release    \
      -D CMAKE_SKIP_INSTALL_RPATH=ON \
      -D SDL2COMPAT_STATIC=OFF       \
      -D SDL2COMPAT_TESTS=OFF        \
      -W no-author -G Ninja ..       &&

ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
rm -vf /usr/lib/libSDL2_test.a
```

**Testing sdl2-compat:**

**[BUILDER]** — *(Optional — skip if unsure)* If you want to build the tests, issue the following commands:

```bash
mkdir ../build-tests &&
cd    ../build-tests &&

cmake -D CMAKE_INSTALL_PREFIX=/usr   \
      -D CMAKE_BUILD_TYPE=Release    \
      -D CMAKE_SKIP_INSTALL_RPATH=ON \
      -D SDL2COMPAT_INSTALL_TESTS=ON \
      -D SDL2COMPAT_STATIC=OFF       \
      -D SDL2COMPAT_TESTS=ON         \
      -W no-author -G Ninja ..       &&

ninja &&
DESTDIR=$PWD/TESTS ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf sdl2-compat-2.32.70.tar.gz | head -1 | cut -d/ -f1)"
```


### tiff-4.7.2

*BLFS 13.1 · ID `tiff` · Stage G* · *Build time:* 0.3 SBU (with tests) · *Disk space:* 56 MB (with tests)

**Recommended (included):** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.osgeo.org/libtiff/tiff-4.7.2.tar.gz
```

MD5 sum of `tiff-4.7.2.tar.gz`: `a2a65ea450b8f469c667128848ffebfc` (check with `md5sum tiff-4.7.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf tiff-4.7.2.tar.gz
cd "$(tar -tf tiff-4.7.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install tiff by running the following commands:

```bash
mkdir -p tiff-build &&
cd       tiff-build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -W no-author -G Ninja ..
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install &&
mv -v /usr/share/doc/tiff{,-4.7.2}
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf tiff-4.7.2.tar.gz | head -1 | cut -d/ -f1)"
```


### libwebp-1.6.0

*BLFS 13.1 · ID `libwebp` · Stage G* · *Build time:* 0.3 SBU · *Disk space:* 41 MB

**Recommended (included):** `libjpeg`, `libpng`, `tiff`, `sdl2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-1.6.0.tar.gz
```

MD5 sum of `libwebp-1.6.0.tar.gz`: `cceb6447180f961473b181c9ef38b630` (check with `md5sum libwebp-1.6.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libwebp-1.6.0.tar.gz
cd "$(tar -tf libwebp-1.6.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libwebp by running the following commands:

```bash
./configure --prefix=/usr           \
            --enable-libwebpmux     \
            --enable-libwebpdemux   \
            --enable-libwebpdecoder \
            --enable-libwebpextras  \
            --enable-swap-16bit-csp \
            --disable-static        &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libwebp-1.6.0.tar.gz | head -1 | cut -d/ -f1)"
```


### c-ares-1.34.8

*BLFS 13.1 · ID `c-ares` · Stage G* · *Build time:* 0.1 SBU · *Disk space:* 11 MB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/c-ares/c-ares/releases/download/v1.34.8/c-ares-1.34.8.tar.gz
```

MD5 sum of `c-ares-1.34.8.tar.gz`: `a0568780ffe1476160a6bbb4b6737261` (check with `md5sum c-ares-1.34.8.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf c-ares-1.34.8.tar.gz
cd "$(tar -tf c-ares-1.34.8.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install c-ares by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake  -D CMAKE_INSTALL_PREFIX=/usr .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf c-ares-1.34.8.tar.gz | head -1 | cut -d/ -f1)"
```


### Node.js-24.19.0

*BLFS 13.1 · ID `nodejs` · Stage G* · *Build time:* 16 SBU (add 3.5 SBU for tests: both using parallelism=8 and 8 CPUs online, parts of the tests will use all online CPUs) · *Disk space:* 1.4 GB (with tests)

**Requires:** `which`  
**Recommended (included):** `brotli`, `c-ares`, `icu`, `libuv`, `nghttp2`, `simdutf`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://nodejs.org/dist/v24.19.0/node-v24.19.0.tar.xz
```

MD5 sum of `node-v24.19.0.tar.xz`: `9746bea71fd37c5ec17236b713e0879f` (check with `md5sum node-v24.19.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf node-v24.19.0.tar.xz
cd "$(tar -tf node-v24.19.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node: finish the build before installing.** Node.js is a long build. Let `make` finish in BUILDER (`-j4` uses less memory; check with `out/Release/node --version`) before running `make install` as root. If `make install` starts compiling (`g++ -o ...` lines), the build wasn't finished: press Ctrl+C, run `chown -R builder:builder /build/src/node-v24.19.0` in TACHYON CHROOT, and finish `make` in BUILDER.

**Build and install:**

**[BUILDER]** — Build Node.js by running the following commands:

```bash
./configure --prefix=/usr          \
            --shared-brotli        \
            --shared-cares         \
            --shared-libuv         \
            --shared-nghttp2       \
            --shared-openssl       \
            --shared-simdutf       \
            --shared-zlib          \
            --with-intl=system-icu &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
ln -sf node /usr/share/doc/node-24.19.0
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf node-v24.19.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Firefox-153.2.0esr

*BLFS 13.1 · ID `firefox` · Stage G* · *Build time:* 15 SBU using -j8, without tests · *Disk space:* 8.9 GB (268 MB installed) without tests

**Requires:** `cbindgen`, `gtk3`, `libnotify`, `libarchive`, `llvm`, `nodejs`, `pulseaudio`, `alsa-lib`, `startup-notification`  
**Recommended (included):** `dav1d`, `icu`, `libaom`, `libevent`, `libvpx`, `libwebp`, `nasm`, `nss`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.mozilla.org/pub/firefox/releases/153.2.0esr/source/firefox-153.2.0esr.source.tar.xz
```

MD5 sum of `firefox-153.2.0esr.source.tar.xz`: `127f9c7fe72cf8cc9a47f35a051303f0` (check with `md5sum firefox-153.2.0esr.source.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf firefox-153.2.0esr.source.tar.xz
cd "$(tar -tf firefox-153.2.0esr.source.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node release override.** BLFS notes that a Firefox built with `--enable-official-branding` **cannot be distributed**, and its mozconfig embeds a Google location API key. In the mozconfig below, both lines are already commented out. The browser then builds with Mozilla's generic "unofficial" branding, which may be redistributed.

> **Side note:** **Running `./mach`.** `cat > mozconfig`, the two `export` lines and `./mach build` must all run **inside the Firefox source folder** (`ls mach mozconfig` lists both). `MOZBUILD_STATE_PATH=${PWD}/mozbuild` takes the folder you're in, so export it again after changing folders. Firefox is the longest build of the project (several hours). If it's killed for lack of memory, run `export MOZ_PARALLEL_BUILD=4` before `./mach build`. After an interruption, the same commands in the same folder continue the build. The two `export` lines are also needed in TACHYON CHROOT before `./mach install`.

**Build and install:**

**[BUILDER]** — The configuration of Firefox is accomplished by creating a mozconfig file containing the desired configuration options. A default mozconfig is created below. To see the entire list of available configuration options (and an abbreviated description of some…

```bash
cat > mozconfig << "EOF"
# If you have a multicore machine, all cores will be used by default.

# If you have installed (or will install) wireless-tools, and you wish
# to use geolocation web services, comment out this line
ac_add_options --disable-necko-wifi

# Comment out the following line if you wish not to use Google's Location
# Service (GLS).  Note that if Geoclue is installed and configured to use
# GLS (as the BLFS instruction does), Firefox can access GLS via Geoclue
# anyway.  On the other hand if Geoclue is not installed (or not properly
# configured) and this line is commented out, the website requiring a
# location service will not function properly.
# Tachyon Node: no embedded third-party API key in distributed builds
# ac_add_options --with-google-location-service-api-keyfile=$PWD/google-key

# If you wish to use libproxy to determine proxy server information, you will
# need to install the libproxy package and then uncomment the option below:
#ac_add_options --enable-libproxy

# Uncomment the following option if you have not installed PulseAudio and
# want to use alsa instead
#ac_add_options --enable-audio-backends=alsa

# Comment out following options if you have not installed
# recommended dependencies:
ac_add_options --with-system-av1
ac_add_options --with-system-icu
ac_add_options --with-system-libevent
ac_add_options --with-system-libvpx
ac_add_options --with-system-nspr
ac_add_options --with-system-nss
ac_add_options --with-system-webp

# Firefox provides a copy of dav1d if it has not been installed. If you have
# not installed nasm and ffmpeg, uncomment the following line:
#ac_add_options --disable-av1

# You cannot distribute the binary if you do this.
# Tachyon Node: official branding may not be redistributed without Mozilla's permission
# ac_add_options --enable-official-branding

# Stripping is now enabled by default.
# Uncomment these lines if you need to run a debugger:
#ac_add_options --disable-strip
#ac_add_options --disable-install-strip

# Disabling debug symbols makes the build much smaller and a little
# faster. Comment this if you need to run a debugger.
ac_add_options --disable-debug-symbols

# The BLFS editors recommend not changing anything below this line:
ac_add_options --prefix=/usr
ac_add_options --enable-application=browser
ac_add_options --disable-crashreporter
ac_add_options --disable-updater

# Enabling the tests will use a lot more space and significantly
# increase the build time, for no obvious benefit.
ac_add_options --disable-tests

# This enables SIMD optimization in the shipped encoding_rs crate.
ac_add_options --enable-rust-simd

ac_add_options --enable-system-ffi
ac_add_options --enable-system-pixman

ac_add_options --with-system-jpeg
ac_add_options --with-system-png
ac_add_options --with-system-zlib

# Sandboxing works well on x86_64 but might cause issues on other
# platforms, e.g. i686.
[ $(uname -m) != x86_64 ] && ac_add_options --disable-sandbox

# Using sandboxed wasm libraries has been moved to all builds instead
# of only mozilla automation builds. It requires extra llvm packages
# and was reported to seriously slow the build. Disable it.
ac_add_options --without-wasm-sandboxed-libraries

# The following option unsets Telemetry Reporting. With the Addons Fiasco,
# Mozilla was found to be collecting user's data, including saved passwords and
# web form data, without users consent. Mozilla was also found shipping updates
# to systems without the user's knowledge or permission.
# As a result of this, use the following command to permanently disable
# telemetry reporting in Firefox.
unset MOZ_TELEMETRY_REPORTING

mk_add_options MOZ_OBJDIR=@TOPSRCDIR@/firefox-build-dir

# By default firefox will attempt to use the window class firefox-default on
# launch. This makes the icon not work properly because wayland does not
# support the X11 property  class header. Change the remoting name to fix this.
# This is also reflected in the .desktop file where StartupWMClass is set to
# firefox.
MOZ_APP_REMOTINGNAME=firefox
EOF
```

> **Side note (BLFS):** Taken from Arch Linux - an immensely helpful link - Thanks The Google API Key below is specific to LFS. If using these instructions for another distro, or if you intend to distribute binary copies of the software using these instructions, please obtain your own key following the instructions located at . BLFS Devs, register an account at Google with your @linuxfromscratch.org email address, and I'll make you an administrator for the 'Google APIs for LFS' project (where the API and OAuth keys were created for use in the book).

**[BUILDER]** — If the geolocation APIs are needed:

```bash
# Tachyon Node: skip this step. The key belongs to the LFS project and must not be
# built into Tachyon Node; Firefox works without geolocation.
```

> **Side note (BLFS):** If you are compiling this package in chroot you must ensure that /dev/shm is mounted. If you do not do this, the Python configuration will fail with a traceback report referencing /usr/lib/pythonN.N/multiprocessing/synchronize.py. As the root user, run: mountpoint -q /dev/shm || mount -t tmpfs devshm /dev/shm

**[BUILDER]** — *(Optional — skip if unsure)* If you are compiling this package in chroot you must ensure that /dev/shm is mounted. If you do not do this, the Python configuration will fail with a traceback report referencing /usr/lib/pythonN.N/multiprocessing/synchronize.py. As the root user, run:…

```bash
mountpoint -q /dev/shm || mount -t tmpfs devshm /dev/shm
```

**[BUILDER]** — Compile Firefox by issuing the following commands:

```bash
export MACH_BUILD_PYTHON_NATIVE_PACKAGE_SOURCE=none &&
export MOZBUILD_STATE_PATH=${PWD}/mozbuild          &&
./mach build
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
export MACH_BUILD_PYTHON_NATIVE_PACKAGE_SOURCE=none &&
./mach install
```

**[BUILDER]** — Empty the environment variables which were set above:

```bash
unset MACH_BUILD_PYTHON_NATIVE_PACKAGE_SOURCE
unset MOZBUILD_STATE_PATH
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If you use a desktop environment like Gnome or KDE you may want to create a firefox.desktop file so that Firefox appears in the panel's menus. As the root user:

```bash
mkdir -pv /usr/share/applications &&
mkdir -pv /usr/share/pixmaps      &&

MIMETYPE="text/xml;text/mml;text/html;"                            &&
MIMETYPE+="application/xhtml+xml;application/vnd.mozilla.xul+xml;" &&
MIMETYPE+="x-scheme-handler/http;x-scheme-handler/https"           &&

cat > /usr/share/applications/firefox.desktop << EOF &&
[Desktop Entry]
Encoding=UTF-8
Name=Firefox Web Browser
Comment=Browse the World Wide Web
GenericName=Web Browser
Exec=firefox %u
Terminal=false
Type=Application
Icon=firefox
Categories=GNOME;GTK;Network;WebBrowser;
MimeType=$MIMETYPE
StartupNotify=true
StartupWMClass=firefox
EOF

unset MIMETYPE &&

ln -sfv /usr/lib/firefox/browser/chrome/icons/default/default128.png \
        /usr/share/pixmaps/firefox.png
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf firefox-153.2.0esr.source.tar.xz | head -1 | cut -d/ -f1)"
```


### libhandy-1.8.3

*BLFS 13.1 · ID `libhandy1` · Stage G* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 24 MB (with tests)

**Requires:** `gtk3`  
**Recommended (included):** `vala`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/libhandy/1.8/libhandy-1.8.3.tar.xz
```

MD5 sum of `libhandy-1.8.3.tar.xz`: `af586a91ff6d4093a6e7e283dfab5f7f` (check with `md5sum libhandy-1.8.3.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libhandy-1.8.3.tar.xz
cd "$(tar -tf libhandy-1.8.3.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libhandy by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr --buildtype=release .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libhandy-1.8.3.tar.xz | head -1 | cut -d/ -f1)"
```


### OpenJPEG-2.5.4

*BLFS 13.1 · ID `openjpeg2` · Stage G* · *Build time:* 0.2 SBU (add 1.1 SBU for tests) · *Disk space:* 16 MB (add 1.7 GB for tests)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/uclouvain/openjpeg/archive/v2.5.4/openjpeg-2.5.4.tar.gz
```

MD5 sum of `openjpeg-2.5.4.tar.gz`: `6160de075bb5191e482bc0f024b375e4` (check with `md5sum openjpeg-2.5.4.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf openjpeg-2.5.4.tar.gz
cd "$(tar -tf openjpeg-2.5.4.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install OpenJPEG by running the following commands:

```bash
mkdir -v build &&
cd       build &&

cmake -D CMAKE_BUILD_TYPE=Release  \
      -D CMAKE_INSTALL_PREFIX=/usr \
      -D BUILD_STATIC_LIBS=OFF ..  &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to run the tests, some additional files are required. Download these files and run the tests using the following commands, but note that 8 tests are known to fail:

```bash
git clone https://github.com/uclouvain/openjpeg-data.git --depth 1 &&
OPJ_DATA_ROOT=$PWD/openjpeg-data cmake -D BUILD_TESTING=ON ..      &&
make                                                               &&
make test
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&
cp -rv ../doc/man -T /usr/share/man
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf openjpeg-2.5.4.tar.gz | head -1 | cut -d/ -f1)"
```


### boost-1.92.0

*BLFS 13.1 · ID `boost` · Stage G* · *Build time:* 1.7 SBU (Using parallelism=4; add 0.2 SBU for tests) · *Disk space:* 959 MB (208 MB installed)

**Recommended (included):** `which`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/boostorg/boost/releases/download/boost-1.92.0/boost-1.92.0-b2-nodocs.tar.xz
```

MD5 sum of `boost-1.92.0-b2-nodocs.tar.xz`: `01f7ba6534c21e1b49dc9f69524bf5e4` (check with `md5sum boost-1.92.0-b2-nodocs.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf boost-1.92.0-b2-nodocs.tar.xz
cd "$(tar -tf boost-1.92.0-b2-nodocs.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First, fix a build issue which occurs in the stacktrace library. This issue is specific to i686 systems.

```bash
case $(uname -m) in
   i?86)
      sed -e "s/defined(__MINGW32__)/& || defined(__i386__)/" \
          -i ./libs/stacktrace/src/exception_headers.h ;;
esac
```

**[BUILDER]** — This package can be built with several jobs running in parallel. In the instructions below, all available logical cores are used. Replace $(nproc) with the number of logical cores you want to use if you don't want to use all. Install Boost by running the…

```bash
./bootstrap.sh --prefix=/usr --with-python=python3 &&
./b2 stage -j$(nproc) threading=multi link=shared
```

> **Side note (BLFS):** Boost installs many versioned directories in /usr/lib/cmake. If a new version of Boost is installed over a previous version, the older cmake directories need to be explicitly removed. To do this, run as the root user: before installing the new version.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* Boost installs many versioned directories in /usr/lib/cmake. If a new version of Boost is installed over a previous version, the older cmake directories need to be explicitly removed. To do this, run as the root user: before installing the new version.

```bash
rm -rf /usr/lib/cmake/[Bb]oost*
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
./b2 install threading=multi link=shared
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf boost-1.92.0-b2-nodocs.tar.xz | head -1 | cut -d/ -f1)"
```


### Double-conversion-3.4.0

*BLFS 13.1 · ID `double-conversion` · Stage G* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 62 MB (with tests)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/google/double-conversion/archive/v3.4.0/double-conversion-3.4.0.tar.gz
```

MD5 sum of `double-conversion-3.4.0.tar.gz`: `cb2e555c32614f680ba928e962dda9be` (check with `md5sum double-conversion-3.4.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf double-conversion-3.4.0.tar.gz
cd "$(tar -tf double-conversion-3.4.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Double-conversion by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr        \
      -D CMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -D BUILD_SHARED_LIBS=ON             \
      -D BUILD_TESTING=ON                 \
      ..                                  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf double-conversion-3.4.0.tar.gz | head -1 | cut -d/ -f1)"
```


### libass-0.17.5

*BLFS 13.1 · ID `libass` · Stage G* · *Build time:* 0.1 SBU · *Disk space:* 9.9 MB

**Requires:** `freetype2`, `fribidi`  
**Recommended (included):** `fontconfig`, `nasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/libass/libass/releases/download/0.17.5/libass-0.17.5.tar.xz
```

MD5 sum of `libass-0.17.5.tar.xz`: `d9aeb9dac0ca97acbaae96c35af4013b` (check with `md5sum libass-0.17.5.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libass-0.17.5.tar.xz
cd "$(tar -tf libass-0.17.5.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libass by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libass-0.17.5.tar.xz | head -1 | cut -d/ -f1)"
```


### x264-20250815

*BLFS 13.1 · ID `x264` · Stage G* · *Build time:* 0.2 SBU (Using parallelism=4) · *Disk space:* 15 MB

**Recommended (included):** `nasm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://anduin.linuxfromscratch.org/BLFS/x264/x264-20250815.tar.xz
```

MD5 sum of `x264-20250815.tar.xz`: `a4adb6f7d2644043765885e54abc3955` (check with `md5sum x264-20250815.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf x264-20250815.tar.xz
cd "$(tar -tf x264-20250815.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install x264 by running the following commands:

```bash
./configure --prefix=/usr   \
            --enable-shared \
            --disable-cli   &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf x264-20250815.tar.xz | head -1 | cut -d/ -f1)"
```


### FFmpeg-9.0.1

*BLFS 13.1 · ID `ffmpeg` · Stage G* · *Build time:* 1.6 SBU (using parallelism=4; add 3.2 SBU (with THREADS=4) to run the FATE suite after sample files are downloaded; add 0.2 SBU for doxygen docs) · *Disk space:* 297 MB (add 1.7 GB for the FATE suite/tests, add 889 MB for documentation)

**Recommended (included):** `dav1d`, `libaom`, `libass`, `freetype2`, `lame`, `libvorbis`, `libvpx`, `opus`, `svt-av1`, `x264`, `x265`, `nasm`, `alsa-lib`, `libva`, `sdl2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ffmpeg.org/releases/ffmpeg-9.0.1.tar.xz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/ffmpeg-9.0.1-chromium_method-1.patch
```

MD5 sum of `ffmpeg-9.0.1.tar.xz`: `3ed2aab5ce5d18a3c5e0d22d8ca3fadb` (check with `md5sum ffmpeg-9.0.1.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf ffmpeg-9.0.1.tar.xz
cd "$(tar -tf ffmpeg-9.0.1.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Warning:** **Tachyon Node release override.** BLFS builds FFmpeg with `--enable-nonfree` and `--enable-libfdk-aac`. FFmpeg built that way may **not be redistributed**. The command below already has both options removed, so the result is GPL and redistributable. (fdk-aac is left out of the Tachyon Node build for the same reason.)

**Build and install:**

**[BUILDER]** — First, apply a patch that adds an API necessary for some packages to build: qtwebengine

```bash
patch -Np1 -i ../ffmpeg-9.0.1-chromium_method-1.patch
```

**[BUILDER]** — Install FFmpeg by running the following commands:

```bash
./configure --prefix=/usr        \
            --enable-gpl         \
            --enable-version3    \
            --disable-static     \
            --enable-shared      \
            --disable-debug      \
            --enable-libaom      \
            --enable-libass      \
            --enable-libfreetype \
            --enable-libmp3lame  \
            --enable-libopus     \
            --enable-libvorbis   \
            --enable-libvpx      \
            --enable-libx264     \
            --enable-libx265     \
            --enable-openssl     \
            --enable-libdav1d    \
            --enable-libsvtav1   \
            --ignore-tests=enhanced-flv-av1,enhanced-flv-multitrack \
            --docdir=/usr/share/doc/ffmpeg-9.0.1 &&

make &&

gcc tools/qt-faststart.c -o tools/qt-faststart
```

**[BUILDER]** — HTML documentation was built in the previous step. If you have texlive-20260301-source installed and wish to build PDF and Postscript versions of the documentation, issue the following commands:

```bash
pushd doc &&
for DOCNAME in `basename -s .html *.html`
do
    texi2pdf -b $DOCNAME.texi &&
    texi2dvi -b $DOCNAME.texi &&

    dvips    -o $DOCNAME.ps   \
                $DOCNAME.dvi
done &&
popd &&
unset DOCNAME
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Doxygen-1.18.0 installed and you wish to build (if --disable-doc was used) or rebuild the html documentation, issue:

```bash
doxygen doc/Doxyfile
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install &&

install -v -m755    tools/qt-faststart /usr/bin &&
install -v -m755 -d           /usr/share/doc/ffmpeg-9.0.1 &&
install -v -m644    doc/*.txt /usr/share/doc/ffmpeg-9.0.1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If the PDF and Postscript documentation was built, issue the following commands, as the root user, to install them:

```bash
install -v -m644 doc/*.pdf /usr/share/doc/ffmpeg-9.0.1 &&
install -v -m644 doc/*.ps  /usr/share/doc/ffmpeg-9.0.1
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you used doxygen to manually create the API documentation, install it by issuing the following commands as the root user:

```bash
install -v -m755 -d /usr/share/doc/ffmpeg-9.0.1/api                     &&
cp -vr doc/doxy/html/* /usr/share/doc/ffmpeg-9.0.1/api                  &&
find /usr/share/doc/ffmpeg-9.0.1/api -type f -exec chmod -c 0644 \{} \; &&
find /usr/share/doc/ffmpeg-9.0.1/api -type d -exec chmod -c 0755 \{} \;
```

**[BUILDER]** — To properly test the installation you must have rsync-3.5.0 installed and follow the instructions for the FFmpeg Automated Testing Environment (FATE). First, about 1 GB of sample files used to run FATE are downloaded with the command:

```bash
make fate-rsync SAMPLES=fate-suite/
```

**[BUILDER]** — *(Optional — skip if unsure)* The fate-suite directory is created and the files are downloaded there. That command actually runs an rsync command to obtain the sample files. You may want to compress and keep this directory for testing again, for testing in another system, or for when a…

```bash
rsync -vrltLW  --delete --timeout=60 --contimeout=60 \
      rsync://fate-suite.ffmpeg.org/fate-suite/ fate-suite/
```

**[BUILDER]** — Next, execute FATE with the following commands (there are more than 5200 tests in the suite):

```bash
make fate THREADS=N SAMPLES=fate-suite/ | tee ../fate.log &&
grep ^TEST ../fate.log | wc -l
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf ffmpeg-9.0.1.tar.xz | head -1 | cut -d/ -f1)"
```


### XCB Utilities

*BLFS 13.1 · ID `xcb-utilities` · Stage G* · *Build time:* 0.1 SBU (ignoring the time to download) · *Disk space:* 13.4 MB

**Requires:** `libxcb`, `xcb-util`

This page builds a **set of packages** from https://xorg.freedesktop.org/archive/individual/lib/ using the list and loop below.

**Download preparation:**

> **Side note (BLFS):** This package is known to build and work properly using an LFS 13.1 platform.

**Downloading XCB Utilities:**

**[BUILDER]** — First, create a list of files to be downloaded. This file will also be used to verify the integrity of the downloads when complete:

```bash
cat > xcb-utils.md5 << "EOF"
a67bfac2eff696170259ef1f5ce1b611  xcb-util-image-0.4.1.tar.xz
fbdc05f86f72f287ed71b162f1a9725a  xcb-util-keysyms-0.4.1.tar.xz
193b890e2a89a53c31e2ece3afcbd55f  xcb-util-renderutil-0.3.10.tar.xz
581b3a092e3c0c1b4de6416d90b969c3  xcb-util-wm-0.4.2.tar.xz
e85bccd1993992be07232f8b80a814c8  xcb-util-cursor-0.1.6.tar.xz
322cf9df283625223933ffcecb4a1cca  xcb-util-errors-1.0.1.tar.xz
EOF
```

**[BUILDER]** — To download the needed files using Wget-1.25.0, use the following commands:

```bash
mkdir xcb-utils &&
cd    xcb-utils &&
grep -v '^#' ../xcb-utils.md5 | awk '{print $2}' | wget -i- -c \
     -B https://xorg.freedesktop.org/archive/individual/lib/ &&
md5sum -c ../xcb-utils.md5
```

**Build and install:**

> **Side note (BLFS):** When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects the appropriate method. Once the command is set in the environment, it does not need to be set again.

**[BUILDER]** — *(Optional — skip if unsure)* When installing multiple packages in a script, the installation needs to be done as the root user. There are three general options that can be used to do this: One way to handle this situation is to create a short bash function that automatically selects…

```bash
as_root()
{
  if   [ $EUID = 0 ];        then $*
  elif [ -x /usr/bin/sudo ]; then sudo $*
  else                            su -c \\"$*\\"
  fi
}

export -f as_root
```

**[BUILDER]** — First, start a subshell that will exit on error:

```bash
bash -e
```

**[BUILDER]** — Install all of the packages by running the following commands:

```bash
for package in $(grep -v '^#' ../xcb-utils.md5 | awk '{print $2}')
do
  packagedir=${package%.tar.?z*}
  tar -xf $package
  pushd $packagedir
     ./configure $XORG_CONFIG
     make
     as_root make install
  popd
  rm -rf $packagedir
done
```

**[BUILDER]** — Finally, exit the shell that was started earlier:

```bash
exit
```


### Qt-6.11.2

*BLFS 13.1 · ID `qt6` · Stage G* · *Build time:* 14 SBU (using parallelism=8) · *Disk space:* 48 GB (504 MB installed)

**Requires:** `xorg7-lib`  
**Recommended (included):** `alsa-lib`, `make-ca`, `double-conversion`, `glib2`, `ffmpeg`, `gst10-plugins-base`, `gst10-plugins-good`, `gst10-plugins-bad`, `harfbuzz`, `icu`, `libjpeg`, `libpng`, `tiff`, `libwebp`, `libxkbcommon`, `mesa`, `mtdev`, `wayland`, `xcb-utilities`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.qt.io/archive/qt/6.11/6.11.2/single/qt-everywhere-src-6.11.2.tar.xz
```

MD5 sum of `qt-everywhere-src-6.11.2.tar.xz`: `669c1f3a41c37fdda389094882044d7a` (check with `md5sum qt-everywhere-src-6.11.2.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf qt-everywhere-src-6.11.2.tar.xz
cd "$(tar -tf qt-everywhere-src-6.11.2.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Setting the installation prefix:**

**[BUILDER]** — The BLFS editors recommend installing Qt6 in a directory other than /usr, i.e. /opt/qt6. To do this, set the following environment variable:

```bash
export QT6PREFIX=/opt/qt6
```

> **Side note (BLFS):** Sometimes the installation paths are hardcoded into installed files. This is the reason why /opt/qt6 is used as installation prefix instead of /opt/qt-6.11.2. To create a versioned Qt6 directory, you may rename the directory and create a symlink: Later on, you may want to install other versions of Qt6. To do that, just remove the symlink, create the new versioned directory, and recreate the /opt/qt6 symlink again before building the new version. Which version of Qt6 you use depends only on where the symlink points.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* Sometimes the installation paths are hardcoded into installed files. This is the reason why /opt/qt6 is used as installation prefix instead of /opt/qt-6.11.2. To create a versioned Qt6 directory, you may rename the directory and create a symlink: Later on,…

```bash
mkdir -pv /opt/qt-6.11.2
ln -sfnv qt-6.11.2 /opt/qt6
```

> **Side note (BLFS):** If any of libqtxdg-4.4.0, Qca-2.3.10, qcoro-0.13.0, qtkeychain-0.16.0, or sddm-0.21.0 have been installed, then those packages will need to be reinstalled after installing this package.

**Build and install:**

> **Warning (BLFS):** If Qt6 is being reinstalled into the same directory as an existing instance, run the commands done by root, such as make install, from a console or non-Qt6 based window manager. It overwrites Qt6 libraries that should not be in use during the install process.

> **Warning (BLFS):** If you did not install some of the recommended dependencies, examine ./configure --help output to check how to disable them or use internal versions bundled in the source tarball.

> **Side note (BLFS):** The build time and space required for the full Qt6 is quite long. The instructions below do not build the tutorials and examples. Removing the -nomake line will create additional resources..

> **Side note (BLFS):** The BLFS editors do not recommend installing Qt6 into the /usr hierarchy because it becomes difficult to find components and to update to a new version.

**[BUILDER]** — *(Optional — skip if unsure)* If you are on an i686 system, disable a conflicting declaration and fix a build error due to SIMD intrinsics in QtMultimedia:

```bash
if [ "$(uname -m)" == "i686" ]; then
    sed -e "/^#elif defined(Q_CC_GNU_ONLY)/s/.*/& \&\& 0/" \
        -i qtbase/src/corelib/global/qtypes.h                          &&
    export CXXFLAGS+="-DDISABLE_SIMD -DPFFFT_SIMD_DISABLE"
fi
```

**[BUILDER]** — Next, remove two components that are not used in BLFS and take a long time to build. Also, remove qtwebengine because we build that component separately with system-installed components. In addition, remove the qtopcua module which is not used in BLFS and…

```bash
rm -rf qtwebengine qt3d qtquick3dphysics qtopcua
```

**[BUILDER]** — Install Qt6 by running the following commands:

```bash
./configure -prefix $QT6PREFIX   \
            -release             \
            -sysconfdir /etc/xdg \
            -dbus-linked         \
            -openssl-linked      \
            -system-sqlite       \
            -nomake examples     \
            -no-rpath            \
            -no-sbom             \
            -journald            &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Remove references to the build directory from installed library dependency (prl) and profile include (pri) files by running the following command as the root user:

```bash
find $QT6PREFIX/ -name \*.prl \
   -exec sed -i -e '/^QMAKE_PRL_BUILD_DIR/d' {} \;
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Install images and create the menu entries for installed applications. Again as the root user:

```bash
pushd qttools/src &&

install -v -Dm644 assistant/assistant/images/assistant-128.png       \
                  /usr/share/pixmaps/assistant-qt6.png               &&

install -v -Dm644 designer/src/designer/images/designer.png          \
                  /usr/share/pixmaps/designer-qt6.png                &&

install -v -Dm644 linguist/linguist/images/icons/linguist-128-32.png \
                  /usr/share/pixmaps/linguist-qt6.png                &&

install -v -Dm644 qdbus/qdbusviewer/images/qdbusviewer-128.png       \
                  /usr/share/pixmaps/qdbusviewer-qt6.png             &&
popd &&


cat > /usr/share/applications/assistant-qt6.desktop << EOF
[Desktop Entry]
Name=Qt6 Assistant
Comment=Shows Qt6 documentation and examples
Exec=$QT6PREFIX/bin/assistant
Icon=assistant-qt6.png
Terminal=false
Encoding=UTF-8
Type=Application
Categories=Qt;Development;Documentation;
EOF

cat > /usr/share/applications/designer-qt6.desktop << EOF
[Desktop Entry]
Name=Qt6 Designer
GenericName=Interface Designer
Comment=Design GUIs for Qt6 applications
Exec=$QT6PREFIX/bin/designer
Icon=designer-qt6.png
MimeType=application/x-designer;
Terminal=false
Encoding=UTF-8
Type=Application
Categories=Qt;Development;
EOF

cat > /usr/share/applications/linguist-qt6.desktop << EOF
[Desktop Entry]
Name=Qt6 Linguist
Comment=Add translations to Qt6 applications
Exec=$QT6PREFIX/bin/linguist
Icon=linguist-qt6.png
MimeType=text/vnd.trolltech.linguist;application/x-linguist;
Terminal=false
Encoding=UTF-8
Type=Application
Categories=Qt;Development;
EOF

cat > /usr/share/applications/qdbusviewer-qt6.desktop << EOF
[Desktop Entry]
Name=Qt6 QDbusViewer
GenericName=D-Bus Debugger
Comment=Debug D-Bus applications
Exec=$QT6PREFIX/bin/qdbusviewer
Icon=qdbusviewer-qt6.png
Terminal=false
Encoding=UTF-8
Type=Application
Categories=Qt;Development;Debugger;
EOF
```

**Configure:**

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — If Sudo-1.9.17p2 is installed, QT6DIR should be available to the super user as well. Execute the following commands as the root user:

```bash
cat > /etc/sudoers.d/qt << "EOF"
Defaults env_keep += QT6DIR
EOF
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, update the /etc/ld.so.conf file and the dynamic linker's run-time cache file:

```bash
cat >> /etc/ld.so.conf << EOF
# Begin Qt addition

/opt/qt6/lib

# End Qt addition
EOF

ldconfig
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user, create the /etc/profile.d/qt6.sh file:

```bash
cat > /etc/profile.d/qt6.sh << "EOF"
# Begin /etc/profile.d/qt6.sh

QT6DIR=/opt/qt6

pathappend $QT6DIR/bin           PATH
pathappend $QT6DIR/lib/pkgconfig PKG_CONFIG_PATH

export QT6DIR

# End /etc/profile.d/qt6.sh
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf qt-everywhere-src-6.11.2.tar.xz | head -1 | cut -d/ -f1)"
```


### Poppler-26.08.0

*BLFS 13.1 · ID `poppler` · Stage G* · *Build time:* 1.3 SBU (with parallelism=4, tests, and Qt6 library) · *Disk space:* 1.2 GB (with Qt6 library and tests)

**Requires:** `cmake`, `fontconfig`, `glib2`  
**Recommended (included):** `boost`, `cairo`, `lcms2`, `libjpeg`, `libpng`, `tiff`, `nss`, `openjpeg2`, `qt6`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://poppler.freedesktop.org/poppler-26.08.0.tar.xz
wget https://poppler.freedesktop.org/poppler-data-0.4.12.tar.gz
```

MD5 sum of `poppler-26.08.0.tar.xz`: `0c7953c55c449f20d97adbe355bcf49d` (check with `md5sum poppler-26.08.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf poppler-26.08.0.tar.xz
cd "$(tar -tf poppler-26.08.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** **Tachyon Node changes.** `-D ENABLE_QT6=OFF` (Tachyon Node doesn't need Poppler's Qt 6 interface) and `-D ENABLE_GPGME=OFF` (GnuPG-signed PDFs; needs GPGME++, which isn't built). **poppler-data** is unpacked *inside* Poppler's `build` folder (that's what `../../` means), so its root install runs in `/build/src/poppler-26.08.0/build/poppler-data-0.4.12`. Check: `ls /usr/share/poppler` lists `cMap` and other folders.

**Build and install:**

**[BUILDER]** — Now, install Poppler by running the following commands:

```bash
mkdir build                         &&
cd    build                         &&

cmake -D CMAKE_BUILD_TYPE=Release   \
      -D CMAKE_INSTALL_PREFIX=/usr  \
      -D TESTDATADIR=$PWD/testfiles \
      -D ENABLE_QT5=OFF             \
      -D ENABLE_QT6=OFF             \
      -D ENABLE_GPGME=OFF           \
      -D ENABLE_UNSTABLE_API_ABI_HEADERS=ON \
      -G Ninja ..                   &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* To install the documentation, run the following commands as root:

```bash
install -v -m755 -d           /usr/share/doc/poppler-26.08.0 &&
cp -vr ../glib/reference/html /usr/share/doc/poppler-26.08.0
```

**[BUILDER]** — *(Optional — skip if unsure)* If you downloaded the additional encoding data package, install it by issuing the following commands:

```bash
tar -xf ../../poppler-data-0.4.12.tar.gz &&
cd poppler-data-0.4.12
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make prefix=/usr install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf poppler-26.08.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Evince-48.4

*BLFS 13.1 · ID `evince` · Stage G* · *Build time:* 0.1 SBU (Using parallelism=4) · *Disk space:* 90 MB

**Requires:** `adwaita-icon-theme`, `gsettings-desktop-schemas`, `gtk3`, `itstool`, `libhandy1`, `libxml2`, `openjpeg2`  
**Recommended (included):** `gnome-keyring`, `glib2`, `libarchive`, `libsecret`, `poppler`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://download.gnome.org/sources/evince/48/evince-48.4.tar.xz
```

MD5 sum of `evince-48.4.tar.xz`: `5df36228e83ac93a5860f013af50c5c8` (check with `md5sum evince-48.4.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf evince-48.4.tar.xz
cd "$(tar -tf evince-48.4.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Evince by running the following commands:

```bash
mkdir build &&
cd    build &&

CPPFLAGS+=" -I/opt/texlive/2026/include -DNO_DEBUG" \
meson setup --prefix=/usr                \
            --buildtype=release          \
            -D gtk_doc=false             \
            --wrap-mode=nodownload       \
            ..                           &&
ninja
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Gi-DocGen-2026.1 installed and wish to build the API documentation for this package, issue:

```bash
sed "/docs_dir/s@\$@ / 'evince-48.4'@" -i ../help/meson.build &&
meson configure -D gtk_doc=true                                 &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you installed the package to your system using a DESTDIR method, /usr/share/glib-2.0/schemas/gschemas.compiled was not updated/created. Create (or update) the file using the following command as the root user:

```bash
glib-compile-schemas /usr/share/glib-2.0/schemas
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf evince-48.4.tar.xz | head -1 | cut -d/ -f1)"
```


### dbus-glib-0.114

*BLFS 13.1 · ID `dbus-glib` · Stage G* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 11 MB (with tests)

**Requires:** `glib2`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://dbus.freedesktop.org/releases/dbus-glib/dbus-glib-0.114.tar.gz
```

MD5 sum of `dbus-glib-0.114.tar.gz`: `188792077e880a8c0359288d7819dab3` (check with `md5sum dbus-glib-0.114.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf dbus-glib-0.114.tar.gz
cd "$(tar -tf dbus-glib-0.114.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install D-Bus GLib by running the following commands:

```bash
./configure --prefix=/usr     \
            --sysconfdir=/etc \
            --disable-static  &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf dbus-glib-0.114.tar.gz | head -1 | cut -d/ -f1)"
```


### utfcpp-4.1.1

*BLFS 13.1 · ID `utfcpp` · Stage G* · *Build time:* less than 0.1 SBU · *Disk space:* 716 KB

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/nemtrif/utfcpp/archive/v4.1.1/utfcpp-4.1.1.tar.gz
```

MD5 sum of `utfcpp-4.1.1.tar.gz`: `2b439bf8f222cd85bac0d2603265a246` (check with `md5sum utfcpp-4.1.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf utfcpp-4.1.1.tar.gz
cd "$(tar -tf utfcpp-4.1.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install utfcpp by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr ..
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf utfcpp-4.1.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Taglib-2.3.1

*BLFS 13.1 · ID `taglib` · Stage G* · *Build time:* 0.1 SBU (Using parallelism=4) · *Disk space:* 25 MB

**Requires:** `cmake`, `utfcpp`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://taglib.org/releases/taglib-2.3.1.tar.gz
```

MD5 sum of `taglib-2.3.1.tar.gz`: `b189dcfcf284179c04b97a89887e0ce6` (check with `md5sum taglib-2.3.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf taglib-2.3.1.tar.gz
cd "$(tar -tf taglib-2.3.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Taglib by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr \
      -D CMAKE_BUILD_TYPE=Release  \
      -D BUILD_SHARED_LIBS=ON \
      .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf taglib-2.3.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Parole-4.20.0

*BLFS 13.1 · ID `parole` · Stage G* · *Build time:* 0.2 SBU · *Disk space:* 19 MB

**Requires:** `dbus-glib`, `gst10-plugins-base`, `gst10-plugins-good`, `libxfce4ui`  
**Recommended (included):** `libnotify`, `taglib`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://archive.xfce.org/src/apps/parole/4.20/parole-4.20.0.tar.xz
```

MD5 sum of `parole-4.20.0.tar.xz`: `388dee33b1d06ee89f007b4cb08dedaf` (check with `md5sum parole-4.20.0.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf parole-4.20.0.tar.xz
cd "$(tar -tf parole-4.20.0.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Parole by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf parole-4.20.0.tar.xz | head -1 | cut -d/ -f1)"
```


### Glad-2.0.8

*BLFS 13.1 · ID `glad` · Stage G* · *Build time:* less than 0.1 SBU · *Disk space:* 14 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/Dav1dde/glad/archive/v2.0.8/glad-2.0.8.tar.gz
```

MD5 sum of `glad-2.0.8.tar.gz`: `028c39d581e6b53e53871f1dc21cf442` (check with `md5sum glad-2.0.8.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf glad-2.0.8.tar.gz
cd "$(tar -tf glad-2.0.8.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Glad by running the following commands:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the results, you need the optional dependencies above. If you only install dependencies that are in the book, then 12 tests out of 100 fail. Issue:

```bash
PYTHON=python3 utility/test.sh
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user glad2
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf glad-2.0.8.tar.gz | head -1 | cut -d/ -f1)"
```


### libplacebo-7.360.1

*BLFS 13.1 · ID `libplacebo` · Stage G* · *Build time:* 0.2 SBU (With tests) · *Disk space:* 38 MB

**Requires:** `glad`  
**Recommended (included):** `glslang`, `vulkan-loader`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/haasn/libplacebo/archive/v7.360.1/libplacebo-7.360.1.tar.gz
```

MD5 sum of `libplacebo-7.360.1.tar.gz`: `e0fa1b52f8d7b7ba51373e9a639ca966` (check with `md5sum libplacebo-7.360.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf libplacebo-7.360.1.tar.gz
cd "$(tar -tf libplacebo-7.360.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install libplacebo by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup ..            \
      --prefix=/usr       \
      --buildtype=release \
      -D tests=true       \
      -D demos=false      &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf libplacebo-7.360.1.tar.gz | head -1 | cut -d/ -f1)"
```


### luajit-20260213

*BLFS 13.1 · ID `luajit` · Stage G* · *Build time:* 0.2 SBU · *Disk space:* 9.1 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://anduin.linuxfromscratch.org/BLFS/luajit/luajit-20260213.tar.xz
```

MD5 sum of `luajit-20260213.tar.xz`: `6459b2696188b74edf950926cb3bacd1` (check with `md5sum luajit-20260213.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf luajit-20260213.tar.xz
cd "$(tar -tf luajit-20260213.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install luajit by running the following commands:

```bash
make PREFIX=/usr amalg
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make PREFIX=/usr install &&
rm -v /usr/lib/libluajit-5.1.a
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf luajit-20260213.tar.xz | head -1 | cut -d/ -f1)"
```


### Uchardet-0.0.8

*BLFS 13.1 · ID `uchardet` · Stage G* · *Build time:* less than 0.1 SBU (with test) · *Disk space:* 4.6 MB (with test)

**Requires:** `cmake`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.freedesktop.org/software/uchardet/releases/uchardet-0.0.8.tar.xz
```

MD5 sum of `uchardet-0.0.8.tar.xz`: `9e267be7aee81417e5875086dd9d44fd` (check with `md5sum uchardet-0.0.8.tar.xz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf uchardet-0.0.8.tar.xz
cd "$(tar -tf uchardet-0.0.8.tar.xz | head -1 | cut -d/ -f1)" && pwd
```

> **Side note:** uchardet uses CMake **without** Ninja, so it installs with `make install` (not `ninja install`). The rule: if the build step ended with `ninja`, install with `ninja install`; if it ended with `make`, use `make install`.

**Build and install:**

**[BUILDER]** — Install Uchardet by running the following commands:

```bash
mkdir build &&
cd    build &&

cmake -D CMAKE_INSTALL_PREFIX=/usr        \
      -D BUILD_STATIC=OFF                 \
      -D CMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -W no-author ..                     &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf uchardet-0.0.8.tar.xz | head -1 | cut -d/ -f1)"
```


### mpv-0.41.0

*BLFS 13.1 · ID `mpv` · Stage G* · *Build time:* 0.4 SBU · *Disk space:* 35 MB

**Requires:** `alsa-lib`, `ffmpeg`, `libass`, `libplacebo`, `mesa`, `pulseaudio`  
**Recommended (included):** `libjpeg`, `libva`, `luajit`, `uchardet`, `vulkan-loader`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/mpv-player/mpv/archive/v0.41.0/mpv-0.41.0.tar.gz
```

MD5 sum of `mpv-0.41.0.tar.gz`: `fa40a0fedeaf0a77127e238a39b9d4c4` (check with `md5sum mpv-0.41.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf mpv-0.41.0.tar.gz
cd "$(tar -tf mpv-0.41.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install mpv by running the following commands:

```bash
mkdir build &&
cd    build &&

meson setup --prefix=/usr       \
            --buildtype=release \
            -D x11=enabled      \
            ..                  &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
ninja install
```

> **Side note (BLFS):** This package installs icon files into the /usr/share/icons/hicolor hierarchy and desktop files into the /usr/share/applications hierarchy. You can improve system performance and memory usage by updating /usr/share/icons/hicolor/index.theme and /usr/share/applications/mimeinfo.cache. To perform the update you must have GTK-3.24.52 installed (for the icon cache) and desktop-file-utils-0.28 (for the desktop cache) and issue the following commands as the root user:

**[BUILDER]** — *(Optional — skip if unsure)* This package installs icon files into the /usr/share/icons/hicolor hierarchy and desktop files into the /usr/share/applications hierarchy. You can improve system performance and memory usage by updating /usr/share/icons/hicolor/index.theme and…

```bash
gtk-update-icon-cache -qtf /usr/share/icons/hicolor &&
update-desktop-database -q
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf mpv-0.41.0.tar.gz | head -1 | cut -d/ -f1)"
```



> **Checkpoint:** Boot-test a copy. Firefox opens and shows `http://localhost/` (Apache's test page), and Evince, Parole and mpv start from the menu. Take snapshot **`G-apps`**.

**[OPENSUSE ROOT]** — snapshot `G-apps`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-G-apps.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-G-apps.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 12 — Stage H: Libraries for the Radio, SDR and Science Apps

The remaining libraries the radio, SDR and science apps need: **FFTW** (fast Fourier transforms: every waterfall and decoder uses it), **FLTK** (fldigi's toolkit), **GSL** (numerics), **NumPy** and Python's **Requests**. Qt 6, Boost, libusb and FFmpeg are already in place from earlier stages.

**12 packages, in build order:** fftw-3.3.11, FLTK-1.3.11, gsl-2.8, Pyproject-Metadata-0.12.1, Meson_python-0.20.0, NumPy-2.5.2, Charset-normalizer-3.4.7, Idna-3.18, Hatch_vcs-0.5.0, Urllib3-2.7.0, Requests-2.34.2, Patchelf-0.19.1.

### fftw-3.3.11

*BLFS 13.1 · ID `fftw` · Stage H* · *Build time:* 1.6 SBU (add 3.4 SBU for tests, both using parallelism=4) · *Disk space:* 71 MB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://www.fftw.org/fftw-3.3.11.tar.gz
```

MD5 sum of `fftw-3.3.11.tar.gz`: `40ec8d0447d03b8f01f8c90aa77bd16f` (check with `md5sum fftw-3.3.11.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fftw-3.3.11.tar.gz
cd "$(tar -tf fftw-3.3.11.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** We build fftw three times for different libraries in different numerical precisions: the default double precision floating point, the older 32-bit (single precision) version named float which sacrifices precision for speed, and the long double which offers increased precision at the cost of slower execution.

**[BUILDER]** — The first build is for double precision arithmetic. Install fftw by running the following commands:

```bash
./configure --prefix=/usr    \
            --enable-shared  \
            --disable-static \
            --enable-threads \
            --enable-sse2    \
            --enable-avx     \
            --enable-avx2    &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Now build single precision:

```bash
make clean &&

./configure --prefix=/usr    \
            --enable-shared  \
            --disable-static \
            --enable-threads \
            --enable-sse2    \
            --enable-avx     \
            --enable-avx2    \
            --enable-float   &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user:

```bash
make install
```

**[BUILDER]** — Finally, build long double precision:

```bash
make clean &&

./configure --prefix=/usr    \
            --enable-shared  \
            --disable-static \
            --enable-threads \
            --enable-long-double &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — As the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fftw-3.3.11.tar.gz | head -1 | cut -d/ -f1)"
```


### FLTK-1.3.11

*BLFS 13.1 · ID `fltk` · Stage H* · *Build time:* 0.2 SBU (Using parallelism=4) · *Disk space:* 73 MB

**Requires:** `xorg7-lib`  
**Recommended (included):** `hicolor-icon-theme`, `libjpeg`, `libpng`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/fltk/fltk/releases/download/release-1.3.11/fltk-1.3.11-source.tar.gz
```

MD5 sum of `fltk-1.3.11-source.tar.gz`: `75b2fd1aa2433e13abcbb311043eaee0` (check with `md5sum fltk-1.3.11-source.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf fltk-1.3.11-source.tar.gz
cd "$(tar -tf fltk-1.3.11-source.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

> **Side note (BLFS):** The tar extraction directory is fltk-1.3.11 and not fltk-1.3.11-source as indicated by the tarball name.

**[BUILDER]** — Install FLTK by running the following commands:

```bash
sed -i -e '/cat./d' documentation/Makefile &&

./configure --prefix=/usr --enable-shared  &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you wish to create the API documentation, issue:

```bash
make -C documentation html
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, install the package and remove unneeded static libraries. As the root user:

```bash
make docdir=/usr/share/doc/fltk-1.3.11 install &&
rm -fv /usr/lib/libfltk*.a
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If desired, install some example games built as a part of the tests, extra documentation and example programs. As the root user:

```bash
make -C test          docdir=/usr/share/doc/fltk-1.3.9 install-linux &&
make -C documentation docdir=/usr/share/doc/fltk-1.3.9 install-linux
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf fltk-1.3.11-source.tar.gz | head -1 | cut -d/ -f1)"
```


### gsl-2.8

*BLFS 13.1 · ID `gsl` · Stage H* · *Build time:* 1.0 SBU (Using parallelism=4; with tests, without docs) · *Disk space:* 223 MB (with tests, without docs)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://ftp.gnu.org/gnu/gsl/gsl-2.8.tar.gz
```

MD5 sum of `gsl-2.8.tar.gz`: `182ec03204f164e67238c9116591a37d` (check with `md5sum gsl-2.8.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf gsl-2.8.tar.gz
cd "$(tar -tf gsl-2.8.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install Gsl by running the following commands:

```bash
./configure --prefix=/usr --disable-static &&
make
```

**[BUILDER]** — *(Optional — skip if unsure)* If you have Sphinx_rtd_theme-3.1.0 installed, build the documentation with:

```bash
make html
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — *(Optional — skip if unsure)* If you built the documentation, install it (as root) with:

```bash
mkdir                   /usr/share/doc/gsl-2.8 &&
cp -R doc/_build/html/* /usr/share/doc/gsl-2.8
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf gsl-2.8.tar.gz | head -1 | cut -d/ -f1)"
```


### Pyproject-Metadata-0.12.1

*BLFS 13.1 · ID `pyproject-metadata` · Stage H* · *Build time:* less than 0.1 SBU · *Disk space:* 700 KB

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/p/pyproject-metadata/pyproject_metadata-0.12.1.tar.gz
```

MD5 sum of `pyproject_metadata-0.12.1.tar.gz`: `d44c15fd176128acd9497af2512085a0` (check with `md5sum pyproject_metadata-0.12.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf pyproject_metadata-0.12.1.tar.gz
cd "$(tar -tf pyproject_metadata-0.12.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user pyproject-metadata
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Pytest-9.1.1 is installed and run:

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install exceptiongroup        &&
testenv/bin/python3 -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf pyproject_metadata-0.12.1.tar.gz | head -1 | cut -d/ -f1)"
```


### Meson_python-0.20.0

*BLFS 13.1 · ID `meson_python` · Stage H* · *Build time:* less than 0.1 SBU · *Disk space:* 20 MB (with tests)

**Requires:** `pyproject-metadata`  
**Needed at runtime:** `patchelf`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/m/meson_python/meson_python-0.20.0.tar.gz
```

MD5 sum of `meson_python-0.20.0.tar.gz`: `032ed60b1d86c448331fc0a2ba81f499` (check with `md5sum meson_python-0.20.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf meson_python-0.20.0.tar.gz
cd "$(tar -tf meson_python-0.20.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user meson_python
```

**[BUILDER]** — *(Optional — skip if unsure)* To test the installation, make sure Git-2.55.0, Patchelf-0.19.1, and Pytest-9.1.1 are installed, then issue (HOME= prevents the .gitconfig file in the home directory from interfering the tests):

```bash
python3 -m venv --system-site-packages testenv &&
testenv/bin/pip3 install --group=test          &&
HOME= testenv/bin/python -m pytest
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf meson_python-0.20.0.tar.gz | head -1 | cut -d/ -f1)"
```


### NumPy-2.5.2

*BLFS 13.1 · ID `numpy` · Stage H* · *Build time:* 0.8 SBU (add 0.9 SBU for tests) · *Disk space:* 391 MB (with tests)

**Requires:** `cython`, `meson_python`, `pyproject-metadata`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/n/numpy/numpy-2.5.2.tar.gz
```

MD5 sum of `numpy-2.5.2.tar.gz`: `85f9db626b908f4d2211d98b4bf8a83d` (check with `md5sum numpy-2.5.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf numpy-2.5.2.tar.gz
cd "$(tar -tf numpy-2.5.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir \
           -C setup-args=-Dallow-noblas=true $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user numpy
```

**[BUILDER]** — The installation can be tested with the following commands:

```bash
mkdir -p test                                  &&
cd       test                                  &&
python3 -m venv --system-site-packages testenv &&
source testenv/bin/activate                    &&
pip3 install hypothesis attrs                  &&
python3 -c "import numpy, sys; sys.exit(numpy.test() is False)"
deactivate
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf numpy-2.5.2.tar.gz | head -1 | cut -d/ -f1)"
```


### Charset-normalizer-3.4.7

*BLFS 13.1 · ID `charset-normalizer` · Stage H* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 1.1 MB (add 15 MB for tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/c/charset-normalizer/charset_normalizer-3.4.7.tar.gz
```

MD5 sum of `charset_normalizer-3.4.7.tar.gz`: `68805886064d248d2e5205fd11112d85` (check with `md5sum charset_normalizer-3.4.7.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf charset_normalizer-3.4.7.tar.gz
cd "$(tar -tf charset_normalizer-3.4.7.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user charset-normalizer
```

**[BUILDER]** — Assuming Pytest-9.1.1 is installed, but the other optional dependencies are not, the installation can be tested with the following commands:

```bash
python3 -m venv --system-site-packages testenv &&
source testenv/bin/activate                    &&
pip3 install pytest-cov                        &&
python3 /usr/bin/pytest                        &&
deactivate
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf charset_normalizer-3.4.7.tar.gz | head -1 | cut -d/ -f1)"
```


### Idna-3.18

*BLFS 13.1 · ID `idna` · Stage H* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 4.8 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/i/idna/idna-3.18.tar.gz
```

MD5 sum of `idna-3.18.tar.gz`: `64359467ec86d86e398b1ae614e5718c` (check with `md5sum idna-3.18.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf idna-3.18.tar.gz
cd "$(tar -tf idna-3.18.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user idna
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf idna-3.18.tar.gz | head -1 | cut -d/ -f1)"
```


### Hatch_vcs-0.5.0

*BLFS 13.1 · ID `hatch-vcs` · Stage H* · *Build time:* less than 0.1 SBU (with tests) · *Disk space:* 436 KB (with tests)

**Requires:** `hatchling`, `setuptools_scm`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/h/hatch-vcs/hatch_vcs-0.5.0.tar.gz
```

MD5 sum of `hatch_vcs-0.5.0.tar.gz`: `9a22a9f7203783e526959d34510a9672` (check with `md5sum hatch_vcs-0.5.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf hatch_vcs-0.5.0.tar.gz
cd "$(tar -tf hatch_vcs-0.5.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user hatch_vcs
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf hatch_vcs-0.5.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Urllib3-2.7.0

*BLFS 13.1 · ID `urllib3` · Stage H* · *Build time:* less than 0.1 SBU (0.6 SBU for tests) · *Disk space:* 3.5 MB (add 123 MB for tests)

**Requires:** `hatch-vcs`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/u/urllib3/urllib3-2.7.0.tar.gz
```

MD5 sum of `urllib3-2.7.0.tar.gz`: `e79707b798a66c8165c9c441440f4e80` (check with `md5sum urllib3-2.7.0.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf urllib3-2.7.0.tar.gz
cd "$(tar -tf urllib3-2.7.0.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user urllib3
```

**[BUILDER]** — Assuming Pytest-9.1.1 is installed, but the other optional dependencies are not, the installation can be tested with the following commands:

```bash
python3 -m venv --system-site-packages testenv &&
source testenv/bin/activate                    &&
pip3 install --group dev                       &&
python3 /usr/bin/pytest --timeout 10
deactivate
```

> **Side note (BLFS):** The tests are currently broken with OpenSSL-4 as the pyopenssl module that is downloaded and installed into the virtual environment has not been adjusted for changes required by OpenSSL-4.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf urllib3-2.7.0.tar.gz | head -1 | cut -d/ -f1)"
```


### Requests-2.34.2

*BLFS 13.1 · ID `requests` · Stage H* · *Build time:* less than 0.1 SBU (0.9 SBU for tests) · *Disk space:* 89 MB (with tests)

**Requires:** `charset-normalizer`, `idna`, `urllib3`  
**Recommended (included):** `make-ca`, `p11-kit`

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://files.pythonhosted.org/packages/source/r/requests/requests-2.34.2.tar.gz
wget https://www.linuxfromscratch.org/patches/blfs/13.1/requests-use_system_certs-2.patch
```

MD5 sum of `requests-2.34.2.tar.gz`: `611e438d0803e962500225f9807a475e` (check with `md5sum requests-2.34.2.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf requests-2.34.2.tar.gz
cd "$(tar -tf requests-2.34.2.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — First apply a patch so that the same environment variable already used to point to system certificates in Python3 following the installation of make-ca can also be used by this module:

```bash
patch -Np1 -i ../requests-use_system_certs-2.patch
```

**[BUILDER]** — Build the module:

```bash
pip3 wheel -w dist --no-build-isolation --no-deps --no-cache-dir $PWD
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
pip3 install --no-index --find-links dist --no-user requests
```

> **Side note (BLFS):** Some of the setup instructions below may indicate an error due to dependent module versions, but these errors do not affect the test results.

**[BUILDER]** — Assuming Pytest-9.1.1 is installed, but the other optional dependencies are not, the installation can be tested with the following commands:

```bash
python3 -m venv --system-site-packages testenv &&
source testenv/bin/activate                    &&
pip3 install pytest-mock    \
             pytest-httpbin \
             pytest-cov     \
             pytest-xdist   \
             pysocks        \
             trustme                           &&
python3 /usr/bin/pytest tests
deactivate
```

> **Side note (BLFS):** See make-ca-1.16.1 for how to set the environment variable, and for how local copies of the Certifi and Requests modules installed in a virtual environment will override the system certificates.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf requests-2.34.2.tar.gz | head -1 | cut -d/ -f1)"
```


### Patchelf-0.19.1

*BLFS 13.1 · ID `patchelf` · Stage H* · *Build time:* 0.1 SBU (with tests) · *Disk space:* 27 MB (with tests)

**[BUILDER]** — Download:

```bash
cd ~/src
wget https://github.com/NixOS/patchelf/releases/download/0.19.1/patchelf-0.19.1.tar.gz
```

MD5 sum of `patchelf-0.19.1.tar.gz`: `508702ca6e4ee4638fe4e6dcf8885c95` (check with `md5sum patchelf-0.19.1.tar.gz`).

**[BUILDER]** — Unpack (the folder name is read from the tarball):

```bash
cd ~/src && tar -xf patchelf-0.19.1.tar.gz
cd "$(tar -tf patchelf-0.19.1.tar.gz | head -1 | cut -d/ -f1)" && pwd
```

**Build and install:**

**[BUILDER]** — Install patchelf by running the following commands:

```bash
./configure --prefix=/usr \
            --docdir=/usr/share/doc/patchelf-0.19.1 &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)* — Now, as the root user:

```bash
make install
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf "$(tar -tf patchelf-0.19.1.tar.gz | head -1 | cut -d/ -f1)"
```



> **Checkpoint:** In BUILDER (log out and back in first, so `/etc/profile.d/qt6.sh` is read), `pkg-config --modversion fftw3f Qt6Core; fltk-config --version; python3 -c "import numpy; print(numpy.__version__)"` prints four versions. (`fftw3f` is FFTW's single-precision library, which SDR++ and JS8Call use; BLFS builds it alongside the double-precision one. Qt 6 lives in `/opt/qt6`, which is why CMake-based apps in Part 13 add `-D CMAKE_PREFIX_PATH=/opt/qt6`.) Take snapshot **`H-libraries`**.

**[OPENSUSE ROOT]** — snapshot `H-libraries`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-H-libraries.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-H-libraries.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 13 — Stage I: Radio, SDR, Space, Coding and AI Programs (Upstream)

These programs make Tachyon Node a communications and space-science OS, and none of them is in BLFS. Each one is built from its project's own release, with the build steps from that project's documentation and source (checked in December 2026). The same BUILDER / TACHYON CHROOT rhythm applies: build as `builder`, install as root in the same folder.

| Group | Programs | Why these |
|---|---|---|
| Radio foundation | **Hamlib**, **rtl-sdr**, **VOLK**, **GLFW**, **RtAudio** | Rig control for every program, the SDR dongle library, and SDR++'s building blocks |
| Listening | **SDR++** | A light, fast SDR receiver (waterfall, AM/FM/SSB/CW, scanner, recorder) for RTL-SDR dongles, rtl_tcp, SpyServer and network SDRs. Lighter than GNU Radio-based receivers |
| Digital modes and Morse | **fldigi** and **flrig** | The standard ham sound-card modem: PSK31, RTTY, Olivia, MFSK, Thor, CW (decode and keyboard sending), with flrig sharing the radio with other programs |
| Keyboard chat on weak signals | **JS8Call** | Conversational messaging built on the FT8 signal design; store-and-forward and relays. Qt 6 |
| Packet and APRS | **Dire Wolf** | A software TNC: APRS, AX.25 packet, KISS and AGW ports, digipeater and iGate |
| Radio email (Winlink) | **ardopcf** and **Pat** | Pat is the Winlink client (web interface, telnet, packet, ARDOP on HF); ardopcf is the open ARDOP modem Pat talks to |
| Satellites and sky | **Gpredict**, **Stellarium** | Real-time satellite tracking with Doppler and rotator control through Hamlib; a planetarium for observing and education |
| Coding | **Geany** | A fast, light IDE (GTK 3) for Python, C, web pages and scripts |
| AI runtime | **llama.cpp** | Runs GGUF models locally; its `llama-server` speaks the OpenAI chat API, which the AI Oracle (14.8) uses for local and cloud models alike |
| Science workbench | Astropy, SunPy, Astroquery, Skyfield, SciPy, Matplotlib, pandas, JupyterLab | Python packages from PyPI in one shared environment (13.17) |

> **Side note:** **WSJT-X (FT8, FT4) isn't in 0.1, on purpose.** WSJT-X 3.0 still builds against **Qt 5**, and Tachyon Node ships only Qt 6. Adding Qt 5 for one program would add hours of build time and a second toolkit to maintain. JS8Call covers weak-signal keyboard work now; WSJT-X (or the Qt 6 builds that the WSJT-X Improved fork is working on) is planned as a Tachyon Updates extra once a Qt 6 build is confirmed (19.1). **GNU Radio** is planned the same way.

> **Warning:** **Downloads and checksums.** Most of these projects publish no MD5 or SHA-256 for their GitHub tarballs. Every download block records a SHA-256 in `~/src/SHA256SUMS-upstream` (9.3), which goes into the source archive. Where a project publishes a checksum or signature (Pat, Stellarium and fldigi do on their release pages), compare it before building.

> **Side note:** **Choosing versions.** The versions here were current in December 2026. For a release, check each project's release page for a newer **stable** release (not a beta or nightly), and change the version in the commands. SDR++ is the exception: it only publishes rolling builds, so this guide pins one source commit.

### 13.1 Prepare the build environment

Qt 6 lives in `/opt/qt6`, and CMake must be told so. Log out of BUILDER and back in once (so `/etc/profile.d/qt6.sh` is read), then check:

**[BUILDER]**

```bash
echo $QT6DIR                                   # /opt/qt6
pkg-config --modversion Qt6Core fftw3f libpulse
touch ~/src/SHA256SUMS-upstream
```

It must print three versions. Root steps in this part also run `ldconfig` after installing libraries, so the next program finds them.

### Hamlib 4.7.2 (upstream)

*Rig and rotator control for nearly every radio made since the 1990s.* `rigctld` lets several programs share one radio over a local network port (4532), so fldigi, JS8Call, Gpredict and Pat can all follow the same rig.

**[BUILDER]**

```bash
cd ~/src
wget https://github.com/Hamlib/Hamlib/releases/download/4.7.2/hamlib-4.7.2.tar.gz
sha256sum hamlib-4.7.2.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf hamlib-4.7.2.tar.gz && cd hamlib-4.7.2
./configure --prefix=/usr --disable-static --without-perl-binding --without-python-binding \
            --without-tcl-binding --without-lua-binding &&
make
```

If the release file isn't found, Hamlib's release page (https://github.com/Hamlib/Hamlib/releases) lists the exact name.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/hamlib-4.7.2
make install
ldconfig
rigctl --version
rigctl -l | wc -l                      # several hundred supported radios
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf hamlib-4.7.2
```

### rtl-sdr 2.0.3 (upstream)

*The library and tools for RTL2832U "TV stick" SDRs* (`rtl_test`, `rtl_fm`, `rtl_tcp`). Its udev rule gives the `plugdev` group access; `DETACH_KERNEL_DRIVER` lets it take a dongle back even if the TV driver loaded anyway.

**[BUILDER]**

```bash
cd ~/src
wget -O rtl-sdr-2.0.3.tar.gz https://github.com/osmocom/rtl-sdr/archive/refs/tags/v2.0.3.tar.gz
sha256sum rtl-sdr-2.0.3.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf rtl-sdr-2.0.3.tar.gz && cd rtl-sdr-2.0.3
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release \
      -D INSTALL_UDEV_RULES=ON -D DETACH_KERNEL_DRIVER=ON .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/rtl-sdr-2.0.3/build
ninja install
ldconfig
ls /etc/udev/rules.d/rtl-sdr.rules && grep -c plugdev /etc/udev/rules.d/rtl-sdr.rules
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf rtl-sdr-2.0.3
```

### VOLK 3.3.0 (upstream)

*Vector-Optimized Library of Kernels*: fast signal-processing routines that pick the best CPU instructions at run time, so one build is fast on every PC. SDR++ uses it. VOLK's build fetches its helper library **cpu_features** with Git if it isn't installed (Git is in Stage A), and needs Python's **Mako** (Stage B).

**[BUILDER]**

```bash
cd ~/src
wget -O volk-3.3.0.tar.gz https://github.com/gnuradio/volk/archive/refs/tags/v3.3.0.tar.gz
sha256sum volk-3.3.0.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf volk-3.3.0.tar.gz && cd volk-3.3.0
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release \
      -D ENABLE_TESTING=OFF -D ENABLE_MODTOOL=OFF .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/volk-3.3.0/build
ninja install
ldconfig
pkg-config --modversion volk
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf volk-3.3.0
```

### GLFW 3.4 (upstream)

*A small library for OpenGL windows and input.* SDR++ draws its whole interface with it. Tachyon Node's desktop is X11, so the Wayland part is switched off.

**[BUILDER]**

```bash
cd ~/src
wget -O glfw-3.4.tar.gz https://github.com/glfw/glfw/archive/refs/tags/3.4.tar.gz
sha256sum glfw-3.4.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf glfw-3.4.tar.gz && cd glfw-3.4
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release -D BUILD_SHARED_LIBS=ON \
      -D GLFW_BUILD_WAYLAND=OFF -D GLFW_BUILD_EXAMPLES=OFF -D GLFW_BUILD_TESTS=OFF -D GLFW_BUILD_DOCS=OFF .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/glfw-3.4/build
ninja install
ldconfig
pkg-config --modversion glfw3
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf glfw-3.4
```

### RtAudio 6.0.1 (upstream)

*A small audio input/output library.* SDR++'s audio sink and audio source modules use it, through PulseAudio (that is, PipeWire) and ALSA.

**[BUILDER]**

```bash
cd ~/src
wget -O rtaudio-6.0.1.tar.gz https://github.com/thestk/rtaudio/archive/refs/tags/6.0.1.tar.gz
sha256sum rtaudio-6.0.1.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf rtaudio-6.0.1.tar.gz && cd rtaudio-6.0.1
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release \
      -D RTAUDIO_API_PULSE=ON -D RTAUDIO_API_ALSA=ON -D RTAUDIO_API_JACK=OFF -D RTAUDIO_BUILD_TESTING=OFF .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/rtaudio-6.0.1/build
ninja install
ldconfig
pkg-config --modversion rtaudio
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf rtaudio-6.0.1
```

### SDR++ 1.3.2 (upstream)

*The SDR receiver.* SDR++ only publishes rolling ("nightly") builds, so this guide pins a **source commit** from 15 December 2026, whose version string is 1.3.2. To update later, replace the commit with a newer one from https://github.com/AlexandreRouma/SDRPlusPlus/commits/master and rebuild.

Modules for hardware whose driver libraries Tachyon Node doesn't include (Airspy, HackRF, PlutoSDR) and the Discord presence module are switched off. RTL-SDR, rtl_tcp, SpyServer, the SDR++ server, network and file sources, the radio decoder, recorder, scanner, frequency manager and the **rigctl** server and client stay on.

**[BUILDER]**

```bash
cd ~/src
C=cd06c7d19214b6c5250d9d46c21d5294f8d89fa0
wget -O sdrpp-$C.tar.gz https://github.com/AlexandreRouma/SDRPlusPlus/archive/$C.tar.gz
sha256sum sdrpp-$C.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf sdrpp-$C.tar.gz && cd SDRPlusPlus-$C
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release \
      -D OPT_BUILD_AIRSPY_SOURCE=OFF -D OPT_BUILD_AIRSPYHF_SOURCE=OFF -D OPT_BUILD_HACKRF_SOURCE=OFF \
      -D OPT_BUILD_PLUTOSDR_SOURCE=OFF -D OPT_BUILD_DISCORD_PRESENCE=OFF .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/SDRPlusPlus-cd06c7d19214b6c5250d9d46c21d5294f8d89fa0/build
ninja install
ldconfig
ls /usr/bin/sdrpp /usr/share/sdrpp
cat > /usr/share/applications/sdrpp.desktop << "EOF"
[Desktop Entry]
Type=Application
Name=SDR++
GenericName=SDR Receiver
Comment=Listen to radio with an SDR dongle or a network SDR
Exec=sdrpp
Icon=tachyon-sdr
Categories=X-Tachyon;HamRadio;AudioVideo;Audio;
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf SDRPlusPlus-cd06c7d19214b6c5250d9d46c21d5294f8d89fa0
```

> **Side note:** SDR++ keeps each user's settings in `~/.config/sdrpp`. On first start, choose **RTL-SDR** as the source with a dongle plugged in, or **RTL-TCP**/**SpyServer** to listen to someone else's receiver over the internet. Its **Rigctl Server** module lets Gpredict tune it for satellite Doppler.

### fldigi 4.2.13 (upstream)

*The ham sound-card modem.* fldigi decodes and sends dozens of digital modes and CW (Morse) through the radio's audio, with a built-in logbook that exports ADIF to the Station Log (14.6). It uses FLTK (Stage H), libsndfile and libsamplerate (Stage C) and PulseAudio (PipeWire), and Hamlib when it's installed.

**[BUILDER]**

```bash
cd ~/src
wget -O fldigi-4.2.13.tar.gz https://downloads.sourceforge.net/project/fldigi/fldigi/fldigi-4.2.13.tar.gz
sha256sum fldigi-4.2.13.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf fldigi-4.2.13.tar.gz && cd fldigi-4.2.13
./configure --prefix=/usr --enable-optimizations=none &&
make
```

`--enable-optimizations=none` means *no extra CPU-specific optimizations*: the normal compiler optimizations still apply, and the result runs on every 64-bit PC. If 4.2.13 has been replaced, the project page (https://sourceforge.net/projects/fldigi/files/fldigi/) lists the newest 4.2.x.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/fldigi-4.2.13
make install
fldigi --version | head -1
sed -i 's/^Categories=.*/Categories=X-Tachyon;HamRadio;Network;/' /usr/share/applications/fldigi.desktop
grep -h ^Categories /usr/share/applications/fl*.desktop
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf fldigi-4.2.13
```

### flrig 2.0.08 (upstream)

*Rig control with a front panel.* flrig shows the radio's main controls on screen and shares the radio with fldigi over XML-RPC. Use flrig *or* Hamlib's `rigctld` for a given radio, not both at once.

**[BUILDER]**

```bash
cd ~/src
wget -O flrig-2.0.08.tar.gz https://downloads.sourceforge.net/project/fldigi/flrig/flrig-2.0.08.tar.gz
sha256sum flrig-2.0.08.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf flrig-2.0.08.tar.gz && cd flrig-2.0.08
./configure --prefix=/usr &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/flrig-2.0.08
make install
sed -i 's/^Categories=.*/Categories=X-Tachyon;HamRadio;/' /usr/share/applications/flrig.desktop
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf flrig-2.0.08
```

### Dire Wolf 1.8.1 (upstream)

*A software TNC for packet radio and APRS.* Dire Wolf turns a sound card into a modem and offers **KISS** (TCP port 8001) and **AGW** (port 8000) interfaces that Pat, Xastir-style APRS programs and the kernel's AX.25 stack use. It supports PTT through serial lines, Hamlib and the C-Media USB GPIO pin.

**[BUILDER]**

```bash
cd ~/src
wget -O direwolf-1.8.1.tar.gz https://github.com/wb2osz/direwolf/archive/refs/tags/1.8.1.tar.gz
sha256sum direwolf-1.8.1.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf direwolf-1.8.1.tar.gz && cd direwolf-1.8.1
mkdir build && cd build
cmake -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release .. &&
make
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/direwolf-1.8.1/build
make install
direwolf -h 2>&1 | head -2
find /usr/share -name 'direwolf.conf' -o -name 'sdr.conf' | head
ls /usr/lib/udev/rules.d/ | grep -i direwolf
sed -i 's/^Categories=.*/Categories=X-Tachyon;HamRadio;Network;/' /usr/share/applications/direwolf.desktop 2>/dev/null
```

Dire Wolf reads its settings from `direwolf.conf` in the user's home folder (call sign, sound device, PTT). `make install-conf` in BUILDER's build folder writes a commented example there; for users, the Tachyon Hub's **Packet and APRS** card (14.2) points to the installed example that `find` showed (`direwolf.conf` for a radio, `sdr.conf` for receiving APRS with an RTL-SDR).

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf direwolf-1.8.1
```

### ardopcf 1.0.4.1.3 (upstream)

*The ARDOP HF modem* that Pat uses for Winlink over HF radio. It's a single program with no dependencies beyond ALSA. Its author ended active development in 2026, but it remains the open, cross-platform ARDOP that Winlink stations accept; a successor will replace it through Tachyon Updates when one is ready.

**[BUILDER]**

```bash
cd ~/src
wget -O ardop-1.0.4.1.3.tar.gz https://github.com/pflarue/ardop/archive/refs/tags/1.0.4.1.3.tar.gz
sha256sum ardop-1.0.4.1.3.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf ardop-1.0.4.1.3.tar.gz && cd ardop-1.0.4.1.3
make
ls -l ardopcf
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/ardop-1.0.4.1.3
install -vm755 ardopcf /usr/bin/ardopcf
install -vDm644 LICENSE /usr/share/licenses/ardopcf/LICENSE
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf ardop-1.0.4.1.3
```

### Pat 1.1.0 (upstream)

*The Winlink client.* Pat sends and receives Winlink email over the internet (telnet to a Common Message Server), over packet through Dire Wolf, and over HF through ardopcf, with a **web interface** at `http://localhost:8080`. Pat is written in Go; its project publishes a ready Linux build, which Tachyon Node installs (building it would add the Go toolchain for one program). Pat is MIT-licensed, so redistributing the official binary is fine.

**[BUILDER]**

```bash
cd ~/src
wget https://github.com/la5nta/pat/releases/download/v1.1.0/pat_1.1.0_linux_amd64.tar.gz
sha256sum pat_1.1.0_linux_amd64.tar.gz | tee -a ~/src/SHA256SUMS-upstream
mkdir -p pat-1.1.0 && tar -xf pat_1.1.0_linux_amd64.tar.gz -C pat-1.1.0
find pat-1.1.0 -maxdepth 2 -type f | head
```

Compare the SHA-256 with the checksum file on Pat's release page. `find` shows where the `pat` program and its manual page are inside the archive; the archive's own folder name may differ between releases, which is why the next block searches for them.

**[TACHYON CHROOT]**

```bash
cd /build/src/pat-1.1.0
install -vm755 $(find . -type f -name pat | head -1) /usr/bin/pat
find . -name 'pat*.1' -exec install -vDm644 {} /usr/share/man/man1/ \;
install -vDm644 $(find . -name LICENSE | head -1) /usr/share/licenses/pat/LICENSE
pat version
cat > /usr/share/applications/tachyon-winlink.desktop << "EOF"
[Desktop Entry]
Type=Application
Name=Winlink (Pat)
Comment=Radio email: Winlink over the internet, packet or HF
Exec=sh -c 'pgrep -u "$USER" -x pat >/dev/null || (pat http &) ; sleep 1; xdg-open http://localhost:8080'
Icon=tachyon-winlink
Categories=X-Tachyon;HamRadio;Network;Email;
EOF
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf pat-1.1.0
```

> **Side note:** Each user configures Pat once (`pat configure` opens the settings in an editor, or the web interface's settings page): call sign, Winlink password, locator, and the ARDOP and AX.25 ports. Pat's settings live in `~/.config/pat/config.json`, so each operator on a shared station has their own mailbox. Winlink accounts are free; transmitting needs a licence.

### JS8Call 2.3.1 (upstream)

*Keyboard-to-keyboard messaging on weak signals*, built on the FT8 signal design: directed messages, relays and store-and-forward through other stations. It builds with Qt 6 (Widgets, Multimedia, SerialPort), Boost (Stage G), FFTW's single-precision threaded library (Stage H) and Hamlib.

**[BUILDER]**

```bash
cd ~/src
wget -O js8call-2.3.1.tar.gz https://github.com/js8call/js8call/archive/refs/tags/v2.3.1.tar.gz
sha256sum js8call-2.3.1.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf js8call-2.3.1.tar.gz && cd js8call-2.3.1
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release -D CMAKE_PREFIX_PATH=/opt/qt6 .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/js8call-2.3.1/build
ninja install
ls /usr/bin/js8call
ls /usr/share/applications/ | grep -i js8
```

JS8Call installs `js8call.desktop` (categories `AudioVideo;Audio;HamRadio;`). Add Tachyon's category so it also counts as a Tachyon app:

**[TACHYON CHROOT]**

```bash
sed -i 's/^Categories=/Categories=X-Tachyon;/' /usr/share/applications/js8call.desktop
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf js8call-2.3.1
```

### Gpredict 2.7 (upstream)

*Real-time satellite tracking*: maps, polar plots, pass predictions, and radio and rotator control through Hamlib for Doppler correction on amateur satellites and the ISS. It needs GTK 3, GLib and cURL (all built). The source comes from the Git tag, so it's prepared with `autogen.sh` (autoconf, automake and libtool are in LFS; intltool came with Stage E).

**[BUILDER]**

```bash
cd ~/src
wget -O gpredict-2.7.tar.gz https://github.com/csete/gpredict/archive/refs/tags/v2.7.tar.gz
sha256sum gpredict-2.7.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf gpredict-2.7.tar.gz && cd gpredict-2.7
./autogen.sh --prefix=/usr &&
make
```

`autogen.sh` runs `configure` itself with the options given. If it stops with a message about `gettext` or `intltool`, read the last lines: it names the missing tool.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/gpredict-2.7
make install
sed -i 's/^Categories=.*/Categories=X-Tachyon;HamRadio;Science;Astronomy;/' /usr/share/applications/gpredict.desktop
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf gpredict-2.7
```

### Stellarium 26.3 (upstream)

*A planetarium*: a realistic sky for any place and time, with deep-sky catalogs, satellites and telescope control. It builds with Qt 6 (Charts, Positioning, SVG and Multimedia come with BLFS's Qt 6). Options that need libraries Tachyon Node doesn't have (the ShowMySky atmosphere model, INDI telescope control, Excel export) are switched off; it then uses its built-in atmosphere and its own telescope protocols.

> **Warning:** Stellarium is a large C++ build (about an hour with 4 jobs) and needs about 3 GB in `/build`.

**[BUILDER]**

```bash
cd ~/src
wget -O stellarium-26.3.tar.gz https://github.com/Stellarium/stellarium/archive/refs/tags/v26.3.tar.gz
sha256sum stellarium-26.3.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf stellarium-26.3.tar.gz && cd stellarium-26.3
mkdir build && cd build
cmake -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release -D CMAKE_PREFIX_PATH=/opt/qt6 \
      -D ENABLE_QT6=1 -D ENABLE_SHOWMYSKY=0 -D ENABLE_INDI=0 -D ENABLE_XLSX=0 -D ENABLE_QTWEBENGINE=0 \
      -D ENABLE_TESTING=0 -D ENABLE_CCACHE=0 .. &&
ninja
```

If `cmake` stops on a missing Qt module or library, its message names it, and usually the `ENABLE_...` option that switches it off.

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/stellarium-26.3/build
ninja install
sed -i 's/^Categories=.*/Categories=X-Tachyon;Education;Science;Astronomy;/' /usr/share/applications/org.stellarium.Stellarium.desktop 2>/dev/null
ls /usr/share/applications | grep -i stellarium
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf stellarium-26.3
```

> **Side note:** Stellarium needs OpenGL 3.3. In QEMU with `-vga virtio` it may fall back to software drawing and run slowly; on real hardware with Mesa it's smooth.

### Geany 2.1.0 (upstream)

*A light, fast IDE* with syntax highlighting for about 80 languages, a symbol list, build commands and a plugin interface. It complements Vim (from LFS) and Mousepad (Stage E). Geany builds with Meson from the Git tag; the embedded terminal (VTE) isn't built, so `-D vte=false`.

**[BUILDER]**

```bash
cd ~/src
wget -O geany-2.1.0.tar.gz https://github.com/geany/geany/archive/refs/tags/2.1.0.tar.gz
sha256sum geany-2.1.0.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf geany-2.1.0.tar.gz && cd geany-2.1.0
mkdir build && cd build
meson setup --prefix=/usr --buildtype=release -D vte=false -D html-docs=disabled -D pdf-docs=disabled \
            -D api-docs=disabled -D gtkdoc=false .. &&
ninja
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/geany-2.1.0/build
ninja install
sed -i 's/^Categories=.*/Categories=X-Tachyon;Development;IDE;TextEditor;/' /usr/share/applications/geany.desktop
```

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf geany-2.1.0
```

### llama.cpp b13362 (upstream)

*The local AI runtime.* llama.cpp runs **GGUF** models (Llama, Qwen, Gemma, Mistral, Phi and many more) on the CPU, using whatever instructions the PC has. `llama-server` serves a model on a local port with an **OpenAI-compatible** chat API, which the AI Oracle (14.8) uses for local and cloud models alike.

For a distribution, the build must run on *every* 64-bit PC, not just the build machine. `GGML_NATIVE=OFF` stops it tuning for your CPU, and `GGML_CPU_ALL_VARIANTS=ON` with `GGML_BACKEND_DL=ON` builds the CPU code several times (for older and newer instruction sets) and picks the fastest one at run time.

**[BUILDER]**

```bash
cd ~/src
wget -O llama.cpp-b13362.tar.gz https://github.com/ggml-org/llama.cpp/archive/refs/tags/b13362.tar.gz
sha256sum llama.cpp-b13362.tar.gz | tee -a ~/src/SHA256SUMS-upstream
tar -xf llama.cpp-b13362.tar.gz && cd llama.cpp-b13362
cmake -B build -G Ninja -D CMAKE_INSTALL_PREFIX=/usr -D CMAKE_BUILD_TYPE=Release \
      -D BUILD_SHARED_LIBS=ON -D GGML_NATIVE=OFF -D GGML_BACKEND_DL=ON -D GGML_CPU_ALL_VARIANTS=ON \
      -D GGML_BACKEND_DIR=/usr/lib/ggml -D LLAMA_OPENSSL=ON \
      -D LLAMA_BUILD_TESTS=OFF -D LLAMA_BUILD_EXAMPLES=OFF -D LLAMA_BUILD_SERVER=ON -D LLAMA_BUILD_TOOLS=ON &&
ninja -C build
```

**[TACHYON CHROOT]** *(root; same folder as BUILDER)*

```bash
cd /build/src/llama.cpp-b13362
ninja -C build install
install -vdm755 /usr/lib/ggml
find build/bin -name 'libggml-cpu*.so' -exec install -vm755 {} /usr/lib/ggml/ \;
ldconfig
llama-server --version 2>&1 | head -3
ls /usr/lib/ggml/
```

`ls` lists several `libggml-cpu-*.so` files (one per CPU family, for example `-haswell`, `-skylakex`, `-zen4`); `llama-server --version` prints the build number. If `ninja install` already put them in `/usr/lib/ggml`, the `find` line just copies them again.

**[BUILDER]** — Clean up:

```bash
cd ~/src && rm -rf llama.cpp-b13362
```

> **Side note:** **GPU acceleration** (Vulkan for AMD and Intel, CUDA for NVIDIA) is left for a later release: Vulkan needs the `glslc` shader compiler, which isn't in BLFS 13.1, and CUDA can't be redistributed in an image. On the CPU, 1–4 billion parameter models answer at a comfortable reading speed on a recent PC, and 7–8B models work with 16 GB of RAM. The Oracle's model picker (14.8) recommends sizes from the machine's memory.

### Science workbench (Python packages from PyPI) (upstream)

*Python for space science*, installed once for everyone in `/opt/tachyon/science`: **Astropy** (units, coordinates, FITS files), **Astroquery** (NASA Exoplanet Archive, JPL Horizons, SIMBAD and more), **SunPy** (solar data), **Skyfield** (satellite and planet positions), **SciPy**, **Matplotlib**, **pandas**, **Requests** and **JupyterLab** (notebooks in the browser). PyPI's ready-made "wheels" for 64-bit Linux are used, so nothing compiles.

**[TACHYON CHROOT]**

```bash
python3 -m venv /opt/tachyon/science
/opt/tachyon/science/bin/pip install --upgrade pip
/opt/tachyon/science/bin/pip install numpy scipy matplotlib pandas astropy astroquery sunpy skyfield requests jupyterlab
/opt/tachyon/science/bin/pip freeze > /usr/share/tachyon/science-requirements.txt
wc -l /usr/share/tachyon/science-requirements.txt
cat > /usr/bin/tachyon-science << "EOF"
#!/bin/bash
# tachyon-science — JupyterLab with the space-science packages, in ~/Space-Science
mkdir -p "$HOME/Space-Science"
cd "$HOME/Space-Science"
exec /opt/tachyon/science/bin/jupyter lab --ServerApp.ip=127.0.0.1 "$@"
EOF
chmod 755 /usr/bin/tachyon-science
cat > /usr/share/applications/tachyon-science.desktop << "EOF"
[Desktop Entry]
Type=Application
Name=Science Workbench (JupyterLab)
Comment=Python notebooks with Astropy, SunPy, Astroquery and Skyfield
Exec=tachyon-science
Icon=tachyon-space-science
Terminal=false
Categories=X-Tachyon;Science;Astronomy;Education;
EOF
```

`science-requirements.txt` records every package and version that went into the image, for the source archive and for rebuilding the same set later. Users run Python in it with `/opt/tachyon/science/bin/python`, or in notebooks.

> **Side note:** The workbench uses its own copy of NumPy from PyPI rather than BLFS's, so the science packages always get the NumPy version they were built for. Users who want more packages create their own environment (`python3 -m venv --system-site-packages ~/myenv`) and install there, leaving the shared one intact.

> **Checkpoint:** Boot-test a copy and open each program from **Tachyon Node → Radio and Comms** and **Space Science**: SDR++, fldigi, flrig, JS8Call, Gpredict, Stellarium, Geany, Science Workbench. In a terminal: `rigctl -m 1 f` (Hamlib's dummy radio prints a frequency), `rtl_test -t` (with a dongle: "Found 1 device"), `direwolf -t 0 -c /dev/null` starts and stops with Ctrl+C, `ardopcf --help`, `pat version`, `llama-server --help | head -3`. Take snapshot **`I-upstream-apps`**.

**[OPENSUSE ROOT]** — snapshot `I-upstream-apps`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-I-upstream-apps.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-I-upstream-apps.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 14 — The Tachyon Apps

Parts 9–13 gave Tachyon Node its look and its radio and space programs. This part adds what ties them together: eight small apps that run in the browser from Tachyon Node's own web server, share one database, and work offline once their data is downloaded.

| App | What it does | Data source |
|---|---|---|
| **Hub** | The start page: a tile for every app, current space weather, update status, and quick help for Winlink (Pat) and APRS (Dire Wolf) | — |
| **Space Weather** | Kp index, solar flux, X-ray flares, protons, solar wind and the magnetic field (Bz), with charts, alerts and an HF rule-of-thumb summary | NOAA Space Weather Prediction Center, every 10 minutes |
| **NASA Data** | Astronomy Picture of the Day, solar flares, CMEs and geomagnetic storms (DONKI), asteroids passing Earth (NeoWs) | api.nasa.gov, cached in the database |
| **Exoplanet Database** | Every confirmed exoplanet, searchable and filterable offline, with CSV export | NASA Exoplanet Archive, refreshed weekly |
| **Station Log** | The ham radio logbook: station profile, manual entries, ADIF import from fldigi, JS8Call and other loggers, ADIF export | — |
| **Radio Streams** | Internet radio, scanner feeds, nets and WebSDR links, with a search of the Radio Browser directory | radio-browser.info |
| **Morse Trainer** | Koch-method lessons with Farnsworth timing, copy checking, and text to Morse; entirely offline | — |
| **AI Oracle** | One chat window for a local GGUF model (llama.cpp, Part 13) or Claude, Grok, Gemini, OpenAI and Kimi, with model downloads and saved conversations | Hugging Face for models; the provider the user picks |

The apps' code lives in the Tachyon Node repository, in **`apps/`**, not in this guide: it's about 2,000 lines of PHP and JavaScript, and keeping it in Git means it's versioned, reviewed and packaged like everything else. This part installs it and explains how it fits together.

### 14.1 How the apps fit together

| Piece | Where | Notes |
|---|---|---|
| Web pages and APIs | `/srv/www/tachyon/<app>/` → `http://localhost/tachyon/<app>/` | PHP-FPM behind Apache (Part 10) |
| Shared PHP library | `/usr/share/tachyon/lib/tachyon.php` | Outside the web folder, so it can't be fetched directly |
| Database settings | `/etc/tachyon/db.php` (password) and `/etc/tachyon/secret.key` (encryption key) | Made at first boot (16.1); readable by `root` and the `apache` group only |
| Background jobs | `tachyon-spacewx.timer`, `tachyon-exoplanets-sync.timer`, the Oracle's units | systemd, running as `apache` |
| Launchers | `/usr/share/applications/tachyon-*.desktop` → `tachyon-open <app>` | Each app opens in its own Firefox window |
| Apache rules | `/etc/httpd/extra/tachyon.conf` | `Require local` and a longer timeout for the Oracle |

**Security model.** The apps have no login: they belong to whoever sits at the computer, like a desktop program. Four rules keep them that way:

1. **Only this computer.** Apache listens on 127.0.0.1 (10.1), and every page also checks the caller's address and the `Host` header. If a user opens Apache to the LAN (10.3), `/tachyon/` still refuses other machines (`Require local`), and the `Host` check stops "DNS rebinding" tricks, where a web page on the internet tries to reach `localhost` under another name.
2. **No cross-site writes.** Every request that changes something must carry an `X-Tachyon: 1` header and, when the browser sends one, a `localhost` Origin. A web page from elsewhere can't add those to a request without the browser asking the Tachyon server first, which never says yes. So a malicious site open in another tab can't delete the logbook or read the API keys.
3. **API keys are encrypted.** Keys for NASA and the AI services are stored in the `settings` table encrypted with AES-256-GCM, using `/etc/tachyon/secret.key`, which is unique to each installation. A database backup or dump on its own reveals no keys. Each key is only ever sent to its own provider.
4. **The database is local-only.** MariaDB has no network port (`skip-networking`), and the apps' account (`tachyon`) can only reach the `tachyon` and `tachyon_exoplanets` databases.

> **Side note:** Keys are machine-wide: everyone who uses this computer shares the Oracle's keys and the logbook. That suits a station computer or a family PC. Per-user accounts for the apps are on the list for a later release (Part 19).

### 14.2 Copy the repository into the image

Download the repository as a ZIP: on GitHub, open **chiitascaran-collab/tachyon-node**, choose the **main** branch, then **Code → Download ZIP**. Save it to your Windows **Downloads** folder. (The repository is private, so the browser where you're signed in to GitHub is the easiest way.)

**[OPENSUSE ROOT]**

```bash
command -v unzip || zypper --non-interactive install unzip
cd /build/src
rm -rf tachyon-node tachyon-node-main
unzip -q /mnt/c/Users/<you>/Downloads/tachyon-node-main.zip
mv tachyon-node-main tachyon-node
ls tachyon-node/apps
ln -sfn /build/src/branding /build/src/tachyon-node/branding     # icons for the web pages (9.2)
```

`ls` lists `applications bin install.sh lib sbin systemd tachyon-httpd.conf www`. Copy the repository again whenever the apps change.

### 14.3 Install the apps

**[TACHYON CHROOT]**

```bash
bash /build/src/tachyon-node/apps/install.sh
grep -q '^Include /etc/httpd/extra/tachyon.conf' /etc/httpd/httpd.conf ||
  echo 'Include /etc/httpd/extra/tachyon.conf' >> /etc/httpd/httpd.conf
grep -E '^LoadModule (proxy_module|proxy_fcgi_module)' /etc/httpd/httpd.conf
httpd -t
ls /srv/www/tachyon
ls /srv/www/tachyon/assets/icons | wc -l
```

**What you should see:** *Tachyon apps installed*, two uncommented `LoadModule` lines (BLFS's PHP page enabled them for PHP-FPM; if they're missing, Part 10's PHP-FPM step was skipped), *Syntax OK* from `httpd -t`, the folders `assets exoplanets hub logbook morse nasa oracle spaceweather streams`, and about 17 icons.

**First-boot service, timers and folders:**

**[TACHYON CHROOT]**

```bash
systemctl enable tachyon-db-init.service tachyon-spacewx.timer tachyon-exoplanets-sync.timer \
                 tachyon-oracle-llm.service tachyon-oracle-llm.path tachyon-oracle-download.path
install -vdm755 -o apache -g apache /var/lib/tachyon/models /var/lib/tachyon/oracle
bash -n /usr/sbin/tachyon-db-init && echo "script OK"
```

`tachyon-db-init` (in `apps/sbin/`) runs once, at the first boot of each installation, after MariaDB starts: it creates the `tachyon` and `tachyon_exoplanets` databases and the `tachyon` database user with a random password, loads the schema from 10.2, writes `/etc/tachyon/db.php`, and creates the encryption key. Run again (`sudo tachyon-db-init`), it gives the apps a new password and keeps all data and the key. The timers check that it has run before they fetch anything.

**Firefox: open the Hub at start, skip the first-run pages.** A policies file in Firefox's installation folder applies to every user:

**[TACHYON CHROOT]**

```bash
FF=$(dirname "$(readlink -f /usr/bin/firefox)")
install -vdm755 $FF/distribution
cat > $FF/distribution/policies.json << "EOF"
{
  "policies": {
    "Homepage": { "URL": "http://localhost/tachyon/hub/", "StartPage": "homepage", "Locked": false },
    "OverrideFirstRunPage": "",
    "OverridePostUpdatePage": "",
    "DisableTelemetry": true,
    "DisableDefaultBrowserAgent": true,
    "NoDefaultBookmarks": true,
    "Bookmarks": [
      { "Title": "Tachyon Hub", "URL": "http://localhost/tachyon/hub/", "Placement": "toolbar" },
      { "Title": "Space Weather", "URL": "http://localhost/tachyon/spaceweather/", "Placement": "toolbar" },
      { "Title": "AI Oracle", "URL": "http://localhost/tachyon/oracle/", "Placement": "toolbar" }
    ]
  }
}
EOF
python3 -m json.tool $FF/distribution/policies.json > /dev/null && echo "policies OK"
```

> **Side note:** `Locked: false` makes the Hub the starting homepage without stopping users from choosing another. In Firefox, `about:policies` shows which policies are active.

### 14.4 Space Weather

`tachyon-spacewx-fetch` (PHP, run every 10 minutes by `tachyon-spacewx.timer`) reads these NOAA SWPC products and stores one row per reading in the `spacewx` table, keeping 90 days:

| Reading | SWPC product | Field |
|---|---|---|
| Planetary K index (1-minute estimate) | `json/planetary_k_index_1m.json` | `estimated_kp` |
| 10.7 cm solar flux | `json/f107_cm_flux.json` | `flux` |
| X-ray flux, 0.1–0.8 nm (flare class) | `json/goes/primary/xrays-6-hour.json` | `flux` where `energy` is `0.1-0.8nm` |
| Protons ≥10 MeV | `json/goes/primary/integral-protons-6-hour.json` | `flux` where `energy` is `>=10 MeV` |
| Solar wind speed and density | `json/rtsw/rtsw_wind_1m.json` | `proton_speed`, `proton_density` (active spacecraft only) |
| Interplanetary field Bz and Bt | `json/rtsw/rtsw_mag_1m.json` | `bz_gsm`, `bt` (active spacecraft only) |
| Alerts, watches and warnings | `products/alerts.json` | `product_id`, `issue_datetime`, `message` |

> **Warning:** SWPC changes its products from time to time and announces it in *Scientific and Technical Notices* on swpc.noaa.gov. In 2026, notice SCN 26-21 retired the old `products/solar-wind/` files (replaced by the `json/rtsw/` files above) and changed the format of several summary products. If a chart stays empty after a change on NOAA's side, run `sudo -u apache tachyon-spacewx-fetch`: it names the product that failed. Fix the path or field in `apps/bin/tachyon-spacewx-fetch` and ship it as a `tachyon-apps` update (Part 15).

The **HF conditions** line is a rule of thumb from solar flux, Kp, X-rays and protons, written for newcomers ("Low flux: favour 20–40 m"). It is not a propagation prediction.

### 14.5 NASA Data

NASA Data asks api.nasa.gov for the Astronomy Picture of the Day, DONKI solar events from the last 7 days, and asteroids passing in the next 3 days, and caches each answer in `nasa_cache` (6 hours for the picture and asteroids, 1 hour for DONKI). If NASA can't be reached, it shows the last cached copy.

It starts with NASA's shared **`DEMO_KEY`**, which allows only a few requests an hour per computer. Users get their own free key at **api.nasa.gov** (name and email, instant) and paste it in the page's **API key** box, where it's stored encrypted.

### 14.6 Exoplanet Database

`tachyon-exoplanets-sync` downloads the archive's **Planetary Systems Composite Parameters** table (`pscomppars`: one row per confirmed planet, about 6,000 rows) through its TAP service as CSV, loads it into a new table with `LOAD DATA LOCAL INFILE` (which needs Part 10's `local_infile = 1`), and swaps it in with one `RENAME TABLE`. If the download fails or returns fewer than 1,000 planets, the current table stays. `tachyon-exoplanets-sync.timer` runs it 15 minutes after the first boot and then weekly.

The page searches by planet or star name, filters by discovery method, year, distance and an "Earth-sized, temperate" preset (0.5–1.6 Earth radii, 0.35–1.75 times the sunlight Earth gets), charts discoveries per year, and exports any result as CSV. It credits the archive, as the archive's terms ask.

> **Pro tip:** For deeper work, use the Science Workbench (Part 13): `astroquery.ipac.nexsci.nasa_exoplanet_archive` queries the archive directly, and the page's CSV export opens in pandas.

### 14.7 Station Log, Radio Streams and Morse Trainer

**Station Log** stores contacts in `qsos` (10.2) under ADIF field names. Import accepts ADIF from fldigi, JS8Call (`~/.local/share/JS8Call/js8call_log.adi`), Pat and other loggers. The band is worked out from the frequency when the file has none, and a contact already in the log (same call, date, time, band and mode) is skipped. Fields the table doesn't have are kept in `adif_extra` and written back on export, so nothing is lost on the way through.

**Radio Streams** saves stations in `streams` and plays them in the page (most MP3, AAC and Ogg streams play in Firefox). Its search uses **Radio Browser**, a free community directory. WebSDR entries open the receiver's own web page.

**Morse Trainer** is a single offline page: Koch lessons (two letters first, one more each lesson), 5-letter groups at full character speed with Farnsworth spacing, copy checking with a score, and any text played as Morse.

### 14.8 AI Oracle

The Oracle is one chat window for several engines:

| Provider | How it connects | Key from |
|---|---|---|
| **This computer** | llama.cpp's `llama-server` (Part 13), started by `tachyon-oracle-llm.service` on **127.0.0.1:8091**, OpenAI-compatible API | No key. Nothing leaves the computer |
| **Claude** (Anthropic) | Messages API, `https://api.anthropic.com/v1/messages`, API version `2026-10-21`; default model `claude-opus-5-5` | console.anthropic.com |
| **OpenAI** | `https://api.openai.com/v1/chat/completions` | platform.openai.com |
| **Grok** (xAI) | `https://api.x.ai/v1/chat/completions` (OpenAI-compatible) | console.x.ai |
| **Gemini** (Google) | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` (Google's OpenAI-compatible endpoint) | aistudio.google.com |
| **Kimi** (Moonshot AI) | `https://api.moonshot.ai/v1/chat/completions` (OpenAI-compatible) | platform.moonshot.ai |

**List models** asks the chosen provider for its current models (its `/models` endpoint), so the Oracle never ships a stale model list; only Claude has a preset default. Conversations are saved in `oracle_chats` and `oracle_messages`, and the whole conversation goes with each question so the model keeps the context.

> **Side note:** The Claude request sends no `temperature` (API version 2026-10-21 rejects it), reads only the answer's `text` blocks (the model may think first; those blocks come back empty by default), and handles a declined request (`stop_reason` of `refusal`). It also asks for Anthropic's **server-side fallback** (`fallbacks: "default"` with the beta header `server-side-fallback-2026-07-01`), which reroutes a request that a safety filter declines by mistake to another model instead of failing. To turn that off, remove those two settings in `apps/www/oracle/api.php`.

**Local models.** The **Local models** panel lists the GGUF files in `/var/lib/tachyon/models` with **Use** and **Delete**, and offers four tested downloads sized for common PCs (Llama 3.2 1B and 3B, Gemma 3 4B, Qwen3 8B, all Q4_K_M files from Hugging Face), or any `huggingface.co/.../resolve/<revision>/<file>.gguf` address. The web server can't start programs as root, so it hands the work to systemd through two files:

| The page writes | systemd notices it with | Which runs |
|---|---|---|
| `/var/lib/tachyon/oracle/download-request` (one address) | `tachyon-oracle-download.path` | `tachyon-oracle-model --from-request` as `apache`: checks the address and the free space, downloads with resume, checks that the file starts with `GGUF`, reports progress in `download.json` |
| `/var/lib/tachyon/oracle/current-model` (a path) | `tachyon-oracle-llm.path` | A restart of `tachyon-oracle-llm.service`, which loads that model |

`tachyon-oracle-llm.service` runs `llama-server` as a throwaway system user (`DynamicUser`) that can only read `/var/lib/tachyon`, and leaves one CPU thread free for the desktop. In a terminal, `tachyon-oracle-model list`, `download URL` and `use FILE` do the same as the panel (as root, or with `sudo -u apache`).

> **Warning:** Check each model's licence on its Hugging Face page before use; some (Llama, Gemma) have their own terms. Don't put models in the image: they're large, and their licences may not allow redistribution. Users download what they want.

### 14.9 Check the apps

**[TEST VM]** Boot a test copy (1.4) with networking, log in, and wait two minutes after the desktop appears (the first boot creates the database).

```bash
systemctl status tachyon-db-init --no-pager | head -3
sudo ls -l /etc/tachyon
systemctl list-timers 'tachyon-*' --no-pager
sudo -u apache tachyon-spacewx-fetch
sudo systemctl start tachyon-exoplanets-sync && sudo mariadb -N -e 'SELECT COUNT(*) FROM tachyon_exoplanets.planets'
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/tachyon/hub/
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: example.com' http://127.0.0.1/tachyon/hub/
```

**What you should see:** `tachyon-db-init` *inactive (dead)* with *status=0/SUCCESS*; `db.php` and `secret.key` owned by `root apache` with mode `-rw-r-----`; two timers; *tachyon-spacewx-fetch: N new readings*; a planet count over 5,000; then `200`, and `403` for the wrong host name.

Then open each app from the **Tachyon Node** menu:

1. **Hub**: seven tiles, and a *Space weather now* line with numbers.
2. **Space Weather**: tiles and charts with data (the charts fill in over the first hour).
3. **NASA Data**: today's picture, the DONKI lists and the asteroid table.
4. **Exoplanet Database**: searching `TRAPPIST` shows seven planets.
5. **Station Log**: save a station, log a contact with **Now (UTC)**, export ADIF, then import the same file: *0 new*.
6. **Radio Streams**: search `news`, play a station, save it.
7. **Morse Trainer**: lesson 2 plays groups of K and M.
8. **AI Oracle**: download **Llama 3.2 1B**, click **Use**, wait for *Local engine: ready*, and ask a question. If you have a key for a cloud service, save it and try one question there too.

> **Checkpoint:** All eight apps open and work, and `sudo mariadb -e 'SELECT name, encrypted FROM tachyon.settings'` shows every saved key with `encrypted` = 1. Now do 9.11 (the panel layout), with launchers for the Hub, Space Weather and the AI Oracle. Take snapshot **`J-tachyon-apps`**.

**[OPENSUSE ROOT]** — snapshot `J-tachyon-apps`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-J-tachyon-apps.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-J-tachyon-apps.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---
## Part 15 — Tachyon Updates: pacman and the Package Repositories

From here on, Tachyon Node installs updates **without reinstalling**: security fixes, new versions of the Tachyon apps, and third-party programs that aren't in the image. The tool is **pacman**, Arch Linux's package manager, built from source like everything else, the same way IPRPS OS does it.

| Piece | What it is |
|---|---|
| **pacman 7.1.0** | Installs, updates and removes packages (`.pkg.tar.zst` files), tracks every file a package owns, and checks dependencies. **makepkg** builds packages from recipes called **PKGBUILDs**. |
| **Three repositories** | **`tachyon-core`**: pacman, the signing key, `tachyon-base` and system updates. **`tachyon-apps`**: the Tachyon apps. **`tachyon-extra`**: third-party programs users can add. Address: `<your site>/0/<repository>/x86_64/` (`0` = the Tachyon Node 0.x series). |
| **Signatures** | Every package and every repository list is signed with the **Tachyon signing key** you create in 15.1. Computers refuse anything unsigned or signed by another key, even if the server or a mirror were tampered with. The private key stays in openSUSE and its backup, never in the image or in Git. |
| **`tachyon-base`** | pacman's settings, **Tachyon Updates**, `tachyon-update`, the update timer and notifications. Its version *is* the Tachyon Node version: a point release (0.1.1) raises it (Part 18). |
| **`tachyon-apps`** | The Tachyon apps from Part 14, built from `apps/` in the repository. Users' data is never in a package: it stays in the database, `/etc/tachyon` and `/var/lib/tachyon`. |
| **Tachyon Updates** (menu: Tachyon Node → Tachyon Updates) | For administrators (group `wheel`): a menu in a terminal window to check, install all updates, list, add and remove optional software, and switch automatic checks. |
| **`tachyon-update`** | The same as commands: `sudo tachyon-update` (status), `check`, `upgrade`, `extras`, `install NAME`, `remove NAME`, `auto on/off`. |
| **Automatic check** | `tachyon-update-check.timer`: 10 minutes after start and every 6 hours, it downloads the package lists (nothing else) into a separate copy. Administrators get a desktop notification when updates are ready, and the Hub shows the count. |

The recipes are in the repository's **`packages/`** folder (`pacman`, `tachyon-keyring`, `tachyon-base`, `tachyon-apps`, and `README.md` with the rules for new packages), and the publishing tool is **`build-host/tachyon-repo.sh`**.

> **Side note:** **Adopting the release's files.** The system was built without a package manager, so pacman doesn't know who owns most files. The first time a package arrives for something already installed (the Tachyon apps, say, or a rebuilt cURL), it **takes over** those files. That's what `--overwrite` does: `tachyon-update` allows it only under `/usr`, `/opt` and `/srv/www/tachyon`, never in `/etc`. `tachyon-repo.sh check` makes sure no two packages contain the same file, so taking over can never steal a file from another package.

**Privacy:** the update check is an ordinary download from your server (which sees the computer's IP address, as with any web page). Nothing about the user or the computer is sent. Users can switch it off with `sudo tachyon-update auto off` or in Tachyon Updates.

### 15.1 The signing key and the publishing tools

**[OPENSUSE ROOT]** The repository copy from 14.2 must be in `/build/src/tachyon-node`.

```bash
zypper --non-interactive install gpg2 bsdtar zstd rsync curl
install -vm755 /build/src/tachyon-node/build-host/tachyon-repo.sh /root/
/root/tachyon-repo.sh key
```

`tachyon-repo.sh key` creates the key (**ed25519**, valid 5 years) as *Tachyon Node Packages*; put `TACHYON_KEY_UID="Name <address>"` in front of the command to use your own name and email. It asks for a **passphrase** twice: choose a strong one and keep it in a password manager. You type it whenever you publish.

**What you should see:** *Signing key* followed by 40 characters (the **fingerprint**), and:

- `H:\TachyonNode\keys\tachyon-signing-key-PRIVATE.asc`: the private key, protected by the passphrase, plus `tachyon-signing-key-revoke.rev`. **Copy both to a USB stick** kept somewhere safe, and preferably not on drive H: alone. Never upload them, email them or put them in Git. If the PC dies, `gpg --import` of that file brings the key back.
- `packages/tachyon-keyring/tachyon.gpg` and `tachyon-trusted` (also copied to `H:\TachyonNode\keys\public`): the **public** key and its fingerprint. Upload these two to the GitHub repository (open `packages/tachyon-keyring`, **Add file → Upload files**), so every later ZIP has them.

> **Warning:** The private key is the one thing that lets you publish updates that every Tachyon Node computer trusts. Lose it and you must ship a new key in a new release; leak it and someone else can. Keep the USB copy offline.

### 15.2 GPGME, fakeroot and pacman

pacman checks signatures through **GPGME** and **GnuPG** (GnuPG is already built, in Stage E), and makepkg builds packages inside **fakeroot**. Neither GPGME nor fakeroot is in the stage lists.

**[BUILDER]** — GPGME 2.1.2:

```bash
cd ~/src
wget https://www.gnupg.org/ftp/gcrypt/gpgme/gpgme-2.1.2.tar.bz2
md5sum gpgme-2.1.2.tar.bz2           # must print 58448073da13a22e878adfb22a988d4d
tar -xf gpgme-2.1.2.tar.bz2 && cd gpgme-2.1.2
mkdir build && cd build
../configure --prefix=/usr --disable-static &&
make
```

**[TACHYON CHROOT]**

```bash
cd /build/src/gpgme-2.1.2/build && make install
ls /usr/lib/libgpgme.so*
```

**[BUILDER]** — fakeroot 1.37.2 (Debian's upstream tarball, from Debian's permanent archive):

```bash
cd ~/src
wget https://snapshot.debian.org/archive/debian/20260401T000000Z/pool/main/f/fakeroot/fakeroot_1.37.2.orig.tar.gz
sha256sum fakeroot_1.37.2.orig.tar.gz   # must print 0eea60fbe89771b88fcf415c8f2f0a6ccfe9edebbcf3ba5dc0212718d98884db
tar -xf fakeroot_1.37.2.orig.tar.gz && cd fakeroot-1.37.2
[ -x configure ] || ./bootstrap
./configure --prefix=/usr --libdir=/usr/lib/libfakeroot --disable-static --with-ipc=sysv &&
make
```

**[TACHYON CHROOT]**

```bash
cd /build/src/fakeroot-1.37.2 && make install
grep -q '^include /etc/ld.so.conf.d' /etc/ld.so.conf || echo 'include /etc/ld.so.conf.d/*.conf' >> /etc/ld.so.conf
install -dm755 /etc/ld.so.conf.d && echo /usr/lib/libfakeroot > /etc/ld.so.conf.d/fakeroot.conf && ldconfig
su - builder -c 'fakeroot id -u'
```

The last line prints **`0`**: inside fakeroot, `builder` looks like root, so packages get root-owned files without anyone being root.

> **Side note:** Debian's normal download server keeps only the current version, so links to it break; `snapshot.debian.org` keeps every version permanently. Tachyon Node uses **1.37.2**, the newest 1.x release, like IPRPS OS: fakeroot 2.x changed how it handles file attributes and has known problems.

**pacman 7.1.0, the first time.** This builds pacman by hand so that it can then package everything, itself included (15.4).

**[BUILDER]**

```bash
cd ~/src
wget https://gitlab.archlinux.org/pacman/pacman/-/releases/v7.1.0/downloads/pacman-7.1.0.tar.xz
tar -xf pacman-7.1.0.tar.xz && cd pacman-7.1.0
meson setup --prefix=/usr --sysconfdir=/etc --localstatedir=/var --buildtype=release \
      -D doc=disabled -D i18n=true -D crypto=openssl -D gpgme=enabled -D curl=enabled \
      -D scriptlet-shell=/usr/bin/bash -D ldconfig=/usr/sbin/ldconfig -D pkg-ext=.pkg.tar.zst build &&
ninja -C build
```

**[TACHYON CHROOT]**

```bash
cd /build/src/pacman-7.1.0 && ninja -C build install
cat > /etc/pacman.conf << "EOF"
# Temporary (15.2): tachyon-base replaces this in 15.5
[options]
Architecture = x86_64
SigLevel = Required
LocalFileSigLevel = Optional
EOF
pacman --version | grep -o 'Pacman v[0-9.]*'
ldd /usr/bin/pacman | grep -cE 'libalpm|libgpgme|libcurl|libarchive'
install -dm755 -o builder -g builder /build/repo
```

**What you should see:** `Pacman v7.1.0`, and `4` from `ldd` (pacman found its four libraries). `/build/repo` is where every package you build lands; openSUSE sees it at the same path.

### 15.3 makepkg settings for builder

**[BUILDER]**

```bash
cat > ~/.makepkg.conf << "EOF"
# Tachyon Node package builds (15.3). Removed with the builder account at release (16.4).
PKGDEST=/build/repo
SRCDEST=/build/src
PACKAGER="Tachyon Node <packages@tachyon.invalid>"
OPTIONS=(strip docs !libtool !staticlibs emptydirs zipman purge !debug !lto)
MAKEFLAGS="-j4"
PKGEXT='.pkg.tar.zst'
EOF
grep -E '^CARCH' /etc/makepkg.conf
```

`grep` shows `CARCH="x86_64"`. `PKGEXT` makes packages **zstd**-compressed (`.pkg.tar.zst`); pacman's own default is `.pkg.tar.gz`, which `tachyon-repo.sh` doesn't accept. Change `PACKAGER` to your name and address if you like; it's shown by `pacman -Qi`.

### 15.4 Build the packages

`tachyon-base` writes the repository's address into every computer's `/etc/pacman.d/tachyon-mirrorlist`, so decide it now: a folder on your web host that will hold the three repositories, such as `https://<your-site>/tachyon/repo`. The packages go under `0/` inside it.

> **Warning:** Use an address you'll keep. Computers find updates only through this address; changing it later means shipping a new mirror list through the old address first. Any static web host works (pacman downloads plain files over HTTPS).

**[BUILDER]**

```bash
export TACHYON_REPO_URL=https://<your-site>/tachyon/repo
cd /build/src/tachyon-node/packages
for p in pacman tachyon-keyring tachyon-base tachyon-apps; do
  ( cd $p && makepkg -f --nodeps --noconfirm ) || { echo "STOPPED at $p"; break; }
done
ls /build/repo
```

- `--nodeps`: makepkg doesn't look for the packages' dependencies on this system (pacman checks them when installing, in 15.5).
- pacman's recipe downloads its tarball again and runs pacman's test suite (a few minutes).
- **What you should see:** `ls` lists **4** packages: `pacman-7.1.0-1-x86_64`, `tachyon-keyring-2026.12.16-1-any`, `tachyon-base-0.1-1-any` and `tachyon-apps-2026.12.16-1-any`, each ending in `.pkg.tar.zst`.

### 15.5 Install them: pacman takes over the system's Tachyon files

**[TACHYON CHROOT]**

```bash
cd /build/repo
pacman -U --noconfirm --overwrite '*' pacman-*.pkg.tar.zst tachyon-*.pkg.tar.zst
find /etc /srv/www/tachyon -name '*.pacnew'
```

`--overwrite '*'` is used **only here, once**: it lets the packages take over the files you installed in Part 14 and in 15.2.

`find` lists `/etc/pacman.conf.pacnew` (and `/etc/httpd/extra/tachyon.conf.pacnew` if you edited it). These are files a package keeps when the existing copy differs; here the existing copies are the build's own, so take the packaged versions, and set up a test keyring:

```bash
for f in $(find /etc /srv/www/tachyon -name '*.pacnew'); do mv -v "$f" "${f%.pacnew}"; done
pacman-key --init && pacman-key --populate tachyon
gpgconf --homedir /etc/pacman.d/gnupg --kill all      # its background helper would keep the image busy
systemctl enable tachyon-update-check.timer tachyon-pacman-keyring.service
pacman -Q
pacman -Qo /usr/bin/pacman /srv/www/tachyon/hub/index.php /usr/bin/tachyon-update
pacman -Dk
tachyon-update status
```

**What you should see:**

- `pacman -Q`: the **4** packages.
- `pacman -Qo` names `pacman`, `tachyon-apps` and `tachyon-base` as the owners.
- `pacman -Dk`: *No database errors have been found!*
- `tachyon-update status`: *Tachyon Node 0.1 (tachyon-base 0.1-1, 4 packages managed)*, *Last check: never*.

The keyring made here is only for testing in the build image: 16.4 deletes it, and every installed computer makes its own at first boot (`tachyon-pacman-keyring.service`).

### 15.6 Publish the first repository

**[OPENSUSE ROOT]** With the chroot open (the image mounted at `/mnt/tachyon`):

```bash
/root/tachyon-repo.sh tools
D=/build/repo
/root/tachyon-repo.sh add tachyon-core $D/pacman-*.pkg.tar.zst $D/tachyon-{keyring,base}-*.pkg.tar.zst
/root/tachyon-repo.sh add tachyon-apps $D/tachyon-apps-*.pkg.tar.zst
/root/tachyon-repo.sh check
```

- `tools` copies `repo-add` (a bash script) and makepkg's shell libraries out of the image into `/root/tachyon-tools`: openSUSE has no pacman. Run it again after every new pacman version. Signing uses openSUSE's own `gpg`, where the key lives.
- `add` signs each package (it asks for the passphrase; `gpg-agent` remembers it for a while) and builds each repository's signed package list in `/root/tachyon-repo/0/` (the master copy; back it up with the snapshots).
- `check` must end with **Repository check passed.** It verifies every signature and looks for files in two packages and for `/etc` files that would overwrite users' settings.

**Test against your own copy first. [OPENSUSE ROOT]** `/root/tachyon-repo.sh serve` serves the repository on port 8080. In a boot-test copy (1.4), point the mirror list at it (`10.0.2.2` is openSUSE, seen from inside QEMU):

**[TEST VM]**

```bash
echo 'Server = http://10.0.2.2:8080/$repo/$arch' | sudo tee /etc/pacman.d/tachyon-mirrorlist
sudo tachyon-update check
sudo tachyon-update extras
```

*Tachyon Node is up to date* (the repository has the same versions as the image). Then open **Tachyon Node → Tachyon Updates** from the menu: it asks for your password and shows the menu. Stop `serve` with Ctrl+C when done. Test copies are thrown away, so the changed mirror list doesn't matter.

**Then upload. [OPENSUSE ROOT]**

```bash
/root/tachyon-repo.sh stage
```

`stage` first gives every repository that has no packages yet (at first, `tachyon-extra`) an **empty, signed list**: every computer downloads all three lists, and a missing one would make each check fail. Then it copies the repository to **`H:\TachyonNode\repo-upload\0`**, with real files instead of links. Upload in **FileZilla** or **WinSCP** (your hosting login; never stored in the repository):

1. On the server, create the folder that `TACHYON_REPO_URL` points to, and `0/` inside it.
2. Upload the **contents** of `H:\TachyonNode\repo-upload\0` (the folders `tachyon-core`, `tachyon-apps` and `tachyon-extra`) into `0/`. Packages first; the `.db`, `.files` and `.sig` files last, so computers never see a list that names packages not uploaded yet.
3. **[OPENSUSE ROOT]** `TACHYON_REPO_URL=https://<your-site>/tachyon/repo /root/tachyon-repo.sh online` must end with **Online repository matches.**

### 15.7 Third-party apps in tachyon-extra

This is how users get programs that aren't in the image: you package a program once, publish it in `tachyon-extra`, and every Tachyon Node computer can add it with **Tachyon Updates → Install optional software** or `sudo tachyon-update install NAME`. A worked example, VSCodium (the open-source build of VS Code) from its official release:

**[BUILDER]**

```bash
mkdir -p /build/src/tachyon-node/packages/extra/vscodium && cd $_
cat > PKGBUILD << "EOF"
# Tachyon Node extra: VSCodium (official binary release)
pkgname=vscodium-bin
pkgver=1.143.17232
pkgrel=1
pkgdesc='Code editor: VS Code without Microsoft branding or telemetry'
arch=(x86_64)
url='https://vscodium.com/'
license=(MIT)
depends=(tachyon-base)
options=(!strip)
source=("https://github.com/VSCodium/vscodium/releases/download/$pkgver/VSCodium-linux-x64-$pkgver.tar.gz")
sha256sums=('SKIP')

package() {
  install -dm755 "$pkgdir/opt/vscodium" "$pkgdir/usr/bin"
  cp -a "$srcdir"/. "$pkgdir/opt/vscodium/"
  rm -f "$pkgdir/opt/vscodium/VSCodium-linux-x64-$pkgver.tar.gz"
  ln -s /opt/vscodium/bin/codium "$pkgdir/usr/bin/codium"
  install -Dm644 /dev/stdin "$pkgdir/usr/share/applications/codium.desktop" << DESKTOP
[Desktop Entry]
Type=Application
Name=VSCodium
Exec=/usr/bin/codium %F
Icon=tachyon-code
Categories=X-Tachyon;Development;IDE;
DESKTOP
}
EOF
makepkg -g >> PKGBUILD && sed -i "0,/sha256sums=('SKIP')/{/sha256sums=('SKIP')/d}" PKGBUILD
makepkg -f --nodeps
```

`makepkg -g` downloads the file and records its checksum in the recipe (replacing `SKIP`), so later builds prove they used the same file. Then, as in 15.6: `/root/tachyon-repo.sh add tachyon-extra /build/repo/vscodium-bin-*.pkg.tar.zst`, `check`, test with `serve`, `stage`, upload, `online`.

The rules for every new package are in `packages/README.md`: depend on `tachyon-base`, install into `$pkgdir` (never onto the build system), list `/etc` files in `backup=()`, never put one file in two packages, and raise `pkgver` or `pkgrel` for every change. Check the program's licence allows you to redistribute it before publishing; most open-source licences do, many free-of-charge closed programs don't.

> **Pro tip:** A program that's only in BLFS (not yet in the image) is packaged the same way: copy the BLFS commands into `build()` and change `make install` to `make DESTDIR="$pkgdir" install`. GNU Radio and WSJT-X (Part 19) are planned to arrive this way.

### 15.8 Troubleshooting

| Problem | Fix |
|---|---|
| `meson setup` for pacman: *Dependency "gpgme" not found* | GPGME (15.2) isn't installed: `ls /usr/lib/pkgconfig/gpgme.pc` |
| makepkg: *Running makepkg as root is not allowed* | Run it in the **BUILDER** window, not the TACHYON CHROOT window |
| makepkg made `.pkg.tar.gz` files | `PKGEXT='.pkg.tar.zst'` is missing from `~/.makepkg.conf` (15.3): add it, delete the `.gz` files, build again |
| makepkg: *Cannot find the fakeroot binary* | fakeroot (15.2) isn't installed: `which fakeroot` |
| tachyon-base: *Set TACHYON_REPO_URL* | `export TACHYON_REPO_URL=https://...` in the BUILDER window before `makepkg` (15.4) |
| tachyon-keyring: *tachyon.gpg is missing or empty* | Run `tachyon-repo.sh key` (15.1) with the repository copy in `/build/src/tachyon-node` |
| pacman: *exists in filesystem* during 15.5 | `--overwrite '*'` is missing from the `pacman -U` line |
| `tachyon-repo.sh tools`: *no repo-add* | The image isn't mounted, or 15.2's pacman isn't installed in it |
| pacman: *signature from "…" is unknown trust* | This computer's keyring lacks the Tachyon key: `sudo pacman-key --init && sudo pacman-key --populate tachyon` |
| `tachyon-update check`: *No connection to the update server* | Offline, or the repository isn't uploaded yet (`tachyon-repo.sh online`) |
| *failed to retrieve some files* / *404* | The upload missed files: `tachyon-repo.sh online` names them. Some hosts need `AddType application/octet-stream .db .files .sig .zst` in an `.htaccess` file in the repository folder |
| `tachyon-leave.sh`: *Still in use* with only `gpg-agent` listed | A key helper started by `pacman-key`: `tachyon-leave.sh` stops it itself; if not, `kill` its PID |

> **Checkpoint:** `sudo tachyon-update check` in a test copy reports *up to date* against your server (or `serve`), Tachyon Updates opens from the menu, and `pacman -Dk` is clean. Take snapshot **`K-updates`**.

**[OPENSUSE ROOT]** — snapshot `K-updates`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-K-updates.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-K-updates.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---
## Part 16 — Release Engineering

A release image must work on a computer you've never seen: it grows to fill whatever disk it's written to, creates its own user, its own passwords and keys, and contains nothing from your build. The scripts for this are in the repository: **`rootfs/`** (what goes into the image) and **`build-host/`** (what runs in openSUSE).

### 16.1 First boot: grow the disk, create swap, new identity

**[TACHYON CHROOT]** With the repository copy from 14.2 in `/build/src/tachyon-node`:

```bash
R=/build/src/tachyon-node/rootfs
install -vm755 $R/usr/sbin/tachyon-firstboot $R/usr/sbin/tachyon-setup $R/usr/sbin/tachyon-install /usr/sbin/
install -vm644 $R/usr/lib/systemd/system/tachyon-firstboot.service $R/usr/lib/systemd/system/tachyon-setup.service \
               /usr/lib/systemd/system/
install -vdm700 /etc/polkit-1/rules.d
install -vm644 $R/etc/polkit-1/rules.d/10-tachyon.rules /etc/polkit-1/rules.d/
install -vm644 $R/usr/share/applications/tachyon-install.desktop /usr/share/applications/
systemctl enable tachyon-firstboot.service tachyon-setup.service
systemctl is-enabled tachyon-firstboot tachyon-setup tachyon-db-init tachyon-pacman-keyring
```

The last line prints `enabled` four times. At each installation's first boot, before the login screen, these run in order:

| Service | What it does |
|---|---|
| `tachyon-firstboot` | Grows the root partition and file system to fill the disk; creates a swap file sized to the computer's memory (4–8 GiB); creates new SSH host keys |
| `tachyon-db-init` (14.3) | Creates this computer's database password and the encryption key for saved API keys |
| `tachyon-pacman-keyring` (15.5) | Creates this computer's package-signing keyring with the Tachyon key |
| `tachyon-setup` (16.2) | The setup screens: the first user account, computer name and time zone |

### 16.2 First boot: create the user

The release image contains **no user accounts**. `tachyon-setup` shows a short series of text-mode screens (`whiptail`, from newt, Stage D) on the first screen: a **welcome** describing Tachyon Node, **good to know** (the transmitting licence, hardware limits, updates, AI keys), then the user name, full name, password (typed twice, at least 8 characters), computer name and a **time zone menu**, and a summary to confirm or change.

The new user joins **`wheel`** (administrator: sudo, Tachyon Updates, the MariaDB console), **`dialout`** (serial and USB radio interfaces, CAT control), **`audio`**, **`video`** and **`plugdev`** (SDR dongles, 9.8). The root account is locked in the release (16.4), as in Ubuntu and many other distributions.

`10-tachyon.rules` makes `wheel` the administrators for graphical permission prompts (polkit), so they type their own password instead of root's, and lets the person at the computer save Wi-Fi networks without a prompt.

> **Pro tip:** Preview the screens any time without changing anything: `sudo TACHYON_SETUP_DRYRUN=1 tachyon-setup` in a terminal.

### 16.3 The installer: from USB drive to internal disk

Users can run Tachyon Node straight from the USB drive, or install it to an internal disk with **Tachyon Node → Install Tachyon Node to This Computer** (`sudo tachyon-install`). It lists the disks (never the one it's running from), asks for the target, requires typing `ERASE`, partitions the disk like the image (EFI, BIOS boot, root), copies the running system, writes a new `fstab` and `grub.cfg` with the new disk's IDs, installs GRUB for UEFI and BIOS, and resets the first-boot marker so the new disk grows its file system and makes its own swap and SSH keys. The user account, settings, logbook and downloaded models come along.

> **Warning:** Test the installer in a VM with a second empty virtual disk before every release (16.6). It erases the disk it's given; the `ERASE` prompt is the only safeguard.

### 16.4 Release cleanup (on a copy of the image)

`tachyon-release-clean.sh` **copies** the build image to `/root/release/tachyon-node-0.1.img` and cleans the copy. Your build image is never changed, so you keep building in it afterwards. What it does, in order:

1. **Checks** that the build image is closed (no chroot, not attached, no MariaDB or QEMU using it) and that there's room. It offers to delete old release files for this version.
2. **Copies** the image and opens the copy's root file system at `/mnt/rel`, connected one-way (`--make-rslave`) so closing it can't affect openSUSE. It checks that `pacman.conf` names the Tachyon repositories and that the mirror list has an `https://` server (not the `serve` test line from 15.6).
3. **Databases:** empties every table in `tachyon` (test contacts, conversations, settings and saved keys), **keeps** the exoplanet catalog (public data, so the app works offline from the first start), gives the `tachyon` database user a random password nobody knows, and removes `/etc/tachyon/db.php`, `secret.key`, downloaded AI models and the Oracle's state.
4. **Package manager:** removes the build's pacman keyring, download cache and update status. Each computer makes its own keyring at first boot.
5. **General cleanup:** removes the `builder` account and its sudo rule, `/build`, root's files, command histories and temporary files, SSH host keys and first-boot markers; empties `/etc/machine-id` (left **empty**, not `uninitialized`, which would reset every service to systemd's presets and switch off Tachyon's own); removes broken service links; locks root's password; refreshes the font, MIME, settings, icon, menu and library caches; and sets `VERSION="0.1"` and `PRETTY_NAME="Tachyon Node 0.1"` in `/etc/os-release` (and `lsb-release`). It prints a check list.
6. **Trims and closes** the copy. If anything fails, it undoes the mounts and says so; run it again and it starts from a fresh copy.

**[OPENSUSE ROOT]** Close the build image first: stop any test VM (`poweroff`), `exit` every chroot window, then:

```bash
bash /root/tachyon-leave.sh
install -vm755 /build/src/tachyon-node/build-host/tachyon-release-clean.sh \
               /build/src/tachyon-node/build-host/tachyon-release-pack.sh /root/
/root/tachyon-release-clean.sh
```

**What you should see:** the steps 1/4 to 4/4, then a check list: *builder account: removed*, *first-boot marks: 0 left*, *database settings: removed*, *encryption key: removed*, *AI models: 0*, *root password: locked*, *machine ID: empty*, *version: PRETTY_NAME="Tachyon Node 0.1"*, *pacman keyring: removed*, and `enabled` for the four first-boot units. Then *Done … cleaned and closed*.

To look inside the release copy by hand, open it as a **[RELEASE COPY CHROOT]** window: `TACHYON_IMG=/root/release/tachyon-node-0.1.img bash /root/tachyon-enter.sh`, and close it with the same `TACHYON_IMG=` in front of `tachyon-leave.sh`. Don't build in it.

> **Side note:** For a later version, set it in front of both scripts: `TACHYON_VERSION=0.2 /root/tachyon-release-clean.sh`.

### 16.5 Shrink, compress and convert

`tachyon-release-pack.sh` turns the cleaned copy into the downloads. It checks and shrinks the root file system to its minimum, makes partition 3 that size plus 2 GiB, cuts the image file off after it, and rewrites the partition table at the new size, keeping every disk and partition ID (the backup GPT moves to the new end). It checks the shrunk file system again, then makes the downloads and checksums and copies them to **`H:\TachyonNode\release`**, verifying each copy.

**[OPENSUSE ROOT]**

```bash
zypper --non-interactive install util-linux e2fsprogs xz qemu-tools
/root/tachyon-release-pack.sh
```

- **Step 1** prints `e2fsck` passes and `resize2fs`, then the new partition list with three partitions.
- **Step 2** prints **Healthy**.
- **Step 3**, `xz`, is the long one: often 30–90 minutes, with progress shown. If it runs short of memory, it retries with fewer threads by itself.
- At the end, each copied file is checked (`…: OK`) and listed.

| Download | For |
|---|---|
| `tachyon-node-0.1.img.xz` | **USB stick or internal disk.** Write it with Rufus (DD mode) or balenaEtcher on Windows, or `xz -dc tachyon-node-0.1.img.xz \| sudo dd of=/dev/sdX bs=4M status=progress` on Linux. Boots with UEFI and BIOS |
| `tachyon-node-0.1.vhdx` | Hyper-V (Generation 2, Secure Boot off) |
| `tachyon-node-0.1.qcow2` | QEMU/KVM, Proxmox, virt-manager |
| `SHA256SUMS-0.1` | Checksums for all three |

The files are made inside WSL's disk (fast), then copied to drive H:, where Rufus, Hyper-V and your upload tools can reach them. Once testing passes, delete the large copies in `/root/release` to free space.

### 16.6 Release test matrix

| Test | Expected |
|---|---|
| QEMU, UEFI, from the release `.qcow2` (overlay below) | Setup screens, then the login screen; disk grown; swap active |
| QEMU, BIOS (same image, no OVMF) | Same |
| Real Intel PC from USB | Wi-Fi, sound and graphics work; an RTL-SDR dongle appears in SDR++ |
| Real AMD PC from USB | Same |
| A USB sound card interface or a radio's USB port | Shows up in fldigi's audio and rig settings; `ls /dev/ttyUSB* /dev/ttyACM*` lists the CAT port |
| `tachyon-install` to a second disk | The installed system boots without the USB drive |
| Space Weather, Exoplanets, AI Oracle (Llama 3.2 1B) | Data within 15 minutes online; a local answer |
| `sudo tachyon-update check` | *up to date* against the published repository |
| `systemctl --failed` | Shows nothing |

**VM tests without touching the release file.** An **overlay** is a small file on top of the release `.qcow2` that leaves it unchanged and acts as a 64 GB disk, so first boot has room to grow. The backing file needs its full path. **[OPENSUSE ROOT]**

```bash
qemu-img create -f qcow2 -b /root/release/tachyon-node-0.1.qcow2 -F qcow2 /root/rel-uefi.qcow2 64G
cp /usr/share/qemu/ovmf-x86_64-4m-vars.bin /root/rel-vars.bin
qemu-system-x86_64 -enable-kvm -cpu host -m 8G -smp 4 \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/qemu/ovmf-x86_64-4m-code.bin \
  -drive if=pflash,format=raw,file=/root/rel-vars.bin \
  -drive file=/root/rel-uefi.qcow2,format=qcow2,if=virtio \
  -nic user,model=virtio-net-pci,hostfwd=tcp::2223-:22 \
  -vga virtio -display none -vnc 0.0.0.0:1 -serial mon:stdio
```

Connect with your VNC viewer to `<WSL IP>:5901`, as in 1.4. For the BIOS test, use a second overlay and leave out both `pflash` lines. For the installer test, add an empty disk (`qemu-img create -f qcow2 /root/rel-target.qcow2 64G` and a second `-drive` line), install to `/dev/vdb`, then boot that disk alone. Delete the overlays afterwards (`rm /root/rel-*.qcow2 /root/rel-vars.bin`).

> **Warning:** **Testing on a real Windows PC from USB.** Write the `.img.xz` with Rufus (DD mode), turn Secure Boot off and pick the stick in the boot menu. **Before** changing Secure Boot, run `manage-bde -status C:` in an administrator PowerShell: if BitLocker is on, save the recovery key (`manage-bde -protectors -get C:`), because Windows asks for it after the change. In Rufus and diskpart, check the disk number: drives **G:** (IPRPS) and **H:** (Tachyon) are SSDs in the same PC. Turn Secure Boot back on afterwards.

### 16.7 Source code and licences

Tachyon Node is GPL-2.0-only, and it ships GPL programs (the kernel, GCC's libraries, Hamlib, fldigi, Dire Wolf and many more). Anyone who receives the image must be able to get the matching source code. Publish, next to each release:

1. **`tachyon-node-0.1-sources.tar`**: every tarball and patch the build used. **[OPENSUSE ROOT]**

```bash
cd /build
tar -cf /mnt/h/TachyonNode/release/tachyon-node-0.1-sources.tar sources src/*.tar.* src/*.tgz src/*.zip \
    src/SHA256SUMS-upstream 2>/dev/null
tar -tf /mnt/h/TachyonNode/release/tachyon-node-0.1-sources.tar | wc -l
```

2. **The repository at the release's commit** (the guide, `apps/`, `packages/`, `rootfs/`, `build-host/`): tag it `v0.1` on GitHub (16.8). Because the repository is private, either make the tagged source available on the download site as a ZIP, or make the repository public at release.
3. **`NOTICE.md` and `LICENSES/`** from the repository, included in the source archive and linked from the download page. The Science Workbench's `science-requirements.txt` (13) lists its Python packages and versions.

> **Warning:** The GPL requires the source for **as long as you distribute** the image (or a written offer valid for three years). Keep each release's source archive online as long as its image is.

### 16.8 Publishing: GitHub and a download site

1. **Tag the release on GitHub:** in the repository, **Releases → Draft a new release**, tag `v0.1` on `main`, with release notes (what's in it, the hardware notes from 16.2, the transmitting-licence reminder, known issues). Attach `SHA256SUMS-0.1`. The images are too large for GitHub release attachments (2 GB limit per file); link to the download site.
2. **Upload** `tachyon-node-0.1.img.xz`, `.vhdx`, `.qcow2`, `SHA256SUMS-0.1` and the source archive to your download site, next to (not inside) the package repository folder from 15.6.
3. **Check:** download each file once and compare with `sha256sum -c SHA256SUMS-0.1`.

---

## Part 17 — Release Checkpoint: Tachyon Node 0.1

Before announcing the release, everything below must be true:

- [ ] The build image passed every checkpoint from Part 3 to Part 15, and snapshot **`K-updates`** exists.
- [ ] `tachyon-release-clean.sh` printed a clean check list, and `tachyon-release-pack.sh` printed **Healthy** and verified copies.
- [ ] The 16.6 test matrix passed in QEMU (UEFI and BIOS) and on at least one real PC from USB.
- [ ] The package repository is online: `tachyon-repo.sh online` ends with **Online repository matches**, and a released computer's `sudo tachyon-update check` reports *up to date*.
- [ ] The signing key's private part is backed up offline (15.1), and is in neither the image nor Git.
- [ ] The source archive and licences are published next to the images (16.7).
- [ ] The repository is tagged `v0.1`, and the project files and repository copies of this guide match.

> **Checkpoint:** Take snapshot **`RELEASE-0.1`** of the build image, and keep the release `.img` until the next release is out. Back up `/root/snapshots/tachyon-RELEASE-0.1.img`, `/root/tachyon-repo/` and the key backup to a second drive.

**[OPENSUSE ROOT]** — snapshot `RELEASE-0.1`. First stop any test VM (`poweroff`) and `exit` every chroot window:

```bash
pgrep -a qemu-system || echo "No QEMU running"
bash /root/tachyon-leave.sh
df -h / && du -h /root/tachyon-system.img
mkdir -p /root/snapshots
cp -v --sparse=always /root/tachyon-system.img /root/snapshots/tachyon-RELEASE-0.1.img && echo "SNAPSHOT COMPLETE"
ls -l /root/snapshots/tachyon-RELEASE-0.1.img     # must show 85899345920 bytes
```

Then re-enter the TACHYON CHROOT and BUILDER windows (0.5). Details and restoring: 0.4.

---

## Part 18 — After the Release: Updates and Point Releases

Everything after 0.1 reaches users through **Tachyon Updates**. The build image stays your workshop: change it, build a package, publish it.

| Change | How it ships |
|---|---|
| A Tachyon app fix or feature | Edit `apps/`, raise `pkgver` in `packages/tachyon-apps/PKGBUILD`, build, `tachyon-repo.sh add tachyon-apps …`, `check`, test with `serve`, `stage`, upload, `online` (15.6) |
| A security fix in a system package (cURL, OpenSSL, Firefox…) | A PKGBUILD from the BLFS commands (`packages/README.md`, rule 2), published in `tachyon-core`. The first update **adopts** the release's files (15, side note) |
| A new third-party program | A PKGBUILD in `packages/extra/`, published in `tachyon-extra` (15.7) |
| SWPC, NASA or Radio Browser change their data | Fix `apps/` and ship a `tachyon-apps` update (14.4) |
| A point release (0.1.1) | Raise `pkgver` in `tachyon-base` and add the packages it requires to its `depends=()`; "Install all updates" brings everything in. Make new images only for a minor release (0.2) |

> **Warning:** Never publish a library with a new major version (`libfoo.so.3` → `.so.4`) without rebuilding and publishing everything that uses it at the same time (`packages/README.md`, rule 5). Test the whole set with `serve` and a released test copy before uploading.

---

## Part 19 — Planned for Later Releases

| Item | Why it isn't in 0.1 | Plan |
|---|---|---|
| **WSJT-X** (FT8, FT4, WSPR) | WSJT-X 3.0 still needs Qt 5; Tachyon Node ships Qt 6 only (13, side note). JS8Call covers keyboard-to-keyboard FT8-style messaging meanwhile | When WSJT-X moves to Qt 6, package it for `tachyon-extra`; otherwise package Qt 5's needed modules as a separate `tachyon-extra` dependency |
| **GNU Radio** | Large (Boost, Qt, Python bindings, many blocks) and needed mainly by developers | `tachyon-extra` package, with gr-osmosdr for SDR hardware |
| **GPU acceleration for the AI Oracle** | Vulkan needs the `glslc` shader compiler that BLFS 13.1's llama.cpp build expects as a separate tool; CUDA can't be redistributed | A `llama.cpp-vulkan` package in `tachyon-extra` |
| **A graphical Tachyon Updates window** | 0.1 uses a terminal menu | Port IPRPS OS's Updates window (same licence and owner) |
| **Per-user Tachyon apps** | The apps and saved keys are machine-wide (14.1) | Sign-in through PAM, one database schema per user |
| **A live ISO** (try before installing) | The USB image already runs without installing | A read-only live system, as IPRPS OS's ISO |
| **More ham tools**: QLog or CQRLOG (logging with QRZ/LoTW upload), FreeDV (digital voice), Gqrx | Time; each pulls in more libraries (Qt 6 Network extras, codec2) | `tachyon-extra` packages |

---

## Appendix A — Resuming After a Break

The build lives in an image file, so a WSL restart or a closed window loses nothing. To pick up where you left off:

**[WINDOWS POWERSHELL]**

```bash
wsl -d openSUSE-Leap-16.1
```

**[OPENSUSE ROOT]** (`sudo -i` first):

```bash
losetup -j /root/tachyon-system.img       # attached already? Then tachyon-enter.sh just opens a second window
bash /root/tachyon-enter.sh
```

That's the **TACHYON CHROOT** window. For **BUILDER**, open a second openSUSE window and run `bash /root/tachyon-enter.sh`, then `su - builder` (0.5). Check which snapshot you last took (`ls -lt /root/snapshots | head -3`) and continue with the part after it.

> **Pro tip:** If the build machine also runs the IPRPS build, use `wsl --terminate openSUSE-Leap-16.1`, never `wsl --shutdown`, which stops both builds (0.2).

---

## Appendix B — Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| A BLFS `configure` can't find a library that's installed | `PKG_CONFIG_PATH` is missing `/opt/qt6/lib/pkgconfig` or `/usr/lib/pkgconfig`: log out of BUILDER and back in so `/etc/profile.d/*.sh` are read (2.1) |
| CMake can't find Qt 6 | Add `-D CMAKE_PREFIX_PATH=/opt/qt6` (Part 12 checkpoint) |
| `sudo` asks for a password in BUILDER during Stage B | `/etc/sudoers.d/90-builder-build-only` is missing (Part 3) |
| The test VM shows a black screen after GRUB | Use the **Safe graphics** menu entry (`nomodeset`), and watch the serial console in the QEMU window (`console=ttyS0`) |
| No sound in the VM | QEMU's default has no sound card: add `-audiodev pa,id=snd0 -device intel-hda -device hda-duplex,audiodev=snd0`, or test sound on real hardware |
| An RTL-SDR dongle says *usb_claim_interface error -6* | The kernel's DVB driver took it: check `/etc/modprobe.d/blacklist-rtl-sdr.conf` (9.8) and unplug and replug |
| fldigi or flrig can't open `/dev/ttyUSB0` | The user isn't in `dialout`: `sudo usermod -aG dialout $USER`, then log out and in |
| A Tachyon app shows *The Tachyon apps only answer this computer* | It was opened by IP address or host name: use `http://localhost/tachyon/…` (14.1) |
| A Tachyon app shows a database error | `tachyon-db-init` hasn't run: `sudo systemctl start tachyon-db-init`, then `journalctl -u tachyon-db-init` |
| AI Oracle: *the local engine is not running* | No model chosen, or still loading: `systemctl status tachyon-oracle-llm`, `journalctl -u tachyon-oracle-llm -n 30` (too little memory shows here) |
| AI Oracle cloud provider: *HTTP 401* | Wrong or expired API key: save it again |
| `tachyon-leave.sh`: *Still in use* | A chroot window is still open (type `exit` there), or a QEMU test VM is using the image |
| openSUSE's root fills up | Old snapshots: `ls -lh /root/snapshots`, delete the oldest you no longer need (0.4) |

---

## Appendix C — Useful Commands

| Task | Command |
|---|---|
| Who owns a file (after Part 15) | `pacman -Qo /path/to/file` |
| Check for and install updates | `sudo tachyon-update check`, `sudo tachyon-update upgrade` |
| See the Tachyon services and timers | `systemctl list-units 'tachyon-*' --all`, `systemctl list-timers 'tachyon-*'` |
| Open the database console | `sudo mariadb tachyon` |
| Back up the logbook | Station Log → **Export ADIF**, or `sudo mariadb-dump tachyon qsos stations > log-backup.sql` |
| Fetch space weather now | `sudo -u apache tachyon-spacewx-fetch` |
| Refresh the exoplanet catalog now | `sudo systemctl start tachyon-exoplanets-sync` |
| List or switch local AI models | `tachyon-oracle-model list`, `sudo -u apache tachyon-oracle-model use FILE.gguf` |
| Test Hamlib with a radio | `rigctl -m <model> -r /dev/ttyUSB0 f` (models: `rigctl -l`) |
| Test an RTL-SDR dongle | `rtl_test -t` |
| See USB devices as they're plugged in | `udevadm monitor --udev --subsystem-match=usb` |
| Kernel messages | `sudo dmesg -w` |
| Failed services | `systemctl --failed` |
| Boot time by service | `systemd-analyze blame \| head` |

---

## Appendix D — Kernel Options Needed by BLFS Packages

```bash
cd ~/src/linux-7.1.8
for s in \
  ASYMMETRIC_KEY_TYPE ASYMMETRIC_PUBLIC_KEY_SUBTYPE AUDIT BIG_KEYS BLK_DEV BLK_DEV_DM \
  BLK_DEV_RAM BONDING BT BT_BNEP BT_BNEP_MC_FILTER BT_BNEP_PROTO_FILTER \
  BT_BREDR BT_HIDP BT_RFCOMM BT_RFCOMM_TTY CRYPTO CRYPTO_AES \
  CRYPTO_CCM CRYPTO_CMAC CRYPTO_RSA CRYPTO_SHA1 CRYPTO_SHA256 CRYPTO_TWOFISH \
  CRYPTO_USER CRYPTO_USER_API_AEAD CRYPTO_USER_API_HASH CRYPTO_USER_API_SKCIPHER CRYPTO_XTS CUSE \
  DM_CACHE DM_CRYPT DM_DELAY DM_MIRROR DM_SNAPSHOT DM_THIN_PROVISIONING \
  DM_ZERO DRM DRM_AMDGPU_CIK DRM_AMDGPU_SI DRM_AMD_DC DRM_SIMPLEDRM \
  DRM_VGEM DRM_XE_DISPLAY DRM_XE_FORCE_PROBE DUMMY EVENTFD FUSE_FS \
  HID HID_SUPPORT HID_WACOM INET INPUT INPUT_EVDEV \
  INPUT_MISC INPUT_UINPUT IPV6 IPV6_GRE IPV6_MULTIPLE_TABLES IPV6_SIT \
  IPVLAN IP_NF_IPTABLES IP_NF_NAT KEYS KEY_DH_OPERATIONS MACVLAN \
  MACVTAP MAGIC_SYSRQ MD MPTCP MPTCP_IPV6 NAMESPACES \
  NET NETDEVICES NETFILTER NETFILTER_ADVANCED NETFILTER_XTABLES NETFILTER_XTABLES_LEGACY \
  NETFILTER_XT_TARGET_LOG NET_CORE NET_IPGRE NET_IPGRE_DEMUX NET_IPIP NET_SCHED \
  NET_SCH_FQ_CODEL NET_SCH_INGRESS NET_SCH_SFQ NET_SCH_TBF NET_TEAM NET_VRF \
  NF_CONNTRACK POSIX_MQUEUE RFKILL SCSI_DEBUG SCSI_LOWLEVEL SECONDARY_TRUSTED_KEYRING \
  SND SOUND SYSFB_SIMPLEFB SYSTEM_BLACKLIST_KEYRING SYSTEM_TRUSTED_KEYRING TIMERFD \
  UDMABUF USB USB_HID USB_PCI USB_SUPPORT USER_NS \
  VETH VFAT_FS VLAN_8021Q VXLAN X509_CERTIFICATE_PARSER \
  ; do
  grep -qE "^CONFIG_${s}=(y|m)" .config || echo "not enabled: $s"
done
```

This table lists every kernel option that the 20 packages in Stages A–H ask for, extracted from the BLFS 13.1 source. Part 4's configuration already enables them; it's here for checking a custom kernel.

| Option | Needed by |
|---|---|
| `ASYMMETRIC_KEY_TYPE` | keyutils-1.6.3 |
| `ASYMMETRIC_PUBLIC_KEY_SUBTYPE` | keyutils-1.6.3 |
| `AUDIT` | Linux-PAM-1.7.2 |
| `BIG_KEYS` | keyutils-1.6.3 |
| `BLK_DEV` | LVM2-2.03.42 |
| `BLK_DEV_DM` | cryptsetup-2.8.7, LVM2-2.03.42 |
| `BLK_DEV_RAM` | LVM2-2.03.42 |
| `BONDING` | NetworkManager-1.58.1 |
| `BT` | BlueZ-5.87 |
| `BT_BNEP` | BlueZ-5.87 |
| `BT_BNEP_MC_FILTER` | BlueZ-5.87 |
| `BT_BNEP_PROTO_FILTER` | BlueZ-5.87 |
| `BT_BREDR` | BlueZ-5.87 |
| `BT_HIDP` | BlueZ-5.87 |
| `BT_RFCOMM` | BlueZ-5.87 |
| `BT_RFCOMM_TTY` | BlueZ-5.87 |
| `CRYPTO` | BlueZ-5.87, cryptsetup-2.8.7, keyutils-1.6.3 |
| `CRYPTO_AES` | BlueZ-5.87, cryptsetup-2.8.7 |
| `CRYPTO_CCM` | BlueZ-5.87 |
| `CRYPTO_CMAC` | BlueZ-5.87 |
| `CRYPTO_RSA` | keyutils-1.6.3 |
| `CRYPTO_SHA1` | keyutils-1.6.3 |
| `CRYPTO_SHA256` | cryptsetup-2.8.7 |
| `CRYPTO_TWOFISH` | cryptsetup-2.8.7 |
| `CRYPTO_USER` | BlueZ-5.87 |
| `CRYPTO_USER_API_AEAD` | BlueZ-5.87 |
| `CRYPTO_USER_API_HASH` | BlueZ-5.87 |
| `CRYPTO_USER_API_SKCIPHER` | BlueZ-5.87, cryptsetup-2.8.7 |
| `CRYPTO_XTS` | cryptsetup-2.8.7 |
| `CUSE` | Fuse-3.18.2 |
| `DM_CACHE` | LVM2-2.03.42 |
| `DM_CRYPT` | cryptsetup-2.8.7, LVM2-2.03.42 |
| `DM_DELAY` | LVM2-2.03.42 |
| `DM_MIRROR` | LVM2-2.03.42 |
| `DM_SNAPSHOT` | LVM2-2.03.42 |
| `DM_THIN_PROVISIONING` | LVM2-2.03.42 |
| `DM_ZERO` | LVM2-2.03.42 |
| `DRM` | Mesa-26.1.7, Xorg-Server-21.1.24 |
| `DRM_AMDGPU_CIK` | Mesa-26.1.7 |
| `DRM_AMDGPU_SI` | Mesa-26.1.7 |
| `DRM_AMD_DC` | Mesa-26.1.7 |
| `DRM_SIMPLEDRM` | Xorg-Server-21.1.24 |
| `DRM_VGEM` | Mesa-26.1.7 |
| `DRM_XE_DISPLAY` | Mesa-26.1.7 |
| `DRM_XE_FORCE_PROBE` | Mesa-26.1.7 |
| `DUMMY` | NetworkManager-1.58.1 |
| `EVENTFD` | BlueZ-5.87 |
| `FUSE_FS` | Fuse-3.18.2 |
| `HID` | Xorg Input Drivers |
| `HID_SUPPORT` | Xorg Input Drivers |
| `HID_WACOM` | Xorg Input Drivers |
| `INET` | NetworkManager-1.58.1 |
| `INPUT` | Xorg Input Drivers |
| `INPUT_EVDEV` | Xorg Input Drivers |
| `INPUT_MISC` | Xorg Input Drivers |
| `INPUT_UINPUT` | Xorg Input Drivers |
| `IPV6` | NetworkManager-1.58.1 |
| `IPV6_GRE` | NetworkManager-1.58.1 |
| `IPV6_MULTIPLE_TABLES` | NetworkManager-1.58.1 |
| `IPV6_SIT` | NetworkManager-1.58.1 |
| `IPVLAN` | NetworkManager-1.58.1 |
| `IP_NF_IPTABLES` | iptables-1.8.13 |
| `IP_NF_NAT` | iptables-1.8.13 |
| `KEYS` | keyutils-1.6.3 |
| `KEY_DH_OPERATIONS` | keyutils-1.6.3 |
| `MACVLAN` | NetworkManager-1.58.1 |
| `MACVTAP` | NetworkManager-1.58.1 |
| `MAGIC_SYSRQ` | LVM2-2.03.42 |
| `MD` | cryptsetup-2.8.7, LVM2-2.03.42 |
| `MPTCP` | NetworkManager-1.58.1 |
| `MPTCP_IPV6` | NetworkManager-1.58.1 |
| `NAMESPACES` | Bubblewrap-0.11.2, Polkit-127, UPower-1.91.3 |
| `NET` | NetworkManager-1.58.1, BlueZ-5.87, iptables-1.8.13 |
| `NETDEVICES` | NetworkManager-1.58.1 |
| `NETFILTER` | iptables-1.8.13 |
| `NETFILTER_ADVANCED` | iptables-1.8.13 |
| `NETFILTER_XTABLES` | iptables-1.8.13 |
| `NETFILTER_XTABLES_LEGACY` | iptables-1.8.13 |
| `NETFILTER_XT_TARGET_LOG` | iptables-1.8.13 |
| `NET_CORE` | NetworkManager-1.58.1 |
| `NET_IPGRE` | NetworkManager-1.58.1 |
| `NET_IPGRE_DEMUX` | NetworkManager-1.58.1 |
| `NET_IPIP` | NetworkManager-1.58.1 |
| `NET_SCHED` | NetworkManager-1.58.1 |
| `NET_SCH_FQ_CODEL` | NetworkManager-1.58.1 |
| `NET_SCH_INGRESS` | NetworkManager-1.58.1 |
| `NET_SCH_SFQ` | NetworkManager-1.58.1 |
| `NET_SCH_TBF` | NetworkManager-1.58.1 |
| `NET_TEAM` | NetworkManager-1.58.1 |
| `NET_VRF` | NetworkManager-1.58.1 |
| `NF_CONNTRACK` | iptables-1.8.13 |
| `POSIX_MQUEUE` | lsof-4.99.7 |
| `RFKILL` | BlueZ-5.87 |
| `SCSI_DEBUG` | parted-3.7 |
| `SCSI_LOWLEVEL` | parted-3.7 |
| `SECONDARY_TRUSTED_KEYRING` | keyutils-1.6.3 |
| `SND` | alsa-lib-1.2.16.1 |
| `SOUND` | alsa-lib-1.2.16.1 |
| `SYSFB_SIMPLEFB` | Xorg-Server-21.1.24 |
| `SYSTEM_BLACKLIST_KEYRING` | keyutils-1.6.3 |
| `SYSTEM_TRUSTED_KEYRING` | keyutils-1.6.3 |
| `TIMERFD` | BlueZ-5.87 |
| `UDMABUF` | GTK-4.22.4 |
| `USB` | libusb-1.0.30, Xorg Input Drivers |
| `USB_HID` | Xorg Input Drivers |
| `USB_PCI` | libusb-1.0.30 |
| `USB_SUPPORT` | libusb-1.0.30, Xorg Input Drivers |
| `USER_NS` | Bubblewrap-0.11.2, Polkit-127, UPower-1.91.3 |
| `VETH` | NetworkManager-1.58.1 |
| `VFAT_FS` | dosfstools-4.2 |
| `VLAN_8021Q` | NetworkManager-1.58.1 |
| `VXLAN` | NetworkManager-1.58.1 |
| `X509_CERTIFICATE_PARSER` | keyutils-1.6.3 |

---

## Appendix E — Package Lists by Stage

328 BLFS packages in Stages A–H, plus 18 upstream programs in Part 13 and the Tachyon apps and packages from Parts 14–15.

### Stage A: Foundations: downloads, security, admin tools and sudo (49)

libtasn1-4.21.0, p11-kit-0.26.5, make-ca-1.16.1, libunistring-1.4.2, libidn2-2.3.8, libpsl-0.23.3, Wget-1.25.0, Linux-PAM-1.7.2, Sudo-1.9.17p2, icu-78.3, libxml2-2.15.3, nghttp2-1.70.0, cURL-8.21.0, libarchive-3.8.9, libuv-1.52.1, CMake-4.4.2, libssh2-1.11.1, LLVM-22.1.8, Rustc-1.97.1, Git-2.55.0, OpenSSH-10.5p1, cpio-2.15, Which-2.25 and Alternatives, Nano-9.2, Zip-3.0, dosfstools-4.2, libaio-0.3.113, LVM2-2.03.42, parted-3.7, efivar-39, Popt-1.19, efibootmgr-18, pciutils-3.15.0, libusb-1.0.30, usbutils-019, rsync-3.5.0, libtirpc-1.3.7, lsof-4.99.7, duktape-2.7.0, docutils-0.23, libxslt-1.1.45, GLib-2.88.3, Polkit-127, docbook-xml-4.5, CrackLib-2.10.3, docbook-xsl-nons-1.79.2, hwdata-0.410, libpwquality-1.4.5, shared-mime-info-2.5.1.

### Stage B: Graphics stack (X11 + Mesa) (46)

Mako-1.4.1, Cython-3.2.9, libyaml-0.2.5, PyYAML-6.0.3, Cbindgen-0.29.4, SPIRV-Headers-1.4.357.0, SPIRV-Tools-1.4.357.0, glslang-16.5.0, libpng-1.6.58, FreeType-2.14.3, Fontconfig-2.18.3, util-macros-1.20.2, xorgproto-2025.1, libXau-1.0.12, libXdmcp-1.1.5, xcb-proto-1.17.0, libxcb-1.17.0, Xorg Libraries, Libdrm-2.4.134, rust-bindgen-0.72.1, SPIRV-LLVM-Translator-22.1.5, Vulkan-Headers-1.4.357.0, Wayland-1.26.0, Vulkan-Loader-1.4.357.0, Wayland-Protocols-1.49, Mesa-26.1.7, libepoxy-1.5.10, libxcvt-0.1.3, Pixman-0.46.4, xbitmaps-1.1.4, xcb-util-0.4.1, Xorg Applications, xcursor-themes-1.0.7, Xorg Fonts, Xorg-Server-21.1.24, XKeyboardConfig-2.48, mtdev-1.1.7, Xorg Input Drivers, xinit-1.4.4, Graphite2-1.3.14, harfBuzz-14.3.1, libva-2.24.1, luit-20250912, twm-1.0.13.1, xclock-1.2.1, xterm-411.

### Stage C: Audio (ALSA + PipeWire) and sound libraries for radio software (36)

alsa-lib-1.2.16.1, alsa-utils-1.2.16, alsa-plugins-1.2.12, Cairo-1.18.4, FriBidi-1.0.16, Pango-1.58.2, Graphviz-15.1.1, Vala-0.56.19, libical-4.0.5, BlueZ-5.87, CDParanoia-III-10.2, gstreamer-1.28.6, ISO Codes-4.20.1, libgudev-238, NASM-3.02, yasm-1.3.0, libjpeg-turbo-3.2.0, libogg-1.3.6, libvorbis-1.3.7, gst-plugins-base-1.28.6, FLAC-1.5.0, Opus-1.6.1, libsndfile-1.2.2, Class::Inspector-1.36, File::ShareDir::Install-0.14, File::ShareDir-1.118, XML::Parser-2.59, Speex-1.2.1, PulseAudio-17.0, SBC-2.2, GLU-9.0.3, v4l-utils-1.32.0, Pipewire-1.6.8, Lua-5.4.8, Wireplumber-0.5.15, libsamplerate-0.2.2.

### Stage D: Networking: wired, wireless and Bluetooth (12)

iptables-1.8.13, libndp-1.9, slang-2.3.3, newt-0.52.25, NSPR-4.40, NSS-3.126, PyCairo-1.29.1, PyGObject-3.56.3, NetworkManager-1.58.1, libnl-3.12.0, wpa_supplicant-2.12, iw-6.17.

### Stage E: The Tachyon Desktop (Xfce + LightDM) (139)

at-spi2-core-2.60.6, Little CMS-2.19.1, libaom-3.14.1, libde265-1.1.1, x265-4.2, libheif-1.23.1, brotli-1.2.0, giflib-6.1.3, highway-1.4.0, libjxl-0.12.0, cargo-c-0.10.24, librsvg-2.62.3, libseccomp-2.6.1, glycin-2.1.5, gdk-pixbuf-2.44.7, libxkbcommon-1.13.2, GTK-3.24.52, startup-notification-0.12, libxfce4util-4.20.1, Xfconf-4.20.0, libxfce4ui-4.20.2, Exo-4.20.0, lxml-6.1.1, itstool-2.0.7, Pathspec-1.1.1, vcs_versioning-2.2.4, Setuptools_scm-10.1.2, Pluggy-1.6.0, Poetry-core-2.4.1, Tomlkit-0.15.1, Trove-Classifiers-2026.6.1.19, Hatchling-1.32.0, Pygments-2.20.0, GTK-Doc-1.36.1, Intltool-0.51.0, libgpg-error-1.61, libgcrypt-1.12.2, libxklavier-5.4, lightdm-1.33.1, desktop-file-utils-0.28, libwnck-43.3, libdisplay-info-0.4.0, xfce4-dev-tools-4.20.0, libxfce4windowing-4.20.7, json-c-0.19, AccountsService-26.27.3, polkit-gnome-0.105, XScreenSaver-6.15, xfce4-session-4.20.4, Garcon-4.20.0, xfce4-panel-4.20.8, libnotify-0.8.8, thunar-4.20.9, thunar-volman-4.20.0, tumbler-4.20.2, xfce4-appfinder-4.20.0, UPower-1.91.3, xfce4-power-manager-4.20.1, libcanberra-0.30, xfce4-settings-4.20.5, Xfdesktop-4.20.2, Xfwm4-4.20.0, fast_float-8.2.10, fmt-12.2.0, Nettle-4.0, GnuTLS-3.8.13, glslc from shaderc-2026.3, Graphene-1.10.8, libdvdread-7.1.1, libdvdnav-7.0.0, SoundTouch-2.4.1, SVT-AV1-4.2.0, gst-plugins-bad-1.28.6, GTK-4.22.4, simdutf-9.0.0, VTE-0.84.1, xfce4-terminal-1.2.0, Aspell-0.60.8.2, enchant-2.8.19, gspell-1.14.4, gtksourceview4-4.8.4, mousepad-0.7.0, libexif-0.6.26, ristretto-0.14.0, xfce4-notifyd-0.9.7, keybinder-3.0-0.3.2, xfce4-pulseaudio-plugin-0.5.1, xarchiver-0.5.4.27, libassuan-3.0.2, libksba-1.8.0, npth-1.8, lmdb-1.0.1, Cyrus SASL-2.1.28, OpenLDAP-2.7.0, pinentry-1.3.3, GnuPG-2.5.21, libsecret-0.21.7, Gcr-4.4.0.1, libcdio-2.1.0, gsettings-desktop-schemas-50.1, glib-networking-2.80.1, libsoup-3.6.6, cryptsetup-2.8.7, keyutils-1.6.3, libatasmart-0.19, libbytesize-2.12, libnvme-1.16.2, libblockdev-3.5.0, UDisks-2.11.2, Gvfs-1.60.2, Lynx-2.9.3, xmlto-0.0.29, xdg-utils-1.2.1, Xdg-user-dirs-0.20, adwaita-icon-theme-50.0, gnome-themes-extra-3.28, TTF and OTF fonts, libmbim-1.34.0, libqmi-1.38.0, ModemManager-1.24.2, Gcr-3.41.2, libnma-1.10.6, network-manager-applet-1.34.0, Bubblewrap-0.11.2, Fuse-3.18.2, hicolor-icon-theme-0.18, XML::Simple-2.25, icon-naming-utils-0.8.90, gnome-icon-theme-3.12.0, gnome-keyring-50.0, LAME-3.100, libvpx-1.16.0, mpg123-1.33.7, gst-plugins-good-1.28.6, json-glib-1.10.8, lxde-icon-theme-0.5.1, sound-theme-freedesktop-0.8, xdg-desktop-portal-1.22.1, xdg-desktop-portal-gtk-1.15.3.

### Stage F: Web server and database (6)

Apr-1.7.6, Apr-Util-1.6.5, Apache-2.4.68, PHP-8.5.9, libevent-2.1.13, MariaDB-12.3.3.

### Stage G: Everyday apps: browser, documents, media (28)

dav1d-1.5.4, SDL3-3.4.14, sdl2-compat-2.32.70, tiff-4.7.2, libwebp-1.6.0, c-ares-1.34.8, Node.js-24.19.0, Firefox-153.2.0esr, libhandy-1.8.3, OpenJPEG-2.5.4, boost-1.92.0, Double-conversion-3.4.0, libass-0.17.5, x264-20250815, FFmpeg-9.0.1, XCB Utilities, Qt-6.11.2, Poppler-26.08.0, Evince-48.4, dbus-glib-0.114, utfcpp-4.1.1, Taglib-2.3.1, Parole-4.20.0, Glad-2.0.8, libplacebo-7.360.1, luajit-20260213, Uchardet-0.0.8, mpv-0.41.0.

### Stage H: Libraries for the radio, SDR and science apps (12)

fftw-3.3.11, FLTK-1.3.11, gsl-2.8, Pyproject-Metadata-0.12.1, Meson_python-0.20.0, NumPy-2.5.2, Charset-normalizer-3.4.7, Idna-3.18, Hatch_vcs-0.5.0, Urllib3-2.7.0, Requests-2.34.2, Patchelf-0.19.1.

