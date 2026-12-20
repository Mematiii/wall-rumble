/* Wall Rumble sound. Every effect and the fight music are made here from noise and waves, no recordings. */
const SR=32000,SFX={};let ac,out,rev,mus,bank=false;
function bp(){let a=0,b=0;return(x,f,q)=>{const k=2*Math.sin(Math.PI*Math.min(f,SR/7)/SR);a+=k*b;const h=x-a-b/q;b+=k*h;return b}} // state-variable band-pass
const mk1=(d,fn,v=.9)=>{const n=SR*d|0,s=new Float32Array(n);let m=.001;for(let i=0;i<n;i++){s[i]=fn(i/SR);m=Math.max(m,Math.abs(s[i]))}const t=Math.min(n,SR*.006|0);for(let i=0;i<n;i++)s[i]*=v/m*Math.min(1,(n-i)/t);return s};
const N=()=>Math.random()*2-1,ex=(t,d)=>Math.exp(-t/d),sat=x=>Math.tanh(x);
const osc=()=>{let p=0;return f=>{p+=f/SR;return Math.sin(p*6.2832)}};
/* a hit is three layers: a sharp crack, a fleshy smack and a low thump */
function hitS(d,low,smack,crack,len){const o=osc(),b=bp(),c=bp(),e=bp();return mk1(d,t=>sat(1.8*(o(low*(.38+1.3*ex(t,.022)))*ex(t,len)*1.1+b(N(),smack*(1+.6*ex(t,.02)),1.6)*ex(t,.032)*1.5+c(N(),smack*.45,1.2)*ex(t,.06)*.8+(t<.012?e(N(),crack,.8)*ex(t,.005)*2.2:0))))}
function whooshS(d,f0,f1,q){const b=bp(),c=bp();return mk1(d,t=>{const k=t/d,e=Math.pow(Math.sin(Math.PI*Math.pow(k,.7)),2),f=f0+(f1-f0)*Math.sin(Math.PI*Math.min(1,k*1.15));return(b(N(),f,q)+c(N(),f*1.7,q)*.4)*e})}
function metal(d,fs,dec,n=.2){const o=fs.map(osc),b=bp();return mk1(d,t=>o.reduce((s,f,i)=>s+f(fs[i])*ex(t,dec/(1+i*.35))/(1+i*.4),0)+b(N(),5200,2)*ex(t,.03)*n*6)}
const MAKE={
 whoosh:()=>whooshS(.17,500,2100,2.2),heavy:()=>whooshS(.27,240,1250,2),dash:()=>whooshS(.24,700,3000,1.3),
 jab:()=>hitS(.2,150,1500,3600,.05),cross:()=>hitS(.24,125,1150,3000,.065),kick:()=>hitS(.36,98,800,2500,.11),crack:()=>hitS(.16,240,2300,4300,.03),
 ko:()=>{const o=osc(),p=osc(),b=bp(),c=bp();return mk1(1.5,t=>sat(2*(o(46+120*ex(t,.05))*ex(t,.42)+b(N(),900,1)*ex(t,.07)*1.6+c(N(),260,1)*ex(t,.3)*.9+p(300*ex(t,.5)+40)*ex(t,.35)*.25)))},
 boom:()=>{const o=osc(),b=bp(),c=bp();return mk1(1.1,t=>sat(2.4*(o(38+110*ex(t,.06))*ex(t,.3)+b(N(),200+1900*ex(t,.12),.9)*ex(t,.26)*1.5+c(N(),3000,1)*ex(t,.03))))},
 jump:()=>{const o=osc(),b=bp();return mk1(.16,t=>o(190+900*t)*ex(t,.05)*.5+b(N(),900+6000*t,1.5)*Math.sin(Math.PI*t/.16))},
 flip:()=>{const b=bp();return mk1(.32,t=>b(N(),700+900*Math.abs(Math.sin(t*20)),2)*Math.sin(Math.PI*t/.32)*(.5+.5*Math.abs(Math.sin(t*20))))},
 land:()=>{const o=osc(),b=bp();return mk1(.14,t=>o(60+90*ex(t,.015))*ex(t,.035)+b(N(),500,1)*ex(t,.025))},
 step:()=>{const b=bp();return mk1(.05,t=>b(N(),700,1.2)*ex(t,.01))},
 thud:()=>{const o=osc(),b=bp();return mk1(.4,t=>sat(1.6*(o(48+110*ex(t,.03))*ex(t,.11)+b(N(),380,1)*ex(t,.06)*1.2)))},
 laser:()=>{const o=osc(),p=osc(),b=bp();return mk1(.24,t=>{const f=160+1700*ex(t,.05);return sat(2*o(f+300*p(f*1.5)*ex(t,.05)))*ex(t,.07)+b(N(),3000,1)*ex(t,.01)})},
 slash:()=>{const b=bp(),o=osc(),p=osc();return mk1(.34,t=>b(N(),1500+5200*Math.sin(Math.PI*Math.min(1,t/.2)),3)*Math.sin(Math.PI*Math.min(1,t/.22))+(o(3150)+p(4720)*.6)*ex(t,.1)*.1)},
 cut:()=>{const h=hitS(.4,120,1900,4200,.06),m=metal(.4,[2100,3370,5060],.12);return h.map((v,i)=>v*.8+m[i]*.3)},
 parry:()=>metal(.6,[1480,2390,3710,4650],.2,.5),
 zap:()=>{const b=bp(),c=bp(),o=osc();let h=0;return mk1(.42,(t)=>{if(Math.random()<.004)h=N();return sat(2.2*((b(N(),3200,1.5)+c(N(),1300,1.2))*(Math.random()<.5?1:.25)+o(90+60*h)*.7)*ex(t,.12))})},
 thunder:()=>{const b=bp(),c=bp(),o=osc();return mk1(1.3,t=>sat(2.4*(b(N(),2600,1)*ex(t,.03)*1.6+c(N(),240+500*ex(t,.1),.9)*ex(t,.32)*1.4+o(44+50*ex(t,.05))*ex(t,.3)*.8)))},
 freeze:()=>{const f=[1900,2530,3170,4100,5050],o=f.map(osc),b=bp();return mk1(.75,t=>o.reduce((s,q,i)=>s+(t>i*.035?q(f[i]*(1+.05*(1-ex(t,.2))))*ex(t-i*.035,.16):0)/(1+i*.3),0)+b(N(),5200,1.5)*Math.min(1,t*12)*ex(t,.2)*1.6)},
 shatter:()=>{const f=[2300,3150,4300,3700,5200],o=f.map(osc),b=bp();return mk1(.6,t=>b(N(),4800,1)*ex(t,.05)*2+o.reduce((s,q,i)=>s+(t>i*.04?q(f[i])*ex(t-i*.04,.07):0)*.45,0))},
 fire:()=>{const b=bp(),c=bp();return mk1(.7,t=>sat(2*(b(N(),420+700*Math.sin(Math.PI*Math.min(1,t/.5)),1)*1.5+c(N(),1900,1)*(.4+.6*Math.random())*.5)*Math.min(1,t*25)*ex(t,.25)))},
 tele:()=>{const o=osc(),p=osc(),b=bp();return mk1(.45,t=>{const k=t/.45,f=t<.18?900-3800*t:220+2600*(t-.18);return(o(f)*.5+p(f*1.5)*.25+b(N(),f*2,4)*1.4)*Math.sin(Math.PI*k)})},
 grav:()=>{const o=osc(),p=osc(),l=osc();return mk1(.9,t=>{const f=70+190*t+14*l(13);return sat(1.8*(o(f)+.5*p(f*2.02)))*Math.sin(Math.PI*Math.min(1,t/.9))})},
 quake:()=>{const o=osc(),b=bp(),c=bp();return mk1(1,t=>sat(2.4*(o(36+90*ex(t,.05))*ex(t,.28)+b(N(),170,1)*ex(t,.3)*1.5+c(N(),900,1)*ex(t,.05))))},
 ult:()=>{const o=[osc(),osc(),osc(),osc()],b=bp(),u=osc();return mk1(1.5,t=>{const up=t<.28,k=t/.28;return up?b(N(),300+3200*k*k,2)*k*1.6+o[0](110+330*k*k)*k*.6:sat(1.9*([196,293.7,392,587.3].reduce((s,f,i)=>s+o[i](f)*.4,0)*ex(t-.28,.4)+u(42+90*ex(t-.28,.05))*ex(t-.28,.25)+b(N(),1200,1)*ex(t-.28,.08)))})},
 ready:()=>{const n=[784,988,1175,1568],o=n.map(osc);return mk1(.6,t=>n.reduce((s,f,i)=>t<i*.06?s:s+o[i](f)*ex(t-i*.06,.12),0),.6)},
 no:()=>{const o=osc();return mk1(.12,t=>sat(3*o(150))*ex(t,.04),.5)},
 crate:()=>{const b=[bp(),bp(),bp()],o=osc();return mk1(.34,t=>{let s=o(150)*ex(t,.03);[0,.035,.08].forEach((d,i)=>{if(t>d)s+=b[i](N(),[850,1500,620][i],3)*ex(t-d,.03)*2});return s})},
 pick:()=>{const o=osc(),p=osc();return mk1(.3,t=>{const f=t<.07?660:990;return(o(f)+.35*p(f*2))*(t<.07?ex(t,.06):ex(t-.07,.08))},.6)},
 warn:()=>{const o=osc();return mk1(.5,t=>sat(2*o(t%.25<.125?392:311))*(t%.125<.1?1:0)*.5,.5)},
 bell:()=>metal(1.7,[523,786,1254,1690,2480],.6,.25),
 gong:()=>{const o=[110,163,219,297,412,571].map(osc),b=bp();return mk1(2.2,t=>o.reduce((s,f,i)=>s+f([110,163,219,297,412,571][i]*(1+.01*ex(t,.2)))*ex(t,.9/(1+i*.3))*Math.min(1,t*(60-i*8))/(1+i*.3),0)+b(N(),320,1)*ex(t,.05)*2)},
 win:()=>{const n=[[0,392],[.13,523],[.26,659],[.39,784],[.62,659],[.75,1046]],o=n.map(osc),p=n.map(osc);return mk1(1.7,t=>n.reduce((s,[a,f],i)=>t<a?s:s+sat(1.6*(o[i](f)+.5*p[i](f*.5)))*ex(t-a,i>4?.4:.13),0),.8)},
 music:()=>{ // four bars of taiko, bass and a short plucked riff, 126 beats a minute
  const q=60/126/4,L=64*q,n=SR*L|0,s=new Float32Array(n),put=(at,d,fn,v)=>{const a=at*q*SR|0,m=d*SR|0;for(let i=0;i<m;i++)s[(a+i)%n]+=fn(i/SR)*v*Math.min(1,(m-i)/200)};
  const tk=(at,f,v)=>{const o=osc(),b=bp();put(at,.42,t=>o(f*(1+1.1*ex(t,.02)))*ex(t,.12)+b(N(),f*7,1)*ex(t,.012)*.9,v)},hh=(at,v)=>{const b=bp();put(at,.05,t=>b(N(),4400,1.2)*ex(t,.012),v)},cl=(at,v)=>{const b=bp();put(at,.2,t=>b(N(),1500,1.4)*(ex(t,.05)+(t>.012?ex(t-.012,.04):0)),v)};
  const bs=(at,f,d,v)=>{const o=osc(),p=osc();put(at,d,t=>sat(1.8*(o(f)+.35*p(f*2)))*Math.min(1,t*200)*ex(t,d*.6),v)},pl=(at,f,v)=>{const o=osc(),p=osc();put(at,.3,t=>(o(f)+.4*p(f*2.01)*ex(t,.04))*ex(t,.08),v)};
  for(let b=0;b<4;b++){const z=b*16;[0,3,6,10].forEach(i=>tk(z+i,i?72:62,i?.55:.85));if(b===3)[12,13,14,15].forEach((i,k)=>tk(z+i,95+k*14,.5+k*.08));[4,12].forEach(i=>cl(z+i,.6));for(let i=0;i<16;i+=2)hh(z+i,i%4?.3:.16);
   const r=[41.2,41.2,49,36.7][b]*2;[0,3,6,8,11,14].forEach((i,k)=>bs(z+i,k===5?r*1.5:r,.2,.42));
   [[0,0],[3,3],[6,5],[8,3],[11,7],[14,5]].forEach(([i,k])=>{if(b%2||i<9)pl(z+i,329.6*Math.pow(2,k/12),.16)})}
  let m=.01;for(const v of s)m=Math.max(m,Math.abs(v));return s.map(v=>sat(v/m*1.5)*.8)}};
