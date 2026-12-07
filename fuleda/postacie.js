// postacie.js – system postaci NPC „manekin z zawiasami” (wspólny z kreatorem postacie/kreator_postaci.html).
// Rdzeń (generuj, glowa) nie zależy od Three.js: opis JSON -> szkielet, bryły, zawiasy, ubrania, głowa.
// Adapter Three.js (zbuduj, krokPlachty) składa z tego model: kości THREE.Bone, sztywne części na kościach,
// ubrania jako SkinnedMesh, kurtka z fizyką przodów (Verlet).
import * as THREE from 'three';

// łączenie geometrii (position, normal, uv, index) bez dodatków Three.js
function mergeGeometries(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, ov * 3); nrm.set(g.attributes.normal.array, ov * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, ov * 2);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + ov; oi += g.index.count; }
    else { for (let i = 0; i < n; i++) idx[oi + i] = i + ov; oi += n; }
    ov += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

// =====================================================================
// RDZEŃ MODUŁU (bez Three.js): szkielet, limity, generator ciała, ubrań i głowy
// =====================================================================
const PI = Math.PI, TAU = 2 * PI;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gs = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const SZKIELET = [
  ['hips', null, null], ['spine', 'hips', [-25, 40, -20, 20]], ['chest', 'spine', [-20, 30, -15, 15]],
  ['neck', 'chest', [-35, 40, -25, 25]], ['head', 'neck', [-30, 30, -20, 20]],
  ['upper_arm.L', 'chest', [-170, 60, -10, 160]], ['forearm.L', 'upper_arm.L', [-145, 0, 0, 0]], ['hand.L', 'forearm.L', [-70, 70, -25, 35]],
  ['thigh.L', 'hips', [-110, 35, -15, 45]], ['shin.L', 'thigh.L', [0, 150, 0, 0]], ['foot.L', 'shin.L', [-35, 45, -15, 15]],
];
for (const [n, p, l] of SZKIELET.filter(b => b[0].endsWith('.L')))
  SZKIELET.push([n.replace('.L', '.R'), p.replace('.L', '.R'), [l[0], l[1], -l[3], -l[2]]]);
const LIMITY = Object.fromEntries(SZKIELET.map(b => [b[0], b[2] && b[2].map(v => v * PI / 180)]));

function rAt(sh, t) {
  const p = sh.p || 6;
  let r = sh.r0 + (sh.r1 - sh.r0) * t + (sh.bulge || 0) * Math.sin(PI * t);
  if (sh.capA !== false && t < .5) r *= Math.max(sh.minA || 0, Math.sqrt(1 - Math.pow(1 - 2 * t, p)));
  if (sh.capB !== false && t > .5) r *= Math.max(sh.minB || 0, Math.sqrt(1 - Math.pow(2 * t - 1, p)));
  return r;
}
// wagi skóry ubrania wzdłuż łańcucha kości (płynne przejście w zgięciu)
function wagi(ch, y, dir) {
  const T = [1];
  for (let k = 1; k < ch.length; k++) { const { y: yk, bw } = ch[k]; T.push(dir > 0 ? smooth(yk - bw, yk + bw, y) : smooth(yk + bw, yk - bw, y)); }
  let w = []; for (let k = 0; k < ch.length; k++) { const v = T[k] * (1 - (T[k + 1] ?? 0)); if (v > 1e-4) w.push([ch[k].b, v]); }
  const s = w.reduce((a, b) => a + b[1], 0); return w.map(([b, v]) => [b, v / s]);
}

