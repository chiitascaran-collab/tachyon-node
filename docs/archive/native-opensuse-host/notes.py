# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
# Per-section content for auto-generated package sections.
# Keys are LFS book section ids. All prose is original to this guide.
# Fields:
#   what   : one-line plain-English description of the package
#   why    : why it's built at this point (optional)
#   notes  : list of ("note"|"tip"|"warn"|"check", text)  -> shown after commands
#   pre    : list of callouts shown before commands
#   ov     : {block_index: "skip" | "label text"}

D = {}

def P(sid, what, why=None, notes=None, pre=None, ov=None):
    D[sid] = dict(what=what, why=why, notes=notes or [], pre=pre or [], ov=ov or {})

# ---------------- Chapter 5: cross toolchain ----------------
P('ch-tools-binutils-pass1',
  'The linker (`ld`), assembler (`as`) and other tools that turn compiled code into programs.',
  'Binutils is always built first: GCC and Glibc both check which linker and assembler exist when they configure themselves.',
  pre=[('tip', 'This package defines your **SBU** (Standard Build Unit). Wrap the build in `time { ../configure ... && make && make install; }` and note the "real" time. Every other build time in this guide is a multiple of that number.'),
       ('warn', 'Binutils insists on being built in a separate `build` directory. The `mkdir -v build; cd build` step is not optional.')],
  notes=[('note', '`--target=$LFS_TGT` makes this a *cross* linker: it produces programs for the new system, not for the host. `--with-sysroot=$LFS` makes it look for libraries inside `$LFS` instead of on the host.')])

P('ch-tools-gcc-pass1',
  'The GNU C and C++ compiler, first pass (a minimal cross-compiler).',
  'We need a compiler that targets the new system before we can build its C library.',
  pre=[('note', 'GCC needs three math libraries (MPFR, GMP, MPC). Instead of installing them separately, the first command unpacks them *inside* the GCC source tree so GCC builds them automatically.')],
  notes=[('note', 'The `sed` on `t-linux64` (x86_64 only) makes GCC put 64-bit libraries in `/lib` instead of `/lib64`, matching LFS\'s layout.'),
         ('note', 'The final `cat ... limits.h` command builds a complete `limits.h` header. The first pass of GCC can\'t create it correctly because Glibc doesn\'t exist yet.'),
         ('tip', 'GCC is big (about 4 SBU here and far more in Chapter 8). Start it, then go do something else.')])

P('ch-tools-linux-headers',
  'The kernel\'s public header files (the "API"), which tell the C library how to talk to the kernel.',
  notes=[('note', 'You are **not** building a kernel here, only copying headers. The real kernel is built in Chapter 10.'),
         ('note', '`make mrproper` wipes any stray files that shipped in the tarball, so the headers come out clean.')])

P('ch-tools-glibc',
  'The GNU C Library: the core library that almost every program on Linux needs to run.',
  pre=[('warn', '**Double-check `echo $LFS` before running `make DESTDIR=$LFS install` below.** If `LFS` is empty, that command installs Glibc over your host system and can break it. It is the single most dangerous command in the whole build.'),
       ('note', 'The first command creates the standard dynamic-loader symlinks that some programs expect.')],
  ov={6: 'You may see this warning during `configure`. It is harmless (`msgfmt` comes later) and you can ignore it:',
      11: 'Expected output (x86_64; 32-bit systems show `/lib/ld-linux.so.2`):'},
  notes=[('check', 'The "sanity check" commands at the end are the most important test in Chapter 5. Every result should match the expected output. If anything is different, **stop** and find out why before continuing.')])

P('ch-tools-libstdcpp',
  'The C++ standard library, which the first-pass GCC could not build because Glibc did not exist yet.',
  notes=[('note', 'This uses the **GCC** tarball again. Remove the old `gcc-16.2.0` directory first, then extract it fresh.'),
         ('note', 'The last command deletes `.la` libtool files. They can cause problems when cross-compiling, and modern systems do not need them.')])

# ---------------- Chapter 6: cross-compiled temporary tools ----------------
t6 = 'Cross-compiled with the new toolchain and installed into `$LFS` (`DESTDIR=$LFS`). It will be rebuilt properly in Chapter 8.'
P('ch-tools-m4', 'A macro processor used by many build systems (for example Autoconf and Bison).', t6,
  notes=[('note', 'The `config.site` file created here pre-answers two `configure` questions that can\'t be tested while cross-compiling.')])
