import {S as S2} from './sea.js';import './land.js';import T2 from './t2.json';import {S} from './shots1.js';
const mk=(x,D,F,name,s,sub)=>{const y={...x,s,name,sub,lines:D.lines,D:D.end-D.start,L:k=>D.lines[k].s-D.start,E:k=>D.lines[k].e-D.start,env:()=>0,clock:()=>0};const a=F[name](y);return{s,u(t,P){P.scene=s;a.u(t,P)},o:a.o}};
export const emb=(x,name)=>mk(x,window.TIMING.shots.find(s=>s.name==name),S,name,x.sub().s,x.sub);
// a scene from episode two, seen inside episode one
export const emb2=(x,name)=>mk(x,T2.shots.find(s=>s.name==name),S2,name,x.sub().s,()=>x.sub().s);
