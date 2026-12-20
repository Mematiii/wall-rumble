/* Wall Rumble engine: rules, fighters, drawing and sound. No screens here, those are in app.js.
   It runs on the phone, or on the projector page when a projector is connected. */
const $=i=>document.getElementById(i),cv=$('cv'),TAU=Math.PI*2;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let g=cv.getContext('2d');
const ROLE=window.WR_ROLE||'phone';
const W=1000,CR=['#7fe6ff','#2bb4e0'];
/* n name, c light and glow colour, d shade for the far arm and leg, cd seconds between powers, p power, u ultimate */
const HERO={
 volt:{n:'Volt',c:['#ffe86b','#e8a400'],d:'#d1a526',cd:5,p:'Lightning jumps to a rival and stuns',un:'Thunderstorm',u:'Lightning strikes all over the wall'},
 frost:{n:'Frost',c:['#8deaff','#1fa5e0'],d:'#3fb2d4',cd:5.5,p:'Ice shard freezes what it hits',un:'Deep freeze',u:'The rival freezes, then every ledge turns to ice'},
 blaze:{n:'Blaze',c:['#ff8f55','#f0401a'],d:'#d9592c',cd:4,p:'Burning charge that keeps hurting',un:'Meteor',u:'A meteor lands on the rival and sets the ledge on fire'},
 shade:{n:'Shade',c:['#c3a2ff','#7a3df0'],d:'#8a63d6',cd:3.8,p:'Appear behind a rival, next hit is stronger',un:'Shadow squad',u:'Three shadow copies attack together'},
 gravi:{n:'Gravi',c:['#7df5ac','#12b765'],d:'#3fbf78',cd:4.5,p:'Lift a rival and throw them, crates too',un:'Upside down',u:'Gravity flips and everyone falls to the ceiling'},
 titan:{n:'Titan',c:['#ff9cc4','#e0347f'],d:'#d65c92',cd:4,p:'Ground slam that launches anyone close',un:'Giant',u:'Grow huge for a few seconds'}},HK=Object.keys(HERO);
