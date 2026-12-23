// node run.cjs <e1|e2> still shot:frac.. | r f0 f1 out | tail i out | probe
const {chromium}=require('playwright');const fs=require('fs');const {spawn}=require('child_process');
const [,,ep,mode,...a]=process.argv;process.chdir(__dirname+'/'+ep);const T=JSON.parse(fs.readFileSync('timing.json'));const PJ=JSON.parse(fs.readFileSync('../parts.json'))[ep];
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=4096']});const p=await b.newPage();
p.on('console',m=>{const s=m.text();if(!/GPU stall|GL Driver/.test(s))console.log('>>',s.slice(0,900))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.evaluate(o=>Object.assign(window,o),{TIMING:T,FONT:fs.readFileSync('archivo.woff2').toString('base64'),SRC:fs.readFileSync('script.txt','utf8').replace(/ \|\| .*?(?= \{)/g,''),PARTS:PJ,CAPS:JSON.parse(fs.readFileSync('caps.json')),EP:+ep[1]});await p.addScriptTag({path:process.env.OUTJS||'out.js'});await p.evaluate(()=>boot());
const get=async(e,...q)=>Buffer.from((await p.evaluate(e,q)).split(',')[1],'base64');
const enc=o=>spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r','24','-i','-','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-threads','1',o],{stdio:['pipe','inherit','inherit']});const put=async(ff,d)=>{if(!ff.stdin.write(d))await new Promise(r=>ff.stdin.once('drain',r))};const end=async ff=>{ff.stdin.end();await new Promise(r=>ff.on('close',r))};
if(mode=='still'){fs.mkdirSync('st',{recursive:true});for(const q of a){const [n,...fr]=q.split(':');for(const f of fr){const t0=Date.now();try{let d;if(n=='tail')d=await get(([i,k])=>tail(i,k),+f,1.2);else{const s=T.shots.find(s=>s.name==n);d=await get(([t])=>frame(t),s.start+(+f)*(s.end-s.start))}fs.writeFileSync(`st/${n}_${f}.jpg`,d)}catch(e){console.log('ERR',n,f,e.message.slice(0,600))}if(process.env.V)console.log(n,f,Date.now()-t0)}}}
else if(mode=='probe'){const o={};for(const s of T.shots)if((!a.length||a.includes(s.name))&&s.name!='rewind')try{o[s.name]=await p.evaluate(n=>probe(n),s.name)}catch(e){console.log('ERR',s.name,e.message.slice(0,300))}fs.writeFileSync('probe'+(a.length?'_'+a[0]:'')+'.json',JSON.stringify(o))}
else if(mode=='tail'){const ff=enc(a[1]);for(let k=0;k<+(a[2]||53);k++)await put(ff,await get(([i,k])=>tail(i,k),+a[0],k/24));await end(ff)}
else{const ff=enc(a[2]);for(let f=+a[0];f<+a[1];f++)await put(ff,await get(([t])=>frame(t),f/24+1e-4));await end(ff)}
await b.close()})();
