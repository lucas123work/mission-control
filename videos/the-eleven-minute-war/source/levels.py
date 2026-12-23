import numpy as np,json
z=np.load('parts.npz');D=json.load(open('timing.json'));db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-6)
act=np.load('act.npz')['act'][::10]
for s in D['shots']:
    a,b=int(s['start']*10),int(s['end']*10);k=act[a:b]>.9;q=~k;r=lambda n,m:f"{db(z[n][a:b][m]):6.1f}" if m.any() else '   -  '
    print(f"{s['name']:9} talk: v{r('v',k)} m{r('m',k)} f{r('f',k)} out{r('y',k)} | gap: m{r('m',q)} f{r('f',q)} out{r('y',q)}  min {20*np.log10(z['y'][a:b].min()+1e-6):.0f} max {20*np.log10(z['y'][a:b].max()+1e-6):.0f}")
