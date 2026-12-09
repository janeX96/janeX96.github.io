// Działka w pasie za samochodami, schodząca nad brzeg jeziora (według zdjęć z 6.12.2026, folder zdjecia_mapy).
// Za autami placyk do przejścia, kamienny murek na uskoku, małe kamienne schodki na lewo od drzewa (patrząc na jezioro),
// stromy trawiasty skos, na dole płaski trawnik: stół piknikowy z parasolem, biały stolik i krzesła,
// złożony fioletowy parasol w wiadrze, palety, stare czerwone łódki, opony, gałęzie, kosiarka, przy brzegu
// głazy i zielona łódka na wodzie. Krzewy za białym autem przesunięte w lewo (+x).
// Współrzędne jak w Blenderze: x wzdłuż domu, y od drogi w głąb (jezioro ma y < -16), h = wysokość. three: z = -y.
import * as THREE from 'three';
import { EXT, WARP } from './mieszkanie.js';   // dom dłuższy o EXT w stronę tarasu i głębszy w stronę tyłu: słup, jarzębina i krzewy za tarasem też dalej
const Q = (x, y) => [x + EXT, WARP(x, y)[1]];   // dawne miejsce za tarasem → nowe

// obszar działki: rdzeń X0..X1 (tu teren ma nowy profil), z boków pasy przejścia do starego terenu
// (Janek 6.12.2026: działka to pas za samochodami, x 15,6–23,6; kamienne schodki na lewo od drzewa, patrząc od drogi na jezioro, czyli w stronę +x)
const X0 = 15.6, X1 = 23.6, BL0 = 0.5, BL1 = 1.0, YTOP = -3.3, YBOT = -16.3;
const ST = [19.55, 20.35], ST_Y0 = -4.45, ST_Y1 = -10.6, ST_H1 = -2.1, ST_N = 12;   // schodki
const WALL_Y = -4.6, WALL_LO = -0.75;                                                 // murek z kamienia polnego (na istniejącym uskoku terenu)

// profil wzdłuż y (rdzeń działki, poza schodami)
function profile(y) {
  if (y >= WALL_Y + 0.05) return 0;
  if (y >= WALL_Y - 0.05) return WALL_LO * (WALL_Y + 0.05 - y) / 0.1;
  if (y >= -10.8) { const t = (WALL_Y - 0.05 - y) / (WALL_Y - 0.05 + 10.8); return WALL_LO + (-2.15 - WALL_LO) * (t + 0.12 * Math.sin(Math.PI * t)); }
  if (y >= -15.6) return -2.15 + (-2.3 + 2.15) * (-10.8 - y) / 4.8;
  return -2.3;
}
function stairs(y) {
  if (y >= ST_Y0) return 0;
  if (y <= ST_Y1) return profile(y);
  const k = Math.min(ST_N - 1, Math.floor((ST_Y0 - y) / ((ST_Y0 - ST_Y1) / ST_N)));
  return ST_H1 * (k + 1) / ST_N;
}

