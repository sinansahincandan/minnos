// Oyun akışı: kamera, dokunma, bakım, oyunlar, menüler
import { T, clamp, lerp, rnd, pick, put, grp, ball, dispose, mat, texMat, lathe, smooth } from './kit.js';
import { Baby, SKIN, HAIRC, EYEC, headPoint } from './baby.js';
import { SLOTS, FOODS, TOOLS, ROOM, find, bottle, potty, basket, teddy } from './items.js';
import { World } from './world.js';
import * as S from './state.js';
import { sfx, unlock, setSound, music } from './audio.js';
import { FX } from './fx.js';
import { model, wearThumb, lazy } from './thumbs.js';

const $ = id => document.getElementById(id), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// İsimlere Türkçe ek: Defne'nin, Elif'i ...
const vow = n => (n.toLocaleLowerCase('tr').match(/[aeıioöuü]/g) || ['e']).pop();
const H4 = { a: 'ı', 'ı': 'ı', e: 'i', i: 'i', o: 'u', u: 'u', 'ö': 'ü', 'ü': 'ü' };
const endV = n => /[aeıioöuü]$/i.test(n.toLocaleLowerCase('tr'));
const gen = n => `${n}'${endV(n) ? 'n' : ''}${H4[vow(n)]}n`, acc = n => `${n}'${endV(n) ? 'y' : ''}${H4[vow(n)]}`;

let s = S.load(), W = innerWidth, H = innerHeight, mode = 'intro', tool = null, sheetH = 0, wishT = 4, sayT = 0, game = null, prog = 0, saveT = 0, busy = false;
const gl = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 80), fx = new FX($('fx')), world = new World(scene), baby = new Baby();
const holder = new T.Group(); scene.add(holder); holder.add(baby.root);
let dpr = 2; const cur = { d: 9, lx: 0, ly: 1, lz: 0, h: .1, y: 0, off: 0 };
const pitchOf = () => (cur.h);

/* ---------- görünüm ---------- */
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, dpr)); gl.setSize(W, H, false); fx.size(W, H, Math.min(devicePixelRatio || 1, 2)); cam.aspect = W / H; cam.updateProjectionMatrix(); if ($('sheet').classList.contains('on')) sheetH = $('sheet').offsetHeight; }
addEventListener('resize', size);
const basePose = () => s.months < 6 ? 'bounce' : s.months < 12 ? 'sit' : 'stand';
function dress(m = '') { baby.build(s.months, s.look, s.wear, s.col, m); fitBouncer(); }
function setPose(p) { baby.pose = p; fitBouncer(); }
function fitBouncer() { if (!world.bouncer) return; const on = baby.pose === 'bounce' && world.name === 'oda'; world.bouncer.visible = on; if (on && baby.p) { const k = (baby.p.tH + baby.p.R * 1.2) / 1.04; world.bouncer.scale.setScalar(k); world.bouncer.position.set(0, .05, -.02); } }
const lift = () => baby.pose === 'bounce' && world.name === 'oda' ? .2 : 0;
function poseH() { const p = baby.p; if (!p) return 2; return baby.pose === 'stand' ? baby.H : p.tH + p.R * 1.8 + p.lr * 1.3; }
function camGoal() {
  const a = W / H, HH = poseH(); let g;
  const free = clamp((H - Math.max(sheetH, 105) * .72) / (H - 75), .55, 1);
  if (mode === 'sleep') { const c = world.crib.position; const V = Math.max(1.75 / a, 2.7) / free; return { lx: c.x - .12, ly: .95, lz: c.z, d: V / .536, h: .95, y: -.22 }; }
  let V = Math.max(2.12 / a, HH * 1.72, 3.5), ly = .2, look = 0;
  if (mode === 'bath') { V = Math.max(2.65 / a, 4.4); return { lx: 0, ly: 1.12, lz: 0, d: V / free / .536, h: .16, y: 0 }; }
  if (mode === 'dress' && dressTab !== 'room') { const tb = dressTab; if ('hair head face'.includes(tb)) { V = Math.max(1.75 / a, 2.5); return { lx: 0, ly: headY() - .05, lz: 0, d: V / free / .536, h: .06, y: 0 }; } }
  if (mode === 'yakala') V = Math.max(3.1 / a, 6.2); if (mode === 'balon') V = Math.max(2.6 / a, 5.4); if (mode === 'swing') { V = Math.max(2.9 / a, 5.6); return { lx: 0, ly: 1.95, lz: 0, d: V / .536, h: .03, y: .22 }; }
  if (mode === 'photo') V = Math.max(1.85 / a, HH * 1.8, 2.8);
  if (dressTab === 'room' && mode === 'dress') V *= 1.2;
  V /= free; return { lx: 0, ly: V * (mode === 'yakala' ? .3 : ly), lz: 0, d: V / .536, h: .13, y: 0 };
}
const headY = () => { const p = baby.p, sit = baby.pose !== 'stand'; return (sit ? p.lr * 1.28 + lift() : baby.legH) + p.tH + p.R * .8; };
function moveCam(dt, snap) {
  const g = camGoal(), k = snap ? 1 : 1 - Math.exp(-dt * 4.5); for (const q of ['d', 'lx', 'ly', 'lz', 'h', 'y']) cur[q] = lerp(cur[q], g[q], k);
  cur.off = lerp(cur.off, Math.max(0, sheetH - 105) * .5, k); cam.position.set(cur.lx + Math.sin(cur.y) * Math.cos(cur.h) * cur.d, cur.ly + Math.sin(cur.h) * cur.d, cur.lz + Math.cos(cur.y) * Math.cos(cur.h) * cur.d); cam.lookAt(cur.lx, cur.ly, cur.lz);
  cam.setViewOffset(W, H, 0, cur.off, W, H);
}
const v3 = new T.Vector3();
function scr(o, dy = 0) { if (o.isVector3) v3.copy(o); else o.getWorldPosition(v3); v3.y += dy; v3.project(cam); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H }; }
const headS = () => { const c = scr(baby.hc), p = baby.hc.getWorldPosition(new T.Vector3()); p.x += baby.p.R * holder.scale.x; const e = scr(p); return { ...c, r: Math.hypot(e.x - c.x, e.y - c.y) || 50 }; };
const mouthS = () => { const p = headPoint(baby.p, 0, -.5, 1); baby.hc.localToWorld(p); return scr(p); };
const bellyS = () => { const p = new T.Vector3(0, baby.p.tH * .4, baby.p.tR); baby.hip.localToWorld(p); return scr(p); };

/* ---------- konuşma, duygu ---------- */
const voice = () => s.months < 12 ? 1 : s.months < 36 ? .92 : .84;
function say(t, d) { if (!t) return; const b = $('say'); b.textContent = t; b.classList.add('on'); sayT = d || clamp(t.length * .085, 1.8, 4.2); if (s.months >= 6 || t.length < 12) { baby.talk = Math.min(1.6, t.length * .06); sfx.babble(Math.ceil(t.length / 5), voice()); } }
let moodT = 0;
function feel(f, d = 1.6) { baby.setFace({ eyes: 'open', mouth: 'smile', brow: 0, tears: 0, food: null, ...f }); moodT = d; }
function mood() {
  const n = s.needs, min = Math.min(n.food, n.clean, n.potty, n.sleep, n.fun), F = { eyes: 'open', mouth: 'smile', brow: 0, tears: 0, food: null, sick: s.sick, blush: s.sick ? .95 : .55, dirt: n.clean < 32 };
  if (s.asleep) Object.assign(F, { eyes: 'closed', mouth: 'smile' }); else if (s.sick) Object.assign(F, { eyes: 'half', mouth: 'sad', brow: 1 }); else if (n.sleep < 22) Object.assign(F, { eyes: 'half', mouth: 'flat', brow: 1 }); else if (min < 14) Object.assign(F, { mouth: 'cry', tears: 1, brow: 1.2 }); else if (min < 32) Object.assign(F, { mouth: 'sad', brow: .8 }); else if (n.fun > 75) F.mouth = 'grin';
  baby.setFace(F);
}
const L = {
  hi: m => m < 6 ? ['Agu!', 'Gu gu', 'Aaa!'] : m < 12 ? ['Ba ba ba', 'Dede!', 'Agu agu!'] : m < 24 ? [`${s.call}!`, 'Gel gel!', 'Hav hav!', 'Kucak!'] : m < 36 ? [`${s.call}, bak!`, 'Ben yaptım!', 'Bi daha!', 'Bu ne?'] : [`Seni çok seviyorum ${s.call}`, 'Bugün ne oynasak?', 'Bulutlar neden düşmüyor?', 'Sana bir sır vereyim mi?', 'En sevdiğim renk hepsi!', 'Büyüyünce astronot olacağım', `${s.call}, saçımı sen yap`, 'Bugün hiç ağlamadım!'],
  food: m => m < 12 ? 'Mama!' : m < 24 ? 'Acıktım, mama!' : 'Karnım gurulduyor', sleep: m => m < 12 ? 'Iıh...' : m < 24 ? 'Uyku...' : 'Gözlerim kapanıyor', fun: m => m < 12 ? 'Aaa?' : m < 24 ? 'Oyna!' : 'Canım sıkıldı, oynayalım mı?', clean: m => m < 12 ? 'Bıcı bıcı!' : m < 24 ? 'Bıcı bıcı!' : 'Banyo yapabilir miyim?', potty: m => m < 12 ? 'Öö!' : m < 24 ? 'Kaka!' : 'Çişim geldi!',
  yum: m => m < 12 ? 'Mmm!' : m < 24 ? 'Nam nam!' : 'Çok lezzetli!', yuck: m => m < 12 ? 'Böö!' : m < 24 ? 'Istemem!' : 'Bunu hiç sevmiyorum', full: m => m < 12 ? 'Ih ıh' : 'Doydum artık', ty: m => m < 12 ? 'Agu!' : m < 24 ? 'Ohh!' : `Teşekkür ederim ${s.call}`, love: m => m < 12 ? 'Hihihi' : m < 24 ? 'Hihi, yine!' : `En tatlı ${s.call.toLocaleLowerCase('tr')} benimki`,
};
const line = k => { const r = L[k](s.months); return Array.isArray(r) ? pick(r) : r; };
let toastT; function toast(t, d = 2600) { const b = $('toast'); b.textContent = t; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => b.classList.remove('on'), d); }

