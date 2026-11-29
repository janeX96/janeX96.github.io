// Okolica wokół sceny, odtworzona z grubsza ze zdjęcia satelitarnego (piksele zdjęcia -> metry sceny).
// Budynki, drogi szutrowe, drzewa i żywopłoty, pole, ozdoby (donice, widły, konewki, butelki, puszki) i piłki z fizyką.
import * as THREE from 'three';

const S = 0.14;                                                   // metry na piksel zdjęcia
const bx = py => 11.5 + (py - 400) * S;                           // Blender x  (południe zdjęcia = +x)
const by = px => 4 + (px - 400) * S;                              // Blender y  (wschód zdjęcia = +y, w głąb lądu)
const OLD = { x0: -20, x1: 40, y0: -19, y1: 30 };                 // obszar istniejącej sceny: nic tu nie dokładamy

// [px0, py0, px1, py1, kolor dachu, piętra]
const HOUSES = [
  [700, 40, 745, 100, 0x9b4a35, 1], [790, 100, 842, 148, 0xb8503a, 1], [800, 172, 835, 222, 0xa8452f, 1],
  [940, 20, 1030, 78, 0x6d6f73, 2], [950, 85, 985, 115, 0x5e5f63, 1], [1030, 238, 1062, 290, 0xb0503d, 1],
  [795, 350, 862, 412, 0xd46a3c, 2], [648, 410, 700, 468, 0x8a3d30, 1], [1058, 578, 1148, 668, 0x4a4d55, 2, 'barn'],
  [690, 618, 756, 742, 0xc8553a, 1], [500, 632, 560, 742, 0xd97045, 2], [565, 625, 640, 830, 0x5a5d66, 2],
  [868, 608, 942, 656, 0x7a4a3a, 1], [955, 745, 1016, 816, 0x8a4c35, 1], [1180, 722, 1232, 786, 0xd0503d, 1],
  [1085, 800, 1150, 872, 0x5c6068, 2], [765, 835, 822, 925, 0x56585f, 1], [590, 880, 682, 962, 0xc05038, 2],
  [1150, 918, 1215, 962, 0x5a5c63, 1], [580, 118, 612, 152, 0xc8603d, 1], [415, 10, 455, 110, 0xc65a35, 2],
];
// drogi: łamane w pikselach zdjęcia
const ROADS = [
  [[405, 740], [412, 800], [420, 962]],
  [[425, 545], [470, 543], [530, 548], [580, 562], [620, 590], [645, 630], [662, 680], [690, 725], [740, 745]],
  [[690, 725], [760, 745], [900, 725], [1000, 705], [1100, 700], [1200, 695], [1300, 690]],
  [[1120, 0], [1150, 100], [1190, 250], [1230, 380], [1265, 500], [1290, 600], [1300, 690], [1315, 800], [1330, 962]],
  [[1300, 690], [1400, 670], [1559, 655]],
];
// skupiska drzew: [px, py, promień px, ile, rodzaj d=liściaste s=świerk]
const TREES = [
  [620, 410, 25, 3, 'd'], [740, 150, 30, 3, 'd'], [690, 250, 25, 2, 'd'], [760, 320, 40, 4, 'd'], [880, 330, 35, 3, 'd'],
  [930, 170, 35, 4, 's'], [1000, 200, 30, 3, 'd'], [1100, 140, 40, 4, 'd'], [1080, 380, 45, 5, 'd'], [1160, 410, 30, 3, 's'],
  [1230, 470, 25, 2, 'd'], [1210, 620, 35, 4, 'd'], [1450, 520, 80, 9, 's'], [700, 540, 45, 4, 'd'], [850, 580, 40, 4, 'd'],
  [900, 490, 50, 3, 'd'], [480, 780, 35, 3, 'd'], [740, 650, 25, 2, 'd'], [920, 780, 30, 3, 'd'], [1030, 870, 35, 3, 'd'],
  [720, 900, 30, 3, 'd'], [880, 60, 30, 3, 'd'], [1050, 40, 30, 2, 'd'], [640, 200, 25, 2, 's'], [610, 300, 30, 3, 's'],
  [470, 900, 35, 3, 'd'], [1380, 800, 40, 3, 'd'], [1450, 900, 50, 4, 'd'],
];
const HEDGES = [[[598, 150], [625, 380]], [[660, 475], [960, 455]], [[925, 310], [945, 460]], [[640, 860], [560, 960]]];
const FIELD = [1185, 0, 1559, 470];                               // pole uprawne
const DIRT = [990, 450, 1160, 550];                               // rozkopany plac

export const BOUNDS = { x0: -50, x1: 95, y0: -30, y1: 172 };      // zasięg terenu (Blender x, y)
export const PLANES = [[-50, 95, 60, 172], [62, 95, -2, 60], [-50, -45, -2, 60]];   // płaski grunt tam, gdzie nie ma terenu sceny

let seed = 12345;
const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
const inOld = (x, y, m = 0) => x > OLD.x0 - m && x < OLD.x1 + m && y > OLD.y0 - m && y < OLD.y1 + m;

