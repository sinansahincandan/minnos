// Bebek: yaşa göre oranlar, yüz ifadeleri, saç, duruşlar
import { T, mat, mesh, ball, lathe, taper, grp, ring, put, lerp, clamp, smooth, dispose, rnd, bake } from './kit.js';
import { HAIR, wearOn } from './items.js';

export const SKIN = ['#ffd2bb', '#f7bf9d', '#e3a47c', '#c98a60', '#96603f', '#6b432e'];
export const HAIRC = ['#3a2723', '#6b4030', '#9c6238', '#d99a4e', '#f3cf82', '#c9532f', '#f29bb7', '#a88be0'];
export const EYEC = ['#6b3f26', '#3f7fc4', '#4b9a6a', '#8a6fc0', '#5d6b78', '#b9762c'];

const KEYS = [ // ay, kafa, gövde, gövdeR, bacak, kol, uzuvR, yanak
  [0, .50, .44, .275, .30, .36, .108, 1],
  [6, .53, .50, .305, .36, .41, .118, 1.15],
  [12, .54, .54, .300, .44, .44, .112, 1],
  [36, .54, .66, .285, .64, .55, .102, .65],
  [84, .52, .82, .270, .98, .74, .092, .3]];
export function params(m) {
  let i = 0; while (i < KEYS.length - 2 && m > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((m - a[0]) / (b[0] - a[0])), v = a.map((x, k) => lerp(x, b[k], t));
  return { m, R: v[1], tH: v[2], tR: v[3], leg: v[4], arm: v[5], lr: v[6], ch: v[7] };
}
// Kafanın yüzeyi: yanaklı, hafif basık küre
export function headPoint(p, dx, dy, dz, k = 1, out = new T.Vector3()) {
  const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
  const cheek = Math.exp(-(((dy + .36) / .3) ** 2)) * .06 * p.ch;
  const chin = smooth(-.55, -1, dy) * .1;
  return out.set(dx * p.R * (.985 + cheek - chin) * k, dy * p.R * 1.0 * k, dz * p.R * (1.0 + cheek * .5 - (dz > 0 ? .03 : 0)) * k);
}
export function headGeo(p, w, h, f) { // f(dx,dy,dz)->yarıçap çarpanı
  const g = new T.SphereGeometry(1, w, h), a = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); headPoint(p, x, y, z, f ? f(x, y, z) : 1, v); a.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const n = g.attributes.normal, W = w + 1; // dikiş yerini düzelt
  for (let r = 0; r <= h; r++) { const i = r * W, j = i + w, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); }
  return g;
}
export function limb(r1, r2, len, m) { // y=0'dan aşağı doğru yuvarlak uçlu uzuv
  const p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.sin(a) * r2, -len - Math.cos(a) * r2]); }
  for (let i = 1; i < 6; i++) p.push([lerp(r2, r1, i / 6) * (1 + Math.sin(i / 6 * Math.PI) * .06), -len + len * i / 6]);
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
  return lathe(p, m, 24);
}
// Gövde profili (0=kalça altı, 1=boyun)
export function torsoR(p, t) {
  const k = [[0, 0], [.05, .55], [.13, .88], [.28, 1], [.5, .97], [.72, .84], [.88, .66], [.96, .44], [1, .3]];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], q = (t - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], q * q * (3 - 2 * q) * .5 + q * .5) * p.tR; }
  return .3 * p.tR;
}
export function torsoShell(p, m, off = 0, t0 = 0, t1 = 1, seg = 40) {
  const pts = [], y0 = -.13, H = p.tH + .13; for (let i = 0; i <= 26; i++) { const t = lerp(t0, t1, i / 26); pts.push([torsoR(p, t) + (t > .02 ? off : 0), y0 + H * t - (t < .1 ? off * (1 - t / .1) : 0)]); }
  const o = lathe(pts, m, seg); o.scale.z = .9; return o;
}