/* ---------- ekonomi ve gelişim ---------- */
function coins(n, quiet) { s.coins += n; $('cn').textContent = s.coins; if (n > 0 && !quiet) { sfx.coin(); const r = $('coins').getBoundingClientRect(); fx.add('star', r.left + 20, r.bottom, 7, { sp: 14 }); } }
function care(k, n, reward = 0) { s.needs[k] = clamp(s.needs[k] + n, 0, 100); if (n > 0) { s.months += s.months < 3 ? .12 : .035; s.love = Math.min(100, s.love + .6); s.stats[k] = (s.stats[k] || 0) + 1; } if (reward) coins(reward); hud(); S.save(s); }
function hud() {
  $('nm').textContent = s.name; $('ag').textContent = S.ageText(s.months); $('cn').textContent = s.coins; const nx = S.MILES.find(m => m[0] > s.months), pv = [...S.MILES].reverse().find(m => m[0] <= s.months); const a = pv ? pv[0] : 0, b = nx ? nx[0] : Math.ceil((s.months + .01) / 12) * 12; $('gp').style.width = clamp((s.months - a) / Math.max(.1, b - a)) * 100 + '%';
  for (const b of $('dock').children) { const k = b.dataset.k; if (!k) continue; const v = k === 'love' ? s.love : s.needs[k]; const r = b.firstChild; r.style.setProperty('--p', Math.max(3, v)); r.style.setProperty('--c', k === 'love' ? '#f0728c' : v < 25 ? '#d9335c' : v < 50 ? '#ffb62e' : '#46ad8b'); b.classList.toggle('low', k !== 'love' && v < 25); }
}
function milestones(now = true) {
  const due = S.MILES.filter(m => m[0] <= s.months && !s.miles.some(x => x.m === m[0])); if (s.months >= 96) { const y = Math.floor(s.months / 12) * 12; if (!s.miles.some(x => x.m === y)) due.push([y, `${y / 12} yaşına girdi`, 'Bir yaş daha büyüdü.']); }
  if (!due.length) return false; for (const d of due) s.miles.push({ m: d[0], t: Date.now() }); S.save(s); if (now) { const d = due[due.length - 1]; grow(d, due.length); } return true;
}
function grow(d, n) {
  busy = true; setMode('idle'); dress(); setPose(basePose()); feel({ eyes: 'happy', mouth: 'laugh' }, 6); baby.play('jump', 2.2); sfx.grow(); fx.add('confetti', W / 2, H * .5, 90, { sp: 60 });
  coins(20, true); setTimeout(() => { const img = snap(`${s.name}, ${S.ageText(d[0]).toLocaleLowerCase('tr')}`); keep(img.small, d[1]); const w = d[0] === 10 ? `"${s.call}!" dedi. İlk kelimesi sensin.` : d[2]; if (d[0] === 10) sfx.mama(); else sfx.yay(voice());
    modal(`<div class="box"><img class="pola" src="${img.url}" alt=""><h2>${esc(d[1])}</h2><p>${esc(w)}${n > 1 ? ` Sen yokken ${n} yeni gelişme oldu, hepsi günlükte.` : ''} Fotoğrafı albüme ekledik.</p><button class="btn" data-x>Canım benim!</button></div>`); busy = false; }, 1500);
}

/* ---------- kipler ---------- */
let props = new T.Group(); scene.add(props);
function clearProps() { [...props.children].forEach(dispose); baby.hold = false; if (baby.propG) { baby.propG.forEach(dispose); baby.propG = null; } }
function sheet(html, cls = '') { const x = $('sheet'); if (!html) { x.classList.remove('on'); sheetH = 0; $('dock').classList.toggle('away', mode !== 'idle'); return; } x.innerHTML = html; x.className = 'on ' + cls; $('dock').classList.add('away'); sheetH = x.offsetHeight; }
function setMode(m, o = {}) {
  const was = mode; if (game) { game.end && game.end(); game = null; } $('game').hidden = true; clearProps(); tool = null; ghost(); music(null); $('wish').classList.remove('on'); mode = m; prog = 0; baby.moving = 0; baby.act = null; wander = null; baby.root.position.set(0, 0, 0); baby.root.rotation.y = 0; holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0); holder.scale.setScalar(1); if (baby.root.parent !== holder) holder.add(baby.root); world.dimT = 0;
  if (blanket) blanket.visible = false; const place = m === 'bath' ? 'banyo' : ['balon', 'yakala', 'swing'].includes(m) || o.park ? 'park' : 'oda'; const jump = world.name !== place; if (jump) world.show(place); if (world.swing) world.swing.visible = m === 'swing';
  if (was === 'bath' || was === 'sleep') dress(); setPose(basePose()); $('hud').classList.toggle('up', ['balon', 'yakala', 'swing', 'photo'].includes(m)); mood(); moodT = 0;
  if (m === 'idle') sheet(''); fx.p = fx.p.filter(q => q.kind === 'confetti'); if (jump) { wipeIn(); moveCam(0, true); }
}
function wipeIn() { const f = $('flash'); f.style.transition = 'none'; f.style.background = '#fffaf3'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; })); }
const head = (t, p, btn = '<button class="btn sm alt" data-x>Kapat</button>') => `<div class="hd"><div><h2>${t}</h2><p id="sub">${p}</p></div>${btn}</div>`;
$('sheet').addEventListener('click', e => { if (e.target.closest('[data-x]')) { sfx.tap(); if (mode === 'dress') endDress(); setMode('idle'); S.save(s); } });

