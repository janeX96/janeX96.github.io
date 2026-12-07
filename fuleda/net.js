// Gra sieciowa (2–6 graczy) bez własnego serwera: połączenia WebRTC przez PeerJS.
// Darmowy serwer PeerJS (0.peerjs.com) służy tylko do zestawienia połączenia; potem dane idą wprost między przeglądarkami.
// Układ gwiazdy: jeden gracz jest hostem (liczy postacie NPC i fizykę piłek/przedmiotów), reszta łączy się z nim
// przez link ?gra=KOD. Host przekazuje dalej stan graczy i zdarzenia (strzały, granaty, trafienia).
// Trafienia innych graczy liczy strzelający (gra wśród znajomych, bez ochrony przed oszustwem).
import * as THREE from 'three';
import * as POST from './postacie.js';

const PEERJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/+esm';
const PREFIX = 'fuleda-mp-';
export const MAX_PLAYERS = 6;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const r2 = x => Math.round(x * 100) / 100;
const r3 = x => Math.round(x * 1000) / 1000;
const TAU = Math.PI * 2;

export const roomFromUrl = () => (new URLSearchParams(location.search).get('gra') || '').toLowerCase().replace(/[^a-z0-9]/g, '') || null;
export const newRoom = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const roomLink = room => `${location.origin}${location.pathname}?gra=${room}`;

// obrażenia zadawane innym graczom: [głowa, tułów, kończyna] dla broni 1–6
const DMG = [[100, 70, 40], [100, 30, 18], [100, 28, 16], [100, 100, 70], [60, 35, 25], [100, 55, 40]];
const WNAME = ['ze strzelby', 'z pistoletu', 'z M4', 'ze snajperki', 'kijem', 'maczetą', 'granatem'];

let peerLib = null;
const GUN = new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.5, metalness: 0.5 });
async function loadPeer() { return peerLib ??= (await import(PEERJS)).Peer; }

