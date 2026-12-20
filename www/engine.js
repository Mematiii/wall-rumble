/* Wall Rumble engine: rules, fighters, drawing and sound. No screens here, those are in app.js.
   It runs on the phone, or on the projector page when a projector is connected. */
const $=i=>document.getElementById(i),cv=$('cv'),g=cv.getContext('2d'),TAU=Math.PI*2;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const ROLE=window.WR_ROLE||'phone';
const C=[['#7fe6ff','#2bb4e0'],['#ff8d6b','#e0482b']],W=1000;
/* boxes are fractions of the wall: x,y,w,h */
const DEMO=[[.06,.34,.18,.22],[.33,.25,.17,.34],[.6,.3,.3,.2],[.07,.68,.17,.2],[.46,.655,.46,.045],[.28,.83,.44,.17]];
let S={wall:'demo',boxes:{demo:DEMO,photo:[],proj:[]},photoR:.75,mode:1,lvl:1,size:88,snd:true,pin:null},photo=null,ext=null;
const wall=()=>ROLE==='display'||ext?'proj':S.wall;
let H=750,B=88,boxes=[],scale=1,view={w:1,h:1,x:0,y:0},mat=null,inv=null;
let state='home',fs=[],shots=[],crates=[],items=[],saws=[],parts=[],rings=[],bits=[];
let spikes=new Map(),ev=null,evT=8,itT=3,grav=1,side=0,shake=0,stop=0,slow=0,T=0,score=[0,0],phase='',phT=0,sel=-1,drag=null,deck=[];
const floor=()=>({x:0,y:H-4,w:W,h:4,floor:1});
function buildBoxes(){boxes=S.boxes[wall()].map(b=>({x:b[0]*W,y:b[1]*H,w:b[2]*W,h:b[3]*H}));boxes.push(floor());B=S.size}
function layout(){
 const st=$('stage'),rw=st.offsetWidth,rh=st.offsetHeight;if(!rw||!rh)return;const old=H,k=wall();
 const ratio=ROLE==='display'?rh/rw:k==='proj'?ext.ratio:k==='photo'?S.photoR:.75;H=Math.round(W*ratio);
 const w=Math.min(rw,rh/ratio),h=w*ratio,d=Math.min(devicePixelRatio||1,2);
 view={w,h,x:(rw-w)/2,y:(rh-h)/2};cv.width=w*d;cv.height=h*d;cv.style.width=w+'px';cv.style.height=h+'px';cv.style.left=view.x+'px';cv.style.top=view.y+'px';scale=w*d/W;
 const on=fs.map(f=>boxes.indexOf(f.on));buildBoxes();spikes.clear();saws=[];fs.forEach((f,i)=>{f.on=boxes[on[i]]||null;if(H!==old){f.y=Math.min(f.y*H/old,H-4)}});bg=null;pin()}
function homography(s,d){ // 4 points to 4 points, by elimination
 const A=[];for(let i=0;i<4;i++){const[x,y]=s[i],[u,v]=d[i];A.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])}
 for(let i=0;i<8;i++){let p=i;for(let j=i;j<8;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];if(Math.abs(A[i][i])<1e-9)return null;
  for(let j=0;j<8;j++)if(j!==i){const f=A[j][i]/A[i][i];for(let k=i;k<9;k++)A[j][k]-=f*A[i][k]}}
 return[...A.map((r,i)=>r[8]/r[i]),1]}
const ap=(m,x,y)=>{const w=m[6]*x+m[7]*y+1;return[(m[0]*x+m[1]*y+m[2])/w,(m[3]*x+m[4]*y+m[5])/w]};
function pin(){ // the four corners fit the picture to the wall, for a projector that stands at an angle
 document.querySelectorAll('.corner').forEach(e=>e.remove());cv.style.transform='';mat=inv=null;if(wall()!=='proj')return;
 const P=S.pin||[[0,0],[1,0],[1,1],[0,1]],s=[[0,0],[view.w,0],[view.w,view.h],[0,view.h]],d=P.map(p=>[p[0]*view.w,p[1]*view.h]);
 mat=homography(s,d);inv=homography(d,s);
 if(mat){const m=mat;cv.style.transform=`matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,1)`}
 if(state==='edit'&&ROLE==='phone')corners(P)}
