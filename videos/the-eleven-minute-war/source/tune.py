from snd import *
def f0(x,exp):
    x=x[int(.25*SR):int(1.25*SR)];x=x-x.mean();n=len(x)
    if n<9000: return None
    X=np.abs(np.fft.rfft(x*np.hanning(n),1<<18));fr=SR/(1<<18);best=None
    for o in(-24,-12,0,12,24):            # harmonic comb score around each octave of the name
        for c in np.arange(-90,91,3):
            f=exp*2**((o+c/100)/12)
            if f<24: continue
            s=sum(X[int(round(f*h/fr))]/h**.3 for h in range(1,13) if f*h<9000)-.7*sum(X[int(round(f*(h+.5)/fr))]/(h+.5)**.3 for h in range(0,12) if f*h<9000)
            if best is None or s>best[0]: best=(s,o,c)
    return best[1:]
for i in ['cello','violin','contrabass','french-horn','trombone','tuba','harp','piano']:
    out=[]
    for k in sorted(bank(i)):
        if i=='piano' and k%4: continue
        r=f0(raw(i,k),440*2**((k-69)/12))
        if r and (r[0] or abs(r[1])>18): out.append((k,)+tuple(int(v) for v in r))
    print(i,'off:',out,flush=True)
