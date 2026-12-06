// The original RALLY character rig, scoped to the menu and its tennis court.
import * as THREE from './vendor/three.module.min.js';
if(!window.Rally) await new Promise(resolve=>document.addEventListener('rallyready',resolve,{once:true}));
const api=window.Rally;
  // ---------------------------------------------------------------- kit numbers (metres)
  const G = { BODY_BOTTOM: 0.27, BODY_H: 0.46, HEAD_UP: 0.31, HAND_R: 0.072, HIP_X: 0.068, LEG: 0.27 };
  const EYE_Y = G.BODY_BOTTOM + G.BODY_H + G.HEAD_UP;      // 1.04
  const TOP_Y = EYE_Y + 0.382;                              // top of the hair
  const FACE_F = 0.27, FACE_ZC = -0.05;
  const EXPR = { neutral: 0, happy: 1, focused: 2, annoyed: 3, cheer: 4, tired: 5, sad: 6 };
  const LOOK = {
    bob: { shirt: 0x1479d1, legs: 0xe9e9ec, skin: 0xffe6cf, hair: 0x2a1607, style: 'male_default', racket: 0x2a6fe0, lefty: false },
    alice: { shirt: 0xf2421f, legs: 0x2c3550, skin: 0xffe6cf, hair: 0x2b170a, style: 'female_bob', racket: 0xf4f6f8, lefty: true, coach: true },
  };


