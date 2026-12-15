# Tachyon Node — Distribution Guidebook, Part 1: The LFS Base

## A Clear, Step-by-Step Companion to LFS 13.1-systemd (openSUSE on WSL2 Edition)

This guidebook is the first part of building **Tachyon Node**, a new Linux distribution. It walks you through the official **Linux From Scratch 13.1-systemd** book (published September 1, 2026) from start to finish. It uses plain language, gives every command in the order you run it, and adds side notes and pro tips along the way. The build host is **openSUSE Leap 16.1 running in WSL2** on the same 32 GB Windows PC that builds IPRPS OS. The IPRPS build lives on drive **`G:`**; Tachyon Node gets its own **external SSD**, drive **`H:`**, and the two builds stay out of each other's way. The guide assumes a reader with basic Linux command-line skills.

> **Side note:** *What "SUSE as the base" means here.* openSUSE is Tachyon Node's **workshop**: it supplies the compiler, tools and disk space used to build the new system, and its package manager (`zypper`) is how you prepare that workshop. The finished Tachyon Node system is compiled from source and contains **none** of openSUSE's binary packages, so it isn't binary-compatible with SUSE and can't use SUSE's RPM repositories. What Tachyon Node can carry over from SUSE is its *ideas*: RPM packaging, a SUSE-style layout and conventions, and later perhaps snapshots on Btrfs. Phase 11 notes where those choices come in.

**Scope of this part.** This guidebook covers **LFS only**: a minimal, bootable Tachyon Node base with a text login. The desktop, applications and release engineering come from **Beyond Linux From Scratch (BLFS)** in **Part 2**, which is a placeholder for now (see Phase 12).

> **Side note:** Every command in this guide was extracted directly from the official LFS 13.1-systemd book source, so versions, patches and options match the book exactly. The explanations, notes and tips are written for this guide. When this guide and the book ever disagree, **the book wins**. Keep it open in a browser tab: https://www.linuxfromscratch.org/lfs/downloads/stable-systemd/LFS-BOOK-13.1-NOCHUNKS.html

---

## How to Use This Guide

### What you will end up with

A small, fully working Linux system that you compiled yourself from source code. It has its own kernel, C library, compiler, shell, the systemd init system and the GRUB boot loader, and it boots on its own and gives you a login prompt. It includes everything needed to compile more software, so it can grow into a full distribution (Phase 11 covers that).

### What you need

| Item | Minimum | Recommended |
|---|---|---|
| CPU | 64-bit x86 (x86_64) with virtualization turned on (WSL2 needs it) | 4 or more cores |
| RAM | 8 GB | This PC: **32 GB**, shared with the IPRPS build through WSL (Phase 0.4) |
| Windows | Windows 10 (22H2) or Windows 11, with WSL2 | Windows 11 with the current WSL (`wsl --update`) |
| External SSD (`H:`) | 100 GB free, formatted NTFS. It holds openSUSE, the 80 GB Tachyon Node disk image and its backups. Separate from the IPRPS SSD (`G:`) | USB 3 SSD, 256 GB or more. This build: a 500 GB SSD |
| USB drive for the first real boot | 128 GB, because the 80 GB image must fit (the drive will be erased) | USB 3 flash drive or a second USB SSD, 128 GB or more |
| Host OS | openSUSE Leap 16.1 in WSL2, fully updated | Same |
| Internet | Needed to download about 630 MB of source code | Same |
| Time | Several evenings | Plan on 1–3 days of total build time, depending on hardware and how many test suites you run |

> **Pro tip:** `H:` is the drive letter this guide uses for the external SSD. If Windows gives it a different letter, use yours everywhere this guide writes `H:` (and `/mnt/h`).

### How to read the callouts

> **Side note:** Background information. Helpful to understand, but you can skim it.

> **Pro tip:** A shortcut, a best practice, or advice that saves time or trouble.

> **Warning:** Read this carefully. Ignoring it can break the build or your host system.

> **Checkpoint:** A test you must pass before moving on.

### Command conventions

