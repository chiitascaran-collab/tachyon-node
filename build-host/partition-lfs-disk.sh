#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
# =============================================================================
#  Tachyon Node: create, partition, format and mount the LFS disk
#  Guidebook Phase 1.4 (disk), 1.5 (filesystems) and 1.7 (mount)
#
#  Recommended layout (GPT):
#    1  512 MiB   EFI System        FAT32, the ESP            (UEFI boot)
#    2    1 MiB   BIOS boot         not formatted, for GRUB   (BIOS boot on GPT)
#    3   30 GiB+  Linux filesystem  ext4, the LFS root (/)    (always)
#    4    4 GiB   Linux swap        swap for Tachyon Node     (recommended)
#
#  Two ways to use it:
#   * WSL (the guidebook's way): build in a disk-image file inside the
#     openSUSE WSL distro. The script creates the file, attaches it as a loop
#     device (/dev/loopN) and lays the partitions out inside it.
#   * A real disk: a second disk on a Linux machine, or a whole disk attached
#     to WSL with `wsl --mount <disk> --bare`.
#
#  THIS SCRIPT ERASES THE TARGET. It shows the plan and does nothing until you
#  type the target back to confirm. It refuses to touch WSL's own virtual
#  disks, the disk the running system lives on, anything mounted, and loop
#  devices attached from another WSL distro (such as the IPRPS build's image).
#
#  Usage (as root: `sudo -i` in WSL, `su -` elsewhere):
#    ./partition-lfs-disk.sh --image /root/tachyon-node.img [options]
#    ./partition-lfs-disk.sh [options] [/dev/sdX]
#
#  Options:
#    --image FILE       Create FILE as a new disk image and use it (WSL).
#                       FILE must not exist yet, and must live inside Linux,
#                       not under a Windows drive such as /mnt/c or /mnt/h.
#    --image-size SIZE  Size of the new image. Default: 80GiB
#    --root-size SIZE   LFS root partition size, e.g. 30GiB, or "rest" to fill
#                       the space left after the other three.
#                       Default: "rest" with --image, 30GiB on a real disk
#    --swap-size SIZE   Swap partition size. Default: 4GiB
#    --lfs DIR          Mount point. Default: $LFS, or /mnt/lfs if unset
#    --ids-file FILE    Where to save the partition IDs.
#                       Default: /root/tachyon-disk-ids.txt
#    --no-mount         Partition and format only; don't mount
#    --dry-run          Show the plan and the commands, change nothing
#    -h, --help         Show this help
# =============================================================================
set -euo pipefail

ROOT_SIZE=""
SWAP_SIZE="4GiB"
IMAGE=""
IMAGE_SIZE="80GiB"
LFS_DIR="${LFS:-/mnt/lfs}"
IDS_FILE="/root/tachyon-disk-ids.txt"
DO_MOUNT=1
DRY_RUN=0
DISK=""

ESP_SIZE_MIB=512
BIOS_SIZE_MIB=1
BIOS_BOOT_GUID="21686148-6449-6E6F-744E-656564454649"

red()   { printf '\033[1;31m%s\033[0m\n' "$*"; }
green() { printf '\033[1;32m%s\033[0m\n' "$*"; }
bold()  { printf '\033[1m%s\033[0m\n' "$*"; }
die()   { red "ERROR: $*" >&2; exit 1; }
usage() { sed -n '/^#  Usage/,/^# =====/{/^# =====/d;s/^# \{0,2\}//;p}' "$0"; exit 0; }
settle() { if command -v udevadm >/dev/null 2>&1; then udevadm settle || true; else sleep 1; fi; }

run() {
    # Print each command, and only execute it outside dry-run.
    printf '  + %s\n' "$*"
    [ "$DRY_RUN" -eq 1 ] || "$@"
}

# Convert "30GiB", "512MiB", "1TiB", "30G", "8g" to MiB. Fail if invalid.
to_mib() {
    local v="${1,,}" n u
    [[ "$v" =~ ^([0-9]+)(m|mib|g|gib|gb|t|tib|tb)$ ]] || return 1
    n="${BASH_REMATCH[1]}"; u="${BASH_REMATCH[2]}"
    case "$u" in
        m|mib)    echo "$n" ;;
        g|gib|gb) echo $(( n * 1024 )) ;;
        t|tib|tb) echo $(( n * 1024 * 1024 )) ;;
    esac
}