/* ---------- sound: everything is synthesized ---------- */
let ac;const wake=()=>{if(!S.snd)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume()}catch(e){}};
function tone(f,f2,d,type='square',v=.08,at=0){if(!ac||!S.snd||state==='home'&&!at)return;const t=ac.currentTime+at,o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d)}
let nb;function noise(d,v=.15,f=1200){if(!ac||!S.snd||state==='home')return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 const t=ac.currentTime,s=ac.createBufferSource(),l=ac.createBiquadFilter(),a=ac.createGain();s.buffer=nb;l.type='lowpass';l.frequency.setValueAtTime(f,t);l.frequency.exponentialRampToValueAtTime(80,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(l).connect(a).connect(ac.destination);s.start(t,Math.random()*.5,d)}
/* ---------- fighters ---------- */
const key={};
function mk(i,x){return{i,x,y:H*.1,vx:0,vy:0,dir:i?-1:1,on:null,jumps:2,hp:100,gun:null,ammo:0,at:0,ak:'',hitDone:0,combo:0,comboT:0,hurt:0,dash:0,dcd:0,safe:1,drop:0,ph:0,land:0,dead:false,inp:{x:0},was:{},ai:{t:0,x:0,j:0,a:0},spT:0}}
const solo=f=>S.mode===1&&f.i===1||state==='home';
function reset(){shots=[];crates=[];items=[];saws=[];parts=[];rings=[];bits=[];spikes.clear();ev=null;evT=7;itT=2;grav=1;side=0;slow=0;stop=0;
 const t=spawnAt(.2),u=spawnAt(.8);fs=[mk(0,t.x),mk(1,u.x)];fs[0].y=t.y;fs[1].y=u.y}
function spawnAt(fx){let best=null,bd=1e9;for(const b of boxes){if(b.y<B*1.3)continue;const x=clamp(fx*W,b.x+B*.2,b.x+b.w-B*.2),d=Math.abs(x-fx*W)+(b.floor?120:0);if(d<bd){bd=d;best={x,y:b.y}}}return best}
const PADS=[{l:'KeyA',r:'KeyD',d:'KeyS',j:'KeyW',a:'KeyF',s:'KeyG'},{l:'ArrowLeft',r:'ArrowRight',d:'ArrowDown',j:'ArrowUp',a:'KeyL',s:'KeyK'}];
/* Every touch controller, on this phone or another one, sends {n,x,d,j,a,s}. j/a/s count presses, so a quick tap is never lost. */
const seats=[0,1].map(()=>({x:0,d:0,n:0,c:null,q:{}}));
function feed(i,m){const s=seats[i];if(!s||!m)return;const n=+m.n||0;if(n<s.n&&s.n-n<1000)return;s.n=n;s.x=clamp(+m.x||0,-1,1);s.d=m.d?1:0;
 const c={j:m.j|0,a:m.a|0,s:m.s|0};if(s.c)for(const k in c)if(c[k]!==s.c[k])s.q[k]=1;s.c=c}
const quiet=i=>{const s=seats[i];s.x=s.d=0;s.q={};s.c=null;s.n=0};
function human(f){
 const o={x:0,d:0,j:0,a:0,s:0},add=m=>{o.x+=(key[m.r]?1:0)-(key[m.l]?1:0);o.d|=key[m.d];o.j|=key[m.j];o.a|=key[m.a];o.s|=key[m.s]};
 if(S.mode===1){PADS.forEach(add);o.j|=key.Space}else add(PADS[f.i]);
 const R=seats[f.i];o.x+=R.x;o.d|=R.d;for(const k of['j','a','s'])if(R.q[k]&&!f.was[k]){o[k]=1;R.q[k]=0}
 let gp=[];try{gp=[...navigator.getGamepads()].filter(Boolean)}catch(e){}
 const p=gp[f.i];if(p){const b=n=>p.buttons[n]&&p.buttons[n].pressed;if(Math.abs(p.axes[0])>.3)o.x+=p.axes[0];o.x+=(b(15)?1:0)-(b(14)?1:0);o.d|=b(13)||p.axes[1]>.7;o.j|=b(0);o.a|=b(2)||b(7);o.s|=b(1)||b(5)}
 o.x=clamp(o.x,-1,1);return o}
const reach=()=>B*3.1;
function brain(f,dt){
 const e=fs[1-f.i],a=f.ai,L=state==='home'?1:S.lvl,o={x:0,d:0,j:0,a:0,s:0};a.t-=dt;a.cool=(a.cool||0)-dt;
 let tx=e.x,ty=e.y,close=B*.5,it=null;
 if(!f.gun)for(const i of items){const d=Math.hypot(i.x-f.x,i.y-f.y);if(d<Math.hypot(tx-f.x,ty-f.y)*1.1+B&&(!it||d<it.d))it={i,d}}
 if(it){tx=it.i.x;ty=it.i.y;close=B*.1}else if(f.gun==='blaster')close=B*3;else if(f.gun==='bomb')close=B*2.4;
 if(f.on&&spikes.has(f.on)){let b=null,bd=1e9;for(const p of boxes)if(!spikes.has(p)&&p.y>B*1.1){const x=clamp(f.x,p.x+B*.2,p.x+p.w-B*.2),d=Math.abs(x-f.x)+Math.max(0,f.y-p.y-reach())*9+Math.abs(f.y-p.y)*.5;if(d<bd){bd=d;b={x,y:p.y}}}if(b){tx=b.x;ty=b.y;close=B*.1}else o.j=1}
 const up=f.y-ty;
 if(up>B*.8&&f.on){ // climb by whichever reachable ledge gets nearest to the target
  let b=null,bd=1e9;for(const p of boxes){const r=f.y-p.y;if(r<B*.3||r>reach()||p.y<B)continue;const x=clamp(f.x,p.x+B*.15,p.x+p.w-B*.15),d=Math.abs(x-f.x)*.8+Math.abs(p.y-ty)*1.6+Math.abs(clamp(tx,p.x,p.x+p.w)-tx)*.6;if(d<bd){bd=d;b={x,y:p.y}}}
  if(b&&a.t<=0)a.go={...b,t:1.1},a.t=.5}
 if(a.go){a.go.t-=dt;if(a.go.t<0||f.on&&f.y<=a.go.y+5)a.go=null;else{tx=a.go.x;ty=a.go.y;close=B*.12}}
 const dx=tx-f.x;if(Math.abs(dx)>close)o.x=Math.sign(dx);else if(f.gun==='blaster'&&Math.abs(dx)<B*1.1&&!it)o.x=-Math.sign(dx||1);
 const rise=f.y-ty;
 if(f.on){if(rise>B*.5&&Math.abs(dx)<B*1.7)o.j=1;else if(rise<-B*.6&&!f.on.floor&&Math.abs(dx)<f.on.w)o.d=1;else if(!it&&Math.random()<.004)o.j=1}
 else if(f.vy>-B*1.2&&rise>0&&f.jumps>0)o.j=1;
 for(const c of crates)if(f.on&&Math.abs(c.y-f.y)<B*.4&&(c.x-f.x)*o.x>0&&Math.abs(c.x-f.x)<B*.75){if(Math.random()<.1)o.a=1;else if(Math.random()<.05)o.j=1}
 for(const s of saws)if(Math.hypot(s.x-f.x,s.y-f.y+B*.4)<B*1.1&&f.on)o.j=1;
 const ex=e.x-f.x,ey=e.y-f.y,r=f.gun==='blade'?B*1.15:B*.78;
 if(!e.dead&&a.cool<=0){
  if(f.gun==='blaster'&&Math.abs(ey)<B*.5||f.gun==='bomb'&&Math.abs(ex)<B*4&&Math.abs(ey)<B*2||Math.abs(ex)<r&&Math.abs(ey)<B*.7){f.want=Math.sign(ex)||1;o.a=1;a.cool=rnd(...[[.55,1.1],[.26,.6],[.12,.3]][L])}}
 if(e.at>0&&Math.abs(ex)<B&&Math.random()<[.004,.015,.04][L])o.s=1;
 if(L===0)o.x*=.8;
 if(o.j&&f.was.j)o.j=0; // press again next frame
 return o}
function start(f,k,d){f.at=d;f.ad=d;f.ak=k;f.hitDone=0}
function attack(f){
 if(f.want){f.dir=f.want;f.want=0}
 const hx=f.x+f.dir*B*.5,hy=f.y-B*.68;
 if(f.gun==='blaster'){start(f,'shoot',.2);shots.push({k:'b',x:hx+f.dir*B*.2,y:hy,vx:f.dir*B*14,vy:0,o:f.i,t:2});f.vx-=f.dir*B*1.5;tone(900,180,.12);puff(hx+f.dir*B*.25,hy,5,C[f.i][0],3)}
 else if(f.gun==='bomb'){start(f,'throw',.25);shots.push({k:'o',x:hx,y:hy,vx:f.dir*B*5.5+f.vx*.4,vy:-B*5,o:f.i,t:1.3,r:0});tone(300,500,.12,'sine')}
 else if(f.gun==='blade'){start(f,'slash',.28);noise(.15,.1,5000)}
 else{f.combo=f.comboT>0?(f.combo+1)%3:0;f.comboT=.6;const k=!f.on?'air':['jab','cross','kick'][f.combo];start(f,k,k==='kick'||k==='air'?.32:.22);f.vx+=f.dir*B*(f.on?1.6:1);noise(.07,.05,2500)}
 if(f.gun&&--f.ammo<=0){f.gun=null;puff(hx,hy,8,'#fff',3)}}
function hurt(f,d,kx,ky,by){
 if(f.dead||f.safe>0||f.dash>0||phase!=='fight')return false;
 f.hp-=d;f.hurt=.28;f.safe=.16;f.vx=kx;f.vy=ky;if(ky<0)f.on=null;shake=Math.max(shake,d*.5);stop=.045+d*.0015;
 puff(f.x,f.y-B*.6,6+d*.5|0,C[f.i][0],6);rings.push({x:f.x,y:f.y-B*.6,r:B*.1,m:B*(.4+d*.02),t:0,c:'#fff'});noise(.12,.2,1800);tone(160,50,.15,'triangle',.2);
 if(f.hp<=0)ko(f);return true}
function ko(f){f.hp=0;f.dead=true;slow=.9;shake=20;const p=pose(f);for(const[a,b]of p.lines)bits.push({x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,l:Math.hypot(a[0]-b[0],a[1]-b[1])/2,a:Math.atan2(b[1]-a[1],b[0]-a[0]),vx:f.vx*.5+rnd(-4,4)*B,vy:rnd(-9,-2)*B,va:rnd(-12,12),c:f.i});
 bits.push({x:p.head[0],y:p.head[1],head:1,l:B*.11,a:0,vx:f.vx*.7,vy:-8*B,va:5,c:f.i});puff(f.x,f.y-B*.5,50,C[f.i][0],11);noise(.6,.35,900);tone(400,40,.6,'sawtooth',.15);
 if(phase==='fight'){phase='over';phT=2.2;const w=1-f.i;if(state==='fight'){score[w]++;say(fs[w].hp<=0?'Double KO':w?'Red scores':'Blue scores')}}}
function puff(x,y,n,c,v){for(let i=0;i<n&&parts.length<420;i++){const a=rnd(TAU),s=rnd(v)*B;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-B,t:rnd(.25,.7),c})}}
function boom(x,y,o){rings.push({x,y,r:B*.2,m:B*1.7,t:0,c:'#ffd76b'});puff(x,y,36,'#ffd76b',10);puff(x,y,14,'#fff',6);shake=22;noise(.5,.4,1400);tone(120,30,.4,'sine',.3);
 for(const f of fs){const dx=f.x-x,dy=f.y-B*.5-y,d=Math.hypot(dx,dy);if(d<B*1.6)hurt(f,f.i===o?14:26,Math.sign(dx||1)*B*6,-B*6)}
 for(const c of[...crates])if(Math.hypot(c.x-x,c.y-B*.25-y)<B*1.5)smash(c)}
