// Kreator postaci na ekranie startowym: mały podgląd manekina (postacie.js) i najważniejsze ustawienia.
// Wybrany opis (JSON jak w postacie\kreator_postaci.html) zapisuje się w przeglądarce i idzie do gry sieciowej (net.js),
// więc inni gracze widzą tę postać.
import * as THREE from 'three';
import * as POST from './postacie.js';

const KLUCZ = 'fuledaPostac';
const PRESETY = {
  'Przeciętny przechodzień': POST.opis(),
  'Chudy i wysoki': POST.opis({ wzrost: 192, tusza: .05, konczyny: .82, barki: .95, biodra: .9, nogi: 1.06, skora: '#e8bfa3', oczy: '#3a5a8a', wlosy: { kolor: '#8a6a3a' }, twarz: { dl: 1.1, szer: .92, nos: 1.15, policzki: .7 },
    ubrania: { koszulka: { on: true, kolor: '#7a2e2e' }, spodnie: { on: true, kolor: '#3a3328' }, kurtka: { on: true, kolor: '#2e4a7a' } } }),
  'Krępy': POST.opis({ wzrost: 170, tusza: .6, konczyny: 1.25, barki: 1.2, biodra: 1.05, nogi: .94, zarost: 'broda', wlosy: { kolor: '#111111' }, twarz: { szer: 1.1, zuchwa: 1.2, nos: 1.1, brwi: .9, uszy: .9 },
    ubrania: { koszulka: { on: true, kolor: '#5a6b3a' }, spodnie: { on: true, kolor: '#222222' }, czapka: { on: true, kolor: '#111111' } } }),
  'Starszy pan z brzuchem': POST.opis({ wzrost: 168, tusza: .75, konczyny: .9, barki: .95, biodra: 1.05, nogi: .96, garb: .6, zarost: 'kilkudniowy', wlosy: { styl: 'lysiejace', kolor: '#a8a8a8' },
    twarz: { nos: 1.3, uszy: 1.2, odst: .55, zuchwa: .9, policzki: .3, broda: .3 },
    ubrania: { koszulka: { on: true, kolor: '#e8e4da' }, spodnie: { on: true, kolor: '#4a4a42' }, kurtka: { on: true, kolor: '#6b4a2a' }, czapka: { on: true, kolor: '#3a3328' } } }),
  'Niska kobieta': POST.opis({ wzrost: 158, tusza: .45, konczyny: .9, barki: .84, biodra: 1.2, nogi: .98, skora: '#f1cdb3', oczy: '#4a6a3a', wlosy: { styl: 'dluzsze', kolor: '#0b0b0b' },
    twarz: { szer: 1.06, zuchwa: .82, nos: .78, oczyW: 1.15, broda: .25, brwi: .2, uszy: .9, odst: .1 },
    ubrania: { koszulka: { on: true, kolor: '#f2f2ee' }, spodnie: { on: true, kolor: '#161616' } } }),
};
const SUW = [['wzrost', 'Wzrost', 145, 205, 1, v => v + ' cm'], ['tusza', 'Tusza', 0, 1, .01, v => Math.round(v * 100) + '%'],
  ['barki', 'Barki', .8, 1.25, .01, v => '×' + v.toFixed(2)], ['biodra', 'Biodra', .8, 1.25, .01, v => '×' + v.toFixed(2)],
  ['konczyny', 'Ręce i nogi', .7, 1.35, .01, v => '×' + v.toFixed(2)]];
const UBR = [['koszulka', 'Koszulka'], ['spodnie', 'Spodnie'], ['kurtka', 'Kurtka'], ['czapka', 'Czapka'], ['buty', 'Buty']];

