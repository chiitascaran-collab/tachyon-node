# Tachyon Node — Distribution Guidebook, Part 1: The LFS Base

## A Clear, Step-by-Step Companion to LFS 13.1-systemd (openSUSE Host Edition, tuned for 6 GB of RAM)

This guidebook is the first part of building **Tachyon Node**, a new Linux distribution. It walks you through the official **Linux From Scratch 13.1-systemd** book (published September 1, 2026) from start to finish. It uses plain language, gives every command in the order you run it, and adds side notes and pro tips along the way. It uses **openSUSE** (Leap 16.0 or Tumbleweed; SUSE Linux Enterprise 16 works the same way) as the build host, on a machine with **6 GB of RAM**, and assumes a reader with basic Linux command-line skills.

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
| CPU | 64-bit x86 (x86_64) | 4 or more cores |
| RAM | 4 GB | 8 GB or more. **This build: 6 GB**, plus at least 8 GB of swap (Phase 1.8) |
| Free disk space for LFS | 10 GB partition | 30 GB or more partition (or a second virtual disk) |
| Host OS | openSUSE Leap 16.0 or Tumbleweed, fully updated | Same, installed directly on the 6 GB machine (not in a VM; see Phase 0) |
| Internet | Needed to download about 630 MB of source code | Same |
| Time | Several evenings | Plan on 1–3 days of total build time, depending on hardware and how many test suites you run |

> **Pro tip:** With only 6 GB of RAM, build **directly on openSUSE** rather than inside a virtual machine. A build VM would have to share those 6 GB with the host, leaving too little for GCC. Use a **second disk** (an internal SSD, or a fast USB SSD) for Tachyon Node, and use a small virtual machine only for **boot-testing** the finished disk. **Phase 0** shows how.

### How to read the callouts

> **Side note:** Background information. Helpful to understand, but you can skim it.

> **Pro tip:** A shortcut, a best practice, or advice that saves time or trouble.

> **Warning:** Read this carefully. Ignoring it can break the build or your host system.

> **Checkpoint:** A test you must pass before moving on.

### Command conventions

