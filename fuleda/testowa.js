// Mapa testowa (TEST MODE): park ze ścieżkami, ławkami, fontanną, latarniami i boiskiem do piłki nożnej.
// Leży daleko od Fuledy (mgła ją zasłania), na płaskim gruncie y = 0. Wchodzi się czerwonym przyciskiem
// na tablicy ogłoszeń, wraca przyciskiem na słupku przy miejscu startu.
import * as THREE from 'three';

export const TEST_C = new THREE.Vector3(0, 0, 1000);     // środek mapy (układ Three.js)
const HALF = 75;                                          // park: kwadrat 150 x 150 m

export function buildTestowa({ scene }) {
  const C = TEST_C, root = new THREE.Group(); root.position.copy(C); scene.add(root);
  let seed = 12345; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const statics = [], shootables = [], blockC = [], blockR = [];      // przeszkody: koła [x, z, r] i prostokąty [x0, x1, z0, z1] (lokalnie)
  const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 4; return t; };
  const noise = (x, w, h, base, n, a) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${a},${Math.random() * .25})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = o.shadow !== false; m.receiveShadow = true; (o.parent || root).add(m); if (o.solid) statics.push(m); return m;
  };

  // ---- grunt, ścieżki, boisko
  const grass = tex(256, 256, (x, w, h) => noise(x, w, h, '#2f4a22', 6000, '20,40,10'), [60, 60]);
  add(new THREE.PlaneGeometry(400, 400), M(0xffffff, { map: grass, roughness: .95 }), 0, 0, 0, { rx: -Math.PI / 2, shadow: false, solid: true }).name = 'test_grass';
  const gravel = tex(128, 128, (x, w, h) => noise(x, w, h, '#8a8070', 3000, '60,50,40'), [1, 1]);
  const pathMat = M(0xffffff, { map: gravel, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1 });
  const path = (x0, z0, x1, z1, w = 3) => {
    const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(w, L); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * L / 3);
    add(g, pathMat, (x0 + x1) / 2, .012, (z0 + z1) / 2, { ry: Math.atan2(x1 - x0, z1 - z0), shadow: false });
  };
  path(-70, 0, 8, 0); path(-25, -70, -25, 70); path(8, 0, 8, 16, 3); path(-25, 40, 30, 40); path(-25, -40, 30, -40);
  { const ring = new THREE.RingGeometry(16.5, 19.5, 64); ring.rotateX(-Math.PI / 2); const uv = ring.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 13, uv.getY(i) * 13); add(ring, pathMat, -25, .013, 0, { shadow: false }); }
  // boisko 40 x 26 m z liniami
  const PX = 30, PW = 40, PD = 26;
  const pitch = tex(1024, 666, (x, w, h) => {
    for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#356b28' : '#3c7a2e'; x.fillRect(i * w / 10, 0, w / 10 + 1, h); }
    x.strokeStyle = '#eeeee6'; x.lineWidth = 6; const k = w / PW;
    x.strokeRect(1.5 * k, 1.5 * k, w - 3 * k, h - 3 * k); x.beginPath(); x.moveTo(w / 2, 1.5 * k); x.lineTo(w / 2, h - 1.5 * k); x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, 4 * k, 0, 7); x.stroke();
    for (const s of [0, 1]) { const x0 = s ? w - 1.5 * k : 1.5 * k, d = s ? -1 : 1; x.strokeRect(Math.min(x0, x0 + d * 6 * k), h / 2 - 7 * k, 6 * k, 14 * k); x.strokeRect(Math.min(x0, x0 + d * 2 * k), h / 2 - 3.5 * k, 2 * k, 7 * k); }
    x.fillStyle = '#eeeee6'; x.beginPath(); x.arc(w / 2, h / 2, 6, 0, 7); x.fill();
  });
  add(new THREE.PlaneGeometry(PW, PD), M(0xffffff, { map: pitch, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }), PX, .015, 0, { rx: -Math.PI / 2, shadow: false });
  // bramki: słupki, poprzeczka, siatka
  const white = M(0xf2f2ee, { roughness: .4 }), netMat = new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true, transparent: true, opacity: .45 });
  for (const s of [-1, 1]) {
    const gx = PX + s * (PW / 2 - 1.5);
    for (const z of [-3.66, 3.66]) { add(new THREE.CylinderGeometry(.06, .06, 2.44, 10), white, gx, 1.22, z, { solid: true }); blockC.push([gx, z, .2]); }
    add(new THREE.CylinderGeometry(.06, .06, 7.44, 10), white, gx, 2.44, 0, { rx: Math.PI / 2, solid: true });
    const back = add(new THREE.PlaneGeometry(7.3, 2.44, 18, 6), netMat, gx + s * 1.2, 1.22, 0, { ry: Math.PI / 2, shadow: false });
    const top = add(new THREE.PlaneGeometry(1.2, 7.3, 3, 18), netMat, gx + s * .6, 2.44, 0, { rx: -Math.PI / 2, shadow: false });
    for (const z of [-3.66, 3.66]) add(new THREE.PlaneGeometry(1.2, 2.44, 3, 6), netMat, gx + s * .6, 1.22, z, { shadow: false });
    void back; void top;
  }

  // ---- fontanna, ławki, latarnie, drzewa, kosze, płot
  const stone = M(0x8d8a82), water = M(0x2a4a6a, { roughness: .1, metalness: .2 }), woodM = M(0x7a5230), iron = M(0x24272b, { roughness: .5, metalness: .6 });
  add(new THREE.CylinderGeometry(5, 5.2, .6, 40), stone, -25, .3, 0, { solid: true }); blockC.push([-25, 0, 5.4]);
  add(new THREE.CylinderGeometry(4.6, 4.6, .05, 40), water, -25, .58, 0, { shadow: false });
  add(new THREE.CylinderGeometry(.5, .7, 1.6, 16), stone, -25, 1, 0, { solid: true });
  add(new THREE.SphereGeometry(.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone, -25, 1.8, 0, { solid: true });
  const bench = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(1.8, .04, .12), woodM, 0, .45, -.16 + i * .15, { parent: g, solid: true });
    for (let i = 0; i < 2; i++) { const b = add(new THREE.BoxGeometry(1.8, .04, .12), woodM, 0, .65 + i * .16, -.3, { parent: g, solid: true }); b.rotation.x = -.2; }
    for (const s of [-.75, .75]) { add(new THREE.BoxGeometry(.06, .45, .5), iron, s, .225, -.05, { parent: g, solid: true }); add(new THREE.BoxGeometry(.06, .45, .06), iron, s, .62, -.32, { parent: g, solid: true }); }
    const c = Math.cos(ry), sn = Math.sin(ry); blockR.push([x - Math.abs(c) * .95 - Math.abs(sn) * .4, x + Math.abs(c) * .95 + Math.abs(sn) * .4, z - Math.abs(sn) * .95 - Math.abs(c) * .4, z + Math.abs(sn) * .95 + Math.abs(c) * .4]);
    // kosz obok ławki
    const bx = x + c * 1.4, bz = z - sn * 1.4;
    add(new THREE.CylinderGeometry(.24, .2, .7, 14, 1, true), iron, bx, .35, bz, { solid: true }); blockC.push([bx, bz, .3]);
  };
  for (const x of [-62, -52, -42, 0, -8]) { bench(x, -2.4, 0); bench(x + 4, 2.4, Math.PI); }
  for (const z of [-60, -48, -30, 25, 50, 62]) { bench(-27.4, z, Math.PI / 2); }
  for (let a = 0; a < 6; a++) { const t = a / 6 * Math.PI * 2 + .26, r = 20.8; bench(-25 + Math.sin(t) * r, Math.cos(t) * r, t + Math.PI); }
  for (const x of [-15, 0, 15]) { bench(x, 37.6, 0); bench(x, -37.6, Math.PI); }
  for (const x of [PX - 10, PX, PX + 10]) bench(x, -PD / 2 - 2.5, 0);
  // latarnie (kilka prawdziwych świateł, reszta tylko świeci)
  const lampMat = M(0xfff2c8, { emissive: 0xffe2a0, emissiveIntensity: 2 });
  const lamps = [[-66, 3], [-45, -3], [-25, 21], [-25, -21], [-4, 3], [-28, 45], [-28, -45], [8, 18], [PX - 20, PD / 2 + 2], [PX + 20, PD / 2 + 2], [PX - 20, -PD / 2 - 2], [PX + 20, -PD / 2 - 2]];
  lamps.forEach(([x, z], i) => {
    add(new THREE.CylinderGeometry(.07, .1, 4.2, 10), iron, x, 2.1, z, { solid: true }); blockC.push([x, z, .2]);
    add(new THREE.SphereGeometry(.28, 14, 10), lampMat, x, 4.3, z, { shadow: false });
    if (i % 2 === 0) { const l = new THREE.PointLight(0xffd9a0, 14, 22, 1.6); l.position.set(x, 4.1, z); root.add(l); }
  });
  // drzewa
  const bark = M(0x4a3626), leaf = [M(0x2c4f22), M(0x355c26), M(0x24431c)];
  const free = (x, z, r) => !(Math.abs(z) < 4 + r && x < 10) && !(Math.abs(x + 25) < 4 + r) && Math.abs(Math.hypot(x + 25, z) - 18) > 3 + r && Math.hypot(x + 25, z) > 7 + r
    && !(x > PX - PW / 2 - 4 && x < PX + PW / 2 + 4 && Math.abs(z) < PD / 2 + 5) && Math.abs(Math.abs(z) - 40) > 3 + r && !(x < -58 && Math.abs(z) < 8);
  for (let i = 0, n = 0; i < 600 && n < 70; i++) {
    const x = rnd(-HALF + 3, HALF - 3), z = rnd(-HALF + 3, HALF - 3); if (!free(x, z, 2)) continue; n++;
    const h = rnd(4, 7), s = rnd(1.6, 2.8);
    add(new THREE.CylinderGeometry(.16, .26, h * .5, 8), bark, x, h * .25, z, { solid: true }); blockC.push([x, z, .35]);
    if (rnd() < .5) add(new THREE.ConeGeometry(s, h * .8, 9), leaf[n % 3], x, h * .5 + h * .35, z, { solid: true });
    else add(new THREE.IcosahedronGeometry(s, 1), leaf[n % 3], x, h * .5 + s * .7, z, { solid: true });
  }
  // niski płot dookoła
  for (const [x, z, w, ry] of [[0, -HALF, 2 * HALF, 0], [0, HALF, 2 * HALF, 0], [-HALF, 0, 2 * HALF, Math.PI / 2], [HALF, 0, 2 * HALF, Math.PI / 2]]) {
    add(new THREE.BoxGeometry(w, .08, .06), woodM, x, .8, z, { ry, solid: true }); add(new THREE.BoxGeometry(w, .08, .06), woodM, x, .4, z, { ry, solid: true });
    for (let t = -w / 2; t <= w / 2; t += 2.5) { const c = Math.cos(ry), s = Math.sin(ry); add(new THREE.BoxGeometry(.1, 1, .1), woodM, x + c * t, .5, z - s * t, { solid: true }); }
  }

  // ---- słupek „Powrót na Fuledę” przy miejscu startu
  const SPAWN = new THREE.Vector3(-64, 0, 0);
  const signTex = tex(512, 320, (x, w, h) => {
    x.fillStyle = '#1d2a44'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8d9a8'; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = '#f1e9d2'; x.textAlign = 'center'; x.font = 'bold 54px system-ui,sans-serif'; x.fillText('POWRÓT', w / 2, 120); x.fillText('NA FULEDĘ', w / 2, 190);
    x.font = '30px system-ui,sans-serif'; x.fillStyle = '#ffb0a0'; x.fillText('naciśnij czerwony przycisk', w / 2, 260);
  });
  const post = new THREE.Group(); post.position.set(-59, 0, 3.6); post.rotation.y = -Math.PI * .5; root.add(post);   // przodem do miejsca startu
  add(new THREE.BoxGeometry(.3, 1.5, .3), M(0xd8c050, { roughness: .6 }), 0, .75, 0, { parent: post, solid: true }); blockC.push([-59, 3.6, .35]);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.31, .12, .31), M(0x202020), 0, .3 + i * .45, 0, { parent: post });
  add(new THREE.BoxGeometry(1.1, .7, .06), M(0x1d2a44), 0, 1.9, 0, { parent: post, solid: true });
  add(new THREE.PlaneGeometry(1.06, .66), new THREE.MeshStandardMaterial({ map: signTex, roughness: .6, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: .35 }), 0, 1.9, .032, { parent: post, shadow: false });
  add(new THREE.BoxGeometry(.22, .22, .08), M(0x333333), 0, 1.3, .17, { parent: post });
  const btnBack = add(new THREE.CylinderGeometry(.07, .07, .05, 20), M(0xd01010, { emissive: 0x900000, emissiveIntensity: .8, roughness: .3 }), 0, 1.3, .22, { parent: post, rx: Math.PI / 2 });
  { const l = new THREE.PointLight(0xffe0b0, 6, 8, 1.6); l.position.set(-60.4, 2.8, 3.6); root.add(l); }

  // ---- przedmioty z prostą fizyką: piłki, skrzynki, pachołki, beczki (kopnięcie, strzał, wybuch)
  const props = [];
  const ballTex = tex(128, 64, (x, w, h) => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, w, h); x.fillStyle = '#151515';
    for (let i = 0; i < 9; i++) { const cx = (i % 3) * 44 + (Math.floor(i / 3) % 2) * 22 + 8, cy = Math.floor(i / 3) * 22 + 6; x.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 - 1.57; x.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); } x.fill(); } });
  const crateTex = tex(128, 128, (x, w, h) => { x.fillStyle = '#9a7442'; x.fillRect(0, 0, w, h); x.strokeStyle = '#5e4422'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8); x.beginPath(); x.moveTo(8, 8); x.lineTo(w - 8, h - 8); x.stroke(); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(60,40,20,.25)'; x.fillRect(0, i * 22, w, 2); } });
  const KIND = {
    ball: { geo: new THREE.SphereGeometry(.11, 20, 14), mat: M(0xffffff, { map: ballTex, roughness: .5 }), r: .11, mass: .45, bounce: .62, roll: true },
    crate: { geo: new THREE.BoxGeometry(.55, .55, .55), mat: M(0xffffff, { map: crateTex }), r: .275, mass: 8, bounce: .2 },
    cone: { geo: new THREE.ConeGeometry(.17, .5, 14).translate(0, 0, 0), mat: M(0xff5a10, { roughness: .6 }), r: .25, mass: 1, bounce: .3 },
    barrel: { geo: new THREE.CylinderGeometry(.3, .3, .9, 16), mat: M(0x2a5a8a, { roughness: .5, metalness: .3 }), r: .45, mass: 15, bounce: .2 },
  };
  const prop = (kind, x, z) => {
    const K = KIND[kind], m = add(K.geo, K.mat, x, K.r, z, { ry: rnd(0, 6) });
    const p = { m, K, v: new THREE.Vector3(), w: new THREE.Vector3(), kind };
    m.userData.onShot = (pt, dir, k = 1) => { p.v.addScaledVector(dir, 9 * k / Math.sqrt(K.mass)).add(new THREE.Vector3(0, 2.5 * k / Math.sqrt(K.mass), 0)); p.w.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)).multiplyScalar(k / Math.sqrt(K.mass)); };
    shootables.push(m); props.push(p); return p;
  };
  for (let i = 0; i < 12; i++) prop('ball', PX + rnd(-15, 15), rnd(-10, 10));
  for (let i = 0; i < 10; i++) prop('cone', PX + (i % 5 - 2) * 4, i < 5 ? -8 : 8);
  for (let i = 0, n = 0; i < 400 && n < 40; i++) { const x = rnd(-HALF + 5, HALF - 5), z = rnd(-HALF + 5, HALF - 5); if (!free(x, z, 1)) continue; n++; prop(n % 3 ? 'crate' : 'barrel', x, z); }
  for (let i = 0; i < 8; i++) prop('ball', rnd(-60, 0), rnd(-6, 6));

  // ---- grunt: płasko y = 0; przeszkody i teren poza płotem = brak gruntu
  const ground = (x, z) => {
    const lx = x - C.x, lz = z - C.z;
    if (Math.abs(lx) > HALF - .3 || Math.abs(lz) > HALF - .3) return null;
    for (const [cx, cz, r] of blockC) if ((lx - cx) ** 2 + (lz - cz) ** 2 < r * r) return null;
    for (const [x0, x1, z0, z1] of blockR) if (lx > x0 && lx < x1 && lz > z0 && lz < z1) return null;
    return 0;
  };
  const inside = (x, z) => Math.abs(x - C.x) < HALF + 40 && Math.abs(z - C.z) < HALF + 40;

  // gra sieciowa: u gościa przedmioty podążają za stanem od hosta
  let propsRemote = false;
  const propState = () => props.map(p => { const o = p.m.position, q = p.m.quaternion; return [o.x, o.y, o.z, q.x, q.y, q.z, q.w].map(x => Math.round(x * 1000) / 1000); });
  function setProps(l) { l.forEach((e, i) => { const p = props[i]; if (!p) return; p.tp = new THREE.Vector3(e[0], e[1], e[2]); p.tq = new THREE.Quaternion(e[3], e[4], e[5], e[6]); }); }
  function update(dt, player, playerVel, others = []) {
    if (propsRemote) {
      for (const p of props) if (p.tp) {
        if (p.m.position.distanceTo(p.tp) > 3) p.m.position.copy(p.tp); else p.m.position.lerp(p.tp, Math.min(1, dt * 15));
        p.m.quaternion.slerp(p.tq, Math.min(1, dt * 15));
      }
      return;
    }
    const kickers = player ? [{ p: player, v: playerVel }, ...others] : others;
    for (const p of props) {
      const o = p.m.position, v = p.v, K = p.K;
      for (const { p: player, v: playerVel } of kickers) {        // kopnięcie (przedmioty mają pozycje względem środka mapy, gracz w układzie świata)
        const dx = o.x + C.x - player.x, dz = o.z + C.z - player.z, d = Math.hypot(dx, dz);
        if (d < K.r + .3 && o.y < player.y - 1.1) {
          const sp = Math.hypot(playerVel.x, playerVel.z), nx = dx / (d || 1), nz = dz / (d || 1), k = 1 / Math.sqrt(K.mass);
          v.x = nx * Math.max(1.5, sp * 1.5) * k * 2 + playerVel.x * .5; v.z = nz * Math.max(1.5, sp * 1.5) * k * 2 + playerVel.z * .5; v.y = Math.max(v.y, (1.2 + sp * .3) * k);
          if (!K.roll) p.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3));
        }
      }
      if (!v.lengthSq() && !p.w.lengthSq() && o.y <= K.r + 1e-3) continue;
      v.y -= 9.8 * dt;
      const nx = o.x + v.x * dt, nz = o.z + v.z * dt;
      if (ground(nx + C.x, o.z + C.z) === null && o.y < 2.5) v.x *= -.5; else o.x = nx;
      if (ground(o.x + C.x, nz + C.z) === null && o.y < 2.5) v.z *= -.5; else o.z = nz;
      o.y += v.y * dt;
      if (o.y < K.r) {
        o.y = K.r; if (v.y < -1) v.y *= -K.bounce; else v.y = 0;
        const f = Math.exp(-dt * (K.roll ? 1.2 : 6)); v.x *= f; v.z *= f; p.w.multiplyScalar(Math.exp(-dt * 6));
        if (!K.roll && Math.hypot(v.x, v.z) < .05 && p.w.length() < .2) { v.set(0, 0, 0); p.w.set(0, 0, 0); p.m.rotation.x = p.m.rotation.z = 0; }
      }
      if (K.roll) { const sp = Math.hypot(v.x, v.z); if (sp > .01) p.m.rotateOnWorldAxis(new THREE.Vector3(v.z, 0, -v.x).normalize(), sp * dt / K.r); }
      else { p.m.rotation.x += p.w.x * dt; p.m.rotation.y += p.w.y * dt; p.m.rotation.z += p.w.z * dt; }
    }
  }
  // przyciski w układzie świata
  root.updateMatrixWorld(true);
  const backBtnPos = btnBack.getWorldPosition(new THREE.Vector3());
  return {
    root, statics, shootables, ground, inside, update, backBtnPos, propState, setProps, set propsRemote(b) { propsRemote = b; },
    spawn: { pos: SPAWN.clone().add(C), yaw: -Math.PI / 2 },
    // obszar NPC w układzie Blendera (x, y = -z) dla fps.js
    area: { x0: C.x - HALF + 5, x1: C.x + HALF - 5, y0: -(C.z + HALF - 5), y1: -(C.z - HALF + 5) },
  };
}

