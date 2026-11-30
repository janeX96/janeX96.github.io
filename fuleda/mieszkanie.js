// Mieszkanie na piętrze (poddasze) według szkicu Janka. Wejście: lewe drzwi we wnęce wejściowej, przedsionek ok. 1,5 m,
// drugie drzwi i od razu jasne drewniane schody na górę. Na górze: pokój z kominem (prostokątny filar), aneks kuchenny
// pod skosem od strony drogi, łazienka i sypialnia ze skosem od tyłu domu, przybudówka (lukarna) z oknem na drogę i wyższym sufitem.
// Układ współrzędnych jak w Blenderze: x wzdłuż domu (ściana z tarasem x ≈ 11,55), y od drogi (ściana frontowa y ≈ 6,5) w głąb.
import * as THREE from 'three';

const F = 3.30, FG = 1.15;                       // poziom podłogi na piętrze i na parterze (wnęka wejścia)
const X0 = 3.97, X1 = 11.53, Y0 = 6.57, Y1 = 16.33;
const DORMER = [7.6, 11.53];                     // przybudówka (lukarna sceny) z oknem na drogę: płaski, wyższy sufit
const DY = 6.88;                                 // jej ściana frontowa (od środka)
const SY = [8.1, 10.6];                          // schody: od y 8,1 do 10,6, w pasie x 4,05–4,95

// wysokość sufitu (białe skosy poddasza) w danym miejscu
export function ceilAt(x, y) {
  let c = Math.min(5.85, 3.68 + (y - 6.5) * 0.89, 3.88 + (16.2 - y) * 0.89);   // kilka cm pod połacią dachu
  if (x > DORMER[0] && x < DORMER[1] && y < 10) c = Math.max(c, 5.7);
  return c;
}
const inside = (x, y) => x > X0 - 0.05 && x < X1 + 0.05 && y > Y0 - 0.05 && y < Y1 + 0.05;

// Wycina z geometrii sceny wszystko, co leży wewnątrz mieszkania (np. poziome zamknięcie ścian z bali na wysokości 3,8 m),
// żeby w środku było widać tylko nowe wnętrze. Ściany zewnętrzne, okna i dach zostają.
export function carveScene(meshes) {
  let removed = 0;
  const insideVol = (x, h, y) => {
    const yMin = x > DORMER[0] - 0.05 ? DY + 0.12 : 6.65;            // ściana i okna lukarny zostają
    if (x > 4.05 && x < 11.45 && y > yMin && y < 16.25 && h > F + 0.02 && h < ceilAt(x, y) - 0.03) return true;
    if (x > 4.02 && x < 5.0 && y > 6.62 && y < SY[1] && h > FG + 0.02 && h < ceilAt(x, y) - 0.03) return true;
    return false;
  };
  for (const m of meshes) {
    if (/^M_(roof|roofred|ivy)$/.test(m.name)) continue;                // dach i bluszcz na elewacji zostają
    const g = m.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const x = (P[a] + P[b] + P[c]) / 3, h = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, y = -(P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      if (insideVol(x, h, y)) removed++; else keep.push(I[t], I[t + 1], I[t + 2]);
    }
    if (keep.length !== I.length) { g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere(); }
  }
  return removed;
}