const wake=()=>{if(!S.snd)return;try{
 if(!ac){ac=new(window.AudioContext||webkitAudioContext)();out=ac.createDynamicsCompressor();out.threshold.value=-14;out.ratio.value=5;out.attack.value=.002;out.release.value=.14;out.connect(ac.destination);
  rev=ac.createConvolver();const n=SR*.9|0,b=ac.createBuffer(2,n,SR);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=N()*Math.pow(1-i/n,3.2)}rev.buffer=b;const w=ac.createGain();w.gain.value=.5;rev.connect(w).connect(out)}
 ac.resume();if(!bank){bank=true;let L=Object.keys(MAKE);const go=()=>{const k=L.shift();if(!k)return;const s=MAKE[k](),b=ac.createBuffer(1,s.length,SR);b.getChannelData(0).set(s);SFX[k]=b;setTimeout(go,0)};go()}}catch(e){}};
/* v volume, r pitch, x place on the wall (0 to 1), w room echo */
function sfx(k,v=.5,r=1,x=.5,w=0){if(!ac||!S.snd||state!=='fight'||!SFX[k])return;const s=ac.createBufferSource(),a=ac.createGain();s.buffer=SFX[k];s.playbackRate.value=r*(.95+Math.random()*.1);a.gain.value=v;let n=s.connect(a);if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=Math.max(-.7,Math.min(.7,(x-.5)*1.4));n=n.connect(p)}n.connect(out);if(w){const e=ac.createGain();e.gain.value=w;n.connect(e).connect(rev)}s.start()}
function music(){const on=S.snd&&state==='fight'&&ac&&SFX.music;if(on&&!mus){const s=ac.createBufferSource(),a=ac.createGain();s.buffer=SFX.music;s.loop=true;a.gain.value=0;s.connect(a).connect(out);s.start();mus={s,a}}
 if(!on&&mus){const m=mus;mus=null;m.a.gain.setTargetAtTime(0,ac.currentTime,.08);m.s.stop(ac.currentTime+.5)}if(mus)mus.a.gain.setTargetAtTime(phase==='fight'?.26:phase==='over'?.07:.16,ac.currentTime,.15)}