function generuj(s) {
  const H = s.wzrost / 100, t = s.tusza, k = s.konczyny, n = s.nogi;
  const LL = 0.5 * H * n, TT = H - LL;
  const thL = 0.46 * LL, shL = 0.46 * LL, anH = 0.08 * LL;
  const pL = .16 * TT, wL = .18 * TT, cL = .34 * TT, nL = .07 * TT;
  const cw = .162 * H * s.barki * (1 + .25 * t), cd = .098 * H * (1 + .35 * t);
  const ww = .125 * H * (1 + .6 * t) * (.6 + .4 * s.biodra), wd = .085 * H * (1 + .9 * t);
  const pw = .158 * H * s.biodra * (1 + .3 * t), pd = .095 * H * (1 + .3 * t);
  const g = .012 * H, uaL = .17 * H, faL = .15 * H;
  const ra0 = .026 * H * k * (1 + .45 * t), ra1 = .021 * H * k, rf0 = .021 * H * k * (1 + .3 * t), rf1 = .015 * H * k;
  const rt0 = .042 * H * k * (1 + .5 * t), rt1 = .03 * H * k * (1 + .3 * t), rs0 = .03 * H * k * (1 + .3 * t), rs1 = .02 * H * k;
  const shX = cw / 2 + .012 * H * k, hipX = pw * .27, belly = t * .02 * H, zo = t * .012 * H, neckR = .022 * H * (1 + .3 * t);
  const kosci = [['hips', null, [0, LL, 0]], ['spine', 'hips', [0, pL, 0]], ['chest', 'spine', [0, wL, 0]], ['neck', 'chest', [0, cL, 0]], ['head', 'neck', [0, nL, 0]]];
  const seg = [
    { kosc: 'hips', y0: -.4 * pL, len: 1.4 * pL - g, r0: pd / 2 * .85, r1: pd / 2 * .9, bulge: .08 * pd, sx: pw / pd, p: 8 },
    { kosc: 'spine', y0: g, len: wL - 2 * g, r0: wd / 2 * .95, r1: wd / 2 * .9, bulge: belly, sx: ww / wd, z: zo, p: 8 },
    { kosc: 'chest', y0: g * .5, len: cL - g * 1.5, r0: cd / 2 * .9, r1: cd / 2 * .8, bulge: .08 * cd, sx: cw / cd, p: 10 },
    { kosc: 'neck', y0: -.006 * H, len: nL + .056 * H, r0: neckR, r1: neckR * .9, sx: 1.05, capB: false, p: 4 },
  ];
  // zawiasy jak w lalkach: oś x (zgięcie przód-tył), z (nadgarstek) albo y (obrotowa tarcza: talia, szyja)
  const zawiasy = [
    // łączniki tułowia: wypełniają przerwę między biodrami a brzuchem i brzuchem a klatką
    { kosc: 'spine', os: 'y', r: Math.min(wd, pd) / 2 * .9, dl: 3 * g, sx: Math.min(ww, pw) / Math.min(wd, pd) * .92 },
    { kosc: 'chest', os: 'y', r: Math.min(wd, cd) / 2 * .9, dl: 3 * g, sx: Math.min(ww, cw) / Math.min(wd, cd) * .92 },
    { kosc: 'neck', os: 'y', r: neckR * 1.01, dl: .011 * H, dy: -.01 * H },
  ];
  for (const [L, x] of [['L', 1], ['R', -1]]) {
    kosci.push([`upper_arm.${L}`, 'chest', [x * shX, cL - .035 * H, 0]], [`forearm.${L}`, `upper_arm.${L}`, [0, -uaL, 0]], [`hand.${L}`, `forearm.${L}`, [0, -faL, 0]],
      [`thigh.${L}`, 'hips', [x * hipX, 0, 0]], [`shin.${L}`, `thigh.${L}`, [0, -thL, 0]], [`foot.${L}`, `shin.${L}`, [0, -shL, 0]]);
    seg.push(
      { kosc: `upper_arm.${L}`, dir: 'down', y0: -g * .1, len: uaL - .2 * g, minA: .72, minB: .72, r0: ra0, r1: ra1, bulge: .004 * H * k },
      { kosc: `forearm.${L}`, dir: 'down', y0: -g * .1, len: faL - .2 * g, minA: .72, minB: .72, r0: rf0, r1: rf1, bulge: .003 * H * k },
      { kosc: `thigh.${L}`, dir: 'down', y0: -g * .1, len: thL - .2 * g, minA: .72, minB: .72, r0: rt0, r1: rt1, bulge: .006 * H * k },
      { kosc: `shin.${L}`, dir: 'down', y0: -g * .1, len: shL - .2 * g, minA: .72, minB: .72, r0: rs0, r1: rs1, bulge: .007 * H * k },
      { kosc: `foot.${L}`, y0: 0, len: .15 * H, r0: .02 * H, r1: .026 * H, bulge: .004 * H, sx: 1.25, sz: .6, rotX: PI / 2, pos: [0, -anH + .015 * H, -.04 * H], p: 4 });
    zawiasy.push(
      { kosc: `upper_arm.${L}`, os: 'x', r: ra0 * 1.08, dl: ra0 * 1.7 },
      { kosc: `forearm.${L}`, os: 'x', r: (ra1 + rf0) / 2 * 1.02, dl: (ra1 + rf0) * .95 },
      { kosc: `hand.${L}`, os: 'z', r: rf1 * 1.05, dl: rf1 * 1.7 },
      { kosc: `thigh.${L}`, os: 'x', r: rt0 * .9, dl: rt0 * 1.55 },
      { kosc: `shin.${L}`, os: 'x', r: (rt1 + rs0) / 2 * 1.02, dl: (rt1 + rs0) * .95 },
      { kosc: `foot.${L}`, os: 'x', r: rs1 * 1.08, dl: rs1 * 1.8 });
  }
  // pozycje spoczynkowe kości w układzie postaci
  const P = {}; for (const [nm, p, pos] of kosci) P[nm] = p ? P[p].map((v, i) => v + pos[i]) : pos.slice();
  const segBy = Object.fromEntries(seg.map(x => [x.kosc, x])), zawBy = Object.fromEntries(zawiasy.map(x => [x.kosc, x]));
  // przekrój ciała na danej wysokości: z tego budują się ubrania
  function xs(segs, zaw, y) {
    let rx = 0, rz = 0, cz = 0;
    for (const nm of segs) {
      const q = segBy[nm], by = P[nm][1], sg = q.dir === 'down' ? -1 : 1, tt = (y - by - q.y0) / (sg * q.len);
      if (tt < 0 || tt > 1) continue;
      const r = rAt(q, tt); rx = Math.max(rx, r * (q.sx || 1)); if (r * (q.sz || 1) > rz) { rz = r * (q.sz || 1); cz = q.z || 0; }
    }
    for (const nm of zaw) {
      const j = zawBy[nm], dy = y - P[nm][1] - (j.dy || 0);
      if (j.os === 'y') { if (Math.abs(dy) < j.dl / 2) { rx = Math.max(rx, j.r * (j.sx || 1)); rz = Math.max(rz, j.r); } continue; }
      if (Math.abs(dy) >= j.r) continue;
      const c = Math.sqrt(j.r * j.r - dy * dy);
      if (j.os === 'x') { rx = Math.max(rx, j.dl / 2); rz = Math.max(rz, c); } else { rx = Math.max(rx, c); rz = Math.max(rz, j.dl / 2); }
    }
    return { rx, rz, cz };
  }
  const dil = (f, y, d) => { const o = { rx: 0, rz: 0, cz: 0 }; for (const dy of [-d, -d / 2, 0, d / 2, d]) { const q = f(y + dy); if (q.rx > o.rx) o.rx = q.rx; if (q.rz > o.rz) { o.rz = q.rz; o.cz = q.cz; } } return o; };
  const xsT = y => dil(yy => xs(['hips', 'spine', 'chest'], ['spine', 'chest'], yy), y, .01 * H);
  // wygładzenie powłoki: materiał przechodzi nad wgłębieniami między częściami ciała
  // materiał napięty nad częściami ciała: najpierw przykrywa wgłębienia, potem jest wygładzany
  const gladz = R => {
    const N = R.length; if (N < 3) return R;
    for (const k of ['rx', 'rz', 'cz']) {
      const raw = R.map(q => q[k]); let v = raw.slice();
      for (let it = 0; it < 16; it++) { const s = v.slice(); for (let i = 1; i < N - 1; i++) s[i] = (v[i - 1] + v[i + 1]) / 2; v = s.map((x, i) => k === 'cz' ? x : Math.max(x, raw[i])); }
      for (let it = 0; it < 4; it++) { const s = v.slice(); for (let i = 1; i < N - 1; i++) s[i] = .25 * v[i - 1] + .5 * v[i] + .25 * v[i + 1]; v = s; }
      R.forEach((q, i) => q[k] = v[i]);
    }
    return R;
  };
  const xsA = (L, y) => dil(yy => xs([`upper_arm.${L}`, `forearm.${L}`], [`upper_arm.${L}`, `forearm.${L}`, `hand.${L}`], yy), y, .01 * H);
  const xsL = (L, y) => dil(yy => xs([`thigh.${L}`, `shin.${L}`], [`thigh.${L}`, `shin.${L}`], yy), y, .022 * H);

  const ySp = LL + pL, yCh = ySp + wL, yTop = yCh + cL - g, st = .008 * H;
  const chT = [{ b: 'hips' }, { b: 'spine', y: ySp, bw: .03 * H }, { b: 'chest', y: yCh, bw: .03 * H }];
  function tulow(yBot, off, flare) {
    const R = [];
    const yS = yTop - .04 * H, yN = yTop + .016 * H + off * .5;
    for (let y = yBot; y < yS; y += st) { const x = xsT(y), o = off + flare * smooth(yBot + .05 * H, yBot, y); R.push({ y, cx: 0, cz: x.cz, rx: x.rx + o, rz: x.rz + o, w: wagi(chT, y, 1), n: 2.5 }); }
    gladz(R);
    // ramiona: łagodny spadek od barków do szyi (bez płaskiej pokrywy)
    const L0 = R[R.length - 1], nr = neckR + off * .8;
    for (let i = 1; i <= 10; i++) {
      const u = i / 10, y = yS + (yN - yS) * u, e = Math.pow(1 - Math.pow(u, 2.2), 1 / 2.2);
      R.push({ y, cx: 0, cz: L0.cz * (1 - u) + .004 * H * u, rx: nr + (L0.rx - nr) * e, rz: nr + (L0.rz - nr) * e, w: wagi(chT, y, 1), n: 2 + .5 * (1 - u) });
    }
    return R;
  }
  function rekaw(L, yEnd, off, flare) {
    const [ax, ys, az] = P[`upper_arm.${L}`];
    const ch = [{ b: `upper_arm.${L}` }, { b: `forearm.${L}`, y: P[`forearm.${L}`][1], bw: .022 * H }, { b: `hand.${L}`, y: P[`hand.${L}`][1], bw: .01 * H }];
    const x0 = xsA(L, ys), Rd = Math.max(x0.rx, x0.rz) + off, R = [];
    for (let a = PI / 2 - .06; a > 0; a -= .15) R.push({ y: ys + Rd * .42 * Math.sin(a), cx: ax, cz: az, rx: Rd * Math.cos(a), rz: Rd * Math.cos(a), w: wagi(ch, ys, -1), tx: -Math.sign(ax) * .5 });
    const Tb = [];
    for (let y = ys; y >= yEnd - 1e-6; y -= st) { const x = xsA(L, y), r = Math.max(x.rx, x.rz) + off + flare * smooth(yEnd + .04 * H, yEnd, y); Tb.push({ y, cx: ax, cz: az, rx: r, rz: r, w: wagi(ch, y, -1), tx: -Math.sign(ax) * .5 * smooth(ys - .07 * H, ys, y) }); }
    return R.concat(gladz(Tb));
  }
  function nogawka(L, off, koniec) {
    const [lx, , lz] = P[`thigh.${L}`], yEnd = koniec ?? LL - thL - shL + .018 * H, R = [];
    const ch = [{ b: 'hips' }, { b: `thigh.${L}`, y: LL, bw: .035 * H }, { b: `shin.${L}`, y: LL - thL, bw: .025 * H }];
    for (let y = LL + .045 * H; y >= yEnd - 1e-6; y -= st) { const x = xsL(L, y), r = Math.max(x.rx, x.rz) + off + .008 * H * smooth(LL - thL, yEnd, y); R.push({ y, cx: lx, cz: lz, rx: r, rz: r, w: wagi(ch, y, -1) }); }
    gladz(R); for (const q of R) q.pos = posl(q.y) * 1.1;
    return R;
  }
  // pośladki: wysunięcie tyłu spodni wokół stawu biodrowego (szczyt tuż pod nim, niżej fałda)
  const posl = y => .024 * H * (1 + .4 * t) * Math.exp(-(((y - (LL + .012 * H)) / (y < LL + .012 * H ? .038 * H : .06 * H)) ** 2));
  function miednica(off) {
    const R = [], y1 = LL - .4 * pL;
    for (let y = ySp + .006 * H; y > y1 + .03 * H; y -= st) { const x = xsT(y); R.push({ y, cx: 0, cz: x.cz, rx: x.rx + off, rz: x.rz + off, w: wagi(chT, y, 1), n: 2.3 }); }
    gladz(R);
    // dół zaokrąglony jak miska, chowa się w nogawkach (bez płaskiego dna z krawędzią)
    const L0 = R[R.length - 1], yb = L0.y;
    for (let i = 1; i <= 8; i++) { const a = i / 8 * PI / 2, c = Math.cos(a) ** .9; R.push({ y: yb - .045 * H * Math.sin(a), cx: 0, cz: L0.cz * c, rx: Math.max(.004 * H, L0.rx * c), rz: Math.max(.004 * H, L0.rz * c), w: [['hips', 1]], n: 2 }); }
    for (const q of R) { q.pos = posl(q.y); q.rowek = true; }
    return R;
  }

  const U = s.ubrania, o1 = .005 * H, o2 = .013 * H, rury = [], sztywne = [], ukryj = new Set(), ukryjZ = new Set();
  const both = f => ['L', 'R'].forEach(f);
  if (U.spodnie.on) {
    // typ: 'dlugie' (domyślnie), 'krotkie' (spodenki nad kolano), 'majtki' (sama bielizna); mapa = tekstura materiału
    const c = U.spodnie.kolor, mapa = U.spodnie.mapa, typ = U.spodnie.typ || 'dlugie';
    rury.push({ rings: miednica(o1 * .8), kolor: c, mapa, czesc: 'torso' });
    const koniec = typ === 'krotkie' ? LL - thL * .7 : typ === 'majtki' ? LL - .035 * H : undefined;
    const ukr = typ === 'dlugie' ? ['thigh', 'shin'] : [];      // krótkie spodenki i majtki: udo widać spod nogawki aż do kolana
    both(L => { rury.push({ rings: nogawka(L, typ === 'majtki' ? o1 * .5 : o1, koniec), kolor: c, mapa, czesc: 'leg' + L }); ukr.forEach(x => { ukryj.add(`${x}.${L}`); ukryjZ.add(`${x}.${L}`); }); if (typ !== 'dlugie') ukryjZ.add(`thigh.${L}`); });
    ukryj.add('hips');
  }
  if (U.koszulka.on) {
    const c = U.koszulka.kolor, mapa = U.koszulka.mapa; rury.push({ rings: tulow(LL + .55 * pL, o1, .004 * H), kolor: c, mapa, czesc: 'torso' });
    // rekawy: 'dlugie' (bluza) do nadgarstka, domyślnie krótki rękaw
    const dl = U.koszulka.rekawy === 'dlugie';
    both(L => { rury.push({ rings: rekaw(L, dl ? P[`hand.${L}`][1] + .012 * H : P[`upper_arm.${L}`][1] - .5 * uaL, o1 + .002 * H, .005 * H), kolor: c, mapa, czesc: 'arm' + L });
      (dl ? ['upper_arm', 'forearm'] : ['upper_arm']).forEach(x => { ukryjZ.add(`${x}.${L}`); if (dl) ukryj.add(`${x}.${L}`); }); });
    ['chest', 'spine'].forEach(x => { ukryj.add(x); ukryjZ.add(x); });
  }
  if (U.kurtka.on) {
    const c = U.kurtka.kolor, ph0 = .04 * PI;
    // kurtka w jednym kawałku: przody poniżej klatki są wolne (fizyka), reszta idzie za ciałem
    rury.push({ rings: tulow(LL + .4 * pL, o2, .008 * H), kolor: c, czesc: 'torso', phi0: ph0, phiL: TAU - 2 * ph0, fizyka: { yWolne: yCh - .015 * H, kat: .5 * PI } });
    both(L => { rury.push({ rings: rekaw(L, P[`hand.${L}`][1] + .012 * H, o2 * 1.2, .008 * H), kolor: c, czesc: 'arm' + L }); ['upper_arm', 'forearm'].forEach(x => { ukryj.add(`${x}.${L}`); ukryjZ.add(`${x}.${L}`); }); });
  }
  if (U.buty.on) both(L => {
    sztywne.push({ kosc: `foot.${L}`, y0: -.008 * H, len: .168 * H, r0: .026 * H, r1: .031 * H, bulge: .006 * H, sx: 1.18, sz: .66, rotX: PI / 2, pos: [0, -anH + .013 * H, -.05 * H], p: 4, kolor: U.buty.kolor });
    ukryj.add(`foot.${L}`);
  });
  const znaki = [];
  if (s.znaki.tatuaz) znaki.push({ typ: 'tatuaz', kosc: 'forearm.R', pos: [0, -.06 * H, (rf0 + rf1) / 2 + .001 * H], rozmiar: .045 * H });
  return { H, k, kosci, seg, zawiasy, rury, sztywne, ukryj, ukryjZ, znaki, wym: { LL, anH, thL, shL, uaL, faL, rt0, rt1, rs0, rs1, ra0, ra1, rf0, rf1, cw, cd, ww, wd, pw, pd, pL, wL, cL, nL, neckR, o1, o2 } };
}