const $=s=>document.querySelector(s);
const compact=()=>innerWidth<=760;
const menu=$('.menu'),arena=$('.arena'),layer=$('.cast'),grid=$('.channels');
const court=$('#court'),start=$('#lets'),returnBall=$('#return-ball'),cue=$('#cue'),counter=$('#streak');
const matchup=$('#matchup'),clock=$('#countdown'),speed=$('#speed');
const zoneStart=.77, acceleration=1.17, baseFlight=1.55;
const orb={x:0,y:0,el:$('.tennis')};
const pointer={x:-1,y:-1};
function make(name){
  return {name,x:0,tx:0,home:0,yaw:0,tyaw:0,walkT:0,speed:0,hit:$('.mii-hit.'+name),
    tag:$('.tag.'+name),bubble:$('.bubble.'+name),expr:'neutral',blinkAt:2+Math.random()*2,
    blinkUntil:0,swing:-1,actT:0,sayUntil:0,pokes:0,lastPoke:-30};
}
const B=make('bob'),A=make('alice'),partner=m=>m===A?B:A;
let W=1,H=1,S=90,GROUND=36,rig=null,now=0,last=0,frameId=0,idle=0,check=5,dozing=false;
let rally=null, opening=api.intro, hits=0, best=Number(api.storage('rally-best'))||0;
let challenge=false,exchange=null,nextExchange=11;
let bounds=null,gameTimer=0,slash=0,previousX=0,lastSwipe=0,sleepAt=0;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function position(m){
  const x=m.x,foot=H-GROUND,high=TOP_Y*S;
  m.tag.style.transform='translate('+x+'px,'+(foot+6)+'px)';
  // Keep the bubble's anchor independent of its animated scale and rotation.
  m.bubble.style.left=clamp(x,Math.min(83,.13*W),W-Math.min(83,.13*W))+'px';
  m.bubble.style.top=(foot-high-10)+'px';
  const dx=rig ? S*.39 : Math.min(36,S*.41);
  m.hit.style.transform='translate('+(x-dx)+'px,'+(foot-(rig?high:2*dx))+'px)';
  m.hit.style.width=2*dx+'px';m.hit.style.height=(rig?high:2*dx)+'px';
}
function layout(){
  const a=arena.getBoundingClientRect(),r=$('.field').getBoundingClientRect();
  W=a.width;H=a.height;
  menu.style.setProperty('--board-width',grid.offsetWidth+'px');
  const gutter=(W-grid.offsetWidth)*.5;
  const narrow=compact(),tiny=innerWidth<=555;
  const tall=narrow?(tiny?Math.min(87,W*.216):85):clamp(Math.min(gutter*.82,H*.425),82,195);
  S=tall/TOP_Y;
  GROUND=narrow?30:clamp(H*.132,42,78);
  if(rally?.game){
    bounds={left:r.left-a.left,right:r.right-a.left,center:r.top-a.top+r.height*.49,lift:r.height*.28};
    GROUND=narrow?32:clamp(H-bounds.center-.46*S,39,H*.46);
    B.home=narrow?W*.185:Math.max(.72*S,bounds.left-.25*S);
  }else{
    B.home=narrow?(tiny?W*.135:W*.225):Math.max(.79*S,gutter*.6);
  }
  A.home=W-B.home;
  for(const m of [B,A]){m.x=m.tx=m.home;position(m);}
  rig?.resize();requestFrame();
}
function act(m,type,dur,face='happy'){
  m.expr=face;m.exprUntil=now+dur+.14;m.act=type;m.actT=0;m.actDur=dur;
  if(type!=='check')m.notes=false;
  requestFrame();
}
function say(m,words,time=1.5){
  m.bubble.textContent=words;m.bubble.classList.add('on');m.sayUntil=now+time;
  if(api.paused)setTimeout(()=>m.bubble.classList.remove('on'),time*1000);
}
function hide(m){m.bubble.classList.remove('on');m.sayUntil=0;}
function attention(){
  idle=now;nextExchange=now+11;
  if(dozing){dozing=false;B.expr='neutral';}
}
function exchangeBall(rounds){
  if(api.paused||rally||challenge)return;
  B.keepup=false;exchange={rounds,start:now,index:-1};
}
function pass(){
  const p=(now-exchange.start)/.8, n=Math.floor(p), u=p-n;
  if(n>=exchange.rounds){
    exchange=null;orb.el.hidden=true;nextExchange=now+18;B.swing=.06;
    return;
  }
  const from=n%2?B:A,to=partner(from);
  if(exchange.index!==n){exchange.index=n;from.swing=.05;api.fx('hit',n%2+1);}
  moveBall(from.x+(to.x-from.x)*u,H-GROUND-S*.63-H*.29*4*u*(1-u));
}
function cancelChallenge(){
  clearTimeout(gameTimer);challenge=false;matchup.hidden=true;
  menu.classList.remove('challenged','versus');
  if(!rally?.game)grid.inert=false;
  for(const m of [A,B]){hide(m);m.pokes=0;}
  api.refresh();
}
function frameCourt(){
  if(menu.offsetHeight<=innerHeight+1)menu.scrollIntoView({block:'start',behavior:'instant'});
  else arena.scrollIntoView({block:'center',behavior:'instant'});
}
function introduceMatch(){
  challenge=true;B.keepup=false;orb.el.hidden=true;hide(A);B.tx=B.home;
  menu.classList.add('challenged');grid.inert=true;
  act(B,'tilt',1.1,'annoyed');act(A,'tilt',.95,'focused');
  say(B,'Fine. You do it.',1.4);api.fx('challenge');api.refresh();
  frameCourt();
  gameTimer=setTimeout(()=>{
    if(!challenge||!api.visible){cancelChallenge();return;}
    hide(B);menu.classList.add('versus');matchup.hidden=false;frameCourt();
    B.swing=.08;act(A,'cheer',.92,'cheer');api.fx('versus');
    gameTimer=setTimeout(()=>{
      if(!challenge||!api.visible){cancelChallenge();return;}
      begin();
    },1450);
  },1100);
}
function poke(m){
  if(rally?.game||challenge)return;
  const sleeping=dozing, stamp=performance.now();
  attention();hide(m);exchange=null;orb.el.hidden=true;
  m.pokes=stamp-(m.pokeAt??-3000)<2600?m.pokes+1:1;m.lastPoke=now;m.pokeAt=stamp;
  if(m===A){
    if(m.pokes===1){act(A,'tilt',.9,'focused');api.fx('poke');}
    else if(m.pokes===2){A.notes=true;act(A,'check',1.45,'focused');api.fx('write');say(A,'Noted.');}
    else if(m.pokes===3){act(A,'wave',.8,'focused');api.fx('whistle');act(B,'flinch',.6,'cheer');say(A,'Ready, Bob?');}
    else {m.pokes=0;exchangeBall(2);if(api.paused)say(A,'Your serve!');}
  }else if(m.pokes===5){
    introduceMatch();
  }else if(sleeping){
    act(B,'cheer',1.15,'cheer');B.dropUntil=now+1.1;api.fx('cheer');say(B,'I’m awake!');
  }else{
    api.fx('poke',m.pokes);act(B,m.pokes===2?'tilt':'flinch',.56,m.pokes<3?'focused':'annoyed');
    if(m.pokes===2)say(B,'Hey!');
    if(m.pokes===3){A.notes=true;act(A,'check',1.6,'focused');api.fx('write');say(A,'New perturbation.',1.85);}
    if(m.pokes===4){
      B.exprUntil=now+2.4;say(B,'Seriously?');
      if(!api.paused){B.tx=B.home+Math.min(.22*S,B.home*.2);B.homeAt=now+.85;}
    }
  }
  if(api.paused){if(!m.sayUntil&&!challenge)say(m,m===A?'Noted.':'Hey!');m.act=null;requestFrame();}
}
for(const m of [B,A]){
  m.hit.addEventListener('click',()=>poke(m));
  m.hit.addEventListener('pointerenter',e=>{
    if(api.paused||rally||challenge||dozing||e.pointerType==='touch'||now-m.lastPoke<.8)return;
    act(m,'tilt',.65,m===B?'happy':'focused');
  });
  m.tag.addEventListener('pointerenter',()=>{if(!api.paused&&!rally&&!challenge)act(m,'wave',1.05);});
}
for(const tile of grid.querySelectorAll('.ch')){
  tile.addEventListener('pointerenter',e=>{
    if(e.pointerType==='touch'||api.paused||rally||challenge||opening||exchange||dozing||now-B.lastPoke<1.5)return;
    if(tile.hash==='#robustness'){A.swing=.06;act(A,'tilt',.75,'focused');act(B,'flinch',.57,'focused');}
    if(tile.hash==='#generalization'){act(A,'wave',1.06);act(B,'wave',1.1);}
    if(tile.hash==='#rally-bob')act(B,'cheer',1.1,'cheer');
    if(tile.hash==='#method'){A.notes=true;act(A,'check',1.2,'focused');}
  });
}
$('.round.l').addEventListener('pointerenter',()=>{if(!api.paused&&!rally&&!challenge)act(A,'check',1.55);});
menu.addEventListener('pointermove',e=>{
  if(api.paused||rally||challenge||e.pointerType==='touch')return;
  const rect=arena.getBoundingClientRect();
  pointer.x=e.clientX-rect.left;pointer.y=e.clientY-rect.top;
  if(!dozing)idle=now;
  if(Math.abs(pointer.x-B.x)<S*.74&&Math.abs(pointer.y-(H-GROUND-S*EYE_Y))<S*.64){
    if(Math.abs(pointer.x-previousX)>S*.27){
      slash=now-lastSwipe<.32?slash+1:1;previousX=pointer.x;lastSwipe=now;
      if(slash>=6&&!(B.wobble>now)){B.wobble=now+1.8;B.expr='tired';B.exprUntil=B.wobble;api.fx('dizzy');slash=0;}
    }
  }
},{passive:true});
menu.addEventListener('pointerleave',()=>{pointer.x=-1;});
function moveBall(x,y){
  orb.x=x;orb.y=y;orb.el.hidden=false;
  orb.el.style.transform='translate('+x+'px,'+y+'px)';
}
function resetPlayers(){
  B.keepup=false;orb.el.hidden=true;
  for(const m of [B,A]){m.swing=-1;hide(m);m.act=null;m.expr='neutral';m.pokes=0;m.homeAt=0;m.wobble=0;m.dropUntil=0;}
  attention();
}
function quit(focus=false){
  if(challenge)cancelChallenge();
  exchange=null;
  if(!rally?.game)return;
  rally=null;api.music(false);resetPlayers();
  court.hidden=true;court.classList.remove('ready-shot','spent','missed','replay');
  clock.hidden=true;menu.classList.remove('playing');grid.inert=false;
  start.hidden=true;B.tag.querySelector('span').textContent='Bob';
  for(const m of [B,A]){m.tag.inert=false;m.hit.inert=false;}
  layout();api.refresh();
  if(focus){
    B.hit.focus({preventScroll:true});
    menu.scrollIntoView({block:'start',behavior:'instant'});
  }
}
function ready(){
  hits=0;counter.textContent='0';speed.textContent='1.0×';
  hide(B);hide(A);
  Object.assign(rally,{phase:'ready',time:0,count:0,swung:false,from:A});
  court.classList.remove('ready-shot','spent','missed','replay');
  returnBall.setAttribute('aria-label','Return the ball in the blue zone');
  cue.textContent='Tap or press Space in blue. One swing per ball.';
  api.music(true);last=0;requestFrame();
}
function begin(){
  clearTimeout(gameTimer);
  challenge=false;exchange=null;opening=false;resetPlayers();matchup.hidden=true;
  menu.classList.remove('challenged','versus');
  rally={game:true};menu.classList.add('playing');grid.inert=true;
  B.tag.querySelector('span').textContent='You';
  for(const m of [B,A]){m.tag.inert=true;m.hit.inert=true;}
  court.hidden=false;$('#best').textContent='Best '+best;start.hidden=false;
  ready();layout();returnBall.focus({preventScroll:true});
  frameCourt();
  api.refresh();
}
function serve(from){
  const multiplier=acceleration**hits,flight=baseFlight/multiplier;
  speed.textContent=multiplier.toFixed(1)+'×';
  Object.assign(rally,{phase:'play',from,time:0,dur:from===A?flight:flight*.65,swung:false});
  from.swing=.07;court.classList.remove('ready-shot','spent');
  api.fx('hit',from===A?1:2);
}
function missed(){
  const early=rally.swung;
  rally.phase='lost';rally.time=0;
  orb.el.hidden=true;court.classList.remove('ready-shot','spent');court.classList.add('missed');
  A.notes=true;act(A,'check',1.4,'focused');act(B,'tilt',1.15,'happy');api.fx('miss');
  say(B,hits>7?'Okay, nice!':'See?',1.75);say(A,'Noted.',1.6);
  cue.textContent=early?'Too early!':'Too late!';
  returnBall.setAttribute('aria-label','Serve again');api.music(false);
}
function hit(){
  if(!rally?.game)return;
  if(rally.phase==='lost'){
    if(rally.time>=.65)ready();
    return;
  }
  // One attempt consumes this incoming ball. Ignore every other input until
  // Alice serves again, even if the player mixes touch, clicks and keys.
  if(rally.phase!=='play'||rally.from!==A||rally.swung)return;
  rally.swung=true;
  if(rally.time/rally.dur<zoneStart){
    B.swing=.08;B.expr='annoyed';B.exprUntil=now+.65;
    api.fx('swing');court.classList.add('spent');cue.textContent='Too early!';
    return;
  }
  hits++;counter.textContent=hits;
  if(hits>best){best=hits;$('#best').textContent='Best '+best;api.storage('rally-best',best);}
  if(hits%5===0){api.fx('cheer');act(B,'cheer',.72,'cheer');}
  cue.textContent=hits%5===0?'Great rally!':'Nice return!';
  serve(B);
}
start.addEventListener('click',()=>quit(true));
returnBall.addEventListener('click',hit);
document.addEventListener('keydown',ev=>{
  if(challenge&&ev.key==='Escape'){ev.preventDefault();cancelChallenge();return;}
  if(!rally?.game)return;
  if(ev.key==='Escape'){ev.preventDefault();quit(true);}
  else if((ev.code==='Space'||(ev.key==='Enter'&&ev.target===returnBall))&&ev.target!==start&&ev.target!==$('#sound')){
    ev.preventDefault();if(!ev.repeat)hit();
  }
});
document.addEventListener('rallyquit',()=>quit());
function tennis(dt){
  rally.time+=dt;
  if(rally.phase==='ready'){
    moveBall(bounds.right,bounds.center);
    const count=3-Math.floor(rally.time/.72);
    if(count<=0){clock.hidden=true;serve(A);cue.textContent='Wait for the blue zone';}
    else if(count!==rally.count){
      rally.count=count;clock.hidden=false;
      clock.textContent=count;api.fx('count',count);
      if(!api.paused)clock.animate([{transform:'scale(1.38)',opacity:.2},{transform:'scale(.95)',opacity:1,offset:.32},{transform:'scale(1)',opacity:1}],{duration:440,easing:'ease-out'});
    }
    return;
  }
  if(rally.phase==='lost'&&rally.time>=.65&&!court.classList.contains('replay')){
    court.classList.add('replay');
    cue.textContent=(rally.swung?'Too early! ':'Too late! ')+'Tap or press Space to try again.';
  }
  if(rally.phase!=='play')return;
  const u=clamp(rally.time/rally.dur,0,1),right=rally.from===B;
  const v=right?u:1-u;
  moveBall(bounds.left+v*(bounds.right-bounds.left),bounds.center-bounds.lift*4*u*(1-u));
  if(!right&&!rally.swung&&u>=zoneStart&&!court.classList.contains('ready-shot')){
    court.classList.add('ready-shot');cue.textContent='Hit now!';
  }
  if(u>=1){
    if(right){serve(A);cue.textContent='Wait for the blue zone';}
    else if(rally.time>=rally.dur*1.025)missed();
  }
}
function introPlay(){
  const t=api.age;
  for(const m of [A,B]){
    const f=clamp((t-.12)/.72,0,1),leading=(1-f)**2;
    m.x=m.home+(m===B?-1:1)*(B.home+S)*leading;m.tx=m.home;
  }
  if(t<.9)return;
  const f=clamp((t-.9)/.52,0,2);
  if(!rally){rally={phase:'intro'};A.swing=.08;api.fx('hit');}
  if(f>=1&&!rally.back){B.swing=.05;rally.back=true;api.fx('hit',2);}
  const u=Math.abs(1-f);
  if(f<2)moveBall(B.home+u*(A.home-B.home),H-GROUND-.57*S-4*u*(1-u)*H*.54);
  else {orb.el.hidden=true;rally=null;opening=false;act(B,'wave',.8);act(A,'wave',1);}
}
document.addEventListener('rallyskip',()=>{
  if(!opening)return;
  opening=false;rally=null;resetPlayers();layout();
});
function requestFrame(){
  if(!frameId&&api.visible)frameId=requestAnimationFrame(tick);
}
function tick(time){
  frameId=0;if(!api.visible)return;
  const elapsed=(time-(last||time))/1000,dt=Math.min(.06,elapsed);last=time;now+=dt;
  const moving=!api.paused||rally?.game;
  if(rally?.game)tennis(elapsed);
  else if(opening&&api.intro)introPlay();
  else if(moving){
    const wait=now-idle;
    if(wait>26&&!dozing){B.expr='tired';dozing=true;sleepAt=now;api.fx('sleep');}
    if(dozing&&now-sleepAt>6){act(A,'tilt',1.1,'focused');api.fx('whistle');attention();act(B,'flinch',.6,'cheer');}
    if(now>check&&!A.act&&!challenge){act(A,'check',1.95,'focused');check=now+10+Math.random()*7;}
    if(now>=nextExchange&&!exchange&&!dozing&&!challenge&&!B.act&&!A.act)exchangeBall(4);
    B.keepup=!exchange&&!dozing&&!challenge&&wait>4&&!B.act&&Math.abs(B.tx-B.x)<3;
    if(exchange)pass();
    else if(!B.keepup)orb.el.hidden=true;
  }else{orb.el.hidden=true;B.keepup=false;}
  for(const m of [B,A]){
    if(m.homeAt&&m.homeAt<now){m.tx=m.home;m.homeAt=0;}
    if(m.sayUntil&&m.sayUntil<now)hide(m);
    if(!rig){m.x=m.tx;if(m.act&&now>m.lastPoke+1.5)m.act=null;}
  }
  if(rig)rig.draw(moving?dt:0);
  if(B.keepup&&rig&&!rally&&moving){
    const [x,y]=rig.racket(),u=(now%.78)/.78;
    moveBall(x,y-.071*S-4*u*(1-u)*.255*S);
    if(u<dt/.78 && now-idle<7)api.fx('bounce');
  }
  for(const m of [B,A])position(m);
  if(moving)requestFrame();
}
document.addEventListener('rallyvisibility',()=>{
  if(!api.visible&&challenge)cancelChallenge();
  if(api.paused)exchange=null;
  last=0;requestFrame();
});
new ResizeObserver(layout).observe(arena);
layout();
try {
  rig=await mesh();layout();
} catch(e) {
  layer.classList.add('no3d');layer.querySelector('canvas')?.remove();layout();
}
layer.classList.add('ready');api.enter();opening=api.intro&&api.age<1.84;
if(!opening&&!api.paused){act(A,'wave',1.12);act(B,'wave',.94);}
requestFrame();

