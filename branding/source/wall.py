# Tachyon Node wallpaper generator (original art). Usage: wall.py CONCEPT W H out.svg
import sys, random, math
C, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
s = min(W, H) / 1080.0          # scale unit
R = random.Random(7)
o = []
def a(x): o.append(x)

def stars(n, maxr=1.6, tint=True):
    for _ in range(n):
        x, y = R.random()*W, R.random()*H
        r = (R.random()**3)*maxr*s + 0.3*s
        op = 0.25 + R.random()*0.75
        col = R.choice(["#ffffff","#ffffff","#cfe8ff","#ffe9c4","#bfefff"]) if tint else "#fff"
        a(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="{col}" opacity="{op:.2f}"/>')

def logo(cx, cy, k, op=1.0):
    # Tachyon Node mark: node core + 3 signal arcs + FTL streak
    g = [f'<g transform="translate({cx:.1f},{cy:.1f}) scale({k:.3f})" opacity="{op}">']
    g.append('<line x1="-70" y1="40" x2="10" y2="-6" stroke="url(#streak)" stroke-width="5" stroke-linecap="round"/>')
    g.append('<circle r="15" fill="#34e1ff" filter="url(#glow)"/><circle r="7" fill="#eaffff"/>')
    for i, rr in enumerate([30, 46, 62]):
        g.append(f'<path d="M {rr*math.cos(-0.75):.1f} {rr*math.sin(-0.75):.1f} A {rr} {rr} 0 0 1 {rr*math.cos(0.75):.1f} {rr*math.sin(0.75):.1f}" fill="none" stroke="#34e1ff" stroke-width="{5-i}" stroke-linecap="round" opacity="{1-i*0.25}"/>')
    g.append('</g>'); return "".join(g)

from PIL import ImageFont
def _w(txt, font, size, ls):
    f = ImageFont.truetype(font, 200); return (f.getlength(txt)/200*size) + ls*len(txt)
FL="/usr/share/fonts/opentype/inter/InterDisplay-Light.otf"; FB="/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
def wordmark(x, y, k, withlogo=True):
    fs, ls = 34*k, 10*k
    wn = _w("NODE", FB, fs, ls); wt = _w("TACHYON", FL, fs, ls)
    x0 = x - wn - wt - 26*k
    t = (f'<text x="{x0:.1f}" y="{y:.1f}" font-family="Inter Display" font-weight="300" font-size="{fs:.1f}" letter-spacing="{ls:.1f}" fill="#e8f6ff" opacity="0.92">TACHYON</text>'
         f'<text x="{x-wn:.1f}" y="{y:.1f}" font-family="Inter Display" font-weight="700" font-size="{fs:.1f}" letter-spacing="{ls:.1f}" fill="#34e1ff">NODE</text>')
    if withlogo: t += logo(x0 - 60*k, y - 12*k, 0.6*k)
    return t

morse = {'T':'-','A':'.-','C':'-.-.','H':'....','Y':'-.--','O':'---','N':'-.','D':'-..','E':'.'}
def morse_seq(word):
    seq=[]
    for ch in word:
        if ch==' ': seq.append(' '); continue
        seq += list(morse[ch]); seq.append('|')
    return seq

defs = f'''<defs>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="6"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="blurL" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{40*s:.1f}"/></filter>
<filter id="blurM" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{12*s:.1f}"/></filter>
<linearGradient id="streak" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8b5cf6" stop-opacity="0"/><stop offset="1" stop-color="#eaffff"/></linearGradient>
'''

if C == "A":   # Signal Horizon: Earth limb, aurora, radio rings from a node
    defs += f'''<radialGradient id="bg" cx="0.7" cy="0.25" r="1.1"><stop offset="0" stop-color="#12234a"/><stop offset="0.55" stop-color="#070d1f"/><stop offset="1" stop-color="#03050c"/></radialGradient>
<radialGradient id="earth" cx="0.5" cy="0" r="0.6"><stop offset="0" stop-color="#16345e"/><stop offset="0.6" stop-color="#081a33"/><stop offset="1" stop-color="#020812"/></radialGradient>
<linearGradient id="aur" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3cf2a6" stop-opacity="0.75"/><stop offset="0.5" stop-color="#34e1ff" stop-opacity="0.35"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></linearGradient>
</defs>'''
    a(defs); a(f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'); stars(int(900*W*H/2073600))
    # Earth limb: huge circle below the frame
    ER = W*1.25; ecx, ecy = W*0.5, H*0.86 + ER
    # aurora: radial band hugging the limb, then soft curtains
    AH = 230*s; f0 = ER/(ER+AH)
    a(f'<radialGradient id="aband" gradientUnits="userSpaceOnUse" cx="{ecx:.1f}" cy="{ecy:.1f}" r="{ER+AH:.1f}"><stop offset="{f0:.5f}" stop-color="#3cf2a6" stop-opacity="0.55"/><stop offset="{f0+(1-f0)*0.35:.5f}" stop-color="#34e1ff" stop-opacity="0.22"/><stop offset="{f0+(1-f0)*0.75:.5f}" stop-color="#8b5cf6" stop-opacity="0.08"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient>')
    a(f'<circle cx="{ecx:.1f}" cy="{ecy:.1f}" r="{ER+AH:.1f}" fill="url(#aband)"/>')
    for i in range(46):
        t = i/45; ang = math.pi*1.5 + (t-0.5)*1.0
        x = ecx + ER*math.cos(ang); y = ecy + ER*math.sin(ang)
        hgt = (70 + 150*abs(math.sin(t*7.3+1.2))*(0.55+0.45*math.sin(t*2.1+0.4)))*s
        col = "#3cf2a6" if i%3 else "#7ff7d0"
        a(f'<ellipse cx="{x:.1f}" cy="{y-hgt/2:.1f}" rx="{W/90:.1f}" ry="{hgt/2:.1f}" fill="{col}" opacity="{0.10+0.16*abs(math.sin(t*5.7)):.2f}" filter="url(#blurM)" transform="rotate({math.degrees(ang)+90:.2f} {x:.1f} {y:.1f})"/>')
    a(f'<circle cx="{ecx:.1f}" cy="{ecy:.1f}" r="{ER+14*s:.1f}" fill="none" stroke="#34e1ff" stroke-width="{18*s:.1f}" opacity="0.35" filter="url(#blurM)"/>')
    a(f'<circle cx="{ecx:.1f}" cy="{ecy:.1f}" r="{ER:.1f}" fill="url(#earth)"/>')
    a(f'<circle cx="{ecx:.1f}" cy="{ecy:.1f}" r="{ER:.1f}" fill="none" stroke="#9ff3ff" stroke-width="{2.2*s:.1f}" opacity="0.8"/>')
    # city/station lights on the night side + a node on the horizon emitting rings
    nx, ny = W*0.66, ecy - math.sqrt(ER**2 - (W*0.66-ecx)**2)
    for i in range(1, 9):
        rr = i*95*s
        a(f'<circle cx="{nx:.1f}" cy="{ny:.1f}" r="{rr:.1f}" fill="none" stroke="#34e1ff" stroke-width="{(2.4-i*0.22)*s:.2f}" opacity="{0.55-i*0.06:.2f}" stroke-dasharray="{'none' if i%2 else f'{6*s:.1f} {9*s:.1f}'}"/>')
    a(f'<circle cx="{nx:.1f}" cy="{ny:.1f}" r="{10*s:.1f}" fill="#34e1ff" filter="url(#glow)"/><circle cx="{nx:.1f}" cy="{ny:.1f}" r="{4*s:.1f}" fill="#fff"/>')
    a(f'<circle cx="{W*0.86:.1f}" cy="{H*0.16:.1f}" r="{140*s:.1f}" fill="#ffb547" opacity="0.08" filter="url(#blurL)"/>')
    a(wordmark(W-60*s, H-60*s, 0.8*s))

elif C == "B":  # Orbital Lattice: star, exoplanet orbits, node constellation, morse ring
    defs += f'''<radialGradient id="bg" cx="0.62" cy="0.48" r="0.9"><stop offset="0" stop-color="#1a1240"/><stop offset="0.5" stop-color="#0a0a22"/><stop offset="1" stop-color="#030309"/></radialGradient>
<radialGradient id="star" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff7e0"/><stop offset="0.35" stop-color="#ffb547"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
</defs>'''
    a(defs); a(f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'); stars(int(1100*W*H/2073600), 1.3)
    cx, cy = W*0.62, H*0.5
    a(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{620*s:.1f}" ry="{260*s:.1f}" fill="#8b5cf6" opacity="0.10" filter="url(#blurL)"/>')
    orbits = [(170,62,0.0),(280,105,2.1),(400,150,4.0),(540,205,1.0),(700,270,5.2)]
    rot = -14
    a(f'<g transform="rotate({rot} {cx:.1f} {cy:.1f})">')
    for i,(rx,ry,ph) in enumerate(orbits):
        rx*=s; ry*=s
        dash = f'stroke-dasharray="{3*s:.1f} {7*s:.1f}"' if i%2 else ''
        a(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="none" stroke="#9fb4ff" stroke-width="{1.3*s:.2f}" opacity="0.38" {dash}/>')
        px, py = cx+rx*math.cos(ph), cy+ry*math.sin(ph)
        pr = (6+i*2.5)*s
        colr = ["#34e1ff","#3cf2a6","#ffb547","#c4a6ff","#7fd8ff"][i]
        a(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{pr*2.2:.1f}" fill="{colr}" opacity="0.25" filter="url(#blurM)"/><circle cx="{px:.1f}" cy="{py:.1f}" r="{pr:.1f}" fill="{colr}"/>')
    # morse ring on outermost orbit spelling TACHYON NODE
    seq = morse_seq("TACHYON NODE"); rx, ry = 820*s, 330*s
    n = len(seq); t = 0.0
    units = sum(1 if c=='.' else 3 if c=='-' else 3 if c=='|' else 7 for c in seq) + len(seq)
    U = 2*math.pi/units
    for sym in seq:
        step = 0.028
        if sym in '.-':
            ln = U*0.35 if sym=='.' else U*3
            x1,y1 = cx+rx*math.cos(t), cy+ry*math.sin(t); x2,y2 = cx+rx*math.cos(t+ln), cy+ry*math.sin(t+ln)
            a(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#34e1ff" stroke-width="{2.6*s:.1f}" stroke-linecap="round" opacity="0.55"/>')
            t += ln + U
        elif sym=='|': t += 2*U
        else: t += 6*U
    a('</g>')
    a(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{120*s:.1f}" fill="url(#star)"/><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{26*s:.1f}" fill="#fff8e8" filter="url(#glow)"/>')
    # transit light-curve inset line along the bottom
    pts=[]; y0=H*0.88
    for i in range(0,401):
        x = W*0.08 + i*(W*0.5/400); u=(i-200)/22
        dip = 18*s if abs(u)<1 else (18*s*max(0,1-(abs(u)-1)*1.5) if abs(u)<1.67 else 0)
        pts.append(f'{x:.1f},{y0+dip+R.uniform(-1.2,1.2)*s:.1f}')
    a(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#3cf2a6" stroke-width="{1.6*s:.1f}" opacity="0.55"/>')
    a(f'<text x="{W*0.08:.1f}" y="{y0-16*s:.1f}" font-family="DejaVu Sans Mono" font-size="{12*s:.1f}" fill="#3cf2a6" opacity="0.6">TRANSIT  ΔF/F  −0.8%</text>')
    a(wordmark(W-60*s, H-60*s, 0.8*s))

elif C == "C":  # Spectrum Waterfall: SDR waterfall dissolving into a starfield + solar flare limb
    defs += f'''<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02040a"/><stop offset="0.55" stop-color="#06122a"/><stop offset="1" stop-color="#0b1d3d"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
<mask id="m"><rect width="{W}" height="{H}" fill="url(#fade)"/></mask>
<radialGradient id="sun" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff2c6"/><stop offset="0.25" stop-color="#ffb547"/><stop offset="0.6" stop-color="#ff5a1f" stop-opacity="0.35"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
</defs>'''
    a(defs); a(f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'); stars(int(700*W*H/2073600))
    a(f'<circle cx="0" cy="0" r="{520*s:.1f}" fill="url(#sun)" opacity="0.85"/>')
    # magnetic field loops from sun
    for i in range(7):
        r0 = (260+i*70)*s
        a(f'<path d="M {r0*0.15:.1f} {r0:.1f} Q {r0*1.25:.1f} {r0*1.1:.1f} {r0:.1f} {r0*0.15:.1f}" fill="none" stroke="#ffb547" stroke-width="{1.4*s:.1f}" opacity="{0.35-i*0.04:.2f}"/>')
    # waterfall: columns with signal traces
    g=[f'<g mask="url(#m)">']
    cols = 240; cw = W/cols
    sigs = [(0.22,0.004,"#34e1ff"),(0.41,0.010,"#3cf2a6"),(0.5,0.002,"#ffffff"),(0.63,0.006,"#ffb547"),(0.78,0.003,"#34e1ff"),(0.86,0.012,"#8b5cf6")]
    rows = 70; rh = H/rows
    for r in range(rows):
        y = r*rh
        for (f,bw,col) in sigs:
            if R.random()<0.12 and f!=0.5: continue
            jit = R.uniform(-0.002,0.002)
            w = max(cw*0.6, bw*W*(0.7+R.random()*0.6))
            a_ = R.uniform(0.35,0.9)
            g.append(f'<rect x="{(f+jit)*W-w/2:.1f}" y="{y:.1f}" width="{w:.1f}" height="{rh*1.02:.1f}" fill="{col}" opacity="{a_:.2f}"/>')
        # CW morse on 0.5: sparse dashes
        # noise speckles
        for _ in range(int(cols*0.18)):
            g.append(f'<rect x="{R.random()*W:.1f}" y="{y:.1f}" width="{cw:.1f}" height="{rh:.1f}" fill="#1f6fa8" opacity="{R.uniform(0.1,0.45):.2f}"/>')
    g.append('</g>'); a("".join(g))
    # spectrum line (FFT trace) across lower third
    pts=[]; yb = H*0.62
    for i in range(0, 801):
        f = i/800; v = R.uniform(0,6)*s
        for (fc,bw,_) in sigs: v += 120*s*math.exp(-((f-fc)/(bw*1.2+0.001))**2)
        pts.append(f'{f*W:.1f},{yb-v:.1f}')
    a(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#bff6ff" stroke-width="{1.6*s:.1f}" opacity="0.8"/>')
    a(f'<line x1="0" y1="{yb:.1f}" x2="{W}" y2="{yb:.1f}" stroke="#34e1ff" stroke-width="{1*s:.1f}" opacity="0.3"/>')
    for i,lab in enumerate(["7.040","10.136","14.070","14.230","18.100","21.074","28.074"]):
        x = W*(0.1+i*0.13)
        a(f'<text x="{x:.1f}" y="{yb+22*s:.1f}" font-family="DejaVu Sans Mono" font-size="{12*s:.1f}" fill="#7fbfe0" opacity="0.55" text-anchor="middle">{lab}</text>')
    a(wordmark(W-60*s, H*0.3, 0.8*s))

svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">' + "".join(o) + '</svg>'
open(OUT,"w").write(svg)
