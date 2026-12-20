/* Wall Rumble screens, controller, phone link and projector link. Rules and drawing are in engine.js.
   link is the iPhone plugin (native/WallLinkPlugin.swift):
     host({code}), browse(), invite({id}), stop(), send({data,reliable}), display({data}), orient({landscape}), haptic({strong}), info()
   and it raises: rooms, peer, message, display, fromDisplay. Tests put a stand-in on window.WR_LINK. */
const cap=window.Capacitor,link=window.WR_LINK||(cap&&cap.isNativePlatform&&cap.isNativePlatform()&&cap.Plugins&&cap.Plugins.WallLink)||null;
const show=(i,on)=>{$(i).hidden=!on},J=JSON.stringify;
const parse=t=>{try{const o=JSON.parse(t);return o&&typeof o==='object'?o:{}}catch(e){return{}}};
const frac=v=>clamp(+v||0,0,1),okBoxes=a=>Array.isArray(a)?a.slice(0,60).filter(Array.isArray).map(b=>[frac(b[0]),frac(b[1]),frac(b[2]),frac(b[3])]):[];
let scr='home',role='solo',me=0,peer=false,room='',code='',hist=[],hudNow=null,hudKey='',leaving=false;

if(ROLE==='display'){
 /* ---------- projector page: runs the fight, takes orders from the phone ---------- */
 document.body.classList.add('display');
 const out=o=>{try{window.webkit.messageHandlers.wr.postMessage(J(o))}catch(e){}};
 const cfg=m=>{S.boxes.proj=okBoxes(m.boxes);S.pin=m.pin||null;S.size=clamp(+m.size||88,50,150);S.mode=m.mode===2?2:1;S.lvl=clamp(m.lvl|0,0,2);S.snd=!!m.snd;if(Array.isArray(m.hero))setHeroes(m.hero)};
 window.WR={rx(t){const m=parse(t);
  if(m.t==='in')feed(m.i|0,m.m);
  else if(m.t==='ping')hello();
  else if(m.t==='quiet')quiet(1);
  else if(m.t==='cfg'){cfg(m);sel=m.sel??-1;drag=m.draft?{k:'new',...m.draft}:null;if(m.edit&&state!=='edit')enter('edit');else if(!m.edit&&state==='edit')enter('home');layout()}
  else if(m.t==='cmd'){if(m.cfg)cfg(m.cfg);wake();command(m.d);tell(true)}}};
 const hello=()=>out({t:'hello',ratio:innerHeight/innerWidth});
 let was='';const tell=f=>{const s=J(snapshot());if(f||s!==was){was=s;out({t:'hud',h:snapshot()})}};
 setInterval(tell,60);setInterval(()=>tell(true),1000);
 new ResizeObserver(()=>{layout();hello()}).observe($('stage'));
 enter('home');layout();hello();
}else{
/* ---------- saved settings ---------- */
try{const o=parse(localStorage.getItem('wr2')||'{}');for(const k of['wall','boxes','photoR','lvl','size','snd','pin','hero'])if(o[k]!==undefined)S[k]=o[k];const p=localStorage.getItem('wr2-photo');if(p){photo=new Image();photo.onload=()=>layout();photo.src=p}}catch(e){}
S.hero=okHero(S.hero);if(!ROOMS[S.wall]&&(S.wall!=='photo'||!photo))S.wall='living';for(const k of['photo','proj'])S.boxes[k]=okBoxes(S.boxes[k]);delete S.boxes.demo;
const save=()=>{try{const{wall,boxes,photoR,lvl,size,snd,pin,hero}=S;localStorage.setItem('wr2',J({wall,boxes,photoR,lvl,size,snd,pin,hero}))}catch(e){}};
let tt;const toast=t=>{const s=document.createElement('span');s.textContent=t;$('toast').replaceChildren(s);clearTimeout(tt);tt=setTimeout(()=>$('toast').replaceChildren(),3200)};
const call=(n,a={})=>{if(!link||!link[n])return Promise.resolve({});try{return Promise.resolve(link[n](a)).catch(()=>({}))}catch(e){return Promise.resolve({})}};
const toPeer=(o,reliable=true)=>{if(peer)call('send',{data:J(o),reliable})},toShow=o=>call('display',{data:J(o)});
const cfg=x=>({boxes:S.boxes.proj,pin:S.pin,size:S.size,mode:S.mode,lvl:S.lvl,snd:S.snd,hero:HS,...x});
let rival='blaze',hback='solo';
/* ---------- screens ---------- */
function fit(){const a=$('app'),pl=scr==='play',turn=pl&&!link&&innerHeight>innerWidth;a.classList.toggle('turn',turn);
 const w=turn?innerHeight:innerWidth,h=turn?innerWidth:innerHeight;a.style.setProperty('--u',clamp(Math.min(w/760,h/370),.72,1.7)+'px');layout()}
function go(s){const from=scr;scr=s;for(const e of document.querySelectorAll('#panel>section'))e.hidden=e.id!=='s-'+s;
 const pl=s==='play';document.body.classList.toggle('play',pl);document.body.classList.toggle('remote',pl&&(role==='guest'||!!ext));show('play',pl);
 if(pl!==(from==='play'))call('orient',{landscape:pl});
 if(s==='edit'){hist=[];sel=-1;enter('edit');$('ehelp').textContent=ext?'Drag the corners to fit the wall. Then draw a box over each real frame, shelf or cabinet.':'Draw a box over each frame, shelf or cabinet. Tap one to move or resize it.';sync()}
 else if(from==='edit'){enter('home');sync()}
 fit();draws()}
const s0=()=>scr==='home';function draws(){document.querySelectorAll('[data-l]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.l===S.lvl));$('snd').setAttribute('aria-pressed',S.snd);$('snd').textContent=S.snd?'Sound on':'Sound off';$('size').value=S.size;
 document.querySelectorAll('[data-r]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.r===S.wall));show('home',s0());$('photo').setAttribute('aria-pressed',S.wall==='photo');
 $('wallname').textContent=ext?'Your real wall':S.wall==='photo'?'My photo':ROOMS[S.wall].n;$('wthumb').hidden=!!ext||S.wall==='photo';if(ROOMS[S.wall])$('wthumb').src='img/'+S.wall+'-s.jpg';$('setup').textContent=ext?'Set up the wall':'Choose a room';show('editP',!!ext||S.wall==='photo');
 document.querySelectorAll('.hpick').forEach(b=>{b.children[1].textContent=HERO[S.hero].n;if(b.offsetParent)portrait(b.children[0],S.hero)});
 if(scr==='hero'){document.querySelectorAll('[data-h]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.h===S.hero);portrait(b.children[0],b.dataset.h)});const h=HERO[S.hero];$('hinfo').replaceChildren(...[['Power',h.p],[h.un,h.u]].map(([a,b])=>{const p=document.createElement('p'),t=document.createElement('strong');t.textContent=a;p.append(t,' '+b);return p}));$('hinfo').style.setProperty('--c',h.c[0])}
 $('pnote').textContent=ext?'With a projector you fight on your real wall. Rooms are for playing on the phone.':'Rooms are for playing on the phone. With a projector you fight on your real wall.';
 $('undo').disabled=!hist.length;$('del').disabled=sel<0;show('auto',wall()==='photo');
 $('code').textContent=code;$('stP').classList.toggle('on',peer);$('stP').textContent=peer?'Your friend is in as '+HERO[rival].n:'Waiting for your friend to join';
 $('stD').classList.toggle('on',!!ext);$('stD').textContent=ext?'Projector connected':'Projector not connected';show('howto',!ext);$('start').disabled=!peer}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{wake();if(b.dataset.go==='edit')back=scr;if(b.dataset.go==='walls')wback=scr;if(b.dataset.go==='solo')role='solo';go(b.dataset.go)});let back='walls',wback='home';$('wdone').onclick=()=>go(wback);$('setup').onclick=()=>{wake();if(ext){back='host';go('edit')}else{wback='host';go('walls')}};
$('rgrid').replaceChildren(...Object.keys(ROOMS).map(k=>{const b=document.createElement('button'),i=new Image(),t=document.createElement('span');b.dataset.r=k;i.src='img/'+k+'-s.jpg';i.alt='';t.textContent=ROOMS[k].n;b.append(i,t);b.onclick=()=>{S.wall=k;save();enter('home');layout();draws()};return b}));
$('hgrid').replaceChildren(...HK.map(k=>{const b=document.createElement('button'),c=document.createElement('canvas'),t=document.createElement('span');b.dataset.h=k;b.style.setProperty('--c',HERO[k].c[0]);t.textContent=HERO[k].n;b.append(c,t);b.onclick=()=>{S.hero=k;save();draws();tell2()};return b}));
document.querySelectorAll('.hpick').forEach(b=>b.onclick=()=>{wake();hback=scr;go('hero')});$('hdone').onclick=()=>go(hback);
const tell2=()=>{if(role==='guest')toPeer({t:'hero',h:S.hero})};
$('done').onclick=()=>go(back);
document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{S.lvl=+b.dataset.l;save();draws()});
$('snd').onclick=()=>{S.snd=!S.snd;save();wake();draws()};
/* ---------- start, pause, quit ---------- */
function play(mode){S.mode=mode;const o=HK.filter(k=>k!==S.hero);setHeroes([S.hero,mode===2?rival:o[Math.random()*o.length|0]]);save();wake();hudKey='';hudNow=null;show('pm',false);go('play');order('start')}
function order(d){ // the fight runs on the projector page when there is one
 if(role==='guest'){toPeer({t:'cmd',d});return}
 if(ext)toShow({t:'cmd',d,cfg:cfg()});else{command(d);if(d==='start'||d==='restart')fit()}}
function quit(){order('quit');if(role==='host'){toPeer({t:'over'});go('host')}else go(role==='guest'?'join':'solo')}
$('fight').onclick=()=>{role='solo';me=0;play(1)};$('start').onclick=()=>{role='host';me=0;play(2)};
$('menu').onclick=()=>{order('pause');if(role==='guest')tap(0)};$('mres').onclick=()=>order(hudNow&&hudNow.ph==='done'?'restart':'resume');$('mre').onclick=()=>order('restart');
$('mq').onclick=()=>{if(role==='guest'){order('pause');leave();go('home')}else quit()};
/* ---------- what is on the controller ---------- */
const GUN={blaster:'Shoot',bomb:'Throw',blade:'Slash'};let hp0=100,full=false;
function hud(h){if(!h||!Array.isArray(h.p))return;const k=J(h);if(k===hudKey)return;hudKey=k;hudNow=h;if(h.p[0]&&h.p[1]&&(HS[0]!==h.p[0][5]||HS[1]!==h.p[1][5]))setHeroes([h.p[0][5],h.p[1][5]]);
 [1,2].forEach(i=>{const p=h.p[i-1]||[100,null,0],e=$('hp'+i);e.querySelector('i').style.width=clamp(+p[0]||0,0,100)+'%';e.querySelector('u').style.width=clamp(+p[0]||0,0,100)+'%';e.style.setProperty('--c',C[i-1][0]);e.querySelector('s').style.width=clamp(+p[4]||0,0,100)+'%';e.querySelector('s').classList.toggle('full',p[4]>=100);e.querySelector('.n').textContent=heroName(i-1)+(S.mode===1&&role==='solo'?i===1?' (you)':' (bot)':i-1===me?' (you)':'');e.querySelector('.w').textContent=p[1]?String(p[1])[0].toUpperCase()+String(p[1]).slice(1)+' '+(p[2]|0):''});
 const sc=h.sc||[0,0];$('sc').textContent=(sc[0]|0)+' : '+(sc[1]|0);
 const mine=h.p[me];if(mine){$('bA').textContent=GUN[mine[1]]||'Hit';const up=mine[4]>=100,b=$('bP');b.firstChild.textContent=up?'Ulti':'Power';b.classList.toggle('ready',up);b.style.setProperty('--w',up?0:clamp(+mine[3]||0,0,1));b.style.setProperty('--k',C[me][0]);if(up&&!full&&h.st==='fight'){tap(0);sfx('ready',.5)}full=up;if(mine[0]<hp0&&h.st==='fight')tap(mine[0]<=0?1:0);hp0=mine[0]}
 const done=h.ph==='done',won=sc[0]>sc[1]?0:1,remote=document.body.classList.contains('remote');
 show('mid',remote&&scr==='play');$('mid').style.setProperty('--c',C[me][0]);$('mid').children[0].textContent='You are '+heroName(me);$('mid').children[1].textContent='Look at the wall';
 show('pm',scr==='play'&&(h.st==='pause'||done));$('pmt').textContent=done?(won===me?'You win!':heroName(won)+' wins'):'Paused';$('mres').textContent=done?'Rematch':'Resume';show('mre',!done&&role!=='guest');show('mres',!(done&&role==='guest'))}
const tap=s=>call('haptic',{strong:!!s});
/* ---------- touch controls: both sides work at once ---------- */
const me_={n:0,x:0,d:0,j:0,a:0,s:0,p:0};
function push(fast){if(scr!=='play')return;me_.n++;const m={...me_};if(role==='guest')toPeer({t:'in',m},!fast);else if(ext)toShow({t:'in',i:0,m});else feed(0,m)}
const spot=(el,e)=>{const r=el.getBoundingClientRect();return $('app').classList.contains('turn')?[e.clientY-r.top-r.height/2,r.right-e.clientX-r.width/2,r.width]:[e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width]};
{const d=$('dpad');let id=null,up=0;
 const set=(x,dn,u)=>{$('dL').classList.toggle('on',x<0);$('dR').classList.toggle('on',x>0);$('dD').classList.toggle('on',!!dn);$('dU').classList.toggle('on',!!u);if(u&&!up)me_.j++;const ch=x!==me_.x||dn!==me_.d||u!==up;up=u;me_.x=x;me_.d=dn;if(ch)push()};
 const mv=e=>{const[x,y,w]=spot(d,e),ax=Math.abs(x),ay=Math.abs(y),dz=w*.1;set(ax>dz&&ax>ay*.45?Math.sign(x):0,y>dz&&ay>ax*.8?1:0,-y>dz*1.6&&ay>ax*.8?1:0)},end=e=>{if(e.pointerId===id){id=null;set(0,0,0)}};
 d.addEventListener('pointerdown',e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;try{d.setPointerCapture(id)}catch(x){}mv(e)});d.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});for(const n of['pointerup','pointercancel'])d.addEventListener(n,end)}
