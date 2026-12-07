/* RALLY menu and reading navigation */
(() => {
  'use strict';
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const root=document.documentElement, menu=$('.menu'), sound=$('#sound');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let active=true, paused=reduce.matches, soundOn=false, intro=root.classList.contains('intro');
  const media=all('main video'), tiles=all('.ch');
  const storage=(key,val)=>{try{if(val===undefined)return localStorage.getItem(key);localStorage.setItem(key,String(val));}catch{}};
  // Each page load starts muted, independently of the last visit.
  // Original synthesized console tones. A single master gain ducks all effects
  // and the menu and tennis music, without touching the research players.
  let ac, bus, reverb, lastTick=-1, song, songIndex=0, hasFocus=true;
  // The menu music plays through the whole page. It gives way to a player video (teaser, long video)
  // or any video with sound; the short silent loops in the page do not stop it.
  const loud=v=>!v.paused&&!v.ended&&(v.controls||!v.muted);
  const quiet=()=>document.hidden||!hasFocus||media.some(loud);
  let matchMusic=false;
  // Optional menu track: if static/audio/menu.mp3 exists it replaces the synthesized menu loop.
  // The tennis match keeps its own synthesized music.
  const track=new Audio();track.loop=true;track.preload='none';track.volume=.5;
  let trackOK=false,trackAsked=false;
  track.addEventListener('canplay',()=>{trackOK=true;mix();});
  function mix(){
    const audible=soundOn&&ac?.state==='running'&&!quiet();
    sound.dataset.state=!soundOn?'off':audible?'on':'suspended';
    sound.setAttribute('aria-pressed',String(audible));
    if(!audible){clearInterval(song);song=null;track.pause();}
    else if(trackOK&&!matchMusic){clearInterval(song);song=null;track.play().catch(()=>{});}
    else{track.pause();if(!song)startMusic();}
    if(!ac)return;
    const t=ac.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(audible ? .48 : 0,t,.032);
  }
  async function unlock(){
    if(!soundOn)return;
    try{
      if(!ac){
        ac=new (window.AudioContext||window.webkitAudioContext)();
        bus=ac.createGain();bus.gain.value=0;bus.connect(ac.destination);
        ac.addEventListener('statechange',mix);
        reverb=ac.createDelay(.2);reverb.delayTime.value=.089;
        const wet=ac.createGain();wet.gain.value=.13;
        reverb.connect(wet);wet.connect(bus);wet.connect(reverb);
      }
      if(ac.state!=='running')await ac.resume();
    }catch{soundOn=false;}
    if(soundOn&&!trackAsked){trackAsked=true;track.src='static/audio/menu.mp3';track.load();}
    mix();
  }
  function note(f,len=.16,amp=.14,delay=0,end=f,wave='sine',attack=.004){
    const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
    osc.type=wave;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+len*.85);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+attack);
    g.gain.exponentialRampToValueAtTime(.0001,t+len);
    osc.connect(g);g.connect(bus);g.connect(reverb);osc.start(t);osc.stop(t+len+.01);
  }
  function noise(freq,dur,amp){
    const b=ac.createBuffer(1,Math.ceil(ac.sampleRate*dur),ac.sampleRate),data=b.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3;
    const src=ac.createBufferSource(),bp=ac.createBiquadFilter(),g=ac.createGain();
    bp.type='bandpass';bp.frequency.value=freq;g.gain.value=amp;src.buffer=b;src.connect(bp);bp.connect(g);g.connect(bus);src.start();
  }
  function fx(name,n=1){
    if(!soundOn||quiet()||!ac||ac.state!=='running')return;
    const glass=(f,t=0,v=.16)=>{note(f,.32,v,t);note(f*2.006,.1,v*.23,t);note(f*.5,.18,v*.26,t);};
    switch(name){
      case 'hover':
        if(ac.currentTime-lastTick<.095)return;
        lastTick=ac.currentTime;note(925,.075,.09,0,1140);note(1850,.053,.025,.003,2160);break;
      case 'select':note(470,.095,.16,0,630);glass(880,.03);glass(1320,.095,.1);break;
      case 'back':glass(1046);glass(659,.065);break;
      case 'on': [523.25,784,1046.5,1318.5].forEach((f,i)=>glass(f,i*.078,.14));break;
      case 'hit':noise(1800,.065,.33);note(n===1?345:427,.14,.34,0,146,'triangle');note(1210,.034,.06,0,670);break;
      case 'bounce':note(480,.09,.12,0,180);break;
      case 'poke':note(480+95*n,.13,.2,0,835+130*n,'triangle');note(880+105*n,.16,.14,.062,492);break;
      case 'write': noise(2800,.28,.2);note(1320,.08,.04,0,1150);break;
      case 'whistle':note(1640,.26,.11,0,2180);note(1720,.2,.08,.02,2110);break;
      case 'dizzy':[640,950,600,820,420].forEach((f,i)=>note(f,.18,.11,i*.055,f/1.3));break;
      case 'sleep':noise(350,.65,.15);note(169,.7,.067,0,106,'triangle',.19);break;
      case 'challenge':
        note(294,.24,.19,0,196,'triangle');
        glass(880,.12,.13);glass(1175,.21,.11);break;
      case 'versus':
        noise(900,.35,.17);
        [392,493.88,587.33,783.99].forEach((f,i)=>glass(f,.065*i,.19));
        note(196,.54,.23,.2,98,'triangle');
        glass(1174.66,.42,.13);glass(1567.98,.52,.1);break;
      case 'swing':noise(1250,.23,.3);note(415,.18,.058,0,135,'triangle');break;
      case 'count':glass(n===1?880:659,0,.13);break;
      case 'miss':note(510,.28,.16,0,245);note(240,.26,.11,.14,175,'triangle');break;
      case 'cheer':[587,740,880,1175].forEach((f,i)=>glass(f,i*.08,.12));noise(2500,.62,.075);break;
    }
  }
  // Original 32-bar loop. Soft electric keys, syncopated bass and a mallet lead.
  const chords=[
    [38,54,57,61,64],[35,54,57,62,66],[31,50,54,57,59],[33,52,55,59,62],
    [30,49,52,57,61],[35,50,54,57,61],[28,50,55,59,62],[33,49,55,59,64]
  ];
  const phrases=[
    [73,0,76,78,0,81,0,78], [0,0,74,0,73,0,71,0],
    [71,0,74,0,78,0,0,76], [0,73,0,71,69,0,0,0],
    [0,0,69,73,0,76,0,0], [74,0,0,73,71,0,66,0],
    [67,0,71,0,74,0,76,78], [0,76,0,73,0,0,0,0]
  ];
  const hz=m=>440*2**((m-69)/12);
  function beat(){
    if(!soundOn||!ac||quiet()||ac.state!=='running')return;
    const i=songIndex++%256, part=Math.floor(i/64), bar=Math.floor(i/8)%8, k=i%8;
    const chord=chords[bar], n=phrases[bar][k];
    if(k===0||k===5){
      const bass=hz(chord[0]+(k===5?7:0));
      note(bass,.94,.124,0,bass,'triangle',.014);
    }
    if(k===0||k===3||k===6)chord.slice(1).forEach((m,j)=>{
      const f=hz(m);
      note(f,k===0?1.48:.73,k===0?.052:.035,j*.013,f,'sine',.026);
    });
    if(n&&(part!==2||bar>5||matchMusic)){
      const f=hz(n+(part===1&&bar%2===1?-12:0));
      note(f,.85,.075);note(f*2.003,.32,.018);note(f*.5,1.12,.038,0,f*.5,'sine',.022);
    }else if(k%2&&part>0)note(hz(chord[1+(k+bar)%4]+12),.55,.036);
    if(k%2)noise(5700,.066,matchMusic?.067:.035);
    if(matchMusic&&k%4===0)note(130,.2,.09,0,53);
  }
  function startMusic(){
    clearInterval(song);song=setInterval(beat,matchMusic?176:268);
  }
  function music(play){
    matchMusic=play;
    if(song)startMusic();
    mix();
  }
  mix();
  sound.addEventListener('click',async()=>{
    soundOn=!soundOn;
    if(!soundOn){mix();return;}
    await unlock();
    if(soundOn)fx('on');
  });
  // Some browsers temporarily suspend a running context after losing focus.
  const recoverSound=e=>{
    if(!soundOn||ac?.state==='running'||sound.contains(e.target))return;
    unlock();
  };
  document.addEventListener('pointerdown',recoverSound,{passive:true});
  document.addEventListener('keydown',recoverSound);
  for(const v of media)for(const ev of ['play','playing','pause','ended','emptied','volumechange'])v.addEventListener(ev,mix);
  const refresh=()=>{mix();updateVideos();document.dispatchEvent(new Event('rallyvisibility'));};
  document.addEventListener('visibilitychange',refresh);
  addEventListener('blur',()=>{hasFocus=false;mix();});
  addEventListener('focus',()=>{hasFocus=true;mix();});
  // Run the entrance once per page load. A slow renderer gets a bounded wait.
  let introStart=0,introTimeout;
  const videos=all('.ch video');
  const visible=()=>active&&!document.hidden&&!menu.matches('.playing,.challenged');
  const animateMenu=()=>visible()&&!paused&&!intro;
  function skip(){
    if(!intro)return;
    intro=false;clearTimeout(introTimeout);
    root.classList.remove('intro','walk-in');document.dispatchEvent(new Event('rallyskip'));updateVideos();
  }
  function enter(){
    if(!intro||introStart)return;
    introStart=performance.now();root.classList.add('walk-in');
    introTimeout=setTimeout(skip,2530);
  }
  ['pointerdown','wheel','keydown','touchstart'].forEach(e=>addEventListener(e,skip,{passive:true,once:true}));
  if(intro&&!paused)setTimeout(enter,900);else skip();
  // A short blob supports seamless local looping even behind hosts that ignore Range.
  const status=new WeakMap();
  async function loadPreview(v,state){
    state.loading=true;
    try{
      const res=await fetch(state.src);
      if(!res.ok)throw Error('unavailable');
      const body=await res.blob();
      state.blob=URL.createObjectURL(body);v.src=state.blob;
    }catch{v.src=state.src;}
    state.ready=true;state.loading=false;
    if(animateMenu())v.play().catch(()=>{});
  }
  function updateVideos(check=false){
    for(const v of videos){
      let st=status.get(v);
      if(!st){
        st={src:v.currentSrc||v.src,at:-1,stalls:0};status.set(v,st);
        v.muted=true;v.loop=true;v.playsInline=true;
        v.addEventListener('error',()=>{
          if(st.blob){URL.revokeObjectURL(st.blob);st.blob=null;v.src=st.src;if(animateMenu())v.play().catch(()=>{});}
        });
      }
      if(!st.ready&&!st.loading&&visible()&&!paused)loadPreview(v,st);
      if(!animateMenu()){v.pause();st.at=-1;st.stalls=0;continue;}
      if(!st.ready)continue;
      if(check){
        st.stalls=Math.abs(st.at-v.currentTime)<.015?st.stalls+1:0;
        st.at=v.currentTime;
        if(st.stalls>=2){st.stalls=0;v.load();}
      }
      if(v.ended)v.currentTime=0;
      if(v.paused)v.play().catch(()=>{});
    }
    menu.classList.toggle('resting',!animateMenu());
  }
  function setMotion(){
    root.classList.toggle('still',paused);
    if(paused)skip();
    refresh();
  }
  setMotion();
  reduce.addEventListener('change',()=>{paused=reduce.matches;setMotion();});
  addEventListener('pageshow',refresh);
  document.addEventListener('pointerdown',()=>updateVideos(),{passive:true});
  setInterval(()=>{if(animateMenu())updateVideos(true);},1800);
  // Keep channel titles and previews in place even when the pointer crosses a tile.
  const board=$('.board'), code=$('.code-mini');
  let beatNo=0;
  function artTick(){
    if(!animateMenu())return;
    const t=beatNo++;
    if(t%10===0){
      const cost=t%20!==0, values=cost?[22.82,7.62]:[71.1,82.6];
      board.querySelector('.metric').textContent=cost?'API cost / task':'Success';
      board.querySelectorAll('u').forEach((el,i)=>{el.style.width=values[i]/(cost?25:100)*100+'%';});
      board.querySelectorAll('b').forEach((el,i)=>{el.textContent=cost?'$'+values[i].toFixed(2):values[i].toFixed(1)+'%';});
    }
    if(t%16===0||t%16===12){
      code.classList.toggle('selected',t%16===12);
      if(t%16===0){
        const tile=code.closest('.ch');
        tile.classList.remove('art-play');void tile.offsetWidth;tile.classList.add('art-play');
      }
    }
  }
  setInterval(artTick,420);
  for(const tile of tiles){
    tile.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')fx('hover');});
    tile.addEventListener('focus',()=>{if(tile.matches(':focus-visible'))fx('hover');});
  }
  all('.round,.rally-btn,.tag').forEach(b=>b.addEventListener('pointerenter',()=>fx('hover')));
  menu.addEventListener('click',e=>{if(e.target.closest('a'))fx('select');});
  const toc=$('.toc'),contents=$('#contents'),links=all('#outline a');
  const targets=links.map(link=>document.getElementById(link.hash.slice(1)));
  function showContents(open){
    contents.setAttribute('aria-expanded',String(open));toc.classList.toggle('open',open);
    if(open)$('#outline .active')?.focus({preventScroll:true});
  }
  contents.addEventListener('click',()=>showContents(!toc.classList.contains('open')));
  document.addEventListener('click',e=>{if(!e.target.closest('.toc')||e.target.closest('.toc a'))showContents(false);});
  let selected=-1,chosen='',signalled=false;
  function sync(){
    signalled=false;
    const now=menu.getBoundingClientRect().bottom > Math.min(170,innerHeight*.28);
    if(active!==now){
      active=now;
      if(!now)document.dispatchEvent(new Event('rallyquit'));
      refresh();
      if(now&&location.hash==='#top')fx('back');
    }
    const mark=innerWidth>1160?95:124;
    let idx=0;
    for(let i=0;i<targets.length;i++){
      if(targets[i].getBoundingClientRect().top<=mark)idx=i;
    }
    if(targets[idx].id==='collaborative'&&innerWidth>860&&chosen!=='collaborative')idx--;
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-3)idx=links.length-1;
    if(idx===selected)return;
    selected=idx;
    let parent=idx;while(parent>0&&links[parent].classList.contains('child'))parent--;
    links.forEach((a,i)=>{
      a.classList.toggle('active',i===idx);a.classList.toggle('in-group',i===parent);
      if(i===idx)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    });
    $('.where').textContent=links[idx].textContent;
    const viewport=innerWidth>1160?toc:$('#outline');
    const part=links[idx].getBoundingClientRect(),bound=viewport.getBoundingClientRect();
    if(part.top<bound.top||part.bottom>bound.bottom)viewport.scrollTop+=part.top-bound.top-bound.height/2;
  }
  function changed(){if(!signalled){signalled=true;requestAnimationFrame(sync);}}
  addEventListener('resize',changed);
  addEventListener('scroll',changed,{passive:true});
  function setHash(){
    chosen=location.hash.slice(1);selected=-1;
    all('.play').forEach(x=>x.classList.toggle('focused',x.id===chosen));changed();
  }
  addEventListener('hashchange',setHash);setHash();sync();
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&toc.classList.contains('open')){showContents(false);contents.focus();}
  });
  window.Rally={fx,music,refresh,storage,get paused(){return paused;},get visible(){return active&&!document.hidden;},get intro(){return intro;},enter,get age(){return introStart?(performance.now()-introStart)/1000:0;}};
  document.dispatchEvent(new Event('rallyready'));
})();

