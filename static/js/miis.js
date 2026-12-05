// miis.js: Bob and Alice, the two Mii-style characters of the RALLY teaser, live at the bottom of
// the page and show visitors around. They walk to whatever you hover (a channel, a section, a
// chart) and say a line about it, look at the cursor, wave when clicked, rally a ball when left
// alone on the menu, and Bob dozes off when nobody plays. On phones they sit in a corner and
// speak when a section scrolls into view.
//
// The models are the teaser's 3D kit rebuilt in three.js: the head and hair meshes are exported
// from the kit's own geometry (static/miis/geo.json, made from geo.py) and the faces are the kit's
// expression atlases (4 x 4 cells: 7 expressions, eyes open and closed).
import * as THREE from './vendor/three.module.min.js';

if (!window.__miis) { window.__miis = true; start(); }

async function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compact = () => matchMedia('(hover: none)').matches || innerWidth < 900;
  const BASE = (document.querySelector('script[data-miis-base]') || {}).dataset?.miisBase || 'static/miis/';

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

  // ---------------------------------------------------------------- DOM
  const layer = document.createElement('div');
  layer.className = 'mii-layer';
  layer.innerHTML = '<canvas class="mii-canvas" aria-hidden="true"></canvas>';
  document.body.appendChild(layer);
  const canvas = layer.querySelector('canvas');

  // ---------------------------------------------------------------- data
  let geo;
  try { geo = await (await fetch(BASE + 'geo.json')).json(); } catch (e) { layer.remove(); return; }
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
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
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
    const atlas = texLoader.load(BASE + name + '_face.png');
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

  // ---------------------------------------------------------------- the two characters
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), std(0xdff25a, { roughness: 0.6, emissive: 0xc8e04a, emissiveIntensity: 0.25 }));
  ball.visible = false; scene.add(ball);

  const C = {};
  for (const name of ['bob', 'alice']) {
    const m = buildMii(name);
    scene.add(m.root);
    const tag = document.createElement('span'); tag.className = 'mii-tag'; tag.textContent = name === 'bob' ? 'Bob' : 'Alice'; layer.appendChild(tag);
    const bubble = document.createElement('div'); bubble.className = 'mii-bubble ' + name; bubble.setAttribute('role', 'status'); layer.appendChild(bubble);
    const hit = document.createElement('button'); hit.className = 'mii-hit'; hit.type = 'button';
    hit.setAttribute('aria-label', name === 'bob' ? 'Bob: say hi' : 'Alice: say hi'); layer.appendChild(hit);
    C[name] = Object.assign(m, {
      tag, bubble, hit,
      x: 0, tx: 0, y: 0, yaw: 0, tyaw: 0, walkT: 0, speed: 0,
      act: null, actT: 0, expr: 'neutral', blinkAt: 1 + Math.random() * 3, blinkUntil: 0,
      sayUntil: 0, lookX: 0, lookY: 0, home: 0, swing: -1,
    });
  }
  const B = C.bob, A = C.alice;
  const partner = (m) => (m === B ? A : B);

  // ---------------------------------------------------------------- layout
  let W = 0, H = 0, S = 100, GROUND = 16;
  function layout() {
    W = innerWidth;
    const small = compact();
    H = small ? 190 : 270;
    S = (small ? 92 : 148) / TOP_Y;
    GROUND = small ? 14 : 18;
    renderer.setSize(W, H, false);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    cam.left = 0; cam.right = W; cam.top = H; cam.bottom = 0; cam.updateProjectionMatrix();
    const content = Math.min(W - 48, 1140);
    const margin = (W - content) / 2;
    if (small) { B.home = W - 1.9 * S; A.home = W - 0.8 * S; }
    else {
      B.home = Math.max(0.8 * S, margin / 2);
      A.home = Math.min(W - 0.8 * S, W - margin / 2);
    }
    for (const m of [B, A]) { m.root.scale.setScalar(S); if (!m.placed) { m.x = m.tx = m.home; m.placed = true; } }
    ball.scale.setScalar(0.04 * S);
  }
  layout();
  addEventListener('resize', () => { layout(); goHome(); });

  // ---------------------------------------------------------------- face
  function setFace(m, blink) {
    const k = EXPR[m.expr] * 2 + (blink ? 1 : 0);
    m.atlas.offset.set((k % 4) * 0.25, Math.floor(k / 4) * 0.25);
  }

  // ---------------------------------------------------------------- speech
  function say(m, text, ms) {
    if (!text) return;
    m.bubble.innerHTML = text;
    m.bubble.classList.add('on');
    m.sayUntil = now + (ms || Math.max(2600, text.replace(/<[^>]+>/g, '').split(/\s+/).length * 330 + 1400)) / 1000;
    m.bw = 0;
  }
  function hush(m) { m.bubble.classList.remove('on'); m.sayUntil = 0; }

  // ---------------------------------------------------------------- actions
  function doAct(m, act, dur) { m.act = act; m.actT = 0; m.actDur = dur; }
  function walkTo(m, x) {
    x = Math.max(0.45 * S, Math.min(W - 0.45 * S, x));
    if (reduce) { m.x = m.tx = x; return; }
    m.tx = x;
  }
  function goHome() { if (!rally) { walkTo(B, B.home); walkTo(A, A.home); } }

  // ---------------------------------------------------------------- rally (menu only)
  let rally = null;     // {from, to, t, T, p0, p1}
  function startRally() {
    if (reduce || compact()) return;
    rally = { phase: 'walk' };
    walkTo(B, W * 0.32); walkTo(A, W * 0.68);
    say(B, 'Rally?', 1400); setTimeout(() => say(A, 'Rally!', 1400), 600);
  }
  function stopRally() {
    if (!rally) return;
    rally = null; ball.visible = false; B.swing = A.swing = -1; goHome();
  }
  function launch(from) {
    const to = partner(from);
    const p0 = new THREE.Vector3(); from.sweet.getWorldPosition(p0);
    const p1 = new THREE.Vector3(to.x - Math.sign(to.x - from.x) * 0.55 * S, GROUND + 0.62 * S, 40);
    rally.flight = { from, to, t: 0, T: 0.95 + Math.random() * 0.25, p0, p1, h: (0.9 + Math.random() * 0.5) * S };
    ball.visible = true;
  }

  // ---------------------------------------------------------------- interaction
  let now = 0, last = performance.now(), idleSince = 0, pointer = { x: -1, y: -1 }, dozing = false;
  function poke() {
    idleSince = now;
    if (dozing) { dozing = false; B.expr = 'neutral'; B.act = null; }
  }
  const atMenu = () => { const hero = document.querySelector('.menu'); return hero ? hero.getBoundingClientRect().bottom > innerHeight * 0.55 : false; };

  let hoverEl = null, hoverTimer = 0;
  function speakerFor(el) { const w = el.dataset.mii; return w === 'alice' ? A : w === 'bob' ? B : null; }
  function react(el) {
    const m = speakerFor(el); if (!m) return;
    stopRally();
    const r = el.getBoundingClientRect();
    let x;
    if (compact()) x = m.home;
    else if (r.width < 420) x = r.left + r.width / 2 + (m === B ? -0.35 : 0.35) * S;
    else x = m === B ? r.left - 0.42 * S : r.right + 0.42 * S;
    walkTo(m, x);
    const other = partner(m);
    if (!compact() && Math.abs(other.tx - x) < 0.9 * S) walkTo(other, other.home);
    m.expr = el.dataset.face || (m === A ? 'focused' : 'happy');
    m.exprUntil = now + 4;
    say(m, el.dataset.line);
    if (el.dataset.act) doAct(m, el.dataset.act, el.dataset.act === 'cheer' ? 1.1 : 1.4);
    m.returnAt = now + 7;
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-line]');
    if (el === hoverEl) return;
    hoverEl = el; clearTimeout(hoverTimer);
    if (el) hoverTimer = setTimeout(() => react(el), 220);
  });
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; poke(); }, { passive: true });
  addEventListener('scroll', () => { poke(); if (rally && !atMenu()) stopRally(); }, { passive: true });
  addEventListener('keydown', poke);

  // phones: speak when a section comes into view
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver((es) => {
      if (!compact()) return;
      es.forEach((e) => { if (e.isIntersecting && !seen.has(e.target)) { seen.add(e.target); react(e.target); } });
    }, { threshold: 0.5 });
    document.querySelectorAll('[data-line][data-scroll]').forEach((el) => io.observe(el));
  }

  const HI = {
    bob: ["Hi! I'm Bob, a robotic harness.", 'I write the robot’s code.', 'Alone, I refine by brute force. With Alice, I improve with structure.'],
    alice: ["I'm Alice, Bob's coach!", 'I read Bob’s code to find his weaknesses.', 'Then I propose the scene that breaks it, or the next task to practice.'],
  };
  for (const m of [B, A]) {
    let n = 0;
    m.hit.addEventListener('click', () => {
      poke(); stopRally();
      m.expr = 'cheer'; m.exprUntil = now + 1.6;
      doAct(m, n % 2 ? 'cheer' : 'wave', 1.4);
      say(m, HI[m.name][n++ % HI[m.name].length]);
    });
  }

  // ---------------------------------------------------------------- pose
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const lerp = (a, b, t) => a + (b - a) * t;
  const v3 = new THREE.Vector3();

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
    else if (rally && rally.phase !== 'walk') m.tyaw = (partner(m).x > m.x ? 1 : -1) * 0.95;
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
    else if (rally && rally.phase === 'play') { rh.set(side * 0.3, hipY, 0.14); rk.set(0.45, 0, -side * 1.25); }

    let headYaw = 0, headPitch = 0, headRoll = 0, jump = 0;
    // look at the cursor (not while walking)
    if (!compact() && pointer.x >= 0 && !walking) {
      const hx = m.x, hy = innerHeight - (GROUND + EYE_Y * S);
      headYaw = Math.max(-0.5, Math.min(0.5, (pointer.x - hx) / 600)) - m.yaw * 0.35;
      headPitch = Math.max(-0.35, Math.min(0.25, (pointer.y - hy) / 900));
    }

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
      rh.set(side * 0.12, hipY + 0.06, 0.3); rk.set(-1.45, 0, 0);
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
    m.hR.position.copy(rh); m.hL.position.copy(lh);
    m.racket.rotation.copy(rk);
    if (m.board) m.board.rotation.set(m.act === 'check' ? -0.9 : -0.3, side * 0.3, 0);

    // face
    if (m.exprUntil && now > m.exprUntil) { m.expr = dozing && m === B ? 'tired' : 'neutral'; m.exprUntil = 0; }
    if (now > m.blinkAt) { m.blinkUntil = now + 0.13; m.blinkAt = now + 2.2 + Math.random() * 3.5; }
    setFace(m, (dozing && m === B) || now < m.blinkUntil);

    // HTML: name tag under the feet, bubble over the head, hit box over the body
    const sx = m.x, footY = H - GROUND;   // canvas px from the top
    const top = innerHeight - H;
    m.tag.style.transform = `translate(${sx}px, ${top + footY + 2}px) translate(-50%, 0)`;
    const headTop = top + H - (GROUND + (TOP_Y + 0.1 + jump) * S);
    if (!m.bw && m.bubble.classList.contains('on')) m.bw = m.bubble.offsetWidth;
    const hw = (m.bw || 200) / 2 + 8;
    const bx = Math.max(hw, Math.min(W - hw, sx));
    m.bubble.style.transform = `translate(${bx}px, ${headTop}px) translate(-50%, -100%)`;
    m.bubble.style.setProperty('--tail', (sx - bx) + 'px');
    m.hit.style.transform = `translate(${sx - 0.35 * S}px, ${top + H - GROUND - TOP_Y * S}px)`;
    m.hit.style.width = 0.7 * S + 'px'; m.hit.style.height = TOP_Y * S + 'px';
    if (m.sayUntil && now > m.sayUntil) hush(m);
    if (m.returnAt && now > m.returnAt && !m.sayUntil) { m.returnAt = 0; walkTo(m, m.home); }
  }

  // ---------------------------------------------------------------- loop
  let keepT = 0, checkAt = 6, intro = true;
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = t; return; }
    const dt = Math.min(0.05, (t - last) / 1000); last = t; now += dt;

    // idle behaviour
    const idle = now - idleSince;
    if (!rally && !intro && atMenu() && idle > 6 && !B.sayUntil && !A.sayUntil && !compact()) startRally();
    if (!rally && idle > 28 && !dozing && !B.sayUntil) { dozing = true; B.expr = 'tired'; say(B, 'Zz…', 3000); }
    if (!rally && now > checkAt) { if (!A.act && !A.sayUntil) doAct(A, 'check', 2.2); checkAt = now + 9 + Math.random() * 6; }
    B.keepup = !rally && !dozing && !compact() && idle > 3 && !B.sayUntil && Math.abs(B.tx - B.x) < 2;

    // the rally ball
    if (rally) {
      ball.visible = !!rally.flight;
      if (rally.phase === 'walk' && Math.abs(B.tx - B.x) < 3 && Math.abs(A.tx - A.x) < 3) { rally.phase = 'play'; launchDelay = 0.6; }
      if (rally.phase === 'play') {
        if (!rally.flight) { launchDelay -= dt; if (launchDelay <= 0) { B.swing = 0; rally.next = B; rally.hitIn = 0.22; } }
        if (rally.hitIn !== undefined && rally.hitIn !== null) { rally.hitIn -= dt; if (rally.hitIn <= 0) { launch(rally.next); rally.hitIn = null; } }
        const f = rally.flight;
        if (f) {
          f.t += dt;
          const u = Math.min(1, f.t / f.T);
          ball.position.set(lerp(f.p0.x, f.p1.x, u), lerp(f.p0.y, f.p1.y, u) + Math.sin(u * Math.PI) * f.h, 40);
          if (u > 0.78 && f.to.swing < 0 && !f.swung) { f.to.swing = 0; f.swung = true; }
          if (u >= 1) { rally.flight = null; rally.next = f.to; rally.hitIn = 0.0; rally.count = (rally.count || 0) + 1; }
        }
      }
    } else if (B.keepup) {
      keepT += dt;
      B.sweet.getWorldPosition(v3);
      const u = (keepT % 0.62) / 0.62;
      ball.visible = true;
      ball.position.set(v3.x, v3.y + 0.05 * S + Math.sin(u * Math.PI) * 0.42 * S, v3.z + 30);
    } else if (ball.visible) ball.visible = false;

    pose(B, dt); pose(A, dt);
    renderer.render(scene, cam);
  }
  let launchDelay = 0;

  // intro: they hop in from the sides, as in the teaser
  B.x = -0.8 * S; A.x = W + 0.8 * S; B.tx = B.home; A.tx = A.home;
  if (reduce) { B.x = B.home; A.x = A.home; }
  setTimeout(() => { B.expr = 'happy'; B.exprUntil = now + 2; doAct(B, 'wave', 1.3); say(B, 'Meet Bob.', 2000); }, reduce ? 300 : 1300);
  setTimeout(() => { A.expr = 'happy'; A.exprUntil = now + 2; doAct(A, 'wave', 1.3); say(A, 'Meet Alice, his coach.', 2200); }, reduce ? 900 : 2300);
  setTimeout(() => { intro = false; idleSince = now; }, 4600);
  layer.classList.add('ready');
  requestAnimationFrame((t) => { last = t; frame(t); });
}
