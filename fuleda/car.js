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
    TRIM = M(0x2a2a2e),
    GLASS = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    TAIL = new THREE.MeshStandardMaterial({ color: 0x600000, emissive: 0xff1010, emissiveIntensity: 0 });
  // Wnętrze w stylu Golfa II, widoczne tylko z widoku kierowcy (wtedy górna część karoserii jest schowana, żeby nie zasłaniała).
  const cab = new THREE.Group(); body.add(cab); cab.visible = false;
  const box = (m, w, h, d, x, y, z, p = cab) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const B = golf.belt, R = golf.roof, ZW = golf.wsBase, ZT = golf.wsTop, ZB = golf.bPillar, ZC = golf.rear;
  const PLAST = M(0x2e2f32, { roughness: 0.9 }), PLAST2 = M(0x44464a, { roughness: 0.85 }), HEAD = M(0xb9b5ab, { roughness: 1 }),
    DOOR = M(0x7d7f84, { roughness: 0.95 }), CARPET = M(0x161617, { roughness: 1 }), CHROME = M(0xc4c8cc, { metalness: 0.9, roughness: 0.25 }),
    BLACK = M(0x111112, { roughness: 0.7 }), RED = M(0xb01818, { roughness: 0.8 });
  // tapicerka foteli: szara tkanina w paski
  const fab = document.createElement('canvas'); fab.width = 64; fab.height = 64;
  { const c = fab.getContext('2d'); c.fillStyle = '#5a5c63'; c.fillRect(0, 0, 64, 64);
    const st = ['#3e4046', '#70737b', '#4c4e55', '#8a8d95', '#45474d', '#62646c'];
    for (let y = 0, k = 0; y < 64; k++) { const h = [6, 3, 8, 2, 5, 4][k % 6]; c.fillStyle = st[k % st.length]; c.fillRect(0, y, 64, h); y += h; }
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; c.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); } }
  const fabTex = new THREE.CanvasTexture(fab); fabTex.wrapS = fabTex.wrapT = THREE.RepeatWrapping; fabTex.repeat.set(2, 3); fabTex.colorSpace = THREE.SRGBColorSpace;
  const SEAT = new THREE.MeshStandardMaterial({ map: fabTex, roughness: 1 });
  // podsufitka, słupki z szarą okładziną, szyby
  box(HEAD, WID - 0.16, 0.02, ZT - ZC + 0.1, 0, R - 0.06, (ZT + ZC) / 2);
  const pillar = (x, z0, y0, z1, y1, m = PLAST2) => {
    const a = new THREE.Vector3(x, y0, z0), b = new THREE.Vector3(x, y1, z1), o = new THREE.Mesh(new THREE.BoxGeometry(0.08, a.distanceTo(b), 0.09), m);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); cab.add(o);
  };
  for (const x of [-(WID / 2 - 0.1), WID / 2 - 0.1]) { pillar(x, ZW, B, ZT, R - 0.05); pillar(x, ZB, B, ZB, R - 0.05); pillar(x, ZC - 0.1, B, ZC, R - 0.05); }
  const glass = (w, a, b) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, a.distanceTo(b)), GLASS);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); cab.add(o);
  };
  glass(WID - 0.2, new THREE.Vector3(0, B, ZW), new THREE.Vector3(0, R - 0.05, ZT));
  glass(WID - 0.2, new THREE.Vector3(0, B, ZC - 0.1), new THREE.Vector3(0, R - 0.05, ZC));
  for (const x of [-(WID / 2 - 0.08), WID / 2 - 0.08]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(ZW - ZC, R - 0.05 - B), GLASS); s.position.set(x, (B + R - 0.05) / 2, (ZW + ZC) / 2); s.rotation.y = Math.PI / 2; cab.add(s);
  }
  // podłoga i boczki drzwi z podłokietnikiem, klamką i korbką szyby
  box(CARPET, WID - 0.14, 0.02, ZW - ZC + 0.3, 0, B - 0.5, (ZW + ZC) / 2);
  for (const x of [0.36, -0.36]) { box(RED, 0.44, 0.005, 0.012, x, B - 0.485, ZW - 0.5); box(RED, 0.012, 0.005, 0.5, x + 0.22, B - 0.485, ZW - 0.75); box(RED, 0.012, 0.005, 0.5, x - 0.22, B - 0.485, ZW - 0.75); }   // dywaniki z czerwoną lamówką
  for (const x of [0.25, -0.25]) { const w = box(BLACK, 0.5, 0.012, 0.02, x, B + 0.015, ZW + 0.06); w.rotation.z = x > 0 ? 0.12 : 0.05; }   // wycieraczki
  for (const sx of [-1, 1]) {
    const x = sx * (WID / 2 - 0.07);
    box(DOOR, 0.04, 0.5, ZW - ZC, x, B - 0.25, (ZW + ZC) / 2);
    box(PLAST, 0.06, 0.05, 0.42, x - sx * 0.04, B - 0.17, ZB + 0.28);                      // podłokietnik
    box(CHROME, 0.02, 0.025, 0.09, x - sx * 0.035, B - 0.05, ZB + 0.55);                  // klamka
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), PLAST); crank.rotation.x = Math.PI / 2;
    crank.position.set(x - sx * 0.04, B - 0.3, ZB + 0.45); cab.add(crank);
    box(PLAST, 0.025, 0.06, 0.012, x - sx * 0.05, B - 0.3, ZB + 0.49);
  }
  // deska rozdzielcza (Golf II): grafitowa półka, kratki nawiewu na końcach, w środku przyciski, radio i suwaki ogrzewania
  box(PLAST2, WID - 0.12, 0.09, 0.46, 0, B + 0.02, ZW - 0.2);
  box(PLAST, WID - 0.12, 0.3, 0.1, 0, B - 0.17, ZW - 0.42);
  box(PLAST2, WID - 0.12, 0.03, 0.12, 0, B - 0.06, ZW - 0.44);                            // listwa pod zegarami
  const grille = (x, y, w, h) => {
    box(PLAST, w + 0.02, h + 0.02, 0.02, x, y, ZW - 0.475);
    box(BLACK, w, h, 0.02, x, y, ZW - 0.478);
    for (let k = 1; k < 4; k++) box(PLAST2, w, 0.004, 0.01, x, y - h / 2 + k * h / 4, ZW - 0.49);
    for (let k = 1; k < 5; k++) box(PLAST2, 0.004, h, 0.01, x - w / 2 + k * w / 5, y, ZW - 0.49);
  };
  grille(WID / 2 - 0.17, B - 0.03, 0.12, 0.08); grille(-(WID / 2 - 0.17), B - 0.03, 0.12, 0.08);
  grille(-0.05, B - 0.21, 0.13, 0.05); grille(-0.21, B - 0.21, 0.13, 0.05);
  // środek: trzy przyciski (jeden czerwony, światła awaryjne), radio kasetowe, suwaki i pokrętło ogrzewania
  for (const [x, m] of [[0.0, PLAST], [-0.045, PLAST], [-0.09, RED]]) box(m, 0.035, 0.045, 0.02, x, B + 0.07, ZW - 0.475);
  box(BLACK, 0.27, 0.07, 0.02, -0.25, B + 0.06, ZW - 0.475);
  for (let k = 0; k < 6; k++) box(CHROME, 0.016, 0.012, 0.012, -0.31 + k * 0.022, B + 0.045, ZW - 0.49);
  for (const x of [-0.14, -0.36]) { const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), CHROME); kn.rotation.x = Math.PI / 2; kn.position.set(x, B + 0.07, ZW - 0.49); cab.add(kn); }
  box(new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffa030, emissiveIntensity: 0.5 }), 0.08, 0.012, 0.005, -0.25, B + 0.075, ZW - 0.488);
  box(BLACK, 0.27, 0.07, 0.02, -0.25, B - 0.025, ZW - 0.475);
  for (const y of [-0.01, -0.035]) box(CHROME, 0.16, 0.008, 0.01, -0.27, B + y, ZW - 0.49);
  { const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), PLAST2); kn.rotation.x = Math.PI / 2; kn.position.set(-0.14, B - 0.025, ZW - 0.49); cab.add(kn); }
  box(PLAST, 0.36, 0.13, 0.02, -0.4, B - 0.2, ZW - 0.475);                                // schowek
  box(PLAST, 0.26, 0.42, 0.3, -0.05, B - 0.35, ZW - 0.55);                                // konsola
  box(PLAST2, 0.22, 0.06, 0.12, -0.05, B - 0.3, ZW - 0.72);                               // schowek-popielniczka
  box(BLACK, 0.16, 0.025, 0.01, -0.05, B - 0.29, ZW - 0.785);
  // zegary w prostokątnej osłonie przed kierowcą: prędkościomierz, kontrolki, obrotomierz; obok dwa przełączniki
  box(PLAST2, 0.6, 0.05, 0.26, 0.31, B + 0.14, ZW - 0.34);
  box(PLAST2, 0.6, 0.2, 0.03, 0.31, B + 0.04, ZW - 0.47);
  box(BLACK, 0.54, 0.15, 0.02, 0.31, B + 0.04, ZW - 0.475);
  for (let k = 0; k < 6; k++) box(new THREE.MeshStandardMaterial({ color: 0x200505, emissive: [0xff2020, 0x20ff40, 0xffa020][k % 3], emissiveIntensity: 0.25 }), 0.012, 0.008, 0.004, 0.29 + (k % 3) * 0.02, B + 0.06 - Math.floor(k / 3) * 0.02, ZW - 0.488);
  for (const y of [0.07, 0.0]) box(PLAST, 0.03, 0.045, 0.02, 0.64, B + y, ZW - 0.475);
  function dial(max, step, red, label) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#0c0c0d'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill();
    c.strokeStyle = '#ddd'; c.fillStyle = '#ddd'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let v = 0; v <= max; v += step / 2) {
      const a = (135 - v / max * 270) * Math.PI / 180, major = v % step === 0;
      c.strokeStyle = red && v >= red ? '#e03030' : '#ddd'; c.lineWidth = major ? 3 : 1.5;
      c.beginPath(); c.moveTo(64 - Math.sin(a) * 58, 64 - Math.cos(a) * 58); c.lineTo(64 - Math.sin(a) * (major ? 48 : 53), 64 - Math.cos(a) * (major ? 48 : 53)); c.stroke();
      if (major) { c.fillStyle = red && v >= red ? '#e03030' : '#ddd'; c.fillText(String(label ? v / label : v), 64 - Math.sin(a) * 37, 64 - Math.cos(a) * 37); }
    }
    c.font = '9px sans-serif'; c.fillStyle = '#aaa'; c.fillText(label ? 'x1000/min' : 'km/h', 64, 92);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(); g.rotation.y = Math.PI;
    g.add(new THREE.Mesh(new THREE.CircleGeometry(0.058, 32), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.6 })));
    const needle = new THREE.Group(); needle.position.z = 0.003; g.add(needle);
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.05), new THREE.MeshBasicMaterial({ color: 0xff5020 })); n.position.y = 0.022; needle.add(n);
    needle.add(new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), PLAST));
    return { g, needle, max };
  }
  const speedo = dial(200, 20, 0, 0), tacho = dial(7000, 1000, 6000, 1000);
  speedo.g.position.set(0.44, B + 0.055, ZW - 0.488); tacho.g.position.set(0.18, B + 0.055, ZW - 0.488); speedo.g.scale.setScalar(1.15); tacho.g.scale.setScalar(1.15);
  cab.add(speedo.g, tacho.g);
  // kierownica: czteroramienna, z kolumną
  const wheel = new THREE.Group(); wheel.position.set(0.36, B - 0.05, ZW - 0.62); wheel.rotation.x = 0.42; cab.add(wheel);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), PLAST); column.rotation.x = Math.PI / 2; column.position.z = 0.15; wheel.add(column);
  const steer = new THREE.Group(); wheel.add(steer);
  // kierownica jak w Golfie II: gruby wieniec, prostokątna poduszka z czterema okrągłymi przyciskami
  steer.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 12, 36), PLAST2));
  { const pad = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.04), PLAST2); pad.position.y = -0.02; steer.add(pad);
    for (const a of [0.25, Math.PI - 0.25, Math.PI + 0.35, -0.35]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.03), PLAST2);
      sp.position.set(Math.cos(a) * 0.165, Math.sin(a) * 0.165 - 0.02, 0); sp.rotation.z = a; steer.add(sp);
    }
    for (const [x, y] of [[-0.09, 0.025], [0.09, 0.025], [-0.09, -0.065], [0.09, -0.065]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 16), PLAST); b.rotation.x = Math.PI / 2; b.position.set(x, y, -0.025); steer.add(b);
    }
    const emb = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 16), PLAST); emb.position.set(0, -0.02, -0.022); steer.add(emb); }
  // manetki kierunkowskazów i wycieraczek
  for (const sx of [1, -1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.015), PLAST); sk.position.set(sx * 0.1, 0.02, 0.06); wheel.add(sk); }
  // dźwignia biegów w mieszku i hamulec ręczny
  { const boot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.08, 10), PLAST); boot.position.set(0, B - 0.12, ZB + 0.32); cab.add(boot);
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), CHROME); lever.position.set(0, B - 0.0, ZB + 0.3); lever.rotation.x = -0.15; cab.add(lever);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), PLAST); knob.position.set(0, B + 0.1, ZB + 0.29); cab.add(knob);
    box(PLAST, 0.16, 0.12, 0.5, 0, B - 0.38, ZB + 0.05);                                    // tunel
    const hb = box(PLAST2, 0.035, 0.03, 0.22, 0, B - 0.28, ZB - 0.02); hb.rotation.x = -0.25; }
  // fotele z zagłówkami, tylna kanapa
  for (const x of [0.36, -0.36]) {
    box(SEAT, 0.48, 0.13, 0.5, x, B - 0.36, ZB + 0.1);
    const back = box(SEAT, 0.48, 0.62, 0.12, x, B - 0.04, ZB - 0.2); back.rotation.x = -0.18;
    box(SEAT, 0.26, 0.17, 0.08, x, B + 0.36, ZB - 0.28);
    for (const px of [-0.08, 0.08]) box(CHROME, 0.012, 0.08, 0.012, x + px, B + 0.25, ZB - 0.27);
  }
  box(SEAT, WID - 0.22, 0.14, 0.45, 0, B - 0.36, ZC + 0.42); box(SEAT, WID - 0.22, 0.55, 0.12, 0, B - 0.05, ZC + 0.15).rotation.x = -0.2;
  // osłony przeciwsłoneczne i lusterko
  for (const x of [0.36, -0.36]) { const v = box(HEAD, 0.4, 0.02, 0.16, x, R - 0.09, ZT - 0.12); v.rotation.x = 0.15; }
  box(PLAST, 0.02, 0.07, 0.02, 0, R - 0.1, ZT - 0.06); box(PLAST, 0.22, 0.06, 0.025, 0, R - 0.15, ZT - 0.08);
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
  // Auto mieści się, gdy pod każdym narożnikiem jest grunt i nie ma uskoku: narożniki porównujemy z gruntem pod środkiem
  // (nie z wygładzoną wysokością auta, która przy szybkiej jeździe po zboczu zostaje w tyle i dawała fałszywe zderzenia).
  const fits = (x, z, h, y) => {
    const gc = ground(x, z);
    if (gc === null || Math.abs(gc - y) > 0.6) { hitPt = [x, z]; return false; }
    for (const [px, pz] of corners(x, z, h)) { const g = ground(px, pz); if (g === null || g < -2.3 || Math.abs(g - gc) > 0.55) { hitPt = [px, pz]; return false; } }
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
    const deg = Math.PI / 180;
    speedo.needle.rotation.z = (135 - Math.min(1, Math.abs(vF) * 3.6 / speedo.max) * 270) * deg;
    tacho.needle.rotation.z = (135 - Math.min(1, (eng ? eng.rpm : 0) / tacho.max) * 270) * deg;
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
    fitsAt: (x, z, h) => fits(x, z, h, ground(x, z) ?? 0),
    get pos() { return st.pos; }, get vel() { return st.v; }, get y() { return st.y; }, len: LEN, wid: WID,
  };
}