// ---- głowa: kula odkształcana w czaszkę, żuchwę i twarz; włosy, zarost i czapka jako powłoki
function glowa(H, tw, o) {
  const NR = o.NR || 90, NC = o.NC || 120, A = .043 * H * tw.szer, B = .065 * H, C = .056 * H, CY = .052 * H, CZ = .01 * H;
  const n = (NR + 1) * (NC + 1), pos = new Float32Array(n * 3), uni = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  const er = .33 * tw.oczyR;
  function ksztalt(x, y, z) {
    let X = x, Y = y < 0 ? y * tw.dl * .92 : y, Z = z;
    X *= 1 - smooth(-.15, -1, y) ** 1.4 * (1 - .8 * tw.zuchwa) * (.45 + .55 * smooth(-.3, .7, z));     // żuchwa zwęża się do brody
    Z *= 1 - .22 * smooth(-.1, -.6, y) * smooth(.1, -.6, z);                                   // potylica schodzi do karku
    Z *= 1 + .05 * smooth(.1, -.7, z) * smooth(-.2, .5, y);                                    // wypukła potylica
    const jl = (-.5 - .5 * smooth(-.25, .75, z)) * tw.dl * .92; if (Y < jl) Y = jl;               // linia żuchwy
    if (Z > .55) Z = .55 + (Z - .55) * .55;                                                       // płaska twarz
    const f = smooth(.3, .8, z), ax = Math.abs(x), sx = Math.sign(x) || 1;
    let dz = 0, dx = 0;
    dz += .065 * (.4 + tw.brwi) * gs(ax, y, er, .31, .24, .065);                               // łuki brwiowe
    dz -= .11 * gs(ax, y, er, .13, .15, .095);                                                 // oczodoły
    const tN = Math.min(1, Math.max(0, (.2 - y) / .5)), pod = y < -.3 ? Math.exp(-(((y + .3) / .045) ** 2)) : 1;
    dz += tw.nos * (.012 + .17 * tN ** 1.8) * Math.exp(-((x / (.055 + .05 * tN)) ** 2)) * pod;   // grzbiet i czubek nosa
    dz += tw.nos * .07 * gs(ax, y, .09, -.27, .055, .05);                                      // skrzydełka nosa
    dz += .045 * gs(x, y, 0, -.43, .17, .045) + .05 * gs(x, y, 0, -.56, .15, .05) - .035 * gs(x, y, 0, -.5, .17, .014); // usta
    dz += .07 * tw.broda * gs(x, y, 0, -.86, .2, .1);                                          // podbródek
    const bok = smooth(.15, .6, ax) * smooth(-.3, .5, z);
    dx += sx * .07 * tw.policzki * gs(ax, y, .62, -.02, .2, .12) * bok;                        // kości policzkowe
    dz += .03 * tw.policzki * gs(ax, y, .5, -.05, .15, .12);
    dx += sx * .06 * gs(ax, y, .62, -.38, .25, .22) * bok;                                     // pełniejsze policzki
    dx -= sx * .035 * gs(ax, y, .82, .32, .15, .18) * bok;                                     // skronie
    return [X * A + dx * A, Y * B + CY, Z * C + dz * f * C + CZ];
  }
  for (let r = 0; r <= NR; r++) for (let c = 0; c <= NC; c++) {
    const th = r / NR * PI, ph = c / NC * TAU, i = r * (NC + 1) + c;
    const x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
    uni.set([x, y, z], i * 3); pos.set(ksztalt(x, y, z), i * 3); uv.set([c / NC * 2, 1 - r / NR], i * 2);
  }
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const a = r * (NC + 1) + c, b = a + NC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const nrm = normalne(pos, idx, NR, NC);
  // kolory: usta, rumieńce, cienie oczodołów, zarost
  const skin = hexRGB(o.skora), hair = hexRGB(o.wlosy.kolor), col = new Float32Array(n * 3);
  const usta = (x, y) => Math.min(1, gs(x, y, 0, -.43, .16, .04) + gs(x, y, 0, -.56, .14, .045));
  for (let i = 0; i < n; i++) {
    const x = uni[i * 3], y = uni[i * 3 + 1], z = uni[i * 3 + 2], f = smooth(.3, .8, z), ax = Math.abs(x), mL = usta(x, y) * f;
    let c = mix(skin, skin.map((v, j) => v * [1, .62, .62][j]), mL * .8);
    c = mix(c, [.25, .1, .1], gs(x, y, 0, -.5, .15, .012) * f * .8);
    c = mix(c, skin.map((v, j) => v * [1, .8, .78][j]), .35 * gs(ax, y, .45, -.12, .18, .14) * f);
    c = mix(c, skin.map(v => v * .8), .3 * gs(ax, y, er, .1, .14, .08) * f);
    if (o.zarost !== 'brak' && o.zarost !== 'kozia') c = mix(c, hair.map(v => v * .9), .45 * Math.min(1, (smooth(-.12, -.35, y) * smooth(-.4, .2, z) + gs(x, y, 0, -.37, .2, .04) * f) * (1 - Math.min(1, mL * 1.5))));
    col.set(c, i * 3);
  }
  // powłoki: włosy, broda, czapka
  const shells = [], hl = (x, y, z) => { const hf = .42 + (.2 - .42) * smooth(.2, .75, Math.abs(x)); return hf + (-.55 - hf) * smooth(-.05, -.55, z); };
  const shell = (mask, thick, kolor, typ) => {
    const p = new Float32Array(n * 3), e = .0025 * H;
    for (let i = 0; i < n; i++) { const m = mask(uni[i * 3], uni[i * 3 + 1], uni[i * 3 + 2]), d = (thick + e) * m - e; for (let a = 0; a < 3; a++) p[i * 3 + a] = pos[i * 3 + a] + nrm[i * 3 + a] * d; }
    shells.push({ pos: p, kolor, typ });
  };
  let hairT = 0;
  if (o.wlosy.styl !== 'brak') {
    const dl = o.wlosy.styl === 'dluzsze'; hairT = (dl ? .009 : .0035) * H;
    shell((x, y, z) => {
      let l = hl(x, y, z); if (dl) l -= .3 * smooth(.1, -.6, z) + .12 * smooth(.5, .9, Math.abs(x));
      let m = smooth(l, l + .12, y); if (o.wlosy.styl === 'lysiejace') m *= 1 - smooth(.45, .7, y) * smooth(-.4, .1, z);
      return m;
    }, hairT, o.wlosy.kolor, 'wlosy');
  }
  if (o.zarost === 'broda') shell((x, y, z) => { const ax = Math.abs(x), f = smooth(.2, .7, z);
    const m = smooth(-.56, -.72, y) * smooth(-.5, .1, z) + smooth(.5, .75, ax) * smooth(.05, -.25, y) * smooth(-.4, -.1, z) * 0 + smooth(.55, .8, ax) * smooth(.1, -.2, y) * smooth(-.35, 0, z) + gs(x, y, 0, -.365, .19, .03) * f;
    return Math.min(1, m) * (1 - Math.min(1, usta(x, y) * 3)); }, .005 * H, o.wlosy.kolor, 'wlosy');
  // kozia bródka (szpic) z wąsami: wąsy nad ustami, cienkie pasma w kącikach ust, broda zwęża się w szpic pod podbródkiem
  if (o.zarost === 'kozia') shell((x, y, z) => { const ax = Math.abs(x), f = smooth(.2, .7, z);
    const broda = smooth(.24, .1, ax) * smooth(-.6, -.7, y) * smooth(0, .3, z) * (1 + 1.8 * gs(x, y, 0, -.9, .09, .1));
    const wasy = gs(x, y, 0, -.365, .2, .028) * f + .7 * gs(ax, y, .19, -.48, .03, .09) * f;
    return Math.min(2.8, broda + wasy) * (1 - Math.min(1, usta(x, y) * 3)); }, .005 * H, o.zarostKolor || o.wlosy.kolor, 'wlosy');
  if (o.czapka.on) shell((x, y) => smooth(.2, .3, y), hairT + .008 * H, o.czapka.kolor, 'czapka');
  const near = (dx, dy, dz) => { const l = Math.hypot(dx, dy, dz); let bi = 0, bd = -2; for (let i = 0; i < n; i++) { const d = (uni[i * 3] * dx + uni[i * 3 + 1] * dy + uni[i * 3 + 2] * dz) / l; if (d > bd) { bd = d; bi = i; } } return [pos[bi * 3], pos[bi * 3 + 1], pos[bi * 3 + 2]]; };
  const re = .0068 * H * tw.oczyW, ez = Math.sqrt(1 - er * er - .13 * .13), bz = Math.sqrt(1 - er * er - .31 * .31);
  return {
    pos, nrm, uv, idx, col, shells, re,
    oczy: [1, -1].map(s => { const p = near(s * er, .13, ez); return [p[0], p[1], p[2] - .4 * re]; }),
    brwi: [1, -1].map(s => { const p = near(s * er, .31, bz); return [p[0], p[1] + .001 * H, p[2] - .0003 * H]; }),
    uszy: [1, -1].map(s => near(s * .995, -.03, -.1)),
    daszek: o.czapka.on ? near(0, .27, .96) : null,
  };
}
function normalne(pos, idx, NR, NC) {
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const j of [a, b, c]) { nrm[j] += nx; nrm[j + 1] += ny; nrm[j + 2] += nz; }
  }
  const W = NC + 1, sum = (list) => { const s = [0, 0, 0]; for (const i of list) for (let a = 0; a < 3; a++) s[a] += nrm[i * 3 + a]; for (const i of list) nrm.set(s, i * 3); };
  for (let r = 0; r <= NR; r++) sum([r * W, r * W + NC]);
  sum([...Array(W).keys()]); sum([...Array(W).keys()].map(c => NR * W + c));
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  return nrm;
}

