// Dwa mieszkania w głównym budynku (układ według szkicu i zdjęć Janka oraz geometrii sceny z Blendera).
// Lewe drzwi we wnęce: zaraz za nimi jasne drewniane schody prosto na poddasze (bez skrętu): otwarte poddasze na całą
// szerokość domu z pokojem, kominem, aneksem kuchennym, łazienką, sypialnią, przybudówką (lukarna) z oknem na drogę i tarasem.
// Prawe drzwi (otwarte, jak na nagraniu): przedpokój ze sceny i mieszkanie na parterze: salon, kuchnia, sypialnia.
// Układ współrzędnych jak w Blenderze: x wzdłuż domu (ściana z tarasem x ≈ 11,55), y od drogi (ściana frontowa y ≈ 6,5) w głąb.
// Siatka chodzenia ma dwa poziomy: dolny (teren, wnęka, parter, schody) i górny (poddasze, taras), patrz app.js.
import * as THREE from 'three';

const F = 3.30, FG = 1.20, CG = F - 0.12;          // podłoga poddasza, podłoga parteru (wnęka, przedsionek), sufit parteru
const X0 = 3.97, X1 = 11.53, Y0 = 6.57, Y1 = 16.33;
const DORMER = [7.64, 10.30];                    // przybudówka (lukarna sceny ma bok na x 7,60): płaski, wyższy sufit
// według zdjęcia z drogi (potwierdził Janek 6.12.2026) lukarna nie dochodzi do szczytu: kończy się na x 10,34 (z zewnątrz),
// dalej do szczytu jest dach; okna lukarny mają razem ok. 2,3 m
const DXR = 10.34, WIN_DX = -0.84;               // prawy bok lukarny w modelu sceny, przesunięcie okien sceny w lewo
const DY = 6.88;                                 // jej ściana frontowa (od środka)
const SD = 0.75;                                 // głębokość blatu-parapetu pod oknem lukarny
const SX = [5.25, 6.45];                         // klatka schodowa = dawny przedsionek ze sceny (szer. 1,2 m), prosto za lewymi drzwiami
const SW = SX[0];                                // ściana między klatką schodową a sypialnią parteru
const ST = [9.5, 12.5, 13.3];                    // schody: pierwszy stopień, koniec biegu (koniec otworu w stropie), koniec spocznika
const BATH = 13.3;                               // ściana frontowa łazienki na poddaszu
const GX1 = 11.1, GY0 = 6.9, GY1 = 16.1;         // wewnętrzne lica ścian zewnętrznych parteru (szczyt, front, tył)
const TER = { cx: 13.3, dx: 0.5, cy: 12.1, dy: 1.8 };   // taras: cięcia (w przerwach między tralkami) i przesunięcia
const BX = 7.6;                                  // ściana łazienka / sypialnia na poddaszu
const BB = 14.3, PT = 0.1;                       // ściana sypialni cofnięta o 1 m (wnęka 1,5 m z szafą 1 m przy łazience, Janek 6.12.2026); grubość ścian z drzwiami chowanymi
const BD = [BX + 1.5, BX + 2.5];                 // drzwi do sypialni: 1,5 m od ściany łazienki
export const LIFT = 0;                          // budynek na gruncie (Janek 9.12.2026: podmurówka tylko pod tarasem); dawniej 0,5 m podniesienia całego bliźniaka
export const SPLIT = F - 0.6 + LIFT;                   // stopy wyżej niż to = poziom poddasza
// Janek 9.12.2026: cały budynek dłuższy o EXT w stronę tarasu. Wszystko budujemy w dawnych współrzędnych, a potem przesuwamy:
// co leży za EXS (szczyt, taras, meble przy szczycie) o EXT w +x, a ściany, podłogi, belki i dach przechodzące przez EXS się rozciągają.
export const EXT = 1.5, EXS = 10.75, EXF = 9.95;          // przesunięcie, linia cięcia (na krawędzi komórek siatki), meble ze środkiem za EXF jadą ze szczytem
export const WX = x => x > EXS ? x + EXT : x;            // tylko oś x wnętrza (bez pogłębienia)
// Janek 9.12.2026 (2): cały dom głębszy o EYT w stronę tyłu (tam, gdzie spada dach). Za EYS (tuż za ścianą sypialni) aż do tylnej
// ściany (EYB) wszystko rozciągnięte w y o EYK, dalej przesunięte o EYT; połać dachu zostaje płaska (mniej stroma), sufit pod nią też.
export const EYT = 1.0, EYS = 14.5, EYB = 16.6, EYK = (EYB + EYT - EYS) / (EYB - EYS);
// pasy, w których przesuwamy świat (dawne współrzędne): x-owe przesunięcie w pasie y BANDY, trawnik za tarasem (RAMPX) ściśnięty;
// y-owe w pasie x YBX, za domem (YRAMP: ścieżka i trawa) ściśnięte, żeby komórki i dalsza okolica zostały na miejscu
const BANDY = [5.2, 17.2], RAMPX = [15.0, 18.2], YBX = [-7.5, 18.6], YRAMP = [17.9, 21.0];
const lin = (v, a0, a1, b0, b1) => b0 + (v - a0) * (b1 - b0) / (a1 - a0);
function wX(x, y) {
  if (y < BANDY[0] || y > BANDY[1] || x <= EXS) return x;
  if (x <= RAMPX[0]) return x + EXT;
  return x < RAMPX[1] ? lin(x, RAMPX[0], RAMPX[1], RAMPX[0] + EXT, RAMPX[1]) : x;
}
function uX(x, y) {
  if (y < BANDY[0] || y > BANDY[1] || x <= EXS) return x;
  if (x <= EXS + EXT) return EXS - 0.01;
  if (x <= RAMPX[0] + EXT) return x - EXT;
  return x < RAMPX[1] ? lin(x, RAMPX[0] + EXT, RAMPX[1], RAMPX[0], RAMPX[1]) : x;
}
function wY(x, y) {
  if (x < YBX[0] || x > YBX[1] || y <= EYS) return y;
  if (y <= EYB) return EYS + (y - EYS) * EYK;
  if (y <= YRAMP[0]) return y + EYT;
  return y < YRAMP[1] ? lin(y, YRAMP[0], YRAMP[1], YRAMP[0] + EYT, YRAMP[1]) : y;
}
function uY(x, y) {
  if (x < YBX[0] || x > YBX[1] || y <= EYS) return y;
  if (y <= EYB + EYT) return EYS + (y - EYS) / EYK;
  if (y <= YRAMP[0] + EYT) return y - EYT;
  return y < YRAMP[1] ? lin(y, YRAMP[0] + EYT, YRAMP[1], YRAMP[0], YRAMP[1]) : y;
}
export const WARP = (x, y) => [wX(x, y), wY(x, y)];                  // dawny punkt świata (x, y Blendera) → nowy
export const UNWARP = (x, y) => { const yy = uY(x, y); return [uX(x, yy), yy]; };
export const WARP_REGION = [-7.5, Math.max(YBX[1], RAMPX[1]), BANDY[0], YRAMP[1]];
// Janek 10.12.2026: sypialnia pod skosem była za niska. Tylna połać dachu mniej stroma: okap z tyłu wyżej o ROOFL, kalenica
// (y 11,6; 8,44 m) zostaje. Liczone już w nowych współrzędnych (po WARP). Na zewnątrz: dach, bale i szczyty powyżej 2,9 m
// podniesione proporcjonalnie (okna z tyłu zostają). W środku: sufit poddasza za y 14 prostszy i wyżej (ścianka kolankowa ok. 1,3 m).
export const ROOFL = 1.16;
// Janek 10.12.2026: okno kuchni na parterze (od drogi) wyśrodkowane na ścianie między wnęką wejścia a szczytem: okno o KWD w prawo,
// ściana po bokach rozciągnięta/ściśnięta (nowe współrzędne, po wydłużeniu domu). e = koniec ściany (szczyt).
export const KWD = 0.7;
export const kw = (x, e) => { const A = 7.62, B = 8.87, C = 10.8;
  return x <= A || x >= e ? x : x < B ? A + (x - A) * (B + KWD - A) / (B - A) : x <= C ? x + KWD : C + KWD + (x - C) * (e - C - KWD) / (e - C); };
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const roofOld = y => 8.44 - (y - 11.6) * (8.44 - 3.49) / (18.0 - 11.6);       // wierzch dachu po pogłębieniu, przed podniesieniem
const roofD = y => y <= 11.6 ? 0 : ROOFL * (Math.min(y, 18.2) - 11.6) / (18.0 - 11.6);
export const liftExt = (x, y, h) => (x < -7.5 || x > 13.8 || y <= 11.6 || y > 18.25 || h <= 2.9) ? 0 : roofD(y) * clamp01((h - 2.9) / (roofOld(Math.min(y, 18.1)) - 0.25 - 2.9));
const KNEE = 17.2;                                                                // ścianka kolankowa (dawne Y1 po pogłębieniu)
const ceilNew = y => 5.85 - (Math.min(y, KNEE) - 14.0) * (5.85 - (roofOld(KNEE) + roofD(KNEE) - 0.45)) / (KNEE - 14.0);
const ceilOld = y => Math.min(5.85, 3.88 + (16.2 - uY(5, Math.min(y, KNEE))) * 0.89);
export const liftInt = (y, h) => (y <= 14.0 || h <= 3.3) ? 0 : (ceilNew(y) - ceilOld(y)) * clamp01((h - 3.3) / (ceilOld(y) - 3.3));