/* -- besle -- */
function feed() {
  if (s.asleep) return; setMode('feed'); sheet(head('Ne yesin?', `Yiyeceği ${gen(s.name)} ağzına sürükle`) + '<div class="row" id="tray"></div>'); const t = $('tray');
  for (const f of FOODS) { const lock = s.months < f.min, b = el(`<button class="it ${lock ? 'lock' : ''}"><img alt="">${esc(f.name)}${lock ? `<span>${S.ageText(f.min)}</span>` : ''}</button>`); lazy(b.firstChild, () => model('f' + f.id, f.make)); if (s.known[f.id] === 1) b.append(heartI()); if (lock) b.onclick = () => { sfx.no(); toast(`${f.name} için ${S.ageText(f.min).toLocaleLowerCase('tr')} olmalı`); }; else grab(b, () => model('f' + f.id, f.make), { near: p => { const m = mouthS(), k = Math.hypot(p.x - m.x, p.y - m.y) < headS().r * 1.0; if (!eating) { baby.setFace({ mouth: k || Math.hypot(p.x - m.x, p.y - m.y) < headS().r * 2.2 ? 'open' : 'smile', eyes: 'wide' }); moodT = .4; } return k; }, drop: () => eat(f), tap: 1 }); t.append(b); }
  sheetH = $('sheet').offsetHeight;
}
const heartI = () => el('<svg class="hrt" viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12.3 2 8.4A5.3 5.3 0 0 1 7.3 3 6 6 0 0 1 12 5.6 6 6 0 0 1 16.700 3 5.300 5.300 0 0 1 22 8.400C22 12.300 19 15.500 12 21z" fill="#d9335c" stroke="#fffaf3" stroke-width="2"/></svg>');
let eating = false;
function eat(f) {
  if (eating) return; if (s.needs.food > 96) { feel({ mouth: 'flat', brow: -.5 }); baby.play('no', 1); say(line('full')); sfx.no(); return; } eating = true; const bad = f.id === s.yuck && s.needs.food > 25, fav = f.id === s.fav;
  if (f.id === 'biberon') { baby.hold = true; const b = bottle(.75), bs = baby.p.R * .8; b.scale.setScalar(bs); b.position.y = -1.03 * bs; const g = grp(b); baby.hc.add(g); headPoint(baby.p, 0, -.55, 1, 1.0, g.position); g.rotation.set(-.92, 0, .3); baby.propG = [g]; let n = 0; feel({ mouth: 'o', eyes: 'closed' }, 5); const go = () => { if (!baby.propG || n > 5) { if (baby.propG) { baby.propG.forEach(dispose); baby.propG = null; } baby.hold = false; done(); return; } b.milk.scale.y = .75 * (1 - n / 6) + .02; sfx.gulp(); baby.setFace({ mouth: n % 2 ? 'o' : 'chew' }); n++; setTimeout(go, 480); }; setTimeout(go, 350); return; }
  let n = 0; const go = () => { if (n > 2) return done(); feel({ mouth: 'chew', eyes: bad ? 'wide' : 'happy', food: f.col }, 2); sfx.chew(); const m = mouthS(); fx.add('crumb', m.x, m.y, 7, { c: f.col, sp: 8 }); n++; setTimeout(go, 430); }; go();
  function done() {
    eating = false; const m = mouthS(); if (mode !== 'feed') { s.needs.food = clamp(s.needs.food + f.val, 0, 100); return; }
    if (bad) { feel({ mouth: 'yuck', eyes: 'closed', brow: -1, food: f.col }, 1.8); say(line('yuck')); sfx.yuck(voice()); baby.play('no', 1); care('food', 8); s.known[f.id] = -1; }
    else { feel({ mouth: 'laugh', eyes: 'happy', food: f.col }, 1.8); say(fav ? (s.months < 12 ? 'Mmm mmm!' : 'En sevdiğim bu!') : line('yum')); care('food', f.val, fav ? 5 : 2); if (f.fun) care('fun', f.fun); fx.add('heart', m.x, m.y - 30, fav ? 12 : 5, { sp: 30 }); baby.play(fav ? 'clap' : 'yes', 1.2); if (fav && s.known[f.id] !== 1) { s.known[f.id] = 1; toast(`${gen(s.name)} en sevdiği yiyeceği buldun!`); } wished('food:' + f.id); }
    s.needs.potty = Math.max(0, s.needs.potty - (f.id === 'biberon' ? 22 : 15)); s.needs.clean = Math.max(0, s.needs.clean - 4); hud();
  }
}
/* -- sürükle bırak -- */
function ghost(src, x, y) { const g = $('ghost'); if (!src) { g.style.display = 'none'; return; } if (g.src !== src) g.src = src; g.style.display = 'block'; g.style.transform = `translate(${x - 48}px,${y - 62}px)`; }
function grab(b, src, o) {
  let st = null; b.style.touchAction = o.free ? 'none' : 'pan-x';
  b.addEventListener('pointerdown', e => { unlock(); st = { x: e.clientX, y: e.clientY, on: false }; if (e.pointerType === 'mouse') b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => { if (!st) return; if (!st.on) { const dx = Math.abs(e.clientX - st.x), dy = st.y - e.clientY; if ((dy > 8 && dy > dx * .7) || (o.free && Math.hypot(dx, dy) > 6)) { st.on = true; try { b.setPointerCapture(e.pointerId); } catch (x) { } sfx.tap(); } else return; } ghost(src(), e.clientX, e.clientY); const p = { x: e.clientX, y: e.clientY - 14 }; st.hit = o.near(p, e); });
  const up = e => { if (!st) return; const q = st; st = null; if (q.on) { ghost(); if (q.hit && e.type === 'pointerup') o.drop && o.drop(); else o.miss && o.miss(); b.dataset.d = Date.now(); } };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('click', () => { if (Date.now() - (b.dataset.d || 0) < 350 || !o.tap) return; const r = b.getBoundingClientRect(), m = (o.to || mouthS)(), g = $('ghost'); sfx.whoosh(); ghost(src(), r.left + r.width / 2, r.top + 50); g.style.transition = 'transform .38s ease-in'; requestAnimationFrame(() => requestAnimationFrame(() => ghost(src(), m.x, m.y + 14))); setTimeout(() => { g.style.transition = ''; ghost(); o.drop && o.drop(); }, 400); });
}
/* -- adımlı bakım: bez, banyo, doktor -- */
let steps = [], si = 0;
function runSteps(title, list, end) {
  steps = list; si = 0; const draw = () => { const c = steps[si]; sheet(head(title, c.tip) + `<div class="bar"><u></u></div><div class="row spread">${steps.map((q, i) => `<button class="it ${i === si ? 'sel' : i < si ? 'done' : 'next'}"><img alt="" src="${model('t' + q.id, TOOLS[q.id])}">${q.name}</button>`).join('')}</div>`); prog = 0; $('sheet').querySelectorAll('.it').forEach((b, i) => { if (i === si) grab(b, () => model('t' + steps[i].id, TOOLS[steps[i].id]), { free: 1, near: p => use(p), drop: () => c.once && fin(), tap: c.once, to: c.to }); else b.onclick = () => { if (i > si) { sfx.no(); toast(`Önce ${steps[si].name.toLocaleLowerCase('tr')}`); } }; }); };
  const use = p => { const c = steps[si]; if (!c) return false; const h = headS(), b = bellyS(), dh = Math.hypot(p.x - h.x, p.y - h.y), db = Math.hypot(p.x - b.x, p.y - b.y), hit = Math.min(dh, db) < h.r * 1.15; if (c.once) return hit; if (hit) { const mv = use.l ? Math.hypot(p.x - use.l.x, p.y - use.l.y) : 0; prog = Math.min(1, prog + Math.min(mv, 60) / (c.need || 1500)); c.on && c.on(p, mv, prog); const u = $('sheet').querySelector('.bar u'); if (u) u.style.width = prog * 100 + '%'; if (prog >= 1) { use.l = null; fin(); return false; } } use.l = p; return hit; };
  let lock = false; const fin = () => { if (lock) return; lock = true; const c = steps[si]; ghost(); sfx.sparkle(); const h = bellyS(); fx.add('star', h.x, h.y, 14, { sp: 60 }); const wait = c.done ? c.done() || 0 : 0; setTimeout(() => { lock = false; if (mode === 'idle') return; si++; if (si >= steps.length) { steps = []; end(); } else draw(); }, wait); };
  steps.use = use; draw();
}
function diaperTime() {
  if (s.asleep) return; if (s.months >= 24) return pottyTime(); setMode('care'); setPose('bounce'); baby.stink = s.needs.potty < 60; feel({ eyes: 'open', mouth: 'flat' }, 2); if (s.needs.potty < 40) sfx.fart();
  runSteps('Bez değiştirme', [{ id: 'mendil', name: 'Islak mendil', tip: 'Mendili üzerinde gezdir', on: (p, m) => { if (Math.random() < .25) { sfx.scrub(); fx.add('bubble', p.x, p.y, 1, { sp: 12 }); } tickle(m); }, done: () => { baby.stink = false; } }, { id: 'pudra', name: 'Pudra', tip: 'Pudrayı salla, yumuşacık olsun', need: 1200, on: (p, m) => { if (Math.random() < .35) { sfx.powder(); fx.add('puff', p.x, p.y + 20, 2, { sp: 16 }); } tickle(m); } }, { id: 'bez', name: 'Temiz bez', tip: 'Temiz bezi üstüne bırak', once: 1, to: bellyS }], () => { care('potty', 100, 4); care('clean', 6); feel({ eyes: 'happy', mouth: 'laugh' }, 2.4); say(line('ty')); sfx.giggle(voice()); wished('potty'); setMode('idle'); baby.play('giggle', 1.4); });
}
let tk = 0; function tickle(m) { tk += m; if (tk > 420) { tk = 0; feel({ eyes: 'happy', mouth: 'laugh' }, 1); baby.play('giggle', .9); sfx.giggle(voice()); } }
function pottyTime() {
  setMode('care'); if (s.needs.potty > 88) { say('Çişim yok ki!'); setMode('idle'); return; } const pt = potty(['#f9a9bc', '#8fd3ba'][0]); pt.scale.setScalar(baby.p.tR * 3.1); pt.rotation.y = .55; props.add(pt); setPose('sit'); baby.root.rotation.y = .55; baby.root.position.y = baby.p.tR * 3.1 * .3; baby.root.position.z = .12; feel({ mouth: 'flat', brow: -.7, eyes: 'closed' }, 6);
  sheet(head('Lazımlık zamanı', 'Biraz sabır, konsantre oluyor')); baby.play('strain', 3); setTimeout(() => { if (mode !== 'care') return; sfx.water(); sfx.fart(); setTimeout(() => { if (mode !== 'care') return; sfx.yay(voice()); say(s.months < 36 ? 'Yaptım!' : 'Kendim yaptım, gördün mü?'); feel({ eyes: 'happy', mouth: 'laugh' }, 3); fx.add('confetti', W / 2, H * .45, 30, { sp: 40 }); care('potty', 100, 5); wished('potty');
    setTimeout(() => { if (mode !== 'care') return; baby.root.position.set(0, 0, 0); clearProps(); setPose(basePose()); runSteps('Eller yıkansın', [{ id: 'sabun', name: 'Sabun', tip: 'Sabunu ellerinde gezdir', need: 1000, on: p => { if (Math.random() < .4) { sfx.scrub(); fx.add('bubble', p.x, p.y, 2, { sp: 18 }); } } }], () => { care('clean', 8); setMode('idle'); feel({ eyes: 'happy', mouth: 'grin' }); say('Mis gibi!'); }); }, 1700); }, 700); }, 2700);
}
let foam = [];
function bath() {
  if (s.asleep) return; setMode('bath'); dress('suit'); setPose('tub'); const p = baby.p; baby.root.position.set(0, .93 - .8 * p.tH - p.lr * 1.28, .02); sfx.splash(); foam = [];
  const wm = mat('#ffffff', { roughness: .3 }); for (let i = 0; i < 34; i++) { const b = ball(rnd(.07, .15) * (p.R / .53), wm); if (i < 20) { const a = i * 2.4, y = 1 - i / 20 * .62; headPoint(p, Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y) - .15, 1.1, b.position); baby.hc.add(b); } else { const a = i * 2.4; b.position.set(Math.sin(a) * p.tR * .95, p.tH * rnd(.62, .85), Math.cos(a) * p.tR * .85); baby.hip.add(b); } b.visible = false; b.scale.setScalar(.01); foam.push(b); }
  const setF = k => foam.forEach((b, i) => { const v = clamp(k * foam.length - i); b.visible = v > .02; b.scale.setScalar(Math.max(.01, v)); });
  say(s.months < 12 ? 'Şap şap!' : s.months < 24 ? 'Bıcı bıcı!' : 'Köpük canavarı oldum!');
  runSteps('Banyo keyfi', [{ id: 'sabun', name: 'Sabun', tip: 'Her yerini köpürt', need: 2600, on: (q, m, k) => { setF(k); if (Math.random() < .3) { sfx.bubble(); fx.add('bubble', q.x, q.y, 1, { sp: 20 }); } tickle(m * .7); } }, { id: 'dus', name: 'Duş', tip: 'Köpükleri durula', need: 2200, on: (q, m, k) => { setF(1 - k); if (Math.random() < .5) { sfx.water(); fx.add('drop', q.x, q.y + 20, 3, { sp: 22 }); } if (k > .3 && k < .34) feel({ eyes: 'closed', mouth: 'o' }, 1); } }, { id: 'havlu', name: 'Havlu', tip: 'Havluya sar, üşümesin', once: 1, to: bellyS }], () => { care('clean', 100, 6); care('fun', 8); wished('clean'); setMode('idle'); feel({ eyes: 'happy', mouth: 'laugh' }, 2.5); baby.play('clap', 1.4); say(s.months < 12 ? 'Agu!' : s.months < 24 ? 'Mis!' : 'Mis gibi koktum!'); const h = headS(); fx.add('star', h.x, h.y, 20, { sp: 70 }); });
}
function doctor() {
  setMode('care'); runSteps('Doktorculuk', [{ id: 'derece', name: 'Derece', tip: 'Ateşini ölç', once: 1, done: () => { toast('38,4 derece. Biraz ateşi var.'); feel({ mouth: 'sad', eyes: 'half', brow: 1 }, 2); return 900; } }, { id: 'surup', name: 'Şurup', tip: 'Çilekli şurubunu içir', once: 1, done: () => { sfx.gulp(); feel({ mouth: 'yuck', eyes: 'closed', brow: -.6 }, 1.6); return 1400; } }, { id: 'bezislak', name: 'Serin bez', tip: 'Alnında yavaşça gezdir', need: 1300, on: () => { feel({ eyes: 'closed', mouth: 'smile' }, .6); } }], () => { s.sick = false; s.low = 0; care('food', 5, 8); setMode('idle'); say(s.months < 12 ? 'Agu' : `İyileştim ${s.call}!`); feel({ eyes: 'happy', mouth: 'grin' }, 2.5); const h = headS(); fx.add('heart', h.x, h.y - 20, 14, { sp: 50 }); sfx.win(); });
}
/* -- uyku -- */
let blanket;
function sleep(silent) {
  if (!silent && !s.asleep && s.needs.sleep > 88) { say(s.months < 12 ? 'Ih ıh!' : 'Uykum yok ki!'); feel({ mouth: 'flat', brow: -.6 }); baby.play('no', 1); sfx.no(); return; }
  s.asleep = true; setMode('sleep'); dress('sleep'); mood(); const c = world.crib, k = Math.min(1, 1.52 / baby.H); holder.position.copy(c.position); holder.rotation.y = c.rotation.y; holder.scale.setScalar(k); setPose('lie'); baby.root.rotation.y = Math.PI / 2; baby.root.position.set((-.72 + (baby.p.tH + baby.p.R * 1.75) * k) / k, .63 / k, 0);
  if (!blanket) { const m = texMat('hearts', '#f8bccb', '#fffaf3', '#fffaf3', 3, 2); blanket = lathe([[0, -.02], [.8, -.02], [.82, 0], [.78, .18], [.62, .36], [.35, .47], [0, .5]], m, 48); blanket.add(put(lathe([[.0, .0], [.1, .0]], m), 0, 0, 0)); c.add(blanket); }
  blanket.visible = true; blanket.scale.set(.74, .95, .56); blanket.position.set(.32, .62, 0); world.dimT = 1; if (!silent) { sfx.yawn(voice()); say(s.months < 12 ? 'Zzz' : s.months < 24 ? 'Ii geceler' : `İyi geceler ${s.call}`, 2.4); music('lull'); }
  sheet(`<div class="hd"><div><h2>${esc(s.name)} uyuyor</h2><p id="sub"></p></div><button class="btn sm alt" id="lul">Ninni</button><button class="btn sm" id="wk">Uyandır</button></div>`); let on = !silent; $('lul').onclick = () => { unlock(); on = !on; music(on ? 'lull' : null); toast(on ? 'Ninni çalıyor' : 'Ninni durdu', 1200); }; $('wk').onclick = () => wake(); subSleep(); S.save(s); if (silent) world.dim = 1;
}
function subSleep() { const q = $('sub'); if (q && mode === 'sleep') { const m = Math.ceil((100 - s.needs.sleep) / 40 * 60); q.textContent = s.needs.sleep >= 99 ? 'Uykusunu aldı' : `Enerji %${Math.floor(s.needs.sleep)}, ${m > 59 ? Math.floor(m / 60) + ' sa ' + m % 60 + ' dk' : m + ' dk'} sonra dinlenmiş olur`; } }
function wake() { const e = s.needs.sleep; s.asleep = false; setMode('idle'); if (e < 45) { s.needs.fun = Math.max(0, s.needs.fun - 10); feel({ eyes: 'half', mouth: 'sad', brow: -.8 }, 2.6); say(s.months < 12 ? 'Iıı!' : 'Biraz daha uyusaydım...'); } else { feel({ eyes: 'happy', mouth: 'open' }, 2); baby.play('yawn', 1.6); sfx.yawn(voice()); say(s.months < 12 ? 'Agu!' : `Günaydın ${s.call}!`); coins(e > 90 ? 8 : 3); wished('sleep'); } hud(); S.save(s); }