// =====================================================================
// ADAPTER THREE.JS
// =====================================================================
function tekstura(rys) { const c = document.createElement('canvas'); c.width = c.height = 256; rys(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
const SKORA = tekstura(x => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 40, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(200,120,110,.06)'); gr.addColorStop(1, 'rgba(200,120,110,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(140,90,70,${.03 + Math.random() * .04})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, .5 + Math.random(), 0, TAU); x.fill(); }
});
const MATERIAL = tekstura(x => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, i, 256, 1); x.fillStyle = 'rgba(0,0,0,.035)'; x.fillRect(i, 0, 1, 256); }
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 1); }
});
const matCache = new Map();
const texCache = new Map();
// mapa: adres obrazka z wzorem materiału (np. 'data/tex/....png'); bez mapy zwykła tkanina w kolorze
const tkanina = (k, mapa) => {
  const key = k + '|' + (mapa || '');
  if (!matCache.has(key)) {
    let map = MATERIAL;
    if (mapa) { if (!texCache.has(mapa)) { const t = new THREE.TextureLoader().load(mapa); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.6, .6); texCache.set(mapa, t); } map = texCache.get(mapa); }
    matCache.set(key, new THREE.MeshStandardMaterial({ map, color: mapa ? 0xffffff : k, roughness: .92, side: THREE.DoubleSide }));
  }
  return matCache.get(key);
};
const M_BIALKO = new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: .25 }), M_ZRENICA = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: .2 });
const SPH = new THREE.SphereGeometry(1, 20, 14); SPH.userData.wspolna = true;

