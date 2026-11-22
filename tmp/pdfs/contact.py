from PIL import Image
from pathlib import Path
p=Path(r'D:\HabitLark\tmp\pdfs')
fs=sorted(p.glob('veltrio-page-*.png'))
ims=[Image.open(f).convert('RGB') for f in fs]
out=Image.new('RGB',(1080,1060),(24,25,28))
for i,im in enumerate(ims):
    im.thumbnail((350,495))
    out.paste(im,((i%3)*360,(i//3)*530))
out.save(p/'contact.png')