export function buildOkolica({ scene, ground, block, grassMat, gravelTex }) {
  const statics = [], g = (x, y) => ground(x, -y) ?? 0;
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  // ---- grunt poza terenem sceny
  for (const [x0, x1, y0, y1] of PLANES) {
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 1, 1).rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 6, uv.getY(i) * (y1 - y0) / 6);
    const m = new THREE.Mesh(geo, grassMat); m.position.set((x0 + x1) / 2, -0.06, -(y0 + y1) / 2); m.receiveShadow = true; scene.add(m);
  }
  const flat = (rect, color, h = 0.015) => {
    const [x0, y0] = [bx(rect[1]), by(rect[0])], [x1, y1] = [bx(rect[3]), by(rect[2])];
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 24, 24).rotateX(-Math.PI / 2), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + (x0 + x1) / 2, y = -(P.getZ(i)) + (y0 + y1) / 2; P.setY(i, g(x, y) + h); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M(color, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.position.set((x0 + x1) / 2, 0, -(y0 + y1) / 2); m.receiveShadow = true; scene.add(m);
  };
  flat(FIELD, 0x4f6a2a); flat(DIRT, 0x8a7350);

  // ---- drogi szutrowe
  const roadMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const roadPts = [];          // punkty osi dróg (do odsuwania domów i drzew od drogi)
  const nearRoad = (x, y) => { let d = 1e9; for (const [a, b] of roadPts) d = Math.min(d, Math.hypot(x - a, y - b)); return d; };
  for (const line of ROADS) {
    const pts = [];
    for (let i = 1; i < line.length; i++) {
      const a = [bx(line[i - 1][1]), by(line[i - 1][0])], b = [bx(line[i][1]), by(line[i][0])], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6);
      for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    const l = line[line.length - 1]; pts.push([bx(l[1]), by(l[0])]); roadPts.push(...pts);
    const P = [], UV = [], I = [], HW = 2.0; let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      if (i) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const x = pts[i][0] - dy * HW * s, y = pts[i][1] + dx * HW * s;
        P.push(x, Math.max(g(x, y), g(pts[i][0], pts[i][1])) + 0.035, -y); UV.push(s < 0 ? 0 : 1.4, dist / 3);
      }
      if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, roadMat); m.receiveShadow = true; scene.add(m);
  }

  // ---- budynki: ściany, dwuspadowy dach, okna (część świeci), drzwi
  const WALLS = [0xe8e0cc, 0xd9cfb4, 0xc9c2b2, 0xefe7d6, 0xd3c09a, 0xb9b3a6];
  const winDark = M(0x1c2230, { roughness: 0.3 }), winLit = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb860, emissiveIntensity: 0.9 });
  const doorMat = M(0x4a3020), frameMat = M(0xf0ece4);
  const houses = [];
  for (const [px0, py0, px1, py1, roofC, floors, kind] of HOUSES) {
    let x0 = bx(py0), x1 = bx(py1), y0 = by(px0), y1 = by(px1);
    // zdjęcie jest niedokładne: dom, w który wjeżdża droga, odsuwamy od niej (pas jezdni 2 m + 1 m zapasu)
    for (let k = 0; k < 30; k++) {
      let worst = null;
      for (let t = 0; t <= 1; t += 0.1) for (const [px, py] of [[x0 + (x1 - x0) * t, y0], [x0 + (x1 - x0) * t, y1], [x0, y0 + (y1 - y0) * t], [x1, y0 + (y1 - y0) * t]])
        for (const [a, b] of roadPts) { const d = Math.hypot(px - a, py - b); if (d < 3.2 && (!worst || d < worst.d)) worst = { d, nx: (px - a) / (d || 1), ny: (py - b) / (d || 1) }; }
      if (!worst) break;
      const m = 3.3 - worst.d; x0 += worst.nx * m; x1 += worst.nx * m; y0 += worst.ny * m; y1 += worst.ny * m;
    }
    if (inOld((x0 + x1) / 2, (y0 + y1) / 2, 2)) continue;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, d = y1 - y0, base = g(cx, cy);
    const H = kind === 'barn' ? 4.5 : floors === 2 ? 5.6 : 3.0, along = w >= d;
    const grp = new THREE.Group(); grp.position.set(cx, base, -cy); scene.add(grp);
    const wallMat = M(kind === 'barn' ? 0x55585e : WALLS[Math.floor(rnd(0, WALLS.length))]);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wallMat); walls.position.y = H / 2; walls.castShadow = walls.receiveShadow = true; grp.add(walls);
    statics.push(walls);
    // dach: graniastosłup nad dłuższym bokiem
    const L = (along ? w : d) + 0.6, Wd = (along ? d : w) + 0.6, rh = Math.min(3.2, Wd * 0.38);
    const shape = new THREE.Shape([new THREE.Vector2(-Wd / 2, 0), new THREE.Vector2(Wd / 2, 0), new THREE.Vector2(0, rh)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false }); roofGeo.translate(0, 0, -L / 2);
    const roof = new THREE.Mesh(roofGeo, M(roofC, { roughness: 0.7 })); roof.position.y = H; roof.castShadow = true;
    if (along) roof.rotation.y = Math.PI / 2;
    grp.add(roof); statics.push(roof);
    // okna i drzwi na dłuższych ścianach
    const longLen = along ? w : d, nWin = Math.max(2, Math.floor(longLen / 3.2));
    let doorInfo = null;
    for (const side of [-1, 1]) for (let f = 0; f < (kind === 'barn' ? 0 : floors); f++) for (let k = 0; k < nWin; k++) {
      const t = (k + 0.5) / nWin - 0.5;
      if (f === 0 && side === 1 && k === Math.floor(nWin / 2)) {
        const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), doorMat);
        place(door, t * longLen, 1.05, side); grp.add(door);
        doorInfo = { local: door.position.clone(), out: door.userData.out.clone() };
        continue;
      }
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), rnd() < 0.3 ? winLit : winDark);
      place(win, t * longLen, 1.5 + f * 2.6, side); grp.add(win);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.4), frameMat); place(fr, t * longLen, 1.5 + f * 2.6, side, 0.005); grp.add(fr);
    }
    if (kind === 'barn') { const gate = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), M(0x3a2a1c)); place(gate, 0, 1.6, 1); grp.add(gate); }
    function place(o, t, y, side, back = 0) {
      if (along) { o.position.set(t, y, side * (d / 2 + 0.02 - back)); if (side < 0) o.rotation.y = Math.PI; o.userData.out = new THREE.Vector3(0, 0, side); }
      else { o.position.set(side * (w / 2 + 0.02 - back), y, t); o.rotation.y = side * Math.PI / 2; o.userData.out = new THREE.Vector3(side, 0, 0); }
    }
    grp.updateMatrixWorld(true);
    if (doorInfo) houses.push({ door: grp.localToWorld(doorInfo.local.clone()), out: doorInfo.out });
    block.rect(x0 - 0.2, x1 + 0.2, y0 - 0.2, y1 + 0.2);
  }

  // ---- drzewa (instancje): liściaste i świerki, plus żywopłoty
  const trees = [];
  for (const [px, py, r, n, type] of TREES)
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), rr = rnd(0, r) * S, x = bx(py) + Math.cos(a) * rr, y = by(px) + Math.sin(a) * rr;
      if (inOld(x, y, 1)) continue;
      if (nearRoad(x, y) > 3.2) trees.push({ x, y, type, s: rnd(0.8, 1.3) });
    }
  // ściana lasu na krańcach terenu (zamyka świat)
  for (let x = BOUNDS.x0 + 2; x < BOUNDS.x1; x += rnd(3, 5)) for (const y of [BOUNDS.y1 - 2, BOUNDS.y1 - 6]) { const tx = x + rnd(-1, 1), ty = y + rnd(-1, 1); if (nearRoad(tx, ty) > 4) trees.push({ x: tx, y: ty, type: 's', s: rnd(1.1, 1.6) }); }
  for (let y = 0; y < BOUNDS.y1; y += rnd(3, 5)) for (const x of [BOUNDS.x0 + 2, BOUNDS.x1 - 2]) { const tx = x + rnd(-1, 1); if (nearRoad(tx, y) > 4) trees.push({ x: tx, y, type: 's', s: rnd(1.1, 1.6) }); }
  const inst = (geo, mat, list, f) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length), m4 = new THREE.Matrix4();
    list.forEach((t, i) => { f(m4, t); im.setMatrixAt(i, m4); });
    im.castShadow = true; scene.add(im); return im;
  };
  const dec = trees.filter(t => t.type === 'd'), spr = trees.filter(t => t.type === 's');
  const at = (m4, t, y, sc) => m4.compose(new THREE.Vector3(t.x, g(t.x, t.y) + y * t.s, -t.y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, t.x * 7.3 % 6.28, 0)), new THREE.Vector3(sc * t.s, sc * t.s, sc * t.s));
  const bark = M(0x4a3626), leaf = M(0x2f4a22, { flatShading: true }), leaf2 = M(0x3b5a28, { flatShading: true }), needle = M(0x1f3a26, { flatShading: true });
  statics.push(inst(new THREE.CylinderGeometry(0.18, 0.28, 3, 7), bark, dec, (m, t) => at(m, t, 1.5, 1)));
  statics.push(inst(new THREE.IcosahedronGeometry(2.4, 1), leaf, dec, (m, t) => at(m, t, 4.2, 1)));
  inst(new THREE.IcosahedronGeometry(1.8, 1), leaf2, dec, (m, t) => { at(m, t, 5.4, 1); m.elements[12] += 0.8 * t.s; });
  statics.push(inst(new THREE.CylinderGeometry(0.15, 0.25, 2, 6), bark, spr, (m, t) => at(m, t, 1, 1)));
  for (const [y, r, h] of [[2.6, 2.2, 3.2], [4.4, 1.7, 2.8], [6.0, 1.1, 2.4]])
    statics.push(inst(new THREE.ConeGeometry(r, h, 8), needle, spr, (m, t) => at(m, t, y, 1)));
  for (const t of trees) block.circle(t.x, t.y, 0.45 * t.s);
  const hedge = [];
  for (const [a, b] of HEDGES) {
    const x0 = bx(a[1]), y0 = by(a[0]), x1 = bx(b[1]), y1 = by(b[0]), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.1);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!inOld(x, y, 1) && nearRoad(x, y) > 3.2) hedge.push({ x, y, s: rnd(0.8, 1.15) }); }
  }
  statics.push(inst(new THREE.IcosahedronGeometry(0.9, 1), leaf2, hedge, (m, t) => at(m, t, 0.8, 1)));
  for (const t of hedge) block.circle(t.x, t.y, 0.8);

  // ---- przyroda: kępy trawy, polne kwiatki, kamienie, leżące pnie, krzaczki
  {
    // drogi sceny (przed domem i pętla dookoła) – tam nic nie rośnie
    const loop = [];
    { const XW = -10, XE = 21.6, YB = 28, YF = 3.6, R = 5;
      for (let y = YF; y < YB - R; y += 1) loop.push([XW, y], [XE, y]);
      for (let x = XW + R; x < XE - R; x += 1) loop.push([x, YB]);
      for (let a = 0; a <= Math.PI / 2; a += 0.15) loop.push([XW + R - Math.cos(a) * R, YB - R + Math.sin(a) * R], [XE - R + Math.cos(a) * R, YB - R + Math.sin(a) * R]); }
    const offRoad = (x, y, m) => {
      if (y > 2.2 && y < 5.4 && x > -46 && x < 61) return false;                    // droga przed domem
      if (x > -6.5 && x < 12 && y > 6 && y < 17) return false;                        // dom sceny
      for (const [a, b] of loop) if (Math.hypot(x - a, y - b) < 2.1 + m) return false;
      return nearRoad(x, y) > 2.3 + m;
    };
    const okSpot = (x, y, m = 0) => { const h = ground(x, -y); return h !== null && h > -1.5 && offRoad(x, y, m); };
    const Q = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), M4 = new THREE.Matrix4();
    const place = (im, i, x, y, yOff, rx, ry, rz, sx, sy = sx, sz = sx) => {
      P3.set(x, g(x, y) + yOff, -y); Q.setFromEuler(E.set(rx, ry, rz)); S3.set(sx, sy, sz); im.setMatrixAt(i, M4.compose(P3, Q, S3));
    };
    // kępa trawy: kilka źdźbeł-trójkątów, ciemne u nasady, jasne na końcach
    const blades = [], cols = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + rnd(-0.3, 0.3), r = rnd(0, 0.06), lean = rnd(0.1, 0.45), h = rnd(0.18, 0.38), w = 0.018;
      const bx_ = Math.cos(a) * r, bz = Math.sin(a) * r, tx = bx_ + Math.cos(a) * lean * h, tz = bz + Math.sin(a) * lean * h;
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      blades.push(bx_ - px, 0, bz - pz, bx_ + px, 0, bz + pz, tx, h, tz);
      cols.push(0.08, 0.14, 0.05, 0.08, 0.14, 0.05, 0.26, 0.40, 0.14);
    }
    const tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tuftGeo.computeVertexNormals();
    const tufts = [];
    for (let k = 0; k < 26000 && tufts.length < 14000; k++) {
      // skupiska: część losowana obok poprzedniej kępy
      const prev = tufts.length && rnd() < 0.55 ? tufts[tufts.length - 1] : null;
      const x = prev ? prev[0] + rnd(-0.8, 0.8) : rnd(BOUNDS.x0 + 3, BOUNDS.x1 - 3), y = prev ? prev[1] + rnd(-0.8, 0.8) : rnd(-6, BOUNDS.y1 - 8);
      if (okSpot(x, y)) tufts.push([x, y]);
    }
    const grass = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), tufts.length);
    tufts.forEach(([x, y], i) => place(grass, i, x, y, -0.01, 0, rnd(0, 6.28), 0, rnd(0.7, 1.5), rnd(0.7, 1.6)));
    grass.receiveShadow = true; scene.add(grass);
    // polne kwiatki
    const fl = [];
    for (let k = 0; k < 4000 && fl.length < 1800; k++) { const x = rnd(BOUNDS.x0 + 3, BOUNDS.x1 - 3), y = rnd(-4, BOUNDS.y1 - 8); if (okSpot(x, y)) fl.push([x, y]); }
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.025, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), fl.length);
    const FC = [0xf4f0e0, 0xf0d040, 0xb070e0, 0xe05070, 0x6080ff].map(c => new THREE.Color(c));
    fl.forEach(([x, y], i) => { place(flowers, i, x, y, rnd(0.12, 0.25), 0, 0, 0, 1); flowers.setColorAt(i, FC[Math.floor(rnd(0, FC.length))]); });
    scene.add(flowers);
    // kamienie: dużo małych, trochę dużych (duże są przeszkodą)
    const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
    { const P = stoneGeo.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * rnd(0.85, 1.15), P.getY(i) * rnd(0.6, 0.9), P.getZ(i) * rnd(0.85, 1.15)); stoneGeo.computeVertexNormals(); }
    const st = [];
    for (let k = 0; k < 3000 && st.length < 420; k++) {
      const x = rnd(BOUNDS.x0 + 3, BOUNDS.x1 - 3), y = rnd(-4, BOUNDS.y1 - 8), big = rnd() < 0.12, r = big ? rnd(0.35, 0.7) : rnd(0.05, 0.2);
      if (big && inOld(x, y, 2)) continue;
      if (okSpot(x, y, r)) st.push([x, y, r]);
    }
    const stones = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), st.length);
    const SC = [0x7d7a72, 0x8e8a80, 0x6a675f, 0x9a948a, 0x5f5d58].map(c => new THREE.Color(c));
    st.forEach(([x, y, r], i) => {
      place(stones, i, x, y, r * 0.25, rnd(-0.3, 0.3), rnd(0, 6.28), rnd(-0.3, 0.3), r, r * rnd(0.6, 0.9), r * rnd(0.8, 1.2));
      stones.setColorAt(i, SC[Math.floor(rnd(0, SC.length))]);
      if (r > 0.3) block.circle(x, y, r * 0.9);
    });
    stones.castShadow = stones.receiveShadow = true; scene.add(stones); statics.push(stones);
    // leżące pnie (z korą i jaśniejszymi przekrojami)
    const lg = [];
    for (let k = 0; k < 600 && lg.length < 22; k++) {
      const x = rnd(BOUNDS.x0 + 5, BOUNDS.x1 - 5), y = rnd(0, BOUNDS.y1 - 10), L = rnd(1.8, 4), r = rnd(0.14, 0.26), a = rnd(0, Math.PI);
      if (inOld(x, y, 2)) continue;
      let ok = true; for (let t = -0.5; t <= 0.5; t += 0.25) if (!okSpot(x + Math.cos(a) * L * t, y + Math.sin(a) * L * t, r + 0.3)) ok = false;
      if (ok) lg.push([x, y, L, r, a]);
    }
    const logGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), capGeo = new THREE.CircleGeometry(1, 10);
    const logs = new THREE.InstancedMesh(logGeo, M(0x4d3a28, { flatShading: true }), lg.length), caps = new THREE.InstancedMesh(capGeo, M(0xb08a5a), lg.length * 2);
    lg.forEach(([x, y, L, r, a], i) => {
      P3.set(x, g(x, y) + r * 0.85, -y); Q.setFromEuler(E.set(0, a, Math.PI / 2, 'YXZ')); S3.set(r, L, r); logs.setMatrixAt(i, M4.compose(P3, Q, S3));
      for (const s of [-1, 1]) {
        const cx = x + Math.cos(a) * L / 2 * s, cy = y + Math.sin(a) * L / 2 * s;
        P3.set(cx, g(x, y) + r * 0.85, -cy); Q.setFromEuler(E.set(0, Math.atan2(s * Math.cos(a), -s * Math.sin(a)), 0)); S3.set(r * 0.95, r * 0.95, 1);
        caps.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M4.compose(P3, Q, S3));
      }
      for (let t = -0.5; t <= 0.5; t += 0.1) block.circle(x + Math.cos(a) * L * t, y + Math.sin(a) * L * t, r + 0.05);
    });
    logs.castShadow = true; scene.add(logs, caps); statics.push(logs);
    // niskie krzaczki
    const bs = [];
    for (let k = 0; k < 2000 && bs.length < 160; k++) { const x = rnd(BOUNDS.x0 + 3, BOUNDS.x1 - 3), y = rnd(-3, BOUNDS.y1 - 8), r = rnd(0.25, 0.55); if (!inOld(x, y, 1) && okSpot(x, y, r)) bs.push([x, y, r]); }
    const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { flatShading: true }), bs.length);
    const BC = [0x2f4f24, 0x3a5a2a, 0x2a4420, 0x45632e].map(c => new THREE.Color(c));
    bs.forEach(([x, y, r], i) => { place(shrubs, i, x, y, r * 0.5, 0, rnd(0, 6.28), 0, r, r * 0.75, r); shrubs.setColorAt(i, BC[Math.floor(rnd(0, BC.length))]); if (r > 0.45) block.circle(x, y, r * 0.8); });
    shrubs.castShadow = true; scene.add(shrubs); statics.push(shrubs);
  }

  // ---- ozdoby
  const props = new THREE.Group(); scene.add(props);
  const free = (x, y) => ground(x, -y) !== null;
  const put = (o, x, y, rot = rnd(0, 6.28)) => { o.position.set(x, g(x, y), -y); o.rotation.y = rot; props.add(o); return o; };
  const Mx = {
    pot: M(0xa0552e), soil: M(0x3a2a1c), stem: M(0x3f6e2a), fl: [0xd03050, 0xf0d040, 0xf080c0, 0x9050d0, 0xffffff].map(c => M(c)),
    wood: M(0x8a6a44), steel: M(0x8a8e94, { metalness: 0.7, roughness: 0.35 }), can: M(0x3f7a45, { metalness: 0.4, roughness: 0.5 }),
    gGreen: new THREE.MeshStandardMaterial({ color: 0x2e6a30, roughness: 0.15, transparent: true, opacity: 0.85 }),
    gBrown: new THREE.MeshStandardMaterial({ color: 0x6a3a14, roughness: 0.15, transparent: true, opacity: 0.85 }),
    tins: [0xd8d8dc, 0x2a6a3a, 0xc8a020, 0x1a3a8a].map(c => M(c, { metalness: 0.8, roughness: 0.3 })),
  };
  const mk = (geo, mat, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  function flowerPot() {
    const o = new THREE.Group();
    mk(new THREE.CylinderGeometry(0.2, 0.14, 0.3, 12), Mx.pot, 0, 0.15, 0, o); mk(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 12), Mx.soil, 0, 0.29, 0, o);
    for (let i = 0; i < 6; i++) {
      const a = rnd(0, 6.28), r = rnd(0, 0.12), h = rnd(0.18, 0.32);
      mk(new THREE.CylinderGeometry(0.008, 0.008, h, 4), Mx.stem, Math.cos(a) * r, 0.3 + h / 2, Math.sin(a) * r, o);
      mk(new THREE.IcosahedronGeometry(0.045, 0), Mx.fl[Math.floor(rnd(0, 5))], Math.cos(a) * r, 0.3 + h, Math.sin(a) * r, o);
    }
    mk(new THREE.IcosahedronGeometry(0.14, 1), Mx.stem, 0, 0.36, 0, o);
    o.userData.kind = 'pot';
    return o;
  }
  function fork() {          // widły oparte o ścianę
    const o = new THREE.Group(), s = new THREE.Group(); o.add(s); s.rotation.x = -0.28;
    mk(new THREE.CylinderGeometry(0.018, 0.018, 1.3, 6), Mx.wood, 0, 0.65, 0, s);
    mk(new THREE.BoxGeometry(0.22, 0.03, 0.03), Mx.steel, 0, 1.32, 0, s);
    for (const x of [-0.1, -0.033, 0.033, 0.1]) mk(new THREE.CylinderGeometry(0.008, 0.004, 0.32, 4), Mx.steel, x, 1.48, 0, s);
    o.userData.kind = 'fork';
    return o;
  }
  function wateringCan() {
    const o = new THREE.Group();
    mk(new THREE.CylinderGeometry(0.13, 0.15, 0.28, 14), Mx.can, 0, 0.14, 0, o);
    const sp = mk(new THREE.CylinderGeometry(0.015, 0.025, 0.35, 6), Mx.can, 0.2, 0.22, 0, o); sp.rotation.z = -0.9;
    mk(new THREE.CylinderGeometry(0.04, 0.03, 0.04, 8), Mx.can, 0.33, 0.33, 0, o);
    const h = mk(new THREE.TorusGeometry(0.1, 0.012, 6, 12, Math.PI), Mx.can, 0, 0.28, 0, o); h.rotation.y = Math.PI / 2;
    o.userData.kind = 'can';
    return o;
  }
  function bottle(lying) {
    const o = new THREE.Group(), s = new THREE.Group(), m = rnd() < 0.5 ? Mx.gGreen : Mx.gBrown; o.add(s);
    mk(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10), m, 0, 0.09, 0, s); mk(new THREE.CylinderGeometry(0.012, 0.03, 0.08, 8), m, 0, 0.22, 0, s);
    if (lying) { s.rotation.z = Math.PI / 2; s.position.y = 0.035; }
    o.userData.kind = 'bottle';
    return o;
  }
  function tin(lying) {
    const o = new THREE.Group(), s = new THREE.Group(); o.add(s);
    mk(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 12), Mx.tins[Math.floor(rnd(0, 4))], 0, 0.06, 0, s);
    if (lying) { s.rotation.z = Math.PI / 2; s.position.y = 0.033; } else if (rnd() < 0.4) s.scale.y = 0.5;   // zgnieciona
    o.userData.kind = 'tin';
    return o;
  }
  for (const h of houses) {
    if (!h.out) continue;
    const ox = h.out.x, oy = -h.out.z, dx = h.door.x, dy = -h.door.z, sx = -oy, sy = ox;
    for (const k of [-1, 1]) { const x = dx + ox * 0.5 + sx * k * 0.9, y = dy + oy * 0.5 + sy * k * 0.9; if (free(x, y)) put(flowerPot(), x, y); }
    if (rnd() < 0.45) { const x = dx + ox * 0.25 + sx * 2.2, y = dy + oy * 0.25 + sy * 2.2; if (free(x, y)) put(fork(), x, y, Math.atan2(ox, -oy) + Math.PI); }
    if (rnd() < 0.5) { const x = dx + ox * 1.2 - sx * 2, y = dy + oy * 1.2 - sy * 2; if (free(x, y)) put(wateringCan(), x, y); }
    for (let i = 0; i < (rnd() < 0.5 ? 3 : 0); i++) { const x = dx + ox * rnd(2, 5) + sx * rnd(-3, 3), y = dy + oy * rnd(2, 5) + sy * rnd(-3, 3); if (free(x, y)) put(rnd() < 0.5 ? bottle(rnd() < 0.6) : tin(rnd() < 0.5), x, y); }
  }
  // porozrzucane butelki i puszki przy drogach i przy scenie (np. koło tarasu)
  const spots = [[14, 9], [15, 12], [13.5, 7.5], [20, 14], [-12, 9], [25, 30], [30, 8], [45, 40], [60, 70], [35, 55], [80, 95], [55, 110]];
  for (const [x0, y0] of spots) for (let i = 0; i < 4; i++) {
    const x = x0 + rnd(-1.5, 1.5), y = y0 + rnd(-1.5, 1.5);
    if (free(x, y)) put(rnd() < 0.5 ? bottle(rnd() < 0.7) : tin(rnd() < 0.6), x, y);
  }
  for (const [x, y] of [[16, 10], [-12, 14], [26, 22]]) if (free(x, y)) put(flowerPot(), x, y);

  // ---- piłki: fizyka (grawitacja, odbicia, toczenie), kopnięcie przy dotyku, odrzut po strzale lub uderzeniu autem
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  { const c = cv.getContext('2d'); c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#111';
    for (let i = 0; i < 9; i++) { const x = (i % 3) * 44 + (Math.floor(i / 3) % 2) * 22 + 8, y = Math.floor(i / 3) * 22 + 6; c.beginPath();
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 - 1.57; c.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); } c.fill(); } }
  const ballTex = new THREE.CanvasTexture(cv); ballTex.colorSpace = THREE.SRGBColorSpace;
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.5 }), BR = 0.11;
  const balls = [];
  for (const [x, y] of [[15.5, 11], [18, 9], [-11, 12], [30, 25], [52, 45], [70, 80]]) {
    if (!free(x, y)) continue;
    const m = new THREE.Mesh(new THREE.SphereGeometry(BR, 20, 14), ballMat); m.castShadow = true;
    m.position.set(x, g(x, y) + BR, -y); scene.add(m);
    const b = { m, v: new THREE.Vector3() }; m.userData.onShot = (p, dir) => { b.v.addScaledVector(dir, 9).add(new THREE.Vector3(0, 2.5, 0)); };
    balls.push(b);
  }
  const axis = new THREE.Vector3(), q = new THREE.Quaternion();
  // ---- dekoracje reagują na pociski, kij, maczetę i auto: szkło i doniczki pękają, puszki i reszta odskakują
  const shoot = balls.map(b => b.m);
  let sfx = null, ear = new THREE.Vector3();
  const vol = p => Math.max(0, Math.min(1, 1.2 - p.distanceTo(ear) / 25));
  function sound(kind, p, k = 1) {
    if (!sfx || !sfx.ac()) return;
    const ac = sfx.ac(), t = ac.currentTime, out = sfx.master(), v = vol(p) * k;
    if (v <= 0.02) return;
    if (kind === 'glass') for (let i = 0; i < 9; i++) sfx.burst(t + rnd(0, 0.16), rnd(0.05, 0.2), rnd(2800, 7500), 9, 0.35 * v, out);
    else if (kind === 'pot') {
      sfx.burst(t, 0.16, 350, 0.8, 0.9 * v, out, 'lowpass');
      for (let i = 0; i < 5; i++) sfx.burst(t + rnd(0, 0.08), rnd(0.04, 0.1), rnd(1100, 2600), 5, 0.35 * v, out);
    } else if (kind === 'tin') {
      for (const f of [2500, 3700, 5100]) sfx.burst(t, 0.22, f * rnd(0.92, 1.08), 30, 0.3 * v, out);
      sfx.burst(t, 0.03, 1800, 2, 0.4 * v, out);
    } else sfx.burst(t, 0.18, 600, 1, 0.6 * v, out, 'lowpass');       // konewka, widły: głuchy stuk
  }
  const loose = [], shards = [];
  const regProp = o => o.traverse(m => { if (m.isMesh) { m.userData.onShot = (p, dir, power = 1) => hitProp(o, p, dir, power); shoot.push(m); } });
  for (const o of props.children) regProp(o);
  function unreg(o) { o.traverse(m => { const i = shoot.indexOf(m); if (i >= 0) shoot.splice(i, 1); }); }
  function hitProp(o, p, dir, power) {
    const kind = o.userData.kind;
    if (kind === 'bottle' || kind === 'pot') { shatter(o, dir, power); sound(kind === 'bottle' ? 'glass' : 'pot', o.position); return; }
    // reszta odskakuje jako luźny przedmiot z fizyką
    let L = loose.find(l => l.o === o);
    if (!L) { L = { o, v: new THREE.Vector3(), w: new THREE.Vector3(), h: kind === 'tin' ? 0.035 : 0.12, rest: false }; loose.push(L); }
    const k = kind === 'tin' ? 1 : kind === 'can' ? 0.6 : 0.4;
    L.v.set(dir.x, Math.max(0, dir.y), dir.z).normalize().multiplyScalar(rnd(3, 6) * power * k).add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(1.5, 3.5) * k, rnd(-0.5, 0.5)));
    L.w.set(rnd(-15, 15), rnd(-15, 15), rnd(-15, 15)).multiplyScalar(k); L.rest = false;
    sound(kind === 'tin' ? 'tin' : 'thud', o.position);
  }
  function shatter(o, dir, power) {
    unreg(o); o.updateMatrixWorld(true);
    const meshes = []; o.traverse(m => { if (m.isMesh) meshes.push(m); });
    const glass = o.userData.kind === 'bottle', c = o.position.clone().add(new THREE.Vector3(0, glass ? 0.08 : 0.18, 0));
    for (const m of meshes) {
      const wp = m.getWorldPosition(new THREE.Vector3());
      const big = m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop > 0.1;   // korpus doniczki / butelki
      const n = big || glass ? (glass ? 6 : 7) : 1;
      for (let i = 0; i < n; i++) {
        const s = glass ? rnd(0.01, 0.03) : big ? rnd(0.04, 0.08) : 0;
        const piece = s ? new THREE.Mesh(new THREE.TetrahedronGeometry(s), m.material) : m.clone();
        piece.position.copy(big || glass ? c.clone().add(new THREE.Vector3(rnd(-0.05, 0.05), rnd(-0.05, 0.05), rnd(-0.05, 0.05))) : wp);
        piece.castShadow = true; scene.add(piece);
        const v = new THREE.Vector3(dir.x, Math.max(0, dir.y), dir.z).normalize().multiplyScalar(rnd(1, 3.5) * power)
          .add(new THREE.Vector3(rnd(-1.5, 1.5), rnd(1, 3), rnd(-1.5, 1.5)));
        shards.push({ o: piece, v, w: new THREE.Vector3(rnd(-20, 20), rnd(-20, 20), rnd(-20, 20)), h: s || 0.02, rest: false });
      }
    }
    if (!glass) for (let i = 0; i < 6; i++) {         // ziemia z doniczki
      const piece = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.02, 0.04), 0), Mx.soil); piece.position.copy(c); scene.add(piece);
      shards.push({ o: piece, v: new THREE.Vector3(rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5)), w: new THREE.Vector3(), h: 0.02, rest: false });
    }
    o.removeFromParent();
    while (shards.length > 400) scene.remove(shards.shift().o);
  }
  function stepBody(b, dt, bounce) {
    if (b.rest) return;
    const p = b.o.position;
    b.v.y -= 9.8 * dt;
    const nx = p.x + b.v.x * dt, nz = p.z + b.v.z * dt;
    const gx = ground(nx, p.z), gz = ground(p.x, nz);
    if (gx === null || gx - p.y > 0.3) b.v.x *= -0.4; else p.x = nx;
    if (gz === null || gz - p.y > 0.3) b.v.z *= -0.4; else p.z = nz;
    p.y += b.v.y * dt;
    b.o.rotation.x += b.w.x * dt; b.o.rotation.y += b.w.y * dt; b.o.rotation.z += b.w.z * dt;
    const gy = (ground(p.x, p.z) ?? p.y) + b.h;
    if (p.y < gy) {
      p.y = gy;
      if (b.v.y < -1.5) { b.v.y *= -bounce; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.6); if (b.sound) sound(b.sound, p, 0.4); }
      else {
        b.v.y = 0; const f = Math.exp(-dt * 4); b.v.x *= f; b.v.z *= f; b.w.multiplyScalar(f);
        if (Math.hypot(b.v.x, b.v.z) < 0.08) { b.rest = true; if (b.lie) b.lie(); }
      }
    }
  }
  function updateProps(dt, player, playerVel, car) {
    if (player) ear.copy(player); else if (car) ear.set(car.pos.x, car.y + 1.2, car.pos.z);
    // auto rozbija i odrzuca dekoracje
    if (car && car.speed > 1) {
      const c = car.pos, h = car.heading, dir = car.vel.clone().normalize();
      for (const o of [...props.children]) {
        const rx = o.position.x - c.x, rz = o.position.z - c.z;
        const lf = rx * Math.sin(h) + rz * Math.cos(h), lr = rx * Math.cos(h) - rz * Math.sin(h);
        if (Math.abs(lf) < car.len / 2 + 0.1 && Math.abs(lr) < car.wid / 2 + 0.1 && (!o.userData.carCool || o.userData.carCool < performance.now()))
          { o.userData.carCool = performance.now() + 400; hitProp(o, o.position, dir, 0.6 + car.speed / 6); }
      }
    }
    // gracz kopie puszki, w które wejdzie
    if (player) for (const o of props.children) {
      if (o.userData.kind !== 'tin') continue;
      const dx = o.position.x - player.x, dz = o.position.z - player.z;
      if (Math.hypot(dx, dz) < 0.35 && Math.hypot(playerVel.x, playerVel.z) > 0.5 && (!o.userData.kickCool || o.userData.kickCool < performance.now())) {
        o.userData.kickCool = performance.now() + 300;
        hitProp(o, o.position, new THREE.Vector3(playerVel.x, 0.2, playerVel.z).normalize(), 0.5);
      }
    }
    for (const L of loose) { L.sound = L.o.userData.kind === 'tin' ? 'tin' : 'thud'; stepBody(L, dt, 0.35); }
    for (const s of shards) stepBody(s, dt, 0.25);
  }

  function updateBalls(dt, player, playerVel, car) {
    updateProps(dt, player, playerVel, car);
    for (const b of balls) {
      const p = b.m.position, v = b.v;
      // dotyk gracza: kopnięcie
      if (player) {
        const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
        if (d < 0.45 && p.y < player.y - 1.2) {
          const sp = Math.hypot(playerVel.x, playerVel.z);
          const nx = dx / (d || 1), nz = dz / (d || 1);
          v.x = nx * Math.max(2, sp * 1.5) + playerVel.x * 0.6; v.z = nz * Math.max(2, sp * 1.5) + playerVel.z * 0.6; v.y = Math.max(v.y, 1.5 + sp * 0.3);
        }
      }
      // uderzenie autem
      if (car && car.speed > 0.5) {
        const c = car.pos, h = car.heading, rx = p.x - c.x, rz = p.z - c.z;
        const lf = rx * Math.sin(h) + rz * Math.cos(h), lr = rx * Math.cos(h) - rz * Math.sin(h);
        if (Math.abs(lf) < car.len / 2 + BR && Math.abs(lr) < car.wid / 2 + BR && p.y < c.y + 1.2) {
          v.copy(car.vel).multiplyScalar(1.4).add(new THREE.Vector3(0, 2 + car.speed * 0.2, 0));
          p.x += Math.sign(lr || 1) * 0.02;
        }
      }
      v.y -= 9.8 * dt;
      const nx = p.x + v.x * dt, nz = p.z + v.z * dt;
      const gx = ground(nx, p.z), gz = ground(p.x, nz);
      if (gx === null || gx - p.y > 0.3) v.x *= -0.6; else p.x = nx;      // ściana: odbicie
      if (gz === null || gz - p.y > 0.3) v.z *= -0.6; else p.z = nz;
      p.y += v.y * dt;
      const gy = (ground(p.x, p.z) ?? p.y - BR) + BR;
      if (p.y < gy) {
        p.y = gy;
        if (v.y < -1) v.y *= -0.62; else v.y = 0;
        const f = Math.exp(-dt * 1.2); v.x *= f; v.z *= f;                 // toczenie z oporem
      }
      // obrót przy toczeniu
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0.01) { axis.set(v.z, 0, -v.x).normalize(); q.setFromAxisAngle(axis, sp * dt / BR); b.m.quaternion.premultiply(q); }
    }
  }
  return { statics, shootables: shoot, updateBalls, setAudio: v => { sfx = v; } };
}