function profil(sh) {
  const N = 22, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector2(Math.max(rAt(sh, t), 1e-4), sh.dir === 'down' ? sh.y0 - t * sh.len : sh.y0 + t * sh.len)); }
  if (sh.dir === 'down') pts.reverse();
  return pts;
}
function bryla(sh, mat) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profil(sh), 28), mat);
  m.scale.set(sh.sx || 1, 1, sh.sz || 1);
  if (sh.pos) m.position.set(...sh.pos); else if (sh.z) m.position.z = sh.z;
  if (sh.rotX) m.rotation.x = sh.rotX;
  m.castShadow = m.receiveShadow = true; return m;
}
// zawias: zaokrąglony bęben z rowkiem + kołki po bokach
function zawias(j, H, mat, matKolek) {
  const g = new THREE.Group(), h = j.dl / 2, f = Math.min(j.r, h) * .35, pts = [new THREE.Vector2(1e-4, -h)];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; pts.push(new THREE.Vector2(j.r - f + f * Math.sin(a), -h + f - f * Math.cos(a))); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; pts.push(new THREE.Vector2(j.r - f + f * Math.cos(a), h - f + f * Math.sin(a))); }
  pts.push(new THREE.Vector2(1e-4, h));
  const beben = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat); beben.castShadow = beben.receiveShadow = true; g.add(beben);
  const rowek = new THREE.Mesh(new THREE.TorusGeometry(j.r * 1.002, .0012 * H, 6, 28), matKolek); rowek.rotation.x = PI / 2; g.add(rowek);
  if (j.os !== 'y') for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(j.r * .32, j.r * .32, .003 * H, 16), matKolek); k.position.y = s * h; g.add(k); }
  if (j.os === 'x') g.rotation.z = PI / 2; else if (j.os === 'z') g.rotation.x = PI / 2;
  if (j.sx) g.scale.set(j.sx, 1, 1);
  if (j.dy) g.position.y = j.dy;
  return g;
}
// zawias z części kończyn: koniec części wyżej ma dwa ucha, część niżej wchodzi między nie językiem; wspólna oś i kołki
function zawiasUcho(j, H, mat, matK, child) {
  // staw jak kość: zaokrąglona bryła podzielona na trzy plastry (dwa ucha części wyżej, język części niżej)
  const parent = child.parent, R = j.r * .92, wm = R * .75, gap = .0016 * H;
  const plaster = (r, a0, a1) => { const pts = [new THREE.Vector2(1e-4, a0)];
    for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12; pts.push(new THREE.Vector2(Math.max(1e-4, Math.sqrt(Math.max(0, r * r - a * a))), a)); }
    pts.push(new THREE.Vector2(1e-4, a1)); return new THREE.LatheGeometry(pts, 28); };
  const orient = g => { if (j.os === 'x') g.rotation.z = PI / 2; else g.rotation.x = PI / 2; };
  const gp = new THREE.Group(); gp.position.copy(child.position); orient(gp); parent.add(gp);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(plaster(R, s > 0 ? wm / 2 + gap : -R, s > 0 ? R : -wm / 2 - gap), mat); m.castShadow = m.receiveShadow = true; gp.add(m);
    const k = new THREE.Mesh(SPH, matK); k.scale.set(R * .16, R * .05, R * .16); k.position.y = s * R * .99; gp.add(k);
  }
  const gc = new THREE.Group(); orient(gc); child.add(gc);
  const t = new THREE.Mesh(plaster(R * .985, -wm / 2, wm / 2), mat); t.castShadow = t.receiveShadow = true; gc.add(t);
}
function dlon(H, k, side, mat) {
  const G = [], q = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
  const palm = new THREE.SphereGeometry(1, 20, 16), p = palm.attributes.position, sp = v => Math.sign(v) * Math.abs(v) ** .62;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, sp(x) * .0085 * H * k * (1 - .25 * Math.max(0, -y)), y * .029 * H - .03 * H, sp(z) * .024 * H * k); }
  palm.computeVertexNormals(); G.push(palm);
  const kl = new THREE.SphereGeometry(1, 14, 10); kl.scale(.0075 * H * k, .017 * H, .009 * H * k); kl.translate(-side * .0035 * H * k, -.025 * H, .013 * H * k); G.push(kl);
  const czlon = (start, dir, L, r) => { const c = new THREE.CapsuleGeometry(r, Math.max(.001, L - r), 4, 10); c.translate(0, -L / 2, 0); q.setFromUnitVectors(DOWN, dir); c.applyQuaternion(q); c.translate(start.x, start.y, start.z); G.push(c); return start.clone().addScaledVector(dir, L); };
  const zf = [.0165, .0055, -.0055, -.0165], lf = [.042, .046, .043, .034], r = .0051 * H * k;
  zf.forEach((z, i) => {
    const a1 = .18 + i * .04, a2 = a1 + .38 + i * .05, L = lf[i] * H;
    let s = new THREE.Vector3(0, -.054 * H, z * H * k);
    s = czlon(s, new THREE.Vector3(-side * Math.sin(a1), -Math.cos(a1), (i - 1.5) * .03).normalize(), .55 * L, r);
    czlon(s, new THREE.Vector3(-side * Math.sin(a2), -Math.cos(a2), (i - 1.5) * .04).normalize(), .45 * L, r * .88);
  });
  let s = new THREE.Vector3(-side * .003 * H * k, -.02 * H, .019 * H * k);
  s = czlon(s, new THREE.Vector3(-side * .4, -.6, .65).normalize(), .026 * H, .0062 * H * k);
  czlon(s, new THREE.Vector3(-side * .55, -.78, .3).normalize(), .021 * H, .0056 * H * k);
  const m = new THREE.Mesh(mergeGeometries(G), mat); m.castShadow = m.receiveShadow = true; return m;
}
function uchoGeo(H, sc, side) {
  const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = x > 0 ? x - 1.5 * x * gs(y, z, -.05, -.05, .6, .6) : x;
    p.setXYZ(i, side * X * .0045 * H * sc, y * .018 * H * sc, z * (.78 + .22 * (y + 1) / 2) * .012 * H * sc);
  }
  g.computeVertexNormals(); return g;
}
function glowaMesh(def, s, mSk, opc = {}) {
  const H = def.H, d = glowa(H, s.twarz, { skora: s.skora, wlosy: s.wlosy, zarost: s.zarost, zarostKolor: s.zarostKolor, czapka: s.ubrania.czapka, NR: opc.glowaNR, NC: opc.glowaNC }), grp = new THREE.Group(), c = new THREE.Color();
  const lin = new Float32Array(d.col.length);
  for (let i = 0; i < d.col.length; i += 3) { c.setRGB(d.col[i], d.col[i + 1], d.col[i + 2], THREE.SRGBColorSpace); lin[i] = c.r; lin[i + 1] = c.g; lin[i + 2] = c.b; }
  const geo = (pos, nrm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setIndex(d.idx); if (nrm) g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); else g.computeVertexNormals(); return g; };
  const hg = geo(d.pos, d.nrm); hg.setAttribute('color', new THREE.BufferAttribute(lin, 3));
  const head = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ map: SKORA, vertexColors: true, roughness: .6 })); head.castShadow = head.receiveShadow = true; grp.add(head);
  for (const sh of d.shells) { const m = new THREE.Mesh(geo(sh.pos), sh.typ === 'czapka' ? tkanina(sh.kolor) : new THREE.MeshStandardMaterial({ color: sh.kolor, roughness: .95 })); m.castShadow = true; grp.add(m); }
  const mIris = new THREE.MeshStandardMaterial({ color: s.oczy, roughness: .3 }), mBrwi = new THREE.MeshStandardMaterial({ color: s.wlosy.kolor, roughness: .95 }), re = d.re;
  d.oczy.forEach(p => {
    const add = (g, m, sc, dz, rx) => { const o = new THREE.Mesh(g, m); o.scale.set(...sc); o.position.set(p[0], p[1], p[2] + dz); if (rx) o.rotation.x = rx; grp.add(o); };
    add(SPH, M_BIALKO, [re, re, re], 0); add(SPH, mIris, [re * .5, re * .5, re * .16], re * .9); add(SPH, M_ZRENICA, [re * .24, re * .24, re * .1], re * .98);
    add(new THREE.SphereGeometry(1, 20, 8, 0, TAU, 0, 1.05), mSk, [re * 1.1, re * 1.1, re * 1.1], 0, .3);
    add(new THREE.SphereGeometry(1, 20, 6, 0, TAU, PI - .8, .8), mSk, [re * 1.07, re * 1.07, re * 1.07], 0, -.3);
  });
  d.brwi.forEach((p, i) => { const sd = i ? -1 : 1, b = new THREE.Mesh(SPH, mBrwi); b.scale.set(.012 * H, .0014 * H, .0025 * H); b.position.set(...p); b.rotation.set(0, sd * .25, -sd * .12); grp.add(b); });
  d.uszy.forEach((p, i) => {
    const sd = i ? -1 : 1, g = new THREE.Group(), u = new THREE.Mesh(uchoGeo(H, s.twarz.uszy, sd), mSk);
    u.position.set(sd * .002 * H, 0, -.009 * H * s.twarz.uszy); u.castShadow = true; g.add(u);
    g.position.set(...p); g.rotation.set(-.15, -sd * (.15 + .6 * s.twarz.odst), 0); grp.add(g);
  });
  if (d.daszek) { const b = new THREE.Mesh(SPH, tkanina(s.ubrania.czapka.kolor)); b.scale.set(.034 * H, .004 * H, .035 * H); b.position.set(d.daszek[0], d.daszek[1] - .002 * H, d.daszek[2] + .018 * H); b.rotation.x = .15; b.castShadow = true; grp.add(b); }
  grp.userData.oczy = d.oczy;       // pozycje oczu (układ kości głowy): do okularów i nakryć głowy
  return grp;
}
function ruraGeo(r, bi) {
  const M = 32, R = r.rings, phi0 = r.phi0 || 0, phiL = r.phiL || TAU, closed = phiL >= TAU - 1e-6, n = R.length * (M + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), phi = new Float32Array(n), idx = [];
  let v = 0, acc = 0;
  R.forEach((q, i) => {
    if (i) acc += Math.hypot(q.y - R[i - 1].y, q.rx - R[i - 1].rx);
    const w = q.w.slice().sort((a, b) => b[1] - a[1]).slice(0, 4), tot = w.reduce((a, b) => a + b[1], 0);
    for (let j = 0; j <= M; j++, v++) {
      const ph = phi0 + phiL * j / M, e = 2 / (q.n || 2), sn = Math.sin(ph), cs = Math.cos(ph); phi[v] = ph;
      const lx = Math.sign(sn) * Math.abs(sn) ** e * q.rx;
      // pośladki: tył rury (cs < 0) wypchnięty do tyłu; q.pos = wysunięcie [m], q.rowek: rowek pośrodku (miednica)
      const pz = q.pos && cs < 0 ? q.pos * (-cs) ** 1.4 * (q.rowek ? 1 - .8 * Math.exp(-((sn / .2) ** 2)) : 1) : 0;
      pos.set([q.cx + lx, q.y + (q.tx || 0) * lx, q.cz + Math.sign(cs) * Math.abs(cs) ** e * q.rz - pz], v * 3); uv.set([j / M * 7, acc * 8], v * 2);
      w.forEach(([b, x], m) => { si[v * 4 + m] = bi[b]; sw[v * 4 + m] = x / tot; });
    }
  });
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx);
  g.computeVertexNormals(); if (closed) szew(g, R.length, M);
  return { g, M, phi };
}
function szew(g, nR, M) { const nn = g.attributes.normal; for (let i = 0; i < nR; i++) { const a = i * (M + 1), b = a + M, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); } }