- Type commands **exactly** as shown. Copying and pasting whole blocks is fine.
- Text in angle brackets, like `<xxx>`, is a **placeholder**. Replace the entire thing, brackets included, with your own value. For example, `/dev/<xxx>` becomes `/dev/sdb3`.
- A backslash (`\`) at the end of a line means "the command continues on the next line." Nothing may follow the backslash, not even a space.
- `cat > file << "EOF"` ... `EOF` creates a file containing the lines in between.
- The **prompt** tells you *who* you are and *where* you are. Always check it before running a command:

| Prompt looks like | Who | Where | Used in |
|---|---|---|---|
| `you@localhost:~>` | your normal openSUSE user | host | general use |
| `localhost:~ #` | root on openSUSE | host | Phases 1–3, start of Phase 6, Phase 10 |
| `lfs:~$` | the `lfs` build user | host | Phases 4–5 |
| `(lfs chroot) root:/#` | root inside the new system | chroot | Phases 6–9 |

### The big picture

LFS builds a new system *next to* your openSUSE system, then gradually cuts the ties to the host until the new system can stand on its own.

| Phase | Book chapter | What happens | Runs as |
|---|---|---|---|
| 0. Test VM (optional) | — | Set up a small VM to boot-test the finished disk | you (host) |
| 1. Prepare the host | 2 | Check the host, create and mount a partition | root (host) |
| 2. Download sources | 3 | Download every package and patch | root (host) |
| 3. Final preparations | 4 | Create a directory layout and the `lfs` user | root, then `lfs` |
| 4. Cross-toolchain | 5 | Build a cross-compiler that targets the new system | `lfs` |
| 5. Temporary tools | 6 | Use the cross-compiler to build basic tools | `lfs` |
| 6. Enter chroot | 7 | Switch into the new system and build a few more tools | root (chroot) |
| 7. Final system | 8 | Build every package for real, with test suites | root (chroot) |
| 8. Configure | 9 | Networking, clock, console, locale | root (chroot) |
| 9. Make it bootable | 10 | fstab, the Linux kernel, GRUB | root (chroot) |
| 10. First boot | 11 | Unmount everything and reboot into LFS | root (host) |
| 11. Make it Tachyon Node | beyond the book | Identity, packaging and distribution plans | you |
| 12. BLFS (Part 2) | BLFS book | Placeholder: desktop, apps and release engineering | later |

> **Side note:** *Why so many stages?* Your host's compiler and libraries would "leak" into anything built with them. LFS first builds a **cross-compiler**, a compiler that makes programs for a "different" machine (the new system, identified as `x86_64-lfs-linux-gnu`). Tools built with it can't accidentally depend on the host. Then **chroot** ("change root") makes a folder look like `/` to the programs running inside it, so the final system is built using only its own tools.

### Why openSUSE makes a good build host

openSUSE is a comfortable workshop for LFS. **Leap** changes slowly, so the tools you check in Phase 1 stay the same for the whole build. **Tumbleweed** is rolling and always current, which is fine too, as long as you don't run a big `zypper dup` in the middle of the build (see the warning below). openSUSE already matches what LFS expects in most places where other hosts need fixes:

| Host default | LFS needs | openSUSE |
|---|---|---|
| `/bin/sh` | Bash | Already Bash. Nothing to fix |
| `awk` | GNU awk (gawk) | Already gawk. Nothing to fix |
| `yacc` | Bison | Usually provided by the `bison` package; Phase 1.2 has a fix if not |
| Becoming root | root's full `PATH`, including `/usr/sbin` | Always use `su -` or `sudo -i` (Phase 1.1) |
| Root filesystem | Any; LFS goes on its own disk | Btrfs with Snapper snapshots. Keep Tachyon Node on a **separate ext4** partition |
| `/tmp` | Any | A RAM-based `tmpfs` on current releases. Keep build trees out of it (Phase 1.8) |
| Memory | Enough for GCC | 6 GB here: needs swap and fewer parallel jobs (Phase 1.8) |

> **Side note:** openSUSE's stability doesn't carry over into Tachyon Node. In an LFS build, openSUSE is only the workshop; the finished system contains none of its packages.

> **Warning:** **Freeze the host during the build.** Don't run `zypper dup` (Tumbleweed) or a release upgrade (Leap) between Phase 4 and Phase 10. Security updates with `zypper patch` are fine. A big host upgrade can change the compiler halfway through the cross-toolchain and leave you with a mismatched build.

### Building remotely over SSH

You can do almost the whole build from another computer over SSH, which is handy when the build machine is somewhere else. Keep these points in mind:

- **Always work inside `tmux`.** If your SSH connection drops, the build keeps running on the openSUSE machine. Start with `tmux new -s lfs`; after reconnecting, run `tmux attach -t lfs`.
- **Become root on the remote machine with `su -`** after logging in as your normal user. Don't enable direct root login over SSH. On openSUSE, enable the SSH server with `systemctl enable --now sshd` and open it in the firewall with `firewall-cmd --permanent --add-service=ssh && firewall-cmd --reload`.
- **Keep the host and chroot clearly apart.** Use separate tmux windows named `HOST` and `CHROOT` (`Ctrl+B` then `,` renames a window), and color the chroot prompt (Phase 6.3). Most serious LFS mistakes come from typing a command into the wrong window.
- **Some steps need someone at the machine:** changing firmware settings (Secure Boot, boot order), choosing the USB drive in the boot menu, and watching the first boot of LFS.

---

## Phase 0 — A Small Test VM for Boot-Testing (Optional but Recommended)

Many LFS guides build inside a **virtual machine (VM)**. On a 6 GB machine that's a poor trade: the VM and openSUSE would split the memory, and GCC's biggest compile steps would push both into swap. So Tachyon Node is **built directly on openSUSE**, on a second disk, and a VM is used for one job only: **booting the finished disk** to see that it works before you try it on real hardware.

**Why bother with a test VM?**
- Safety: a first boot that fails can't touch your real boot loader.
- Testing: the same Tachyon Node disk can be booted with both UEFI and legacy BIOS firmware.
- Distribution: a VM is the easiest way to test your system on "someone else's computer" before you share it.

### 0.1 Check that your CPU supports virtualization

```bash
grep -Ec '(vmx|svm)' /proc/cpuinfo
```

Any number above `0` means yes. If you see `0`, enable **Intel VT-x** or **AMD-V / SVM** in your computer's firmware (UEFI/BIOS) setup.

### 0.2 Install QEMU/KVM and virt-manager on openSUSE

QEMU/KVM is the fastest option on Linux, and virt-manager gives it a friendly graphical interface. As root:

```bash
zypper install -t pattern kvm_server kvm_tools
zypper install virt-manager qemu-ovmf-x86_64
systemctl enable --now libvirtd
usermod -aG libvirt <yourname>
```

Log out and back in so the group change takes effect, then start **Virtual Machine Manager** from your menu.

> **Side note:** If your openSUSE release names the libvirt service differently (newer releases split it into `virtqemud` and friends), `systemctl list-unit-files | grep -E 'libvirtd|virtqemud'` shows which one to enable. The UEFI firmware files from `qemu-ovmf-x86_64` live in `/usr/share/qemu/`.

> **Warning:** Install the VM tools now, but **don't run a VM while the build is running**. Every megabyte the VM uses is a megabyte GCC can't have. Boot-test only between build sessions, and give the test VM **1–2 GB** of memory at most.

### 0.3 Boot-test the Tachyon Node disk in a VM (after Phase 10)

You'll use this after Phase 10, once the disk is finished. The simplest way is to hand the **whole physical disk** to the VM, read and write, while openSUSE leaves it alone:

1. Make sure nothing from the Tachyon Node disk is mounted on the host: `findmnt -R /mnt/lfs` must print nothing.
2. In virt-manager, choose **File > New Virtual Machine > Import existing disk image**, and for the storage path type the disk's **stable name**, for example `/dev/disk/by-id/usb-Samsung_T7_XXXXXXXX` (find yours with `ls -l /dev/disk/by-id/`). Choose **Generic Linux** as the OS.
3. Set **Memory** to `2048` MiB and **CPUs** to `2`. Check **Customize before install**, name it `tachyon-test-uefi`, and under **Overview > Firmware** pick **UEFI x86_64**.
4. Start it. You should see the GRUB menu, then the Tachyon Node `login:` prompt.
5. To test the legacy path, create another VM (`tachyon-test-bios`) from the same disk with **BIOS** firmware.

> **Warning:** Never let the host and a VM use the **same disk** at the same time. Before starting the VM, unmount the disk on the host. Before mounting it on the host again, shut the VM down. Both writing at once corrupts the filesystem. The same goes for two VMs on the same disk.

> **Side note:** When booted in QEMU/KVM, the disk appears as `/dev/vda` (VirtIO) or `/dev/sda` (SATA). That's why this guide uses UUIDs in `fstab` and `grub.cfg`. If the kernel can't find its root disk in the VM, it's missing the matching driver: build in `VIRTIO_BLK` (VirtIO) or `SATA_AHCI` (SATA). Phase 9.2 covers this.

### 0.4 Turn the disk into a distributable image

Copy the finished disk into a raw image file (on a disk with enough free space; the image is the full size of the disk):

```bash
dd if=/dev/disk/by-id/<your-tachyon-disk> of=tachyon-node.img bs=4M status=progress conv=fsync
```

Write that image to a USB drive for a real-hardware test (replace `/dev/sdX` with the USB drive, and check it with `lsblk` first, because everything on that drive is erased):

```bash
dd if=tachyon-node.img of=/dev/sdX bs=4M status=progress conv=fsync
```

> **Pro tip:** Compress the image for downloads with `xz -T2 -k tachyon-node.img`. On 6 GB, use `-T2` rather than `-T0`: each xz thread needs several hundred megabytes. Before making a public image, clean the system as described in Phase 11.5.

---

## Phase 1 — Prepare the Host (Book Chapter 2)

### 1.1 Update the host and install the build requirements

Open a terminal (or your SSH session) and become root with a **login** shell:

```bash
su -
```

> **Warning:** Include the dash: `su -`, not `su`. Plain `su` keeps your normal user's environment, and `PATH` may not include `/usr/sbin`. Commands such as `mkfs`, `sfdisk` and `groupadd` then fail with "command not found." If your user is allowed to use sudo, `sudo -i` works too: it also gives a root login shell.

> **Side note:** A root **login** shell reads root's startup files (`/etc/profile`, then `/root/.bash_profile` or `/root/.profile`). That matters later when you store the `LFS` variable.

Update the system and install everything LFS expects on the host. The `devel_basis` pattern brings in GCC, Make, the C library headers and the usual build tools; the second command adds the rest by name:

```bash
zypper refresh
zypper update            # on Tumbleweed use: zypper dup
zypper install -t pattern devel_basis
zypper install gcc gcc-c++ make bison flex gawk m4 texinfo perl python3 \
               patch xz gzip bzip2 tar wget diffutils findutils grep sed \
               coreutils binutils e2fsprogs dosfstools util-linux tmux
```

> **Side note:** Most of these are already installed on a standard openSUSE system; `zypper` simply skips them. `dosfstools` is only needed for a UEFI EFI System Partition, and `tmux` is optional but strongly recommended on a build that runs for days. On Tumbleweed, `wget` may be provided by the newer `wget2` package; that's fine for LFS.

> **Side note:** On **SUSE Linux Enterprise**, the compilers come from the **Development Tools** module. Enable it first with `SUSEConnect -p sle-module-development-tools/<version>/x86_64` (`SUSEConnect --list-extensions` shows the exact name for your release), then run the same `zypper` commands.

> **Pro tip:** Run long builds inside `tmux` (`tmux new -s lfs`). If your terminal window closes or your SSH session drops, the build keeps running. Reattach with `tmux attach -t lfs`.

> **Pro tip:** openSUSE's root filesystem is Btrfs with **Snapper**, which takes a snapshot before and after every `zypper` run. That's a free safety net for the host: if a package step goes wrong, `snapper list` and `snapper undochange` can roll it back. Snapper never covers the Tachyon Node disk, which is separate.

### 1.2 Run the host version check

If you already ran the OS check, run it once more after the package step above, because installing or updating packages can change the result. Save this script and run it as your normal user or as root:

{{cmd:ch-partitioning-hostreqs:0}}

> **Checkpoint:** Every line must say `OK`. Pay special attention to these results:
> - `sh is Bash`, `awk is GNU`, and `yacc is Bison` must all say **OK**. On openSUSE the first two pass without changes.
> - `g++ works` must say **OK**. If it fails, `gcc-c++` isn't installed.
> - `makeinfo` must be found. If the check says it's missing, run `zypper install makeinfo` (newer openSUSE releases ship it in its own package, split from `texinfo`).
> - The `nproc` line tells you how many CPU cores the build can use. On 6 GB you will **not** use them all at once (Phase 1.8).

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

> **Side note:** **Compiler versions.** LFS 13.1 was tested with GCC up to 16.2.0 and Binutils up to 2.47, and needs at least GCC 5.4. openSUSE Leap ships an older GCC that is well above the minimum. Tumbleweed follows upstream closely; if `gcc --version | head -1` shows a version **newer** than the tested maximum, the build usually still works, but mention it when asking for help.

### 1.3 Understand "building in stages" (read before you start)

You don't have to build LFS in one sitting, but some setup has to be **redone every time you come back** (after a reboot or a new terminal). Memorize these three rules. **Appendix A** also has a copy-and-paste "resume" checklist.

1. **Phases 1–3:** As root, the `LFS` variable must be set (`echo $LFS` must print `/mnt/lfs`).
2. **Phases 4–5:** `/mnt/lfs` must be mounted, and you must be the **`lfs`** user (`su - lfs`). Never build these phases as root.
3. **Phases 6–9:** `/mnt/lfs` must be mounted, the **virtual filesystems** (`/dev`, `/proc`, `/sys`, `/run`) must be mounted, and you must re-enter the chroot.

### 1.4 Create partitions for LFS

LFS needs its own partition. Use a **dedicated disk** if possible (a second physical disk, a USB SSD, or a second virtual disk in a VM).

First, identify your disks:

```bash
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS
```

> **Warning:** openSUSE's own disk usually carries a Btrfs root with several subvolumes (`/`, `/home`, `/var`, `/.snapshots` and more all appear in `lsblk` as the **same** partition). That disk is **not** the LFS disk. Partitioning the wrong disk destroys the data on it. Find the **empty** disk by its size and by the fact that nothing is mounted from it. In this guide, `/dev/sdX` stands for that disk (in a KVM VM it's often `/dev/vdb`; for NVMe it looks like `/dev/nvme1n1`, and partitions are named `nvme1n1p1`, `nvme1n1p2`, and so on).