const inStair = (x, y) => x > SX[0] - 0.05 && x < SX[1] + 0.05 && y > 9.25 && y < ST[1] + 0.05;
const roofLine = y => Math.min(5.85, 3.68 + (y - 6.5) * 0.89, 3.88 + (16.2 - y) * 0.89);   // kilka cm pod połacią dachu
// przybudówka: sufit tuż pod dachem lukarny (5,67–5,81 m), lekko wznosi się w głąb i przechodzi w płaski środek poddasza
const dormerCeil = y => Math.min(5.85, 5.64 + (y - DY) * 0.06);
// wysokość sufitu (białe skosy poddasza) w danym miejscu
export function ceilAt(x, y) {
  let c = roofLine(y);
  if (x > DORMER[0] && x < DORMER[1] && y >= DY && y < 10.4) c = Math.max(c, dormerCeil(y));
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
// Usuwa wybrane trójkąty i dokleja ich kopie przekształcone funkcjami maps (nowe wierzchołki, więc sąsiednie ściany
// dzielące wierzchołki zostają nietknięte). sel([[x,h,y]×3]) → true = przekształć; map(x, h, y) → [x, h, y].
const remap = (m, sel, maps) => {
  const g = m.geometry, A = g.attributes, P = A.position.array, N = A.normal.array, U = A.uv.array, I = g.index.array;
  const pos = Array.from(P), nor = Array.from(N), uv = Array.from(U), idx = [];
  let n = 0;
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]];
    if (!sel(v.map(i => [P[i * 3], P[i * 3 + 1], -P[i * 3 + 2]]))) { idx.push(...v); continue; }
    n++;
    for (const f of maps) for (const i of v) {
      const [x, h, y] = f(P[i * 3], P[i * 3 + 1], -P[i * 3 + 2]);
      pos.push(x, h, -y); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); idx.push(pos.length / 3 - 1);
    }
  }
  if (!n) return 0;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return n;
};
// Poprawki dachu i ścian sceny, które przebijały do mieszkania na poddaszu
const m_isSide = x => x > 11.9;                   // wierzchołek boku lukarny sceny (był przy szczycie)
function fixSceneShell(meshes) {
  const by = n => meshes.filter(m => m.name === n);
  const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
  // 1) czerwona połać od drogi szła w poprzek przybudówki (w środku widać było skośny dach z dachówkami zamiast okien):
  //    dzielimy ją na część na lewo od lukarny, część za lukarną (od tylnej krawędzi jej dachu, y 8,78) i okap przed nią
  const K = (8.44 - 3.49) / (11.45 - 5.9), XS = 7.6;
  for (const m of by('M_roofred')) remap(m,
    vs => vs.every(([x, h, y]) => (near(x, 5.6) || near(x, 12)) && y > 5.85 && y < 11.56 && h > 3.3),
    [(x, h, y) => [Math.min(x, XS), h, y],
     (x, h, y) => { const d = y < 8 ? 8.78 - 6.0 : 0; return [Math.max(x, XS), h + d * K, y + d]; },
     (x, h, y) => { const d = y > 8 ? 6.86 - 11.55 : 0; return [Math.min(Math.max(x, XS), DXR), h + d * K, y + d]; },
     // między lukarną a szczytem cała połać aż do tylnej krawędzi dachu lukarny (dalej jest część „za lukarną”)
     (x, h, y) => { const yn = Math.min(y, 8.78); return [Math.max(x, DXR), h + (yn - y) * K, yn]; }]);
  // 1b) lukarna węższa: dach, deski, listwy i bok lukarny sceny (dotąd na x 12, przy szczycie) przeniesione na x 10,34;
  //     okna (białe ramy i szyby) przesunięte w lewo, żeby były pośrodku lukarny
  const DM = (x, h, y) => [x > 11.85 ? x - 12 + DXR : Math.min(x, DXR), h, y];
  for (const m of [...by('M_roofred'), ...by('M_door_brown'), ...by('M_boards_dark'), ...by('M_cream')]) remap(m,
    vs => vs.some(([x]) => x > DXR + 0.01) && vs.every(([x, h, y]) => x > 7.4 && x < 12.2 && y > 6.5 && y < 8.8 && h > 3.8 && h < 6.0)
      && (m.name !== 'M_roofred' || vs.every(([, h]) => h > 5.6)) && (m.name !== 'M_cream' || vs.every(([x]) => x > 11.9)),
    [(x, h, y) => { const [nx, nh, ny] = DM(x, h, y); return [nx, nx > DXR - 0.1 && nx < DXR + 0.15 && (m_isSide(x)) ? Math.max(nh, roofLine(ny) + 0.02) : nh, ny]; }]);
  for (const m of [...by('M_white'), ...by('M_glass_dimlit')]) remap(m,
    vs => vs.every(([x, h, y]) => x > 8.55 && x < 11.05 && y > 6.55 && y < 6.92 && h > 4.3 && h < 5.55),
    [(x, h, y) => [x + WIN_DX, h, y]]);
  // 2) poziome zamknięcie ścian z bali na 3,8 m (płyty od sąsiadów po szczyt) przecinało poddasze na wysokości kolan:
  //    zostaje tylko po stronie sąsiadów
  for (const m of by('M_logs')) remap(m,
    vs => vs.every(([, h]) => h > 3.78 && h < 3.82) && Math.max(...vs.map(v => v[0])) > 4.0 && Math.min(...vs.map(v => v[0])) < 4.0,
    [(x, h, y) => [Math.min(x, 3.95), h, y]]);
  // 3) szczyt od tarasu: wewnętrzne lico muru (x 11,1–11,2, skośna korona szczytu) wystawało 30–40 cm do pokoju:
  //    przesunięte tuż za białą ścianę mieszkania
  for (const m of [...by('M_cream'), ...by('M_logs')]) {
    const P = m.geometry.attributes.position.array; let ch = 0;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], h = P[i + 1], y = -P[i + 2];
      if (x > 11.0 && x < 11.49 && h > F - 0.04 && y > 6.45 && y < 16.6) { P[i] = 11.545; ch++; }
    }
    if (ch) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingSphere(); }
  }
  // 4) boczna deska lukarny (x 7,6) schodziła do 3,85 m, czyli poniżej skosu sufitu: dolna krawędź po linii skosu
  for (const m of by('M_boards_dark')) {
    const P = m.geometry.attributes.position.array; let ch = 0;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], h = P[i + 1], y = -P[i + 2];
      if (x > 7.57 && x < 7.63 && y > 6.8 && y < 8.75 && h > 3.8 && h < roofLine(y) + 0.02) { P[i + 1] = roofLine(y) + 0.02; ch++; }
    }
    if (ch) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingSphere(); }
  }
  // 5) szczyt od tarasu: w obu otworach zostaje tylko ościeżnica; skrzydło i szybę robi mieszkanie
  //    (pierwszy otwór: drzwi na taras, drugi: okno, dół zamurowany w buildMieszkanie)
  let n = 0;
  for (const m of [...by('M_door_brown'), ...by('M_glass_dimlit')]) n += triLoop(m, (x, h, y) =>
    x > 11.49 && x < 11.63 && h > 3.36 && h < 5.3 && ((y > 10.98 && y < 11.72) || (y > 12.38 && y < 13.12)));
  // okno parteru w szczycie (obok tarasu): szyba sceny zastąpiona, rama sceny zaczyna się na nowym parapecie (1,75 m)
  // świecąca szyba sceny w otworze drzwi tarasowych zasłaniała go po otwarciu (pomarańczowa płaszczyzna)
  for (const m of by('M_glasslit2')) n += triLoop(m, (x, h, y) => x > 11.45 && x < 11.65 && y > 10.85 && y < 11.85 && h > 3.2 && h < 5.45);
  // Janek 9.12.2026: w progu otwartych drzwi tarasowych stał kawałek ściany z bali (0,5 m nad podłogą): usunięty
  for (const m of [...by('M_logs'), ...by('M_cream')]) n += triLoop(m, (x, h, y) => x > 11.45 && x < 11.65 && y > 10.88 && y < 11.82 && h > 3.26 && h < 3.86);
  for (const m of by('M_glass_dimlit')) n += triLoop(m, (x, h, y) => x > 11.49 && x < 11.57 && y > 7.85 && y < 9.05 && h > 1.1 && h < 2.5);
  for (const m of by('M_white')) n += remap(m,
    vs => vs.every(([x, h, y]) => x > 11.52 && x < 11.8 && y > 7.75 && y < 9.15 && h > 1.05 && h < 2.45),
    [(x, h, y) => [x, Math.max(h, 1.35), y]]);
  // ościeżnica drugiego otworu zaczyna się dopiero na parapecie okna (F + 1,1) – okno kwadratowe 0,9 × 0,9 m
  for (const m of by('M_door_brown')) n += remap(m,
    vs => vs.every(([x, h, y]) => x > 11.49 && x < 11.63 && y > 12.27 && y < 13.23 && h > 3.2 && h < 5.4),
    [(x, h, y) => [x, Math.max(h, F + 1.1), y]]);
  // 6) taras na piętrze (prośba Janka 5.12.2026): o 1,8 m dłuższy wzdłuż szczytu (w stronę tyłu domu) i 0,5 m dalej od ściany.
  //    Długie elementy (deski, poręcze) się rozciągają, a w powstałe przerwy kopiujemy sąsiedni odcinek tralek, słupków i stóp.
  const inDeck = vs => vs.every(([x, h, y]) => x > 11.55 && x < 14 && y > 9.9 && y < 16.0 && h < 4.6);
  const small = (vs, k) => { const a = vs.map(v => v[k]); return Math.max(...a) - Math.min(...a) < 1.0; };
  const deck = [...by('M_wood'), ...by('M_door_brown'), ...by('M_found')];
  for (const m of deck) remap(m, inDeck, [(x, h, y) => [x > TER.cx ? x + TER.dx : x, h, y > TER.cy ? y + TER.dy : y]]);
  for (const m of deck) remap(m,
    vs => vs.every(([x, h, y]) => x > 11.55 && x < 14.5 && y > TER.cy + TER.dy && y < TER.cy + 2 * TER.dy && h < 4.6) && small(vs, 2),
    [(x, h, y) => [x, h, y], (x, h, y) => [x, h, y - TER.dy]]);
  for (const m of deck) remap(m,
    vs => vs.every(([x, h, y]) => x > TER.cx - TER.dx && x < TER.cx && y > 9.9 && y < 17.8 && h < 4.6) && small(vs, 0),
    [(x, h, y) => [x, h, y], (x, h, y) => [x + TER.dx, h, y]]);
  // 7) według zdjęć (6.12.2026): balustrada tarasu to sosnowe słupki i trzy poziome deski (bez gęstych tralek),
  //    nowa balustrada w buildMieszkanie; ościeżnice drzwi i okna od tarasu ze sceny (brązowe) zastępują białe ramy PCV
  for (const m of by('M_door_brown')) n += remap(m,
    vs => vs.every(([x, h, y]) => x > 11.62 && x < 14.8 && y > 9.6 && y < 18 && h > 3.235 && h < 4.36), []);
  for (const m of by('M_door_brown')) n += remap(m,
    vs => vs.every(([x, h, y]) => x > 11.47 && x < 11.66 && ((y > 10.8 && y < 11.9) || (y > 12.2 && y < 13.3)) && h > 3.2 && h < 5.45), []);
  return n;
}