P('ch-tools-ncurses', 'A library for drawing text-based screens and menus in the terminal.', t6,
  notes=[('note', 'The first block builds a small `tic` program that runs **on the host**. It\'s needed to create the terminal database for the new system.')])
P('ch-tools-bash', 'The Bourne-Again Shell, the command interpreter you type into.', t6)
P('ch-tools-coreutils', 'Basic file, text and shell commands: `ls`, `cp`, `mv`, `cat`, `chmod`, and many more.', t6)
P('ch-tools-diffutils', 'Tools such as `diff` and `cmp` that show differences between files.', t6)
P('ch-tools-file', 'The `file` command, which identifies what type of data a file contains.', t6,
  notes=[('note', 'File is built twice here: once for the host (to get a working `file` program) and once for LFS. The version of `file` used to build must match the one being built.')])
P('ch-tools-findutils', 'The `find` and `xargs` commands for searching the filesystem.', t6)
P('ch-tools-gawk', 'GNU awk, a small language for processing text.', t6)
P('ch-tools-grep', 'The `grep` command for searching text with patterns.', t6)
P('ch-tools-gzip', 'The `gzip` compression tool.', t6)
P('ch-tools-make', 'The `make` program that drives almost every build in this guide.', t6)
P('ch-tools-patch', 'The `patch` program, which applies `.patch` files to source code.', t6)
P('ch-tools-sed', 'The stream editor `sed`, used constantly by build scripts (and by this guide) to edit files.', t6)
P('ch-tools-tar', 'The `tar` archiver, which unpacks every package in this guide.', t6)
P('ch-tools-xz', 'XZ compression tools and the `liblzma` library.', t6)
P('ch-tools-binutils-pass2', 'Binutils again, this time cross-compiled so it can run inside the new system.',
  notes=[('note', 'Remove the old `binutils-2.47` directory and re-extract before starting. Never reuse a build directory between passes.')])
P('ch-tools-gcc-pass2', 'GCC again, this time as a full compiler that runs inside the new system.',
  notes=[('note', 'Remove the old `gcc-16.2.0` directory and re-extract before starting. As in pass 1, MPFR, GMP and MPC are unpacked inside the GCC tree.'),
         ('check', 'After `make DESTDIR=$LFS install`, the last command creates a `cc` symlink. Chapter 6 is now complete.')])

# ---------------- Chapter 7 packages (inside chroot) ----------------
t7 = 'Built inside the chroot. Several later packages need it to build.'
P('ch-tools-gettext', 'Internationalization tools (translated program messages).', t7,
  notes=[('note', 'Only three programs are copied in right now. The full Gettext comes in Chapter 8.')])
P('ch-tools-bison', 'A parser generator (the GNU version of `yacc`).', t7)
P('ch-tools-perl', 'The Perl programming language, which many build and test scripts use.', t7)
P('ch-tools-zlib', 'The zlib compression library.', t7)
P('ch-tools-mpdecimal', 'A decimal-math library that Python needs.', t7)
P('ch-tools-Python', 'The Python 3 interpreter, needed to build several later packages.', t7,
  notes=[('note', 'A few optional Python modules fail to build at this stage (for example, SSL). That\'s expected, because their libraries don\'t exist yet. Python is rebuilt properly in Chapter 8.')])
P('ch-tools-texinfo', 'Tools for reading and writing GNU "info" documentation.', t7)
P('ch-tools-util-linux', 'A large set of system utilities (`mount`, `fdisk`, `lsblk`, and more).', t7)

# ---------------- Chapter 8: final system ----------------
P('ch-system-man-pages', 'Several thousand manual pages that describe Linux system calls and C library functions.',
  notes=[('note', 'The `crypt` man pages are removed because Libxcrypt installs better ones later.')])
P('ch-system-iana-etc', 'The `/etc/services` and `/etc/protocols` files, which map network service names to port numbers.',
  notes=[('note', 'There is nothing to compile. You only copy two data files.')])