Find out whether your machine boots with **UEFI** or legacy **BIOS**:

```bash
[ -d /sys/firmware/efi ] && echo "UEFI" || echo "BIOS"
```

**Recommended layout** for a dedicated disk (GPT partition table):

| # | Size | Type | Purpose | Needed for |
|---|---|---|---|---|
| 1 | 512 MiB | EFI System | The EFI System Partition (ESP), formatted FAT32 | UEFI boot |
| 2 | 1 MiB | BIOS boot | Space for GRUB, *not formatted* | BIOS boot on GPT |
| 3 | 30 GiB or more | Linux filesystem | The LFS root (`/`), formatted ext4 | Always |
| 4 | 8 GiB | Linux swap | Swap space for the build **and** for Tachyon Node | **Required on 6 GB** (Phase 1.8) |

> **Side note:** Keeping *both* partitions 1 and 2 costs almost nothing and lets the disk boot on either UEFI or BIOS machines. That's handy if you plan to hand this disk image to other people.

**First, wipe every old signature from the disk.** USB sticks and SD cards that once held an installer image (openSUSE, Debian, Mint, and so on) keep hidden leftovers, such as an old ISO filesystem signature or a hybrid partition table. Partitioning tools don't always remove them. The leftovers can make the firmware refuse to boot the disk and make GRUB refuse to install ("multiple partition labels"). Clear them all first:

```bash
lsblk -o NAME,SIZE,TRAN,MODEL      # be 100% sure which disk is the LFS disk
wipefs --all /dev/sdX
wipefs /dev/sdX                    # should print nothing
```

> **Warning:** `wipefs --all` on the whole disk makes everything on it unreachable. Run it only on the empty LFS disk, and only before partitioning, never afterward.

> **Side note:** If `lsblk` shows the model as something like "SD/MMC/MS PRO", the disk is an SD card in a USB card reader. Linux handles those fine, but some computers' firmware won't boot from card readers. An ordinary USB flash drive or SSD is a safer choice for a bootable LFS disk.