- Type commands **exactly** as shown. Copying and pasting whole blocks is fine.
- Text in angle brackets, like `<xxx>`, is a **placeholder**. Replace the entire thing, brackets included, with your own value. For example, `/dev/<xxx>` becomes `/dev/loopXp3`.
- A backslash (`\`) at the end of a line means "the command continues on the next line." Nothing may follow the backslash, not even a space.
- `cat > file << "EOF"` ... `EOF` creates a file containing the lines in between.
- The **prompt** tells you *who* you are and *where* you are. Always check it before running a command:

| Prompt looks like | Who | Where | Used in |
|---|---|---|---|
| `PS C:\Users\you>` | you, in Windows PowerShell | Windows | Phase 0 and Phase 10 |
| `you@<pc>:~>` | your normal openSUSE user | openSUSE in WSL (the host) | general use |
| `<pc>:~ #` | root on openSUSE (`sudo -i`) | host | Phases 1–3, start of Phase 6, Phase 10 |
| `lfs:~$` | the `lfs` build user | host | Phases 4–5 |
| `(lfs chroot) root:/#` | root inside the new system | chroot | Phases 6–9 |

`<pc>` is your Windows computer's name: WSL gives openSUSE the same host name.

### The big picture

LFS builds a new system *next to* your openSUSE system, then gradually cuts the ties to the host until the new system can stand on its own.

| Phase | Book chapter | What happens | Runs as |
|---|---|---|---|
| 0. Windows, WSL and the SSD | — | Move openSUSE onto the SSD, set WSL's memory | you (Windows) |
| 1. Prepare the host | 2 | Check the host, create and attach the Tachyon Node disk image | root (host) |
| 2. Download sources | 3 | Download every package and patch | root (host) |
| 3. Final preparations | 4 | Create a directory layout and the `lfs` user | root, then `lfs` |
| 4. Cross-toolchain | 5 | Build a cross-compiler that targets the new system | `lfs` |
| 5. Temporary tools | 6 | Use the cross-compiler to build basic tools | `lfs` |
| 6. Enter chroot | 7 | Switch into the new system and build a few more tools | root (chroot) |
| 7. Final system | 8 | Build every package for real, with test suites | root (chroot) |
| 8. Configure | 9 | Networking, clock, console, locale | root (chroot) |
| 9. Make it bootable | 10 | fstab, the Linux kernel, GRUB | root (chroot) |
| 10. First boot | 11 | Detach the image, test it in a VM, write it to USB and boot it | root (host), you (Windows) |
| 11. Make it Tachyon Node | beyond the book | Identity, packaging and distribution plans | you |
| 12. BLFS (Part 2) | BLFS book | Placeholder: desktop, apps and release engineering | later |

> **Side note:** *Why so many stages?* Your host's compiler and libraries would "leak" into anything built with them. LFS first builds a **cross-compiler**, a compiler that makes programs for a "different" machine (the new system, identified as `x86_64-lfs-linux-gnu`). Tools built with it can't accidentally depend on the host. Then **chroot** ("change root") makes a folder look like `/` to the programs running inside it, so the final system is built using only its own tools.

### How a WSL build works

WSL2 (Windows Subsystem for Linux) runs a real Linux kernel in a lightweight virtual machine, so compilers, `chroot` and loop devices all behave normally, and LFS builds fine. A few things work differently from building on a Linux PC:

| On a Linux PC | In WSL2 (this guide) |
|---|---|
| LFS gets its own partition on a real disk | LFS lives in a **disk-image file** (`/root/tachyon-node.img`) that acts like a whole disk, attached as a loop device (`/dev/loopX`) |
| The LFS disk sits next to the host's own disk | openSUSE itself, and the image inside it, lives on the **external SSD** (`H:`) |
| You reboot into LFS | WSL **can't boot** LFS. You test the image in a small VM, then write it to a **USB drive** and boot that on real hardware |
| The disk stays attached | The image is **detached on every WSL restart** and must be reattached (Appendix A) |

openSUSE already matches what LFS expects in most places:

| Host default | LFS needs | openSUSE Leap 16.1 in WSL |
|---|---|---|
| `/bin/sh` | Bash | Already Bash. Nothing to fix |
| `awk` | GNU awk (gawk) | Already gawk. Nothing to fix |
| `yacc` | Bison | Usually provided by the `bison` package; Phase 1.2 has a fix if not |
| Becoming root | a root login shell, with `/usr/sbin` in `PATH` | Always use `sudo -i` (Phase 1.1) |
| Root filesystem | Any; LFS goes on its own disk | WSL's own ext4 virtual disk, on the SSD after Phase 0.2. Tachyon Node gets a **separate image file** inside it |
| Memory | Enough for GCC | Plenty on this 32 GB PC. It's shared with the IPRPS build (Phases 0.4 and 1.8) |

> **Side note:** openSUSE's stability doesn't carry over into Tachyon Node. In an LFS build, openSUSE is only the workshop; the finished system contains none of its packages.

> **Warning:** **Freeze the host during the build.** Don't run a release upgrade of openSUSE, and don't update WSL itself (`wsl --update`), between Phase 4 and Phase 10. Security updates with `zypper patch` are fine. A big host upgrade can change the compiler halfway through the cross-toolchain and leave you with a mismatched build.

### Two builds on one PC: Tachyon Node next to IPRPS OS

Both builds run on this PC, in separate WSL distributions on separate SSDs. Most things are naturally separate; a few are shared, and those are the ones to watch:

| | IPRPS OS | Tachyon Node |
|---|---|---|
| WSL distribution | Debian | openSUSE Leap 16.1 |
| SSD and its folder | `G:\WSL\Debian` | `H:\WSL\openSUSE-Leap-16.1` |
| Seen from Linux | `/mnt/g` (only from Debian) | `/mnt/h` (only from openSUSE) |
| Disk image | `/root/iprps-system.img` in Debian | `/root/tachyon-node.img` in openSUSE |
| Test VM screen (VNC) | `localhost:5900` | `<WSL address>:5901`, address from `hostname -I` (Phase 10.4) |

**Separate:** each distribution has its own files, its own `/root`, its own `/mnt/lfs` and its own chroot. Building Tachyon Node in openSUSE can't touch the IPRPS files in Debian, and the other way round.

**Shared, so take care:**

- **Memory, CPU cores and `.wslconfig`.** All distributions run in one WSL virtual machine (Phases 0.4 and 1.8).
- **`wsl --shutdown` stops both builds.** To restart only openSUSE, use `wsl --terminate <distro>` instead.
- **Loop devices.** The kernel's loop devices are shared, so if the IPRPS image is attached, it may already be `/dev/loop0`, and Tachyon Node gets the next free one. This guide writes Tachyon Node's loop device as **`/dev/loopX`**; use the number from Phase 1.4. Never pick a loop device by guessing.
- **Window names.** Name the Windows Terminal tabs clearly, for example `IPRPS (Debian)`, `TACHYON HOST` and `TACHYON CHROOT`, so a command never lands in the other build's window.

### Windows Terminal, tmux and the two windows

- **Use Windows Terminal** (from the Microsoft Store if it isn't installed). It gives openSUSE its own tabs and handles colors and `tmux` properly.
- **Always work inside `tmux`.** If the terminal window closes, the build keeps running inside WSL. Start with `tmux new -s tachyon`; after reopening openSUSE, run `tmux attach -t tachyon`.
- **Keep the host and chroot clearly apart.** Use two tabs or tmux windows named `TACHYON HOST` and `TACHYON CHROOT` (in tmux, `Ctrl+B` then `,` renames a window), and color the chroot prompt (Phase 6.3). Most serious LFS mistakes come from typing a command into the wrong window.
- **Some steps need you at the target PC:** changing firmware settings (Secure Boot, boot order), choosing the USB drive in the boot menu, and watching the first boot of Tachyon Node.

---

## Phase 0 — Prepare Windows, WSL and the External SSD

### 0.1 Check WSL2 and openSUSE

openSUSE Leap 16.1 is already installed in WSL. In **PowerShell**, update WSL and check what's there:

```powershell
wsl --update
wsl --version
wsl -l -v
```

`wsl -l -v` lists your distributions. Note the exact **NAME** of openSUSE (for example `openSUSE-Leap-16.1`); this guide writes it as `<distro>`. The `VERSION` column must say **2**. If it says 1, convert it with `wsl --set-version <distro> 2`.

> **Side note:** WSL2 needs the CPU's virtualization feature. If WSL refuses to start with a virtualization error, turn on **Intel VT-x** or **AMD-V / SVM** in the PC's firmware (UEFI/BIOS) setup.

### 0.2 Give the SSD the letter H: and move openSUSE onto it

**1. Prepare the SSD in Windows.** Plug the SSD into a USB 3 port directly on the PC. Open **Disk Management** (press `Win+X`, then *Disk Management*).

- A brand-new SSD may ask to be initialized: choose **GPT**. Then right-click the unallocated space, choose **New Simple Volume**, format it **NTFS**, give it a label such as `TACHYON`, and assign drive letter **H**.
- If the SSD already has a volume, right-click it, choose **Change Drive Letter and Paths**, then **Change**, and pick **H**.

> **Warning:** Formatting erases the SSD. Check in Disk Management that you're working on the external SSD (by its size and its USB or *Removable* label), not on the PC's own disk.

Windows remembers the letter for this SSD, so it comes back as `H:` each time you plug it in.

**2. Check where openSUSE lives now.** In **PowerShell**, this lists every WSL distribution and the folder that holds its virtual disk:

```powershell
Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss | ForEach-Object { Get-ItemProperty $_.PSPath } | Select-Object DistributionName, BasePath
```

- If openSUSE's `BasePath` already starts with `H:\WSL\` (sometimes shown as `\\?\H:\WSL\`), it's on the SSD: skip step 3.
- If it points anywhere else (drive C:, or a card or drive you used before), move it in step 3. If that old drive is no longer plugged in, plug it back in first: WSL can't move a distribution whose disk it can't reach.

Debian (the IPRPS build) should show a `G:\` path. Leave it alone.

**3. Move openSUSE onto the SSD.** In **PowerShell**:

```powershell
mkdir H:\WSL
wsl --terminate <distro>
wsl --manage <distro> --move H:\WSL\openSUSE-Leap-16.1
wsl -l -v
```

`--move` relocates openSUSE's virtual disk (`ext4.vhdx`) to the SSD. From then on, **everything inside openSUSE lives on the SSD**: your home folder, `/root`, and the Tachyon Node disk image you'll create in Phase 1. This keeps drive C: free, puts the whole build in one place, and keeps it apart from the IPRPS build on `G:`.

> **Side note:** `wsl --manage ... --move` needs a current WSL (the `wsl --update` in 0.1 takes care of that). On an older WSL the same result takes three steps: `wsl --export <distro> H:\WSL\opensuse.tar`, then `wsl --unregister <distro>`, then `wsl --import <distro> H:\WSL\openSUSE-Leap-16.1 H:\WSL\opensuse.tar`. Be careful: `--unregister` deletes the original, so check that the `.tar` file was written completely first.

> **Warning:** **The SSD must stay plugged in whenever WSL is running.** Before unplugging it, close openSUSE and run `wsl --terminate <distro>` in PowerShell (this leaves the IPRPS build running), then use *Safely Remove Hardware*. Pulling it out while openSUSE runs can corrupt openSUSE's disk and the Tachyon Node image.

### 0.3 Keep Windows paths out of Linux

By default, WSL adds Windows folders, with spaces in their names, to Linux's `PATH`. That can confuse build scripts. In openSUSE:

```bash
sudo tee -a /etc/wsl.conf << "EOF"

[interop]
appendWindowsPath=false
EOF
```

If openSUSE opens as **root** after the move in 0.2 instead of as your own user, also set your default user. Replace `<yourname>` with your openSUSE user name:

```bash
sudo tee -a /etc/wsl.conf << "EOF"

[user]
default=<yourname>
EOF
```

Then, in **PowerShell**, restart openSUSE so the settings take effect, and reopen it. This doesn't touch the IPRPS build:

```powershell
wsl --terminate <distro>
```

> **Side note:** openSUSE's WSL image doesn't run systemd by default. Leave it that way: the LFS build doesn't need it.

### 0.4 Check WSL's memory settings (shared with the IPRPS build)

All WSL distributions on a PC run inside **one** shared Linux virtual machine. So Debian (the IPRPS build on `G:`) and openSUSE (Tachyon Node on `H:`) share the same memory, the same swap and the same `.wslconfig` file. Settings you make for one build apply to both.

Open `C:\Users\<you>\.wslconfig` in Notepad (replace `<you>` with your Windows user name). If the IPRPS setup already created it, look at what's there. On this 32 GB PC, these values let both builds run at the same time and still leave 8 GB for Windows:

```text
[wsl2]
memory=24GB
swap=8GB
```

- If the file already has `memory=` of **16GB or more**, leave it as it is. One build at a time fits comfortably in 16 GB.
- If the IPRPS setup has a `swapFile=` line, leave it where it is. Don't move WSL's swap file to `H:` for this build: it belongs to both.

A `.wslconfig` change only takes effect after `wsl --shutdown`, which stops **every** distribution, the IPRPS build included. So make the change at a moment when nothing is building in Debian. Then reopen openSUSE and check:

```bash
free -h       # Mem total about 23 GiB (with memory=24GB), Swap total 8.0 GiB
```

> **Side note:** Without a `memory=` line, WSL takes half the PC's memory, 16 GB here. That's also enough for this build alone.

### 0.5 Rules for building in WSL

- **Never build under `/mnt/c` or `/mnt/h`** (your Windows drives, as seen from Linux), and never write to `/mnt/g`: that's the IPRPS drive. Access from WSL to Windows drives is very slow and doesn't support Linux permissions. Everything in this guide lives **inside openSUSE** (`/root`, `/mnt/lfs`), which after Phase 0.2 is on the SSD anyway. `/mnt/h` is only for copying finished files to Windows.
- **Always work inside `tmux`** (installed in Phase 1). Closing the terminal window doesn't stop a build running in tmux.
- **Pause Windows Update** for the length of the build (*Settings > Windows Update > Pause updates*). An automatic restart stops WSL and everything running in it, tmux included.
- **Don't run `wsl --shutdown` while either build is running.** It stops all of WSL instantly, the IPRPS build included. Use `wsl --terminate <distro>` to restart only openSUSE.
- **After any WSL restart, reattach the Tachyon Node image** before doing anything else (Appendix A).
- **Keep the SSD plugged in** (0.2), ideally always in the same port.

### 0.6 How you'll test Tachyon Node (after Phase 10)

WSL can't boot Tachyon Node itself, so testing happens in two steps after the build:

1. **A small virtual machine inside WSL** (QEMU, Phase 10.4). You look at its screen with a VNC viewer on Windows. It uses about 4 GB of memory.
2. **Real hardware** (Phases 10.5–10.6): write the image to a USB drive with **Rufus** (DD mode) or **balenaEtcher** and boot a PC from it.

Download Rufus or balenaEtcher and a VNC viewer (for example TigerVNC Viewer or RealVNC Viewer) now if you like. All are free.

---

## Phase 1 — Prepare the Host (Book Chapter 2)

### 1.1 Update the host and install the build requirements

Open openSUSE (a Windows Terminal tab) and become root with a **login** shell:

```bash
sudo -i
```

> **Warning:** Use `sudo -i`, not plain `sudo` or `sudo su`. `sudo -i` gives a root **login** shell with root's full `PATH`, including `/usr/sbin`. Without it, commands such as `mkfs`, `sfdisk` and `groupadd` fail with "command not found." Depending on how your openSUSE image set up sudo, it asks for **your** password or for **root's**. If neither works, open a root shell from PowerShell with `wsl -d <distro> -u root` and set root's password with `passwd`.

> **Side note:** A root **login** shell reads root's startup files (`/etc/profile`, then `/root/.bash_profile` or `/root/.profile`). That matters later when you store the `LFS` variable.

Update the system and install everything LFS expects on the host. The `devel_basis` pattern brings in GCC, Make, the C library headers and the usual build tools; the second command adds the rest by name:

```bash
zypper refresh
zypper update
zypper install -t pattern devel_basis
zypper install gcc gcc-c++ make bison flex gawk m4 texinfo perl python3 \
               patch xz gzip bzip2 tar wget diffutils findutils grep sed \
               coreutils binutils e2fsprogs dosfstools util-linux tmux
```

> **Warning:** If any one name in a `zypper install` command can't be found, zypper prints "No provider of '...' found" and **installs nothing at all** from that command. Read the end of its output. If you see that message, run the command again without that name, and check the rest with the command below.

Check that the main build tools are now installed. Every name must print a path:

```bash
which gcc g++ make ld bison m4 patch tar gzip texi2any
which mkfs.ext4 mkfs.fat sfdisk losetup
```

If one is missing, install its package by itself (for example `zypper install gcc-c++` for `g++`, `binutils` for `ld`, `texinfo` for `texi2any`), and check again. The second line checks the disk tools that Phase 1.4 needs: if `mkfs.ext4` or `mkfs.fat` is missing, run `zypper install e2fsprogs dosfstools` (the WSL image of openSUSE doesn't include them).

> **Side note:** The WSL image of openSUSE is smaller than a desktop install, so `zypper` installs more here than you might expect. `util-linux` provides `sfdisk` and `losetup` for the disk image, `dosfstools` formats its EFI System Partition, and `tmux` is optional but strongly recommended on a build that runs for days.

> **Pro tip:** Run long builds inside `tmux` (`tmux new -s tachyon`). If your terminal window closes, the build keeps running. Reattach with `tmux attach -t tachyon`.

> **Pro tip:** Before starting LFS, save openSUSE's own fstab: `cp -v /etc/fstab /root/fstab.opensuse-original`. If an LFS command is ever typed into the wrong window, Appendix D uses this copy to put things right.

### 1.2 Run the host version check

If you already ran the OS check, run it once more after the package step above, because installing or updating packages can change the result. Save this script and run it as your normal user or as root:

{{cmd:ch-partitioning-hostreqs:0}}

> **Checkpoint:** Every line must say `OK`. Pay special attention to these results:
> - `sh is Bash`, `awk is GNU`, and `yacc is Bison` must all say **OK**. On openSUSE the first two pass without changes.
> - `g++ works` must say **OK**. If it fails, `gcc-c++` isn't installed.
> - `makeinfo` must be found. If the check says it's missing, run `zypper install makeinfo` (newer openSUSE releases ship it in its own package, split from `texinfo`).
> - The `nproc` line tells you how many CPU cores the build can use. Phase 1.8 explains how many to use while the IPRPS build is also running.

**If `yacc is NOT Bison`** (or `yacc` isn't found at all), first check what's there:

```bash
command -v yacc; ls -l "$(command -v yacc)" 2>/dev/null
```

If no `yacc` exists, create a small wrapper that runs Bison in yacc mode:

```bash
cat > /usr/bin/yacc << "EOF"
#!/bin/sh
exec /usr/bin/bison -y "$@"
EOF
chmod 755 /usr/bin/yacc
```

**If `sh is NOT Bash` or `awk is NOT GNU`** (unusual on openSUSE, but possible on a customized system), point them back:

```bash
ln -sfv bash /usr/bin/sh
ls -l /usr/bin/awk /etc/alternatives/awk 2>/dev/null   # should lead to gawk
```

If `awk` leads somewhere other than gawk, run `update-alternatives --config awk` and pick gawk. Run `bash version-check.sh` again after any fix. Every line should now say `OK`.

> **Side note:** **Compiler versions.** LFS 13.1 was tested with GCC up to 16.2.0 and Binutils up to 2.47, and needs at least GCC 5.4. openSUSE Leap 16.1 ships an older GCC that is well above the minimum. If `gcc --version | head -1` ever shows a version **newer** than the tested maximum, the build usually still works, but mention it when asking for help.

### 1.3 Understand "building in stages" (read before you start)

You don't have to build LFS in one sitting, but some setup has to be **redone every time you come back** (after a reboot or a new terminal). In WSL there is one extra rule that comes first: **after every WSL restart, reattach the Tachyon Node image and mount it** before anything else. Then memorize these three rules. **Appendix A** also has a copy-and-paste "resume" checklist.

1. **Phases 1–3:** As root, the `LFS` variable must be set (`echo $LFS` must print `/mnt/lfs`).
2. **Phases 4–5:** `/mnt/lfs` must be mounted, and you must be the **`lfs`** user (`su - lfs`). Never build these phases as root.
3. **Phases 6–9:** `/mnt/lfs` must be mounted, the **virtual filesystems** (`/dev`, `/proc`, `/sys`, `/run`) must be mounted, and you must re-enter the chroot.

### 1.4 Create the Tachyon Node disk image

Instead of a partition on a real disk, Tachyon Node gets an **80 GB disk-image file**, `/root/tachyon-node.img`, with its own partition table. Linux attaches it as a **loop device** (`/dev/loopX`, see below), which behaves exactly like a whole disk, and at the end of the build you write the image to a USB drive. The file only uses real space on the SSD as it fills up.

**Recommended layout** (GPT partition table):

| # | Size | Type | Purpose | Needed for |
|---|---|---|---|---|
| 1 | 512 MiB | EFI System | The EFI System Partition (ESP), formatted FAT32 | UEFI boot |
| 2 | 1 MiB | BIOS boot | Space for GRUB, *not formatted* | BIOS boot on GPT |
| 3 | the rest (about 75.5 GiB) | Linux filesystem | The LFS root (`/`), formatted ext4 | Always |
| 4 | 4 GiB | Linux swap | Swap for Tachyon Node once it boots | Recommended |

> **Side note:** Keeping *both* partitions 1 and 2 costs almost nothing and lets the disk boot on either UEFI or BIOS machines. That's handy if you plan to hand this disk image to other people.

> **Side note:** The image size is set by the **USB drive** you'll boot from, not by the SSD: the image is written to that drive in Phase 10, so it must be smaller than it. This guide uses **80 GB**: plenty for LFS, with room for Part 2 (BLFS, with a desktop), and it fits a USB drive of 128 GB or more. Don't use a 64 GB drive. For a 64 GB drive, make the image with `--image-size 40GiB` instead. Either way, Appendix E shows how to grow the system to fill the USB drive after it boots.

**Option A — the Tachyon Node disk script (recommended).** `partition-lfs-disk.sh` (in the project's `tachyon-node/scripts` folder) does Phases 1.4, 1.5 and 1.7 in one go: it creates the image, attaches it, creates the layout above, formats the partitions, mounts the root partition on `/mnt/lfs` and saves the partition IDs to `/root/tachyon-disk-ids.txt`. It shows the plan first and does nothing until you type the image's path back to confirm. It refuses to work on a Windows drive, on WSL's own virtual disks, and on loop devices attached from another distribution, such as the IPRPS image.

Copy the script from Windows into openSUSE. If you saved it as `H:\TachyonNode\partition-lfs-disk.sh`:

```bash
cp -v /mnt/h/TachyonNode/partition-lfs-disk.sh /root/
```

> **Warning:** **Starting over with a new image?** The script never overwrites an existing image. If you made one before (for example an earlier 40 GB `tachyon-node.img`), unmount it, detach it and delete it first. These commands erase that image and everything in it:
> ```bash
> umount -v /mnt/lfs 2>/dev/null
> losetup -j /root/tachyon-node.img     # lists the loop device(s) still using the image
> losetup -d /dev/loopX                  # once for each loop device listed
> rm -v /root/tachyon-node.img
> ```
> Don't detach a loop device that `losetup -j` didn't list for this file: it may belong to the IPRPS build.

Look at the plan without changing anything, then run it for real:

```bash
bash /root/partition-lfs-disk.sh --image /root/tachyon-node.img --dry-run
bash /root/partition-lfs-disk.sh --image /root/tachyon-node.img
```

At the end it prints your partition names and IDs. **Note the loop device it used**, for example `/dev/loop1`: this guide writes it as `/dev/loopX`, and its partitions as `loopXp1` to `loopXp4`. It doesn't turn the swap partition on: inside WSL, WSL's own swap is used, and the partition is for Tachyon Node once it boots. Then continue with **1.6**; steps 1.5 and 1.7 are already done (but read them, so you know what happened).

> **Side note:** `bash /root/partition-lfs-disk.sh --help` lists the options. `--image-size` changes the image size (80GiB by default).

**Option B — by hand.** These are the same steps the script runs. Create the image and attach it. `-P` makes Linux see its partitions:

```bash
truncate -s 80G /root/tachyon-node.img
losetup -fP --show /root/tachyon-node.img
```

The second command prints the loop device it used, for example `/dev/loop1` (`loop0` is often taken by the IPRPS image). Use that number everywhere this guide writes `loopX`. Then create the layout. It's a brand-new file, so there's nothing to wipe first:

```bash
sfdisk /dev/loopX << "EOF"
label: gpt
size=512MiB, type=U, name="EFI"
size=1MiB,   type=21686148-6449-6E6F-744E-656564454649, name="BIOS boot"
size=77308MiB, type=L, name="lfs"
size=4GiB,   type=S, name="swap"
EOF
lsblk /dev/loopX
```

In `sfdisk`, `U` means EFI System, `L` means Linux filesystem and `S` means swap. The long code is the GPT type for "BIOS boot." `lsblk` must list `loopXp1` through `loopXp4`. If those partition entries are missing, run `partx -a /dev/loopX` and check again.

From here on, this guide calls the LFS root partition `/dev/<xxx>` (here `loopXp3`), the swap partition `/dev/<yyy>` (`loopXp4`), and the ESP `/dev/<zzz>` (`loopXp1`).

### 1.5 Create the filesystems

*(Option A did this for you.)* Format the LFS root partition as ext4, prepare the swap partition, and format the ESP as FAT32:

```bash
mkfs -v -t ext4 /dev/loopXp3
mkswap /dev/loopXp4
mkfs.fat -F 32 /dev/loopXp1
```

> **Warning:** Do **not** format the BIOS boot partition (`loopXp2`). GRUB writes to it raw.

> **Side note:** Don't turn on the Tachyon Node swap partition inside WSL. WSL manages its own swap. The partition is for the finished system.

### 1.6 Set the `LFS` variable and the umask

`LFS` is the most important variable in the whole build. It holds the directory where the new system lives.

{{cmd:ch-partitioning-aboutlfs:0}}

{{cmd:ch-partitioning-aboutlfs:1}}

Check both values:

```bash
echo $LFS     # must print: /mnt/lfs
umask         # must print: 0022
```

Make both settings permanent for root so a new root login shell always has them. First see which startup file root already has:

```bash
ls -la /root/.bash_profile /root/.profile 2>/dev/null
```

Bash reads only the **first** of `~/.bash_profile` and `~/.profile` that exists. If `/root/.bash_profile` exists, add the lines there; otherwise use `/root/.profile` (a fresh openSUSE install normally has neither, and `/root/.profile` is then created):

```bash
F=/root/.profile; [ -e /root/.bash_profile ] && F=/root/.bash_profile
cat >> $F << "EOF"
export LFS=/mnt/lfs
umask 022
EOF
```

> **Checkpoint:** Open a **new** root login shell (`exit`, then `sudo -i` again) and run `echo $LFS`. It must print `/mnt/lfs`. If it's empty, the lines went into a file Bash isn't reading; check with `ls -la /root`.

> **Warning:** Many commands use `$LFS` in paths such as `$LFS/usr`. If `LFS` is ever **empty**, those paths become `/usr`, and you'll overwrite **your host system**. Get into the habit of typing `echo $LFS` before any command that installs or deletes something as root.

> **Pro tip:** Put the variable in the prompt so you can't forget it. For example: `export PS1='[\u@\h LFS=$LFS \W]\$ '`.

### 1.7 Mount the LFS partition and save its IDs

*(Option A in 1.4 did this for you; check it with the `findmnt` command below.)*

```bash
mkdir -pv $LFS
mount -v -t ext4 /dev/loopXp3 $LFS
```

Set the owner and permissions of the LFS root directory:

```bash
chown root:root $LFS
chmod 755 $LFS
```

Check that it's mounted, and not with restrictive options:

```bash
findmnt $LFS     # must show /dev/loopXp3; the OPTIONS column must NOT contain nosuid or nodev
```

Save the partition IDs to a file. You'll need them in Phase 9, and this way you never have to type them from the screen (the script already wrote `/root/tachyon-disk-ids.txt`):

```bash
blkid /dev/loopXp1 /dev/loopXp3 /dev/loopXp4 | tee /root/tachyon-disk-ids.txt
```

| Partition | Looks like | Used for |
|---|---|---|
| `loopXp1` | short UUID, e.g. `87E8-3B4A` | the `/boot/efi` line in Tachyon Node's fstab |
| `loopXp3` | long UUID, e.g. `ac1797e4-...` | the root line in fstab, the `grub.cfg` `search` line, and remounting |
| `loopXp3` | `PARTUUID="..."` | the `root=PARTUUID=` part of the kernel line in `grub.cfg` |
| `loopXp4` | long UUID | the swap line in fstab |

> **Pro tip:** **After every WSL restart, use these two commands** to bring the Tachyon Node disk back (Appendix A has the full checklist). Mounting by the root partition's UUID works whatever loop number the image gets this time:
> ```bash
> losetup -fP --show /root/tachyon-node.img
> mount -v UUID=<root-UUID-from-tachyon-disk-ids.txt> /mnt/lfs
> ```

> **Warning:** Don't add the Tachyon Node disk to openSUSE's `/etc/fstab` in WSL. The image isn't attached when WSL starts, so the line would only cause errors.

### 1.8 Choose the job count, and share the PC with the IPRPS build (read before Phase 4)

With 32 GB in the PC and 16–24 GB for WSL, memory isn't a problem for one LFS build. It only needs thought when the IPRPS build (Debian, `G:`) is compiling at the same time, because both share WSL's memory and CPU cores (Phase 0.4). A few C++ compile steps in **GCC** (Phases 4 and 7) can use **1–1.5 GB per compiler process**, and `make -j` runs several of those at once.

**Step 1 — Know your numbers.** As root:

```bash
free -h            # "total" Mem: what WSL got (Phase 0.4)
nproc              # logical CPU cores
swapon --show      # WSL's swap
```

**Step 2 — Pick your job count.** This guide calls your chosen number **`<jobs>`**:

| Situation | `<jobs>` | Why |
|---|---|---|
| Tachyon Node builds on its own | `$(nproc)`, the book's default | Every core works; there is plenty of memory |
| The IPRPS build compiles at the same time | half of `nproc`, for example `8` on a 16-thread CPU | The two builds share the cores and the memory |

Phase 3.5 and Phase 6.3 show where the number goes, and Appendix A's script sets it for every chroot session. Ninja (used by Meson-based packages such as systemd) picks its own job count from the number of cores; Phase 6.3 also sets `NINJAJOBS` when you run both builds at once.

> **Side note:** Running both builds at the same time works, but each one takes longer than it would alone. For the long phases (4, 5 and 7), it's usually faster overall to let one build finish a phase while the other is paused.

**Step 3 — Keep build trees out of `/tmp`.** LFS doesn't build in `/tmp` (sources live in the image, in `$LFS/sources`). Never unpack sources or build anything there. Inside the chroot (Phases 6–9), `/tmp` is an ordinary folder in the image.

> **Checkpoint:** `free -h` shows the memory and swap you expect, and you've written down your `<jobs>` number.

> **Pro tip:** **How to recognize a memory failure.** The build stops with `Killed signal terminated program cc1plus` (or `cc1`), or `make` reports `Error 137`, or simply `Killed`. Confirm with `dmesg | grep -i -E 'out of memory|oom'` (as root, on the host). On this PC that almost only happens when both builds run large compiles at once. The fix is never to change the package's commands: delete the source directory, unpack fresh, and rebuild that package with fewer jobs, for example `make -j4`.

---

## Phase 2 — Download Packages and Patches (Book Chapter 3)

### 2.1 Create the sources directory

As root, with `LFS` set:

{{cmd:ch-materials-introduction:0}}

Make it writable by everyone but "sticky," so users can only delete their own files:

{{cmd:ch-materials-introduction:1}}

### 2.2 Download everything

The LFS project publishes a ready-made download list (`wget-list-systemd`) and a checksum file (`md5sums`) next to the online book. Download both, then download all packages:

```bash
cd $LFS/sources
wget https://www.linuxfromscratch.org/lfs/view/stable-systemd/wget-list-systemd
wget https://www.linuxfromscratch.org/lfs/view/stable-systemd/md5sums
```

{{cmd:ch-materials-introduction:2}}

> **Side note:** The 13.1 lists are also kept permanently at `https://www.linuxfromscratch.org/lfs/downloads/13.1-systemd/` on most mirrors. If a newer LFS release is out when you start, check that path first.

> **Warning:** `stable-systemd` always points to the **newest** stable book. If a newer LFS release comes out while you're building 13.1, the lists at that address change too. Keep the copies you downloaded, and check that `head -5 wget-list-systemd` shows the 13.1 versions (for example `gcc-16.2.0`, `linux-7.1.8`).

> **Pro tip:** If a download fails, just run the same `wget` command again. `--continue` resumes partial files and skips finished ones. If one server is down, the book lists alternative mirrors at https://www.linuxfromscratch.org/lfs/mirrors.html#files. You can also download one complete tarball of every package from a mirror.

### 2.3 Verify the downloads

{{cmd:ch-materials-introduction:3}}

> **Checkpoint:** Every line must end in `OK`. Re-download any file that reports `FAILED`, then check again.

Because you downloaded as root, the files already belong to root. If you ever download as a normal user, fix the ownership:

{{cmd:ch-materials-introduction:4}}

### 2.4 Check the errata and security advisories

Before building, read these two pages and note any changes to specific packages:

- Errata for this release: https://www.linuxfromscratch.org/lfs/errata/13.1-systemd/
- Security advisories: https://www.linuxfromscratch.org/advisories/

> **Side note:** If the errata tells you to use a newer version of a package, download that version into `$LFS/sources` and adjust the file names in the commands for that package.

---

## Phase 3 — Final Preparations (Book Chapter 4)

### 3.1 Create a minimal directory layout

As root, with `LFS` set:

{{cmd:ch-tools-creatingminlayout:0}}

Create the directory that will hold the cross-compiler:

{{cmd:ch-tools-creatingminlayout:1}}

> **Side note:** In LFS (like openSUSE and most current distributions), `/bin`, `/lib` and `/sbin` are just symlinks into `/usr`. This is called a "merged /usr" layout.

> **Warning:** A `/usr/lib64` directory must **never** exist in LFS. If you ever see one, something went wrong.

### 3.2 Add the unprivileged `lfs` user

Building as an ordinary user means a typo can't wreck your host. As root:

{{cmd:ch-preps-addinguser:0}}

Optionally set a password (only needed if you want to log in as `lfs` directly):

{{cmd:ch-preps-addinguser:1}}

Give `lfs` ownership of the LFS directories:

{{cmd:ch-preps-addinguser:2}}

### 3.3 Move openSUSE's global bashrc out of the way

openSUSE ships a large `/etc/bash.bashrc` (it sets aliases, prompts and many variables), which would "pollute" the clean build environment. As root:

{{cmd:ch-preps-settingenviron:2}}

> **Warning:** On openSUSE this file **exists**, so this step is **required**, not optional. Until you put it back, root's prompt on openSUSE looks plain (`-bash-5.3#` or similar) and some aliases such as `ll` are missing. That's expected. You restore it in Phase 6.1 with `mv -v /etc/bash.bashrc.NOUSE /etc/bash.bashrc`.

### 3.4 Switch to the `lfs` user

{{cmd:ch-preps-addinguser:3}}

> **Side note:** The `-` gives `lfs` a clean *login* shell. If the `lfs:~$` prompt doesn't appear right away, type `fg` and press Enter.

### 3.5 Set up the `lfs` user's environment

As `lfs`, create `.bash_profile`. It replaces the login shell with a new shell that has an almost empty environment:

{{cmd:ch-preps-settingenviron:0}}

Create `.bashrc`. This is where the key build variables live:

{{cmd:ch-preps-settingenviron:1}}

> **Side note:** What each setting does:
> - `set +h` turns off command hashing, so the shell immediately finds newly built tools.
> - `LC_ALL=POSIX` keeps tool output in a plain, predictable format.
> - `LFS_TGT=x86_64-lfs-linux-gnu` is the "name" of the new machine that the cross-compiler targets.
> - `PATH=$LFS/tools/bin:...` puts the cross-compiler first, ahead of the host's tools.
> - `CONFIG_SITE` stops the host's own `configure` settings from leaking in.

Set the number of parallel jobs. **The book's version** uses every core:

{{cmd:ch-preps-settingenviron:5}}

**When Tachyon Node builds on its own**, the book's command above is right. **If the IPRPS build will often run at the same time**, use your `<jobs>` number from Phase 1.8 instead, in place of the book's command. For example, for half the cores:

```bash
cat >> ~/.bashrc << "EOF"
export MAKEFLAGS=-j$(( $(nproc) / 2 ))
EOF
```

> **Warning:** Never write `-j` **without** a number (for example `MAKEFLAGS=-j`). That starts unlimited parallel jobs and can freeze the machine.

Load the new environment:

{{cmd:ch-preps-settingenviron:6}}

> **Checkpoint:** Run `echo $LFS $LFS_TGT $MAKEFLAGS` and `whoami`. You should see `/mnt/lfs x86_64-lfs-linux-gnu -j<jobs>` (for example `-j16`) and `lfs`.

### 3.6 About SBUs and test suites

- **SBU (Standard Build Unit):** Build times are given as multiples of how long the first package (Binutils pass 1) takes on your machine. If Binutils takes 3 minutes, a "10 SBU" package takes about 30 minutes. In this guide, times assume 4 cores (except Binutils pass 1). While the IPRPS build runs at the same time, expect yours to be longer.
- **Test suites:** In Phases 4–5 there are **no tests**, because the cross-compiled programs can't run properly on the host yet. In Phase 7, tests are recommended. The GCC, Binutils and Glibc tests are strongly recommended.

> **Pro tip:** If your system has a power-profile tool, set it to performance mode for faster, more consistent builds. For example, `powerprofilesctl set performance` if `power-profiles-daemon` is installed on the host.

---

## Phase 4 — Build the Cross-Toolchain (Book Chapter 5)

### 4.0 The package routine (read this once, then repeat it for every package)

From now on, almost every package follows the same six steps. The package sections below show steps 1, 2 and 6 for you each time. **This is the most important procedure in the book.**

1. Go to the sources directory: `cd $LFS/sources` (in Phases 4–5) or `cd /sources` (inside the chroot, Phases 6–7).
2. Extract the package **as the build user** (`lfs` or chroot root): `tar -xf <package>.tar.xz`
3. Change into the new directory: `cd <package-directory>`
4. Run that package's commands **in order**.
5. Watch the end of each command's output for errors.
6. Go back up and **delete the extracted directory**: `cd $LFS/sources` and `rm -rf <package-directory>`

> **Warning:** Always delete the extracted source directory when you're done, and always start each package from a **fresh** extraction, even for packages you build twice (Binutils, GCC, and others). Reusing an old directory is a very common cause of failures.

> **Warning:** Before starting each package in Phases 4–5, confirm you are the `lfs` user (`whoami`) and that `echo $LFS` prints `/mnt/lfs`. Also make sure `/bin/sh` points to Bash, `awk` to Gawk, and `yacc` to Bison, as checked in Phase 1.

> **Pro tip:** Keep a log of every build so you can look back if something goes wrong. For example: `make 2>&1 | tee ../make.log`. When a parallel build (`-j`) fails, rerun it with `make -j1` to see the real error message at the end.

> **Side note:** *How do I know if something failed?* A successful `make` or `make install` ends without a line containing `Error`, and `echo $?` right after the command prints `0`. `configure` scripts end with messages like `config.status: creating Makefile`. Warnings are normal. Errors are not.

{{pkgs:chapter-cross-tools}}

> **Checkpoint:** The cross-toolchain is done. You now have a compiler in `$LFS/tools` that builds programs for the new system.

---

## Phase 5 — Cross-Compile the Temporary Tools (Book Chapter 6)

These basic utilities are built with the new cross-compiler and installed into `$LFS`. They are temporary; the final versions are built in Phase 7. Stay logged in as **`lfs`**.

> **Side note:** Notice `--host=$LFS_TGT` and `make DESTDIR=$LFS install` in the commands below. The first says "build for the new system." The second says "install into `$LFS`, not into the host."

{{pkgs:chapter-temporary-tools}}

> **Checkpoint:** Phase 5 is done. You can now log out of the `lfs` user (`exit`). You won't need it again.

---

## Phase 6 — Enter the Chroot and Build More Temporary Tools (Book Chapter 7)

### 6.1 Become root again and hand ownership to root

Leave the `lfs` user's shell:

```bash
exit
```

You're now back in your **root** shell on the host. **From this phase on, every command runs as root.** Check that `LFS` is still set:

```bash
echo $LFS    # must print /mnt/lfs
```

Hand the files back to root. In the finished system, the `lfs` user won't exist, so its files shouldn't belong to it:

{{cmd:ch-tools-changingowner:0}}

Restore openSUSE's global bashrc now (the `lfs` user doesn't need the clean environment any more):

```bash
[ -e /etc/bash.bashrc.NOUSE ] && mv -v /etc/bash.bashrc.NOUSE /etc/bash.bashrc
```

### 6.2 Mount the virtual kernel filesystems

Programs inside the chroot need `/dev`, `/proc`, `/sys` and `/run`, just like a running system. Create the mount points:

{{cmd:ch-tools-kernfs:0}}

Bind-mount the host's `/dev` so the chroot can see devices:

{{cmd:ch-tools-kernfs:1}}

Mount the other virtual filesystems:

{{cmd:ch-tools-kernfs:2}}

Handle shared memory (`/dev/shm`):

{{cmd:ch-tools-kernfs:3}}

> **Warning:** These mounts **disappear when you reboot** or unmount them. Every time you come back to Phases 6–9, you have to remount them *before* entering the chroot. See Appendix A.

### 6.3 Enter the chroot

The book's command passes `MAKEFLAGS="-j$(nproc)"` into the chroot, which is right when Tachyon Node builds on its own. **If the IPRPS build is running at the same time**, change both `$(nproc)` values to your `<jobs>` number, for example `MAKEFLAGS="-j8"` and `TESTSUITEFLAGS="-j8"`, and add a line `NINJAJOBS="8"` next to them so Meson/Ninja builds follow the same limit. The book's version:

{{cmd:ch-tools-chroot:0}}

> **Pro tip:** Appendix A has a ready-made `lfs-enter.sh` script with the job settings already filled in (`MAKEFLAGS`, `TESTSUITEFLAGS` and `NINJAJOBS`). Using it from the start saves retyping this command every session.

> **Side note:** `env -i` starts with a completely empty environment and then sets only the variables listed. Your prompt changes to `(lfs chroot) I have no name!:/#` for the moment. The "I have no name!" part is expected, because `/etc/passwd` doesn't exist yet. You'll fix it in step 6.5.

> **Pro tip:** Make the chroot impossible to confuse with the host. Inside the chroot, run `export PS1='\[\e[1;33m\](lfs chroot) \u:\w\$\[\e[0m\] '` for a bold yellow prompt. To keep it after re-entering, add the same line to `/root/.bashrc` inside the chroot (after step 6.5).

> **Checkpoint:** Run `ls /`. You should see the **LFS** directory tree (for example `sources`, `tools`, `usr`), **not** your host's files.

From here until Phase 10, **everything happens inside the chroot**. The `$LFS` variable isn't used here, because the chroot's `/` *is* the LFS partition.

### 6.4 Create the full directory tree

{{cmd:ch-tools-creatingdirs:0}}

{{cmd:ch-tools-creatingdirs:1}}

> **Side note:** `/tmp` and `/var/tmp` get mode `1777` (anyone can write, only owners can delete), and `/root` gets `0750` (private to root). The symlinks point `/var/run` and `/var/lock` to `/run`, which is a temporary filesystem.

### 6.5 Create essential files and users

Create the mounted-filesystems link:

{{cmd:ch-tools-createfiles:0}}

Create a basic `/etc/hosts`:

{{cmd:ch-tools-createfiles:1}}

Create the user list, including the system accounts that systemd needs:

{{cmd:ch-tools-createfiles:2}}

Create the group list:

{{cmd:ch-tools-createfiles:3}}

Add a temporary unprivileged `tester` user. Some test suites refuse to run as root. You'll delete this user at the end of Phase 7.

{{cmd:ch-tools-createfiles:4}}

Start a new shell so the prompt picks up the new user name ("I have no name!" goes away):

{{cmd:ch-tools-createfiles:5}}

Create log files that `login`, `agetty` and `init` expect:

{{cmd:ch-tools-createfiles:6}}

> **Checkpoint:** The prompt should now read `(lfs chroot) root:/#`.

### 6.6 Build the additional temporary tools

Use the same package routine as before, but inside the chroot the sources are at `/sources`.

{{pkgs:chapter-chroot-temporary-tools}}

### 6.7 Clean up and make a backup

Remove documentation and libtool files you don't need:

{{cmd:ch-tools-cleanup:0}}

{{cmd:ch-tools-cleanup:1}}

Remove the cross-toolchain, which is no longer needed:

{{cmd:ch-tools-cleanup:2}}

> **Pro tip:** **Make a backup now.** Everything up to this point takes hours, and Phase 7 changes the system in ways that are hard to undo. A backup lets you start over from here in minutes. (The archive goes in `/root`, which is on your SSD.)

To make a backup, leave the chroot:

{{cmd:ch-tools-cleanup:3}}

On the host, as root, check that `LFS` is set and unmount the virtual filesystems:

{{cmd:ch-tools-cleanup:4}}

Create the backup archive (about 1 GB; make sure you have space in `$HOME`):

{{cmd:ch-tools-cleanup:5}}

> **Side note:** If you ever need to **restore** this backup, run the following as root with `LFS` set. **Double-check `echo $LFS` first**, because `rm -rf ./*` deletes everything in the current directory:
> `cd $LFS && rm -rf ./* && tar -xpf $HOME/lfs-temp-tools-13.1-systemd.tar.xz`

**Before continuing:** remount the virtual filesystems (step 6.2) and re-enter the chroot (step 6.3). Appendix A has a script that does both.

---

## Phase 7 — Build the Final LFS System (Book Chapter 8)

This is the longest phase: about 80 packages, each built "for real" and, where it makes sense, tested. You're inside the chroot as root, and the sources are in `/sources`.

> **Side note:** *Package management.* LFS doesn't include a package manager, so `make install` puts files directly into the system. That's fine for learning. Phase 11 explains how to add package management when you turn LFS into a distribution.

> **Side note:** *Test suites.* Test commands in this phase are labeled. The tests for **Glibc, Binutils, GCC, GMP and MPFR** are the most important. Most other tests are optional, and skipping them saves time. A few failures are often normal. Compare them with the official logs at https://www.linuxfromscratch.org/lfs/build-logs/13.1/ before you worry.

> **Side note:** **The biggest builds.** **GCC** is the longest and most memory-hungry package, followed by **Glibc**, **Binutils** and the **Linux kernel**. If the IPRPS build is compiling at the same time, these are the packages where a shortage shows up. A failure that only says `Killed` or `Error 137` is a memory problem, not a broken package (Phase 1.8).

> **Warning:** Don't use extra compiler optimization flags (`CFLAGS`) for this build. If one package gets miscompiled, the problem can quietly spread to everything built after it.

{{pkgs_range:ch-system-man-pages:ch-system-groff}}

### GRUB-2.14

**What it is:** The GRand Unified Bootloader. It loads the Linux kernel when the computer starts.

*Package:* `grub-2.14.tar.xz` · *Build time:* {{sbu:ch-system-grub}} · *Disk space:* {{disk:ch-system-grub}}

GRUB can be built for **BIOS**, **64-bit UEFI**, and **32-bit UEFI** (rare). Build the ones you need. For a disk you plan to share or distribute, build BIOS **and** 64-bit UEFI.

```bash
cd /sources
tar -xf grub-2.14.tar.xz
cd grub-2.14
```

First, remove any custom compiler flags and apply a small fix for a bug in this GRUB release:

{{cmd:ch-system-grub:0}}

{{cmd:ch-system-grub:1}}

**GRUB for BIOS** (skip if you only boot with UEFI):

{{cmd:ch-system-grub:2}}

{{cmd:ch-system-grub:3}}

{{cmd:ch-system-grub:4}}

**GRUB for 64-bit UEFI** (most modern PCs and VMs with UEFI firmware). If you built the BIOS version above, clean the tree first with `make clean`. Then:

{{cmd:ch-system-grub:6}}

{{cmd:ch-system-grub:7}}

{{cmd:ch-system-grub:8}}

**GRUB for 32-bit UEFI** (very rare; skip unless you know you need it). Run `make clean` first, then:

{{cmd:ch-system-grub:10}}

{{cmd:ch-system-grub:11}}

{{cmd:ch-system-grub:12}}

Clean up:

```bash
cd /sources
rm -rf grub-2.14
```

> **Side note:** The GRUB test suite needs packages that LFS doesn't have, so the book recommends skipping it. Actually *installing* GRUB to the disk happens in Phase 9.

{{pkgs_range:ch-system-gzip:ch-system-e2fsprogs}}

### Stripping Debugging Symbols (Optional)

Most programs and libraries contain debugging symbols that make them several times larger. Removing ("stripping") them saves hundreds of megabytes. The book's command strips everything safely: it keeps separate debug files for a few key libraries and uses a trick for programs that are currently running.

{{cmd:ch-system-stripping:0}}

> **Warning:** This step is optional. If you do it, run the **entire block exactly as written**. Stripping a library while it's in use (for example `libc`) the wrong way can break the system. Lots of "file format not recognized" warnings are normal.

### Cleaning Up

Remove temporary files:

{{cmd:ch-system-cleanup:0}}

Remove libtool archive files:

{{cmd:ch-system-cleanup:1}}

Remove leftovers from the temporary cross-toolchain:

{{cmd:ch-system-cleanup:2}}

Remove the temporary `tester` user:

{{cmd:ch-system-cleanup:3}}

> **Checkpoint:** The full system is now built. **Make another backup or VM snapshot now.**

---

## Phase 8 — Configure the System (Book Chapter 9)

You're still inside the chroot.

### 8.1 Networking

systemd includes its own network manager (`systemd-networkd`) and DNS resolver (`systemd-resolved`). Both are already enabled.

**Recommended for beginners (and VMs): DHCP.** This version uses `Name=en*`, which matches any wired interface with a "predictable" name (`enp0s3`, `ens33`, `eno1`, and so on). That way you don't need to know the exact interface name in advance:

```bash
cat > /etc/systemd/network/10-eth-dhcp.network << "EOF"
[Match]
Name=en*

[Network]
DHCP=ipv4

[DHCPv4]
UseDomains=true
EOF
```

> **Side note:** The book's DHCP example uses a placeholder, `Name=<network-device-name>`. The `en*` wildcard is a standard systemd feature that does the same job for any wired card. After first boot, `ip link` shows the real name.

**Alternative: static IP address.** Use this instead of DHCP if your network needs a fixed address. Replace the placeholders and the example addresses:

{{cmd:ch-config-network:3}}

**DNS:** With `systemd-resolved`, you don't need to create `/etc/resolv.conf`. systemd creates it automatically on first boot.

> **Pro tip:** To download things *from inside the chroot* (for example, BLFS sources later), create a temporary `/etc/resolv.conf` containing `nameserver 1.1.1.1` (or your router's address). **Delete it before first boot**, so `systemd-resolved` can manage the file.

**Hostname:** Give your system a name. Replace `<lfs>` with your choice. This guide uses `tachyon`:

{{cmd:ch-config-network:7}}

**The hosts file.** For DHCP, a simple version is enough. Replace `tachyon` if you chose another hostname:

```bash
cat > /etc/hosts << "EOF"
# Begin /etc/hosts

127.0.0.1 localhost
127.0.1.1 tachyon
::1       localhost ip6-localhost ip6-loopback
ff02::1   ip6-allnodes
ff02::2   ip6-allrouters

# End /etc/hosts
EOF
```

> **Side note:** The book's static-IP version of `/etc/hosts`, if you use a fixed address, puts your real IP and full domain name on the first line:

{{cmd:ch-config-network:10}}

### 8.2 Device management (udev)

No commands are required. systemd's `udevd` detects hardware and creates device files in `/dev` automatically at boot, and it loads kernel modules as needed.

> **Side note:** Network interface names such as `enp0s3` come from udev's "predictable naming." If you prefer the classic `eth0`, add `net.ifnames=0` to the kernel command line in `grub.cfg` (Phase 9) and use `Name=eth0` in the network file.

### 8.3 System clock

systemd assumes your hardware clock is set to **UTC**, which is the right choice for Linux-only machines and for VMs. **Only if** the machine dual-boots with Windows (which keeps the clock in *local* time), create this file:

{{cmd:ch-config-clock:0}}

> **Side note:** Commands such as `timedatectl set-timezone` don't work inside the chroot. The time zone was already set when you built Glibc (the `/etc/localtime` link). You can change it after first boot with `timedatectl set-timezone America/Chicago` (use your zone).

### 8.4 Console keyboard and font (optional)

With a US keyboard and the default font, you can **skip this step**. For other layouts, create `/etc/vconsole.conf`. For example, for a German keyboard:

{{cmd:ch-config-console:1}}

> **Pro tip:** List available keymaps with `ls /usr/share/keymaps/i386/*/` and fonts with `ls /usr/share/consolefonts`.

### 8.5 Locale (language settings)

Choose your locale. For US English with UTF-8:

```bash
cat > /etc/locale.conf << "EOF"
LANG=en_US.UTF-8
EOF
```

> **Side note:** The general form from the book is `LANG=<ll>_<CC>.<charmap>`, where `ll` is the language (`en`, `de`, `es`), `CC` is the country (`US`, `GB`, `MX`), and `charmap` is almost always `UTF-8`. Run `locale -a` to see which locales you installed with Glibc. The locale must be one of them.

Create the system-wide shell profile, which loads the locale for login shells:

{{cmd:ch-config-locale:6}}

> **Side note:** On the plain text console (`TERM=linux`), this profile uses `C.UTF-8`, because the console can't draw most non-Latin characters. Graphical terminals (added later in BLFS) get your full locale.

### 8.6 The `/etc/inputrc` file

This file makes keys such as Home, End, Delete and PageUp work correctly in Bash:

{{cmd:ch-config-inputrc:0}}

### 8.7 The `/etc/shells` file

This file lists the valid login shells:

{{cmd:ch-config-shells:0}}

### 8.8 Optional systemd tweaks

Keep boot messages on screen (otherwise they're cleared when the login prompt appears), which is handy for troubleshooting:

{{cmd:ch-config-systemd-custom:0}}

> **Side note:** By default, systemd mounts `/tmp` as a RAM-based `tmpfs`. That's fine for most people. The book explains how to disable it (`systemctl mask tmp.mount`) if you need `/tmp` on disk. You can also cap how much disk space crash dumps may use:

{{cmd:ch-config-systemd-custom:5}}

---

## Phase 9 — Make the System Bootable (Book Chapter 10)

### 9.1 Create `/etc/fstab`

> **Warning:** **Check the prompt first.** It must read `(lfs chroot)`. If you run the `cat > /etc/fstab` command in an openSUSE window by mistake, it **replaces openSUSE's own fstab**, and WSL shows mount errors every time openSUSE starts. (Appendix D explains how to recover.) Also, **never paste the example values below as-is**. The UUIDs in this guide are samples; yours come from `blkid`.

This file tells the system which filesystems to mount at boot. Use your real partition names from Phase 1.

> **Pro tip:** Use **UUIDs** instead of device names such as `/dev/sdb3`. Device names can change when disks are added or when the disk moves to another computer (the image is `/dev/loopX` in WSL, but the USB drive is `/dev/sda` or `/dev/sdb` when Tachyon Node boots by itself). UUIDs never change. They're in `/root/tachyon-disk-ids.txt` on the host (Phase 1.7), or run `blkid` inside the chroot.

The book's version, using device names:

{{cmd:ch-bootable-fstab:0}}

The same thing using UUIDs (recommended). Replace the UUIDs with your own:

```bash
cat > /etc/fstab << "EOF"
# Begin /etc/fstab

# file system                               mount-point  type  options   dump fsck
UUID=<uuid-of-lfs-root-partition>           /            ext4  defaults  1    1
UUID=<uuid-of-swap-partition>               swap         swap  pri=1     0    0

# End /etc/fstab
EOF
```

If you use **UEFI**, also add the EFI System Partition (replace the placeholder with `/dev/<zzz>` or `UUID=...`):

{{cmd:ch-bootable-fstab:3}}

Then create the mount point and mount the ESP inside the chroot:

```bash
mkdir -pv /boot/efi
mount -v /boot/efi
```

### 9.2 Build the Linux kernel

**What it is:** The kernel is the core of the operating system. It manages memory and processes and talks to your hardware.

*Package:* `linux-7.1.8.tar.xz` · *Build time:* {{sbu:ch-bootable-kernel}} · *Disk space:* {{disk:ch-bootable-kernel}}

```bash
cd /sources
tar -xf linux-7.1.8.tar.xz
cd linux-7.1.8
```

Make sure the source tree is completely clean:

{{cmd:ch-bootable-kernel:0}}

**Configure the kernel.** This is the step people find hardest. Here's a simple, reliable approach:

1. Start from the kernel's default configuration for your architecture:

```bash
make defconfig
```

2. **Add the VM drivers for the QEMU boot test in Phase 10.4** (virtio disk, network, and so on) as built-in options. They're small and harmless on real hardware:

```bash
make kvm_guest.config
```

3. **Switch on the screen drivers.** Without them the kernel boots fine but prints nothing on the screen: the VM's VNC window (or a real monitor) stays frozen on GRUB's `Booting 'Tachyon Node ...'` line, while the system quietly reaches `login:` in the background. These options are already in the book's required list below, but they're easy to miss in `menuconfig`, so set them directly:

```bash
scripts/config -e DRM -e DRM_SIMPLEDRM -e DRM_FBDEV_EMULATION \
               -e FB -e FB_EFI -e SYSFB_SIMPLEFB -e FRAMEBUFFER_CONSOLE
make olddefconfig
```

> **Side note:** UEFI firmware hands the kernel a ready-made framebuffer (a plain block of screen memory). `SYSFB_SIMPLEFB` publishes it as a "simple framebuffer", `DRM_SIMPLEDRM` (or the older `FB_EFI`) drives it, and `FRAMEBUFFER_CONSOLE` draws the text console on it. `scripts/config` only edits `.config`; `make olddefconfig` then fills in anything those options depend on.

4. Open the menu editor and check the required settings listed below:

{{cmd:ch-bootable-kernel:1}}

> **Side note:** Navigating `menuconfig`: use the arrow keys to move, **Enter** to open a submenu, **Space** to cycle an option (`[*]` = built in, `<M>` = module, `[ ]` = off), `/` to **search** by option name (for example, type `/` then `DEVTMPFS`), and **Esc Esc** to go back. When you exit, answer **Yes** to save.

**Required settings.** The option name is in `[BRACKETS]` at the end of each line. Search for it with `/` if you can't find it in the menus.

{{out:ch-bootable-kernel:2}}

**If you boot with UEFI**, also enable:

{{out:ch-bootable-kernel:6}}

**Tachyon Node boots from a USB drive** in this guide, so build these in as `[*]`. Without an initramfs, the kernel can't reach a USB root disk otherwise:

| Search for | Menu name | Why |
|---|---|---|
| `USB_XHCI_HCD` | xHCI HCD (USB 3.x) support | Newer USB ports |
| `USB_EHCI_HCD` | EHCI HCD (USB 2.0) support | Older USB ports and drives |
| `USB_STORAGE` | USB Mass Storage support | Makes the USB drive usable as a disk |
| `USB_UAS` | USB Attached SCSI | Faster protocol many newer drives use |
| `BLK_DEV_SD` | SCSI disk support | USB drives appear as SCSI disks (`sda`, `sdb`) |
| `USB_HID` | USB HID transport layer | USB keyboard at the login prompt |

Also add **`rootwait`** to the kernel line in `grub.cfg` (step 9.3). USB drives take a moment to appear during boot.

**If your root disk is NVMe**, enable:

{{out:ch-bootable-kernel:5}}

**On all 64-bit (x86_64) builds**, also enable x2APIC support. If the firmware turns x2APIC on and the kernel lacks this option, the kernel panics at boot. If x2APIC isn't used, the option does no harm:

{{out:ch-bootable-kernel:3}}

> **Warning:** LFS doesn't use an **initramfs** (a small startup filesystem that loads drivers early). So every driver needed to reach your root partition must be **built in** (`[*]`), not a module (`<M>`). That includes the disk controller (SATA/AHCI, NVMe, or virtio), the filesystem (ext4), and the partition type (GPT). If any of them is a module, the boot fails with "VFS: Unable to mount root fs."

> **Warning:** Don't copy your host's kernel configuration as a shortcut. WSL's kernel (`/proc/config.gz`) is built only for Microsoft's virtual machine and can't drive real hardware, and a normal openSUSE configuration loads most drivers as modules through an initramfs (dracut). Without an initramfs, neither boots LFS.

> **Pro tip:** Before you leave `menuconfig`, use `/` to confirm `EXT4_FS=y` and the driver for your disk: `SATA_AHCI=y` for most SATA disks and VirtualBox, `BLK_DEV_NVME=y` for NVMe, `VIRTIO_BLK=y` for QEMU/KVM. For the network card: `E1000`/`E1000E` for VirtualBox/Intel, or `VIRTIO_NET` for KVM.

When you exit `menuconfig`, choose **Yes** to save. The file must be named `.config` (the default). Then confirm your key settings:

```bash
grep -E '^CONFIG_(EXT4_FS|EFI_STUB|USB_STORAGE|USB_XHCI_HCD|BLK_DEV_SD|VIRTIO_BLK|DEVTMPFS)=' .config
grep -E '^CONFIG_(DRM|DRM_SIMPLEDRM|FB|FB_EFI|SYSFB_SIMPLEFB|FRAMEBUFFER_CONSOLE|SERIAL_8250_CONSOLE)=' .config
```

Every line that applies to your setup must end in `=y`. The second command checks the screen and serial-console drivers; all seven should be listed. If one is missing, rerun step 3 before compiling.

Compile the kernel. In the chroot, `make` uses `MAKEFLAGS` from your chroot command, so this already runs with your `<jobs>` value. The kernel is mostly C and needs well under 1 GB per job:

{{cmd:ch-bootable-kernel:7}}

Install the kernel modules:

{{cmd:ch-bootable-kernel:8}}

Copy the kernel, its symbol map and its configuration to `/boot`. The file name is up to you, but it must start with `vmlinuz`:

{{cmd:ch-bootable-kernel:10}}

{{cmd:ch-bootable-kernel:11}}

{{cmd:ch-bootable-kernel:12}}

Optionally install the kernel documentation:

{{cmd:ch-bootable-kernel:13}}

> **Pro tip:** **Keep the kernel source directory** (don't delete `linux-7.1.8` yet). You'll probably want to go back, enable a missing driver and rebuild. Make sure it's owned by root: `chown -R 0:0 /sources/linux-7.1.8`.

**Rebuilding a kernel you already built.** If you've already finished this step (or even booted) and need to add an option, such as the screen drivers above, you don't start over. Reattach the image and enter the chroot with `/root/lfs-enter.sh` (Appendix A), then:

```bash
cd /sources/linux-7.1.8
scripts/config -e DRM -e DRM_SIMPLEDRM -e DRM_FBDEV_EMULATION \
               -e FB -e FB_EFI -e SYSFB_SIMPLEFB -e FRAMEBUFFER_CONSOLE
make olddefconfig
make
make modules_install
cp -iv arch/x86/boot/bzImage /boot/vmlinuz-7.1.8-lfs-13.1-systemd
cp -iv System.map /boot/System.map-7.1.8
cp -iv .config /boot/config-7.1.8
```

Answer `y` when `cp -i` asks to overwrite. `make` only recompiles what changed, so this is much quicker than the first build. `grub.cfg` already points at this file name, so nothing else changes. Leave the chroot and detach the image as in Phase 10.3, then make a fresh test copy (Phase 10.4).

### 9.3 Install GRUB and create its menu

> **Side note:** In a WSL build, GRUB is installed **into the image**, not onto any disk Windows uses. Nothing here can affect how your Windows PC boots.

> **Warning:** LFS can't do **Secure Boot**. Turn Secure Boot off in your firmware (or VM) settings.

Install **both** versions, so the USB drive boots on newer UEFI PCs **and** older BIOS PCs. First check which loop device the image is attached to, in an **openSUSE host** window: `losetup -j /root/tachyon-node.img` (usually `/dev/loopX`).

**Option A — BIOS boot.** The target is the whole image (`loopX`), not a partition:

```bash
grub-install /dev/loopX --target=i386-pc
```

It should end with "Installation finished. No error reported."

**Option B — UEFI boot.** Make sure the image's EFI partition is mounted: `findmnt /boot/efi` must show `/dev/loopXp1`. Then:

{{cmd:ch-bootable-grub:2}}

Check that the boot file was created on the EFI partition:

```bash
ls -l /boot/efi/EFI/BOOT/BOOTX64.EFI
```

A warning about EFI variables or NVRAM is normal in WSL and harmless. `--removable` doesn't need them.

> **Side note:** `--removable` puts GRUB at the standard fallback path `EFI/BOOT/BOOTX64.EFI`, which firmware finds automatically, so no boot-menu entry is needed. Options A and B share the same configuration file.

> **Pro tip:** If `grub-install` in the chroot fails with "failed to get canonical path", `/dev` isn't bind-mounted into the chroot (step 6.2). As an alternative for the BIOS part, openSUSE's own GRUB can install the BIOS boot code from an openSUSE host window: install `grub2-i386-pc` with zypper, then run `grub2-install --target=i386-pc --boot-directory=$LFS/boot /dev/loopX`. It uses Tachyon Node's `grub.cfg`. Don't run `grub2-mkconfig` or `update-bootloader` for this.

**Create the GRUB menu** (`/boot/grub/grub.cfg`). The book's own example uses fixed disk numbers such as `(hd0,2)` and `/dev/sda2`, which won't match the PC that boots the USB drive. For reference, the book's version:

{{cmd:ch-bootable-grub:6}}

**Use this UUID version instead.** It finds the partition by UUID, so it keeps working no matter how disks are numbered. Replace `<UUID>` with the **filesystem UUID** and `<PARTUUID>` with the **partition UUID** of the LFS root partition (`ROOT_UUID` and `ROOT_PARTUUID` in `/root/tachyon-disk-ids.txt` on the host, or `blkid /dev/loopXp3` in the chroot):

```bash
cat > /boot/grub/grub.cfg << "EOF"
# Begin /boot/grub/grub.cfg
set default=0
set timeout=10

insmod part_gpt
insmod ext2
search --no-floppy --fs-uuid --set=root <UUID>
set gfxpayload=keep

menuentry "Tachyon Node (Linux 7.1.8-lfs-13.1-systemd)" {
        linux   /boot/vmlinuz-7.1.8-lfs-13.1-systemd root=PARTUUID=<PARTUUID> rootwait ro console=tty0 console=ttyS0,115200
}
EOF
```

Remove the angle brackets when you fill in the IDs. `rootwait` is essential here: Tachyon Node boots from a USB drive, and USB drives take a moment to appear.

What the screen settings do:

- `set gfxpayload=keep` hands the kernel the screen mode GRUB is already using. A fixed mode such as `1024x768x32` can fail on some firmware (including QEMU's OVMF), and then the screen stays blank after GRUB.
- `console=tty0 console=ttyS0,115200` sends boot messages and a login prompt to **both** the screen (`tty0`) and the first serial port (`ttyS0`). The serial console is a lifeline: if the screen ever stays blank, you can still log in through it (Phase 10.4). The **last** `console=` becomes `/dev/console`, where systemd prints its status lines.
- `timeout=10` gives you ten seconds to pick a menu entry or press `e` to edit it.

> **Warning:** Everything after `linux` must stay on **one line**, including `console=tty0 console=ttyS0,115200`. If you edit `grub.cfg` by hand and the options end up on a line of their own, GRUB treats that line as an unknown command and the kernel never sees them.

> **Side note:** Why two different IDs? GRUB searches by the **filesystem UUID**. The kernel, which has no initramfs, can only find its root partition by device name or by **PARTUUID** (the partition's own ID in the GPT table). `insmod ext2` loads GRUB's driver for all ext2/3/4 filesystems.

> **Pro tip:** If Tachyon Node won't boot, you'll land at a `grub>` prompt or see a kernel error. Nothing is damaged. Back in WSL, reattach the image and re-enter the chroot (Appendix A), fix the configuration, and test again (Phase 10.4). Appendix B lists common boot errors.

---

## Phase 10 — The End and First Boot (Book Chapter 11)

### 10.1 Create release files (Tachyon Node branding)

These files identify your system. Many programs read `/etc/os-release`, and the console login screen prints `/etc/issue` (or, if it's missing, the `PRETTY_NAME` from `/etc/os-release`). The book fills them with "Linux From Scratch" values, which is why an unbranded build greets you with `Linux From Scratch 13.1-systemd` above `login:`. Tachyon Node writes its own instead.

First, the book's one-line record of which LFS version the base came from. Keep it: it's handy when asking for help:

{{cmd:ch-finish-theend:0}}

Then Tachyon Node's identity, in place of the book's `lsb-release` and `os-release` examples:

```bash
cat > /etc/os-release << "EOF"
NAME="Tachyon Node"
VERSION="0.1 (LFS base)"
ID=tachyon-node
VERSION_ID=0.1
PRETTY_NAME="Tachyon Node 0.1"
RELEASE_TYPE="development"
EOF

cat > /etc/lsb-release << "EOF"
DISTRIB_ID="Tachyon Node"
DISTRIB_RELEASE="0.1"
DISTRIB_DESCRIPTION="Tachyon Node 0.1"
EOF

echo 0.1 > /etc/tachyon-release
echo tachyon > /etc/hostname

cat > /etc/issue << "EOF"
Tachyon Node 0.1 \n (\l)

EOF
```

> **Side note:** `ID=tachyon-node` is the machine-readable name scripts check for; keep it lowercase with no spaces. Leave out `ID_LIKE=suse`: that line tells installers and package tools "treat me like SUSE," and Tachyon Node can't install SUSE packages, so it would mislead them. In `/etc/issue`, `\n` prints the hostname and `\l` the console name (for example `tty1` or `ttyS0`). Phase 11.1 covers the optional extras (codename, web address, `RELEASE_TYPE="stable"`).

### 10.2 Final checklist before the first boot

- [ ] Root password set (`passwd root`, done in the Shadow step)
- [ ] `/etc/fstab` uses the correct UUIDs
- [ ] Kernel is in `/boot`, and `grub.cfg` points to it with the correct `root=PARTUUID=`
- [ ] `grub.cfg` has `rootwait` (the disk will be USB), `set gfxpayload=keep`, and `console=tty0 console=ttyS0,115200` on the **same line** as `linux`
- [ ] Screen drivers are built in (`DRM_SIMPLEDRM`, `FB_EFI`, `SYSFB_SIMPLEFB`, `FRAMEBUFFER_CONSOLE`; second `grep` in 9.2)
- [ ] `/etc/os-release` and `/etc/issue` say Tachyon Node (10.1)
- [ ] Temporary `/etc/resolv.conf` (if you created one) is deleted
- [ ] Disk, USB and filesystem drivers are **built into** the kernel
- [ ] `/boot/efi/EFI/BOOT/BOOTX64.EFI` exists (UEFI)
- [ ] Secure Boot is off on the PC you'll boot
- [ ] You have a backup copy of the image (10.3)

### 10.3 Leave the chroot and detach the image

{{cmd:ch-finish-reboot:0}}

In the openSUSE host window, as root (check `echo $LFS` first). Unmount the EFI partition first, then the virtual filesystems, then the LFS root:

```bash
mountpoint -q $LFS/boot/efi && umount -v $LFS/boot/efi
```

{{cmd:ch-finish-reboot:1}}

{{cmd:ch-finish-reboot:3}}

Flush everything to the image and detach it:

```bash
sync
losetup -d "$(losetup -j /root/tachyon-node.img | cut -d: -f1)"
losetup -j /root/tachyon-node.img     # should print nothing now
```

Keep a backup copy inside openSUSE (on the SSD). `--sparse=always` makes it quick and small:

```bash
cp -v --sparse=always /root/tachyon-node.img /root/tachyon-node-v1.img
```

### 10.4 Boot-test the image in a small VM (inside WSL)

QEMU runs a virtual PC inside WSL. You watch its screen with a **VNC viewer** on Windows, and you can also log in straight from the openSUSE terminal through the VM's **serial console**.

Install QEMU and its UEFI firmware once, as root. openSUSE has no `nano` by default, so add it too if you like a simple editor:

```bash
zypper install qemu-x86 qemu-ovmf-x86_64 nano
ls -l /dev/kvm                          # if it exists, the VM runs at full speed
ls /usr/share/qemu/ | grep -i ovmf      # the firmware files
```

The firmware files you need are `ovmf-x86_64-4m-code.bin` and `ovmf-x86_64-4m-vars.bin`. Note the **`-4m`** in both names: that's the current 4 MB layout, and the older names without it may be missing.

Test a **copy** of the image, so the test never changes the real one. The VM also gets its own copy of the firmware's settings file (`vars`), because UEFI writes to it:

```bash
cp -v --sparse=always /root/tachyon-node.img /root/tachyon-test.img
cp -v /usr/share/qemu/ovmf-x86_64-4m-vars.bin /root/tachyon-test-vars.bin
```

Start the VM with **UEFI** firmware:

```bash
qemu-system-x86_64 -accel kvm -accel tcg -m 4096 -smp 4 \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/qemu/ovmf-x86_64-4m-code.bin \
    -drive if=pflash,format=raw,file=/root/tachyon-test-vars.bin \
    -drive file=/root/tachyon-test.img,format=raw,if=virtio \
    -nic user,model=virtio-net-pci \
    -display none -vnc 0.0.0.0:1 \
    -serial mon:stdio
```

**Two ways to see it:**

1. **Serial console (in this terminal).** Boot messages scroll by right in the openSUSE window, ending at `tachyon login:`. Log in as root here. This works even if the screen driver is missing.
2. **VNC (the screen).** In openSUSE, run `hostname -I` and note the first address (for example `172.28.144.1`). On Windows, open RealVNC Viewer (or TigerVNC) and connect to **`<that address>:5901`**. You should see the GRUB menu, then boot messages, then `login:`.

`-vnc 0.0.0.0:1` means display 1, which is port **5901**, so it doesn't clash with the IPRPS test VM on 5900. When the IPRPS VM isn't running, `-vnc 0.0.0.0:0` and port **5900** work too. `0.0.0.0` lets Windows reach the VM through WSL's own address; `localhost` forwarding doesn't always reach it.

**To stop the VM**, log in and run `poweroff`, or press **`Ctrl+A`, then `X`** in the openSUSE window. With `-serial mon:stdio`, `Ctrl+C` goes to the VM, not to QEMU.

To test the **BIOS** path, run the same `qemu-system-x86_64` command without the two `-drive if=pflash` lines.

> **Side note:** If `/dev/kvm` doesn't exist, WSL has no nested virtualization on this PC. `-accel tcg` then emulates the CPU in software: much slower, but fine for watching a boot.

> **Side note:** The VM's disk is VirtIO, which is why Phase 9.2 builds in the `kvm_guest.config` drivers. If the kernel stops with "VFS: Unable to mount root fs" in the VM but the USB boot works, `VIRTIO_BLK` is missing.

> **Side note:** **Troubleshooting the test VM.**
> - **The screen stops at `Booting 'Tachyon Node ...'`, but the serial console reaches `login:`.** The system booted; only the screen driver is missing. Build in the screen drivers (Phase 9.2, step 3, and "Rebuilding a kernel you already built"), and check `grub.cfg` has `set gfxpayload=keep`.
> - **Both stop at `Booting ...`, nothing on serial either.** The kernel options didn't reach the kernel. Check that `console=tty0 console=ttyS0,115200` is on the **same line** as `linux` in `grub.cfg`. At the GRUB menu, press `e` to see the entry exactly as GRUB reads it.
> - **No QEMU window appears.** That's expected: `-display none` opens no window. WSLg windows (`-display gtk` or `sdl`) didn't appear on this PC, so use VNC and the serial console.
> - **VNC can't connect.** Use the address from `hostname -I`, not `localhost`, and the right port (5901 for `:1`, 5900 for `:0`). Make sure QEMU is still running.
> - **QEMU says the firmware file isn't found.** Use the `-4m` file names above; `ls /usr/share/qemu/ | grep -i ovmf` shows what your release installed.
> - **To keep a log of the boot**, replace `-serial mon:stdio` with `-serial file:/root/serial.log` and read it with `less /root/serial.log` afterwards (you can't log in through serial then).

### 10.5 Write the image to a USB drive (Windows)

**1. Copy the image to Windows.** Rufus and Etcher can't open files inside WSL, so copy it to the SSD's Windows side. The copy takes the full 80 GB on `H:`:

```bash
mkdir -p /mnt/h/TachyonNode
cp -v /root/tachyon-node.img /mnt/h/TachyonNode/
```

**2. Find the SSD's disk number so you don't pick it.** In **PowerShell as Administrator**:

```powershell
Get-Partition -DriveLetter H | Select-Object DiskNumber
```

Write that number down: it's the SSD that holds openSUSE and your build, and it must **never** be selected below. Do the same for the IPRPS SSD (`-DriveLetter G`).

**3. Clean the USB drive.** Old installer images leave hidden signatures that can stop a PC from booting the drive. In the same PowerShell window:

```powershell
diskpart
```

Then, inside diskpart:

```text
list disk
select disk N
clean
exit
```

> **Warning:** In `list disk`, find the USB drive **by its size** and replace `N` with its number. It must **not** be either SSD's number from step 2, and not disk 0 (usually Windows). `clean` erases the selected disk instantly.

**4. Write the image.**

- **Rufus:** choose the USB drive under *Device* (if it isn't listed, tick *List USB Hard Drives* under *Show advanced drive properties*, and double-check you didn't pick the `H:` or `G:` SSD). Click *SELECT* and pick `H:\TachyonNode\tachyon-node.img` (set the file filter to *All files*). Click *START*. If asked, choose **Write in DD Image mode**.
- **balenaEtcher:** *Flash from file* > `tachyon-node.img`, *Select target* > the USB drive, then *Flash!*

When it finishes, Windows may say it can't read the drive and offer to format it. **Click Cancel.** Windows simply can't read Linux filesystems.

### 10.6 Boot the USB drive on the target PC

1. Plug the USB drive into the target PC, ideally a port directly on the computer.
2. In the firmware setup (usually F2 or Del at power-on): **Secure Boot off**, **Fast Boot off**, and USB boot enabled. For older PCs, enable **Legacy/CSM** boot.
3. Power on and open the one-time boot menu (often F12, F11, F8 or Esc). Choose the USB drive. It may appear as **"UEFI: <brand>"** for UEFI, and without "UEFI" for BIOS.
4. You should see the GRUB menu, then boot messages, then `login:`.

### 10.7 First login and quick checks

You'll see a text `login:` prompt. Log in as `root` with the password you set. Then run a few checks:

```bash
cat /etc/os-release        # shows your system name
uname -r                   # 7.1.8
ip addr                    # an IP address appears only if the kernel has the PC's network driver
ping -c 3 linuxfromscratch.org
systemctl --failed         # ideally lists 0 failed units
```

Create an everyday user account and don't work as root:

```bash
useradd -m -G users,wheel -s /bin/bash <yourname>
passwd <yourname>
```

> **Pro tip:** To use the rest of the USB drive's space, see **Appendix E**.

> **Checkpoint:** **Congratulations — you've built Linux from scratch.** Consider registering at https://www.linuxfromscratch.org/cgi-bin/lfscounter.php (the book's "Get Counted" page).

---

## Phase 11 — From LFS to Tachyon Node (Beyond the Book)

LFS gives you a *foundation*. A distribution that other people can install and use needs more: useful software, a way to install and update packages, a way to install the system itself, and license compliance. This phase is a roadmap. The details come from the companion book, **Beyond Linux From Scratch (BLFS)**, at https://www.linuxfromscratch.org/blfs/.

### 11.1 Give it an identity

Phase 10.1 already wrote Tachyon Node's basic identity. Here is the fuller version to grow into, with a codename and web address once you have them. Run it inside the chroot (or on the booted system as root):

```bash
cat > /etc/os-release << "EOF"
NAME="Tachyon Node"
VERSION="0.1 (LFS base)"
ID=tachyon-node
VERSION_ID=0.1
PRETTY_NAME="Tachyon Node 0.1"
VERSION_CODENAME="<codename>"
HOME_URL="<https://your-site/>"
RELEASE_TYPE="development"
EOF

cat > /etc/lsb-release << "EOF"
DISTRIB_ID="Tachyon Node"
DISTRIB_RELEASE="0.1"
DISTRIB_CODENAME="<codename>"
DISTRIB_DESCRIPTION="Tachyon Node 0.1"
EOF

echo 0.1 > /etc/tachyon-release
echo tachyon > /etc/hostname

cat > /etc/issue << "EOF"
Tachyon Node 0.1 \n (\l)

EOF
```

> **Side note:** `ID=tachyon-node` is the machine-readable name scripts check for; keep it lowercase with no spaces. Leave out `ID_LIKE=suse`: that line tells installers and package tools "treat me like SUSE," and Tachyon Node can't install SUSE packages, so it would mislead them. Switch `RELEASE_TYPE` to `stable` for your first public release. In `/etc/issue`, `\n` prints the hostname and `\l` the console name.

> **Side note:** Don't present Tachyon Node as the official "Linux From Scratch," and don't use SUSE's or openSUSE's names or logos in its branding. LFS is the method, openSUSE is the workshop, and Tachyon Node is your product.

### 11.2 Add the software people expect (BLFS)

This is **Part 2** of the guidebook and is not written yet. See **Phase 12** for the placeholder and what it will cover.

### 11.3 Add package management

Your users need a way to install, upgrade and remove software cleanly. The book's "Package Management" section (8.2) describes several approaches. The most practical one for a small distro is **"install into a staging directory, then package it"**:

```bash
./configure --prefix=/usr
make
make DESTDIR=/tmp/pkg-foo-1.0 install      # install into a staging area
tar -C /tmp/pkg-foo-1.0 -cJpf foo-1.0.pkg.tar.xz .   # this archive is your "package"
tar -C / -xpf foo-1.0.pkg.tar.xz                     # installing = extracting at /
```

> **Side note:** Real package managers add dependency tracking, file lists (for clean removal) and upgrade handling. Options range from simple file-tracking tools (for example `porg`) to full systems. Because Tachyon Node grows out of a SUSE workshop, **RPM** is the natural fit: you already know `rpm` and `zypper` from the host, `rpmbuild` spec files are a well-documented way to describe each package's build, and openSUSE's own spec files on build.opensuse.org are a large library of worked examples. Building `rpm` (and later `zypper` or another front end) for Tachyon Node is an advanced project for Part 2 or later. None of this is in the LFS book, so plan on studying each tool's own documentation.

> **Pro tip:** Even before you choose a package manager, start keeping the **staging-directory habit** above for every BLFS package. Packages installed with `DESTDIR` can be turned into RPMs later; packages installed straight into `/` can't.

### 11.4 Make builds repeatable

A distribution has to be rebuilt for every new release and every security fix. Doing that by hand doesn't scale.

- **jhalfs (Automated LFS):** extracts the commands from the LFS/BLFS book XML and runs them as scripts. See https://www.linuxfromscratch.org/alfs/.
- **Your own scripts:** turn each package section of this guide into a script (`build-binutils-pass1.sh`, and so on) and keep them in Git. Put the job settings (`MAKEFLAGS`, `NINJAJOBS`) in one shared file that every script sources, so switching between "alone" and "next to IPRPS" only needs one change.
- **The Open Build Service (OBS):** openSUSE's build.opensuse.org can build RPMs from spec files on SUSE's servers. It can't build Tachyon Node itself (its build roots are SUSE systems), but it's worth knowing about if Tachyon Node adopts RPM.

### 11.5 Make it generic enough for other computers

Some of what you built is tuned to *your* machine:

- **GMP** optimizes itself for your CPU. For distribution, rebuild it with the book's generic option (`--host=none-linux-gnu`).
- **The kernel** only includes drivers for your hardware (or VM). For other machines, enable a much broader set of drivers as modules and add an **initramfs** (BLFS) so those modules can load at boot.
- **Machine identity:** every installation needs its own machine ID. Before packaging your system for others, empty it so each machine generates a new one on first boot: `echo uninitialized > /etc/machine-id`. Remove SSH host keys (if you installed OpenSSH) and your personal passwords and user accounts.

### 11.6 Ways to distribute your system

| Method | How it works | Difficulty |
|---|---|---|
| **Disk image** | You already build in one: clean up a copy of `tachyon-node.img` (11.5), compress it, or convert it for VMs with `qemu-img convert` (`.qcow2`, `.vdi`, `.vmdk`, `.vhdx`) | Easiest |
| **Root filesystem tarball** | Users partition a disk, extract your tarball, edit `fstab`, and install GRUB (a manual install, done by hand) | Moderate |
| **Installable / live ISO** | A bootable ISO with an initramfs, a compressed root filesystem (squashfs) and an installer script. Built with `grub-mkrescue` and `xorriso` (BLFS `libisoburn`) | Advanced |

`XZ_OPT=-T0` lets xz use every core (use `-T4` if the IPRPS build is running). A root filesystem tarball can be created in openSUSE from the mounted LFS partition, after leaving the chroot and unmounting the virtual filesystems, leaving out the sources and the virtual filesystems:

```bash
cd $LFS
XZ_OPT=-T0 tar --exclude=./sources --exclude=./lost+found \
    --exclude=./dev/* --exclude=./proc/* --exclude=./sys/* --exclude=./run/* \
    -cJpf $HOME/tachyon-node-0.1-rootfs.tar.xz .
```

### 11.7 Licensing responsibilities

When you give other people binaries, you take on legal obligations. **This is general information, not legal advice.**

- Much of LFS is under the **GPL** or **LGPL**. If you distribute binaries, you must also provide the **corresponding source code** (or a written offer for it). Keep an archive of `$LFS/sources` (tarballs and patches) and your build scripts for **every** release you publish.
- Include each package's license files (usually `COPYING` or `LICENSE` in its source tree).
- The LFS **book text** is under a Creative Commons license. The **commands** in the book can be reused under the MIT license, so scripts based on them are fine to share.
- "Linux" is a registered trademark of Linus Torvalds. If you use "Linux" in your distro's *name*, read the Linux Foundation's trademark guidance.

### 11.8 Keep it secure

You are now the security team. Watch the LFS and BLFS security advisories (https://www.linuxfromscratch.org/advisories/), rebuild affected packages, and publish updates for your users.

---

## Phase 12 — BLFS: Desktop, Applications and Release (Part 2, Placeholder)

> **Side note:** **This part is not written yet.** Part 1 ends with a bootable Tachyon Node base. Part 2 will be written as a separate guidebook once the LFS base boots, following the same style as this one.

**Planned contents of Part 2** (subject to change when it's written):

| Stage | What it adds | Build notes |
|---|---|---|
| A. Getting online | `make-ca`, `p11-kit`, `wget`/`curl`, `sudo`, `openssh` | Small packages; normal job count |
| B. Hardware support | `linux-firmware`, CPU microcode, `pciutils`, `usbutils`, an **initramfs**, a broader generic kernel | Kernel rebuild with many modules |
| C. Networking | `NetworkManager` or `iwd`/`wpa_supplicant` | — |
| D. Graphics stack | Mesa, Wayland and/or Xorg | Mesa and LLVM are long builds |
| E. Desktop | To be decided for Tachyon Node | Qt/KDE and WebKit-based apps are the heaviest builds in BLFS; avoid running them next to big IPRPS builds |
| F. Applications | Tachyon Node's application set (to be decided) | Rust-based packages (`rustc`, Firefox) are long, memory-hungry builds |
| G. Packaging and release | Package format (likely RPM), installer, image export, first-boot setup | — |

> **Pro tip:** Until Part 2 exists, two steps are worth doing on the booted base: install **make-ca** and **wget** from BLFS first (HTTPS downloads fail without trusted certificates), and keep `$LFS/sources` and your notes. Part 2 starts from exactly the system this guide produces.

---

## Appendix A — Resuming After a Restart (Copy-and-Paste Checklist)

Use this whenever you come back to the build after a WSL restart, a Windows reboot, or in a new terminal. In WSL, the first step is always to **reattach the image**. Make sure the SSD (`H:`) is plugged in before you open openSUSE.

**If you're in Phases 1–3:**

```bash
sudo -i
echo $LFS                       # must print /mnt/lfs (set it in /root/.profile)
losetup -j /root/tachyon-node.img | grep -q . || losetup -fP /root/tachyon-node.img
mountpoint $LFS || mount -v UUID=<root-UUID> $LFS
```

**If you're in Phases 4–5:**

```bash
sudo -i
losetup -j /root/tachyon-node.img | grep -q . || losetup -fP /root/tachyon-node.img
mountpoint $LFS || mount -v UUID=<root-UUID> $LFS
su - lfs
echo $LFS $LFS_TGT $MAKEFLAGS    # /mnt/lfs x86_64-lfs-linux-gnu -j<jobs>
```

`<root-UUID>` is `ROOT_UUID` in `/root/tachyon-disk-ids.txt`.

**If you're in Phases 6–9:** save this script as `/root/lfs-enter.sh` in openSUSE, put your root partition's UUID on the `LFS_UUID=` line, and run it as root with `bash /root/lfs-enter.sh`:

```bash
#!/bin/bash
# Reattaches the Tachyon Node image, mounts it + the virtual filesystems, then enters the chroot.
export LFS=/mnt/lfs
umask 022
IMAGE=/root/tachyon-node.img
LFS_UUID=<root-UUID>            # <-- ROOT_UUID from /root/tachyon-disk-ids.txt
JOBS=$(nproc)                   # <-- or your <jobs> number when IPRPS builds too (Phase 1.8)

losetup -j $IMAGE | grep -q . || losetup -fP $IMAGE
mountpoint -q $LFS         || mount -v UUID=$LFS_UUID $LFS
mountpoint -q $LFS/dev     || mount -v --bind /dev $LFS/dev
mountpoint -q $LFS/dev/pts || mount -vt devpts devpts -o gid=5,mode=0620 $LFS/dev/pts
mountpoint -q $LFS/proc    || mount -vt proc proc $LFS/proc
mountpoint -q $LFS/sys     || mount -vt sysfs sysfs $LFS/sys
mountpoint -q $LFS/run     || mount -vt tmpfs tmpfs $LFS/run
if [ -h $LFS/dev/shm ]; then
  install -v -d -m 1777 $LFS$(realpath /dev/shm)
else
  mountpoint -q $LFS/dev/shm || mount -vt tmpfs -o nosuid,nodev tmpfs $LFS/dev/shm
fi

chroot "$LFS" /usr/bin/env -i   \
    HOME=/root                  \
    TERM="$TERM"                \
    PS1='(lfs chroot) \u:\w\$ ' \
    PATH=/usr/bin:/usr/sbin     \
    MAKEFLAGS="-j$JOBS"         \
    TESTSUITEFLAGS="-j$JOBS"    \
    NINJAJOBS="$JOBS"           \
    /bin/bash --login
```

> **Side note:** The mount commands and the `chroot` command are the same ones used in Phase 6. The script just checks what's already attached and mounted first, so it's safe to run more than once. It also passes the job settings (`MAKEFLAGS`, `TESTSUITEFLAGS` and `NINJAJOBS`) into the chroot. If you mounted the ESP in Phase 9 (`/boot/efi`), mount it again inside the chroot with `mount -v /boot/efi`.

> **Pro tip:** In Phase 7, keep a simple progress file on the LFS partition, for example `echo "done: gcc" >> /sources/PROGRESS`. After a break you'll know exactly where you stopped. If you're not sure whether the last package finished, delete its source directory and rebuild that package from the start.

## Appendix B — Troubleshooting Common Problems

| Symptom | Likely cause | Fix |
|---|---|---|
| `configure: error: C compiler cannot create executables` (Phases 4–5) | Not the `lfs` user, or the environment isn't loaded | `su - lfs`, then check `echo $LFS_TGT` and `which $LFS_TGT-gcc` |
| Files appeared in the host's `/usr` | `$LFS` was empty during an install | Stop. Check `/root/.profile` and restore from backup if needed. Always `echo $LFS` first |
| `chroot: failed to run command '/bin/bash': No such file or directory` | Phase 5 isn't finished, or the partition isn't mounted | Mount `$LFS`, then check `ls $LFS/usr/bin/bash` |
| Expect's PTY check doesn't print `ok`; many tests fail | `/dev/pts` isn't mounted | Remount the virtual filesystems (Appendix A) |
| A build fails randomly with `-j` | A parallel-build race | Rerun with `make -j1` |
| `No space left on device` | LFS partition is full | `df -h $LFS`. Delete old extracted source directories |
| Test failures | Some are expected | Compare with https://www.linuxfromscratch.org/lfs/build-logs/13.1/ |
| Kernel panic: `VFS: Unable to mount root fs` | Wrong `root=` or disk driver not built in | Fix `root=PARTUUID=` in `grub.cfg`, and build the disk/filesystem drivers as `[*]` |
| Boot stops at the `grub>` prompt | GRUB can't find its files or config | At the prompt: `ls` to list disks, `search --fs-uuid --set=root <UUID>`, `configfile /boot/grub/grub.cfg` |
| No network after boot | `.network` file doesn't match the interface | `ip link` to see the name, edit `/etc/systemd/network/*.network`, then `systemctl restart systemd-networkd` |
| Version check: `yacc is NOT Bison` or `makeinfo` missing | Package not installed, or `makeinfo` is split out | Phase 1.2: `zypper install bison makeinfo`, or create the yacc wrapper |
| `Killed signal terminated program cc1plus`, `Error 137`, or just `Killed` | Out of memory, usually because both builds compile at once | Phase 1.8: rebuild that package from a fresh unpack with fewer jobs, for example `make -j4` |
| The IPRPS build stopped too | `wsl --shutdown` was run, or Windows restarted | Use `wsl --terminate <distro>` for openSUSE only. Reattach each build's image (Appendix A here, the IPRPS guide for Debian) |
| Root's prompt on openSUSE looks plain (`-bash-5.3#`) | `/etc/bash.bashrc` is still moved aside from Phase 3.3 | `mv -v /etc/bash.bashrc.NOUSE /etc/bash.bashrc` |
| `mkfs`, `groupadd` or `sfdisk`: command not found | Became root with plain `sudo` or `sudo su` | `exit`, then `sudo -i` |
| `mount: ... UUID=... can't find` or `$LFS` is empty after a restart | WSL restarted and the image is detached | Reattach and mount it (Appendix A) |
| `lsblk` shows `loopX` but no `loopXp1`–`loopXp4` | The kernel didn't read the image's partition table | `partx -a /dev/loopX` |
| `lsblk` or `blkid` in openSUSE also lists IPRPS partitions | Loop devices are shared by all WSL distributions | Normal. Use only the loop device that `losetup -j /root/tachyon-node.img` shows |
| VNC viewer shows the IPRPS test VM | Wrong port | Tachyon Node's test VM is on `<WSL address>:5901` (`hostname -I`), IPRPS's on `5900` |
| Test VM screen frozen at `Booting 'Tachyon Node ...'` | Screen drivers not built in, or `gfxpayload` set to a fixed mode | Log in on the serial console, then see the troubleshooting box in Phase 10.4 |
| Login banner says `Linux From Scratch 13.1-systemd` | The book's release files were used | Write Tachyon Node's `/etc/os-release` and `/etc/issue` (Phase 10.1) |
| openSUSE won't start: "The system cannot find the path specified" | The SSD (`H:`) isn't plugged in, or got another drive letter | Plug it in; in Disk Management give it the letter `H` again |
| QEMU test VM is very slow | No `/dev/kvm` in WSL, so QEMU emulates the CPU | Fine for a boot test. Otherwise test on real hardware (Phase 10.6) |
| WSL shows mount errors each time openSUSE starts | Tachyon Node's fstab was written into openSUSE's `/etc/fstab` by mistake | Restore the saved copy (Appendix D) |
| Firmware doesn't list the USB drive, or says "no boot file found" | Leftover installer signatures, Secure Boot or Fast Boot on, or the firmware can't boot that drive | Clean the drive with diskpart and write it again (Phase 10.5), turn off Secure Boot and Fast Boot, or try another USB drive |
| Clock skew warnings during build | The host clock changed | Harmless. Rerun `make` if a build stops |

> **Pro tip:** When asking for help (for example on the `lfs-support` mailing list or the IRC channel `#lfs-support` on irc.libera.chat), include the book version (13.1-systemd), your host (openSUSE Leap 16.1 in WSL2, with the output of `wsl --version`, GCC and Binutils versions, and how much memory `.wslconfig` gives WSL), the version-check output, the package and step, the **full** error message, and any changes you made.

## Appendix C — Quick Reference

| Item | Value |
|---|---|
| Book version | LFS 13.1-systemd (September 1, 2026) |
| Mount point | `/mnt/lfs` (`$LFS`) |
| Target triplet | `x86_64-lfs-linux-gnu` (`$LFS_TGT`) |
| Sources directory | `$LFS/sources` on the host, `/sources` in the chroot |
| Key versions | Linux 7.1.8, GCC 16.2.0, Glibc 2.44, Binutils 2.47, Systemd 261.2, GRUB 2.14 |
| Distribution | Tachyon Node (`ID=tachyon-node`, hostname `tachyon`) |
| Host | openSUSE Leap 16.1 in WSL2, on the external SSD (`H:\WSL\openSUSE-Leap-16.1`); same 32 GB PC as the IPRPS build (Debian on `G:`) |
| Tachyon Node disk | `/root/tachyon-node.img` (80 GB), attached as `/dev/loopX` (check with `losetup -j`); IDs in `/root/tachyon-disk-ids.txt` |
| Disk script | `partition-lfs-disk.sh --image /root/tachyon-node.img` |
| Parallel jobs | `-j$(nproc)` alone; half the cores while the IPRPS build runs (`MAKEFLAGS`, `TESTSUITEFLAGS`, `NINJAJOBS`) |
| Test VM | QEMU in openSUSE, VNC `<WSL address>:5901` (`hostname -I`), serial console in the terminal |
| WSL memory | `.wslconfig` (shared with IPRPS): `memory=24GB`, `swap=8GB` |
| Swap | Build: WSL's own swap. Tachyon Node: 4 GiB partition in the image |
| Build user | `lfs` (Phases 4–5 only) |
| Test user | `tester` (Phases 6–7, deleted afterward) |
| Official book | https://www.linuxfromscratch.org/lfs/downloads/stable-systemd/LFS-BOOK-13.1-NOCHUNKS.html |
| Errata | https://www.linuxfromscratch.org/lfs/errata/13.1-systemd/ |
| Next steps | Part 2 (BLFS), https://www.linuxfromscratch.org/blfs/ |

## Appendix D — Fixing WSL After an fstab Mix-up

If an LFS `cat > /etc/fstab` command was run in an openSUSE window instead of the chroot, it replaces openSUSE's own `/etc/fstab`. WSL then shows mount errors each time openSUSE starts, and some paths may be missing. openSUSE's files are fine; only that one text file is wrong.

1. Open openSUSE and check the file: `cat /etc/fstab`. If it shows Tachyon Node lines (UUIDs, `/boot/efi`, `swap`), that's the problem.
2. If you saved the original in Phase 1.1, restore it:
   ```bash
   sudo cp -v /root/fstab.opensuse-original /etc/fstab
   ```
   Otherwise, empty the file. In WSL, openSUSE doesn't need any fstab lines: WSL mounts openSUSE's disk and the Windows drives by itself:
   ```bash
   echo "# no entries needed in WSL" | sudo tee /etc/fstab
   ```
3. In PowerShell, run `wsl --terminate <distro>`, then reopen openSUSE. The errors should be gone.

## Appendix E — Growing Tachyon Node to Fill the USB Drive

The image is 80 GB, so on a larger USB drive the rest of the space is unused. You can grow the LFS root partition **from Tachyon Node itself**, after it has booted from the USB drive. Do this only after Tachyon Node boots and works.

> **Warning:** Partition changes can destroy data if mistyped. Keep your backup image (`/root/tachyon-node-v1.img` in WSL), and double-check every disk name.

1. Find the USB drive's name in Tachyon Node (as root):
   ```bash
   lsblk -o NAME,SIZE,PARTLABEL
   ```
   It's the disk with the `EFI`, `BIOS boot`, `lfs` and `swap` partitions, for example `sda`. Below it's written as `sdX`.
2. Move the GPT backup copy to the real end of the drive:
   ```bash
   sfdisk --relocate gpt-bak-std /dev/sdX
   ```
3. Remove the swap partition (it's in the way), grow partition 3, and recreate swap at the end. Replace `<size>` with the drive size in GiB minus about 5 (4 GiB for swap plus a little room), for example `114GiB` on a 128 GB drive, or `225GiB` on a 256 GB drive:
   ```bash
   swapoff -a
   sfdisk --delete /dev/sdX 4
   echo ",<size>" | sfdisk -N 3 --no-reread --force /dev/sdX
   echo ",,S"     | sfdisk -N 4 --no-reread --force /dev/sdX
   partx -u /dev/sdX
   ```
4. Grow the filesystem. ext4 can do this while mounted:
   ```bash
   resize2fs /dev/sdX3
   df -h /
   ```
5. Set up the new swap partition, and put its **new** UUID into `/etc/fstab`:
   ```bash
   mkswap /dev/sdX4
   blkid /dev/sdX4
   ```
   Edit the swap line in `/etc/fstab` with the new UUID, then run `swapon -a` and check with `swapon --show`.

> **Side note:** The root partition's UUID and PARTUUID don't change when it grows, so fstab's root line and `grub.cfg` stay valid. Only the swap UUID changes, because swap was recreated.

---

*Credits: This guide follows **Linux From Scratch, Version 13.1-systemd**, created by Gerard Beekmans (managing editor Bruce Dubbs) and the LFS team. Commands are taken from the book under the MIT License; the LFS book text itself is under a Creative Commons license. The explanations, notes, tips, openSUSE/WSL-specific guidance, and Tachyon Node material in this guide are original. Tachyon Node is not affiliated with SUSE or the openSUSE Project. Please support the project at https://www.linuxfromscratch.org/.*