P('ch-system-glibc', 'The final GNU C Library, the most important library on the system.',
  pre=[('warn', 'This is one of the "big three" (Binutils, GCC, Glibc). Run its test suite. A broken C library means a broken system.')],
  ov={9: 'skip', 10: 'skip', 11: 'skip', 12: 'skip',
      13: None,
      15: 'Option A — install the recommended set of locales (quick, and enough for the test suites):',
      16: 'Option B — install every supported locale instead (slow). Choose A **or** B:',
      19: 'Helper (interactive): find the correct name for your time zone:',
      20: 'Set the local time zone. Replace `<xxx>` with your zone, for example `America/New_York`:',
      22: 'Optional: allow extra library-path files in `/etc/ld.so.conf.d`:'},
  notes=[('note', 'The book also contains extra commands for *upgrading* Glibc on an already-running LFS system. On a first build they don\'t apply, so this guide leaves them out.'),
         ('note', 'A handful of Glibc tests are known to fail (for example, some timing-sensitive tests). Compare any failures with the official build logs at https://www.linuxfromscratch.org/lfs/build-logs/13.1/ before you worry.'),
         ('tip', 'Also install the locale you actually use. For US English this is already covered by `en_US.UTF-8`.')])
P('ch-system-zlib', 'The zlib compression library (final version).')
P('ch-system-bzip2', 'The bzip2 compressor and its library.')
P('ch-system-xz', 'XZ compression tools and `liblzma` (final version).')
P('ch-system-lz4', 'LZ4, a very fast compression library.')
P('ch-system-zstd', 'Zstandard, a fast, high-ratio compression library.')
P('ch-system-file', 'The `file` command (final version).')
P('ch-system-readline', 'The library that gives Bash (and other programs) command-line editing and history.')
P('ch-system-pcre2', 'Perl-compatible regular expression library.')
P('ch-system-m4', 'The M4 macro processor (final version).')
P('ch-system-bc', 'An arbitrary-precision calculator. The kernel build requires it.')
P('ch-system-flex', 'A tool that generates programs that recognize text patterns (a "lexer").')
P('ch-system-tcl', 'The Tcl scripting language, needed to run several test suites.')
P('ch-system-expect', 'A tool that scripts interactive programs. Test suites depend on it.',
  ov={0: 'Required check: confirm pseudo-terminals work in the chroot (must print `ok`):'},
  pre=[('check', 'The first command verifies that pseudo-terminals (PTYs) work inside the chroot. It **must** print `ok`. If it doesn\'t, the virtual filesystems aren\'t mounted correctly (see Appendix A), and the Binutils/GCC tests will fail.')])
P('ch-system-dejagnu', 'A test framework used by GCC and Binutils.')
P('ch-system-ninja', 'A small, fast build system that Meson uses.',
  ov={0: 'Optional: limit Ninja\'s parallel jobs (only if your machine runs out of memory):'})
P('ch-system-pkgconf', 'Tells build systems which compiler and linker flags a library needs (a drop-in for `pkg-config`).')
P('ch-system-binutils', 'Final Binutils (linker, assembler, and object tools).',
  pre=[('warn', 'One of the "big three". Run the test suite. The `grep \'^FAIL:\'` command lists any failures; compare them with the official build logs.')])
P('ch-system-gmp', 'The GNU multiple-precision math library (a GCC dependency).',
  ov={0: 'skip'},
  notes=[('warn', 'Do **not** skip the `make check` step for GMP. The `grep -c ^PASS` command counts passed tests; the number should match the total in the book\'s build logs, and no test may fail. A failure here can mean the library was built for the wrong CPU.'),
         ('tip', 'GMP optimizes itself for *your* CPU. If you plan to distribute this system to other machines, read the book\'s note about adding `--host=none-linux-gnu` for generic libraries.')])
P('ch-system-mpfr', 'Multiple-precision floating-point math library (a GCC dependency).',
  notes=[('warn', 'The MPFR test suite is considered critical. Do not skip it.')])
P('ch-system-mpc', 'Complex-number math library (a GCC dependency).')
P('ch-system-attr', 'Tools for extended file attributes.')
P('ch-system-acl', 'Tools for Access Control Lists (fine-grained file permissions).')
P('ch-system-libcap', 'POSIX capabilities: lets programs have *some* root powers without being fully root.')
P('ch-system-libxcrypt', 'The library that hashes passwords (used by Shadow for `/etc/shadow`).',
  ov={5: 'Optional — skip unless you must run old binary-only programs. Builds the legacy `libcrypt.so.1`:'})
