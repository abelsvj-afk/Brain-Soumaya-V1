"""Bake the engine-flame sprite sheet (render audit A3) from a Kling clip of a flame seen side-on.

Usage: ffmpeg -i flame.mp4 -vf "crop=1020:480:260:120" frames/f%03d.png && python3 bake.py 30
Writes flame.webp: a 4x4 sheet of 256x100 grey frames (brightness only; the app tints it). Frames are a
cross-faded loop (frame 15 leads back into frame 0); sparks and stars are removed by an opening filter;
a window gives the flame its taper (wide and bright at the nozzle, narrowing and fading to the tip).
"""
import sys
from PIL import Image, ImageFilter, ImageChops
import numpy as np
N=16; S=int(sys.argv[1]) if len(sys.argv)>1 else 20
CW,CH=256,100
def load(i):
    im=Image.open(f'frames/f{i+1:03d}.png').convert('L')
    im=im.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))  # drop sparks/stars
    im=im.resize((CW,CH),Image.LANCZOS)
    return np.asarray(im,dtype=np.float32)
x=np.linspace(0,1,CW); y=np.linspace(-1,1,CH)
X,Y=np.meshgrid(x,y)
hw=0.98-0.5*X                      # half-height narrows toward the tip
wy=np.clip((hw-np.abs(Y))/(0.7*hw),0,1)
wx=np.clip(X/0.02,0,1)*np.exp(-1.1*X)*np.clip((1-X)/0.25,0,1)
win=wy*wx
sheet=np.zeros((CH*4,CW*4),np.float32)
for i in range(N):
    a=load(S+i); b=load(S+N+i)
    w=i/N
    f=(1-w)*b+w*a  # crossfade: frame N-1 leads back into frame 0
    f=(np.clip((f-40)/(235-40),0,1)**1.15)*win
    r,c=divmod(i,4)
    sheet[r*CH:(r+1)*CH,c*CW:(c+1)*CW]=f
Image.fromarray((np.clip(sheet/sheet.max(),0,1)*255).astype(np.uint8)).save('flame.webp',quality=82)
