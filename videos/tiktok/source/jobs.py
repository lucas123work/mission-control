import json,math
P=json.load(open('parts.json'))
for e in('e1','e2'):
    d=json.load(open(e+'/timing.json'));end=P[e]['parts'][-1][1]
    for s in d['shots']:
        if s['start']>end-.5: continue
        a,b=math.ceil(s['start']*24-1e-3),math.ceil(s['end']*24-1e-3);i=0;n=s['name']
        if n=='rewind': print(e,'rewind_00',a,b);continue
        while a<b:
            q=min(b,a+120);q=b if b-q<30 else q;print(e,f'{n}_{i:02d}',a,q);a=q;i+=1
    for i in range(len(P[e]['parts'])): print(e,f'tail_{i}',i,53)