let C=[HERO.frost.c,HERO.blaze.c],HS=['frost','blaze'],meter=[0,0];
const okHero=k=>HERO[k]?k:'frost';
function setHeroes(a){HS=[okHero(a[0]),okHero(a[1])];C=HS.map(k=>HERO[k].c);DK=HS.map(k=>HERO[k].d);if(HS[0]===HS[1]){C[1]=['#fbf6ff',C[0][1]];DK[1]='#c9c2cf'}} // same fighter twice: the second one is white
const heroName=i=>HERO[HS[i]].n+(i&&HS[0]===HS[1]?' 2':'');
/* boxes are fractions of the wall: x,y,w,h */
const ROOMS={
living:{n:'Living room',r:.5951,b:[[.0846,.2845,.1986,.02],[.373,.3742,.2526,.02],[.7259,.2845,.2441,.02],[.1309,.5777,.1934,.02],[.694,.5602,.2148,.02],[.2819,.7396,.4316,.02]]},
game:{n:'Game room',r:.5951,b:[[.0208,.2867,.2585,.02],[.3789,.2702,.2422,.02],[.722,.2877,.2546,.02],[.0365,.5821,.2422,.02],[.722,.5383,.25,.02],[.3249,.6696,.3503,.02],[.0365,.744,.2331,.02],[.7305,.744,.2409,.02]]},
kitchen:{n:'Kitchen',r:.5951,b:[[.0749,.3414,.2201,.02],[.321,.2144,.2454,.02],[.722,.4026,.2526,.02],[.0749,.5361,.2201,.02],[.722,.6018,.2526,.02],[.2734,.7298,.4453,.02]]},
garage:{n:'Garage',r:.5951,b:[[.0326,.2265,.2344,.02],[.3372,.2954,.3268,.02],[.7331,.2254,.2357,.02],[.0117,.5536,.2871,.02],[.7012,.5492,.2897,.02],[.0417,.698,.1973,.02],[.2949,.6915,.403,.02],[.748,.6958,.2214,.02]]},
library:{n:'Library',r:.5951,b:[[.0365,.2943,.2357,.02],[.2161,.3873,.1009,.02],[.373,.395,.2943,.02],[.748,.326,.2174,.02],[.0195,.5996,.179,.02],[.6022,.4825,.1113,.02],[.7454,.5711,.2344,.02],[.3132,.7407,.306,.02]]},
kids:{n:'Kids room',r:.5143,b:[[.0488,.3709,.1445,.02],[.278,.3443,.1022,.02],[.3672,.6316,.1842,.02],[.5618,.3456,.138,.02],[.6732,.5557,.1686,.02],[.0475,.738,.1953,.02],[.4036,.7544,.1699,.02],[.8307,.757,.1374,.02]]}};
let S={wall:'living',boxes:{photo:[],proj:[]},photoR:.75,mode:1,lvl:1,size:88,snd:true,pin:null,hero:'volt'},photo=null,ext=null;
const wall=()=>ROLE==='display'||ext?'proj':S.wall,ledges=k=>ROOMS[k]?ROOMS[k].b:S.boxes[k];
const pics={},pic=k=>{if(!pics[k]){const i=pics[k]=new Image();i.onload=()=>{bg=null};i.src='img/'+k+'.jpg'}return pics[k]};
let H=750,B=88,boxes=[],scale=1,view={w:1,h:1,x:0,y:0},mat=null,inv=null;
let state='home',fs=[],shots=[],crates=[],items=[],saws=[],parts=[],rings=[],rags=[],dust=[],stars=[],ghosts=[],tags=[],cam={x:W/2,y:300,z:1},zones=[],bolts=[],ice=0,iceT=0,ups=0,dim=0;
let spikes=new Map(),ev=null,evT=8,itT=3,grav=1,side=0,shake=0,stop=0,slow=0,T=0,score=[0,0],phase='',phT=0,sel=-1,drag=null,deck=[];
const floor=()=>({x:0,y:ups>0?H-64:H-4,w:W,h:4,floor:1});
function buildBoxes(){if(ups>0){boxes=[floor()];B=S.size;return}boxes=ledges(wall()).map(b=>({x:b[0]*W,y:b[1]*H,w:b[2]*W,h:b[3]*H}));boxes.push(floor());B=S.size}
function layout(){
 const st=$('stage'),rw=st.offsetWidth,rh=st.offsetHeight;if(!rw||!rh)return;const old=H,k=wall();
 const ratio=ROLE==='display'?rh/rw:k==='proj'?ext.ratio:k==='photo'?S.photoR:ROOMS[k].r;H=Math.round(W*ratio);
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
/* ---------- fighters ---------- */
const key={};
function mk(i,x){return{i,x,y:H*.1,vx:0,vy:0,dir:i?-1:1,on:null,jumps:2,hp:100,gun:null,ammo:0,at:0,ak:'',hitDone:0,combo:0,comboT:0,hurt:0,ht:'',dash:0,dcd:0,lunge:0,buf:0,flip:0,tum:0,down:0,rot:0,rise:0,skid:0,p:null,trail:[],chain:0,chT:0,stepN:0,cheer:0,safe:1,drop:0,ph:0,land:0,dead:false,inp:{x:0},was:{},ai:{t:0,x:0,j:0,a:0},spT:0,h:HS[i],pw:0,ult:meter[i],frozen:0,held:0,hdir:1,fire:0,crit:0,burn:0,burnT:0,big:0,sz:1,slam:0}}
const solo=f=>S.mode===1&&f.i===1||state==='home';
function reset(){ups=0;ice=0;dim=0;zones=[];bolts=[];buildBoxes();shots=[];crates=[];items=[];saws=[];parts=[];rings=[];rags=[];dust=[];stars=[];ghosts=[];tags=[];spikes.clear();ev=null;evT=7;itT=2;grav=1;side=0;slow=0;stop=0;
 const t=spawnAt(.2),u=spawnAt(.8);fs=[mk(0,t.x),mk(1,u.x)];fs[0].y=t.y;fs[1].y=u.y}
function spawnAt(fx){let best=null,bd=1e9;for(const b of boxes){if(b.y<B*1.3)continue;const x=clamp(fx*W,b.x+B*.2,b.x+b.w-B*.2),d=Math.abs(x-fx*W)+(b.floor?120:0);if(d<bd){bd=d;best={x,y:b.y}}}return best}
const PADS=[{l:'KeyA',r:'KeyD',d:'KeyS',j:'KeyW',a:'KeyF',s:'KeyG',p:'KeyR'},{l:'ArrowLeft',r:'ArrowRight',d:'ArrowDown',j:'ArrowUp',a:'KeyL',s:'KeyK',p:'KeyJ'}];
/* Every touch controller, on this phone or another one, sends {n,x,d,j,a,s,p}. j/a/s/p count presses, so a quick tap is never lost. */
const seats=[0,1].map(()=>({x:0,d:0,n:0,c:null,q:{}}));
function feed(i,m){const s=seats[i];if(!s||!m)return;const n=+m.n||0;if(n<s.n&&s.n-n<1000)return;s.n=n;s.x=clamp(+m.x||0,-1,1);s.d=m.d?1:0;
 const c={j:m.j|0,a:m.a|0,s:m.s|0,p:m.p|0};if(s.c)for(const k in c)if(c[k]!==s.c[k])s.q[k]=1;s.c=c}
const quiet=i=>{const s=seats[i];s.x=s.d=0;s.q={};s.c=null;s.n=0};
function human(f){
 const o={x:0,d:0,j:0,a:0,s:0,p:0},add=m=>{o.x+=(key[m.r]?1:0)-(key[m.l]?1:0);o.d|=key[m.d];o.j|=key[m.j];o.a|=key[m.a];o.s|=key[m.s];o.p|=key[m.p]};
 if(S.mode===1){PADS.forEach(add);o.j|=key.Space}else add(PADS[f.i]);
 const R=seats[f.i];o.x+=R.x;o.d|=R.d;for(const k of['j','a','s','p'])if(R.q[k]&&!f.was[k]){o[k]=1;R.q[k]=0}
 let gp=[];try{gp=[...navigator.getGamepads()].filter(Boolean)}catch(e){}
 const p=gp[f.i];if(p){const b=n=>p.buttons[n]&&p.buttons[n].pressed;if(Math.abs(p.axes[0])>.3)o.x+=p.axes[0];o.x+=(b(15)?1:0)-(b(14)?1:0);o.d|=b(13)||p.axes[1]>.7;o.j|=b(0);o.a|=b(2)||b(7);o.s|=b(1)||b(5);o.p|=b(3)||b(4)}
 o.x=clamp(o.x,-1,1);return o}
const reach=()=>B*3.1;
function brain(f,dt){
 const e=fs[1-f.i],a=f.ai,L=state==='home'?1:S.lvl,o={x:0,d:0,j:0,a:0,s:0,p:0};a.t-=dt;a.cool=(a.cool||0)-dt;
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
 const ex=e.x-f.x,ey=e.y-f.y,r=f.gun==='blade'?B*1.15:B*.8;
 if(!e.dead&&a.cool<=0){
  if(f.gun==='blaster'&&Math.abs(ey)<B*.5||f.gun==='bomb'&&Math.abs(ex)<B*4&&Math.abs(ey)<B*2||Math.abs(ex)<r&&Math.abs(ey)<B*.7){f.want=Math.sign(ex)||1;o.a=1;a.cool=rnd(...[[.55,1.1],[.26,.6],[.12,.3]][L])}}
 if(e.at>0&&Math.abs(ex)<B&&Math.random()<[.004,.015,.04][L])o.s=1;
 if(!e.dead&&!f.gun&&canPower(f,e)&&Math.random()<(f.ult>=100?[.008,.02,.045]:[.008,.025,.07])[L])o.p=1;
 if(L===0)o.x*=.8;
 if(o.j&&f.was.j)o.j=0; // press again next frame
 return o}
/* moves: d length, a..b when it can land (0 to 1), dm damage, r reach, kx/ky push, then keyframes [time, pose] */
const MOVES={
 jab:{d:.21,a:.2,b:.6,dm:6,r:.84,kx:2.6,ky:-1,hit:'hi',s:'jab',w:'whoosh',lim:'h1',k:[[.14,{h1:[.06,-.72],lean:-.02}],[.32,{h1:[.7,-.78],h2:[.02,-.68],lean:.2,hx:.07,f1:[.28,0],f2:[-.2,0]}],[.55,{h1:[.66,-.78],h2:[.02,-.68],lean:.18,hx:.07,f1:[.28,0],f2:[-.2,0]}]]},
 cross:{d:.25,a:.24,b:.64,dm:7,r:.88,kx:3.2,ky:-1.2,hit:'hi',s:'cross',w:'whoosh',lim:'h2',k:[[.18,{h2:[-.2,-.7],lean:-.06,hy:-.42}],[.36,{h2:[.74,-.78],h1:[.02,-.7],lean:.17,hx:.16,hy:-.4,f1:[.34,0],f2:[-.28,-.02]}],[.6,{h2:[.7,-.78],h1:[.02,-.7],lean:.16,hx:.16,hy:-.4,f1:[.34,0],f2:[-.28,-.02]}]]},
 upper:{d:.32,a:.3,b:.66,dm:9,r:.8,kx:3,ky:-3.4,hit:'up',s:'kick',w:'heavy',lim:'h2',k:[[.24,{hy:-.3,lean:.26,h2:[.0,-.2],h1:[.22,-.6],f1:[.24,0],f2:[-.2,0]}],[.44,{hy:-.5,hx:.12,lean:.02,h2:[.52,-1.12],h1:[-.06,-.56],f1:[.2,0],f2:[-.14,-.03]}],[.68,{hy:-.48,hx:.12,lean:-.02,h2:[.46,-1.14],h1:[-.06,-.58],f1:[.2,0],f2:[-.12,0]}]]},
 round:{d:.42,a:.3,b:.62,dm:14,r:1,kx:8,ky:-5,hit:'big',s:'kick',w:'heavy',lim:'f2',k:[[.22,{hy:-.4,lean:.12,h1:[.2,-.8],h2:[.2,-.66],f1:[.14,0],f2:[-.32,-.12]}],[.4,{hy:-.47,hx:.12,lean:-.34,h1:[-.16,-.62],h2:[-.4,-.66],f1:[.04,0],f2:[.74,-.84]}],[.6,{hy:-.47,hx:.12,lean:-.32,h1:[-.16,-.62],h2:[-.4,-.66],f1:[.04,0],f2:[.72,-.76]}],[.8,{hy:-.42,lean:.06,f1:[.04,0],f2:[.3,-.12]}]]},
 air:{d:.38,a:.16,b:.85,dm:12,r:.95,kx:8,ky:-5,hit:'big',s:'kick',w:'heavy',lim:'f1',k:[[.12,{f1:[.14,-.34],f2:[.02,-.28],lean:.1}],[.3,{lean:-.34,f1:[.68,-.42],f2:[.0,-.28],h1:[-.1,-.66],h2:[-.4,-.7]}],[.8,{lean:-.3,f1:[.66,-.4],f2:[.0,-.26],h1:[-.1,-.66],h2:[-.36,-.7]}]]},
 dive:{d:.6,a:.08,b:1,dm:13,r:.75,kx:7,ky:-5,hit:'big',s:'kick',w:'heavy',lim:'f1',k:[[.1,{lean:-.1,f1:[.2,-.3]}],[.22,{lean:-.3,f1:[.34,.04],f2:[.04,-.26],h1:[-.16,-.8],h2:[-.4,-.86]}],[.98,{lean:-.3,f1:[.34,.04],f2:[.04,-.26],h1:[-.16,-.8],h2:[-.4,-.86]}]]},
 lunge:{d:.36,a:.1,b:.75,dm:12,r:.95,kx:9,ky:-4.6,hit:'big',s:'kick',w:'heavy',lim:'h1',k:[[.1,{h1:[-.2,-.74],lean:.2}],[.24,{h1:[.78,-.74],h2:[-.2,-.5],lean:.24,hx:.16,hy:-.42,f1:[.3,-.06],f2:[-.44,-.16]}],[.7,{h1:[.76,-.74],h2:[-.2,-.5],lean:.22,hx:.16,hy:-.42,f1:[.32,0],f2:[-.42,-.1]}]]},
 slash:{d:.32,a:.2,b:.75,dm:17,r:1.28,kx:8,ky:-5,hit:'big',s:'cut',w:'slash',lim:'blade',k:[[.18,{h1:[-.16,-1.06],lean:-.14}],[.42,{h1:[.5,-.52],h2:[-.16,-.6],lean:.28,hx:.1,f1:[.32,0],f2:[-.24,0]}],[.7,{h1:[.4,-.4],h2:[-.16,-.6],lean:.26,hx:.1,f1:[.32,0],f2:[-.24,0]}]]},
 cast:{d:.36,a:2,b:2,k:[[.2,{h1:[.02,-.82],h2:[-.12,-.7],lean:-.1}],[.42,{h1:[.62,-.86],h2:[.52,-.7],lean:.18,hx:.08,f1:[.28,0],f2:[-.24,0]}],[.75,{h1:[.6,-.86],h2:[.5,-.7],lean:.16,hx:.08,f1:[.28,0],f2:[-.24,0]}]]},
 burst:{d:.6,a:2,b:2,k:[[.25,{hy:-.3,lean:.2,h1:[.14,-.4],h2:[.04,-.4]}],[.45,{hy:-.48,lean:-.06,h1:[.32,-1.2],h2:[-.3,-1.2]}],[.8,{hy:-.47,lean:-.05,h1:[.32,-1.18],h2:[-.3,-1.18]}]]},
 stomp:{d:.4,a:2,b:2,k:[[.22,{hy:-.5,h1:[.2,-1.2],h2:[.06,-1.2],lean:-.1}],[.45,{hy:-.26,lean:.34,hx:.06,h1:[.36,-.06],h2:[.24,-.06],f1:[.24,0],f2:[-.26,0]}],[.8,{hy:-.28,lean:.32,hx:.06,h1:[.36,-.08],h2:[.24,-.08],f1:[.24,0],f2:[-.26,0]}]]},
 shoot:{d:.2,a:2,b:2,k:[[.12,{h1:[.16,-.86],lean:-.12}],[.5,{h1:[.3,-.76],lean:-.04}]]},
 throw:{d:.3,a:2,b:2,k:[[.1,{h1:[-.26,-1],lean:-.16}],[.45,{h1:[.5,-.8],h2:[-.16,-.6],lean:.26,hx:.08}]]}};
function start(f,k){const m=MOVES[k];f.at=f.ad=m.d;f.ak=k;f.hitDone=0;f.trail=[];if(m.w)sfx(m.w,m.w==='whoosh'?.3:.4,1,f.x/W)}
function attack(f,down){
 if(f.want){f.dir=f.want;f.want=0}
 const hx=f.x+f.dir*B*.5,hy=f.y-B*.72;
 if(f.gun==='blaster'){start(f,'shoot');shots.push({k:'b',x:hx+f.dir*B*.2,y:hy,vx:f.dir*B*14,vy:0,o:f.i,t:2});f.vx-=f.dir*B*1.5;sfx('laser',.4,1,f.x/W);star(hx+f.dir*B*.28,hy,.3,C[f.i][0])}
 else if(f.gun==='bomb'){start(f,'throw');shots.push({k:'o',x:hx,y:hy,vx:f.dir*B*5.5+f.vx*.4,vy:-B*5,o:f.i,t:1.3,r:0});sfx('heavy',.35,1.2,f.x/W)}
 else if(f.gun==='blade')start(f,'slash');
 else if(!f.on){const dv=down;start(f,dv?'dive':'air');if(dv){f.vx=f.dir*B*6;f.vy=B*11}else{f.vx+=f.dir*B*1.5;f.vy=Math.min(f.vy,-B*1.2)}}
 else if(f.lunge>0){f.lunge=0;f.dash=0;start(f,'lunge');f.vx=f.dir*B*8.5}
 else{f.combo=f.comboT>0?(f.combo+1)%4:0;f.comboT=.62;start(f,['jab','cross','upper','round'][f.combo]);f.vx+=f.dir*B*[1.8,2.2,1.8,2.4][f.combo]}
 if(f.gun&&--f.ammo<=0){f.gun=null;puff(hx,hy,8,'#fff',3)}}
function hurt(f,d,kx,ky,o={}){ // o: how the hit looks, its sound, who threw it, where it landed
 if(f.dead||f.safe>0||f.dash>0||phase!=='fight')return false;
 const A=o.by!==undefined?fs[o.by]:null;if(A){if(A.crit>0&&!o.pow){d*=1.7;A.crit=0;tags.push({x:f.x,y:f.y-B*1.6,t:0,s:'Backstab!',c:C[A.i][0]})}if(A.sz>1.3)d*=1.5}
 if(f.frozen>0){f.frozen=0;d+=6;puff(f.x,f.y-B*.5,26,'#dff8ff',9);sfx('shatter',.6,1,f.x/W,.1)}
 if(f.sz>1.3){d*=.6;kx*=.25;ky=0;if(o.hit==='big')o={...o,hit:'hi'}}f.held=0;f.fire=0;f.slam=0;
 const big=o.hit==='big'||o.hit==='spin',x=o.x??f.x,y=o.y??f.y-B*.62;
 f.hp-=d;if(A&&!o.ult)A.ult=Math.min(100,A.ult+d*1.15);f.ult=Math.min(100,f.ult+d*.75);f.hurt=big?.34:.26;f.safe=.15;f.at=0;f.flip=0;f.vx=kx;f.vy=ky;f.ht=o.hit||'lo';if(kx)f.dir=-Math.sign(kx);if(ky<-B*2)f.on=null;
 if(big&&f.hp>0){f.tum=1;f.rot=0}
 shake=Math.max(shake,d*.55);stop=big?.1:.045+d*.0012;
 star(x,y,big?.85:.42+d*.025,'#ffd23f');puff(x,y,6+d*.6|0,'#ffe9a8',8);puff(x,y,4+d*.3|0,C[f.i][0],6);rings.push({x,y,r:B*.1,m:B*(.4+d*.03),t:0,c:'#fff'});
 if(o.s!==0){sfx(o.s||'cross',big?.85:.65,1,x/W,big?.25:.08);if(big)sfx('crack',.4,.9,x/W)}
 if(o.by!==undefined){const a=fs[o.by];a.chain=a.chT>0?a.chain+1:1;a.chT=1.1;if(a.chain>1)tags.push({x:f.x,y:f.y-B*1.35,t:0,s:a.chain+' hits',c:C[a.i][0]})}
 if(f.hp<=0)ko(f);return true}
/* ---------- powers ---------- */
const mid=f=>[f.x,f.y-B*.6*f.sz];
function zig(a,b,c,w=1,t=.22){const n=9,p=[a];for(let i=1;i<n;i++){const k=i/n,v=Math.sin(k*Math.PI)*B*.34;p.push([lerp(a[0],b[0],k)+rnd(-v,v),lerp(a[1],b[1],k)+rnd(-v,v)])}p.push(b);bolts.push({p,c,w,t,d:t})}
function canPower(f,e){const ex=Math.abs(e.x-f.x)/B,ey=Math.abs(e.y-f.y)/B;if(f.ult>=100)return f.h!=='titan'||ex<5;if(f.pw>0)return false;
 return{volt:Math.hypot(ex,ey)<5,frost:ey<.5&&ex<7,blaze:ey<.5&&ex<4,shade:ex+ey<7&&ex>1.4,gravi:Math.hypot(ex,ey)<4.6,titan:ey<.6&&ex<2.6&&!!f.on}[f.h]}
function power(f){const e=fs[1-f.i],px=f.x/W,c=C[f.i];if(f.ult>=100)return ultimate(f);if(f.pw>0){if(state==='fight')sfx('no',.2,1,px);return}
 f.pw=HERO[f.h].cd;const d=Math.hypot(e.x-f.x,e.y-f.y)/B,near=!e.dead&&d<5.2;if(near&&f.h!=='blaze')f.dir=Math.sign(e.x-f.x)||f.dir;const hand=[f.x+f.dir*B*.5,f.y-B*.85];
 if(f.h==='volt'){start(f,'cast');sfx('zap',.6,1,px,.1);if(near){const m=mid(e);zig(hand,m,c[0],1.2);zig(hand,m,'#fff',.6);if(hurt(e,7,f.dir*B*1.5,-B,{hit:'up',s:0,by:f.i,pow:1}))e.hurt=.45}else zig(hand,[f.x+f.dir*B*4,f.y-B*rnd(.4,1)],c[0],1);
  const q=crates.filter(k=>Math.hypot(k.x-f.x,k.y-f.y)<B*3.5)[0];if(q){zig(near?mid(e):hand,[q.x,q.y-B*.25],c[0],.8);smash(q)}}
 if(f.h==='frost'){start(f,'cast');sfx('freeze',.4,1.3,px);shots.push({k:'i',x:hand[0],y:f.y-B*.72,vx:f.dir*B*11,vy:0,o:f.i,t:1.6})}
 if(f.h==='blaze'){f.fire=.36;f.fhit=0;f.vy=0;sfx('fire',.6,1,px,.1);if(f.on)smoke(f.x,f.y,7,-f.dir)}
 if(f.h==='shade'){puff(f.x,f.y-B*.5,22,c[0],5);ghosts.push({p:pose(f),t:.4,c:f.i});sfx('tele',.5,1,px,.15);const ok=!e.dead&&d<8,lo=side+B*.25,hi=W-side-B*.25;
  if(ok){const bx=e.x-e.dir*B*.75;f.x=clamp(bx<lo||bx>hi?e.x+e.dir*B*.75:bx,lo,hi);f.y=e.y;f.on=e.on;f.vy=Math.min(0,e.vy);f.vx=0;f.dir=Math.sign(e.x-f.x)||1;f.crit=1.2}else{f.x=clamp(f.x+f.dir*B*3,lo,hi);f.on=null}
  f.at=0;puff(f.x,f.y-B*.5,22,c[0],5);rings.push({x:f.x,y:f.y-B*.5,r:B*.1,m:B,t:0,c:c[0]})}
 if(f.h==='gravi'){start(f,'cast');sfx('grav',.6,1,px,.15);rings.push({x:hand[0],y:hand[1],r:B*.1,m:B*1.4,t:0,c:c[0]});let n=0;for(const k of crates.filter(k=>Math.hypot(k.x-f.x,k.y-f.y)<B*5).slice(0,3)){crates.splice(crates.indexOf(k),1);const m=mid(e),a=Math.atan2(m[1]-k.y+B*.25,m[0]-k.x);shots.push({k:'c',x:k.x,y:k.y-B*.25,vx:Math.cos(a)*B*11,vy:Math.sin(a)*B*11,o:f.i,t:1.4,r:0,hot:k.hot,w:.18+n++*.12})}
  if(near&&e.dash<=0){if(e.sz>1.3)hurt(e,8,0,0,{by:f.i,pow:1,hit:'lo'});else{e.held=.45;e.hdir=f.dir;e.hy=e.y;e.hurt=0;e.at=0;e.fire=0}}}
 if(f.h==='titan'){if(f.on){start(f,'stomp');f.slam=.16}else{f.slam=9;f.vy=B*14;f.vx*=.3;f.at=0}}}
function quake(f){sfx('quake',.8,f.sz>1.3?.8:1,f.x/W,.25);shake=Math.max(shake,15);smoke(f.x,f.y,16,0,1.6);const w=B*2.9*f.sz,e=fs[1-f.i];zones.push({k:'wave',x:f.x,y:f.y,w,t:.35,d:.35,o:f.i});
 if(Math.abs(e.x-f.x)<w&&Math.abs(e.y-f.y)<B*.9)hurt(e,17,(Math.sign(e.x-f.x)||1)*B*4,-B*8,{hit:'big',s:'kick',by:f.i,pow:1});for(const c of[...crates])if(Math.abs(c.x-f.x)<w&&Math.abs(c.y-f.y)<B*.9)smash(c)}
function ultimate(f){const e=fs[1-f.i],h=f.h;f.ult=0;f.pw=Math.max(f.pw,1.2);start(f,'burst');f.safe=Math.max(f.safe,.7);f.vx=0;stop=.22;dim=1;if(state==='fight'){say(HERO[h].un+'!',1)}sfx('ult',.75,1,f.x/W,.35);
 const[x,y]=mid(f);star(x,y,2.2,C[f.i][0]);puff(x,y,40,C[f.i][0],11);rings.push({x,y,r:B*.2,m:B*3,t:0,c:C[f.i][0]});
 if(h==='volt')zones.push({k:'storm',t:3,q:.5,n:0,o:f.i});
 if(h==='frost'){ice=7;iceT=.8;iceBy=f.i;sfx('freeze',.7,.8,.5,.3);if(hurt(e,9,0,0,{by:f.i,ult:1,hit:'up',s:0})&&!e.dead)e.frozen=1}
 if(h==='blaze')zones.push({k:'meteor',t:1.5,d:1.5,x:e.x,y:e.y,o:f.i});
 if(h==='shade')zones.push({k:'clones',t:1.75,q:.5,n:0,o:f.i});
 if(h==='gravi'){flipWorld(5);hurt(e,16,0,0,{by:f.i,ult:1,hit:'up',s:0});sfx('grav',.8,.7,.5,.4)}
 if(h==='titan')f.big=6.5}
let iceBy=0;
/* Gravity flips by turning the moving world over: fighters stand on the ceiling, and the picture is drawn upside down over the room. */
function flipWorld(t){if(ups>0&&t)return;if(ev){ev.end&&ev.end();ev=null}evT=Math.max(evT,7);spikes.clear();saws=[];side=0;grav=1;ups=t;buildBoxes();
 for(const f of fs){f.y=H-f.y+B*f.sz;f.vy=-f.vy*.3;f.on=null;f.held=0;f.trail=[];f.slam=0;f.y=t?Math.min(f.y,H-65):Math.max(f.y,B*.7)}
 for(const l of[parts,dust,shots,items,crates,stars,rings])for(const o of l){o.y=H-o.y;if(o.vy)o.vy*=-1}
 for(const o of crates){o.y=Math.min(o.y+B*.5,t?H-65:H-5);o.vy=0}for(const R of rags)for(const p of R.P){p.y=H-p.y;p.py=H-p.py;p.r=null}ghosts=[];tags=[];zones=zones.filter(z=>z.k!=='wave'&&z.k!=='fire');bolts=[]}
function powers(dt){ // what keeps running after a power is used
 dim=Math.max(0,dim-dt*1.4);for(let i=bolts.length;i--;)if((bolts[i].t-=dt)<=0)bolts.splice(i,1);
 if(ups>0){ups-=dt;if(ups<=0||phase==='done'){ups=0;flipWorld(0);for(const f of fs)if(!f.dead&&phase==='fight'){f.tum=0}}}
 if(ice>0){ice-=dt;iceT-=dt;const e=fs[1-iceBy];if(iceT<=0){iceT=.9;if(e&&!e.dead&&phase==='fight')chip(e,2,'#dff8ff')}}
 for(let i=zones.length;i--;){const z=zones[i],e=fs[1-z.o];z.t-=dt;if(z.t<=0&&z.k!=='meteor'){zones.splice(i,1);continue}
  if(z.k==='storm'&&(z.q-=dt)<=0&&z.n<8){z.q=.31;z.n++;const x=z.n%2&&!e.dead?clamp(e.x+e.vx*.28,20,W-20):rnd(30,W-30);zones.push({k:'bolt',x,t:.3,o:z.o})}
  if(z.k==='bolt'&&z.t-dt<=0){let y=H-4;for(const b of boxes)if(z.x>b.x&&z.x<b.x+b.w&&b.y<y&&b.y>B*.6&&(Math.abs(b.y-e.y)<B*.4||b.floor))y=Math.min(y,b.y);zig([z.x+rnd(-40,40),0],[z.x,y],C[z.o][0],2,.28);zig([z.x+rnd(-40,40),0],[z.x,y],'#fff',1,.2);star(z.x,y-B*.1,1.2,C[z.o][0]);smoke(z.x,y,4);shake=Math.max(shake,9);sfx('thunder',.55,1,z.x/W,.25);
   if(Math.abs(e.x-z.x)<B*.6&&e.y<=y+B*.4)hurt(e,11,(Math.sign(e.x-z.x)||1)*B*3,-B*5,{hit:'up',s:0,by:z.o,ult:1});for(const c of[...crates])if(Math.abs(c.x-z.x)<B*.5&&c.y<=y+2)smash(c)}
  if(z.k==='meteor'){if(z.t>.55&&!e.dead){z.x=lerp(z.x,e.x,1-Math.pow(.02,dt));z.y=e.on?e.y:z.y}if(z.t<=0){zones.splice(i,1);const y=z.y;boom(z.x,y-B*.1,-1,0);sfx('thunder',.6,.6,z.x/W,.4);rings.push({x:z.x,y,r:B*.3,m:B*3,t:0,c:'#ff8f55'});if(Math.hypot(e.x-z.x,(e.y-B*.4-y)*.8)<B*2.1)hurt(e,30,(Math.sign(e.x-z.x)||1)*B*9,-B*8,{hit:'big',s:'kick',by:z.o,ult:1});zones.push({k:'fire',x:z.x,y,w:B*1.3,t:4,q:0,o:z.o})}}
  if(z.k==='fire'){if(Math.random()<dt*50)parts.push({x:z.x+rnd(-z.w,z.w),y:z.y-rnd(8),vx:rnd(-20,20),vy:-B*rnd(3,6),t:rnd(.2,.5),c:['#ffd76b','#ff8f55','#ff5a2c'][rnd(3)|0]});if(!e.dead&&phase==='fight'&&Math.abs(e.x-z.x)<z.w&&Math.abs(e.y-z.y)<B*.35&&(z.q-=dt)<=0){z.q=.5;chip(e,4,'#ff8f55')}}
  if(z.k==='clones'&&(z.q-=dt)<=0&&z.n<3){z.q=.36;z.n++;if(!e.dead){const d=z.n%2?1:-1;zones.push({k:'clone',x:e.x-d*B*2.4,y:e.y,dr:d,t:.46,d:.46,o:z.o,m:['air','lunge','round'][z.n-1],last:z.n===3});sfx('tele',.35,1.2,e.x/W);puff(e.x-d*B*2.4,e.y-B*.5,12,C[z.o][0],4)}}
  if(z.k==='clone'){if(z.t<.36)z.x+=z.dr*B*13*dt;if(!z.hit&&!e.dead&&z.t<.34&&Math.abs(e.x-z.x)<B*.7&&Math.abs(e.y-z.y)<B*.9&&hurt(e,z.last?18:11,z.dr*B*(z.last?9:.6),z.last?-B*6:-B*2.2,{hit:z.last?'big':'hi',s:z.last?'kick':'cross',by:z.o,ult:1}))z.hit=1}}}
function chip(f,d,c){if(f.dead||phase!=='fight')return;f.hp-=d;f.ult=Math.min(100,f.ult+d*.75);puff(f.x,f.y-B*.6,5,c,3);if(f.hp<=0)ko(f)}
function ko(f){f.hp=0;f.frozen=f.held=f.fire=0;f.dead=true;slow=1.1;stop=.16;shake=20;const p=pose(f),q=p.pt,v=[f.vx*.9,Math.min(f.vy,-B*3.5)];
 const P=[q.hip,q.neck,p.head,q.k1,q.a1,q.k2,q.a2,q.e1,q.h1,q.e2,q.h2].map((a,i)=>{const s=i===1||i===2?1.25:i>2&&i<7?.7:1;return{x:a[0],y:a[1],px:a[0]-v[0]*s/60,py:a[1]-(v[1]*s+rnd(-1,1)*B)/60,drop:0}});
 const L=[[0,1],[1,2],[0,3],[3,4],[0,5],[5,6],[1,7],[7,8],[1,9],[9,10],[0,2]].map(([a,b])=>[a,b,Math.hypot(P[a].x-P[b].x,P[a].y-P[b].y)]);
 rags.push({P,L,c:f.i,n:0});star(f.x,f.y-B*.6,1.9,'#ffd23f');puff(f.x,f.y-B*.5,40,C[f.i][0],11);puff(f.x,f.y-B*.5,16,'#fff',8);rings.push({x:f.x,y:f.y-B*.6,r:B*.3,m:B*2.6,t:0,c:C[f.i][0]});sfx('ko',1,1,f.x/W,.5);
 cam.f=f;if(phase==='fight'){phase='over';phT=2.5;const w=1-f.i;if(state==='fight'){score[w]++;say(fs[w].hp<=0?'Double KO':'KO!')}}}
const star=(x,y,s,c)=>{if(stars.length<14)stars.push({x,y,s:s*B*.62,c,t:0,a:rnd(TAU),r:Array.from({length:18},(_,i)=>i%2?rnd(.22,.34):rnd(.6,1.15))})};
const smoke=(x,y,n,d=0,s=1)=>{for(let i=0;i<n&&dust.length<60;i++)dust.push({x:x+rnd(-.12,.12)*B,y:y-B*.04,vx:(d?d*rnd(.4,1.8):rnd(-1.6,1.6))*B,vy:-rnd(.1,.7)*B,r:rnd(.05,.1)*B*s,t:rnd(.25,.45),d:.45})};
function puff(x,y,n,c,v){for(let i=0;i<n&&parts.length<420;i++){const a=rnd(TAU),s=rnd(v)*B;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-B,t:rnd(.25,.7),c})}}
function boom(x,y,o,dm=1){rings.push({x,y,r:B*.2,m:B*1.7,t:0,c:'#ffd76b'});puff(x,y,36,'#ffd76b',10);puff(x,y,14,'#fff',6);shake=24;star(x,y,2.6,'#ffb02e');smoke(x,y,12,0,2);sfx('boom',1,1,x/W,.4);
 if(dm)for(const f of fs){const dx=f.x-x,dy=f.y-B*.5-y,d=Math.hypot(dx,dy);if(d<B*1.6)hurt(f,f.i===o?14:26,Math.sign(dx||1)*B*6,-B*6,{hit:'big',s:0})}
 for(const c of[...crates])if(Math.hypot(c.x-x,c.y-B*.25-y)<B*1.5)smash(c)}