// Kartka „TEST MODE” z czerwonym przyciskiem na tablicy ogłoszeń Fuledy
export function kartkaTestMode({ scene, at, normal }) {
  const g = new THREE.Group(); g.position.copy(at); g.lookAt(at.clone().add(normal)); scene.add(g);
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#f4efe0'; x.fillRect(0, 0, 256, 320); x.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 14; i++) x.fillRect(0, 40 + i * 20, 256, 1);
  x.fillStyle = '#b01010'; x.textAlign = 'center'; x.font = 'bold 56px system-ui,sans-serif'; x.fillText('TEST', 128, 100); x.fillText('MODE', 128, 160);
  x.fillStyle = '#222'; x.font = '22px system-ui,sans-serif'; x.fillText('park, boisko, dużo ludzi', 128, 215); x.fillText('wciśnij czerwony przycisk ↓', 128, 250);
  x.fillStyle = '#c03030'; x.beginPath(); x.arc(128, 28, 7, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.3, .375), new THREE.MeshStandardMaterial({ map: t, roughness: .9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 }));
  paper.position.set(0, .12, 0); paper.rotation.z = .03; g.add(paper);
  const base = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .04), new THREE.MeshStandardMaterial({ color: 0x333333, roughness: .5 })); base.position.set(0, -.18, .02); g.add(base);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .04, 20), new THREE.MeshStandardMaterial({ color: 0xd01010, emissive: 0x900000, emissiveIntensity: .8, roughness: .3 }));
  btn.rotation.x = Math.PI / 2; btn.position.set(0, -.18, .055); g.add(btn);
  g.updateMatrixWorld(true);
  return { group: g, btnPos: btn.getWorldPosition(new THREE.Vector3()) };
}

