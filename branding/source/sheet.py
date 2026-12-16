import os, sys, cairosvg, glob
from PIL import Image, ImageDraw, ImageFont
root, out = sys.argv[1], sys.argv[2]
files = []
for ctx in ['places','apps','categories']:
    files += sorted(glob.glob(f'{root}/scalable/{ctx}/*.svg'))
seen=set(); uniq=[]
for f in files:
    d=open(f).read()
    if d in seen: continue
    seen.add(d); uniq.append(f)
cols=10; cw, ch = 150, 150; rows=(len(uniq)+cols-1)//cols
img=Image.new('RGB',(cols*cw, rows*ch),'#1b2333'); dr=ImageDraw.Draw(img)
fnt=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',10)
import io
for i,f in enumerate(uniq):
    png=cairosvg.svg2png(url=f, output_width=96, output_height=96)
    im=Image.open(io.BytesIO(png)).convert('RGBA'); x,y=(i%cols)*cw,(i//cols)*ch
    img.paste(im,(x+27,y+10),im)
    n=os.path.basename(f)[:-4]; n=n if len(n)<24 else n[:22]+'…'
    dr.text((x+cw/2,y+120),n,fill='#cfe3f5',font=fnt,anchor='mt')
img.save(out); print(len(uniq))
