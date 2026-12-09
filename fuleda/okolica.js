// Okolica wokół sceny. Najbliższe otoczenie według szkicu Janka (map2): druga droga, komórki gospodarcze w ciągu, dom-altana
// za płotem z furtką, ogródek warzywny z głazami, dom szeregowy drewniano-murowany z ogródkiem, sad jabłonek w rzędach i pusty
// trawnik za nim. Dalsza okolica z grubsza ze zdjęcia satelitarnego. Domy drewniane albo odnowione i otynkowane, dużo zieleni,
// od strony drogi płoty z siatki. Do tego pole, ozdoby (donice, widły, konewki, butelki, puszki) i piłki z fizyką.
import * as THREE from 'three';
import { LIFT } from './mieszkanie.js';

const S = 0.14;                                                   // zdjęcie satelitarne: metry na piksel
const bx = py => 11.5 + (py - 400) * S;                           // Blender x  (południe zdjęcia = +x)
const by = px => 4 + (px - 400) * S;                              // Blender y  (wschód zdjęcia = +y, w głąb lądu)
const OLD = { x0: -20, x1: 40, y0: -19, y1: 30 };                 // obszar istniejącej sceny
// rejon odtworzony ze szkicu (tu nie stawiamy obiektów ze zdjęcia satelitarnego)
const SKETCH = [[-12, 58, 5, 64], [-50, -6, 18, 62]];
const inSketch = (x, y) => SKETCH.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1);

// zdjęcie satelitarne (dalsza okolica): [px0, py0, px1, py1, kolor dachu, piętra]
const HOUSES = [
  [700, 40, 745, 100, 0x9b4a35, 1], [790, 100, 842, 148, 0xb8503a, 1], [800, 172, 835, 222, 0xa8452f, 1],
  [940, 20, 1030, 78, 0x6d6f73, 2], [950, 85, 985, 115, 0x5e5f63, 1], [1030, 238, 1062, 290, 0xb0503d, 1],
  [795, 350, 862, 412, 0xd46a3c, 2], [648, 410, 700, 468, 0x8a3d30, 1], [1058, 578, 1148, 668, 0x4a4d55, 2, 'barn'],
  [690, 618, 756, 742, 0xc8553a, 1], [500, 632, 560, 742, 0xd97045, 2], [565, 625, 640, 830, 0x5a5d66, 2],
  [868, 608, 942, 656, 0x7a4a3a, 1], [955, 745, 1016, 816, 0x8a4c35, 1], [1180, 722, 1232, 786, 0xd0503d, 1],
  [1085, 800, 1150, 872, 0x5c6068, 2], [765, 835, 822, 925, 0x56585f, 1], [590, 880, 682, 962, 0xc05038, 2],
  [1150, 918, 1215, 962, 0x5a5c63, 1], [580, 118, 612, 152, 0xc8603d, 1], [415, 10, 455, 110, 0xc65a35, 2],
];
const toW = l => l.map(([px, py]) => [bx(py), by(px)]);
// drogi (Blender x, y): ze szkicu i ze zdjęcia
const ROADS_W = [
  toW([[405, 740], [412, 800], [420, 962]]),
  toW([[690, 725], [760, 745], [900, 725], [1000, 705], [1100, 700], [1200, 695], [1300, 690]]),
  toW([[1120, 0], [1150, 100], [1190, 250], [1230, 380], [1265, 500], [1290, 600], [1300, 690], [1315, 800], [1330, 962]]),
  toW([[1300, 690], [1400, 670], [1559, 655]]),
  // szkic: druga droga od północy za domem, łączy się z drogą w stronę domu szeregowego
  [[-40, 19.2], [-20, 19.4], [-7.3, 19.6], [-1.5, 19.8], [4.3, 20.0], [12.7, 20.4], [19.5, 21.0], [24.6, 20.2]],
  // szkic: droga od głównej drogi łukiem obok placu zabaw i ogródka, dalej na południowy wschód
  [[30.6, 4.5], [29.6, 9.4], [27.1, 14.8], [24.6, 20.2], [26.5, 24.9], [31.1, 28.2], [36.9, 31.5], [44.6, 34.8], [52.5, 37.5], [57.2, 44.6]],
  // szkic: droga przez furtkę na posesję z domem-altaną i dalej na wschód
  [[31.1, 28.2], [28.4, 33.4], [25.6, 38.2], [21.8, 42.5], [18.8, 46.5], [13.5, 54], [9, 63], [6, 75]],
];
// skupiska drzew ze zdjęcia: [px, py, promień px, ile, rodzaj]
const TREES = [
  [620, 410, 25, 3, 'd'], [740, 150, 30, 3, 'd'], [690, 250, 25, 2, 'd'], [760, 320, 40, 4, 'd'], [880, 330, 35, 3, 'd'],
  [930, 170, 35, 4, 's'], [1000, 200, 30, 3, 'd'], [1100, 140, 40, 4, 'd'], [1080, 380, 45, 5, 'd'], [1160, 410, 30, 3, 's'],
  [1230, 470, 25, 2, 'd'], [1210, 620, 35, 4, 'd'], [1450, 520, 80, 9, 's'], [700, 540, 45, 4, 'd'], [850, 580, 40, 4, 'd'],
  [900, 490, 50, 3, 'd'], [480, 780, 35, 3, 'd'], [740, 650, 25, 2, 'd'], [920, 780, 30, 3, 'd'], [1030, 870, 35, 3, 'd'],
  [720, 900, 30, 3, 'd'], [880, 60, 30, 3, 'd'], [1050, 40, 30, 2, 'd'], [640, 200, 25, 2, 's'], [610, 300, 30, 3, 's'],
  [470, 900, 35, 3, 'd'], [1380, 800, 40, 3, 'd'], [1450, 900, 50, 4, 'd'],
];
// drzewa ze szkicu (Blender x, y)
const SKETCH_TREES = [
  [9, 34.4], [21.1, 36.5], [29.1, 38.7], [33.2, 39.4], [34.7, 41.4], [29.5, 42.6], [27.2, 45.1], [22.6, 46.2], [2.1, 44.9],   // +3 m w x razem z działką (Janek 7.12.2026)
  [5.3, 42.7], [7.3, 44.8], [4.8, 39.4], [6.7, 36.6], [37.3, 8.8], [39.4, 11.2], [43.6, 9.3], [36.9, 14.1], [36.7, 16.7], [52.1, 11.4],
];
const FIELD = [1185, 0, 1559, 470];                               // pole uprawne