export function buildMieszkanie({ scene, setCells, blockCells }) {
  const statics = [], grp = new THREE.Group(); scene.add(grp);
  const P = (x, h, y) => new THREE.Vector3(x, h, -y);
  const tex = (w, h, draw, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  // materiały: białe ściany i sufit, panele z jasnego drewna, płytki, drewno ciemne (belki) i jasne (schody, drzwi)
  const WHITE = M(0xf1efe9, { roughness: 0.95, side: THREE.DoubleSide });
  const planks = tex(256, 256, (c, w, h) => {
    for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 64; x < w; x += 128) {
      const v = 200 + Math.random() * 30 | 0; c.fillStyle = `rgb(${v},${v - 38},${v - 92})`; c.fillRect(x, y, 128, 32);
      c.strokeStyle = 'rgba(90,60,30,0.35)'; c.strokeRect(x + 0.5, y + 0.5, 127, 31);
      for (let k = 0; k < 6; k++) { c.strokeStyle = `rgba(120,80,40,${Math.random() * 0.12})`; c.beginPath(); c.moveTo(x, y + Math.random() * 32); c.lineTo(x + 128, y + Math.random() * 32); c.stroke(); }
    }
  });
  const FLOOR = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.55 });
  const tiles = tex(128, 128, (c, w, h) => { c.fillStyle = '#d8d8d4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8a8a4'; c.lineWidth = 2; for (let i = 0; i <= w; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } });
  const TILE = new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.4 });
  const BEAM = M(0x4a3222, { roughness: 0.8 }), LIGHTWOOD = M(0xd9b98a, { roughness: 0.6 }), CAB = M(0x8a5a34, { roughness: 0.6 });
  const PVC = M(0xf6f6f4, { roughness: 0.4 }), GLASS = new THREE.MeshStandardMaterial({ color: 0x1b2a44, emissive: 0x0b1530, emissiveIntensity: 0.6, roughness: 0.05, transparent: true, opacity: 0.8 });
  const CURTAIN = M(0xd9c8a6, { roughness: 1, side: THREE.DoubleSide }), BLACK = M(0x141414, { roughness: 0.5 });
  const sofaTex = tex(64, 64, (c, w, h) => { c.fillStyle = '#8b4a2b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '60,25,10' : '170,90,50'},0.25)`; c.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }, 3, 3);
  const SOFA = new THREE.MeshStandardMaterial({ map: sofaTex, roughness: 1 });
  const seaTex = tex(64, 64, (c, w, h) => { c.fillStyle = '#2b6f72'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a9d6cf'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 5 + Math.random() * 8, 0, 6.3); c.stroke(); } }, 2, 2);
  const SEA = new THREE.MeshStandardMaterial({ map: seaTex, roughness: 1 });
  const boaz = tex(128, 128, (c, w, h) => { for (let x = 0; x < w; x += 16) { const v = 170 + Math.random() * 30 | 0; c.fillStyle = `rgb(${v},${v - 50},${v - 100})`; c.fillRect(x, 0, 16, h); c.fillStyle = 'rgba(70,40,20,0.5)'; c.fillRect(x, 0, 1, h); } }, 4, 1);
  const BOAZ = new THREE.MeshStandardMaterial({ map: boaz, roughness: 0.7, side: THREE.DoubleSide });

  // prostopadłościan: x0..x1, wysokość h0..h1, y0..y1 (Blender)
  const box = (x0, x1, h0, h1, y0, y1, m, solid = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), m);
    o.position.copy(P((x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2)); o.castShadow = o.receiveShadow = true; grp.add(o);
    if (solid) statics.push(o);
    return o;
  };
  const cyl = (x, y, h0, h1, r, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h1 - h0, 12), m); o.position.copy(P(x, (h0 + h1) / 2, y)); grp.add(o); return o; };

  // ---- ściany: pas od a do b (stałe x albo stałe y), od dołu do sufitu, z otworami [od, do, h0, h1]
  function wall(axis, k, a, b, bottom, holes = [], m = WHITE, topFn = null) {
    const pos = [], step = 0.2;
    const quad = (t0, t1, h0a, h0b, h1a, h1b) => {
      const p = (t, h) => axis === 'x' ? [k, h, -t] : [t, h, -k];
      const A = p(t0, h0a), B = p(t1, h0b), C = p(t1, h1b), D = p(t0, h1a);
      if (h1a - h0a < 0.005 && h1b - h0b < 0.005) return;
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    };
    for (let t = a; t < b - 1e-6; t += step) {
      const t1 = Math.min(b, t + step), tm = (t + t1) / 2;
      const bot = typeof bottom === 'function' ? bottom(tm) : bottom;
      const top = pt => (topFn ? topFn(pt) : (axis === 'x' ? ceilAt(k, pt) : ceilAt(pt, k))) + 0.005;
      const hole = holes.find(([u0, u1]) => tm > u0 && tm < u1);
      if (!hole) { quad(t, t1, bot, bot, top(t), top(t1)); continue; }
      const [, , h0, h1] = hole;
      if (h0 > bot) quad(t, t1, bot, bot, Math.min(h0, top(t)), Math.min(h0, top(t1)));
      if (h1 < top(t)) quad(t, t1, h1, h1, top(t), top(t1));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; grp.add(o); statics.push(o); return o;
  }
  // zewnętrzne ściany od środka (białe), z oknami i drzwiami na taras
  wall('x', X0, Y0, Y1, y => (y < SY[1] ? FG : F));                                                   // od strony domu sąsiadów
  wall('y', Y0, X0, DORMER[0], x => (x < 5.05 ? FG : F));                                              // frontowa pod skosem
  wall('y', DY, DORMER[0], X1, F, [[8.72, 10.88, 4.46, 5.46]]);                                          // ściana przybudówki z oknem
  wall('x', X1, Y0, Y1, F, [[10.3, 11.3, F - 0.1, F + 2.15], [12.1, 13.0, F + 0.9, F + 2.0]]);        // od tarasu: drzwi i okno kwadratowe
  wall('y', Y1, X0, X1, F);                                                                           // tylna (skos)
  // przybudówka: boczne ścianki pod płaskim sufitem
  wall('x', DORMER[0], DY, 10, y => ceilAt(DORMER[0] - 0.01, y), [], WHITE, y => ceilAt(DORMER[0] + 0.01, y));
  // ścianka między klatką schodową a pokojem (dół: drzwi z wnęki wejściowej do przedsionka)
  wall('x', 5.05, Y0, SY[1], FG, [[7.15, 7.9, FG - 0.1, FG + 2.05]]);
  // łazienka i sypialnia (drzwi przesuwne z jasnego drewna)
  wall('y', 12.05, X0, 6.85, F, [[4.6, 5.9, F - 0.1, F + 2.05]]);
  wall('x', 6.85, 12.05, Y1, F);
  wall('y', 13.07, 6.85, X1, F, [[8.26, 9.55, F - 0.1, F + 2.05]]);

  // ---- sufit: siatka wysokości (skosy, płaski środek, przybudówka)
  {
    const nx = Math.round((X1 - X0) / 0.1), ny = Math.round((Y1 - Y0) / 0.1), pos = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + (X1 - X0) * i / nx, y = Y0 + (Y1 - Y0) * j / ny; pos.push(x, ceilAt(x, y), -y);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, WHITE));
  }
  // ciemne belki: krokwie wzdłuż skosów i belka pod sufitem
  const beam = (a, b, w = 0.09, h = 0.12) => {
    const len = a.distanceTo(b), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), BEAM);
    o.position.copy(a).add(b).multiplyScalar(0.5); o.lookAt(b); grp.add(o);
  };
  const yFlatRoad = 6.5 + (5.85 - 3.68) / 0.89, yFlatBack = 16.2 - (5.85 - 3.88) / 0.89;
  for (let x = 4.6; x < X1; x += 0.95) {
    if (!(x > DORMER[0] - 0.1 && x < DORMER[1] + 0.1)) beam(P(x, ceilAt(x, 6.7) - 0.07, 6.7), P(x, 5.78, yFlatRoad));
    beam(P(x, 5.78, yFlatBack), P(x, ceilAt(x, 16.25) - 0.07, 16.25));
  }
  beam(P(X0, 5.78, yFlatRoad + 0.05), P(X1, 5.78, yFlatRoad + 0.05), 0.14, 0.16);
  beam(P(X0, 5.78, yFlatBack - 0.05), P(X1, 5.78, yFlatBack - 0.05), 0.14, 0.16);

  // ---- podłogi
  const floor = (x0, x1, y0, y1, h, m, rep = 1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.6 * rep, uv.getY(i) * (y1 - y0) / 1.6 * rep);
    const o = new THREE.Mesh(g, m); o.position.copy(P((x0 + x1) / 2, h, (y0 + y1) / 2)); o.receiveShadow = true; grp.add(o); statics.push(o);
  };
  floor(5.05, X1, Y0, 12.05, F, FLOOR); floor(6.85, X1, 12.05, Y1, F, FLOOR); floor(X0, 5.05, SY[1], 12.05, F, FLOOR);
  floor(X0, 6.85, 12.05, Y1, F + 0.002, TILE, 2); floor(X0, 5.05, Y0, SY[0], FG + 0.01, TILE, 2);
  box(5.05, X1, F - 0.12, F - 0.002, Y0, 12.05, WHITE, false);                                        // strop nad wnęką wejścia i parterem

  // ---- schody: jasne drewno, 10 stopni z przedsionka na piętro, lampka na ścianie
  { const n = 10, d = (SY[1] - SY[0]) / n, hs = (F - FG) / n;
    for (let i = 0; i < n; i++) box(4.02, 4.98, FG, FG + hs * (i + 1), SY[0] + d * i, SY[0] + d * (i + 1), LIGHTWOOD);
    for (const xx of [4.0, 5.0]) box(xx - 0.03, xx + 0.03, FG, FG + 2.1, SY[0] - 0.05, SY[0] + 0.05, LIGHTWOOD, false);   // ościeżnica drugich drzwi
    box(4.0, 5.0, FG + 2.08, FG + 2.16, SY[0] - 0.05, SY[0] + 0.05, LIGHTWOOD, false);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd060, emissiveIntensity: 1.6 }));
    lamp.position.copy(P(4.05, FG + 2.5, 8.9)); grp.add(lamp);
  }
  const lights = [];
  { const l = new THREE.PointLight(0xffd9a0, 2, 6, 1.4); l.position.copy(P(4.25, FG + 2.4, 8.9)); scene.add(l); lights.push(l); }
  { const l = new THREE.PointLight(0xfff0d8, 3.2, 12, 1.2); l.position.copy(P(8.6, 5.4, 11.3)); scene.add(l); lights.push(l);
    cyl(8.6, 11.3, 5.45, 5.85, 0.006, BLACK); const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5e6c8, emissive: 0xffd8a0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); shade.position.copy(P(8.6, 5.38, 11.3)); grp.add(shade); }

  // ---- okno na drogę w przybudówce: białe PCV, potrójne, drewniany parapet-blat, nad nim boazeria, beżowe zasłony
  { const y = DY + 0.02, h0 = 4.46, h1 = 5.46, xa = 8.72, xb = 10.88;
    box(xa - 0.1, xb + 0.1, h0 - 0.04, h0, DY, DY + 0.42, CAB);                                        // parapet-blat
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, h1 - h0), GLASS); gl.position.copy(P((xa + xb) / 2, (h0 + h1) / 2, y + 0.01)); grp.add(gl);
    for (let k = 0; k <= 3; k++) { const x = xa + (xb - xa) * k / 3; box(x - 0.04, x + 0.04, h0, h1, y, y + 0.07, PVC, false); }
    for (const h of [h0, h1]) box(xa, xb, h - 0.04, h + 0.04, y, y + 0.07, PVC, false);
    const bz = new THREE.Mesh(new THREE.PlaneGeometry(DORMER[1] - DORMER[0], 5.68 - h1 - 0.04), BOAZ); bz.position.copy(P((DORMER[0] + DORMER[1]) / 2, (h1 + 0.04 + 5.68) / 2, y + 0.005)); grp.add(bz);
    box(xa - 0.4, xb + 0.4, h1 + 0.06, h1 + 0.09, y + 0.1, y + 0.13, BLACK, false);                     // drążek na zasłony
    for (const x of [xa - 0.25, xb + 0.25]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.45, h1 + 0.06 - F - 0.05), CURTAIN); c.position.copy(P(x, (h1 + 0.06 + F + 0.05) / 2, y + 0.14)); grp.add(c); }
  }
  // ---- drzwi przeszklone i okno kwadratowe na taras: szeroka drewniana rama, parapet
  { const x = X1 - 0.02;
    const glass = (y0, y1, h0, h1) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(y1 - y0, h1 - h0), GLASS); g.position.copy(P(x + 0.03, (h0 + h1) / 2, (y0 + y1) / 2)); g.rotation.y = Math.PI / 2; grp.add(g); };
    glass(12.1, 13.0, F + 0.9, F + 2.0);
    for (const [y0, y1, h0, h1] of [[10.3, 11.3, F, F + 2.12], [12.1, 13.0, F + 0.9, F + 2.0]]) {
      for (const yy of [y0, y1]) box(x - 0.06, x + 0.02, h0, h1, yy - 0.06, yy + 0.06, CAB, false);
      for (const hh of [h0 + 0.03, h1]) box(x - 0.06, x + 0.02, hh - 0.06, hh + 0.03, y0, y1, CAB, false);
    }
    box(x - 0.25, x, F + 0.86, F + 0.9, 12.0, 13.1, CAB);                                              // parapet
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.2), CURTAIN); c.position.copy(P(x - 0.12, F + 1.1, 9.95)); c.rotation.y = Math.PI / 2; grp.add(c);
  }

  // ---- aneks kuchenny (pod skosem od drogi), kredens przeszklony, słupek, stół z krzesłami, filar komina
  box(5.06, 5.66, F, F + 0.9, 7.15, 8.3, CAB); box(5.06, 5.68, F + 0.9, F + 0.94, 7.15, 8.3, M(0xe8dcc0));          // blat
  { const sink = box(5.15, 5.55, F + 0.85, F + 0.95, 7.45, 7.95, M(0xc8ccd0, { metalness: 0.7, roughness: 0.3 })); sink.position.y -= 0.03; }
  box(5.06, 5.67, F + 0.05, F + 0.85, 7.95, 8.28, M(0xf2f2f2));                                                     // niska lodówka
  for (const y of [7.35, 7.65]) cyl(5.4, y, F + 0.94, F + 0.95, 0.09, BLACK);                                        // płyta grzejna (przy oknie)
  box(5.06, 5.5, F, F + 1.9, 8.36, 10.5, CAB);                                                                       // kredens
  for (const y of [8.4, 9.45]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x9fb8c0, transparent: true, opacity: 0.35, roughness: 0.05 })); gl.position.copy(P(5.505, F + 1.4, y + 0.53)); gl.rotation.y = Math.PI / 2; grp.add(gl); }
  box(6.2, 6.34, F, ceilAt(6.27, 8.6), 8.53, 8.67, BEAM);                                                          // drewniany słupek nośny
  box(7.74, 8.67, F + 0.72, F + 0.76, 6.96, 8.25, CAB);                                                              // stół
  for (const [x, y] of [[7.8, 7.02], [8.6, 7.02], [7.8, 8.19], [8.6, 8.19]]) box(x - 0.03, x + 0.03, F, F + 0.72, y - 0.03, y + 0.03, CAB, false);
  for (const [x, y] of [[7.4, 7.3], [7.4, 7.9], [9.0, 7.3], [9.0, 7.9]]) { box(x - 0.21, x + 0.21, F + 0.44, F + 0.48, y - 0.21, y + 0.21, CAB, false); for (const dx of [-0.17, 0.17]) for (const dy of [-0.17, 0.17]) box(x + dx - 0.02, x + dx + 0.02, F, F + 0.44, y + dy - 0.02, y + dy + 0.02, CAB, false); box(x + (x < 8 ? -0.2 : 0.18) - 0.02, x + (x < 8 ? -0.18 : 0.2), F + 0.48, F + 0.95, y - 0.2, y + 0.2, CAB, false); }
  box(7.14, 8.84, F, ceilAt(8, 9.8), 9.37, 10.26, WHITE);                                                           // filar komina
  // ---- część dzienna: kanapa narożna (rdzawa tkanina, drewniana podstawa), półki pod skosem, telewizor, stolik, kanapa morska
  box(10.75, 11.5, F, F + 0.1, 7.0, 9.1, LIGHTWOOD); box(10.75, 11.5, F + 0.1, F + 0.45, 7.0, 9.1, SOFA); box(11.3, 11.5, F + 0.45, F + 0.85, 7.0, 9.1, SOFA);
  box(9.95, 10.75, F, F + 0.1, 8.42, 9.1, LIGHTWOOD); box(9.95, 10.75, F + 0.1, F + 0.45, 8.42, 9.1, SOFA); box(9.95, 10.75, F + 0.45, F + 0.8, 8.95, 9.1, SOFA);
  box(11.28, 11.52, F + 1.02, F + 1.05, 7.4, 9.0, LIGHTWOOD, false);                                               // półka
  box(11.33, 11.5, F + 1.05, F + 1.17, 7.5, 7.75, M(0x303030)); box(11.33, 11.48, F + 1.05, F + 1.28, 7.9, 8.4, M(0x7a2e2e)); box(11.33, 11.48, F + 1.05, F + 1.25, 8.45, 8.8, M(0x2e4e7a));
  { const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0e2c0, emissive: 0xffc870, emissiveIntensity: 0.8, side: THREE.DoubleSide })); lamp.position.copy(P(11.4, F + 1.2, 7.3)); grp.add(lamp); }
  box(9.6, 10.5, F, F + 0.45, 7.05, 7.45, CAB);                                                                     // szafka RTV
  box(9.65, 10.45, F + 0.47, F + 0.98, 7.2, 7.26, BLACK); box(9.95, 10.15, F + 0.45, F + 0.47, 7.15, 7.35, BLACK);  // telewizor
  box(9.95, 10.6, F + 0.4, F + 0.44, 9.4, 10.05, M(0xd8c8a8)); for (const [x, y] of [[10.0, 9.45], [10.55, 9.45], [10.0, 10.0], [10.55, 10.0]]) cyl(x, y, F, F + 0.4, 0.02, BLACK);
  box(9.85, 11.35, F, F + 0.42, 12.12, 12.95, SEA); box(9.85, 11.35, F + 0.42, F + 0.85, 12.8, 12.97, SEA); for (const x of [9.85, 11.25]) box(x, x + 0.1, F, F + 0.6, 12.12, 12.95, SEA);
  box(6.97, 7.97, F, F + 2.0, 12.4, 13.0, LIGHTWOOD);                                                              // wąska wysoka szafa
  box(X0 + 0.01, 4.45, F, F + 0.9, 11.55, 12.0, CAB); box(X0 + 0.01, 4.45, F, F + 1.8, 11.0, 11.55, CAB);             // szafka na buty i większa z ubraniami
  // ---- łazienka: prysznic z zasłonką, umywalka z lustrem, sedes; drzwi przesuwne
  box(X0 + 0.01, 5.27, F, F + 0.08, 12.12, 13.45, M(0xf4f4f4));
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.95), new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); c.position.copy(P(4.62, F + 1.05, 13.45)); grp.add(c);
    cyl(4.25, 12.4, F + 1.7, F + 2.0, 0.015, M(0xc8ccd0, { metalness: 0.8 })); }
  box(X0 + 0.01, 4.45, F, F + 0.82, 13.6, 14.4, M(0xf4f4f4)); { const b = cyl(4.2, 14.0, F + 0.82, F + 0.86, 0.2, M(0xe8eef2)); b.scale.z = 0.7; }
  { const mi = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshStandardMaterial({ color: 0xcfe0ea, metalness: 0.9, roughness: 0.05 })); mi.position.copy(P(X0 + 0.02, F + 1.35, 14.0)); mi.rotation.y = -Math.PI / 2; grp.add(mi); }
  box(X0 + 0.01, 4.2, F + 0.35, F + 0.8, 14.95, 15.5, M(0xf4f4f4)); { const t = cyl(4.45, 15.22, F, F + 0.42, 0.2, M(0xf4f4f4)); t.scale.x = 1.4; }
  // ---- sypialnia: dwa łóżka, stolik na kółkach, szafa z półkami pod skosem; drzwi przesuwne
  for (const [x0, x1, y0, y1] of [[7.05, 7.95, 13.5, 15.7], [8.6, 10.5, 15.2, 16.25]]) { box(x0, x1, F, F + 0.3, y0, y1, LIGHTWOOD); box(x0 + 0.03, x1 - 0.03, F + 0.3, F + 0.48, y0 + 0.03, y1 - 0.03, M(0xe8e4da)); }
  box(9.2, 10.2, F + 0.08, F + 0.6, 13.3, 13.9, LIGHTWOOD); for (const [x, y] of [[9.25, 13.35], [10.15, 13.35], [9.25, 13.85], [10.15, 13.85]]) cyl(x, y, F, F + 0.08, 0.035, BLACK);
  for (let y = 13.45; y < 16.25; y += 0.5) box(10.8, 11.5, F, Math.min(F + 1.9, ceilAt(11, y + 0.5) - 0.05), y, Math.min(16.25, y + 0.5), CAB);

  // ---- siatka chodzenia: piętro, schody, przedsionek, taras
  const cell = 0.25;
  const each = (x0, x1, y0, y1, f) => { for (let x = x0 + cell / 2; x < x1; x += cell) for (let y = y0 + cell / 2; y < y1; y += cell) f(x, y); };
  each(5.05, X1, Y0, Y1, (x, y) => { if (!(x < 7.85 && y < 8.85)) setCells(x, x, y, y, F); });                      // wnęka wejścia zostaje na parterze
  each(X0, 5.05, SY[1], Y1, (x, y) => setCells(x, x, y, y, F));
  each(4.05, 4.95, 6.6, SY[0], (x, y) => setCells(x, x, y, y, FG));                                                  // przedsionek
  each(4.05, 4.95, SY[0], SY[1], (x, y) => setCells(x, x, y, y, FG + (F - FG) * (y - SY[0]) / (SY[1] - SY[0])));     // schody
  each(4.95, 5.9, 7.5, 7.9, (x, y) => setCells(x, x, y, y, FG));                                                   // drzwi z wnęki (przez grubość ściany)
  // za niskie miejsca pod skosem (mniej niż 1,25 m) i ściany, meble
  each(X0, X1, Y0, Y1, (x, y) => { if ((y > SY[1] || x > 5.05) && !(x < 7.85 && y < 8.85)) { if (ceilAt(x, y) - F < 1.25) blockCells(x, x, y, y); } });
  const B = (x0, x1, y0, y1) => blockCells(x0, x1, y0, y1);
  B(3.8, X0 + 0.05, Y0, Y1); B(3.8, 5.08, 6.4, Y0 + 0.05); B(7.86, X1 + 0.12, 6.4, Y0 + 0.05); B(3.8, X1 + 0.12, Y1 - 0.05, 16.5);
  B(DORMER[0], X1, 6.4, DY + 0.04); B(X1 - 0.05, X1 + 0.12, Y0, 10.3); B(X1 - 0.05, X1 + 0.12, 11.3, Y1);
  B(5.01, 5.12, Y0, 7.45); B(5.01, 5.12, 7.95, SY[1] - 0.01); B(3.8, 3.99, Y0, SY[1]);
  B(5.12, 7.85, 8.6, 8.85); B(7.6, 7.85, Y0, 8.85);                                                                 // granica nad wnęką
  B(X0, 4.6, 12.0, 12.1); B(5.9, 6.9, 12.0, 12.1); B(6.8, 6.9, 12.0, Y1); B(6.85, 8.26, 13.02, 13.12); B(9.55, X1, 13.02, 13.12);
  B(5.05, 5.66, 8.86, 10.5); B(6.2, 6.34, 8.53, 8.67); B(7.7, 8.7, 6.95, 8.3); B(7.14, 8.84, 9.37, 10.26);
  B(9.95, 11.5, 7.0, 9.1); B(9.6, 10.5, 7.05, 7.45); B(9.85, 11.35, 12.12, 12.95); B(6.97, 7.97, 12.4, 13.0);
  B(X0, 4.45, 11.0, 12.0); B(X0, 4.45, 13.6, 14.4); B(X0, 4.65, 14.95, 15.5);
  B(7.05, 7.95, 13.5, 15.7); B(8.6, 10.5, 15.2, 16.25); B(9.2, 10.2, 13.3, 13.9); B(10.8, 11.5, 13.45, 16.25);
  // taras na piętrze: wyjście przez drzwi przeszklone, balustrada dookoła
  each(X1, 13.85, 10.15, 14.85, (x, y) => setCells(x, x, y, y, 3.25));
  B(13.8, 14.0, 10.0, 15.0); B(X1, 14.0, 9.95, 10.15); B(X1, 14.0, 14.85, 15.05);

  const DOORWOOD = M(0xc9a272, { roughness: 0.6 }), DOORDARK = M(0x5a3a22, { roughness: 0.7 });
  const doors = [];
  // hinge: zawias (x, y), w: szerokość skrzydła, rot0/rot1: obrót zamkniętych/otwartych; slide: przesunięcie przy otwarciu
  function door({ name, hinge, base, w, h = 2.02, rot0 = 0, rot1 = 0, slide = null, cells, open = false, mat = DOORWOOD, glassPane = false }) {
    const pivot = new THREE.Group(); pivot.position.copy(P(hinge[0], base, hinge[1])); pivot.rotation.y = rot0; grp.add(pivot);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), mat); leaf.position.set(w / 2, h / 2, 0); leaf.castShadow = true; pivot.add(leaf);
    if (glassPane) { const gpn = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.35), GLASS); gpn.position.set(w / 2, h / 2 + 0.05, 0.026); pivot.add(gpn); const g2 = gpn.clone(); g2.position.z = -0.026; g2.rotation.y = Math.PI; pivot.add(g2); }
    else { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 })); knob.position.set(w - 0.08, 1.0, 0.04); pivot.add(knob); const k2 = knob.clone(); k2.position.z = -0.04; pivot.add(k2); }
    const c = { x: (cells[0] + cells[1]) / 2, y: (cells[2] + cells[3]) / 2 };
    const d = { name, pivot, base, rot0, rot1, slide, cells, open, k: open ? 1 : 0, c, saved: null, p0: pivot.position.clone() };
    doors.push(d); return d;
  }
  door({ name: 'wejście', hinge: [5.05, 7.15], base: FG, w: 0.82, rot0: Math.PI / 2, rot1: Math.PI / 2 + 1.45, cells: [4.95, 5.35, 7.45, 7.95], mat: DOORDARK });
  door({ name: 'przedsionek', hinge: [4.02, SY[0]], base: FG, w: 0.94, rot0: 0, rot1: -1.45, cells: [4.0, 5.0, 8.0, 8.2], open: true });
  door({ name: 'łazienka', hinge: [4.6, 12.03], base: F, w: 1.3, slide: [-1.15, 0], cells: [4.6, 5.9, 11.95, 12.15] });
  door({ name: 'sypialnia', hinge: [8.26, 13.05], base: F, w: 1.29, slide: [1.2, 0], cells: [8.26, 9.55, 12.97, 13.17], open: true });
  door({ name: 'taras', hinge: [X1 - 0.02, 10.3], base: F, w: 1.0, h: 2.1, rot0: Math.PI / 2, rot1: Math.PI / 2 - 1.35, cells: [X1 - 0.08, X1 + 0.2, 10.3, 11.3], mat: M(0x8a5a34), glassPane: true });
  let cellGet = null, cellPut = null;
  const cellsOf = d => { const out = []; for (let x = d.cells[0] + 0.06; x < d.cells[1]; x += 0.12) for (let y = d.cells[2] + 0.06; y < d.cells[3]; y += 0.12) out.push([x, y]); return out; };
  function applyBlock(d) {
    if (!cellGet) return;
    if (!d.open) { d.saved = cellsOf(d).map(([x, y]) => [x, y, cellGet(x, y)]); for (const [x, y] of cellsOf(d)) cellPut(x, y, -32768); }
    else if (d.saved) { for (const [x, y, v] of d.saved) cellPut(x, y, v); d.saved = null; }
  }
  const doorApi = {
    list: doors,
    init(get, put) { cellGet = get; cellPut = put; for (const d of doors) if (!d.open) applyBlock(d); },
    toggle(d) { d.open = !d.open; applyBlock(d); return d.open; },
    nearest(x, y, h, maxD = 1.7) { let best = null, bd = maxD; for (const d of doors) { const dist = Math.hypot(d.c.x - x, d.c.y - y); if (dist < bd && Math.abs(h - d.base) < 1.4) { bd = dist; best = d; } } return best; },
    update(dt) {
      for (const d of doors) {
        const t = d.open ? 1 : 0; if (d.k === t) continue;
        d.k += Math.sign(t - d.k) * Math.min(Math.abs(t - d.k), dt * 3.5);
        const e = d.k * d.k * (3 - 2 * d.k);
        if (d.slide) d.pivot.position.set(d.p0.x + d.slide[0] * e, d.p0.y, d.p0.z - d.slide[1] * e);
        else d.pivot.rotation.y = d.rot0 + (d.rot1 - d.rot0) * e;
      }
    },
  };
  for (const d of doors) { d.k = d.open ? 1 : 0; if (d.slide) d.pivot.position.set(d.p0.x + d.slide[0] * d.k, d.p0.y, d.p0.z - d.slide[1] * d.k); else d.pivot.rotation.y = d.rot0 + (d.rot1 - d.rot0) * d.k; }

  return { statics, lights, doors: doorApi, ceilAt: (x, y) => (inside(x, y) ? ceilAt(x, y) : Infinity) };
}