// opc: { glowaNR, glowaNC } – gęstość siatki głowy (w grze mniejsza niż w kreatorze)
function zbuduj(def, s, opc = {}) {
  const root = new THREE.Group(), kosci = {}, bones = [];
  for (const [n, p, pos] of def.kosci) { const b = new THREE.Bone(); b.name = n; b.position.set(...pos); (p ? kosci[p] : root).add(b); kosci[n] = b; bones.push(b); }
  const skin = new THREE.Color(s.skora);
  const mSk = new THREE.MeshStandardMaterial({ map: SKORA, color: skin, roughness: .62, side: THREE.DoubleSide });
  const mZ = new THREE.MeshStandardMaterial({ map: SKORA, color: skin.clone().multiplyScalar(.9), roughness: .5 });
  const mK = new THREE.MeshStandardMaterial({ color: skin.clone().multiplyScalar(.55), roughness: .45 });
  for (const q of def.seg) if (!def.ukryj.has(q.kosc)) kosci[q.kosc].add(bryla(q, mSk));
  for (const j of def.zawiasy) if (!def.ukryjZ.has(j.kosc)) { if (j.os === 'y') kosci[j.kosc].add(zawias(j, def.H, mSk, mK)); else zawiasUcho(j, def.H, mSk, mK, kosci[j.kosc]); }
  for (const q of def.sztywne) kosci[q.kosc].add(bryla(q, tkanina(q.kolor)));
  for (const L of ['L', 'R']) kosci[`hand.${L}`].add(dlon(def.H, def.k, L === 'L' ? 1 : -1, mSk));
  const glowaG = glowaMesh(def, s, mSk, opc); kosci.head.add(glowaG);
  // bluza z kapturem: kaptur zdjęty, zwinięty z tyłu na karku; sznurki z przodu
  const K = s.ubrania.koszulka;
  if (K.on && K.kaptur) {
    const H = def.H, w = def.wym, y = w.cL - .012 * H, mk = tkanina(K.kolor), R = w.neckR * 1.9;
    const rol = new THREE.Mesh(new THREE.TorusGeometry(R, .017 * H, 8, 18, PI), mk); rol.rotation.x = -PI / 2 + .25; rol.scale.set(1.15, 1.25, 1); rol.position.set(0, y, -.004 * H);
    const tyl = new THREE.Mesh(SPH, mk); tyl.scale.set(.06 * H, .045 * H, .03 * H); tyl.position.set(0, y - .03 * H, -R * 1.2 - .012 * H); tyl.rotation.x = .3;
    for (const m of [rol, tyl]) { m.castShadow = true; kosci.chest.add(m); }
    if (K.sznurki) { const ms = new THREE.MeshStandardMaterial({ color: K.sznurki, roughness: .7 });
      for (const sx of [1, -1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.0025 * H, .0025 * H, .13 * H, 5), ms); c.position.set(sx * .022 * H, y - .07 * H, w.cd / 2 + .012 * H); c.rotation.z = sx * .05; c.rotation.x = -.12; kosci.chest.add(c); } }
  }
  for (const z of def.znaki) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.rozmiar * .8, z.rozmiar), new THREE.MeshStandardMaterial({ map: TAT, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(...z.pos); kosci[z.kosc].add(m);
  }
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), inv = bones.map(b => b.matrixWorld.clone().invert());
  const plachty = [], ubrania = {};
  for (const r of def.rury) {
    const { g, M, phi } = ruraGeo(r, bi);
    if (r.fizyka) { const pl = zrobPlachte(r, g, M, phi, def); pl.mesh.userData.czesc = r.czesc; plachty.push(pl); continue; }
    const m = new THREE.SkinnedMesh(g, r.skora ? mSk : tkanina(r.kolor, r.mapa)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(skel);
    m.userData.czesc = r.czesc; (ubrania[r.czesc] = ubrania[r.czesc] || []).push(m);
  }
  return { root, kosci, bones, bi, inv, plachty, ubrania, skel, def, glowa: glowaG };
}