/* Tilting pointer: with a mouse, the hand picture is drawn by the page and leans the way the mouse moves,
   then settles upright again. Without this script (or with reduced motion) the CSS cursor in menu.css stays. */
(() => {
  'use strict';
  if(!matchMedia('(pointer:fine)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const root=document.documentElement, hand=document.createElement('div');
  hand.id='hand';hand.setAttribute('aria-hidden','true');
  const MAX=38, GAIN=1.4, STIFF=170, DAMP=14;   // deg, deg per px/frame, spring constants
  let x=0,y=0,lastX=0,lastT=0,target=0,angle=0,speed=0,frame=0,prev=0,shown=false;
  const place=()=>{hand.style.transform='translate('+x+'px,'+y+'px) rotate('+angle.toFixed(2)+'deg)';};
  const show=on=>{
    if(on===shown)return;shown=on;
    if(on&&!hand.isConnected)document.body.appendChild(hand);
    root.classList.toggle('hand-on',on);
  };
  const step=now=>{
    const dt=Math.min(.05,(now-prev)/1000||.016);prev=now;
    target*=Math.exp(-dt*9);                       // the lean fades once the mouse stops
    speed+=((target-angle)*STIFF-speed*DAMP)*dt;angle+=speed*dt;
    place();
    frame=Math.abs(angle)>.05||Math.abs(speed)>.5||Math.abs(target)>.05?requestAnimationFrame(step):0;
  };
  addEventListener('pointermove',ev=>{
    if(ev.pointerType!=='mouse')return;
    const now=ev.timeStamp,dt=Math.max(4,now-lastT);
    if(shown&&now-lastT<120){
      const lean=(ev.clientX-lastX)/dt*16*GAIN;
      target=Math.max(-MAX,Math.min(MAX,target*.6+lean));
    }
    x=ev.clientX;y=ev.clientY;lastX=x;lastT=now;
    show(!document.fullscreenElement);place();
    if(!frame){prev=performance.now();frame=requestAnimationFrame(step);}
  },{passive:true});
  // The drawn hand cannot follow the mouse outside the page or into a full-screen video.
  root.addEventListener('mouseleave',()=>show(false));
  addEventListener('blur',()=>show(false));
  document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement)show(false);});
})();