/* -- oyunlar -- */
const PLAY = [['cee', 'Ce-ee', 0, 'cee'], ['balon', 'Balon patlat', 0, 'balon'], ['hafiza', 'Eşini bul', 0, 'kart'], ['dans', 'Dans', 6, 'muzik'], ['swing', 'Salıncak', 6, 'salincak'], ['yakala', 'Meyve yakala', 12, 'sepet']];
function play() {
  if (s.asleep) return; if (s.needs.sleep < 8) { say(line('sleep')); toast('Oynamak için çok uykulu'); return; } setMode('play'); sheet(head('Ne oynayalım?', 'Oyunlar hem neşe hem yıldız kazandırır') + `<div class="row" id="tray"></div>`);
  for (const [id, n, min, t] of PLAY) { const lock = s.months < min, b = el(`<button class="it ${lock ? 'lock' : ''}"><img alt="" src="${model('t' + t, TOOLS[t])}">${n}${lock ? `<span>${S.ageText(min)}</span>` : ''}</button>`); b.onclick = () => { if (lock) { sfx.no(); return toast(`Biraz büyüsün, ${S.ageText(min).toLocaleLowerCase('tr')} olunca`); } unlock(); sfx.tap(); G[id](); wished('play'); }; $('tray').append(b); } sheetH = $('sheet').offsetHeight;
}
const tired = (f, e) => { care('fun', f); s.needs.sleep = Math.max(0, s.needs.sleep - e); s.needs.food = Math.max(0, s.needs.food - e * .7); };
function result(sc, best, coinsN, again) { const k = 'best_' + best, nw = sc > (s.stats[k] || 0); if (nw) s.stats[k] = sc; coins(coinsN, true); sfx.win(); S.save(s); fx.add('confetti', W / 2, H * .4, 50, { sp: 50 }); modal(`<div class="box"><img class="big" alt="" src="${model('win', () => TOOLS.balon())}"><h2>${sc} puan!</h2><p>${nw ? 'Yeni rekor! ' : `Rekorun ${s.stats[k] || 0}. `}${coinsN} yıldız kazandınız, ${esc(s.name)} çok eğlendi.</p><button class="btn" data-a>Bir daha</button><button class="btn alt" data-x>Eve dön</button></div>`, { a: again, x: () => setMode('idle') }); }
const G = {
  cee() {
    setMode('cee'); sheet(head('Ce-ee!', `${esc(acc(s.name))} güldürmek için dokun`)); let n = 0, hid = false; const R = baby.p.R, ort = boxM(R * 2.1, R * 1.75, .05, texMat('hearts', '#ffe3e8', '#f0728c', '#f0728c', 3, 2.5), 0, -R * .1, R * 1.16, .02); ort.rotation.x = -.06; baby.hc.add(ort); baby.propG = [ort]; baby.play('hide', 60); baby.setFace({ eyes: 'closed' }); hid = true; moodT = 60;
    game = { tap() { if (!hid) return; hid = false; ort.visible = false; baby.act = null; sfx.whoosh(); n++; feel({ eyes: n % 3 ? 'happy' : 'wide', mouth: 'laugh' }, 1.3); say(s.months < 9 ? 'Aaa!' : 'Ce-ee!'); baby.play('giggle', 1.1); sfx.giggle(voice()); const h = headS(); fx.add('heart', h.x, h.y - 30, 6, { sp: 40 }); if (n <= 6) care('fun', 7, n % 3 === 0 ? 3 : 0); else if (n > 9) { toast('Gülmekten yoruldu'); return setMode('idle'); } setTimeout(() => { if (mode === 'cee') { baby.play('hide', 60); baby.setFace({ eyes: 'closed', mouth: 'smile' }); moodT = 60; hid = true; ort.visible = true; } }, 1350); } };
  },
  dans() { setMode('dans'); music('dance'); baby.play('dance', 12); feel({ eyes: 'happy', mouth: 'laugh' }, 12); sheet(head('Dans zamanı', 'Ritme eşlik et, ekrana dokun!')); let n = 0, t = 0; game = { tap(p) { n++; sfx.pop(); fx.add('note', p.x, p.y, 2, { sp: 10 }); fx.add('star', p.x, p.y, 4); }, up(dt) { t += dt; if (Math.random() < dt * 2) { const h = headS(); fx.add('note', h.x, h.y, 1, { sp: 80 }); } if (t > 12) { tired(24, 6); coins(4 + Math.min(8, n >> 2)); setMode('idle'); baby.play('spin', 1.1); say(s.months < 24 ? 'Yaaay!' : 'Bir şarkı daha!'); } } }; },
  swing() {
    setMode('swing'); setPose('sit'); dress(); setPose('sit'); const seat = world.seat; seat.add(baby.root); baby.root.position.set(0, -2.52, .02); let a = .12, v = 0, t = 0, mx = 0, last = 0; baby.c.slz = 1; feel({ eyes: 'happy', mouth: 'grin' }, 60); sheet(head('Salıncak', 'Öne gelirken dokun, daha yükseğe çıksın', '<button class="btn sm alt" data-x>İn</button>'));
    game = { tap() { const good = v > -.15; v += good ? .75 : -.12; sfx.whoosh(); if (good) { feel({ eyes: 'happy', mouth: 'laugh' }, 60); if (t - last > 1.6) { last = t; sfx.giggle(voice()); } } }, up(dt) { t += dt; v += (-a * 5.2 - v * .12) * dt; a = clamp(a + v * dt, -.95, .95); mx = Math.max(mx, Math.abs(a)); seat.rotation.x = -a; baby.c.rz = 0; if (Math.abs(a) > .8 && t - last > 1.4) { last = t; say(s.months < 12 ? 'Aaaa!' : s.months < 24 ? 'Uçuyo!' : 'Uçuyoruuum!'); } if (t > 25) { setMode('idle'); tired(30, 7); coins(6 + Math.round(mx * 8)); say(s.months < 24 ? 'Bi daha!' : 'Yine gidelim mi?'); } }, end() { seat.rotation.x = 0; holder.add(baby.root); } };
  },
  balon() {
    setMode('balon'); setPose(s.months < 12 ? 'sit' : 'stand'); sheet(''); $('game').hidden = false; let t = 0, sp = 0, sc = 0, B = []; const cs = ['#e2384d', '#ffc933', '#5f9fe0', '#f58fae', '#8fd3ba']; const D = 25;
    game = { tap(p) { let h = null, bd = 1e9; for (const b of B) { const c = scr(b.g.children[0]), e = b.g.children[0].getWorldPosition(new T.Vector3()); e.x += b.r; const r = Math.hypot(scr(e).x - c.x) * 1.35, d = Math.hypot(p.x - c.x, p.y - c.y); if (d < r && d < bd) { bd = d; h = b; } } if (!h) return; const c = scr(h.g.children[0]); sfx.pop(); fx.add('confetti', c.x, c.y, 12, { sp: 10 }); sc += h.gold ? 5 : 1; if (h.gold) sfx.sparkle(); $('gs').textContent = sc; dispose(h.g); B = B.filter(q => q !== h); if (sc % 5 === 0) { baby.play('clap', 1); feel({ eyes: 'happy', mouth: 'laugh' }, 1.2); } }, up(dt) { t += dt; sp -= dt; const hw = cur.d * .268 * (W / H); if (sp < 0 && t < D - 1.2) { sp = lerp(.75, .32, t / D); const gold = Math.random() < .1, r = rnd(.2, .29), g = grp(ball(r, mat(gold ? '#ffd45e' : pick(cs), { roughness: gold ? .12 : .22, metalness: gold ? .3 : 0 }), 0, 0, 0, .92, 1.12, .92), put(grp(ball(r * .16, gold ? '#ffd45e' : '#ffffff', 0, -r * 1.12, 0)), 0, 0, 0)); const st = lathe([[.007, 0], [.007, -.6]], mat('#ffffff'), 6); st.position.y = -r * 1.1; g.add(st); g.position.set(rnd(-hw + .3, hw - .3), -.9, rnd(.5, 1.2)); props.add(g); B.push({ g, r, gold, v: rnd(.9, 1.35) * (1 + t / D * .8) * (gold ? 1.35 : 1), o: rnd(6) }); } for (const b of B) { b.g.position.y += b.v * dt; b.g.position.x += Math.sin(t * 2 + b.o) * dt * .22; if (b.g.position.y > 7) { dispose(b.g); b.dead = 1; } } B = B.filter(b => !b.dead); baby.look.y = .6; $('gt').style.width = (1 - t / D) * 100 + '%'; if (t > D) { game = null; tired(26, 5); baby.play('jump', 1.6); feel({ eyes: 'happy', mouth: 'laugh' }, 3); result(sc, 'balon', 4 + Math.min(20, sc >> 1), G.balon); } } }; $('gs').textContent = 0;
  },
  yakala() {
    setMode('yakala'); sheet(''); $('game').hidden = false; $('gs').textContent = 0; toast('Parmağınla sağa sola götür'); let t = 0, sp = .8, sc = 0, combo = 0, tx = 0, B = []; const D = 30, fr = ['elma', 'cilek', 'muz', 'karpuz'], bk = basket(), k = baby.p.R * 1.35; bk.scale.setScalar(k); bk.children[1].visible = false; bk.position.set(0, baby.p.tH * .12, baby.p.tR + k * .36); baby.hip.add(bk); baby.propG = [bk]; baby.hold = true; const by = baby.legH + baby.p.tH * .12 + k * .4;
    game = { move(p) { const hw = cur.d * .268 * (W / H); tx = clamp((p.x / W * 2 - 1) * hw, -hw + .5, hw - .5); }, tap(p) { this.move(p); }, up(dt) { t += dt; sp -= dt; const hw = cur.d * .268 * (W / H); const x = baby.root.position.x, nx = lerp(x, tx, 1 - Math.exp(-dt * 9)); baby.root.position.x = nx; baby.moving = Math.abs(tx - x) > .06 ? 1 : 0; baby.root.rotation.y = clamp((tx - x) * 1.2, -.5, .5); if (sp < 0 && t < D - 1.5) { sp = lerp(1.0, .5, t / D); const gold = Math.random() < .09, fid = pick(fr), f = FOODS.find(q => q.id === fid), g = gold ? model3(() => TOOLS.ay()) : model3(f.make); g.scale.setScalar(gold ? .5 : .55); g.position.set(rnd(-hw + .45, hw - .45), 6.2, .45); props.add(g); B.push({ g, gold, v: rnd(1.7, 2.2) * (1 + t / D * .7) }); } for (const b of B) { b.g.position.y -= b.v * dt; b.g.rotation.y += dt * 2; const y = b.g.position.y; if (y < by + .1 && y > by - .45 && Math.abs(b.g.position.x - nx) < .5) { b.dead = 1; combo++; const q = scr(b.g); sc += b.gold ? 5 : combo > 6 ? 2 : 1; b.gold ? sfx.sparkle() : sfx.pop(); fx.add('star', q.x, q.y, 7, { sp: 10 }); $('gs').textContent = sc; if (combo % 6 === 0) { sfx.yay(voice()); feel({ eyes: 'happy', mouth: 'laugh' }, 1); } } else if (y < .12) { b.dead = 1; combo = 0; const q = scr(b.g); fx.add('puff', q.x, q.y, 3); } if (b.dead) dispose(b.g); } B = B.filter(b => !b.dead); $('gt').style.width = (1 - t / D) * 100 + '%'; if (t > D) { game = null; baby.moving = 0; baby.root.rotation.y = 0; tired(28, 8); feel({ eyes: 'happy', mouth: 'laugh' }, 3); result(sc, 'yakala', 4 + Math.min(24, sc >> 1), G.yakala); } } };
  },
  hafiza() {
    setMode('hafiza'); sheet(''); const all = [...FOODS.filter(f => !['pure', 'biberon'].includes(f.id))].sort(() => Math.random() - .5).slice(0, 8), n = s.months < 12 ? 6 : 8, cs = all.slice(0, n).flatMap(f => [f, f]).sort(() => Math.random() - .5); let op = [], left = n, mv = 0, lock = false;
    modal(`<div class="box" style="padding:18px 14px"><h2>Eşini bul</h2><p id="hm">Aynı iki yiyeceği aç</p><div class="cards">${cs.map((f, i) => `<button data-i="${i}" aria-label="Kart ${i + 1}"><img alt="" src="${model('f' + f.id, f.make)}"></button>`).join('')}</div><button class="btn alt" data-x>Bitir</button></div>`, { x: () => setMode('idle') });
    $('modal').querySelectorAll('.cards button').forEach(b => b.onclick = () => { if (lock || b.classList.contains('o')) return; b.classList.add('o'); sfx.tap(); op.push(b); if (op.length < 2) return; mv++; const [a, c] = op; op = []; if (cs[a.dataset.i] === cs[c.dataset.i]) { setTimeout(() => { a.classList.add('k'); c.classList.add('k'); sfx.coin(); }, 250); if (!--left) setTimeout(() => { closeM(); tired(24, 4); result(Math.max(10, 60 - (mv - n) * 4), 'hafiza', clamp(22 - (mv - n), 6, 22), G.hafiza); baby.play('clap', 1.5); }, 750); } else { lock = true; setTimeout(() => { a.classList.remove('o'); c.classList.remove('o'); lock = false; }, 720); } });
  },
};
const model3 = f => { const g = f(); return grp(g); };

