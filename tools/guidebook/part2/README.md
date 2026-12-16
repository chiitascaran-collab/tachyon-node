# Part 2 guidebook sources

`t01.md` … `t09.md` are the Part 2 template, in order. To regenerate the guide:

1. Fetch the BLFS 13.1 book and build its dependency data with the `lfs-distro-guide` skill (`scripts/blfs/fetch_blfs.sh r13.1 13.1`, then `blfsgraph.py`).
2. Copy `tachyon_stages.py`, `tachyon_sections.py` and `build_tachyon.py` next to that data and run `python3 tachyon_stages.py`.
3. `cat t0{1..9}.md > tachyon_template.md && python3 build_tachyon.py tachyon_template.md Tachyon-Node-Part-2-BLFS-Guidebook.md`
   It must report `override misses: 0` and leave no `{{…}}` placeholders.
4. `node md2docx.js Tachyon-Node-Part-2-BLFS-Guidebook.md Tachyon-Node-Part-2-BLFS-Guidebook.docx "Tachyon Node — Part 2: BLFS, Desktop and Apps (openSUSE on WSL2, drive H:)"`
