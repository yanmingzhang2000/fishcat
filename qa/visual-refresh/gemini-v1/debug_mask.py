from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
for p in sorted(Path('qa/visual-refresh/gemini-v1/source').glob('*-source.png')):
    rgb=np.asarray(Image.open(p).convert('RGB'))
    edge=np.concatenate([rgb[:12].reshape(-1,3),rgb[-12:].reshape(-1,3),rgb[:,:12].reshape(-1,3),rgb[:,-12:].reshape(-1,3)])
    bg=np.median(edge,axis=0).astype(np.float32)
    dist=np.linalg.norm(rgb.astype(np.float32)-bg,axis=2)
    for t in [24,32,48,64]:
        cand=np.where(dist<t,255,0).astype(np.uint8)
        mask=Image.fromarray(cand,'L').copy()
        for pt in ((0,0),(rgb.shape[1]-1,0),(0,rgb.shape[0]-1),(rgb.shape[1]-1,rgb.shape[0]-1)):
            if mask.getpixel(pt)==255: ImageDraw.floodfill(mask,pt,128,thresh=0)
        bgmask=np.asarray(mask)==128
        fg=~bgmask
        ys,xs=np.where(fg)
        bbox=(xs.min(),ys.min(),xs.max()+1,ys.max()+1)
        print(p.stem.replace('-source',''),t,bgmask.sum(),bbox)
    print()
