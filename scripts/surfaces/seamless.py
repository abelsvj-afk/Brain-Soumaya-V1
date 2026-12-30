import sys, numpy as np
from PIL import Image, ImageFilter, ImageChops
picks = {'wood':'wood-1','plaster':'plaster-1','flagstone':'flagstone-1','rock':'rock-1','soil':'soil-1','pale':'pale-1','metal':'metal-1'}
N = 1024
def flatten(a):
    # even out low-frequency lighting/vignette: divide by a wide blur, keep the overall mean colour
    im = Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    blur = np.asarray(im.filter(ImageFilter.GaussianBlur(N/6))).astype(float) + 1
    lum = blur.mean(axis=2, keepdims=True)
    return a * (lum.mean() / lum)
def crossfade(a, axis, band):
    n = a.shape[axis]
    keep = n - band
    t = np.linspace(0, 1, band)
    t = t*t*(3-2*t)
    shape = [1,1,1]; shape[axis] = band
    w = t.reshape(shape)
    head = np.take(a, range(band), axis=axis)
    tail = np.take(a, range(keep, n), axis=axis)
    out = np.take(a, range(keep), axis=axis).copy()
    blended = tail*(1-w) + head*w
    idx = [slice(None)]*3; idx[axis] = slice(0, band)
    out[tuple(idx)] = blended
    return out
for kind, src in picks.items():
    im = Image.open(f'raw/{src}.png').convert('RGB').resize((int(N*1.18), int(N*1.18)), Image.LANCZOS)
    a = np.asarray(im).astype(float)
    a = flatten(a)
    band = a.shape[0] - N
    a = crossfade(a, 1, band)
    a = crossfade(a, 0, band)
    col = Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    # height from luminance (high-passed so broad tone doesn't tilt it), then a tangent-space normal map
    g = np.asarray(col.convert('L')).astype(float)/255
    gb = np.asarray(Image.fromarray((g*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(24))).astype(float)/255
    h = g - gb
    strength = {'rock':5,'flagstone':4,'metal':3,'wood':3,'soil':4,'plaster':2,'pale':1.5}[kind]
    dx = (np.roll(h,-1,1) - np.roll(h,1,1)) * strength * 4
    dy = (np.roll(h,-1,0) - np.roll(h,1,0)) * strength * 4
    inv = 1/np.sqrt(dx*dx+dy*dy+1)
    nrm = np.stack([-dx*inv*0.5+0.5, dy*inv*0.5+0.5, inv*0.5+0.5], axis=2)*255
    col.save(f'out/{kind}.webp', quality=82, method=6)
    Image.fromarray(np.clip(nrm,0,255).astype(np.uint8)).save(f'out/{kind}-n.webp', quality=88, method=6)
    w = np.asarray(col).astype(float)
    print(kind, 'wrap x %.1f y %.1f inner %.1f' % (np.abs(w[:,0]-w[:,-1]).mean(), np.abs(w[0]-w[-1]).mean(), np.abs(w[:,511]-w[:,512]).mean()))