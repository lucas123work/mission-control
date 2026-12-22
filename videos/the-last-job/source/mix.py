import numpy as np,soundfile as sf,json
from scipy.ndimage import maximum_filter1d,uniform_filter1d
from scipy.signal import butter,sosfilt
SR=48000;z=np.load('stems.npz');m,v,act=z['m'].astype(float),z['v'].astype(float),z['act'].astype(float)
db=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-9)
sp=act>.9;gap=act<.05
# level the bed slowly so quiet cues and war cues sit in one range, transients kept
lv=np.sqrt(uniform_filter1d((m**2).mean(1),int(6*SR)))+1e-6;ref=np.percentile(lv,60);m*=((ref/lv).clip(.4,2.2)**.55)[:,None]
g=10**((db(v[sp])-19-db(m[sp]))/20)      # music 19 dB under speech while speaking
bed=m*g;lift=1+(10**(8.5/20)-1)*(1-act)   # rises 8.5 dB in the gaps
# carve a pocket for speech
mid=sosfilt(butter(1,[900,3800],'band',fs=SR,output='sos'),bed,axis=0);bed=bed*lift[:,None]-mid*(.45*act)[:,None]
x=bed+v[:,None];print('speech/music dB',round(db(v[sp])-db(bed[sp]),1),'gap music rel speech',round(db(bed[gap])-db(v[sp]),1))
import subprocess,re
def lufs(x):
    sf.write('tmp.wav',x.astype('f4'),SR,subtype='FLOAT');o=subprocess.run('ffmpeg -hide_banner -i tmp.wav -af ebur128=peak=true -f null -'.split(),capture_output=True,text=True).stderr;o=o[o.rindex('Summary'):];return float(re.search(r'I:\s+(-?[\d.]+)',o)[1]),o
def lim(x,c=.84):
    pk=maximum_filter1d(np.abs(x).max(1),int(.006*SR));gr=np.minimum(1,c/np.maximum(pk,1e-6));gr=uniform_filter1d(np.minimum(gr,1),int(.006*SR));return np.clip(x*gr[:,None],-c-.02,c+.02)
k=1.
for _ in range(4):
    I,o=lufs(lim(x*k));k*=10**((-14-I)/20)
y=lim(x*k);I,o=lufs(y);print(o);sf.write('mix.wav',y.astype('f4'),SR,subtype='PCM_24')
