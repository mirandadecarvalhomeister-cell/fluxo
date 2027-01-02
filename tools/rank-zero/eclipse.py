# Noite do eclipse: nova luz sobre a arte vale.png. uso: eclipse.py entrada saida
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
im=Image.open(sys.argv[1]).convert('RGB').resize((2200,1238),Image.LANCZOS)
a=(np.asarray(im)/255.).astype('f4');h,w,_=a.shape
y,x=np.mgrid[0:h,0:w].astype('f4');s=w/1672
def blob(cx,cy,rx,ry):return np.exp(-(((x/s-cx)/rx)**2+((y/s-cy)/ry)**2))
r,g,b=a[...,0],a[...,1],a[...,2]
L=.3*r+.59*g+.11*b
d=np.hypot(x/s-1157,y/s-140)
warm=np.clip((r-b)*2.2,0,1);teal=np.clip((np.minimum(g,b)-r)*2.4,0,1)
def col(*c):return np.array(c,'f4')/255
# base noturna: mapa de tons índigo > petróleo > lua
t=np.clip(L,0,1)[...,None]**1.25
night=np.where(t<.5,col(5,8,20)+(col(34,58,92)-col(5,8,20))*t*2,col(34,58,92)+(col(150,176,205)-col(34,58,92))*(t*2-1))
out=night*.72+(a*col(120,140,200))*.38
# céu: horizonte em brasa
ceu=np.clip(1-(y/s-240)/70,0,1)*np.clip((x/s-560)/250,0,1)
sol=blob(1560,250,330,110)
out=out+(a**1.5*warm[...,None]*col(255,92,70))*(.75*sol)[...,None]
# luz do portal sobre névoa, pedra e capa
luz=np.exp(-d/330)+.35*np.exp(-d/800)
out=out+(a**1.35)*col(70,235,215)*(luz*.62)[...,None]
dentro=np.clip((232-d)/30,0,1)
glow=np.clip(dentro*np.maximum(teal*1.1,warm*np.clip((L-.5)*3,0,1)),0,1)
keep=np.clip(glow,0,1)[...,None]
out=out*(1-keep)+np.clip(a**1.15*1.12,0,1)*keep
# a vila acesa
vila=np.exp(-(((x/s-900)/235)**4+((y/s-590)/95)**4))
win=vila*np.clip((warm-.28)*2.6,0,1)
out=out+(a*col(255,150,60))*win[...,None]*1.15
# folhas viram fagulhas
f=np.clip((r-b-.42)*4,0,1)*(1-ceu)*(1-vila)*np.clip((L-.45)*4,0,1)*(y/s>300)
out=out+col(255,176,84)*f[...,None]*.55
# brilho
hi=np.clip(out-.55,0,1)+win[...,None]*col(255,130,50)*.5
bloom=sum(np.stack([G(hi[...,c],k*s) for c in range(3)],-1)*m for k,m in((5,.5),(22,.7),(70,.9)))
out=1-(1-np.clip(out,0,1))*(1-np.clip(bloom,0,1)*.85)
vig=1-.42*np.clip(np.hypot((x/w-.62)/.75,(y/h-.42)/.8)-.45,0,1)
out=np.clip(out*vig[...,None],0,1)
Image.fromarray((out*255).astype('u1')).save(sys.argv[2],quality=88,method=6)
