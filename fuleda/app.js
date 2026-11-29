import * as THREE from 'three';
import { createFps } from './fps.js';

const MUTE = new URLSearchParams(location.search).has('cisza');   // ?cisza = bez dźwięku (testy)

const $ = id => document.getElementById(id);
const get = async (url, kind) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return kind === 'json' ? r.json() : r.arrayBuffer();
};

async function main() {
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
    if (m.opacity) { mat.transparent = true; mat.opacity = m.opacity; mat.depthWrite = false; }
    if (m.nofog || m.name === 'M_moonpath') mat.fog = false;
    return mat;
  });

  // ---- siatki
  const view = (Type, [off, n]) => new Type(geo, off, n);
  const nBones = S.anim.bones;
  let base = 0;
  const statics = [];   // tylko otoczenie zatrzymuje pociski; postacie z nagrania nie są celem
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
      if (!mats[m.mat].transparent) statics.push(mesh);
    } else {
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
    const p = new THREE.PointLight(0xffffff, l.energy * (l.type === 'AREA' ? 0.22 : 0.18), 16, 1.7);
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

  // ---- chodzenie po terenie
  const W = S.walk, grid = new Int16Array(walkBuf);
  const ground = (x, z) => {       // three: (x, y w górę, z) ; Blender: y = -z
    const ix = Math.floor((x - W.x0) / W.cell), iy = Math.floor((-z - W.y0) / W.cell);
    if (ix < 0 || iy < 0 || ix >= W.w || iy >= W.h) return null;
    const v = grid[iy * W.w + ix];
    return v === -32768 ? null : v / 1000;
  };
  const EYE = 1.65, R = 0.18;
  const pos = new THREE.Vector3(9.4, 0, -0.4);
  let feet = ground(pos.x, pos.z) ?? 0;
  let yaw = 0.14, pitch = -0.1;
  const canStand = (x, z) => {
    for (const [dx, dz] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) {
      const h = ground(x + dx, z + dz);
      if (h === null || h - feet > 0.45 || feet - h > 1.0) return false;
    }
    return true;
  };
  const keys = new Set();
  let holdForward = false;
  function walk(dt) {
    let fw = (keys.has('KeyW') || keys.has('ArrowUp') || holdForward ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let st = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (fw || st) {
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5 : 2.2) * dt / Math.hypot(fw, st);
      const dx = (-Math.sin(yaw) * fw + Math.cos(yaw) * st) * speed;
      const dz = (-Math.cos(yaw) * fw - Math.sin(yaw) * st) * speed;
      if (canStand(pos.x + dx, pos.z)) pos.x += dx;
      if (canStand(pos.x, pos.z + dz)) pos.z += dz;
    }
    const h = ground(pos.x, pos.z);
    if (h !== null) feet += (h - feet) * Math.min(1, dt * 12);
    camera.position.set(pos.x, feet + EYE, pos.z);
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
    audio.play();
  }

  // ---- strzelanie (fikcyjne postacie)
  const fps = createFps({ scene, camera, ground, walk: W, statics, muted: MUTE });

  // ---- sterowanie
  const canvas = renderer.domElement;
  const fine = matchMedia('(pointer: fine)').matches;
  const lock = () => { if (fine) canvas.requestPointerLock?.()?.catch?.(() => {}); };
  $('go').onclick = () => { $('start').classList.add('hidden'); $('bar').classList.remove('hidden'); startAudio(); fps.start(); lock(); };
  canvas.addEventListener('click', lock);
  canvas.addEventListener('mousedown', e => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) fps.press();
    if (e.button === 2) fps.toggleAim();
  });
  addEventListener('mouseup', e => { if (e.button === 0) fps.release(); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (document.pointerLockElement === canvas) fps.cycle(Math.sign(e.deltaY)); });
  $('shoot').addEventListener('pointerdown', e => { e.preventDefault(); fps.press(); });
  $('shoot').addEventListener('pointerup', () => fps.release());
  $('shoot').addEventListener('pointerleave', () => fps.release());
  $('reload').addEventListener('pointerdown', e => { e.preventDefault(); fps.reload(); });
  $('aim').addEventListener('pointerdown', e => { e.preventDefault(); fps.toggleAim(); });
  $('weapon').addEventListener('pointerdown', e => { e.preventDefault(); fps.cycle(1); });
  const look = (dx, dy, k) => { yaw -= dx * k; pitch = Math.max(-1.4, Math.min(1.4, pitch - dy * k)); };
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, 0.0023 * fps.sens()); });
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (document.pointerLockElement !== canvas) drag = [e.clientX, e.clientY]; });
  addEventListener('pointerup', () => { drag = null; holdForward = false; });
  addEventListener('pointercancel', () => { drag = null; holdForward = false; });
  canvas.addEventListener('pointermove', e => {
    if (!drag || document.pointerLockElement === canvas) return;
    look(e.clientX - drag[0], e.clientY - drag[1], -0.004); drag = [e.clientX, e.clientY];
  });
  $('fwd').addEventListener('pointerdown', () => { holdForward = true; });
  const toggle = () => audio.paused ? startAudio() : audio.pause();
  $('play').onclick = e => { toggle(); e.target.blur(); };
  audio.onplay = () => $('play').textContent = '❚❚';
  audio.onpause = () => $('play').textContent = '▶';
  addEventListener('keydown', e => {
    if (!$('start').classList.contains('hidden')) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) toggle(); return; }
    if (e.code === 'KeyR') fps.reload();
    if (/^Digit[1-4]$/.test(e.code)) fps.select(+e.code[5] - 1);
    if (e.code.startsWith('Arrow')) e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  $('seek').max = S.anim.duration;
  let seeking = false;
  $('seek').oninput = e => { seeking = true; audio.currentTime = +e.target.value; };
  $('seek').onchange = e => { seeking = false; e.target.blur(); };
  $('vol').oninput = e => sound?.setVolume(+e.target.value);

  // ---- pętla
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = audio.currentTime;            // nagranie jest zegarem animacji
    pose(t);
    if (sound) sound.position.copy(group);
    walk(dt);
    fps.update(dt);
    if (!seeking) $('seek').value = t;
    $('time').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    renderer.render(scene, camera);
  });
  window.__dbg = { pos, audio, setView: (x, z, y, p) => { pos.set(x, 0, z); feet = ground(x, z) ?? 0; yaw = y; pitch = p; }, ground, renderer, group, fps, camera };

  $('go').disabled = false;
  $('go').textContent = 'Wejdź na Fuledę';
}

main().catch(e => { $('go').textContent = 'Błąd wczytywania: ' + e.message; console.error(e); });
