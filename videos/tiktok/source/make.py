# make.py ep part : joins the pieces, cuts the sound, adds a music-only tail, levels to -14 LUFS, encodes, then checks the file
import json,math,sys,subprocess,re,glob,os,numpy as np,soundfile as sf
from scipy.ndimage import maximum_filter1d,uniform_filter1d
from scipy.signal import resample_poly
SR=48000;e,n=sys.argv[1],int(sys.argv[2]);P=json.load(open('parts.json'))[e];D=json.load(open(e+'/timing.json'));src={'e1':'../film1b','e2':'../film2'}[e];TL=53
near=lambda v:min([s['start'] for s in D['shots']],key=lambda q:abs(q-v))
a,b=near(P['parts'][n-1][0]),near(P['parts'][n-1][1]);fa,fb=(math.ceil(q*24-1e-3) for q in(a,b));N=fb-fa+TL
L=[];cnt=0
for s in D['shots']:
    if a-1e-6<=s['start']<b-1e-6: L+=sorted(glob.glob(f"{e}/ch/{s['name']}_[0-9][0-9].mp4"))
L.append(f'{e}/ch/tail_{n-1}.mp4');t=f'{e}/join_{n}.txt';open(t,'w').write(''.join(f"file '{os.path.abspath(x)}'\n" for x in L))
def ln(sec): return int(round(sec*SR))
i0,m,k=ln(fa/24),ln((fb-fa)/24),ln(TL/24);x,_=sf.read(src+'/mix.wav',start=i0,stop=i0+m+k,dtype='float32');x=np.pad(x,((0,m+k-len(x)),(0,0)))
mu=np.zeros((k+SR//4,2),'f4');w0=i0+m-SR//4
for f in sorted(glob.glob(src+'/mus_*.npz')):
    z=np.load(f);i=int(z['i']);q=z['x']
    if i<w0+len(mu) and i+len(q)>w0: u=max(i,w0);v=min(i+len(q),w0+len(mu));mu[u-w0:v-w0]+=q[u-i:v-i]
r=np.sqrt((mu**2).mean())+1e-6;ref=np.sqrt((x[:m]**2).mean());mu*=min(ref*.42/r,30 if r>1e-4 else 0);c=SR//4                      # music carries the end card, about 7 dB under the talk
fo=np.linspace(1,0,c)[:,None]**.7;fi=np.linspace(0,1,c)[:,None]**.7;y=x.copy();y[m:]=0;last=[l['e'] for s in D['shots'] for l in s['lines'] if a<=l['s']<b][-1];gap=min(c,max(int(.03*SR),i0+m-ln(last+.05)))
y[m-gap:m]*=np.linspace(1,0,gap)[:,None]**.7;y[m-c:m]+=mu[:c]*fi;tl=mu[c:c+k]*np.minimum(1,np.linspace(TL/24/1.3,0,k))[:,None]**1.2;y[m:m+k]+=tl;h=int(.02*SR);y[:h]*=np.linspace(0,1,h)[:,None]
def lufs(w):
    sf.write(f'{e}/t{n}.wav',w,SR,subtype='FLOAT');o=subprocess.run(f'ffmpeg -hide_banner -i {e}/t{n}.wav -af ebur128=peak=true -f null -'.split(),capture_output=True,text=True).stderr;o=o[o.rindex('Summary'):];return float(re.search(r'I:\s+(-?[\d.]+)',o)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',o)[1])
def lim(w,c=.82): pk=maximum_filter1d(np.abs(w).max(1),int(.008*SR));g=np.minimum(1,c/np.maximum(pk,1e-6));return np.clip(w*np.minimum(uniform_filter1d(g,int(.008*SR)),uniform_filter1d(g,int(.12*SR)))[:,None],-c-.01,c+.01).astype('f4')
g=1.
for _ in range(3): g*=10**((-14-lufs(lim(y*g))[0])/20)
y=lim(y*g);print(e,n,'sound',lufs(y),'gain dB',round(20*np.log10(g),1));sf.write(f'{e}/a{n}.wav',y,SR,subtype='PCM_24')
slug={'e1':'the-last-job','e2':'the-eleven-minute-war'}[e];os.makedirs('out',exist_ok=True);o=f'out/{slug}-part-{n}.mp4'
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',t,'-i',f'{e}/a{n}.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','medium','-crf','19','-maxrate','9M','-bufsize','18M','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','48','-threads','2','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',o],check=True)
j=json.loads(subprocess.run(['ffprobe','-v','error','-count_packets','-show_entries','stream=codec_type,width,height,nb_read_packets,duration','-of','json',o],capture_output=True,text=True).stdout)['streams'];v=j[0];A=j[1]
q=subprocess.run(['ffmpeg','-hide_banner','-i',o,'-vf','crop=1080:1100:0:330,blackdetect=d=0.4:pix_th=0.06,freezedetect=n=0.0006:d=2.4','-af','silencedetect=n=-45dB:d=0.9','-f','null','-'],capture_output=True,text=True).stderr
print(e,n,'OK' if int(v['nb_read_packets'])==N and 60<=float(v['duration'])<=120 and (v['width'],v['height'])==(1080,1920) else 'BAD',v['nb_read_packets'],N,'v',v['duration'],'a',A['duration'],round(os.path.getsize(o)/1e6),'MB | black',re.findall(r'black_start:([\d.]+) black_end:([\d.]+)',q),'freeze',re.findall(r'freeze_start: ([\d.]+)',q),re.findall(r'freeze_duration: ([\d.]+)',q),'silence',re.findall(r'silence_start: ([\d.]+)',q))