/* -- süsle -- */
let dressTab = 'outfit', keepW = null, trial = null;
const TABS = [['outfit', 'Kıyafet'], ['hair', 'Saç'], ['head', 'Baş'], ['face', 'Yüz'], ['feet', 'Ayakkabı'], ['extra', 'Aksesuar'], ['wall', 'Duvar'], ['rug', 'Halı'], ['toy', 'Oyuncak']];
const isRoom = t => t in ROOM, owned = (t, i) => !i.price || s.owned.includes(t + ':' + i.id);
function dressUp(tab) { if (s.asleep) return; setMode('dress'); setPose(s.months < 9 ? 'sit' : 'stand'); keepW = JSON.stringify([s.wear, s.col, s.decor]); dTab(tab || 'outfit'); }
function endDress() { if (trial) revert(); wished('dress'); }
function revert() { const [t, i] = trial; trial = null; const [w, , d] = JSON.parse(keepW); if (isRoom(t)) { s.decor[t] = d[t]; world.setDecor(s.decor); } else { s.wear[t] = w[t]; dress(); } }
function commit() { keepW = JSON.stringify([s.wear, s.col, s.decor]); S.save(s); }
function dTab(t, sx = 0) {
  if (trial) revert(); dressTab = isRoom(t) ? 'room' : t; const list = isRoom(t) ? ROOM[t] : SLOTS[t], curId = () => isRoom(t) ? s.decor[t] : s.wear[t]; setPose(isRoom(t) ? basePose() : s.months < 9 ? 'sit' : 'stand');
  sheet(`<div class="row tabs">${TABS.map(([k, n]) => `<button data-t="${k}" class="${k === t ? 'sel' : ''}">${n}</button>`).join('')}</div><div class="row" id="tray"></div><div class="foot"><div class="sw" id="sw"></div><button class="btn sm" id="act">Bitti</button></div>`);
  const tb = $('sheet').querySelector('.tabs'); tb.scrollLeft = sx; tb.querySelectorAll('button').forEach(b => { b.onclick = () => { sfx.tap(); const x = tb.scrollLeft; dTab(b.dataset.t, x); }; });
  { const q = tb.querySelector('.sel'); if (q.offsetLeft + q.offsetWidth > tb.scrollLeft + tb.clientWidth - 40 || q.offsetLeft < tb.scrollLeft + 30) tb.scrollLeft = q.offsetLeft - tb.clientWidth / 2 + q.offsetWidth / 2; }
  const tray = $('tray');
  if (!isRoom(t) && t !== 'outfit' && t !== 'hair') { const b = el(`<button class="it" data-id=""><img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cpath d='M12 12l16 16M28 12L12 28' stroke='%23c99a9f' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E">Yok</button>`); b.onclick = () => { sfx.tap(); trial && revert(); s.wear[t] = ''; dress(); commit(); mark(); }; tray.append(b); }
  for (const i of list) {
    const lock = i.min > s.months, b = el(`<button class="it ${lock ? 'lock' : ''}" data-id="${i.id}"><img alt="">${i.name}${lock ? `<span>${S.ageText(i.min)}</span>` : owned(t, i) ? '' : `<span class="pr">★ ${i.price}</span>`}</button>`); lazy(b.firstChild, () => th(t, i)); tray.append(b);
    b.onclick = () => { if (lock) { sfx.no(); return toast(`${i.name}, ${S.ageText(i.min).toLocaleLowerCase('tr')} olunca açılıyor`); } sfx.tap(); if (trial) revert(); if (!owned(t, i)) trial = [t, i]; if (isRoom(t)) { s.decor[t] = i.id; world.setDecor(s.decor); } else { s.wear[t] = i.id; dress(); if (s.months >= 12 && t !== 'hair') baby.play('spin', .9); else baby.play('giggle', .8); feel({ eyes: 'happy', mouth: 'grin' }, 1.3); const h = t === 'outfit' || t === 'feet' ? bellyS() : headS(); fx.add('star', h.x, h.y, 9, { sp: 60 }); } if (!trial) commit(); mark(); };
  }
  function th(t, i) { return isRoom(t) ? (t === 'toy' ? model('r' + i.id, i.make) : swatch(t, i)) : wearThumb(t, i.id, s.col[i.id] || 0, s.look, s.months); }
  function mark() {
    tray.querySelectorAll('.it').forEach(b => b.classList.toggle('sel', b.dataset.id === (curId() || ''))); const it = list.find(i => i.id === curId()), sw = $('sw'), a = $('act'); sw.innerHTML = '';
    if (t === 'hair') HAIRC.forEach((c, k) => dot(c, k === s.look.hair, () => { s.look.hair = k; dress(); commit(); mark(); lazy(tray.querySelector(`[data-id="${curId()}"] img`), () => th(t, it)); })); else if (it && it.pal) it.pal.forEach((p, k) => dot(p.a, k === (s.col[it.id] || 0), () => { s.col[it.id] = k; dress(); if (!trial) commit(); mark(); lazy(tray.querySelector(`[data-id="${it.id}"] img`), () => th(t, it)); }, p.n));
    if (trial) { a.innerHTML = `${trial[1].price} yıldıza al`; a.onclick = buy; a.removeAttribute('data-x'); } else { a.textContent = 'Bitti'; a.onclick = () => { sfx.tap(); endDress(); setMode('idle'); baby.play(s.months >= 12 ? 'jump' : 'clap', 1.3); feel({ eyes: 'happy', mouth: 'laugh' }, 1.8); if (s.months > 24) say('Çok güzel oldum!'); }; }
  }
  function dot(c, on, f, n = '') { const b = el(`<button class="${on ? 'sel' : ''}" aria-label="Renk ${esc(n)}"><i style="background:${c}"></i></button>`); b.onclick = () => { sfx.tap(); f(); }; $('sw').append(b); }
  function buy() { const [tt, i] = trial; if (s.coins < i.price) { sfx.no(); return toast(`${i.price - s.coins} yıldız daha lazım. Oyunlardan kazanabilirsin.`); } coins(-i.price); s.owned.push(tt + ':' + i.id); trial = null; commit(); care('fun', 10); sfx.win(); fx.add('confetti', W / 2, H * .4, 40, { sp: 40 }); const p = tray.querySelector(`[data-id="${i.id}"] .pr`); p && p.remove(); mark(); if (s.months > 24) say('Yaşasın, yeni!'); }
  mark(); const sel = tray.querySelector('.sel'); if (sel) tray.scrollLeft = Math.max(0, sel.offsetLeft - W / 2 + 44); sheetH = $('sheet').offsetHeight;
}
const swc = new Map(); function swatch(t, i) { if (!swc.has(i.id + t)) { const c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d'); if (t === 'wall') { const m = texMat(i.c[2], i.c[0], i.c[1], i.c[1], 1, 1); g.drawImage(m.map.image, 0, 0, 120, 120); } else i.c.forEach((q, k) => { g.fillStyle = q; g.beginPath(); g.arc(60, 60, 56 - k * (44 / i.c.length), 0, 7); g.fill(); }); swc.set(i.id + t, c.toDataURL()); } return swc.get(i.id + t); }

/* -- fotoğraf, günlük, ayarlar -- */
function keep(url, t) { s.photos.push({ u: url, t, m: +s.months.toFixed(2), d: Date.now() }); while (s.photos.length > 36) s.photos.splice(1, 1); S.save(s); }
// Bebeği ekran boyutundan bağımsız, kendi karesinde çizer
function portrait(w, h, zoom = 1.36, dy = 0) {
  const HH = poseH(), V = Math.max(HH * zoom, zoom < 1 ? 0 : 2.2), d = V / .536, x = baby.root.position.x, z = baby.root.position.z, y = HH * .53 + lift() + dy; gl.setPixelRatio(1); gl.setSize(w, h, false); cam.clearViewOffset(); cam.aspect = w / h; cam.position.set(x, y + d * .1, z + d); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); gl.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(gl.domElement, 0, 0); size(); moveCam(0); gl.render(scene, cam); return c;
}
function snap(cap) {
  if (baby.dirty) baby.drawFace(); const c = document.createElement('canvas'); c.width = 900; c.height = 1080; const g = c.getContext('2d'); g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 900, 1080); g.drawImage(portrait(810, 810), 45, 45);
  g.fillStyle = '#5b1c34'; g.textAlign = 'center'; g.font = '700 62px "Baloo 2",sans-serif'; g.fillText(cap, 450, 950, 800); g.fillStyle = '#97606f'; g.font = '600 38px "Baloo 2",sans-serif'; g.fillText(new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), 450, 1012); const m = document.createElement('canvas'); m.width = 300; m.height = 360; m.getContext('2d').drawImage(c, 0, 0, 300, 360); return { url: c.toDataURL('image/jpeg', .9), small: m.toDataURL('image/jpeg', .78) };
}
const PO = [['wave', { eyes: 'happy', mouth: 'grin' }], ['dance', { mouth: 'laugh', eyes: 'happy' }], ['clap', { eyes: 'happy', mouth: 'laugh' }], ['jump', { eyes: 'open', mouth: 'laugh' }], ['reach', { eyes: 'star', mouth: 'open' }], ['yes', { eyes: 'wide', mouth: 'o' }]]; let po = 0;
function photo() { if (s.asleep || busy) return; setMode('photo'); const pose = () => { const [a, f] = PO[po++ % PO.length]; baby.play(a, 30); if (a === 'jump' || a === 'clap' || a === 'yes') baby.act.dur = 4; feel(f, 30); }; pose(); sheet(head('Gülümse!', 'Pozu beğenince çek') + '<div class="foot"><button class="btn alt" id="ps" style="flex:1">Başka poz</button><button class="btn" id="sh" style="flex:1">Çek</button></div>'); $('ps').onclick = () => { sfx.tap(); pose(); };
  $('sh').onclick = () => { unlock(); sfx.shutter(); const im = snap(`${s.name}, ${S.ageText(s.months).toLocaleLowerCase('tr')}`); const f = $('flash'); f.style.background = '#fff'; f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; })); keep(im.small, 'Fotoğraf'); const td = new Date().toDateString(); if (s.stats.pd !== td) { s.stats.pd = td; coins(6, true); } wished('photo'); showPic(im.url, () => setMode('idle')); }; }
