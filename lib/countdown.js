/* TEMVÉRA launch page: intro, countdown, 3D gold monogram, gold silk and sparkle.
   Plain browser code, started once by components/Countdown.tsx. */
/* Weak network or low-memory phone: skip the 3D engine (THREE is null) and show the flat gold
   icon and the still silk photo instead. Decided in components/Countdown.tsx. */
export function isLite() {
  try {
    const c = navigator.connection || {};
    if (c.saveData) return true;
    if (/^(slow-2g|2g|3g)$/.test(c.effectiveType || "")) return true;
    if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
  } catch (e) {}
  return false;
}
export function initCountdown(THREE) {
if (window.__tvStarted) return; window.__tvStarted = true;
const lite = !THREE;
if (lite) document.documentElement.classList.add('lite');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=id=>document.getElementById(id);

/* ---- countdown: 12 noon 9 Jan 2027, Lagos time (UTC+1) ---- */
const LAUNCH=Date.parse(document.getElementById('countdown').dataset.launch);
const units=[['Days',3],['Hours',2],['Minutes',2],['Seconds',2]];
$('clock').innerHTML=units.map(([l,n],u)=>`<div class="unit"><span class="num" aria-hidden="true">${Array.from({length:n},(_,k)=>`<span class="dg"><span class="col" data-u="${u}" data-k="${k}">${[...'0123456789'].map(c=>`<i>${c}</i>`).join('')}</span></span>`).join('')}</span><span class="lbl">${l}</span></div>`).join('');
const cols=[...document.querySelectorAll('.col')];
const daysCols=cols.filter(c=>c.dataset.u==='0');
daysCols[0].parentElement.style.display='none';
function parts(){let t=Math.max(0,LAUNCH-Date.now());const d=Math.floor(t/864e5);t-=d*864e5;const h=Math.floor(t/36e5);t-=h*36e5;const m=Math.floor(t/6e4);t-=m*6e4;return[d,h,m,Math.floor(t/1e3)];}
let live=false;
function tick(){
 if(!live)return;
 const p=parts(),days=String(p[0]).padStart(3,'0');
 daysCols[0].parentElement.style.display=p[0]>=100?'':'none';
 cols.forEach(c=>{const u=+c.dataset.u,k=+c.dataset.k;const s=u===0?days:String(p[u]).padStart(2,'0');c.style.transform=`translateY(${-(+s[k])*10}%)`;});
 $('clock').setAttribute('aria-label',`${p[0]} days, ${p[1]} hours, ${p[2]} minutes until launch`);
 if(LAUNCH-Date.now()<=0){$('cdLine').textContent='The doors are open.';
  /* at launch, go into the store; on 9 January its home page plays the premiere first */
  if(!window.__tvGo){window.__tvGo=1;setTimeout(()=>location.assign('/shoppreview/index.html'),2500);}}
}
setInterval(tick,1000);
const root=document.documentElement;
let seen=false;try{seen=sessionStorage.getItem('tv-intro')==='1'}catch(e){}
let introAt=0,introLen=0,burstAt=0;
function startIntro(){
 root.classList.remove('go','quick','still');void root.offsetWidth;
 if(reduce){root.classList.add('still');$('skip').hidden=true;live=true;tick();introLen=0;return;}
 root.classList.add('go');$('skip').hidden=false;live=false;
 cols.forEach(c=>c.style.transform='translateY(0)');
 clearTimeout(startIntro.t1);clearTimeout(startIntro.t2);
 introAt=performance.now()+2500;introLen=2400;burstAt=performance.now()+3300;
 startIntro.t1=setTimeout(()=>{live=true;tick();},3800);
 startIntro.t2=setTimeout(()=>{$('skip').hidden=true;},3300);
 try{sessionStorage.setItem('tv-intro','1')}catch(e){}
}
function quick(){root.classList.add('go','quick');$('skip').hidden=true;clearTimeout(startIntro.t1);introLen=0;burstAt=performance.now()+150;setTimeout(()=>{live=true;tick();},200);}
$('skip').addEventListener('click',quick);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('skip').hidden)quick();});
$('replay').addEventListener('click',()=>{scrollTo(0,0);startIntro();});
function chFrame(){}

/* ---- the 3D gold block ---- */
const st=$('stage3d');let gl=null,glRun=false,px=0,py=0,spx=0,spy=0;
/* swipe or drag the icon to spin it; it keeps turning on its own afterwards */
/* The icon turns exactly as far as the finger moves (a drag across the stage = half a turn),
   only sideways, and while held the automatic swing pauses so nothing fights the hand.
   On release it keeps the fling speed, slows down, then eases back into its own swing. */