export const BOUNDS = { x0: -50, x1: 95, y0: -30, y1: 172 };
export const PLANES = [[-50, 95, 60, 172], [62, 95, -2, 60], [-50, -45, -2, 60]];

let seed = 12345;
const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
const inOld = (x, y, m = 0) => x > OLD.x0 - m && x < OLD.x1 + m && y > OLD.y0 - m && y < OLD.y1 + m;

export function buildOkolica({ scene, ground, block, grassMat, gravelTex }) {
  const statics = [], g = (x, y) => ground(x, -y) ?? 0;
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const canvasTex = (w, h, draw, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  // ---- grunt poza terenem sceny, pole, przystrzyżony trawnik za sadem
  for (const [x0, x1, y0, y1] of PLANES) {
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 1, 1).rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 6, uv.getY(i) * (y1 - y0) / 6);
    const m = new THREE.Mesh(geo, grassMat); m.position.set((x0 + x1) / 2, -0.06, -(y0 + y1) / 2); m.receiveShadow = true; scene.add(m);
  }
  const flatW = (x0, x1, y0, y1, color, h = 0.015, rot = 0) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 24, 24).rotateX(-Math.PI / 2), P = geo.attributes.position;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < P.count; i++) { const lx = P.getX(i), ly = -P.getZ(i), x = cx + lx * c - ly * s, y = cy + lx * s + ly * c; P.setXYZ(i, x - cx, g(x, y) + h, -(y - cy)); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, typeof color === 'number' ? M(color, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) : color);
    m.position.set(cx, 0, -cy); m.receiveShadow = true; scene.add(m); return m;
  };
  flatW(bx(FIELD[1]), bx(FIELD[3]), by(FIELD[0]), by(FIELD[2]), 0x4f6a2a);
  const LAWN = { x0: -50, x1: -40, y0: 20, y1: 60 };                                                     // pusty trawnik za sadem
  flatW(LAWN.x0, LAWN.x1, LAWN.y0, LAWN.y1, 0x4f7a32, 0.012);

  // ---- drogi szutrowe
  const roadMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const roadPts = [];
  const nearRoad = (x, y) => { let d = 1e9; for (const [a, b] of roadPts) d = Math.min(d, Math.hypot(x - a, y - b)); return d; };
  // drogę ze szkicu dosuwamy tak, żeby nie wchodziła na przeszkody sceny (drzewa, ogrodzenia)
  const corridorFree = (x, y) => { for (let dx = -1.6; dx <= 1.6; dx += 0.4) for (let dy = -1.6; dy <= 1.6; dy += 0.4) if (ground(x + dx, -(y + dy)) === null) return false; return true; };
  // Janek 7.12.2026: droga za domem (wzdłuż komórek i placu zabaw) i droga przez furtkę na działkę to udeptana trawa, nie szuter
  const pathTex = canvasTex(64, 256, (c, w, h) => {
    for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * h, e = Math.min(x, w - x) / (w / 2), a = Math.min(1, e * 1.6) * (0.35 + Math.random() * 0.5);
      const v = Math.random(); c.fillStyle = v < 0.45 ? `rgba(${92 + Math.random() * 30 | 0},${78 + Math.random() * 20 | 0},${50 + Math.random() * 15 | 0},${a})` : `rgba(${58 + Math.random() * 20 | 0},${84 + Math.random() * 25 | 0},${40 + Math.random() * 12 | 0},${a})`;
      c.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3); } });
  const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  for (const raw of ROADS_W) {
    const trodden = raw[0][0] === -40 || (raw[0][0] === 31.1 && raw[0][1] === 28.2);
    const line = raw.map(([x, y], i) => {
      if (corridorFree(x, y)) return [x, y];
      const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
      for (let d = 0.5; d <= 4; d += 0.5) for (const s of [1, -1]) if (corridorFree(x + nx * d * s, y + ny * d * s)) return [x + nx * d * s, y + ny * d * s];
      return [x, y];
    });
    const pts = [];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6);
      for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    pts.push(line[line.length - 1]); roadPts.push(...pts);
    const P = [], UV = [], I = [], HW = trodden ? 1.3 : 2.0; let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      if (i) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const x = pts[i][0] - dy * HW * s, y = pts[i][1] + dx * HW * s;
        P.push(x, Math.max(g(x, y), g(pts[i][0], pts[i][1])) + 0.035, -y); UV.push(s < 0 ? 0 : trodden ? 1 : 1.4, dist / 3);
      }
      if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, trodden ? pathMat : roadMat); m.receiveShadow = true; scene.add(m);
  }

  // ---- tekstury i materiały budynków: bale/deski, tynk, cegła, papa
  const logTex = canvasTex(128, 128, (c, w, h) => { for (let y = 0; y < h; y += 16) { const v = 70 + Math.random() * 25 | 0; c.fillStyle = `rgb(${v + 20},${v},${v - 22})`; c.fillRect(0, y, w, 16); c.fillStyle = 'rgba(20,10,5,0.55)'; c.fillRect(0, y + 14, w, 2); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(0, y + 2, w, 3); } }, 2, 2);
  const plankTex = canvasTex(128, 128, (c, w, h) => { for (let x = 0; x < w; x += 12) { const v = 120 + Math.random() * 30 | 0; c.fillStyle = `rgb(${v},${v - 40},${v - 75})`; c.fillRect(x, 0, 12, h); c.fillStyle = 'rgba(30,15,5,0.5)'; c.fillRect(x, 0, 1.5, h); } }, 3, 1);
  const brickTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#c9c1b2'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = -(y / 10 % 2) * 12; x < w; x += 24) { const v = 140 + Math.random() * 40 | 0; c.fillStyle = `rgb(${v},${v * 0.45 | 0},${v * 0.32 | 0})`; c.fillRect(x + 1, y + 1, 22, 8); } }, 3, 2);
  const plasterTex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }, 4, 4);
  const PLASTER = [0xefe6d2, 0xe7dcc0, 0xf3efe6, 0xe2d6b8, 0xd9e0d0, 0xeadccf];
  const wallMatFor = style => style === 'wood' ? new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.9 })
    : style === 'planks' ? new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.9 })
    : style === 'brick' ? new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.95 })
    : new THREE.MeshStandardMaterial({ map: plasterTex, color: PLASTER[Math.floor(rnd(0, PLASTER.length))], roughness: 0.95 });
  const winDark = M(0x1c2230, { roughness: 0.3 }), winLit = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb860, emissiveIntensity: 0.9 });
  const doorMat = M(0x4a3020), frameWhite = M(0xf0ece4), frameBrown = M(0x5a3a22), shedDoor = new THREE.MeshStandardMaterial({ map: plankTex, color: 0x9a8070, roughness: 0.9 });
  const tarMat = M(0x2e2f33, { roughness: 1 });
  const houses = [];                // { door, out } – do ozdób przy drzwiach
  const footprints = [];            // prostokąty domów (do płotów i zieleni)

  // dom: prostokąt (cx, cy, długość wzdłuż kąta rot, szerokość), dwuspadowy dach; styl ścian; okna z ramami; drzwi od strony drogi
  function house({ cx, cy, len, wid, rot = 0, H = 3.0, roofC, style = 'plaster', roofPitch = 0.55, mixed = false, barn = false, autoFence = true }) {
    const base = g(cx, cy), grp = new THREE.Group(); grp.position.set(cx, base, -cy); grp.rotation.y = rot; scene.add(grp);
    const addWall = (w, d, x, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), m); o.position.set(x, H / 2, z); o.castShadow = o.receiveShadow = true; grp.add(o); statics.push(o); };
    if (mixed) { addWall(len / 2, wid, -len / 4, 0, wallMatFor('wood')); addWall(len / 2, wid, len / 4, 0, wallMatFor('brick')); }
    else addWall(len, wid, 0, 0, wallMatFor(barn ? 'planks' : style));
    // podmurówka
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.4, wid + 0.06), M(0x8a8680)); plinth.position.y = 0.2; grp.add(plinth);
    const L = len + 0.7, Wd = wid + 0.7, rh = Math.min(4.2, Wd * roofPitch);
    const shape = new THREE.Shape([new THREE.Vector2(-Wd / 2, 0), new THREE.Vector2(Wd / 2, 0), new THREE.Vector2(0, rh)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false }); roofGeo.translate(0, 0, -L / 2);
    const roof = new THREE.Mesh(roofGeo, M(roofC, { roughness: 0.7 })); roof.position.y = H; roof.rotation.y = Math.PI / 2; roof.castShadow = true;
    grp.add(roof); statics.push(roof);
    // szczyty dachu w kolorze ścian (deski)
    for (const s of [-1, 1]) { const gab = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-wid / 2, 0), new THREE.Vector2(wid / 2, 0), new THREE.Vector2(0, rh * wid / Wd)])), new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.9, side: THREE.DoubleSide })); gab.position.set(s * len / 2, H, 0); gab.rotation.y = Math.PI / 2; grp.add(gab); }
    // strona domu bliższa drodze (lokalne +z albo -z)
    const toWorld = (lx, lz) => [cx + lx * Math.cos(rot) + lz * Math.sin(rot), cy - (-lx * Math.sin(rot) + lz * Math.cos(rot))];
    const front = nearRoad(...toWorld(0, wid / 2 + 1)) < nearRoad(...toWorld(0, -wid / 2 - 1)) ? 1 : -1;
    if (!barn) {
      const nWin = Math.max(2, Math.floor(len / 3.4)), floors = H > 4 ? 2 : 1;
      const frame = style === 'wood' || mixed ? frameBrown : frameWhite;
      for (const side of [-1, 1]) for (let f = 0; f < floors; f++) for (let k = 0; k < nWin; k++) {
        const t = ((k + 0.5) / nWin - 0.5) * len;
        if (f === 0 && side === front && k === Math.floor(nWin / 2)) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.15), rnd() < 0.3 ? winLit : winDark); win.position.set(t, 1.55 + f * 2.5, side * (wid / 2 + 0.03)); if (side < 0) win.rotation.y = Math.PI; grp.add(win);
        const fr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.35), frame); fr.position.set(t, 1.55 + f * 2.5, side * (wid / 2 + 0.025)); if (side < 0) fr.rotation.y = Math.PI; grp.add(fr);
      }
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), doorMat); door.position.set(((Math.floor(nWin / 2) + 0.5) / nWin - 0.5) * len, 1.25, front * (wid / 2 + 0.03)); if (front < 0) door.rotation.y = Math.PI; grp.add(door);
      grp.updateMatrixWorld(true);
      houses.push({ door: grp.localToWorld(door.position.clone()), out: new THREE.Vector3(0, 0, front).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot) });
    } else { const gate = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), M(0x3a2a1c)); gate.position.set(0, 1.6, front * (wid / 2 + 0.03)); if (front < 0) gate.rotation.y = Math.PI; grp.add(gate); }
    // blokada w siatce chodzenia (obrócony prostokąt)
    for (let lx = -len / 2 - 0.2; lx <= len / 2 + 0.2; lx += 0.2) for (let lz = -wid / 2 - 0.2; lz <= wid / 2 + 0.2; lz += 0.2) block.circle(...toWorld(lx, lz), 0.1);
    footprints.push({ cx, cy, len, wid, rot, front, toWorld, autoFence });
    return grp;
  }

  // ciąg komórek gospodarczych: niskie, połączone murowane boksy z drzwiami co kilka metrów i czasem małym okienkiem, dach z papy
  function sheds({ cx, cy, len, wid, rot = 0, doorSide = 1, whiteEnd = false }) {
    const base = g(cx, cy), grp = new THREE.Group(); grp.position.set(cx, base, -cy); grp.rotation.y = rot; scene.add(grp);
    const n = Math.max(2, Math.round(len / 2.6)), seg = len / n;
    for (let i = 0; i < n; i++) {
      const h = 2.3 + rnd(-0.15, 0.2), x = -len / 2 + seg * (i + 0.5);
      // whiteEnd: ostatnia komórka od strony tarasu jak na zdjęciach z tarasu (6.12.2026): biała, jasnobrązowe i ciemne drzwi, okienko
      const white = whiteEnd && i === n - 1, wm = wallMatFor(rnd() < 0.6 ? 'brick' : 'plaster');
      const box = new THREE.Mesh(new THREE.BoxGeometry(seg + 0.01, h, wid), white ? new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xf4f1ea, roughness: 0.95 }) : wm); box.position.set(x, h / 2, 0); box.castShadow = box.receiveShadow = true; grp.add(box); statics.push(box);
      if (white) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(seg + 0.06, 0.08, wid + 0.5), tarMat); roof.position.set(x, h + 0.12, 0); roof.rotation.x = 0.06 * doorSide; grp.add(roof);
        for (const [dx, col] of [[-0.3, 0x9a6a45], [0.65, 0x3b2e26]]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.9), new THREE.MeshStandardMaterial({ map: plankTex, color: col, roughness: 0.85 })); d.position.set(x + dx, 0.95, doorSide * (wid / 2 + 0.02)); if (doorSide < 0) d.rotation.y = Math.PI; grp.add(d); }
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.35), winDark); w.position.set(x - 0.95, 1.6, doorSide * (wid / 2 + 0.02)); if (doorSide < 0) w.rotation.y = Math.PI; grp.add(w);
        rnd(); continue;
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(seg + 0.06, 0.08, wid + 0.5), tarMat); roof.position.set(x, h + 0.12, 0); roof.rotation.x = 0.06 * doorSide; grp.add(roof);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), shedDoor); door.position.set(x - seg * 0.15, 0.95, doorSide * (wid / 2 + 0.02)); if (doorSide < 0) door.rotation.y = Math.PI; grp.add(door);
      if (rnd() < 0.5) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), winDark); w.position.set(x + seg * 0.28, 1.6, doorSide * (wid / 2 + 0.02)); if (doorSide < 0) w.rotation.y = Math.PI; grp.add(w); }
    }
    for (let lx = -len / 2 - 0.2; lx <= len / 2 + 0.2; lx += 0.2) for (let lz = -wid / 2 - 0.2; lz <= wid / 2 + 0.2; lz += 0.2)
      block.circle(cx + lx * Math.cos(rot) + lz * Math.sin(rot), cy - (-lx * Math.sin(rot) + lz * Math.cos(rot)), 0.1);
  }

  // płot z siatki: słupki, siatka (przezroczysta tekstura), opcjonalna furtka w przerwie
  const meshTex = canvasTex(64, 64, (c, w, h) => { c.strokeStyle = 'rgba(180,185,180,0.9)'; c.lineWidth = 2; for (let i = -64; i < 128; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } }, 1, 1);
  const meshMat = new THREE.MeshStandardMaterial({ map: meshTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 });
  const postMat = M(0x5d6066, { metalness: 0.6, roughness: 0.4 });
  function fence(pts, gate = null) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx_, by_] = pts[i], L = Math.hypot(bx_ - ax, by_ - ay), n = Math.max(1, Math.round(L / 2.5));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, x0 = ax + (bx_ - ax) * t0, y0 = ay + (by_ - ay) * t0, x1 = ax + (bx_ - ax) * t1, y1 = ay + (by_ - ay) * t1;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const inGate = gate && Math.hypot(mx - gate[0], my - gate[1]) < 1.3;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), postMat); post.position.set(x0, g(x0, y0) + 0.67, -y0); scene.add(post);
        const seg = Math.hypot(x1 - x0, y1 - y0);
        if (inGate) {   // furtka: rama z prętów, lekko uchylona
          const gt = new THREE.Group(); gt.position.set(x0, g(x0, y0), -y0); gt.rotation.y = Math.atan2(-(y1 - y0), x1 - x0) * -1 + 0.5; scene.add(gt);
          const fr = new THREE.Mesh(new THREE.PlaneGeometry(seg * 0.9, 1.1), meshMat); fr.position.set(seg * 0.45, 0.65, 0); gt.add(fr);
          for (const yy of [0.1, 1.2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(seg * 0.9, 0.04, 0.04), postMat); r.position.set(seg * 0.45, yy, 0); gt.add(r); }
          continue;
        }
        const net = new THREE.Mesh(new THREE.PlaneGeometry(seg, 1.2), meshMat); net.position.set(mx, (g(x0, y0) + g(x1, y1)) / 2 + 0.68, -my);
        net.rotation.y = Math.atan2(y1 - y0, x1 - x0); scene.add(net);
        meshTex.repeat.set(1, 1);
        for (let t = 0; t <= 1; t += 0.1) block.circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.12);
      }
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), postMat); post.position.set(bx_, g(bx_, by_) + 0.67, -by_); scene.add(post);
    }
  }

  // ---- obiekty ze szkicu
  sheds({ cx: 2.1, cy: 24.53, len: 18.9, wid: 3.3, rot: -0.03, doorSide: 1, whiteEnd: true });   // komórki w ciągu (drzwi i okienka od jeziora); Janek 7.12.2026: kończą się w linii szczytu domu (x 11,55)
  sheds({ cx: 43.3, cy: 44.0, len: 19, wid: 3.6, rot: 0.03, doorSide: 1 });                            // komórki przy domu szeregowym (też od jeziora)
  // tył głównego budynku (to mieszkania szeregowe): drzwi, okna w białych ramach, drewniane altanki-zadaszenia nad wejściami, ławki
  // (budynek stoi na podmurówce o LIFT wyżej, Janek 7.12.2026: drzwi i okna podniesione, przed drzwiami podest ze stopniem)
  { const Y = 16.52, units = [[-6.5, -2.0], [-2.0, 2.5], [2.5, 7.0], [7.0, 11.5]];
    const face = (o, x, h) => { o.position.set(x, h, -(Y + 0.02)); o.rotation.y = Math.PI; scene.add(o); return o; };
    const woodM = new THREE.MeshStandardMaterial({ map: plankTex, color: 0xb08a60, roughness: 0.85 });
    const stepM = M(0xa8aaac, { roughness: 0.8 });
    for (const [a, b] of units) {
      const c = (a + b) / 2, dx = c - 1.2, base = g(c, Y + 1), fl = base + LIFT;
      face(new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.05), doorMat), dx, fl + 1.05);
      face(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.15), frameBrown), dx, fl + 1.07).position.z += 0.005;
      for (const wx of [c + 0.6, c + 1.7]) {
        if (wx > b - 0.4) continue;
        face(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), rnd() < 0.4 ? winLit : winDark), wx, fl + 1.6);
        face(new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.26), frameWhite), wx, fl + 1.6).position.z += 0.005;
      }
      // podest i stopień przed drzwiami
      for (const [d0, d1, hh] of LIFT > 0 ? [[0, 0.45, LIFT], [0.45, 0.8, LIFT / 2]] : []) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(1.3, hh + 0.1, d1 - d0), stepM); s.position.set(dx, base + (hh - 0.1) / 2, -(Y + (d0 + d1) / 2)); s.castShadow = s.receiveShadow = true; scene.add(s); statics.push(s);
      }
      // altanka: dwa słupki, belki i daszek z desek nad drzwiami (wyżej o LIFT, słupki dłuższe)
      const grp = new THREE.Group(); grp.position.set(dx, fl, -Y); scene.add(grp);
      for (const px of [-1.0, 1.0]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.35 + LIFT, 0.1), woodM); post.position.set(px, 1.18 - LIFT / 2, -1.3); post.castShadow = true; grp.add(post); statics.push(post); block.circle(dx + px, Y + 1.3, 0.12); }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.6), woodM); roof.position.set(0, 2.45, -0.75); roof.rotation.x = -0.12; roof.castShadow = true; grp.add(roof); statics.push(roof);
      for (const bz of [-0.3, -0.8, -1.3]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.08), woodM); beam.position.set(0, 2.36 - (bz + 0.75) * 0.12, bz); grp.add(beam); }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.38), woodM); bench.position.set(1.8, 0.45 - LIFT, -0.3); grp.add(bench);
      for (const lx of [1.3, 2.3]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.32), woodM); leg.position.set(lx, 0.22 - LIFT, -0.3); grp.add(leg); }
      block.circle(dx + 1.8, Y + 0.3, 0.3);
      houses.push({ door: new THREE.Vector3(dx, base, -(Y + 0.85)), out: new THREE.Vector3(0, 0, -1) });
    } }
  { const len = 13.5, hg = house({ cx: 46.2, cy: 21.2, len, wid: 10, rot: -0.1, H: 5.4, roofC: 0x6a3a2a, mixed: true, autoFence: false });  // dom szeregowy drewniano-murowany
    // Janek 9.12.2026: w szczycie od strony tarasu kwadratowe okno, prawie na środku, trochę na lewo (patrząc z tarasu)
    const gw = (w, h, m, dx) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(-len / 2 - dx, 2.3, -1.1); o.rotation.y = -Math.PI / 2; hg.add(o); };
    gw(1.2, 1.2, frameBrown, 0.025); gw(1.0, 1.0, winLit, 0.03); }
  fence([[34.6, 6.9], [32.9, 17.0], [39.4, 18.3]]); fence([[34.6, 6.9], [53, 8.4]]);                    // ogrodzenie ogródka przed nim
  // Janek 7.12.2026: działka z domem-altaną, ogródek i plac zabaw przesunięte o 3 m w prawo (+x): przejście przy komórkach
  fence([[8.2, 33.0], [-1.2, 46.3]]);                                                                   // płot (siatka) od sadu
  fence([[8.2, 33.0], [24.2, 37.4], [25.6, 38.0], [27.2, 38.8], [36.4, 42.1]], [25.6, 38.0]);           // płot z furtką
  // dom w kształcie altany: sześciokąt, okna dookoła, dach w kształcie ostrosłupa
  { const cx = 13.3, cy = 40.4, R = 4.2, H = 3.0, base = g(cx, cy), grp = new THREE.Group(); grp.position.set(cx, base, -cy); scene.add(grp);
    const wm = wallMatFor('wood'), wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 6, 1), wm); wall.position.y = H / 2; wall.castShadow = wall.receiveShadow = true; grp.add(wall); statics.push(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(R + 0.6, 2.6, 6), M(0x7a3a2a, { roughness: 0.7 })); roof.position.y = H + 1.3; roof.castShadow = true; grp.add(roof); statics.push(roof);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6, rr = R * Math.cos(Math.PI / 6) + 0.03;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(i === 3 ? 1.0 : 2.2, i === 3 ? 2.1 : 1.3), i === 3 ? doorMat : (rnd() < 0.5 ? winLit : winDark));
      w.position.set(Math.sin(a) * rr, i === 3 ? 1.05 : 1.65, Math.cos(a) * rr); w.rotation.y = a; grp.add(w);
      if (i !== 3) { const fr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), frameBrown); fr.position.set(Math.sin(a) * (rr - 0.005), 1.65, Math.cos(a) * (rr - 0.005)); fr.rotation.y = a; grp.add(fr); }
    }
    block.circle(cx, cy, R + 0.2);
    houses.push({ door: new THREE.Vector3(cx + Math.sin(3 / 6 * Math.PI * 2 + Math.PI / 6) * R, base, -(cy + Math.cos(3 / 6 * Math.PI * 2 + Math.PI / 6) * -R)), out: new THREE.Vector3(Math.sin(Math.PI + Math.PI / 6), 0, Math.cos(Math.PI + Math.PI / 6)) });
  }
  // ogródek warzywny: grządki z warzywami, wzdłuż boku od płotu głazy i kamienie
  { const C = [[13.0, 27.3], [9.9, 31.5], [20.3, 35.0], [23.8, 30.6]];
    const cx = C.reduce((s, p) => s + p[0], 0) / 4, cy = C.reduce((s, p) => s + p[1], 0) / 4;
    const rot = Math.atan2(C[2][1] - C[1][1], C[2][0] - C[1][0]), len = Math.hypot(C[2][0] - C[1][0], C[2][1] - C[1][1]), wid = Math.hypot(C[0][0] - C[1][0], C[0][1] - C[1][1]);
    flatW(cx - len / 2, cx + len / 2, cy - wid / 2, cy + wid / 2, 0x4a3524, 0.02, rot);
    const veg = [], vegC = [0x3f7a2a, 0x5a8a30, 0x2f6a2a, 0x7a9a3a];
    for (let r = -wid / 2 + 0.6; r < wid / 2 - 0.4; r += 0.9) for (let t = -len / 2 + 0.5; t < len / 2 - 0.4; t += 0.45)
      veg.push([cx + t * Math.cos(rot) - r * Math.sin(rot), cy + t * Math.sin(rot) + r * Math.cos(rot), vegC[Math.floor(Math.abs(r * 3)) % 4]]);
    const vm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.18, 0), M(0xffffff, { flatShading: true }), veg.length), m4 = new THREE.Matrix4();
    veg.forEach(([x, y, c], i) => { m4.compose(new THREE.Vector3(x, g(x, y) + 0.12, -y), new THREE.Quaternion(), new THREE.Vector3(1, rnd(0.6, 1.2), 1)); vm.setMatrixAt(i, m4); vm.setColorAt(i, new THREE.Color(c)); });
    scene.add(vm);
    const stoneGeo = new THREE.DodecahedronGeometry(1, 0), stoneM = M(0x8a857c, { flatShading: true });
    for (let t = 0; t <= 1; t += 0.11) {
      const x = C[1][0] + (C[2][0] - C[1][0]) * t + rnd(-0.3, 0.3), y = C[1][1] + (C[2][1] - C[1][1]) * t + 0.6, r = rnd(0.3, 0.6);
      const s = new THREE.Mesh(stoneGeo, stoneM); s.scale.set(r, r * 0.7, r * rnd(0.8, 1.2)); s.rotation.set(rnd(0, 1), rnd(0, 6), 0); s.position.set(x, g(x, y) + r * 0.3, -y); s.castShadow = true; scene.add(s); statics.push(s);
      block.circle(x, y, r * 0.8);
    }
  }

  // ---- sad jabłonek w rzędach (za nim pusty trawnik)
  const apples = [];
  for (let x = -38; x <= -8; x += 4.2) for (let y = 26; y <= 56; y += 4.5) {
    const ax = x + rnd(-0.3, 0.3), ay = y + rnd(-0.3, 0.3);
    if (ground(ax, -ay) === null || nearRoad(ax, ay) < 3) continue;
    apples.push({ x: ax, y: ay, s: rnd(0.85, 1.1) });
  }

  // ---- domy dalszej okolicy (ze zdjęcia): drewniane albo otynkowane, z płotem od drogi i zielenią
  for (const [px0, py0, px1, py1, roofC, floors, kind] of HOUSES) {
    let x0 = bx(py0), x1 = bx(py1), y0 = by(px0), y1 = by(px1);
    for (let k = 0; k < 30; k++) {
      let worst = null;
      for (let t = 0; t <= 1; t += 0.1) for (const [px, py] of [[x0 + (x1 - x0) * t, y0], [x0 + (x1 - x0) * t, y1], [x0, y0 + (y1 - y0) * t], [x1, y0 + (y1 - y0) * t]])
        for (const [a, b] of roadPts) { const d = Math.hypot(px - a, py - b); if (d < 3.2 && (!worst || d < worst.d)) worst = { d, nx: (px - a) / (d || 1), ny: (py - b) / (d || 1) }; }
      if (!worst) break;
      const m = 3.3 - worst.d; x0 += worst.nx * m; x1 += worst.nx * m; y0 += worst.ny * m; y1 += worst.ny * m;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (inOld(cx, cy, 2) || inSketch(cx, cy)) continue;
    // mniejsze, wiejskie domy (zdjęcie zawyża obrys o dachy i przybudówki)
    const w = Math.min(12, (x1 - x0) * 0.8), d = Math.min(10, (y1 - y0) * 0.8), along = w >= d;
    house({ cx, cy, len: along ? w : d, wid: along ? d : w, rot: along ? 0 : Math.PI / 2, H: kind === 'barn' ? 4.5 : floors === 2 ? 4.6 : 3.0,
      roofC, style: kind === 'barn' ? 'planks' : rnd() < 0.45 ? 'wood' : 'plaster', barn: kind === 'barn', roofPitch: rnd(0.5, 0.7) });
  }
  // płoty od strony drogi i zieleń przy domach
  const greenery = [];
  for (const f of footprints) {
    const off = f.wid / 2 + 3.2, half = f.len / 2 + 2.5;
    const p0 = f.toWorld(-half, f.front * off), p1 = f.toWorld(half, f.front * off), gate = f.toWorld(0, f.front * off);
    if (f.autoFence && nearRoad(...gate) > 1.6 && ground(gate[0], -gate[1]) !== null) fence([p0, p1], gate);
    for (let i = 0; i < 5; i++) {
      const lx = rnd(-half, half), lz = -f.front * (f.wid / 2 + rnd(1.5, 4)), [x, y] = f.toWorld(lx, lz);
      if (ground(x, -y) !== null && nearRoad(x, y) > 3) greenery.push({ x, y, s: rnd(0.5, 0.9), type: rnd() < 0.6 ? 'd' : 'b' });
    }
    for (let i = 0; i < 3; i++) { const [x, y] = f.toWorld(rnd(-half, half), f.front * (f.wid / 2 + rnd(0.8, 2.2))); if (ground(x, -y) !== null && nearRoad(x, y) > 2.5) greenery.push({ x, y, s: rnd(0.35, 0.6), type: 'b' }); }
  }

  // ---- drzewa (instancje): liściaste, świerki, jabłonie, krzewy; plus ściana lasu na krańcach
  const trees = [];
  for (const [px, py, r, n, type] of TREES)
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), rr = rnd(0, r) * S, x = bx(py) + Math.cos(a) * rr, y = by(px) + Math.sin(a) * rr;
      if (inOld(x, y, 1) || inSketch(x, y)) continue;
      if (nearRoad(x, y) > 3.2) trees.push({ x, y, type, s: rnd(0.8, 1.3) });
    }
  for (const [x, y] of SKETCH_TREES) if (ground(x, -y) !== null && nearRoad(x, y) > 2.6) trees.push({ x, y, type: 'd', s: rnd(0.75, 1.05) });
  for (const t of greenery) if (t.type === 'd') trees.push({ x: t.x, y: t.y, type: 'd', s: t.s + 0.2 });
  for (let x = BOUNDS.x0 + 2; x < BOUNDS.x1; x += rnd(3, 5)) for (const y of [BOUNDS.y1 - 2, BOUNDS.y1 - 6]) { const tx = x + rnd(-1, 1), ty = y + rnd(-1, 1); if (nearRoad(tx, ty) > 4) trees.push({ x: tx, y: ty, type: 's', s: rnd(1.1, 1.6) }); }
  for (let y = 0; y < BOUNDS.y1; y += rnd(3, 5)) for (const x of [BOUNDS.x0 + 2, BOUNDS.x1 - 2]) { const tx = x + rnd(-1, 1); if (nearRoad(tx, y) > 4) trees.push({ x: tx, y, type: 's', s: rnd(1.1, 1.6) }); }
  const inst = (geo, mat, list, f) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m4 = new THREE.Matrix4();
    if (!list.length) im.count = 0;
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
  // jabłonie: niski pień, zaokrąglona korona, czerwone jabłka
  statics.push(inst(new THREE.CylinderGeometry(0.11, 0.16, 1.4, 7), bark, apples, (m, t) => at(m, t, 0.7, 1)));
  statics.push(inst(new THREE.IcosahedronGeometry(1.5, 1), M(0x4a6e2c, { flatShading: true }), apples, (m, t) => { at(m, t, 2.2, 1); m.scale(new THREE.Vector3(1, 0.8, 1)); }));
  { const ap = []; for (const t of apples) for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), e = rnd(-0.4, 0.8); ap.push({ x: t.x + Math.cos(a) * Math.cos(e) * 1.45 * t.s, y: t.y + Math.sin(a) * Math.cos(e) * 1.45 * t.s, h: 2.2 * t.s + Math.sin(e) * 1.15 * t.s, s: 1 }); }
    inst(new THREE.SphereGeometry(0.07, 6, 5), M(0xb0201a, { roughness: 0.5 }), ap, (m, t) => m.compose(new THREE.Vector3(t.x, g(t.x, t.y) + t.h, -t.y), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))); }
  for (const t of apples) block.circle(t.x, t.y, 0.3);
  // krzewy przy domach
  const bushes = greenery.filter(t => t.type === 'b');
  statics.push(inst(new THREE.IcosahedronGeometry(1, 1), leaf2, bushes, (m, t) => m.compose(new THREE.Vector3(t.x, g(t.x, t.y) + 0.5 * t.s, -t.y), new THREE.Quaternion(), new THREE.Vector3(t.s * 1.2, t.s, t.s * 1.2))));
  for (const t of bushes) if (t.s > 0.45) block.circle(t.x, t.y, t.s * 0.9);

  // ---- przyroda: kępy trawy, polne kwiatki, kamienie, leżące pnie, krzaczki
  {
    // drogi sceny (przed domem i pętla dookoła) – tam nic nie rośnie
    const offRoad = (x, y, m) => {
      if (y > 2.2 && y < 5.4 && x > -46 && x < 61) return false;                    // droga przed domem
      if (x > -6.5 && x < 12 && y > 6 && y < 17) return false;                        // dom sceny
      if (x > LAWN.x0 && x < LAWN.x1 && y > LAWN.y0 && y < LAWN.y1) return false;     // pusty trawnik za sadem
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
    // przy szczycie z tarasem, pod oknem parteru: zamiast głazu gęste krzewy z kwiatkami (Janek 7.12.2026)
    const POD_OKNEM = (x, y, m = 0) => x > 11.4 - m && x < 13.8 + m && y > 6.2 - m && y < 10.4 + m;
    for (let i = st.length - 1; i >= 0; i--) if (POD_OKNEM(st[i][0], st[i][1], st[i][2])) st.splice(i, 1);
    {
      const KW = [[11.95, 7.35, .42], [12.0, 8.05, .48], [11.98, 8.8, .46], [12.0, 9.5, .42], [12.45, 7.7, .36], [12.45, 8.45, .4], [12.42, 9.2, .36]];
      const LG = new THREE.IcosahedronGeometry(1, 1), LM = [0x2f5226, 0x3b6230, 0x2a4a22].map(c => M(c, { flatShading: true }));
      const FG = new THREE.IcosahedronGeometry(.03, 0), FM = [0xe05080, 0xf4f0f4, 0xb070e0, 0xf0d040].map(c => M(c, { roughness: .8 }));
      const fl = []; let q = 3;
      const r1 = () => (q = (q * 16807) % 2147483647) / 2147483647;
      KW.forEach(([x, y, r], i) => {
        const b = new THREE.Mesh(LG, LM[i % 3]); b.position.set(x, g(x, y) + r * .7, -y); b.scale.set(r * 1.05, r * .85, r); b.rotation.y = i; b.castShadow = b.receiveShadow = true; scene.add(b); statics.push(b);
        block.circle(x, y, r * .8);
        for (let k = 0; k < 26; k++) { const a = r1() * 6.28, e = r1() * 1.2 - .2, rr = r * (1.0 + .05 * r1()); fl.push([x + Math.cos(a) * Math.cos(e) * rr * 1.05, g(x, y) + r * .7 + Math.sin(e) * rr * .85, y + Math.sin(a) * Math.cos(e) * rr, k % FM.length]); }
      });
      FM.forEach((m, c) => { const pts = fl.filter(f => f[3] === c), im = new THREE.InstancedMesh(FG, m, pts.length), m4 = new THREE.Matrix4();
        pts.forEach(([x, h, y], i) => im.setMatrixAt(i, m4.makeTranslation(x, h, -y))); scene.add(im); });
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
  const spots = [[13.5, 7.5], [-12, 9], [25, 30], [30, 8], [45, 40], [60, 70], [35, 55], [80, 95], [55, 110]];
  for (const [x0, y0] of spots) for (let i = 0; i < 4; i++) {
    const x = x0 + rnd(-1.5, 1.5), y = y0 + rnd(-1.5, 1.5);
    if (free(x, y)) put(rnd() < 0.5 ? bottle(rnd() < 0.7) : tin(rnd() < 0.6), x, y);
  }
  for (const [x, y] of [[-12, 14], [26, 22]]) if (free(x, y)) put(flowerPot(), x, y);   // bez donicy przy studni (Janek 7.12.2026)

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

  // gra sieciowa: u gościa piłki tylko podążają za stanem od hosta (fizykę liczy host)
  let ballsRemote = false;
  const ballState = () => balls.map(b => { const p = b.m.position, q = b.m.quaternion; return [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(x => Math.round(x * 1000) / 1000); });
  function setBalls(l) { l.forEach((e, i) => { const b = balls[i]; if (!b) return; b.tp = new THREE.Vector3(e[0], e[1], e[2]); b.tq = new THREE.Quaternion(e[3], e[4], e[5], e[6]); }); }
  // others: inni gracze [{ p: oczy, v: { x, z } }] (u hosta też kopią piłki)
  function updateBalls(dt, player, playerVel, car, others = []) {
    updateProps(dt, player, playerVel, car);
    if (ballsRemote) {
      for (const b of balls) if (b.tp) {
        if (b.m.position.distanceTo(b.tp) > 3) b.m.position.copy(b.tp); else b.m.position.lerp(b.tp, Math.min(1, dt * 15));
        b.m.quaternion.slerp(b.tq, Math.min(1, dt * 15));
      }
      return;
    }
    const kickers = player ? [{ p: player, v: playerVel }, ...others] : others;
    for (const b of balls) {
      const p = b.m.position, v = b.v;
      // dotyk gracza: kopnięcie
      for (const { p: pl, v: pv } of kickers) {
        const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz);
        if (d < 0.45 && p.y < pl.y - 1.2) {
          const sp = Math.hypot(pv.x, pv.z);
          const nx = dx / (d || 1), nz = dz / (d || 1);
          v.x = nx * Math.max(2, sp * 1.5) + pv.x * 0.6; v.z = nz * Math.max(2, sp * 1.5) + pv.z * 0.6; v.y = Math.max(v.y, 1.5 + sp * 0.3);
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
  return { statics, shootables: shoot, updateBalls, setAudio: v => { sfx = v; }, roadPts, ballState, setBalls, set ballsRemote(b) { ballsRemote = b; } };
}
