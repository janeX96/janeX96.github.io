// Samochód: model z wnętrzem, jazda zręcznościowa z poślizgiem, dźwięki silnika, klakson, potrącenia.
// Potrącać można tylko fikcyjne postacie (przechodnie, Basia); postacie z nagrania nie są kolizją.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const WB = 2.5, VMAX = 22, TAU = Math.PI * 2;

// golf = model wydzielony ze sceny (app.js): { body, cabin: [meshe kabiny], wheels: [{ obj, front }], len, wid, wr, x, z, h }
export function createCar({ scene, ground, walk: W, fps, golf }) {
  const LEN = golf.len, WID = golf.wid, WR = golf.wr;
  // ------------------------------------------------------------------ model (przód = +z, lewa strona = +x; kierowca po lewej)
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); scene.add(root);
  body.add(golf.body);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, side: THREE.DoubleSide, ...o });
  const PAINT = M(golf.paint ?? 0x7a1f1f, { roughness: 0.35, metalness: 0.3 }), DARK = M(0x1a1a1c, { roughness: 0.8 }),
    TRIM = M(0x2a2a2e), SEAT = M(0x3a3026, { roughness: 0.9 }),
    GLASS = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    TAIL = new THREE.MeshStandardMaterial({ color: 0x600000, emissive: 0xff1010, emissiveIntensity: 0 });
  // Wnętrze widoczne tylko z widoku kierowcy (wtedy górna część karoserii Golfa jest schowana, żeby nie zasłaniała).
  const cab = new THREE.Group(); body.add(cab); cab.visible = false;
  const box = (m, w, h, d, x, y, z, p = cab) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const B = golf.belt, R = golf.roof, ZW = golf.wsBase, ZT = golf.wsTop, ZB = golf.bPillar, ZC = golf.rear;
  box(PAINT, WID - 0.14, 0.05, ZT - ZC + 0.05, 0, R - 0.03, (ZT + ZC) / 2);          // dach
  const pillar = (x, z0, y0, z1, y1) => {
    const a = new THREE.Vector3(x, y0, z0), b = new THREE.Vector3(x, y1, z1), o = new THREE.Mesh(new THREE.BoxGeometry(0.07, a.distanceTo(b), 0.08), PAINT);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); cab.add(o);
  };
  for (const x of [-(WID / 2 - 0.09), WID / 2 - 0.09]) { pillar(x, ZW, B, ZT, R); pillar(x, ZB, B, ZB, R); pillar(x, ZC - 0.1, B, ZC, R); }
  const glass = (w, a, b) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, a.distanceTo(b)), GLASS);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); cab.add(o);
  };
  glass(WID - 0.2, new THREE.Vector3(0, B, ZW), new THREE.Vector3(0, R, ZT));
  box(DARK, WID - 0.14, 0.02, ZW - ZC, 0, B - 0.25, (ZW + ZC) / 2);                    // podłoga
  for (const x of [-(WID / 2 - 0.06), WID / 2 - 0.06]) box(PAINT, 0.04, 0.3, ZW - ZC, x, B - 0.12, (ZW + ZC) / 2);   // boczki drzwi
  box(TRIM, WID - 0.16, 0.13, 0.4, 0, B + 0.02, ZW - 0.12);                          // deska
  box(DARK, 0.26, 0.07, 0.05, 0.36, B + 0.1, ZW - 0.32);                             // zegary
  const wheel = new THREE.Group(); wheel.position.set(0.36, B + 0.08, ZW - 0.42); wheel.rotation.x = -0.6; cab.add(wheel);
  const steer = new THREE.Group(); wheel.add(steer);
  steer.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 24), DARK));
  { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.02), DARK); steer.add(sp);
    const sp2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), DARK); sp2.position.y = -0.08; steer.add(sp2); }
  for (const x of [0.36, -0.36]) { box(SEAT, 0.5, 0.12, 0.5, x, B - 0.2, ZB + 0.15); box(SEAT, 0.5, 0.6, 0.12, x, B + 0.1, ZB - 0.12).rotation.x = -0.15; }
  box(SEAT, WID - 0.2, 0.45, 0.45, 0, B - 0.05, ZC + 0.4);
  box(DARK, 0.2, 0.06, 0.02, 0, R - 0.1, ZT - 0.05);                                  // lusterko
  box(TAIL, WID - 0.3, 0.06, 0.02, 0, golf.tailY, -LEN / 2 - 0.01, body);            // światło stopu
  // koła Golfa: obracają się, przednie skręcają
  const wheels = golf.wheels.map(w => {
    const pivot = new THREE.Group(); pivot.position.copy(w.obj.position); root.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin); w.obj.position.set(0, 0, 0); spin.add(w.obj);
    return { pivot, spin, front: w.front };
  });
  const head = new THREE.SpotLight(0xfff0d0, 25, 30, 0.5, 0.5, 1.5);
  head.position.set(0, 0.75, LEN / 2); head.target.position.set(0, 0, LEN / 2 + 10); root.add(head, head.target);
  let view = 1;
  const setView = v => { view = v; const inCab = v === 1 && st.driving; cab.visible = inCab; for (const m of golf.cabin) m.visible = !inCab; };

  // ------------------------------------------------------------------ stan; Golf stoi tam, gdzie w scenie
  const st = { pos: new THREE.Vector3(golf.x, 0, golf.z), y: ground(golf.x, golf.z) ?? 0, h: golf.h, v: new THREE.Vector3(), steer: 0, rot: 0, driving: false, slip: 0 };
  const corners = (x, z, h) => {
    const f = [Math.sin(h), Math.cos(h)], r = [Math.cos(h), -Math.sin(h)], pts = [];
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]])
      pts.push([x + r[0] * a * WID / 2 + f[0] * b * LEN / 2, z + r[1] * a * WID / 2 + f[1] * b * LEN / 2]);
    return pts;
  };
  let hitPt = null;
  const fits = (x, z, h, y) => {
    for (const [px, pz] of corners(x, z, h)) { const g = ground(px, pz); if (g === null || g < -0.1 || Math.abs(g - y) > 0.4) { hitPt = [px, pz]; return false; } }
    return true;
  };

  // ------------------------------------------------------------------ dźwięk
  let eng = null, horn = null, screech = null;
  function soundOn() {
    const ac = fps.vehicle.ac(); if (!ac || eng) return;
    const out = ac.createGain(); out.gain.value = 0; out.connect(fps.vehicle.master());
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 2; lp.connect(out);
    const o1 = ac.createOscillator(); o1.type = 'sawtooth'; const o2 = ac.createOscillator(); o2.type = 'square';
    const g2 = ac.createGain(); g2.gain.value = 0.5; o1.connect(lp); o2.connect(g2).connect(lp);
    const n = fps.vehicle.noise(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 180; nf.Q.value = 1; ng.gain.value = 0.35; n.connect(nf).connect(ng).connect(lp);
    o1.start(); o2.start(); n.start();
    out.gain.linearRampToValueAtTime(0.32, ac.currentTime + 0.4);
    // rozruch
    o1.frequency.setValueAtTime(18, ac.currentTime); o1.frequency.linearRampToValueAtTime(60, ac.currentTime + 0.5);
    const sn = fps.vehicle.noise(), sf = ac.createBiquadFilter(), sg = ac.createGain();
    sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 1.5; sg.gain.value = 0;
    sn.connect(sf).connect(sg).connect(fps.vehicle.master()); sn.start();
    eng = { out, lp, o1, o2, n, rpm: 900 }; screech = { sg, sn };
  }
  function soundOff() {
    const ac = fps.vehicle.ac(); if (!ac || !eng) return;
    const t = ac.currentTime;
    eng.out.gain.cancelScheduledValues(t); eng.out.gain.setValueAtTime(eng.out.gain.value, t); eng.out.gain.linearRampToValueAtTime(0, t + 0.6);
    eng.o1.frequency.linearRampToValueAtTime(15, t + 0.6);
    for (const n of [eng.o1, eng.o2, eng.n, screech.sn]) n.stop(t + 0.7);
    eng = null; screech = null; hornOff();
  }
  let HORN_CURVE = null;
  function hornOn() {   // klakson: dwa tony (ok. 400 i 500 Hz) przez przester membrany i rezonans tuby
    const ac = fps.vehicle.ac(); if (!ac || horn) return;
    if (!HORN_CURVE) { HORN_CURVE = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; HORN_CURVE[i] = Math.tanh(x * 4); } }
    const g = ac.createGain(); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(0.16, ac.currentTime + 0.02); g.connect(fps.vehicle.master());
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(g);
    const pk = ac.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1500; pk.Q.value = 1.2; pk.gain.value = 9; pk.connect(lp);
    const sh = ac.createWaveShaper(); sh.curve = HORN_CURVE; sh.connect(pk);
    const a = ac.createOscillator(), b = ac.createOscillator(); a.type = b.type = 'sawtooth'; a.frequency.value = 405; b.frequency.value = 507;
    const ga = ac.createGain(); ga.gain.value = 0.5; a.connect(ga).connect(sh); b.connect(ga);
    a.start(); b.start(); horn = { a, b, g };
  }
  function hornOff() { if (!horn) return; const ac = fps.vehicle.ac(); horn.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); horn.a.stop(ac.currentTime + 0.1); horn.b.stop(ac.currentTime + 0.1); horn = null; }
  // Zderzenie: głuchy huk, zgniatana blacha (rezonanse metalu) i przy mocnych uderzeniach brzęk szkła.
  function crash(k) {
    const ac = fps.vehicle.ac(); if (!ac) return;
    const t = ac.currentTime, out = fps.vehicle.master(), burst = fps.vehicle.burst;
    k = Math.min(1.6, k);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    og.gain.setValueAtTime(0.9 * k, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.4);
    burst(t, 0.35, 900, 0.7, 0.9 * k, out, 'lowpass');
    for (const [f, d] of [[1650, 0.5], [2550, 0.4], [3900, 0.3], [5200, 0.25]]) burst(t + Math.random() * 0.03, d * (0.6 + k * 0.4), f * rnd(0.9, 1.1), 18, 0.35 * k, out);
    if (k > 0.9) for (let i = 0; i < 7; i++) burst(t + 0.05 + Math.random() * 0.3, 0.06, rnd(4000, 8000), 6, 0.18 * k, out);
  }
  function bodyHit(k) {      // potrącenie: miękkie, głuche uderzenie
    const ac = fps.vehicle.ac(); if (!ac) return;
    const t = ac.currentTime, out = fps.vehicle.master();
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.18);
    og.gain.setValueAtTime(Math.min(1.2, 0.5 + k), t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.25);
    fps.vehicle.burst(t, 0.2, 500, 0.8, Math.min(1, 0.4 + k * 0.5), out, 'lowpass');
    if (k > 0.6) fps.vehicle.burst(t, 0.25, 1900, 10, 0.2 * k, out);
  }

  // ------------------------------------------------------------------ HUD
  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;left:50%;bottom:42px;transform:translateX(-50%);font:bold 26px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none;display:none';
  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);font:bold 16px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none;display:none';
  document.body.append(hud, hint);

  // ------------------------------------------------------------------ fizyka
  const f = V(), r = V();
  let chaseInit = false, camYaw = 0; const camPos = V();
  function update(dt, inp, playerPos) {
    const h = st.h; f.set(Math.sin(h), 0, Math.cos(h)); r.set(Math.cos(h), 0, -Math.sin(h));
    let vF = st.v.dot(f), vS = st.v.dot(r);
    const on = st.driving, t = on ? inp.throttle : 0, hand = on ? inp.hand : true;
    let acc = 0;
    if (t > 0) acc = vF < -0.5 ? 12 : 7 * t * (1 - Math.max(0, vF) / VMAX);
    else if (t < 0) acc = vF > 0.5 ? -12 : -4 * (1 + Math.min(0, vF) / 7);
    vF += acc * dt;
    vF -= vF * 0.12 * dt;                                                    // opór powietrza
    if (!t) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 1.5 * dt);          // opór toczenia
    if (hand) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 3.5 * dt);
    vS *= Math.exp(-(hand && Math.abs(vF) > 3 ? 1.1 : 9) * dt);              // ręczny: tył traci przyczepność, poślizg
    const maxS = 0.6 / (1 + Math.abs(vF) * 0.05);
    st.steer += ((on ? inp.steer : 0) * maxS - st.steer) * Math.min(1, dt * 7);
    st.v.copy(f).multiplyScalar(vF).addScaledVector(r, vS);
    st.h -= vF / WB * Math.tan(st.steer) * (hand ? 1.6 : 1) * dt;
    st.slip = Math.abs(vS);
    // ruch i kolizje z otoczeniem
    const nx = st.pos.x + st.v.x * dt, nz = st.pos.z + st.v.z * dt;
    if (fits(nx, nz, st.h, st.y)) { st.pos.x = nx; st.pos.z = nz; }
    else {
      const sp = st.v.length();
      if (sp > 1.2) crash(sp / 9);
      st.v.multiplyScalar(-0.25);
      if (!fits(st.pos.x, st.pos.z, st.h, st.y)) st.h += 0.02;       // obrót utknął w przeszkodzie: odsuń
    }
    const g = ground(st.pos.x, st.pos.z);
    if (g !== null) st.y += (g - st.y) * Math.min(1, dt * 10);
    // potrącenia (tylko fikcyjne postacie)
    const speed = st.v.length();
    if (speed > 1) for (const n of fps.vehicle.npcs) {
      const d = n.root.position.clone().sub(st.pos);
      const lf = d.x * f.x + d.z * f.z, lr = d.x * r.x + d.z * r.z;
      if (Math.abs(lf) < LEN / 2 + 0.25 && Math.abs(lr) < WID / 2 + 0.2 && Math.abs(n.root.position.y - st.y) < 1.2) {
        if (fps.vehicle.hitByCar(n, speed, st.v)) { st.v.multiplyScalar(n.alive ? 0.9 : 0.95); bodyHit(speed / 12); }
      }
    }
    // wygląd
    root.position.set(st.pos.x, st.y, st.pos.z); root.rotation.y = st.h;
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, -vS * 0.02 - vF * Math.tan(st.steer) * 0.004, Math.min(1, dt * 5));
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -acc * 0.004, Math.min(1, dt * 5));
    st.rot += vF / WR * dt;
    for (const w of wheels) { w.spin.rotation.x = st.rot; if (w.front) w.pivot.rotation.y = st.steer; }
    steer.rotation.z = -st.steer * 4;
    TAIL.emissiveIntensity = on && (t < 0 && vF > 0.5 || hand) ? 2.5 : 0;
    // dźwięk: obroty z biegów
    if (eng) {
      const ac = fps.vehicle.ac(), a = Math.abs(vF), gear = Math.min(4, Math.floor(a / 5.5));
      const target = 850 + (a - gear * 5.5) / 5.5 * 3600 * (gear ? 0.75 : 1) + (gear ? 1100 : 0) + Math.max(0, t) * 700;
      eng.rpm += (target - eng.rpm) * Math.min(1, dt * 6);
      const fq = eng.rpm / 30;
      eng.o1.frequency.setTargetAtTime(fq, ac.currentTime, 0.03); eng.o2.frequency.setTargetAtTime(fq * 0.5, ac.currentTime, 0.03);
      eng.lp.frequency.setTargetAtTime(400 + eng.rpm * 0.35 + Math.max(0, t) * 600, ac.currentTime, 0.05);
      eng.out.gain.setTargetAtTime(0.22 + Math.max(0, t) * 0.18, ac.currentTime, 0.1);
      screech.sg.gain.setTargetAtTime(Math.min(0.35, Math.max(0, st.slip - 1.5) * 0.06 + (hand && a > 4 ? 0.12 : 0)), ac.currentTime, 0.05);
    }
    if (on) { inp.horn ? hornOn() : hornOff(); }
    hud.style.display = on ? '' : 'none';
    hud.textContent = `${Math.round(speed * 3.6)} km/h`;
    const near = !on && playerPos && playerPos.distanceTo(V(st.pos.x, playerPos.y, st.pos.z)) < 3.2;
    hint.style.display = near ? '' : 'none';
    hint.textContent = matchMedia('(pointer: fine)').matches ? 'E – wsiądź do samochodu' : 'Przycisk 🚗 – wsiądź';
    return near;
  }

  return {
    get driving() { return st.driving; },
    get heading() { return st.h; },
    get speed() { return st.v.length(); },
    near: p => p.distanceTo(V(st.pos.x, p.y, st.pos.z)) < 3.2,
    enter() { st.driving = true; fps.setDriving(true); soundOn(); setView(view); },
    exit() {   // wysiada po stronie kierowcy, jeśli tam wolno; inaczej po drugiej stronie
      st.driving = false; fps.setDriving(false); soundOff(); setView(view);
      for (const side of [1, -1, 0]) {
        const x = st.pos.x + Math.cos(st.h) * side * (WID / 2 + 0.6) - (side ? 0 : Math.sin(st.h) * (LEN / 2 + 0.7));
        const z = st.pos.z - Math.sin(st.h) * side * (WID / 2 + 0.6) - (side ? 0 : Math.cos(st.h) * (LEN / 2 + 0.7));
        if (ground(x, z) !== null) return V(x, 0, z);
      }
      return V(st.pos.x, 0, st.pos.z);
    },
    eye() { return root.localToWorld(V(0.36, golf.roof - 0.3, golf.bPillar + 0.05)); },
    get view() { return view; },
    toggleView() { setView(view === 1 ? 3 : 1); chaseInit = false; },
    // Kamera z tyłu: nie jest sztywno przypięta, kąt dogania kierunek auta z opóźnieniem (płynnie po skrętach).
    chase(dt, yawOff, pitchOff) {
      const target = root.position.clone().add(V(0, 1.1, 0));
      if (!chaseInit) { camYaw = st.h; camPos.copy(target); chaseInit = true; }
      const sp = st.v.length(), moveDir = sp > 2 ? Math.atan2(st.v.x, st.v.z) : st.h;
      const want = sp > 2 && st.v.dot(V(Math.sin(st.h), 0, Math.cos(st.h))) < 0 ? st.h : moveDir;   // na wstecznym patrz w kierunku auta
      const d = ((want - camYaw) % TAU + TAU * 1.5) % TAU - Math.PI;
      camYaw += d * Math.min(1, dt * 2.4);
      const y = camYaw + yawOff, dist = 6.2, hgt = Math.max(0.6, Math.min(5, 2.3 - pitchOff * 5));
      const wantPos = target.clone().add(V(-Math.sin(y) * dist, hgt, -Math.cos(y) * dist));
      const g = ground(wantPos.x, wantPos.z); if (g !== null) wantPos.y = Math.max(wantPos.y, g + 0.5);
      camPos.lerp(wantPos, Math.min(1, dt * 7));
      return { pos: camPos, look: target };
    },
    update, root,
    place(x, z, h) { st.pos.set(x, 0, z); st.h = h; st.v.set(0, 0, 0); st.y = ground(x, z) ?? 0; },
    get pos() { return st.pos; }, get vel() { return st.v; }, get y() { return st.y; }, len: LEN, wid: WID,
  };
}