function showPic(url, x) { const bin = atob(url.split(',')[1]), a = Uint8Array.from(bin, c => c.charCodeAt(0)), file = new File([a], 'minnos.jpg', { type: 'image/jpeg' }), can = !!(navigator.canShare && navigator.canShare({ files: [file] })); modal(`<div class="box" style="background:none;padding:6px"><img class="pola" alt="${esc(gen(s.name))} fotoğrafı" src="${url}"><button class="btn" data-s>${can ? 'Paylaş veya kaydet' : 'İndir'}</button><button class="btn alt" data-x>Albüme koy</button></div>`, { x, s: async () => { if (can) { try { await navigator.share({ files: [file] }); } catch (e) { } } else { const l = document.createElement('a'); l.href = url; l.download = 'minnos.jpg'; l.click(); } return false; } }); }
const soon = m => { const h = (m - s.months) / S.speed(s.months); return h < 1.5 ? 'Çok az kaldı' : h < 30 ? `Yaklaşık ${Math.round(h)} saat sonra` : `Yaklaşık ${Math.round(h / 24)} gün sonra`; };
function album() {
  const days = Math.max(1, Math.ceil((Date.now() - s.born) / 864e5)), n = s.needs, ph = [...s.photos].reverse(), NN = [['Tokluk', 'food'], ['Uyku', 'sleep'], ['Temizlik', 'clean'], ['Neşe', 'fun'], ['Rahatlık', 'potty']];
  const ms = S.MILES.map(m => { const x = s.miles.find(q => q.m === m[0]); return x ? `<li><span>${new Date(x.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span><div><b>${m[1]}</b>${esc(m[0] === 10 ? `"${s.call}!" dedi.` : m[2])}</div></li>` : ''; }).reverse().join(''), nx = S.MILES.find(m => m[0] > s.months);
  modal(`<div class="box full"><div class="top"><h2>${esc(gen(s.name))} günlüğü</h2><button class="btn sm alt" data-x>Kapat</button></div><p>${days}. gününüz birlikte. ${esc(s.name)} şimdi ${S.ageText(s.months).toLocaleLowerCase('tr')}, ${S.STAGE(s.months).toLocaleLowerCase('tr')}.</p>${NN.map(([a, k]) => `<div class="need">${a}<i><u style="width:${n[k]}%;background:${n[k] < 25 ? 'var(--rose)' : n[k] < 50 ? '#ffb62e' : 'var(--mint)'}"></u></i></div>`).join('')}<div class="need">Sevgi<i><u style="width:${s.love}%;background:#f0728c"></u></i></div><h3>Albüm</h3>${ph.length ? `<div class="pics">${ph.map((p, i) => `<button data-p="${i}"><img alt="${esc(p.t)}" src="${p.u}"></button>`).join('')}</div>` : '<p>Henüz fotoğraf yok. Üstteki kamerayla ilk pozunu çek.</p>'}<h3>İlkler</h3><ul class="mile">${nx ? `<li class="no"><span>Sırada</span><div><b>${nx[1]}</b>${soon(nx[0])}</div></li>` : ''}${ms}</ul></div>`);
  $('modal').querySelectorAll('[data-p]').forEach(b => b.onclick = () => showPic(ph[b.dataset.p].u, album));
}
function settings() {
  const app = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  modal(`<div class="box"><h2>Ayarlar</h2><div class="set" style="margin-top:14px"><button class="btn alt" data-q>${s.sound ? 'Sesi kapat' : 'Sesi aç'}</button>${app ? '' : '<button class="btn alt" data-h>Ana ekrana ekle</button>'}<button class="btn alt" data-b>Yedek al veya geri yükle</button><button class="btn alt" data-r>Baştan başla</button><button class="btn" data-x>Tamam</button></div></div>`, { q: () => { s.sound = !s.sound; setSound(s.sound); S.save(s); settings(); return false; }, h: () => { homeHelp(); return false; }, b: () => { backup(); return false; }, r: () => { modal(`<div class="box"><h2>Emin misin?</h2><p>${esc(s.name)}, albümü ve tüm eşyaları silinir. Bu geri alınamaz.</p><button class="btn" data-x>Vazgeç</button><button class="btn alt" data-z>Evet, sil ve baştan başla</button></div>`, { z: () => { S.wipe(); s = null; dead = true; location.hash = ''; location.reload(); } }); return false; } });
}
function homeHelp() {
  // Ana ekran uygulamasının deposu Safari'den ayrıdır: kayıt adresle birlikte taşınır
  S.save(s); try { history.replaceState(null, '', '#k=' + S.pack(s)); } catch (e) { }
  modal(`<div class="box"><img class="big" style="border-radius:32px;width:104px;height:104px;margin-bottom:12px" src="assets/icon-180.png" alt=""><h2>Ana ekrana ekle</h2><p>${esc(s.name)} bir uygulama gibi tam ekran açılır.</p><ol class="steps"><li>Safari'de Paylaş düğmesine dokun.</li><li>"Ana Ekrana Ekle" seçeneğini bul.</li><li>"Ekle"ye dokun ve artık hep o simgeden gir.</li></ol><p>${esc(gen(s.name))} şu anki hali simgeyle birlikte taşınır. Fotoğraf albümü burada kalır.</p><button class="btn" data-x>Anladım</button></div>`);
}
function backup() { const c = S.pack(s); modal(`<div class="box"><h2>Yedek kodu</h2><p>Bu kodu Notlar'a kaydet. Telefon değişirse buraya yapıştırıp kaldığın yerden devam edersin. Fotoğraflar kodda yer almaz.</p><textarea id="bk" spellcheck="false" aria-label="Yedek kodu">${c}</textarea><button class="btn" data-c>Kodu kopyala</button><button class="btn alt" data-l>Bu koddan geri yükle</button><button class="btn alt" data-x>Kapat</button></div>`, { c: async () => { try { await navigator.clipboard.writeText(c); toast('Kopyalandı'); } catch (e) { $('bk').select(); } return false; }, l: () => { const n = S.unpack($('bk').value); if (!n) { sfx.no(); toast('Bu kod okunamadı'); return false; } n.photos = s.photos; s = n; S.catchUp(s); S.save(s); world.setDecor(s.decor); dress(); setMode('idle'); hud(); toast('Geri yüklendi'); if (s.asleep) sleep(true); } }); }
let acts = {};
function modal(h, a = {}) { const m = $('modal'); m.innerHTML = h; m.classList.add('on'); m.scrollTop = 0; acts = a; }
function closeM() { $('modal').classList.remove('on'); $('modal').innerHTML = ''; }
$('modal').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = ['x', 'a', 's', 'q', 'h', 'b', 'r', 'z', 'c', 'l'].find(q => q in b.dataset && !('i' in b.dataset)); if (!k) return; unlock(); sfx.tap(); const f = acts[k], keepOpen = 'sqhbrcl'.includes(k); if (!keepOpen) closeM(); f && f(); if (k === 'l' && s) { if (!$('toast').textContent.includes('okunamadı') || !$('toast').classList.contains('on')) closeM(); } });