function smash(c){const i=crates.indexOf(c);if(i<0)return;crates.splice(i,1);puff(c.x,c.y-B*.25,12,c.hot?'#ffb14d':CR[0],6);sfx('crate',.5,1,c.x/W);if(c.hot)boom(c.x,c.y-B*.25,-1);else if(Math.random()<.18)drop(c.x,c.y-B*.3)}
function drop(x,y){items.push({x,y,vy:0,k:['blaster','blade','bomb'][rnd(3)|0],t:14})}
function land(o,ny,half){ // one-way tops: boxes, then crates
 let hit=null;for(const b of boxes)if(o.x+half>b.x&&o.x-half<b.x+b.w&&o.y<=b.y+1&&ny>=b.y&&!(o.drop>0&&!b.floor)&&(!hit||b.y<hit.y))hit=b;
 for(const c of crates)if(c!==o&&Math.abs(c.x-o.x)<half+B*.25&&o.y<=c.y-B*.5+2&&ny>=c.y-B*.5&&!(o.drop>0)&&(!hit||c.y-B*.5<hit.y))hit={y:c.y-B*.5,x:c.x-B*.25,w:B*.5,crate:c};return hit}
function stepF(f,dt){
 if(f.dead)return;const free=phase==='fight',o=free?(solo(f)?brain(f,dt):human(f)):{x:0},pr=k=>o[k]&&!f.was[k],px=f.x/W;
 if(f.sz!==1||f.big>0){f.big=Math.max(0,f.big-dt);f.sz=lerp(f.sz,f.big>0?1.75:1,1-Math.pow(.004,dt));if(f.big<=0&&f.sz<1.02)f.sz=1}
 if(f.burn>0&&(f.burnT-=dt)<=0){f.burnT=.45;f.burn--;chip(f,2,'#ff8f55');if(f.dead)return}
 f.ult=free?Math.min(100,f.ult+dt*1.3):f.ult;meter[f.i]=f.ult;
 if(f.frozen>0){f.frozen-=dt;f.hurt=0;f.at=0;if(f.frozen<=0){puff(f.x,f.y-B*.5,16,'#dff8ff',6);sfx('shatter',.35,1.2,px)}}
 if(f.held>0&&free){f.held-=dt;f.vx=0;f.vy=0;f.on=null;f.y=Math.max(B*1.02,f.y-B*2.2*dt);f.rot=Math.sin(T*22)*.16;f.ht='up';f.hurt=.1;if(Math.random()<.5)parts.push({x:f.x+rnd(-.4,.4)*B,y:f.y,vx:0,vy:-B*2,t:.3,c:C[1-f.i][0]});if(f.held<=0){f.held=0;f.safe=0;f.rot=0;hurt(f,10,f.hdir*B*11,-B*4.5,{hit:'big',s:'kick',by:1-f.i,pow:1})}rig(f,dt);f.was={...o};return}
 for(const k of['pw','crit','at','hurt','dash','dcd','safe','drop','comboT','land','spT','lunge','buf','flip','rise','skid','chT'])f[k]=Math.max(0,f[k]-dt);
 if(f.down>0){f.down-=dt;if(pr('j')&&f.down<.26)f.down=0;if(f.down<=0){f.down=0;f.rise=.2;f.safe=Math.max(f.safe,.45)}}
 const ctl=f.hurt<=0&&!f.tum&&f.down<=0&&f.rise<.1&&f.frozen<=0&&f.fire<=0&&f.slam<=0,slick=ice>0&&f.on,G=B*26*grav;
 if(ctl&&f.dash<=0){const sp=B*5.2*(slick?1.15:f.sz>1.3?.85:1),hit=f.at>0&&f.on;
  if(f.on&&!f.at&&Math.abs(f.vx)>B*3.4&&o.x*f.vx<=0&&f.skid<=0){f.skid=.16;smoke(f.x,f.y,4,Math.sign(f.vx))}
  if(f.ak!=='dive'||!f.at)f.vx=lerp(f.vx,o.x*sp*(hit?.35:1),1-Math.pow(slick?.35:hit?.002:f.on?1e-6:.004,dt));if(Math.abs(o.x)>.2&&f.at<=0)f.dir=Math.sign(o.x);
  if(pr('j')&&f.jumps>0){const two=!f.on;f.vy=-B*(f.on?9.6:8.8);f.jumps--;f.on=null;if(two){f.flip=.42;if(f.at<=0)sfx('flip',.35,1,px)}else smoke(f.x,f.y,5);sfx('jump',.3,two?1.25:1,px)}
  if(o.d&&f.on&&!f.on.floor){f.drop=.22;f.on=null;f.y+=2}else if(o.d&&!f.on)f.vy+=G*dt*.8;
  if(pr('a')){if(f.at<=0)attack(f,o.d);else f.buf=.16}else if(f.buf>0&&f.at<=0){f.buf=0;attack(f,o.d)}
  if(pr('p'))power(f);
  if(pr('s')&&f.dcd<=0&&f.fire<=0&&f.slam<=0){f.dash=.17;f.lunge=.3;f.dcd=.75;f.at=0;f.flip=0;const d=o.x?Math.sign(o.x):f.dir;f.dir=d;f.vx=d*B*15;f.vy=0;sfx('dash',.45,1,px);if(f.on)smoke(f.x,f.y,6,-d)}}
 f.was={j:o.j,a:o.a,s:o.s,p:o.p};
 if(f.slam>0&&f.slam<1){f.slam-=dt;if(f.slam<=0){f.slam=0;quake(f)}}
 if(f.fire>0){f.fire-=dt;f.vx=f.dir*B*12.5;f.vy=0;const e=fs[1-f.i];if((f.gh=(f.gh||0)+dt)>.03){f.gh=0;ghosts.push({p:pose(f),t:.26,c:f.i})}for(let i=0;i<3;i++)parts.push({x:f.x-f.dir*rnd(.5)*B,y:f.y-rnd(.1,1)*B,vx:-f.dir*B*rnd(3),vy:-B*rnd(2,4),t:rnd(.2,.45),c:['#ffd76b','#ff8f55','#ff5a2c'][rnd(3)|0]});
  if(!f.fhit&&Math.abs(e.x-f.x-f.dir*B*.3)<B*.6&&Math.abs(e.y-f.y)<B*.8&&hurt(e,13,f.dir*B*8,-B*5,{hit:'big',s:'kick',by:f.i,pow:1})){f.fhit=1;e.burn=3;e.burnT=.5}for(const c of[...crates])if(Math.abs(c.x-f.x)<B*.6&&Math.abs(c.y-f.y)<B*.8)smash(c);if(f.fire<=0)f.vx*=.35}
 else if(f.dash>0){f.vy=0;if((f.gh=(f.gh||0)+dt)>.028){f.gh=0;ghosts.push({p:pose(f),t:.24,c:f.i})}}else f.vy=Math.min(f.vy+G*dt,B*16);
 if(!ctl)if(f.fire<=0)f.vx*=Math.pow(f.frozen>0?(slick?.6:.02):f.down>0?.0005:f.tum?.4:.05,dt);
 const lo=side+B*.2,hi=W-side-B*.2;let nx=f.x+f.vx*dt,ny=f.y+f.vy*dt;
 for(const c of crates)if(f.y>c.y-B*.46&&f.y-B*.9<c.y&&Math.abs(nx-c.x)<B*.43&&Math.abs(f.x-c.x)>=B*.36){const d=Math.sign(nx-f.x);c.x=clamp(c.x+d*B*1.1*dt,B*.25,W-B*.25);nx=f.x}
 if(nx<lo||nx>hi){nx=clamp(nx,lo,hi);if(f.tum&&Math.abs(f.vx)>B*3){f.vx*=-.45;sfx('thud',.4,1.2,px);smoke(nx,f.y-B*.5,4)}if(side>B*.1&&free)hurt(f,12,(nx<W/2?1:-1)*B*7,-B*5,{hit:'big',s:'cut'})}
 f.x=nx;const air=!f.on,fall=f.vy,h=f.vy>=0?land(f,ny,B*.14):null;
 if(h){f.y=h.y;f.vy=0;f.on=h;f.jumps=2;if(f.slam>=1){f.slam=0;start(f,'stomp');f.at=f.ad*.5;quake(f)}if(air){f.flip=0;
   if(f.tum){f.tum=0;f.hurt=0;f.down=.5;f.safe=.75;f.rot=-Math.PI/2+((f.rot+Math.PI/2)%TAU>.9?0:(f.rot+Math.PI/2)%TAU);sfx('thud',.8,1,px,.1);smoke(f.x,h.y,9);shake=Math.max(shake,7);f.vx*=.6}
   else if(fall>B*4.5){f.land=.15;smoke(f.x,h.y,5);sfx('land',.35,1,px)}
   if(f.ak==='dive'||f.ak==='air')f.at=Math.min(f.at,.06)}}
 else{f.y=Math.min(ny,floor().y);if(f.on){f.on=null;f.jumps=Math.min(f.jumps,1)}}
 if(f.y-B<0&&!f.tum){f.y=B;f.vy=Math.max(0,f.vy)}else if(f.y<B*.6){f.y=B*.6;f.vy=Math.max(0,f.vy)}
 const was=f.ph;f.ph+=Math.abs(f.vx)/B*dt/1.5;if(f.on&&Math.abs(f.vx)>B*2&&(f.ph*2|0)!==(was*2|0))sfx('step',.12,1,px);
 f.cheer=phase==='over'&&phT<1.7||phase==='done'?f.cheer+dt:0;
 if(f.frozen<=0)rig(f,dt);
 // strikes
 const m=MOVES[f.ak],k=f.at>0?1-f.at/f.ad:0;
 if(f.at>0&&k>=m.a&&k<=m.b){const q=pose(f),tip=m.lim==='blade'?q.tip:q.pt[{h1:'h1',h2:'h2',f1:'a1',f2:'a2'}[m.lim]];f.trail.push([...tip,T]);
  if(!f.hitDone){const R=B*m.r*(f.sz>1.3?1.5:1),e=fs[1-f.i],dx=(e.x-f.x)*f.dir,big=m.hit==='big';
   if(dx>-B*.15&&dx<R&&Math.abs(e.y-f.y)<B*.8*f.sz&&hurt(e,m.dm,f.dir*B*m.kx,B*m.ky,{hit:m.hit,s:m.s,by:f.i,x:lerp(tip[0],e.x,.5),y:clamp(tip[1],e.y-B*.95,e.y-B*.35)})){f.hitDone=1;if(f.ak==='dive'){f.vy=-B*6;f.vx*=-.3;f.at=.05}}
   for(const c of[...crates]){const d=(c.x-f.x)*f.dir;if(d>-B*.1&&d<R&&Math.abs(c.y-f.y)<B*.7){star(c.x,c.y-B*.25,.6,'#fff');smash(c);f.hitDone=1;break}}}}
 while(f.trail.length&&T-f.trail[0][2]>.11)f.trail.shift();
 if(free&&f.on&&spikes.get(f.on)>0&&f.spT<=0){f.spT=.5;hurt(f,11,rnd(-2,2)*B,-B*9,{hit:'up',s:'cut'})}
 for(let k=items.length;k--;){const i=items[k];if(Math.abs(i.x-f.x)<B*.5&&Math.abs(i.y-f.y)<B*.8&&free&&!f.gun){f.gun=i.k;f.ammo={blaster:7,blade:7,bomb:3}[i.k];items.splice(k,1);sfx('pick',.4,1,px);rings.push({x:i.x,y:i.y-B*.3,r:B*.1,m:B*.7,t:0,c:'#ffd76b'})}}}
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
 T+=dt;if(phase==='ready'){phT-=dt;if(phT<=0){phase='fight';if(state==='fight'){say('Fight!',.7);sfx('gong',.55,1.1,.5,.3)}}}
 if(phase==='over'){phT-=dt;if(phT<=0){if(state==='home'){round()}else if(Math.max(...score)>=3){const w=score[0]>score[1]?0:1;phase='done';say(heroName(w)+' wins!',9e9);sfx('win',.6,1,.5,.3)}else round()}}
 if(phase==='fight'){
  if((evT-=dt)<=0&&!ev&&ups<=0){if(!deck.length)deck=Object.keys(EV).sort(()=>Math.random()-.5);const n=deck.pop();ev=EV[n]();if(state==='fight'){say(n,1.1);sfx('warn',.3)}}
  if((itT-=dt)<=0){itT=rnd(4,7);if(items.length<3)drop(rnd(side+B,W-side-B),-B*.2)}}
 if(ev){ev.t-=dt;ev.run(ev,dt);if(ev.t<=0){ev.end&&ev.end();ev=null;evT=rnd(4,7)}}
 fs.forEach(f=>stepF(f,dt));powers(dt);
 const G=B*26*grav;
 for(const c of crates){const v=c.vy;c.vy=Math.min(c.vy+G*.6*dt,B*9);const h=land(c,c.y+c.vy*dt,B*.22);if(h){if(v>B*4){sfx('land',.35,.8,c.x/W);smoke(c.x,h.y,3)}c.y=h.y;c.vy=0}else c.y+=c.vy*dt;
  if(v>B*3)for(const f of fs)if(Math.abs(f.x-c.x)<B*.35&&c.y>f.y-B&&c.y<f.y-B*.4&&hurt(f,12,0,0,{hit:'lo',s:'crate'})){c.dead=1}}
 for(const c of crates.filter(c=>c.dead))smash(c);
 for(let k=items.length;k--;){const i=items[k];i.t-=dt;i.vy=Math.min(i.vy+G*.35*dt,B*5);const h=land(i,i.y+i.vy*dt,B*.1);if(h){i.y=h.y;i.vy=0}else i.y+=i.vy*dt;if(i.t<0)items.splice(k,1)}
 for(const s of saws){s.g=Math.min(1,s.g+dt);s.d+=B*2.6*dt;[s.x,s.y]=perim(s.b,s.d);if(s.g>=1)for(const f of fs)if(Math.abs(f.x-s.x)<B*.42&&s.y>f.y-B*1.1&&s.y<f.y+B*.3)hurt(f,13,Math.sign(f.x-s.x||1)*B*6,-B*7,{hit:'big',s:'cut'})}
 for(let k=shots.length;k--;){const s=shots[k];s.t-=dt;if(s.w>0){s.w-=dt;s.r+=dt*6;s.y-=B*dt;continue}if(s.k==='i'&&Math.random()<.6)parts.push({x:s.x,y:s.y,vx:0,vy:0,t:.25,c:'#dff8ff'});if(s.k==='c')s.r+=dt*12;let gone=s.t<=0;if(s.k==='o'){s.vy+=G*.7*dt;const h=s.vy>0&&land(s,s.y+s.vy*dt,B*.05);if(h){s.vy*=-.45;s.vx*=.6}s.r+=s.vx*dt/B}s.x+=s.vx*dt;s.y+=s.vy*dt;
  if(s.x<0||s.x>W){if(s.k==='o'){s.x=clamp(s.x,1,W-1);s.vx*=-.6}else gone=true}
  for(const f of fs)if(f.i!==s.o&&!f.dead&&Math.abs(s.x-f.x)<B*.28&&s.y>f.y-B*1.05*f.sz&&s.y<f.y){if(s.k==='o')gone=true;else if(s.k==='i'){if(hurt(f,6,Math.sign(s.vx)*B*1,0,{hit:'lo',s:'crack',by:s.o,pow:1,x:s.x,y:s.y})){gone=true;if(!f.dead&&f.sz<1.3)f.frozen=1.25;sfx('freeze',.5,1,s.x/W,.15)}}else if(s.k==='c'){if(hurt(f,11,Math.sign(s.vx)*B*6,-B*5,{hit:'big',s:'crate',by:s.o,pow:1,x:s.x,y:s.y}))gone=true}else if(hurt(f,9,Math.sign(s.vx)*B*4,-B*1.5,{hit:'lo',s:'cross',by:s.o,x:s.x,y:s.y}))gone=true}
  if(!gone&&(s.k==='b'||s.k==='i'))for(const c of crates)if(Math.abs(s.x-c.x)<B*.3&&s.y>c.y-B*.55&&s.y<c.y){smash(c);gone=true;break}
  if(gone){shots.splice(k,1);if(s.k==='o')boom(s.x,s.y,s.o);if(s.k==='i')puff(s.x,s.y,14,'#dff8ff',6);if(s.k==='c'){puff(s.x,s.y,12,CR[0],6);sfx('crate',.4,1,s.x/W);if(s.hot)boom(s.x,s.y,s.o)}}}}