// ---- kurtka w jednym kawałku: wierzchołki idą za ciałem (skinning na CPU), a wolne przody liczy fizyka
function zrobPlachte(r, g, M, phi, def) {
  const n = g.attributes.position.count, rest = g.attributes.position.array.slice(), nR = r.rings.length;
  const wolny = new Uint8Array(n), pamiec = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const ring = r.rings[Math.floor(v / (M + 1))], ph = phi[v], kat = Math.min(ph, TAU - ph);
    const f = smooth(r.fizyka.yWolne, r.fizyka.yWolne - .04 * def.H, ring.y) * smooth(r.fizyka.kat + .1, r.fizyka.kat - .1, kat);
    wolny[v] = f > .5 ? 1 : 0; pamiec[v] = .05 + .1 * (1 - f);
  }
  const cons = [], add = (a, b) => cons.push([a, b, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2])]);
  for (let i = 0; i < nR; i++) for (let j = 0; j <= M; j++) {
    const v = i * (M + 1) + j;
    if (j < M) add(v, v + 1); if (i < nR - 1) add(v, v + M + 1);
    if (j < M && i < nR - 1) { add(v, v + M + 2); add(v + 1, v + M + 1); }
    if (j < M - 1) add(v, v + 2); if (i < nR - 2) add(v, v + 2 * (M + 1));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('uv', g.attributes.uv); geo.setIndex(g.index);
  const mesh = new THREE.Mesh(geo, tkanina(r.kolor, r.mapa)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, rest, si: g.attributes.skinIndex.array, sw: g.attributes.skinWeight.array, rings: r.rings, M, n, nR, wolny, pamiec, cons,
    p: geo.attributes.position.array, q: new Float32Array(n * 3), T: new Float32Array(n * 3), C: new Float32Array(nR * 3), o: .013 * def.H };
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), BM = [];
function cele(pl, model) {
  model.bones.forEach((b, i) => { BM[i] = BM[i] || new THREE.Matrix4(); BM[i].multiplyMatrices(b.matrixWorld, model.inv[i]); });
  const skinPt = (x, y, z, o) => { _b.set(0, 0, 0); for (let m = 0; m < 4; m++) { const w = pl.sw[o + m]; if (w) { _a.set(x, y, z).applyMatrix4(BM[pl.si[o + m]]); _b.addScaledVector(_a, w); } } return _b; };
  pl.rings.forEach((q, j) => { const v = skinPt(q.cx, q.y, q.cz, j * (pl.M + 1) * 4); pl.C.set([v.x, v.y, v.z], j * 3); });
  for (let v = 0; v < pl.n; v++) { const t = skinPt(pl.rest[v * 3], pl.rest[v * 3 + 1], pl.rest[v * 3 + 2], v * 4); pl.T.set([t.x, t.y, t.z], v * 3); }
}
function startPlachty(pl, model) { cele(pl, model); pl.p.set(pl.T); pl.q.set(pl.T); pl.mesh.geometry.attributes.position.needsUpdate = true; pl.mesh.geometry.computeVertexNormals(); }
function krokPlachty(pl, model, dt) {
  cele(pl, model);
  const { p, q, T, C, wolny, pamiec, cons, n, M } = pl, g = -9.8 * dt * dt;
  const uda = ['thigh.L', 'thigh.R'].filter(k => !model.kosci[k].userData.off).flatMap(k => [.25, .6].map(f => new THREE.Vector3(0, -model.def.wym.thL * f, 0).applyMatrix4(model.kosci[k].matrixWorld)));
  const rU = model.def.wym.rt0 + pl.o;
  for (let v = 0; v < n; v++) {
    const j = v * 3;
    if (!wolny[v]) { for (let a = 0; a < 3; a++) q[j + a] = p[j + a] = T[j + a]; continue; }
    for (let a = 0; a < 3; a++) { const vel = (p[j + a] - q[j + a]) * .975; q[j + a] = p[j + a]; p[j + a] += vel; }
    p[j + 1] += g;
  }
  for (let it = 0; it < 8; it++) {
    for (const [a, b, L] of cons) {
      const wa = wolny[a], wb = wolny[b], s = wa + wb; if (!s) continue;
      const ja = a * 3, jb = b * 3, dx = p[jb] - p[ja], dy = p[jb + 1] - p[ja + 1], dz = p[jb + 2] - p[ja + 2], d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - L) / d;
      p[ja] += dx * k * wa / s; p[ja + 1] += dy * k * wa / s; p[ja + 2] += dz * k * wa / s;
      p[jb] -= dx * k * wb / s; p[jb + 1] -= dy * k * wb / s; p[jb + 2] -= dz * k * wb / s;
    }
    for (let v = 0; v < n; v++) {
      if (!wolny[v]) continue;
      const j = v * 3, c = Math.floor(v / (M + 1)) * 3;
      // nie wchodzi w ciało: punkt nie może być bliżej osi niż jego miejsce na ciele
      let nx = T[j] - C[c], nz = T[j + 2] - C[c + 2]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const d = (p[j] - T[j]) * nx + (p[j + 2] - T[j + 2]) * nz; if (d < 0) { p[j] -= nx * d; p[j + 2] -= nz * d; }
      for (const u of uda) {
        const ex = p[j] - u.x, ey = p[j + 1] - u.y, ez = p[j + 2] - u.z, e = Math.hypot(ex, ey, ez);
        if (e < rU) { const s = rU / (e || 1e-6); p[j] = u.x + ex * s; p[j + 1] = u.y + ey * s; p[j + 2] = u.z + ez * s; }
      }
      for (let a = 0; a < 3; a++) p[j + a] += (T[j + a] - p[j + a]) * pamiec[v];
    }
  }
  pl.mesh.geometry.attributes.position.needsUpdate = true; pl.mesh.geometry.computeVertexNormals();
}
const TAT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = '#1d2c52'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(64, 14); x.lineTo(64, 106); x.moveTo(40, 34); x.lineTo(88, 34); x.moveTo(24, 72); x.quadraticCurveTo(64, 128, 104, 72); x.stroke();
  x.beginPath(); x.arc(64, 14, 8, 0, TAU); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

// ---- ruch: pozy w kątach, zawsze przycinane do limitów zawiasów
function ustawPoze(kosci, poza) {
  for (const [n, b] of Object.entries(kosci)) {
    const r = poza[n] || [0, 0, 0], l = LIMITY[n];
    b.rotation.set(l ? Math.min(l[1], Math.max(l[0], r[0])) : r[0], r[1], l ? Math.min(l[3], Math.max(l[2], r[2])) : r[2]);
  }
}
function poza(tryb, t, s, def) {
  const P = {}, sin = Math.sin, H = def.H;
  let hipsY = def.wym.LL;
  if (tryb === 'idzie') {
    const ph = t * 5.2, A = s.znaki.utykanie ? [1, .65] : [1, 1];
    for (const [i, L] of [[0, 'L'], [1, 'R']]) {
      const ps = ph + i * PI, a = A[i];
      P[`thigh.${L}`] = [-sin(ps) * .45 * a, 0, 0];
      P[`shin.${L}`] = [.1 + .9 * a * a * Math.max(0, sin(ps + 1.2)), 0, 0];
      P[`foot.${L}`] = [-.15 * sin(ps + .6), 0, 0];
      P[`upper_arm.${L}`] = [sin(ps) * .35, 0, (i ? -1 : 1) * .07];
      P[`forearm.${L}`] = [-.3 - .25 * Math.max(0, -sin(ps)), 0, 0];
    }
    hipsY -= .012 * H * sin(ph) ** 2 + (s.znaki.utykanie ? .015 * H * Math.max(0, sin(ph + PI)) : 0);
    P.hips = [0, sin(ph) * .1, s.znaki.utykanie ? -.07 * Math.max(0, sin(ph + PI)) : 0];
    P.chest = [.03, -sin(ph) * .14, 0]; P.spine = [.02, 0, 0];
  } else if (tryb === 'stoi') {
    P.chest = [.03 * sin(t * 1.7), 0, 0];
    P['upper_arm.L'] = [0, 0, .08]; P['upper_arm.R'] = [0, 0, -.08];
    P['forearm.L'] = P['forearm.R'] = [-.15, 0, 0];
    P.head = [0, sin(t * .5) * .4, 0];
    P['thigh.L'] = [0, 0, .04]; P['thigh.R'] = [0, 0, -.04];
  } else {
    hipsY += .14 * H;
    let i = 0;
    for (const n of Object.keys(LIMITY)) {
      const l = LIMITY[n]; if (!l) continue; i++;
      const u = .5 + .5 * sin(t * 1.1 + i * .9), v = .5 + .5 * Math.cos(t * .8 + i * 1.3);
      P[n] = [.7 * (l[0] + (l[1] - l[0]) * u), 0, .7 * (l[2] + (l[3] - l[2]) * v)];
    }
  }
  const gb = s.garb, addX = (n, a) => { const r = P[n] || [0, 0, 0]; P[n] = [r[0] + a, r[1], r[2]]; };
  addX('spine', .22 * gb); addX('chest', .2 * gb); addX('neck', -.25 * gb); addX('head', -.12 * gb);
  if (tryb !== 'zakres') { addX('thigh.L', -.08 * gb); addX('thigh.R', -.08 * gb); addX('shin.L', .14 * gb); addX('shin.R', .14 * gb); hipsY -= .02 * H * gb; }
  return { P, hipsY };
}