/* -- istekler -- */
const NEED = { food: ['biberon', () => FOODS[0].make()], sleep: ['ay', TOOLS.ay], clean: ['sabun', TOOLS.sabun], fun: ['top', TOOLS.top], potty: ['bez', TOOLS.bez] };
let wishDo = null, wishT0 = 0;
function wishing(dt) {
  if (mode !== 'idle' || s.asleep || busy) { $('wish').classList.remove('on'); return; } wishT -= dt; if (wishT > 0) return; wishT = rnd(11, 20); const n = s.needs, low = Object.keys(n).filter(k => n[k] < 48).sort((a, b) => n[a] - n[b])[0], img = $('wish').firstChild;
  if (s.sick) { img.src = model('tderece', TOOLS.derece); wishDo = doctor; $('wish').classList.add('on'); say(s.months < 12 ? 'Iıı...' : 'Kendimi iyi hissetmiyorum'); return; }
  if (low) { const k = low, key = k === 'potty' && s.months >= 24 ? ['lazimlik', TOOLS.lazimlik] : k === 'food' && s.months >= 12 ? ['f' + s.fav, FOODS.find(f => f.id === s.fav).make] : NEED[k]; img.src = model(key[0].startsWith('f') && key[0] !== 'f' && FOODS.some(f => 'f' + f.id === key[0]) ? key[0] : 't' + key[0], key[1]); wishDo = { food: feed, sleep, clean: bath, fun: play, potty: diaperTime }[k]; $('wish').classList.add('on'); if (n[k] < 32) { say(line(k)); if (n[k] < 14) sfx.cry(voice()); } return; }
  if (!s.wish || Date.now() - s.wish.t > 6e5) { if (Math.random() < .6) { const fs = FOODS.filter(f => f.min <= s.months && f.id !== s.yuck), r = pick(['food', 'dress', 'photo', 'play']); s.wish = { k: r === 'food' ? 'food:' + pick(fs).id : r, t: Date.now() }; } }
  if (s.wish && !s.wish.ok) { const k = s.wish.k, f = k.startsWith('food:') && FOODS.find(q => q.id === k.slice(5)); img.src = f ? model('f' + f.id, f.make) : k === 'dress' ? model('telbise', TOOLS.elbise) : k === 'play' ? model('tbalon', TOOLS.balon) : model('kam', () => camera3()); wishDo = f ? feed : k === 'dress' ? () => dressUp() : k === 'play' ? play : photo; $('wish').classList.add('on'); }
  else { $('wish').classList.remove('on'); if (Math.random() < .75) { say(line('hi')); baby.play(pick(['wave', 'clap', 'yes', s.months >= 24 ? 'dance' : 'giggle']), 1.4); } }
}
function camera3() { return grp(ball(.4, '#7fb7ea', 0, 0, 0, 1.25, .85, .5), ball(.22, '#fffaf3', 0, 0, .16, 1, 1, .5), ball(.15, '#5b1c34', 0, 0, .24, 1, 1, .4), ball(.08, '#e2384d', .3, .33, 0)); }
function wished(k) { if (s.wish && !s.wish.ok && s.wish.k === k) { s.wish.ok = 1; s.wish.t = Date.now() - 48e4; setTimeout(() => { toast('Dileği gerçek oldu! +10 yıldız'); coins(10); }, 900); } wishT = Math.max(wishT, 5); $('wish').classList.remove('on'); }
$('wish').onclick = () => { unlock(); sfx.tap(); $('wish').classList.remove('on'); wishDo && wishDo(); };

/* -- dokunma -- */
let pt = null, stroke = 0;
const cvs = $('gl');
cvs.addEventListener('pointerdown', e => { unlock(); pt = { x: e.clientX, y: e.clientY, m: 0 }; if (game) game.tap && game.tap(pt); });
addEventListener('pointermove', e => { const x = e.clientX, y = e.clientY; if (baby.p && mode !== 'sleep') { const h = headS(); baby.look.x = clamp((x - h.x) / (W * .4), -1, 1); baby.look.y = clamp((h.y - y) / (H * .4), -1, 1); lookT = 2.5; } if (!pt) return; const d = Math.hypot(x - pt.x, y - pt.y), dx = x - pt.x; pt.m += d; pt.x = x; pt.y = y; if (game) { game.move && game.move(pt); return; }
  if (mode === 'dress' || mode === 'photo') { baby.root.rotation.y += dx * .012; return; } if (steps.use && mode !== 'idle' && steps[si] && !steps[si].once) { ghost(model('t' + steps[si].id, TOOLS[steps[si].id]), x, y); steps.use({ x, y: y - 14 }); return; }
  if (mode === 'idle' || mode === 'feed') { const h = headS(); if (Math.hypot(x - h.x, y - h.y) < h.r * 1.2) { stroke += d; if (stroke > 260) { stroke = 0; fx.add('heart', x, y - 20, 4, { sp: 16 }); feel({ eyes: 'happy', mouth: 'grin' }, 1.4); s.love = Math.min(100, s.love + .4); care('fun', 1); sfx.sparkle(); if (Math.random() < .25) { say(line('love')); } } } } });
let lookT = 0;
addEventListener('pointerup', () => { if (pt && pt.m < 12 && (mode === 'idle' || mode === 'feed' || mode === 'dress') && !s.asleep) poke(pt); if (pt && mode !== 'feed') ghost(); pt = null; }); addEventListener('pointercancel', () => { pt = null; });
function poke(p) {
  const h = headS(), b = bellyS(), m = mouthS(), dh = Math.hypot(p.x - h.x, p.y - h.y), db = Math.hypot(p.x - b.x, p.y - b.y); if (Math.hypot(p.x - m.x, p.y - (m.y - h.r * .2)) < h.r * .26) { say(s.months < 12 ? 'Bip!' : 'Burnum!'); feel({ eyes: 'closed', mouth: 'o' }, .9); sfx.pop(); return; }
  if (dh < h.r) { feel({ eyes: 'happy', mouth: 'grin' }, 1.3); fx.add('heart', p.x, p.y - 10, 5, { sp: 14 }); sfx.coo(voice()); if (Math.random() < .4) say(line('hi')); s.love = Math.min(100, s.love + .2); return; }
  if (db < h.r) { feel({ eyes: 'happy', mouth: 'laugh' }, 1.4); baby.play('giggle', 1.2); sfx.giggle(voice()); fx.add('heart', p.x, p.y, 3, { sp: 20 }); if (s.needs.fun < 60) care('fun', 2); return; }
  if (mode !== 'idle') return; if (world.toyG) { const t = scr(world.toyG, .5); if (Math.hypot(p.x - t.x, p.y - t.y) < h.r) { world.toyG.userData.j = 1; sfx.pop(); fx.add('star', t.x, t.y, 6, { sp: 20 }); } }
}
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

/* -- gezinme -- */
let wander = null, wanT = 5;
function roam(dt) {
  if (mode !== 'idle' || s.asleep || s.months < 9 || busy) return; const r = baby.root, crawl = s.months < 12, lim = clamp((W / H) * 1.1, .22, 1.2);
  if (!wander) { wanT -= dt; r.rotation.y = lerp(r.rotation.y, 0, 1 - Math.exp(-dt * 5)); if (wanT < 0 && !baby.act && !$('wish').classList.contains('on') && sayT <= 0) { const x = rnd(-lim, lim), z = rnd(-.45, .55); if (Math.hypot(x - r.position.x, z - r.position.z) > .3) { wander = { x, z }; if (crawl) setPose('crawl'); } wanT = rnd(4, 9); } return; }
  const dx = wander.x - r.position.x, dz = wander.z - r.position.z, d = Math.hypot(dx, dz), v = crawl ? .42 : s.months < 24 ? .5 : .8; if (d < .06) { wander = null; baby.moving = 0; setPose(basePose()); return; } baby.moving = 1; let a = Math.atan2(dx, dz); r.rotation.y += Math.atan2(Math.sin(a - r.rotation.y), Math.cos(a - r.rotation.y)) * (1 - Math.exp(-dt * 7)); r.position.x += dx / d * v * dt; r.position.z += dz / d * v * dt;
}

/* -- döngü -- */
let last = 0, dead = false, slow = 16, acc_ = 0;
function frame(t) {
  requestAnimationFrame(frame); const raw = t - last, dt = Math.min(.05, raw / 1000 || .016); last = t; if (raw < 200) { slow = lerp(slow, raw, .02); if (slow > 27 && dpr > 1.2 && t > 6000) { dpr -= .3; slow = 16; size(); } } if (!baby.p || document.hidden) return; tick(dt); }