human() { # MiB -> "30 GiB" / "512 MiB"
    local m="$1"
    if (( m >= 1024 && m % 1024 == 0 )); then echo "$(( m / 1024 )) GiB"
    elif (( m >= 1024 )); then awk -v m="$m" 'BEGIN{printf "%.1f GiB", m/1024}'
    else echo "$m MiB"; fi
}

# Partition N of a disk: sdb -> sdb3, nvme0n1 / mmcblk0 / loop0 -> ...p3
part() {
    case "$1" in
        *[0-9]|/dev/loop*) echo "${1}p$2" ;;
        *)      echo "${1}$2" ;;
    esac
}

is_wsl() { grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null; }

# ---------------------------------------------------------------- arguments --
while [ $# -gt 0 ]; do
    case "$1" in
        --image)      IMAGE="${2:?--image needs a file name}"; shift 2 ;;
        --image-size) IMAGE_SIZE="${2:?--image-size needs a value}"; shift 2 ;;
        --root-size)  ROOT_SIZE="${2:?--root-size needs a value}"; shift 2 ;;
        --swap-size)  SWAP_SIZE="${2:?--swap-size needs a value}"; shift 2 ;;
        --lfs)        LFS_DIR="${2:?--lfs needs a value}"; shift 2 ;;
        --ids-file)   IDS_FILE="${2:?--ids-file needs a value}"; shift 2 ;;
        --no-mount)   DO_MOUNT=0; shift ;;
        --dry-run)    DRY_RUN=1; shift ;;
        -h|--help)    usage ;;
        -*)           die "Unknown option: $1 (try --help)" ;;
        *)            [ -z "$DISK" ] || die "Give only one disk."; DISK="$1"; shift ;;
    esac
done

[ -z "$IMAGE" ] || [ -z "$DISK" ] || die "Give either --image FILE or a disk, not both."
[ -n "$ROOT_SIZE" ] || { if [ -n "$IMAGE" ]; then ROOT_SIZE="rest"; else ROOT_SIZE="30GiB"; fi; }

# ------------------------------------------------------------ preconditions --
[ "$(id -u)" -eq 0 ] || die "Run this as root (sudo -i in WSL, su - on a Linux PC)."

missing=()
for t in lsblk blkid sfdisk wipefs losetup mkfs.ext4 mkswap mkfs.fat findmnt truncate; do
    command -v "$t" >/dev/null 2>&1 || missing+=("$t")