const drag={on:false,id:null,off:0,v:0,x:0,t:0,rel:-1e9};
st.addEventListener('pointerdown',e=>{if(drag.on||e.button>0)return;drag.on=true;drag.id=e.pointerId;drag.x=e.clientX;drag.t=performance.now();drag.v=0;try{st.setPointerCapture(e.pointerId);}catch(_){}st.classList.add('grab');e.preventDefault();});
st.addEventListener('pointermove',e=>{if(!drag.on||e.pointerId!==drag.id)return;const now=performance.now(),dx=e.clientX-drag.x,dt=Math.max(1,now-drag.t);
 const a=dx*Math.PI/Math.max(200,st.clientWidth);drag.off+=a;
 drag.v=drag.v*.6+(a/dt*16.7)*.4;drag.x=e.clientX;drag.t=now;if(reduce&&gl)gl.frame();});
const endDrag=e=>{if(!drag.on||(e&&e.pointerId!==drag.id))return;drag.on=false;
 if(performance.now()-drag.t>90)drag.v=0;drag.v=Math.max(-.25,Math.min(.25,drag.v));drag.rel=performance.now();st.classList.remove('grab');
 if(reduce&&gl){drag.v=0;gl.frame();}};
st.addEventListener('pointerup',endDrag);st.addEventListener('pointercancel',endDrag);st.addEventListener('lostpointercapture',endDrag);
function buildGL(shapes){
 const T=THREE;
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.domElement.addEventListener('webglcontextlost',ev=>{ev.preventDefault();glRun=false;st.classList.add('nogl');},false);
 renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 st.appendChild(renderer.domElement);
 const scene=new T.Scene();
 const cam=new T.PerspectiveCamera(30,1,.1,50);cam.position.set(0,0,5.6);
 /* studio light: a painted panorama with soft boxes, used for reflections */
 const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
 const bg=g.createLinearGradient(0,0,0,512);bg.addColorStop(0,'#fbf8f1');bg.addColorStop(.5,'#b9b3a8');bg.addColorStop(1,'#3a342c');g.fillStyle=bg;g.fillRect(0,0,1024,512);
 const box=(x,y,w,h,col)=>{const r=g.createRadialGradient(x+w/2,y+h/2,0,x+w/2,y+h/2,Math.max(w,h)/1.4);r.addColorStop(0,col);r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(x-w*.3,y-h*.3,w*1.6,h*1.6);};
 box(420,120,190,110,'#ffffff');box(80,160,120,200,'#fff3d6');box(780,150,130,220,'#ffffff');box(600,40,260,60,'#fffbee');box(250,330,200,70,'#d9c08a');
 const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(tex).texture;tex.dispose();
 const key=new T.DirectionalLight(0xfff1d0,1.2);key.position.set(2,3,4);scene.add(key);
 const rim=new T.DirectionalLight(0xffffff,.8);rim.position.set(-3,1,-2);scene.add(rim);
 /* geometry from the traced monogram */
 const v=p=>new T.Vector2(p[0],p[1]);
 const sh=shapes.map(s=>{const S=new T.Shape(s.o.map(v));S.holes=s.h.map(h=>new T.Path(h.map(v)));return S;});
 const geo=new T.ExtrudeGeometry(sh,{depth:.42,bevelEnabled:true,bevelThickness:.04,bevelSize:.012,bevelSegments:3,curveSegments:4});
 geo.center();geo.computeVertexNormals();
 const face=new T.MeshPhysicalMaterial({color:0xe6bd62,metalness:1,roughness:.2,clearcoat:.4,clearcoatRoughness:.2,envMapIntensity:1.35});
 const side=new T.MeshPhysicalMaterial({color:0xb4873a,metalness:1,roughness:.32,envMapIntensity:1.1});
 const mesh=new T.Mesh(geo,[face,side]);
 const pivot=new T.Group();pivot.add(mesh);scene.add(pivot);
 window.__tv={get ry(){return pivot.rotation.y;}}; // read-only, used by automated tests
 function size(){const w=st.clientWidth,h=st.clientHeight;renderer.setSize(w,h,false);cam.aspect=w/h;const fit=2.55;cam.position.z=Math.max(fit/(2*Math.tan(15*Math.PI/180)),fit*0.94/(2*Math.tan(15*Math.PI/180)*cam.aspect))*1.05;cam.updateProjectionMatrix();if(lastNow)render(lastNow,true);}
 let lastNow=0,clk=0,prev=0;
 size();new ResizeObserver(size).observe(st);
 const ease=x=>1-Math.pow(1-x,3);
 function render(now,once){
  const dt=prev?Math.min(.05,(now-prev)/1000):0;prev=now;lastNow=now;
  /* automatic swing clock: stops while held, ramps back up over 1.2s after release */
  const resume=Math.min(1,Math.max(0,(now-drag.rel)/1200));
  if(!drag.on)clk+=dt*(resume*resume*(3-2*resume));
  const T2=clk+2.2;
  let k=1;
  if(introLen){k=Math.min(1,Math.max(0,(now-introAt)/introLen));}
  const e=ease(k);
  if(!drag.on){spx+=(px-spx)*.05;spy+=(py-spy)*.05;}
  /* slow circular swing: always turning forward, lingering when it faces you */
  const ang=reduce?.35:T2*.55+Math.sin(T2*.55)*.55;
  if(!drag.on&&!once){const f=dt*60;drag.off+=drag.v*f;drag.v*=Math.pow(.94,f);if(Math.abs(drag.v)<1e-4)drag.v=0;}
  pivot.rotation.y=ang-(1-e)*Math.PI*3+spx*.35+drag.off;
  pivot.rotation.x=(reduce?.05:.06+Math.sin(T2*1.1)*.05)+spy*.2;
  pivot.rotation.z=reduce?0:Math.sin(T2*1.1+.6)*.05;
  pivot.position.y=reduce?0:Math.sin(T2*1.1)*.06;
  pivot.position.z=-(1-e)*6;
  const s=.55+.45*e;pivot.scale.setScalar(s);
  const face2=Math.abs(Math.cos(pivot.rotation.y));
  $('shadow').style.transform=`scale(${(.45+.55*face2)*e},${.8+.2*e}) translateY(${(pivot.position.y*-20).toFixed(1)}px)`;
  $('shadow').style.opacity=(.5+.5*face2)*e;
  renderer.render(scene,cam);
  if(!once&&glRun&&!reduce)requestAnimationFrame(render);
 }
 gl={start(){if(!glRun){glRun=true;requestAnimationFrame(render);}},stop(){glRun=false;},frame(){requestAnimationFrame(render);}};
}
function glOn(on){if(!gl)return;on?gl.start():gl.stop();if(reduce&&on)requestAnimationFrame(t=>{glRun=false;gl.start();});}
(function initGL(){
 if(lite||!THREE){st.classList.add('nogl');return;}
 const ok=(()=>{try{const c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl')));}catch(e){return false;}})();
 if(!ok||!THREE){st.classList.add('nogl');return;}
 fetch('/assets/icon-shape.json').then(r=>r.json()).then(sh=>{buildGL(sh);if(true&&!document.hidden)glOn(true);}).catch(()=>st.classList.add('nogl'));
})();
if(matchMedia('(pointer:fine)').matches)addEventListener('pointermove',e=>{px=(e.clientX/innerWidth-.5)*2;py=(e.clientY/innerHeight-.5)*2;},{passive:true});


/* products drifting on the silk (stand-ins until the real cut-out photos arrive) */
{const items=[
 ['frag',4,8,15,-8],['jewel',80,6,12,10],['bag',88,58,17,6],['skin',2,62,16,-6],['wear',70,72,15,4],['life',22,78,12,-10],
 ['frag',58,2,9,12,1],['jewel',14,36,9,-14,1],['skin',90,32,9,8,1],['bag',40,84,10,-4,1],['life',62,40,10,10,1],['wear',30,6,11,-6,1]];
 const small=innerWidth<700;
 $('float').innerHTML=items.filter((x,i)=>!small||i<8).map(([id,x,y,w,r,far],i)=>`<div class="fl${far?' far':''}" style="left:${x}%;top:${y}%;--w:${small?w*1.9:w}vmin;--r:${r}deg;--d:${7+i%5*1.7}s;--o:-${i*1.3}s;--mx:${i%2?14:-12}px;--my:${i%3?-18:16}px"><svg viewBox="60 80 280 290"><use href="#o-${id}" width="400" height="400"/></svg></div>`).join('');}

/* gold silk background (shader) */
const silkC=$('silk');let silk=null;
(function(){
 const T=THREE;if(!T||lite)return;
 let r;try{r=new T.WebGLRenderer({canvas:silkC,antialias:false,alpha:true,powerPreference:'low-power'});}catch(e){return;}
 silkC.addEventListener('webglcontextlost',ev=>{ev.preventDefault();run=false;silkC.style.visibility='hidden';},false);
 let silkDpr=Math.min(innerWidth<700?1:1.25,devicePixelRatio||1);r.setPixelRatio(silkDpr);
 const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={t:{value:0},res:{value:new T.Vector2(1,1)}};
 const m=new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
precision highp float;varying vec2 v;uniform float t;uniform vec2 res;
float h(vec2 p){
 vec2 q=p+vec2(.35*sin(p.y*1.1+t*.11),.25*sin(p.x*.9-t*.09));
 float a=.55*sin(q.x*2.2+q.y*1.15+t*.22+1.4*sin(q.y*.8+t*.07));
 a+=.32*sin(q.x*3.6-q.y*.7+t*.17);
 a+=.16*sin(q.x*6.3+q.y*2.6-t*.27);
 a+=.07*sin(q.x*11.+q.y*4.-t*.35);
 return a;}
void main(){
 vec2 p=(v-.5)*vec2(res.x/res.y,1.)*2.4;
 float e=.004;float c=h(p);
 vec3 n=normalize(vec3(-(h(p+vec2(e,0.))-c)/e*.24,-(h(p+vec2(0.,e))-c)/e*.24,1.));
 vec3 L=normalize(vec3(-.5,.6,.65));vec3 V=vec3(0.,0.,1.);vec3 H=normalize(L+V);
 float d=clamp(dot(n,L),0.,1.);
 float s=pow(clamp(dot(n,H),0.,1.),48.);float s2=pow(clamp(dot(n,H),0.,1.),9.);
 vec3 deep=vec3(.24,.15,.05),mid=vec3(.70,.50,.22),hi=vec3(1.,.90,.64);
 vec3 col=mix(deep,mid,smoothstep(.15,.95,d));
 col+=hi*(s*.95+s2*.22);
 col*=.82+.18*smoothstep(-1.,1.,c);
 float vg=smoothstep(1.25,.35,length(v-.5));col*=.62+.38*vg;
 gl_FragColor=vec4(pow(col,vec3(.95)),1.);}`});
 sc.add(new T.Mesh(new T.PlaneGeometry(2,2),m));
 let sw=0,sh=0;
 function sz(){const w=innerWidth,h=innerHeight;if(w===sw&&Math.abs(h-sh)<sh*.15)return;sw=w;sh=h;r.setSize(w,h,false);u.res.value.set(w,h);draw(performance.now());}
 const t0=performance.now();let run=false,last=0,step=33;
 function draw(now){u.t.value=reduce?8:(now-t0)/1000+8;r.render(sc,cam);}
 function f(now){if(!run)return;if(now-last>=step){last=now;draw(now);}requestAnimationFrame(f);}
 sz();addEventListener('resize',sz);
 silk={on(x){if(x&&!run&&!reduce){run=true;requestAnimationFrame(f);}if(!x)run=false;if(reduce&&x)draw(performance.now());},
  slower(){step=66;silkDpr=Math.max(.6,silkDpr*.7);r.setPixelRatio(silkDpr);sw=0;sz();},
  stop(){run=false;draw(performance.now());}};
})();

/* celebration sparkle: glitter, glints, falling leaf and a burst when the card lands */
const cv=$('dust'),cx2=cv.getContext('2d');let G=[],F=[],dpr=1,dustRun=false;
function rnd(a,b){return a+Math.random()*(b-a);}
/* frame-time watch: if a device can't keep up, quietly lighten the effects (never mid-intro) */
const fx={q:lite?.5:1,n:0,sum:0,lvl:0,lastT:0};
function watch(t){if(!fx.lastT){fx.lastT=t;return;}const d=t-fx.lastT;fx.lastT=t;
 if(root.classList.contains('go')&&performance.now()<introAt+introLen+800)return;
 fx.sum+=Math.min(d,200);fx.n++;if(fx.n<90)return;const avg=fx.sum/fx.n;fx.n=0;fx.sum=0;
 if(avg>30&&fx.lvl<2){fx.lvl++;if(fx.lvl===1){silk&&silk.slower();fx.q*=.5;G.length=Math.round(G.length*.5);F=F.filter(f=>f.burst||Math.random()<.5);}else{silk&&silk.stop();}}}
function sizeDust(){
 dpr=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;
 const small=innerWidth<700,n=Math.round((small?120:240)*fx.q);
 G=Array.from({length:n},()=>({x:rnd(0,innerWidth),y:rnd(0,innerHeight),z:rnd(.3,1.2),ph:rnd(0,6.28),sp:rnd(.1,.5),star:Math.random()<.12}));
 F=Array.from({length:Math.round((small?22:44)*fx.q)},()=>flake(rnd(0,innerWidth),rnd(-innerHeight,innerHeight),0,rnd(.3,.9),false));
}
function flake(x,y,vx,vy,burst){return{x,y,vx,vy,w:rnd(4,9),h:rnd(2.5,5),a:rnd(0,6.28),va:rnd(-.08,.08),fl:rnd(0,6.28),vf:rnd(.05,.16),burst,life:1};}
function burst(){const r=$('card').getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height*.42,n=Math.round((innerWidth<700?90:170)*fx.q);
 for(let i=0;i<n;i++){const a=rnd(-Math.PI,0),v=rnd(4,13);F.push(flake(cx+rnd(-40,40),cy,Math.cos(a)*v*1.2,Math.sin(a)*v,true));}}
function star(x,y,s,a){cx2.globalAlpha=a;cx2.beginPath();cx2.moveTo(x-s,y);cx2.quadraticCurveTo(x,y,x,y-s);cx2.quadraticCurveTo(x,y,x+s,y);cx2.quadraticCurveTo(x,y,x,y+s);cx2.quadraticCurveTo(x,y,x-s,y);cx2.fill();}
function dust(t){
 if(!dustRun)return;
 watch(t);
 if(burstAt&&t>=burstAt){burstAt=0;burst();}
 cx2.setTransform(dpr,0,0,dpr,0,0);cx2.clearRect(0,0,innerWidth,innerHeight);
 for(const q of G){q.y-=q.sp*q.z;q.x+=Math.sin(t/2400+q.ph)*.22*q.z;if(q.y<-8){q.y=innerHeight+8;q.x=rnd(0,innerWidth);}
  const tw=Math.abs(Math.sin(t/(q.star?700:1400)+q.ph));
  cx2.fillStyle=q.z>.95?'#fff1c8':'#d9ad55';
  if(q.star)star(q.x,q.y,2+q.z*4.5*tw,.35+.6*tw);
  else{cx2.globalAlpha=Math.min(1,(.25+.55*tw)*q.z);cx2.beginPath();cx2.arc(q.x,q.y,.5+q.z*1.4,0,6.283);cx2.fill();}}
 for(let i=F.length-1;i>=0;i--){const f=F[i];
  if(f.burst){f.vy+=.18;f.vx*=.985;f.vy*=.985;if(f.vy>1.4)f.vy=1.4;}
  f.x+=f.vx+Math.sin(f.fl)*.6;f.y+=f.vy;f.a+=f.va;f.fl+=f.vf;
  if(f.y>innerHeight+20){if(f.burst){F.splice(i,1);continue;}f.y=-20;f.x=rnd(0,innerWidth);}
  const k=Math.cos(f.fl);cx2.save();cx2.translate(f.x,f.y);cx2.rotate(f.a);
  cx2.globalAlpha=.9;cx2.fillStyle=k>0?`rgb(${200+55*k|0},${160+60*k|0},${80+60*k|0})`:'#9a7433';
  cx2.fillRect(-f.w/2,-f.h*Math.abs(k)/2,f.w,Math.max(.6,f.h*Math.abs(k)));cx2.restore();}
 cx2.globalAlpha=1;
 requestAnimationFrame(dust);
}
function dustOn(on){
 const cdOn=true;
 if(silk)silk.on(on||(reduce&&cdOn));
 glOn(on||(reduce&&cdOn));
 if(reduce)on=false;
 if(on&&!dustRun){dustRun=true;requestAnimationFrame(dust);}
 if(!on){dustRun=false;cx2.clearRect(0,0,cv.width,cv.height);}
}
sizeDust();
addEventListener('visibilitychange',()=>dustOn(!document.hidden&&true));
let cdLastW=innerWidth;addEventListener('resize',()=>{if(innerWidth!==cdLastW){cdLastW=innerWidth;sizeDust();}});
/* gentle parallax of the card toward the pointer */
if(!reduce&&matchMedia('(pointer:fine)').matches){let cxp=0,cyp=0,tx=0,ty=0,on=false;
 addEventListener('pointermove',e=>{tx=(e.clientX/innerWidth-.5);ty=(e.clientY/innerHeight-.5);if(!on){on=true;requestAnimationFrame(function m(){cxp+=(tx-cxp)*.06;cyp+=(ty-cyp)*.06;if(!drag.on&&(!root.classList.contains('go')||performance.now()>introAt+introLen))$('card').style.translate=`${(cxp*-10).toFixed(2)}px ${(cyp*-8).toFixed(2)}px`;if(Math.abs(tx-cxp)>.0005||Math.abs(ty-cyp)>.0005)requestAnimationFrame(m);else on=false;});}},{passive:true});}


/* start */
if (seen) { root.classList.add('go'); quick(); } else { startIntro(); }
dustOn(!document.hidden);
}
