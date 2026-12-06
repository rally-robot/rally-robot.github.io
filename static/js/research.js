(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  /* ---------- Reveal on scroll, play when in view ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); countUp(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var v = e.target; if (e.isIntersecting && !reduced) play(v); else v.pause(); });
    }, { threshold: 0.35 });
    document.querySelectorAll("video.inview").forEach(function (v) { vio.observe(v); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }
  function countUp(root) {
    if (reduced) return;
    root.querySelectorAll("[data-count]").forEach(function (el) {
      var to = parseFloat(el.dataset.count), pre = el.dataset.prefix || "", t0 = null, dur = 1400;
      function step(ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        el.textContent = pre + (to * e).toFixed(1);
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------- Teaser animations ---------- */
  var SHOTS = [
    { id: "1_hook", ttl: "Intro", desc: "Brute force is not enough", len: "0:23" },
    { id: "2_bob_brute_force", ttl: "Meet Bob", desc: "A harness alone refines by brute force", len: "0:48" },
    { id: "3_alice_how_it_works", ttl: "Meet Alice", desc: "Adversarial and collaborative play", len: "1:41" },
    { id: "4_real_robot_sim2real", ttl: "Real robot", desc: "Refined in simulation, run in the Real World", len: "0:29" },
    { id: "5_results_end_card", ttl: "Results", desc: "Three results", len: "0:18" }
  ];
  var tv = $("#teaser-video"), reel = $("#reel"), tNow = $("#teaser-now"), autoBtn = $("#teaser-auto");
  var tIdx = 0, auto = true, teaserSeen = false;
  const teaserSound = $("#teaser-sound");
  const silent = () => tv.muted || tv.volume === 0;
  const teaserRevision = "?v=5379787";
  const poster = shot => "static/images/teaser/" + shot.id + ".jpg" + teaserRevision;
  let viewerMuted = false, lastSilent = silent(), playId = 0;

  function syncTeaserSound() {
    lastSilent = silent();
    teaserSound.dataset.muted = String(lastSilent);
    teaserSound.setAttribute("aria-label", lastSilent ? "Turn teaser sound on" : "Mute teaser sound");
    teaserSound.querySelector("span").textContent = lastSilent ? "Sound on" : "Mute";
  }
  // Only an explicit mute should keep a subsequent chapter click silent.
  // Player-initiated changes update the button before volumechange fires.
  tv.addEventListener("volumechange", () => {
    if (silent() !== lastSilent) viewerMuted = silent();
    syncTeaserSound();
  });
  function playTeaser() {
    const id = ++playId;
    tv.play().catch(error => {
      // A newer chapter or a pause may have cancelled the old request.
      if (id !== playId || error.name !== "NotAllowedError" || tv.muted) return;
      tv.muted = true;
      syncTeaserSound();
      play(tv);
    });
  }
  teaserSound.addEventListener("click", () => {
    viewerMuted = !silent();
    if (!viewerMuted && tv.volume === 0) tv.volume = 1;
    tv.muted = viewerMuted;
    syncTeaserSound();
    if (!viewerMuted && tv.paused) playTeaser();
  });
  syncTeaserSound();
  SHOTS.forEach(function (s, i) {
    var li = document.createElement("li");
    li.innerHTML = '<button type="button" class="shot" data-i="' + i + '">' +
      '<span class="thumb"><img src="' + poster(s) + '" alt="" loading="lazy" width="960" height="540"><span class="len">' + s.len + "</span></span>" +
      '<span class="prog"><i></i></span>' +
      '<span class="meta"><span class="num">Part ' + (i + 1) + '</span><span class="ttl">' + s.ttl + '</span><span class="desc">' + s.desc + "</span></span></button>";
    li.firstChild.addEventListener("click", function () { chooseShot(i); });
    reel.appendChild(li);
  });
  var shotEls = reel.querySelectorAll(".shot");
  function chooseShot(i) {
    teaserSeen = true;
    tv.muted = viewerMuted;
    syncTeaserSound();
    loadShot(i, true);
  }
  function loadShot(i, go) {
    tIdx = i; var s = SHOTS[i];
    tv.src = "static/videos/teaser/" + s.id + ".mp4" + teaserRevision;
    tv.poster = poster(s);
    shotEls.forEach(function (el, k) { el.classList.toggle("on", k === i); el.setAttribute("aria-pressed", String(k === i)); el.querySelector(".prog i").style.width = k < i ? "100%" : "0"; });
    tNow.innerHTML = "Part " + (i + 1) + " of 5 · " + s.ttl + " <span>— " + s.desc + "</span>";
    if (go) playTeaser();
  }
  tv.addEventListener("timeupdate", function () {
    if (!tv.duration) return;
    shotEls[tIdx].querySelector(".prog i").style.width = (100 * tv.currentTime / tv.duration) + "%";
  });
  tv.addEventListener("ended", function () { if (auto && tIdx < SHOTS.length - 1) loadShot(tIdx + 1, true); });
  autoBtn.addEventListener("click", function () { auto = !auto; autoBtn.setAttribute("aria-pressed", String(auto)); });
  loadShot(0, false);
  document.querySelectorAll('a[href="#teaser"]').forEach(function (link) {
    link.addEventListener("click", function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      chooseShot(Number(link.dataset.shot || 0));
    });
  });
  
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) {
          ++playId;
          if (!tv.paused) tv.pause();
        } else if (e.intersectionRatio >= .35 && !teaserSeen && !reduced) {
          teaserSeen = true;
          tv.muted = true;
          syncTeaserSound();
          playTeaser();
        }
      });
    }, { threshold: [0, .35] }).observe(tv);
  }


  /* ---------- Real-robot video and chapters ---------- */
  var VIDEOS = {
    "short": {
      src: "static/videos/rally_short.mp4", poster: "static/images/poster_short.jpg",
      chapters: [
        { t: 0, mode: "adv", what: "Can in box, original scene", bob: "8", alice: "20" },
        { t: 15.05, mode: "adv", what: "Can in box, occluded", bob: "0", alice: "14" },
        { t: 36.7, mode: "adv", what: "Can in box, moving target", bob: "0", alice: "20" },
        { t: 52.8, mode: "coop", what: "Different object: strawberry in box", bob: "0", alice: "19" },
        { t: 73.25, mode: "coop", what: "Different object and target: cup in bowl", bob: "0", alice: "20" },
        { t: 86.15, mode: "coop", what: "Different object and target: cup in cup", bob: "0", alice: "15" },
        { t: 99.15, mode: "coop", what: "Different target: can in bowl", bob: "0", alice: "20" }
      ]
    },
    "long": {
      src: "static/videos/rally_long.mp4", poster: "static/images/poster_long.jpg",
      chapters: [
        { t: 0, mode: "adv", what: "Replace strawberry with can, occluded", bob: "0", alice: "15" },
        { t: 39.0, mode: "adv", what: "Replace strawberry with can, moving target", bob: "0", alice: "16" },
        { t: 81.8, mode: "coop", what: "Different target: replace strawberry with can in a bowl", bob: "3", alice: "17" },
        { t: 120.5, mode: "coop", what: "Different object: replace can with green tea box in a tray", bob: "0", alice: "14" },
        { t: 158.35, mode: "coop", what: "From LIBERO-10 task 9: put strawberry in a cabinet and close the door", bob: "0", alice: "12" }
      ]
    }
  };
  const video=$("#hero-video"), list=$("#chapters"), chapterAuto=$("#chapter-auto");
  const tabs=[...document.querySelectorAll('.tabs [role="tab"]')];
  let current='', index=0, inView=false, first=true, advance=true;
  // Load each task at frame zero. No range requests or stale seek callbacks.
  function choose(group,i=0,autoplay=true){
    const changed=current!==group, collection=VIDEOS[group];
    const chapters=collection.chapters;
    current=group; index=i;
    if(changed){
      tabs.forEach(tab=>tab.setAttribute('aria-selected',String(tab.dataset.video===current)));
      $('#player').setAttribute('aria-labelledby','tab-'+current);
      const film=$('#full-film');
      film.href=collection.src;
      film.textContent='Full video · '+(group==='short'?'1:53':'3:20');
      list.replaceChildren(...chapters.map((c,n)=>{
        const li=document.createElement('li'), b=document.createElement('button');
        b.type='button';b.className='chapter';b.dataset.i=n;
        b.innerHTML='<span class="mode '+c.mode+'">'+(c.mode==='adv'?'Adversarial':'Cooperative')+'</span>'+
          '<span class="what">'+c.what+'</span>'+
          '<span class="score">'+c.bob+'/20 → <b>'+c.alice+'/20</b></span>';
        b.addEventListener('click',()=>{choose(group,n);showPlayer();});
        li.append(b);return li;
      }));
    }
    list.querySelectorAll('.chapter').forEach((el,n)=>{
      el.classList.toggle('on',i===n);
      el.setAttribute('aria-pressed',String(i===n));
    });
    $('#chapter-now').textContent=(i+1)+' / '+chapters.length+' · '+chapters[i].what;
    const path='static/videos/chapters/'+current+'-'+(i+1);
    video.poster=path+'.jpg';
    if(autoplay||video.getAttribute('src')!==path+'.mp4'){
      video.src=path+'.mp4';
      video.load();
    }
    if(autoplay){first=false;play(video);}
  }
  function showPlayer(){
    const r=video.getBoundingClientRect();
    if(r.top<(innerWidth>1160?5:63)||r.bottom>innerHeight)$('#video').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
  }
  tabs.forEach(b=>b.addEventListener('click',()=>choose(b.dataset.video)));
  chapterAuto.addEventListener('click',()=>{
    advance=!advance;chapterAuto.setAttribute('aria-pressed',String(advance));
  });
  video.addEventListener('ended',()=>{
    if(advance&&inView&&index+1<VIDEOS[current].chapters.length)choose(current,index+1);
  });
  const warmed=new Set();
  video.addEventListener('playing',()=>{
    if(!advance||navigator.connection?.saveData||index+1>=VIDEOS[current].chapters.length)return;
    const next='static/videos/chapters/'+current+'-'+(index+2)+'.mp4';
    if(warmed.has(next))return;
    warmed.add(next);
    const link=document.createElement('link');link.rel='prefetch';link.href=next;document.head.append(link);
  });
  choose('short',0,false);
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      entries.forEach(e=>{
        inView=e.isIntersecting;
        if(e.intersectionRatio>=.35&&first&&!reduced){first=false;play(video);}
        if(!inView&&!video.paused)video.pause();
      });
    },{threshold:[0,.35]}).observe(video);
  }else inView=true;


  /* ---------- Animated charts: they play when scrolled into view ---------- */
  function fmt(v) { return v.toFixed(1); }
  function tween(el, from, to, dp, delay, dur, pre, post) {
    pre = pre || ""; post = post || "";
    if (reduced || from === to) { el._tween = (el._tween || 0) + 1; el.textContent = pre + to.toFixed(dp) + post; return; }
    var t0 = null, stamp = el._tween = (el._tween || 0) + 1;
    el.textContent = pre + from.toFixed(dp) + post;
    function step(ts) {
      if (stamp !== el._tween) return;
      if (t0 === null) t0 = ts + delay;
      var k = Math.max(0, Math.min(1, (ts - t0) / dur)), e = 1 - Math.pow(1 - k, 4);
      el.textContent = pre + (from + (to - from) * e).toFixed(dp) + post;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function whenSeen(el, fn) {
    if (reduced || !("IntersectionObserver" in window)) { el._seen = true; fn(); return; }
    var ob = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { ob.disconnect(); el._seen = true; fn(); } });
    }, { threshold: 0.25 });
    ob.observe(el);
  }
  function dumbbell(el, rows, opts) {
    opts = opts || {};
    var max = opts.max || 100, dpAll = opts.int ? 0 : 1, prev = el._rows;
    var same = prev && prev.length === rows.length;
    if (!same) {
      el.innerHTML = rows.map(function (r, i) {
        return '<div class="db-row' + (r.total ? " total" : "") + '" style="--i:' + i + '">' +
          '<div class="lbl"></div>' +
          '<div class="track" role="img"><span class="bar"></span><span class="dot b"></span><span class="dot a wait"></span></div>' +
          '<div class="val"><span class="va"></span> → <b class="vb"></b><span class="d wait"></span></div></div>';
      }).join("") +
        '<div class="axis" aria-hidden="true"><span></span><div class="ticks">' +
        [0, 25, 50, 75, 100].map(function (v) { return '<span style="left:' + v + '%">' + v + "</span>"; }).join("") +
        "</div><span></span></div>";
    }
    var rowEls = el.querySelectorAll(".db-row");
    rows.forEach(function (r, i) {
      var row = rowEls[i], d = r.b - r.a, dp = r.dp != null ? r.dp : dpAll;
      row.querySelector(".lbl").innerHTML = r.label + (r.sub ? "<small>" + r.sub + "</small>" : "");
      row.querySelector(".track").setAttribute("aria-label", r.label + ": " + r.a + " to " + r.b);
      var dEl = row.querySelector(".d");
      dEl.className = "d" + (d > 0.05 ? "" : (d < -0.05 ? " neg" : " zero")) + (el._seen ? "" : " wait");
      dEl.textContent = (d > 0 ? "+" : d < 0 ? "−" : "±") + Math.abs(d).toFixed(dp);
      if (!same) {  // start collapsed at Bob's score
        row.querySelector(".bar").style.cssText = "left:" + (r.a / max * 100) + "%;width:0";
        row.querySelector(".dot.b").style.left = row.querySelector(".dot.a").style.left = (r.a / max * 100) + "%";
        row.querySelector(".va").textContent = r.a.toFixed(dp);
        row.querySelector(".vb").textContent = r.a.toFixed(dp);
      }
    });
    el._rows = rows;
    function play() {
      void el.offsetWidth;
      rows.forEach(function (r, i) {
        var row = rowEls[i], lo = Math.min(r.a, r.b), hi = Math.max(r.a, r.b), dp = r.dp != null ? r.dp : dpAll;
        var from = same ? prev[i] : { a: r.a, b: r.a }, delay = i * 70;
        row.querySelector(".bar").style.cssText = "left:" + (lo / max * 100) + "%;width:" + ((hi - lo) / max * 100) + "%";
        row.querySelector(".dot.b").style.left = (r.a / max * 100) + "%";
        var da = row.querySelector(".dot.a"); da.style.left = (r.b / max * 100) + "%"; da.classList.remove("wait");
        tween(row.querySelector(".va"), from.a, r.a, dp, delay, 900);
        tween(row.querySelector(".vb"), from.b, r.b, dp, delay, 1100);
        var dEl = row.querySelector(".d");
        setTimeout(function () { dEl.classList.remove("wait"); }, reduced ? 0 : delay + 700);
      });
    }
    el._pending = play;
    if (el._seen) requestAnimationFrame(play);
    else if (!el._watch) { el._watch = true; whenSeen(el, function () { requestAnimationFrame(el._pending); }); }
  }
  function segmented(el, items, initial, onPick) {
    items.forEach(function (name) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = name; b.setAttribute("aria-pressed", String(name === initial));
      b.addEventListener("click", function () {
        el.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        onPick(name);
      });
      el.appendChild(b);
    });
    onPick(initial);
  }

  // Main results (Sonnet 5.5). Adversarial: PRO, PLUS, MAX Base, MAX Dyn., Overall.
  var HARNESS = ["ASPIRE", "RHO", "GaP", "RALLY-Bob"];
  var ADV = {
    "ASPIRE":    { b: [52.0, 72.9, 66.2, 48.2, 60.7], a: [72.6, 90.5, 84.6, 72.6, 80.6] },
    "RHO":       { b: [39.7, 57.7, 53.4, 37.5, 47.6], a: [55.7, 71.5, 68.4, 52.8, 62.6] },
    "GaP":       { b: [40.1, 56.1, 50.0, 39.6, 47.0], a: [52.6, 69.8, 64.7, 54.3, 60.7] },
    "RALLY-Bob": { b: [55.3, 77.2, 71.1, 57.1, 65.5], a: [76.9, 90.5, 86.9, 77.8, 83.2] }
  };
  var METRICS = ["Overall", "LIBERO-Pro", "LIBERO-Plus", "MAX Base", "MAX Dynamic"];
  var MIDX = { "LIBERO-Pro": 0, "LIBERO-Plus": 1, "MAX Base": 2, "MAX Dynamic": 3, "Overall": 4 };
  segmented($("#adv-metric"), METRICS, "Overall", function (m) {
    var k = MIDX[m];
    dumbbell($("#chart-adv"), HARNESS.map(function (h) {
      return { label: h, sub: h === "RALLY-Bob" ? "ours" : "", a: ADV[h].b[k], b: ADV[h].a[k] };
    }));
  });

  // Cooperative: Spatial, Object, Goal, LIBERO-10.
  var SUITES = ["Spatial", "Object", "Goal", "LIBERO-10"];
  var COOP = {
    "ASPIRE":    { b: [40.0, 10.4, 0.0, 0.0], a: [91.9, 68.9, 60.7, 57.0] },
    "RHO":       { b: [23.0, 0.0, 0.0, 0.0], a: [80.0, 62.2, 54.8, 47.4] },
    "GaP":       { b: [50.4, 11.9, 0.0, 0.0], a: [80.0, 67.4, 10.4, 17.8] },
    "RALLY-Bob": { b: [40.7, 11.1, 0.0, 0.0], a: [91.1, 84.4, 71.1, 60.0] }
  };
  segmented($("#coop-harness"), HARNESS, "ASPIRE", function (h) {
    dumbbell($("#chart-coop"), SUITES.map(function (s, i) {
      return { label: s, sub: s === "LIBERO-10" ? "long-horizon" : "", a: COOP[h].b[i], b: COOP[h].a[i] };
    }));
  });

  // Frontier comparison: overall success and cost.
  (function () {
    var rows = [
      { cls: "fable", label: "Fable 5.2", sub: "Bob only", v: 71.1, usd: "$22.82" },
      { cls: "", label: "Sonnet 5.5", sub: "Bob only", v: 62.3, usd: "" },
      { cls: "alice", label: "Sonnet 5.5", sub: "+ Alice (RALLY)", v: 82.6, usd: "$7.62" }
    ];
    var cost = $("#chart-cost");
    cost.innerHTML = rows.map(function (r, i) {
      return '<div class="cost-row ' + r.cls + '" style="--i:' + i + '"><div class="lbl">' + r.label + "<small>" + r.sub + "</small></div>" +
        '<div><div class="fill" style="width:' + (reduced ? r.v : 0) + '%">' + fmt(r.v) + "</div></div>" +
        '<div class="usd">' + r.usd + "</div></div>";
    }).join("");
    whenSeen(cost, function () {
      void cost.offsetWidth;
      cost.querySelectorAll(".fill").forEach(function (f, i) {
        f.style.width = rows[i].v + "%";
        tween(f, 0, rows[i].v, 1, i * 140, 1300);
      });
    });
  })();

  // RoboTwin 2.0, sorted by gain.
  var RT = [
    ["Adjust Bottle", 63, 72], ["Beat Block Hammer", 57, 86], ["Click Bell", 93, 98], ["Handover Block", 81, 89],
    ["Move Can Pot", 69, 71], ["Move Pillbottle Pad", 24, 25], ["Open Laptop", 98, 98],
    ["Place Container Plate", 40, 87], ["Place Mouse Pad", 61, 87], ["Place Object Scale", 39, 61],
    ["Place Phone Stand", 69, 76], ["Place Shoe", 100, 100], ["Press Stapler", 78, 79], ["Stack Blocks Two", 100, 98]
  ].map(function (r) { return { label: r[0], a: r[1], b: r[2] }; })
   .sort(function (x, y) { return (y.b - y.a) - (x.b - x.a); });
  RT.push({ label: "Average", sub: "14 tasks", a: 69.4, b: 80.5, total: true, dp: 1 });
  dumbbell($("#chart-robotwin"), RT, { int: true });

  // Other models.
  dumbbell($("#chart-sol"), [
    { label: "Spatial", a: 61.3, b: 84.7 }, { label: "Object", a: 66.5, b: 87.9 }, { label: "Goal", a: 70.6, b: 88.7 },
    { label: "All", a: 66.0, b: 87.0, total: true }
  ]);
  dumbbell($("#chart-fable"), [
    { label: "Spatial", a: 38.5, b: 98.5 }, { label: "Object", a: 11.1, b: 83.7 }, { label: "Goal", a: 0.0, b: 67.4 },
    { label: "Average", a: 16.5, b: 83.2, total: true }
  ]);

  /* ---------- Real-robot tables ---------- */
  function rwTable(el, groups, video) {
    var h = "<thead><tr><th>Condition</th><th>Bob only</th><th>+ Alice</th><th></th></tr></thead><tbody>";
    groups.forEach(function (g) {
      if (g.title) h += '<tr><td class="group ' + g.mode + '" colspan="4">' + g.title + "</td></tr>";
      g.rows.forEach(function (r) {
        h += "<tr><td><span class=\"wrapcell\">" + r[0] + "</span></td><td>" + r[1] + "/20</td><td><b>" + r[2] + "/20</b></td><td>" +
          (r[3] === null ? "" : '<button class="watch" type="button" data-video="' + video + '" data-t="' + r[3] + '">▶ Watch</button>') +
          "</td></tr>";
      });
    });
    el.innerHTML = h + "</tbody>";
  }
  rwTable($("#rw-short"), [
    { title: "Adversarial Alice · can in box", mode: "adv", rows: [["Original task", 8, 20, 0], ["Occluded", 0, 14, 15.05], ["Moving target", 0, 20, 36.7]] },
    { title: "Cooperative Alice · new tasks", mode: "coop", rows: [["Different object: strawberry in box", 0, 19, 52.8], ["Different target: can in a bowl", 0, 20, 99.15], ["Different object and target: cup in a bowl", 0, 20, 73.25], ["Different object and target: cup in another cup", 0, 15, 86.15]] }
  ], "short");
  rwTable($("#rw-long"), [
    { title: "", mode: "", rows: [["Original task: replace strawberry with can in a tray", 8, 18, null]] },
    { title: "Adversarial Alice", mode: "adv", rows: [["Occluded", 0, 15, 0], ["Moving target", 0, 16, 39.0]] },
    { title: "Cooperative Alice · new tasks", mode: "coop", rows: [["Different target: replace strawberry with can in a bowl", 3, 17, 81.8], ["Different object: replace can with green tea box in a tray", 0, 14, 120.5]] },
    { title: "Cooperative Alice · starting from task 9 of LIBERO-10", mode: "coop", rows: [["Different object and container: put strawberry in a cabinet and close the door", 0, 12, 158.35]] }
  ], "long");
  document.querySelectorAll(".watch").forEach(function (b) {
    b.addEventListener("click", function () {
      const group=b.dataset.video;
      const i=VIDEOS[group].chapters.findIndex(c=>c.t===Number(b.dataset.t));
      if(i!==-1)choose(group,i);
      $("#video").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    });
  });

  // Reuse the table headers when a narrow layout moves values onto a second line.
  document.querySelectorAll('#cost table, #rw-short, #rw-long').forEach(table => {
    const labels = Array.from(table.tHead.rows[0].cells, cell => cell.textContent);
    table.querySelectorAll('tbody tr').forEach(row => {
      Array.from(row.cells).forEach((cell, i) => {
        if (i && labels[i]) cell.dataset.column = labels[i];
      });
    });
  });

  document.querySelectorAll(".panel tbody").forEach(function (tb) {
    Array.prototype.forEach.call(tb.rows, function (tr, i) { tr.style.setProperty("--i", i); });
  });

  /* ---------- BibTeX copy ---------- */
  $("#copy-bib").addEventListener("click", function () {
    var btn = this, text = $("#bib").textContent;
    var done = function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy"; }, 1600); };
    var fallback = function () {
      var r = document.createRange(); r.selectNodeContents($("#bib"));
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = "Selected";
    };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
  });
})();