done
if [ ${#missing[@]} -gt 0 ]; then
    die "Missing tools: ${missing[*]}
       On openSUSE: zypper install util-linux e2fsprogs dosfstools coreutils"
fi

if [ -z "$LFS_DIR" ] || [ "$LFS_DIR" = "/" ]; then die "The LFS mount point is empty or '/'. Refusing."; fi

SWAP_MIB="$(to_mib "$SWAP_SIZE")" || die "Bad --swap-size '$SWAP_SIZE' (use e.g. 8GiB)."
(( SWAP_MIB >= 1 )) || die "Swap size must be positive."
if [ "${ROOT_SIZE,,}" = "rest" ]; then
    ROOT_MIB=""
else
    ROOT_MIB="$(to_mib "$ROOT_SIZE")" || die "Bad --root-size '$ROOT_SIZE' (use e.g. 30GiB or rest)."
    (( ROOT_MIB >= 10240 )) || die "LFS needs at least 10 GiB for the root partition (30 GiB recommended)."
fi

WSL=0; is_wsl && WSL=1

# ------------------------------------------------- pick the target: image --
if [ -n "$IMAGE" ]; then
    [[ "$IMAGE" == /* ]] || IMAGE="$PWD/$IMAGE"
    [ ! -e "$IMAGE" ] || die "$IMAGE already exists. This script only creates new images, so it never erases one by accident.
       To start over, delete it yourself first (losetup -j $IMAGE must print nothing), or pick another name."
    imgdir="$(dirname "$IMAGE")"
    [ -d "$imgdir" ] || die "Folder $imgdir does not exist."
    dirfs="$(findmnt -no FSTYPE -T "$imgdir" 2>/dev/null || true)"
    case "$dirfs" in
        9p|v9fs|drvfs|fuse.drvfs|ntfs*|vfat|exfat|fuseblk)
            die "$imgdir is on a Windows drive or a Windows filesystem ($dirfs).
       Keep the image inside Linux, for example /root/tachyon-node.img.
       (In WSL, Linux itself already lives on the SSD once you've moved the distro there.)" ;;
    esac
    IMAGE_MIB="$(to_mib "$IMAGE_SIZE")" || die "Bad --image-size '$IMAGE_SIZE' (use e.g. 80GiB)."
    avail_mib=$(( $(df -Pk "$imgdir" | awk 'NR==2{print $4}') / 1024 ))
    DISK_MIB="$IMAGE_MIB"
    DISK_LABEL="$IMAGE (new ${IMAGE_SIZE} image file, attached as a loop device)"
    DISK="/dev/loopN"
else
# --------------------------------------------------- pick the target: disk --
    echo
    bold "Disks on this machine:"
    lsblk -d -e 7,11 -o NAME,SIZE,TYPE,TRAN,MODEL 2>/dev/null || lsblk -d -o NAME,SIZE,TYPE,MODEL
    echo
    bold "Everything, with filesystems and mount points:"
    lsblk -e 7,11 -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS 2>/dev/null || lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT
    echo
    if [ "$WSL" -eq 1 ]; then
        echo "This is WSL. The disks listed with ext4 or swap and no partitions are WSL's own"
        echo "virtual disks: the script refuses those. In WSL the guidebook uses --image instead."
    else
        echo "Your system disk is the one with mount points like / and /home."
        echo "The LFS disk is the EMPTY one, with nothing mounted."
    fi
    echo
    if [ -z "$DISK" ]; then
        read -r -p "Target disk for Tachyon Node (e.g. /dev/sdb, /dev/vdb, /dev/nvme1n1): " DISK
    fi
    [ -n "$DISK" ] || die "No disk given."
    [[ "$DISK" == /dev/* ]] || DISK="/dev/$DISK"
    [ -b "$DISK" ] || die "$DISK is not a block device."
    DISK="$(readlink -f "$DISK")"

    dtype="$(lsblk -dno TYPE "$DISK")"
    case "$dtype" in
        disk|loop) ;;
        *) die "$DISK is a '$dtype', not a whole disk. Give the disk (e.g. /dev/sdb), not a partition." ;;
    esac
    [ "$(lsblk -dno RO "$DISK" | tr -d ' ')" = "0" ] || die "$DISK is read-only."

    # Loop devices are shared by every WSL distro on the PC. A loop device whose
    # backing file isn't visible here was attached from another distro (for
    # example the IPRPS image in Debian), and its mounts are invisible here.
    if [ "$dtype" = "loop" ]; then
        back="$(losetup -nO BACK-FILE "$DISK" 2>/dev/null | sed 's/ *$//' || true)"
        back="${back% (deleted)}"
        if [ -z "$back" ]; then
            die "$DISK has no image attached. Use --image to create one."
        fi
        if [ ! -f "$back" ]; then
            die "$DISK is attached to $back, which doesn't exist in this distro.
       It was attached from another WSL distro (for example the IPRPS build in Debian),
       and may be in use there. Refusing."
        fi
        case "${back,,}" in
            *iprps*) die "$DISK is attached to $back, which looks like the IPRPS build's image. Refusing." ;;
        esac
    fi

    # Nothing on the disk may be mounted or used as swap.
    mounted="$(lsblk -nro NAME,MOUNTPOINTS "$DISK" 2>/dev/null | awk 'NF>1' || true)"
    [ -n "$mounted" ] || mounted="$(lsblk -nro NAME,MOUNTPOINT "$DISK" | awk 'NF>1' || true)"
    if [ -n "$mounted" ]; then
        red "Something on $DISK is in use:"
        echo "$mounted"
        die "Unmount it (and swapoff) first. If this is your system disk, you picked the WRONG disk."
    fi
    if swapon --show=NAME --noheadings 2>/dev/null | grep -q "^$DISK"; then
        die "$DISK (or a partition on it) is in use as swap. Refusing."
    fi

    # Refuse the disk that holds the running system, even if lsblk looked clean.
    for mp in / /boot /home /var /usr; do
        src="$(findmnt -nvo SOURCE "$mp" 2>/dev/null || true)"
        if [ -z "$src" ] || [ ! -b "$src" ]; then continue; fi
        pk="$(lsblk -no PKNAME "$src" 2>/dev/null | head -n1 || true)"
        if [ "/dev/$pk" = "$DISK" ] || [ "$src" = "$DISK" ]; then
            die "$DISK holds the running system's $mp. Refusing."
        fi
    done

    # WSL's own virtual disks (system.vhd, swap.vhdx, each distro's ext4.vhdx)
    # carry a filesystem straight on the whole disk, with no partition table.
    if [ "$WSL" -eq 1 ] && [ "$dtype" = "disk" ]; then
        # blkid probes the disk itself; lsblk's FSTYPE needs udev, which WSL may lack.
        wholefs="$(blkid -p -o value -s TYPE "$DISK" 2>/dev/null || true)"
        nparts="$(lsblk -nro TYPE "$DISK" | grep -c '^part$' || true)"
        if [ -n "$wholefs" ] && [ "$nparts" -eq 0 ]; then
            die "$DISK carries $wholefs directly on the whole disk. That is one of WSL's own virtual
       disks (the WSL system, its swap, or a distro such as openSUSE). Refusing.
       In WSL, build in a disk image instead: --image /root/tachyon-node.img"
        fi
        model="$(lsblk -dno MODEL "$DISK" 2>/dev/null | sed 's/ *$//' || true)"
        if [ "$model" = "Virtual Disk" ] && [ "$nparts" -eq 0 ] && [ -z "$wholefs" ]; then
            red "Note: $DISK is a Hyper-V virtual disk. Make sure it's one you attached yourself."
        fi
    fi

    DISK_BYTES="$(lsblk -bdno SIZE "$DISK" | tr -d ' ')"
    DISK_MIB=$(( DISK_BYTES / 1024 / 1024 ))
    model="$(lsblk -dno MODEL "$DISK" 2>/dev/null | sed 's/ *$//' || true)"
    tran="$(lsblk -dno TRAN "$DISK" 2>/dev/null | tr -d ' ' || true)"
    DISK_LABEL="$DISK  ($(human "$DISK_MIB")${model:+, $model}${tran:+, $tran})"
fi

# ---------------------------------------------------------------- sizes --
# 1 MiB alignment at the start, ESP, BIOS boot, and 2 MiB at the end for the
# backup GPT and rounding.
OVERHEAD_MIB=$(( 1 + ESP_SIZE_MIB + BIOS_SIZE_MIB + 2 ))
if [ -z "$ROOT_MIB" ]; then
    # "rest": root takes what's left after swap, so swap stays partition 4
    # at the end of the disk, as in the guidebook.
    ROOT_MIB=$(( DISK_MIB - OVERHEAD_MIB - SWAP_MIB ))
    (( ROOT_MIB >= 10240 )) || die "The target is too small: only $(human "$ROOT_MIB") would be left for LFS (need 10 GiB, 30 GiB recommended)."
    ROOT_IS_REST=1
else
    NEED_MIB=$(( OVERHEAD_MIB + ROOT_MIB + SWAP_MIB ))
    (( NEED_MIB <= DISK_MIB )) || die "The target is $(human "$DISK_MIB"), but this layout needs $(human "$NEED_MIB"). Use a smaller --root-size or --root-size rest."
    ROOT_IS_REST=0
fi

P1="$(part "$DISK" 1)"; P2="$(part "$DISK" 2)"; P3="$(part "$DISK" 3)"; P4="$(part "$DISK" 4)"

# Swap: inside WSL the LFS swap partition is only formatted. WSL manages its
# own swap (.wslconfig); the partition is for Tachyon Node once it boots.
DO_SWAPON=1; [ "$WSL" -eq 1 ] && DO_SWAPON=0

# --------------------------------------------------------------- show plan --
existing=""
[ -n "$IMAGE" ] || existing="$(wipefs -n "$DISK" 2>/dev/null | tail -n +2 || true)"

echo
bold "==================== PLANNED LAYOUT ===================="
printf '  Target:   %s\n' "$DISK_LABEL"
printf '  Table:    GPT (new; replaces whatever is there)\n'
printf '  Boots on: UEFI and BIOS PCs (both partitions are created)\n'
[ "$WSL" -eq 1 ] && printf '  Host:     WSL\n'
echo
[ -n "$IMAGE" ] && echo "  (loopN is the loop device number the system picks, usually loop0)"
printf '  %-16s %-10s %-17s %-8s %s\n' "Partition" "Size" "Type" "Format" "Use"
printf '  %-16s %-10s %-17s %-8s %s\n' "$P1" "512 MiB"  "EFI System"       "FAT32"  "ESP (UEFI boot)"
printf '  %-16s %-10s %-17s %-8s %s\n' "$P2" "1 MiB"    "BIOS boot"        "none"   "GRUB core (BIOS boot)"
printf '  %-16s %-10s %-17s %-8s %s\n' "$P3" "$(human "$ROOT_MIB")$([ "$ROOT_IS_REST" -eq 1 ] && echo '*')" "Linux filesystem" "ext4" "LFS root, mounted on $LFS_DIR"
printf '  %-16s %-10s %-17s %-8s %s\n' "$P4" "$(human "$SWAP_MIB")" "Linux swap"   "swap"   "swap for Tachyon Node"
[ "$ROOT_IS_REST" -eq 1 ] && echo "  * approximately: the rest of the space"
echo
if [ -n "$existing" ]; then
    red "  Existing signatures on $DISK that will be ERASED:"
    while IFS= read -r l; do echo "    $l"; done <<< "$existing"
    echo
fi
if [ -n "$IMAGE" ] && (( avail_mib < IMAGE_MIB )); then
    red "  Note: only $(human "$avail_mib") free where the image goes. The file starts small"
    red "  and grows as LFS fills it, so free up space before Phase 7."
    echo
fi
if [ "$DO_MOUNT" -eq 1 ]; then
    echo "  Afterwards: mount $P3 on $LFS_DIR, chown root:root, chmod 755"
else
    echo "  Afterwards: nothing is mounted (--no-mount)"
fi
if [ "$DO_SWAPON" -eq 1 ]; then
    echo "              and turn on swap ($P4)"
else
    echo "              (the swap partition is formatted but not turned on: WSL uses its own swap)"
fi
echo "  Partition IDs are saved to $IDS_FILE"
bold "========================================================"
echo

if [ "$DRY_RUN" -eq 1 ]; then
    green "DRY RUN: nothing will be changed. These are the commands that would run:"
else
    if [ -n "$IMAGE" ]; then
        read -r -p "To create the image, type its path exactly ($IMAGE): " answer
        [ "$answer" = "$IMAGE" ] || die "Confirmation did not match. Nothing was changed."
    else
        red "EVERYTHING ON $DISK WILL BE DESTROYED."
        read -r -p "To continue, type the disk path exactly ($DISK): " answer
        [ "$answer" = "$DISK" ] || die "Confirmation did not match. Nothing was changed."
        read -r -p "Last chance. Type YES in capitals to erase $DISK: " answer
        [ "$answer" = "YES" ] || die "Not confirmed. Nothing was changed."
    fi
fi

# ------------------------------------------------ 1.4 create / partition --
if [ -n "$IMAGE" ]; then
    echo; bold "[1/4] Creating the image file and attaching it (guidebook 1.4)"
    run truncate -s "${IMAGE_MIB}M" "$IMAGE"
    printf '  + losetup -fP --show %s\n' "$IMAGE"
    if [ "$DRY_RUN" -eq 0 ]; then
        DISK="$(losetup -fP --show "$IMAGE")"
        echo "    attached as $DISK"
        P1="$(part "$DISK" 1)"; P2="$(part "$DISK" 2)"; P3="$(part "$DISK" 3)"; P4="$(part "$DISK" 4)"
    fi
else
    echo; bold "[1/4] Wiping old signatures (guidebook 1.4)"
    run wipefs --all "$DISK"
fi

echo; bold "[2/4] Creating the GPT layout with sfdisk (guidebook 1.4)"
SFDISK_SCRIPT="label: gpt
size=${ESP_SIZE_MIB}MiB, type=U, name=\"EFI\"
size=${BIOS_SIZE_MIB}MiB, type=${BIOS_BOOT_GUID}, name=\"BIOS boot\"
size=${ROOT_MIB}MiB, type=L, name=\"lfs\"
size=${SWAP_MIB}MiB, type=S, name=\"swap\""
echo "  + sfdisk $DISK <<EOF"
while IFS= read -r l; do echo "    $l"; done <<< "$SFDISK_SCRIPT"
echo "EOF"
if [ "$DRY_RUN" -eq 0 ]; then
    sfdisk --wipe always --wipe-partitions always "$DISK" <<< "$SFDISK_SCRIPT"
    if command -v partprobe >/dev/null 2>&1; then partprobe "$DISK" 2>/dev/null || true; fi
    if [[ "$DISK" == /dev/loop* ]]; then partx -u "$DISK" 2>/dev/null || partx -a "$DISK" 2>/dev/null || true; fi
    settle
    for p in "$P1" "$P2" "$P3" "$P4"; do
        for _ in 1 2 3 4 5 6 7 8 9 10; do [ -b "$p" ] && break; sleep 0.5; done
        [ -b "$p" ] || die "$p did not appear after partitioning. Check with: lsblk $DISK (try: partx -a $DISK)"
    done
fi

# ------------------------------------------------------- 1.5 filesystems --
echo; bold "[3/4] Creating filesystems (guidebook 1.5)"
run mkfs.fat -F 32 -n EFI "$P1"
echo "  (not formatting $P2: GRUB writes to the BIOS boot partition raw)"
run mkfs -v -t ext4 -F -L tachyon "$P3"
run mkswap -L tachyon-swap "$P4"

# ----------------------------------------------------------- 1.7 mount --
if [ "$DO_MOUNT" -eq 1 ]; then
    echo; bold "[4/4] Mounting $P3 on $LFS_DIR (guidebook 1.7)"
    if [ "$DRY_RUN" -eq 0 ] && mountpoint -q "$LFS_DIR" 2>/dev/null; then
        die "$LFS_DIR is already a mount point. Unmount it, then mount $P3 yourself: mount -v -t ext4 $P3 $LFS_DIR"
    fi
    run mkdir -pv "$LFS_DIR"
    run mount -v -t ext4 "$P3" "$LFS_DIR"
    run chown root:root "$LFS_DIR"
    run chmod 755 "$LFS_DIR"
    if [ "$DRY_RUN" -eq 0 ]; then
        opts="$(findmnt -no OPTIONS "$LFS_DIR")"
        echo "  findmnt $LFS_DIR options: $opts"
        if [[ ",$opts," == *,nosuid,* || ",$opts," == *,nodev,* ]]; then
            red "  WARNING: $LFS_DIR is mounted with nosuid or nodev. The LFS build needs neither."
        fi
    fi
    if [ "$DO_SWAPON" -eq 1 ]; then run swapon -v "$P4"; fi
else
    echo; bold "[4/4] Skipping mount (--no-mount)"
fi

# ------------------------------------------------------------------ report --
echo
if [ "$DRY_RUN" -eq 1 ]; then
    green "Dry run finished. Nothing was changed."
    exit 0
fi

settle
ROOT_UUID="$(blkid -s UUID -o value "$P3" || true)"
ROOT_PARTUUID="$(blkid -s PARTUUID -o value "$P3" || true)"
SWAP_UUID="$(blkid -s UUID -o value "$P4" || true)"
ESP_UUID="$(blkid -s UUID -o value "$P1" || true)"

{
    echo "# Tachyon Node disk IDs, written by partition-lfs-disk.sh on $(date '+%Y-%m-%d %H:%M')"
    [ -n "$IMAGE" ] && echo "IMAGE=$IMAGE"
    echo "DISK=$DISK   # device name at creation time; it can change"
    echo "ESP=$P1  ESP_UUID=$ESP_UUID"
    echo "ROOT=$P3  ROOT_UUID=$ROOT_UUID  ROOT_PARTUUID=$ROOT_PARTUUID"
    echo "SWAP=$P4  SWAP_UUID=$SWAP_UUID"
} > "$IDS_FILE"

green "Done. The Tachyon Node disk is ready."
echo
bold "Your partitions (the guidebook's placeholders):"
echo "  LFS root   /dev/<xxx> = $P3   UUID=$ROOT_UUID  PARTUUID=$ROOT_PARTUUID"
echo "  swap       /dev/<yyy> = $P4   UUID=$SWAP_UUID"
echo "  ESP        /dev/<zzz> = $P1   UUID=$ESP_UUID"
echo "  BIOS boot             = $P2   (unformatted)"
echo "  Saved to $IDS_FILE"
echo
lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,MOUNTPOINTS "$DISK" 2>/dev/null || lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,MOUNTPOINT "$DISK"
echo
if [ -n "$IMAGE" ] || [ "$WSL" -eq 1 ]; then
    bold "After every WSL restart, bring the disk back with (guidebook Appendix A):"
    [ -n "$IMAGE" ] && echo "  losetup -fP --show $IMAGE"
    echo "  mount -v UUID=$ROOT_UUID $LFS_DIR"
    echo "Don't add these to openSUSE's /etc/fstab in WSL."
else
    bold "Optional: remount automatically on this Linux host"
    echo "Add these two lines to /etc/fstab:"
    echo "  UUID=$ROOT_UUID  $LFS_DIR  ext4  defaults,nofail  0 2"
    echo "  UUID=$SWAP_UUID  swap      swap  defaults,nofail  0 0"
fi
echo
echo "Next: guidebook 1.6 (export LFS=$LFS_DIR and umask 022 in root's profile), then 1.8."