const FACE = 1024, EXT = .98, CY = -.13; // yüz dokusunun teğet uzayındaki kapsamı
const POSES = {
  // rx: gövde eğimi, sp: bel, nx: boyun, sx/sz: omuz, el: dirsek, hx/hz: kalça, kn: diz
  stand: { y: 1, rx: 0, sp: 0, nx: 0, sx: -.05, sz: .32, el: -.25, hx: 0, hz: .05, kn: .04, sit: 0 },
  sit: { y: 0, rx: -.06, sp: 0, nx: .05, sx: -.42, sz: .34, el: -.5, hx: -1.42, hz: .36, kn: .28, sit: 1 },
  bounce: { y: 0, rx: -.62, sp: 0, nx: .42, sx: -.7, sz: .62, el: -.95, hx: -1.25, hz: .42, kn: .85, sit: 1 },
  crawl: { y: .42, rx: 1.16, sp: 0, nx: -1.0, sx: -1.2, sz: .1, el: -.05, hx: -1.05, hz: .16, kn: 1.5, sit: .25 },
  lie: { y: 0, rx: -1.5, sp: 0, nx: .12, sx: -.1, sz: 1.15, el: -.9, hx: -.1, hz: .22, kn: .25, sit: .1 },
  tub: { y: 0, rx: -.1, sp: 0, nx: .06, sx: -.75, sz: .55, el: -.45, hx: -1.42, hz: .3, kn: .3, sit: 1 },
};
const J = ['y', 'rx', 'nx', 'ny', 'nz', 'sit', 'slx', 'srx', 'slz', 'srz', 'ell', 'elr', 'hlx', 'hrx', 'hlz', 'hrz', 'knl', 'knr', 'rz', 'ry', 'up', 'sq'];