function fx(dt){shake*=Math.pow(.002,dt);for(let k=parts.length;k--;){const p=parts[k];p.t-=dt;p.vy+=B*14*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.t<=0)parts.splice(k,1)}
 for(let k=rings.length;k--;)if((rings[k].t+=dt*3.2)>1)rings.splice(k,1);
 for(const R of rags)limp(R,dt);
 for(let k=stars.length;k--;)if((stars[k].t+=dt*6)>1)stars.splice(k,1);
 for(let k=ghosts.length;k--;)if((ghosts[k].t-=dt)<=0)ghosts.splice(k,1);
 for(let k=tags.length;k--;)if((tags[k].t+=dt*1.3)>1)tags.splice(k,1);
 for(let k=dust.length;k--;){const d=dust[k];d.t-=dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=Math.pow(.02,dt);d.r+=B*.22*dt;if(d.t<=0)dust.splice(k,1)}
 const z=wall()!=='proj'&&!calm&&state==='fight'&&slow>0&&cam.f?1.45:1,e=1-Math.pow(z>1?.004:.02,dt);cam.z=lerp(cam.z,z,e);if(z>1){const p=rags.length?rags[rags.length-1].P[0]:cam.f;cam.x=lerp(cam.x,p.x,e);cam.y=lerp(cam.y,p.y,e)}
 if(sayT>0&&(sayT-=dt)<=0)$('say').textContent=''}