P('ch-system-shadow', 'Secure password handling: `passwd`, `useradd`, `login.defs`, and `/etc/shadow`.',
  ov={10: 'Required: set the root password. You will need it to log in on first boot:'},
  notes=[('note', '`pwconv` and `grpconv` move the password hashes out of the world-readable `/etc/passwd` into the protected `/etc/shadow`.'),
         ('warn', 'Don\'t forget the root password. There is no other user account yet.')])
P('ch-system-gawk', 'GNU awk text-processing language (final version).')
P('ch-system-gcc', 'The final GNU Compiler Collection (C and C++).',
  pre=[('warn', 'The GCC test suite is very long (it can take many SBUs). It\'s still strongly recommended. Some failures are normal. Compare yours with the official build logs.'),
       ('tip', 'Run the GCC tests inside `tmux` so a closed terminal doesn\'t kill hours of work.')],
  ov={20: 'skip'},
  notes=[('check', 'The sanity checks after installation are just as important as in Chapter 5. Every output must match (32-bit systems show slightly different paths).')])
P('ch-system-ncurses', 'Terminal screen-handling library (final version).',
  ov={6: 'Optional — skip unless you need old binary-only programs. Builds legacy `libncurses.so.5`:'})
P('ch-system-sed', 'The stream editor (final version).')
P('ch-system-psmisc', 'Process tools such as `killall`, `fuser` and `pstree`.')
P('ch-system-gettext', 'Internationalization tools and libraries (final version).')
P('ch-system-bison', 'Parser generator (final version).')
P('ch-system-grep', 'Text search tool (final version).')
P('ch-system-bash', 'The Bash shell (final version).',
  ov={5: 'Required: replace the running shell with the brand-new Bash:'},
  notes=[('note', 'After `exec`, your prompt keeps the `(lfs chroot)` prefix. That confirms you\'re still inside the chroot.')])
P('ch-system-libtool', 'A helper script that hides the differences between shared-library systems.')
P('ch-system-gdbm', 'A simple key/value database library (used by Man-DB).')
P('ch-system-gperf', 'Generates "perfect hash" functions (Systemd needs it).')
P('ch-system-expat', 'A small, fast XML parsing library.')
P('ch-system-inetutils', 'Basic networking programs such as `ping`, `hostname` and `ftp`.')
P('ch-system-less', 'The `less` pager for scrolling through text and man pages.')
P('ch-system-perl', 'The Perl language (final version).')
P('ch-system-autoconf', 'Generates `configure` scripts from templates.')
P('ch-system-automake', 'Generates Makefiles from templates.')
P('ch-system-openssl', 'Cryptography library and tools (TLS/SSL). The kernel and many programs use it.')
P('ch-system-libelf', 'Library for reading ELF binaries. Only `libelf` from Elfutils is installed; the kernel build needs it.',
  notes=[('note', 'The tarball is `elfutils-0.195`, but only the `libelf` part is installed.')])
P('ch-system-libffi', 'Lets code call functions whose signature is only known at run time (Python uses it).')
P('ch-system-sqlite', 'A small, file-based SQL database engine.')
P('ch-system-mpdecimal', 'Decimal math library used by Python (final version).')
P('ch-system-Python', 'The Python 3 interpreter (final version, with SSL and all modules).',
  notes=[('note', 'The `/etc/pip.conf` file created here silences pip\'s "running as root" warning. In LFS you are deliberately installing Python modules system-wide.')])
P('ch-system-flit-core', 'A small tool used to build Python modules ("wheels").')
P('ch-system-packaging', 'Python module for handling version numbers and package metadata.')
P('ch-system-wheel', 'Python module for the "wheel" package format.')
P('ch-system-setuptools', 'Python module for building and installing Python packages.')
P('ch-system-meson', 'A modern build system (Systemd and many BLFS packages use it).')
P('ch-system-kmod', 'Tools for loading and managing kernel modules (`modprobe`, `lsmod`).')
P('ch-system-coreutils', 'Essential file and text commands (final version).',
  notes=[('note', 'The test suite uses a temporary group called `dummy`. The commands create and then remove it.')])
P('ch-system-diffutils', 'File comparison tools (final version).')
P('ch-system-findutils', 'File search tools (final version).')
P('ch-system-groff', 'Text formatter used to display man pages.',
  pre=[('tip', 'Groff wants to know your default paper size. The command uses `PAGE=<paper_size>`. Use `letter` in the US or `A4` in most other countries.')])