// =====================================================================
// OPISY POSTACI (JSON): domyślny, losowy, Basia
// =====================================================================
const TW0 = { szer: 1, dl: 1, zuchwa: 1, broda: .5, nos: 1, oczyR: 1, oczyW: 1, uszy: 1, odst: .3, policzki: .5, brwi: .5 };
const TW_ZAKRES = { szer: [.88, 1.12], dl: [.9, 1.12], zuchwa: [.75, 1.25], broda: [0, 1], nos: [.6, 1.5], oczyR: [.88, 1.12], oczyW: [.85, 1.2], uszy: [.8, 1.3], odst: [0, 1], policzki: [0, 1], brwi: [0, 1] };
export function opis(o = {}) {
  const b = { wersja: 2, wzrost: 176, tusza: .3, konczyny: 1, barki: 1, biodra: 1, nogi: 1, garb: 0, skora: '#e0b494', oczy: '#5a3a1f', zarost: 'brak',
    twarz: { ...TW0 }, wlosy: { styl: 'krotkie', kolor: '#2a1a10' }, znaki: { utykanie: false, tatuaz: false },
    ubrania: { koszulka: { on: true, kolor: '#b8b0a0' }, spodnie: { on: true, kolor: '#2b3550' }, kurtka: { on: false, kolor: '#55603a' }, czapka: { on: false, kolor: '#3a3328' }, buty: { on: true, kolor: '#2a2420' } } };
  return { ...b, ...o, twarz: { ...b.twarz, ...o.twarz }, wlosy: { ...b.wlosy, ...o.wlosy }, znaki: { ...b.znaki, ...o.znaki }, ubrania: { ...b.ubrania, ...o.ubrania } };
}
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const KOL = ['#5a6b3a', '#7a2e2e', '#2e4a7a', '#6b5a3a', '#8a8a80', '#3d3d45', '#9a6a2a', '#4f2f5a', '#b8b0a0', '#e8e4da'];
const KOLS = ['#2b3550', '#3a3328', '#222222', '#4a4a42', '#3b2a1f'];
const SKORY = ['#f1cdb3', '#e8bfa3', '#e0b494', '#d0a07e', '#b07a58', '#8a5a3c'];
const WLOSY = ['#2a1a10', '#4a3020', '#111111', '#8a6a3a', '#9a9a9a', '#5a3a1a', '#c8a060'];
const OCZY = ['#5a3a1f', '#3a5a8a', '#4a6a3a', '#6a5a3a', '#2a1a10'];
export const losujTwarz = () => Object.fromEntries(Object.entries(TW_ZAKRES).map(([k, [a, b]]) => [k, +(a + (b - a) * (.5 + (Math.random() + Math.random() - 1) * .5)).toFixed(2)]));
export function losowyOpis() {
  return opis({ wzrost: Math.round(rnd(158, 194)), tusza: +rnd(0, .8).toFixed(2), konczyny: +rnd(.8, 1.25).toFixed(2), barki: +rnd(.85, 1.2).toFixed(2),
    biodra: +rnd(.85, 1.2).toFixed(2), nogi: +rnd(.94, 1.06).toFixed(2), garb: Math.random() < .2 ? +rnd(.2, .7).toFixed(2) : 0,
    skora: pick(SKORY), oczy: pick(OCZY), twarz: losujTwarz(), zarost: pick(['brak', 'brak', 'kilkudniowy', 'broda', 'kozia']),
    wlosy: { styl: pick(['krotkie', 'krotkie', 'lysiejace', 'dluzsze', 'brak']), kolor: pick(WLOSY) },
    znaki: { utykanie: Math.random() < .15, tatuaz: Math.random() < .25 },
    ubrania: { koszulka: { on: true, kolor: pick(KOL) }, spodnie: { on: true, kolor: pick(KOLS) }, kurtka: { on: Math.random() < .45, kolor: pick(KOL) },
      czapka: { on: Math.random() < .3, kolor: pick(KOLS) }, buty: { on: true, kolor: pick(['#2a2420', '#1a1a1a', '#5a3a22']) } } });
}
// Basia: niska, gruba, czarne spodnie, biała koszulka z krótkim rękawem, czarne włosy, pulchna głowa, wyłupiaste oczy
export const BASIA = opis({ wzrost: 152, tusza: .8, konczyny: 1.05, barki: .86, biodra: 1.22, nogi: .94, skora: '#e8b89a', oczy: '#2a1a10',
  wlosy: { styl: 'dluzsze', kolor: '#0b0b0b' }, twarz: { szer: 1.12, dl: .94, zuchwa: .85, nos: .85, oczyW: 1.2, broda: .2, brwi: .2, uszy: .9, odst: .1, policzki: .2 },
  ubrania: { koszulka: { on: true, kolor: '#f2f2ee' }, spodnie: { on: true, kolor: '#161616' }, buty: { on: true, kolor: '#2a2a2a' } } });

// =====================================================================
// STREFY TRAFIEŃ: niewidoczne kapsuły na kościach (do raycastu w grze), z nazwą części ciała
// =====================================================================
const M_STREFA = new THREE.MeshBasicMaterial({ visible: false });
// zwalnia geometrię postaci (bez wspólnych brył)
export function zwolnij(o) { o.traverse(m => { if (m.geometry && !m.geometry.userData.wspolna) m.geometry.dispose(); }); }
export const CZESC_KOSCI = { hips: 'torso', spine: 'torso', chest: 'torso', neck: 'head', head: 'head' };
for (const L of ['L', 'R']) { for (const k of ['upper_arm', 'forearm', 'hand']) CZESC_KOSCI[`${k}.${L}`] = 'arm' + L; for (const k of ['thigh', 'shin', 'foot']) CZESC_KOSCI[`${k}.${L}`] = 'leg' + L; }
export function strefyTrafien(model) {
  const w = model.def.wym, H = model.def.H, o = w.o2, out = [];
  const kaps = (kosc, r, len, y, sx = 1, sz = 1, z = 0, rotX = 0) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.001, len - 2 * r), 3, 8), M_STREFA);
    m.position.set(0, y, z); m.scale.set(sx, 1, sz); m.rotation.x = rotX; m.userData.strefa = CZESC_KOSCI[kosc];
    model.kosci[kosc].add(m); out.push(m); return m;
  };
  kaps('hips', w.pd / 2 + o, 1.2 * w.pL, .25 * w.pL, w.pw / w.pd);
  kaps('spine', w.wd / 2 + o, w.wL + .02 * H, w.wL / 2, w.ww / w.wd, 1, w.wd * .1);
  kaps('chest', w.cd / 2 + o, w.cL + .02 * H, w.cL / 2, w.cw / w.cd);
  kaps('neck', w.neckR + o, w.nL + .04 * H, w.nL / 2);
  { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M_STREFA); m.scale.set(.055 * H, .075 * H, .068 * H); m.position.set(0, .05 * H, .008 * H); m.userData.strefa = 'head'; model.kosci.head.add(m); out.push(m); }
  for (const L of ['L', 'R']) {
    kaps(`upper_arm.${L}`, w.ra0 + o, w.uaL + .02 * H, -w.uaL / 2);
    kaps(`forearm.${L}`, w.rf0 + o, w.faL + .02 * H, -w.faL / 2);
    kaps(`hand.${L}`, .022 * H, .1 * H, -.045 * H, .7);
    kaps(`thigh.${L}`, w.rt0 + w.o1, w.thL + .03 * H, -w.thL / 2);
    kaps(`shin.${L}`, w.rs0 + w.o1, w.shL + .02 * H, -w.shL / 2);
    kaps(`foot.${L}`, .03 * H, .17 * H, -w.anH + .015 * H, 1.2, 1, .04 * H, PI / 2);
  }
  return out;
}

export { LIMITY, SZKIELET, generuj, zbuduj, startPlachty, krokPlachty, ustawPoze, poza };
