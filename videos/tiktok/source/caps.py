# caption chunks with times fitted to the real voice: characters are spread over the voiced time only, punctuation snaps to the nearest pause
import json,sys,numpy as np,soundfile as sf
def load(p):
    x,sr=sf.read(p,dtype='float32');x=x.reshape(len(x),-1).max(1) if x.ndim>1 else x;h=sr//100;n=len(x)//h;return np.sqrt((x[:n*h].reshape(n,h)**2).mean(1))
def run(ep,wav):
    d=json.load(open(f'{ep}/timing.json'));E=load(wav);out=[]
    for s in d['shots']:
        for l in s['lines']:
            a,b=int(l['s']*100),int(l['e']*100);e=E[a:b];th=.06*np.percentile(e,95);on=e>th
            # pauses: silent runs >= 90 ms
            gaps=[];i=0
            while i<len(on):
                if not on[i]:
                    j=i
                    while j<len(on) and not on[j]: j+=1
                    if j-i>=9 and i>0 and j<len(on): gaps.append((i,j))
                    i=j
                else: i+=1
            w=l['text'].split();c=[len(x)+1+(2.2 if x[-1] in ',' else 0)+sum(4 for q in x if q.isdigit()) for x in w];cum=np.concatenate([[0],np.cumsum(c)]);tot=cum[-1]
            v=np.concatenate([[0],np.cumsum(on)]);vt=lambda f:int(np.searchsorted(v,f*v[-1]))
            t=[vt(x/tot) for x in cum];t[0]=0;t[-1]=len(on)
            # order-preserving match of sentence/comma ends to pauses (DP)
            P=[i+1 for i,x in enumerate(w[:-1]) if x[-1] in '.?!,:'];G=gaps
            if P and G:
                INF=1e9;D=np.full((len(P)+1,len(G)+1),INF);B={};D[0,:]=0
                for i in range(1,len(P)+1):
                    skip=60 if w[P[i-1]-1][-1]==',' else 160
                    for j in range(len(G)+1):
                        o=[(D[i-1,j]+skip,(i-1,j,None))]
                        if j: 
                            m=sum(G[j-1])/2;ln=G[j-1][1]-G[j-1][0];o+=[(D[i,j-1],(i,j-1,None)),(D[i-1,j-1]+abs(m-t[P[i-1]])-min(ln,50)*.7,(i-1,j-1,j-1))]
                        D[i,j],B[i,j]=min(o,key=lambda q:q[0])
                i,j=len(P),len(G);fx=[(0,0,0)]
                while i>0:
                    pi,pj,g=B[i,j]
                    if g is not None: fx.append((P[i-1],G[g][0],G[g][1]))
                    i,j=pi,pj
                fx=sorted(fx)+[(len(w),len(on),len(on))];st=[0]*(len(w)+1);en=[0]*(len(w)+1)
                for (p,_,ps),(q,qe,qs) in zip(fx,fx[1:]):
                    base=v[ps];sp=v[qe]-base
                    for k in range(p,q+1): x=ps if k==p else qe if k==q else int(np.searchsorted(v,base+sp*(cum[k]-cum[p])/(cum[q]-cum[p])));st[k]=x if k<q else qs;en[k]=x if k>p else en[k]
            else: st=t;en=t
            # chunk: whole phrases, long ones cut into even pieces, never ending on a weak word
            ch=[];i=0;weak={'a','the','of','to','and','in','an','is','was','or','for','at','its','his','her','by','with','that',"it's",'our','your','their','be','are','as','one','no','than','how','when','from','into','could','would','so','because','if','we','you','they','it','he','she','i','not','about','every','this','these','those','i\'ll','who','only','more','very','two','three'}
            seg=[];k=0
            for q,x in enumerate(w):
                cur=' '.join(w[k:q+1])
                if q==len(w)-1 or (x[-1] in '.?!:' and len(cur)>=5) or (x[-1]==',' and len(cur)>=12 and len(' '.join(w[q+1:]))>=8): seg.append((k,q+1));k=q+1
            for a0,b0 in seg:
                L=len(' '.join(w[a0:b0]));n=max(1,-(-L//33));best=None
                import itertools
                for cuts in itertools.combinations(range(a0+1,b0),n-1):
                    z=[a0,*cuts,b0];ls=[len(' '.join(w[p:q])) for p,q in zip(z,z[1:])];sc=sum((x-L/n)**2 for x in ls)+sum(900 for x in ls if x>37)+sum(45 for q in cuts if w[q-1].lower().strip(',') in weak)
                    if best is None or sc<best[0]: best=(sc,z)
                ch+=list(zip(best[1],best[1][1:]))
            for i,j in ch: out.append({'s':round((a+st[i])/100-.04,3),'e':round((a+en[j])/100+.02,3),'t':' '.join(w[i:j]),'w':l.get('who','N'),'shot':s['name'],'last':j==len(w)})
    for p,q in zip(out,out[1:]):       # hold until the next one, unless there is a real pause
        p['e']=min(q['s'],p['e']+(.5 if q['s']-p['e']>.5 else 9))
    out[-1]['e']+=.4;json.dump(out,open(f'{ep}/caps.json','w'));sp=[(c['e']-c['s']) for c in out];print(ep,len(out),'min',round(min(sp),2),[ (c['t'],round(c['e']-c['s'],2)) for c in out if c['e']-c['s']<.45])
run(*sys.argv[1:3])