function smash(c){const i=crates.indexOf(c);if(i<0)return;crates.splice(i,1);puff(c.x,c.y-B*.25,12,c.hot?'#ffb14d':C[0][0],6);noise(.12,.15,3000);if(c.hot)boom(c.x,c.y-B*.25,-1);else if(Math.random()<.18)drop(c.x,c.y-B*.3)}
function drop(x,y){items.push({x,y,vy:0,k:['blaster','blade','bomb'][rnd(3)|0],t:14})}
function land(o,ny,half){ // one-way tops: boxes, then crates
 let hit=null;for(const b of boxes)if(o.x+half>b.x&&o.x-half<b.x+b.w&&o.y<=b.y+1&&ny>=b.y&&!(o.drop>0&&!b.floor)&&(!hit||b.y<hit.y))hit=b;
 for(const c of crates)if(c!==o&&Math.abs(c.x-o.x)<half+B*.25&&o.y<=c.y-B*.5+2&&ny>=c.y-B*.5&&!(o.drop>0)&&(!hit||c.y-B*.5<hit.y))hit={y:c.y-B*.5,x:c.x-B*.25,w:B*.5,crate:c};return hit}
function stepF(f,dt){
 if(f.dead)return;const free=phase==='fight',o=free?(solo(f)?brain(f,dt):human(f)):{x:0},pr=k=>o[k]&&!f.was[k];
 for(const k of['at','hurt','dash','dcd','safe','drop','comboT','land','spT'])f[k]=Math.max(0,f[k]-dt);
 const ctl=f.hurt<=0,G=B*26*grav;
 if(ctl&&f.dash<=0){const sp=B*5.2;f.vx=lerp(f.vx,o.x*sp,1-Math.pow(f.on?1e-6:.004,dt));if(Math.abs(o.x)>.2&&f.at<=0)f.dir=Math.sign(o.x);
  if(pr('j')&&f.jumps>0){f.vy=-B*(f.on?9.6:8.8);f.jumps--;f.on=null;tone(260,520,.12,'triangle',.07);puff(f.x,f.y,5,'#fff',2)}
  if(o.d&&f.on&&!f.on.floor){f.drop=.22;f.on=null;f.y+=2}else if(o.d&&!f.on)f.vy+=G*dt*.8;
  if(pr('a')&&f.at<=0)attack(f);
  if(pr('s')&&f.dcd<=0){f.dash=.17;f.dcd=.75;const d=o.x?Math.sign(o.x):f.dir;f.dir=d;f.vx=d*B*15;f.vy=0;noise(.12,.08,4000)}}
 f.was={j:o.j,a:o.a,s:o.s};
 if(f.dash>0){f.vy=0;parts.push({x:f.x,y:f.y-rnd(.2,.8)*B,vx:0,vy:0,t:.22,c:C[f.i][0]})}else f.vy=Math.min(f.vy+G*dt,B*16);
 if(!ctl)f.vx*=Math.pow(.05,dt);
 const lo=side+B*.2,hi=W-side-B*.2;let nx=f.x+f.vx*dt,ny=f.y+f.vy*dt;
 for(const c of crates)if(f.y>c.y-B*.46&&f.y-B*.9<c.y&&Math.abs(nx-c.x)<B*.43&&Math.abs(f.x-c.x)>=B*.36){const d=Math.sign(nx-f.x);c.x=clamp(c.x+d*B*1.1*dt,B*.25,W-B*.25);nx=f.x}
 if(nx<lo||nx>hi){nx=clamp(nx,lo,hi);if(side>B*.1&&free)hurt(f,12,(nx<W/2?1:-1)*B*7,-B*5)}
 f.x=nx;const air=!f.on,h=f.vy>=0?land(f,ny,B*.14):null;
 if(h){if(air&&f.vy>B*5){f.land=.14;puff(f.x,h.y,4,'#fff',2)}f.y=h.y;f.vy=0;f.on=boxes.includes(h)?h:h;f.jumps=2}else{f.y=ny;if(f.on){f.on=null;f.jumps=Math.min(f.jumps,1)}}
 if(f.y-B<0){f.y=B;f.vy=Math.max(0,f.vy)}
 f.ph+=Math.abs(f.vx)/B*dt*2.1;
 // strikes
 if(f.at>0&&!f.hitDone&&f.at<f.ad*.72&&f.ak!=='shoot'&&f.ak!=='throw'){
  const sl=f.ak==='slash',big=f.ak==='kick'||f.ak==='air',R=B*(sl?1.25:big?.95:.82),e=fs[1-f.i],dx=(e.x-f.x)*f.dir;
  if(dx>-B*.15&&dx<R&&Math.abs(e.y-f.y)<B*.8&&hurt(e,sl?18:big?13:7,f.dir*B*(big||sl?8:3),big||sl?-B*5:-B*1.5))f.hitDone=1;
  for(const c of[...crates]){const d=(c.x-f.x)*f.dir;if(d>-B*.1&&d<R&&Math.abs(c.y-f.y)<B*.7){smash(c);f.hitDone=1;break}}}
 if(free&&f.on&&spikes.get(f.on)>0&&f.spT<=0){f.spT=.5;hurt(f,11,rnd(-2,2)*B,-B*9)}
 for(let k=items.length;k--;){const i=items[k];if(Math.abs(i.x-f.x)<B*.5&&Math.abs(i.y-f.y)<B*.8&&free&&!f.gun){f.gun=i.k;f.ammo={blaster:7,blade:7,bomb:3}[i.k];items.splice(k,1);tone(500,900,.1,'triangle',.1);tone(900,1300,.1,'triangle',.08,.07)}}}
