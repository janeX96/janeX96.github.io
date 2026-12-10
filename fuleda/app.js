import * as THREE from 'three';
import { createFps } from './fps.js';
import { createCar } from './car.js';
import * as OK from './okolica.js';
import { buildMieszkanie, carveScene, SPLIT, LIFT, EXT, EXS, EYT, WARP, UNWARP, WARP_REGION, liftExt, kw } from './mieszkanie.js';
import { buildDzialka } from './dzialka.js';
import * as POST from './postacie.js';
import { buildTestowa, kartkaTestMode, plakatWanted } from './testowa.js';
import { createNet, roomFromUrl, newRoom, roomLink, MAX_PLAYERS } from './net.js';
import { createKreator } from './kreator.js';

const MUTE = new URLSearchParams(location.search).has('cisza');   // ?cisza = bez dźwięku (testy)
const STARE = new URLSearchParams(location.search).has('stare');  // ?stare = postacie z nagrania w starym wyglądzie (porównanie)

const $ = id => document.getElementById(id);
const get = async (url, kind) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return kind === 'json' ? r.json() : r.arrayBuffer();
};

// Janek 9.12.2026: budynek dłuższy o EXT w stronę tarasu i głębszy o EYT w stronę tyłu. Świat przy domu przeliczany przez
// WARP (dawny punkt → nowy) / UNWARP z mieszkanie.js; dalsza okolica (studnia, komórki, drogi) zostaje na miejscu.
const warpD = (x, y) => { const [nx, ny] = WARP(x, y); return [nx - x, ny - y]; };
const inRegion = (x0, x1, y0, y1) => !(x1 <= EXS && y1 <= 14.5) && x1 > WARP_REGION[0] && x0 < WARP_REGION[1] && y1 > WARP_REGION[2] && y0 < WARP_REGION[3];
async function main() {
  // kreator postaci na ekranie startowym (działa już w trakcie wczytywania); zmiana postaci idzie też do gry sieciowej
  const kreator = createKreator(document.getElementById('kreator'), { onChange: o => net?.setOpis(o) });
  const S = await get('data/scene.json', 'json');
  const [geo, animBuf, walkBuf] = await Promise.all(['geometry', 'anim', 'walk'].map(n => get(`data/${n}.bin`)));

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const SKY = new THREE.Color().setRGB(0.020, 0.030, 0.070);
  scene.background = SKY;
  scene.fog = new THREE.Fog(SKY, 70, 900);
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.08, 2500);
  camera.rotation.order = 'YXZ';
  scene.add(camera);   // strzelba jest przyczepiona do kamery
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // ---- materiały
  const loader = new THREE.TextureLoader();
  const mats = S.materials.map(m => {
    const mat = new THREE.MeshStandardMaterial({ roughness: Math.max(0.15, m.rough), side: THREE.DoubleSide });
    mat.color.setRGB(...m.color);
    if (m.map) {
      const t = loader.load('data/' + m.map);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
      mat.map = t;
    }
    if (m.emissive) { mat.emissive.setRGB(...m.emissive); mat.emissiveIntensity = m.emissiveK; }
    // okno na dole (firanka): było prawie białe; ciemniej i cieplej, jak okna mieszkania na górze
    if (m.name === 'M_curtain') { mat.color.setRGB(.3, .24, .16); mat.emissive.setRGB(1, .72, .45); mat.emissiveIntensity = .38; }
    if (m.opacity) { mat.transparent = true; mat.opacity = m.opacity; mat.depthWrite = false; }
    if (m.nofog || m.name === 'M_moonpath') mat.fog = false;
    return mat;
  });

  // ---- siatki
  const view = (Type, [off, n]) => new Type(geo, off, n);
  const nBones = S.anim.bones;
  let base = 0;
  const envMeshes = [];  // całe otoczenie (także szyby), do poprawek przy wczytaniu
  const statics = [];   // tylko otoczenie zatrzymuje pociski; postacie z nagrania nie są celem
  const DETAL_RIG = /^(M_Senior_belt|M_Sztygard_pants)$/;   // skarpety z oryginału usunięte (wystawały z manekina); spodnie Sztygara z oryginału, odsunięte od nóg
  const DETAL_KOSC = /^(M_print_red|M_\w+_lens2|M_\w+_frame2|M_L_Lukasz_hat)$/;
  const origOczy = [], detale = [];
  const skeletons = S.chars.map(c => {
    const bones = Array.from({ length: c.bones }, () => { const b = new THREE.Bone(); scene.add(b); return b; });
    const sk = { bones, base, skeleton: new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), morphs: [] };
    base += c.bones;
    return sk;
  });
  for (const m of S.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, m.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(view(Float32Array, m.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(view(Float32Array, m.uv), 2));
    g.setIndex(new THREE.BufferAttribute(view(Uint32Array, m.index), 1));
    let mesh;
    if (m.char === null) {
      mesh = new THREE.Mesh(g, mats[m.mat]);
      mesh.receiveShadow = true;
      mesh.name = S.materials[m.mat].name; envMeshes.push(mesh);
      if (!mats[m.mat].transparent) statics.push(mesh);
    } else {
      // postacie z nagrania: zamiast siatek z Blendera manekiny z postacie.js (niżej). Z oryginału zostają szczegóły:
      // na kościach rigu (opuszczone spodnie Sztygarda, pasek, skarpety) albo przeniesione na manekina (napis, okulary, kapelusz, sznurki)
      const nm = S.materials[m.mat].name;
      if (!STARE) {
        if (nm === 'M_eyewhite') {     // środek oczu oryginału: punkt odniesienia dla okularów i kapelusza
          const P = view(Float32Array, m.p), e = origOczy[m.char] = origOczy[m.char] || { L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
          for (let i = 0; i < P.length; i += 3) { const o = P[i] > 0 ? e.L : e.R; o[0] += P[i]; o[1] += P[i + 1]; o[2] += P[i + 2]; o[3]++; }
          continue;
        }
        if (/^M_J_Janek_(lens2|frame2)$/.test(nm)) continue;     // Janek bez okularów na czole
        if (DETAL_KOSC.test(nm)) {
          g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, m.p).slice(), 3));
          let mat = mats[m.mat];
          if (nm === 'M_L_Lukasz_lens2') { mat = mat.clone(); mat.transparent = true; mat.opacity = .45; mat.depthWrite = false; }   // szkła Łukasza lekko przezroczyste
          detale.push({ mesh: new THREE.Mesh(g, mat), char: m.char, kosc: view(Uint8Array, m.si)[0], nm });
          continue;
        }
        if (!DETAL_RIG.test(nm)) continue;
      }
      if (nm === 'M_Sztygard_pants') {   // opuszczone spodnie: odsunięte o 2,2 cm wzdłuż normalnych, żeby grubsze nogi manekina nie przebijały materiału
        const P = view(Float32Array, m.p).slice(), N = view(Float32Array, m.n);
        for (let i = 0; i < P.length; i++) P[i] += N[i] * .022;
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        mats[m.mat].side = THREE.DoubleSide;
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(view(Uint8Array, m.si), 4));
      // Wagi zapisane jako bajty sumują się czasem do 254 lub 256 zamiast 255. Kości są w układzie świata
      // (ok. 11 m od środka), więc 1/255 błędu przesuwało wierzchołek o ~4 cm: stąd „kolce” na szyi.
      const sw = view(Uint8Array, m.sw).slice();
      for (let i = 0; i < sw.length; i += 4) {
        const d = 255 - (sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3]);
        if (d) { let k = i; for (let j = i + 1; j < i + 4; j++) if (sw[j] > sw[k]) k = j; sw[k] += d; }
      }
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
      if (m.m) { g.morphAttributes.position = [new THREE.BufferAttribute(view(Float32Array, m.m), 3)]; g.morphTargetsRelative = true; }
      mesh = new THREE.SkinnedMesh(g, mats[m.mat]);
      mesh.bind(skeletons[m.char].skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false; mesh.castShadow = true;
      if (m.m) skeletons[m.char].morphs.push(mesh);
      mesh.name = S.materials[m.mat].name;
    }
    scene.add(mesh);
  }

  // ---- pod oknem w szczycie z tarasem: jasny krzew sceny (M_flowerbush) wyglądał w nocy jak głaz; usunięty,
  // w tym miejscu gęste krzewy z kwiatkami z okolica.js (Janek 7.12.2026)
  for (const m of envMeshes) {
    if (m.name !== 'M_flowerbush') continue;
    const P = m.geometry.attributes.position.array, I = m.geometry.index.array; let n = 0;
    for (let i = 0; i < I.length; i += 3) {
      let x = 0, y = 0; for (let k = 0; k < 3; k++) { x += P[I[i + k] * 3]; y -= P[I[i + k] * 3 + 2]; }
      x /= 3; y /= 3;
      if (x > 11.4 && x < 13.8 && y > 6.2 && y < 10.4) { I[i] = I[i + 1] = I[i + 2] = 0; n++; }
    }
    if (n) m.geometry.index.needsUpdate = true;
  }

  // ---- światła (noc; wartości dobrane pod przeglądarkę)
  scene.add(new THREE.HemisphereLight(0x8fa4d8, 0x2a2f22, 0.75));
  const moon = new THREE.DirectionalLight(0xbfd1ff, 0.9);
  moon.position.set(18, 20, 14); moon.target.position.set(10, 0, -3);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  moon.shadow.bias = -0.002;
  scene.add(moon, moon.target);
  renderer.shadowMap.enabled = true;
  for (const l of S.lights) {
    if (l.type === 'SUN' || l.name === 'Fill') continue;
    const p = new THREE.PointLight(0xffffff, l.energy * (l.type === 'AREA' ? 0.22 : 0.18) * (l.name === 'WindowGlow' || l.name === 'GableGlow' ? 0.5 : 1), 16, 1.7);
    p.color.setRGB(...l.color); p.position.set(...l.pos);
    if (l.type === 'AREA') p.position.z += 0.35;   // przed ścianą, nie w niej
    scene.add(p);
  }

  // ---- gwiazdy
  {
    const pts = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1200; i++) {
      const a = rnd() * Math.PI * 2, h = 0.08 + rnd() * 1.4, r = 1500;
      pts.push(Math.cos(a) * Math.cos(h) * r, Math.sin(h) * r, Math.sin(a) * Math.cos(h) * r);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xcfd8ff, fog: false })));
  }

  // ---- animacja
  const A = new Int16Array(animBuf, 0, S.anim.frames * nBones * 7);
  const mouth = new Uint8Array(animBuf, A.byteLength);
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const group = new THREE.Vector3();   // miejsce, skąd słychać nagranie
  function pose(t) {
    const x = Math.min(Math.max(t * S.anim.fps, 0), S.anim.frames - 1);
    const i = Math.floor(x), j = Math.min(i + 1, S.anim.frames - 1), f = x - i;
    group.set(0, 0, 0);
    skeletons.forEach((sk, c) => {
      sk.bones.forEach((b, k) => {
        const u = (i * nBones + sk.base + k) * 7, v = (j * nBones + sk.base + k) * 7;
        b.position.set(
          (A[u] + (A[v] - A[u]) * f) / 1000,
          (A[u + 1] + (A[v + 1] - A[u + 1]) * f) / 1000,
          (A[u + 2] + (A[v + 2] - A[u + 2]) * f) / 1000);
        q0.set(A[u + 3], A[u + 4], A[u + 5], A[u + 6]).normalize();
        q1.set(A[v + 3], A[v + 4], A[v + 5], A[v + 6]).normalize();
        b.quaternion.slerpQuaternions(q0, q1, f);
      });
      const o = mouth[i * skeletons.length + c] / 255;
      for (const m of sk.morphs) m.morphTargetInfluences[0] = o;
      // środek postaci = kość bioder (indeks 1) przyłożona do punktu bioder w pozycji spoczynkowej
      const hip = new THREE.Vector3(0, 0.95, 0).applyQuaternion(sk.bones[1].quaternion).add(sk.bones[1].position);
      group.add(hip);
    });
    group.divideScalar(skeletons.length);
    group.y += 0.5;
  }

  // ---- postacie z nagrania jako manekiny (postacie.js): ruch z nagrania przeniesiony kość w kość.
  // Kości w pliku = macierze skórowania (świat * poza * odwrotność spoczynku), więc ich obrót to obrót kości względem pozy
  // spoczynkowej. Manekin w spoczynku ma wszystkie kości bez obrotu, więc dostaje te obroty wprost.
  const AKTOR = {
    Sztygard: { tusza: .45, skora: '#d4ac90', oczy: '#8e97a2', zarost: 'kilkudniowy', wlosy: { styl: 'lysiejace', kolor: '#cdcdca' },
      twarz: { szer: 1.04, dl: 1.06, zuchwa: 1.1, nos: 1.25, policzki: .6, brwi: .7, uszy: 1.15, odst: .4 },     // spodnie opuszczone: zostają z oryginału (na łydkach)
      ubrania: { koszulka: { on: true, kolor: '#e1e1da' }, spodnie: { on: true, typ: 'majtki', kolor: '#e3e3e4' }, buty: { on: false, kolor: '#0065ba' } } },   // sandały i opuszczone spodnie: niżej
    Senior: { tusza: .6, skora: '#d4b397', oczy: '#6a7480', wlosy: { styl: 'krotkie', kolor: '#c0c0c0' },
      twarz: { szer: 1.06, dl: 1.02, zuchwa: .95, nos: 1.3, policzki: .3, broda: .3, uszy: 1.2, odst: .5 },
      ubrania: { koszulka: { on: true, kolor: '#977345' }, spodnie: { on: true, kolor: '#818186' }, buty: { on: true, kolor: '#7c5930' } } },
    J_Janek: { tusza: .2, skora: '#e2c2af', oczy: '#7c654b', zarost: 'kozia', zarostKolor: '#111111', wlosy: { styl: 'krotkie', kolor: '#614b38' },
      twarz: { szer: .96, dl: 1.04, zuchwa: 1, nos: 1.05, policzki: .5, broda: .55, uszy: 1, odst: .3 },
      ubrania: { koszulka: { on: true, kolor: '#e3e3e2' }, spodnie: { on: true, typ: 'krotkie', kolor: '#ffffff', mapa: 'data/tex/M_J_Janek_pants_img.png' }, buty: { on: true, kolor: '#b8b8bd' } } },
    M_Marek: { tusza: .35, skora: '#e2c2af', oczy: '#768e97', zarost: 'kilkudniowy', wlosy: { styl: 'krotkie', kolor: '#8e7355' },
      twarz: { szer: 1.02, dl: 1, zuchwa: 1.15, nos: .95, policzki: .55, broda: .6, brwi: .6 },
      ubrania: { koszulka: { on: true, kolor: '#e3c700', rekawy: 'dlugie', kaptur: true, sznurki: '#0b0b0c' }, spodnie: { on: true, kolor: '#141416' }, buty: { on: true, kolor: '#616165' } } },   // żółta bluza z kapturem, czarne spodnie
    L_Lukasz: { tusza: .25, skora: '#e1bfac', oczy: '#818e81', wlosy: { styl: 'krotkie', kolor: '#93734b' },
      twarz: { szer: .98, dl: 1.08, zuchwa: .9, nos: 1.1, policzki: .4, broda: .45, uszy: 1.05, odst: .2 },
      ubrania: { koszulka: { on: true, kolor: '#ffffff', mapa: 'data/tex/M_L_Lukasz_shirt_img.png' }, spodnie: { on: true, typ: 'krotkie', kolor: '#5d5d61' }, buty: { on: true, kolor: '#73737c' } } },
  };
  const NAZWY = ['hips', 'spine', 'chest', 'neck', 'head', 'upper_arm.L', 'forearm.L', 'hand.L', 'upper_arm.R', 'forearm.R', 'hand.R',
    'thigh.L', 'shin.L', 'foot.L', 'thigh.R', 'shin.R', 'foot.R'];
  const RODZIC = Object.fromEntries(POST.SZKIELET.map(([n, p]) => [n, p]));
  const aktorzy = STARE ? [] : S.chars.map(c => {
    const opis = POST.opis({ wzrost: 178, nogi: 1.067, ...AKTOR[c.name] });
    const model = POST.zbuduj(POST.generuj(opis), opis, { glowaNR: 64, glowaNC: 86 });
    model.root.traverse(m => { if (m.isMesh) m.castShadow = true; });
    scene.add(model.root);
    for (const pl of model.plachty) scene.add(pl.mesh);
    // pozycje spoczynkowe kości manekina (świat), zanim ruszy animacja
    model.root.updateMatrixWorld(true);
    const spocz = n => model.kosci[n].getWorldPosition(new THREE.Vector3());
    return { model, opis, nazwa: c.name, start: true, spocz: { head: spocz('head'), chest: spocz('chest'), neck: spocz('neck') } };
  });
  // ---- Sztygar: sandały zamiast butów (opuszczone spodnie: oryginał z Blendera na rigu, wyżej)
  for (const a of aktorzy) {
    if (a.nazwa !== 'Sztygard') continue;
    const def = a.model.def, H = def.H, w = def.wym, K = a.model.kosci;
    const mSan = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: .8 });
    for (const L of ['L', 'R']) {
      const f = K[`foot.${L}`], fy = -w.anH + .015 * H;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(.066 * H, .011 * H, .166 * H), mSan); pod.position.set(0, -w.anH - .0045 * H, .037 * H);
      const pas = (z, r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .0035 * H, 6, 14, Math.PI), mSan); m.scale.set(.032 * H / r, .0195 * H / r, 1.4); m.position.set(0, fy - .004 * H, z); return m; };
      const pieta = new THREE.Mesh(new THREE.TorusGeometry(.022 * H, .003 * H, 6, 14, Math.PI), mSan); pieta.rotation.x = -Math.PI / 2; pieta.scale.set(1.25, 1, 1); pieta.position.set(0, fy + .004 * H, -.015 * H);
      for (const m of [pod, pas(.07 * H, .022 * H), pas(.025 * H, .024 * H), pieta]) { m.castShadow = true; f.add(m); }
    }
  }
  // szczegóły z oryginału przeniesione na manekina: na kości głowy (wg oczu) albo na przód koszulki (wg szyi)
  for (const d of detale) {
    const a = aktorzy[d.char]; if (!a) continue;
    const P = d.mesh.geometry.attributes.position.array, mod = a.model;
    if (d.kosc === 5) {
      const o = origOczy[d.char], oL = o.L.map(v => v / o.L[3]), oR = o.R.map(v => v / o.R[3]);
      const oc = [0, 1, 2].map(i => (oL[i] + oR[i]) / 2), [n0, n1] = mod.glowa.userData.oczy, h = a.spocz.head;
      const nc = [0, 1, 2].map(i => (n0[i] + n1[i]) / 2 + h.getComponent(i)), sk = Math.abs(n0[0] - n1[0]) / Math.abs(oL[0] - oR[0]);
      const big = /^M_L_Lukasz_(lens2|frame2)$/.test(d.nm) ? 1.3 : 1;      // okulary Łukasza większe
      for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] = nc[k] + (P[i + k] - oc[k]) * sk * big + (k === 2 && big > 1 ? .006 : 0) - h.getComponent(k);
      mod.kosci.head.add(d.mesh);
    } else {
      // przód koszulki manekina na danej wysokości (spoczynek): najdalszy do przodu punkt środka tułowia
      const dy = a.spocz.neck.y - 1.5, front = new Map(), det = new Map(), bin = y => Math.round(y * 100);
      for (const m of mod.ubrania.torso || []) { const Q = m.geometry.attributes.position.array;
        for (let i = 0; i < Q.length; i += 3) if (Math.abs(Q[i]) < .04) { const b = bin(Q[i + 1]); front.set(b, Math.max(front.get(b) ?? -1, Q[i + 2])); } }
      for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .04) { const b = bin(P[i + 1]); det.set(b, Math.max(det.get(b) ?? -1, P[i + 2])); }
      const near = (M, b) => { for (let r = 0; r < 30; r++) { if (M.has(b - r)) return M.get(b - r); if (M.has(b + r)) return M.get(b + r); } return 0; };
      const c = a.spocz.chest;
      for (let i = 0; i < P.length; i += 3) {
        const y = P[i + 1], dz = near(front, bin(y + dy)) + .004 - near(det, bin(y));
        P[i] -= c.x; P[i + 1] = y + dy - c.y; P[i + 2] += dz - c.z;
      }
      mod.kosci.chest.add(d.mesh);
    }
    d.mesh.geometry.attributes.position.needsUpdate = true; d.mesh.geometry.computeBoundingSphere(); d.mesh.castShadow = true;
  }
  const qInv = new THREE.Quaternion(), hipV = new THREE.Vector3();

  // ---- po podniesieniu Sztygara (7:04,5–7:07,5): 5 s później Łukasz puszcza i Sztygar stoi sam; przy „ja tam nie idę”
  // wskazuje okno mieszkania na dole, potem idzie powoli do prawych drzwi (parter). Senior wchodzi pierwszy, reszta idzie za nimi.
  // Ruch liczony z czasu nagrania (działa przewijanie). Czasy w sekundach nagrania.
  const SCENA = { sam: 429.5, wskaz: 431, wskazK: 434.8, przejscie: 1.2 };       // 5 s po początku podnoszenia (7:04,5); 7:11 „ja tam nie idę, tam nie chodzę” (Janek)
  const OKNO = new THREE.Vector3(9.55, 2.1 + LIFT, -6.5);                                 // okno przy rogu, parter (three: z = −y Blendera)
  // Etapy: { t0: start [s], v [m/s], pkt: punkty (x, y Blendera), gora: idzie na poddasze, koniec: 'siedzi' | 'pali', yawK: kierunek na końcu }.
  // 8:20 wchodzą po schodach (Janek); Senior pierwszy otwiera drzwi do salonu; ok. 9:30 (NA_GORE_T) Marek, Łukasz i Janek idą na górę
  // (źródło dźwięku nagrania idzie z nimi): Marek i Łukasz siadają na kanapie, Janek wychodzi na taras i pali czarnego e-papierosa.
  // Nagranie kończy się na 10:00 (KONIEC), dalej były już tylko trzaski; scena trwa dalej na własnym zegarze.
  const KONIEC = Math.min(600, S.anim.duration), NA_GORE_T = 570;
  const NA_GORE = [[7.0, 9.7], [6.9, 8.7], [6.2, 8.6], [5.9, 9.4], [5.88, 10.0], [5.88, 12.85], [7.2, 12.85], [7.4, 11.7], [9.5, 11.7]];   // przez lewe drzwi i schody
  const TRASY = {
    Senior: [{ t0: 492, v: .85, pkt: [[7.6, 5.0], [7.15, 6.6], [7.1, 8.9], [7.1, 9.45], [7.5, 10.6], [7.6, 11.6], [7.65, 12.6], [8.3, 13.6]] }],
    Sztygard: [{ t0: 488.5, v: .42, pkt: [[7.4, 5.0], [7.0, 6.6], [7.0, 8.9], [7.0, 9.45], [7.3, 10.6], [7.55, 12.0], [7.5, 12.9]], chwiej: true }],
    L_Lukasz: [{ t0: 490, v: .42, pkt: [[7.8, 4.7], [7.1, 6.3], [7.0, 8.9], [7.0, 9.6], [7.2, 11.3]] },
      { t0: NA_GORE_T + 3, v: .9, pkt: [[7.0, 10.2], ...NA_GORE, [9.9, 10.0], [10.35, 8.7], [10.95, 8.7]], gora: true, koniec: 'siedzi', yawK: -Math.PI / 2 }],
    J_Janek: [{ t0: 491, v: .45, pkt: [[8.3, 5.0], [7.75, 6.1], [7.4, 8.9], [7.4, 9.6], [7.95, 10.6]] },
      { t0: NA_GORE_T, v: 1.0, pkt: [[7.4, 10.0], ...NA_GORE, [10.9, 11.35], [12.2, 11.35], [13.3, 12.3], [13.75, 12.4]], gora: true, koniec: 'pali', yawK: Math.PI / 2 }],
    M_Marek: [{ t0: 491.5, v: .5, pkt: [[8.6, 4.5], [6.6, 5.8], [6.7, 8.9], [6.8, 9.6], [6.9, 10.1]] },
      { t0: NA_GORE_T + 1.5, v: .9, pkt: [...NA_GORE, [9.9, 10.0], [10.35, 9.5], [10.95, 9.5]], gora: true, koniec: 'siedzi', yawK: -Math.PI / 2 }],
  };
  const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  {   // miejsce i kierunek każdej postaci w chwili SCENA.sam (z nagranej animacji), z tego trasy (etapy łączą się końcami)
    const f = Math.round(SCENA.sam * S.anim.fps), q = new THREE.Quaternion(), p = new THREE.Vector3();
    aktorzy.forEach((a, c) => {
      const et = TRASY[a.nazwa]; if (!et) return;
      const u = (f * nBones + skeletons[c].base + 1) * 7;
      q.set(A[u + 3], A[u + 4], A[u + 5], A[u + 6]).normalize();
      p.set(0, .95, 0).applyQuaternion(q).add(new THREE.Vector3(A[u], A[u + 1], A[u + 2]).divideScalar(1000));
      const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      let start = new THREE.Vector2(p.x, p.z), yaw0 = Math.atan2(fw.x, fw.z);
      a.trasa = et.map(e => {
        const pts = [start, ...e.pkt.map(([x, y]) => { const [nx, ny] = WARP(x, y); return new THREE.Vector2(nx, -ny); })], d = [0];   // WARP: budynek dłuższy i głębszy
        for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + pts[i].distanceTo(pts[i - 1]));
        const n = pts.length - 1, last = pts[n].clone().sub(pts[n - 1]);
        const ig = e.pkt.findIndex(([x, y]) => x === 7.2 && y === 12.85);           // szczyt schodów: dalej już na poddaszu
        const tr = { ...e, pts, d, len: d[n], yaw0, t1: e.t0 + d[n] / e.v, dGora: e.gora && ig >= 0 ? d[ig + 1] : Infinity };
        start = pts[n]; yaw0 = e.yawK ?? Math.atan2(last.x, last.y);
        return tr;
      });
    });
  }
  const naTrasie = (tr, x) => {
    x = Math.min(Math.max(x, 0), tr.len); let i = 1; while (i < tr.d.length - 1 && tr.d[i] < x) i++;
    const u = (x - tr.d[i - 1]) / (tr.d[i] - tr.d[i - 1] || 1); return tr.pts[i - 1].clone().lerp(tr.pts[i], u);
  };
  const katMix = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };
  const qYaw = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), vA = new THREE.Vector3(), qA = new THREE.Quaternion(), DOL = new THREE.Vector3(0, -1, 0);
  const mixP = (A0, A1, u) => { const P = {}; for (const n of new Set([...Object.keys(A0), ...Object.keys(A1)])) { const s0 = A0[n] || [0, 0, 0], s1 = A1[n] || [0, 0, 0]; P[n] = s0.map((v, i) => v + (s1[i] - v) * u); } return P; };
  // e-papieros Janka (czarny), w prawej dłoni, widoczny po wyjściu na taras
  const vape = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .11, 10), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .3, metalness: .4 }));
  { const j = aktorzy.find(a => a.nazwa === 'J_Janek'); if (j) { vape.position.set(-.012, -.075, .035); vape.rotation.x = 1.2; vape.visible = false; j.model.kosci['hand.R'].add(vape); } }
  const dym = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xdfe3e8, transparent: true, opacity: 0, depthWrite: false, roughness: 1 }));
  scene.add(dym);
  function pozaScena(a, t) {
    const et = a.trasa, k = a.model.kosci, def = a.model.def;
    let ei = 0; while (ei < et.length - 1 && t >= et[ei + 1].t0 - .9) ei++;
    const tr = et[ei];
    const x = (t - tr.t0) * tr.v, dist = Math.min(Math.max(x, 0), tr.len);
    const am = x <= 0 || x >= tr.len ? 0 : Math.min(1, x / (tr.v * .6), (tr.len - x) / (tr.v * .6));   // siła kroku (rozpędzanie i hamowanie)
    const st = POST.poza('stoi', t, a.opis, def), id = POST.poza('idzie', dist / .9, a.opis, def);
    let P = mixP(st.P, id.P, am), hipsY = st.hipsY + (id.hipsY - st.hipsY) * am;
    const p = naTrasie(tr, dist), dir = naTrasie(tr, dist + .3).sub(naTrasie(tr, dist - .3));
    let yaw = katMix(tr.yaw0, dir.lengthSq() > 1e-6 ? Math.atan2(dir.x, dir.y) : tr.yaw0, sm(tr.t0 - .3, tr.t0 + .9, t));
    if (tr.yawK !== undefined) yaw = katMix(yaw, tr.yawK, sm(tr.t1 - .4, tr.t1 + .6, t));
    if (tr.chwiej) {          // pijany: pochylony, kołysze się na boki
      const sw = Math.sin(t * 1.3) * .5 + Math.sin(dist * 3.1) * am;
      P.spine = [(P.spine?.[0] || 0) + .14, 0, .05 * sw]; P.hips = [(P.hips?.[0] || 0), (P.hips?.[1] || 0), (P.hips?.[2] || 0) + .06 * sw];
      p.x += Math.cos(yaw) * .06 * sw * am; p.y -= Math.sin(yaw) * .06 * sw * am; hipsY -= .015 * def.H;
    }
    const ks = tr.koniec === 'siedzi' ? sm(tr.t1 + .2, tr.t1 + 1.4, t) : 0;
    if (ks > 0) {            // siada na kanapie: biodra na siedzisku, uda poziomo, łydki w dół, ręce na udach
      const sit = { 'thigh.L': [-1.5, 0, .1], 'thigh.R': [-1.5, 0, -.1], 'shin.L': [1.45, 0, 0], 'shin.R': [1.45, 0, 0], spine: [-.12, 0, 0], chest: [.05, 0, 0],
        'upper_arm.L': [-.35, 0, .12], 'upper_arm.R': [-.35, 0, -.12], 'forearm.L': [-.9, 0, 0], 'forearm.R': [-.9, 0, 0], head: [.05, Math.sin(t * .4) * .35, 0] };
      P = mixP(P, sit, ks); hipsY += (.53 - hipsY) * ks;
    }
    const kp = tr.koniec === 'pali' ? sm(tr.t1 + .2, tr.t1 + 1, t) : 0;
    let dymU = -1;
    if (a.nazwa === 'J_Janek') {
      vape.visible = kp > 0; dym.material.opacity = 0;
      if (kp > 0) {          // co ok. 7 s zaciąga się (dłoń przy ustach), potem wydmuchuje chmurkę
        const c = (t - tr.t1) % 7, ust = sm(.3, 1.0, c) * (1 - sm(2.6, 3.3, c));
        const r0 = { 'upper_arm.R': [-.2, 0, .05], 'forearm.R': [-1.4, 0, 0], 'hand.R': [0, 0, 0] }, r1 = { 'upper_arm.R': [-.85, 0, .17], 'forearm.R': [-2.45, 0, 0], 'hand.R': [.25, 0, 0] };
        P = mixP(P, mixP(r0, r1, ust), kp);
        const u = (c - 3.2) / 2.2;
        if (u > 0 && u < 1) dymU = u;
      }
    }
    POST.ustawPoze(k, P);
    k.hips.quaternion.premultiply(qYaw.setFromAxisAngle(Y, yaw));
    const ref = tr.gora && t > tr.t0 ? (dist >= tr.dGora ? 4.0 : (a.stopy ?? 0)) : 0;   // po schodach zawsze poddasze (też po przewinięciu za 10:00)
    let gr = ground(p.x, p.y, ref);       // zablokowana komórka (mebel, ściana): wysokość z sąsiedniej
    for (const [ox, oz] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3], [.5, .5], [-.5, -.5]]) { if (gr !== null) break; gr = ground(p.x + ox, p.y + oz, ref); }
    const fy = gr ?? (ref === 4.0 ? 3.3 : a.stopy ?? 0); a.stopy = fy;   // na poddaszu przy kanapie (komórki zajęte): podłoga poddasza
    k.hips.position.set(p.x, fy + hipsY, p.y);
    if (dymU >= 0) {         // chmurka z ust Janka (głowa już w miejscu na trasie, np. na tarasie)
      const u = dymU; a.model.root.updateMatrixWorld(true); k.head.getWorldPosition(dym.position);
      dym.position.add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(.15 + .5 * u)); dym.position.y += .05 + .25 * u;
      dym.scale.setScalar(.4 + 1.6 * u); dym.material.opacity = .35 * (1 - u) * kp;
    }
    // „ja tam nie idę”: prawa ręka wskazuje okno na dole, głowa patrzy w tę stronę
    if (a.nazwa === 'Sztygard') {
      const pw = sm(SCENA.wskaz - .4, SCENA.wskaz + .3, t) * (1 - sm(SCENA.wskazK - .3, SCENA.wskazK + .4, t));
      if (pw > 0) {
        const wy = Math.atan2(OKNO.x - p.x, OKNO.z - p.y); let dy = katMix(0, wy - yaw, 1);
        k.neck.rotation.y += Math.max(-.6, Math.min(.6, dy * .5)) * pw; k.head.rotation.y += Math.max(-.5, Math.min(.5, dy * .4)) * pw;
        a.model.root.updateMatrixWorld(true);
        const ua = k['upper_arm.R'], sh = ua.getWorldPosition(vA.set(0, 0, 0)), want = OKNO.clone().sub(sh).normalize();
        ua.parent.getWorldQuaternion(qA); qA.invert().multiply(new THREE.Quaternion().setFromUnitVectors(DOL, want));
        ua.quaternion.slerp(qA, pw); k['forearm.R'].quaternion.slerp(qA.identity(), pw); k['hand.R'].quaternion.slerp(qA, pw * .7);
      }
    }
    // postacie same otwierają zamknięte drzwi na swojej drodze (Senior pierwszy: drzwi do salonu na dole)
    if (am > 0) {
      const d = mieszkanie.doors.nearest(p.x, -p.y, fy, 1.0);
      if (d && !d.open && /^(wejście|salon|taras)$/.test(d.name)) mieszkanie.doors.toggle(d);
    }
    if (a.nazwa === 'Senior') {      // także po przewinięciu: drzwi do salonu otwarte, bo Senior już przez nie przeszedł (raz, gracz może je zamknąć)
      if (t < 500) a.salon = false;
      else if (t > 503 && !a.salon) { a.salon = true; const d = mieszkanie.doors.list.find(x => x.name === 'salon'); if (d && !d.open) mieszkanie.doors.toggle(d); }
    }
  }
  const qB = Object.fromEntries(NAZWY.map(n => [n, new THREE.Quaternion()])), hB = new THREE.Vector3();
  const mB = NAZWY.map(() => new THREE.Matrix4()), mR = new THREE.Matrix4(), mI = new THREE.Matrix4(), jeden = new THREE.Vector3(1, 1, 1), sR = new THREE.Vector3();
  function pozaAktorow(dt, t = 0) {
    const ws = sm(SCENA.sam, SCENA.sam + SCENA.przejscie, t);
    aktorzy.forEach((a, c) => {
      const sk = skeletons[c], k = a.model.kosci, Q = n => sk.bones[NAZWY.indexOf(n) + 1].quaternion;
      hipV.set(0, 0.95, 0).applyQuaternion(Q('hips')).add(sk.bones[1].position);
      k.hips.position.copy(hipV); k.hips.quaternion.copy(Q('hips'));
      for (const n of NAZWY.slice(1)) k[n].quaternion.copy(qInv.copy(Q(RODZIC[n])).invert().multiply(Q(n)));
      if (ws > 0 && a.trasa) {    // przejście z nagranej animacji w scenę po podniesieniu
        hB.copy(k.hips.position); for (const n of NAZWY) qB[n].copy(k[n].quaternion);
        a.model.root.updateMatrixWorld(true); NAZWY.forEach((n, i) => mB[i].copy(k[n].matrixWorld));
        pozaScena(a, t);
        if (ws < 1) { k.hips.position.lerpVectors(hB, k.hips.position, ws); for (const n of NAZWY) k[n].quaternion.slerpQuaternions(qB[n], k[n].quaternion.clone(), ws); }
        // kości rigu z nagrania (na nich wiszą pasek Seniora i spodnie Sztygara) idą za manekinem: rig' = nowy * stary⁻¹ * rig
        a.model.root.updateMatrixWorld(true);
        NAZWY.forEach((n, i) => { const b = sk.bones[i + 1]; mR.compose(b.position, b.quaternion, jeden); mR.premultiply(mI.copy(mB[i]).invert()).premultiply(k[n].matrixWorld); mR.decompose(b.position, b.quaternion, sR); });
      }
      a.model.root.updateMatrixWorld(true);
      if (a.spodnie) a.spodnie();
      for (const pl of a.model.plachty) {
        if (a.start || dt > 0.2) POST.startPlachty(pl, a.model);
        else { POST.krokPlachty(pl, a.model, dt / 2); POST.krokPlachty(pl, a.model, dt / 2); }
      }
      a.start = false;
    });
  }

  // ---- chodzenie po terenie
  let W = S.walk, grid = new Int16Array(walkBuf), gravelTex = null;
  let testMap = null;                   // mapa testowa (TEST MODE): własny płaski grunt daleko od Fuledy
  // Drugi poziom siatki (poddasze nad parterem): -32768 = brak piętra w tej komórce, -32767 = zamknięte (ściana, mebel).
  // ref = wysokość stóp: kto jest wyżej niż SPLIT, chodzi po górnym poziomie (tam, gdzie on istnieje).
  let grid2 = null;
  const ground = (x, z, ref) => {       // three: (x, y w górę, z) ; Blender: y = -z
    if (testMap && testMap.inside(x, z)) return testMap.ground(x, z);
    const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((-z - W.y0) / W.cell);
    if (ix < 0 || iy < 0 || ix >= W.w || iy >= W.h) return null;
    const i = iy * W.w + ix;
    if (grid2 && ref > SPLIT) { const u = grid2[i]; if (u !== -32768) return u === -32767 ? null : u / 1000; }
    const v = grid[i];
    return v === -32768 ? null : v / 1000;
  };
  const onUpper = (x, z, ref) => {
    if (!grid2 || !(ref > SPLIT)) return false;
    const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((-z - W.y0) / W.cell);
    return ix >= 0 && iy >= 0 && ix < W.w && iy < W.h && grid2[iy * W.w + ix] !== -32768;
  };
  // ---- poprawki świata robione przy wczytaniu (bez zmiany plików data/)
  const grid0 = grid.slice();
  const cellOf = (x, by) => [Math.floor((x - W.x0) / W.cell), Math.floor((by - W.y0) / W.cell)];
  const g0 = (x, z) => { const [ix, iy] = cellOf(x, -z); if (ix < 0 || iy < 0 || ix >= W.w || iy >= W.h) return null; const v = grid0[iy * W.w + ix]; return v === -32768 ? null : v / 1000; };
  function freeRect(x0, x1, by0, by1) {          // odblokuj komórki w prostokącie (wysokość = średnia wolnych obok)
    const [a, b] = cellOf(x0, by0), [c, d] = cellOf(x1, by1);
    let s = 0, n = 0;
    for (let iy = b - 5; iy <= d + 5; iy++) for (let ix = a - 5; ix <= c + 5; ix++) {
      const v = grid[iy * W.w + ix]; if (v !== -32768 && v > -500) { s += v; n++; }
    }
    const fill = n ? Math.round(s / n) : 0, was = [];
    for (let iy = b; iy <= d; iy++) for (let ix = a; ix <= c; ix++) if (grid[iy * W.w + ix] === -32768) { was.push([ix, iy]); grid[iy * W.w + ix] = fill; }
    return was;
  }
  // 1) Krzaki przy drodze odsunięte o 1,4 m w stronę jeziora: przejazd między nimi a domem ma ok. 3 m.
  {
    const X0 = -4, X1 = 13.5, BY0 = -2.7, BY1 = 3.2, SH = 1.4, rows = Math.round(SH / W.cell);
    for (const [ix, iy] of freeRect(X0, X1, BY0, BY1)) if (iy - rows >= 0) grid[(iy - rows) * W.w + ix] = -32768;
    for (const mesh of envMeshes) {
      if (!/^M_(hedge2?|flowerbush)$/.test(mesh.name)) continue;
      const P = mesh.geometry.attributes.position.array;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], by = -P[i + 2];
        if (x < X0 || x > X1 || by < BY0 || by > BY1) continue;
        const dy = (g0(x, P[i + 2] + SH) ?? 0) - (g0(x, P[i + 2]) ?? 0);
        P[i + 2] += SH; P[i + 1] += dy;
      }
      mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeBoundingSphere(); mesh.geometry.computeBoundingBox();
    }
  }
  // 1b) Więcej miejsca przed tarasem: studnia o 1,5 m, tablica i drzewo o 2 m dalej (w stronę drogi i budynku naprzeciw),
  //     plac zabaw przeniesiony obok ogródka warzywnego (droga zostaje przed nim od strony jeziora).
  function moveScene(re, [x0, x1, y0, y1, h0, h1], dx, dy) {
    for (const mesh of envMeshes) {
      if (!re.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, vs = new Set();
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const x = (P[a] + P[b] + P[c]) / 3, h = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, y = -(P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        if (x > x0 && x < x1 && y > y0 && y < y1 && h > h0 && h < h1) { vs.add(I[t]); vs.add(I[t + 1]); vs.add(I[t + 2]); }
      }
      if (!vs.size) continue;
      for (const v of vs) { P[v * 3] += dx; P[v * 3 + 2] -= dy; }
      g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
    }
    const rows = Math.round(dy / W.cell), cols = Math.round(dx / W.cell);
    for (const [ix, iy] of freeRect(x0, x1, y0, y1)) { const j = (iy + rows) * W.w + ix + cols; if (j >= 0 && j < grid.length) grid[j] = -32768; }
  }
  { const away = (x, y, d) => { const vx = x - 12.7, vy = y - 12.5, L = Math.hypot(vx, vy); return [vx / L * d, vy / L * d]; };
    // Janek 7.12.2026: studnia (razem z zaroślami wokół niej), drzewo i tablica jeszcze o metr dalej od tarasu
    moveScene(/^M_(concrete|mossconc)$/, [14.6, 16.8, 10.4, 12.4, -1, 1], ...away(15.7, 11.35, 4.0));                   // studnia (9.12.2026: dom dłuższy o 1,5 m, studnia dalej)
    moveScene(/^M_grass$/, [14.6, 16.8, 10.4, 12.4, -1, 1], ...away(15.7, 11.35, 4.0));                                 // zarośla wokół studni
    moveScene(/^M_(board_paper|metal|wood|door_brown)$/, [18.3, 19.9, 6.1, 6.9, -1, 2.6], 1.95, 0);                    // tablica: na trawie 1,5 m od drogi (y 6,5), dalej od studni wzdłuż drogi
    moveScene(/^M_bark$/, [18.4, 20.6, 9.6, 11.6, -1, 6], 4.7, -0.6);                                                 // drzewo: pień (za tablicą, dalej)
    moveScene(/^M_hedge2$/, [15.2, 23.6, 7.5, 15.5, 2.3, 9], 4.7, -0.6);                                                 //        korona
    moveScene(/^M_(swingmetal|carblack|slideblue|metal|wood|door_brown)$/, [15.8, 20.0, 14.7, 19.4, -1, 4], 3, 8.5);     // plac zabaw (Janek 7.12.2026: 3 m w prawo, przejście przy komórkach)
  }
  // 1b') Janek 7.12.2026: świerki sceny za domem stały na drogach, przy komórkach i na placu zabaw: usunięte (pnie i korony),
  //      ich komórki siatki chodzenia odblokowane. W miejscu lewego świerka (od strony komórek) drewniany stół z ławkami.
  {
    for (const mesh of envMeshes) {
      if (!/^M_(bark|spruce)$/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const x = (P[a] + P[b] + P[c]) / 3, y = -(P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        if (x > -5 && x < 30 && y > (mesh.name === 'M_spruce' ? 11.3 : 12.5) && y < 30) continue;
        keep.push(I[t], I[t + 1], I[t + 2]);
      }
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere();
    }
    for (const [x, y] of [[23.5, 18], [26.5, 14], [25.5, 22], [-2, 21], [4, 23], [13.5, 24], [17.5, 26]]) freeRect(x - 0.7, x + 0.7, y - 0.7, y + 0.7);
    // stół piknikowy z ławkami (blat wzdłuż y) i osobna ławka przodem do placu zabaw
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.85 }), woodD = new THREE.MeshStandardMaterial({ color: 0x5e4128, roughness: 0.9 });
    const gb = (x, y) => g0(x, -y) ?? 0;
    const bx = (x0, x1, h0, h1, y0, y1, m = wood) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), m), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      o.position.set(cx, gb(cx, cy) + (h0 + h1) / 2, -cy); o.castShadow = o.receiveShadow = true; scene.add(o); statics.push(o); return o;
    };
    const blockR = (x0, x1, y0, y1) => { for (let x = x0; x <= x1; x += W.cell / 2) for (let y = y0; y <= y1; y += W.cell / 2) { const [ix, iy] = cellOf(x, y); if (ix >= 0 && iy >= 0 && ix < W.w && iy < W.h) grid[iy * W.w + ix] = -32768; } };
    { const X = 16.6, Y = 24.6;
      for (let i = 0; i < 5; i++) bx(X - 0.4 + i * 0.16 + 0.005, X - 0.4 + (i + 1) * 0.16 - 0.005, 0.72, 0.76, Y - 0.95, Y + 0.95);   // blat z desek
      for (const s of [-1, 1]) {
        bx(X + s * 0.65 - 0.14, X + s * 0.65 + 0.14, 0.42, 0.46, Y - 0.95, Y + 0.95);                                  // ławki
        for (const dy of [-0.7, 0.7]) { bx(X + s * 0.65 - 0.03, X + s * 0.65 + 0.03, 0, 0.42, Y + dy - 0.03, Y + dy + 0.03, woodD); bx(X + s * 0.3 - 0.03, X + s * 0.3 + 0.03, 0, 0.72, Y + dy - 0.03, Y + dy + 0.03, woodD); }
      }
      for (const dy of [-0.7, 0.7]) bx(X - 0.8, X + 0.8, 0.36, 0.42, Y + dy - 0.03, Y + dy + 0.03, woodD);        // poprzeczki nóg
      blockR(X - 0.8, X + 0.8, Y - 0.95, Y + 0.95); }
    { const X = 17.9, Y = 27.6;                                                                                          // ławka z oparciem
      bx(X - 0.2, X + 0.2, 0.42, 0.46, Y - 0.8, Y + 0.8); bx(X - 0.24, X - 0.2, 0.46, 0.9, Y - 0.8, Y + 0.8);
      for (const dy of [-0.65, 0.65]) bx(X - 0.18, X + 0.18, 0, 0.42, Y + dy - 0.03, Y + dy + 0.03, woodD);
      blockR(X - 0.25, X + 0.2, Y - 0.8, Y + 0.8); }
  }

  // 1c) Schodki do wejścia: bez poręczy, ganek i stopnie dostępne
  {
    const R = [-2.0, 7.7, 4.8, 9.4];
    for (const mesh of envMeshes) {
      if (mesh.name !== 'M_metal') continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const x = (P[a] + P[b] + P[c]) / 3, h = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, y = -(P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        if (x > R[0] && x < R[1] && y > R[2] && y < R[3] && h > 0.05 && h < 2.3) continue;
        keep.push(I[t], I[t + 1], I[t + 2]);
      }
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere();
    }
    // wysokość stopni i ganku z ich geometrii
    const top = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const mesh of envMeshes) {
      if (!/^M_(deck|stairtile)$/.test(mesh.name)) continue;
      const P = mesh.geometry.attributes.position.array, I = mesh.geometry.index.array;
      for (let t = 0; t < I.length; t += 3) {
        a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3);
        const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / 0.1));
        for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
          const fu = u / n, fv = v / n, fw = 1 - fu - fv;
          const x = a.x * fw + b.x * fu + c.x * fv, h = a.y * fw + b.y * fu + c.y * fv, y = -(a.z * fw + b.z * fu + c.z * fv);
          const [ix, iy] = cellOf(x, y), k = iy * W.w + ix;
          if (!(top.get(k) >= h)) top.set(k, h);
        }
      }
    }
    for (const [k, h] of top) {
      const ix = k % W.w, iy = (k - ix) / W.w, x = W.x0 + (ix + 0.5) * W.cell, y = W.y0 + (iy + 0.5) * W.cell;
      if (x > R[0] && x < R[1] && y > R[2] && y < 6.45 && grid[k] === -32768) grid[k] = Math.round(h * 1000);
    }
  }

  // 1d) Janek 9.12.2026: sąsiedzi po lewej bez balkonu ze schodami i bez podmurówki; ich wejście wbudowane w budynek
  //     jak nasze: wnęka ze schodkami w środku w tym samym miejscu ich połowy (nasza wnęka przesunięta o NB_DX w lewo).
  {
    const NB_DX = -9.0, RX = [5.1, 7.6], RY1 = 9.3, RTOP = 3.32;
    const tri = (P, I, t, fn) => { let x = 0, h = 0, y = 0; for (let k = 0; k < 3; k++) { const v = I[t + k] * 3; x += P[v] / 3; h += P[v + 1] / 3; y -= P[v + 2] / 3; } return fn(x, h, y); };
    // a) balkon (podest, balustrada, schodki, krzesła i podmurówka pod nim) znika
    for (const mesh of envMeshes) {
      if (!/^M_(found|door_brown|deck|stairtile|chair_dark)$/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
      for (let t = 0; t < I.length; t += 3) if (!tri(P, I, t, (x, h, y) => x > -2.7 && x < 5.0 && y > 5.0 && y < (mesh.name === 'M_deck' ? 6.53 : 6.46) && h > -0.05 && h < 3.5)) keep.push(I[t], I[t + 1], I[t + 2]);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere();
    }
    // b) otwór w ścianie frontowej sąsiadów (płaszczyzna y 6,5) na wnękę: trójkąty przycięte do prostokąta (x, wysokość)
    const ox0 = RX[0] + NB_DX, ox1 = RX[1] + NB_DX;
    const clipPoly = (poly, keepFn, cut) => {      // Sutherland–Hodgman z jedną półpłaszczyzną: keepFn(p) >= 0 zostaje
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], fa = keepFn(a), fb = keepFn(b);
        if (fa >= 0) out.push(a);
        if ((fa >= 0) !== (fb >= 0)) out.push(cut(a, b, fa / (fa - fb)));
      }
      return out;
    };
    for (const mesh of envMeshes) {
      if (/^M_(grass|gravel|ivy|water|roof|roofred)$/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, A = g.attributes;
      const names = Object.keys(A), keep = [], extra = {}; for (const n of names) extra[n] = [];
      let nv = A.position.count, hit = false;
      for (let t = 0; t < I.length; t += 3) {
        const ids = [I[t], I[t + 1], I[t + 2]];
        const ys = ids.map(v => -P[v * 3 + 2]), xs = ids.map(v => P[v * 3]), hs = ids.map(v => P[v * 3 + 1]);
        const flat = ys.every(y => Math.abs(y - 6.5) < 0.07) && Math.max(...ys) - Math.min(...ys) < 0.02;
        if (!flat || Math.max(...xs) <= ox0 + 1e-3 || Math.min(...xs) >= ox1 - 1e-3 || Math.min(...hs) >= RTOP - 1e-3) { keep.push(...ids); continue; }
        hit = true;
        // wierzchołek = wartości wszystkich atrybutów; przecięcie = interpolacja liniowa
        const V = ids.map(v => names.map(n => Array.from({ length: A[n].itemSize }, (_, k) => A[n].array[v * A[n].itemSize + k])));
        const lerp = (a, b, u) => a.map((arr, j) => arr.map((q, k) => q + (b[j][k] - q) * u));
        const pi = names.indexOf('position');
        const X = p => p[pi][0], H = p => p[pi][1];
        const regions = [p => ox0 - X(p), p => X(p) - ox1];                       // lewo, prawo
        const pieces = [];
        for (const r of regions) { const q = clipPoly(V, r, lerp); if (q.length >= 3) pieces.push(q); }
        { let q = clipPoly(V, p => X(p) - ox0, lerp); q = q.length ? clipPoly(q, p => ox1 - X(p), lerp) : q; q = q.length ? clipPoly(q, p => H(p) - RTOP, lerp) : q; if (q.length >= 3) pieces.push(q); }   // nad otworem
        for (const q of pieces) {
          const base = nv;
          for (const p of q) { names.forEach((n, j) => extra[n].push(...p[j])); nv++; }
          for (let k = 1; k < q.length - 1; k++) keep.push(base, base + k, base + k + 1);
        }
      }
      if (!hit) continue;
      const ng = new THREE.BufferGeometry();
      for (const n of names) { const it = A[n].itemSize; ng.setAttribute(n, new THREE.Float32BufferAttribute([...A[n].array, ...extra[n]], it)); }
      ng.setIndex(keep); ng.computeBoundingSphere(); ng.computeBoundingBox(); mesh.geometry = ng;
    }
    // b') wnętrze bryły sąsiadów w miejscu wnęki (stropy, ściany) usunięte przed wstawieniem kopii
    for (const mesh of envMeshes) {
      if (/^M_(grass|gravel|ivy|water)$/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, keep = []; let cut = 0;
      for (let t = 0; t < I.length; t += 3) { if (tri(P, I, t, (x, h, y) => x > ox0 + 0.02 && x < ox1 - 0.02 && y > 6.56 && y < RY1 + 0.2 && h > -0.2 && h < RTOP + 0.4)) { cut++; continue; } keep.push(I[t], I[t + 1], I[t + 2]); }
      if (cut) { g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere(); }
    }
    // dół ściany frontowej za dawnym balkonem (był zasłonięty podestem): szary cokół i ściana z bali jak obok
    { const grey = envMeshes.find(m => m.name === 'M_tile_grey')?.material, logs = envMeshes.find(m => m.name === 'M_logs')?.material;
      const wallBox = (x0, x1, h0, h1, m, ru, rv) => { if (!m) return; const g = new THREE.BoxGeometry(x1 - x0, h1 - h0, 0.12), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
        const o = new THREE.Mesh(g, m); o.position.set((x0 + x1) / 2, (h0 + h1) / 2, -6.53); o.receiveShadow = true; scene.add(o); statics.push(o); };
      wallBox(ox1, 4.97, -0.05, 0.46, grey, 4, 1); wallBox(ox1, 4.97, 0.46, 1.22, logs, 4, 1); }
    // c) kopia naszej wnęki (ściany boczne, sufit, schodki, ościeżnica, lampa) przesunięta do sąsiadów; skrzydło drzwi zamknięte
    const leaf = (x, h, y) => x > 5.3 && x < 6.22 && y > 8.9 && y < 9.225 && h > 1.19 && h < 3.18;
    for (const mesh of envMeshes) {
      if (/^M_(grass|gravel|ivy|hallfloor|hallwall|paneling|mat|roof|roofred|doorwood)$/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, add = [];
      for (let t = 0; t < I.length; t += 3) {
        const ids = [I[t], I[t + 1], I[t + 2]];
        const ok = ids.every(v => { const x = P[v * 3], h = P[v * 3 + 1], y = -P[v * 3 + 2]; return x > RX[0] - 0.06 && x < RX[1] + 0.06 && y > 6.38 && y < RY1 + 0.05 && h > -0.15 && h < RTOP + 0.15; });
        if (ok && !(mesh.name === 'M_door_brown' && tri(P, I, t, leaf))) add.push(...ids);
      }
      if (!add.length) continue;
      const A = g.attributes, map = new Map(), idx = [];
      const names = Object.keys(A), data = {}; for (const n of names) data[n] = Array.from(A[n].array);
      let nv = A.position.count;
      for (const v of add) {
        if (!map.has(v)) { map.set(v, nv++); for (const n of names) { const it = A[n].itemSize; for (let k = 0; k < it; k++) { let val = A[n].array[v * it + k]; if (n === 'position' && k === 0) val += NB_DX; if (n === 'position' && k === 1 && val > 3.25 && val < 3.4) val -= 0.012; data[n].push(val); } } }   // sufit wnęki tuż pod płytą stropu sąsiadów
        idx.push(map.get(v));
      }
      const ng = new THREE.BufferGeometry();
      for (const n of names) ng.setAttribute(n, new THREE.Float32BufferAttribute(data[n], A[n].itemSize));
      ng.setIndex([...I, ...idx]); ng.computeBoundingSphere(); ng.computeBoundingBox(); mesh.geometry = ng;
    }
    { const dm = envMeshes.find(m => m.name === 'M_door_brown')?.material ?? new THREE.MeshStandardMaterial({ color: 0x5a3520 });
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.98, 0.05), dm); d.position.set(5.76 + NB_DX, 1.2 + 0.99, -9.2); d.castShadow = true; scene.add(d); statics.push(d);
      const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.97, 0.05), dm); d2.position.set(6.93 + NB_DX, 1.2 + 0.985, -9.27); d2.castShadow = true; scene.add(d2); statics.push(d2);   // drugie drzwi (u nas otwarte do parteru)
      const kb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: 0.8, roughness: 0.3 })); kb.position.set(6.55 + NB_DX, 2.2, -9.22); scene.add(kb); }
    for (const o of [...scene.children]) if (o.isPointLight && o.position.x > RX[0] && o.position.x < RX[1] && -o.position.z > 6.3 && -o.position.z < 9.3 && o.position.y < 3.6) {
      const l = o.clone(); l.position.x += NB_DX; scene.add(l); }
    // d) siatka chodzenia: kopia komórek naszej wnęki, przed domem sąsiadów zwykły teren
    const cols = Math.round(NB_DX / W.cell);
    for (let x = -2.75 + W.cell / 2; x < 5.0; x += W.cell) for (let y = 5.0 + W.cell / 2; y < 6.5; y += W.cell) {
      const [ix, iy] = cellOf(x, y), [, iy0] = cellOf(x, 4.85); const g0v = grid[iy0 * W.w + ix];
      grid[iy * W.w + ix] = g0v === -32768 ? 0 : g0v;
    }
    for (let x = RX[0] + W.cell / 2; x < RX[1]; x += W.cell) for (let y = 5.0 + W.cell / 2; y < RY1; y += W.cell) {
      const [ix, iy] = cellOf(x, y); grid[iy * W.w + ix + cols] = grid[iy * W.w + ix];
    }
    // e) Ganek sąsiadów (Janek 10.12.2026): w miejscu dawnego balkonu wnęka wcięta w bryłę domu (nic nie wystaje przed ścianę),
    //    podłoga na wysokości progu drzwi wejściowych (1,2 m), ciemne barierki w linii ściany, w głębi okno i drzwi do mieszkania.
    //    Pnącza z dawnego balkonu (wisiały w powietrzu) usunięte.
    {
      const GX = [-1.2, 2.3], GY1 = 8.0, GF = 1.2, GT = RTOP;
      { const iv = envMeshes.find(m => m.name === 'M_ivy'); if (iv) { const g = iv.geometry, P = g.attributes.position.array, I = g.index.array, keep = [];
        for (let t = 0; t < I.length; t += 3) if (!tri(P, I, t, (x, h, y) => x > -0.4 && x < 5.3 && y > 4.8 && y < 6.85)) keep.push(I[t], I[t + 1], I[t + 2]);
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere(); } }
      // otwór w ścianie frontowej: prostokąt GX × (GF..GT) wycięty z trójkątów w płaszczyźnie y 6,5
      for (const mesh of envMeshes) {
        if (/^M_(grass|gravel|ivy|water|roof|roofred|white|curtain|glass_dimlit)$/.test(mesh.name)) continue;
        const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, A = g.attributes;
        const names = Object.keys(A), keep = [], extra = {}; for (const n of names) extra[n] = [];
        let nv = A.position.count, hit = false;
        for (let t = 0; t < I.length; t += 3) {
          const ids = [I[t], I[t + 1], I[t + 2]];
          const ys = ids.map(v => -P[v * 3 + 2]), xs = ids.map(v => P[v * 3]), hs = ids.map(v => P[v * 3 + 1]);
          const flat = ys.every(y => Math.abs(y - 6.5) < 0.07) && Math.max(...ys) - Math.min(...ys) < 0.02;
          if (!flat || Math.max(...xs) <= GX[0] + 1e-3 || Math.min(...xs) >= GX[1] - 1e-3 || Math.min(...hs) >= GT - 1e-3 || Math.max(...hs) <= GF + 1e-3) { keep.push(...ids); continue; }
          hit = true;
          const V = ids.map(v => names.map(n => Array.from({ length: A[n].itemSize }, (_, k) => A[n].array[v * A[n].itemSize + k])));
          const lerp = (a, b, u) => a.map((arr, j) => arr.map((q, k) => q + (b[j][k] - q) * u));
          const pi = names.indexOf('position'), X = q => q[pi][0], H = q => q[pi][1];
          const pieces = [];
          for (const r of [q => GX[0] - X(q), q => X(q) - GX[1]]) { const q = clipPoly(V, r, lerp); if (q.length >= 3) pieces.push(q); }
          for (const r of [q => H(q) - GT, q => GF - H(q)]) { let q = clipPoly(V, q2 => X(q2) - GX[0], lerp); q = q.length ? clipPoly(q, q2 => GX[1] - X(q2), lerp) : q; q = q.length ? clipPoly(q, r, lerp) : q; if (q.length >= 3) pieces.push(q); }
          for (const q of pieces) { const base = nv; for (const pt of q) { names.forEach((n, j) => extra[n].push(...pt[j])); nv++; } for (let k = 1; k < q.length - 1; k++) keep.push(base, base + k, base + k + 1); }
        }
        if (!hit) continue;
        const ng = new THREE.BufferGeometry();
        for (const n of names) { const it = A[n].itemSize; ng.setAttribute(n, new THREE.Float32BufferAttribute([...A[n].array, ...extra[n]], it)); }
        ng.setIndex(keep); ng.computeBoundingSphere(); ng.computeBoundingBox(); mesh.geometry = ng;
      }
      // wnętrze bryły w miejscu ganku usunięte; okno sceny (rama, firanka, szyba) przeniesione na tylną ścianę ganku
      for (const mesh of envMeshes) {
        if (/^M_(grass|gravel|ivy|water|roof|roofred)$/.test(mesh.name)) continue;
        const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array;
        if (/^M_(white|curtain|glass_dimlit)$/.test(mesh.name)) {
          const mv = new Set(); for (let t = 0; t < I.length; t += 3) if (tri(P, I, t, (x, h, y) => x > -1.1 && x < 0.7 && y > 6.2 && y < 6.6 && h > 1.6 && h < 3.0)) for (let k = 0; k < 3; k++) mv.add(I[t + k]);
          for (const v of mv) P[v * 3 + 2] -= GY1 - 6.5 - 0.04;
          if (mv.size) { g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); }
          continue;
        }
        const keep = []; let cut = 0;
        for (let t = 0; t < I.length; t += 3) { if (tri(P, I, t, (x, h, y) => x > GX[0] + 0.02 && x < GX[1] - 0.02 && y > 6.56 && y < GY1 + 0.1 && h > GF - 0.05 && h < GT + 0.4)) { cut++; continue; } keep.push(I[t], I[t + 1], I[t + 2]); }
        if (cut) { g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere(); }
      }
      const logs = envMeshes.find(m => m.name === 'M_logs')?.material, cream = envMeshes.find(m => m.name === 'M_cream')?.material ?? new THREE.MeshStandardMaterial({ color: 0xe8dcc0 });
      const deck = envMeshes.find(m => m.name === 'M_deck')?.material ?? new THREE.MeshStandardMaterial({ color: 0x4a3426 });
      const DARK = new THREE.MeshStandardMaterial({ color: 0x2a211c, roughness: 0.7 });
      const bx = (x0, x1, h0, h1, y0, y1, m, ru = 1, rv = 1, solid = true) => { const g = new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
        const o = new THREE.Mesh(g, m); o.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); o.castShadow = o.receiveShadow = true; scene.add(o); if (solid) statics.push(o); return o; };
      const lw = (x0, x1, h0, h1, y0, y1) => bx(x0, x1, h0, h1, y0, y1, logs, Math.max(x1 - x0, y1 - y0) / 2.1, (h1 - h0) / 0.76);
      bx(GX[0], GX[1], GF - 0.06, GF, 6.5, GY1, deck, 3, 1);                                     // podłoga z desek
      lw(GX[0] - 0.12, GX[0], GF, GT, 6.5, GY1); lw(GX[1], GX[1] + 0.12, GF, GT, 6.5, GY1);    // boki
      bx(GX[0], GX[1], GT, GT + 0.06, 6.5, GY1, cream);                                         // sufit
      // tylna ściana z oknem (x −0,9..0,5; 1,69..2,95) i drzwiami (x 1,0..1,9)
      const WY = [GY1, GY1 + 0.12], WN = [-0.98, 0.58], DR = [1.0, 1.95];
      lw(GX[0], WN[0], GF, GT, ...WY); lw(WN[1], DR[0], GF, GT, ...WY); lw(DR[1], GX[1], GF, GT, ...WY);
      lw(WN[0], WN[1], GF, 1.69, ...WY); lw(WN[0], WN[1], 2.95, GT, ...WY); lw(DR[0], DR[1], GF + 2.05, GT, ...WY);
      const dm = envMeshes.find(m => m.name === 'M_door_brown')?.material ?? DARK;
      bx(DR[0], DR[1], GF, GF + 2.05, GY1 + 0.03, GY1 + 0.08, dm);
      { const kb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: 0.8, roughness: 0.3 })); kb.position.set(DR[1] - 0.12, GF + 1.0, -(GY1 + 0.02)); scene.add(kb); }
      // barierka w linii ściany: ciemne słupki i trzy deski
      for (let x = GX[0] + 0.05; x <= GX[1] - 0.04; x += (GX[1] - GX[0] - 0.09) / 4) bx(x - 0.04, x + 0.04, GF, GF + 1.0, 6.52, 6.6, DARK);
      for (const h of [GF + 0.3, GF + 0.62, GF + 0.94]) bx(GX[0], GX[1], h - 0.05, h + 0.05, 6.53, 6.58, DARK, 1, 1, false);
      // lampa pod sufitem
      { const lp = new THREE.PointLight(0xffd9a0, 1.2, 4, 2); lp.position.set((GX[0] + GX[1]) / 2, GT - 0.15, -7.3); scene.add(lp);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 1.1 })); dome.rotation.x = Math.PI; dome.position.set(lp.position.x, GT - 0.005, -7.3); scene.add(dome); }
      // siatka: podłoga ganku 1,2 m, barierka zamknięta
      for (let x = GX[0] + W.cell / 2; x < GX[1]; x += W.cell) for (let y = 6.5 + W.cell / 2; y < GY1; y += W.cell) { const [ix, iy] = cellOf(x, y); grid[iy * W.w + ix] = y < 6.75 ? -32768 : Math.round(GF * 1000); }
    }
  }

  // 2) Zaparkowany Golf: jego trójkąty wycinamy z otoczenia i robimy z nich samochód do jazdy.
  const golf = (() => {
    const BX0 = 15.55, BX1 = 17.65, BZ0 = -2.05, BZ1 = 2.45;
    const parts = [];
    for (const mesh of envMeshes) {
      if (!/^M_(car|headlight|taillight|chrome|plate|tire|rim)/.test(mesh.name) || /white/.test(mesh.name)) continue;
      const g = mesh.geometry, P = g.attributes.position.array, I = g.index.array, keep = [], take = [];
      for (let t = 0; t < I.length; t += 3) {
        const cx = (P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3, cz = (P[I[t] * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3;
        (cx > BX0 && cx < BX1 && cz > BZ0 && cz < BZ1 ? take : keep).push(I[t], I[t + 1], I[t + 2]);
      }
      if (!take.length) continue;
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.computeBoundingSphere();
      parts.push({ mesh, take });
    }
    if (!parts.length) return null;
    const bb = new THREE.Box3();
    for (const { mesh, take } of parts) for (const i of take) bb.expandByPoint(new THREE.Vector3().fromArray(mesh.geometry.attributes.position.array, i * 3));
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, y0 = bb.min.y;
    // układ auta: przód = +z (Golf w scenie stoi przodem do −z, więc obrót o 180°)
    const loc = (P, i) => [-(P[i * 3] - cx), P[i * 3 + 1] - y0, -(P[i * 3 + 2] - cz)];
    const body = new THREE.Group(), cabin = [], wheelTris = {}, info = { glass: new THREE.Box3(), tail: new THREE.Box3() };
    let belt = 1e9;
    for (const { mesh, take } of parts) {
      const P = mesh.geometry.attributes.position.array, N = mesh.geometry.attributes.normal.array, U = mesh.geometry.attributes.uv.array;
      const isWheel = /tire|rim/.test(mesh.name), lo = { p: [], n: [], uv: [] }, hi = { p: [], n: [], uv: [] };
      for (let t = 0; t < take.length; t += 3) {
        const vs = [take[t], take[t + 1], take[t + 2]].map(i => loc(P, i));
        const cy = (vs[0][1] + vs[1][1] + vs[2][1]) / 3, czl = (vs[0][2] + vs[1][2] + vs[2][2]) / 3, cxl = (vs[0][0] + vs[1][0] + vs[2][0]) / 3;
        let dst;
        if (isWheel) { const k = `${cxl > 0 ? 'L' : 'P'}${czl > 0 ? 'F' : 'T'}`; dst = (wheelTris[k] ||= {})[mesh.name] ||= { p: [], n: [], uv: [], mat: mesh.material }; }
        else dst = cy > 0.93 ? hi : lo;
        for (let k = 0; k < 3; k++) {
          const i = take[t + k];
          dst.p.push(...vs[k]); dst.n.push(-N[i * 3], N[i * 3 + 1], -N[i * 3 + 2]); dst.uv.push(U[i * 2], U[i * 2 + 1]);
          if (/glass/.test(mesh.name)) { info.glass.expandByPoint(new THREE.Vector3(...vs[k])); }
          if (/taillight/.test(mesh.name)) info.tail.expandByPoint(new THREE.Vector3(...vs[k]));
        }
      }
      for (const [d, isCab] of [[lo, false], [hi, true]]) {
        if (!d.p.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
        const m = new THREE.Mesh(geo, mesh.material); m.castShadow = true; body.add(m);
        if (isCab) cabin.push(m);
      }
    }
    const wheels = [];
    let wr = 0.3;
    for (const [k, mats] of Object.entries(wheelTris)) {
      const box = new THREE.Box3();
      for (const d of Object.values(mats)) for (let i = 0; i < d.p.length; i += 3) box.expandByPoint(new THREE.Vector3(d.p[i], d.p[i + 1], d.p[i + 2]));
      const c = box.getCenter(new THREE.Vector3()), obj = new THREE.Group(); obj.position.copy(c);
      wr = (box.max.y - box.min.y) / 2;
      for (const d of Object.values(mats)) {
        for (let i = 0; i < d.p.length; i += 3) { d.p[i] -= c.x; d.p[i + 1] -= c.y; d.p[i + 2] -= c.z; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
        obj.add(new THREE.Mesh(geo, d.mat));
      }
      wheels.push({ obj, front: k.endsWith('F') });
    }
    const len = bb.max.z - bb.min.z, wid = bb.max.x - bb.min.x, roof = bb.max.y - y0;
    const gl = info.glass;
    const red = parts.find(p => /car_red/.test(p.mesh.name));
    // Golf zwalnia miejsce w siatce chodzenia
    freeRect(BX0 - 0.1, BX1 + 0.1, -BZ1 - 0.1, -BZ0 + 0.1);
    return { body, cabin, wheels, len, wid, wr, x: cx, z: cz, h: Math.PI,
      belt: gl.isEmpty() ? 0.95 : gl.min.y, roof, wsBase: gl.isEmpty() ? 0.75 : gl.max.z - 0.05,
      wsTop: gl.isEmpty() ? 0.3 : gl.max.z - 0.55, bPillar: gl.isEmpty() ? -0.35 : (gl.max.z + gl.min.z) / 2 - 0.15,
      rear: gl.isEmpty() ? -1.3 : gl.min.z + 0.1, tailY: info.tail.isEmpty() ? 0.8 : (info.tail.min.y + info.tail.max.y) / 2,
      paint: red ? red.mesh.material.color.getHex() : 0x7a1f1f };
  })();
  // 3) Tekstura szutru (drogi rysuje okolica.js według szkicu)
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    { const c = cv.getContext('2d'); c.fillStyle = '#6f675b'; c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) { const v = 70 + Math.random() * 90 | 0; c.fillStyle = `rgb(${v + 10},${v + 4},${v - 8})`; const s = Math.random() * 2.6 + 0.6; c.fillRect(Math.random() * 128, Math.random() * 128, s, s); } }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; gravelTex = tex;
  }

  // 4) Większa mapa: nowa siatka chodzenia (teren sceny + płaski grunt dookoła) i okolica ze zdjęcia satelitarnego.
  {
    const NW = { x0: OK.BOUNDS.x0, y0: OK.BOUNDS.y0, cell: 0.25 };
    NW.w = Math.round((OK.BOUNDS.x1 - NW.x0) / NW.cell); NW.h = Math.round((OK.BOUNDS.y1 - NW.y0) / NW.cell);
    const N = NW.w * NW.h, terr = new Float32Array(N).fill(NaN), obst = new Uint8Array(N), solid = new Uint8Array(N);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const sample = (mesh, step, fn) => {
      const P = mesh.geometry.attributes.position.array, I = mesh.geometry.index.array;
      for (let t = 0; t < I.length; t += 3) {
        a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3);
        const n = Math.min(600, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / step));
        for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
          const fu = u / n, fv = v / n, fw = 1 - fu - fv;
          const x = a.x * fw + b.x * fu + c.x * fv, y = a.y * fw + b.y * fu + c.y * fv, by_ = -(a.z * fw + b.z * fu + c.z * fv);
          const ix = Math.floor((x - NW.x0) / NW.cell), iy = Math.floor((by_ - NW.y0) / NW.cell);
          if (ix >= 0 && iy >= 0 && ix < NW.w && iy < NW.h) fn(iy * NW.w + ix, y);
        }
      }
    };
    const oldIn = (x, by_) => x >= W.x0 && x < W.x0 + W.w * W.cell && by_ >= W.y0 && by_ < W.y0 + W.h * W.cell;
    for (const m of envMeshes) if (/^M_(grass|gravel)$/.test(m.name)) sample(m, 0.2, (i, y) => { if (!(terr[i] >= y)) terr[i] = y; });
    for (let pass = 0; pass < 2; pass++) for (let i = NW.w; i < N - NW.w; i++) if (isNaN(terr[i])) {   // łatanie dziur w rastrze terenu
      let s = 0, n = 0; for (const j of [i - 1, i + 1, i - NW.w, i + NW.w]) if (!isNaN(terr[j])) { s += terr[j]; n++; }
      if (n >= 2) terr[i] = s / n;
    }
    for (const m of envMeshes) if (!/^M_(grass|gravel|water|farforest|moon|moonpath)$/.test(m.name) && !m.material.transparent)
      sample(m, 0.3, (i, y) => { const h = y - terr[i]; if (h > 0.45 && h < 1.7) obst[i] = 1; if (h > 0.25 && h < 2.2) solid[i] = 1; });
    const NG = new Int16Array(N).fill(-32768); let phantom = 0;
    const inPlane = (x, by_) => OK.PLANES.some(([x0, x1, y0, y1]) => x >= x0 && x <= x1 && by_ >= y0 && by_ <= y1);
    for (let iy = 0; iy < NW.h; iy++) for (let ix = 0; ix < NW.w; ix++) {
      const i = iy * NW.w + ix, x = NW.x0 + (ix + 0.5) * NW.cell, by_ = NW.y0 + (iy + 0.5) * NW.cell;
      if (oldIn(x, by_)) {
        const v = ground(x, -by_);
        // zablokowane w starej siatce, a w tym miejscu nic nie stoi (np. przestawione obiekty): odblokuj
        if (v === null && !solid[i] && !isNaN(terr[i]) && terr[i] > -2.5) { NG[i] = Math.round(terr[i] * 1000); phantom++; continue; }
        NG[i] = v === null ? -32768 : Math.round(v * 1000); continue;
      }
      if (!isNaN(terr[i])) NG[i] = terr[i] < -2.55 || obst[i] ? -32768 : Math.round(terr[i] * 1000);
      else if (inPlane(x, by_)) NG[i] = -60;
    }
    W = NW; grid = NG; window.__phantom = phantom;
    grid2 = new Int16Array(N).fill(-32768);
    // dłuższy i głębszy budynek: komórki przy domu przeliczone z dawnych miejsc (UNWARP)
    const old = grid.slice();
    for (let iy = 0; iy < W.h; iy++) { const y = W.y0 + (iy + 0.5) * W.cell; if (y < WARP_REGION[2] || y > WARP_REGION[3]) continue;
      for (let ix = 0; ix < W.w; ix++) { const x = W.x0 + (ix + 0.5) * W.cell; if (x < WARP_REGION[0] || x > WARP_REGION[1]) continue;
        const [ux, uy] = UNWARP(x, y); if (ux === x && uy === y) continue;
        const jx = Math.floor((ux - W.x0) / W.cell), jy = Math.floor((uy - W.y0) / W.cell); grid[iy * W.w + ix] = old[jy * W.w + jx]; } }
  }
  // 4a) Działka przed domem schodząca do jeziora (dzialka.js): nowy profil terenu, schody, rzeczy ze zdjęć
  const dzialka = buildDzialka({ scene, envMeshes, W, grid });
  statics.push(...dzialka.statics);
  const blockSet = (x, by_) => { const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((by_ - W.y0) / W.cell); if (ix >= 0 && iy >= 0 && ix < W.w && iy < W.h) grid[iy * W.w + ix] = -32768; };
  const okolica = OK.buildOkolica({
    scene, ground, gravelTex, grassMat: envMeshes.find(m => m.name === 'M_grass')?.material ?? new THREE.MeshStandardMaterial({ color: 0x3a5a2a }),
    block: {
      rect(x0, x1, y0, y1) { const [dx, dy] = warpD((x0 + x1) / 2, (y0 + y1) / 2); x0 += dx; x1 += dx; y0 += dy; y1 += dy; for (let x = x0; x <= x1; x += W.cell / 2) for (let y = y0; y <= y1; y += W.cell / 2) blockSet(x, y); },
      circle(cx, cy, r) { [cx, cy] = WARP(cx, cy); for (let x = cx - r; x <= cx + r; x += W.cell / 2) for (let y = cy - r; y <= cy + r; y += W.cell / 2) if (Math.hypot(x - cx, y - cy) <= r) blockSet(x, y); },
    },
  });
  // 5) Mieszkania: przedsionek, schody, poddasze (górny poziom siatki), parter za prawymi drzwiami (dolny poziom)
  const cellSet = (x0, x1, y0, y1, v, g = grid) => {
    const i0 = Math.floor((x0 - W.x0) / W.cell), i1 = Math.floor((x1 - W.x0) / W.cell), j0 = Math.floor((y0 - W.y0) / W.cell), j1 = Math.floor((y1 - W.y0) / W.cell);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < W.w && j < W.h) g[j * W.w + i] = v;
  };
  window.__carved = carveScene(envMeshes);
  const managed = new Set();      // komórki ustawione przez mieszkanie (reszta wnętrza domu jest zamknięta)
  const cellIdx = (x, y) => { const i = Math.floor((x - W.x0) / W.cell), j = Math.floor((y - W.y0) / W.cell); return j * W.w + i; };
  const mieszkanie = buildMieszkanie({ scene,
    // poziom 0: dolny (h = wysokość podłogi), poziom 1: poddasze (h = null: brak podłogi, schodzi się na dolny poziom)
    setCells: (x0, x1, y0, y1, h, lvl = 0) => {
      if (lvl) { cellSet(x0, x1, y0, y1, h === null ? -32768 : Math.round(h * 1000), grid2); return; }
      cellSet(x0, x1, y0, y1, Math.round(h * 1000)); managed.add(cellIdx(x0, y0));
    },
    blockCells: (x0, x1, y0, y1, lvl = 0) => cellSet(x0, x1, y0, y1, lvl ? -32767 : -32768, lvl ? grid2 : grid) });
  // Wnętrze domu ze sceny nie ma pomieszczeń (to bryła), więc poza wnęką wejścia i mieszkaniem jest zamknięte:
  // ani gracz, ani postacie nie wejdą w ściany.
  for (let x = -6.6; x < 11.7 + EXT; x += W.cell) for (let y = 6.4; y < 16.5 + EYT; y += W.cell) {
    const i = cellIdx(x + 0.01, y + 0.01);
    if (managed.has(i)) continue;
    if (x > 5.1 && x < 7.6 && y < 8.0) continue;                          // schodki we wnęce wejścia (z eksportu sceny)
    if (x > -3.9 && x < -1.4 && y < 8.0) continue;                        // i we wnęce sąsiadów (kopia naszej, 1d)
    if (x > -1.2 && x < 2.3 && y < 8.0) continue;                         // ganek sąsiadów (1d e)
    grid[i] = -32768;
  }
  // drzwi: otwarte = podłoga w przejściu, zamknięte = zamknięta komórka (na swoim poziomie siatki)
  // 5b) Budynek na podmurówce (Janek 7.12.2026): cały bliźniak (z gankiem, balkonem sąsiadów i tarasem) podniesiony o LIFT = 0,5 m,
  //     pod nim podmurówka z jasnoszarych płytek; dawny ciemny pas płytek na szczycie jest teraz tynkiem. Pod tarasem podest
  //     z płytek (wys. 0,5 m) ze schodkiem, taras oparty tylko na 4 słupkach w rogach. Przed wejściami po trzy nowe stopnie.
  {
    const inB = (x, y) => x > -6.7 && x < 14.6 && y > 5.0 && y < 17.3;
    const skip = /^M_(grass|gravel|hedge2?|flowerbush|concrete|mossconc|water|farforest|moon|moonpath|bark|spruce|larch|board_paper|swingmetal|slideblue)$/;
    const midPost = y => (y > 11.5 && y < 11.9) || (y > 13.1 && y < 13.5) || (y > 14.9 && y < 15.3);
    for (const m of envMeshes) {
      if (skip.test(m.name)) continue;
      const g = m.geometry, P = g.attributes.position.array, I = g.index.array, keep = [], vs = new Set();
      let cut = 0;
      for (let t = 0; t < I.length; t += 3) {
        const ids = [I[t], I[t + 1], I[t + 2]];
        let all = true, hmin = 1e9, hmax = -1e9, xmin = 1e9, xmax = -1e9, cy = 0;
        for (const v of ids) { const x = P[v * 3], h = P[v * 3 + 1], y = -P[v * 3 + 2]; if (!inB(x, y)) all = false; hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); cy += y / 3; }
        if (all) {
          // środkowe słupki tarasu (zewnętrzna krawędź) i ich stopy: znikają
          if (/^M_(door_brown|found)$/.test(m.name) && xmin > 14.05 && xmax < 14.5 && midPost(cy) && hmin < 2.85) { cut++; continue; }
          // kamienie i stopy na gruncie poza obrysem domu zostają na ziemi (poza stopami słupków w rogach tarasu)
          const ground = m.name === 'M_found' && hmax < 0.45 && (xmin > 11.6 || cy > 16.56 || cy < 6.45) && !(xmin > 14.05 && cy > 10 && cy < 16.8);
          if (!ground) for (const v of ids) vs.add(v);
        }
        keep.push(...ids);
      }
      if (cut) g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
      if (!vs.size) continue;
      for (const v of vs) {
        const h = P[v * 3 + 1];
        P[v * 3 + 1] += m.name === 'M_ivy' ? LIFT * Math.min(1, Math.max(0, (h + 0.2) / 0.9)) : LIFT;   // bluszcz rośnie z ziemi
      }
      g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
    }
    // światła sceny w domu i we wnęce (lampa nad wejściem, światło okna)
    for (const o of [...scene.children]) if (o.isLight && !o.isDirectionalLight && !mieszkanie.lights.includes(o) && inB(o.position.x, -o.position.z)) o.position.y += LIFT;
    // podmurówka i podest pod tarasem: jasnoszare płytki 25 × 25 cm
    const tileTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#77797b'; x.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 168 + Math.random() * 18 | 0; x.fillStyle = `rgb(${v},${v + 1},${v + 3})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const plinthBox = (x0, x1, y0, y1, h0, h1) => {
      const geo = new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), uv = geo.attributes.uv, n = geo.attributes.normal;
      for (let i = 0; i < uv.count; i++) {   // płytki 0,5 m na teksturę (2 × 2 płytki), bez rozciągania na długich ścianach
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), w = ay > 0.5 ? x1 - x0 : ax > 0.5 ? y1 - y0 : x1 - x0, hh = ay > 0.5 ? y1 - y0 : h1 - h0;
        uv.setXY(i, uv.getX(i) * w / 0.5, uv.getY(i) * hh / 0.5);
      }
      const mat = new THREE.MeshStandardMaterial({ map: tileTex.clone(), roughness: 0.75 }); mat.map.needsUpdate = true;
      const o = new THREE.Mesh(geo, mat); o.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); o.castShadow = o.receiveShadow = true; scene.add(o); statics.push(o); return o;
    };
    const TERR = [11.55, 14.45, 10.05, 16.75], PODEST = 0.5;
    // Janek 9.12.2026: budynek z powrotem na gruncie (LIFT = 0), podmurówka z płytek tylko pod tarasem, bez dodatkowych stopni przed wejściami
    plinthBox(TERR[0], TERR[1], TERR[2], TERR[3], -0.1, PODEST);                 // podest pod tarasem
    plinthBox(TERR[1], TERR[1] + 0.32, 12.2, 14.4, -0.1, PODEST / 2);            // stopień na podest (naprzeciw drzwi)
    // dwa nowe słupki tarasu przy ścianie (w rogach), jak dwa zewnętrzne
    { const postM = envMeshes.find(m => m.name === 'M_door_brown')?.material ?? new THREE.MeshStandardMaterial({ color: 0x4a2a1a });
      for (const y of [10.2, 16.6]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.75 + LIFT, 0.2), postM); o.position.set(11.72, PODEST + (2.75 + LIFT) / 2, -y); o.castShadow = true; scene.add(o); statics.push(o); } }
    // siatka chodzenia: dom (dolny poziom) i poddasze z tarasem (górny) o LIFT w górę; drzwi mieszkania mają już podniesione podłogi
    const up = Math.round(LIFT * 1000);
    for (let x = -6.1 + W.cell / 2; x < 11.6; x += W.cell) for (let y = 6.45 + W.cell / 2; y < 16.6; y += W.cell) { const i = cellIdx(x, y); if (grid[i] !== -32768) grid[i] += up; }
    for (let x = -1.66 + W.cell / 2; x < 4.97; x += W.cell) for (let y = 5.15 + W.cell / 2; y < 6.45; y += W.cell) { const i = cellIdx(x, y); if (grid[i] !== -32768 && grid[i] > 100) grid[i] += up; }
    for (let i = 0; i < grid2.length; i++) if (grid2[i] > -32767) grid2[i] += up;
    const setR = (x0, x1, y0, y1, h) => cellSet(x0, x1 - 0.01, y0, y1 - 0.01, h === null ? -32768 : Math.round(h * 1000));
    const setW = (x0, x1, y0, y1, h) => { const [a, b] = WARP(x0, y0), [c, d] = WARP(x1, y1); setR(a, c, b, d, h); };   // dawne współrzędne → nowe
    setW(TERR[0] + 0.05, TERR[1], TERR[2], TERR[3], PODEST);
    setW(TERR[1], TERR[1] + 0.32, 12.2, 14.4, PODEST / 2);
    for (const [x, y] of [[14.3, 10.2], [14.3, 16.6], [11.72, 10.2], [11.72, 16.6]]) setW(x - 0.15, x + 0.15, y - 0.15, y + 0.15, null);
  }
  // 5c) Dłuższy budynek (Janek 9.12.2026): geometria sceny i rzeczy dodane przy domu przesunięte/rozciągnięte jak siatka (warpX).
  //     Mieszkanie robi to samo u siebie (mieszkanie.js), działka sama stawia słup i jarzębinę dalej.
  {
    const v = new THREE.Vector3(), bb = new THREE.Box3(), inv = new THREE.Matrix4(), c = new THREE.Vector3(), m4 = new THREE.Matrix4();
    const inBand = b => inRegion(b.min.x, b.max.x, -b.max.z, -b.min.z);
    // tylna połać dachu mniej stroma (liftExt): dach, bale, szczyty domu; bez tarasu (balustrady za ścianą szczytu) i roślin
    const roofLift = o => envMeshes.includes(o) && !/^M_(hedge2?|ivy|flowerbush|spruce|larch|bark|grass|ground)/.test(o.name);
    const warpGeo = o => {      // wierzchołki w świecie
      o.updateMatrixWorld(true); o.geometry = o.geometry.clone(); const pa = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert(); let ch = 0;
      const lift = roofLift(o), isRoof = /roof/i.test(o.name), tw = /door_brown|wood/.test(o.name);
      for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const [nx, ny] = WARP(v.x, -v.z);
        const dh = lift && (isRoof || nx < 13.0 || (nx < 13.07 && !tw)) ? liftExt(nx, ny, v.y) : 0;
        if (nx !== v.x || ny !== -v.z || dh) { v.x = nx; v.z = -ny; v.y += dh; v.applyMatrix4(inv); pa.setXYZ(i, v.x, v.y, v.z); ch++; } }
      if (ch) { pa.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); }
    };
    // krzewy i drzewa sceny: każda bryła (spójny kawałek siatki) przesunięta cała, bez rozciągania
    const warpParts = o => {
      const g = o.geometry, pa = g.attributes.position, I = g.index.array, n = pa.count, par = new Int32Array(n).map((_, i) => i);
      const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      for (let t = 0; t < I.length; t += 3) { const a = find(I[t]), b = find(I[t + 1]), c2 = find(I[t + 2]); par[b] = a; par[find(c2)] = a; }
      const sx = new Map();
      for (let i = 0; i < n; i++) { const r = find(i); const e = sx.get(r) || [0, 0, 0]; e[0] += pa.getX(i); e[1] += -pa.getZ(i); e[2]++; sx.set(r, e); }
      let ch = 0;
      for (let i = 0; i < n; i++) { const e = sx.get(find(i)), cx = e[0] / e[2], cy = e[1] / e[2], [dx, dy] = warpD(cx, cy); if (dx || dy) { pa.setX(i, pa.getX(i) + dx); pa.setZ(i, pa.getZ(i) - dy); ch++; } }
      if (ch) { pa.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); }
    };
    const shift = (o, [dx, dy]) => { if (!dx && !dy) return; const p = o.parent; p.updateMatrixWorld(true); v.copy(o.position).applyMatrix4(p.matrixWorld); v.x += dx; v.z -= dy; o.position.copy(p.worldToLocal(v)); };
    const skip = new Set([mieszkanie.group]);
    for (const o of scene.children) if (o.name === 'dzialka') skip.add(o);
    const visit = o => {
      if (skip.has(o) || o.isPoints || o.isSkinnedMesh || o.isCamera) return;
      if (o.isLight) { if (!o.isDirectionalLight && !mieszkanie.lights.includes(o)) shift(o, warpD(o.position.x, -o.position.z)); return; }
      if (o.isInstancedMesh) {
        let ch = 0; const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); c.copy(p).applyMatrix4(o.matrixWorld); const [dx, dy] = warpD(c.x, -c.z); if (dx || dy) { m4.decompose(p, q, sc); p.x += dx; p.z -= dy; m4.compose(p, q, sc); o.setMatrixAt(i, m4); ch++; } }
        if (ch) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); o.computeBoundingBox?.(); }
        return;
      }
      if (o.isMesh || o.isLine) {
        bb.setFromObject(o); if (bb.isEmpty() || !inBand(bb)) return;
        if (envMeshes.includes(o) && /^M_(hedge2?|ivy|flowerbush|spruce|larch|bark)$/.test(o.name)) warpParts(o);
        else if (envMeshes.includes(o) || o.isLine || bb.max.x - bb.min.x >= 3) warpGeo(o);
        else { bb.getCenter(c); shift(o, warpD(c.x, -c.z)); }
        return;
      }
      if (o.isGroup || o.type === 'Object3D') {
        if (o.parent === scene && o.children.length && o.children.every(k => k.isMesh && !k.isInstancedMesh)) {   // mała grupa (np. dom okolicy): cała
          bb.setFromObject(o); if (!bb.isEmpty() && bb.max.x - bb.min.x < 3 && bb.max.z - bb.min.z < 3) { if (inBand(bb)) { bb.getCenter(c); shift(o, warpD(c.x, -c.z)); } return; }
        }
        for (const k of [...o.children]) visit(k);
      }
    };
    for (const o of [...scene.children]) visit(o);
  }
  // 5d) okno kuchni sąsiadującej ze szczytem (od drogi) wyśrodkowane na ścianie (kw w mieszkanie.js): ściana frontowa i okno sceny
  for (const o of envMeshes) {
    if (/^M_(hedge2?|ivy|flowerbush|spruce|larch|bark|grass|gravel|ground|roof|roofred)/.test(o.name)) continue;
    const pa = o.geometry.attributes.position; let ch = 0;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = -pa.getZ(i), h = pa.getY(i); if (y < 6.2 || y > 6.95 || h > 3.45 || h < -0.2) continue; const nx = kw(x, 12.95); if (nx !== x) { pa.setX(i, nx); ch++; } }
    if (ch) { pa.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); }
  }
  mieszkanie.doors.init((lvl, x, y, h) => { (lvl ? grid2 : grid)[cellIdx(x, y)] = h === null ? (lvl ? -32767 : -32768) : Math.round(h * 1000); });
  const EYE = 1.65, R = 0.18;
  // Szczyty niskich przeszkód (do 1,1 m nad gruntem), na które można wskoczyć. Liczone z geometrii przy wczytaniu.
  const tops = new Float32Array(W.w * W.h).fill(NaN);
  {
    const N = W.w * W.h, base = new Float32Array(N).fill(NaN), lo = new Float32Array(N).fill(-1e9), hiF = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (grid[i] !== -32768) base[i] = grid[i] / 1000;
    for (let pass = 0; pass < 6; pass++)            // grunt pod przeszkodą: średnia z sąsiadów
      for (let iy = 0; iy < W.h; iy++) for (let ix = 0; ix < W.w; ix++) {
        const i = iy * W.w + ix; if (!isNaN(base[i])) continue;
        let s = 0, n = 0;
        for (const j of [i - 1, i + 1, i - W.w, i + W.w]) if (j >= 0 && j < N && !isNaN(base[j]) && base[j] > -5) { s += base[j]; n++; }
        if (n) base[i] = s / n;
      }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const mesh of statics) {
      const P = mesh.geometry.attributes.position.array, I = mesh.geometry.index.array;
      for (let t = 0; t < I.length; t += 3) {
        a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3);
        const n = Math.min(80, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / 0.15));
        for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
          const fu = u / n, fv = v / n, fw = 1 - fu - fv;
          const x = a.x * fw + b.x * fu + c.x * fv, y = a.y * fw + b.y * fu + c.y * fv, z = a.z * fw + b.z * fu + c.z * fv;
          const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((-z - W.y0) / W.cell);
          if (ix < 0 || iy < 0 || ix >= W.w || iy >= W.h) continue;
          const i = iy * W.w + ix, h = y - base[i];
          if (h > 1.1 && h < 2.0) hiF[i] = 1; else if (h > 0.3 && h <= 1.1 && y > lo[i]) lo[i] = y;
        }
      }
    }
    for (let i = 0; i < N; i++) if (grid[i] === -32768 && !hiF[i] && lo[i] > -1e8) tops[i] = lo[i];
    // w bryle domu nie ma „szczytów przeszkód”: tam o przejściu decydują tylko podłogi, ściany i stan drzwi
    for (let x = -6.6; x < 11.7 + EXT; x += W.cell) for (let y = 6.4; y < 16.5 + EYT; y += W.cell) tops[cellIdx(x + 0.01, y + 0.01)] = NaN;
  }
  statics.push(...okolica.statics, ...mieszkanie.statics);    // budynki i drzewa okolicy zatrzymują pociski (dopiero po liczeniu szczytów przeszkód)
  const surface = (x, z, ref) => {   // wysokość, na której można stanąć (grunt albo szczyt niskiej przeszkody); ref = stopy
    const g = ground(x, z, ref); if (g !== null || onUpper(x, z, ref)) return g;
    const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((-z - W.y0) / W.cell);
    if (ix < 0 || iy < 0 || ix >= W.w || iy >= W.h) return null;
    const t = tops[iy * W.w + ix]; return isNaN(t) ? null : t;
  };
  let vy = 0, onGround = true, hvx = 0, hvz = 0;
  const pos = new THREE.Vector3(9.4, 0, -0.4);
  let feet = ground(pos.x, pos.z) ?? 0;
  let yaw = 0.14, pitch = -0.1;
  const canStand = (x, z) => {
    for (const [dx, dz] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) {
      const h = surface(x + dx, z + dz, feet);
      if (h === null || h - feet > (onGround ? 0.45 : 0.08) || feet - h > 2.5) return false;
    }
    return true;
  };
  const keys = new Set();
  const joy = { x: 0, y: 0 };      // joystick na telefonie
  let net = null;                  // gra sieciowa (net.js), null = gra jednoosobowa
  function walk(dt) {
    let fw = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y;
    let st = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x;
    if (net?.dead) fw = st = 0;      // martwy gracz leży do odrodzenia
    const mag = Math.min(1, Math.hypot(fw, st));
    let wx = 0, wz = 0;                    // zamierzona prędkość (m/s)
    if (mag > 0.05) {
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.x, joy.y) > 0.95;
      const speed = (run ? 5 : 2.2) * mag / Math.hypot(fw, st);
      wx = (-Math.sin(yaw) * fw + Math.cos(yaw) * st) * speed;
      wz = (-Math.cos(yaw) * fw - Math.sin(yaw) * st) * speed;
    }
    // na ziemi prędkość = sterowanie; w powietrzu zostaje pęd z wybicia (tylko lekka korekta)
    if (onGround) { hvx = wx; hvz = wz; }
    else { const k = Math.min(1, dt * 1.2); hvx += (wx - hvx) * k * 0.35; hvz += (wz - hvz) * k * 0.35; }
    if (hvx || hvz) {
      if (canStand(pos.x + hvx * dt, pos.z)) pos.x += hvx * dt; else hvx = 0;
      if (canStand(pos.x, pos.z + hvz * dt)) pos.z += hvz * dt; else hvz = 0;
    }
    const h = surface(pos.x, pos.z, feet) ?? feet;
    if (onGround && h < feet - 0.35) { onGround = false; vy = 0; }        // zejście z przeszkody: spadanie
    if (onGround) feet += (h - feet) * Math.min(1, dt * 12);
    else {
      vy -= 9.8 * dt; feet += vy * dt;
      if (feet <= h) { feet = h; vy = 0; onGround = true; }
    }
    // pod skosami poddasza oczy schodzą niżej (jak przy schylaniu się); w środku skok nie przebija sufitu
    const ceil = mieszkanie.ceilAt(pos.x, -pos.z, feet);
    if (!onGround && vy > 0 && feet + 1.8 > ceil) vy = 0;
    camera.position.set(pos.x, feet + (net?.dead ? 0.35 : Math.max(0.9, Math.min(EYE, ceil - feet - 0.15))), pos.z);
    camera.rotation.set(pitch + fps.punch.x, yaw + fps.punch.y, 0);   // odrzut nie zmienia celu na stałe
  }

  // ---- dźwięk przestrzenny przy postaciach
  const audio = new Audio('data/audio.mp3');
  audio.muted = MUTE;
  audio.preload = 'auto';
  let listener = null, sound = null;
  function startAudio() {
    if (!listener) {
      listener = new THREE.AudioListener(); camera.add(listener); scene.add(camera);
      sound = new THREE.PositionalAudio(listener);
      sound.setMediaElementSource(audio);
      sound.setRefDistance(3); sound.setRolloffFactor(1.1); sound.setDistanceModel('inverse');
      sound.setVolume(+$('vol').value);
      scene.add(sound);
    }
    listener.context.resume();
    if (audio.currentTime >= KONIEC - .05) audio.currentTime = 0;     // po końcu nagrania (10:00) od początku
    audio.play();
  }

  // ---- strzelanie (fikcyjne postacie)
  const fps = createFps({ scene, camera, ground, walk: W, statics, muted: MUTE, shootables: okolica.shootables, area: { x0: -25, x1: 60, y0: -18, y1: 60 } });
  pose(0);
  const car = createCar({ scene, ground, walk: W, fps, golf });
  const carTemplate = car.root.clone();     // Golf innych graczy (gra sieciowa)
  okolica.setAudio(fps.vehicle);

  // ---- TEST MODE: mapa testowa, kartka z przyciskiem na tablicy ogłoszeń i słupek z powrotem
  testMap = buildTestowa({ scene });
  statics.push(...testMap.statics); okolica.shootables.push(...testMap.shootables);
  const FULEDA_AREA = { x0: -25, x1: 60, y0: -18, y1: 60 };
  let kartka = null, plakat = null;
  {   // tablica ogłoszeń (po przesunięciu): przód zwrócony w stronę +z, kartka po prawej stronie, obok papierów
    let x0 = 1e9, x1 = -1e9, zf = -1e9, y0 = 1e9, y1 = -1e9;
    for (const m of envMeshes) {
      if (m.name !== 'M_door_brown') continue;
      const P = m.geometry.attributes.position.array;
      for (let i = 0; i < P.length; i += 3) if (P[i] > 20.1 && P[i] < 22.0 && P[i + 2] > -7.0 && P[i + 2] < -6.0 && P[i + 1] > 0.8 && P[i + 1] < 2.2) {   // tablica w nowym miejscu (x 20,3–21,9, y 6,1–6,9)
        x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); zf = Math.max(zf, P[i + 2]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]);
      }
    }
    if (x1 > -1e8) {
      kartka = kartkaTestMode({ scene, at: new THREE.Vector3(x1 - 0.2, (y0 + y1) / 2, zf + 0.012), normal: new THREE.Vector3(0, 0, 1) });
      // plakat WANTED z Basią po lewej stronie tablicy (na starych ogłoszeniach)
      plakat = plakatWanted({ scene, renderer, POST, at: new THREE.Vector3(x0 + 0.33, (y0 + y1) / 2 + 0.02, zf + 0.02), normal: new THREE.Vector3(0, 0, 1) });
    }
  }
  let testMode = false;
  const moonP = moon.position.clone(), moonT = moon.target.position.clone();
  function przenies(doTestu) {
    testMode = doTestu;
    const off = doTestu ? testMap.root.position : new THREE.Vector3();
    moon.position.copy(moonP).add(off); moon.target.position.copy(moonT).add(off); moon.target.updateMatrixWorld();
    if (doTestu) { const s = testMap.spawn; pos.set(s.pos.x, 0, s.pos.z); yaw = s.yaw; fps.setMode({ area: testMap.area, count: 20, woman: false }); }
    else { const b = kartka ? kartka.btnPos : new THREE.Vector3(20.6, 0, -5); pos.set(b.x, 0, b.z + 1.4); yaw = 0; fps.setMode({ area: FULEDA_AREA, count: 4, woman: true }); }
    feet = surface(pos.x, pos.z) ?? 0; vy = 0; onGround = true; hvx = hvz = 0; pitch = -0.05;
  }
  // przycisk w zasięgu ręki: odległość od oczu i patrzenie mniej więcej w jego stronę
  const camFwd = new THREE.Vector3();
  // rzeczy do użycia klawiszem E: wybierana ta, na którą najbardziej patrzysz
  const wyciszBasie = () => { fps.basiaCicho = !fps.basiaCicho; plakat?.setCicho(fps.basiaCicho); };
  function przycisk() {
    if (car.driving) return null;
    const cele = testMode ? [[testMap.backBtnPos, 'Powrót na Fuledę', () => przenies(false)]]
      : [[kartka?.btnPos, 'TEST MODE: mapa testowa', () => przenies(true)],
         [plakat?.pos, () => fps.basiaCicho ? 'Basia: włącz dźwięk' : 'Basia: wycisz', wyciszBasie]];
    camera.getWorldDirection(camFwd);
    let best = null, bd = 0.5;
    for (const [b, nazwa, akcja] of cele) {
      if (!b || camera.position.distanceTo(b) > 2.2) continue;
      const dot = camFwd.dot(b.clone().sub(camera.position).normalize());
      if (dot > bd) { bd = dot; best = { nazwa: typeof nazwa === 'function' ? nazwa() : nazwa, akcja }; }
    }
    return best;
  }
  const camRay = new THREE.Raycaster(), camDir = new THREE.Vector3();
  const camBlockers = statics.filter(m => !/grass|lawn|road|terrain|gravel|sand|dirt|ground|path/i.test(m.name) && (m.geometry.index?.count ?? m.geometry.attributes.position.count) < 300000);
  let touchHand = false, touchHorn = false;
  const carInput = () => ({
    throttle: Math.max(-1, Math.min(1, (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y)),
    steer: Math.max(-1, Math.min(1, (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x)),
    hand: keys.has('Space') || touchHand, horn: keys.has('KeyH') || touchHorn,
  });
  function interact() {
    if (net?.dead) return;
    { const b = przycisk(); if (b) { b.akcja(); return; } }
    if (car.driving || car.near(pos)) { toggleCar(); return; }
    const d = mieszkanie.doors.nearest(pos.x, -pos.z, feet);
    if (d) mieszkanie.doors.toggle(d);
  }
  const useHint = document.createElement('div');
  useHint.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);font:bold 16px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none;display:none';
  document.body.appendChild(useHint);
  function toggleCar() {
    if (car.driving) {
      const p = car.exit(); pos.set(p.x, 0, p.z); feet = surface(p.x, p.z) ?? 0; vy = 0; onGround = true; hvx = hvz = 0;
      yaw = car.heading + Math.PI + yaw;
    } else if (car.near(pos)) { car.enter(); yaw = 0; pitch = -0.08; keys.clear(); }
  }

  // ---- sterowanie
  const canvas = renderer.domElement;
  const fine = matchMedia('(pointer: fine)').matches;
  const lock = () => { if (fine) canvas.requestPointerLock?.()?.catch?.(() => {}); };
  const startGame = () => {
    $('start').classList.add('hidden'); kreator.zamknij(); net?.showHud(); $('bar').classList.remove('hidden'); startAudio(); fps.start(); lock();
    if (!fine) {     // telefon: pełny ekran i orientacja pozioma (gdzie przeglądarka na to pozwala)
      document.body.classList.add('touch');
      // iPhone (Safari) nie ma pełnego ekranu dla stron: wtedy po prostu gramy w oknie
      try { const fs = document.documentElement.requestFullscreen?.(); if (fs && fs.then) fs.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {}
    }
  };
  $('go').onclick = () => (ROOM && !net ? joinGame() : startGame());
  canvas.addEventListener('click', lock);
  canvas.addEventListener('mousedown', e => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) fps.press();
    if (e.button === 2) fps.toggleAim();
  });
  addEventListener('mouseup', e => { if (e.button === 0) fps.release(); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (document.pointerLockElement === canvas) fps.cycle(Math.sign(e.deltaY)); });
  // ---- telefon: joystick (lewy dół), przyciski (prawa strona), rozglądanie przeciąganiem
  const btn = (id, down, up) => {
    $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); $(id).classList.add('on'); down(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(ev, () => { $(id).classList.remove('on'); up?.(); });
  };
  btn('tReload', () => fps.reload());
  btn('tSwap', () => { if (car.driving) car.toggleView(); else fps.cycle(1); });
  btn('tAim', () => fps.toggleAim());
  btn('tJump', () => { if (car.driving) touchHand = true; else jump(); }, () => { touchHand = false; });
  btn('tCar', () => interact());
  // Każdy palec śledzony osobno (multitouch): ruch lewą ręką, rozglądanie prawą, strzał nie przerywa obracania.
  const TOUCH_K = 0.0055;
  const lookFinger = (el, onDown, onUp) => {
    let id = null, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); if (id !== null) return;
      id = e.pointerId; lx = e.clientX; ly = e.clientY; try { el.setPointerCapture(id); } catch {}
      el.classList.add('on'); onDown?.();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      look(e.clientX - lx, e.clientY - ly, TOUCH_K * fps.sens()); lx = e.clientX; ly = e.clientY;
    });
    const end = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); onUp?.(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  lookFinger($('lookZone'));
  lookFinger($('tFire'), () => { if (car.driving) touchHorn = true; else fps.press(); }, () => { touchHorn = false; fps.release(); });   // przytrzymany strzał też obraca kamerę; w aucie klakson
  btn('tFire2', () => fps.press(), () => fps.release());
  {   // pływający joystick: pojawia się tam, gdzie dotkniesz lewej części ekranu
    const zone = $('moveZone'), pad = $('joy'), knob = $('knob'); let id = null, cx = 0, cy = 0;
    const set = e => {
      const r = pad.clientWidth / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
      if (d > r) { dx *= r / d; dy *= r / d; }
      joy.x = dx / r; joy.y = dy / r;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    zone.addEventListener('pointerdown', e => {
      e.preventDefault(); if (id !== null) return;
      id = e.pointerId; try { zone.setPointerCapture(id); } catch {}
      cx = e.clientX; cy = e.clientY;
      pad.style.left = `${cx - pad.clientWidth / 2}px`; pad.style.top = `${cy - pad.clientHeight / 2}px`; pad.style.bottom = 'auto';
      pad.classList.add('on'); set(e);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const end = e => {
      if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = '';
      pad.style.left = pad.style.top = pad.style.bottom = ''; pad.classList.remove('on');
    };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  }
  const look = (dx, dy, k) => { yaw -= dx * k; pitch = Math.max(-1.4, Math.min(1.4, pitch - dy * k)); };
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, 0.0023 * fps.sens()); });
  let drag = null;     // rozglądanie palcem: przesuń w prawo = obrót w prawo (jak w grach FPS)
  canvas.addEventListener('pointerdown', e => { if (document.pointerLockElement !== canvas && !drag) drag = [e.clientX, e.clientY, e.pointerId]; });
  const dragEnd = e => { if (drag && e.pointerId === drag[2]) drag = null; };
  addEventListener('pointerup', dragEnd);
  addEventListener('pointercancel', dragEnd);
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag[2] || document.pointerLockElement === canvas) return;
    look(e.clientX - drag[0], e.clientY - drag[1], (fine ? -0.004 : 0.006) * fps.sens()); drag = [e.clientX, e.clientY, e.pointerId];
  });
  const toggle = () => audio.paused ? startAudio() : audio.pause();
  const jump = () => { if (onGround) { vy = 4.7; onGround = false; } };   // ok. 1,1 m w górę
  $('play').onclick = e => { toggle(); e.target.blur(); };
  audio.onplay = () => $('play').textContent = '❚❚';
  audio.onpause = () => $('play').textContent = '▶';
  addEventListener('keydown', e => {
    if (!$('start').classList.contains('hidden')) return;
    if (e.code === 'KeyE') { if (!e.repeat) interact(); return; }
    if (e.code === 'KeyZ') { if (!e.repeat && car.driving) car.toggleView(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (car.driving) keys.add('Space'); else if (!e.repeat) jump(); return; }
    if (e.code === 'KeyR') fps.reload();
    if (/^Digit[1-7]$/.test(e.code)) fps.select(+e.code[5] - 1);
    if (e.code.startsWith('Arrow')) e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  $('seek').max = KONIEC;
  let seeking = false;
  $('seek').oninput = e => { seeking = true; audio.currentTime = +e.target.value; };
  $('seek').onchange = e => { seeking = false; e.target.blur(); };
  $('vol').oninput = e => sound?.setVolume(+e.target.value);

  // ---- pętla
  const clock = new THREE.Clock();
  let tKoniec = null, tScena = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (audio.currentTime >= KONIEC && !audio.paused) { audio.pause(); audio.currentTime = KONIEC; }   // 10:00: koniec nagrania (dalej tylko trzaski)
    const t = Math.min(audio.currentTime, KONIEC);            // nagranie jest zegarem animacji
    pose(t);
    // po końcu nagrania scena trwa dalej (postacie idą na górę): własny zegar od chwili zakończenia
    if (t >= KONIEC - .05) { if (tKoniec === null) tKoniec = performance.now(); tScena = KONIEC + (performance.now() - tKoniec) / 1000; } else { tKoniec = null; tScena = t; }
    pozaAktorow(dt, tScena);
    if (sound) {             // źródło dźwięku przy postaciach (manekinach); od ok. 9:30 idzie z chłopakami na górę
      if (aktorzy.length) {
        const kto = tScena >= NA_GORE_T ? aktorzy.filter(a => a.trasa?.some(e => e.gora)) : aktorzy;
        sound.position.set(0, 0, 0); for (const a of kto) sound.position.add(a.model.kosci.hips.getWorldPosition(vA));
        sound.position.divideScalar(kto.length); sound.position.y += .5;
      } else sound.position.copy(group);
    }
    const nearCar = car.update(dt, carInput(), car.driving ? null : camera.position);
    if (car.driving) {        // widok zza kierownicy; mysz rozgląda się względem auta
      yaw = Math.max(-2.2, Math.min(2.2, yaw));
      if (car.view === 3) {     // widok z tyłu (Z), kamera płynnie dogania auto
        const c = car.chase(dt, yaw, pitch);
        // kamera nie wchodzi w drzewa, krzaki i ściany: zatrzymuje się przed przeszkodą
        camRay.set(c.look, camDir.copy(c.pos).sub(c.look).normalize()); camRay.far = c.pos.distanceTo(c.look);
        const hit = camRay.intersectObjects(camBlockers, false)[0];
        camera.position.copy(hit ? camDir.multiplyScalar(Math.max(0.8, hit.distance - 0.3)).add(c.look) : c.pos);
        camera.lookAt(c.look);
      } else {
        camera.position.copy(car.eye());
        camera.rotation.set(pitch, car.heading + Math.PI + yaw, 0);
      }
    } else walk(dt);
    // drzwi: animacja, postacie same otwierają zamknięte drzwi na swojej drodze, podpowiedź E
    mieszkanie.doors.update(dt);
    for (const n of fps.vehicle.npcs) {
      if (!n.alive || !n.route || n.kind === 'woman') continue;     // Basia nie otwiera drzwi sama
      const d = mieszkanie.doors.nearest(n.root.position.x, -n.root.position.z, n.root.position.y, 1.2);
      if (d && !d.open) mieszkanie.doors.toggle(d);
    }
    { const d = !car.driving && !nearCar ? mieszkanie.doors.nearest(pos.x, -pos.z, feet) : null, b = przycisk();
      useHint.style.display = d || b ? '' : 'none';
      if (b) useHint.textContent = `${fine ? 'E' : '✋'} – ${b.nazwa}`;
      else if (d) useHint.textContent = `${fine ? 'E' : '✋'} – ${d.open ? 'zamknij' : 'otwórz'} drzwi`; }
    fps.update(dt);
    net?.update(dt);
    const others = net?.host ? net.kickers(dt) : [];
    okolica.updateBalls(dt, car.driving ? null : new THREE.Vector3(pos.x, feet + EYE, pos.z), { x: hvx, z: hvz }, car, others);
    if (testMode || net?.host) testMap.update(dt, testMode ? new THREE.Vector3(pos.x, feet + EYE, pos.z) : null, { x: hvx, z: hvz }, others);
    if (!seeking) $('seek').value = t;
    $('time').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    renderer.render(scene, camera);
  });
  window.__dbg = { plakat, przycisk, przenies, get testMode() { return testMode; }, testMap, kartka, aktorzy, pos, audio, jump, car, toggleCar, keys, okolica, mieszkanie, surface, get feet() { return feet; }, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, setView: (x, z, y, p, ref = 0) => { pos.set(x, 0, z); feet = surface(x, z, ref) ?? 0; vy = 0; onGround = true; yaw = y; pitch = p; }, ground, renderer, group, fps, camera };

  // ---- gra sieciowa: host tworzy grę i dostaje link, goście wchodzą przez link ?gra=KOD
  const ROOM = roomFromUrl();
  const netCtx = {
    scene, fps, okolica, testMap, carTemplate,
    getLocal: () => ({ x: pos.x, feet, z: pos.z, yaw, pitch, driving: car.driving, carPos: car.root.position, carQ: car.root.quaternion }),
    onDeath() { if (car.driving) toggleCar(); fps.setDriving(true); fps.release(); keys.clear(); },
    respawn() {
      if (testMode) { const s = testMap.spawn; pos.set(s.pos.x + (Math.random() - 0.5) * 4, 0, s.pos.z + (Math.random() - 0.5) * 4); }
      else {      // przy drodze przed domem, w losowym wolnym miejscu
        for (let i = 0; i < 30; i++) { pos.set(9.4 + (Math.random() - 0.5) * 8, 0, -0.4 + (Math.random() - 0.5) * 3); if (surface(pos.x, pos.z) !== null) break; }
      }
      feet = surface(pos.x, pos.z) ?? 0; vy = 0; onGround = true; hvx = hvz = 0; pitch = -0.05;
      fps.setDriving(false);
    },
  };
  const mpName = $('mpName'), mpInfo = $('mpInfo');
  mpName.value = localStorage.getItem('fuledaImie') || '';
  const playerName = () => { const n = mpName.value.trim().slice(0, 16) || `Gracz ${1 + Math.floor(Math.random() * 90)}`; localStorage.setItem('fuledaImie', mpName.value.trim()); return n; };
  async function joinGame() {
    $('go').disabled = true; $('go').textContent = 'Łączenie…';
    try {
      net = await createNet({ host: false, room: ROOM, name: playerName(), opis: kreator.opis(), ctx: netCtx, onStatus: t => { mpInfo.textContent = t; } });
      startGame();
    } catch (e) {
      mpInfo.innerHTML = `${e.message}<br><a href="${location.pathname}" style="color:#ffd27a">Graj sam</a>`;
      $('go').disabled = false; $('go').textContent = 'Spróbuj jeszcze raz';
    }
  }
  if (ROOM) {
    $('mpHost').classList.add('hidden');
    mpInfo.textContent = `Dołączasz do gry ${ROOM} (2–${MAX_PLAYERS} graczy).`;
  } else {
    $('mpHost').disabled = false;
    $('mpHost').onclick = async () => {
      $('mpHost').disabled = true; $('mpHost').textContent = 'Tworzenie gry…';
      try {
        let err = null;
        for (let i = 0; i < 3 && !net; i++) {      // kod zajęty: nowy kod
          try { net = await createNet({ host: true, room: newRoom(), name: playerName(), opis: kreator.opis(), ctx: netCtx }); } catch (e) { err = e; }
        }
        if (!net) throw err;
        const link = net.link;
        mpInfo.innerHTML = `Wyślij znajomym link (do ${MAX_PLAYERS - 1} osób):<br><b id="mpLink">${link}</b><br>` +
          `<button id="mpCopy">Kopiuj link</button> <span id="mpCopied"></span><br><small>Gra trwa, dopóki masz otwartą tę kartę.</small>`;
        $('mpCopy').onclick = () => navigator.clipboard?.writeText(link).then(() => { $('mpCopied').textContent = 'skopiowano'; }, () => { $('mpCopied').textContent = 'zaznacz i skopiuj ręcznie'; });
        $('mpHost').classList.add('hidden');
        $('go').textContent = 'Wejdź do gry';
      } catch (e) {
        mpInfo.textContent = e.message; $('mpHost').disabled = false; $('mpHost').textContent = 'Graj ze znajomymi';
      }
    };
  }
  window.__dbg.net = () => net;

  $('go').disabled = false;
  $('go').textContent = ROOM ? 'Dołącz do gry' : 'Wejdź na Fuledę';
}

main().catch(e => { $('go').textContent = 'Błąd wczytywania: ' + e.message; console.error(e); });