function round(){if(state==='home'){const a=HK[rnd(HK.length)|0],q=HK.filter(k=>k!==a),b=q[rnd(q.length)|0];setHeroes([a,b]);meter=[70,70]}reset();seats.forEach(s=>s.q={});phase='ready';phT=state==='home'?.4:1;if(state==='fight'){say('Round '+(score[0]+score[1]+1),1);sfx('bell',.45,1,.5,.2)}}
function limp(R,dt){ // the loser goes limp: points held together by sticks, resting on ledges
 for(const p of R.P){const vx=(p.x-p.px)*.992,vy=p.y-p.py+B*24*grav*dt*dt,ox=p.x,oy=p.y,ny=p.y+vy,h=vy>0&&land(p,ny,2);p.px=ox;p.py=oy;p.x=clamp(ox+vx,side,W-side);p.y=ny;p.r=h||null;
  if(h){if(vy>B*.09&&R.n++<4){smoke(p.x,h.y,3);sfx('thud',.5,1,p.x/W)}p.y=h.y;p.py=h.y+vy*.28;p.px=p.x-vx*.72}}
 for(let n=0;n<5;n++)for(const[a,b,l]of R.L){const p=R.P[a],q=R.P[b],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,k=(d-l)/d*.5;p.x+=dx*k;p.y+=dy*k;q.x-=dx*k;q.y-=dy*k}
 for(const p of R.P){if(p.r&&p.x>p.r.x&&p.x<p.r.x+p.r.w)p.y=Math.min(p.y,p.r.y);p.y=Math.min(p.y,H-4)}}