/* ---------- wall events ---------- */
const EV={
 Spikes(){const real=boxes.filter(b=>b.y>B*1.1),pick=real.sort(()=>Math.random()-.5).slice(0,Math.max(1,Math.ceil(real.length*.5)));if(pick.length===real.length&&real.length>1)pick.pop();pick.forEach(b=>spikes.set(b,0));return{t:6,run(e){if(e.t<4.6)pick.forEach(b=>spikes.set(b,1))},end(){spikes.clear()}}},
 'Crate rain'(){let n=9,q=0;return{t:4,run(e,dt){q-=dt;if(q<=0&&n-->0&&crates.length<16){q=.33;crates.push({x:rnd(B*.4,W-B*.4),y:-B*.1,vy:0,hot:Math.random()<.28})}}}},
 Saws(){const r=boxes.filter(b=>!b.floor).sort(()=>Math.random()-.5).slice(0,2);if(!r.length)r.push(boxes[boxes.length-1]);saws=r.map(b=>({b,d:rnd(b.w),x:b.x,y:b.y,g:0}));return{t:7,run(){},end(){saws.forEach(s=>puff(s.x,s.y,10,'#fff',4));saws=[]}}},
 'Closing walls'(){return{t:7,run(e){const k=e.t>5?(7-e.t)/2:e.t<1.2?e.t/1.2:1;side=W*.17*k},end(){side=0}}},
 'Low gravity'(){grav=.42;return{t:7,run(){},end(){grav=1}}}};
