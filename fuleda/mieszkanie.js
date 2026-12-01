// Dwa mieszkania w głównym budynku (układ według szkicu i zdjęć Janka oraz geometrii sceny z Blendera).
// Lewe drzwi we wnęce: przedsionek ze sceny (ok. 1,6 m), drugie drzwi w jego lewej ścianie i od razu jasne drewniane schody
// na poddasze: pokój z kominem, aneks kuchenny, łazienka, sypialnia, przybudówka (lukarna) z oknem na drogę, taras.
// Prawe drzwi (otwarte, jak na nagraniu): przedpokój ze sceny i mieszkanie na parterze: salon, kuchnia, sypialnia.
// Układ współrzędnych jak w Blenderze: x wzdłuż domu (ściana z tarasem x ≈ 11,55), y od drogi (ściana frontowa y ≈ 6,5) w głąb.
// Siatka chodzenia ma dwa poziomy: dolny (teren, wnęka, parter, schody) i górny (poddasze, taras), patrz app.js.
import * as THREE from 'three';

const F = 3.30, FG = 1.20, CG = F - 0.12;          // podłoga poddasza, podłoga parteru (wnęka, przedsionek), sufit parteru
const X0 = 3.97, X1 = 11.53, Y0 = 6.57, Y1 = 16.33;
const DORMER = [7.64, 11.53];                    // przybudówka (lukarna sceny ma bok na x 7,60): płaski, wyższy sufit
const DY = 6.88;                                 // jej ściana frontowa (od środka)
const DTOP = 5.7;                                // sufit w przybudówce
const SW = 5.30;                                 // ściana między przedsionkiem/sypialnią parteru a klatką schodową
const ST = [10.5, 12.75, 13.3];                  // schody: pierwszy stopień, koniec biegu, koniec spocznika na górze
const BATH = 13.3;                               // ściana frontowa łazienki na poddaszu
const GX1 = 11.1, GY0 = 6.9, GY1 = 16.1;         // wewnętrzne lica ścian zewnętrznych parteru (szczyt, front, tył)
export const SPLIT = F - 0.6;                    // stopy wyżej niż to = poziom poddasza

const inStair = (x, y) => x > X0 - 0.05 && x < SW && y > 9.3 && y < ST[2];
// wysokość sufitu (białe skosy poddasza) w danym miejscu
export function ceilAt(x, y) {
  let c = Math.min(5.85, 3.68 + (y - 6.5) * 0.89, 3.88 + (16.2 - y) * 0.89);   // kilka cm pod połacią dachu
  if (x > DORMER[0] && x < DORMER[1] + 0.05 && y >= DY && y < 10) c = Math.max(c, DTOP);
  return c;
}
const inside = (x, y) => x > X0 - 0.05 && x < X1 + 0.05 && y > 6.45 && y < Y1 + 0.05;