/* ---------- stick figure: two-bone limbs solved from hand and foot targets ---------- */
function ik(a,t,l,bend){let dx=t[0]-a[0],dy=t[1]-a[1],d=Math.hypot(dx,dy)||.001;if(d>l*1.99){dx*=l*1.99/d;dy*=l*1.99/d;d=l*1.99}const h=Math.sqrt(Math.max(0,l*l-d*d/4))*bend;return[[a[0]+dx/2-dy/d*h,a[1]+dy/2+dx/d*h],[a[0]+dx,a[1]+dy]]}
const STAND={hx:0,hy:-.43,lean:.07,f1:[.18,0],f2:[-.17,0],h1:[.28,-.76],h2:[.17,-.68]},KEYS=['hx','hy','lean'],LIMBS=['f1','f2','h1','h2'];
const mix=(a,b,t)=>{const o={};for(const k of KEYS)o[k]=lerp(a[k],b[k]??a[k],t);for(const k of LIMBS){const q=b[k]||a[k];o[k]=[lerp(a[k][0],q[0],t),lerp(a[k][1],q[1],t)]}return o};
function want(f){ // the pose this fighter is heading for, and how quickly to get there
 const v=Math.abs(f.vx)/B,run=clamp(v/4.2,0,1),b=Math.sin(T*7+f.i*2),fwd=Math.sign(f.vx||f.dir)*f.dir;let p=mix(STAND,{},0),q=24;
 p.hy+=b*.012;p.h1[1]+=b*.012;p.h2[1]-=b*.01;p.h1[0]+=Math.cos(T*3.5+f.i)*.015;
 if(f.gun){p.h1=[.36,-.74];p.h2=[.12,-.62]}
 if(f.down>0)return[{hx:0,hy:-.1,lean:.02,f1:[-.1,.34],f2:[.1,.42],h1:[-.24,-.5],h2:[.1,-.72]},30];
 if(f.rise>0)return[{hx:0,hy:-.24,lean:.2,f1:[.14,0],f2:[-.2,0],h1:[.24,-.1],h2:[-.04,-.3]},22];
 if(f.cheer>0&&f.on){const j=Math.abs(Math.sin(f.cheer*8));return[{hx:0,hy:-.4-j*.08,lean:0,f1:[.13,-j*.04],f2:[-.13,-j*.04],h1:[.24,-1.12-j*.08],h2:[-.22,-1.12-j*.08]},26]}
 if(f.tum){const w=Math.sin(T*30)*.06;return[{hx:0,hy:-.46,lean:.1,f1:[.26,-.2+w],f2:[-.08,-.06-w],h1:[.34,-.9-w],h2:[.12,-1+w]},26]}
 if(f.fire>0)return[{hx:.06,hy:-.4,lean:.36,f1:[.3,-.14],f2:[-.44,-.12],h1:[.5,-.66],h2:[.36,-.56]},60];
 if(f.slam>=1)return[{hx:0,hy:-.44,lean:.2,f1:[.12,-.04],f2:[-.1,-.04],h1:[.3,-1.16],h2:[.16,-1.16]},40];
 if(f.hurt>0){const h={hi:{lean:-.26,hx:-.05,h1:[.3,-.6],h2:[.08,-.5],f1:[.22,0],f2:[-.22,0]},lo:{lean:.3,hx:-.16,hy:-.36,h1:[.06,-.42],h2:[.02,-.46],f1:[.12,0],f2:[-.14,0]},up:{lean:-.2,hy:-.5,h1:[.3,-.98],h2:[-.2,-.94],f1:[.1,-.04],f2:[-.12,-.02]}}[f.ht];return[h?mix(p,h,1):p,60]}
 if(f.flip>0&&f.at<=0)return[{hx:0,hy:-.5,lean:.18,f1:[.2,-.36],f2:[.1,-.3],h1:[.24,-.42],h2:[.18,-.36]},40];
 if(f.dash>0){p={hx:.05,hy:-.38,lean:.42,f1:[-.06,-.1],f2:[-.42,-.14],h1:[-.16,-.52],h2:[-.3,-.6]};q=60}
 else if(!f.on){const u=clamp(f.vy/(B*8),-1,1),a={lean:.12,hy:-.47,f1:[.2,-.32],f2:[-.12,-.04],h1:[.26,-1],h2:[-.16,-.86]},c={lean:.02,hy:-.45,f1:[.2,-.16],f2:[-.2,-.08],h1:[.38,-.9],h2:[-.34,-.92]};p=mix(mix(p,a,1),c,(u+1)/2);if(f.gun)p.h1=[.36,-.76];q=20}
 else if(run>.12){const t=f.ph,leg=o=>{const c=((t+o)%1+1)%1;if(c<.42){const k=c/.42;return[lerp(.3,-.3,k),0]}const k=(c-.42)/.58;return[lerp(-.34,.32,k*k*(3-2*k)),-Math.sin(k*Math.PI)*.27-(k<.5?.06*Math.sin(k*TAU):0)]},a=Math.cos(t*TAU),s=x=>[x[0]*run*fwd+(1-run)*.1,x[1]*run];
  const r={hy:-.43-.035*Math.abs(Math.sin(t*TAU))*run,lean:(.07+.15*run)*fwd,f1:s(leg(0)),f2:s(leg(.5)),h1:[.12-.26*a,-.62-.08*a],h2:[.12+.26*a,-.62+.08*a]};p=mix(p,r,clamp(run*1.4,0,1));if(f.gun)p.h1=[.36,-.74];q=55}
 if(f.skid>0&&f.at<=0&&f.on){p=mix(p,{lean:-.2*fwd,hx:-.06*fwd,hy:-.38,f1:[.32*fwd,0],f2:[-.06*fwd,0],h1:[.3,-.84],h2:[-.2,-.72]},1);q=30}
 if(f.land>0&&f.at<=0){p=mix(p,{hy:-.28,lean:.24,h1:[.26,-.34],h2:[-.16,-.4]},f.land/.15*(1-run*.6));q=60}
 if(f.at>0){const k=1-f.at/f.ad,K=MOVES[f.ak].k;let a=p,t0=0;for(const[t,z]of K){const n=mix(p,z,1);if(k<=t){const e=(k-t0)/(t-t0);return[mix(a,n,1-(1-e)*(1-e)*(1-e)),150]}a=n;t0=t}const e=(k-t0)/(1-t0);return[mix(a,p,e*e*(3-2*e)),150]}
 return[p,q]}
function rig(f,dt){const[p,q]=want(f);f.p=f.p?mix(f.p,p,1-Math.exp(-q*dt)):p;
 if(f.tum)f.rot-=dt*(8+Math.abs(f.vx)/B);else if(f.flip>0){const k=1-f.flip/.42;f.rot=TAU*(1-Math.pow(1-k,2))}else if(f.down>0)f.rot=lerp(f.rot,-Math.PI/2,1-Math.exp(-30*dt));else if(f.rise>0)f.rot=lerp(f.rot,0,1-Math.exp(-16*dt));else f.rot=0}
function pose(f){const z0=f.sz||1,p=f.p||want(f)[0],co=Math.cos(f.rot||0),si=Math.sin(f.rot||0);
 const hip=[p.hx,p.hy],neck=[hip[0]+p.lean,hip[1]-Math.sqrt(Math.max(.02,.112-p.lean*p.lean))],head=[neck[0]+p.lean*.35+.015,neck[1]-.145],sh=[lerp(hip[0],neck[0],.88),lerp(hip[1],neck[1],.88)];
 const a=ik(hip,p.f1,.235,-1),b=ik(hip,p.f2,.235,-1),c=ik(sh,p.h1,.2,1),d=ik(sh,p.h2,.2,1);
 const w=z=>{const x=z[0]-hip[0],y=z[1]-hip[1];return[f.x+(hip[0]+x*co-y*si)*f.dir*B*z0,f.y+(hip[1]+x*si+y*co)*B*z0]};
 let bl=-.75;if(f.ak==='slash'&&f.at>0){const k=1-f.at/f.ad;bl=k<.18?lerp(-.75,-2.3,k/.18):k<.45?lerp(-2.3,.75,1-Math.pow(1-(k-.18)/.27,3)):lerp(.75,-.75,Math.max(0,(k-.7)/.3))}
 const pt={hip:w(hip),neck:w(neck),sh:w(sh),k1:w(a[0]),a1:w(a[1]),k2:w(b[0]),a2:w(b[1]),e1:w(c[0]),h1:w(c[1]),e2:w(d[0]),h2:w(d[1])};
 const toe=(k,an)=>{const ux=(an[0]-k[0]),uy=(an[1]-k[1]),l=Math.hypot(ux,uy)||1;return w([an[0]-uy/l*-.085*1+0*ux,an[1]-ux/l*.085])};pt.t1=toe(a[0],a[1]);pt.t2=toe(b[0],b[1]);
 return{sz:z0,pt,head:w(head),hand:pt.h1,blade:bl,tip:[pt.h1[0]+Math.cos(bl)*f.dir*B*.72,pt.h1[1]+Math.sin(bl)*B*.72]}}
/* ---------- drawing ---------- */
let bg=null;
function makeBg(){
 bg=document.createElement('canvas');bg.width=cv.width;bg.height=cv.height;const c=bg.getContext('2d');c.scale(scale,scale);
 if(wall()==='proj')return;
 if(wall()==='photo'&&photo&&photo.width){c.drawImage(photo,0,0,W,H);c.fillStyle='rgba(20,6,8,.45)';c.fillRect(0,0,W,H);return}
 const im=pic(wall());if(im.complete&&im.naturalWidth)c.drawImage(im,0,0,W,H);
}
function light(p,w,c1,c2,k=1){g.lineCap=g.lineJoin='round';g.strokeStyle=c2;g.globalAlpha=.38*k;g.lineWidth=w*2.4;g.stroke(p);g.globalAlpha=k;g.strokeStyle=c1;g.lineWidth=w;g.stroke(p);g.globalAlpha=1}
const line=(...q)=>{const p=new Path2D();q.forEach((a,i)=>i?p.lineTo(...a):p.moveTo(...a));return p};
function drawItem(k,x,y,a,s,c1,c2){g.save();g.translate(x,y);g.rotate(a);g.scale(s,Math.abs(s));const L=B/100;
 if(k==='blaster'){light(line([-8*L,0],[30*L,0]),9*L,c1,c2);light(line([-4*L,2*L],[-8*L,16*L]),8*L,c1,c2)}
 if(k==='blade'){light(line([0,0],[72*L,0]),6*L,'#fff',c2);light(line([8*L,-10*L],[8*L,10*L]),6*L,c1,c2)}
 if(k==='bomb'){const p=new Path2D();p.arc(0,0,12*L,0,TAU);g.fillStyle=c1;g.fill(p);light(p,3*L,'#fff',c2);light(line([6*L,-12*L],[14*L,-22*L]),4*L,'#ffd76b','#ff8d2b')}
 g.restore()}