function perim(b,d){const p=2*(b.w+b.h);d%=p;if(d<b.w)return[b.x+d,b.y];d-=b.w;if(d<b.h)return[b.x+b.w,b.y+d];d-=b.h;if(d<b.w)return[b.x+b.w-d,b.y+b.h];return[b.x,b.y+b.h-(d-b.w)]}
let sayT=0;function say(t,d=1.3){$('say').textContent=t;sayT=d}
function step(dt){
 T+=dt;if(phase==='ready'){phT-=dt;if(phT<=0){phase='fight';if(state==='fight'){say('Fight!',.7);tone(440,880,.3,'square',.1)}}}
 if(phase==='over'){phT-=dt;if(phT<=0){if(state==='home'){round()}else if(Math.max(...score)>=3){const w=score[0]>score[1]?0:1;phase='done';say((w?'Red':'Blue')+' wins!',9e9);tone(523,523,.15,'square',.1);tone(659,659,.15,'square',.1,.15);tone(784,784,.35,'square',.1,.3)}else round()}}
 if(phase==='fight'){
  if((evT-=dt)<=0&&!ev){if(!deck.length)deck=Object.keys(EV).sort(()=>Math.random()-.5);const n=deck.pop();ev=EV[n]();if(state==='fight')say(n,1.1);tone(330,220,.4,'sawtooth',.06)}
  if((itT-=dt)<=0){itT=rnd(4,7);if(items.length<3)drop(rnd(side+B,W-side-B),-B*.2)}}
 if(ev){ev.t-=dt;ev.run(ev,dt);if(ev.t<=0){ev.end&&ev.end();ev=null;evT=rnd(4,7)}}
 fs.forEach(f=>stepF(f,dt));
 const G=B*26*grav;
 for(const c of crates){const v=c.vy;c.vy=Math.min(c.vy+G*.6*dt,B*9);const h=land(c,c.y+c.vy*dt,B*.22);if(h){if(v>B*4){noise(.08,.08,600);puff(c.x,h.y,3,'#fff',2)}c.y=h.y;c.vy=0}else c.y+=c.vy*dt;
  if(v>B*3)for(const f of fs)if(Math.abs(f.x-c.x)<B*.35&&c.y>f.y-B&&c.y<f.y-B*.4&&hurt(f,12,0,0)){c.dead=1}}
 for(const c of crates.filter(c=>c.dead))smash(c);
 for(let k=items.length;k--;){const i=items[k];i.t-=dt;i.vy=Math.min(i.vy+G*.35*dt,B*5);const h=land(i,i.y+i.vy*dt,B*.1);if(h){i.y=h.y;i.vy=0}else i.y+=i.vy*dt;if(i.t<0)items.splice(k,1)}
 for(const s of saws){s.g=Math.min(1,s.g+dt);s.d+=B*2.6*dt;[s.x,s.y]=perim(s.b,s.d);if(s.g>=1)for(const f of fs)if(Math.abs(f.x-s.x)<B*.42&&s.y>f.y-B*1.1&&s.y<f.y+B*.3)hurt(f,13,Math.sign(f.x-s.x||1)*B*6,-B*7)}
 for(let k=shots.length;k--;){const s=shots[k];s.t-=dt;let gone=s.t<=0;if(s.k==='o'){s.vy+=G*.7*dt;const h=s.vy>0&&land(s,s.y+s.vy*dt,B*.05);if(h){s.vy*=-.45;s.vx*=.6}s.r+=s.vx*dt/B}s.x+=s.vx*dt;s.y+=s.vy*dt;
  if(s.x<0||s.x>W){if(s.k==='o'){s.x=clamp(s.x,1,W-1);s.vx*=-.6}else gone=true}
  for(const f of fs)if(f.i!==s.o&&!f.dead&&Math.abs(s.x-f.x)<B*.28&&s.y>f.y-B*1.05&&s.y<f.y){if(s.k==='o')gone=true;else if(hurt(f,9,Math.sign(s.vx)*B*4,-B*2))gone=true}
  if(!gone&&s.k==='b')for(const c of crates)if(Math.abs(s.x-c.x)<B*.3&&s.y>c.y-B*.55&&s.y<c.y){smash(c);gone=true;break}
  if(gone){shots.splice(k,1);if(s.k==='o')boom(s.x,s.y,s.o)}}}
function fx(dt){shake*=Math.pow(.002,dt);for(let k=parts.length;k--;){const p=parts[k];p.t-=dt;p.vy+=B*14*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.t<=0)parts.splice(k,1)}
 for(let k=rings.length;k--;)if((rings[k].t+=dt*3.2)>1)rings.splice(k,1);
 for(const b of bits){b.vy+=B*22*dt;const h=b.vy>0&&land(b,b.y+b.vy*dt,2);if(h){b.vy*=-.35;b.vx*=.6;b.va*=.6}b.x=clamp(b.x+b.vx*dt,0,W);b.y+=b.vy*dt;b.a+=b.va*dt}
 if(sayT>0&&(sayT-=dt)<=0)$('say').textContent=''}