export function buildDzialka({ scene, envMeshes, W, grid }) {
  const statics = [], grp = new THREE.Group(); grp.name = 'dzialka'; scene.add(grp);
  const P = (x, h, y) => new THREE.Vector3(x, h, -y);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

  // ---- stary teren: interpolacja trójkątów M_grass (przed zmianą)
  const grassMesh = envMeshes.find(m => m.name === 'M_grass');
  const tris = [];
  {
    const Pa = grassMesh.geometry.attributes.position.array, I = grassMesh.geometry.index.array;
    for (let t = 0; t < I.length; t += 3) {
      const v = [0, 1, 2].map(k => [Pa[I[t + k] * 3], -Pa[I[t + k] * 3 + 2], Pa[I[t + k] * 3 + 1]]);
      const xs = v.map(q => q[0]), ys = v.map(q => q[1]);
      if (Math.max(...xs) < X0 - BL0 - 0.5 || Math.min(...xs) > X1 + BL1 + 5 || Math.max(...ys) < YBOT - 1 || Math.min(...ys) > YTOP + 1) continue;
      tris.push(v);
    }
  }
  const oldH = (x, y) => {
    let best = null;
    for (const [a, b, c] of tris) {
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
      const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const h = l1 * a[2] + l2 * b[2] + l3 * c[2]; if (best === null || h > best) best = h;
    }
    return best;
  };
  // ---- więcej miejsca na przejście: krzewy za białym autem przesunięte w lewo (+x),
  // całe kępy (trójkąty wybierane po środku ciężkości), razem z zablokowanymi komórkami siatki
  const cellIdx0 = (x, y) => { const i = Math.floor((x - W.x0) / W.cell), j = Math.floor((y - W.y0) / W.cell); return i < 0 || j < 0 || i >= W.w || j >= W.h ? -1 : j * W.w + i; };
  const shiftBushes = (re, [x0, x1, y0, y1], dx) => {
    for (const m of envMeshes) {
      if (!re.test(m.name)) continue;
      const g = m.geometry, Pa = g.attributes.position.array, I = g.index.array, vs = new Set();
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = (Pa[a] + Pa[b] + Pa[c]) / 3, y = -(Pa[a + 2] + Pa[b + 2] + Pa[c + 2]) / 3;
        if (x > x0 && x < x1 && y > y0 && y < y1) { vs.add(I[t]); vs.add(I[t + 1]); vs.add(I[t + 2]); }
      }
      for (const v of vs) Pa[v * 3] += dx;
      if (vs.size) { g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); }
    }
    const was = [];
    for (let x = x0 + W.cell / 2; x < x1; x += W.cell) for (let y = y0 + W.cell / 2; y < y1; y += W.cell) {
      const i = cellIdx0(x, y); if (i >= 0 && grid[i] === -32768) { was.push([x, y]); const h = oldH(x, y); grid[i] = Math.round((h ?? 0) * 1000); }
    }
    for (const [x, y] of was) { const i = cellIdx0(x + dx, y); if (i >= 0) grid[i] = -32768; }
  };
  shiftBushes(/^M_hedge$/, [18.4, 21.0, -5.8, -2.5], 2.4);          // krzewy za białym autem, przy górze schodków

  // ---- nowy teren: waga przejścia w x i na dole, schody z bocznym przejściem 0,3 m
  const wX = x => x <= X0 - BL0 || x >= X1 + BL1 ? 0 : x < X0 ? (x - X0 + BL0) / BL0 : x > X1 ? (X1 + BL1 - x) / BL1 : 1;
  const target = (x, y, old) => {
    let t = profile(y);
    const sx = Math.max(ST[0] - x, x - ST[1], 0);
    if (sx < 0.3) { const s = stairs(y), f = 1 - sx / 0.3; t = t + (s - t) * f; }
    if (y < -15.6) { const f = Math.min(1, (-15.6 - y) / 0.7); t = t + (old - t) * f; }
    return t;
  };
  const newH = (x, y, old = oldH(x, y)) => {
    if (old === null) return null;
    const w = wX(x); if (w <= 0 || y > YTOP || y < YBOT) return old;
    const s = w * w * (3 - 2 * w);
    return old + (target(x, y, old) - old) * s;
  };

  // ---- przesunięcie istniejącej geometrii (drzewa, krzaki, trawa) o różnicę terenu
  const RX0 = X0 - BL0, RX1 = X1 + BL1;
  for (const m of envMeshes) {
    if (/^M_(water|moon|moonpath|farforest|sky|stars)$/.test(m.name) || m.material.transparent) continue;
    const Pa = m.geometry.attributes.position.array; let ch = false;
    for (let i = 0; i < Pa.length; i += 3) {
      const x = Pa[i], y = -Pa[i + 2]; if (x <= RX0 || x >= RX1 || y > YTOP || y < YBOT) continue;
      const o = oldH(x, y); if (o === null) continue;
      let d = newH(x, y, o) - o;
      // stara trawa chowa się pod nową siatką działki (dokładniejszą), na brzegach obszaru wraca do swojej wysokości
      if (m === grassMesh) { const w = wX(x), e = Math.min(w, Math.max(0, (YTOP - y) / 0.4), Math.max(0, (y - YBOT) / 0.4)); d -= 0.5 * Math.min(1, e * 3); }
      if (d) { Pa[i + 1] += d; ch = true; }
    }
    if (ch) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
  }
  // ---- gęsta siatka trawy działki (co 0,1 m), ten sam materiał co trawa sceny
  {
    const D = 0.1, nx = Math.round((RX1 - RX0) / D), ny = Math.round((YTOP - YBOT) / D);
    const pos = new Float32Array((nx + 1) * (ny + 1) * 3), uv = new Float32Array((nx + 1) * (ny + 1) * 2), idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = RX0 + i * D, y = YTOP - j * D, k = j * (nx + 1) + i;
      const o = oldH(x, y) ?? -2.3, h = newH(x, y, o);
      pos.set([x, h, -y], k * 3); uv.set([x * 0.8, y * 0.8], k * 2);
      if (i < nx && j < ny) { const a = k, b = k + 1, c = k + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mat = grassMesh.material.clone(); mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -2;
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.name = 'dzialka_teren'; grp.add(o); statics.push(o);
  }
  // ---- siatka chodzenia: wolne komórki dostają nową wysokość
  const cellIdx = (x, y) => { const i = Math.floor((x - W.x0) / W.cell), j = Math.floor((y - W.y0) / W.cell); return i < 0 || j < 0 || i >= W.w || j >= W.h ? -1 : j * W.w + i; };
  for (let x = RX0 + W.cell / 2; x < RX1; x += W.cell) for (let y = YBOT + W.cell / 2; y < YTOP; y += W.cell) {
    const i = cellIdx(x, y); if (i < 0 || grid[i] === -32768) continue;
    const h = newH(x, y); if (h !== null) grid[i] = Math.round(h * 1000);
  }
  // przy murku (0,75 m spadku) nie da się wejść na górę inaczej niż schodami: komórka pod murkiem zamknięta
  const block = (x0, x1, y0, y1) => { for (let x = x0 + 0.01; x < x1; x += W.cell / 2) for (let y = y0 + 0.01; y < y1; y += W.cell / 2) { const i = cellIdx(x, y); if (i >= 0) grid[i] = -32768; } };
  const hAt = (x, y) => newH(x, y) ?? 0;

  const box = (x0, x1, h0, h1, y0, y1, m, solid = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), m);
    o.position.copy(P((x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2)); o.castShadow = o.receiveShadow = true; grp.add(o);
    if (solid) statics.push(o); return o;
  };
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };

  // ---- murek z kamienia polnego na skraju placyku za samochodami (dwa odcinki, między nimi schodki)
  {
    const stone = tex(256, 64, (c, w, h) => { c.fillStyle = '#6d6a62'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const v = 110 + Math.random() * 70 | 0; c.fillStyle = `rgb(${v},${v - 6 - Math.random() * 14 | 0},${v - 18})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 12, 6 + Math.random() * 7, Math.random() * 3, 0, 6.3); c.fill(); } });
    stone.repeat.set(2, 1);
    const SM = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.95 });
    for (const [a, b] of [[X0 - 0.5, ST[0] - 0.02], [ST[1] + 0.02, X1 + 0.6]]) {
      const wall = box(a, b, WALL_LO - 0.15, 0.1, WALL_Y - 0.12, WALL_Y + 0.1, SM); wall.name = 'murek';
      block(a, b, WALL_Y - 0.3, WALL_Y + 0.12);
    }
    // betonowy krawężnik na dole skosu, przed którym stoi biały stolik (przerwa na dole schodków)
    const KH = hAt((X0 + X1) / 2, -11.35) + 0.06, KM = M(0xa8a59d, { roughness: 0.9 });
    box(X0, ST[0] - 0.1, -2.2, KH, -11.42, -11.3, KM, false); box(ST[1] + 0.1, X1 - 0.6, -2.2, KH, -11.42, -11.3, KM, false);
  }
  // ---- małe schodki z kamiennych płyt (nieregularne, szarobrązowe), bez poręczy
  {
    const run = (ST_Y0 - ST_Y1) / ST_N, cols = [0x8c877c, 0x7e786d, 0x948d80, 0x857f72];
    for (let k = 0; k < ST_N; k++) {
      const yA = ST_Y0 - k * run, yB = yA - run, h = ST_H1 * (k + 1) / ST_N, j = (Math.random() - 0.5) * 0.08;
      const s = box(ST[0] - 0.04 + j, ST[1] + 0.04 + j, h - 0.2, h + 0.02, yB, yA + 0.06, M(cols[k % 4], { roughness: 1 }), false);
      s.rotation.y = (Math.random() - 0.5) * 0.08;
    }
    box(ST[0] - 0.05, ST[1] + 0.05, ST_H1 - 0.15, ST_H1 + 0.02, ST_Y1 - 0.45, ST_Y1, M(0x857f72, { roughness: 1 }), false);   // płyta na dole
    // kamienie po bokach schodków
    const RK = M(0x6f6b63, { roughness: 1 });
    for (let y = ST_Y0 - 0.3; y > ST_Y1; y -= 0.55) for (const x of [ST[0] - 0.16, ST[1] + 0.16]) {
      const r = 0.12 + Math.random() * 0.06, st = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), RK);
      st.position.copy(P(x, stairs(y) + r * 0.2, y)); st.scale.y = 0.55; st.rotation.y = y; st.castShadow = true; grp.add(st);
    }
  }

  // ---- meble i rzeczy na dolnym trawniku działki
  const BLACKL = M(0x1a1410), DARK = M(0x3d2c22, { roughness: 0.75 }), WHITEP = M(0xf2f2ee, { roughness: 0.45, side: THREE.DoubleSide });
  // stół piknikowy z ławkami (ciemne drewno), obok parasol w zielonym kolorze
  {
    const cx = 19.4, cy = -13.1, h = hAt(cx, cy);
    box(cx - 0.9, cx + 0.9, h + 0.72, h + 0.77, cy - 0.38, cy + 0.38, DARK);
    for (const s of [-1, 1]) {
      box(cx - 0.9, cx + 0.9, h + 0.43, h + 0.47, cy + s * 0.62 - 0.14, cy + s * 0.62 + 0.14, DARK);
      for (const dx of [-0.7, 0.7]) box(cx + dx - 0.04, cx + dx + 0.04, h - 0.1, h + 0.72, cy + s * 0.32 - 0.04, cy + s * 0.32 + 0.04, DARK, false);
      for (const dx of [-0.7, 0.7]) box(cx + dx - 0.04, cx + dx + 0.04, h - 0.1, h + 0.43, cy + s * 0.62 - 0.04, cy + s * 0.62 + 0.04, DARK, false);
      box(cx - 0.9, cx + 0.9, h + 0.62, h + 0.7, cy + s * 0.75 - 0.02, cy + s * 0.75 + 0.02, DARK, false);   // oparcie ławki
    }
    block(cx - 0.95, cx + 0.95, cy - 0.8, cy + 0.8);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 8), M(0xdddddd)); pole.position.copy(P(cx + 1.25, h + 1.15, cy - 0.1)); grp.add(pole);
    const can = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.4, 8, 1, true), M(0x2f6b45, { roughness: 0.9, side: THREE.DoubleSide })); can.position.copy(P(cx + 1.25, h + 2.15, cy - 0.1)); can.castShadow = true; grp.add(can);
    block(cx + 1.1, cx + 1.4, cy - 0.25, cy + 0.05);
  }
  // biały stolik z tworzywa z czterema krzesłami, przy krawężniku
  const chair = (x, y, a) => {
    const h = hAt(x, y), g = new THREE.Group(); g.position.copy(P(x, h, y)); g.rotation.y = a; grp.add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), WHITEP); seat.position.y = 0.4; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.44), WHITEP); back.position.set(-0.24, 0.66, 0); back.rotation.z = -0.15; g.add(back);
    for (const [lx, lz] of [[0.18, 0.18], [0.18, -0.18], [-0.18, 0.18], [-0.18, -0.18]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), WHITEP); l.position.set(lx, 0.2, lz); g.add(l); }
    g.children.forEach(o => { o.castShadow = true; }); statics.push(seat);
    block(x - 0.25, x + 0.25, y - 0.25, y + 0.25);
  };
  {
    const cx = 16.9, cy = -12.1, h = hAt(cx, cy);
    box(cx - 0.4, cx + 0.4, h + 0.7, h + 0.73, cy - 0.4, cy + 0.4, WHITEP);
    for (const [dx, dy] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) box(cx + dx - 0.02, cx + dx + 0.02, h - 0.1, h + 0.7, cy + dy - 0.02, cy + dy + 0.02, WHITEP, false);
    block(cx - 0.42, cx + 0.42, cy - 0.42, cy + 0.42);
    chair(cx - 0.75, cy, 0); chair(cx + 0.75, cy, Math.PI); chair(cx, cy + 0.75, -Math.PI / 2); chair(cx, cy - 0.75, Math.PI / 2);
    // złożony fioletowy parasol w czarnym wiadrze na stole
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.25, 12), M(0x1c1c1c)); bucket.position.copy(P(cx, h + 0.86, cy)); grp.add(bucket);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 6), M(0xcccccc)); pole.position.copy(P(cx, h + 1.5, cy)); grp.add(pole);
    const furl = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.95, 8), M(0x6d4fa8, { roughness: 0.9 })); furl.rotation.x = Math.PI; furl.position.copy(P(cx, h + 1.85, cy)); grp.add(furl);
  }
  // palety oparte o żywopłot, stare czerwone łódki do góry dnem, opony, kupa gałęzi, kosiarka przy schodkach
  {
    const PAL = M(0xb79a72, { roughness: 0.95 });
    for (const [x, y, a] of [[15.95, -13.5, 1.65], [16.25, -13.85, 1.55]]) {
      const g = new THREE.Group(); g.position.copy(P(x, hAt(x, y), y)); g.rotation.set(0, a, 0); grp.add(g);
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.02), PAL); s.position.set(0, 0.1 + k * 0.24, 0); g.add(s); }
      for (const dx of [-0.36, 0, 0.36]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), PAL); s.position.set(dx, 0.6, -0.05); g.add(s); }
      g.children.forEach(o => { o.castShadow = true; });
    }
    block(15.6, 16.6, -14.3, -13.1);
    // łódka: kadłub z połowy spłaszczonej elipsoidy, do góry dnem
    const boat = (x, y, a, len, col, up = false, wid = 0.55, hgt = 0.35) => {
      const h = hAt(x, y), g = new THREE.Group(); g.position.copy(P(x, h, y)); g.rotation.y = a; grp.add(g);
      const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(col, { roughness: 0.6, side: THREE.DoubleSide }));
      hull.scale.set(len / 2, hgt, wid); if (!up) hull.position.y = 0.02; else { hull.rotation.x = Math.PI; hull.position.y = 0.36; }
      hull.castShadow = true; g.add(hull); statics.push(hull);
      if (up) { const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 24), M(0xe8e4dc)); rim.rotation.x = Math.PI / 2; rim.scale.set(len / 2, 0.55, 1); rim.position.y = 0.36; g.add(rim); }
      const c = Math.cos(a), s = Math.sin(a);
      for (let t = -len / 2 + 0.2; t <= len / 2 - 0.2; t += 0.25) { const px = x + c * t, py = y + s * t; block(px - 0.35, px + 0.35, py - 0.35, py + 0.35); }
    };
    boat(16.5, -14.9, 0.25, 3.0, 0xc8322e, false, 0.5, 0.28);                 // czerwona łódka w trawie przy żywopłocie
    boat(20.9, -14.3, 1.45, 2.6, 0xb22a28, false, 0.45, 0.26);                // druga czerwona, po lewej od dołu schodków
    boat(19.3, -17.2, 0.25, 3.2, 0x2f7a3f, true);                             // zielona łódka na wodzie przy brzegu
    for (const [x, y] of [[22.4, -14.5], [22.7, -14.8]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 16), M(0x1a1a1a, { roughness: 0.9 })); t.rotation.x = Math.PI / 2; t.position.copy(P(x, hAt(x, y) + 0.1, y)); grp.add(t); }
    block(22.1, 23.0, -15.1, -14.2);
    const BR = M(0x8a7d6a, { roughness: 1 });
    for (let k = 0; k < 14; k++) { const x = 18.4 + Math.random() * 1.3, y = -15.5 + Math.random() * 0.7, b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 1.2 + Math.random() * 0.8, 5), BR); b.position.copy(P(x, hAt(x, y) + 0.15, y)); b.rotation.set(Math.random() * 0.6, Math.random() * 3, Math.PI / 2 - 0.15 + Math.random() * 0.3); grp.add(b); }
    block(18.2, 19.9, -15.7, -14.7);
    // kosiarka (niebiesko-czarna) obok dołu schodków
    { const x = 18.9, y = -11.75, h = hAt(x, y), g = new THREE.Group(); g.position.copy(P(x, h, y)); g.rotation.y = 0.3; grp.add(g);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.42), M(0x2b8fb3, { roughness: 0.5 })); body.position.y = 0.2; g.add(body);
      for (const [wx, wz] of [[0.2, 0.22], [0.2, -0.22], [-0.2, 0.22], [-0.2, -0.22]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), M(0x111111)); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.09, wz); g.add(w); }
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.42), M(0x111111)); hd.position.set(-0.6, 0.85, 0); g.add(hd);
      for (const z of [-0.2, 0.2]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.03), M(0x111111)); a.position.set(-0.45, 0.55, z); a.rotation.z = -0.95; g.add(a); }
      block(x - 0.35, x + 0.35, y - 0.3, y + 0.3); }
    // dwa białe kajaki leżące obok schodków w połowie skosu
    boat(21.3, -8.6, 1.6, 2.6, 0xe9e6de, false, 0.32, 0.18); boat(21.7, -8.0, 1.55, 2.4, 0xdedbd2, false, 0.3, 0.17);
  }
  // ---- głazy przy wodzie (jesion niepotrzebny: przy brzegu za autami rosną już drzewa sceny)
  {
        const ROCK = M(0x7c7a74, { roughness: 1 });
    for (const [x, y, r] of [[16.8, -16.1, 0.35], [17.4, -16.25, 0.25], [20.2, -16.15, 0.4], [20.9, -16.3, 0.3], [23.0, -16.0, 0.28]]) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), ROCK); s.position.copy(P(x, hAt(x, y) + r * 0.3, y)); s.scale.y = 0.6; s.rotation.y = x; s.castShadow = true; grp.add(s); block(x - r, x + r, y - r, y + r);
    }
  }
  // ---- za tarasem (zdjęcia „widok z tarasu na komórki”): betonowy słup z przewodami tuż za tylnym końcem tarasu,
  // jarzębina z pomarańczowymi owocami po prawej, pod tarasem berberys (czerwony) i mały świerk
  {
    const gh = (x, y) => { const i = cellIdx(x, y); return i >= 0 && grid[i] !== -32768 ? grid[i] / 1000 : 0; };
    // słup i przewody
    const [PX, PY] = Q(13.5, 17.45), PH = 8.2, CONC = M(0x9c9a94, { roughness: 1 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, PH, 8), CONC); pole.position.copy(P(PX, PH / 2, PY)); pole.castShadow = true; grp.add(pole); statics.push(pole);
    box(PX - 0.6, PX + 0.6, PH - 0.5, PH - 0.42, PY - 0.04, PY + 0.04, M(0x555555), false);
    block(PX - 0.2, PX + 0.2, PY - 0.2, PY + 0.2);
    const WIRE = new THREE.LineBasicMaterial({ color: 0x15171a });
    const wire = (a, b, sag) => { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); } grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), WIRE)); };
    for (const [dx, dh] of [[-0.5, -0.45], [0.5, -0.45], [0, -0.1]]) {
      wire(P(PX + dx, PH + dh, PY), P(PX + 30, PH + dh - 0.3, PY - 3 + dx * 2), 0.9);        // wzdłuż drogi
      wire(P(PX + dx, PH + dh, PY), P(PX - 4 + dx, PH + dh, PY + 30), 1.0);                // nad komórkami w głąb wsi
    }
    wire(P(PX, PH - 1.0, PY), P(...((a) => [a[0], 5.4, a[1]])(Q(11.6, 16.2))), 0.15);                                  // przyłącze do szczytu domu
    wire(P(PX, PH - 1.2, PY), P(PX + 3.5, 0.3, PY + 2.5), 0.05);                          // odciąg ukośny do ziemi
    // jarzębina pod tarasem
    { const [x, y] = Q(15.8, 17.6), BARK2 = M(0x6b5a4a, { roughness: 1 }), LF = M(0x52782f, { roughness: 1 }), BER = M(0xe0661c, { roughness: 0.6 });
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.2, 7), BARK2); tr.position.copy(P(x, 1.6, y)); tr.castShadow = true; grp.add(tr); statics.push(tr);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, r = k ? 1.0 : 0; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(k ? 1.0 : 1.3, 1), LF); b.position.copy(P(x + Math.cos(a) * r, 3.6 + (k % 2) * 0.5, y + Math.sin(a) * r)); b.scale.y = 0.75; b.castShadow = true; grp.add(b); }
      for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = 0.6 + Math.random() * 1.3; const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), BER); b.position.copy(P(x + Math.cos(a) * r, 3.0 + Math.random() * 1.4, y + Math.sin(a) * r)); grp.add(b); }
      block(x - 0.25, x + 0.25, y - 0.25, y + 0.25); }
    { const BERB = M(0x7a2430, { roughness: 1 }); for (const [x, y, r] of [[...Q(12.5, 17.9), 0.55], [...Q(13.0, 18.2), 0.45]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), BERB); b.position.copy(P(x, r * 0.8, y)); b.scale.y = 0.8; b.castShadow = true; grp.add(b); block(x - r * 0.7, x + r * 0.7, y - r * 0.7, y + r * 0.7); }
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 8), M(0x2c4a2a, { roughness: 1 })); const [sx, sy] = Q(12.0, 17.5); sp.position.copy(P(sx, 1.2, sy)); sp.castShadow = true; grp.add(sp); block(sx - 0.2, sx + 0.2, sy - 0.2, sy + 0.2); }
  }
  return { statics, height: hAt };
}