for(const[i,k]of[['bJ','j'],['bA','a'],['bD','s'],['bP','p']]){const b=$(i);b.addEventListener('pointerdown',e=>{e.preventDefault();wake();b.classList.add('on');me_[k]++;push()});for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,()=>b.classList.remove('on'))}
setInterval(()=>{if(scr==='play'&&(role==='guest'||ext))push(true)},50);
addEventListener('keydown',e=>{if(scr==='play'){if(e.code==='Escape')return $('menu').click();if(/^(Arrow|Space)/.test(e.code))e.preventDefault()}if(scr==='edit'&&/^(Delete|Backspace)$/.test(e.code))$('del').click();key[e.code]=1});
addEventListener('keyup',e=>{key[e.code]=0});addEventListener('blur',()=>{for(const k in key)key[k]=0});addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&scr==='play')order('pause')});
/* ---------- two phones ---------- */
function leave(){leaving=true;peer=false;room='';call('stop');setTimeout(()=>leaving=false,600)}
$('host').onclick=()=>{if(!link)return toast('Two phones need the iPhone app');role='host';me=0;peer=false;code=String(1000+Math.random()*9000|0);call('host',{code});go('host')};
$('join').onclick=()=>{if(!link)return toast('Two phones need the iPhone app');role='guest';me=1;peer=false;room='';$('rooms').replaceChildren();$('jmsg').textContent='Looking for rooms nearby. Keep Wi-Fi and Bluetooth on.';call('browse');go('join')};
$('leaveH').onclick=()=>{leave();role='solo';go('multi')};$('leaveJ').onclick=()=>{leave();role='solo';me=0;go('multi')};
if(link&&link.addListener){
 link.addListener('rooms',({rooms=[]})=>{if(role!=='guest'||peer)return;
  const again=room&&rooms.find(r=>r.code===room);if(again){call('invite',{id:again.id});return} // came back after a drop
  $('rooms').replaceChildren(...rooms.map(r=>{const b=document.createElement('button'),s=document.createElement('span');s.textContent='Room '+r.code;const j=document.createElement('span');j.textContent='Join';b.append(s,j);b.onclick=()=>{room=r.code;$('jmsg').textContent='Joining room '+r.code+'…';call('invite',{id:r.id})};return b}))});
 link.addListener('peer',({connected})=>{if(leaving||role==='solo')return;const was=peer;peer=!!connected;
  if(role==='host'){if(peer){quiet(1);if(ext)toShow({t:'quiet'});toPeer({t:'hi',play:scr==='play'});if(scr==='play')toPeer({t:'hud',h:hudNow})}else if(was){if(scr==='play')order('pause');toast('Your friend dropped out. Waiting for them')}}
  else if(peer){$('jmsg').textContent='You are in. Pick your fighter, your friend starts the fight.';setTimeout(tell2,150);$('rooms').replaceChildren()}
  else{$('jmsg').textContent=was?'Connection lost. Looking for the room…':'Could not join. Try again.';if(!was)room='';if(scr==='play')go('join');call('browse')}draws()});
 link.addListener('message',({data})=>{const m=parse(data);
  if(role==='host'){if(m.t==='hero'){rival=okHero(m.h);draws()}if(m.t==='in'&&m.m){if(ext)toShow({t:'in',i:1,m:m.m});else feed(1,m.m)}if(m.t==='cmd'&&(m.d==='pause'||m.d==='resume')&&scr==='play')order(m.d)}
  else if(role==='guest'){if(m.t==='hud'&&m.h){if(m.h.st==='home')return;S.mode=2;if(scr!=='play'){hudKey='';go('play')}hud(m.h)}if(m.t==='over'&&scr==='play'){go('join');$('jmsg').textContent='Waiting for your friend to start again.'}}});
 /* ---------- projector ---------- */
 link.addListener('display',({connected})=>{if(connected)return;if(!ext)return;ext=null;if(scr==='play'){enter('home');if(role==='host')toPeer({t:'over'});go(role==='host'?'host':role==='guest'?'join':'solo')}else if(scr==='edit')go(back);toast('Projector disconnected');layout();draws()});
 link.addListener('fromDisplay',({data})=>{const m=parse(data);
  if(m.t==='hello'){const first=!ext;ext={ratio:clamp(+m.ratio||.5625,.3,2)};if(first){if(scr==='play'){enter('home');if(role==='host')toPeer({t:'over'});if(role!=='guest')go(role==='host'?'host':'solo')}else if(scr==='edit')go(back);toast('Projector connected')}layout();sync();draws()}
  if(m.t==='hud'&&ext&&role!=='guest'&&scr==='play'&&m.h&&m.h.st!=='home'){hud(m.h);relay(m.h)}})}
