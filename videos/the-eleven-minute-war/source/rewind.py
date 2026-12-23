# the rewind: this episode's own footage, run backwards and slowing to a stop. Clips stay >= 9 frames so it never strobes.
import json,math,subprocess,numpy as np
d=json.load(open('timing.json'));S={s['name']:s for s in d['shots']};W,H=1920,1080;R=S['rewind'];n=math.ceil(R['end']*24-1e-3)-math.ceil(R['start']*24-1e-3)
plan=[('waiting',.80,10,5),('climb',.90,11,5),('climb',.45,11,5),('notice',.6,10,5),('blackout',.75,11,5),('bridge',.6,11,4),('water',.7,11,4),('answer',.93,12,4),('answer',.55,12,4),('strike',.80,None,3.2)]
last=22;used=sum(p[2] or 0 for p in plan);plan[-1]=(*plan[-1][:2],n-used-last,3.2);plan.append(('deck',.93,last,1.2));fr=[]
def grab(shot,f,cnt,step,ease=False):
    s=S[shot];L=int((s['end']-s['start'])*24);steps=np.linspace(step,step*.35 if ease else step,cnt);pos=np.clip(f*L-np.cumsum(steps),0,L-2);a=int(pos.min());b=int(pos.max())+2
    p=subprocess.run(['ffmpeg','-loglevel','error','-f','concat','-safe','0','-i',f'join/{shot}.txt','-vf',f'trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    v=np.frombuffer(p,np.uint8).reshape(-1,H,W,3);out=[]
    for x in pos: i=min(len(v)-2,int(x-a));q=x-a-i;out.append((v[i]*(1-q)+v[i+1]*q).astype('f4'))
    return out
rs=np.random.RandomState(1);k=0
P=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','seg/rewind.mp4'],stdin=subprocess.PIPE)
prev=None;y=np.arange(H)
for sh,f,c,st in plan:
    clip=grab(sh,f,c,st,sh in('strike','deck'))
    for j,im in enumerate(clip):
        if prev is not None and j<3: im=prev*(1-(j+1)/4)+im*(j+1)/4          # soft joins, no hard flashes
        amt=(1-k/n)**.8;o=im.copy();band=int((k*37)%(H+240))-120
        for yy in range(max(0,band),min(H,band+70)): o[yy]=np.roll(im[yy],int(14*amt*math.sin(yy*.35+k)),0)
        o=o*(1-.10*amt*((y//2)%2))[:,None,None];g=o.mean(2,keepdims=True);o=o*(1-.35*amt)+g*np.array([.95,1.0,1.06])*.35*amt
        e=min(1,(n-1-k)/3+.35);P.stdin.write(o.clip(0,255).astype('uint8').tobytes());k+=1
    prev=clip[-1]
P.stdin.close();P.wait();print('rewind frames',k,'of',n)
