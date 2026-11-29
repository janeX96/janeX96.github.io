// Samochód: model z wnętrzem, jazda zręcznościowa z poślizgiem, dźwięki silnika, klakson, potrącenia.
// Potrącać można tylko fikcyjne postacie (przechodnie, Basia); postacie z nagrania nie są kolizją.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const LEN = 4.0, WID = 1.72, WB = 2.5, WR = 0.31, VMAX = 22;

export function createCar({ scene, ground, walk: W, fps, start, avoid }) {
  // ------------------------------------------------------------------ model (przód = +z, lewa strona = +x; kierowca po lewej)
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); scene.add(root);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, side: THREE.DoubleSide, ...o });
  const PAINT = M(0x7a1f1f, { roughness: 0.35, metalness: 0.3 }), DARK = M(0x1a1a1c, { roughness: 0.8 }),
    TRIM = M(0x2a2a2e), SEAT = M(0x3a3026, { roughness: 0.9 }), CHROME = M(0xbfc3c8, { metalness: 0.9, roughness: 0.25 }),
    GLASS = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    LAMP = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 1.5 }),
    TAIL = new THREE.MeshStandardMaterial({ color: 0x600000, emissive: 0xff1010, emissiveIntensity: 0.4 });
  const box = (m, w, h, d, x, y, z, p = body) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  // nadwozie dolne, maska, bagażnik
  box(PAINT, WID, 0.5, LEN, 0, 0.6, 0);
  const hood = box(PAINT, WID - 0.04, 0.08, 1.1, 0, 0.88, 1.38); hood.rotation.x = 0.06;
  box(PAINT, WID - 0.04, 0.1, 0.7, 0, 0.88, -1.6);
  box(DARK, WID + 0.04, 0.16, 0.18, 0, 0.42, LEN / 2 + 0.02);     // zderzaki
  box(DARK, WID + 0.04, 0.16, 0.18, 0, 0.42, -LEN / 2 - 0.02);
  for (const x of [-0.6, 0.6]) {
    box(LAMP, 0.32, 0.12, 0.04, x, 0.72, LEN / 2 + 0.005);
    box(TAIL, 0.3, 0.12, 0.04, x, 0.72, -LEN / 2 - 0.005);
  }
  box(CHROME, 0.7, 0.14, 0.03, 0, 0.66, LEN / 2 + 0.01);          // atrapa
  // kabina: dach, słupki, szyby
  box(PAINT, WID - 0.14, 0.06, 1.75, 0, 1.42, -0.25);
  const pillar = (x, z0, y0, z1, y1) => {
    const a = V(x, y0, z0), b = V(x, y1, z1), o = new THREE.Mesh(new THREE.BoxGeometry(0.07, a.distanceTo(b), 0.07), PAINT);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); body.add(o);
  };
  for (const x of [-(WID / 2 - 0.08), WID / 2 - 0.08]) {
    pillar(x, 0.95, 0.88, 0.6, 1.42);     // A
    pillar(x, -0.15, 0.88, -0.15, 1.42);  // B
    pillar(x, -1.25, 0.88, -1.1, 1.42);   // C
  }
  const glass = (w, a, b) => {            // szyba między dwoma krawędziami (dolna a, górna b)
    const len = a.distanceTo(b), o = new THREE.Mesh(new THREE.PlaneGeometry(w, len), GLASS);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); body.add(o); return o;
  };
  glass(WID - 0.2, V(0, 0.9, 0.95), V(0, 1.42, 0.6));      // przednia
  glass(WID - 0.2, V(0, 0.9, -1.25), V(0, 1.42, -1.1));    // tylna
  for (const x of [-(WID / 2 - 0.07), WID / 2 - 0.07]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.5), GLASS); s.position.set(x, 1.16, -0.25); s.rotation.y = Math.PI / 2; body.add(s);
  }
  // wnętrze: deska, kierownica, fotele, lusterko
  box(DARK, WID - 0.12, 0.02, 2.3, 0, 0.86, -0.25);                 // podłoga kabiny
  box(TRIM, WID - 0.16, 0.14, 0.42, 0, 0.84, 0.8);
  box(DARK, 0.26, 0.07, 0.05, 0.36, 0.93, 0.58);                     // zegary
  const wheel = new THREE.Group(); wheel.position.set(0.36, 0.93, 0.42); wheel.rotation.x = -0.6; body.add(wheel);
  const steer = new THREE.Group(); wheel.add(steer);
  steer.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 24), DARK));
  { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.02), DARK); steer.add(sp);
    const sp2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), DARK); sp2.position.y = -0.08; steer.add(sp2); }
  for (const x of [0.36, -0.36]) { box(SEAT, 0.5, 0.12, 0.5, x, 0.62, -0.15); box(SEAT, 0.5, 0.6, 0.12, x, 0.95, -0.42).rotation.x = -0.15; }
  box(SEAT, WID - 0.2, 0.5, 0.5, 0, 0.8, -0.95);
  box(DARK, 0.2, 0.06, 0.02, 0, 1.33, 0.62);                       // lusterko
  // koła
  const wheels = [];
  for (const [x, z] of [[0.78, WB / 2], [-0.78, WB / 2], [0.78, -WB / 2], [-0.78, -WB / 2]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, WR, z); root.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, 0.2, 18), DARK); t.rotation.z = Math.PI / 2; spin.add(t);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(WR * 0.55, WR * 0.55, 0.21, 12), CHROME); h.rotation.z = Math.PI / 2; spin.add(h);
    wheels.push({ pivot, spin, front: z > 0 });
  }
  const head = new THREE.SpotLight(0xfff0d0, 25, 30, 0.5, 0.5, 1.5);
  head.position.set(0, 0.75, LEN / 2); head.target.position.set(0, 0, LEN / 2 + 10); root.add(head, head.target);

  // ------------------------------------------------------------------ miejsce parkowania: płaski, wolny prostokąt blisko startu
  const st = { pos: V(), y: 0, h: 0, v: V(), steer: 0, rot: 0, driving: false, slip: 0 };
  const corners = (x, z, h) => {
    const f = [Math.sin(h), Math.cos(h)], r = [Math.cos(h), -Math.sin(h)], pts = [];
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]])
      pts.push([x + r[0] * a * WID / 2 + f[0] * b * LEN / 2, z + r[1] * a * WID / 2 + f[1] * b * LEN / 2]);
    return pts;
  };
  const fits = (x, z, h, y) => {
    for (const [px, pz] of corners(x, z, h)) { const g = ground(px, pz); if (g === null || g < -0.1 || Math.abs(g - y) > 0.4) return false; }
    return true;
  };
  {
    let best = null;
    for (let r = 4; r < 30 && !best; r += 0.5)
      for (let a = 0; a < Math.PI * 2 && !best; a += 0.15) {
        const x = start.x + Math.cos(a) * r, z = start.z + Math.sin(a) * r, g = ground(x, z);
        if (g === null || (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 6)) continue;
        for (const h of [0, Math.PI / 2]) if (fits(x, z, h, g) && fits(x, z, h + 0.3, g)) { best = [x, z, h, g]; break; }
      }
    best ??= [start.x + 5, start.z, 0, ground(start.x + 5, start.z) ?? 0];
    st.pos.set(best[0], 0, best[1]); st.h = best[2]; st.y = best[3];
  }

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
  function hornOn() {
    const ac = fps.vehicle.ac(); if (!ac || horn) return;
    const g = ac.createGain(); g.gain.value = 0.22; g.connect(fps.vehicle.master());
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7; bp.connect(g);
    const a = ac.createOscillator(), b = ac.createOscillator(); a.type = b.type = 'square'; a.frequency.value = 415; b.frequency.value = 520;
    a.connect(bp); b.connect(bp); a.start(); b.start(); horn = { a, b, g };
  }
  function hornOff() { if (!horn) return; const ac = fps.vehicle.ac(); horn.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); horn.a.stop(ac.currentTime + 0.1); horn.b.stop(ac.currentTime + 0.1); horn = null; }
  const thump = k => fps.vehicle.burst(fps.vehicle.ac().currentTime, 0.25, 160, 0.8, Math.min(1.5, k), fps.vehicle.master(), 'lowpass');

  // ------------------------------------------------------------------ HUD
  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;left:50%;bottom:42px;transform:translateX(-50%);font:bold 26px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none;display:none';
  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);font:bold 16px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none;display:none';
  document.body.append(hud, hint);

  // ------------------------------------------------------------------ fizyka
  const f = V(), r = V();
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
      if (sp > 2 && fps.vehicle.ac()) thump(sp / 8);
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
        if (fps.vehicle.hitByCar(n, speed, st.v)) { st.v.multiplyScalar(n.alive ? 0.9 : 0.95); if (fps.vehicle.ac()) thump(0.5 + speed / 12); }
      }
    }
    // wygląd
    root.position.set(st.pos.x, st.y, st.pos.z); root.rotation.y = st.h;
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, -vS * 0.02 - vF * Math.tan(st.steer) * 0.004, Math.min(1, dt * 5));
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -acc * 0.004, Math.min(1, dt * 5));
    st.rot += vF / WR * dt;
    for (const w of wheels) { w.spin.rotation.x = st.rot; if (w.front) w.pivot.rotation.y = st.steer; }
    steer.rotation.z = -st.steer * 4;
    TAIL.emissiveIntensity = on && (t < 0 && vF > 0.5 || hand) ? 2 : 0.4;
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
    enter() { st.driving = true; fps.setDriving(true); soundOn(); },
    exit() {   // wysiada po stronie kierowcy, jeśli tam wolno; inaczej po drugiej stronie
      st.driving = false; fps.setDriving(false); soundOff();
      for (const side of [1, -1, 0]) {
        const x = st.pos.x + Math.cos(st.h) * side * (WID / 2 + 0.6) - (side ? 0 : Math.sin(st.h) * (LEN / 2 + 0.7));
        const z = st.pos.z - Math.sin(st.h) * side * (WID / 2 + 0.6) - (side ? 0 : Math.cos(st.h) * (LEN / 2 + 0.7));
        if (ground(x, z) !== null) return V(x, 0, z);
      }
      return V(st.pos.x, 0, st.pos.z);
    },
    eye() { return root.localToWorld(V(0.36, 1.27, -0.3)); },
    update, root,
    place(x, z, h) { st.pos.set(x, 0, z); st.h = h; st.v.set(0, 0, 0); st.y = ground(x, z) ?? 0; },
  };
}