// Plakat WANTED z Basią (portret renderowany raz z modelu postacie.js); E na plakacie wycisza jej dźwięki
export function plakatWanted({ scene, renderer, at, normal, POST }) {
  const g = new THREE.Group(); g.position.copy(at); g.lookAt(at.clone().add(normal)); scene.add(g);
  // portret
  const rt = new THREE.WebGLRenderTarget(256, 256);
  { const sc = new THREE.Scene(); sc.background = new THREE.Color(0xc9b48a);
    sc.add(new THREE.HemisphereLight(0xfff2dd, 0x6a5a40, 1.6)); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(.6, 1, 1.5); sc.add(l);
    const model = POST.zbuduj(POST.generuj(POST.BASIA), POST.BASIA, { glowaNR: 64, glowaNC: 86 }); sc.add(model.root); model.root.updateMatrixWorld(true);
    const h = model.kosci.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .07, 0));
    const cam = new THREE.PerspectiveCamera(24, 1, .05, 10); cam.position.copy(h).add(new THREE.Vector3(.08, .02, .75)); cam.lookAt(h.x, h.y - .03, h.z);
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(prev);
    POST.zwolnij(model.root);
  }
  const c = document.createElement('canvas'); c.width = 256; c.height = 340; const x = c.getContext('2d');
  x.fillStyle = '#e8d8b0'; x.fillRect(0, 0, 256, 340); x.strokeStyle = '#5a4020'; x.lineWidth = 6; x.strokeRect(8, 8, 240, 324);
  x.fillStyle = '#3a2410'; x.textAlign = 'center'; x.font = 'bold 54px Georgia,serif'; x.fillText('WANTED', 128, 62);
  x.font = 'bold 30px Georgia,serif'; x.fillText('BASIA', 128, 300); x.font = '15px Georgia,serif'; x.fillText('za hałas · E = cisza', 128, 322);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.32, .425), new THREE.MeshStandardMaterial({ map: t, roughness: .9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 }));
  paper.rotation.z = -.025; g.add(paper);
  const foto = new THREE.Mesh(new THREE.PlaneGeometry(.22, .22), new THREE.MeshStandardMaterial({ map: rt.texture, roughness: .9, emissive: 0xffffff, emissiveMap: rt.texture, emissiveIntensity: .3 }));
  foto.position.set(0, .005, .002); foto.rotation.z = -.025; g.add(foto);
  // przekreślenie, gdy Basia jest wyciszona
  const krzyz = new THREE.Group(); krzyz.visible = false; g.add(krzyz);
  for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(.3, .02), new THREE.MeshBasicMaterial({ color: 0xc01010 })); k.rotation.z = s * .8; k.position.z = .004; krzyz.add(k); }
  g.updateMatrixWorld(true);
  return { group: g, pos: g.getWorldPosition(new THREE.Vector3()), setCicho: v => { krzyz.visible = v; } };
}