// host: true = tworzy grę, false = dołącza do room. ctx = elementy gry (app.js). onStatus(tekst) = komunikat na ekranie startowym.
export async function createNet({ host, room, name, opis, ctx, onStatus = () => {} }) {
  const Peer = await loadPeer();
  const { scene, fps, okolica, testMap, carTemplate } = ctx, api = fps.netApi;
  let myOpis = opis ? POST.opis(opis) : POST.losowyOpis();      // postać z kreatora na ekranie startowym
  const players = new Map();          // inni gracze: id -> { id, name, opis, s (stan), av (postać) }
  let myId = host ? 1 : 0, peer = null, hostConn = null, nextId = 2, closed = false;
  const conns = new Map();            // host: id -> połączenie
  let opisT = 0;
  let hp = 100, dead = false, deadT = 0, kills = 0, deaths = 0, flashT = 0, ready = false;

  // -------------------------------------------------------------- przedmioty do strzelania: stały numer (ta sama kolejność u wszystkich)
  const sidOf = new Map(), bySid = [];
  okolica.shootables.forEach((m, i) => { sidOf.set(m, i); bySid[i] = m; });

  // -------------------------------------------------------------- HUD: kod gry, gracze, życie, komunikaty
  const css = document.createElement('style');
  css.textContent = `#mpHud{position:fixed;left:14px;top:12px;pointer-events:none;font:bold 13px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 2px #000;line-height:1.45}
  #mpHud .code{opacity:.75;font-weight:normal}#mpFeed div{transition:opacity .6s}
  #mpHp{position:fixed;left:16px;bottom:16px;font:bold 26px system-ui,sans-serif;color:#f1e9d2;text-shadow:0 1px 3px #000;pointer-events:none}
  #mpHp small{font-size:13px;opacity:.8}
  #mpFlash{position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 40%,rgba(200,0,0,.55));opacity:0}
  #mpDead{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);font:bold 30px system-ui,sans-serif;color:#ff7070;text-shadow:0 2px 4px #000;pointer-events:none;display:none;text-align:center}
  body.touch #mpHud{top:70px}body.touch #mpHp{left:auto;right:330px;bottom:12px}`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'mpHud'; hud.innerHTML = '<div id="mpList"></div><div id="mpFeed"></div>';
  const hpEl = document.createElement('div'); hpEl.id = 'mpHp';
  const flash = document.createElement('div'); flash.id = 'mpFlash';
  const deadEl = document.createElement('div'); deadEl.id = 'mpDead';
  document.body.append(flash, hud, hpEl, deadEl);
  hud.style.display = hpEl.style.display = 'none';
  function updatePanel() {
    const list = [`<span class="code">${closed ? 'Gra sieciowa zakończona' : `Gra: ${room} · ${host ? 'jesteś hostem' : 'gość'} · ${players.size + 1}/${MAX_PLAYERS}`}</span>`,
      `${name} (ty)${dead ? ' ✝' : ''}`, ...[...players.values()].map(p => `${p.name}${p.dead ? ' ✝' : ''}`)];
    hud.querySelector('#mpList').innerHTML = list.join('<br>');
    hpEl.innerHTML = closed ? '' : `❤ ${Math.ceil(hp)} <small>· zabójstwa graczy: ${kills} · śmierci: ${deaths}</small>`;
  }
  function feed(text, life = 6) {
    const el = document.createElement('div'); el.textContent = text; hud.querySelector('#mpFeed').appendChild(el);
    setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, life * 1000);
  }

  // -------------------------------------------------------------- połączenie
  const errText = e => ({ 'peer-unavailable': 'Nie ma takiej gry (host wyszedł albo zły link).', 'unavailable-id': 'Kod gry jest zajęty.',
    network: 'Brak połączenia z serwerem PeerJS.', 'browser-incompatible': 'Ta przeglądarka nie obsługuje WebRTC.' }[e.type] || `Błąd połączenia (${e.type || e.message}).`);
  try {
  await new Promise((res, rej) => {
    peer = host ? new Peer(PREFIX + room, { debug: 1 }) : new Peer({ debug: 1 });
    peer.on('open', res);
    peer.on('error', e => { if (!ready) rej(new Error(errText(e))); else feed(errText(e)); });
    setTimeout(() => rej(new Error('Serwer PeerJS nie odpowiada.')), 15000);
  });
  if (host) {
    peer.on('connection', conn => {
      conn.on('open', () => {});
      conn.on('data', m => onHostData(conn, m));
      conn.on('close', () => dropConn(conn));
      conn.on('error', () => dropConn(conn));
    });
  } else {
    onStatus('Łączenie z hostem…');
    await new Promise((res, rej) => {
      hostConn = peer.connect(PREFIX + room, { reliable: true, serialization: 'json' });
      hostConn.on('open', () => hostConn.send({ t: 'hello', name, opis: myOpis }));
      hostConn.on('data', m => {
        if (m.t === 'welcome') {
          myId = m.id;
          // gość: postacie, piłki i przedmioty mapy testowej przychodzą od hosta
          api.setRemote(true); okolica.ballsRemote = true; testMap.propsRemote = true;
          for (const p of m.players) addPlayer(p); res(); return;
        }
        if (m.t === 'full') { rej(new Error(`Gra jest pełna (${MAX_PLAYERS} graczy).`)); return; }
        if (myId) onGuestData(m);
      });
      hostConn.on('close', () => { if (!ready) rej(new Error('Host zamknął połączenie.')); else lostHost(); });
      peer.on('error', e => { if (!ready) rej(new Error(errText(e))); });
      setTimeout(() => rej(new Error('Host nie odpowiada (sprawdź link; czasem sieć blokuje połączenia WebRTC).')), 20000);
    });
  }
  } catch (e) {
    if (myId && !host) { api.setRemote(false); okolica.ballsRemote = false; testMap.propsRemote = false; for (const id of [...players.keys()]) removePlayer(id); }
    closed = true; try { peer?.destroy(); } catch {} flash.remove(); hud.remove(); hpEl.remove(); deadEl.remove(); throw e; }
  ready = true;
  api.setNet(hooks());

  // -------------------------------------------------------------- wysyłanie
  const sendTo = (conn, m) => { try { if (conn.open) conn.send(m); } catch {} };
  function broadcast(m, except = 0) { for (const [id, c] of conns) if (id !== except) sendTo(c, m); }
  function send(m) {        // zdarzenie od tego gracza do wszystkich
    m.f = myId;
    if (host) broadcast(m); else if (hostConn) sendTo(hostConn, m);
  }

  // -------------------------------------------------------------- host
  function onHostData(conn, m) {
    if (m.t === 'hello') {
      if (players.size + 1 >= MAX_PLAYERS) { sendTo(conn, { t: 'full' }); setTimeout(() => conn.close(), 500); return; }
      const id = nextId++; conn.mpId = id; conn.known = new Set(); conns.set(id, conn);
      const info = { id, name: String(m.name || `Gracz ${id}`).slice(0, 16), opis: m.opis };
      sendTo(conn, { t: 'welcome', id, players: [{ id: 1, name, opis: myOpis }, ...[...players.values()].map(p => ({ id: p.id, name: p.name, opis: p.opis }))] });
      broadcast({ t: 'join', ...info }, id);
      addPlayer(info); feed(`${info.name} dołącza do gry`);
      return;
    }
    const from = conn.mpId; if (!from) return;
    m.f = from;                                   // nadawca zawsze z połączenia
    if (m.t === 'st') { const p = players.get(from); if (p) p.s = m.s; return; }
    if (m.t === 'nhit') { api.applyNpcHit(m, from); return; }
    if (m.t === 'phit') { if (m.to === 1) onEvent(m); else { const c = conns.get(m.to); if (c) sendTo(c, m); } return; }
    if (['shot', 'gren', 'boom', 'obj', 'died', 'opis'].includes(m.t)) { broadcast(m, from); onEvent(m); }
  }
  function dropConn(conn) {
    const id = conn.mpId; if (!id || !conns.has(id)) return;
    conns.delete(id); const p = players.get(id);
    broadcast({ t: 'leave', id }); removePlayer(id);
    if (p) feed(`${p.name} wychodzi z gry`);
  }

  // -------------------------------------------------------------- gość
  function onGuestData(m) {
    switch (m.t) {
      case 'join': addPlayer(m); feed(`${m.name} dołącza do gry`); break;
      case 'leave': { const p = players.get(m.id); removePlayer(m.id); if (p) feed(`${p.name} wychodzi z gry`); break; }
      case 'ps': for (const e of m.l) { const p = players.get(e[0]); if (p) p.s = e.slice(1); } break;
      case 'npcs': api.applyNpcs(m.l, m.o); break;
      case 'balls': okolica.setBalls(m.b); if (m.tp) testMap.setProps(m.tp); break;
      case 'blood': api.blood(m.p, m.d, m.n); break;
      case 'kill': api.addKill(m.basia); break;
      default: onEvent(m);
    }
  }
  function lostHost() {
    if (closed) return;
    feed('Host zakończył grę – grasz dalej sam.', 10);
    for (const id of [...players.keys()]) removePlayer(id);
    api.setRemote(false); okolica.ballsRemote = false; testMap.propsRemote = false;
    api.setNet(null); closed = true; updatePanel();
  }

  // -------------------------------------------------------------- zdarzenia (u wszystkich)
  function onEvent(m) {
    switch (m.t) {
      case 'shot': api.remoteShot(m.w, m.o, m.d, m.dist); break;
      case 'gren': api.remoteGrenade(V(...m.p), V(...m.v), m.f); break;
      case 'boom': api.remoteBoom(V(...m.p), m.f); break;
      case 'obj': {
        const o = bySid[m.sid];
        if (o && o.userData.onShot && okolica.shootables.includes(o)) o.userData.onShot(V(...m.p), V(...m.d), m.k);
        break;
      }
      case 'opis': changeOpis(m.f, m.o); break;
      case 'phit': takeDamage(m.dmg, m.f, V(...m.d), m.w); break;
      case 'died': {
        const p = players.get(m.f); if (p) p.dead = true;
        const who = nameOf(m.f), by = nameOf(m.by);
        feed(m.by === m.f || !m.by ? `${who} ginie` : `${by} zabija: ${who}${m.w >= 0 ? ` (${WNAME[m.w]})` : ''}`);
        if (m.by === myId && m.f !== myId) { kills++; updatePanel(); }
        break;
      }
    }
  }
  const nameOf = id => id === myId ? name : players.get(id)?.name ?? `Gracz ${id}`;

  // -------------------------------------------------------------- haki dla fps.js
  function hooks() {
    return {
      shot(w, o, d, dist) { send({ t: 'shot', w, o: [r3(o.x), r3(o.y), r3(o.z)], d: [r3(d.x), r3(d.y), r3(d.z)], dist: r2(dist) }); },
      hitPlayer(ph, w, d) {
        const part = ph.part === 'head' ? 0 : ph.part === 'torso' ? 1 : 2;
        send({ t: 'phit', to: ph.id, dmg: DMG[w]?.[part] ?? 20, w, d: [r2(d.x), r2(d.y), r2(d.z)] });
      },
      hitNpc(m) { if (hostConn) sendTo(hostConn, { t: 'nhit', ...m }); },
      obj(mesh, p, d, k) { const sid = sidOf.get(mesh); if (sid !== undefined) send({ t: 'obj', sid, p: [r3(p.x), r3(p.y), r3(p.z)], d: [r2(d.x), r2(d.y), r2(d.z)], k }); },
      grenade(p, v) { send({ t: 'gren', p: [r3(p.x), r3(p.y), r3(p.z)], v: [r3(v.x), r3(v.y), r3(v.z)] }); },
      boom(p) { send({ t: 'boom', p: [r3(p.x), r3(p.y), r3(p.z)] }); },
      blast(p, by) {          // wybuch obok mnie: obrażenia zależne od odległości (auto chroni w połowie)
        if (dead) return;
        const L = ctx.getLocal(), me = L.driving ? V(L.carPos.x, L.carPos.y + 1, L.carPos.z) : V(L.x, L.feet + 1, L.z);
        const d = me.distanceTo(p); if (d > 10) return;
        let dmg = d < 3 ? 100 : d < 6 ? 55 : 20; if (L.driving) dmg *= 0.5;
        takeDamage(dmg, by ?? myId, me.clone().sub(p).normalize(), 6);
      },
      blood(p, d, n, except) {          // host: krew przy postaciach dla gości (bez tego, kto trafił – on już ją widzi)
        if (!host || !conns.size) return;
        const m = { t: 'blood', p: [r2(p.x), r2(p.y), r2(p.z)], d: [r2(d.x), r2(d.y), r2(d.z)], n: Math.min(30, Math.round(n)) };
        broadcast(m, except || 0);
      },
      npcKill(by, basia) { if (by === myId) api.addKill(basia); else { const c = conns.get(by); if (c) sendTo(c, { t: 'kill', basia }); } },
    };
  }

  // -------------------------------------------------------------- życie gracza
  function takeDamage(dmg, by, dir, w) {
    if (dead) return;
    hp = Math.max(0, hp - dmg); flashT = 0.35;
    if (hp > 0) { updatePanel(); return; }
    dead = true; deadT = 0; deaths++;
    ctx.onDeath();
    send({ t: 'died', by, w: by === myId ? -1 : w });
    onEvent({ t: 'died', f: myId, by, w: by === myId ? -1 : w });
    updatePanel();
  }

  // -------------------------------------------------------------- postacie innych graczy
  function addPlayer(info) {
    if (info.id === myId || players.has(info.id)) return;
    const p = { id: info.id, name: info.name, opis: info.opis, s: null, dead: false };
    p.av = buildAvatar(p); players.set(p.id, p); updatePanel();
  }
  function dropAvatar(a) {
    scene.remove(a.root); if (a.car) scene.remove(a.car);
    for (const pl of a.model.plachty) scene.remove(pl.mesh);
    for (const m of a.caps) { const i = api.players.indexOf(m); if (i >= 0) api.players.splice(i, 1); }
    POST.zwolnij(a.root);
  }
  function removePlayer(id) {
    const p = players.get(id); if (!p) return;
    dropAvatar(p.av); players.delete(id); updatePanel();
  }
  // gracz zmienił postać w kreatorze (przed wejściem do gry): nowy wygląd, ten sam stan
  function changeOpis(id, o) {
    const p = players.get(id); if (!p || !o) return;
    dropAvatar(p.av); p.opis = o; p.av = buildAvatar(p);
  }
  function label(text) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d'); c.font = 'bold 34px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(text, 128, 32); c.fillStyle = '#ffe9a8'; c.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    s.scale.set(1.0, 0.25, 1); return s;
  }
  function buildAvatar(p) {
    let def; try { p.opis = POST.opis(p.opis || undefined); def = POST.generuj(p.opis); } catch { p.opis = POST.losowyOpis(); def = POST.generuj(p.opis); }
    const model = POST.zbuduj(def, p.opis, { glowaNR: 32, glowaNC: 48 }), k = model.kosci;
    model.root.traverse(m => { if (m.isMesh) m.castShadow = true; });
    const caps = POST.strefyTrafien(model);
    for (const m of caps) m.userData.phit = { id: p.id, part: m.userData.strefa };
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.09), GUN); gun.position.set(0, -0.12, 0.05); k['hand.R'].add(gun);
    const tag = label(p.name); tag.position.y = def.H + 0.3; model.root.add(tag);
    scene.add(model.root); model.root.updateMatrixWorld(true);
    for (const pl of model.plachty) { scene.add(pl.mesh); POST.startPlachty(pl, model); }
    return { root: model.root, model, k, caps, gun, leg: def.wym.LL, d: def.wym.cd, ph: 0, heading: 0, inList: false, car: null };
  }
  const lerpA = (a, b, k) => a + ((((b - a) % TAU) + TAU * 1.5) % TAU - Math.PI) * k;
  function updateAvatar(p, dt) {
    const a = p.av, s = p.s; if (!s) { a.root.visible = false; return; }
    const [x, feet, z, yaw, pitch, w, fl] = s, isDead = !!(fl & 1), driving = !!(fl & 2);
    p.dead = isDead;
    // w aucie: zamiast postaci kopia Golfa w miejscu jego auta
    if (driving) {
      if (!a.car) { a.car = carTemplate.clone(); scene.add(a.car); }
      a.car.visible = true;
      const cp = V(s[7], s[8], s[9]), cq = new THREE.Quaternion(s[10], s[11], s[12], s[13]);
      if (a.car.position.distanceTo(cp) > 5) a.car.position.copy(cp); else a.car.position.lerp(cp, Math.min(1, dt * 12));
      a.car.quaternion.slerp(cq, Math.min(1, dt * 12));
      a.root.visible = false;
    } else { if (a.car) a.car.visible = false; a.root.visible = true; }
    // kapsuły trafień tylko dla żywych, widocznych postaci
    const want = !isDead && !driving;
    if (want !== a.inList) {
      a.inList = want;
      for (const m of a.caps) { const i = api.players.indexOf(m); if (want && i < 0) api.players.push(m); if (!want && i >= 0) api.players.splice(i, 1); }
    }
    if (driving) return;
    const r = a.root, tgt = V(x, feet, z), before = r.position.clone();
    if (r.position.distanceTo(tgt) > 4) r.position.copy(tgt); else r.position.lerp(tgt, Math.min(1, dt * 14));
    const moved = Math.hypot(r.position.x - before.x, r.position.z - before.z), speed = moved / Math.max(dt, 1e-3);
    a.heading = lerpA(a.heading, yaw + Math.PI, Math.min(1, dt * 14)); r.rotation.y = a.heading;
    const k = a.k, kk = Math.min(1, dt * 10);
    if (isDead) {
      k.hips.rotation.x += (Math.PI / 2 - k.hips.rotation.x) * kk; k.hips.position.y += (a.d / 2 + 0.05 - k.hips.position.y) * kk;
      for (const L of ['L', 'R']) { k[`thigh.${L}`].rotation.x *= 1 - kk; k[`upper_arm.${L}`].rotation.x += (2.6 - k[`upper_arm.${L}`].rotation.x) * kk; }
    } else {
      a.ph += moved / (a.leg * 1.4) * Math.PI;
      const run = speed > 3.2, amp = Math.min(1, speed / 2) * (run ? 0.9 : 0.5);
      k.hips.rotation.x += ((run ? 0.15 : 0.03) - k.hips.rotation.x) * kk;
      k.hips.position.y = a.leg + Math.abs(Math.sin(a.ph)) * (speed > 0.3 ? 0.03 : 0);
      ['L', 'R'].forEach((L, i) => {
        k[`thigh.${L}`].rotation.x = Math.sin(a.ph + i * Math.PI) * amp;
        k[`shin.${L}`].rotation.x = 0.08 + Math.max(0, Math.sin(a.ph + i * Math.PI + 1.3)) * amp * 1.4;
        // obie ręce trzymają broń przed sobą i idą za spojrzeniem w górę/dół
        const arm = k[`upper_arm.${L}`], side = L === 'L' ? 1 : -1;
        arm.rotation.x = -(1.25 + pitch * 0.9) + (L === 'L' ? 0.1 : 0); arm.rotation.z = side * -0.28;
        k[`forearm.${L}`].rotation.x = L === 'L' ? -0.55 : -0.25;
      });
      k.head.rotation.x = -pitch * 0.5;
    }
    a.gun.visible = !isDead && w < 4;
    r.updateMatrixWorld(true);
    for (const pl of a.model.plachty) POST.krokPlachty(pl, a.model, dt);
  }

  // -------------------------------------------------------------- pętla sieci
  let stT = 0, npcT = 0, ballT = 0;
  function localState() {
    const L = ctx.getLocal(), cp = L.carPos, cq = L.carQ;
    const s = [r2(L.x), r2(L.feet), r2(L.z), r2(L.yaw), r2(L.pitch), api.weapon, (dead ? 1 : 0) | (L.driving ? 2 : 0)];
    if (L.driving) s.push(r2(cp.x), r2(cp.y), r2(cp.z), r3(cq.x), r3(cq.y), r3(cq.z), r3(cq.w));
    return s;
  }
  function update(dt) {
    if (closed) return;
    // śmierć: po 4 s odrodzenie
    if (dead) {
      deadT += dt; deadEl.style.display = ''; deadEl.innerHTML = `Nie żyjesz<br><small>odrodzenie za ${Math.max(0, Math.ceil(4 - deadT))} s</small>`;
      if (deadT >= 4) { dead = false; hp = 100; ctx.respawn(); deadEl.style.display = 'none'; updatePanel(); }
    }
    flashT = Math.max(0, flashT - dt); flash.style.opacity = Math.min(1, flashT * 3);
    stT -= dt; npcT -= dt; ballT -= dt;
    if (stT <= 0) {
      stT = 0.05;              // 20 razy na sekundę
      const s = localState();
      if (host) {
        const l = [[1, ...s], ...[...players.values()].filter(p => p.s).map(p => [p.id, ...p.s])];
        broadcast({ t: 'ps', l });
      } else if (hostConn) sendTo(hostConn, { t: 'st', s });
    }
    if (host && conns.size && npcT <= 0) {
      npcT = 0.1;              // postacie 10 razy na sekundę; wygląd nowej postaci wysyłany raz
      const l = api.exportNpcs();
      for (const c of conns.values()) {
        const o = {};
        for (const e of l) if (!c.known.has(e[0])) { const op = api.opisOf(e[0]); if (op) { o[e[0]] = op; c.known.add(e[0]); } }
        sendTo(c, { t: 'npcs', l, o });
      }
    }
    if (host && conns.size && ballT <= 0) { ballT = 0.1; broadcast({ t: 'balls', b: okolica.ballState(), tp: testMap.propState() }); }
    for (const p of players.values()) updateAvatar(p, dt);
  }
  // inni gracze dla fizyki piłek u hosta: oczy i prędkość
  function kickers(dt) {
    const out = [];
    for (const p of players.values()) {
      const s = p.s; if (!s || s[6] & 3) continue;
      const pos = p.av.root.position.clone().add(V(0, 1.65, 0)), last = p.lastK || pos;
      const v = { x: (pos.x - last.x) / Math.max(dt, 1e-3), z: (pos.z - last.z) / Math.max(dt, 1e-3) };
      p.lastK = pos; out.push({ p: pos, v: Math.hypot(v.x, v.z) > 8 ? { x: 0, z: 0 } : v });
    }
    return out;
  }

  return {
    get myId() { return myId; }, get host() { return host; }, get dead() { return dead; }, get closed() { return closed; },
    room, link: roomLink(room), update, kickers,
    setOpis(o) {          // zmiana postaci w kreatorze: wysyłana z opóźnieniem (suwaki zmieniają ją wiele razy na sekundę)
      myOpis = POST.opis(o); clearTimeout(opisT);
      opisT = setTimeout(() => { if (!closed) send({ t: 'opis', o: myOpis }); }, 400);
    },
    showHud() { hud.style.display = hpEl.style.display = ''; updatePanel(); },
    close() { closed = true; try { peer.destroy(); } catch {} },
  };
}