function round(){reset();seats.forEach(s=>s.q={});phase='ready';phT=state==='home'?.4:1;if(state==='fight')say('Round '+(score[0]+score[1]+1),1)}
/* ---------- stick figure: two-bone limbs solved from hand and foot targets ---------- */
function ik(a,t,l,bend){let dx=t[0]-a[0],dy=t[1]-a[1],d=Math.hypot(dx,dy)||.001;if(d>l*1.99){dx*=l*1.99/d;dy*=l*1.99/d;d=l*1.99}const h=Math.sqrt(Math.max(0,l*l-d*d/4))*bend;return[[a[0]+dx/2-dy/d*h,a[1]+dy/2+dx/d*h],[a[0]+dx,a[1]+dy]]}
function pose(f){
 const run=Math.min(1,Math.abs(f.vx)/(B*4)),air=!f.on,q=f.ph*TAU/2,fwd=Math.sign(f.vx||f.dir)*f.dir,idle=Math.sin(T*4+f.i)*.012,sq=f.land>0?.08:0;
 let lean=run*.13*fwd,hip=[0,-.46+sq+idle+(run&&!air?Math.abs(Math.sin(q))*-.03:0)],f1,f2,h1,h2;
 const ft=p=>[Math.cos(p)*.27*run*fwd+(1-run)*(p>q+1?-.13:.13),-Math.max(0,Math.sin(p))*.2*run];
 f1=ft(-q+Math.PI*2+0);f2=ft(-q+Math.PI);if(run<.1){f1=[.14,0];f2=[-.13,0]}
 if(air){const u=clamp(f.vy/(B*9),-1,1);f1=[.16,-.16-u*.06];f2=[-.14,-.04+u*.02]}
 const sw=Math.cos(q)*.24*run;h1=[.2+sw,-.56+idle];h2=[.12-sw,-.5-idle];if(air){h1=[.28,-.82];h2=[-.26,-.8]}
 if(f.gun)h1=[.36,-.68];
 const k=f.at>0?1-f.at/f.ad:0,p=Math.sin(Math.min(1,k*1.5)*Math.PI);let blade=-.9;
 if(f.at>0){if(f.ak==='jab'){h1=[.2+.4*p,-.7];lean+=.06*p}if(f.ak==='cross'){h2=[.1+.52*p,-.72];lean+=.14*p}if(f.ak==='kick'){f1=[.14+.5*p,-.1-.5*p];lean-=.18*p}
  if(f.ak==='air'){f1=[.2+.42*p,-.22-.1*p];f2=[-.1,-.2];lean-=.12*p}if(f.ak==='shoot')h1=[.36-.1*p,-.7-.05*p];if(f.ak==='throw')h1=[-.1+.6*k,-.95+.2*k];if(f.ak==='slash'){blade=lerp(-2,.9,Math.min(1,k*1.6));h1=[.2+.22*p,-.95+.4*k]}}
 if(f.dash>0){lean=.3;f1=[-.2,-.06];f2=[-.36,-.12];h1=[-.2,-.6];h2=[-.26,-.5]}if(f.hurt>0){lean=-.2;h1=[.3,-.9];h2=[.22,-.95]}
 const neck=[hip[0]+lean,hip[1]-.33],head=[neck[0]+lean*.4,neck[1]-.125],sh=[neck[0],neck[1]+.04];
 const a=ik(hip,f1,.235,-1),b=ik(hip,f2,.235,-1),c=ik(sh,h1,.17,1),d=ik(sh,h2,.17,1),w=z=>[f.x+z[0]*f.dir*B,f.y+z[1]*B];
 return{lines:[[hip,neck],[hip,a[0]],[a[0],a[1]],[hip,b[0]],[b[0],b[1]],[sh,c[0]],[c[0],c[1]],[sh,d[0]],[d[0],d[1]]].map(l=>l.map(w)),head:w(head),hand:w(c[1]),blade}}
/* ---------- drawing ---------- */
let bg=null;
function makeBg(){
 bg=document.createElement('canvas');bg.width=cv.width;bg.height=cv.height;const c=bg.getContext('2d');c.scale(scale,scale);
 if(wall()==='proj')return;
 if(wall()==='photo'&&photo&&photo.width){c.drawImage(photo,0,0,W,H);c.fillStyle='rgba(20,6,8,.45)';c.fillRect(0,0,W,H);return}
 c.fillStyle='#8c4a38';c.fillRect(0,0,W,H);let l=c.createRadialGradient(760,H*.7,20,760,H*.7,760);l.addColorStop(0,'#ffcf8acc');l.addColorStop(.35,'#e98b5266');l.addColorStop(1,'#1c0a10cc');c.fillStyle=l;c.fillRect(0,0,W,H);
 const R=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)},O=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()},clipBox=(x,y,w,h,fn)=>{c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);fn(w,h);c.restore()};
 const D=DEMO.map(b=>[b[0]*W,b[1]*H,b[2]*W,b[3]*H]),frame=(b,col,mat,fn)=>{const[x,y,w,h]=b;R(x+10,y+14,w,h,'#0005');R(x,y,w,h,col);R(x+8,y+8,w-16,h-16,mat);clipBox(x+20,y+20,w-40,h-40,fn)};
 frame(D[0],'#2c1a14','#e9d6b8',(w,h)=>{R(0,0,w,h,'#d9603b');O(w*.5,h*.62,w*.3,'#f7d9a0');R(0,h*.66,w,h,'#274a52');R(0,h*.78,w,6,'#f7d9a0')});
 frame(D[1],'#caa06a','#f3e6cf',(w,h)=>{R(0,0,w,h,'#27505a');c.fillStyle='#e9b44c';c.beginPath();c.ellipse(w/2,h*.7,w*.22,h*.2,0,0,TAU);c.fill();R(w*.43,h*.44,w*.14,h*.12,'#e9b44c');c.strokeStyle='#9cc28a';c.lineWidth=6;for(const a of[-.5,-.15,.2,.55]){c.beginPath();c.moveTo(w/2,h*.46);c.quadraticCurveTo(w/2+a*40,h*.25,w/2+a*w*.7,h*.14);c.stroke();O(w/2+a*w*.7,h*.14,11,'#f3795a')}});
 frame(D[2],'#1d1412','#efe0c6',(w,h)=>{R(0,0,w,h,'#f0b27a');c.fillStyle='#8d3f3a';c.beginPath();c.moveTo(0,h);c.lineTo(w*.25,h*.25);c.lineTo(w*.5,h);c.fill();c.fillStyle='#5a2a36';c.beginPath();c.moveTo(w*.25,h);c.lineTo(w*.62,h*.12);c.lineTo(w,h);c.fill();O(w*.86,h*.24,11,'#fff3e6')});
 frame(D[3],'#6d3a22','#e9d6b8',(w,h)=>{R(0,0,w,h,'#efe0c6');for(let i=0;i<5;i++){c.strokeStyle=['#d9603b','#27505a','#e9b44c','#8d3f3a','#27505a'][i];c.lineWidth=8;c.beginPath();c.arc(w/2,h,12+i*14,Math.PI,TAU);c.stroke()}});
 {const[x,y,w,h]=D[4];R(x+8,y+12,w,h,'#0005');R(x,y,w,h,'#5b3220');R(x,y,w,8,'#a5683f')}
 {const[x,y,w,h]=D[5];R(x,y,w,h,'#4a2718');R(x-10,y,w+20,16,'#8e5531');for(let i=0;i<3;i++){R(x+16+i*w/3,y+32,w/3-32,h,'#663821');O(x+w/6+i*w/3,y+66,8,'#e2b676')}}
}
function light(p,w,c1,c2,k=1){g.lineCap=g.lineJoin='round';g.strokeStyle=c2;g.globalAlpha=.38*k;g.lineWidth=w*2.4;g.stroke(p);g.globalAlpha=k;g.strokeStyle=c1;g.lineWidth=w;g.stroke(p);g.globalAlpha=1}
const line=(...q)=>{const p=new Path2D();q.forEach((a,i)=>i?p.lineTo(...a):p.moveTo(...a));return p};
function drawItem(k,x,y,a,s,c1,c2){g.save();g.translate(x,y);g.rotate(a);g.scale(s,Math.abs(s));const L=B/100;
 if(k==='blaster'){light(line([-8*L,0],[30*L,0]),9*L,c1,c2);light(line([-4*L,2*L],[-8*L,16*L]),8*L,c1,c2)}
 if(k==='blade'){light(line([0,0],[72*L,0]),6*L,'#fff',c2);light(line([8*L,-10*L],[8*L,10*L]),6*L,c1,c2)}
 if(k==='bomb'){const p=new Path2D();p.arc(0,0,12*L,0,TAU);g.fillStyle=c1;g.fill(p);light(p,3*L,'#fff',c2);light(line([6*L,-12*L],[14*L,-22*L]),4*L,'#ffd76b','#ff8d2b')}
 g.restore()}