P('ch-system-gzip', 'Gzip compression (final version).')
P('ch-system-iproute2', 'Modern networking tools, including the `ip` command.')
P('ch-system-kbd', 'Keyboard maps, console fonts and keyboard utilities.')
P('ch-system-libpipeline', 'A library for running pipelines of programs (Man-DB uses it).')
P('ch-system-make', 'GNU Make (final version).')
P('ch-system-patch', 'The `patch` program (final version).')
P('ch-system-tar', 'The `tar` archiver (final version).')
P('ch-system-texinfo', 'GNU info documentation tools (final version).',
  ov={5: 'skip'},
  notes=[('tip', 'If `info` ever shows an out-of-date menu, the book has a short optional loop that rebuilds `/usr/share/info/dir`.')])
P('ch-system-vim', 'The Vim text editor (`vi`).',
  ov={9: 'skip', 10: 'skip'},
  notes=[('tip', 'Prefer a different editor? You can swap Vim for another later in BLFS. Vim is just the book\'s choice.')])
P('ch-system-markupsafe', 'Python module for safe HTML/XML strings (Jinja2 needs it).')
P('ch-system-jinja2', 'Python templating module (Systemd\'s build needs it).')
P('ch-system-systemd', 'The init system and service manager: it boots the machine and runs services. It also provides udev (device management), networking and logging.',
  pre=[('note', 'Systemd is built with Meson and Ninja instead of `configure` and `make`. The idea is the same: `meson setup` = configure, `ninja` = compile, `ninja install` = install.')],
  notes=[('note', 'A few Systemd tests can\'t pass inside a chroot. That\'s normal. Check the build logs if many fail.'),
         ('note', '`systemctl preset-all` enables the default set of services (networking, logging, time sync, and so on) for first boot.')])
P('ch-system-dbus', 'A message bus that lets programs and services talk to each other.')
P('ch-system-man-db', 'The `man` command for reading manual pages.')
P('ch-system-procps', 'Process tools such as `ps`, `top`, `free` and `kill`.')
P('ch-system-util-linux', 'Core system utilities (final version).',
  ov={2: 'skip'},
  notes=[('warn', 'Never run the Util-linux tests as root. The commands use the `tester` user for that reason.')])
P('ch-system-e2fsprogs', 'Tools for ext2/ext3/ext4 filesystems (`mkfs.ext4`, `fsck.ext4`, and more).',
  ov={8: 'Optional — only if an *older* bootloader or tool can\'t read new ext4 filesystems:'})

# ---------------- Tachyon Node: 6 GB RAM / distribution additions ----------------
def _add(sid, kind, text, where='pre'):
    D[sid][where].append((kind, text))

_MEM = ('warn', '**6 GB RAM:** this is one of the most memory-hungry builds. Close the browser and desktop apps, check `free -h` shows your swap, and keep `MAKEFLAGS` at your `<jobs>` value (Phase 1.8). If the build stops with `Killed` or `Error 137`, delete the source directory, unpack fresh and rebuild with `make -j2`.')
for _sid in ('ch-tools-gcc-pass1', 'ch-tools-gcc-pass2', 'ch-system-gcc'):
    D[_sid]['pre'].insert(0, _MEM)
_add('ch-system-gcc', 'tip', 'The GCC test suite takes a long time but needs little memory per test, so `TESTSUITEFLAGS` at your `<jobs>` value is safe. If you see `Killed` during the *build* itself (not the tests), rebuild with `make -j2`.', 'notes')
_add('ch-system-glibc', 'note', '**6 GB RAM:** Glibc builds comfortably at `-j3`. Its test suite is also fine; a few timeouts on a busy 6 GB machine are not a problem as long as the failures match the book\'s expected list.')
D['ch-system-ninja']['ov'][0] = 'Limit Ninja\'s parallel jobs. **On 6 GB, do this** (use your `<jobs>` number instead of 4, for example `export NINJAJOBS=3`; Appendix A\'s script sets it for every session):'
_add('ch-system-gmp', 'tip', '**Tachyon Node will be distributed to other computers**, so build the generic version of GMP now: add `--host=none-linux-gnu` to the `./configure` command below (on its own line, before `--prefix=/usr`). Without it, GMP is tuned to *this* CPU and may crash on older processors.')
