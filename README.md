# Tachyon Node

[![License: GPL v2](https://img.shields.io/badge/License-GPL_v2-blue.svg)](LICENSE)

**A Linux distribution built from source with Linux From Scratch 13.1 (systemd), using openSUSE Leap 16.1 on WSL2 as the build host.** Tachyon Node is a sister project to [IPRPS OS](https://github.com/chiitascaran-collab/iprps-linux-distro) and is built on the same Windows PC.

> **Status: planning and Part 1 (the LFS base).** The Part 1 guidebook is written. Part 2 (BLFS: desktop and apps) is not started; the desktop and the app set are still to be decided.

## At a glance

| | |
|---|---|
| Base | LFS 13.1-systemd, built from source (not a SUSE derivative: no `ID_LIKE=suse`) |
| Build host | openSUSE Leap 16.1 in WSL2, moved to the external 500 GB SSD on drive **H:** (IPRPS OS builds on **G:**) |
| Build disk | a 80 GB image, `/root/tachyon-node.img`, inside openSUSE: GPT with a 512 MiB ESP, 1 MiB BIOS boot, ext4 root, 4 GiB swap |
| Boots on | UEFI and legacy BIOS, 64-bit Intel and AMD |
| Identity | `NAME="Tachyon Node"`, `ID=tachyon-node`, hostname `tachyon`, version 0.1 |
| Testing | QEMU inside openSUSE (VNC on `localhost:5901`; IPRPS uses 5900), then a USB stick written with Rufus in DD mode |

## Repository layout

| Path | Contents |
|---|---|
| `docs/Tachyon-Node-LFS-Guidebook.md` / `.docx` | **Guidebook Part 1: the LFS base** (openSUSE on WSL2 edition). Phase 0 sets up Windows, WSL and the SSD; Phases 1 to 8 follow LFS chapters 2 to 9; then the kernel, boot loader and first boot |
| `build-host/partition-lfs-disk.sh` | Creates, partitions, formats and mounts the build disk (guidebook 1.4, 1.5 and 1.7). `--image FILE` for the WSL disk image, or a real disk; `--dry-run` shows the plan; refuses Windows drives, WSL's own disks and the IPRPS image's loop device |
| `tools/guidebook/` | The sources the guidebook is generated from: `tachyon-lfs-template.md` (the guide's own text) and `notes.py` (per-package notes, keyed by LFS book section) |
| `ml-ai/` | **Tachyon Node ML AI**: a desktop app for Windows, macOS and Linux that trains models, saves them as GGUF and runs them locally ([readme](ml-ai/README.md)) |
| `LICENSE`, `LICENSES/`, `NOTICE.md` | Licensing: this project's GPL v2, and the LFS book's licenses |
| `docs/archive/native-opensuse-host/` | The earlier edition of the guidebook for a native openSUSE host, with its template and notes |

## Building

1. Read **[docs/Tachyon-Node-LFS-Guidebook.md](docs/Tachyon-Node-LFS-Guidebook.md)** from Phase 0. Every command says which window it runs in.
2. Copy `build-host/partition-lfs-disk.sh` into openSUSE (the guidebook uses `/root/partition-lfs-disk.sh`) and run it with `--dry-run` first.
3. IPRPS OS and Tachyon Node share one WSL VM: use `wsl --terminate <distro>` rather than `wsl --shutdown`, and halve `make -j` when both are compiling.

## Regenerating the guidebook

The guidebook is generated from the LFS 13.1 book (`lfs-book/lfs`, tag `r13.1`) plus the files in `tools/guidebook/`, then converted to Word. Edit the template or `notes.py`, not the generated Markdown.

## License

Tachyon Node's own work in this repository (the guidebook, scripts and generator sources) is © 2026 Mythical Legends Publishing, LLC and free software under the **GNU General Public License, version 2** ([LICENSE](LICENSE)). Files carry an `SPDX-License-Identifier: GPL-2.0-only` line where the format allows. Commands reproduced from the LFS book are under the MIT license; see [NOTICE.md](NOTICE.md).

## Credits

Built on [Linux From Scratch](https://www.linuxfromscratch.org/) by Gerard Beekmans and the LFS team. Commands in the guidebook come from the LFS book; the explanations and notes are this project's own.