let sentAt=0,sentK='';function relay(h){if(role!=='host'||!peer)return;const k=J(h),t=Date.now();if(k===sentK&&t-sentAt<1000)return;sentK=k;sentAt=t;toPeer({t:'hud',h})}
setInterval(()=>{if(scr==='play'&&role!=='guest'&&!ext&&state!=='home'){const h=snapshot();hud(h);relay(h)}},60);
let syncT=0;function sync(){if(!ext)return;const t=performance.now();clearTimeout(syncT);syncT=setTimeout(()=>toShow({t:'cfg',edit:scr==='edit',sel,draft:drag&&drag.n?{x:drag.x,y:drag.y,n:drag.n}:null,...cfg()}),25)}
/* ---------- wall photo ---------- */
$('photo').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const u=URL.createObjectURL(f),im=new Image();im.onerror=()=>toast('That picture could not be opened');
 im.onload=()=>{const{width:w,height:h}=im,r=clamp(h/w,.46,1.3),sh=w*r>h?h:w*r,sw=w*r>h?h/r:w,k=Math.min(1,1300/sw),c=document.createElement('canvas');c.width=sw*k;c.height=sh*k;c.getContext('2d').drawImage(im,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);URL.revokeObjectURL(u);
  const d=c.toDataURL('image/jpeg',.8);photo=new Image();photo.onload=()=>{S.photoR=r;S.wall='photo';S.boxes.photo=findEdges();save();try{localStorage.setItem('wr2-photo',d)}catch(e){}back='walls';if(ext){toast('Photo saved for play without a projector');draws()}else go('edit')};photo.src=d};im.src=u};