export class Baby {
  constructor() {
    this.root = new T.Group(); this.pose = 'sit'; this.t = 0; this.c = {}; J.forEach(k => this.c[k] = 0); this.c.sq = 1;
    this.face = { eyes: 'open', mouth: 'smile', brow: 0, blush: .55, tears: 0 }; this.gaze = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.open = 1; this.nextBlink = 2; this.blinkT = 0; this.talk = 0; this.act = null; this.springs = [];
    const c = this.cv = document.createElement('canvas'); c.width = c.height = FACE; this.g = c.getContext('2d');
    this.ftex = new T.CanvasTexture(c); this.ftex.colorSpace = T.SRGBColorSpace; this.ftex.anisotropy = 4;
    this.fmat = new T.MeshStandardMaterial({ map: this.ftex, transparent: true, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }
  // look: {skin,hair,eye}, wear: {hair,outfit,head,face,feet,extra}, col: {id:renkNo}
  build(months, look, wear, col, mode = '') {
    const p = this.p = params(months), sk = this.skin = mat(SKIN[look.skin], { roughness: .62 }), hc = HAIRC[look.hair];
    this.lookCfg = look; this.months = months;
    if (this.rig) dispose(this.rig);
    this.springs = [];
    const rig = this.rig = new T.Group(); this.root.add(rig);
    const hip = this.hip = new T.Group(); rig.add(hip);
    hip.add(torsoShell(p, sk));
    // kafa
    const head = this.head = new T.Group(); head.position.y = p.tH - .015; hip.add(head);
    const hc0 = this.hc = new T.Group(); hc0.position.y = p.R * .80; head.add(hc0);
    hc0.add(mesh(headGeo(p, 56, 40), sk));
    const nose = ball(p.R * .058, sk, 0, 0, 0, 1.15, .85, .8); headPoint(p, 0, -.31, 1, 1.0, nose.position); hc0.add(nose); nose.castShadow = false;
    for (const s of [-1, 1]) {
      const e = ball(p.R * .2, sk, 0, 0, 0, .5, 1, .8); headPoint(p, s, -.2, -.08, 1.0, e.position); hc0.add(e);
      const e2 = ball(p.R * .11, mat(new T.Color(SKIN[look.skin]).lerp(new T.Color('#e2745e'), .3).getStyle()), 0, 0, 0, .5, 1, .7); headPoint(p, s, -.2, -.0, 1.075, e2.position); hc0.add(e2); e2.castShadow = false;
    }
    // yüz
    const N = 36, pg = new T.PlaneGeometry(1, 1, N, N), a = pg.attributes.position, v = new T.Vector3();
    for (let i = 0; i < a.count; i++) { headPoint(p, a.getX(i) * 2 * EXT, a.getY(i) * 2 * EXT + CY, 1, 1.006, v); a.setXYZ(i, v.x, v.y, v.z); }
    pg.computeVertexNormals(); const f = new T.Mesh(pg, this.fmat); f.renderOrder = 2; f.receiveShadow = true; hc0.add(f);
    // kollar, bacaklar
    this.arms = []; this.legs = [];
    for (const s of [1, -1]) {
      const L = p.arm * .46, sh = new T.Group(); sh.position.set(s * (torsoR(p, .84) + p.lr * .12), p.tH * .80, 0); hip.add(sh);
      sh.add(limb(p.lr * .98, p.lr * .86, L, sk));
      const el = new T.Group(); el.position.y = -L; sh.add(el); el.add(limb(p.lr * .9, p.lr * .66, L * .86, sk));
      const hand = new T.Group(); hand.position.y = -L * .86 - p.lr * .55; el.add(hand);
      hand.add(ball(p.lr * .84, sk, 0, 0, 0, .82, 1, 1), ball(p.lr * .34, sk, -s * p.lr * .2, p.lr * .15, p.lr * .72, 1, 1.3, 1));
      this.arms.push({ s, sh, el, hand, L });
      const K = p.leg * .5, hp = new T.Group(); hp.position.set(s * p.tR * .48, .0, 0); hip.add(hp);
      hp.add(limb(p.lr * 1.28, p.lr * 1.05, K, sk));
      const kn = new T.Group(); kn.position.y = -K; hp.add(kn); kn.add(limb(p.lr * 1.08, p.lr * .82, K, sk));
      const foot = new T.Group(); foot.position.y = -K; kn.add(foot);
      foot.add(ball(p.lr * 1.0, sk, 0, -p.lr * .34, p.lr * .52, .88, .72, 1.42));
      this.legs.push({ s, hp, kn, foot, K });
    }
    this.legH = p.leg + p.lr * 1.02;
    this.H = this.legH + p.tH + p.R * 1.8;
    wearOn(this, wear, col, hc, mode);
    // küçük süs parçalarını eklem eklem birleştir
    const J = [this.head, this.hc, ...this.arms.flatMap(a => [a.sh, a.el, a.hand]), ...this.legs.flatMap(l => [l.hp, l.kn, l.foot]), ...this.skirt, ...this.springs.map(q => q.g), ...(this.wings || []).map(w => w[0])];
    const at = rig.parent; at.remove(rig); J.forEach(g => g.userData.dyn = true); for (const g of [this.hip, ...J]) { const d = g.userData.dyn; g.userData.dyn = false; bake(g, 900); g.userData.dyn = d; } at.add(rig);
    this.drawFace();
    return this;
  }
  get handL() { return this.arms[0].hand; } get handR() { return this.arms[1].hand; }
  setFace(o) { const s = JSON.stringify(this.face); Object.assign(this.face, o); if (JSON.stringify(this.face) !== s) this.dirty = true; }

  drawFace() {
    const g = this.g, F = this.face, S = FACE / (2 * EXT), X = x => FACE / 2 + x * S, Y = y => FACE / 2 - (y - CY) * S;
    g.clearRect(0, 0, FACE, FACE); g.lineCap = g.lineJoin = 'round';
    const skin = new T.Color(SKIN[this.lookCfg.skin]), dark = this.lookCfg.skin > 3, line = dark ? '#2a1512' : '#4a2328';
    // allık
    if (F.blush) for (const s of [-1, 1]) {
      const x = X(s * .64), y = Y(-.49), r = S * .2, q = g.createRadialGradient(x, y, 0, x, y, r), c = F.sick ? '225,60,60' : dark ? '200,70,70' : '248,112,118';
      q.addColorStop(0, `rgba(${c},${F.blush})`); q.addColorStop(.55, `rgba(${c},${F.blush * .55})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // gözler
    const op = this.open, newborn = this.months < 3;
    for (const s of [-1, 1]) {
      const cx = X(s * .39), cy = Y(-.17), rx = S * .185, ry = S * .228;
      g.save();
      if (F.eyes === 'happy' || F.eyes === 'closed' || op < .12) {
        const up = F.eyes === 'happy' ? -1 : 1; g.strokeStyle = line; g.lineWidth = S * .032; g.beginPath();
        g.moveTo(cx - rx, cy + (up > 0 ? 0 : ry * .3)); g.quadraticCurveTo(cx, cy + up * ry * .95 + (up > 0 ? 0 : ry * .3), cx + rx, cy + (up > 0 ? 0 : ry * .3)); g.stroke();
        if (up > 0) { g.lineWidth = S * .02; for (const k of [.35, .72, 1]) { const px = cx + s * rx * k, py = cy + ry * .47 * (1 - k * k); g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * S * .028 * (k + .2), py + S * .04); g.stroke(); } }
      } else {
        const o = Math.min(op, F.eyes === 'half' ? .55 : 1), wide = F.eyes === 'wide' ? 1.1 : 1, W = rx * wide, H = ry * wide, top = cy - H + (1 - o) * H * 1.55;
        g.save(); g.beginPath(); g.ellipse(cx, cy, W, H, 0, 0, 7); g.clip();
        const tilt = F.eyes === 'half' ? H * .26 : 0, lid = x => top + s * (x - cx) / W * tilt; g.beginPath(); g.moveTo(cx - W * 1.2, lid(cx - W * 1.2)); g.lineTo(cx + W * 1.2, lid(cx + W * 1.2)); g.lineTo(cx + W * 1.2, cy + H * 3); g.lineTo(cx - W * 1.2, cy + H * 3); g.clip();
        g.fillStyle = '#fffdfb'; g.fillRect(cx - W, cy - H, W * 2, H * 2);
        const ix = cx - s * W * .06 + this.gaze.x * W * .22, iy = cy + H * .06 - this.gaze.y * H * .16, ir = W * .86, ih = H * .88;
        const c = new T.Color(EYEC[this.lookCfg.eye]), q = g.createLinearGradient(0, iy - ih, 0, iy + ih);
        q.addColorStop(0, c.clone().multiplyScalar(.25).getStyle()); q.addColorStop(.45, c.clone().multiplyScalar(.8).getStyle()); q.addColorStop(1, c.clone().offsetHSL(.015, .12, .27).getStyle());
        g.fillStyle = q; g.beginPath(); g.ellipse(ix, iy, ir, ih, 0, 0, 7); g.fill();
        g.strokeStyle = c.clone().multiplyScalar(.2).getStyle(); g.lineWidth = S * .012; g.stroke();
        g.fillStyle = '#1c0d12'; g.beginPath(); g.ellipse(ix, iy, ir * .5, ih * .52, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(ix, iy + ih * .62, ir * .5, ih * .2, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - W * .27, iy - H * .33, W * .28, H * .27, 0, 0, 7); g.fill();
        g.beginPath(); g.arc(ix + W * .34, iy + H * .3, W * .12, 0, 7); g.fill();
        if (F.eyes === 'star') { g.fillStyle = '#ffd94f'; heart(g, ix, iy, W * .5); g.fill(); }
        q0(g, cx, cy, W, H);
        g.restore();
        // üst kirpik çizgisi
        const n = 20; g.strokeStyle = line; g.lineWidth = S * .034; g.beginPath();
        const pt = k => { const a = Math.PI * (1.04 + .92 * k), x = cx + Math.cos(a) * W, y = Math.max(cy + Math.sin(a) * H, lid(x)); return [x, y]; };
        for (let i = 0; i <= n; i++) g.lineTo(...pt(i / n)); g.stroke();
        const L = newborn ? .035 : .06; g.lineWidth = S * .021;
        for (const [k, e] of [[.02, 1], [.13, .95], [.25, .7]]) { const kk = s > 0 ? 1 - k : k, [x, y] = pt(kk); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * S * L * .7 * e, y - S * L * .1, x + s * S * L * e, y - S * L * (.35 + k * 2.6)); g.stroke(); }
      }
      g.restore();
      // kaş
      g.strokeStyle = new T.Color(HAIRC[this.lookCfg.hair]).multiplyScalar(.75).getStyle(); g.globalAlpha = newborn ? .4 : .75; g.lineWidth = S * .026;
      const by = Y(.17) - (F.eyes === 'wide' ? S * .03 : 0), b = F.brow; g.beginPath(); g.moveTo(cx - s * rx * .62, by - b * S * .06); g.quadraticCurveTo(cx, by - S * .035, cx + s * rx * .7, by + b * S * .045); g.stroke(); g.globalAlpha = 1;
      if (F.tears) { g.fillStyle = 'rgba(120,200,250,.85)'; const ty = cy + ry + S * .03 + ((this.t * .6 + (s > 0 ? .4 : 0)) % 1) * S * .22; g.beginPath(); g.moveTo(cx + s * rx * .55, ty - S * .05); g.bezierCurveTo(cx + s * rx * .55 + S * .05, ty + S * .02, cx + s * rx * .55 + S * .03, ty + S * .055, cx + s * rx * .55, ty + S * .055); g.bezierCurveTo(cx + s * rx * .55 - S * .03, ty + S * .055, cx + s * rx * .55 - S * .05, ty + S * .02, cx + s * rx * .55, ty - S * .05); g.fill(); }
    }
    // ağız
    const mx = X(0), my = Y(-.55), w = S * .125; g.strokeStyle = line; g.lineWidth = S * .026; g.fillStyle = '#a5303f';
    let M = F.mouth; if (this.talk > 0 && M !== 'cry') M = Math.sin(this.t * 22) > -.1 ? 'say' : 'smile';
    const mouth = (W, H, tongue = 1) => { g.beginPath(); g.moveTo(mx - W, my - H * .35); g.quadraticCurveTo(mx, my - H * .12, mx + W, my - H * .35); g.bezierCurveTo(mx + W * .95, my + H * .9, mx - W * .95, my + H * .9, mx - W, my - H * .35); g.closePath(); g.fill(); g.save(); g.clip(); if (tongue) { g.fillStyle = '#f58a94'; g.beginPath(); g.ellipse(mx, my + H * .62, W * .62, H * .42, 0, 0, 7); g.fill(); } if (this.months >= 7) { g.fillStyle = '#fff'; const tw = this.months < 14 ? W * .3 : W * .75; rr(g, mx - tw, my - H * .5, tw * 2, H * .42, W * .1); g.fill(); if (this.months < 30) { g.fillStyle = 'rgba(165,48,63,.35)'; g.fillRect(mx - 1.5, my - H * .5, 3, H * .42); } } g.restore(); g.stroke(); };
    if (M === 'smile') { g.beginPath(); g.moveTo(mx - w, my - S * .015); g.quadraticCurveTo(mx, my + S * .075, mx + w, my - S * .015); g.stroke(); }
    else if (M === 'laugh') mouth(S * .19, S * .21);
    else if (M === 'grin') mouth(S * .165, S * .19);
    else if (M === 'say') mouth(S * .085, S * .1);
    else if (M === 'open') { g.beginPath(); g.ellipse(mx, my + S * .02, S * .095, S * .105, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#f58a94'; g.beginPath(); g.ellipse(mx, my + S * .075, S * .06, S * .04, 0, 0, 7); g.fill(); }
    else if (M === 'o') { g.beginPath(); g.ellipse(mx, my, S * .042, S * .05, 0, 0, 7); g.fill(); g.stroke(); }
    else if (M === 'sad') { g.beginPath(); g.moveTo(mx - w * .8, my + S * .035); g.quadraticCurveTo(mx, my - S * .055, mx + w * .8, my + S * .035); g.stroke(); }
    else if (M === 'flat') { g.beginPath(); g.moveTo(mx - w * .6, my); g.quadraticCurveTo(mx - w * .2, my - S * .03, mx, my); g.quadraticCurveTo(mx + w * .25, my + S * .03, mx + w * .6, my - S * .005); g.stroke(); }
    else if (M === 'cry') { g.beginPath(); g.moveTo(mx - S * .13, my + S * .09); g.bezierCurveTo(mx - S * .15, my - S * .11, mx + S * .15, my - S * .11, mx + S * .13, my + S * .09); g.quadraticCurveTo(mx, my + S * .03, mx - S * .13, my + S * .09); g.closePath(); g.fill(); g.stroke(); }
    else if (M === 'chew') { const k = Math.sin(this.t * 14) * S * .012; g.beginPath(); g.ellipse(mx + k, my, S * .05, S * .028 + Math.abs(k), 0, 0, 7); g.stroke(); }
    else if (M === 'yuck') { g.beginPath(); g.moveTo(mx - w, my); for (let i = 1; i <= 4; i++) g.quadraticCurveTo(mx - w + w * .5 * (i - .5), my + (i % 2 ? -1 : 1) * S * .045, mx - w + w * .5 * i, my); g.stroke(); g.fillStyle = '#f58a94'; g.beginPath(); g.ellipse(mx + S * .02, my + S * .055, S * .04, S * .05, 0, 0, 7); g.fill(); g.stroke(); }
    if (F.dirt) { g.fillStyle = 'rgba(120,78,50,.28)'; for (const [x, y, r] of [[.42, -.5, .05], [-.5, -.18, .045], [-.3, -.58, .035], [.12, .18, .05]]) { g.beginPath(); g.ellipse(X(x), Y(y), S * r * 1.3, S * r, .5, 0, 7); g.fill(); } }
    if (F.food) { g.fillStyle = F.food; for (const [x, y, r] of [[.13, -.47, .022], [-.15, -.52, .028], [.05, -.6, .02]]) { g.beginPath(); g.arc(X(x), Y(y), S * r, 0, 7); g.fill(); } }
    this.ftex.needsUpdate = true; this.dirty = false;
  }

  play(name, dur = 1.2) { this.act = { name, t: 0, dur }; }
  update(dt) {
    this.t += dt; const t = this.t, c = this.c, p = this.p, P = POSES[this.pose], tg = {};
    if (!p) return;
    // göz kırpma
    if (this.face.eyes === 'open' || this.face.eyes === 'wide' || this.face.eyes === 'half' || this.face.eyes === 'star') {
      this.nextBlink -= dt; if (this.nextBlink < 0) { this.blinkT = .2; this.nextBlink = rnd(1.8, 4.8); }
      const o = this.blinkT > 0 ? Math.abs(this.blinkT / .1 - 1) : 1; this.blinkT = Math.max(0, this.blinkT - dt);
      if (Math.abs(o - this.open) > .08 || (o === 1 && this.open !== 1)) { this.open = o; this.dirty = true; }
    }
    const gx = clamp(this.look.x, -1, 1), gy = clamp(this.look.y, -1, 1);
    if (Math.abs(gx - this.gaze.x) + Math.abs(gy - this.gaze.y) > .12) { this.gaze.x = lerp(this.gaze.x, gx, .35); this.gaze.y = lerp(this.gaze.y, gy, .35); this.dirty = true; }
    if (this.talk > 0) { this.talk -= dt; this.dirty = true; }
    if (this.face.mouth === 'chew' || this.face.tears) this.dirty = true;
    this.fc = (this.fc || 0) + 1; if (this.dirty && this.fc % 2 === 0) this.drawFace();

    // temel duruş
    Object.assign(tg, { y: P.y * this.legH, rx: P.rx, nx: P.nx - gy * .14, ny: gx * .42, nz: Math.sin(t * .7) * .035, sit: P.sit, rz: 0, ry: 0, up: 0, sq: 1,
      slx: P.sx, srx: P.sx, slz: P.sz, srz: P.sz, ell: P.el, elr: P.el, hlx: P.hx, hrx: P.hx, hlz: P.hz, hrz: P.hz, knl: P.kn, knr: P.kn });
    if (this.pose === 'crawl') tg.y = p.arm * .80;
    const floor = p.lr * 1.28; if (P.y === 0) tg.y = floor + (this.pose === 'lie' ? .04 : 0);
    const br = Math.sin(t * 2.2);
    tg.sq = 1 + br * .008; tg.slz += br * .02; tg.srz += br * .02;
    if (this.pose === 'bounce') {
      tg.hlx += Math.sin(t * 2.6) * .22; tg.hrx += Math.sin(t * 2.6 + 2) * .22; tg.knl += Math.sin(t * 2.6 + .6) * .3; tg.knr += Math.sin(t * 2.6 + 2.6) * .3;
      tg.slx += Math.sin(t * 1.9) * .22; tg.srx += Math.sin(t * 1.7 + 1) * .22; tg.ell += Math.sin(t * 2.3) * .25;
    }
    if (this.pose === 'sit') { tg.hlz += Math.sin(t * 1.4) * .05; tg.knl += Math.sin(t * 3) * .06; tg.rz = Math.sin(t * 1.1) * .025; }
    const mv = this.moving || 0, ph = t * (this.pose === 'crawl' ? 7 : 9);
    if (mv && this.pose === 'stand') { const k = this.months < 24 ? .42 : .55; tg.hlx = Math.sin(ph) * k; tg.hrx = -Math.sin(ph) * k; tg.knl = Math.max(0, -Math.cos(ph)) * .7; tg.knr = Math.max(0, Math.cos(ph)) * .7; const young = this.months < 24; tg.slz = young ? 1.15 : .3; tg.srz = tg.slz; tg.slx = young ? -.3 : -Math.sin(ph) * .5; tg.srx = young ? -.3 : Math.sin(ph) * .5; tg.rz = Math.sin(ph) * (young ? .09 : .035); tg.up = Math.abs(Math.sin(ph)) * .03; }
    if (mv && this.pose === 'crawl') { tg.slx += Math.sin(ph) * .4; tg.srx -= Math.sin(ph) * .4; tg.hlx -= Math.sin(ph) * .32; tg.hrx += Math.sin(ph) * .32; tg.rz = Math.sin(ph) * .05; }
    if (this.hold) { tg.slx = -1.05; tg.srx = -1.05; tg.slz = -.05; tg.srz = -.05; tg.ell = -1.35; tg.elr = -1.35; }
    if (this.face.mouth === 'cry') { tg.nx -= .16; tg.nz = Math.sin(t * 9) * .05; tg.ell -= .5; tg.elr -= .5; }

    // kısa hareketler
    if (this.act) {
      const A = this.act; A.t += dt; const k = A.t / A.dur, e = Math.sin(clamp(k) * Math.PI), st = this.pose === 'stand';
      const n = A.name;
      if (n === 'jump') { tg.up = Math.abs(Math.sin(A.t * 7)) * (st ? .22 : .07); tg.slz = tg.srz = 1.9 * e + .3; tg.slx = tg.srx = -.4; tg.sq = 1 + Math.sin(A.t * 14) * .03; }
      if (n === 'giggle') { tg.rz = Math.sin(A.t * 20) * .045 * e; tg.nx = P.nx - .12 * e; tg.nz = Math.sin(A.t * 11) * .1; tg.up = Math.abs(Math.sin(A.t * 13)) * .025; tg.slx -= .5 * e; tg.srx -= .5 * e; tg.ell -= .7 * e; tg.elr -= .7 * e; }
      if (n === 'clap') { const q = Math.sin(A.t * 17) * .2; tg.slx = tg.srx = -1.05; tg.slz = tg.srz = -.12 + q; tg.ell = tg.elr = -.75; tg.nz = Math.sin(A.t * 5) * .07; }
      if (n === 'wave') { tg.srz = 2.35 + Math.sin(A.t * 11) * .32; tg.srx = -.15; tg.elr = -.35; tg.nz = -.1; }
      if (n === 'spin') { tg.ry = smooth(0, 1, k) * Math.PI * 2; tg.slz = tg.srz = 1.1 * e + .3; tg.up = e * .06; }
      if (n === 'yes') tg.nx = P.nx + Math.sin(A.t * 12) * .16 * e;
      if (n === 'no') tg.ny = Math.sin(A.t * 13) * .45 * e;
      if (n === 'reach') { tg.slx = tg.srx = -1.5 * e; tg.slz = tg.srz = .15; tg.ell = tg.elr = -.15; tg.nx -= .1 * e; }
      if (n === 'hide') { tg.slx = tg.srx = -2.0; tg.slz = tg.srz = -.12; tg.ell = tg.elr = -1.05; tg.nx = P.nx + .1; }
      if (n === 'yawn') { tg.slz = 1.9 * e + .3; tg.srx = -1.7 * e; tg.elr = -1.5 * e; tg.nx = P.nx - .2 * e; }
      if (n === 'dance') { const q = A.t * 6.2; tg.rz = Math.sin(q) * .13; tg.up = Math.abs(Math.sin(q)) * (st ? .08 : .03); tg.slz = 1.2 + Math.sin(q) * .8; tg.srz = 1.2 - Math.sin(q) * .8; tg.nz = -Math.sin(q) * .12; if (st) { tg.knl = Math.max(0, Math.sin(q)) * .5; tg.knr = Math.max(0, -Math.sin(q)) * .5; tg.hlx = -tg.knl * .6; tg.hrx = -tg.knr * .6; tg.ry = Math.sin(q * .5) * .35; } }
      if (n === 'strain') { tg.rz = Math.sin(A.t * 30) * .012; tg.nx = P.nx + .16; tg.slx = tg.srx = -.7; tg.ell = tg.elr = -1; }
      if (k >= 1) { const cb = A.done; if (n === 'spin') { c.ry = 0; tg.ry = 0; } this.act = null; cb && cb(); }
    }
    const q = 1 - Math.exp(-dt * (mv ? 16 : 10)), fast = 1 - Math.exp(-dt * 24);
    for (const k of J) c[k] = lerp(c[k], tg[k], k === 'ry' || k === 'up' || (this.act && this.act.name !== 'hide') ? fast : q);

    const rig = this.rig; rig.position.y = c.y + c.up; rig.rotation.set(c.rx, c.ry, c.rz); this.hip.scale.set(2 - c.sq, c.sq, 2 - c.sq);
    this.head.rotation.set(c.nx, c.ny, c.nz);
    const set = (i, sx, sz, el, hx, hz, kn) => { const A = this.arms[i], L = this.legs[i], s = A.s; A.sh.rotation.set(sx, 0, s * sz); A.el.rotation.set(el, 0, 0); L.hp.rotation.set(hx, 0, s * hz); L.kn.rotation.x = kn; L.foot.rotation.x = this.pose === 'crawl' || this.pose === 'lie' ? .9 : -(hx + kn) * (c.sit > .5 ? .1 : 1); };
    set(0, c.slx, c.slz, c.ell, c.hlx, c.hlz, c.knl); set(1, c.srx, c.srz, c.elr, c.hrx, c.hrz, c.knr);
    if (this.skirt) for (const k of this.skirt) k.scale.set(lerp(1, 1.12, c.sit), lerp(1, k.userData.sy ?? .42, c.sit), lerp(1, 1.3, c.sit)), k.position.z = c.sit * .09, k.rotation.x = this.pose === 'crawl' ? -.5 : 0;
    // saç ve aksesuar yaylanması
    const ax = c.nz * 2 + c.rz * 2, vv = (ax - (this.pa ?? ax)) / Math.max(dt, .008), uy = (c.up - (this.pu ?? 0)) / Math.max(dt, .008); this.pa = ax; this.pu = c.up;
    for (const s of this.springs) { s.v += (-s.a * 90 - s.v * 7 - vv * 3.2 + Math.sin(t * 1.7 + s.o) * .5) * dt; s.a = clamp(s.a + s.v * dt, -.6, .6); s.u = lerp(s.u, clamp(-uy * .22, -.35, .35), .25); s.g.rotation.z = s.z + s.a + s.u * s.side; }
  }
  spring(g, side = 0) { this.springs.push({ g, a: 0, v: 0, u: 0, o: Math.random() * 6, z: g.rotation.z, side }); }
}
function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s * 1.1, x, y - s * .35); g.bezierCurveTo(x + s * .8, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); }
function q0(g, cx, cy, W, H) { const q = g.createLinearGradient(0, cy - H, 0, cy - H * .2); q.addColorStop(0, 'rgba(60,20,40,.38)'); q.addColorStop(1, 'rgba(60,20,40,0)'); g.fillStyle = q; g.fillRect(cx - W, cy - H, W * 2, H); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); }