**Option A — interactive (the book's way):** run `cfdisk /dev/sdX`, choose **gpt**, and create the partitions in the table above. Set each partition's **Type** to match. Then choose **Write** and type `yes`.

**Option B — one command** (creates the whole recommended layout; double-check the disk name first!):

```bash
sfdisk /dev/sdX << "EOF"
label: gpt
size=512MiB, type=U, name="EFI"
size=1MiB,   type=21686148-6449-6E6F-744E-656564454649, name="BIOS boot"
size=30GiB,  type=L, name="lfs"
size=8GiB,   type=S, name="swap"
EOF
```

In `sfdisk`, `U` means EFI System, `L` means Linux filesystem and `S` means swap. The long code is the GPT type for "BIOS boot." Change `30GiB` to whatever size you want for LFS.

From here on, this guide calls the LFS root partition `/dev/<xxx>` (for example `sdX3`), the swap partition `/dev/<yyy>` (for example `sdX4`), and the ESP `/dev/<zzz>` (for example `sdX1`). **Write your real names down now.**

> **Side note:** The book's example layout also creates optional separate `/boot` and `/home` partitions. They are useful but not required, and this guide keeps things simple with a single root partition.

### 1.5 Create the filesystems

Format the LFS root partition as ext4:

{{cmd:ch-partitioning-creatingfilesystem:0}}

Initialize the swap partition (on 6 GB this isn't optional):

{{cmd:ch-partitioning-creatingfilesystem:1}}

If you created an EFI System Partition, format it as FAT32 (replace the placeholder with your ESP name):

```bash
mkfs.fat -F 32 /dev/<zzz>
```

> **Warning:** Do **not** format the BIOS boot partition. GRUB writes to it raw.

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

> **Checkpoint:** Open a **new** root login shell (`exit`, then `su -` again) and run `echo $LFS`. It must print `/mnt/lfs`. If it's empty, the lines went into a file Bash isn't reading; check with `ls -la /root`.

> **Warning:** Many commands use `$LFS` in paths such as `$LFS/usr`. If `LFS` is ever **empty**, those paths become `/usr`, and you'll overwrite **your host system**. Get into the habit of typing `echo $LFS` before any command that installs or deletes something as root.

> **Pro tip:** Put the variable in the prompt so you can't forget it. For example: `export PS1='[\u@\h LFS=$LFS \W]\$ '`.

### 1.7 Mount the new partition

{{cmd:ch-partitioning-mounting:0}}

Set the owner and permissions of the LFS root directory:

{{cmd:ch-partitioning-mounting:2}}

Check that it isn't mounted with restrictive options:

```bash
findmnt $LFS     # the OPTIONS column must NOT contain nosuid or nodev
```

Turn on the swap partition (required on 6 GB):

```bash
/sbin/swapon -v /dev/<yyy>
```

> **Pro tip:** To have openSUSE remount the LFS partition and its swap automatically after a reboot, add two lines to openSUSE's `/etc/fstab` (replace the placeholders with the `UUID=` values from `blkid`). `nofail` keeps openSUSE booting normally if the disk is unplugged:
> `UUID=<lfs-root-uuid>  /mnt/lfs  ext4  defaults,nofail  0 2`
> `UUID=<lfs-swap-uuid>  swap      swap  defaults,nofail  0 0`
> Otherwise, just remember to mount it again every time (see Appendix A).

### 1.8 Tune the host for 6 GB of RAM (read before Phase 4)

LFS itself fits comfortably in 6 GB, but only if you plan for it. Most packages need very little memory. A few C++ compile steps in **GCC** (Phases 4 and 7) can use **1–1.5 GB per compiler process**, and `make -j` runs several of those at once. If they add up to more than the memory you have, Linux's out-of-memory (OOM) killer stops one of them and the build fails with a confusing message. Three settings prevent that: **enough swap**, **a sensible job count**, and **keeping build trees out of RAM**.

**Step 1 — Know your numbers.** As root:

```bash
free -h            # "total" Mem should show about 5.5-6 GiB
nproc              # logical CPU cores
swapon --show      # existing swap, if any
findmnt /tmp       # FSTYPE tmpfs means /tmp lives in RAM
```

**Step 2 — Give the build at least 8 GB of swap.** Swap is disk space the kernel uses when RAM runs out. It's slow, but it turns "the build crashed" into "the build was slower for a minute." The partition layout in Phase 1.4 already includes an **8 GiB swap partition on the Tachyon Node disk**, and step 1.7 switches it on. Tachyon Node uses the same partition after it boots. Check it's active:

```bash
swapon --show      # the LFS disk's swap partition should be listed
```

> **Side note:** openSUSE may already have its own swap partition; the kernel simply uses both. If you can't spare a swap partition on the new disk, create a swap file on the host instead. On openSUSE's Btrfs root, a swap file needs special handling, so use Btrfs's own command, which sets it up correctly: `btrfs filesystem mkswapfile --size 8g /var/swapfile && swapon /var/swapfile`. Make sure `/var` is on Btrfs first (`findmnt -T /var`); on ext4 or XFS use `fallocate -l 8G /var/swapfile && chmod 600 /var/swapfile && mkswap /var/swapfile && swapon /var/swapfile` instead.

> **Pro tip:** Tell the kernel to prefer keeping build files in RAM over swapping out idle programs only when it must: `sysctl vm.swappiness=10`. This lasts until reboot; that's fine for a build.

**Step 3 — Pick your job count.** The book sets `MAKEFLAGS=-j$(nproc)`, one job per logical core. On 6 GB, use this rule instead:

| Logical cores (`nproc`) | `-j` for the build | Why |
|---|---|---|
| 2 | `-j2` | Matches your cores; memory is not the limit |
| 4 | `-j3` | Leaves room for GCC's large C++ files |
| 6 or more | `-j3` (try `-j4` once GCC is done) | Memory runs out before CPU does |

This guide calls your chosen number **`<jobs>`**. Phase 3.5 and Phase 6.3 show exactly where to put it, and the GCC sections remind you to drop to `-j2` if you see memory errors. Ninja (used by Meson-based packages such as systemd) ignores `MAKEFLAGS`; the LFS build of Ninja reads `NINJAJOBS` instead, and Phase 6.3 sets it to the same number.

> **Side note:** *How much does `-j` really matter?* Going from `-j4` to `-j3` on a 4-core machine costs roughly 15–20% on the longest packages. Losing a GCC build halfway through to the OOM killer costs far more. If you're unsure, choose the smaller number.

**Step 4 — Keep build trees out of RAM.** Current openSUSE releases mount `/tmp` as a **tmpfs**, which stores files in memory. LFS doesn't build in `/tmp` (sources live on the new disk, in `$LFS/sources`), so this is mostly harmless. Just remember: **never** unpack sources or build anything inside `/tmp` on this host, and don't create extra tmpfs mounts for "faster builds." On a 6 GB machine, every gigabyte in tmpfs is a gigabyte GCC can't use. Inside the chroot (Phases 6–9), `/tmp` is an ordinary folder on the new disk.

**Step 5 — Close what you don't need.** A full Plasma or GNOME desktop, a web browser and a VM easily use 2–3 GB. For the long phases (4, 5 and 7), either log out of the desktop and build from a text console (`Ctrl+Alt+F3`) or over SSH, or at least close the browser. To boot straight to a text console for the duration of the build, run `systemctl set-default multi-user.target` and reboot; undo it afterwards with `systemctl set-default graphical.target`.

> **Checkpoint:** `free -h` shows **Swap: total** of 8 GiB or more, you've written down your `<jobs>` number, and nothing large is running besides the terminal.

> **Pro tip:** **How to recognize a memory failure.** The build stops with `Killed signal terminated program cc1plus` (or `cc1`), or `make` reports `Error 137`, or simply `Killed`. Confirm with `dmesg | grep -i -E 'out of memory|oom'` (as root, on the host). The fix is never to change the package's commands: delete the source directory, unpack fresh, and rebuild that package with a lower job count, for example `make -j2`.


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

**On this 6 GB machine, use your `<jobs>` number from Phase 1.8 instead.** Run this in place of the book's command (it caps the job count at 3; change `3` if your table row says otherwise):

```bash
cat >> ~/.bashrc << "EOF"
export MAKEFLAGS=-j$(( $(nproc) < 3 ? $(nproc) : 3 ))
EOF
```

> **Warning:** Never write `-j` **without** a number (for example `MAKEFLAGS=-j`). That starts unlimited parallel jobs and can freeze the machine.

Load the new environment:

{{cmd:ch-preps-settingenviron:6}}

> **Checkpoint:** Run `echo $LFS $LFS_TGT $MAKEFLAGS` and `whoami`. You should see `/mnt/lfs x86_64-lfs-linux-gnu -j<jobs>` (for example `-j3`) and `lfs`.

### 3.6 About SBUs and test suites

- **SBU (Standard Build Unit):** Build times are given as multiples of how long the first package (Binutils pass 1) takes on your machine. If Binutils takes 3 minutes, a "10 SBU" package takes about 30 minutes. In this guide, times assume 4 cores (except Binutils pass 1). With `-j3` and 6 GB, expect yours to be roughly a third longer for the big packages.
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

The book's command passes `MAKEFLAGS="-j$(nproc)"` into the chroot. **On 6 GB, change both `$(nproc)` values to your `<jobs>` number** before running it, for example `MAKEFLAGS="-j3"` and `TESTSUITEFLAGS="-j3"`, and add a line `NINJAJOBS="3"` next to them so Meson/Ninja builds follow the same limit. The book's version:

{{cmd:ch-tools-chroot:0}}

> **Pro tip:** Appendix A has a ready-made `lfs-enter.sh` script with the 6 GB settings already filled in (`-j3`, plus `NINJAJOBS`). Using it from the start saves retyping this command every session.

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

> **Pro tip:** **Make a backup now.** Everything up to this point takes hours, and Phase 7 changes the system in ways that are hard to undo. A backup lets you start over from here in minutes. (In a VM, a snapshot works just as well, and it's faster.)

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

> **Warning:** **Memory hot spots on 6 GB.** Watch these packages: **GCC** (the biggest: build and test with your `<jobs>` value, and drop to `-j2` if anything is killed), **Glibc**, **Binutils** and the **Linux kernel**. Before starting GCC, close everything else and check `free -h` shows plenty of free swap. A failure that only says `Killed` or `Error 137` is a memory problem, not a broken package (Phase 1.8).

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

> **Warning:** **Check the prompt first.** It must read `(lfs chroot)`. If you run the `cat > /etc/fstab` command in an openSUSE window by mistake, it **replaces openSUSE's own fstab**, and openSUSE drops into emergency mode on its next boot (its Btrfs subvolume lines are gone). (Appendix B explains how to recover.) Also, **never paste the example values below as-is**. The UUIDs in this guide are samples; yours come from `blkid`.

This file tells the system which filesystems to mount at boot. Use your real partition names from Phase 1.

> **Pro tip:** Use **UUIDs** instead of device names such as `/dev/sdb3`. Device names can change when disks are added or when the disk moves to another computer (your LFS disk might be `/dev/sdb` under the host but `/dev/sda` when LFS boots by itself). UUIDs never change. Find them **on the host** (open a second terminal outside the chroot) with `lsblk -o NAME,UUID,PARTUUID,FSTYPE`, or inside the chroot with `blkid`.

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

2. **If you'll boot-test in the QEMU/KVM test VM from Phase 0**, add the VM drivers (virtio disk, network, and so on) as built-in options. They're small and harmless on real hardware, so it's worth doing even though the build itself runs on openSUSE:

```bash
make kvm_guest.config
```

3. Open the menu editor and check the required settings listed below:

{{cmd:ch-bootable-kernel:1}}

> **Side note:** Navigating `menuconfig`: use the arrow keys to move, **Enter** to open a submenu, **Space** to cycle an option (`[*]` = built in, `<M>` = module, `[ ]` = off), `/` to **search** by option name (for example, type `/` then `DEVTMPFS`), and **Esc Esc** to go back. When you exit, answer **Yes** to save.

**Required settings.** The option name is in `[BRACKETS]` at the end of each line. Search for it with `/` if you can't find it in the menus.

{{out:ch-bootable-kernel:2}}

**If you boot with UEFI**, also enable:

{{out:ch-bootable-kernel:6}}

**If your LFS disk is a USB drive** (a USB stick, SD card reader, or external SSD), build these in as `[*]`. Without an initramfs, the kernel can't reach a USB root disk otherwise:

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

> **Warning:** Don't copy your host's kernel configuration (openSUSE's `/boot/config-*`) as a shortcut. openSUSE builds most drivers as modules and loads them with an initramfs (dracut). Without an initramfs, that configuration usually won't boot LFS.

> **Pro tip:** Before you leave `menuconfig`, use `/` to confirm `EXT4_FS=y` and the driver for your disk: `SATA_AHCI=y` for most SATA disks and VirtualBox, `BLK_DEV_NVME=y` for NVMe, `VIRTIO_BLK=y` for QEMU/KVM. For the network card: `E1000`/`E1000E` for VirtualBox/Intel, or `VIRTIO_NET` for KVM.

When you exit `menuconfig`, choose **Yes** to save. The file must be named `.config` (the default). Then confirm your key settings:

```bash
grep -E '^CONFIG_(EXT4_FS|EFI_STUB|USB_STORAGE|USB_XHCI_HCD|BLK_DEV_SD)=' .config
```

Every line that applies to your setup must end in `=y`.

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

### 9.3 Install GRUB and create its menu

> **Warning:** Installing a boot loader can make a computer unbootable if you do it wrong. If Tachyon Node is on a **disk that stays inside the openSUSE machine**, read **Option C** below first. It lets openSUSE's existing boot loader start Tachyon Node, which is the safest choice. On a **separate disk you'll unplug or move** (a USB SSD, for example), Options A and B are safe as long as you point them at that disk.

> **Warning:** LFS can't do **Secure Boot**. Turn Secure Boot off in your firmware (or VM) settings.

**Option A — BIOS boot.** This writes GRUB to the LFS disk. Check the disk name with `lsblk` inside the chroot (the same name openSUSE uses), for example `/dev/sdX`:

```bash
grub-install /dev/sdX --target=i386-pc
```

**Option B — UEFI boot.** Make sure the LFS disk's ESP is mounted at `/boot/efi`: `findmnt /boot/efi` must show the LFS disk's first partition, **not** the openSUSE machine's own EFI partition. Then:

{{cmd:ch-bootable-grub:2}}

> **Side note:** `--removable` puts GRUB at the standard fallback path `EFI/BOOT/BOOTX64.EFI`, which firmware finds automatically, so no boot-menu entry is needed. If you build for both BIOS and UEFI, you can run both Option A and Option B. They share the same configuration file.

> **Pro tip:** If `grub-install` in the chroot fails with "failed to get canonical path", `/dev` isn't bind-mounted into the chroot (step 6.2). As an alternative for the BIOS part, openSUSE's own GRUB can install the BIOS boot code for Tachyon Node from the host. Install `grub2-i386-pc` with zypper, then run `grub2-install --target=i386-pc --boot-directory=$LFS/boot /dev/sdX`. It uses Tachyon Node's `grub.cfg` and doesn't touch openSUSE's own boot setup. Don't run `grub2-mkconfig` or `update-bootloader` for this.

**Create the GRUB menu** (`/boot/grub/grub.cfg`). The book's version uses fixed disk numbers:

{{cmd:ch-bootable-grub:6}}

**Recommended version:** find the partition by UUID, so it keeps working no matter how disks are numbered. Replace `<UUID>` with the **filesystem UUID** and `<PARTUUID>` with the **partition UUID** of the LFS root partition (from `lsblk -o NAME,UUID,PARTUUID` on the host):

```bash
cat > /boot/grub/grub.cfg << "EOF"
# Begin /boot/grub/grub.cfg
set default=0
set timeout=5

insmod part_gpt
insmod ext2
search --no-floppy --fs-uuid --set=root <UUID>
set gfxpayload=1024x768x32

menuentry "Tachyon Node (Linux 7.1.8-lfs-13.1-systemd)" {
        linux   /boot/vmlinuz-7.1.8-lfs-13.1-systemd root=PARTUUID=<PARTUUID> rootwait ro
}
EOF
```

Replace `<UUID>` with the `UUID` and `<PARTUUID>` with the `PARTUUID` that `blkid /dev/<xxx>` shows for your LFS root partition, removing the angle brackets. `rootwait` is essential for USB disks and harmless otherwise.

> **Side note:** Why two different IDs? GRUB searches by the **filesystem UUID**. The kernel, which has no initramfs, can only find its root partition by device name or by **PARTUUID** (the partition's own ID in the GPT table). `insmod ext2` loads GRUB's driver for all ext2/3/4 filesystems.

**Option C — dual boot with openSUSE's boot loader** (no `grub-install` from LFS at all).

Use this when Tachyon Node is on a disk that stays inside the openSUSE machine. First check which boot loader openSUSE uses, on the **host** (a host window, not the chroot):

```bash
ls /boot/grub2/grub.cfg 2>/dev/null && echo "classic GRUB 2"
command -v sdbootutil >/dev/null && echo "systemd-boot / GRUB2-BLS (sdbootutil)"
```

**If openSUSE uses classic GRUB 2**, add an entry to `/etc/grub.d/40_custom` and regenerate openSUSE's menu:

```bash
cat >> /etc/grub.d/40_custom << "EOF"
menuentry "Tachyon Node (LFS 13.1-systemd)" {
        insmod part_gpt
        insmod ext2
        search --no-floppy --fs-uuid --set=root <UUID>
        linux   /boot/vmlinuz-7.1.8-lfs-13.1-systemd root=PARTUUID=<PARTUUID> rootwait ro
}
EOF
grub2-mkconfig -o /boot/grub2/grub.cfg
```

> **Side note:** On UEFI, openSUSE's menu file may live at `/boot/efi/EFI/opensuse/grub.cfg` and simply load `/boot/grub2/grub.cfg`; regenerating `/boot/grub2/grub.cfg` is still the right step. `update-bootloader --refresh` does the same through openSUSE's own tooling.

**If openSUSE uses systemd-boot or GRUB2-BLS** (the `sdbootutil` line printed), don't edit openSUSE's boot entries by hand. Use **Option B** to put GRUB on the Tachyon Node disk's own ESP, then pick that disk from your firmware's one-time boot menu (often `F12`, `F11` or `Esc` at power-on).

> **Pro tip:** If LFS won't boot, you'll land at a `grub>` prompt or see a kernel error. Nothing on your disks is damaged. Boot openSUSE (or its install/rescue ISO), mount the LFS partition, re-enter the chroot (Appendix A) and fix the configuration. Appendix B lists common boot errors.

---

## Phase 10 — The End and First Boot (Book Chapter 11)

### 10.1 Create release files

These files identify your system. Many programs read `/etc/os-release`. You'll customize them for your own distro in Phase 11.

{{cmd:ch-finish-theend:0}}

{{cmd:ch-finish-theend:1}}

{{cmd:ch-finish-theend:2}}

### 10.2 Final checklist before rebooting

- [ ] Root password set (`passwd root`, done in the Shadow step)
- [ ] `/etc/fstab` uses the correct UUIDs or partitions
- [ ] Kernel is in `/boot`, and `grub.cfg` points to it with the correct `root=`
- [ ] Temporary `/etc/resolv.conf` (if you created one) is deleted
- [ ] Disk and filesystem drivers are **built into** the kernel
- [ ] `grub.cfg` has `rootwait` if the LFS disk is USB
- [ ] `/boot/efi/EFI/BOOT/BOOTX64.EFI` exists (UEFI)
- [ ] Secure Boot is off
- [ ] You have a backup or VM snapshot

### 10.3 Leave the chroot and unmount everything

{{cmd:ch-finish-reboot:0}}

On the host, as root (check `echo $LFS` first). If you mounted the ESP, unmount it before the others:

```bash
mountpoint -q $LFS/boot/efi && umount -v $LFS/boot/efi
```

{{cmd:ch-finish-reboot:1}}

{{cmd:ch-finish-reboot:3}}

Now boot Tachyon Node. Either boot-test it in the small test VM from Phase 0.3 first (recommended), or reboot the machine and choose Tachyon Node from the GRUB menu (Option C) or the firmware's boot menu (Options A/B).

```bash
systemctl reboot
```

### 10.4 First login and quick checks

You'll see a text `login:` prompt. Log in as `root` with the password you set. Then run a few checks:

```bash
cat /etc/os-release        # shows your system name
uname -r                   # 7.1.8
ip addr                    # your network interface should have an IP address
ping -c 3 linuxfromscratch.org
systemctl --failed         # ideally lists 0 failed units
```

Create an everyday user account and don't work as root:

```bash
useradd -m -G users,wheel -s /bin/bash <yourname>
passwd <yourname>
```

> **Checkpoint:** **Congratulations — you've built Linux from scratch.** Consider registering at https://www.linuxfromscratch.org/cgi-bin/lfscounter.php (the book's "Get Counted" page).

---

## Phase 11 — From LFS to Tachyon Node (Beyond the Book)

LFS gives you a *foundation*. A distribution that other people can install and use needs more: useful software, a way to install and update packages, a way to install the system itself, and license compliance. This phase is a roadmap. The details come from the companion book, **Beyond Linux From Scratch (BLFS)**, at https://www.linuxfromscratch.org/blfs/.

### 11.1 Give it an identity

Replace the book's release files from Phase 10 with Tachyon Node's identity. Many tools read `/etc/os-release`. Run these inside the chroot (or on the booted system as root):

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
- **Your own scripts:** turn each package section of this guide into a script (`build-binutils-pass1.sh`, and so on) and keep them in Git. Put the 6 GB job settings (`MAKEFLAGS`, `NINJAJOBS`) in one shared file that every script sources, so a bigger build machine later only needs one change.
- **The Open Build Service (OBS):** openSUSE's build.opensuse.org can build RPMs from spec files on SUSE's servers. It can't build Tachyon Node itself (its build roots are SUSE systems), but it's worth knowing about if Tachyon Node adopts RPM.

### 11.5 Make it generic enough for other computers

Some of what you built is tuned to *your* machine:

- **GMP** optimizes itself for your CPU. For distribution, rebuild it with the book's generic option (`--host=none-linux-gnu`).
- **The kernel** only includes drivers for your hardware (or VM). For other machines, enable a much broader set of drivers as modules and add an **initramfs** (BLFS) so those modules can load at boot.
- **Machine identity:** every installation needs its own machine ID. Before packaging your system for others, empty it so each machine generates a new one on first boot: `echo uninitialized > /etc/machine-id`. Remove SSH host keys (if you installed OpenSSH) and your personal passwords and user accounts.

### 11.6 Ways to distribute your system

| Method | How it works | Difficulty |
|---|---|---|
| **Virtual disk image** | Build in a VM, clean it up (11.5), then share the disk file (`.qcow2`, `.vdi`, `.vmdk`, or raw `.img` via `qemu-img convert`) | Easiest |
| **Root filesystem tarball** | Users partition a disk, extract your tarball, edit `fstab`, and install GRUB (a manual install, done by hand) | Moderate |
| **Installable / live ISO** | A bootable ISO with an initramfs, a compressed root filesystem (squashfs) and an installer script. Built with `grub-mkrescue` and `xorriso` (BLFS `libisoburn`) | Advanced |

On 6 GB, compress with a fixed thread count (`XZ_OPT=-T2`) so xz doesn't compete with everything else for memory. A root filesystem tarball can be created on the host from an **unmounted-from-chroot** LFS partition, leaving out the sources and the virtual filesystems:

```bash
cd $LFS
XZ_OPT=-T2 tar --exclude=./sources --exclude=./lost+found \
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

| Stage | What it adds | Notes for 6 GB |
|---|---|---|
| A. Getting online | `make-ca`, `p11-kit`, `wget`/`curl`, `sudo`, `openssh` | Small packages; normal job count |
| B. Hardware support | `linux-firmware`, CPU microcode, `pciutils`, `usbutils`, an **initramfs**, a broader generic kernel | Kernel rebuild with many modules; fine at `-j3` |
| C. Networking | `NetworkManager` or `iwd`/`wpa_supplicant` | — |
| D. Graphics stack | Mesa, Wayland and/or Xorg | Mesa and LLVM are heavy; LLVM may need `-j2` |
| E. Desktop | To be decided for Tachyon Node | Qt/KDE and WebKit-based apps are the heaviest builds in BLFS; plan swap and `-j2` |
| F. Applications | Tachyon Node's application set (to be decided) | Rust-based packages (`rustc`, Firefox) need extra care on 6 GB |
| G. Packaging and release | Package format (likely RPM), installer, image export, first-boot setup | — |

> **Pro tip:** Until Part 2 exists, two steps are worth doing on the booted base: install **make-ca** and **wget** from BLFS first (HTTPS downloads fail without trusted certificates), and keep `$LFS/sources` and your notes. Part 2 starts from exactly the system this guide produces.

---

## Appendix A — Resuming After a Reboot (Copy-and-Paste Checklist)

Use this whenever you come back to the build after a reboot or in a new terminal.

**If you're in Phases 1–3:**

```bash
su -
echo $LFS                       # must print /mnt/lfs (set it in /root/.profile)
mountpoint $LFS || mount -v -t ext4 /dev/<xxx> $LFS
```

**If you're in Phases 4–5:**

```bash
su -
mountpoint $LFS || mount -v -t ext4 /dev/<xxx> $LFS
swapon --show                   # the LFS swap must be listed; if not: swapon /dev/<yyy>
su - lfs
echo $LFS $LFS_TGT $MAKEFLAGS    # /mnt/lfs x86_64-lfs-linux-gnu -j3
```

**If you're in Phases 6–9:** save this script as `/root/lfs-enter.sh` on the host, edit the partition name, and run it as root with `bash /root/lfs-enter.sh`:

```bash
#!/bin/bash
# Mounts the LFS partition + virtual filesystems, then enters the chroot.
export LFS=/mnt/lfs
umask 022
LFS_PART=/dev/<xxx>             # <-- your LFS root partition
LFS_SWAP=/dev/<yyy>             # <-- your LFS swap partition
JOBS=3                          # <-- your <jobs> number (Phase 1.8)

mountpoint -q $LFS         || mount -v -t ext4 $LFS_PART $LFS
swapon --show=NAME --noheadings | grep -q "$(realpath $LFS_SWAP)" || swapon -v $LFS_SWAP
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

> **Side note:** The mount commands and the `chroot` command are the same ones used in Phase 6. The script just checks what's already mounted first, so it's safe to run more than once. It also switches on the build swap and passes the 6 GB job settings (`MAKEFLAGS`, `TESTSUITEFLAGS` and `NINJAJOBS`) into the chroot.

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
| `Killed signal terminated program cc1plus`, `Error 137`, or just `Killed` | Out of memory (6 GB) | Phase 1.8: check swap, rebuild that package from a fresh unpack with `make -j2` |
| The whole machine freezes for minutes during GCC | Heavy swapping | Wait it out, or reduce `-j`. Close the desktop and browser during Phases 4, 5 and 7 |
| Root's prompt on openSUSE looks plain (`-bash-5.3#`) | `/etc/bash.bashrc` is still moved aside from Phase 3.3 | `mv -v /etc/bash.bashrc.NOUSE /etc/bash.bashrc` |
| `mkfs`, `groupadd` or `sfdisk`: command not found | Became root with `su` instead of `su -` | `exit`, then `su -` |
| openSUSE boots into **emergency mode** ("Dependency failed for Local File Systems") | LFS's fstab was written into openSUSE's `/etc/fstab` by mistake | Restore it from your backup copy, or rebuild it (Appendix D) |
| `chroot`: "Permission denied" or odd denials only on openSUSE | SELinux (default on new Leap 16 and Tumbleweed installs) blocking an action | Check `ausearch -m avc -ts recent`. LFS builds normally work in enforcing mode; for a one-off test, `setenforce 0`, then `setenforce 1` afterwards |
| Firmware doesn't list the USB drive, or says "no boot file found" | Leftover installer signatures, or the firmware can't boot the card reader | `wipefs /dev/sdX` (look for `iso9660`), turn off Fast Boot, try a USB flash drive |
| `grub-install`: "multiple partition labels" | Leftover signature from an old installer image | Remove only the stray signature, for example `wipefs --backup --offset 0x8001 /dev/sdX` for `iso9660`, then retry |
| Clock skew warnings during build | The host clock changed | Harmless. Rerun `make` if a build stops |

> **Pro tip:** When asking for help (for example on the `lfs-support` mailing list or the IRC channel `#lfs-support` on irc.libera.chat), include the book version (13.1-systemd), your host (openSUSE Leap or Tumbleweed and its snapshot date, with GCC and Binutils versions, and that the machine has 6 GB of RAM), the version-check output, the package and step, the **full** error message, and any changes you made.

## Appendix C — Quick Reference

| Item | Value |
|---|---|
| Book version | LFS 13.1-systemd (September 1, 2026) |
| Mount point | `/mnt/lfs` (`$LFS`) |
| Target triplet | `x86_64-lfs-linux-gnu` (`$LFS_TGT`) |
| Sources directory | `$LFS/sources` on the host, `/sources` in the chroot |
| Key versions | Linux 7.1.8, GCC 16.2.0, Glibc 2.44, Binutils 2.47, Systemd 261.2, GRUB 2.14 |
| Distribution | Tachyon Node (`ID=tachyon-node`, hostname `tachyon`) |
| Host | openSUSE Leap 16.0 or Tumbleweed, 6 GB RAM |
| Parallel jobs | `-j3` (`MAKEFLAGS`, `TESTSUITEFLAGS`, `NINJAJOBS`); `-j2` for a package that runs out of memory |
| Swap | 8 GiB partition on the Tachyon Node disk |
| Build user | `lfs` (Phases 4–5 only) |
| Test user | `tester` (Phases 6–7, deleted afterward) |
| Official book | https://www.linuxfromscratch.org/lfs/downloads/stable-systemd/LFS-BOOK-13.1-NOCHUNKS.html |
| Errata | https://www.linuxfromscratch.org/lfs/errata/13.1-systemd/ |
| Next steps | Part 2 (BLFS), https://www.linuxfromscratch.org/blfs/ |

## Appendix D — Recovering openSUSE After an fstab Mix-up

If an LFS command was run in an openSUSE window by mistake and replaced `/etc/fstab`, openSUSE stops in **emergency mode** at boot. Its files are fine. Only that one text file is wrong. openSUSE's fstab is longer than most because of its Btrfs subvolumes, so a backup copy makes this much easier.

> **Pro tip:** Before starting LFS, save openSUSE's working fstab: `cp -v /etc/fstab /root/fstab.opensuse-original`. Recovery is then a single command: `cp -v /root/fstab.opensuse-original /etc/fstab`.

Without a backup:

1. At "Give root password for maintenance", type openSUSE's root password.
2. If `/` is mounted read-only, make it writable with `mount -o remount,rw /`.
3. Look at the damage and at openSUSE's real filesystems:
   ```bash
   cp -v /etc/fstab /etc/fstab.broken
   lsblk -f
   btrfs subvolume list /
   ```
4. Check Snapper for an older copy first. Snapper takes a snapshot before every `zypper` run, and each holds the fstab of that moment. Pick the newest snapshot from **before** the mistake:
   ```bash
   snapper list
   ls /.snapshots/<number>/snapshot/etc/fstab && cat /.snapshots/<number>/snapshot/etc/fstab
   cp -v /.snapshots/<number>/snapshot/etc/fstab /etc/fstab
   ```
5. If there's no usable snapshot, rewrite the file by hand. A default openSUSE install has a root line, one line per Btrfs subvolume (all on the **same** UUID), an EFI line and often a swap line. For example (use your own UUIDs from `lsblk -f` and the subvolume names from step 3):
   ```bash
   cat > /etc/fstab << "EOF"
   UUID=<btrfs-uuid>  /            btrfs  defaults                  0 0
   UUID=<btrfs-uuid>  /home        btrfs  subvol=/@/home            0 0
   UUID=<btrfs-uuid>  /var         btrfs  subvol=/@/var             0 0
   UUID=<btrfs-uuid>  /root        btrfs  subvol=/@/root            0 0
   UUID=<btrfs-uuid>  /.snapshots  btrfs  subvol=/@/.snapshots      0 0
   UUID=<efi-uuid>    /boot/efi    vfat   utf8                      0 2
   EOF
   ```
   Add one line for each other subvolume `btrfs subvolume list /` shows under `@/` (for example `/opt`, `/srv`, `/usr/local`, `/boot/grub2/x86_64-efi`), plus swap if there is one.
6. Test before rebooting: `systemctl daemon-reload`, `findmnt --verify`, `mount -a`. Then `systemctl reboot`.

---

*Credits: This guide follows **Linux From Scratch, Version 13.1-systemd**, created by Gerard Beekmans (managing editor Bruce Dubbs) and the LFS team. Commands are taken from the book under the MIT License; the LFS book text itself is under a Creative Commons license. The explanations, notes, tips, openSUSE-specific and 6 GB guidance, and Tachyon Node material in this guide are original. Tachyon Node is not affiliated with SUSE or the openSUSE Project. Please support the project at https://www.linuxfromscratch.org/.*