// ---- przygotowanie geometrii sceny (wywoływane raz, przed buildMieszkanie)
let sceneLeaf = null;                            // skrzydło lewych drzwi wejściowych wycięte ze sceny
const sceneMat = {};
const triLoop = (m, fn) => {                     // fn(cx, ch, cy) → true = usuń trójkąt
  const g = m.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const x = (P[a] + P[b] + P[c]) / 3, h = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, y = -(P[a + 2] + P[b + 2] + P[c + 2]) / 3;
    if (!fn(x, h, y, t)) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  const n = I.length - keep.length;
  if (n) { g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere(); }
  return n;
};
// Wycina z geometrii sceny wszystko, co leży wewnątrz mieszkań (np. poziome zamknięcie ścian z bali na wysokości 3,8 m),
// przycina ścianki przedsionka i przedpokoju ze sceny do sufitu parteru, wyjmuje skrzydło lewych drzwi (będzie się obracać)
// i usuwa ściany, w których są nowe drzwi (budowane od nowa z otworami). Ściany zewnętrzne, okna i dach zostają.
export function carveScene(meshes) {
  let removed = 0;
  for (const m of meshes) sceneMat[m.name] ||= m.material;
  const upper = (x, h, y) => {
    const yMin = x > DORMER[0] - 0.09 ? DY + 0.12 : 6.65;            // ściana i okna lukarny zostają
    return x > 4.05 && x < 11.45 && y > yMin && y < 16.25 && h > F + 0.02 && h < ceilAt(x, y) - 0.03;
  };
  const ground = (x, h, y) => h > FG + 0.02 && h < F + 0.03 && (
    (x > X0 && x < SW - 0.02 && y > 9.32 && y < 16.05) ||               // klatka schodowa i sypialnia parteru
    (x > SW + 0.02 && x < 6.42 && y > 11.03 && y < 16.05) ||
    (x > 6.55 && x < GX1 - 0.05 && y > 12.25 && y < GY1 - 0.05) ||       // salon
    (x > 8.65 && x < GX1 - 0.05 && y > GY0 + 0.05 && y < 12.15) ||       // kuchnia
    (x > 7.65 && x < 8.6 && y > GY0 + 0.05 && y < 9.15));
  for (const m of meshes) {
    if (/^M_(roof|roofred|ivy)$/.test(m.name)) continue;                // dach i bluszcz na elewacji zostają
    removed += triLoop(m, (x, h, y) => upper(x, h, y) || ground(x, h, y));
  }
  for (const m of meshes) {
    // ścianki przedsionka i przedpokoju sięgały 3,6 m (przez podłogę poddasza): obcięcie do sufitu parteru
    if (/^M_(logs|hallwall|paneling)$/.test(m.name)) {
      const P = m.geometry.attributes.position.array; let ch = 0;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], h = P[i + 1], y = -P[i + 2];
        if (x > 5.2 && x < 8.7 && y > 9.15 && y < 12.25 && h > 3.35 && h < 3.65) { P[i + 1] = CG; ch++; }
      }
      if (ch) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingSphere(); }
    }
    // lewa ściana przedsionka (będą w niej drugie drzwi) i tylna ściana przedpokoju (drzwi do salonu, zamiast płyciny)
    if (m.name === 'M_logs') removed += triLoop(m, (x, h, y) => (Math.abs(x - SW) < 0.02 && y > 9.19 && y < 10.97 && h > 1.19) || (Math.abs(y - 12.15) < 0.02 && x > 6.45 && x < 8.6 && h > 1.19));
    if (m.name === 'M_hallwall') removed += triLoop(m, (x, h, y) => (Math.abs(y - 12.15) < 0.02 || Math.abs(y - 12.2) < 0.02) && x > 6.4 && x < 8.65);
    if (m.name === 'M_paneling') removed += triLoop(m, (x, h, y) => x > 7.15 && x < 8.05 && y > 12.05 && y < 12.2);
  }
  // skrzydło lewych drzwi (brązowe z łukiem, na nagraniu lekko uchylone): osobna siatka obracana na zawiasie
  const door = meshes.find(m => m.name === 'M_door_brown');
  if (door) {
    const g = door.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, take = [];
    triLoop(door, (x, h, y, t) => { if (x > 5.3 && x < 6.22 && y > 8.9 && y < 9.225 && h > 1.19 && h < 3.18) { take.push(g.index.array[t], g.index.array[t + 1], g.index.array[t + 2]); return true; } return false; });
    if (take.length) {
      let maxY = -1e9; for (const i of take) maxY = Math.max(maxY, -P[i * 3 + 2]);
      let hx = 0, hy = 0, n = 0; for (const i of take) if (-P[i * 3 + 2] > maxY - 0.03) { hx += P[i * 3]; hy += -P[i * 3 + 2]; n++; }
      hx /= n; hy /= n;
      let far = 0, phi0 = 0; for (const i of take) { const dx = P[i * 3] - hx, dy = -P[i * 3 + 2] - hy, d = Math.hypot(dx, dy); if (d > far) { far = d; phi0 = Math.atan2(dy, dx); } }
      const pos = [], nor = [], uv = [];
      for (const i of take) { pos.push(P[i * 3] - hx, P[i * 3 + 1], P[i * 3 + 2] + hy); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(lg, door.material); mesh.castShadow = true;
      sceneLeaf = { mesh, hinge: [hx, hy], phi0, width: far };
    }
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
  const FLOOR2 = new THREE.MeshStandardMaterial({ map: planks, color: 0xb08c6a, roughness: 0.6 });     // ciemniejsze panele na parterze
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
  const LOGS = sceneMat.M_logs ?? CAB, HALLWALL = sceneMat.M_hallwall ?? WHITE;

  // prostopadłościan: x0..x1, wysokość h0..h1, y0..y1 (Blender)
  const box = (x0, x1, h0, h1, y0, y1, m, solid = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), m);
    o.position.copy(P((x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2)); o.castShadow = o.receiveShadow = true; grp.add(o);
    if (solid) statics.push(o);
    return o;
  };
  const cyl = (x, y, h0, h1, r, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h1 - h0, 12), m); o.position.copy(P(x, (h0 + h1) / 2, y)); grp.add(o); return o; };

  // ---- ściany: pas od a do b (stałe x albo stałe y), od dołu do góry (domyślnie skos poddasza), z otworami [od, do, h0, h1]
  function wall(axis, k, a, b, bottom, holes = [], m = WHITE, topFn = null) {
    const pos = [], uv = [], step = 0.2;
    const quad = (t0, t1, h0a, h0b, h1a, h1b) => {
      const p = (t, h) => axis === 'x' ? [k, h, -t] : [t, h, -k];
      if (h1a - h0a < 0.005 && h1b - h0b < 0.005) return;
      pos.push(...p(t0, h0a), ...p(t1, h0b), ...p(t1, h1b), ...p(t0, h0a), ...p(t1, h1b), ...p(t0, h1a));
      uv.push(t0, h0a, t1, h0b, t1, h1b, t0, h0a, t1, h1b, t0, h1a);
    };
    const top = pt => (topFn ? topFn(pt) : (axis === 'x' ? ceilAt(k, pt) : ceilAt(pt, k))) + 0.005;
    const cuts = [a, b]; for (const [u0, u1] of holes) cuts.push(u0, u1);
    for (let t = a; t < b; t += step) cuts.push(t);
    const ts = [...new Set(cuts.filter(t => t >= a && t <= b).map(t => +t.toFixed(4)))].sort((p, q) => p - q);
    for (let i = 0; i < ts.length - 1; i++) {
      const t = ts[i], t1 = ts[i + 1], tm = (t + t1) / 2;
      if (t1 - t < 1e-4) continue;
      const bot = typeof bottom === 'function' ? bottom(tm) : bottom;
      const hole = holes.find(([u0, u1]) => tm > u0 && tm < u1);
      if (!hole) { quad(t, t1, bot, bot, top(t), top(t1)); continue; }
      const [, , h0, h1] = hole;
      if (h0 > bot) quad(t, t1, bot, bot, Math.min(h0, top(t)), Math.min(h0, top(t1)));
      if (h1 < top(t)) quad(t, t1, h1, h1, top(t), top(t1));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; grp.add(o); statics.push(o); return o;
  }
  const toF = () => F, toCG = () => CG;
  // ---- poddasze: zewnętrzne ściany od środka (białe), z oknami i drzwiami na taras
  wall('x', X0, 9.3, Y1, FG);                                                                          // od sąsiadów (klatka schodowa od parteru)
  wall('y', 9.3, X0, SW, FG);                                                                          // czoło klatki schodowej
  wall('x', SW, Y0, ST[1], F);                                                                         // klatka schodowa / aneks kuchenny
  wall('y', Y0, SW, DORMER[0], F);                                                                     // frontowa pod skosem
  wall('y', DY, DORMER[0], X1, F, [[8.72, 10.88, 4.46, 5.46]], WHITE, () => DTOP);                     // ściana przybudówki z oknem
  wall('x', X1, Y0, Y1, F, [[10.3, 11.3, F - 0.1, F + 2.15], [12.1, 13.0, F + 0.9, F + 2.0]]);        // od tarasu: drzwi i okno kwadratowe
  wall('y', Y1, X0, X1, F);                                                                           // tylna (skos)
  // przybudówka: boczna ścianka pod płaskim sufitem (od środka, kilka cm od boku lukarny sceny)
  wall('x', DORMER[0], DY, 10, y => ceilAt(DORMER[0] - 0.01, y), [], WHITE, y => ceilAt(DORMER[0] + 0.01, y));
  // łazienka (drzwi przesuwne) i sypialnia (drzwi przesuwne z jasnego drewna)
  wall('y', BATH, X0, 6.85, F, [[5.5, 6.5, F - 0.1, F + 2.05]]);
  wall('x', 6.85, 13.07, Y1, F);
  wall('y', 13.07, 6.85, X1, F, [[8.26, 9.55, F - 0.1, F + 2.05]]);
  // ---- parter: przedsionek, klatka schodowa, mieszkanie za prawymi drzwiami
  wall('x', SW, 9.3, 10.95, FG, [[9.45, 10.3, FG - 0.1, FG + 2.05]], LOGS, toF);                      // lewa ściana przedsionka z drugimi drzwiami
  wall('x', SW, 10.95, ST[2], FG, [], WHITE, toF);                                                    // klatka / sypialnia parteru
  wall('y', ST[2], X0, SW, FG, [], WHITE, toF);
  wall('y', 12.15, 6.5, 8.55, FG, [[7.2, 8.0, FG - 0.1, FG + 2.05]], HALLWALL, toCG);                // przedpokój: tylna ściana z drzwiami do salonu
  wall('y', 12.2, 6.45, 8.65, FG, [[7.2, 8.0, FG - 0.1, FG + 2.05]], WHITE, toCG);
  wall('x', 6.475, 12.2, GY1, FG, [[14.5, 15.25, FG - 0.1, FG + 2.05]], WHITE, toCG);                 // salon / sypialnia
  wall('y', GY0, 7.65, GX1, FG, [[8.95, 10.75, 1.55, 2.85]], WHITE, toCG);                            // front kuchni z oknem
  wall('x', 7.65, GY0, 9.15, FG, [], WHITE, toCG);                                                     // kuchnia / wnęka
  wall('y', 9.15, 7.65, 8.65, FG, [], WHITE, toCG);                                                    // kuchnia / przedpokój
  wall('x', 8.65, 9.15, 12.2, FG, [], WHITE, toCG);
  wall('y', 12.2, 8.65, GX1, FG, [[9.45, 10.3, FG - 0.1, FG + 2.15]], WHITE, toCG);                   // kuchnia / salon (przejście)
  wall('x', GX1, GY0, GY1, FG, [[7.9, 9.0, 1.2, 2.4]], WHITE, toCG);                                   // szczyt z oknem
  wall('y', GY1, X0, GX1, FG, [], WHITE, toCG);                                                        // tył

  // ---- sufit poddasza: siatka wysokości (skosy, płaski środek, przybudówka); linie siatki dokładnie na krawędziach lukarny
  {
    const axis = (a, b, extra) => { const v = new Set(extra.map(e => +e.toFixed(4))); for (let i = 0; i <= 80; i++) v.add(+(a + (b - a) * i / 80).toFixed(4)); return [...v].filter(t => t >= a && t <= b).sort((p, q) => p - q); };
    const xs = axis(X0, X1, [DORMER[0], DORMER[0] + 0.002]), ys = axis(Y0, Y1, [DY - 0.002, DY, 10 - 0.002, 10]);
    const nx = xs.length, pos = [], idx = [];
    for (const y of ys) for (const x of xs) pos.push(x, ceilAt(x, y), -y);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, WHITE));
  }
  // ciemne belki: krokwie wzdłuż skosów i belka pod sufitem
  const beam = (a, b, w = 0.09, h = 0.12, m = BEAM) => {
    const len = a.distanceTo(b), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), m);
    o.position.copy(a).add(b).multiplyScalar(0.5); o.lookAt(b); grp.add(o); return o;
  };
  const yFlatRoad = 6.5 + (5.85 - 3.68) / 0.89, yFlatBack = 16.2 - (5.85 - 3.88) / 0.89;
  for (let x = 5.55; x < X1; x += 0.95) {
    if (!(x > DORMER[0] - 0.1 && x < DORMER[1] + 0.1)) beam(P(x, ceilAt(x, 6.7) - 0.07, 6.7), P(x, 5.78, yFlatRoad));
    beam(P(x, 5.78, yFlatBack), P(x, ceilAt(x, 16.25) - 0.07, 16.25));
  }
  beam(P(X0, 5.78, yFlatRoad + 0.05), P(X1, 5.78, yFlatRoad + 0.05), 0.14, 0.16);
  beam(P(X0, 5.78, yFlatBack - 0.05), P(X1, 5.78, yFlatBack - 0.05), 0.14, 0.16);

  // ---- podłogi (płaszczyzny w górę) i sufity parteru (płaszczyzny w dół)
  const plane = (x0, x1, y0, y1, h, m, rep = 1, down = false) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.6 * rep, uv.getY(i) * (y1 - y0) / 1.6 * rep);
    const o = new THREE.Mesh(g, m); o.position.copy(P((x0 + x1) / 2, h, (y0 + y1) / 2)); o.receiveShadow = true; grp.add(o); if (!down) statics.push(o);
    return o;
  };
  plane(SW, X1, Y0, BATH, F, FLOOR); plane(6.85, X1, BATH, Y1, F, FLOOR); plane(X0, 6.85, BATH, Y1, F + 0.002, TILE, 2);
  plane(7.65, GX1, GY0, 9.15, FG + 0.002, TILE, 2); plane(8.65, GX1, 9.15, 12.2, FG + 0.002, TILE, 2);                 // kuchnia
  plane(6.475, GX1, 12.2, GY1, FG + 0.002, FLOOR2); plane(X0, 6.475, ST[2], GY1, FG + 0.002, FLOOR2); plane(SW, 6.45, 10.97, ST[2], FG + 0.002, FLOOR2);
  plane(SW, GX1, 9.3, GY1, CG, WHITE, 1, true); plane(7.65, GX1, GY0, 9.3, CG, WHITE, 1, true); plane(X0, SW, ST[2], GY1, CG, WHITE, 1, true);

  // ---- schody: jasne drewno, spocznik za drugimi drzwiami, 12 stopni wzdłuż ściany sąsiadów, poręcz, lampka na ścianie
  { const n = 12, d = (ST[1] - ST[0]) / n, hs = (F - FG) / n, xa = X0 + 0.02, xb = SW - 0.03;
    plane(xa, xb, 9.32, ST[0], FG + 0.003, LIGHTWOOD);
    for (let i = 0; i < n; i++) box(xa, xb, FG, FG + hs * (i + 1), ST[0] + d * i, ST[0] + d * (i + 1), LIGHTWOOD);
    box(xa, xb, FG, F, ST[1], ST[2] - 0.02, LIGHTWOOD);                                                    // spocznik na górze
    beam(P(X0 + 0.06, FG + 0.95, ST[0] - 0.1), P(X0 + 0.06, F + 0.95, ST[1] + 0.1), 0.05, 0.05, LIGHTWOOD); // poręcz
    for (const [y0, y1] of [[9.45, 10.3]]) {                                                               // ościeżnica drugich drzwi
      for (const yy of [y0, y1]) box(SW - 0.06, SW + 0.06, FG, FG + 2.1, yy - 0.03, yy + 0.03, LIGHTWOOD, false);
      box(SW - 0.06, SW + 0.06, FG + 2.05, FG + 2.12, y0 - 0.03, y1 + 0.03, LIGHTWOOD, false);
    }
    for (const [x0, x1] of [[7.2, 8.0]]) {                                                                  // ościeżnica drzwi do salonu
      for (const xx of [x0, x1]) box(xx - 0.03, xx + 0.03, FG, FG + 2.1, 12.12, 12.23, LIGHTWOOD, false);
      box(x0 - 0.03, x1 + 0.03, FG + 2.05, FG + 2.12, 12.12, 12.23, LIGHTWOOD, false);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd060, emissiveIntensity: 1.6 }));
    lamp.position.copy(P(X0 + 0.08, FG + 2.4, 11.0)); grp.add(lamp);
  }
  const lights = [];
  const light = (x, h, y, c, i, d, decay = 1.4) => { const l = new THREE.PointLight(c, i, d, decay); l.position.copy(P(x, h, y)); scene.add(l); lights.push(l); return l; };
  light(4.6, FG + 2.3, 11.0, 0xffd9a0, 2.2, 6);                                                        // klatka schodowa
  light(8.6, 5.4, 11.3, 0xfff0d8, 3.2, 12, 1.2);                                                        // pokój na poddaszu
  cyl(8.6, 11.3, 5.45, 5.85, 0.006, BLACK); { const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5e6c8, emissive: 0xffd8a0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); shade.position.copy(P(8.6, 5.38, 11.3)); grp.add(shade); }
  light(8.8, CG - 0.3, 13.6, 0xffe2b8, 2.4, 7);                                                         // parter: salon i kuchnia
  { const shade = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd8a0, emissiveIntensity: 0.9 })); shade.position.copy(P(8.8, CG - 0.18, 13.6)); grp.add(shade); }
  { const shade = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), shadeMat()); shade.position.copy(P(9.9, CG - 0.16, 9.6)); grp.add(shade); }
  function shadeMat() { return new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd8a0, emissiveIntensity: 0.9 }); }

  // ---- okno na drogę w przybudówce: białe PCV, potrójne, drewniany parapet-blat, nad nim boazeria, beżowe zasłony
  { const y = DY + 0.02, h0 = 4.46, h1 = 5.46, xa = 8.72, xb = 10.88;
    box(xa - 0.1, xb + 0.1, h0 - 0.04, h0, DY, DY + 0.42, CAB);                                        // parapet-blat
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, h1 - h0), GLASS); gl.position.copy(P((xa + xb) / 2, (h0 + h1) / 2, y + 0.01)); grp.add(gl);
    for (let k = 0; k <= 3; k++) { const x = xa + (xb - xa) * k / 3; box(x - 0.04, x + 0.04, h0, h1, y, y + 0.07, PVC, false); }
    for (const h of [h0, h1]) box(xa, xb, h - 0.04, h + 0.04, y, y + 0.07, PVC, false);
    const bz = new THREE.Mesh(new THREE.PlaneGeometry(DORMER[1] - DORMER[0], DTOP - 0.02 - h1 - 0.04), BOAZ); bz.position.copy(P((DORMER[0] + DORMER[1]) / 2, (h1 + 0.04 + DTOP - 0.02) / 2, y + 0.005)); grp.add(bz);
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

  // ---- poddasze: aneks kuchenny (pod skosem od drogi), kredens przeszklony, słupek, stół z krzesłami, filar komina
  const KX = SW + 0.01;
  box(KX, KX + 0.6, F, F + 0.9, 7.15, 8.3, CAB); box(KX, KX + 0.62, F + 0.9, F + 0.94, 7.15, 8.3, M(0xe8dcc0));          // blat
  { const sink = box(KX + 0.09, KX + 0.49, F + 0.85, F + 0.95, 7.45, 7.95, M(0xc8ccd0, { metalness: 0.7, roughness: 0.3 })); sink.position.y -= 0.03; }
  box(KX, KX + 0.61, F + 0.05, F + 0.85, 7.95, 8.28, M(0xf2f2f2));                                                     // niska lodówka
  for (const y of [7.35, 7.65]) cyl(KX + 0.34, y, F + 0.94, F + 0.95, 0.09, BLACK);                                    // płyta grzejna
  box(KX, KX + 0.44, F, F + 1.9, 8.36, 10.5, CAB);                                                                     // kredens
  for (const y of [8.4, 9.45]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x9fb8c0, transparent: true, opacity: 0.35, roughness: 0.05 })); gl.position.copy(P(KX + 0.445, F + 1.4, y + 0.53)); gl.rotation.y = Math.PI / 2; grp.add(gl); }
  box(KX, KX + 0.45, F, F + 2.0, 10.55, 11.25, LIGHTWOOD);                                                            // szafa na ubrania
  box(KX, KX + 0.45, F, F + 0.9, 11.3, 11.95, CAB);                                                                   // szafka na buty
  box(6.2, 6.34, F, ceilAt(6.27, 8.6), 8.53, 8.67, BEAM);                                                              // drewniany słupek nośny
  box(7.74, 8.67, F + 0.72, F + 0.76, 6.96, 8.25, CAB);                                                                // stół
  for (const [x, y] of [[7.8, 7.02], [8.6, 7.02], [7.8, 8.19], [8.6, 8.19]]) box(x - 0.03, x + 0.03, F, F + 0.72, y - 0.03, y + 0.03, CAB, false);
  for (const [x, y] of [[7.4, 7.3], [7.4, 7.9], [9.0, 7.3], [9.0, 7.9]]) { box(x - 0.21, x + 0.21, F + 0.44, F + 0.48, y - 0.21, y + 0.21, CAB, false); for (const dx of [-0.17, 0.17]) for (const dy of [-0.17, 0.17]) box(x + dx - 0.02, x + dx + 0.02, F, F + 0.44, y + dy - 0.02, y + dy + 0.02, CAB, false); box(x + (x < 8 ? -0.2 : 0.18) - 0.02, x + (x < 8 ? -0.18 : 0.2), F + 0.48, F + 0.95, y - 0.2, y + 0.2, CAB, false); }
  box(7.14, 8.84, F, ceilAt(8, 9.8), 9.37, 10.26, WHITE);                                                             // filar komina
  // część dzienna: kanapa narożna (rdzawa tkanina, drewniana podstawa), półki pod skosem, telewizor, stolik, kanapa morska
  box(10.75, 11.5, F, F + 0.1, 7.0, 9.1, LIGHTWOOD); box(10.75, 11.5, F + 0.1, F + 0.45, 7.0, 9.1, SOFA); box(11.3, 11.5, F + 0.45, F + 0.85, 7.0, 9.1, SOFA);
  box(9.95, 10.75, F, F + 0.1, 8.42, 9.1, LIGHTWOOD); box(9.95, 10.75, F + 0.1, F + 0.45, 8.42, 9.1, SOFA); box(9.95, 10.75, F + 0.45, F + 0.8, 8.95, 9.1, SOFA);
  box(11.28, 11.52, F + 1.02, F + 1.05, 7.4, 9.0, LIGHTWOOD, false);                                                 // półka
  box(11.33, 11.5, F + 1.05, F + 1.17, 7.5, 7.75, M(0x303030)); box(11.33, 11.48, F + 1.05, F + 1.28, 7.9, 8.4, M(0x7a2e2e)); box(11.33, 11.48, F + 1.05, F + 1.25, 8.45, 8.8, M(0x2e4e7a));
  { const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0e2c0, emissive: 0xffc870, emissiveIntensity: 0.8, side: THREE.DoubleSide })); lamp.position.copy(P(11.4, F + 1.2, 7.3)); grp.add(lamp); }
  box(9.6, 10.5, F, F + 0.45, 7.05, 7.45, CAB);                                                                       // szafka RTV
  box(9.65, 10.45, F + 0.47, F + 0.98, 7.2, 7.26, BLACK); box(9.95, 10.15, F + 0.45, F + 0.47, 7.15, 7.35, BLACK);    // telewizor
  box(9.95, 10.6, F + 0.4, F + 0.44, 9.4, 10.05, M(0xd8c8a8)); for (const [x, y] of [[10.0, 9.45], [10.55, 9.45], [10.0, 10.0], [10.55, 10.0]]) cyl(x, y, F, F + 0.4, 0.02, BLACK);
  box(9.85, 11.35, F, F + 0.42, 12.12, 12.95, SEA); box(9.85, 11.35, F + 0.42, F + 0.85, 12.8, 12.97, SEA); for (const x of [9.85, 11.25]) box(x, x + 0.1, F, F + 0.6, 12.12, 12.95, SEA);
  box(6.97, 7.97, F, F + 2.0, 12.4, 13.0, LIGHTWOOD);                                                                // wąska wysoka szafa
  // łazienka: prysznic z zasłonką, umywalka z lustrem, sedes; drzwi przesuwne
  box(X0 + 0.01, 5.0, F, F + 0.08, BATH + 0.07, 14.4, M(0xf4f4f4));
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.95), new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); c.position.copy(P(4.48, F + 1.05, 14.4)); grp.add(c);
    cyl(4.25, 13.6, F + 1.7, F + 2.0, 0.015, M(0xc8ccd0, { metalness: 0.8 })); }
  box(6.4, 6.84, F, F + 0.82, 14.0, 14.7, M(0xf4f4f4)); { const b = cyl(6.62, 14.35, F + 0.82, F + 0.86, 0.2, M(0xe8eef2)); b.scale.x = 0.7; }
  { const mi = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshStandardMaterial({ color: 0xcfe0ea, metalness: 0.9, roughness: 0.05 })); mi.position.copy(P(6.83, F + 1.35, 14.35)); mi.rotation.y = Math.PI / 2; grp.add(mi); }
  box(6.6, 6.84, F + 0.35, F + 0.8, 14.95, 15.45, M(0xf4f4f4)); { const t = cyl(6.45, 15.2, F, F + 0.42, 0.2, M(0xf4f4f4)); t.scale.z = 1.4; }
  // sypialnia: dwa łóżka, stolik na kółkach, szafa z półkami pod skosem; drzwi przesuwne
  for (const [x0, x1, y0, y1] of [[7.05, 7.95, 13.5, 15.7], [8.6, 10.5, 15.2, 16.25]]) { box(x0, x1, F, F + 0.3, y0, y1, LIGHTWOOD); box(x0 + 0.03, x1 - 0.03, F + 0.3, F + 0.48, y0 + 0.03, y1 - 0.03, M(0xe8e4da)); }
  box(9.2, 10.2, F + 0.08, F + 0.6, 13.3, 13.9, LIGHTWOOD); for (const [x, y] of [[9.25, 13.35], [10.15, 13.35], [9.25, 13.85], [10.15, 13.85]]) cyl(x, y, F, F + 0.08, 0.035, BLACK);
  for (let y = 13.45; y < 16.25; y += 0.5) box(10.8, 11.5, F, Math.min(F + 1.9, ceilAt(11, y + 0.5) - 0.05), y, Math.min(16.25, y + 0.5), CAB);

  // ---- parter (mieszkanie za prawymi drzwiami): kuchnia, salon, sypialnia
  const G = FG;
  // kuchnia: blat wzdłuż szczytu ze zlewem i kuchenką, lodówka, stół z krzesłami
  box(10.48, 11.08, G, G + 0.9, 9.95, 11.95, CAB); box(10.46, 11.08, G + 0.9, G + 0.94, 9.95, 11.95, M(0xe8dcc0));
  { const s = box(10.6, 11.0, G + 0.86, G + 0.96, 10.2, 10.7, M(0xc8ccd0, { metalness: 0.7, roughness: 0.3 })); s.position.y -= 0.03; }
  box(10.5, 11.06, G + 0.94, G + 0.96, 11.2, 11.8, BLACK);
  box(10.45, 11.08, G, G + 1.85, 9.35, 9.92, M(0xf2f2f2));                                                       // lodówka
  box(10.5, 11.08, G + 1.35, G + 1.95, 10.0, 11.95, CAB, false);                                                // szafki wiszące
  box(8.9, 9.9, G + 0.72, G + 0.76, 7.7, 8.5, LIGHTWOOD);
  for (const [x, y] of [[8.95, 7.75], [9.85, 7.75], [8.95, 8.45], [9.85, 8.45]]) box(x - 0.03, x + 0.03, G, G + 0.72, y - 0.03, y + 0.03, LIGHTWOOD, false);
  for (const [x, y] of [[9.4, 7.35], [9.4, 8.85]]) { box(x - 0.2, x + 0.2, G + 0.44, G + 0.48, y - 0.2, y + 0.2, CAB, false); for (const dx of [-0.16, 0.16]) for (const dy of [-0.16, 0.16]) box(x + dx - 0.02, x + dx + 0.02, G, G + 0.44, y + dy - 0.02, y + dy + 0.02, CAB, false); }
  box(7.7, 8.5, G, G + 0.85, GY0 + 0.02, 7.5, CAB);                                                             // kredens przy wnęce
  // salon: kanapa pod tylną ścianą, ława, telewizor na szafce, fotel, regał z książkami, dywan, lampa stojąca
  box(7.6, 9.9, G, G + 0.42, 15.4, GY1 - 0.02, SOFA); box(7.6, 9.9, G + 0.42, G + 0.85, 15.85, GY1 - 0.02, SOFA);
  for (const x of [7.6, 9.75]) box(x, x + 0.15, G, G + 0.62, 15.4, GY1 - 0.02, SOFA);
  box(8.2, 9.3, G + 0.4, G + 0.45, 13.9, 14.5, CAB); for (const [x, y] of [[8.25, 13.95], [9.25, 13.95], [8.25, 14.45], [9.25, 14.45]]) cyl(x, y, G, G + 0.4, 0.025, CAB);
  box(8.2, 9.3, G, G + 0.5, 12.25, 12.65, CAB); box(8.3, 9.2, G + 0.52, G + 1.05, 12.4, 12.46, BLACK);
  box(10.3, 10.95, G, G + 0.42, 13.6, 14.3, SEA); box(10.75, 10.95, G + 0.42, G + 0.9, 13.6, 14.3, SEA);
  box(10.7, 11.08, G, G + 1.9, 14.6, 16.0, CAB);
  for (let k = 0; k < 4; k++) box(10.68, 10.72, G + 0.35 + k * 0.42, G + 0.6 + k * 0.42, 14.7, 15.9, M([0x7a2e2e, 0x2e4e7a, 0x4a6a3a, 0xc8a050][k]), false);
  { const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6).rotateX(-Math.PI / 2), M(0x8a3a30, { roughness: 1 })); rug.position.copy(P(8.75, G + 0.006, 14.3)); grp.add(rug); }
  cyl(7.0, 15.7, G, G + 1.5, 0.015, BLACK); { const l = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.22, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0e2c0, emissive: 0xffc870, emissiveIntensity: 0.7, side: THREE.DoubleSide })); l.position.copy(P(7.0, G + 1.55, 15.7)); grp.add(l); }
  // sypialnia: podwójne łóżko pod tylną ścianą, szafka nocna, szafa we wnęce przy przedsionku
  box(X0 + 0.03, 5.65, G, G + 0.35, 14.2, GY1 - 0.02, LIGHTWOOD); box(X0 + 0.06, 5.62, G + 0.35, G + 0.55, 14.25, GY1 - 0.05, M(0xe8e4da));
  box(X0 + 0.03, 5.65, G, G + 0.95, GY1 - 0.1, GY1 - 0.02, LIGHTWOOD);
  box(5.7, 6.1, G, G + 0.5, 15.6, GY1 - 0.02, CAB);
  box(SW + 0.05, 6.42, G, G + 2.0, 11.0, 11.6, CAB);

  // ---- siatka chodzenia: dolny poziom (0) i górny (1). Komórki 0,25 m, krawędzie na wielokrotnościach 0,25.
  const C = 0.25;
  const fill = (lvl, x0, x1, y0, y1, h) => { for (let x = x0 + C / 2; x < x1; x += C) for (let y = y0 + C / 2; y < y1; y += C) setCells(x, x, y, y, typeof h === 'function' ? h(x, y) : h, lvl); };
  const blk = (lvl, x0, x1, y0, y1) => { for (let x = x0 + C / 2; x < x1; x += C) for (let y = y0 + C / 2; y < y1; y += C) blockCells(x, x, y, y, lvl); };
  const B1 = (x0, x1, y0, y1) => blockCells(x0 + 0.01, x1 - 0.01, y0 + 0.01, y1 - 0.01, 1);     // meble na poddaszu
  const B0 = (x0, x1, y0, y1) => blockCells(x0 + 0.01, x1 - 0.01, y0 + 0.01, y1 - 0.01, 0);     // meble na parterze
  // dolny poziom: wszystko, czego tu nie ma, app.js zamyka (wnętrze bryły domu)
  fill(0, 5.25, 7.5, 8.0, 9.25, FG);                         // spocznik we wnęce (schodki niżej są z eksportu sceny)
  fill(0, 6.5, 7.5, 9.25, 9.5, FG);                          // prawe drzwi (otwarte)
  fill(0, 5.5, 6.25, 9.5, 10.75, FG);                        // przedsionek
  fill(0, 4.0, 5.25, 9.5, ST[0], FG);                        // spocznik za drugimi drzwiami
  fill(0, 4.0, 5.25, ST[0], ST[1], (x, y) => FG + (F - FG) * (y - ST[0]) / (ST[1] - ST[0]));   // schody
  fill(0, 4.0, 5.25, ST[1], 13.25, F);                       // spocznik na górze
  fill(0, 6.5, 8.5, 9.5, 12.0, FG);                          // przedpokój
  fill(0, 7.75, 11.0, 7.0, 9.0, FG); fill(0, 8.75, 11.0, 9.0, 12.0, FG);      // kuchnia
  fill(0, 9.5, 10.25, 12.0, 12.25, FG);                      // przejście kuchnia–salon
  fill(0, 6.5, 11.0, 12.25, 16.0, FG);                       // salon
  fill(0, 5.5, 6.25, 11.0, 13.5, FG); fill(0, 4.0, 6.25, 13.5, 16.0, FG);     // sypialnia
  B0(6.5, 6.75, 10.0, 11.75); B0(7.75, 8.5, 10.0, 11.0);    // kurtki na wieszaku, szafka z lustrem
  B0(10.45, 11.08, 9.35, 11.95); B0(8.9, 9.9, 7.7, 8.5); B0(9.2, 9.6, 7.15, 7.55); B0(9.2, 9.6, 8.65, 9.05); B0(7.7, 8.5, GY0, 7.5);
  B0(7.6, 9.9, 15.4, GY1); B0(8.2, 9.3, 13.9, 14.5); B0(8.2, 9.3, 12.25, 12.65); B0(10.3, 10.95, 13.6, 14.3); B0(10.7, 11.08, 14.6, 16.0); B0(6.9, 7.1, 15.6, 15.8);
  B0(X0, 5.65, 14.2, GY1); B0(5.7, 6.1, 15.6, GY1); B0(SW, 6.42, 11.0, 11.6);
  // górny poziom: najpierw cały obrys domu zamknięty (żeby nie spaść przez ściany na parter), potem podłogi
  blk(1, 3.75, 11.75, 6.5, 16.5);
  for (let x = 4.0 + C / 2; x < 5.25; x += C) for (let y = 9.5 + C / 2; y < 13.25; y += C) setCells(x, x, y, y, null, 1);   // nad schodami: brak podłogi
  fill(1, 5.5, 11.5, 6.75, 13.0, F);                          // pokój, aneks, przybudówka, przedpokój
  fill(1, 5.25, 6.75, 13.0, 13.25, F);                        // przed łazienką, wyjście ze schodów
  fill(1, 5.25, 5.5, 12.75, 13.0, F);
  fill(1, 7.0, 11.5, 13.25, 16.25, F);                        // sypialnia
  fill(1, 4.0, 6.75, 13.5, 16.25, F);                         // łazienka
  // za niskie miejsca pod skosem (mniej niż 1,25 m) i ściana przybudówki
  for (let x = 4.0 + C / 2; x < 11.5; x += C) for (let y = 6.5 + C / 2; y < 16.5; y += C) if (!inStair(x, y) && ceilAt(x, y) - F < 1.25) blockCells(x, x, y, y, 1);
  blk(1, 7.5, 11.5, 6.75, 7.0);
  blk(1, 7.0, 11.5, 13.0, 13.25);                             // ściana sypialni (drzwi niżej)
  blk(1, 4.0, 6.75, 13.25, 13.5);                             // ściana łazienki (drzwi niżej)
  B1(KX, KX + 0.62, 7.15, 8.3); B1(KX, KX + 0.45, 8.36, 11.95); B1(6.2, 6.34, 8.53, 8.67); B1(7.7, 8.7, 6.95, 8.3); B1(7.14, 8.84, 9.37, 10.26);
  B1(9.95, 11.5, 7.0, 9.1); B1(9.6, 10.5, 7.05, 7.45); B1(9.85, 11.35, 12.12, 12.95); B1(6.97, 7.97, 12.4, 13.0);
  B1(X0, 5.0, BATH, 14.4); B1(6.4, 6.84, 14.0, 14.7); B1(6.2, 6.84, 14.95, 15.45);
  B1(7.05, 7.95, 13.5, 15.7); B1(8.6, 10.5, 15.2, 16.25); B1(9.2, 10.2, 13.3, 13.9); B1(10.8, 11.5, 13.45, 16.25);
  // taras na piętrze: wyjście przez drzwi przeszklone, balustrada dookoła
  fill(1, 11.75, 13.75, 10.25, 14.75, 3.25);
  blk(1, 13.75, 14.0, 10.0, 15.0); blk(1, 11.5, 14.0, 10.0, 10.25); blk(1, 11.5, 14.0, 14.75, 15.0);

  // ---- drzwi: obrót na zawiasie (albo przesuw), kolizja w siatce idzie za stanem drzwi
  const DOORWOOD = M(0xc9a272, { roughness: 0.6 });
  const doors = [];
  const ease = k => k * k * (3 - 2 * k);
  // pivot: grupa na zawiasie; rot0/rot1: obrót zamkniętych/otwartych; slide: przesunięcie przy otwarciu;
  // cells [x0, x1, y0, y1] (wyrównane do siatki), level i floor: poziom siatki i wysokość podłogi w przejściu; rest: uchylenie na starcie
  function addDoor({ name, pivot, level, base, floor = base, rot0 = 0, rot1 = 0, slide = null, cells, open = false, rest = 0 }) {
    const d = { name, pivot, level, base, floor, rot0, rot1, slide, cells, open, rest, k: open ? 1 : rest, p0: pivot.position.clone(),
      c: { x: (cells[0] + cells[1]) / 2, y: (cells[2] + cells[3]) / 2 } };
    doors.push(d); return d;
  }
  function leafDoor({ hinge, base, w, h = 2.02, mat = DOORWOOD, glassPane = false, ...o }) {
    const pivot = new THREE.Group(); pivot.position.copy(P(hinge[0], base, hinge[1])); grp.add(pivot);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), mat); leaf.position.set(w / 2, h / 2, 0); leaf.castShadow = true; pivot.add(leaf);
    if (glassPane) { const gpn = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.35), GLASS); gpn.position.set(w / 2, h / 2 + 0.05, 0.026); pivot.add(gpn); const g2 = gpn.clone(); g2.position.z = -0.026; g2.rotation.y = Math.PI; pivot.add(g2); }
    else if (!o.slide) { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 })); knob.position.set(w - 0.08, 1.0, 0.04); pivot.add(knob); const k2 = knob.clone(); k2.position.z = -0.04; pivot.add(k2); }
    return addDoor({ pivot, base, ...o });
  }
  // kąt skrzydła w Blenderze (od osi +x, przeciwnie do zegara) = rotation.y w three.js
  // 1) lewe drzwi wejściowe ze sceny: zawias przy lewej ościeżnicy, otwierają się na zewnątrz do wnęki
  if (sceneLeaf) {
    const pivot = new THREE.Group(); pivot.position.copy(P(sceneLeaf.hinge[0], 0, sceneLeaf.hinge[1])); grp.add(pivot);
    sceneLeaf.mesh.geometry.rotateY(-sceneLeaf.phi0); pivot.add(sceneLeaf.mesh);                    // skrzydło zamknięte leży wzdłuż +x
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 }));
    for (const z of [0.06, -0.06]) { const kb = knob.clone(); kb.position.set(sceneLeaf.width - 0.09, FG + 1.0, z); pivot.add(kb); }
    const rot0 = 0, rot1 = -1.5, rest = Math.max(0, Math.min(1, sceneLeaf.phi0 / rot1));     // na starcie lekko uchylone jak na nagraniu
    let kr = 0; for (let lo = 0, hi = 1, i = 0; i < 30; i++) { kr = (lo + hi) / 2; if (ease(kr) < rest) lo = kr; else hi = kr; }
    addDoor({ name: 'wejście', pivot, level: 0, base: FG, rot0, rot1, cells: [5.5, 6.25, 9.25, 9.5], rest: kr });
  }
  // 2) drugie drzwi w lewej ścianie przedsionka: za nimi spocznik i od razu schody (otwierają się do klatki)
  leafDoor({ name: 'schody', hinge: [SW, 9.47], base: FG, w: 0.81, level: 0, rot0: Math.PI / 2, rot1: Math.PI - 0.06, cells: [5.25, 5.5, 9.5, 10.25] });
  // 3) parter: przedpokój → salon, salon → sypialnia
  leafDoor({ name: 'salon', hinge: [7.22, 12.175], base: FG, w: 0.76, level: 0, rot0: 0, rot1: 1.5, cells: [7.25, 8.0, 12.0, 12.25] });
  leafDoor({ name: 'sypialnia na dole', hinge: [6.475, 14.52], base: FG, w: 0.71, level: 0, rot0: Math.PI / 2, rot1: Math.PI - 0.06, cells: [6.25, 6.5, 14.5, 15.25] });
  // 4) poddasze: łazienka i sypialnia (przesuwne), taras
  leafDoor({ name: 'łazienka', hinge: [5.5, BATH - 0.02], base: F, w: 1.0, slide: [-0.98, 0], level: 1, cells: [5.5, 6.5, 13.25, 13.5] });
  leafDoor({ name: 'sypialnia', hinge: [8.26, 13.05], base: F, w: 1.29, slide: [1.2, 0], level: 1, cells: [8.25, 9.5, 13.0, 13.25], open: true });
  leafDoor({ name: 'taras', hinge: [X1 - 0.02, 10.3], base: F, w: 1.0, h: 2.1, rot0: Math.PI / 2, rot1: Math.PI / 2 - 1.35, level: 1, cells: [11.5, 11.75, 10.25, 11.25], mat: M(0x8a5a34), glassPane: true });

  const place = d => {
    const e = ease(d.k);
    if (d.slide) d.pivot.position.set(d.p0.x + d.slide[0] * e, d.p0.y, d.p0.z - d.slide[1] * e);
    else d.pivot.rotation.y = d.rot0 + (d.rot1 - d.rot0) * e;
  };
  let cellPut = null;
  function applyBlock(d) {
    if (!cellPut) return;
    for (let x = d.cells[0] + C / 2; x < d.cells[1]; x += C) for (let y = d.cells[2] + C / 2; y < d.cells[3]; y += C) cellPut(d.level, x, y, d.open ? d.floor : null);
  }
  const doorApi = {
    list: doors,
    init(put) { cellPut = put; for (const d of doors) applyBlock(d); },
    toggle(d) { d.open = !d.open; if (!d.open) d.rest = 0; applyBlock(d); return d.open; },
    nearest(x, y, h, maxD = 1.7) { let best = null, bd = maxD; for (const d of doors) { const dist = Math.hypot(d.c.x - x, d.c.y - y); if (dist < bd && Math.abs(h - d.base) < 1.2) { bd = dist; best = d; } } return best; },
    update(dt) {
      for (const d of doors) {
        const t = d.open ? 1 : d.rest; if (d.k === t) continue;
        d.k += Math.sign(t - d.k) * Math.min(Math.abs(t - d.k), dt * 2.2);
        place(d);
      }
    },
  };
  for (const d of doors) place(d);

  // sufit nad stopami: na poddaszu skosy, na parterze sufit 3,18 m (wnęka 3,30, klatka schodowa otwarta do poddasza)
  const ceilFor = (x, y, feet = 9) => {
    if (!inside(x, y)) return Infinity;
    if (feet > SPLIT || inStair(x, y)) return ceilAt(x, y);
    if (x > 5.1 && x < 7.6 && y < 9.3) return F;
    return CG;
  };
  return { statics, lights, doors: doorApi, ceilAt: ceilFor };
}
