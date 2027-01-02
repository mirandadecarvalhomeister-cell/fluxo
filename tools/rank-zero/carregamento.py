# Apaga da arte a linha, o emblema e a palavra CARREGANDO: a página desenha a barra real no lugar.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
im=Image.open(sys.argv[1]).convert('RGB');print(im.size)
a=np.asarray(im).astype('f4');s=a.shape[1]/1672
y0,y1,x0,x1=[round(v*s) for v in(826,918,490,1150)]
top=G(a[y0-6:y0].mean(0),(8,0));bot=G(a[y1:y1+6].mean(0),(8,0))
t=np.linspace(0,1,y1-y0)[:,None,None]
fill=top[None]*(1-t)+bot[None]*t
fill+=np.random.default_rng(1).normal(0,1.1,fill.shape[:2]+(1,))
m=np.zeros(a.shape[:2],'f4');m[y0+4:y1-4,x0+10:x1-10]=1;m=G(m,4)[y0:y1,:,None]
a[y0:y1]=a[y0:y1]*(1-m)+fill*m
Image.fromarray(a.clip(0,255).astype('u1')).save(sys.argv[2],quality=90,method=6)