function tick(dt) {
  if (s && mode !== 'intro' && !dead) { acc_ += dt; if (acc_ > 1) { const now = Date.now(); if (now - s.last > 9e4) { back(); } else { const d = new Date(); S.step(s, acc_ / 3600, d.getHours(), false); s.last = now; } acc_ = 0; hud(); subSleep(); if (moodT <= 0) mood(); if (s.asleep && s.needs.sleep >= 100 && !S.isNight(new Date().getHours()) && mode === 'sleep') wake(); if (mode === 'idle' && !busy && !$('modal').classList.contains('on')) milestones(); } saveT += dt; if (saveT > 12) { saveT = 0; S.save(s); } }
  if (moodT > 0) { moodT -= dt; if (moodT <= 0 && s) mood(); } if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').classList.remove('on'); } if (lookT > 0) { lookT -= dt; } else { baby.look.x = Math.sin(baby.t * .31) * .35; baby.look.y = Math.sin(baby.t * .23) * .15; }
  if (s && mode !== 'intro') { roam(dt); wishing(dt); } if (game && game.up) game.up(dt);
  baby.update(dt); baby.rig.position.y += lift() * (baby.p.R / .5); if (mode === 'sleep') baby.head.rotation.y = -.98;
  if (baby.wings) baby.wings.forEach(([g, q]) => g.rotation.y = q * (.3 + Math.sin(baby.t * 5) * .22)); if (mode === 'sleep' && Math.random() < dt * .7) { const h = headS(); fx.add('zzz', h.x + h.r * .4, h.y - h.r * .7, 1); if (Math.random() < .5) fx.add('star', rnd(W), rnd(H * .5), 1); } if (mode === 'sleep' && blanket) blanket.scale.y = .95 + Math.sin(baby.t * 1.6) * .018;
  if ((baby.stink || (s && s.needs.potty < 26)) && s.months < 24 && ['idle', 'care', 'feed'].includes(mode) && Math.random() < dt * 1.6) { const b = bellyS(); fx.add('stink', b.x, b.y, 1, { sp: 46 }); }
  const tj = world.toyG; if (tj && tj.userData.j > 0) { tj.userData.j -= dt * 1.6; tj.position.y = Math.max(0, Math.sin(tj.userData.j * Math.PI * 2)) * .22; tj.rotation.y = .42 + tj.userData.j * 6.28; }
  world.update(dt); moveCam(dt); if ($('say').classList.contains('on') || $('wish').classList.contains('on')) { const h = headS(), b = $('say'), w = b.offsetWidth, y = Math.max(h.y - h.r * 1.5 - b.offsetHeight, 96); b.style.transform = `translate(${clamp(h.x - w / 2, 10, W - w - 10)}px,${y}px)`; $('wish').style.transform = `translate(${clamp(h.x + h.r * .85, 10, W - 78)}px,${Math.max(h.y - h.r * 1.6 - 20, 104)}px)`; if (b.classList.contains('on') && y > h.y - h.r * 1.6 - 90) $('wish').style.opacity = ''; }
  fx.update(dt); gl.render(scene, cam);
}
function back() { const r = S.catchUp(s); if (s.asleep !== (mode === 'sleep')) { if (s.asleep) sleep(true); else setMode('idle'); } hud(); greet(r); }
document.addEventListener('visibilitychange', () => { if (!s || dead || mode === 'intro') return; if (document.hidden) S.save(s); else if ( Date.now() - s.last > 9e4) { acc_ = 0; back(); } }); addEventListener('pagehide', () => { if (s && !dead && mode !== 'intro') S.save(s); });
function greet(r) {
  const d = new Date().toDateString(), y = new Date(Date.now() - 864e5).toDateString(); let gift = 0; if (s.day !== d) { s.streak = s.day === y ? s.streak + 1 : 1; s.day = d; gift = 25 + Math.min(5, s.streak) * 5; coins(gift, true); } S.save(s); hud(); if (mode === 'photo' || game) return; const m = Math.floor(s.months) - Math.floor(r.from);
  if (r.granny) modal(`<div class="box"><img class="big" alt="" src="${model('teddy', () => teddy('#c79a74', '#f6e0c8', '#e2384d'))}"><h2>${esc(gen(s.name))} seni çok özledi!</h2><p>Sen yokken ona anneannesi baktı. Yemeğini yedi, uykusunu uyudu ama gözü hep kapıdaydı.${gift ? ` Hoş geldin hediyen ${gift} yıldız.` : ''}</p><button class="btn" data-x>Sarıl ona</button></div>`, { x: () => { if (!s.asleep) { feel({ eyes: 'happy', mouth: 'laugh' }, 3); baby.play('reach', 1.6); say(s.months < 12 ? 'Aaaa!' : `${s.call}! Geldin!`); const h = headS(); fx.add('heart', h.x, h.y, 24, { sp: 90 }); } } });
  else if (gift) modal(`<div class="box"><img class="big" alt="" src="${model('gift', gift3)}"><h2>${new Date().getHours() < 12 ? 'Günaydın' : new Date().getHours() < 18 ? 'İyi günler' : 'İyi akşamlar'} ${esc(s.call)}!</h2><p>Bugünün hediyesi ${gift} yıldız.${s.streak > 1 ? ` ${s.streak} gündür hiç ara vermedin.` : ''}${m > 0 ? ` ${esc(s.name)} sen yokken ${m} ay büyüdü.` : ''}</p><button class="btn" data-x>Teşekkürler</button></div>`);
  else if (r.hours > .5 && !s.asleep) { feel({ eyes: 'happy', mouth: 'laugh' }, 2); baby.play('wave', 1.6); say(s.months < 12 ? 'Aaa!' : `${s.call} geldi!`); }
}
const gift3 = () => grp(ball(.01, '#fff'), put(grp(boxy('#e2384d', .9, .7, .9)), 0, .35, 0), put(grp(boxy('#f0728c', 1, .2, 1)), 0, .78, 0), put(grp(boxy('#ffc933', .18, .92, 1.02)), 0, .45, 0), put(bow3(), 0, 1.02, 0));
import { box as boxM } from './kit.js'; import { bow } from './items.js'; const boxy = (c, w, h, d) => boxM(w, h, d, c, 0, 0, 0, .05), bow3 = () => bow('#ffc933', .5);

/* -- başlangıç -- */
const DOCK = [['food', 'Besle', () => model('fbiberon', FOODS[0].make), feed], ['potty', 'Bez', () => s && s.months >= 24 ? model('tlazimlik', TOOLS.lazimlik) : model('tbez', TOOLS.bez), diaperTime], ['clean', 'Yıka', () => model('sduck', () => TOOLS_duck()), bath], ['sleep', 'Uyut', () => model('tay', TOOLS.ay), () => sleep()], ['fun', 'Oyna', () => model('ttop', TOOLS.top), play], ['love', 'Süsle', () => model('telbise', TOOLS.elbise), () => dressUp()]];
import { duck } from './items.js'; const TOOLS_duck = () => put(duck(), 0, 0, 0, 0, -.5, 0);
function dock() { $('dock').innerHTML = ''; for (const [k, n, im, f] of DOCK) { const nm = k === 'potty' && s.months >= 24 ? 'Tuvalet' : n, b = el(`<button data-k="${k}"><span class="ring"><img alt="" src="${im()}"></span>${nm}</button>`); b.onclick = () => { unlock(); if (busy || mode !== 'idle') return; sfx.tap(); if (s.sick && k !== 'food' && k !== 'potty' && k !== 'clean') { toast(`${s.name} hasta, önce onu iyileştir`); return doctor(); } f(); }; $('dock').append(b); } }
$('card').onclick = () => { if (busy || mode !== 'idle' && mode !== 'sleep') return; unlock(); sfx.tap(); album(); }; $('bcam').onclick = () => { unlock(); sfx.tap(); if (mode === 'sleep') return toast('Şşş, uyuyor'); photo(); }; $('bset').onclick = () => { unlock(); sfx.tap(); settings(); };
function start(isNew) {
  $('hud').hidden = $('dock').hidden = false; dock(); world.setDecor(s.decor); setSound(s.sound); if (isNew) { setMode('idle'); greetNew(); } else { const r = S.catchUp(s); dress(); if (s.asleep) sleep(true); else setMode('idle'); moveCam(0, true); hud(); greet(r); } setInterval(() => { const l = s && $('dock').children[1]; if (l && s.months >= 24 && l.lastChild.textContent === 'Bez') { dock(); hud(); } }, 4000);
}
function greetNew() { s.last = s.born = Date.now(); s.day = new Date().toDateString(); s.streak = 1; S.save(s); hud(); sfx.grow(); fx.add('confetti', W / 2, H * .5, 80, { sp: 60 }); feel({ eyes: 'happy', mouth: 'laugh' }, 3); say('Agu!'); setTimeout(() => toast('Halka boşaldıkça o ihtiyacı artıyor. Balonundaki isteğe dokun.', 5200), 2300); wishT = 3; try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { } }
function intro() {
  s = S.fresh(); world.setDecor(s.decor); dress(); setPose('bounce'); mode = 'intro'; const sh = (h) => sheet(h); feel({ eyes: 'open', mouth: 'smile' }, 1e6);
  const one = () => { sh(`<div class="hd"><div><h2 style="font-size:30px">Bir kızın oldu!</h2><p style="font-size:16px;margin-top:4px">Daha çok minik. Besleyecek, uyutacak, süsleyecek, gözünün önünde büyüteceksin.</p></div></div><div class="foot"><button class="btn" id="go" style="flex:1">Onunla tanış</button></div>`); $('go').onclick = () => { unlock(); sfx.giggle(); baby.play('giggle', 1.3); feel({ eyes: 'happy', mouth: 'laugh' }, 1.5); setTimeout(() => moodT = 1e6, 1700); two(); }; };
  const two = () => { sh(`<div class="hd"><div><h2>Neye benziyor?</h2><p>Saçını sonra da değiştirebilirsin</p></div><button class="btn sm" id="go">Devam</button></div>${[['Ten', SKIN, 'skin'], ['Saç', HAIRC, 'hair'], ['Göz', EYEC, 'eye']].map(([n, a, k]) => `<div class="foot" style="min-height:48px"><b style="width:38px">${n}</b><div class="sw">${a.map((c, i) => `<button data-k="${k}" data-v="${i}" aria-label="${n} ${i + 1}" class="${s.look[k] === i ? 'sel' : ''}"><i style="background:${c}"></i></button>`).join('')}</div></div>`).join('')}`); $('sheet').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sfx.tap(); s.look[b.dataset.k] = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(q => q.classList.toggle('sel', q === b)); dress(); }); $('go').onclick = () => { sfx.tap(); three(); }; };
  const three = () => { sh(`<div class="hd"><div><h2>Adını sen koy</h2></div></div><div style="padding:2px 18px 6px"><label>Bebeğin adı<input id="bn" maxlength="14" autocomplete="off" autocapitalize="words" placeholder="Defne"></label><label>Sana ne desin?<input id="cl" maxlength="14" autocomplete="off" autocapitalize="words" value="Anne"></label></div><div class="foot"><button class="btn" id="go" style="flex:1">Eve hoş geldin!</button></div>`); $('go').onclick = () => { unlock(); s.name = $('bn').value.trim() || 'Defne'; s.call = $('cl').value.trim() || 'Anne'; document.activeElement && document.activeElement.blur(); scrollTo(0, 0); moodT = 0; start(true); }; };
  one();
}
size(); world.show('oda');
if (location.hash.startsWith('#k=')) { const n = S.unpack(location.hash.slice(3)); if (n && !s) { s = n; S.save(s); } if (navigator.standalone || s) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
const boot = () => { if (s) start(false); else intro(); moveCam(0, true); tick(.016); requestAnimationFrame(frame); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 700); };
(document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]) : Promise.resolve()).then(boot);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.dev = { get s() { return s; }, set s(v) { s = v; }, baby, world, cam, S, G, feed, bath, portrait, snap, fx, sleep, play, dressUp, dTab, photo, album, setMode, dress, hud, tick, wake, doctor, diaperTime, eat, FOODS, get mode() { return mode; }, get steps() { return steps; }, milestones, scr, mouthS, bellyS, headS, get game() { return game; } };