const CSS = `
#kreator{display:flex;gap:12px;background:rgba(20,17,12,.85);border:1px solid #5a4d2e;border-radius:10px;padding:10px;text-align:left;font-size:13px;max-width:560px}
#kreator .kfig{position:relative;flex:0 0 200px;height:300px;border-radius:8px;overflow:hidden;background:#17120e;cursor:grab;touch-action:none}
#kreator .kfig canvas{width:100%;height:100%;display:block}
#kreator .kfig span{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:11px;opacity:.6;pointer-events:none}
#kreator .kpan{flex:1;display:flex;flex-direction:column;gap:3px;max-height:300px;overflow-y:auto;padding-right:4px}
#kreator h3{margin:2px 0;font-size:14px;color:#ffd27a}
#kreator .kr{display:grid;grid-template-columns:5.6em 1fr 3.4em;align-items:center;gap:6px}
#kreator .kr output{text-align:right;white-space:nowrap;opacity:.7;font-variant-numeric:tabular-nums}
#kreator input[type=range]{width:100%;accent-color:#c08a2e;margin:0}
#kreator .kc{display:flex;align-items:center;gap:6px;min-height:26px}
#kreator .kc input[type=color]{margin-left:auto;width:36px;height:24px;padding:0 2px;border:1px solid #5a4d2e;border-radius:4px;background:none}
#kreator .kc input[type=checkbox]{accent-color:#c08a2e;width:16px;height:16px;margin:0}
#kreator select{font:inherit;background:#15130e;color:#f1e9d2;border:1px solid #8a7a4a;border-radius:4px;padding:3px 4px}
#kreator .kc select{margin-left:auto}
#kreator .kb{display:flex;gap:6px}#kreator .kb>*{flex:1}
#kreator button{padding:4px 8px;font-size:13px}
@media (pointer: coarse), (max-height: 520px){
  #kreator{max-width:none;width:min(640px,100%)} #kreator .kfig{flex-basis:150px;height:220px} #kreator .kpan{max-height:220px}
}`;

const $ = (root, sel) => root.querySelector(sel);

