// Tryb FPS: strzelba, obrażenia, krew, fikcyjne postacie (kobieta i przechodnie).
// Postacie z nagrania (prawdziwe osoby) NIE są celem: pociski przez nie przechodzą.
import * as THREE from 'three';
import * as POST from './postacie.js';      // nowe postacie NPC: manekin z zawiasami, ubrania jako osobne warstwy

const TAU = Math.PI * 2;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NPC_COUNT = 4;        // ilu przechodniów naraz (na Fuledzie; mapa testowa ustawia więcej)
const MIN_H = -0.1;         // poniżej tej wysokości jest woda

const APT_ROUTE = [[6.4, 4.6], [6.4, 7.0], [5.9, 8.6], [5.9, 9.4], [5.88, 10.0], [5.88, 12.85], [7.2, 12.85], [7.4, 11.7], [9.5, 11.7], [10.3, 11.4]];   // wejście do mieszkania (x, y Blendera): drzwi, od razu schody prosto w górę, obok otworu do pokoju
const PHRASES = ['Basia też idzie?', 'Ładnie?', 'Ale ci zajebię!', 'Dzień dobry!', 'Pan idzie?'];

export function createFps({ scene, camera, ground, walk: W, statics, muted, shootables = [], area = null }) {
  // Gra sieciowa (net.js): net = haki do wysyłania zdarzeń; players = kapsuły trafień innych graczy.
  // remote = true u gościa: postacie liczy host, tu są tylko ich kopie (puppet).
  let net = null, remote = false, credit = null, quietFx = false;
  const players = [];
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

  // Basia. Krzyk syntezowany: piła -> lekki przester (chrypa) -> formanty samogłoski „a”.
  // Jeden stały głos: wysokość i barwa są wspólne dla każdego krzyku (niski, zdarty kobiecy głos).
  const VOICE = { f0: 330, formants: [[1000, 6, 1], [1500, 8, 0.7], [2950, 10, 0.3], [4100, 12, 0.12]] };
  let basiaCicho = false;          // plakat WANTED na tablicy: wycisza Basię (krzyk, kwestie, jęki)
  function scream(npc) {
    const t0 = ac.currentTime + 0.02;
    const env = ac.createGain(); env.gain.value = 0;
    const out = ac.createGain(); out.gain.value = 0.22; env.connect(out).connect(npc.panner);
    const osc = ac.createOscillator(); osc.type = 'sawtooth';
    const pre = ac.createGain(); pre.gain.value = 0.28;
    const sh = ac.createWaveShaper(); sh.curve = DIST;
    osc.connect(pre).connect(sh);
    for (const [f, q, g] of VOICE.formants) {
      const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
      const bg = ac.createGain(); bg.gain.value = g * 3; sh.connect(b).connect(bg).connect(env);
    }
    const ns = noise(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 1900; nf.Q.value = 0.8; ng.gain.value = 0.07;
    ns.connect(nf).connect(ng).connect(env);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 6; lg.gain.value = 10;
    const jit = ac.createOscillator(), jg = ac.createGain(); jit.frequency.value = 23; jg.gain.value = 3;
    lfo.connect(lg).connect(osc.frequency); jit.connect(jg).connect(osc.frequency);
    const f0 = VOICE.f0;
    const pattern = npc.hurt ? pick([[1.6], [0.5, 1.4], [0.3, 0.3, 1.3]]) : pick([[0.32, 0.32, 1.1], [0.35, 0.3, 0.9], [0.5, 1.3], [1.4], [0.28, 0.28, 0.28, 1.0]]);
    let t = t0;
    for (const d of pattern) {
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.04);
      env.gain.setValueAtTime(1, t + d - 0.08); env.gain.linearRampToValueAtTime(0, t + d);
      osc.frequency.setValueAtTime(f0 * 1.05, t);
      osc.frequency.linearRampToValueAtTime(f0 * 1.3, t + Math.min(0.15, d * 0.4));
      osc.frequency.linearRampToValueAtTime(f0 * (d > 0.6 ? 0.92 : 1.12), t + d);
      t += d + rnd(0.08, 0.16);
    }
    for (const n of [osc, ns, lfo, jit]) { n.start(t0); n.stop(t + 0.05); }
    return t - t0;
  }
  // Kwestie: synteza mowy przeglądarki (polski głos, obniżony).
  let plVoice = null;
  const loadVoices = () => {           // stały, kobiecy polski głos (ten sam przy każdej kwestii)
    const pl = (speechSynthesis.getVoices() || []).filter(v => /^pl/i.test(v.lang));
    plVoice = pl.find(v => /paulina|zosia|ewa|agnieszka|female|kobi|google/i.test(v.name)) || pl[0] || null;
  };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
  function say(npc, text) {
    if (muted || basiaCicho || !('speechSynthesis' in window)) return 0;
    const d = camera.position.distanceTo(npc.root.position);
    const vol = Math.min(0.5, 0.65 - d / 50);
    if (vol <= 0.03) return 0;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pl-PL'; if (plVoice) u.voice = plVoice;
    u.pitch = 1.1; u.rate = 1.1; u.volume = vol;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    return 1.4 + text.length * 0.06;
  }

  // ------------------------------------------------------------------ postacie
  const mats = new Map();
  const mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); return mats.get(c); };
  const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 14, 10), CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  SPH.userData.wspolna = BOX.userData.wspolna = CYL.userData.wspolna = true;
  function piece(geo, color, sx, sy, sz, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat(color)); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = true; parent.add(m); return m;
  }

  // Postacie budowane przez postacie.js (ten sam system co kreator postacie/kreator_postaci.html).
  // Basia: niska, gruba, czarne spodnie, biała koszulka z krótkim rękawem, czarne włosy, wyłupiaste oczy.
  const hitMeshes = [];
  function build(s, npc) {
    const def = POST.generuj(s.opis), model = POST.zbuduj(def, s.opis, { glowaNR: 48, glowaNC: 64 }), k = model.kosci, w = def.wym, H = def.H;
    // wymiary używane przez ruch, upadek i odcięte części
    Object.assign(s, { leg: w.LL, d: Math.max(w.cd, w.pd) + 2 * w.o2, w: w.cw, hr: .07 * H, aw: 2 * (w.ra0 + w.o2), lw: 2 * (w.rt0 + w.o1) });
    const gb = s.opis.garb || 0;          // przygarbienie: stała poza kręgosłupa
    k.spine.rotation.x = .22 * gb; k.chest.rotation.x = .2 * gb; k.neck.rotation.x = -.25 * gb; k.head.rotation.x = -.12 * gb;
    model.root.traverse(m => { if (m.isMesh) m.castShadow = true; });
    // ten sam układ co wcześniej: body = biodra, ramię = kość ramienia (łokieć = przedramię), noga = udo (kolano = podudzie)
    const arms = ['L', 'R'].map(L => { const a = k[`upper_arm.${L}`]; a.userData.side = L === 'L' ? 1 : -1; a.userData.elbow = k[`forearm.${L}`]; return a; });
    const legs = ['L', 'R'].map(L => { const l = k[`thigh.${L}`]; l.userData.knee = k[`shin.${L}`]; return l; });
    const parts = { head: k.neck, torso: k.chest, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1] };
    // trafienia: niewidoczne kapsuły na kościach (ubrania i ciało nie biorą udziału w raycaście)
    for (const m of POST.strefyTrafien(model)) { m.userData.hit = { npc, part: m.userData.strefa }; hitMeshes.push(m); }
    return { root: model.root, body: k.hips, parts, arms, legs, model };
  }
  // ograniczenia zawiasów (jak w kreatorze): kąt poza zakresem idzie do bliższej granicy
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function clampKat(a, lo, hi) {
    a = wrap(a); if (a >= lo && a <= hi) return a;
    const d = x => Math.abs(wrap(a - x)); return d(lo) < d(hi) ? lo : hi;
  }
  function limituj(npc) {
    for (const b of [...npc.arms, ...npc.legs, ...npc.arms.map(a => a.userData.elbow), ...npc.legs.map(l => l.userData.knee)]) {
      const l = POST.LIMITY[b.name]; if (!l || b.userData.off) continue;
      b.rotation.x = clampKat(b.rotation.x, l[0], l[1]); b.rotation.z = clampKat(b.rotation.z, l[2], l[3]);
    }
  }

  // obszar, w którym pojawiają się postacie (Blender x, y); domyślnie cała siatka
  let npcCount = NPC_COUNT, womanOn = true, spawnMin = 10;
  let X0 = area ? area.x0 : W.x0, X1 = area ? area.x1 : W.x0 + W.w * W.cell, Z0 = area ? -area.y1 : -(W.y0 + W.h * W.cell), Z1 = area ? -area.y0 : -W.y0;
  const okH = h => h !== null && h > MIN_H;
  function goodSpot(x, z) {
    const h = ground(x, z);
    if (!okH(h) || h > 0.8) return false;                 // tylko na zewnątrz (mieszkanie i wnęka są wyżej)
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const g = ground(x + dx, z + dz);
      if (!okH(g) || Math.abs(g - h) > 0.3) return false;
    }
    return true;
  }
  function setArea(a) { X0 = a.x0; X1 = a.x1; Z0 = -a.y1; Z1 = -a.y0; }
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
  let nidN = 1;
  function spawn(kind) {
    const p = randomSpot(kind === 'woman' ? 15 : spawnMin);
    if (!p) return null;
    const npc = { nid: nidN++, kind, alive: true, prone: false, limbs: 0, legsLost: 0, torso: 0, dist: rnd(0, 5), target: null,
      heading: rnd(0, TAU), panic: 0, stuck: 0, voiceT: rnd(0.5, 2), deadT: 0, hurt: false };
    npc.s = { opis: kind === 'woman' ? POST.BASIA : POST.losowyOpis(), walk: rnd(1.0, 1.5) };
    Object.assign(npc, build(npc.s, npc));
    npc.root.position.copy(p); npc.root.rotation.y = npc.heading;
    scene.add(npc.root); npcs.push(npc);
    npc.root.updateMatrixWorld(true);
    for (const pl of npc.model.plachty) { scene.add(pl.mesh); POST.startPlachty(pl, npc.model); }
    return npc;
  }
  function removeNpc(npc) {
    scene.remove(npc.root); POST.zwolnij(npc.root);
    for (const pl of npc.model.plachty) { scene.remove(pl.mesh); pl.mesh.geometry.dispose(); }
    npc.root.traverse(m => { const i = hitMeshes.indexOf(m); if (i >= 0) hitMeshes.splice(i, 1); });
    if (npc.panner) npc.panner.disconnect();
    npcs.splice(npcs.indexOf(npc), 1);
  }

  function move(npc, dt) {
    const s = npc.s, p = npc.root.position, woman = npc.kind === 'woman';
    const speed = npc.rolling ? 0.7 : npc.prone ? (woman ? 0.9 : 0.45) : npc.route ? (woman ? 2.6 : s.walk) : woman ? 6.2 : npc.panic > 0 ? 4.2 : s.walk;
    if (npc.rolling && (npc.rollT += dt) > 60) { die(npc, V(0, -1, 0)); return; }   // bez rąk i nóg: turla się najwyżej minutę
    // wizyta w mieszkaniu: trasa przez schodki, wnękę, drzwi i schody (tam i z powrotem)
    if (npc.route) {
      if (npc.wait > 0) { npc.wait -= dt; npc.root.rotation.y = npc.heading; return; }
      const wp = npc.route[0];
      if (Math.hypot(wp.x - p.x, wp.z - p.z) < 0.3) {
        npc.route.shift();
        if (!npc.route.length) {
          if (npc.inside) { npc.route = null; npc.inside = false; npc.target = null; }
          else { npc.inside = true; npc.wait = rnd(4, 10); npc.route = APT_ROUTE.slice().reverse().map(([x, y]) => V(x, 0, -y)); }
          return;
        }
      }
      npc.target = npc.route ? npc.route[0] : null;
    } else if (!npc.prone && npc.alive && !npc.panic && Math.random() < dt * (npc.kind === 'woman' ? 0.02 : 0.012) && Math.hypot(p.x - 6.5, -p.z - 4.6) < 18) {
      npc.route = APT_ROUTE.map(([x, y]) => V(x, 0, -y)); npc.inside = false; npc.stuck = 0;     // czasem idzie do mieszkania
    }
    if (npc.route && npc.stuck > 2) { npc.route = null; npc.inside = false; npc.target = null; }
    if (!npc.route && (!npc.target || Math.hypot(npc.target.x - p.x, npc.target.z - p.z) < 0.8 || npc.stuck > 0.5)) {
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
      const turn = (woman || npc.route ? 7 : 4) * dt;
      npc.heading += Math.max(-turn, Math.min(turn, d));
    }
    const mh = npc.rolling ? npc.heading + Math.PI / 2 : npc.heading;     // turlanie: ruch w bok, wzdłuż osi ciała
    const sx = Math.sin(mh), sz = Math.cos(mh), st = speed * dt;
    const h0 = ground(p.x, p.z, p.y) ?? p.y, h1 = ground(p.x + sx * st, p.z + sz * st, p.y), hl = ground(p.x + sx * 0.4, p.z + sz * 0.4, p.y);
    // szerokość ciała: punkty z boku przed postacią też muszą być wolne (inaczej ramiona wchodzą w ściany)
    const wide = npc.route ? 0.0 : 0.24, hs1 = ground(p.x + sx * 0.3 + sz * wide, p.z + sz * 0.3 - sx * wide, p.y), hs2 = ground(p.x + sx * 0.3 - sz * wide, p.z + sz * 0.3 + sx * wide, p.y);
    if (okH(h1) && okH(hl) && okH(hs1) && okH(hs2) && Math.abs(h1 - h0) < 0.45 && Math.abs(hl - h0) < 0.6) {
      p.x += sx * st; p.z += sz * st; npc.dist += st; npc.stuck = Math.max(0, npc.stuck - dt);
      if (npc.rolling) npc.roll -= st / (s.d / 2 + 0.04);
    } else { npc.stuck += dt; npc.heading += 2.5 * dt; }
    const g = ground(p.x, p.z, p.y);
    if (g !== null) p.y += (g - p.y) * Math.min(1, dt * 15);
    npc.root.rotation.y = npc.heading;
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  function bend(npc, knee, elbow, ph, k) {
    npc.legs.forEach((l, i) => { if (l.userData.off) return; const kn = l.userData.knee; kn.rotation.x = lerp(kn.rotation.x, typeof knee === 'number' ? knee : knee(i), k); });
    npc.arms.forEach((a, i) => { if (a.userData.off) return; const el = a.userData.elbow; el.rotation.x = lerp(el.rotation.x, typeof elbow === 'number' ? elbow : elbow(i), k); });
  }
  function animate(npc, dt) { animateRaw(npc, dt); limituj(npc); }
  function animateRaw(npc, dt) {
    const { body, arms, legs, s } = npc, k = Math.min(1, dt * 7), woman = npc.kind === 'woman';
    const ph = npc.dist / (s.leg * 1.4) * Math.PI;
    const run = npc.alive && !npc.prone && (woman || npc.panic > 0);
    if (!npc.alive || npc.knock > 0) bend(npc, 0.15, -0.25, ph, k);
    else if (npc.prone) bend(npc, i => 0.2 + Math.max(0, Math.sin(ph + i * Math.PI)) * 0.5, -0.7, ph, 1);
    else bend(npc, i => 0.1 + Math.max(0, Math.sin(ph + i * Math.PI + 1.3)) * (run ? 1.3 : 0.75),
      i => woman ? -0.6 + Math.sin(ph + i) * 0.3 : -(run ? 1.3 : 0.25) - Math.max(0, -Math.sin(ph + i * Math.PI)) * 0.3, ph, 1);
    if (!npc.alive || npc.knock > 0) {
      body.rotation.x = lerp(body.rotation.x, npc.deadRot, Math.min(1, dt * 5));
      body.position.y = lerp(body.position.y, s.d / 2 + 0.02, Math.min(1, dt * 5));
      for (const a of arms) { a.rotation.x = lerp(a.rotation.x, npc.deadRot > 0 ? 2.6 : 0.3, k); a.rotation.z = lerp(a.rotation.z, a.userData.side * 1.1, k); }
      for (const l of legs) { l.rotation.x = lerp(l.rotation.x, 0, k); l.rotation.z = lerp(l.rotation.z, 0, k); }
      return;
    }
    if (npc.rolling) {
      body.rotation.x = lerp(body.rotation.x, Math.PI / 2, k); body.rotation.y = npc.roll;
      body.position.y = lerp(body.position.y, s.d / 2 + 0.02, k);
      return;
    }
    if (npc.prone) {
      body.rotation.x = lerp(body.rotation.x, Math.PI / 2, k);
      body.position.y = lerp(body.position.y, s.d / 2 + 0.02, k);
      arms.forEach((a, i) => { a.rotation.x = Math.PI + Math.sin(ph + i * Math.PI) * 0.7; a.rotation.z = a.userData.side * 0.25; });
      legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * 0.25; });
      return;
    }
    const amp = run ? 0.95 : 0.5;
    body.rotation.x = lerp(body.rotation.x, run ? 0.22 : 0.04, k);
    body.position.y = s.leg + Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.02);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * amp; });
    arms.forEach((a, i) => {
      if (woman) { a.rotation.x = -2.05 + Math.sin(ph * 0.7 + i * 2) * 0.45; a.rotation.z = a.userData.side * (0.35 + Math.sin(ph + i) * 0.2); }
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
    if (net && !remote && !quietFx) net.blood(p, dir, n, credit);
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
      const g = ground(dp[j], dp[j + 2], dp[j + 1]);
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
      let g = ground(o.position.x, o.position.z, o.position.y);
      if (g === null) g = d.lastG ?? 0; else d.lastG = g;      // poza siatką chodzenia: ostatni znany grunt
      if (o.position.y < g + d.r) {
        o.position.y = g + d.r;
        if (d.v.y < -2.5) { d.v.y *= -0.3; d.v.x *= 0.5; d.v.z *= 0.5; d.w.multiplyScalar(0.5); splat(o.position.x, g, o.position.z, 0.08); }
        else if (Math.hypot(d.v.x, d.v.z) > 0.6) { d.v.y = 0; d.v.x *= 0.85; d.v.z *= 0.85; d.w.multiplyScalar(0.9); }   // sunie i koziołkuje po ziemi
        else { d.rest = true; o.rotation.set(Math.PI / 2, rnd(0, TAU), 0, 'YXZ'); splat(o.position.x, g, o.position.z, 0.12); }
      }
    }
    while (debris.length > 50) {
      const d = debris.shift(); scene.remove(d.o); POST.zwolnij(d.o);
      d.o.traverse(m => { const i = debrisMeshes.indexOf(m); if (i >= 0) debrisMeshes.splice(i, 1); });
    }
  }

  const debrisMeshes = [];
  function kickDebris(d, point, dir) {          // pocisk odrzuca oderwaną część ciała
    d.rest = false;
    d.v.set(dir.x, Math.max(0, dir.y), dir.z).normalize().multiplyScalar(rnd(4, 6.5)).add(V(rnd(-0.6, 0.6), rnd(2.5, 4), rnd(-0.6, 0.6)));
    d.w.set(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12));
    bloodBurst(point, dir, 10); sndHit(point);
  }
  function detach(npc, part, dir) {
    const g = npc.parts[part];
    if (!g || g.userData.off) return false;
    g.userData.off = true;
    g.traverse(m => { const i = hitMeshes.indexOf(m); if (i >= 0) hitMeshes.splice(i, 1); });
    const s = npc.s, joint = g.position.clone(), base = g.parent;      // kikut na kości, z której część odpadła
    const head = part === 'head', arm = part.startsWith('arm');
    const cr = head ? 0.065 : arm ? s.aw * 0.6 : s.lw * 0.6;
    piece(SPH, 0x5a0606, cr, cr * 0.5, cr, joint.x, joint.y, joint.z, base);
    npc.root.updateWorldMatrix(true, true);
    scene.attach(g);
    // ubranie tej części (rękaw, nogawka) leci razem z nią; nogawka przestaje trzymać się bioder
    const ubr = npc.model.ubrania[part] || [], bi = npc.model.bi;
    for (const m of ubr) {
      if (!arm && !head) { const si = m.geometry.attributes.skinIndex, bt = bi[g.name]; for (let i = 0; i < si.array.length; i++) if (si.array[i] === bi.hips) si.array[i] = bt; si.needsUpdate = true; }
      g.add(m);
    }
    const deb = { o: g, v: dir.clone().multiplyScalar(rnd(2.5, 4.5)).add(V(rnd(-1, 1), rnd(2, 4), rnd(-1, 1))),
      w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), rest: false, r: head ? s.hr : (arm ? s.aw : s.lw) / 2 };
    debris.push(deb);
    g.traverse(m => { if (m.isMesh) { m.userData.hit = null; m.userData.deb = deb; debrisMeshes.push(m); } });
    const dl = head ? V(0, 1, 0) : arm ? V(g.userData.side, 0.6, 0).normalize() : V(0, -1, -0.2).normalize();
    emitters.push({ o: base, p: joint.clone().addScaledVector(dl, 0.02), d: dl, t: 0, dur: head ? 10 : 8, k: head ? 1.4 : 1 });
    emitters.push({ o: g, p: V(), d: V(0, head ? -1 : 1, 0), t: 0, dur: 2.5, k: 0.35 });
    return true;
  }

  let kills = 0, basiaKills = 0;
  const showKills = () => { hud.kills.textContent = `Zabici: ${kills} · Basia: ${basiaKills}`; };
  function die(npc, dir, cause) {
    deathCry(npc, cause);
    npc.alive = false; npc.deadT = 0;
    const fwd = V(Math.sin(npc.heading), 0, Math.cos(npc.heading));
    npc.deadRot = npc.prone ? Math.PI / 2 : (dir.dot(fwd) > 0 ? 1 : -1) * Math.PI / 2;
    if (npc.kind === 'woman' && 'speechSynthesis' in window) speechSynthesis.cancel();
    if (credit && net) { net.npcKill(credit, npc.kind === 'woman'); return; }
    kills++; if (npc.kind === 'woman') basiaKills++; showKills();
  }
  // Potrącenie: < 4 m/s przewraca, 4–8 zabija (plama krwi), od 8 m/s urywa kończyny, im szybciej tym więcej.
  function hitByCar(npc, speed, vel) {
    if ((npc.carCool || 0) > 0) return false;
    npc.carCool = 0.5;
    if (npc.puppet) {          // gość: potrącenie liczy host
      bloodBurst(npc.root.position.clone().add(V(0, 1, 0)), V(vel.x, 0, vel.z).normalize(), 10); sndHit(npc.root.position);
      net?.hitNpc({ nid: npc.nid, kind: 'car', speed, vel: [vel.x, vel.z] });
      return true;
    }
    const dir = V(vel.x, 0, vel.z).normalize(), p = npc.root.position;
    const chest = p.clone().add(V(0, npc.prone || !npc.alive ? 0.3 : 1.1, 0));
    bloodBurst(chest, dir, speed < 4 ? 6 : 25 + speed * 3); sndHit(chest);
    npc.slide = dir.clone().multiplyScalar(speed * (npc.alive ? 0.7 : 0.4));
    if (npc.alive && speed < 4) {
      npc.knock = 3.5; npc.panic = 25; npc.hurt = true;
      const fwd = V(Math.sin(npc.heading), 0, Math.cos(npc.heading));
      npc.deadRot = (dir.dot(fwd) > 0 ? 1 : -1) * Math.PI / 2;
      pain(npc);
      return true;
    }
    if (npc.alive) {
      die(npc, dir, 'body');
      const g = ground(p.x, p.z, p.y) ?? p.y;
      for (let i = 0; i < 4; i++) splat(p.x + rnd(-0.4, 0.4) + dir.x * 0.5, g, p.z + rnd(-0.4, 0.4) + dir.z * 0.5, rnd(0.3, 0.6));
      npc.pool = 1.5;     // kałuża rośnie jeszcze chwilę pod ciałem
    }
    if (speed >= 8) {
      const n = speed >= 14 ? 5 : speed >= 11 ? 3 : speed >= 9.5 ? 2 : 1;
      const order = ['legL', 'legR', 'armL', 'armR', 'head'].sort(() => Math.random() - 0.5);
      if (speed >= 11 && order.indexOf('head') >= n) order.splice(n - 1, 0, 'head');
      let cut = 0;
      for (const part of order) {
        if (cut >= n) break;
        if (detach(npc, part, dir)) {
          cut++;
          const d = debris[debris.length - 1];
          d.v.copy(dir).multiplyScalar(speed * rnd(0.6, 1.1)).add(V(rnd(-1.5, 1.5), rnd(2, 5), rnd(-1.5, 1.5)));
        }
      }
    }
    return true;
  }
  // gość trafia kopię postaci: krew i znacznik od razu, skutki liczy host (wracają w stanie postaci)
  function puppetHit({ npc, part }, point, dir, kind) {
    bloodBurst(point, dir, kind === 'bat' ? 8 : 22); if (kind === 'shot') sndHit(point); marker();
    net?.hitNpc({ nid: npc.nid, kind, part, p: [point.x, point.y, point.z], d: [dir.x, dir.y, dir.z] });
  }
  // host: trafienie postaci zgłoszone przez gościa (from = jego numer, dostaje zabójstwo)
  function applyNpcHit(m, from) {
    const npc = npcs.find(n => n.nid === m.nid && !n.puppet); if (!npc) return;
    credit = from;
    try {
      if (m.kind === 'car') hitByCar(npc, m.speed, V(m.vel[0], 0, m.vel[1]));
      else {
        const point = V(...m.p), dir = V(...m.d);
        if (m.kind === 'shot') damage({ npc, part: m.part }, point, dir); else meleeHit({ npc, part: m.part }, point, dir, m.kind);
      }
    } finally { credit = null; }
  }
  function damage({ npc, part }, point, dir) {
    bloodBurst(point, dir, 30); sndHit(point); marker();
    if (part === 'torso') {
      if (npc.alive) {
        npc.torso++; npc.hurt = true;
        if (npc.torso >= 2 || npc.limbs > 0) die(npc, dir, 'body'); else { npc.panic = 20; pain(npc); }
      }
      return;
    }
    const cut = detach(npc, part, dir);
    if (!npc.alive || !cut) return;
    if (part === 'head') { die(npc, dir, 'head'); return; }      // strzał w głowę: bez jęku
    limbOff(npc, part, dir); pain(npc);
  }

  // ------------------------------------------------------------------ bronie
  const WOOD = 0x6a3d1c;
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c2d31, roughness: 0.45, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.6, metalness: 0.3 });
  const gp = (parent, geo, m, sx, sy, sz, x, y, z, rx = 0) => {
    const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
    o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.x = rx; parent.add(o); return o;
  };
  const rig = new THREE.Group(); camera.add(rig);
  { const l = new THREE.PointLight(0xffe2c0, 0.5, 1.2, 2); l.position.set(0.05, 0.25, 0.1); camera.add(l); }
  const fc = document.createElement('canvas'); fc.width = fc.height = 64;
  { const c = fc.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.visible = false;
  const flashLight = new THREE.PointLight(0xffb060, 0, 14, 2);

  // hip = pozycja z biodra, ads = celowanie (przyrządy na środku ekranu), punch = podbicie kamery na strzał (rad)
  const WEAPONS = [
    { name: 'Strzelba', mag: 6, auto: false, delay: 0.36, reload: 'shell', shellT: 0.4, punch: 0.075, yawJ: 0.012,
      spread0: 0, spreadK: 0, kick: 0.07, fov: 52, hip: V(0.2, -0.21, -0.34), ads: V(0, -0.040, -0.27), muzzle: V(0, 0.018, -0.83),
      snd: [6000, 220, 1.0, 1.5, 120, 1.3] },
    { name: 'Pistolet', mag: 12, auto: false, delay: 0.15, reload: 'mag', reloadT: 1.3, punch: 0.022, yawJ: 0.006,
      spread0: 0.004, spreadK: 0.012, kick: 0.035, fov: 52, hip: V(0.16, -0.17, -0.33), ads: V(0, -0.048, -0.3), muzzle: V(0, 0.022, -0.17),
      snd: [7500, 600, 0.35, 1.1, 170, 0.6] },
    { name: 'M4', mag: 30, auto: true, delay: 0.09, reload: 'mag', reloadT: 2.1, punch: 0.012, yawJ: 0.009,
      spread0: 0.003, spreadK: 0.025, kick: 0.025, fov: 48, hip: V(0.18, -0.2, -0.3), ads: V(0, -0.075, -0.32), muzzle: V(0, 0.006, -0.62),
      snd: [8500, 500, 0.3, 1.0, 140, 0.75] },
    { name: 'Snajperka', mag: 5, auto: false, delay: 1.1, cycle: true, reload: 'mag', reloadT: 2.6, punch: 0.06, yawJ: 0.01,
      spread0: 0, spreadK: 0, hipSpread: 0.035, kick: 0.06, fov: 12, scope: true, hip: V(0.19, -0.2, -0.32), ads: V(0, -0.09, -0.2),
      muzzle: V(0, 0.01, -0.95), snd: [5000, 180, 1.4, 1.7, 90, 1.5] },
    { name: 'Kij baseballowy', melee: 'bat', mag: 1, auto: false, delay: 0.6, punch: 0, yawJ: 0, spread0: 0, spreadK: 0, kick: 0,
      fov: 65, hip: V(0.3, -0.42, -0.5), ads: V(0.3, -0.42, -0.5), muzzle: V(), snd: [1, 1, 1, 0, 1, 0] },
    { name: 'Maczeta', melee: 'machete', mag: 1, auto: false, delay: 0.45, punch: 0, yawJ: 0, spread0: 0, spreadK: 0, kick: 0,
      fov: 65, hip: V(0.26, -0.33, -0.48), ads: V(0.26, -0.33, -0.48), muzzle: V(), snd: [1, 1, 1, 0, 1, 0] },
    { name: 'Granat', grenade: true, mag: 1, auto: false, delay: 0.9, punch: 0, yawJ: 0, spread0: 0, spreadK: 0, kick: 0,
      fov: 65, hip: V(0.22, -0.24, -0.42), ads: V(0.22, -0.24, -0.42), muzzle: V(), snd: [1, 1, 1, 0, 1, 0] },
  ];
  for (const w of WEAPONS) { w.ammo = w.mag; w.g = new THREE.Group(); w.g.visible = false; rig.add(w.g); }
  { // strzelba
    const g = WEAPONS[0].g;
    gp(g, BOX, WOOD, 0.045, 0.085, 0.3, 0, -0.04, 0.17, 0.12);
    gp(g, BOX, WOOD, 0.04, 0.05, 0.08, 0, -0.005, 0.02);
    gp(g, BOX, metal, 0.052, 0.068, 0.22, 0, 0, -0.1);
    gp(g, CYL, metal, 0.014, 0.62, 0.014, 0, 0.018, -0.5, Math.PI / 2);
    gp(g, CYL, metal, 0.012, 0.46, 0.012, 0, -0.014, -0.42, Math.PI / 2);
    gp(g, SPH, 0xd8c890, 0.005, 0.005, 0.005, 0, 0.035, -0.8);
    const pump = WEAPONS[0].moving = new THREE.Group(); g.add(pump); pump.position.z = -0.38;
    gp(pump, BOX, WOOD, 0.05, 0.045, 0.17, 0, -0.018, 0);
  }
  { // pistolet
    const g = WEAPONS[1].g;
    const slide = WEAPONS[1].moving = new THREE.Group(); g.add(slide);
    gp(slide, BOX, dark, 0.03, 0.034, 0.19, 0, 0.022, -0.06);
    gp(slide, BOX, 0xd8c890, 0.006, 0.01, 0.006, 0, 0.043, -0.148);
    for (const x of [-0.009, 0.009]) gp(slide, BOX, dark, 0.008, 0.012, 0.008, x, 0.042, 0.028);
    gp(g, BOX, metal, 0.028, 0.022, 0.17, 0, -0.004, -0.055);
    gp(g, BOX, dark, 0.03, 0.11, 0.048, 0, -0.065, 0.02, -0.25);
    gp(g, BOX, metal, 0.006, 0.03, 0.04, 0, -0.03, -0.03);
  }
  { // M4
    const g = WEAPONS[2].g;
    gp(g, BOX, dark, 0.045, 0.07, 0.3, 0, 0, -0.05);
    gp(g, BOX, dark, 0.052, 0.058, 0.22, 0, 0.002, -0.3);
    gp(g, CYL, metal, 0.009, 0.2, 0.009, 0, 0.006, -0.51, Math.PI / 2);
    gp(g, BOX, dark, 0.008, 0.05, 0.01, 0, 0.05, -0.39);
    gp(g, BOX, dark, 0.024, 0.022, 0.12, 0, 0.044, 0.0);
    for (const x of [-0.008, 0.008]) gp(g, BOX, dark, 0.006, 0.02, 0.006, x, 0.065, 0.05);
    gp(g, BOX, metal, 0.034, 0.13, 0.062, 0, -0.1, -0.1, 0.15);
    gp(g, BOX, dark, 0.03, 0.09, 0.04, 0, -0.07, 0.08, -0.3);
    gp(g, BOX, dark, 0.04, 0.07, 0.22, 0, -0.015, 0.24);
    WEAPONS[2].moving = new THREE.Group(); g.add(WEAPONS[2].moving);
  }
  { // snajperka: kolba i łoże oliwkowe, długa lufa, luneta
    const g = WEAPONS[3].g, OLIVE = 0x3e4430;
    gp(g, BOX, OLIVE, 0.05, 0.075, 0.34, 0, -0.03, 0.2, 0.08);
    gp(g, BOX, OLIVE, 0.052, 0.06, 0.42, 0, -0.012, -0.18);
    gp(g, BOX, dark, 0.046, 0.05, 0.2, 0, 0.012, -0.02);
    gp(g, CYL, metal, 0.011, 0.6, 0.011, 0, 0.01, -0.62, Math.PI / 2);
    gp(g, CYL, dark, 0.016, 0.06, 0.016, 0, 0.01, -0.93, Math.PI / 2);
    gp(g, CYL, dark, 0.02, 0.26, 0.02, 0, 0.075, -0.06, Math.PI / 2);
    gp(g, CYL, dark, 0.026, 0.06, 0.026, 0, 0.075, -0.2, Math.PI / 2);
    gp(g, CYL, dark, 0.024, 0.05, 0.024, 0, 0.075, 0.08, Math.PI / 2);
    for (const z of [-0.12, 0.0]) gp(g, BOX, metal, 0.012, 0.03, 0.015, 0, 0.045, z);
    gp(g, BOX, dark, 0.034, 0.08, 0.05, 0, -0.08, -0.05);
    const bolt = WEAPONS[3].moving = new THREE.Group(); bolt.position.set(0.028, 0.02, 0.04); g.add(bolt);
    gp(bolt, BOX, metal, 0.05, 0.012, 0.012, 0.025, 0, 0);
    gp(bolt, SPH, metal, 0.012, 0.012, 0.012, 0.05, 0, 0);
  }
  { // kij baseballowy: trzymany nad barkiem, zwęża się do rękojeści
    const g = WEAPONS[4].g, s = new THREE.Group(); g.add(s); s.rotation.set(-0.35, 0, -0.4);
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.016, 0.82, 12), mat(0xb88a52)); bat.position.y = 0.36; s.add(bat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), mat(0xb88a52)); cap.position.y = 0.77; s.add(cap);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.16, 10), mat(0x202020)); grip.position.y = -0.04; s.add(grip);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10), mat(0x202020)); knob.position.y = -0.13; s.add(knob);
    WEAPONS[4].moving = s;
  }
  { // maczeta: czarna rękojeść, szerokie ostrze
    const g = WEAPONS.find(w => w.melee === 'machete').g, s = new THREE.Group(); g.add(s); s.rotation.set(-0.55, 0.2, 0.25);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.035), mat(0x151515)); h.position.y = 0; s.add(h);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.05), metal); guard.position.y = 0.075; s.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.46, 0.05), new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.3 }));
    blade.position.set(0, 0.31, 0.008); s.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.07, 0.06), blade.material); tip.position.set(0, 0.55, 0.014); tip.rotation.x = 0.3; s.add(tip);
    WEAPONS.find(w => w.melee === 'machete').moving = s;
  }
  { const w = WEAPONS.find(w => w.grenade); w.moving = new THREE.Group(); w.g.add(w.moving); w.held = mkGrenade(); w.held.scale.setScalar(1.1); w.moving.add(w.held); }
  rig.traverse(o => { if (o.isMesh) o.renderOrder = 10; });

  function sndShot(w, dest = master) {
    if (!ac) return; const t = ac.currentTime, [lp0, lp1, dur, gain, tf, tg] = w.snd;
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(lp0, t); f.frequency.exponentialRampToValueAtTime(lp1, t + dur * 0.7);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur + 0.05);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(tf, t); o.frequency.exponentialRampToValueAtTime(tf * 0.3, t + 0.25);
    og.gain.setValueAtTime(tg, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(og).connect(dest); o.start(t); o.stop(t + 0.32);
  }
  const sndMag = (d, f) => { if (ac) burst(ac.currentTime + d, 0.05, f, 3, 0.5); };

  let curI = 0, cur = WEAPONS[0], state = 'switch', st = 0, cool = 0, recoil = 0, flashT = 0, tilt = 1, bob = 0;
  let driving = false, swung = false, thrown = false;
  let started = false, spread = 0, trigger = false, aiming = false, aimK = 0, burstN = 0, sinceShot = 9, magIn = false, speedNow = 0;
  const punch = { x: 0, y: 0 };
  const lastCam = V(), BASE_FOV = camera.fov;
  function select(i) {
    i = ((i % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (i === curI && cur.g.visible) return;
    cur.g.visible = false;
    curI = i; cur = WEAPONS[i]; cur.g.visible = true;
    flash.position.copy(cur.muzzle); flashLight.position.copy(cur.muzzle); cur.g.add(flash, flashLight);
    state = 'switch'; st = 0; cool = 0; burstN = 0; aiming = false;
    sndMag(0, 2200); updateHud();
  }
  const ray = new THREE.Raycaster(); ray.far = 150;
  // Dziury po kulach na ścianach, ziemi, drzewach: znikają po ok. minucie (ostatnie 5 s blakną).
  const holeCv = document.createElement('canvas'); holeCv.width = holeCv.height = 64;
  { const c = holeCv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(5,4,3,1)'); g.addColorStop(0.3, 'rgba(10,8,6,0.95)'); g.addColorStop(0.45, 'rgba(60,55,48,0.7)'); g.addColorStop(0.75, 'rgba(40,36,30,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    c.strokeStyle = 'rgba(20,18,15,0.6)'; c.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28; c.beginPath(); c.moveTo(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9); c.lineTo(32 + Math.cos(a) * rnd(16, 26), 32 + Math.sin(a) * rnd(16, 26)); c.stroke(); } }
  const holeTex = new THREE.CanvasTexture(holeCv), holeGeo = new THREE.PlaneGeometry(1, 1), holes = [];
  function bulletHole(hit, size) {
    if (!hit.face) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const m = new THREE.Mesh(holeGeo, new THREE.MeshStandardMaterial({ map: holeTex, transparent: true, depthWrite: false, roughness: 1,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.copy(hit.point).addScaledVector(n, 0.004);
    m.quaternion.setFromUnitVectors(V(0, 0, 1), n); m.rotateZ(rnd(0, 6.28));
    m.scale.setScalar(size * rnd(0.85, 1.15));
    scene.add(m); holes.push({ m, t: 0 });
    while (holes.length > 250) { const h = holes.shift(); scene.remove(h.m); h.m.material.dispose(); }
  }
  function updateHoles(dt) {
    for (let i = holes.length - 1; i >= 0; i--) {
      const h = holes[i]; h.t += dt;
      if (h.t > 55) h.m.material.opacity = Math.max(0, 1 - (h.t - 55) / 5);
      if (h.t > 60) { scene.remove(h.m); h.m.material.dispose(); holes.splice(i, 1); }
    }
  }
  function shoot(w) {
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const moving = Math.min(1, speedNow / 3);
    const sp = (w.spread0 + spread * w.spreadK) * (aimK > 0.5 ? 0.35 : 1) * (1 + moving) + (aimK < 0.9 ? w.hipSpread || 0 : 0);
    if (sp > 0) ray.ray.direction.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(sp)).normalize();
    const hit = ray.intersectObjects([...hitMeshes, ...debrisMeshes, ...players, ...shootables, ...statics], false)[0];
    net?.shot(WEAPONS.indexOf(w), ray.ray.origin, ray.ray.direction, hit ? hit.distance : 150);
    if (!hit) return;
    const ud = hit.object.userData;
    if (ud.phit) { bloodBurst(hit.point, ray.ray.direction.clone(), 20); sndHit(hit.point); marker(); net?.hitPlayer(ud.phit, WEAPONS.indexOf(w), ray.ray.direction); }
    else if (ud.onShot) { ud.onShot(hit.point, ray.ray.direction.clone()); dust(hit.point, ray.ray.direction.clone().negate()); net?.obj(hit.object, hit.point, ray.ray.direction, 1); }
    else if (ud.deb) kickDebris(ud.deb, hit.point, ray.ray.direction.clone());
    else if (ud.hit && ud.hit.npc.puppet) puppetHit(ud.hit, hit.point, ray.ray.direction.clone(), 'shot');
    else if (ud.hit) damage(ud.hit, hit.point, ray.ray.direction.clone());
    else {
      const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : ray.ray.direction.clone().negate();
      dust(hit.point, n);
      bulletHole(hit, w === WEAPONS[3] ? 0.07 : w === WEAPONS[0] ? 0.08 : 0.05);
    }
    if (w === WEAPONS[0]) {        // śrut strzelby: dodatkowe drobne dziury dookoła
      const base = ray.ray.direction.clone(), o = ray.ray.origin.clone();
      for (let i = 0; i < 7; i++) {
        ray.set(o, base.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.035)).normalize());
        const h = ray.intersectObjects(statics, false)[0];
        if (h && h.distance < 40) bulletHole(h, 0.03);
      }
    }
  }
  function fire() {
    const w = cur;
    if (!started || driving || state === 'switch' || cool > 0) return false;
    if (w.grenade) {                     // rzut granatem: wylatuje w kierunku celownika po łuku
      if (state !== 'idle') return false;
      state = 'throw'; st = 0; cool = w.delay; thrown = false; sndWhoosh(true);
      return true;
    }
    if (w.melee) {                       // zamach; trafienie liczone w połowie ruchu
      if (state !== 'idle') return false;
      state = 'swing'; st = 0; cool = w.delay; swung = false; sndWhoosh(w.melee === 'bat');
      return true;
    }
    if (state === 'reload') { if (w.reload === 'shell' && w.ammo > 0) state = 'idle'; else return false; }
    if (state !== 'idle') return false;
    if (w.ammo <= 0) { sndDry(); cool = 0.25; reload(); return false; }
    w.ammo--; cool = w.delay; recoil = 1; flashT = 0.05; sinceShot = 0; burstN++;
    // odrzut kamery jak w CS: narasta przy serii, sam wraca po przerwie w strzelaniu
    const k = (1 + Math.min(burstN - 1, 12) * 0.07) * (aimK > 0.5 ? 0.75 : 1);
    punch.x = Math.min(0.32, punch.x + w.punch * k);
    punch.y += rnd(-1, 1) * w.yawJ + (w.auto && burstN > 5 ? Math.sin(burstN * 0.6) * w.yawJ * 1.5 : 0);
    sndShot(w); shoot(w);
    spread = Math.min(1, spread + (w.auto ? 0.12 : 0.5));
    if (w === WEAPONS[0]) { state = 'cycle'; st = 0; sndPump(0.1); }
    if (w.cycle) { state = 'cycle'; st = 0; sndMag(0.35, 1500); sndMag(0.6, 1100); }
    updateHud();
    return true;
  }
  function reload() {
    const w = cur;
    if (w.melee) return;
    if (state !== 'idle' || w.ammo >= w.mag) return;
    state = 'reload'; st = 0; magIn = false;
    if (w.reload === 'mag') sndMag(0.05, 1300);
    updateHud();
  }
  function updateGun(dt) {
    const w = cur;
    st += dt; cool = Math.max(0, cool - dt); sinceShot += dt;
    if (trigger && w.auto) fire();
    if (sinceShot > 0.35) burstN = 0;
    if (state === 'cycle') {
      const T = w.delay, x = st < T * 0.2 ? 0 : st < T * 0.5 ? (st - T * 0.2) / (T * 0.3) : st < T * 0.85 ? 1 - (st - T * 0.5) / (T * 0.35) : 0;
      if (w === WEAPONS[0]) w.moving.position.z = -0.38 + x * 0.09;
      else { w.moving.rotation.z = x * 1.2; w.moving.position.z = 0.04 + x * 0.06; }
      if (st >= T) state = 'idle';
    } else if (state === 'reload') {
      if (w.reload === 'shell') {
        if (st >= w.shellT) { st = 0; w.ammo++; sndShell(); if (w.ammo >= w.mag) state = 'idle'; updateHud(); }
      } else {
        if (!magIn && st > w.reloadT * 0.6) { magIn = true; sndMag(0, 900); }
        if (st >= w.reloadT) { w.ammo = w.mag; state = 'idle'; sndMag(0, 1700); sndMag(0.12, 1000); updateHud(); }
      }
    } else if (state === 'switch' && st >= 0.35) { state = 'idle'; updateHud(); }
    else if (state === 'throw') {
      if (!thrown && st >= 0.18) { thrown = true; throwGrenade(); w.held.visible = false; }
      if (st >= w.delay) { state = 'idle'; w.held.visible = true; }
    }
    else if (state === 'swing') {
      if (!swung && st >= w.delay * 0.28) { swung = true; meleeTrace(w); }
      if (st >= w.delay) state = 'idle';
    }
    if (state === 'idle' && w.ammo === 0 && cool <= 0) reload();
    if (w === WEAPONS[1]) w.moving.position.z = recoil * 0.03;

    // powrót kamery: przy serii (strzał co < 0,12 s) odrzut narasta, potem szybko wraca
    if (sinceShot > (w.auto ? 0.12 : 0.05)) { const d = Math.exp(-dt * 9); punch.x *= d; punch.y *= d; }
    recoil = Math.max(0, recoil - dt * 7);
    spread = Math.max(0, spread - dt * (sinceShot > 0.15 ? 2.5 : 0.3));
    tilt = lerp(tilt, state === 'reload' || state === 'switch' ? 1 : 0, Math.min(1, dt * 12));
    aimK = lerp(aimK, aiming && state !== 'reload' && state !== 'switch' ? 1 : 0, Math.min(1, dt * 12));
    const fov = BASE_FOV + (w.fov - BASE_FOV) * aimK;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    speedNow = Math.min(6, camera.position.distanceTo(lastCam) / Math.max(dt, 1e-3)); lastCam.copy(camera.position);
    bob += dt * speedNow * 2.2;
    const ba = Math.min(1, speedNow / 3) * 0.012 * (1 - aimK * 0.8);
    const p = V().lerpVectors(w.hip, w.ads, aimK);
    rig.position.set(p.x + Math.sin(bob) * ba, p.y - tilt * 0.08 + Math.abs(Math.cos(bob)) * ba - recoil * 0.01, p.z + recoil * w.kick);
    rig.rotation.set(recoil * w.kick * 3 + tilt * 0.25, 0.03 * (1 - aimK), tilt * 0.6);
    if (state === 'throw') {     // zamach ręką do tyłu i rzut do przodu
      const k = st < 0.12 ? st / 0.12 : st < 0.25 ? 1 - (st - 0.12) / 0.13 * 2 : -1 + Math.min(1, (st - 0.25) / 0.4);
      rig.position.z += k * 0.18; rig.position.y += Math.abs(k) * 0.06; rig.rotation.x += k * 0.6;
    }
    if (state === 'swing') {     // zamach: od prawego barku w lewo i w dół, potem powrót
      const T = w.delay, k = st < T * 0.18 ? st / (T * 0.18) : st < T * 0.4 ? 1 - (st - T * 0.18) / (T * 0.22) * 2 : -1 + (st - T * 0.4) / (T * 0.6);
      rig.rotation.z += k * 0.9; rig.rotation.y += k * 0.8; rig.rotation.x += -Math.abs(k) * 0.2;
      rig.position.x -= k * 0.14; rig.position.y += k * 0.05;
    }
    flashT -= dt;
    flash.visible = flashT > 0; flash.scale.setScalar(rnd(0.15, 0.28)); flash.material.rotation = rnd(0, TAU);
    flashLight.intensity = flashT > 0 ? 30 : 0;
    hud.cross.style.setProperty('--gap', `${5 + (spread * (w.spreadK ? 16 : 6) + recoil * 6) * (1 - aimK * 0.6)}px`);
    hud.cross.style.opacity = aimK > 0.05 || driving ? 0 : 1;  // przy celowaniu tylko przyrządy / luneta
    const sc = w.scope ? Math.max(0, (aimK - 0.7) / 0.3) : 0;
    hud.scope.style.opacity = sc; rig.visible = sc < 0.5 && !driving;
    hud.ammo.style.display = hud.list.style.display = driving ? 'none' : '';
  }

  // ------------------------------------------------------------------ głosy postaci: ból, chrząknięcia, śmierć
  // Syntezowane: piła -> lekki przester -> formanty samogłoski; wysokość głosu stała dla danej postaci.
  const VOWELS = { a: [800, 1200, 2600], o: [500, 900, 2500], e: [520, 1800, 2600], u: [350, 800, 2300], n: [300, 1100, 2500] };
  const CALLS = {
    pain: [[0.3, 'a', 1.3, 0.8], [0.5, 'a', 1.35, 0.7], [0.38, 'o', 1.2, 0.75], [0.26, 'e', 1.45, 0.9], [0.6, 'o', 1.25, 0.6]],
    grunt: [[0.16, 'u', 1.0, 0.8], [0.2, 'o', 1.05, 0.8], [0.14, 'n', 1.0, 0.9], [0.22, 'a', 0.95, 0.75]],
    death: [[1.3, 'a', 1.2, 0.5], [1.0, 'o', 1.1, 0.45], [1.6, 'a', 1.35, 0.4], [0.9, 'u', 1.0, 0.5]],
  };
  function vocal(npc, kind) {
    if (!ac || !started || (basiaCicho && npc.kind === 'woman')) return;
    const now = ac.currentTime;
    if (kind !== 'death' && (npc.voiceUntil || 0) > now) return;
    const woman = npc.kind === 'woman';
    const f0 = npc.vf0 ??= woman ? rnd(290, 320) : rnd(95, 150);
    const [dur, vw, up, down] = pick(CALLS[kind]), fk = woman ? 1.18 : 1;
    const t0 = now + 0.02, head = npc.root.position.clone().add(V(0, npc.alive && !npc.knock && !npc.prone ? 1.5 : 0.35, 0));
    const pn = panner(head, 2.5);
    const env = ac.createGain(); env.gain.value = 0; env.connect(pn);
    const osc = ac.createOscillator(); osc.type = 'sawtooth';
    const pre = ac.createGain(); pre.gain.value = 0.35; const sh = ac.createWaveShaper(); sh.curve = DIST;
    osc.connect(pre).connect(sh);
    VOWELS[vw].forEach((f, i) => {
      const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * fk; b.Q.value = 6 + i * 2;
      const g = ac.createGain(); g.gain.value = [3, 1.6, 0.6][i]; sh.connect(b).connect(g).connect(env);
    });
    const ns = noise(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 0.7; ng.gain.value = kind === 'death' ? 0.22 : 0.1;
    ns.connect(nf).connect(ng).connect(env);
    const jit = ac.createOscillator(), jg = ac.createGain(); jit.frequency.value = rnd(18, 28); jg.gain.value = f0 * 0.03;
    jit.connect(jg).connect(osc.frequency);
    osc.frequency.setValueAtTime(f0 * up, t0); osc.frequency.exponentialRampToValueAtTime(f0 * down, t0 + dur);
    const vol = (woman ? 0.22 : 0.35) * (kind === 'grunt' ? 0.7 : 1);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.03); env.gain.setValueAtTime(vol, t0 + dur * 0.55);
    env.gain.linearRampToValueAtTime(0, t0 + dur);
    let end = t0 + dur;
    if (kind === 'death') {   // na końcu wydech
      const g2 = ac.createGain(); g2.gain.setValueAtTime(0, end); g2.gain.linearRampToValueAtTime(0.12, end + 0.1); g2.gain.linearRampToValueAtTime(0, end + 0.7);
      const n2 = noise(), f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 900; f2.Q.value = 0.6;
      n2.connect(f2).connect(g2).connect(pn); n2.start(end); n2.stop(end + 0.75); end += 0.75;
    }
    for (const n of [osc, ns, jit]) { n.start(t0); n.stop(t0 + dur + 0.05); }
    npc.voiceUntil = end + 0.1;
    if (woman) npc.voiceT = Math.max(npc.voiceT, end - now + 0.3);   // Basia na chwilę przestaje krzyczeć
  }
  const pain = npc => vocal(npc, Math.random() < 0.35 ? 'grunt' : 'pain');
  const deathCry = (npc, cause) => { if (cause !== 'head' && Math.random() < 0.6) vocal(npc, 'death'); };

  // ------------------------------------------------------------------ walka wręcz: kij i maczeta (zasięg ok. 1 m)
  function sndWhoosh(heavy) {
    if (!ac) return; const t = ac.currentTime;
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(heavy ? 300 : 600, t); f.frequency.exponentialRampToValueAtTime(heavy ? 1100 : 2200, t + 0.16);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.08); g.gain.linearRampToValueAtTime(0, t + 0.22);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.25);
  }
  function sndMelee(p, kind, flesh) {
    if (!ac) return; const t = ac.currentTime, out = panner(p, 2);
    if (kind === 'bat') {
      const o = ac.createOscillator(), og = ac.createGain();
      o.frequency.setValueAtTime(flesh ? 140 : 220, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
      og.gain.setValueAtTime(1.2, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(og).connect(out); o.start(t); o.stop(t + 0.2);
      burst(t, 0.12, flesh ? 500 : 1400, 0.8, 1.1, out, 'lowpass');
      if (!flesh || Math.random() < 0.4) burst(t, 0.05, 2400, 4, 0.5, out);       // trzask drewna / kości
    } else {
      const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(1200, t + 0.12);
      g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.16);
      if (flesh) burst(t + 0.02, 0.18, 380, 0.8, 1.0, out, 'lowpass');            // mokre cięcie
      else burst(t, 0.3, 3300, 25, 0.5, out);                                         // brzęk o ścianę
    }
  }
  const fallDir = (npc, dir) => { const fwd = V(Math.sin(npc.heading), 0, Math.cos(npc.heading)); npc.deadRot = (dir.dot(fwd) > 0 ? 1 : -1) * Math.PI / 2; };
  function limbOff(npc, part, dir) {        // wspólne skutki utraty kończyny (strzał lub maczeta)
    npc.limbs++; npc.panic = 25; npc.hurt = true; npc.voiceT = Math.min(npc.voiceT, 0.1);
    if (part.startsWith('arm')) npc.armsLost = (npc.armsLost || 0) + 1;
    if (part.startsWith('leg')) { npc.legsLost++; npc.prone = true; npc.target = null; }
    if (npc.armsLost === 2 && npc.legsLost === 2 && !npc.rolling) { npc.rolling = true; npc.rollT = 0; npc.roll = 0; }
  }
  function meleeHit({ npc, part }, point, dir, kind) {
    const bat = kind === 'bat';
    bloodBurst(point, dir, bat ? 8 : 22); sndMelee(point, kind, true); marker();
    if (!npc.alive) {                         // zwłoki: kij czasem, maczeta zawsze odcina trafioną część
      if (part !== 'torso' && (!bat || Math.random() < 0.35)) detach(npc, part, dir);
      return;
    }
    const lying = npc.knock > 0 || npc.prone;
    if (bat) {
      if (lying) {                            // leżącego: po ok. 5 uderzeniach ginie
        npc.beat = (npc.beat || 0) + 1; npc.knock = Math.max(npc.knock || 0, 3);
        if (npc.beat >= 5) { die(npc, dir, part === 'head' ? 'head' : 'body'); return; }
        if (part !== 'head') pain(npc);
        return;
      }
      npc.knock = part === 'head' ? 5 : 3.2; npc.panic = 25; npc.hurt = true; fallDir(npc, dir);   // głowa ogłusza, reszta przewraca
      npc.beat = (npc.beat || 0) + 1;
      if (part === 'head') vocal(npc, 'grunt'); else pain(npc);
      return;
    }
    // maczeta
    if (part === 'head') { detach(npc, 'head', dir); die(npc, dir, 'head'); return; }
    if (part === 'torso') {
      if (!npc.down) {
        npc.cuts = (npc.cuts || 0) + 1;
        if (npc.cuts >= 3) { npc.down = true; npc.knock = 1e9; fallDir(npc, dir); npc.finNeed = Math.random() < 0.2 ? 1 : Math.random() < 0.8 ? 2 : 3; npc.fin = 0; }
        else npc.panic = 25;
        pain(npc);
      } else {
        npc.fin++;
        if (npc.fin >= npc.finNeed) die(npc, dir, 'body'); else pain(npc);
      }
      return;
    }
    if (detach(npc, part, dir)) { limbOff(npc, part, dir); pain(npc); }
  }
  function meleeTrace(w) {
    camera.updateMatrixWorld();
    const offs = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.06], [0, -0.06], [0.1, -0.04], [-0.1, -0.04], [0, -0.14]];
    ray.far = 2.3;
    for (const [ox, oy] of offs) {
      ray.setFromCamera(new THREE.Vector2(ox, oy), camera);
      const hit = ray.intersectObjects([...hitMeshes, ...debrisMeshes, ...players, ...shootables, ...statics], false)[0];
      if (!hit) continue;
      const reach = Math.hypot(hit.point.x - camera.position.x, hit.point.z - camera.position.z);
      if (reach > 1.25) continue;
      const dir = ray.ray.direction.clone(); dir.y = Math.max(dir.y, -0.2); dir.normalize();
      const ud = hit.object.userData;
      if (ud.phit) { bloodBurst(hit.point, dir, 12); sndMelee(hit.point, w.melee, true); marker(); net?.hitPlayer(ud.phit, WEAPONS.indexOf(w), dir); }
      else if (ud.onShot) { ud.onShot(hit.point, dir.clone().multiplyScalar(0.8)); net?.obj(hit.object, hit.point, dir, 0.8); }
      else if (ud.deb) kickDebris(ud.deb, hit.point, dir);
      else if (ud.hit && ud.hit.npc.puppet) { sndMelee(hit.point, w.melee, true); puppetHit(ud.hit, hit.point, dir, w.melee); }
      else if (ud.hit) meleeHit(ud.hit, hit.point, dir, w.melee);
      else { sndMelee(hit.point, w.melee, false); dust(hit.point, dir.clone().negate()); }
      break;
    }
    ray.far = 150;
  }

  // ------------------------------------------------------------------ granat: rzut po łuku, zapalnik 2,5 s, wybuch z obrażeniami obszarowymi
  function mkGrenade() {
    const o = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mat(0x3d4a2a)); b.scale.y = 1.25; o.add(b);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.03, 8), metal); top.position.y = 0.065; o.add(top);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.006), metal); lever.position.set(0.022, 0.035, 0); lever.rotation.z = -0.25; o.add(lever);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 12), metal); ring.position.set(-0.02, 0.075, 0); o.add(ring);
    o.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return o;
  }
  const fireCv = document.createElement('canvas'); fireCv.width = fireCv.height = 64;
  { const c = fireCv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,210,90,1)'); gr.addColorStop(0.55, 'rgba(255,110,20,0.85)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
  const smokeCv = document.createElement('canvas'); smokeCv.width = smokeCv.height = 64;
  { const c = smokeCv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(70,66,60,0.9)'); gr.addColorStop(0.6, 'rgba(60,57,52,0.5)'); gr.addColorStop(1, 'rgba(50,48,45,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
  const fireTex = new THREE.CanvasTexture(fireCv), smokeTex = new THREE.CanvasTexture(smokeCv);
  const boomLight = new THREE.PointLight(0xffa040, 0, 22, 1.6); scene.add(boomLight);
  const grenades = [], fx = [];
  function sndBoom(p) {
    if (!ac) return; const t = ac.currentTime, d = camera.position.distanceTo(p), k = Math.max(0.15, Math.min(1.6, 14 / (d + 4)));
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.4);
    g.gain.setValueAtTime(1.6 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 2.3);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(25, t + 0.8);
    og.gain.setValueAtTime(1.8 * k, t); og.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    o.connect(og).connect(master); o.start(t); o.stop(t + 1.05);
    burst(t, 0.08, 2500, 0.8, 1.2 * k);
  }
  const sndBounce = p => { if (ac) burst(ac.currentTime, 0.05, 1700, 6, Math.max(0, 0.4 - camera.position.distanceTo(p) / 40)); };
  function throwGrenade() {
    const o = mkGrenade(), dir = V(0, 0, -1).applyQuaternion(camera.quaternion);
    o.position.copy(camera.position).addScaledVector(dir, 0.5).add(V(0, -0.15, 0)).addScaledVector(V(1, 0, 0).applyQuaternion(camera.quaternion), 0.15);
    scene.add(o);
    const v = dir.multiplyScalar(15).add(V(0, 2.5, 0));
    grenades.push({ o, v, w: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), fuse: 2.5, own: true });
    net?.grenade(o.position, v);
  }
  // granat innego gracza: leci tak samo, ale wybucha dopiero na jego sygnał (miejsce wybuchu podaje rzucający)
  function remoteGrenade(p, v, from) {
    const o = mkGrenade(); o.position.copy(p); scene.add(o);
    grenades.push({ o, v: v.clone(), w: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), fuse: 4, own: false, from });
  }
  function remoteBoom(p, from) {
    let best = -1, bd = 1e9;
    grenades.forEach((g, i) => { if (!g.own && g.from === from) { const d = g.o.position.distanceTo(p); if (d < bd) { bd = d; best = i; } } });
    if (best >= 0) { scene.remove(grenades[best].o); grenades.splice(best, 1); }
    credit = from; try { explode(p); } finally { credit = null; }
  }
  const gRay = new THREE.Raycaster(); let gBlock = null;
  const grenadeBlockers = () => gBlock ??= statics.filter(m => !/grass|road|terrain|gravel|water/i.test(m.name || '') && ((m.geometry.index?.count ?? m.geometry.attributes.position.count) < 300000));
  function updateGrenades(dt) {
    for (let i = grenades.length - 1; i >= 0; i--) {
      const gr = grenades[i], p = gr.o.position, v = gr.v;
      v.y -= 9.8 * dt;
      const sp = v.length() * dt;
      if (sp > 1e-4) {
        gRay.set(p, v.clone().normalize()); gRay.far = sp + 0.07;
        const hit = gRay.intersectObjects(grenadeBlockers(), false)[0];
        if (hit && hit.face) {
          const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          if (n.dot(v) > 0) n.negate();
          v.addScaledVector(n, -2 * v.dot(n)).multiplyScalar(0.45);         // odbicie z utratą energii
          p.copy(hit.point).addScaledVector(n, 0.07); gr.w.multiplyScalar(0.6);
          if (sp > 0.02) sndBounce(p);
        } else p.addScaledVector(v, dt);
      }
      const gy = (ground(p.x, p.z, p.y) ?? -50) + 0.05;
      if (p.y < gy) {
        p.y = gy;
        if (v.y < -2) { v.y *= -0.35; v.x *= 0.6; v.z *= 0.6; sndBounce(p); }
        else { v.y = 0; const f = Math.exp(-dt * 2.5); v.x *= f; v.z *= f; gr.w.multiplyScalar(f); }
      }
      gr.o.rotation.x += gr.w.x * dt; gr.o.rotation.y += gr.w.y * dt; gr.o.rotation.z += gr.w.z * dt;
      if ((gr.fuse -= dt) <= 0) {
        scene.remove(gr.o); grenades.splice(i, 1);
        if (gr.own) { explode(p.clone()); net?.boom(p); }      // obcy granat bez sygnału po 4 s po prostu znika
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { scene.remove(f.s); f.s.material.dispose(); fx.splice(i, 1); continue; }
      f.s.position.addScaledVector(f.v, dt);
      f.s.scale.setScalar(f.s0 + (f.s1 - f.s0) * (f.smoke ? Math.sqrt(k) : 1 - (1 - k) ** 3));
      f.s.material.opacity = f.smoke ? 0.75 * (1 - k) * Math.min(1, f.t * 4) : 1 - k;
    }
    boomLight.intensity = Math.max(0, boomLight.intensity - dt * 400);
  }
  function explode(p) {
    quietFx = true;
    try { explodeRaw(p); } finally { quietFx = false; }
    net?.blast(p, credit);
  }
  function explodeRaw(p) {
    sndBoom(p);
    // ognista kula, iskry i dym
    const add = (tex, pos, s0, s1, life, v, smoke) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending }));
      s.position.copy(pos); s.scale.setScalar(s0); scene.add(s); fx.push({ s, s0, s1, life, v, t: 0, smoke });
    };
    add(fireTex, p.clone().add(V(0, 0.6, 0)), 0.5, 5, 0.45, V(0, 1, 0));
    for (let i = 0; i < 7; i++) add(fireTex, p.clone().add(V(rnd(-0.8, 0.8), rnd(0.2, 1.4), rnd(-0.8, 0.8))), 0.3, rnd(1.5, 3), rnd(0.3, 0.6), V(rnd(-2, 2), rnd(1, 3), rnd(-2, 2)));
    for (let i = 0; i < 10; i++) add(smokeTex, p.clone().add(V(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1))), 1, rnd(3.5, 6), rnd(2, 3.5), V(rnd(-0.5, 0.5), rnd(0.6, 1.4), rnd(-0.5, 0.5)), true);
    for (let i = 0; i < 40; i++) drop(p.clone().add(V(0, 0.3, 0)), V(rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(4, 11)), 2, rnd(0.02, 0.06), rnd(0.4, 1.2));
    boomLight.position.copy(p).add(V(0, 1, 0)); boomLight.intensity = 120;
    // osmalona ziemia (znika razem z dziurami po kulach)
    { const m = new THREE.Mesh(holeGeo, new THREE.MeshStandardMaterial({ map: holeTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.position.set(p.x, (ground(p.x, p.z, p.y) ?? p.y) + 0.03, p.z); m.rotation.x = -Math.PI / 2; m.scale.setScalar(rnd(2.6, 3.4)); scene.add(m); holes.push({ m, t: 0 }); }
    // wstrząs kamery przy bliskim wybuchu
    const dc = camera.position.distanceTo(p); if (dc < 15) { punch.x += (15 - dc) * 0.01 * rnd(0.5, 1); punch.y += rnd(-1, 1) * (15 - dc) * 0.006; }
    // postacie: < 3 m śmierć i urwane kończyny, 3–6 m urwane 1–2 kończyny, 6–10 m przewraca (jak strzał w tułów)
    for (const npc of [...npcs]) {
      const c = npc.root.position.clone().add(V(0, 0.8, 0)), d = c.distanceTo(p);
      if (d > 10) continue;
      const dir = c.clone().sub(p).setY(0).normalize(); dir.y = 0.25; dir.normalize();
      bloodBurst(c, dir, d < 6 ? 30 : 6);
      if (npc.puppet) continue;          // gość: skutki wybuchu dla postaci liczy host
      npc.slide = V(dir.x, 0, dir.z).multiplyScalar(Math.max(0, 9 - d));
      const blow = (n, list, speed) => {
        let k = 0;
        for (const part of list.sort(() => Math.random() - 0.5)) {
          if (k >= n) break;
          if (detach(npc, part, dir)) {
            k++; const deb = debris[debris.length - 1];
            deb.v.copy(dir).multiplyScalar(speed * rnd(0.6, 1.2)).add(V(rnd(-2, 2), rnd(3, 7), rnd(-2, 2)));
            if (npc.alive && part !== 'head') limbOff(npc, part, dir);
          }
        }
      };
      if (!npc.alive) { if (d < 5) blow(d < 3 ? 3 : 1, ['legL', 'legR', 'armL', 'armR', 'head'], 10 - d); continue; }
      if (d < 3) {
        die(npc, dir, 'blast');
        blow(3 + Math.floor(rnd(0, 3)), ['legL', 'legR', 'armL', 'armR', 'head'], 11 - d);
        const g = ground(npc.root.position.x, npc.root.position.z, npc.root.position.y) ?? npc.root.position.y;
        for (let i = 0; i < 4; i++) splat(npc.root.position.x + rnd(-0.6, 0.6), g, npc.root.position.z + rnd(-0.6, 0.6), rnd(0.3, 0.6));
      } else if (d < 6) {
        blow(rnd() < 0.45 ? 2 : 1, ['legL', 'legR', 'armL', 'armR'], 9 - d);
        if (npc.alive) { if (!npc.prone) { npc.knock = 3; fallDir(npc, dir); } pain(npc); }
      } else {
        npc.torso++; npc.hurt = true; npc.panic = 25;
        if (npc.torso >= 2 || npc.limbs > 0) die(npc, dir, 'body');
        else { npc.knock = 3.5; fallDir(npc, dir); pain(npc); }
      }
    }
    // oderwane części, dekoracje i piłki w pobliżu odlatują
    for (const d of debris) {
      const dist = d.o.position.distanceTo(p); if (dist > 7) continue;
      const dir = d.o.position.clone().sub(p).normalize(); dir.y = Math.abs(dir.y) + 0.4;
      d.rest = false; d.v.copy(dir.normalize()).multiplyScalar((7 - dist) * 1.6 + 2); d.w.set(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12));
    }
    const done = new Set();
    for (const m of [...shootables]) {
      if (!shootables.includes(m) || done.has(m.userData.onShot)) continue;
      const mp = m.getWorldPosition(V()), dist = mp.distanceTo(p);
      if (dist > 8 || !m.userData.onShot) continue;
      done.add(m.userData.onShot);
      const dir = mp.clone().sub(p); dir.y = Math.abs(dir.y) + 0.5; dir.normalize();
      m.userData.onShot(mp, dir, Math.max(0.5, (8 - dist) / 2.5));
    }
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
  #fpsAmmo{position:absolute;right:18px;bottom:64px;font-size:28px;text-align:right}
  #fpsAmmo small{font-size:14px;opacity:.8}
  #fpsList{position:absolute;right:18px;bottom:108px;font-size:13px;text-align:right;line-height:1.5}
  #fpsList span{opacity:.45}#fpsList span.on{opacity:1;color:#ffd27a}
  #fpsKills{position:absolute;right:18px;top:14px}
  #fpsScope{position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 50% 50%,transparent 0,transparent 44vmin,#000 44.4vmin)}
  #fpsScope:before,#fpsScope:after{content:"";position:absolute;background:#000}
  #fpsScope:before{left:0;right:0;top:50%;height:2px;margin-top:-1px}
  #fpsScope:after{top:0;bottom:0;left:50%;width:2px;margin-left:-1px}
  #fpsScope i{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#c00}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'fpsHud'; root.className = 'hidden';
  root.innerHTML = '<div id="fpsScope"><i></i></div><div id="fpsCross"><i></i><i></i><i></i><i></i></div><div id="fpsMark"></div><div id="fpsList"></div><div id="fpsAmmo"></div><div id="fpsKills">Zabici: 0 · Basia: 0</div>';
  document.body.appendChild(root);
  const hud = { cross: root.querySelector('#fpsCross'), mark: root.querySelector('#fpsMark'), ammo: root.querySelector('#fpsAmmo'),
    list: root.querySelector('#fpsList'), kills: root.querySelector('#fpsKills'), scope: root.querySelector('#fpsScope') };
  function updateHud() {
    const w = cur;
    hud.list.innerHTML = WEAPONS.map((x, i) => `<span class="${x === w ? 'on' : ''}">${i + 1} ${x.name}</span>`).join('<br>');
    if (w.melee || w.grenade) { hud.ammo.innerHTML = `<small>${w.name}${w.grenade ? ' · ∞' : ''}</small>`; return; }
    const bar = w.mag <= 12 ? `${'▮'.repeat(w.ammo)}${'▯'.repeat(w.mag - w.ammo)} ` : '';
    hud.ammo.innerHTML = `${bar}${w.ammo} <small>/ ${w.mag}${state === 'reload' ? ' · przeładowanie' : ''}</small>`;
  }
  let markT = 0;
  function marker() { if (credit) return; hud.mark.style.transition = 'none'; hud.mark.style.opacity = 1; markT = 0.12; }
  select(0);

  // ------------------------------------------------------------------ pętla
  let spawnT = 0, womanT = 0;
  spawn('woman');
  for (let i = 0; i < npcCount; i++) spawn('npc');

  function update(dt) {
    // populacja: zawsze co najmniej jeden żywy przechodzień, docelowo NPC_COUNT
    if (!remote) {           // u gościa postacie pojawiają się i znikają według hosta
      const living = npcs.filter(n => n.kind === 'npc' && n.alive).length;
      spawnT -= dt;
      if (living < npcCount && (spawnT <= 0 || living === 0)) { spawn('npc'); spawnT = npcCount > NPC_COUNT ? 1 : 4; }
      if (womanOn && !npcs.some(n => n.kind === 'woman' && n.alive)) { womanT -= dt; if (womanT <= 0) { spawn('woman'); womanT = 12; } }
      else womanT = 12;
      const dead = npcs.filter(n => !n.alive);
      for (const n of dead) n.deadT += dt;
      if (dead.length > 10) removeNpc(dead[0]);
      for (const n of dead) if (n.deadT > 180) removeNpc(n);
    }

    for (const npc of npcs) {
      npc.carCool = Math.max(0, (npc.carCool || 0) - dt);
      if (npc.puppet) stepPuppet(npc, dt);
      else if (npc.slide) {          // odrzucone ciało sunie po ziemi
        const p = npc.root.position, nx = p.x + npc.slide.x * dt, nz = p.z + npc.slide.z * dt, g = ground(nx, nz, p.y);
        if (g !== null && Math.abs(g - p.y) < 0.5) { p.x = nx; p.z = nz; p.y = g; } else npc.slide.set(0, 0, 0);
        npc.slide.multiplyScalar(Math.exp(-dt * 3));
        if (npc.slide.lengthSq() < 0.01) npc.slide = null;
      }
      if (npc.pool > 0 && !npc.puppet) {
        npc.pool -= dt;
        if (Math.random() < dt * 6) { const p = npc.root.position; splat(p.x + rnd(-0.3, 0.3), p.y, p.z + rnd(-0.3, 0.3), rnd(0.25, 0.5)); }
      }
      if (npc.puppet) { /* ruch i stan z sieci */ }
      else if (npc.knock > 0) npc.knock -= dt;
      else if (npc.alive && !npc.freeze) { npc.panic = Math.max(0, npc.panic - dt); move(npc, dt); }
      animate(npc, dt);
      if (npc.model.plachty.length) {      // kurtka: wolne przody z fizyką (bliżej gęściej)
        npc.root.updateMatrixWorld(true);
        const near = camera.position.distanceTo(npc.root.position) < 20;
        for (const pl of npc.model.plachty) { if (near) { POST.krokPlachty(pl, npc.model, dt / 2); POST.krokPlachty(pl, npc.model, dt / 2); } else POST.krokPlachty(pl, npc.model, dt); }
      }
      if (npc.kind === 'woman' && npc.alive && ac && started && !basiaCicho) {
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
    updateTracers(dt); updateEmitters(dt); updateDrops(dt); updateDebris(dt); updateGun(dt); updateListener(); updateHoles(dt); updateGrenades(dt);
    if (markT > 0 && (markT -= dt) <= 0) { hud.mark.style.transition = ''; hud.mark.style.opacity = 0; }
  }

  // ------------------------------------------------------------------ gra sieciowa: stan postaci (host -> goście)
  const PARTS = ['head', 'armL', 'armR', 'legL', 'legR'];
  const r2 = x => Math.round(x * 100) / 100;
  // host: [nid, rodzaj, x, y, z, kierunek, flagi, droga, turlanie, upadek, odcięte, licznik ran]
  function exportNpcs() {
    return npcs.filter(n => !n.puppet).map(n => {
      const p = n.root.position, off = PARTS.reduce((m, k, i) => m | (n.parts[k]?.userData.off ? 1 << i : 0), 0);
      const fl = (n.alive ? 1 : 0) | (n.prone ? 2 : 0) | (n.knock > 0 ? 4 : 0) | (n.rolling ? 8 : 0) | (n.panic > 0 ? 16 : 0);
      return [n.nid, n.kind === 'woman' ? 1 : 0, r2(p.x), r2(p.y), r2(p.z), r2(n.heading), fl, r2(n.dist), r2(n.roll || 0), r2(n.deadRot || 0), off,
        (n.torso || 0) + (n.limbs || 0) + (n.beat || 0) + (n.cuts || 0) + (n.fin || 0)];
    });
  }
  const opisy = new Map();      // nid -> opis wyglądu (wysyłany gościowi raz)
  const opisOf = nid => npcs.find(n => n.nid === nid)?.s.opis;
  // gość: tworzy, ustawia i usuwa kopie postaci według listy od hosta
  function applyNpcs(list, newOpisy) {
    for (const [nid, o] of Object.entries(newOpisy || {})) opisy.set(+nid, o);
    const seen = new Set();
    for (const e of list) {
      const [nid, kind, x, y, z, hd, fl, dist, roll, deadRot, off, hurtN] = e;
      seen.add(nid);
      let n = npcs.find(q => q.nid === nid);
      if (n && !n.puppet) continue;
      if (!n) {
        const opis = opisy.get(nid); if (!opis) continue;
        n = { nid, kind: kind ? 'woman' : 'npc', puppet: true, alive: true, prone: false, limbs: 0, legsLost: 0, torso: 0, dist, heading: hd, panic: 0,
          stuck: 0, voiceT: rnd(0.5, 2), deadT: 0, hurt: false, hurtN, tgt: V(x, y, z), tHd: hd };
        n.s = { opis, walk: 1.2 };
        Object.assign(n, build(n.s, n));
        n.root.position.set(x, y, z); n.root.rotation.y = hd;
        scene.add(n.root); npcs.push(n); n.root.updateMatrixWorld(true);
        for (const pl of n.model.plachty) { scene.add(pl.mesh); POST.startPlachty(pl, n.model); }
      }
      n.tgt.set(x, y, z); n.tHd = hd; n.tDist = dist; n.roll = roll; n.deadRot = deadRot;
      const wasAlive = n.alive;
      n.alive = !!(fl & 1); n.prone = !!(fl & 2); n.knock = fl & 4 ? 1 : 0; n.rolling = !!(fl & 8); n.panic = fl & 16 ? 1 : 0;
      if (hurtN > n.hurtN && n.alive) { n.hurt = true; pain(n); }
      n.hurtN = hurtN;
      PARTS.forEach((k, i) => { if (off & 1 << i && !n.parts[k].userData.off) detach(n, k, V(rnd(-1, 1), 0.3, rnd(-1, 1)).normalize()); });
      if (wasAlive && !n.alive) { deathCry(n, off & 1 ? 'head' : 'body'); if (n.kind === 'woman' && 'speechSynthesis' in window) speechSynthesis.cancel(); }
    }
    for (const n of [...npcs]) if (n.puppet && !seen.has(n.nid)) removeNpc(n);
  }
  function stepPuppet(n, dt) {
    const p = n.root.position, k = Math.min(1, dt * 10);
    if (p.distanceTo(n.tgt) > 4) p.copy(n.tgt); else p.lerp(n.tgt, k);
    const d = ((n.tHd - n.heading) % TAU + TAU * 1.5) % TAU - Math.PI;
    n.heading += d * k; n.root.rotation.y = n.heading;
    if (n.tDist !== undefined) n.dist += (n.tDist - n.dist) * k;
  }
  function setRemote(b) {
    remote = b;
    for (const n of [...npcs]) removeNpc(n);
    opisy.clear();
    if (!b) { for (let i = 0; i < npcCount; i++) spawn('npc'); spawnT = 1; womanT = womanOn ? 3 : 1e9; }
  }
  // strzał innego gracza: dźwięk z jego miejsca, smuga, kurz i dziura w miejscu trafienia w ścianę
  const tracerMat = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.8 }), tracers = [];
  function remoteShot(wi, o, d, dist) {
    const w = WEAPONS[wi]; if (!w || w.melee || w.grenade) return;
    const origin = V(...o), dir = V(...d).normalize();
    if (ac) sndShot(w, panner(origin, 6));
    ray.set(origin, dir); ray.far = Math.min(150, dist + 0.5);
    const hit = ray.intersectObjects(statics, false)[0]; ray.far = 150;
    const end = hit ? hit.point : origin.clone().addScaledVector(dir, dist);
    if (hit) { const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dir.clone().negate(); dust(hit.point, n); bulletHole(hit, 0.05); }
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin.clone().addScaledVector(dir, 0.6), end]), tracerMat.clone());
    scene.add(ln); tracers.push({ ln, t: 0 });
  }
  function updateTracers(dt) {
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i]; t.t += dt; t.ln.material.opacity = Math.max(0, 0.8 - t.t * 12);
      if (t.t > 0.08) { scene.remove(t.ln); t.ln.geometry.dispose(); t.ln.material.dispose(); tracers.splice(i, 1); }
    }
  }

  return {
    netApi: {
      players, PARTS, exportNpcs, applyNpcs, opisOf, applyNpcHit, remoteShot, remoteGrenade, remoteBoom, setRemote,
      setNet(n) { net = n; }, get remote() { return remote; },
      blood: (p, d, n) => bloodBurst(V(...p), V(...d), n), sndHit: p => sndHit(p), sndMelee: (p, k) => sndMelee(p, k, true),
      addKill(basia) { kills++; if (basia) basiaKills++; showKills(); },
      get weapon() { return curI; }, get ac() { return ac; }, panner: (p, r) => ac && panner(p, r), sndShot: (wi, dest) => sndShot(WEAPONS[wi], dest),
    },
    start() { audioStart(); started = true; root.classList.remove('hidden'); updateHud(); },
    setDriving(b) { driving = b; trigger = false; aiming = false; },
    vehicle: { npcs, hitByCar, ac: () => ac, master: () => master, noise: () => noise(), burst: (...a) => ac && burst(...a) },
    update, reload, select, punch,
    get basiaCicho() { return basiaCicho; },
    set basiaCicho(v) { basiaCicho = v; if (v && 'speechSynthesis' in window) speechSynthesis.cancel(); },
    // tryb mapy: obszar pojawiania się postaci (x, y Blendera), ile przechodniów, czy jest Basia; stare postacie znikają
    setMode({ area: a, count = NPC_COUNT, woman = true }) {
      if (remote) { setArea(a); npcCount = count; womanOn = woman; return; }      // gość: postacie są hosta
      for (const n of [...npcs]) removeNpc(n);
      setArea(a); npcCount = count; womanOn = woman; spawnMin = count > NPC_COUNT ? 4 : 10;
      for (let i = 0; i < Math.min(count, 16); i++) spawn('npc');
      spawnT = 1; womanT = woman ? 3 : 1e9;
    },
    press() { trigger = true; fire(); },
    release() { trigger = false; },
    toggleAim() { if (started && !cur.melee && !cur.grenade) aiming = !aiming; },
    cycle(d) { select(curI + d); },
    sens: () => camera.fov / BASE_FOV,     // wolniejsze rozglądanie przy zbliżeniu
    debug: { npcs, hitMeshes, spawn, damage, fire, explode, grenades, get w() { return cur; }, get aiming() { return aimK; } },
  };
}