/* ---------- platform editor ---------- */
const mine=()=>S.boxes[wall()];
function commit(fn){hist.push(J(mine()));fn();save();buildBoxes();draws();sync()}
$('undo').onclick=()=>{if(!hist.length)return;S.boxes[wall()]=JSON.parse(hist.pop());sel=-1;save();buildBoxes();draws();sync()};
$('del').onclick=()=>{if(sel>=0)commit(()=>{S.boxes[wall()]=mine().filter((_,i)=>i!==sel);sel=-1})};
$('clear').onclick=()=>commit(()=>{S.boxes[wall()]=[];sel=-1});$('auto').onclick=()=>commit(()=>{S.boxes.photo=findEdges();sel=-1});
$('size').oninput=e=>{S.size=+e.target.value;B=S.size;save();sync()};
function pt(e){const r=$('stage').getBoundingClientRect();let x=e.clientX-r.left-view.x,y=e.clientY-r.top-view.y;if(inv)[x,y]=ap(inv,x,y);return[clamp(x/view.w*W,0,W),clamp(y/view.h*H,0,H)]}
$('stage').addEventListener('pointerdown',e=>{if(scr!=='edit'||e.target.classList.contains('corner'))return;const[x,y]=pt(e),n=boxes.length-1,q=W/view.w;
 if(sel>=0&&boxes[sel]){const b=boxes[sel];if(Math.hypot(x-b.x-b.w,y-b.y-b.h)<24*q){drag={k:'size',i:sel,x,y,o:{...b}};return}}
 let i=-1;for(let k=0;k<n;k++){const b=boxes[k];if(x>b.x-5*q&&x<b.x+b.w+5*q&&y>b.y-8*q&&y<b.y+b.h+8*q)i=k}sel=i;draws();drag=i>=0?{k:'move',i,x,y,o:{...boxes[i]}}:{k:'new',x,y};sync()});