export function carveScene(meshes) {
  let removed = 0;
  for (const m of meshes) sceneMat[m.name] ||= m.material;
  removed += fixSceneShell(meshes);
  const upper = (x, h, y) => {
    const yMin = x > DORMER[0] - 0.09 && x < DORMER[1] + 0.09 ? DY + 0.12 : 6.65;            // ściana i okna lukarny zostają
    return x > 4.05 && x < 11.45 && y > yMin && y < 16.25 && h > F + 0.02 && h < ceilAt(x, y) - 0.03;
  };
  const ground = (x, h, y) => h > FG + 0.02 && h < F + 0.03 && (
    (x > X0 && x < 6.42 && y > 9.32 && y < 16.05) ||                     // dawny przedsionek (teraz klatka schodowa) i sypialnia parteru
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
    // ścianki dawnego przedsionka (teraz klatka schodowa) i tylna ściana przedpokoju (drzwi do salonu, zamiast płyciny)
    if (m.name === 'M_logs') removed += triLoop(m, (x, h, y) => (x > 5.2 && x < 6.42 && y > 9.31 && y < 11.05 && h > 1.19 && h < 3.7) || (Math.abs(y - 12.15) < 0.02 && x > 6.45 && x < 8.6 && h > 1.19));
    if (m.name === 'M_hallwall') removed += triLoop(m, (x, h, y) => x > 5.2 && x < 6.42 && y > 9.31 && y < 11.05);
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
  const statics = [], grp = new THREE.Group(); grp.position.y = LIFT; scene.add(grp);
  let pictureL = null, forestL = null;
  // siatka chodzenia w nowych współrzędnych (EXT): pojedyncze komórki (podłogi, ściany, skosy) za EXS przesunięte, a kolumna tuż
  // przed EXS powielona w powstałą przerwę; prostokąty mebli przesunięte całe, jeśli ich środek jest za EXF
  const setCells0 = setCells, blockCells0 = blockCells, CC = 0.25, NREP = Math.round(EXT / CC);
  // (pogłębienie: obraz komórki w y to przedział [wY(dół), wY(góra)], zapisujemy wszystkie komórki, których środki w nim leżą)
  void NREP;
  const exLo = a => a >= EXS - 1e-9 ? a + EXT : a;
  const centers = (a, b) => { const out = []; for (let c = Math.ceil((a - CC / 2) / CC - 1e-9) * CC + CC / 2; c < b - 1e-9; c += CC) out.push(c); return out; };
  const perCell = (x, y, fn) => {
    const xs = centers(exLo(x - CC / 2), exLo(x + CC / 2)), ys = centers(wY(x, y - CC / 2), wY(x, y + CC / 2));
    for (const X of xs) for (const Y of ys) fn(X, Y);
  };
  const rectMove = (x0, x1, y0, y1) => { const dx = (x0 + x1) / 2 > EXF ? EXT : 0, cy = (y0 + y1) / 2, dy = wY((x0 + x1) / 2, cy) - cy; return [x0 + dx, x1 + dx, y0 + dy, y1 + dy]; };
  setCells = (x0, x1, y0, y1, h, lvl = 0) => {
    if (x0 === x1 && y0 === y1) return perCell(x0, y0, (X, Y) => setCells0(X, X, Y, Y, h, lvl));
    setCells0(exLo(x0), exLo(x1), wY(x0, y0), wY(x0, y1), h, lvl);
  };
  blockCells = (x0, x1, y0, y1, lvl = 0) => {
    if (x0 === x1 && y0 === y1) return perCell(x0, y0, (X, Y) => blockCells0(X, X, Y, Y, lvl));
    const [a, b, c, d] = rectMove(x0, x1, y0, y1); blockCells0(a, b, c, d, lvl);
  };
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
      const v = 205 + Math.random() * 22 | 0; c.fillStyle = `rgb(${v},${v - 30},${v - 72})`; c.fillRect(x, y, 128, 32);   // jasne panele (dąb/jesion, jak na zdjęciach)
      c.strokeStyle = 'rgba(90,60,30,0.35)'; c.strokeRect(x + 0.5, y + 0.5, 127, 31);
      for (let k = 0; k < 6; k++) { c.strokeStyle = `rgba(120,80,40,${Math.random() * 0.12})`; c.beginPath(); c.moveTo(x, y + Math.random() * 32); c.lineTo(x + 128, y + Math.random() * 32); c.stroke(); }
    }
  });
  const FLOOR = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.55 });
  const FLOOR2 = new THREE.MeshStandardMaterial({ map: planks, color: 0xb08c6a, roughness: 0.6 });     // ciemniejsze panele na parterze
  const tiles = tex(128, 128, (c, w, h) => { c.fillStyle = '#d8d8d4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8a8a4'; c.lineWidth = 2; for (let i = 0; i <= w; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } });
  const TILE = new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.4 });
  const BEAM = M(0x4a3222, { roughness: 0.8 }), LIGHTWOOD = M(0xd9b98a, { roughness: 0.6 }), CAB = M(0x8a5a34, { roughness: 0.6 });
  const DOORWOOD = M(0xc9a272, { roughness: 0.6 });
  const PVC = M(0xf6f6f4, { roughness: 0.4 }), GLASS = new THREE.MeshStandardMaterial({ color: 0x1b2a44, emissive: 0x0b1530, emissiveIntensity: 0.6, roughness: 0.05, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const CURTAIN = M(0xc9a65e, { roughness: 1, side: THREE.DoubleSide }), BLACK = M(0x141414, { roughness: 0.5 });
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
  // Poddasze według szkicu Janka (5.12.2026): schody idą przy samej lewej ścianie (patrząc od dołu), na górze bez barierek;
  // pas domu za tą ścianą (od strony sąsiadów) nie należy do mieszkania.
  wall('x', X0, 9.3, Y1, FG, [], WHITE, toCG);                                                         // od sąsiadów (tylko parter)
  wall('x', SX[0], Y0, Y1, F);                                                                         // lewa ściana poddasza, wzdłuż schodów
  wall('y', Y0, SX[0], DORMER[0], F, [], BOAZ);                                                        // frontowa ścianka kolankowa (boazeria)
  wall('y', Y0, DORMER[1], X1, F, [], BOAZ);                                                           // i za lukarną, pod skosem przy szczycie
  wall('y', DY, DORMER[0], DORMER[1], F, [[8.72 + WIN_DX, 10.88 + WIN_DX, 4.46, 5.46]], WHITE, () => dormerCeil(DY));   // ściana przybudówki z oknem
  wall('x', X1, Y0, Y1, F, [[10.9, 11.8, F - 0.1, F + 2.08], [12.3, 13.2, F + 1.1, F + 2.0]]);        // od tarasu: drzwi przeszklone (bliżej jeziora) i kwadratowe okno (jak w modelu sceny)
  wall('y', Y1, SX[0], X1, F, [], BOAZ);                                                                 // tylna ścianka kolankowa (boazeria)
  // przybudówka: boczna ścianka między skosem a sufitem przybudówki (od środka, kilka cm od boku lukarny sceny)
  wall('x', DORMER[0], DY, 10.4, y => ceilAt(DORMER[0] - 0.01, y), [], WHITE, y => ceilAt(DORMER[0] + 0.01, y));
  wall('x', DORMER[1], DY, 10.4, y => ceilAt(DORMER[1] + 0.01, y), [], WHITE, y => ceilAt(DORMER[1] - 0.01, y));
  // tylna ściana pokoju: drzwi do łazienki (obok wyjścia ze schodów) i do sypialni, obie przesuwne; za nimi łazienka i sypialnia
  // poprawka Janka (6.12.2026): łazienka wystaje do pokoju, na prawo od jej drzwi wnęka z jasną szafą, dalej ściana sypialni
  // cofnięta o 1 m (y 14,3); obie ściany z drzwiami mają dwa lica, a skrzydła przesuwne chowają się między nimi (otwierane w lewo)
  for (const [yy, x0, x1, hole] of [[BATH, SX[0], BX, [6.55, 7.45]], [BB, BX, X1, BD]]) {
    for (const d of [0, PT]) wall('y', yy + d, x0, x1, F, [[hole[0], hole[1], F - 0.1, F + 2.05]]);
    const fr = [box(hole[0], hole[1], F + 2.05, F + 2.07, yy, yy + PT, DOORWOOD, false),                 // nadproże
      box(hole[1] - 0.025, hole[1], F, F + 2.05, yy, yy + PT, DOORWOOD, false)];                       // ościeżnica od strony zamknięcia
    for (const d of [0, PT - 0.022]) fr.push(box(hole[0] - 0.005, hole[0] + 0.02, F, F + 2.05, yy + d, yy + d + 0.022, DOORWOOD, false));   // listwy przy szczelinie kieszeni
    for (const o of fr) o.userData.stoi = true;                                                         // ościeżnice zostają przy otworze (nie jadą z meblami przy szczycie)
  }
  wall('x', BX, BATH, Y1, F);
  // szafa w wnęce: pionowa, z jasnego drewna, dwudrzwiowa
  // szafa szeroka na 1 m, głęboka na 0,6 m, dosunięta do tylnej ściany wnęki (wnęka ma 1 m głębokości)
  const WF = BB - 0.62;
  box(BX + 0.03, BX + 1.03, F, F + 2.1, WF, BB - 0.02, LIGHTWOOD);
  box(BX + 0.528, BX + 0.532, F + 0.05, F + 2.05, WF - 0.005, WF, M(0x8a6a48), false);
  for (const x of [BX + 0.47, BX + 0.59]) box(x - 0.01, x + 0.01, F + 0.95, F + 1.15, WF - 0.025, WF - 0.005, M(0xb8bcc0, { metalness: 0.7, roughness: 0.3 }), false);
  // ---- parter: klatka schodowa (dawny przedsionek), mieszkanie za prawymi drzwiami
  wall('x', SW, 9.3, ST[2], FG, [], WHITE, toF);                                                      // klatka / sypialnia parteru
  wall('y', 9.3, X0, SW, FG, [], WHITE, toF);                                                         // front sypialni parteru
  wall('y', ST[2], SW, 6.475, FG, [], WHITE, toCG);                                                   // pod spocznikiem, od sypialni
  wall('y', 12.15, 6.5, 8.55, FG, [[7.2, 8.0, FG - 0.1, FG + 2.05]], HALLWALL, toCG);                // przedpokój: tylna ściana z drzwiami do salonu
  wall('y', 12.2, 6.45, 8.65, FG, [[7.2, 8.0, FG - 0.1, FG + 2.05]], WHITE, toCG);
  wall('x', 6.475, 12.2, GY1, FG, [[14.5, 15.25, FG - 0.1, FG + 2.05]], WHITE, toCG);                 // salon / sypialnia
  wall('y', GY0, 7.65, GX1, FG, [[8.95, 10.75, 1.55, 2.85]], WHITE, toCG);                            // front kuchni z oknem
  wall('x', 7.65, GY0, 9.15, FG, [], WHITE, toCG);                                                     // kuchnia / wnęka
  wall('y', 9.15, 7.65, 8.65, FG, [], WHITE, toCG);                                                    // kuchnia / przedpokój
  wall('x', 8.65, 9.15, 12.2, FG, [], WHITE, toCG);
  wall('y', 12.2, 8.65, GX1, FG, [[9.45, 10.3, FG - 0.1, FG + 2.15]], WHITE, toCG);                   // kuchnia / salon (przejście)
  wall('x', GX1, GY0, GY1, FG, [[7.9, 9.0, 1.75, 2.4]], WHITE, toCG);                                  // szczyt z oknem (parapet 0,55 m nad podłogą)
  wall('y', GY1, X0, GX1, FG, [], WHITE, toCG);                                                        // tył

  // ---- sufit poddasza: siatka wysokości (skosy, płaski środek, przybudówka); linie siatki dokładnie na krawędziach lukarny
  {
    const axis = (a, b, extra) => { const v = new Set(extra.map(e => +e.toFixed(4))); for (let i = 0; i <= 80; i++) v.add(+(a + (b - a) * i / 80).toFixed(4)); return [...v].filter(t => t >= a && t <= b).sort((p, q) => p - q); };
    const xs = axis(SX[0], X1, [DORMER[0], DORMER[0] + 0.002, DORMER[1] - 0.002, DORMER[1]]), ys = axis(Y0, Y1, [DY - 0.002, DY, 10.4 - 0.002, 10.4]);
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
  for (let x = 5.7; x < X1; x += 0.95) {
    if (!(x > DORMER[0] - 0.1 && x < DORMER[1] + 0.1)) beam(P(x, ceilAt(x, 6.7) - 0.07, 6.7), P(x, 5.78, yFlatRoad));
    beam(P(x, 5.78, yFlatBack), P(x, ceilAt(x, 16.25) - 0.07, 16.25));
  }
  beam(P(SX[0], 5.78, yFlatRoad + 0.05), P(X1, 5.78, yFlatRoad + 0.05), 0.14, 0.16);
  beam(P(SX[0], 5.78, yFlatBack - 0.05), P(X1, 5.78, yFlatBack - 0.05), 0.14, 0.16);

  // ---- podłogi (płaszczyzny w górę) i sufity parteru (płaszczyzny w dół)
  const plane = (x0, x1, y0, y1, h, m, rep = 1, down = false) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.6 * rep, uv.getY(i) * (y1 - y0) / 1.6 * rep);
    const o = new THREE.Mesh(g, m); o.position.copy(P((x0 + x1) / 2, h, (y0 + y1) / 2)); o.receiveShadow = true; grp.add(o); if (!down) statics.push(o);
    return o;
  };
  // poddasze: deski wszędzie poza otworem nad schodami, płytki w łazience
  plane(SX[1], X1, Y0, BATH, F, FLOOR); plane(SX[0], SX[1], Y0, 9.3, F, FLOOR); plane(SX[0], SX[1], ST[1], BATH, F + 0.002, FLOOR);
  plane(BX, X1, BATH, Y1, F, FLOOR); plane(SX[0], BX, BATH, Y1, F + 0.002, TILE, 2);
  plane(7.65, GX1, GY0, 9.15, FG + 0.002, TILE, 2); plane(8.65, GX1, 9.15, 12.2, FG + 0.002, TILE, 2);                 // kuchnia
  plane(6.475, GX1, 12.2, GY1, FG + 0.002, FLOOR2); plane(X0, SW, 9.3, GY1, FG + 0.002, FLOOR2); plane(SW, 6.475, ST[2], GY1, FG + 0.002, FLOOR2);
  // sufity parteru (bez otworu nad schodami)
  plane(SX[1], GX1, 9.3, GY1, CG, WHITE, 1, true); plane(7.65, GX1, GY0, 9.3, CG, WHITE, 1, true); plane(X0, SW, 9.3, GY1, CG, WHITE, 1, true); plane(SW, 6.475, ST[2], GY1, CG, WHITE, 1, true);

  // ---- schody: jasne drewno, prosto od lewych drzwi w głąb domu (12 stopni), poręcz na ścianie, lampka
  { const n = 12, d = (ST[1] - ST[0]) / n, hs = (F - FG) / n, xa = SX[0] + 0.02, xb = SX[1] - 0.02;
    plane(xa, xb, 9.31, ST[0], FG + 0.003, LIGHTWOOD);                                                     // próg za drzwiami
    for (let i = 0; i < n; i++) {
      box(xa, xb, FG, FG + hs * (i + 1) - 0.03, ST[0] + d * i, ST[0] + d * (i + 1), LIGHTWOOD);
      box(xa - 0.005, xb + 0.005, FG + hs * (i + 1) - 0.03, FG + hs * (i + 1), ST[0] + d * i - 0.025, ST[0] + d * (i + 1), CAB);   // stopnica z noskiem
    }
    box(xa, xb, FG, F, ST[1], ST[2] - 0.02, LIGHTWOOD);                                                    // spocznik na górze
    beam(P(SX[0] + 0.05, FG + 0.92, ST[0] - 0.1), P(SX[0] + 0.05, F + 0.92, ST[1] + 0.05), 0.05, 0.05, CAB); // poręcz na ścianie
    for (const y of [ST[0] + 0.4, ST[1] - 0.3]) box(SX[0], SX[0] + 0.05, FG + 0.9 + (F - FG) * (y - ST[0]) / (ST[1] - ST[0]) - 0.05, FG + 0.9 + (F - FG) * (y - ST[0]) / (ST[1] - ST[0]), y - 0.02, y + 0.02, BLACK, false);
    // czoło stropu wokół otworu (zakrywa styk ścian parteru z podłogą poddasza)
    box(SX[0] - 0.02, SX[1] + 0.02, CG - 0.04, F + 0.02, 9.28, 9.34, LIGHTWOOD, false);
    box(SX[1] - 0.03, SX[1] + 0.03, CG - 0.04, F + 0.02, 9.3, ST[1], LIGHTWOOD, false);
    box(SX[0] - 0.03, SX[0] + 0.03, CG - 0.04, F + 0.02, 9.3, ST[1], LIGHTWOOD, false);
    for (const [x0, x1] of [[7.2, 8.0]]) {                                                                  // ościeżnica drzwi do salonu
      for (const xx of [x0, x1]) box(xx - 0.03, xx + 0.03, FG, FG + 2.1, 12.12, 12.23, LIGHTWOOD, false);
      box(x0 - 0.03, x1 + 0.03, FG + 2.05, FG + 2.12, 12.12, 12.23, LIGHTWOOD, false);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd060, emissiveIntensity: 1.6 }));
    lamp.position.copy(P(SX[0] + 0.08, FG + 2.5, 10.4)); grp.add(lamp);
  }
  const lights = [];
  const light = (x, h, y, c, i, d, decay = 1.4) => { const l = new THREE.PointLight(c, i, d, decay); l.position.copy(P(x, h + LIFT, y)); scene.add(l); lights.push(l); return l; };
  light(5.85, FG + 2.4, 10.4, 0xffd9a0, 2.2, 6);                                                       // klatka schodowa
  light(9.4, 5.4, 11.7, 0xfff0d8, 3.2, 12, 1.2);                                                        // pokój na poddaszu
  cyl(9.4, 11.7, 5.45, 5.85, 0.006, BLACK); { const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5e6c8, emissive: 0xffd8a0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); shade.position.copy(P(9.4, 5.38, 11.7)); grp.add(shade); }
  light(8.8, CG - 0.3, 13.6, 0xffe2b8, 2.4, 7);                                                         // parter: salon i kuchnia
  { const shade = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd8a0, emissiveIntensity: 0.9 })); shade.position.copy(P(8.8, CG - 0.18, 13.6)); grp.add(shade); }
  { const shade = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), shadeMat()); shade.position.copy(P(9.9, CG - 0.16, 9.6)); grp.add(shade); }
  function shadeMat() { return new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd8a0, emissiveIntensity: 0.9 }); }

  // ---- okno na drogę w przybudówce: białe PCV, potrójne, drewniany parapet-blat, nad nim boazeria, beżowe zasłony
  // trzy pionowe okna lukarny jak w modelu sceny: wąskie po bokach (x 8,72–9,20 i 10,40–10,88), kwadratowe pośrodku
  { const y = DY + 0.02, h0 = 4.46, h1 = 5.46, xa = 8.72 + WIN_DX, xb = 10.88 + WIN_DX, top = dormerCeil(DY), o = WIN_DX;
    // według zdjęć (6.12.2026): szeroki blat z ciepłego drewna na całą szerokość okna, pod nim otwarte półki ze skrzynkami,
    // na blacie dzbanek na czerwonej tacy, frytkownica, miseczka; nad oknem półka z dzbankami; bez zasłon
    const SILL = M(0xa0622e, { roughness: 0.45 }), CA = [DORMER[0] + 0.04, DORMER[1] - 0.04], ct = F + 0.78;   // blat na wysokości stołu (poprawka Janka)
    box(CA[0], CA[1], ct - 0.04, ct, DY, DY + SD, SILL);                                              // blat-parapet
    box(CA[0], CA[1], F + 0.02, F + 0.05, DY + 0.05, DY + SD - 0.04, SILL, false);                            // dolna półka
    for (const x of [CA[0] + 0.03, (CA[0] + CA[1]) / 2, CA[1] - 0.03]) box(x - 0.02, x + 0.02, F, ct - 0.04, DY + 0.05, DY + SD - 0.02, SILL, false);
    box(8.45 + o, 8.95 + o, F + 0.05, F + 0.33, DY + 0.1, DY + 0.42, M(0x3f8a4a), false);                       // zielona skrzynka
    box(9.45 + o, 9.9 + o, F + 0.05, F + 0.36, DY + 0.1, DY + 0.42, M(0xb8282a), false);                         // czerwona skrzynka
    box(9.1 + o, 9.55 + o, F + 0.42, F + 0.56, DY + 0.12, DY + 0.4, M(0xd8cfb8), false);                          // pudełko
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, h1 - h0), GLASS); gl.position.copy(P((xa + xb) / 2, (h0 + h1) / 2, y + 0.01)); grp.add(gl);
    for (const x of [xa, 9.25 + o, 10.35 + o, xb]) box(x - 0.05, x + 0.05, h0, h1, y, y + 0.07, PVC, false);
    for (const h of [h0, h1]) box(xa, xb, h - 0.04, h + 0.04, y, y + 0.07, PVC, false);
    for (const x of [9.18 + o, 9.32 + o, 10.42 + o]) box(x - 0.015, x + 0.015, h0 + 0.38, h0 + 0.52, y + 0.07, y + 0.1, PVC, false);   // białe klamki
    for (const x of [xa - 0.13, xb + 0.13]) box(x - 0.06, x + 0.06, h0, top - 0.02, y, y + 0.06, LIGHTWOOD, false);          // jasne listwy przy oknie
    const bz = new THREE.Mesh(new THREE.PlaneGeometry(DORMER[1] - DORMER[0], top - 0.02 - h1 - 0.04), BOAZ); bz.position.copy(P((DORMER[0] + DORMER[1]) / 2, (h1 + 0.04 + top - 0.02) / 2, y + 0.005)); grp.add(bz);
    box(xa - 0.2, xb + 0.2, h1 + 0.1, h1 + 0.13, y, y + 0.2, SILL, false);                              // półka nad oknem
    for (let x = xa - 0.1, k = 0; x < xb + 0.1; x += 0.17, k++) {                                       // dzbanki i kubeczki z brązowej ceramiki
      const big = k % 4 === 0, r = big ? 0.06 : 0.025; cyl(x, y + 0.1, h1 + 0.13, h1 + 0.13 + (big ? 0.2 : 0.07), r, M(big ? 0x5a3420 : 0x6a4028, { roughness: 0.4 }));
    }
    box(8.9 + o, 10.0 + o, F + 0.12, F + 0.6, DY + 0.02, DY + 0.1, M(0xe8e8e4, { roughness: 0.5 }), false);    // kaloryfer pod blatem
    // na blacie: czerwona taca z białym dzbankiem w czerwone owoce, miseczka, frytkownica
    box(9.6 + o, 10.0 + o, ct, ct + 0.015, DY + 0.12, DY + 0.38, M(0xc0202a, { roughness: 0.5 }), false);
    { const pot = cyl(9.8 + o, DY + 0.25, ct + 0.015, ct + 0.24, 0.065, M(0xf6f4ee, { roughness: 0.3 })); pot.geometry = new THREE.CylinderGeometry(0.05, 0.07, 0.23, 14);
      cyl(9.8 + o, DY + 0.25, ct + 0.24, ct + 0.27, 0.03, M(0xf6f4ee)); box(9.86 + o, 9.88 + o, ct + 0.1, ct + 0.14, DY + 0.24, DY + 0.26, M(0xb02020), false); }
    cyl(10.08 + o, DY + 0.25, ct, ct + 0.06, 0.06, M(0xe8dcc8));
    { const af = box(8.42 + o, 8.72 + o, ct, ct + 0.3, DY + 0.1, DY + 0.4, M(0xf0f0f0, { roughness: 0.35 }), false); af.geometry = new THREE.CylinderGeometry(0.13, 0.15, 0.3, 16); }
  }
  // ---- drzwi przeszklone i okno na taras (otwory jak w modelu sceny): szeroka drewniana rama, parapet, firanka
  { const x = X1 - 0.02, CREAM = sceneMat.M_cream ?? WHITE, FRAME = sceneMat.M_door_brown ?? CAB;
    const glass = (y0, y1, h0, h1, xx = x + 0.03) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(y1 - y0, h1 - h0), GLASS); g.position.copy(P(xx, (h0 + h1) / 2, (y0 + y1) / 2)); g.rotation.y = Math.PI / 2; grp.add(g); };
    glass(12.3, 13.2, F + 1.1, F + 2.0);
    for (const [y0, y1, h0, h1] of [[10.9, 11.8, F, F + 2.08], [12.3, 13.2, F + 1.1, F + 2.0]]) {
      for (const yy of [y0, y1]) box(x - 0.06, x + 0.02, h0, h1, yy - 0.06, yy + 0.06, PVC, false);          // białe ramy PCV (nowa stolarka)
      for (const hh of [h0 + 0.03, h1]) box(x - 0.06, x + 0.02, hh - 0.06, hh + 0.03, y0, y1, PVC, false);
    }
    box(x, x + 0.01, F + 1.1, F + 2.0, 12.72, 12.78, PVC, false);                                     // szczebliny (krzyż)
    // okno w miejscu drugich drzwi ze sceny: dół zamurowany od zewnątrz (tynk elewacji), z zewnątrz rama i parapet
    box(11.535, 11.565, 3.28, F + 1.1, 12.3, 13.2, CREAM);
    box(11.535, 11.6, F + 2.0, 5.38, 12.3, 13.2, CREAM, false);
    box(11.54, 11.62, F + 1.06, F + 1.12, 12.25, 13.25, FRAME, false);                                // parapet zewnętrzny
    box(11.54, 11.6, F + 1.1, F + 2.0, 12.72, 12.78, PVC, false);
    box(x - 0.25, x, F + 1.06, F + 1.1, 12.2, 13.3, CAB);                                              // parapet
    box(x - 0.2, x - 0.12, F + 0.12, F + 0.66, 12.4, 13.1, M(0xe8e8e4, { roughness: 0.5 }), false);  // kaloryfer
    // długie złote zasłony w fałdach (zdjęcia): przy drzwiach na taras i przy oknie, drążek z kółkami
    const drape = (yc, w, hTop, len) => { const g = new THREE.PlaneGeometry(w, len, 16, 1), A = g.attributes.position; for (let i = 0; i < A.count; i++) A.setZ(i, Math.sin(A.getX(i) / w * Math.PI * 9) * 0.035); g.computeVertexNormals(); const c = new THREE.Mesh(g, CURTAIN); c.position.copy(P(x - 0.13, hTop - len / 2, yc)); c.rotation.y = Math.PI / 2; grp.add(c); };
    drape(10.6, 0.55, F + 2.25, 2.2); drape(12.05, 0.5, F + 2.25, 2.2); drape(13.35, 0.3, F + 2.25, 2.2);
    box(x - 0.17, x - 0.14, F + 2.27, F + 2.3, 10.2, 13.5, M(0x5a3020), false);
  }

  // ---- poddasze według szkicu Janka: po prawej od schodów aneks kuchenny (bliżej frontu) i kredens przeszklony
  // wzdłuż otworu schodów, stół pod oknami przybudówki, komin pośrodku, kanapa narożna przy tarasie
  const TOP = M(0xe8dcc0), STEEL = M(0xc8ccd0, { metalness: 0.7, roughness: 0.3 }), WHITEGOODS = M(0xf2f2f2);
  // aneks w kształcie L (poprawka Janka 6.12.2026): blat wzdłuż frontu dochodzi tyłem do skosu (bez pustej przestrzeni),
  // drugie ramię wypełnia pas przy lewej ścianie aż do krawędzi otworu schodów, zlew na końcu ramienia (dawniej stał tu słupek)
  const KF = [SX[0] + 0.02, 7.55, 7.12, 7.75], KS = [SX[0] + 0.02, SX[1] - 0.01, 7.75, 9.22];
  box(KF[1] - 0.6, KF[1], F, F + 0.86, KF[2], KF[3] - 0.02, WHITEGOODS);                                             // niska lodówka pod blatem
  box(KF[0], KF[1] - 0.6, F, F + 0.88, KF[2], KF[3], CAB); box(KF[0], KF[1], F + 0.88, F + 0.92, KF[2], KF[3] + 0.02, TOP);
  box(KS[0], KS[1], F, F + 0.88, KS[2], KS[3], CAB); box(KS[0], KS[1] + 0.02, F + 0.88, F + 0.92, KS[2], KS[3], TOP);
  { box(5.95, 6.38, F + 0.92, F + 0.928, 8.72, 9.12, STEEL, false); box(6.0, 6.33, F + 0.925, F + 0.93, 8.77, 9.07, M(0x6c7074, { metalness: 0.7, roughness: 0.25 }), false); cyl(5.85, 8.92, F + 0.92, F + 1.15, 0.015, STEEL); const sp = box(5.85, 6.05, F + 1.13, F + 1.15, 8.91, 8.93, STEEL, false); }   // zlewozmywak z kranem
  for (const x of [6.55, 6.85]) cyl(x, 7.43, F + 0.92, F + 0.93, 0.09, BLACK);                                          // płyta grzejna
  for (let x = KS[1] + 0.02; x < KF[1] - 0.62; x += 0.39) box(x + 0.02, x + 0.37, F + 0.1, F + 0.8, KF[3], KF[3] + 0.01, M(0x9a6a40), false);   // fronty szafek
  for (let y = KF[3] + 0.02; y < KS[3] - 0.3; y += 0.39) box(KS[1], KS[1] + 0.01, F + 0.1, F + 0.8, y + 0.02, y + 0.37, M(0x9a6a40), false);
  box(5.4, 5.52, F + 0.92, F + 1.25, 8.1, 8.22, M(0x3a6a8a)); cyl(7.15, 7.43, F + 0.92, F + 1.1, 0.06, M(0xb83a2a));      // czajnik i garnek
  // cienka drewniana ścianka od podłogi do sufitu na krawędzi otworu schodów (od ramienia aneksu do kredensu)
  box(SX[0], SX[1] + 0.48, F, ceilAt(6.0, 9.25), 9.22, 9.27, M(0xb07a48, { roughness: 0.6 }));
  // kredens przeszklony przy otworze schodów (szyby od strony pokoju)
  const KR = [SX[1] + 0.03, SX[1] + 0.48, 9.35, 11.45];
  box(KR[0], KR[1], F, F + 1.9, KR[2], KR[3], CAB);
  for (const y of [KR[2] + 0.06, (KR[2] + KR[3]) / 2 + 0.02]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.8), new THREE.MeshStandardMaterial({ color: 0x9fb8c0, transparent: true, opacity: 0.35, roughness: 0.05 })); gl.position.copy(P(KR[1] + 0.005, F + 1.4, y + 0.48)); gl.rotation.y = Math.PI / 2; grp.add(gl); }
  for (const [y, c] of [[9.6, 0xf0f0f0], [9.95, 0xd8c070], [10.4, 0xf0f0f0], [10.75, 0x7aa0c0], [11.1, 0xd8c070]]) cyl((KR[0] + KR[1]) / 2, y, F + 1.12, F + 1.3, 0.07, M(c));   // naczynia za szybą
  box(KR[0], KR[1], F + 0.9, F + 0.93, KR[2], KR[3], TOP, false);
  // ---- według zdjęć (6.12.2026): stół z blatem „marmurkowym” na drewnianych nogach (koziołkach) przy blacie pod oknem,
  // rzeźbione krzesła z czerwonymi poduszkami w kwiatki, niebieskie krzesła z drewnianymi poręczami
  const local = (x, y, a) => { const g = new THREE.Group(); g.position.copy(P(x, F, y)); g.rotation.y = a; grp.add(g); return g; };
  const lbox = (g, x0, x1, h0, h1, y0, y1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), m); o.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const PINE = M(0xc98d4e, { roughness: 0.55 }), PINE_D = M(0x9a5f2e, { roughness: 0.55 });
  const marble = new THREE.MeshStandardMaterial({ roughness: 0.25, map: tex(256, 256, (c, w, h) => {
    c.fillStyle = '#e4e2dc'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '170,168,160'},${0.35 + Math.random() * 0.4})`; c.lineWidth = 1 + Math.random() * 3; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += 20 + Math.random() * 30; y += (Math.random() - 0.5) * 40; c.quadraticCurveTo(x - 10, y + 15, x, y); } c.stroke(); }
  }) });
  const flowerCush = new THREE.MeshStandardMaterial({ roughness: 1, map: tex(64, 64, (c, w, h) => { c.fillStyle = '#b8262c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { const x = Math.random() * w, y = Math.random() * h; c.fillStyle = '#f0e6e0'; for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(x + Math.cos(p * 1.26) * 2.5, y + Math.sin(p * 1.26) * 2.5, 1.8, 0, 6.3); c.fill(); } c.fillStyle = '#6a9a5a'; c.fillRect(x + 3, y + 2, 3, 1.5); } }) });
  const BLUE = M(0x3a5f8e, { roughness: 0.95 }), METAL = M(0x2a2a2c, { metalness: 0.6, roughness: 0.4 });
  function woodChair(x, y, a) {                     // przód krzesła w stronę kąta a (oparcie z tyłu)
    const g = local(x, y, a);
    lbox(g, -0.2, 0.2, 0.42, 0.46, -0.2, 0.2, PINE_D); lbox(g, -0.19, 0.19, 0.46, 0.49, -0.19, 0.19, flowerCush);
    for (const [lx, ly] of [[-0.16, -0.16], [-0.16, 0.16], [0.16, -0.16], [0.16, 0.16]]) { const l = lbox(g, lx - 0.02, lx + 0.02, 0, 0.43, ly - 0.02, ly + 0.02, PINE_D); l.rotation.set(ly * 0.5, 0, -lx * 0.5); }
    const back = lbox(g, -0.21, -0.18, 0.46, 0.98, -0.2, 0.2, PINE_D); back.rotation.z = 0.12;
    lbox(g, -0.235, -0.155, 0.83, 0.87, -0.07, 0.07, M(0x2a1a10));              // wycięty uchwyt w oparciu
    statics.push(g.children[0]); return g;
  }
  function blueChair(x, y, a) {
    const g = local(x, y, a);
    lbox(g, -0.22, 0.22, 0.42, 0.5, -0.23, 0.23, BLUE);
    const back = lbox(g, -0.26, -0.2, 0.5, 0.92, -0.22, 0.22, BLUE); back.rotation.z = 0.1;
    for (const s of [-1, 1]) {
      lbox(g, -0.22, 0.2, 0.66, 0.69, s * 0.27 - 0.025, s * 0.27 + 0.025, PINE);          // drewniana poręcz
      lbox(g, 0.17, 0.2, 0, 0.67, s * 0.27 - 0.012, s * 0.27 + 0.012, METAL); lbox(g, -0.22, -0.19, 0, 0.67, s * 0.25 - 0.012, s * 0.25 + 0.012, METAL);
      lbox(g, -0.22, 0.2, 0, 0.025, s * 0.26 - 0.012, s * 0.26 + 0.012, METAL);
    }
    statics.push(g.children[0]); return g;
  }
  // stół prostokątny, krótszym bokiem do okna i blatu (poprawka Janka 6.12.2026), na dwóch kozłach w poprzek
  { const T = [8.75, 9.55, 7.8, 9.2];
    box(T[0], T[1], F + 0.74, F + 0.78, T[2], T[3], marble); box(T[0] - 0.01, T[1] + 0.01, F + 0.73, F + 0.745, T[2] - 0.01, T[3] + 0.01, PINE);
    for (const y of [T[2] + 0.15, T[3] - 0.15]) { box(T[0] + 0.12, T[1] - 0.12, F + 0.06, F + 0.73, y - 0.025, y + 0.025, PINE, false); box(T[0] + 0.05, T[1] - 0.05, F, F + 0.07, y - 0.04, y + 0.04, PINE, false); }
    box((T[0] + T[1]) / 2 - 0.03, (T[0] + T[1]) / 2 + 0.03, F + 0.18, F + 0.24, T[2] + 0.17, T[3] - 0.17, PINE, false);   // belka łącząca kozły
    woodChair(8.42, 8.5, 0); woodChair(9.88, 8.5, Math.PI); blueChair(9.15, 9.52, -Math.PI / 2);
    box(9.3, 9.32, F + 0.78, F + 0.79, 8.0, 8.18, BLACK, false);                                         // pilot
    cyl(8.95, 8.9, F + 0.78, F + 0.9, 0.04, M(0xdfe8ea, { transparent: true, opacity: 0.5, roughness: 0.05 }));   // szklanka z paluszkami
  }
  const CH = [7.95, 9.35, 10.0, 11.0];                                                                                 // komin pośrodku pokoju
  box(CH[0], CH[1], F, ceilAt(8.6, 10.5), CH[2], CH[3], WHITE);
  // ---- część dzienna (zdjęcia): brązowa kanapa narożna złożona (siedzisko i oparcia, bez pościeli), sosnowa podstawa,
  // telewizor na sosnowej szafce na kółkach w rogu, na ścianie od tarasu: plakat z rybami, półka z radiem, kinkiet, słupek z zegarem
  { const fab = tex(128, 128, (c, w, h) => { c.fillStyle = '#7b4526'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '45,20,8' : '170,100,55'},${0.25 + Math.random() * 0.3})`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }, 2, 2);
    const SOF = new THREE.MeshStandardMaterial({ map: fab, roughness: 1 }), BTN = M(0x4a2414, { roughness: 1 });
    // run: siedzisko od a do b wzdłuż osi, oparcie po stronie side; segmenty poduszek co ok. 0,6 m
    const run = (axis, a, b, s0, s1, back) => {
      const B = (u0, u1, v0, v1, h0, h1, m, solid = true) => axis === 'y' ? box(v0, v1, h0, h1, u0, u1, m, solid) : box(u0, u1, h0, h1, v0, v1, m, solid);
      const sk = B(a, b, s0, s1, F, F + 0.17, PINE); sk.userData.mebel = true;                               // sosnowa skrzynia (przesuwana cała, nie rozciągana)
      const n = Math.max(1, Math.round((b - a) / 0.62)), d = (b - a) / n, [b0, b1] = back;
      const sv0 = b0 < s0 + 0.1 ? b1 : s0, sv1 = b0 < s0 + 0.1 ? s1 : b0;
      for (let i = 0; i < n; i++) {
        const u0 = a + d * i + 0.006, u1 = a + d * (i + 1) - 0.006;
        B(u0, u1, sv0, sv1, F + 0.17, F + 0.43, SOF);                                                     // siedzisko
        B(u0, u1, b0, b1, F + 0.17, F + 0.86, SOF, false);                                                // oparcie
        for (const hh of [F + 0.55, F + 0.72]) for (const f of [0.3, 0.7]) {                              // guziki pikowania
          const uu = u0 + (u1 - u0) * f, vv = b0 < s0 + 0.1 ? b1 + 0.005 : b0 - 0.005;
          axis === 'y' ? box(vv - 0.012, vv + 0.012, hh - 0.012, hh + 0.012, uu - 0.012, uu + 0.012, BTN, false) : box(uu - 0.012, uu + 0.012, hh - 0.012, hh + 0.012, vv - 0.012, vv + 0.012, BTN, false);
        }
      }
    };
    run('y', 8.25, 10.45, 10.7, 11.5, [11.28, 11.5]);                                                       // wzdłuż ściany od tarasu
    run('x', 10.2, 10.7, 9.65, 10.45, [10.23, 10.45]);                                                      // krótszy bok skrócony: przejście przy kominie                                                      // krótszy bok
    box(10.7, 11.5, F, F + 0.62, 8.11, 8.25, PINE);                                                           // drewniany bok przy telewizorze
    box(10.07, 10.21, F, F + 0.6, 9.65, 10.45, SOF);                                                           // wałek na końcu krótszego boku
    // szafka RTV na kółkach i telewizor ustawiony skośnie w stronę kanapy
    const TV = [10.35, 11.0, 7.55, 8.05];                                 // pod skosem przy szczycie, przed kanapą
    box(TV[0], TV[1], F + 0.05, F + 0.08, TV[2], TV[3], PINE); box(TV[0], TV[1], F + 0.3, F + 0.33, TV[2], TV[3], PINE); box(TV[0], TV[1], F + 0.55, F + 0.58, TV[2], TV[3], PINE);
    for (const x of [TV[0] + 0.02, TV[1] - 0.02]) box(x - 0.02, x + 0.02, F + 0.05, F + 0.58, TV[2], TV[3], PINE, false);
    for (const [x, y] of [[TV[0] + 0.05, TV[2] + 0.05], [TV[1] - 0.05, TV[2] + 0.05], [TV[0] + 0.05, TV[3] - 0.05], [TV[1] - 0.05, TV[3] - 0.05]]) cyl(x, y, F, F + 0.05, 0.025, BLACK);
    box(TV[0] + 0.06, TV[1] - 0.06, F + 0.33, F + 0.45, TV[2] + 0.06, TV[3] - 0.06, M(0xe0c89a), false);    // skrzynka z drobiazgami
    box(TV[0] + 0.06, TV[0] + 0.3, F + 0.08, F + 0.28, TV[2] + 0.05, TV[3] - 0.05, M(0x4a8a4a), false);
    const pitch = tex(128, 80, (c, w, h) => { c.fillStyle = '#2f9a4a'; c.fillRect(0, 0, w, h); c.fillStyle = '#3aaa55'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 8, h); c.strokeStyle = '#e8f0e8'; c.strokeRect(6, 18, w - 12, h - 24); c.fillStyle = '#20302a'; c.fillRect(0, 0, w, 14); for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#e04040' : '#2040c0'; c.fillRect(10 + Math.random() * (w - 20), 24 + Math.random() * (h - 34), 2, 4); } });
    const tvg = local((TV[0] + TV[1]) / 2, (TV[2] + TV[3]) / 2, 0.5);                       // ekran w stronę kanapy i stołu
    lbox(tvg, -0.42, 0.42, 0.6, 1.1, -0.03, 0.03, BLACK); lbox(tvg, -0.12, 0.12, 0.58, 0.6, -0.1, 0.1, BLACK);
    { const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.45), new THREE.MeshStandardMaterial({ map: pitch, emissive: 0xffffff, emissiveMap: pitch, emissiveIntensity: 0.5 })); sc.position.set(0, 0.85, -0.035); sc.rotation.y = Math.PI; tvg.add(sc); }
    // ściana od tarasu nad kanapą
    const XW = X1 - 0.015, onWall = (o, y, h) => { o.position.copy(P(XW, h, y)); o.rotation.y = -Math.PI / 2; grp.add(o); return o; };
    const fish = tex(192, 256, (c, w, h) => { c.fillStyle = '#c8d4d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#20304a'; c.font = 'italic 16px serif'; c.fillText('Mer Rouge', 60, 20); c.fillText('Rotes Meer', 56, h - 8);
      const cols = ['#e0a020', '#3070c0', '#d04040', '#40a0a0', '#f0d040', '#806040', '#2050a0', '#e06090'];
      for (let i = 0; i < 46; i++) { const x = 14 + (i % 6) * 29 + Math.random() * 6, y = 34 + Math.floor(i / 6) * 26 + Math.random() * 6; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(x, y, 10, 5, 0, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x - 15, y - 5); c.lineTo(x - 15, y + 5); c.fill(); }
      c.fillStyle = '#505a68'; c.beginPath(); c.moveTo(80, 120); c.lineTo(120, 105); c.lineTo(110, 140); c.fill(); });
    onWall(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), new THREE.MeshStandardMaterial({ map: fish, roughness: 0.4 })), 8.75, F + 1.3);
    box(11.2, 11.52, F + 1.76, F + 1.79, 8.3, 9.75, PINE_D, false);                                       // półka
    box(11.25, 11.45, F + 1.79, F + 1.93, 8.6, 9.05, M(0x5a3a22, { roughness: 0.5 }), false);             // radio
    box(11.3, 11.45, F + 1.79, F + 1.83, 8.15, 8.4, BLACK, false); box(11.295, 11.3, F + 1.8, F + 1.82, 8.2, 8.27, M(0x20ff40, { emissive: 0x20ff40, emissiveIntensity: 1 }), false);   // dekoder
    box(11.25, 11.45, F + 1.79, F + 2.0, 9.2, 9.45, M(0xd8e8f0, { transparent: true, opacity: 0.5 }), false);   // stojak z kartkami
    // słupek konstrukcji ściany z zegarem (zielona tarcza z awokado) i skośny miecz schodzący do rogu przy telewizorze
    box(11.42, 11.53, F, ceilAt(11.4, 10.0) - 0.01, 9.92, 10.06, BEAM);
    beam(P(11.47, F + 2.45, 9.95), P(11.47, F + 0.95, 7.7), 0.1, 0.12);
    { const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24), M(0xb8d070)); ck.rotation.z = Math.PI / 2; ck.position.copy(P(11.39, F + 2.15, 9.99)); grp.add(ck);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 6, 24), BLACK); rim.rotation.y = Math.PI / 2; rim.position.copy(P(11.38, F + 2.15, 9.99)); grp.add(rim);
      const av = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0x6a8a30)); av.scale.set(0.3, 1, 0.7); av.position.copy(P(11.37, F + 2.13, 9.99)); grp.add(av);
      box(11.36, 11.365, F + 2.14, F + 2.26, 9.98, 10.0, BLACK, false); }
    // kinkiet z żółtym abażurem na drewnianej podstawie
    box(11.42, 11.52, F + 1.2, F + 1.45, 9.7, 9.8, PINE, false);
    { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0e080, emissive: 0xffd050, emissiveIntensity: 0.8, side: THREE.DoubleSide })); sh.position.copy(P(11.32, F + 1.55, 9.75)); grp.add(sh); }
    light(11.2, F + 1.55, 9.6, 0xffd890, 1.2, 4);
    // duża biała lampa wisząca: nad stołem (Janek 9.12.2026, wcześniej nad kanapą)
    { const LX_ = 9.15, LY_ = 8.45;
      cyl(LX_, LY_, F + 2.05, ceilAt(LX_, LY_), 0.006, BLACK);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.42, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 0.9, side: THREE.DoubleSide })); sh.position.copy(P(LX_, F + 1.88, LY_)); grp.add(sh);
      light(LX_, F + 1.7, LY_, 0xfff0dc, 1.6, 6); }
  }
  // biurko z laptopem i niebieskie krzesła przy tylnej ścianie (zdjęcie od strony telewizora)
  { const D = [10.35, 11.35, 12.3, 12.95];
    box(D[0], D[1], F + 0.72, F + 0.75, D[2], D[3], M(0xeceae4, { roughness: 0.5 }));
    for (const [x, y] of [[D[0] + 0.04, D[2] + 0.04], [D[1] - 0.04, D[2] + 0.04], [D[0] + 0.04, D[3] - 0.04], [D[1] - 0.04, D[3] - 0.04]]) box(x - 0.02, x + 0.02, F, F + 0.72, y - 0.02, y + 0.02, METAL, false);
    box(10.7, 11.05, F + 0.75, F + 0.77, 12.45, 12.7, M(0x202022), false);
    { const s = box(10.7, 11.05, F + 0.77, F + 1.0, 12.71, 12.73, M(0x202022), false); s.rotation.x = 0.25; }
    blueChair(10.0, 12.6, 0); blueChair(10.85, 11.95, Math.PI / 2);
  }
  // łazienka (dłuższa, aż pod skos): wchodząc, po lewej prysznic, umywalka z lustrem, sedes, dalej skos;
  // po prawej wieszaczki z ręcznikami i biały grzejnik drabinkowy na ścianie
  const PORC = M(0xf4f4f4, { roughness: 0.35 }), CHROME = M(0xc8ccd0, { metalness: 0.8, roughness: 0.25 }), LX = SX[0] + 0.02;
  box(LX, LX + 0.95, F, F + 0.08, BATH + 0.08, 14.3, PORC);                                                           // brodzik
  box(LX + 0.95, LX + 0.97, F + 0.08, F + 2.0, BATH + 0.08, 14.3, M(0xbfd8e8, { transparent: true, opacity: 0.35, roughness: 0.05 }), false);   // ścianka szklana
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.9), new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); c.position.copy(P(LX + 0.48, F + 1.05, 14.3)); grp.add(c); }
  cyl(LX + 0.06, 13.8, F + 1.6, F + 2.0, 0.015, CHROME); { const hd = cyl(LX + 0.16, 13.8, F + 1.98, F + 2.02, 0.09, CHROME); hd.rotation.z = 0.3; }   // deszczownica
  box(LX, LX + 0.5, F, F + 0.82, 14.5, 15.15, PORC); { const b = cyl(LX + 0.27, 14.82, F + 0.82, F + 0.86, 0.22, M(0xe8eef2)); b.scale.z = 0.75; }   // umywalka
  cyl(LX + 0.06, 14.82, F + 0.86, F + 1.02, 0.015, CHROME);
  { const mi = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.65), new THREE.MeshStandardMaterial({ color: 0xdfeef6, emissive: 0x3a4a58, metalness: 0.2, roughness: 0.08 })); mi.position.copy(P(LX + 0.01, F + 1.4, 14.82)); mi.rotation.y = Math.PI / 2; grp.add(mi);
    box(LX, LX + 0.02, F + 1.05, F + 1.75, 14.52, 15.12, CAB, false); }
  box(LX, LX + 0.18, F + 0.35, F + 0.8, 15.3, 15.75, PORC); { const t = cyl(LX + 0.38, 15.52, F, F + 0.42, 0.2, PORC); t.scale.x = 1.4; }   // sedes
  for (const [y, c] of [[13.65, 0xd87a5a], [13.9, 0x6a9ab0], [14.15, 0xe8e0c8]]) {                                    // wieszaczki z ręcznikami
    box(BX - 0.06, BX - 0.01, F + 1.55, F + 1.58, y - 0.015, y + 0.015, CHROME, false);
    box(BX - 0.1, BX - 0.04, F + 0.95, F + 1.56, y - 0.12, y + 0.12, M(c, { roughness: 1 }), false);
  }
  { const RAD = M(0xf6f6f4, { roughness: 0.4 }), y0 = 14.45, y1 = 15.0, h0 = F + 0.3, h1 = F + 1.45;            // grzejnik drabinkowy
    for (const y of [y0, y1]) box(BX - 0.08, BX - 0.04, h0, h1, y - 0.02, y + 0.02, RAD, false);
    for (let h = h0 + 0.06; h < h1; h += 0.09) box(BX - 0.075, BX - 0.045, h - 0.012, h + 0.012, y0, y1, RAD, false);
    box(BX - 0.11, BX - 0.07, F + 0.9, F + 1.3, y0 + 0.08, y1 - 0.08, M(0xd8c070, { roughness: 1 }), false); }       // ręcznik na grzejniku
  light(6.4, 5.4, 14.2, 0xfff0d8, 1.4, 5);
  // łazienka według zdjęcia: ściany wyłożone ciemnoturkusowymi płytkami „marmurkowymi” do wysokości 2 m, okrągła lampa z kloszem
  // z rowkowanego szkła, turkusowy wieszak na ścianie
  { const tl = tex(128, 128, (c, w, h) => { c.fillStyle = '#2f6670'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '20,50,70' : '90,150,160'},${0.15 + Math.random() * 0.2})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 20, 3 + Math.random() * 8, Math.random() * 3, 0, 6.3); c.fill(); }
      c.strokeStyle = '#c8d8d8'; c.lineWidth = 3; c.strokeRect(0, 0, w, h); });
    tl.repeat.set(3.3, 3.3);
    const TILEB = new THREE.MeshStandardMaterial({ map: tl, roughness: 0.25, side: THREE.DoubleSide });
    const cap = (k, axis) => pt => Math.min(F + 2.0, (axis === 'x' ? ceilAt(k, pt) : ceilAt(pt, k)) - 0.02);
    wall('x', SX[0] + 0.012, BATH + PT + 0.01, Y1, F, [], TILEB, cap(SX[0], 'x'));
    wall('y', BATH + PT + 0.012, SX[0], BX, F, [[6.55, 7.45, F - 0.1, F + 2.05]], TILEB, cap(BATH, 'y'));
    wall('x', BX - 0.012, BATH + PT + 0.01, Y1, F, [], TILEB, cap(BX, 'x'));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 1.1, roughness: 0.2 }));
    dome.scale.y = 0.45; dome.rotation.x = Math.PI; dome.position.copy(P(6.4, ceilAt(6.4, 14.0) - 0.01, 14.0)); grp.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 6, 24), M(0xe8e8e8)); ring.rotation.x = Math.PI / 2; ring.position.copy(P(6.4, ceilAt(6.4, 14.0) - 0.012, 14.0)); grp.add(ring);
    box(BX - 0.04, BX - 0.012, F + 1.62, F + 1.66, 13.55, 14.25, M(0x2a9a98, { roughness: 0.4 }), false);   // turkusowy wieszak
  }
  // sypialnia: dwa łóżka, stolik na kółkach, szafa z półkami pod skosem; drzwi przesuwne
  for (const [x0, x1, y0, y1] of [[BX + 0.05, BX + 0.95, BB + PT + 0.05, 16.15], [9.0, 10.8, 15.4, 16.45]]) { box(x0, x1, F, F + 0.3, y0, y1, LIGHTWOOD); box(x0 + 0.03, x1 - 0.03, F + 0.3, F + 0.48, y0 + 0.03, y1 - 0.03, M(0xf2f0ea)); }
  // pościel jak na zdjęciach: kremowa w czerwone zawijasy, z pasami czerwieni, brązu i pomarańczu; drugie łóżko z żółtą narzutą
  { const duvet = tex(256, 256, (c, w, h) => { c.fillStyle = '#f0d8c8'; c.fillRect(0, 0, w, h);
      c.lineWidth = 3; for (let i = 0; i < 14; i++) { c.strokeStyle = i % 3 ? '#c8303a' : '#a86a3a'; c.beginPath(); const x = Math.random() * w * 0.6, y = Math.random() * h; c.arc(x, y, 8 + Math.random() * 18, Math.random() * 3, 3 + Math.random() * 3); c.stroke(); }
      for (const [x, ww, col] of [[0.62, 0.08, '#d0202a'], [0.7, 0.03, '#f4e8e0'], [0.73, 0.05, '#d0202a'], [0.78, 0.02, '#2a1410'], [0.8, 0.04, '#e87a20'], [0.84, 0.03, '#a86a3a'], [0.87, 0.13, '#3a1418']]) { c.fillStyle = col; c.fillRect(x * w, 0, ww * w, h); } });
    const DUV = new THREE.MeshStandardMaterial({ map: duvet, roughness: 1 }), PIL = new THREE.MeshStandardMaterial({ map: duvet, roughness: 1 });
    const dv = box(BX + 0.1, BX + 0.92, F + 0.48, F + 0.62, 14.9, 16.12, DUV, false); dv.rotation.z = 0.04;
    for (const [y, r] of [[14.67, 0.2], [14.85, -0.25]]) { const pl = box(BX + 0.15, BX + 0.75, F + 0.48, F + 0.64, y - 0.17, y + 0.17, PIL, false); pl.rotation.y = r; }
    box(9.05, 10.75, F + 0.48, F + 0.53, 15.45, 16.4, M(0xd8b030, { roughness: 1 }), false);                   // żółta narzuta
    const stripes = tex(64, 64, (c, w, h) => { for (let x = 0; x < w; x += 8) { c.fillStyle = ['#c02a20', '#e8a030', '#5a2010', '#d84a20'][x / 8 % 4]; c.fillRect(x, 0, 8, h); } });
    box(BX + 1.05, BX + 1.45, F, F + 0.42, 14.55, 14.95, new THREE.MeshStandardMaterial({ map: stripes, roughness: 1 }));    // pufa w pasy
    // okno dachowe nad łóżkiem (w skosie od tyłu), w jasnej drewnianej obudowie
    const sky = (x0, x1, y0, y1) => { const pos = [], c = (x, y) => [x, ceilAt(x, y) - 0.012, -y];
      pos.push(...c(x0, y0), ...c(x1, y0), ...c(x1, y1), ...c(x0, y0), ...c(x1, y1), ...c(x0, y1));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      grp.add(new THREE.Mesh(g, GLASS));
      for (const x of [x0 - 0.04, x1 + 0.04]) beam(P(x, ceilAt(x, y0) - 0.06, y0), P(x, ceilAt(x, y1) - 0.06, y1), 0.08, 0.12, LIGHTWOOD);
      for (const y of [y0, y1]) beam(P(x0 - 0.08, ceilAt(x0, y) - 0.06, y), P(x1 + 0.08, ceilAt(x1, y) - 0.06, y), 0.08, 0.12, LIGHTWOOD); };
    { const n0 = grp.children.length; sky(9.3, 9.95, 14.5, 15.4); for (const o of grp.children.slice(n0)) o.userData.stretch = true; }   // obudowa okna idzie za skosem
  }
  for (let y = 14.45; y < 16.0; y += 0.55) box(10.8, 11.5, F, Math.min(F + 1.9, ceilAt(11, y + 0.5) - 0.05), y, Math.min(16.25, y + 0.5), CAB);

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
  box(X0 + 0.03, X0 + 0.63, G, G + 2.0, 9.45, 10.85, CAB);                                                       // szafa przy ścianie sąsiadów
  box(X0 + 0.03, X0 + 0.5, G, G + 0.75, 12.2, 13.2, LIGHTWOOD);                                                 // komoda
  // okno w szczycie kuchni (obok tarasu): w modelu sceny zaczynało się przy podłodze parteru i wyglądało jak drzwi;
  // dół otworu zamurowany (z zewnątrz tynk elewacji), parapet 0,55 m nad podłogą, rama, szyba
  { const CREAM = sceneMat.M_cream ?? WHITE, h0 = 1.35, h1 = 2.45, y0 = 7.9, y1 = 9.0;   // kwadratowe 1,1 × 1,1 m (Janek 7.12.2026)
    box(11.12, 11.561, 1.2, h0, y0 - 0.005, y1 + 0.005, CREAM);
    box(11.5, 11.62, h0 - 0.05, h0, y0 - 0.05, y1 + 0.05, PVC, false);                                         // parapet zewnętrzny
    box(GX1 - 0.18, GX1 + 0.02, h0 - 0.04, h0, y0 - 0.06, y1 + 0.06, CAB);                                      // parapet wewnętrzny
    const g = new THREE.Mesh(new THREE.PlaneGeometry(y1 - y0, h1 - h0), GLASS); g.position.copy(P(11.525, (h0 + h1) / 2, (y0 + y1) / 2)); g.rotation.y = -Math.PI / 2; grp.add(g);
  }
  // okno kuchni od drogi: rama i szyba
  { const h0 = 1.55, h1 = 2.85, x0 = 8.95, x1 = 10.75, y = 6.72;
    for (const x of [x0 + 0.03, (x0 + x1) / 2, x1 - 0.03]) box(x - 0.03, x + 0.03, h0, h1, y - 0.04, y + 0.04, PVC, false);
    for (const h of [h0 + 0.03, h1 - 0.03]) box(x0, x1, h - 0.03, h + 0.03, y - 0.04, y + 0.04, PVC, false);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, h1 - h0), GLASS); g.position.copy(P((x0 + x1) / 2, (h0 + h1) / 2, y)); g.rotation.y = Math.PI; grp.add(g);
    box(x0 - 0.05, x1 + 0.05, h0 - 0.04, h0, GY0 - 0.02, GY0 + 0.16, CAB);
  }

  // ---- detale poddasza: listwy, obrazy, rośliny, dywany, lampy, zegar
  {
    // bez balustrady przy schodach (prośba Janka): od pokoju otwór osłania kredens
    // listwy przypodłogowe (ciemne drewno)
    const SK = M(0x5a3a24, { roughness: 0.7 });
    const skirt = (axis, k, a, b, side) => { const o = axis === 'x' ? box(k + side * 0.015 - 0.008, k + side * 0.015 + 0.008, F, F + 0.08, a, b, SK, false) : box(a, b, F, F + 0.08, k + side * 0.015 - 0.008, k + side * 0.015 + 0.008, SK, false); o.userData.stretch = true; return o; };
    skirt('x', X1, 9.15, 10.9, -1); skirt('x', X1, 11.8, BB, -1); skirt('y', BATH, 7.45, BX, -1); skirt('y', BB, BX + 1.03, BD[0], -1); skirt('y', BB, BD[1], 11.5, -1); skirt('x', BX, BATH, BB, 1);
    skirt('x', SX[0], 8.1, 9.3, 1); skirt('y', BATH, 5.3, 6.55, -1);
    skirt('x', BX, BB + PT, 16.0, 1); skirt('y', BB + PT, BX, BD[0], 1); skirt('y', BB + PT, BD[1], X1, 1); skirt('x', BX, BATH, 15.8, -1);
    // obrazy: płótno rysowane na canvasie w drewnianej ramie
    const paint = (fn) => { const t = tex(256, 192, fn); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); };
    const lake = paint((c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h * 0.55); g.addColorStop(0, '#14203a'); g.addColorStop(1, '#3a4a6a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4ecc8'; c.beginPath(); c.arc(w * 0.72, h * 0.22, 14, 0, 6.3); c.fill();
      c.fillStyle = '#1c2a20'; c.beginPath(); c.moveTo(0, h * 0.55); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (0.42 + 0.08 * Math.sin(x * 0.07) + Math.random() * 0.04)); c.lineTo(w, h * 0.55); c.fill();
      c.fillStyle = '#203450'; c.fillRect(0, h * 0.55, w, h * 0.45); c.fillStyle = 'rgba(244,236,200,0.5)'; for (let y = h * 0.58; y < h; y += 6) c.fillRect(w * 0.72 - 10 - Math.random() * 10, y, 20 + Math.random() * 20, 2);
    });
    const forest = paint((c, w, h) => {
      c.fillStyle = '#c8d8c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a9a5a'; c.fillRect(0, h * 0.7, w, h * 0.3);
      for (let i = 0; i < 14; i++) { const x = Math.random() * w, s = 30 + Math.random() * 40; c.fillStyle = `rgb(${30 + Math.random() * 30},${70 + Math.random() * 40},${40 + Math.random() * 20})`; c.beginPath(); c.moveTo(x, h * 0.75 - s * 2); c.lineTo(x - s * 0.5, h * 0.78); c.lineTo(x + s * 0.5, h * 0.78); c.fill(); }
    });
    const flowers = paint((c, w, h) => {
      c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a6a8a'; c.fillRect(w * 0.4, h * 0.55, w * 0.2, h * 0.4);
      for (let i = 0; i < 9; i++) { c.strokeStyle = '#3a6a2a'; c.lineWidth = 2; const x = w * 0.5 + (Math.random() - 0.5) * 80, y = h * 0.15 + Math.random() * 60; c.beginPath(); c.moveTo(w / 2, h * 0.6); c.lineTo(x, y); c.stroke(); c.fillStyle = ['#c83a3a', '#e8b020', '#f0f0f0', '#a04a9a'][i % 4]; c.beginPath(); c.arc(x, y, 9, 0, 6.3); c.fill(); }
    });
    const picture = (x, h, y, w, hh, rot, mat) => {
      const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, hh + 0.08, 0.03), CAB); const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat);
      const g = new THREE.Group(); g.add(fr); pic.position.z = 0.016; g.add(pic); g.position.copy(P(x, h, y)); g.rotation.y = rot; grp.add(g); return g;
    };
    picture((CH[0] + CH[1]) / 2, F + 1.55, CH[2] - 0.02, 0.9, 0.65, 0, lake);   // na kominie, od strony stołu
    pictureL = picture; forestL = forest;                                      // obraz nad kanapą morską: po przesunięciu (niżej)
    picture(SX[0] + 0.02, FG + 2.25, 11.4, 0.6, 0.45, Math.PI / 2, flowers);   // na klatce schodowej
    picture(BX + 0.02, F + 1.1, 14.9, 0.8, 0.55, Math.PI / 2, lake);     // nad łóżkiem w sypialni
    // rośliny w doniczkach
    const LEAF = M(0x3f7a35, { roughness: 0.9, flatShading: true }), POT = M(0xb0603a, { roughness: 0.8 });
    const plant = (x, y, h, s = 1) => { cyl(x, y, h, h + 0.16 * s, 0.09 * s, POT); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 * s, 0), LEAF); l.position.copy(P(x + (k - 1) * 0.06 * s, h + (0.26 + k * 0.07) * s, y + (k % 2 ? 0.05 : -0.04) * s)); l.rotation.set(k, k * 2, 0); grp.add(l); } };
      plant(11.3, 12.75, F + 1.1, 0.6); plant(KR[0] + 0.22, 11.2, F + 1.9, 0.6);
    // dywany
    const rugTex = (a, b) => tex(128, 96, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.strokeStyle = b; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.strokeRect(20, 20, w - 40, h - 40); for (let i = 0; i < 6; i++) { c.fillStyle = b; c.fillRect(30 + i * 12, h / 2 - 4, 6, 8); } });
    { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTex('#7a3a2a', '#d8b878'), roughness: 1 })); r.position.copy(P(10.25, F + 0.006, 9.75)); grp.add(r); }
    { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTex('#3a5a7a', '#e8e0c8'), roughness: 1 })); r.position.copy(P(9.6, F + 0.006, 15.2)); grp.add(r); }
    { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5).rotateX(-Math.PI / 2), M(0x8ab0c8, { roughness: 1 })); r.position.copy(P(6.65, F + 0.008, 14.8)); r.rotation.y = Math.PI / 2; grp.add(r); }   // dywanik w łazience
    // obrus i wazon na stole, lampa nad aneksem, lampa w sypialni
    cyl(9.15, 8.5, F + 0.78, F + 0.95, 0.05, M(0x6a9ab0, { roughness: 0.2 })); for (let k = 0; k < 5; k++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), M([0xd04040, 0xf0c030, 0xf0f0f0][k % 3])); fl.position.copy(P(9.15 + Math.cos(k * 1.3) * 0.07, F + 1.0 + (k % 2) * 0.04, 8.5 + Math.sin(k * 1.3) * 0.07)); grp.add(fl); }
    const SHADE = new THREE.MeshStandardMaterial({ color: 0xf5e6c8, emissive: 0xffd8a0, emissiveIntensity: 0.6, side: THREE.DoubleSide });
    for (const [x, y, top, low] of [[6.6, 8.45, ceilAt(6.6, 8.45), F + 1.85], [9.4, 14.6, ceilAt(9.4, 14.6), F + 2.1]]) {
      cyl(x, y, low, top, 0.006, BLACK); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 16, 1, true), SHADE); sh.position.copy(P(x, low - 0.07, y)); grp.add(sh);
    }
    light(9.4, F + 1.9, 14.6, 0xffe6c0, 1.6, 6);                                                        // sypialnia na poddaszu
    light(4.7, CG - 0.35, 12.6, 0xffe2b8, 1.8, 6);                                                     // sypialnia na parterze
    { const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), shadeMat()); b.position.copy(P(4.7, CG - 0.17, 12.6)); grp.add(b); }
    { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTex('#5a6a3a', '#e0d0a0'), roughness: 1 })); r.position.copy(P(4.65, FG + 0.006, 12.7)); grp.add(r); }
    picture(SW - 0.02, FG + 1.5, 12.0, 0.8, 0.55, -Math.PI / 2, forest);                               // sypialnia na parterze, na ścianie klatki
  }

  // ---- siatka chodzenia: dolny poziom (0) i górny (1). Komórki 0,25 m, krawędzie na wielokrotnościach 0,25.
  const C = 0.25;
  const fill = (lvl, x0, x1, y0, y1, h) => { for (let x = x0 + C / 2; x < x1; x += C) for (let y = y0 + C / 2; y < y1; y += C) setCells(x, x, y, y, typeof h === 'function' ? h(x, y) : h, lvl); };
  const blk = (lvl, x0, x1, y0, y1) => { for (let x = x0 + C / 2; x < x1; x += C) for (let y = y0 + C / 2; y < y1; y += C) blockCells(x, x, y, y, lvl); };
  const B1 = (x0, x1, y0, y1) => blockCells(x0 + 0.01, x1 - 0.01, y0 + 0.01, y1 - 0.01, 1);     // meble na poddaszu
  const B0 = (x0, x1, y0, y1) => blockCells(x0 + 0.01, x1 - 0.01, y0 + 0.01, y1 - 0.01, 0);     // meble na parterze
  // dolny poziom: wszystko, czego tu nie ma, app.js zamyka (wnętrze bryły domu)
  fill(0, 5.25, 7.5, 8.0, 9.25, FG);                         // spocznik we wnęce (schodki niżej są z eksportu sceny)
  fill(0, 6.5, 7.5, 9.25, 9.5, FG);                          // prawe drzwi (otwarte)
  // klatka schodowa: od razu za lewymi drzwiami prosto w głąb domu
  fill(0, SX[0], 6.5, ST[0], ST[1], (x, y) => FG + (F - FG) * (y - ST[0]) / (ST[1] - ST[0]));   // schody
  fill(0, SX[0], 6.5, ST[1], 13.25, F);                      // spocznik na górze
  fill(0, 6.5, 8.5, 9.5, 12.0, FG);                          // przedpokój
  fill(0, 7.75, 11.0, 7.0, 9.0, FG); fill(0, 8.75, 11.0, 9.0, 12.0, FG);      // kuchnia
  fill(0, 9.5, 10.25, 12.0, 12.25, FG);                      // przejście kuchnia–salon
  fill(0, 6.5, 11.0, 12.25, 16.0, FG);                       // salon
  fill(0, 4.0, 5.25, 9.5, 16.0, FG); fill(0, 5.25, 6.25, 13.5, 16.0, FG);     // sypialnia (większa: dawna klatka schodowa)
  B0(6.5, 6.75, 10.0, 11.75); B0(7.75, 8.5, 10.0, 11.0);    // kurtki na wieszaku, szafka z lustrem
  B0(10.45, 11.08, 9.35, 11.95); B0(8.9, 9.9, 7.7, 8.5); B0(9.2, 9.6, 7.15, 7.55); B0(9.2, 9.6, 8.65, 9.05); B0(7.7, 8.5, GY0, 7.5);
  B0(7.6, 9.9, 15.4, GY1); B0(8.2, 9.3, 13.9, 14.5); B0(8.2, 9.3, 12.25, 12.65); B0(10.3, 10.95, 13.6, 14.3); B0(10.7, 11.08, 14.6, 16.0); B0(6.9, 7.1, 15.6, 15.8);
  B0(X0, 5.65, 14.2, GY1); B0(5.7, 6.1, 15.6, GY1); B0(X0, X0 + 0.63, 9.45, 10.85); B0(X0, X0 + 0.5, 12.2, 13.2);
  // górny poziom: najpierw cały obrys domu zamknięty (żeby nie spaść przez ściany na parter), potem podłogi
  blk(1, 3.75, 11.75, 6.5, 16.5);
  fill(1, SX[0], 11.5, 6.75, 13.25, F);                       // pokój z aneksem, przybudówka, wyjście ze schodów
  fill(1, BX, 11.5, 13.25, 14.25, F);                          // pas przed cofniętą ścianą sypialni i wnęka z szafą
  fill(1, BX + 0.15, 11.5, 14.5, 16.25, F);                    // sypialnia
  fill(1, SX[0], BX - 0.1, 13.5, 16.25, F);                    // łazienka
  // otwór nad schodami: tam, gdzie stopnie są niżej niż SPLIT, balustrada (zamknięte); wyżej brak podłogi = schody z dolnego poziomu
  // (środkowe kolumny zamknięte tylko do y 11: schodzący ma stopy nad SPLIT jeszcze ok. 0,2 m przed y 11,64)
  blk(1, SX[0], 6.5, 9.0, 11.5); blk(1, 5.5, 6.25, 9.0, 11.0);
  for (let x = SX[0] + C / 2; x < 6.5; x += C) for (let y = 11.0 + C / 2; y < ST[1]; y += C) if (y > 11.5 || (x > 5.5 && x < 6.25)) setCells(x, x, y, y, null, 1);
  // za niskie miejsca pod skosem (mniej niż 1,25 m) i ściana przybudówki
  for (let x = SX[0] + C / 2; x < 11.5; x += C) for (let y = 6.5 + C / 2; y < 16.5; y += C) if (!inStair(x, y) && ceilAt(x, y) - F < 1.25) blockCells(x, x, y, y, 1);
  blk(1, 7.5, 11.5, 6.75, 7.0);
  blk(1, SX[0], BX + 0.05, 13.25, 13.5);                      // ściana łazienki od pokoju (drzwi niżej)
  blk(1, BX, 11.5, 14.25, 14.5);                              // cofnięta ściana sypialni
  B1(BX, BX + 1.05, BB - 0.64, BB);                                 // szafa we wnęce
  blk(1, BX - 0.1, BX + 0.15, 13.5, 16.25);                    // ściana łazienka / sypialnia
  B1(KF[0], KF[1], KF[2] - 0.02, KF[3] + 0.02); B1(KS[0] - 0.02, KS[1] + 0.02, KS[2], KS[3] + 0.06); B1(SX[0], SX[1] + 0.5, 9.2, 9.3); B1(KR[0], KR[1], KR[2], KR[3]);
  B1(8.75, 9.55, 7.78, 9.2); B1(8.2, 8.64, 8.28, 8.72); B1(9.66, 10.1, 8.28, 8.72); B1(8.9, 9.4, 9.3, 9.75); B1(DORMER[0], DORMER[1], DY, DY + SD); B1(CH[0], CH[1], CH[2], CH[3]);
  B1(10.7, 11.5, 8.1, 10.45); B1(10.05, 10.7, 9.65, 10.45); B1(10.35, 11.0, 7.55, 8.05); B1(10.35, 11.35, 12.3, 12.95); B1(9.75, 10.25, 12.35, 12.85); B1(10.6, 11.1, 11.7, 12.2);
  B1(LX, LX + 0.97, BATH, 14.3); B1(LX, LX + 0.5, 14.5, 15.15); B1(LX, LX + 0.6, 15.3, 15.75); B1(BX - 0.12, BX, 14.45, 15.0);
  B1(BX + 0.05, BX + 0.95, 14.45, 16.15); B1(9.0, 10.8, 15.2, 16.25); B1(BX + 1.05, BX + 1.45, 14.55, 14.95); B1(10.8, 11.5, 14.45, 16.25);
  // taras na piętrze (dłuższy o 1,8 m i szerszy o 0,5 m): wyjście przez drzwi przeszklone, balustrada dookoła
  fill(1, 11.75, 14.25, 10.25, 16.5, 3.25);
  // ---- taras według zdjęć: deski kompozytowe (brązowe, ryflowane), balustrada z sosnowych słupków i trzech desek,
  // cztery białe fotele z tworzywa, biały składany stolik, parasol na wysięgniku z krzyżową podstawą w rogu przy ścianie
  { const TD = 3.25, DX = [11.57, 14.4], DYY = [10.1, 16.7];
    const wpc = tex(128, 256, (c, w, h) => { for (let x = 0; x < w; x += 32) { const v = 100 + Math.random() * 18 | 0; c.fillStyle = `rgb(${v + 12},${v - 18},${v - 42})`; c.fillRect(x, 0, 32, h);
      c.fillStyle = 'rgba(40,20,10,0.35)'; for (let k = 3; k < 30; k += 4) c.fillRect(x + k, 0, 1, h); c.fillStyle = '#2a1a12'; c.fillRect(x, 0, 2, h); c.fillRect(x, Math.random() * h, 32, 2); } });
    const deckM = new THREE.MeshStandardMaterial({ map: wpc, roughness: 0.7 });
    { const g = new THREE.PlaneGeometry(DX[1] - DX[0], DYY[1] - DYY[0]).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (DX[1] - DX[0]) / 0.6, uv.getY(i) * (DYY[1] - DYY[0]) / 2.4);
      const o = new THREE.Mesh(g, deckM); o.position.copy(P((DX[0] + DX[1]) / 2, TD + 0.006, (DYY[0] + DYY[1]) / 2)); o.receiveShadow = true; grp.add(o); }
    const RAIL = M(0xb5662a, { roughness: 0.6 }), PX = DX[1] - 0.05, PY0 = DYY[0] + 0.05, PY1 = DYY[1] - 0.05;
    const posts = [];
    for (const [x0, x1, y0, y1] of [[DX[0] + 0.02, PX, PY0, PY0], [PX, PX, PY0, PY1], [DX[0] + 0.02, PX, PY1, PY1]]) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) posts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
      for (const hh of [0.12, 0.55, 0.98]) {
        const t = hh > 0.9 ? 0.07 : 0.05;
        x0 === x1 ? box(x0 - 0.035, x0 + 0.035, TD + hh - 0.05, TD + hh + 0.05, y0 - 0.04, y1 + 0.04, RAIL, false) : box(x0 - 0.04, x1 + 0.04, TD + hh - 0.05, TD + hh + 0.05, y0 - t / 2, y0 + t / 2, RAIL, false);
      }
      box(Math.min(x0, x1) - 0.06, Math.max(x0, x1) + 0.06, TD + 1.03, TD + 1.07, Math.min(y0, y1) - 0.06, Math.max(y0, y1) + 0.06, RAIL);   // pochwyt
    }
    for (const [x, y] of posts) box(x - 0.045, x + 0.045, TD - 0.1, TD + 1.03, y - 0.045, y + 0.045, RAIL);
    // białe fotele z tworzywa: siedzisko i półokrągła skorupa oparcia z podłokietnikami
    const PLAST = M(0xf3f3ef, { roughness: 0.45, side: THREE.DoubleSide });
    const armchair = (x, y, a) => {
      const g = new THREE.Group(); g.position.copy(P(x, TD, y)); g.rotation.y = a; grp.add(g);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), PLAST); seat.position.y = 0.36; g.add(seat);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.42, 20, 1, true, Math.PI, Math.PI), PLAST); shell.position.set(-0.02, 0.56, 0); shell.rotation.y = -Math.PI / 2; shell.scale.set(1, 1, 0.85); g.add(shell);
      for (const [lx, lz] of [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.07), PLAST); l.position.set(lx, 0.18, lz); g.add(l); }
      g.children.forEach(o => { o.castShadow = true; }); statics.push(seat);
      blockCells(x - 0.3, x + 0.3, y - 0.3, y + 0.3, 1);
    };
    const C0 = [13.05, 11.55];
    // białe fotele i stolik usunięte (Janek 7.12.2026: blokowały przejście); parasol zostaje
    // parasol na wysięgniku: krzyżowa podstawa w rogu przy ścianie, wygięty maszt, ośmiokątny ciemny daszek nad fotelami
    { const B = [11.85, 10.42], ALU = M(0xb8bcc0, { metalness: 0.7, roughness: 0.35 });
      for (const r of [Math.PI / 4, -Math.PI / 4]) { const arm = box(B[0] - 0.45, B[0] + 0.45, TD, TD + 0.06, B[1] - 0.04, B[1] + 0.04, ALU, false); arm.rotation.y = r; }
      cyl(B[0], B[1], TD, TD + 2.3, 0.035, ALU);
      const curve = new THREE.QuadraticBezierCurve3(P(B[0], TD + 2.3, B[1]), P(B[0] + 0.3, TD + 2.85, B[1] + 0.3), P(C0[0], TD + 2.7, C0[1]));
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.03, 8), ALU));
      cyl(C0[0], C0[1], TD + 2.05, TD + 2.72, 0.02, ALU);
      const can = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.45, 8, 1, true), M(0x75586f, { roughness: 0.9, side: THREE.DoubleSide })); can.position.copy(P(C0[0], TD + 2.5, C0[1])); can.castShadow = true; grp.add(can);
      blockCells(B[0] - 0.2, B[0] + 0.2, B[1] - 0.2, B[1] + 0.2, 1); }
    // szare krzesło składane w głębi tarasu
    { const g = new THREE.Group(); g.position.copy(P(13.7, TD, 15.6)); g.rotation.y = Math.PI; grp.add(g); const ALU = M(0x9a9ea2, { metalness: 0.6, roughness: 0.4 }), SL = M(0x22262a, { roughness: 0.9 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.48), SL); seat.position.y = 0.42; g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 0.48), SL); back.position.set(-0.28, 0.8, 0); back.rotation.z = -0.25; g.add(back);
      for (const z of [-0.24, 0.24]) { const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.85, 0.03), ALU); a1.position.set(0.12, 0.42, z); a1.rotation.z = 0.3; g.add(a1); const a2 = a1.clone(); a2.position.x = -0.15; a2.rotation.z = -0.3; g.add(a2); const ar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.04), ALU); ar.position.set(0, 0.65, z); g.add(ar); }
      statics.push(seat); blockCells(13.4, 14.0, 15.3, 15.9, 1); }
    // białe ramy PCV od zewnątrz: drzwi na taras i kwadratowe okno
    for (const [y0, y1, h0, h1] of [[10.9, 11.8, F, F + 2.08], [12.3, 13.2, F + 1.1, F + 2.0]]) {
      for (const yy of [y0, y1]) box(11.53, 11.6, h0, h1, yy - 0.06, yy + 0.06, PVC, false);
      for (const hh of [h0 + 0.03, h1]) box(11.53, 11.6, hh - 0.06, hh + 0.03, y0, y1, PVC, false);
    }
  }
  blk(1, 14.25, 14.5, 10.0, 16.75); blk(1, 11.5, 14.5, 10.0, 10.25); blk(1, 11.5, 14.5, 16.5, 16.75);

  // ---- drzwi: obrót na zawiasie (albo przesuw), kolizja w siatce idzie za stanem drzwi
  const doors = [];
  const ease = k => k * k * (3 - 2 * k);
  // pivot: grupa na zawiasie; rot0/rot1: obrót zamkniętych/otwartych; slide: przesunięcie przy otwarciu;
  // cells [x0, x1, y0, y1] (wyrównane do siatki), level i floor: poziom siatki i wysokość podłogi w przejściu; rest: uchylenie na starcie
  function addDoor({ name, pivot, level, base, floor = base, rot0 = 0, rot1 = 0, slide = null, cells, open = false, rest = 0 }) {
    const d = { name, pivot, level, base: base + LIFT, floor: floor + LIFT, rot0, rot1, slide, cells, open, rest, k: open ? 1 : rest, p0: pivot.position.clone(),
      c: { x: (cells[0] + cells[1]) / 2, y: (cells[2] + cells[3]) / 2 } };
    doors.push(d); return d;
  }
  function leafDoor({ hinge, base, w, h = 2.02, mat = DOORWOOD, glassPane = false, ...o }) {
    const pivot = new THREE.Group(); pivot.userData.door = true; pivot.position.copy(P(hinge[0], base, hinge[1])); grp.add(pivot);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), mat); leaf.position.set(w / 2, h / 2, 0); leaf.castShadow = true; pivot.add(leaf);
    if (glassPane) { const gpn = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.35), GLASS); gpn.position.set(w / 2, h / 2 + 0.05, 0.026); pivot.add(gpn); const g2 = gpn.clone(); g2.position.z = -0.026; g2.rotation.y = Math.PI; pivot.add(g2); }
    else if (!o.slide) { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 })); knob.position.set(w - 0.08, 1.0, 0.04); pivot.add(knob); const k2 = knob.clone(); k2.position.z = -0.04; pivot.add(k2); }
    return addDoor({ pivot, base, ...o });
  }
  // kąt skrzydła w Blenderze (od osi +x, przeciwnie do zegara) = rotation.y w three.js
  // 1) lewe drzwi wejściowe ze sceny: zawias przy lewej ościeżnicy, otwierają się na zewnątrz do wnęki
  if (sceneLeaf) {
    const pivot = new THREE.Group(); pivot.userData.door = true; pivot.position.copy(P(sceneLeaf.hinge[0], 0, sceneLeaf.hinge[1])); grp.add(pivot);
    sceneLeaf.mesh.geometry.rotateY(-sceneLeaf.phi0); pivot.add(sceneLeaf.mesh);                    // skrzydło zamknięte leży wzdłuż +x
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 }));
    for (const z of [0.06, -0.06]) { const kb = knob.clone(); kb.position.set(sceneLeaf.width - 0.09, FG + 1.0, z); pivot.add(kb); }
    const rot0 = 0, rot1 = -1.5, rest = Math.max(0, Math.min(1, sceneLeaf.phi0 / rot1));     // na starcie lekko uchylone jak na nagraniu
    let kr = 0; for (let lo = 0, hi = 1, i = 0; i < 30; i++) { kr = (lo + hi) / 2; if (ease(kr) < rest) lo = kr; else hi = kr; }
    addDoor({ name: 'wejście', pivot, level: 0, base: FG, rot0, rot1, cells: [5.5, 6.25, 9.25, 9.5], rest: kr });
  }
  // 3) parter: przedpokój → salon, salon → sypialnia
  leafDoor({ name: 'salon', hinge: [7.22, 12.175], base: FG, w: 0.76, level: 0, rot0: 0, rot1: 1.5, cells: [7.25, 8.0, 12.0, 12.25] });
  leafDoor({ name: 'sypialnia na dole', hinge: [6.475, 14.52], base: FG, w: 0.71, level: 0, rot0: Math.PI / 2, rot1: Math.PI - 0.06, cells: [6.25, 6.5, 14.5, 15.25] });
  // 4) poddasze: łazienka i sypialnia (przesuwne), taras
  leafDoor({ name: 'łazienka', hinge: [6.55, BATH + PT / 2], base: F, w: 0.9, slide: [-0.86, 0], level: 1, cells: [6.5, 7.5, 13.25, 13.5] });
  leafDoor({ name: 'sypialnia', hinge: [BD[0], BB + PT / 2], base: F, w: 1.0, slide: [-0.96, 0], level: 1, cells: [BD[0] - 0.1, BD[1] - 0.1, 14.25, 14.5], open: true });
  leafDoor({ name: 'taras', hinge: [X1 - 0.02, 10.9], base: F, w: 0.9, h: 2.06, rot0: Math.PI / 2, rot1: Math.PI / 2 - 1.35, level: 1, cells: [11.5, 11.75, 11.0, 11.75], mat: M(0xf4f4f2, { roughness: 0.4 }), glassPane: true });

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
    if (feet > SPLIT || inStair(x, y)) return ceilAt(x, y) + LIFT;
    if (x > 5.1 && x < 7.6 && y < 9.3) return F + LIFT;
    return CG + LIFT;
  };
  // ---- przesunięcie szczytu o EXT (Janek 9.12.2026): ściany, podłogi, sufity, belki i listwy przechodzące przez EXS się rozciągają,
  // meble i drobne rzeczy jadą całe (środek za EXF), drzwi i światła też
  {
    const v = new THREE.Vector3(), bb = new THREE.Box3(), inv = new THREE.Matrix4();
    grp.updateMatrixWorld(true);
    for (const o of [...grp.children]) {
      bb.setFromObject(o); if (bb.isEmpty()) continue;
      const yMin = -bb.max.z, yMax = -bb.min.z, cx = (bb.min.x + bb.max.x) / 2, cy = (yMin + yMax) / 2;
      const structural = o.isMesh && !o.isInstancedMesh && !o.userData.mebel && (o.userData.stretch || o.geometry.type === 'BufferGeometry' || Math.max(bb.max.x - bb.min.x, yMax - yMin) >= 1.9);
      if (structural && ((bb.min.x < EXS - 1e-4 && bb.max.x > EXS + 1e-4) || yMax > EYS + 1e-4)) {
        o.geometry = o.geometry.clone(); const pa = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert();
        for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const y0 = -v.z; let ch = false;
          if (v.x > EXS + 1e-4) { v.x += EXT; ch = true; } const y1 = wY(v.x, y0); if (y1 !== y0) { v.z = -y1; ch = true; }
          const dh = v.x < X1 + EXT - 0.005 ? liftInt(y1, v.y) : 0; if (dh) { v.y += dh; ch = true; }   // taras (za ścianą szczytu) bez podnoszenia
          if (ch) { v.applyMatrix4(inv); pa.setXYZ(i, v.x, v.y, v.z); } }
        pa.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); o.geometry.computeVertexNormals?.();
        continue;
      }
      if (structural && bb.min.x >= EXS - 1e-4) { o.position.x += EXT; continue; }
      const dx = o.userData.stoi || structural || (cy < 7.5 && bb.min.y > F - 0.1 && bb.max.x < EXS) ? 0 :   // przy lukarnie (front poddasza) nic nie jedzie
         (o.userData.door ? o.position.x > EXS : cx > EXF) ? EXT : 0, dy = wY(cx, cy) - cy;
      o.position.x += dx; o.position.z -= dy; if (bb.min.y > F + 1.2 && cx < X1) o.position.y += liftInt(cy + dy, bb.max.y);   // tylko rzeczy przy suficie (lampy, obrazy wysoko) idą w górę z sufitem
    }
    for (const l of lights) { const y = -l.position.z; if (l.position.x > EXF) l.position.x += EXT; l.position.z = -wY(l.position.x, y); l.position.y += liftInt(-l.position.z, l.position.y); }
    for (const d of doors) {
      d.p0 = d.pivot.position.clone();
      const c = d.cells, nx = c[0] >= EXS - 1e-6 ? EXT : 0, y0 = wY(c[0], c[2]), y1 = wY(c[0], c[3]);
      d.cells = [c[0] + nx, c[1] + nx, Math.round(y0 * 4) / 4, Math.max(Math.round(y1 * 4) / 4, Math.round(y0 * 4) / 4 + 0.25)]; d.c.x += nx; d.c.y = wY(d.c.x, d.c.y);
    }
  }
  // ---- okno kuchni od drogi wyśrodkowane (kw): ściana frontowa parteru i rama, szyba, parapet
  {
    const v = new THREE.Vector3(), bb = new THREE.Box3(), inv = new THREE.Matrix4(), E = GX1 + EXT;
    grp.updateMatrixWorld(true);
    for (const o of grp.children) {
      if (!o.isMesh) continue; bb.setFromObject(o); if (bb.isEmpty()) continue;
      const y0 = -bb.max.z, y1 = -bb.min.z, x0 = bb.min.x, x1 = bb.max.x;
      if (y0 < 6.6 || y1 > 7.05 || bb.max.y > F + 0.05 || x1 < 7.6 || x0 > E) continue;
      if (o.geometry.type === 'BufferGeometry') {
        o.geometry = o.geometry.clone(); const pa = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert();
        for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const nx = kw(v.x, E); if (nx !== v.x) { v.x = nx; v.applyMatrix4(inv); pa.setXYZ(i, v.x, v.y, v.z); } }
        pa.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
      } else if (x0 > 8.8 && x1 < 10.9 && bb.min.y > 1.4) o.position.x += KWD;
    }
  }
  // ---- nowe rzeczy już w nowych współrzędnych (X1N = ściana od tarasu)
  {
    const X1N = X1 + EXT;
    // mała kanapa w kolorze morskim w rogu przy wejściu do sypialni, pod ścianą sypialni (Janek 9.12.2026)
    const K = [BD[1] + 0.3, BD[1] + 1.85, BB - 0.82, BB - 0.01];
    box(K[0], K[1], F, F + 0.1, K[2] + 0.05, K[3] - 0.05, M(0x3a2a1e, { roughness: 0.6 }), false);                 // nóżki / cokół
    box(K[0] + 0.14, K[1] - 0.14, F + 0.1, F + 0.42, K[2], K[3] - 0.16, SEA);                                     // siedzisko
    box(K[0], K[1], F + 0.1, F + 0.82, K[3] - 0.18, K[3], SEA);                                                   // oparcie
    for (const x of [K[0], K[1] - 0.14]) box(x, x + 0.14, F + 0.1, F + 0.6, K[2], K[3], SEA);                    // boki
    for (const x of [K[0] + 0.16, (K[0] + K[1]) / 2 + 0.01]) box(x, x + (K[1] - K[0]) / 2 - 0.17, F + 0.42, F + 0.5, K[2] + 0.04, K[3] - 0.2, SEA, false);   // poduchy
    blockCells0(K[0] + 0.01, K[1] - 0.01, K[2] + 0.01, K[3], 1);
    // obraz z lasem nad nią, mniejszy
    if (pictureL) pictureL((K[0] + K[1]) / 2, F + 1.35, BB - 0.02, 0.62, 0.42, 0, forestL);
    // stolik nocny przy drugim łóżku (pod skosem)
    { const ny = wY(11, 15.7); box(10.88, 11.4, F + 0.08, F + 0.55, ny - 0.26, ny + 0.26, LIGHTWOOD); for (const [x, y] of [[10.93, ny - 0.21], [11.35, ny - 0.21], [10.93, ny + 0.21], [11.35, ny + 0.21]]) cyl(x, y, F, F + 0.08, 0.035, BLACK);
      blockCells0(10.89, 11.39, ny - 0.25, ny + 0.25, 1); }
    void X1N;
  }
  return { statics, lights, doors: doorApi, ceilAt: (x, y, feet) => { const yy = uY(x, y), c = ceilFor(x > EXS + EXT ? x - EXT : x > EXS ? EXS - 0.01 : x, yy, feet); return c < 50 && c > CG + LIFT + 0.01 && y > 14.0 ? c + ceilNew(y) - ceilOld(y) : c; }, group: grp };
}