let DK=[HERO.frost.d,HERO.blaze.d];
function body(q,head,i,o={}){ // a glowing tube figure; the far arm and leg are a shade darker
 if(o.swap)q={...q,e1:q.e2,h1:q.h2,e2:q.e1,h2:q.h1};const [a,b]=o.flash?['#fff',C[i][1]]:C[i],k=o.a??1,bb=B*(o.s||1),w=bb*.082,dk=o.flash?'#fff':DK[i];
 const all=new Path2D();const L=(p,...z)=>z.forEach((v,n)=>n?p.lineTo(...v):p.moveTo(...v));
 const far=new Path2D(),near=new Path2D();L(far,q.hip,q.k2,q.a2);if(q.t2)L(far,q.a2,q.t2);L(far,q.sh,q.e2,q.h2);L(near,q.hip,q.k1,q.a1);if(q.t1)L(near,q.a1,q.t1);const tor=new Path2D();L(tor,q.hip,q.neck,head);const arm=new Path2D();L(arm,q.sh,q.e1,q.h1);all.addPath(far);all.addPath(near);all.addPath(tor);all.addPath(arm);
 g.lineCap=g.lineJoin='round';const st=(p,c,l,al)=>{g.globalAlpha=al*k;g.strokeStyle=c;g.lineWidth=l;g.stroke(p)},dot=(p,r,c,al=1)=>{g.globalAlpha=al*k;g.fillStyle=c;g.beginPath();g.arc(...p,r,0,TAU);g.fill()};
 if(o.flat){st(all,a,w,1);dot(head,bb*.125,a);g.globalAlpha=1;return}
 st(all,b,w*3,.14);st(all,b,w*2,.3);dot(head,bb*.19,b,.26);
 st(far,dk,w*.92,1);dot(q.h2,bb*.058,dk);st(near,a,w,1);st(tor,a,w*1.12,1);dot(head,bb*.125,a);st(arm,a,w*.92,1);dot(q.h1,bb*.06,a);
 st(near,'#fff',w*.26,.5);st(tor,'#fff',w*.28,.5);st(arm,'#fff',w*.24,.5);dot([head[0]-bb*.035,head[1]-bb*.04],bb*.045,'#fff',.5);g.globalAlpha=1}
/* what makes each fighter easy to tell apart: hair, crown, flame, scarf, moons, big fists */
function gear(h,q,head,i,f,k=1){const z=B*(f.sz||1),[a,b]=C[i],u=[head[0]-q.neck[0],head[1]-q.neck[1]],l=Math.hypot(...u)||1,ux=u[0]/l,uy=u[1]/l,vx=-uy,vy=ux,at=(s,t)=>[head[0]+(vx*s+ux*t)*z,head[1]+(vy*s+uy*t)*z],poly=(c,...p)=>{g.fillStyle=c;g.beginPath();p.forEach(v=>g.lineTo(...v));g.closePath();g.fill()},d=f.dir||1;g.globalAlpha=k;
 if(h==='volt')for(const[s,t]of[[-.1,.2],[0,.27],[.1,.2]])poly(a,at(s-.06,.07),at(s+d*-.04,t),at(s+.06,.07));
 if(h==='frost')for(const[s,t]of[[-.09,.21],[0,.28],[.09,.21]])poly(s?a:'#fff',at(s-.04,.09),at(s*1.25-.015,t-.03),at(s*1.25,t),at(s*1.25+.015,t-.03),at(s+.04,.09));
 if(h==='blaze'){const w=Math.sin(T*17+i)*.03,v=clamp(-(f.vx||0)/B*.02,-.12,.12);for(const[c,m]of[[b,1],['#ffd76b',.6]]){g.fillStyle=c;g.beginPath();g.moveTo(...at(-.11*m,.05));g.quadraticCurveTo(...at(-.13*m,.2*m),...at(v+w,.36*m));g.quadraticCurveTo(...at(.14*m,.18*m),...at(.11*m,.05));g.fill()}}
 if(h==='shade'){const n=q.neck,v=clamp((f.vx||0)/B*.05,-.35,.35);g.strokeStyle=b;g.lineCap='round';g.lineWidth=z*.07;for(const m of[0,1]){g.beginPath();g.moveTo(...n);const ex=n[0]-d*z*.3-v*z,ey=n[1]+z*(.08+m*.13)+Math.sin(T*9+m*2+i)*z*.05;g.quadraticCurveTo(n[0]-d*z*.14,n[1]-z*.02,ex,ey);g.stroke()}g.fillStyle='#fff';g.beginPath();g.ellipse(head[0]+d*z*.05,head[1]-z*.01,z*.05,z*.022,0,0,TAU);g.fill()}
 if(h==='gravi')for(let m=0;m<3;m++){const t=T*2.6+m*TAU/3,x=q.hip[0]+Math.cos(t)*z*.46,y=lerp(q.hip[1],q.neck[1],.6)+Math.sin(t)*z*.13;g.fillStyle=m?a:'#fff';g.globalAlpha=k*(Math.sin(t)>0?1:.5);g.beginPath();g.arc(x,y,z*.04,0,TAU);g.fill()}
 if(h==='titan'){for(const p of[q.h2,q.h1]){g.fillStyle=p===q.h1?a:DK[i];g.beginPath();g.arc(...p,z*.095,0,TAU);g.fill()}g.strokeStyle='#fff';g.lineWidth=z*.035;g.beginPath();g.moveTo(...at(-.12,.03));g.lineTo(...at(.12,.03));g.stroke()}
 g.globalAlpha=1}
function portrait(c,h,alt){const G=g,s=[HS,C,DK,T],d=Math.min(devicePixelRatio||1,3),w=c.clientWidth||92,hh=c.clientHeight||92;c.width=w*d;c.height=hh*d;g=c.getContext('2d');setHeroes([h,h]);T=1;const o=B;B=hh*.78;const f=mk(0,w/2-hh*.03);f.y=hh*.95;f.on={};f.dir=1;f.p=mix(STAND,{f1:[.24,0],f2:[-.24,0],h1:[.36,-.74],h2:[.16,-.62],lean:.1},1);g.setTransform(d,0,0,d,0,0);const p=pose(f);if(h==='shade')gear(h,p.pt,p.head,0,f);body(p.pt,p.head,0);if(h!=='shade')gear(h,p.pt,p.head,0,f);else{g.fillStyle='#fff';g.beginPath();g.ellipse(p.head[0]+B*.05,p.head[1],B*.05,B*.022,0,0,TAU);g.fill()}B=o;g=G;[HS,C,DK,T]=s}
function drawF(f){if(f.dead)return;if(f.safe>.2&&f.down<=0&&f.hurt<=0&&T*14%2<.8&&phase==='fight')g.globalAlpha=.5;
 const p=pose(f),dim=g.globalAlpha,[a,b]=C[f.i],j=stop>0&&f.hurt>.2?B*.045:0;
 if(wall()!=='proj'){let sy=null;for(const z of boxes)if(f.x>z.x&&f.x<z.x+z.w&&z.y>=f.y-2&&(sy===null||z.y<sy))sy=z.y;if(sy!==null){const d=clamp(1-(sy-f.y)/(B*3),0,1);g.globalAlpha=.42*d;g.fillStyle='#000';g.beginPath();g.ellipse(f.x,sy+2,B*.28*(.6+.4*d),B*.045,0,0,TAU);g.fill()}}
 if(f.trail.length>1){const t=f.trail,n=t.length;for(let i=1;i<n;i++){g.globalAlpha=.75*i/n;g.strokeStyle=f.ak==='slash'?'#fff':a;g.lineWidth=B*(f.ak==='slash'?.2:.15)*i/n+1;g.lineCap='round';g.beginPath();g.moveTo(t[i-1][0],t[i-1][1]);g.lineTo(t[i][0],t[i][1]);g.stroke()}}
 g.globalAlpha=1;if(j)g.translate(rnd(-j,j),rnd(-j,j)*.5);
 if(f.ult>=100&&phase!=='done'){g.globalAlpha=.25+.15*Math.sin(T*10);g.fillStyle=C[f.i][0];g.beginPath();g.ellipse(...mid(f),B*.5*f.sz,B*.72*f.sz,0,0,TAU);g.fill();g.globalAlpha=1}
 if(f.h==='shade')gear(f.h,p.pt,p.head,f.i,f,dim);body(p.pt,p.head,f.i,{s:f.sz,a:dim,flash:f.hurt>.2&&stop>.035,swap:f.at>0&&MOVES[f.ak].lim==='h2'});
 if(f.h!=='shade')gear(f.h,p.pt,p.head,f.i,f,dim);
 if(f.frozen>0){const m=mid(f),w=B*.36,h=B*.62;g.globalAlpha=.5;g.fillStyle='#bdf1ff';g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();for(const[u,v]of[[-.8,-1],[.5,-1.08],[1,-.6],[.94,.8],[.6,1],[-.9,.98],[-1.04,-.2]])g.lineTo(m[0]+u*w,m[1]+v*h);g.closePath();g.fill();g.globalAlpha=.9;g.stroke();g.beginPath();g.moveTo(m[0]-w*.5,m[1]-h*.7);g.lineTo(m[0]-w*.7,m[1]);g.stroke();g.globalAlpha=1}
 if(f.gun)drawItem(f.gun,...p.hand,f.gun==='blade'?p.blade*f.dir:0,f.dir,a,b);if(j)g.setTransform(...view0)}