addEventListener('pointermove',e=>{if(!drag||scr!=='edit')return;const[x,y]=pt(e),b=boxes[drag.i],o=drag.o;if(Math.hypot(x-drag.x,y-drag.y)<W/view.w*4&&!drag.go)return;drag.go=1;
 if(drag.k==='new')drag.n=[x,y];else if(drag.k==='move'){b.x=clamp(o.x+x-drag.x,0,W-b.w);b.y=clamp(o.y+y-drag.y,0,H-b.h)}else{b.w=clamp(o.w+x-drag.x,30,W-b.x);b.h=clamp(o.h+y-drag.y,10,H-b.y)}sync()});
addEventListener('pointerup',()=>{const d=drag;drag=null;if(!d||!d.go||scr!=='edit')return;
 if(d.k==='new'){const r=norm(d);if(r.w<30)return sync();commit(()=>{S.boxes[wall()]=[...mine(),[r.x/W,r.y/H,r.w/W,Math.max(r.h,12)/H]]});sel=boxes.length-2;draws();sync()}
 else{const b={...boxes[d.i]};commit(()=>{S.boxes[wall()]=mine().map((o,i)=>i===d.i?[b.x/W,b.y/H,b.w/W,b.h/H]:o)})}});
addEventListener('pointercancel',()=>{drag=null});
window.corners=P=>P.forEach((p,i)=>{const c=document.createElement('button');c.className='corner';c.setAttribute('aria-label','Corner '+(i+1));
 c.style.left=view.x+clamp(p[0]*view.w,12,view.w-12)+'px';c.style.top=view.y+clamp(p[1]*view.h,12,view.h-12)+'px';
 c.onpointerdown=e=>{e.stopPropagation();const ox=e.clientX,oy=e.clientY,q=[...p];
  const mv=e=>{const n=P.map(a=>[...a]);n[i]=[clamp(q[0]+(e.clientX-ox)/view.w,i%3?.55:0,i%3?1:.45),clamp(q[1]+(e.clientY-oy)/view.h,i>1?.55:0,i>1?1:.45)];S.pin=n;pin();sync()};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);save()};addEventListener('pointermove',mv);addEventListener('pointerup',up)};
 $('stage').append(c)});
window.WR_T={get scr(){return scr},get ext(){return ext},get peer(){return peer},go};
new ResizeObserver(()=>fit()).observe(document.documentElement);new ResizeObserver(()=>layout()).observe($('stage'));
enter('home');go('home');call('info').then(r=>{if(r&&r.display)toShow({t:'ping'})});
}
function loop(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;if(!window.WR_HOLD&&!document.body.classList.contains('remote'))tick(dt);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
