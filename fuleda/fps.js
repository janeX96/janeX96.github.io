// Tryb FPS: strzelba, obrażenia, krew, fikcyjne postacie (kobieta i przechodnie).
// Postacie z nagrania (prawdziwe osoby) NIE są celem: pociski przez nie przechodzą.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MAG = 6;              // naboje w magazynku
const NPC_COUNT = 4;        // ilu przechodniów naraz
const MIN_H = -0.1;         // poniżej tej wysokości jest woda

const PHRASES = ['Basia też idzie?', 'Ładnie?', 'Ale ci zajebię!', 'Dzień dobry!', 'Pan idzie?'];

export function createFps({ scene, camera, ground, walk: W, statics, kick, muted }) {
  // ------------------------------------------------------------------ dźwięk
  let ac = null, master = null, noiseBuf = null, DIST = null;
  function audioStart() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      DIST = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; DIST[i] = (1 + 7) * x / (1 + 7 * Math.abs(x)); }
    }
    ac.resume();
  }
  const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
  function burst(t, dur, freq, q, gain, dest = master, type = 'bandpass') {
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const setPos = (n, p) => {
    if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; }
    else n.setPosition(p.x, p.y, p.z);
  };
  function panner(p, ref = 2.5) {
    const pn = ac.createPanner();
    pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = 1.2;
    setPos(pn, p); pn.connect(master); return pn;
  }
  function sndShot() {
    if (!ac) return; const t = ac.currentTime;
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(6000, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.7);
    g.gain.setValueAtTime(1.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 1.1);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.3);
    og.gain.setValueAtTime(1.3, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(og).connect(master); o.start(t); o.stop(t + 0.4);
  }
  const sndPump = d => { if (ac) { const t = ac.currentTime + d; burst(t, 0.05, 1800, 3, 0.5); burst(t + 0.2, 0.06, 1100, 3, 0.6); } };
  const sndShell = () => { if (ac) { const t = ac.currentTime; burst(t, 0.04, 2600, 4, 0.35); burst(t + 0.06, 0.03, 1400, 4, 0.3); } };
  const sndDry = () => { if (ac) burst(ac.currentTime, 0.03, 3200, 5, 0.45); };
  const sndHit = p => { if (ac) burst(ac.currentTime, 0.14, 380, 1, 1.4, panner(p), 'lowpass'); };
  function updateListener() {
    if (!ac) return;
    const L = ac.listener, p = camera.position, f = V(0, 0, -1).applyQuaternion(camera.quaternion), u = V(0, 1, 0).applyQuaternion(camera.quaternion);
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z;
      L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }

  // Krzyk syntezowany: piła -> przester (chrypa) -> formanty samogłoski „a”, niski głos pół damski, pół męski.
  function scream(npc) {
    const t0 = ac.currentTime + 0.02;
    const env = ac.createGain(); env.gain.value = 0;
    const out = ac.createGain(); out.gain.value = 0.5; env.connect(out).connect(npc.panner);
    const osc = ac.createOscillator(); osc.type = 'sawtooth';
    const pre = ac.createGain(); pre.gain.value = 0.7;
    const sh = ac.createWaveShaper(); sh.curve = DIST;
    osc.connect(pre).connect(sh);
    for (const [f, q, g] of [[760, 5, 1], [1180, 7, 0.55], [2500, 9, 0.25], [3300, 10, 0.12]]) {
      const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * rnd(0.95, 1.05); b.Q.value = q;
      const bg = ac.createGain(); bg.gain.value = g * 3; sh.connect(b).connect(bg).connect(env);
    }
    const ns = noise(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 1900; nf.Q.value = 0.8; ng.gain.value = 0.22;
    ns.connect(nf).connect(ng).connect(env);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = rnd(5, 7); lg.gain.value = 9;
    const jit = ac.createOscillator(), jg = ac.createGain(); jit.frequency.value = rnd(19, 27); jg.gain.value = 5;
    lfo.connect(lg).connect(osc.frequency); jit.connect(jg).connect(osc.frequency);
    const f0 = rnd(170, 215);
    const pattern = npc.hurt ? pick([[1.6], [0.5, 1.4], [0.3, 0.3, 1.3]]) : pick([[0.32, 0.32, 1.1], [0.35, 0.3, 0.9], [0.5, 1.3], [1.4], [0.28, 0.28, 0.28, 1.0]]);
    let t = t0;
    for (const d of pattern) {
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.04);
      env.gain.setValueAtTime(1, t + d - 0.08); env.gain.linearRampToValueAtTime(0, t + d);
      osc.frequency.setValueAtTime(f0 * 1.05, t);
      osc.frequency.linearRampToValueAtTime(f0 * rnd(1.2, 1.38), t + Math.min(0.15, d * 0.4));
      osc.frequency.linearRampToValueAtTime(f0 * (d > 0.6 ? 0.82 : 1.1), t + d);
      t += d + rnd(0.08, 0.16);
    }
    for (const n of [osc, ns, lfo, jit]) { n.start(t0); n.stop(t + 0.05); }
    return t - t0;
  }
  // Kwestie: synteza mowy przeglądarki (polski głos, obniżony).
  let plVoice = null;
  const loadVoices = () => { plVoice = (speechSynthesis.getVoices() || []).find(v => /^pl/i.test(v.lang)) || null; };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
  function say(npc, text) {
    if (muted || !('speechSynthesis' in window)) return 0;
    const d = camera.position.distanceTo(npc.root.position);
    const vol = Math.min(1, 1.3 - d / 30);
    if (vol <= 0.03) return 0;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pl-PL'; if (plVoice) u.voice = plVoice;
    u.pitch = 0.3; u.rate = 1.15; u.volume = vol;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    return 1.4 + text.length * 0.06;
  }

  // ------------------------------------------------------------------ postacie
  const mats = new Map();
  const mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); return mats.get(c); };
  const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 14, 10), CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  const HAIR = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.56);
  function piece(geo, color, sx, sy, sz, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat(color)); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = true; parent.add(m); return m;
  }

  // Niska, gruba, czarne spodnie, biała koszulka z krótkim rękawem, czarne włosy, pulchna głowa, wyłupiaste oczy.
  const WOMAN = { leg: 0.64, th: 0.56, w: 0.5, d: 0.36, belly: true, hr: 0.135, hw: 1.16, eye: 0.034, bulge: 1.0,
    aw: 0.105, arm: 0.5, sleeve: 0.13, lw: 0.17, skin: 0xe2b396, shirt: 0xf2f2ee, pants: 0x161616, shoe: 0x2a2a2a,
    hairC: 0x0b0b0b, hairLong: true, sleeveLong: false };
  const SKIN = [0xe8bfa3, 0xdcae8f, 0xc99474, 0xb07a58, 0xf1cdb3];
  const SHIRT = [0x5a6b3a, 0x7a2e2e, 0x2e4a7a, 0x6b5a3a, 0x8a8a80, 0x3d3d45, 0x9a6a2a, 0x4f2f5a, 0xb8b0a0];
  const PANTS = [0x2b3550, 0x3a3328, 0x222222, 0x4a4a42, 0x3b2a1f];
  const HAIRC = [0x2a1a10, 0x4a3020, 0x111111, 0x8a6a3a, 0x9a9a9a, 0x5a3a1a];
  function randomSpec() {
    const k = rnd(0.92, 1.1);
    return { leg: 0.86 * k, th: 0.6 * k, w: rnd(0.36, 0.46), d: rnd(0.22, 0.3), belly: Math.random() < 0.3,
      hr: rnd(0.11, 0.125), hw: rnd(0.95, 1.08), eye: 0.022, bulge: 0.85, aw: 0.095, arm: 0.6 * k,
      sleeve: 0.15, sleeveLong: Math.random() < 0.6, lw: 0.14, skin: pick(SKIN), shirt: pick(SHIRT),
      pants: pick(PANTS), shoe: 0x1f1a16, hairC: pick(HAIRC), hairLong: Math.random() < 0.25, walk: rnd(1.0, 1.5) };
  }

  const hitMeshes = [];
  function build(s, npc) {
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body); body.position.y = s.leg;
    const torso = new THREE.Group(); body.add(torso);
    piece(BOX, s.shirt, s.w, s.th - 0.16, s.d, 0, 0.16 + (s.th - 0.16) / 2, 0, torso);
    piece(BOX, s.pants, s.w * 0.98, 0.2, s.d * 0.98, 0, 0.08, 0, torso);
    if (s.belly) piece(SPH, s.shirt, s.w * 0.44, s.th * 0.3, s.d * 0.42, 0, s.th * 0.36, s.d * 0.2, torso);
    const head = new THREE.Group(); head.position.y = s.th; body.add(head);
    piece(CYL, s.skin, 0.06, 0.1, 0.06, 0, 0.04, 0, head);
    const r = s.hr, hy = 0.07 + r;
    piece(SPH, s.skin, r * s.hw, r * 1.05, r, 0, hy, 0, head);
    const hair = piece(HAIR, s.hairC, r * s.hw * 1.07, r * 1.12, r * 1.08, 0, hy + 0.005, -0.012, head);
    hair.rotation.x = -0.35;
    if (s.hairLong) piece(BOX, s.hairC, r * s.hw * 1.9, r * 1.25, r * 0.55, 0, hy - r * 0.35, -r * 0.68, head);
    for (const sx of [-1, 1]) {
      const ez = r * 0.8 + s.eye * 0.3 * s.bulge;
      piece(SPH, 0xf4f4ee, s.eye, s.eye, s.eye, sx * r * 0.37, hy + r * 0.12, ez, head);
      piece(SPH, 0x0d0d0d, s.eye * 0.45, s.eye * 0.45, s.eye * 0.4, sx * r * 0.37, hy + r * 0.12, ez + s.eye * 0.75, head);
    }
    piece(BOX, s.skin, r * 0.22, r * 0.3, r * 0.3, 0, hy - r * 0.1, r * 0.97, head);
    piece(BOX, 0x3a1010, r * 0.6, r * 0.12, 0.02, 0, hy - r * 0.5, r * 0.86, head);
    const arms = [], legs = [];
    for (const sx of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(sx * (s.w / 2 + s.aw / 2 + 0.005), s.th - 0.05, 0); body.add(a);
      a.userData.side = sx;
      piece(BOX, s.shirt, s.aw + 0.02, s.sleeve, s.aw + 0.02, 0, -s.sleeve / 2 + 0.02, 0, a);
      const rest = s.arm - s.sleeve;
      piece(BOX, s.sleeveLong ? s.shirt : s.skin, s.aw, rest, s.aw, 0, -s.sleeve - rest / 2, 0, a);
      piece(BOX, s.skin, s.aw * 0.9, 0.09, s.aw, 0, -s.arm - 0.04, 0, a);
      arms.push(a);
      const l = new THREE.Group(); l.position.set(sx * s.w * 0.25, 0.02, 0); body.add(l);
      piece(BOX, s.pants, s.lw, s.leg - 0.06, s.lw * 1.1, 0, -(s.leg - 0.06) / 2, 0, l);
      piece(BOX, s.shoe, s.lw * 1.05, 0.08, s.lw * 1.7, 0, -s.leg + 0.06, 0.04, l);
      legs.push(l);
    }
    const parts = { head, torso, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1] };
    for (const [part, g] of Object.entries(parts))
      g.traverse(m => { if (m.isMesh) { m.userData.hit = { npc, part }; hitMeshes.push(m); } });
    return { root, body, parts, arms, legs };
  }

  const X0 = W.x0, X1 = W.x0 + W.w * W.cell, Z0 = -(W.y0 + W.h * W.cell), Z1 = -W.y0;
  const okH = h => h !== null && h > MIN_H;
  function goodSpot(x, z) {
    const h = ground(x, z);
    if (!okH(h)) return false;
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const g = ground(x + dx, z + dz);
      if (!okH(g) || Math.abs(g - h) > 0.3) return false;
    }
    return true;
  }
  function randomSpot(minDist = 0, near = null, radius = 20) {
    for (let i = 0; i < 300; i++) {
      const x = near ? near.x + rnd(-radius, radius) : rnd(X0, X1);
      const z = near ? near.z + rnd(-radius, radius) : rnd(Z0, Z1);
      if (!goodSpot(x, z)) continue;
      if (Math.hypot(x - camera.position.x, z - camera.position.z) < minDist) continue;
      return V(x, ground(x, z), z);
    }
    return null;
  }

  const npcs = [];
  function spawn(kind) {
    const p = randomSpot(kind === 'woman' ? 15 : 10);
    if (!p) return null;
    const npc = { kind, alive: true, prone: false, limbs: 0, legsLost: 0, torso: 0, dist: rnd(0, 5), target: null,
      heading: rnd(0, TAU), panic: 0, stuck: 0, voiceT: rnd(0.5, 2), deadT: 0, hurt: false };
    npc.s = kind === 'woman' ? WOMAN : randomSpec();
    Object.assign(npc, build(npc.s, npc));
    npc.root.position.copy(p);
    scene.add(npc.root); npcs.push(npc);
    return npc;
  }
  function removeNpc(npc) {
    scene.remove(npc.root);
    npc.root.traverse(m => { const i = hitMeshes.indexOf(m); if (i >= 0) hitMeshes.splice(i, 1); });
    if (npc.panner) npc.panner.disconnect();
    npcs.splice(npcs.indexOf(npc), 1);
  }

  function move(npc, dt) {
    const s = npc.s, p = npc.root.position, woman = npc.kind === 'woman';
    const speed = npc.prone ? (woman ? 0.9 : 0.45) : woman ? 6.2 : npc.panic > 0 ? 4.2 : s.walk;
    if (!npc.target || Math.hypot(npc.target.x - p.x, npc.target.z - p.z) < 0.8 || npc.stuck > 0.5) {
      npc.stuck = 0;
      if (woman) npc.target = randomSpot();
      else if (npc.panic > 0) {
        const away = V(p.x - camera.position.x, 0, p.z - camera.position.z).setLength(15).add(p);
        npc.target = randomSpot(0, away, 8);
      } else npc.target = randomSpot(0, p, 18);
    }
    if (npc.target) {
      const want = Math.atan2(npc.target.x - p.x, npc.target.z - p.z);
      let d = ((want - npc.heading) % TAU + TAU * 1.5) % TAU - Math.PI;
      const turn = (woman ? 7 : 4) * dt;
      npc.heading += Math.max(-turn, Math.min(turn, d));
    }
    const sx = Math.sin(npc.heading), sz = Math.cos(npc.heading), st = speed * dt;
    const h0 = ground(p.x, p.z) ?? p.y, h1 = ground(p.x + sx * st, p.z + sz * st), hl = ground(p.x + sx * 0.4, p.z + sz * 0.4);
    if (okH(h1) && okH(hl) && Math.abs(h1 - h0) < 0.45 && Math.abs(hl - h0) < 0.6) {
      p.x += sx * st; p.z += sz * st; npc.dist += st; npc.stuck = Math.max(0, npc.stuck - dt);
    } else { npc.stuck += dt; npc.heading += 2.5 * dt; }
    const g = ground(p.x, p.z);
    if (g !== null) p.y += (g - p.y) * Math.min(1, dt * 15);
    npc.root.rotation.y = npc.heading;
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  function animate(npc, dt) {
    const { body, arms, legs, s } = npc, k = Math.min(1, dt * 7), woman = npc.kind === 'woman';
    const ph = npc.dist / (s.leg * 1.4) * Math.PI;
    if (!npc.alive) {
      body.rotation.x = lerp(body.rotation.x, npc.deadRot, Math.min(1, dt * 5));
      body.position.y = lerp(body.position.y, s.d / 2 + 0.02, Math.min(1, dt * 5));
      for (const a of arms) { a.rotation.x = lerp(a.rotation.x, npc.deadRot > 0 ? 2.6 : 0.3, k); a.rotation.z = lerp(a.rotation.z, a.userData.side * 1.1, k); }
      for (const l of legs) { l.rotation.x = lerp(l.rotation.x, 0, k); l.rotation.z = lerp(l.rotation.z, 0, k); }
      return;
    }
    if (npc.prone) {
      body.rotation.x = lerp(body.rotation.x, Math.PI / 2, k);
      body.position.y = lerp(body.position.y, s.d / 2 + 0.02, k);
      arms.forEach((a, i) => { a.rotation.x = Math.PI + Math.sin(ph + i * Math.PI) * 0.7; a.rotation.z = a.userData.side * 0.25; });
      legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * 0.25; });
      return;
    }
    const run = woman || npc.panic > 0, amp = run ? 0.95 : 0.5;
    body.rotation.x = lerp(body.rotation.x, run ? 0.22 : 0.04, k);
    body.position.y = s.leg + Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.02);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * amp; });
    arms.forEach((a, i) => {
      if (woman) { a.rotation.x = -2.5 + Math.sin(ph * 0.7 + i * 2) * 0.6; a.rotation.z = a.userData.side * (0.35 + Math.sin(ph + i) * 0.2); }
      else { a.rotation.x = -Math.sin(ph + i * Math.PI) * amp * 0.8; a.rotation.z = a.userData.side * 0.05; }
    });
  }

  // ------------------------------------------------------------------ krew, pył, odcięte części
  const N = 3000, dp = new Float32Array(N * 3), dv = new Float32Array(N * 3), ds = new Float32Array(N), dk = new Uint8Array(N), dl = new Float32Array(N);
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), N);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); drops.frustumCulled = false;
  const BLOOD = new THREE.Color(0x8a0505), DUST = new THREE.Color(0x8a8478), M = new THREE.Matrix4();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) { drops.setMatrixAt(i, ZERO); drops.setColorAt(i, BLOOD); }
  scene.add(drops);
  let dn = 0, colorDirty = false;
  function drop(p, v, kind, size, life = 6) {
    const i = dn; dn = (dn + 1) % N;
    dp.set([p.x, p.y, p.z], i * 3); dv.set([v.x, v.y, v.z], i * 3); ds[i] = size; dk[i] = kind; dl[i] = life;
    drops.setColorAt(i, kind === 1 ? BLOOD : DUST); colorDirty = true;
  }
  const DN = 2000;
  const decals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x4d0303, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), DN);
  decals.frustumCulled = false;
  for (let i = 0; i < DN; i++) decals.setMatrixAt(i, ZERO);
  scene.add(decals);
  let decN = 0;
  function splat(x, y, z, r) {
    M.makeRotationY(rnd(0, TAU)).scale(V(r * rnd(0.7, 1.3), 1, r)).setPosition(x, y + 0.012, z);
    decals.setMatrixAt(decN, M); decN = (decN + 1) % DN; decals.instanceMatrix.needsUpdate = true;
  }
  const rndDir = k => V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(k);
  function bloodBurst(p, dir, n) {
    for (let i = 0; i < n; i++) drop(p, dir.clone().multiplyScalar(rnd(0.3, 2.2)).add(rndDir(1.4)).add(V(0, 1, 0)), 1, rnd(0.015, 0.035));
  }
  function dust(p, n) {
    for (let i = 0; i < 14; i++) drop(p, n.clone().multiplyScalar(rnd(0.5, 1.8)).add(rndDir(0.7)), 2, rnd(0.02, 0.05), rnd(0.3, 0.7));
  }
  function updateDrops(dt) {
    for (let i = 0; i < N; i++) {
      if (!dk[i]) continue;
      const j = i * 3;
      dv[j + 1] -= (dk[i] === 1 ? 9.8 : 1.5) * dt;
      dp[j] += dv[j] * dt; dp[j + 1] += dv[j + 1] * dt; dp[j + 2] += dv[j + 2] * dt;
      dl[i] -= dt;
      const g = ground(dp[j], dp[j + 2]);
      if (dk[i] === 1 && g !== null && dp[j + 1] <= g + 0.01) {
        splat(dp[j], g, dp[j + 2], ds[i] * rnd(1.2, 2.6)); dk[i] = 0;
      } else if (dl[i] <= 0 || dp[j + 1] < -20) dk[i] = 0;
      if (!dk[i]) { drops.setMatrixAt(i, ZERO); continue; }
      const s = ds[i];
      M.makeScale(s, dk[i] === 1 ? s * 1.6 : s, s).setPosition(dp[j], dp[j + 1], dp[j + 2]);
      drops.setMatrixAt(i, M);
    }
    drops.instanceMatrix.needsUpdate = true;
    if (colorDirty) { drops.instanceColor.needsUpdate = true; colorDirty = false; }
  }

  const emitters = [], debris = [];
  function updateEmitters(dt) {
    for (let i = emitters.length - 1; i >= 0; i--) {
      const e = emitters[i];
      e.t += dt;
      if (e.t > e.dur || !e.o.parent) { emitters.splice(i, 1); continue; }
      const f = 1 - e.t / e.dur, beat = 0.4 + 0.6 * Math.max(0, Math.sin(e.t * 7.5)), I = f * beat * e.k;
      e.acc = (e.acc || 0) + dt * 110 * I;
      if (e.acc < 1) continue;
      e.o.updateWorldMatrix(true, false);
      const wp = e.o.localToWorld(e.p.clone()), wd = e.d.clone().transformDirection(e.o.matrixWorld);
      for (; e.acc >= 1; e.acc--)
        drop(wp, wd.clone().multiplyScalar(rnd(0.8, 2.6) * (0.35 + I)).add(rndDir(0.35)), 1, rnd(0.012, 0.03));
    }
  }
  function updateDebris(dt) {
    for (const d of debris) {
      if (d.rest) continue;
      const o = d.o;
      d.v.y -= 9.8 * dt;
      o.position.addScaledVector(d.v, dt);
      o.rotation.x += d.w.x * dt; o.rotation.y += d.w.y * dt; o.rotation.z += d.w.z * dt;
      const g = ground(o.position.x, o.position.z);
      if (g !== null && o.position.y < g + d.r) {
        o.position.y = g + d.r;
        if (d.v.y < -2.5) { d.v.y *= -0.3; d.v.x *= 0.5; d.v.z *= 0.5; d.w.multiplyScalar(0.5); splat(o.position.x, g, o.position.z, 0.08); }
        else { d.rest = true; o.rotation.set(Math.PI / 2, rnd(0, TAU), 0, 'YXZ'); splat(o.position.x, g, o.position.z, 0.12); }
      } else if (o.position.y < -30) d.rest = true;
    }
    while (debris.length > 50) scene.remove(debris.shift().o);
  }

  function detach(npc, part, dir) {
    const g = npc.parts[part];
    if (!g || g.userData.off) return false;
    g.userData.off = true;
    g.traverse(m => { const i = hitMeshes.indexOf(m); if (i >= 0) hitMeshes.splice(i, 1); });
    const s = npc.s, joint = g.position.clone();
    const head = part === 'head', arm = part.startsWith('arm');
    const cr = head ? 0.065 : arm ? s.aw * 0.6 : s.lw * 0.6;
    piece(SPH, 0x5a0606, cr, cr * 0.5, cr, joint.x, joint.y, joint.z, npc.body);
    npc.body.updateWorldMatrix(true, true);
    scene.attach(g);
    debris.push({ o: g, v: dir.clone().multiplyScalar(rnd(2.5, 4.5)).add(V(rnd(-1, 1), rnd(2, 4), rnd(-1, 1))),
      w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), rest: false, r: head ? s.hr : (arm ? s.aw : s.lw) / 2 });
    const dl = head ? V(0, 1, 0) : arm ? V(g.userData.side, 0.6, 0).normalize() : V(0, -1, -0.2).normalize();
    emitters.push({ o: npc.body, p: joint.clone().addScaledVector(dl, 0.02), d: dl, t: 0, dur: head ? 10 : 8, k: head ? 1.4 : 1 });
    emitters.push({ o: g, p: V(), d: V(0, head ? -1 : 1, 0), t: 0, dur: 2.5, k: 0.35 });
    return true;
  }

  let kills = 0;
  function die(npc, dir) {
    npc.alive = false; npc.deadT = 0;
    const fwd = V(Math.sin(npc.heading), 0, Math.cos(npc.heading));
    npc.deadRot = npc.prone ? Math.PI / 2 : (dir.dot(fwd) > 0 ? 1 : -1) * Math.PI / 2;
    if (npc.kind === 'woman' && 'speechSynthesis' in window) speechSynthesis.cancel();
    kills++; hud.kills.textContent = `Zabici: ${kills}`;
  }
  function damage({ npc, part }, point, dir) {
    bloodBurst(point, dir, 30); sndHit(point); marker();
    if (part === 'torso') {
      if (npc.alive) {
        npc.torso++; npc.hurt = true;
        if (npc.torso >= 2 || npc.limbs > 0) die(npc, dir); else npc.panic = 20;
      }
      return;
    }
    const cut = detach(npc, part, dir);
    if (!npc.alive || !cut) return;
    if (part === 'head') { die(npc, dir); return; }
    npc.limbs++; npc.panic = 25; npc.hurt = true; npc.voiceT = Math.min(npc.voiceT, 0.1);
    if (part.startsWith('leg')) { npc.legsLost++; npc.prone = true; npc.target = null; }
  }

  // ------------------------------------------------------------------ strzelba
  const gun = new THREE.Group(); camera.add(gun);
  const GUN0 = V(0.2, -0.21, -0.34);
  gun.position.copy(GUN0);
  const WOOD = 0x6a3d1c, METAL = 0x2c2d31;
  const metal = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.45, metalness: 0.6 });
  const gp = (geo, m, sx, sy, sz, x, y, z, parent = gun) => {
    const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); parent.add(o); return o;
  };
  const stock = gp(BOX, WOOD, 0.045, 0.085, 0.3, 0, -0.04, 0.17); stock.rotation.x = 0.12;
  gp(BOX, WOOD, 0.04, 0.05, 0.08, 0, -0.005, 0.02);
  gp(BOX, metal, 0.052, 0.068, 0.22, 0, 0, -0.1);
  const barrel = gp(CYL, metal, 0.014, 0.62, 0.014, 0, 0.018, -0.5); barrel.rotation.x = Math.PI / 2;
  const tube = gp(CYL, metal, 0.012, 0.46, 0.012, 0, -0.014, -0.42); tube.rotation.x = Math.PI / 2;
  gp(SPH, 0xd8c890, 0.005, 0.005, 0.005, 0, 0.035, -0.8);
  const pump = new THREE.Group(); gun.add(pump); pump.position.z = -0.38;
  gp(BOX, WOOD, 0.05, 0.045, 0.17, 0, -0.018, 0, pump);
  { const l = new THREE.PointLight(0xffe2c0, 0.5, 1.2, 2); l.position.set(0.05, 0.25, 0.1); gun.add(l); }
  const MUZZLE = V(0, 0.018, -0.83);
  const flashLight = new THREE.PointLight(0xffb060, 0, 14, 2); flashLight.position.copy(MUZZLE); gun.add(flashLight);
  const fc = document.createElement('canvas'); fc.width = fc.height = 64;
  { const c = fc.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.position.copy(MUZZLE); flash.visible = false; gun.add(flash);
  gun.traverse(o => { if (o.isMesh) o.renderOrder = 10; });

  let ammo = MAG, state = 'idle', st = 0, recoil = 0, flashT = 0, tilt = 0, bob = 0, started = false, spread = 0;
  const lastCam = V();
  const ray = new THREE.Raycaster(); ray.far = 150;
  function shoot() {
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hit = ray.intersectObjects([...hitMeshes, ...statics], false)[0];
    if (!hit) return;
    if (hit.object.userData.hit) damage(hit.object.userData.hit, hit.point, ray.ray.direction.clone());
    else {
      const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : ray.ray.direction.clone().negate();
      dust(hit.point, n);
    }
  }
  function fire() {
    if (!started) return;
    if (state === 'reload') state = 'idle';
    if (state !== 'idle') return;
    if (ammo <= 0) { sndDry(); reload(); return; }
    ammo--; recoil = 1; flashT = 0.06; spread = 1;
    sndShot(); kick(0.035); shoot();
    state = 'pump'; st = 0; sndPump(0.16);
    updateHud();
  }
  function reload() {
    if (state !== 'idle' || ammo >= MAG) return;
    state = 'reload'; st = 0; updateHud();
  }
  function updateGun(dt) {
    st += dt;
    if (state === 'pump') {
      const x = st < 0.15 ? 0 : st < 0.3 ? (st - 0.15) / 0.15 : st < 0.45 ? 1 - (st - 0.3) / 0.15 : 0;
      pump.position.z = -0.38 + x * 0.09;
      if (st > 0.55) { state = 'idle'; if (ammo === 0) reload(); }
    } else if (state === 'reload' && st >= 0.5) {
      st = 0; ammo++; sndShell(); updateHud();
      if (ammo >= MAG) { state = 'idle'; updateHud(); }
    }
    recoil = Math.max(0, recoil - dt * 6); spread = Math.max(0, spread - dt * 3);
    tilt = lerp(tilt, state === 'reload' ? 1 : 0, Math.min(1, dt * 10));
    const mv = Math.min(6, camera.position.distanceTo(lastCam) / Math.max(dt, 1e-3)); lastCam.copy(camera.position);
    bob += dt * mv * 2.2;
    const ba = Math.min(1, mv / 3) * 0.012;
    gun.position.set(GUN0.x + Math.sin(bob) * ba, GUN0.y - tilt * 0.06 + Math.abs(Math.cos(bob)) * ba - recoil * 0.015, GUN0.z + recoil * 0.07);
    gun.rotation.set(recoil * 0.22 + tilt * 0.2, 0.03, tilt * 0.6);
    flashT -= dt;
    flash.visible = flashT > 0; flash.scale.setScalar(rnd(0.18, 0.3)); flash.material.rotation = rnd(0, TAU);
    flashLight.intensity = flashT > 0 ? 30 : 0;
    hud.cross.style.setProperty('--gap', `${6 + spread * 14}px`);
  }

  // ------------------------------------------------------------------ HUD
  const css = document.createElement('style');
  css.textContent = `
  #fpsHud{position:fixed;inset:0;pointer-events:none;font:bold 15px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 2px #000}
  #fpsCross{position:absolute;left:50%;top:50%;--gap:6px}
  #fpsCross i{position:absolute;background:#5cff5c;box-shadow:0 0 1px #000}
  #fpsCross i:nth-child(1){width:2px;height:8px;left:-1px;bottom:var(--gap)}
  #fpsCross i:nth-child(2){width:2px;height:8px;left:-1px;top:var(--gap)}
  #fpsCross i:nth-child(3){height:2px;width:8px;top:-1px;right:var(--gap)}
  #fpsCross i:nth-child(4){height:2px;width:8px;top:-1px;left:var(--gap)}
  #fpsMark{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;opacity:0;transition:opacity .25s}
  #fpsMark:before,#fpsMark:after{content:"";position:absolute;left:10px;top:0;width:2px;height:22px;background:#ff4040}
  #fpsMark:before{transform:rotate(45deg)}#fpsMark:after{transform:rotate(-45deg)}
  #fpsAmmo{position:absolute;right:18px;bottom:64px;font-size:28px}
  #fpsAmmo small{font-size:14px;opacity:.8}
  #fpsKills{position:absolute;right:18px;top:14px}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'fpsHud'; root.className = 'hidden';
  root.innerHTML = '<div id="fpsCross"><i></i><i></i><i></i><i></i></div><div id="fpsMark"></div><div id="fpsAmmo"></div><div id="fpsKills">Zabici: 0</div>';
  document.body.appendChild(root);
  const hud = { cross: root.querySelector('#fpsCross'), mark: root.querySelector('#fpsMark'), ammo: root.querySelector('#fpsAmmo'), kills: root.querySelector('#fpsKills') };
  function updateHud() {
    hud.ammo.innerHTML = `${'▮'.repeat(ammo)}${'▯'.repeat(MAG - ammo)} ${ammo} <small>/ ∞${state === 'reload' ? ' · przeładowanie' : ''}</small>`;
  }
  let markT = 0;
  function marker() { hud.mark.style.transition = 'none'; hud.mark.style.opacity = 1; markT = 0.12; }
  updateHud();

  // ------------------------------------------------------------------ pętla
  let spawnT = 0, womanT = 0;
  spawn('woman');
  for (let i = 0; i < NPC_COUNT; i++) spawn('npc');

  function update(dt) {
    // populacja: zawsze co najmniej jeden żywy przechodzień, docelowo NPC_COUNT
    const living = npcs.filter(n => n.kind === 'npc' && n.alive).length;
    spawnT -= dt;
    if (living < NPC_COUNT && (spawnT <= 0 || living === 0)) { spawn('npc'); spawnT = 4; }
    if (!npcs.some(n => n.kind === 'woman' && n.alive)) { womanT -= dt; if (womanT <= 0) { spawn('woman'); womanT = 12; } }
    else womanT = 12;
    const dead = npcs.filter(n => !n.alive);
    for (const n of dead) n.deadT += dt;
    if (dead.length > 10) removeNpc(dead[0]);
    for (const n of dead) if (n.deadT > 180) removeNpc(n);

    for (const npc of npcs) {
      if (npc.alive && !npc.freeze) { npc.panic = Math.max(0, npc.panic - dt); move(npc, dt); }
      animate(npc, dt);
      if (npc.kind === 'woman' && npc.alive && ac && started) {
        if (!npc.panner) npc.panner = panner(npc.root.position, 3);
        setPos(npc.panner, V(0, npc.prone ? 0.3 : 1.3, 0).add(npc.root.position));
        npc.voiceT -= dt;
        if (npc.voiceT <= 0) {
          const far = camera.position.distanceTo(npc.root.position) > 70;
          const said = !far && !npc.prone && Math.random() < 0.2 ? say(npc, pick(PHRASES)) : 0;
          npc.voiceT = said || (far ? 1 : scream(npc) + rnd(0.15, 0.9));
        }
      }
    }
    updateEmitters(dt); updateDrops(dt); updateDebris(dt); updateGun(dt); updateListener();
    if (markT > 0 && (markT -= dt) <= 0) { hud.mark.style.transition = ''; hud.mark.style.opacity = 0; }
  }

  return {
    start() { audioStart(); started = true; root.classList.remove('hidden'); updateHud(); },
    update, fire, reload,
    debug: { npcs, hitMeshes, spawn, damage, get ammo() { return ammo; } },
  };
}