function drawF(f){if(f.dead)return;if(f.safe>0&&f.hurt<=0&&T*20%2<1&&f.safe>.2)return;
 const p=pose(f),[a,b]=f.hurt>.18?['#fff',C[f.i][1]]:C[f.i],path=new Path2D();for(const[u,v]of p.lines){path.moveTo(...u);path.lineTo(...v)}
 light(path,B*.065,a,b);const h=new Path2D();h.arc(...p.head,B*.1,0,TAU);g.fillStyle=a;g.fill(h);light(h,B*.02,a,b);
 if(f.gun)drawItem(f.gun,...p.hand,f.gun==='blade'?p.blade*f.dir+(f.dir<0?0:0):0,f.dir,a,b);
 if(f.ak==='slash'&&f.at>0){g.globalAlpha=f.at/f.ad*.6;g.strokeStyle='#fff';g.lineWidth=B*.12;g.beginPath();g.arc(f.x,f.y-B*.6,B*.95,f.dir>0?-1.1:Math.PI-.8,f.dir>0?.8:Math.PI+1.1);g.stroke();g.globalAlpha=1}}
function draw(){
 if(!bg)makeBg();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,cv.width,cv.height);g.drawImage(bg,0,0);
 const ks=calm?0:shake;g.setTransform(scale,0,0,scale,rnd(-ks,ks)*scale*.6,rnd(-ks,ks)*scale*.6);
 const edit=state==='edit';
 boxes.forEach((b,i)=>{if(edit&&!b.floor){g.fillStyle=i===sel?'#7fe6ff55':'#7fe6ff22';g.fillRect(b.x,b.y,b.w,b.h);g.strokeStyle=i===sel?'#fff':'#7fe6ff';g.lineWidth=4;g.strokeRect(b.x,b.y,b.w,b.h);if(i===sel){g.fillStyle='#fff';g.beginPath();g.arc(b.x+b.w,b.y+b.h,W/view.w*9,0,TAU);g.fill()}}
  const sp=spikes.get(b);light(line([b.x,b.y],[b.x+b.w,b.y]),5,sp===0&&T*8%2<1?'#ff6b6b':'#e6fbff',sp!==undefined?'#ff4b4b':'#2bb4e0',edit?.9:.75);
  if(sp>0){const p=new Path2D(),n=Math.max(2,Math.round(b.w/(B*.26))),w=b.w/n;for(let k=0;k<n;k++){p.moveTo(b.x+k*w+2,b.y);p.lineTo(b.x+(k+.5)*w,b.y-B*.27);p.lineTo(b.x+(k+1)*w-2,b.y)}g.fillStyle='#e6fbff';g.fill(p);light(p,2,'#fff','#ff4b4b')}});
 if(edit){if(drag&&drag.n){const r=norm(drag);g.strokeStyle='#fff';g.setLineDash([14,10]);g.lineWidth=4;g.strokeRect(r.x,r.y,r.w,r.h);g.setLineDash([])}if(wall()==='proj'){g.strokeStyle='#7fe6ff';g.lineWidth=4;g.strokeRect(2,2,W-4,H-4)}return}
 if(side>1){for(const s of[0,1]){const x=s?W-side:side;g.fillStyle='#ff8d6b33';g.fillRect(s?x:0,0,side,H);const p=new Path2D(),n=Math.round(H/(B*.3)),h=H/n;for(let k=0;k<n;k++){p.moveTo(x,k*h);p.lineTo(x+(s?-1:1)*B*.2,(k+.5)*h);p.lineTo(x,(k+1)*h)}light(p,4,'#fff','#ff5b3b')}}
 for(const c of crates){const s=B*.5,x=c.x-s/2,y=c.y-s,[a,b]=c.hot?['#ffc15e','#ff7a1a']:C[0],p=new Path2D();p.rect(x+3,y+3,s-6,s-6);p.moveTo(x+8,y+8);p.lineTo(x+s-8,y+s-8);p.moveTo(x+s-8,y+8);p.lineTo(x+8,y+s-8);g.fillStyle=b+'55';g.fillRect(x+3,y+3,s-6,s-6);light(p,4,a,b)}
 for(const i of items){if(i.t<3&&T*8%2<1)continue;const y=i.y-B*.32+Math.sin(T*4)*B*.04;g.fillStyle='#fff3';g.beginPath();g.arc(i.x,y,B*.34,0,TAU);g.fill();drawItem(i.k,i.x-(i.k==='blade'?B*.3:i.k==='blaster'?B*.08:0),y,i.k==='blade'?-.1:0,1,'#fff','#ffd76b')}
 for(const s of saws){const r=B*.34*s.g,p=new Path2D();for(let k=0;k<=24;k++){const a=k/24*TAU+T*9,q=k%2?r:r*.76;k?p.lineTo(s.x+Math.cos(a)*q,s.y+Math.sin(a)*q):p.moveTo(s.x+Math.cos(a)*q,s.y+Math.sin(a)*q)}g.fillStyle='#bff3ff55';g.fill(p);light(p,4,'#fff','#2bb4e0');const c=new Path2D();c.arc(s.x,s.y,r*.25,0,TAU);light(c,4,'#fff','#2bb4e0')}
 for(const b of bits){const[a,c]=C[b.c];if(b.head){const p=new Path2D();p.arc(b.x,b.y,b.l,0,TAU);g.fillStyle=a;g.fill(p)}else light(line([b.x-Math.cos(b.a)*b.l,b.y-Math.sin(b.a)*b.l],[b.x+Math.cos(b.a)*b.l,b.y+Math.sin(b.a)*b.l]),B*.065,a,c)}
 fs.forEach(drawF);
 for(const s of shots)if(s.k==='b')light(line([s.x-Math.sign(s.vx)*B*.35,s.y],[s.x,s.y]),B*.06,'#fff',C[s.o][1]);else drawItem('bomb',s.x,s.y-B*.12,s.r*3,1,T*12%2<1?'#fff':C[s.o][0],C[s.o][1]);
 for(const p of parts){g.globalAlpha=Math.min(1,p.t*3);g.fillStyle=p.c;g.fillRect(p.x-3,p.y-3,6,6)}g.globalAlpha=1;
 for(const r of rings){g.globalAlpha=1-r.t;g.strokeStyle=r.c;g.lineWidth=B*.1*(1-r.t)+1;g.beginPath();g.arc(r.x,r.y,lerp(r.r,r.m,Math.sqrt(r.t)),0,TAU);g.stroke()}g.globalAlpha=1}