async function mesh(){
  const BASE='static/miis/';
  const canvas=document.createElement('canvas');canvas.className='mii-canvas';canvas.setAttribute('aria-hidden','true');
  if(!canvas.getContext('webgl2',{alpha:true,antialias:true}))throw new Error('WebGL unavailable');
  layer.prepend(canvas);
  // ---------------------------------------------------------------- data
  let geo;
  try { geo = await (await fetch(BASE + 'geo.json')).json(); } catch (e) { throw new Error("Character mesh unavailable"); }
  const unpackV = (s, q) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); const i = new Int16Array(b.buffer); const f = new Float32Array(i.length); for (let k = 0; k < i.length; k++) f[k] = i[k] / q; return f; };
  const unpackF = (s) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return new Uint16Array(b.buffer); };
  function meshGeo(part) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(unpackV(part.v, geo.q), 3));
    g.setIndex(new THREE.BufferAttribute(unpackF(part.f), 1));
    g.computeVertexNormals();
    return g;
  }
  const headGeo = meshGeo(geo.head);
  const hairGeo = { male_default: meshGeo(geo.male_default), female_bob: meshGeo(geo.female_bob) };

  // the face decal: the front triangles of the head that fall inside one atlas cell
  const faceGeo = (() => {
    const p = headGeo.attributes.position.array, idx = headGeo.index.array, n = headGeo.attributes.normal.array;
    const uv = (k) => [(p[k * 3] + FACE_F) / (2 * FACE_F), (p[k * 3 + 1] - FACE_ZC + FACE_F) / (2 * FACE_F)];
    const ok = (k) => { if (p[k * 3 + 2] <= 0) return false; const [u, v] = uv(k); return u > -0.02 && u < 1.02 && v > -0.02 && v < 1.02; };
    const pos = [], uvs = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (!(ok(a) && ok(b) && ok(c))) continue;
      for (const k of [a, b, c]) {
        pos.push(p[k * 3] + n[k * 3] * 0.0025, p[k * 3 + 1] + n[k * 3 + 1] * 0.0025, p[k * 3 + 2] + n[k * 3 + 2] * 0.0025);
        uvs.push(...uv(k));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  })();

  // ---------------------------------------------------------------- renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000);
  cam.position.z = 1000;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d6e2, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-0.5, 1, 1.2);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  rim.position.set(1, 0.4, -0.6);
  scene.add(rim);

  const texLoader = new THREE.TextureLoader();
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...o });
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(10,22,38,0.42)'); g.addColorStop(0.55, 'rgba(10,22,38,0.22)'); g.addColorStop(1, 'rgba(10,22,38,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const stringTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 2.2;
    for (let i = 4; i < 128; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  function lathe(profile, mat, seg = 40) {
    return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r, z)), seg), mat);
  }

  function buildRacket(color) {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.2, 14), std(0x1d1f24, { roughness: 0.6 }));
    grip.position.y = 0.05; g.add(grip);
    const frameM = std(color, { roughness: 0.3 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 10), frameM);
    shaft.position.y = 0.24; g.add(shaft);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016 / 0.27, 10, 48), frameM);
    ring.scale.set(0.235, 0.3, 0.27); ring.position.y = 0.55; g.add(ring);
    const net = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: stringTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    net.scale.set(0.232, 0.297, 1); net.position.y = 0.55; g.add(net);
    const sweet = new THREE.Object3D(); sweet.position.y = 0.55; g.add(sweet);
    g.userData.sweet = sweet;
    return g;
  }

  function buildClipboard() {
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.29, 0.014), std(0xc99a5b, { roughness: 0.5 }));
    g.add(board);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.24), std(0xfbfbf7, { emissive: 0xffffff, emissiveIntensity: 0.15 }));
    paper.position.set(0, -0.015, 0.0075); g.add(paper);
    for (let i = 0; i < 5; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14 - (i % 2) * 0.03, 0.009), new THREE.MeshBasicMaterial({ color: 0x9aa3ad }));
      line.position.set(-0.01, 0.06 - i * 0.04, 0.0085); g.add(line);
    }
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), std(0xdfe4ea, { metalness: 0.6, roughness: 0.2 }));
    clip.position.set(0, 0.14, 0.01); g.add(clip);
    return g;
  }

  function buildMii(name) {
    const L = LOOK[name];
    const root = new THREE.Group();
    const tilt = new THREE.Group(); root.add(tilt);
    const shirtM = std(L.shirt, { roughness: 0.4 });
    const skinM = std(L.skin, { roughness: 0.55, emissive: L.skin, emissiveIntensity: 0.22 });
    const hairM = std(L.hair, { roughness: 0.32 });
    const legM = std(L.legs, { roughness: 0.45 });
    const shoeM = std(0xffffff, { roughness: 0.35 });

    const body = new THREE.Group(); body.position.y = G.BODY_BOTTOM; tilt.add(body);
    const prof = [[0, 0], [0.01, 0.132], [0.028, 0.168], [0.055, 0.177], [0.1, 0.17], [0.18, 0.152], [0.26, 0.132], [0.33, 0.113], [0.39, 0.096], [0.425, 0.082], [0.447, 0.06], [0.457, 0.032], [0.46, 0]];
    body.add(lathe(prof, shirtM));
    if (L.coach) {   // track jacket: white zip line and collar, a whistle on a cord
      const white = std(0xffffff, { roughness: 0.4 });
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.4, 0.01), white);
      zip.position.set(0, 0.22, 0.152); zip.rotation.x = -0.12; body.add(zip);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 8, 24), white);
      collar.rotation.x = Math.PI / 2; collar.position.y = 0.43; body.add(collar);
      const cord = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 24, Math.PI), std(0x1e3570));
      cord.rotation.z = Math.PI; cord.rotation.x = -0.35; cord.position.set(0, 0.4, 0.06); body.add(cord);
      const whistle = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.04, 4, 10), std(0xe3e7ec, { metalness: 0.7, roughness: 0.15 }));
      whistle.rotation.z = Math.PI / 2; whistle.position.set(0, 0.29, 0.135); body.add(whistle);
    }

    const head = new THREE.Group(); head.position.y = EYE_Y; tilt.add(head);
    head.add(new THREE.Mesh(headGeo, skinM));
    const atlas = texLoader.load(BASE + name + '_face.png', requestFrame);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.repeat.set(0.25, 0.25);
    atlas.anisotropy = 4;
    const face = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: atlas, transparent: true, roughness: 0.6, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    face.renderOrder = 2;
    head.add(face);
    head.add(new THREE.Mesh(hairGeo[L.style], hairM));
    if (L.coach) {   // white visor with a red band
      const visor = new THREE.Group(); visor.position.set(0, 0.2, 0.0); visor.rotation.x = 0.28; head.add(visor);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.312, 0.318, 0.05, 40, 1, true, -1.95, 3.9), std(0xffffff, { side: THREE.DoubleSide }));
      visor.add(band);
      const red = new THREE.Mesh(new THREE.CylinderGeometry(0.319, 0.319, 0.018, 40, 1, true, -1.95, 3.9), std(0xc8321a, { side: THREE.DoubleSide }));
      red.position.y = -0.008; visor.add(red);
      const brimShape = new THREE.Shape();
      brimShape.absarc(0, 0, 0.318, Math.PI * 0.1, Math.PI * 0.9, false);
      brimShape.absellipse(0, 0, 0.318, 0.43, Math.PI * 0.92, Math.PI * 0.08, true);
      const brim = new THREE.Mesh(new THREE.ShapeGeometry(brimShape, 20), std(0xffffff, { side: THREE.DoubleSide }));
      brim.rotation.x = Math.PI / 2; brim.position.y = -0.024; visor.add(brim);
    }

    const legs = {};
    for (const sd of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(sd * G.HIP_X, G.BODY_BOTTOM + 0.07, 0); tilt.add(hip);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.034, G.LEG, 14), legM);
      leg.position.y = -G.LEG / 2; hip.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), shoeM);
      shoe.scale.set(0.078, 0.062, 0.15); shoe.position.set(0, -G.LEG - 0.01, 0.04); hip.add(shoe);
      legs[sd] = hip;
    }

    const handM = std(L.shirt, { roughness: 0.35 });
    const mkHand = () => { const h = new THREE.Group(); h.add(new THREE.Mesh(new THREE.SphereGeometry(G.HAND_R, 20, 14), handM)); tilt.add(h); return h; };
    const hR = mkHand(), hL = mkHand();           // hR: the racket hand (Bob: right, Alice: left)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(G.HAND_R * 0.8, G.HAND_R * 0.8, 0.05, 20), std(0x16181c, { roughness: 0.6 }));
    band.position.y = -0.05; hR.add(band);
    const racket = buildRacket(L.racket); hR.add(racket);
    let board = null;
    if (L.coach) { board = buildClipboard(); board.position.set(0, 0.1, 0.05); board.rotation.x = -0.3; hL.add(board); }

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.scale.set(0.8, 0.16, 1); shadow.position.set(0, 0.0, -0.3); shadow.renderOrder = -1;
    root.add(shadow);

    return { name, L, root, tilt, body, head, legs, hR, hL, racket, board, atlas, sweet: racket.userData.sweet };
  }


  for(const m of [B,A]){
    Object.assign(m,buildMii(m.name));scene.add(m.root);
  }
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t), lerp=(a,b,t)=>a+(b-a)*t, v3=new THREE.Vector3();
  return {
    resize(){renderer.setSize(W,H,false);cam.left=0;cam.right=W;cam.top=H;cam.bottom=0;cam.updateProjectionMatrix();
      for(const m of [B,A])m.root.scale.setScalar(S);
    },
    draw(dt){pose(A,dt);pose(B,dt);renderer.render(scene,cam);},
    racket(){B.sweet.getWorldPosition(v3);return [v3.x,H-v3.y];}
  };
  function setFace(m,blink){
    const k=EXPR[m.expr]*2+(blink?1:0);m.atlas.offset.set(k%4*.25,Math.floor(k/4)*.25);
  }
  function pose(m, dt) {
    const L = m.L, side = L.lefty ? 1 : -1;       // racket hand side in body x (Bob's right = -x)
    // walking
    const dx = m.tx - m.x;
    const walking = Math.abs(dx) > 2;
    const v = walking ? Math.sign(dx) * Math.min(Math.abs(dx) * 4, (compact() ? 120 : 190)) : 0;
    m.x += v * dt;
    m.speed = lerp(m.speed, Math.abs(v), 1 - Math.exp(-dt * 10));
    const moving = m.speed > 8;
    if (moving) m.walkT += dt * (6 + m.speed / 40);

    // facing: walking direction, the partner in a rally, else three-quarter toward the viewer
    if (walking) m.tyaw = Math.sign(dx) * 1.35;
    else if (rally) m.tyaw = (partner(m).x > m.x ? 1 : -1) * 0.95;
    else m.tyaw = (m === B ? 0.32 : -0.32);
    m.yaw = lerp(m.yaw, m.tyaw, 1 - Math.exp(-dt * 9));

    const st = Math.sin(m.walkT), amp = Math.min(1, m.speed / 120);
    let bodyY = Math.abs(Math.cos(m.walkT)) * 0.035 * amp, lean = 0, roll = 0;
    const breathe = Math.sin(now * 2.1 + (m === B ? 0 : 1.7)) * 0.006;
    m.legs[-1].rotation.x = st * 0.55 * amp; m.legs[1].rotation.x = -st * 0.55 * amp;

    // hands at rest: at the sides, the racket up, the clipboard at the chest (Alice)
    const hipY = G.BODY_BOTTOM + 0.2;
    let rh = new THREE.Vector3(side * 0.27, hipY - 0.01, 0.08), lh = new THREE.Vector3(-side * 0.225, hipY, 0.05);
    let rk = new THREE.Euler(0.15, 0, -side * 0.68);
    if (L.coach) lh.set(-side * 0.16, hipY + 0.13, 0.2);
    rh.z += -st * 0.06 * amp; lh.z += st * 0.06 * amp;
    if (walking) { rh.set(side * 0.25, hipY - 0.04, 0.1 - st * 0.06 * amp); rk.set(1.75, 0, -side * 0.2); }
    else if (rally) { rh.set(side * 0.3, hipY, 0.14); rk.set(0.45, 0, -side * 1.25); }

    let headYaw = 0, headPitch = 0, headRoll = 0, jump = 0;
    // look at the cursor (not while walking)
    if (!compact() && pointer.x >= 0 && !walking && !rally && !challenge) {
      const hx = m.x, hy = H - (GROUND + EYE_Y * S);
      headYaw = Math.max(-0.5, Math.min(0.5, (pointer.x - hx) / 600)) - m.yaw * 0.35;
      headPitch = Math.max(-0.35, Math.min(0.25, (pointer.y - hy) / 900));
    }

    if(rally){
      headPitch = Math.max(-.43,Math.min(.32, (orb.y - H + GROUND + EYE_Y*S)/430));
      headYaw=(m === B ? .25 : -.25);
    }
    if(m.wobble>now){headRoll=.36*Math.sin(17*now);headYaw+=.18*Math.sin(now*11);}
    if(m.act==='flinch'){const f=Math.sin(Math.min(1,m.actT/m.actDur)*Math.PI);headPitch=-.32*f;lean=-.2*f;jump=.1*f;}
    if(m.act==='tilt'){headRoll=.29*Math.sin(m.actT/m.actDur*Math.PI);headYaw-=.19;}
    // actions
    if (m.act) {
      m.actT += dt;
      const t = m.actT / m.actDur;
      if (t >= 1) m.act = null;
      else if (m.act === 'wave') {
        const up = ease(Math.min(1, t * 4)) * ease(Math.min(1, (1 - t) * 4));
        lh.set(lerp(lh.x, -side * 0.3, up), lerp(lh.y, EYE_Y + 0.05, up), lerp(lh.z, 0.08, up));
        lh.x += Math.sin(m.actT * 16) * 0.06 * up;
        if (L.coach) { lh.y = lerp(lh.y, EYE_Y - 0.05, up); }
      } else if (m.act === 'cheer') {
        jump = Math.max(0, Math.sin(Math.min(1, t * 1.4) * Math.PI)) * 0.22;
        const up = ease(Math.min(1, t * 5)) * ease(Math.min(1, (1 - t) * 5));
        rh.set(lerp(rh.x, side * 0.3, up), lerp(rh.y, EYE_Y + 0.12, up), rh.z);
        lh.set(lerp(lh.x, -side * 0.3, up), lerp(lh.y, EYE_Y + 0.12, up), lh.z);
        rk.z = lerp(rk.z, -side * 0.15, up);
      } else if (m.act === 'check') {           // Alice looks at her clipboard
        const up = ease(Math.min(1, t * 4)) * ease(Math.min(1, (1 - t) * 4));
        lh.y = lerp(lh.y, hipY + 0.3, up); lh.z = lerp(lh.z, 0.32, up);
        headPitch = lerp(headPitch, 0.35, up); headYaw = lerp(headYaw, -side * 0.35, up);
      }
    }
    // a swing (rally): wind-up behind, through the ball, follow-through
    if (m.swing >= 0) {
      m.swing += dt / 0.5;
      const s = m.swing;
      if (s >= 1) m.swing = -1;
      else {
        const a = s < 0.45 ? ease(s / 0.45) : 1 - ease((s - 0.45) / 0.55);
        const th = s < 0.45 ? lerp(0, -1.1, ease(s / 0.45)) : lerp(-1.1, 1.0, ease((s - 0.45) / 0.3));
        rh.z = 0.06 + Math.sin(th) * 0.32; rh.x = side * (0.2 + Math.cos(th) * 0.08); rh.y = hipY + 0.05;
        rk.set(-0.2, 0, -side * (1.35 - 0.3 * a));
        rk.y = th * 0.9;
        lean = th * 0.08;
      }
    }
    // keep-up (Bob, idle, not on the menu rally): the racket flat in front, the ball bounces on it
    if (m === B && m.keepup && !walking && !m.act) {
      rh.set(side * 0.25, hipY + 0.06, 0.3); rk.set(-1.45, 0, 0);
      headPitch = 0.28; headYaw = 0;
    }
    // dozing
    if (m === B && dozing) {
      headPitch = 0.38 + Math.sin(now * 1.2) * 0.04; headRoll = 0.12; bodyY -= 0.02;
      rh.y -= 0.06; rk.set(0.3, 0, -side * 1.2);
    }

    m.root.position.set(m.x, GROUND + (bodyY + jump + breathe) * S, 0);
    m.root.rotation.y = m.yaw;
    m.tilt.rotation.x = 0.16 + lean; m.tilt.rotation.z = roll;
    m.head.rotation.set(headPitch, headYaw, headRoll);
    m.body.rotation.y = headYaw * 0.15;
    if(m.act==='check' && m.notes) {
      rh.set(-side*.045+.032*Math.sin(now*20),hipY+.36,.34);
      rk.set(1.8,.15,-side*.3);
    }
    m.hR.position.copy(rh); m.hL.position.copy(lh);
    m.racket.rotation.copy(rk);
    if (m.dropUntil>now) {
      const k=Math.sin(Math.PI*(m.dropUntil-now)/1.1);
      m.racket.position.y=-.42*k;m.racket.rotation.z+=k*side*2.05;
    }else m.racket.position.y=0;
    if (m.board) m.board.rotation.set(m.act === 'check' ? -0.9 : -0.3, side * 0.3, 0);

    // face
    if (m.exprUntil && now > m.exprUntil) { m.expr = dozing && m === B ? 'tired' : 'neutral'; m.exprUntil = 0; }
    if (now > m.blinkAt) { m.blinkUntil = now + 0.13; m.blinkAt = now + 2.2 + Math.random() * 3.5; }
    setFace(m, (dozing && m === B) || now < m.blinkUntil);

  }
}