let view0=[1,0,0,1,0,0];
function draw(){
 if(!bg)makeBg();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,cv.width,cv.height);
 const ks=calm||wall()==='proj'?0:shake,z=cam.z,ox=clamp(W/2-cam.x*z,W-W*z,0)*(z>1.002),oy=clamp(H/2-cam.y*z,H-H*z,0)*(z>1.002),sx=rnd(-ks,ks)*scale*.6,sy=rnd(-ks,ks)*scale*.6;
 g.setTransform(z,0,0,z,ox*scale+sx,oy*scale+sy);g.drawImage(bg,0,0);g.setTransform(...view0=[scale*z,0,0,scale*z,ox*scale+sx,oy*scale+sy]);
 const edit=state==='edit';
 (ups>0?[]:boxes).forEach((b,i)=>{if(edit&&!b.floor){g.fillStyle=i===sel?'#7fe6ff55':'#7fe6ff22';g.fillRect(b.x,b.y,b.w,b.h);g.strokeStyle=i===sel?'#fff':'#7fe6ff';g.lineWidth=4;g.strokeRect(b.x,b.y,b.w,b.h);if(i===sel){g.fillStyle='#fff';g.beginPath();g.arc(b.x+b.w,b.y+b.h,W/view.w*9,0,TAU);g.fill()}}
  const sp=spikes.get(b);light(line([b.x,b.y],[b.x+b.w,b.y]),5,sp===0&&T*8%2<1?'#ff6b6b':'#e6fbff',sp!==undefined?'#ff4b4b':'#2bb4e0',edit?.9:sp!==undefined?.8:ice>0?.95:ROOMS[wall()]?.14:.75);
  if(ice>0&&!edit){g.globalAlpha=Math.min(1,ice)*.85;g.fillStyle='#d8f6ff';g.beginPath();const n=Math.max(3,Math.round(b.w/26));g.moveTo(b.x,b.y-4);for(let k=0;k<n;k++){const w=b.w/n;g.lineTo(b.x+k*w,b.y+4);g.lineTo(b.x+(k+.5)*w,b.y+8+((k*37)%11)*2);g.lineTo(b.x+(k+1)*w,b.y+4)}g.lineTo(b.x+b.w,b.y-4);g.fill();g.globalAlpha=1}
  if(sp>0){const p=new Path2D(),n=Math.max(2,Math.round(b.w/(B*.26))),w=b.w/n;for(let k=0;k<n;k++){p.moveTo(b.x+k*w+2,b.y);p.lineTo(b.x+(k+.5)*w,b.y-B*.27);p.lineTo(b.x+(k+1)*w-2,b.y)}g.fillStyle='#e6fbff';g.fill(p);light(p,2,'#fff','#ff4b4b')}});
 if(edit){if(drag&&drag.n){const r=norm(drag);g.strokeStyle='#fff';g.setLineDash([14,10]);g.lineWidth=4;g.strokeRect(r.x,r.y,r.w,r.h);g.setLineDash([])}if(wall()==='proj'){g.strokeStyle='#7fe6ff';g.lineWidth=4;g.strokeRect(2,2,W-4,H-4)}return}
 if(dim>0&&!calm){g.globalAlpha=dim*.55;g.fillStyle='#000';g.fillRect(-W,-H,W*3,H*3);g.globalAlpha=1}
 if(ups>0){light(line([0,64],[W,64]),5,'#e6fbff','#12b765');g.translate(0,H);g.scale(1,-1);view0=[view0[0],0,0,-view0[3],view0[4],view0[5]+view0[0]*H]}
 if(side>1){for(const s of[0,1]){const x=s?W-side:side;g.fillStyle='#ff8d6b33';g.fillRect(s?x:0,0,side,H);const p=new Path2D(),n=Math.round(H/(B*.3)),h=H/n;for(let k=0;k<n;k++){p.moveTo(x,k*h);p.lineTo(x+(s?-1:1)*B*.2,(k+.5)*h);p.lineTo(x,(k+1)*h)}light(p,4,'#fff','#ff5b3b')}}
 for(const c of crates){const s=B*.5,x=c.x-s/2,y=c.y-s,[a,b]=c.hot?['#ffc15e','#ff7a1a']:CR,p=new Path2D();p.rect(x+3,y+3,s-6,s-6);p.moveTo(x+8,y+8);p.lineTo(x+s-8,y+s-8);p.moveTo(x+s-8,y+8);p.lineTo(x+8,y+s-8);g.fillStyle=b+'55';g.fillRect(x+3,y+3,s-6,s-6);light(p,4,a,b)}
 for(const i of items){if(i.t<3&&T*8%2<1)continue;const y=i.y-B*.32+Math.sin(T*4)*B*.04;g.fillStyle='#fff3';g.beginPath();g.arc(i.x,y,B*.34,0,TAU);g.fill();drawItem(i.k,i.x-(i.k==='blade'?B*.3:i.k==='blaster'?B*.08:0),y,i.k==='blade'?-.1:0,1,'#fff','#ffd76b')}
 for(const s of saws){const r=B*.34*s.g,p=new Path2D();for(let k=0;k<=24;k++){const a=k/24*TAU+T*9,q=k%2?r:r*.76;k?p.lineTo(s.x+Math.cos(a)*q,s.y+Math.sin(a)*q):p.moveTo(s.x+Math.cos(a)*q,s.y+Math.sin(a)*q)}g.fillStyle='#bff3ff55';g.fill(p);light(p,4,'#fff','#2bb4e0');const c=new Path2D();c.arc(s.x,s.y,r*.25,0,TAU);light(c,4,'#fff','#2bb4e0')}
 for(const d of dust){g.globalAlpha=d.t/d.d*.4;g.fillStyle='#fff3e6';g.beginPath();g.arc(d.x,d.y,d.r,0,TAU);g.fill()}g.globalAlpha=1;
 for(const R of rags){const P=R.P.map(p=>[p.x,p.y-B*.04]);body({hip:P[0],neck:P[1],sh:[lerp(P[0][0],P[1][0],.88),lerp(P[0][1],P[1][1],.88)],k1:P[3],a1:P[4],k2:P[5],a2:P[6],e1:P[7],h1:P[8],e2:P[9],h2:P[10]},P[2],R.c,{flash:stop>0})}
 for(const q of ghosts)body(q.p.pt,q.p.head,q.c,{flat:1,a:q.t*1.6,s:q.p.sz});
 for(const z of zones){const c=C[z.o][0];
  if(z.k==='bolt'){g.globalAlpha=.25+.3*(1-z.t/.3);g.fillStyle=c;g.fillRect(z.x-B*.06,0,B*.12,H);g.globalAlpha=1}
  if(z.k==='wave'){const k=1-z.t/z.d,w=z.w*Math.sqrt(k);g.globalAlpha=1-k;for(const d of[-1,1]){const x=z.x+d*w,p=new Path2D();p.moveTo(x-d*B*.5,z.y);p.quadraticCurveTo(x,z.y,x,z.y-B*.55*(1-k*.5));p.quadraticCurveTo(x+d*B*.06,z.y-B*.1,x+d*B*.16,z.y);g.fillStyle=c;g.fill(p)}g.globalAlpha=1}
  if(z.k==='meteor'){const k=1-z.t/z.d,r=B*.9*(1.25-k*.5);g.globalAlpha=.8;g.strokeStyle='#ff5a2c';g.lineWidth=5;g.beginPath();g.ellipse(z.x,z.y,r,r*.2,0,0,TAU);g.stroke();g.globalAlpha=1;if(z.t<.5){const q=1-z.t/.5,x=z.x+(1-q)*B*3,y=lerp(-B,z.y-B*.4,q);for(const[m,o]of[['#f0401a',1.25],['#ff8f55',.95],['#ffe9a8',.55]]){g.fillStyle=m;g.beginPath();g.moveTo(x+B*1.5*o,y-B*2.4*o);g.quadraticCurveTo(x+B*.9*o,y,x+B*.3*o,y+B*.3*o);g.arc(x,y,B*.48*o,.6,Math.PI*1.35);g.closePath();g.fill()}}}
  if(z.k==='clone'){const f=mk(z.o,z.x);f.h='shade';f.y=z.y-(z.m==='air'?B*.2:0);f.dir=z.dr;f.on=z.m==='air'?null:{};f.vx=0;f.ak=z.m;f.ad=MOVES[z.m].d;f.at=f.ad*(z.t>.3?.8:.5);f.p=null;const p=pose(f);body(p.pt,p.head,z.o,{flat:1,a:Math.min(.8,z.t*4)})}}
 for(const b of bolts){const p=line(...b.p);light(p,B*.05*b.w*(b.t/b.d),'#fff',b.c)}

 fs.forEach(drawF);
 for(const s of shots)if(s.k==='i'){const d=Math.sign(s.vx);g.fillStyle='#fff';g.beginPath();g.moveTo(s.x+d*B*.28,s.y);g.lineTo(s.x-d*B*.06,s.y-B*.1);g.lineTo(s.x-d*B*.3,s.y);g.lineTo(s.x-d*B*.06,s.y+B*.1);g.fill();light(line([s.x-d*B*.3,s.y],[s.x+d*B*.28,s.y]),B*.03,'#dff8ff','#1fa5e0')}else if(s.k==='c'){g.save();g.translate(s.x,s.y);g.rotate(s.r);const q=B*.22,p=new Path2D();p.rect(-q,-q,q*2,q*2);light(p,5,s.hot?'#ffc15e':'#7df5ac','#12b765');g.restore()}else if(s.k==='b')light(line([s.x-Math.sign(s.vx)*B*.35,s.y],[s.x,s.y]),B*.06,'#fff',C[s.o][1]);else drawItem('bomb',s.x,s.y-B*.12,s.r*3,1,T*12%2<1?'#fff':C[s.o][0],C[s.o][1]);
 for(const p of parts){g.globalAlpha=Math.min(1,p.t*3);g.strokeStyle=p.c;g.lineWidth=B*.035;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);g.stroke()}g.globalAlpha=1;
 for(const s of stars){const k=1-Math.pow(1-Math.min(1,s.t*2.2),3),al=s.t<.45?1:(1-s.t)/.55;for(const[m,c]of[[1,s.c],[.55,'#fff']]){g.globalAlpha=al;g.fillStyle=c;g.beginPath();s.r.forEach((q,i)=>{const a=s.a+i/18*TAU,R=s.s*q*k*m;g.lineTo(s.x+Math.cos(a)*R,s.y+Math.sin(a)*R)});g.fill()}}g.globalAlpha=1;
 for(const r of rings){g.globalAlpha=1-r.t;g.strokeStyle=r.c;g.lineWidth=B*.1*(1-r.t)+1;g.beginPath();g.arc(r.x,r.y,lerp(r.r,r.m,Math.sqrt(r.t)),0,TAU);g.stroke()}g.globalAlpha=1;
 g.textAlign='center';for(const t of tags){g.globalAlpha=t.t>.6?(1-t.t)/.4:1;g.font=`400 ${B*.3*(1+.5*Math.max(0,1-t.t*8))}px Bowlby,Impact,sans-serif`;g.lineWidth=B*.06;g.strokeStyle='#1c0e0c';g.fillStyle=t.c;const y=Math.max(B*.4,t.y-t.t*B*.3);g.save();g.translate(t.x,y);if(ups>0)g.scale(1,-1);g.strokeText(t.s,0,0);g.fillText(t.s,0,0);g.restore()}g.globalAlpha=1}
function findEdges(){ // long horizontal edges in the photo become ledges
 const w=200,h=Math.round(200*photo.height/photo.width),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.filter='blur(.6px)';x.drawImage(photo,0,0,w,h);const d=x.getImageData(0,0,w,h).data,L=new Float32Array(w*h);for(let i=0;i<w*h;i++)L[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
 const G=new Float32Array(w*h);let m=0;for(let y=1;y<h-1;y++)for(let i=0;i<w;i++){const v=Math.abs(L[(y+1)*w+i]-L[(y-1)*w+i]);G[y*w+i]=v;m+=v}const th=Math.max(14,m/(w*h)*2.2),runs=[];
 for(let y=h*.13|0;y<h*.95;y++){let s=-1,gap=0,sum=0;for(let i=0;i<=w;i++){const v=i<w?Math.max(G[y*w+i],G[(y-1)*w+i]*.9):0;if(v>th){if(s<0){s=i;sum=0}gap=0;sum+=v}else if(s>=0&&(++gap>3||i===w)){const n=i-gap-s+1;if(n>=20)runs.push({x:s,y,n,q:sum*Math.min(1,n/60)});s=-1}}}
 runs.sort((a,b)=>b.q-a.q);const out=[];for(const r of runs){if(out.length>=9)break;if(out.some(o=>Math.abs(o.y-r.y)<h*.07&&r.x<o.x+o.n&&o.x<r.x+r.n))continue;out.push(r)}return out.map(r=>[r.x/w,r.y/h,r.n/w,.02])}
const norm=d=>({x:Math.min(d.x,d.n[0]),y:Math.min(d.y,d.n[1]),w:Math.abs(d.x-d.n[0]),h:Math.abs(d.y-d.n[1])});
/* ---------- what the controllers show ---------- */
const snapshot=()=>({st:state,ph:phase,sc:score,p:fs.map(f=>[Math.max(0,Math.ceil(f.hp)),f.gun,f.ammo,Math.ceil(clamp(f.pw/HERO[f.h].cd,0,1)*12)/12,Math.floor(f.ult/2)*2,f.h])});
function enter(s){const was=state;state=s;for(const k in key)key[k]=0;
 if(s==='home'){sel=-1;sayT=0;$('say').textContent='';score=[0,0];buildBoxes();round()}
 if(s==='edit'){$('say').textContent='';sayT=0;spikes.clear();ups=0;ice=0;zones=[];fs=[];layout()}
 if(s==='fight'&&was!=='pause'){seats.forEach((_,i)=>quiet(i));score=[0,0];meter=[0,0];ups=0;layout();round()}}
function command(d){if(d==='pause'&&state==='fight'&&phase!=='done')enter('pause');if(d==='resume'&&state==='pause')enter('fight');if(d==='start'||d==='restart'){state='home';enter('fight')}if(d==='quit')enter('home')}
let acc=0,last=0;
function tick(dt){if(state==='fight'||state==='home'){if(stop>0)stop-=dt;else{acc+=dt*(slow>0?.3:1);slow=Math.max(0,slow-dt);while(acc>=1/60){step(1/60);fx(1/60);acc-=1/60}}}else T+=dt;music();if(cv.width>2)draw()}
