# Tachyon Node icon theme generator (original art, GPL-2.0-only with the distro). Writes SVGs.
import os, sys, math
OUT = sys.argv[1]
CY, AM, GR, VI, WH = "#34e1ff", "#ffb547", "#3cf2a6", "#a78bfa", "#eaf7ff"

def svg(body, defs=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs>{defs}</defs>{body}</svg>'

def st(c, w=6, extra=""):  # stroke style
    return f'fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}'

# ---------- glyphs: drawn in a 0..128 box, centred around 64,64, about 60 units wide ----------
G = {}
G['antenna'] = lambda c: (f'<path d="M64 52 L50 100 M64 52 L78 100 M54 86 H74 M57 74 H71" {st(c,5)}/>'
    f'<circle cx="64" cy="48" r="6" fill="{c}"/>'
    f'<path d="M50 34 A20 20 0 0 0 50 62 M78 34 A20 20 0 0 1 78 62 M40 26 A32 32 0 0 0 40 70 M88 26 A32 32 0 0 1 88 70" {st(c,4.5)}/>')
G['waves'] = lambda c: (f'<circle cx="40" cy="64" r="7" fill="{c}"/>' +
    ''.join(f'<path d="M{40+r*math.cos(-0.8):.1f} {64+r*math.sin(-0.8):.1f} A{r} {r} 0 0 1 {40+r*math.cos(0.8):.1f} {64+r*math.sin(0.8):.1f}" {st(c,6-i)} opacity="{1-i*0.2}"/>' for i,r in enumerate([20,34,48])))
G['morse'] = lambda c: (f'<circle cx="34" cy="46" r="6" fill="{c}"/><rect x="46" y="40" width="26" height="12" rx="6" fill="{c}"/><circle cx="86" cy="46" r="6" fill="{c}"/>'
    f'<rect x="28" y="70" width="26" height="12" rx="6" fill="{c}"/><rect x="62" y="70" width="26" height="12" rx="6" fill="{c}"/><circle cx="98" cy="76" r="6" fill="{c}"/>'
    f'<path d="M30 98 H98" {st(c,3)} opacity=".5"/>')
G['mail'] = lambda c: (f'<rect x="26" y="40" width="64" height="46" rx="6" {st(c,5)}/><path d="M28 44 L58 66 L88 44" {st(c,5)}/>'
    f'<path d="M100 30 L88 56 H100 L90 84" {st(AM,5)}/>')
G['sun'] = lambda c: (f'<circle cx="64" cy="64" r="18" fill="{c}"/>' +
    ''.join(f'<line x1="{64+27*math.cos(a):.1f}" y1="{64+27*math.sin(a):.1f}" x2="{64+(38 if i%2 else 33)*math.cos(a):.1f}" y2="{64+(38 if i%2 else 33)*math.sin(a):.1f}" {st(c,5)}/>' for i,a in enumerate([k*math.pi/6 for k in range(12)])) +
    f'<path d="M78 50 C96 30 106 44 96 54" {st("#ff7a1a",4)}/>')
G['satellite'] = lambda c: (f'<g transform="rotate(-35 64 64)"><rect x="54" y="52" width="20" height="24" rx="3" fill="{c}"/>'
    f'<rect x="20" y="56" width="28" height="16" rx="2" {st(c,4)}/><rect x="80" y="56" width="28" height="16" rx="2" {st(c,4)}/>'
    f'<path d="M48 64 H54 M74 64 H80 M34 56 V72 M94 56 V72" {st(c,3)}/><path d="M64 76 V86" {st(c,4)}/><circle cx="64" cy="90" r="4" fill="{c}"/></g>'
    f'<path d="M84 96 A14 14 0 0 0 98 82 M84 106 A24 24 0 0 0 108 82" {st(WH,3.5)} opacity=".8"/>')
G['planet'] = lambda c: (f'<circle cx="64" cy="66" r="20" fill="{c}"/><ellipse cx="64" cy="66" rx="40" ry="12" transform="rotate(-18 64 66)" {st(WH,4)}/>'
    f'<path d="M45 60 A20 20 0 0 1 83 58" fill="none"/><circle cx="98" cy="32" r="4" fill="{AM}"/><circle cx="28" cy="98" r="2.5" fill="{WH}"/>')
G['code'] = lambda c: f'<path d="M48 40 L24 64 L48 88 M80 40 L104 64 L80 88 M70 32 L58 96" {st(c,7)}/>'
G['oracle'] = lambda c: (f'<path d="M20 64 C38 36 90 36 108 64 C90 92 38 92 20 64 Z" {st(c,5)}/>'
    f'<circle cx="64" cy="64" r="15" fill="{c}"/><circle cx="64" cy="64" r="6" fill="#070d1f"/>' +
    ''.join(f'<circle cx="{64+40*math.cos(a):.1f}" cy="{64+40*math.sin(a)-0:.1f}" r="3.5" fill="{WH}"/>' for a in [-2.4,-1.57,-0.74]) +
    f'<path d="M64 24 V36 M34 34 L42 42 M94 34 L86 42" {st(WH,3)}/>')
G['package'] = lambda c: (f'<path d="M64 24 L100 42 V86 L64 104 L28 86 V42 Z" {st(c,5)}/><path d="M28 42 L64 60 L100 42 M64 60 V104" {st(c,5)}/>'
    f'<path d="M46 33 L82 51" {st(c,4)} opacity=".6"/>')
G['server'] = lambda c: (''.join(f'<rect x="30" y="{y}" width="68" height="20" rx="4" {st(c,5)}/><circle cx="42" cy="{y+10}" r="3.5" fill="{GR}"/><path d="M58 {y+10} H86" {st(c,3)} opacity=".6"/>' for y in [28,54,80]))
G['database'] = lambda c: (f'<ellipse cx="64" cy="34" rx="32" ry="11" {st(c,5)}/><path d="M32 34 V94 C32 108 96 108 96 94 V34" {st(c,5)}/>'
    f'<path d="M32 54 C32 68 96 68 96 54 M32 74 C32 88 96 88 96 74" {st(c,5)}/>')
G['headphones'] = lambda c: (f'<path d="M30 78 V64 A34 34 0 0 1 98 64 V78" {st(c,6)}/><rect x="24" y="72" width="16" height="28" rx="6" fill="{c}"/><rect x="88" y="72" width="16" height="28" rx="6" fill="{c}"/>'
    f'<path d="M54 82 V92 M64 76 V98 M74 84 V90" {st(WH,4)}/>')
G['waterfall'] = lambda c: (f'<path d="M22 54 L36 54 L42 30 L48 54 L66 54 L72 40 L78 54 L106 54" {st(c,4.5)}/>' +
    ''.join(f'<rect x="{x}" y="{y}" width="8" height="6" rx="1" fill="{col}" opacity="{op}"/>' for (x,col) in [(38,c),(68,GR),(90,AM)] for y,op in [(64,1),(72,.85),(80,.7),(88,.55),(96,.4)]) +
    ''.join(f'<rect x="{x}" y="{y}" width="5" height="5" fill="#2a6fa0" opacity=".7"/>' for x,y in [(24,70),(54,84),(80,66),(102,92),(28,94),(58,68)]))
G['logbook'] = lambda c: (f'<path d="M30 28 H90 A6 6 0 0 1 96 34 V100 H36 A6 6 0 0 1 30 94 Z" {st(c,5)}/><path d="M42 28 V100" {st(c,4)}/>'
    f'<path d="M54 48 H84 M54 62 H84 M54 76 H74" {st(WH,4)}/>')
G['terminal'] = lambda c: f'<path d="M30 44 L50 62 L30 80" {st(c,7)}/><path d="M60 84 H96" {st(c,7)}/>'
G['globe'] = lambda c: (f'<circle cx="64" cy="64" r="36" {st(c,5)}/><ellipse cx="64" cy="64" rx="15" ry="36" {st(c,4)}/>'
    f'<path d="M30 52 H98 M30 76 H98" {st(c,4)}/>')
G['gear'] = lambda c: (''.join(f'<rect x="58" y="22" width="12" height="16" rx="3" fill="{c}" transform="rotate({a} 64 64)"/>' for a in range(0,360,45)) +
    f'<circle cx="64" cy="64" r="26" fill="{c}"/><circle cx="64" cy="64" r="11" fill="#070d1f"/>')
G['pencil'] = lambda c: (f'<path d="M30 28 H78 L96 46 V100 H30 Z" {st(c,5)}/><path d="M42 52 H70 M42 66 H64" {st(c,4)} opacity=".6"/>'
    f'<path d="M58 92 L62 78 L96 44 L106 54 L72 88 Z" fill="{AM}"/>')
G['monitor'] = lambda c: (f'<rect x="22" y="30" width="84" height="56" rx="6" {st(c,5)}/><path d="M50 100 H78 M64 86 V100" {st(c,5)}/>'
    f'<path d="M32 70 L46 70 L54 50 L64 78 L72 58 L80 70 L96 70" {st(GR,4)}/>')
G['help'] = lambda c: (f'<circle cx="64" cy="64" r="38" {st(c,5)}/><path d="M50 52 A14 14 0 1 1 70 64 C64 67 64 70 64 76" {st(c,7)}/><circle cx="64" cy="90" r="4.5" fill="{c}"/>')
G['folderglyph'] = lambda c: f'<path d="M26 40 H54 L62 48 H102 V92 H26 Z" {st(c,5)}/>'
G['bolt'] = lambda c: f'<path d="M72 22 L40 70 H62 L54 106 L90 54 H68 Z" fill="{c}"/>'
G['grid'] = lambda c: ''.join(f'<rect x="{x}" y="{y}" width="24" height="24" rx="5" {st(c,4.5)}/>' for x in [32,72] for y in [32,72])
G['flask'] = lambda c: f'<path d="M54 26 H74 M58 26 V54 L34 96 A6 6 0 0 0 40 104 H88 A6 6 0 0 0 94 96 L70 54 V26" {st(c,5)}/><path d="M44 84 H84" {st(c,4)} opacity=".6"/><circle cx="58" cy="94" r="4" fill="{c}"/><circle cx="72" cy="90" r="3" fill="{c}"/>'
G['play'] = lambda c: f'<path d="M48 36 L94 64 L48 92 Z" fill="{c}"/>'
G['note'] = lambda c: f'<path d="M54 88 V34 L92 26 V80" {st(c,6)}/><circle cx="44" cy="88" r="11" fill="{c}"/><circle cx="82" cy="80" r="11" fill="{c}"/>'
G['picture'] = lambda c: f'<rect x="24" y="32" width="80" height="64" rx="6" {st(c,5)}/><path d="M30 88 L54 62 L70 78 L80 68 L98 88" {st(c,5)}/><circle cx="84" cy="50" r="7" fill="{AM}"/>'
G['doc'] = lambda c: f'<path d="M38 22 H74 L92 40 V106 H38 Z M74 22 V40 H92" {st(c,5)}/><path d="M50 60 H80 M50 74 H80 M50 88 H70" {st(c,4)}/>'
G['download'] = lambda c: f'<path d="M64 26 V80 M42 58 L64 80 L86 58 M30 100 H98" {st(c,7)}/>'
G['house'] = lambda c: f'<path d="M26 62 L64 30 L102 62 M38 54 V100 H90 V54" {st(c,6)}/><rect x="56" y="72" width="16" height="28" rx="2" fill="{c}"/>'
G['people'] = lambda c: f'<circle cx="48" cy="48" r="12" {st(c,5)}/><circle cx="82" cy="52" r="10" {st(c,5)}/><path d="M24 96 A24 24 0 0 1 72 96 M66 90 A20 20 0 0 1 104 90" {st(c,5)}/>'
G['cloud'] = lambda c: f'<path d="M40 88 A18 18 0 0 1 42 52 A24 24 0 0 1 88 50 A18 18 0 0 1 90 88 Z" {st(c,5)}/>'
G['trash'] = lambda c: f'<path d="M34 40 H94 M54 40 V30 H74 V40 M40 40 L44 102 H84 L88 40 M56 54 V88 M72 54 V88" {st(c,5)}/>'
G['chip'] = lambda c: (f'<rect x="36" y="36" width="56" height="56" rx="8" {st(c,5)}/><rect x="52" y="52" width="24" height="24" rx="3" fill="{c}"/>' +
    ''.join(f'<path d="M{x} 24 V36 M{x} 92 V104 M24 {x} H36 M92 {x} H104" {st(c,4)}/>' for x in [50,64,78]))
G['logo'] = lambda c: (f'<path d="M22 96 L60 68" {st(VI,5)} opacity=".8"/><circle cx="64" cy="64" r="11" fill="{c}"/><circle cx="64" cy="64" r="5" fill="#fff"/>' +
    ''.join(f'<path d="M{64+r*math.cos(-0.8):.1f} {64+r*math.sin(-0.8):.1f} A{r} {r} 0 0 1 {64+r*math.cos(0.8):.1f} {64+r*math.sin(0.8):.1f}" {st(c,6-i*1.2)} opacity="{1-i*0.22}"/>' for i,r in enumerate([22,34,46])))

# ---------- containers ----------
def tile(glyph, c, ring=None):
    ring = ring or c
    d = ('<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16295a"/><stop offset="1" stop-color="#060b1a"/></linearGradient>'
         '<radialGradient id="h" cx="0.3" cy="0.15" r="0.9"><stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset=".6" stop-color="#ffffff" stop-opacity="0"/></radialGradient>')
    b = (f'<rect x="8" y="10" width="112" height="112" rx="26" fill="#000" opacity=".35"/>'
         f'<rect x="8" y="6" width="112" height="112" rx="26" fill="url(#t)"/>'
         f'<rect x="8" y="6" width="112" height="112" rx="26" fill="url(#h)"/>'
         f'<rect x="9.5" y="7.5" width="109" height="109" rx="24.5" fill="none" stroke="{ring}" stroke-width="2.5" opacity=".55"/>'
         f'<g transform="translate(64 62) scale(.72) translate(-64 -64)">{G[glyph](c)}</g>')
    return svg(b, d)

def folder(glyph=None, c=CY, opened=False):
    d = ('<linearGradient id="fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e1d40"/><stop offset="1" stop-color="#081329"/></linearGradient>'
         '<linearGradient id="ff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3c7a"/><stop offset="1" stop-color="#0f2250"/></linearGradient>')
    back = f'<path d="M10 26 A6 6 0 0 1 16 20 H48 L58 30 H112 A6 6 0 0 1 118 36 V104 A6 6 0 0 1 112 110 H16 A6 6 0 0 1 10 104 Z" fill="url(#fb)"/>'
    paper = f'<rect x="18" y="{30 if opened else 34}" width="92" height="40" rx="3" fill="#dff4ff" opacity=".9"/>'
    if opened:
        front = f'<path d="M4 54 A6 6 0 0 1 10 48 H118 A6 6 0 0 1 124 55 L116 104 A7 7 0 0 1 109 110 H19 A7 7 0 0 1 12 104 Z" fill="url(#ff)"/><path d="M10 48 H118" stroke="{c}" stroke-width="2.5" opacity=".9"/>'
        gy = 82
    else:
        front = f'<path d="M10 46 A6 6 0 0 1 16 40 H112 A6 6 0 0 1 118 46 V104 A6 6 0 0 1 112 110 H16 A6 6 0 0 1 10 104 Z" fill="url(#ff)"/><path d="M16 40.5 H112" stroke="{c}" stroke-width="2.5" opacity=".9"/>'
        gy = 76
    b = f'<rect x="10" y="24" width="108" height="90" rx="8" fill="#000" opacity=".3" transform="translate(0 4)"/>' + back + paper + front
    if glyph:
        b += f'<g transform="translate(64 {gy}) scale(.42) translate(-64 -64)" opacity=".95">{G[glyph](c)}</g>'
    return svg(b, d)

ICONS = {
  'places': {
    'folder': folder(), 'folder-open': folder(opened=True), 'inode-directory': folder(),
    'user-home': folder('house'), 'folder-home': folder('house'), 'user-desktop': folder('monitor'),
    'folder-documents': folder('doc'), 'folder-download': folder('download'), 'folder-music': folder('note', AM),
    'folder-pictures': folder('picture', GR), 'folder-videos': folder('play', VI), 'folder-templates': folder('grid'),
    'folder-publicshare': folder('people'), 'folder-remote': folder('cloud'), 'network-workgroup': folder('globe'),
    'user-trash': tile('trash', WH, CY), 'user-trash-full': tile('trash', AM),
    # Tachyon Node workspace folders (applied by gio metadata::custom-icon-name, see README)
    'folder-radio': folder('antenna'), 'folder-sdr': folder('waterfall'), 'folder-morse': folder('morse'),
    'folder-winlink': folder('mail'), 'folder-logbook': folder('logbook'), 'folder-space': folder('satellite', AM),
    'folder-spaceweather': folder('sun', AM), 'folder-exoplanets': folder('planet', GR), 'folder-nasa': folder('satellite', AM),
    'folder-code': folder('code', GR), 'folder-ai-models': folder('oracle', VI), 'folder-www': folder('server'),
    'folder-database': folder('database'), 'folder-packages': folder('package'),
  },
  'apps': {
    # Tachyon Node apps
    'tachyon-node': tile('logo', CY), 'distributor-logo-tachyon-node': tile('logo', CY), 'start-here': tile('logo', CY),
    'tachyon-oracle': tile('oracle', VI), 'tachyon-packages': tile('package', CY),
    'tachyon-radio-streams': tile('headphones', CY), 'tachyon-sdr': tile('waterfall', CY), 'tachyon-ham-station': tile('antenna', CY),
    'tachyon-morse': tile('morse', CY), 'tachyon-winlink': tile('mail', CY), 'tachyon-logbook': tile('logbook', CY),
    'tachyon-spaceweather': tile('sun', AM), 'tachyon-nasa-data': tile('satellite', AM), 'tachyon-exoplanets': tile('planet', GR),
    'tachyon-space-science': tile('flask', GR), 'tachyon-code': tile('code', GR),
    'tachyon-webserver': tile('server', CY), 'tachyon-mariadb': tile('database', AM),
    # standard Xfce / freedesktop app names
    'utilities-terminal': tile('terminal', GR), 'org.xfce.terminal': tile('terminal', GR), 'xfce4-terminal': tile('terminal', GR),
    'system-file-manager': tile('folderglyph', CY), 'org.xfce.thunar': tile('folderglyph', CY), 'thunar': tile('folderglyph', CY),
    'web-browser': tile('globe', CY), 'accessories-text-editor': tile('pencil', WH, CY), 'org.xfce.mousepad': tile('pencil', WH, CY),
    'preferences-system': tile('gear', WH, CY), 'org.xfce.settings.manager': tile('gear', WH, CY), 'xfce4-settings-manager': tile('gear', WH, CY),
    'preferences-desktop': tile('gear', WH, CY), 'system-software-install': tile('package', CY), 'system-software-update': tile('package', GR),
    'utilities-system-monitor': tile('monitor', CY), 'org.xfce.taskmanager': tile('monitor', CY), 'xfce4-taskmanager': tile('monitor', CY),
    'help-browser': tile('help', CY), 'org.xfce.about': tile('logo', CY),
    # common ham / SDR apps (icon names they ship; best effort)
    'gqrx': tile('waterfall', CY), 'fldigi': tile('waves', CY), 'wsjtx_icon': tile('waves', GR), 'js8call_icon': tile('waves', VI),
    'cqrlog': tile('logbook', CY), 'xastir': tile('antenna', GR),
  },
  'categories': {
    'applications-internet': tile('globe', CY), 'applications-science': tile('flask', GR), 'applications-development': tile('code', GR),
    'applications-system': tile('chip', CY), 'applications-utilities': tile('gear', WH, CY), 'applications-multimedia': tile('play', VI),
    'applications-graphics': tile('picture', GR), 'applications-office': tile('doc', WH, CY), 'applications-accessories': tile('pencil', WH, CY),
    'applications-other': tile('grid', CY), 'applications-hamradio': tile('antenna', CY),
    'applications-astronomy': tile('planet', GR), 'applications-ai': tile('oracle', VI), 'xfce-system-settings': tile('gear', WH, CY),
  },
}

for ctx, items in ICONS.items():
    p = os.path.join(OUT, 'scalable', ctx); os.makedirs(p, exist_ok=True)
    for name, data in items.items():
        open(os.path.join(p, name + '.svg'), 'w').write(data)
print(sum(len(v) for v in ICONS.values()), "icons")