function findEdges(){ // long horizontal edges in the photo become ledges
 const w=200,h=Math.round(200*photo.height/photo.width),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.filter='blur(.6px)';x.drawImage(photo,0,0,w,h);const d=x.getImageData(0,0,w,h).data,L=new Float32Array(w*h);for(let i=0;i<w*h;i++)L[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
 const G=new Float32Array(w*h);let m=0;for(let y=1;y<h-1;y++)for(let i=0;i<w;i++){const v=Math.abs(L[(y+1)*w+i]-L[(y-1)*w+i]);G[y*w+i]=v;m+=v}const th=Math.max(14,m/(w*h)*2.2),runs=[];
 for(let y=h*.13|0;y<h*.95;y++){let s=-1,gap=0,sum=0;for(let i=0;i<=w;i++){const v=i<w?Math.max(G[y*w+i],G[(y-1)*w+i]*.9):0;if(v>th){if(s<0){s=i;sum=0}gap=0;sum+=v}else if(s>=0&&(++gap>3||i===w)){const n=i-gap-s+1;if(n>=20)runs.push({x:s,y,n,q:sum*Math.min(1,n/60)});s=-1}}}
 runs.sort((a,b)=>b.q-a.q);const out=[];for(const r of runs){if(out.length>=9)break;if(out.some(o=>Math.abs(o.y-r.y)<h*.07&&r.x<o.x+o.n&&o.x<r.x+r.n))continue;out.push(r)}return out.map(r=>[r.x/w,r.y/h,r.n/w,.02])}
const norm=d=>({x:Math.min(d.x,d.n[0]),y:Math.min(d.y,d.n[1]),w:Math.abs(d.x-d.n[0]),h:Math.abs(d.y-d.n[1])});
/* ---------- what the controllers show ---------- */
const snapshot=()=>({st:state,ph:phase,sc:score,p:fs.map(f=>[Math.max(0,Math.ceil(f.hp)),f.gun,f.ammo])});
function enter(s){const was=state;state=s;for(const k in key)key[k]=0;
 if(s==='home'){sel=-1;sayT=0;$('say').textContent='';score=[0,0];buildBoxes();round()}
 if(s==='edit'){$('say').textContent='';sayT=0;spikes.clear();fs=[];layout()}
 if(s==='fight'&&was!=='pause'){seats.forEach((_,i)=>quiet(i));score=[0,0];layout();round()}}
function command(d){if(d==='pause'&&state==='fight'&&phase!=='done')enter('pause');if(d==='resume'&&state==='pause')enter('fight');if(d==='start'||d==='restart'){state='home';enter('fight')}if(d==='quit')enter('home')}
let acc=0,last=0;
function tick(dt){if(state==='fight'||state==='home'){if(stop>0)stop-=dt;else{acc+=dt*(slow>0?.3:1);slow=Math.max(0,slow-dt);while(acc>=1/60){step(1/60);fx(1/60);acc-=1/60}}}else T+=dt;if(cv.width>2)draw()}