export function createKreator(el, { onChange = () => {} } = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let spec;
  try { spec = POST.opis(JSON.parse(localStorage.getItem(KLUCZ))); POST.generuj(spec); } catch { spec = POST.losowyOpis(); }
  if (!localStorage.getItem(KLUCZ)) spec = POST.losowyOpis();

  el.innerHTML = `<div class="kfig"><span>przeciągnij, żeby obrócić</span></div><div class="kpan">
    <h3>Twoja postać</h3>
    <div class="kb"><select data-k="preset" aria-label="Gotowy wzór"><option value="">Wzór…</option>${Object.keys(PRESETY).map(k => `<option>${k}</option>`).join('')}</select>
      <button data-k="losuj">Losuj</button><button data-k="losujTw">Twarz</button></div>
    ${SUW.map(([k, l, a, b, s]) => `<label class="kr">${l}<input type="range" data-s="${k}" min="${a}" max="${b}" step="${s}"><output data-o="${k}"></output></label>`).join('')}
    <label class="kc">Skóra<input type="color" data-k="skora"></label>
    <label class="kc">Włosy<select data-k="styl"><option value="brak">Łysy</option><option value="krotkie">Krótkie</option><option value="lysiejace">Łysiejące</option><option value="dluzsze">Dłuższe</option></select><input type="color" data-k="wlosyK" style="margin-left:6px"></label>
    <label class="kc">Zarost<select data-k="zarost"><option value="brak">Brak</option><option value="kilkudniowy">Kilkudniowy</option><option value="broda">Broda</option><option value="kozia">Kozia bródka i wąsy</option></select></label>
    ${UBR.map(([k, l]) => `<label class="kc">${k === 'buty' ? '' : `<input type="checkbox" data-u="${k}">`}${l}<input type="color" data-c="${k}"></label>`).join('')}
  </div>`;
  const fig = $(el, '.kfig');

  // ---- podgląd 3D
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  fig.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x17120e);
  const cam = new THREE.PerspectiveCamera(30, 2 / 3, .05, 30);
  scene.add(new THREE.HemisphereLight(0xffe9cc, 0x2a1e14, .9));
  const lamp = new THREE.DirectionalLight(0xffdcae, 2.4); lamp.position.set(2.5, 4, 3); scene.add(lamp);
  const rim = new THREE.DirectionalLight(0x9fb4ff, .6); rim.position.set(-3, 2, -2); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(.5, 40), new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: .9 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const stage = new THREE.Group(); scene.add(stage);
  let def = null, model = null, rotY = -0.5, drag = null, pending = false, zywy = true;
  const clock = new THREE.Clock();

  function przebuduj() {
    if (model) { stage.remove(model.root); POST.zwolnij(model.root); for (const pl of model.plachty) { scene.remove(pl.mesh); pl.mesh.geometry.dispose(); } }
    def = POST.generuj(spec); model = POST.zbuduj(def, spec, { glowaNR: 32, glowaNC: 48 }); stage.add(model.root);
    const { P, hipsY } = POST.poza('idzie', clock.elapsedTime, spec, def); POST.ustawPoze(model.kosci, P); model.kosci.hips.position.y = hipsY;
    stage.updateMatrixWorld(true);
    for (const pl of model.plachty) { scene.add(pl.mesh); POST.startPlachty(pl, model); }
    const H = spec.wzrost / 100; cam.position.set(0, H * .55, 1.5 + H * 1.55); cam.lookAt(0, H * .5, 0);
  }
  const zmien = (ui = false) => {
    if (ui) doUI();
    try { localStorage.setItem(KLUCZ, JSON.stringify(spec)); } catch {}
    onChange(spec);
    if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; if (zywy) przebuduj(); }); }
  };

  // ---- panel
  const q = s => $(el, s);
  function doUI() {
    for (const [k, , , , , f] of SUW) { q(`[data-s=${k}]`).value = spec[k]; q(`[data-o=${k}]`).textContent = f(spec[k]); }
    q('[data-k=skora]').value = spec.skora; q('[data-k=styl]').value = spec.wlosy.styl; q('[data-k=wlosyK]').value = spec.wlosy.kolor; q('[data-k=zarost]').value = spec.zarost;
    for (const [k] of UBR) { const c = q(`[data-u=${k}]`); if (c) c.checked = spec.ubrania[k].on; q(`[data-c=${k}]`).value = spec.ubrania[k].kolor; }
  }
  for (const [k, , , , , f] of SUW) q(`[data-s=${k}]`).addEventListener('input', e => { spec[k] = +e.target.value; q(`[data-o=${k}]`).textContent = f(spec[k]); zmien(); });
  q('[data-k=skora]').addEventListener('input', e => { spec.skora = e.target.value; zmien(); });
  q('[data-k=styl]').addEventListener('change', e => { spec.wlosy.styl = e.target.value; zmien(); });
  q('[data-k=wlosyK]').addEventListener('input', e => { spec.wlosy.kolor = e.target.value; zmien(); });
  q('[data-k=zarost]').addEventListener('change', e => { spec.zarost = e.target.value; zmien(); });
  for (const [k] of UBR) {
    q(`[data-u=${k}]`)?.addEventListener('change', e => { spec.ubrania[k].on = e.target.checked; zmien(); });
    q(`[data-c=${k}]`).addEventListener('input', e => { spec.ubrania[k].kolor = e.target.value; spec.ubrania[k].on = true; zmien(true); });
  }
  q('[data-k=preset]').addEventListener('change', e => { if (!e.target.value) return; spec = structuredClone(PRESETY[e.target.value]); e.target.value = ''; zmien(true); });
  q('[data-k=losuj]').addEventListener('click', () => { spec = POST.losowyOpis(); zmien(true); });
  q('[data-k=losujTw]').addEventListener('click', () => { spec.twarz = POST.losujTwarz(); zmien(); });

  // ---- obracanie przeciąganiem
  fig.addEventListener('pointerdown', e => { drag = e.clientX; fig.setPointerCapture(e.pointerId); fig.style.cursor = 'grabbing'; });
  fig.addEventListener('pointermove', e => { if (drag === null) return; rotY += (e.clientX - drag) * .012; drag = e.clientX; });
  const puść = () => { drag = null; fig.style.cursor = ''; };
  fig.addEventListener('pointerup', puść); fig.addEventListener('pointercancel', puść);

  const resize = () => { const w = fig.clientWidth, h = fig.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(fig);
  doUI(); przebuduj(); resize();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 1 / 30), t = clock.elapsedTime;
    if (drag === null) rotY += dt * .35;
    stage.rotation.y = rotY;
    const { P, hipsY } = POST.poza('idzie', t, spec, def); POST.ustawPoze(model.kosci, P); model.kosci.hips.position.y = hipsY;
    stage.updateMatrixWorld(true);
    for (const pl of model.plachty) { POST.krokPlachty(pl, model, dt / 2); POST.krokPlachty(pl, model, dt / 2); }
    renderer.render(scene, cam);
  });

  return {
    opis: () => structuredClone(spec),
    // po wejściu do gry: podgląd nie jest już potrzebny, zwalniamy drugi kontekst WebGL
    zamknij() {
      if (!zywy) return; zywy = false;
      renderer.setAnimationLoop(null); ro.disconnect();
      if (model) { POST.zwolnij(model.root); for (const pl of model.plachty) pl.mesh.geometry.dispose(); }
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
