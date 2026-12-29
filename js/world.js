// Sahneler: bebek odası, banyo, park. Işık günün saatine göre değişir.
import { T, mat, texMat, canvasTex, pattern, mesh, ball, cyl, ring, lathe, box, taper, puffy, heartShape, starShape, heartPath, grp, put, blob, lerp, clamp, smooth, rnd, dispose, bake } from './kit.js';
import { ROOM, duck, teddy, bow } from './items.js';

const M = (geo, m, x, y, z, s) => mesh(geo, m, x, y, z, s);
export function daylight(h) { // 0 gece .. 1 gündüz, altın saat miktarı
  const day = smooth(5.5, 7.5, h) * (1 - smooth(18.5, 20.5, h)), gold = Math.max(Math.exp(-(((h - 6.8) / 1.1) ** 2)), Math.exp(-(((h - 18.8) / 1.3) ** 2)));
  return { day, gold };
}
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);

export class World {
  constructor(scene) {
    this.scene = scene; this.g = {}; this.t = 0; this.dim = 0; this.dimT = 0;
    this.hemi = new T.HemisphereLight('#fff4ee', '#e8a9a0', 2); this.sun = new T.DirectionalLight('#fff3e0', 2.3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3.5, near: 1, far: 24 }); this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 6;
    this.sun.position.set(-4.5, 8, 7); this.lamp = new T.PointLight('#ffc98a', 0, 9, 1.4); this.lamp.position.set(1.4, 2.4, -.6);
    scene.add(this.hemi, this.sun, this.lamp);
    this.decor = { wall: 'gul', rug: 'krem', toy: 'ayi' };
  }
  show(name) { if (!this.g[name]) { this.g[name] = this['make_' + name](); this.scene.add(this.g[name]); } for (const k in this.g) this.g[k].visible = k === name; this.name = name; this.light(true); }
  light(force) {
    const d = new Date(), h = this.hour ?? d.getHours() + d.getMinutes() / 60, { day, gold } = daylight(h), N = this.dim, out = this.name === 'park';
    const key = [day.toFixed(2), gold.toFixed(2), N.toFixed(2), this.name].join(); if (key === this.lk && !force) return; this.lk = key;
    const dd = out ? .35 + day * .65 : .72 + day * .28; // oda lambayla aydınlık kalır
    this.sun.color.copy(mix('#ffe3c0', '#fff5e6', day)).lerp(new T.Color('#ffb27a'), gold * .45).lerp(new T.Color('#7f8fe0'), out ? (1 - day) * .7 : N);
    this.sun.intensity = (out ? 2.5 : 2.25) * dd * (1 - N * .82); this.hemi.color.copy(mix(out ? '#8b9be8' : '#ffe3cf', '#fff6f0', out ? day : .4 + day * .6)).lerp(new T.Color('#6d78d8'), N); this.hemi.groundColor.set(out ? '#e3d9b4' : '#e8a9a0').lerp(new T.Color('#3a3270'), N);
    this.hemi.intensity = (out ? 2.35 : 2.0) * dd * (1 - N * .62); this.lamp.intensity = out ? 0 : (1 - day) * 5 * (1 - N) + N * 5.5; this.lamp.color.set(N > .5 ? '#ffb46a' : '#ffc98a');
    const top = mix('#2b3270', '#7cc4ee', day).lerp(new T.Color('#f08a7a'), gold * .5), bot = mix('#5b5fae', '#d8f0fa', day).lerp(new T.Color('#ffd39a'), gold * .75);
    if (this.skyM) for (const m of this.skyM) { m.uniforms.a.value.copy(top); m.uniforms.b.value.copy(bot); m.uniforms.n.value = 1 - day; }
    this.scene.background = out ? bot.clone() : mix('#e79a96', '#3a2f63', N);
  }
  sky(w, h, x, y, z, gx = 14, gy = 18) {
    const m = new T.ShaderMaterial({ uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, n: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 a,b;uniform float n;float r(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec3 c=mix(b,a,smoothstep(.0,.9,u.y));vec2 g=u*vec2(${gx}.,${gy}.),i=floor(g),f=fract(g)-.5;float s=step(.86,r(i))*smoothstep(.13,.02,length(f+.5*(vec2(r(i+3.),r(i+7.))-.5)));c+=s*n*.9;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
    (this.skyM ||= []).push(m); const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); return o;
  }
  cloud(s) { const c = mat('#ffffff', { roughness: 1 }); return grp(ball(.3 * s, c, -.32 * s, 0, 0, 1.1, .8, .7), ball(.42 * s, c, 0, .12 * s, 0, 1, .9, .7), ball(.3 * s, c, .36 * s, .02, 0, 1.1, .8, .7)); }

  setDecor(d) { this.decor = { ...d }; if (this.g.oda) { this.wallpaper(); this.rug(); this.toy(); } }
  wallpaper() {
    const w = ROOM.wall.find(x => x.id === this.decor.wall) || ROOM.wall[0], [a, b, kind] = w.c, t = pattern(kind, a, b, b); t.repeat.set(5.5, 2.4);
    this.wallM.map?.dispose(); this.wallM.map = t; this.wallM.needsUpdate = true;
  }
  rug() {
    const r = ROOM.rug.find(x => x.id === this.decor.rug) || ROOM.rug[0], G = this.rugG; [...G.children].forEach(dispose); const [a, b, c, d] = r.c, f = x => mat(x, { roughness: 1 });
    const disc = (R, m, y) => { const o = lathe([[R, 0], [R, .025], [R - .03, .04], [0, .04]], m, 64); o.position.y = y; return o; };
    if (r.id === 'krem') { G.add(disc(1.5, f(a), 0), disc(1.32, f(b), .006), disc(1.22, f(a), .012)); for (let i = 0; i < 44; i++) { const q = i / 44 * 6.283; G.add(ball(.055, f('#ffffff'), Math.cos(q) * 1.53, .02, Math.sin(q) * 1.53)); } }
    if (r.id === 'papatya') { for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283; G.add(ball(.52, f(a), Math.cos(q) * 1.02, 0, Math.sin(q) * 1.02, 1, .07, 1)); } G.add(disc(1.1, f(a), .0), disc(.62, f(b), .02)); }
    if (r.id === 'kalp') for (const [k, m, y] of [[1.42, a, 0], [1.22, b, .012], [1.1, a, .024]]) { const o = puffy(heartShape(k), .01, .02, f(m)); o.rotation.x = -Math.PI / 2; o.position.set(0, .015 + y, 0); G.add(o); }
    if (r.id === 'gokkusagi') [a, b, c, d, '#fff'].forEach((q, i) => G.add(disc(1.55 - i * .27, f(q), i * .006)));
  }
  toy() { const G = this.toyG; [...G.children].forEach(dispose); const t = (ROOM.toy.find(x => x.id === this.decor.toy) || ROOM.toy[0]).make(); t.scale.multiplyScalar(this.decor.toy === 'zurafa' ? .82 : .72); G.add(t); }

  make_oda() {
    const g = new T.Group(), white = mat('#fffaf4', { roughness: .6 }), wood = mat('#e9b987', { roughness: .65 }), Z = -2.7;
    const fl = texMat('wood', '#f0c594', '#dfa971', '#c98f5c', 5, 3, { roughness: .6 }), F = M(new T.PlaneGeometry(14, 11), fl, 0, 0, 1.6, false); F.rotation.x = -Math.PI / 2; g.add(F);
    this.wallM = new T.MeshStandardMaterial({ roughness: .95 }); g.add(M(new T.PlaneGeometry(14, 7), this.wallM, 0, 3.5, Z, false));
    // lambri
    g.add(box(14, 1.15, .08, white, 0, .575, Z + .02, .02), box(14, .09, .16, white, 0, 1.17, Z + .06, .03), box(14, .2, .14, white, 0, .1, Z + .06, .03));
    for (let i = -8; i <= 8; i++) g.add(box(.6, .66, .05, mat('#fff1e8'), i * .74, .66, Z + .06, .024));
    // pencere
    const wn = new T.Group(); wn.position.set(-.82, 2.65, Z + .02); const W = .62, Hh = .72;
    const arch = r => q => { q.moveTo(-W - r, -Hh - r); q.lineTo(W + r, -Hh - r); q.lineTo(W + r, Hh); q.absarc(0, Hh, W + r, 0, Math.PI); q.closePath(); };
    const fr = new T.Shape(); arch(.11)(fr); const hole = new T.Path(); hole.moveTo(-W, -Hh); hole.lineTo(W, -Hh); hole.lineTo(W, Hh); hole.absarc(0, Hh, W, 0, Math.PI); hole.closePath(); fr.holes.push(hole);
    const fg = new T.ExtrudeGeometry(fr, { depth: .09, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 32 });
    const sh = new T.Shape(); arch(.02)(sh); const sg = new T.ShapeGeometry(sh, 32), a = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, (a.getX(i) + W) / (2 * W), (a.getY(i) + Hh) / (2 * Hh + W));
    const sk = this.sky(1, 1, 0, 0, .012); sk.geometry = sg; wn.add(sk, M(fg, white, 0, 0, .0)); wn.add(box(.05, 2.1, .06, white, 0, .3, .05, .02), box(1.24, .05, .06, white, 0, .05, .05, .02), box(1.62, .1, .3, white, 0, -Hh - .13, .13, .04));
    const c1 = put(this.cloud(.5), -.25, .55, .03); c1.scale.z = .05; const c2 = put(this.cloud(.36), .3, .2, .03); c2.scale.z = .05; this.wc = [c1, c2]; c1.traverse(o => o.castShadow = false); c2.traverse(o => o.castShadow = false); wn.add(c1, c2);
    // perde
    for (const s of [-1, 1]) { const m = texMat('dots', '#fff6ec', '#ffd9a8', '#fff', 1.5, 3); m.side = T.DoubleSide; const cg = new T.PlaneGeometry(.5, 2.35, 40, 24), p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 1.175) / 2.35, pinch = 1 - .55 * Math.exp(-(((v - .3) / .2) ** 2)), x = p.getX(i) * pinch; p.setXYZ(i, x + s * (1 - pinch) * .16, p.getY(i), .05 + Math.sin(p.getX(i) * 42) * .035 * pinch); } cg.computeVertexNormals(); wn.add(M(cg, m, s * .88, .25, .16), put(bow('#f0728c', .14), s * .98, -.23, .26)); }
    const rod = cyl(.028, .028, 2.5, mat('#d9a441', { metalness: .3, roughness: .35 }), 0, 1.45, .2); rod.rotation.z = Math.PI / 2; wn.add(rod, ball(.06, '#d9a441', -1.27, 1.45, .2), ball(.06, '#d9a441', 1.27, 1.45, .2));
    // pencere saksısı
    for (const [x, c] of [[-.3, '#e2384d'], [-.1, '#ffc933'], [.1, '#e2384d'], [.3, '#ffc933']]) { wn.add(taper([[x, -.78, .18], [x + .01, -.62, .2], [x, -.5, .2]], .012, '#63b06a', 8, 6)); for (let i = 0; i < 5; i++) wn.add(ball(.036, c, x + Math.cos(i * 1.257) * .042, -.48 + Math.sin(i * 1.257) * .042, .21)); wn.add(ball(.026, '#fff4dc', x, -.48, .235)); }
    wn.add(box(.86, .16, .18, '#7fb7ea', 0, -.76, .19, .05)); g.add(wn);
    // beşik
    const cb = this.crib = new T.Group(); cb.position.set(1.42, 0, -1.75); cb.rotation.y = -.32;
    for (const z of [-.42, .42]) { cb.add(put(cyl(.035, .035, 1.7, white, 0, 0, 0), 0, z < 0 ? 1.12 : .95, z, 0, 0, Math.PI / 2), put(cyl(.035, .035, 1.7, white, 0, 0, 0), 0, .36, z, 0, 0, Math.PI / 2)); for (let i = 0; i < 9; i++) cb.add(cyl(.02, .02, z < 0 ? .78 : .6, white, -.72 + i * .18, z < 0 ? .74 : .65, z)); }
    for (const x of [-.86, .86]) { cb.add(box(.07, 1.3, .98, white, x, .72, 0, .035), put(puffy(heartShape(.13), .02, .02, '#f0728c'), x * .955, 1.05, 0, 0, Math.PI / 2)); for (const z of [-.42, .42]) cb.add(ball(.065, mat('#ffc933'), x, 1.42, z)); }
    cb.add(box(1.62, .2, .82, texMat('stars', '#fff', '#ffd98a', '#fff', 3, 1), 0, .46, 0, .07), put(box(1.0, .16, .86, texMat('gingham', '#fff', '#7fb7ea', '#fff', 3, 3), 0, 0, 0, .07), .24, .58, 0), put(ball(.24, '#fff', 0, 0, 0, 1, .45, 1.3), -.56, .64, 0), blob(1.15, .75, 0, .012, 0, .5)); g.add(cb);
    // dönence
    const mb = this.mobile = new T.Group(); mb.position.set(1.25, 3.55, -1.3); mb.add(cyl(.008, .008, 1.6, white, 0, .8, 0), put(ring(.42, .025, wood, 0, 0, 0), 0, 0, 0, Math.PI / 2)); this.mobG = new T.Group(); mb.add(this.mobG);
    [[puffy(starShape(.13), .03, .025, '#ffc933')], [this.cloud(.36)], [puffy(heartShape(.11), .03, .025, '#e2384d')], [puffy(starShape(.13), .03, .025, '#7fb7ea')], [ball(.11, '#f58fae')]].forEach(([o], i) => { const q = i * 1.2566, l = .3 + (i % 2) * .2, x = Math.cos(q) * .42, z = Math.sin(q) * .42; this.mobG.add(cyl(.004, .004, l, white, x, -l / 2, z), put(o, x, -l - .08, z)); }); g.add(mb);
    // flama
    const cs = ['#e2384d', '#ffc933', '#7fb7ea', '#fffaf4', '#8fd3ba']; const pts = []; for (let i = 0; i <= 24; i++) { const x = lerp(-5.5, 5.5, i / 24); pts.push([x, 4.65 - .38 * Math.abs(Math.cos(x * .82)) , Z + .12]); } g.add(taper(pts, .012, '#fffaf4', 90, 6));
    for (let i = 0; i < 27; i++) { const x = -5.2 + i * .4, y = 4.65 - .38 * Math.abs(Math.cos(x * .82)); const f = puffy(q => { q.moveTo(-.13, 0); q.lineTo(.13, 0); q.lineTo(0, -.27); q.closePath(); }, .004, .01, cs[i % 5]); g.add(put(f, x, y, Z + .13)); }
    // raf
    const rf = new T.Group(); rf.position.set(1.42, 2.55, Z + .2); rf.add(box(1.25, .07, .32, wood, 0, 0, 0, .025)); for (const s of [-1, 1]) rf.add(box(.05, .2, .24, wood, s * .45, -.12, -.02, .02));
    ['#e2384d', '#ffc933', '#7fb7ea', '#8fd3ba', '#f58fae'].forEach((c, i) => rf.add(put(box(.075, .34 + (i % 3) * .05, .23, c, 0, 0, 0, .015), -.5 + i * .085, .21 + (i % 3) * .025, 0, 0, 0, i === 4 ? -.13 : 0)));
    rf.add(put(cyl(.09, .07, .15, '#fffaf4', 0, 0, 0), .42, .11, 0)); for (let i = 0; i < 6; i++) rf.add(put(ball(.075, '#63b06a', 0, 0, 0, .5, 1.7, .4), .42 + Math.cos(i) * .06, .27, Math.sin(i) * .05, Math.sin(i) * .5, 0, -Math.cos(i) * .6)); const dk = duck(); rf.add(put(dk, .1, .04, .02, 0, -.6, 0, .38)); g.add(rf);
    // yan mobilyalar (geniş ekranda görünür)
    const dr = new T.Group(); dr.position.set(-3.1, 0, -2.1); dr.add(box(1.5, 1.35, .8, white, 0, .78, 0, .06)); for (const y of [.42, .8, 1.18]) dr.add(box(1.34, .32, .06, mat('#ffe1cf'), 0, y, .4, .03), ball(.045, '#ffc933', -.3, y, .46), ball(.045, '#ffc933', .3, y, .46)); dr.add(put(lathe([[0, 0], [.2, 0], [.16, .04], [.05, .1], [.05, .42]], wood, 28), .4, 1.46, 0), put(lathe([[.2, .3], [.34, -.02]], mat('#ffd98a', { side: 2, emissive: '#ffb75e', emissiveIntensity: .35 }), 32), .4, 1.9, 0)); g.add(dr, blob(1.1, .7, -3.1, .012, -2.1, .4));
    // oyuncak
    this.toyG = new T.Group(); this.toyG.position.set(-1.22, 0, -1.5); this.toyG.rotation.y = .42; g.add(this.toyG, blob(.62, .5, -1.22, .013, -1.45, .5));
    this.rugG = new T.Group(); g.add(this.rugG);
    // ana kucağı (yenidoğan)
    const bn = this.bouncer = new T.Group(), bm = texMat('gingham', '#fff', '#f58fae', '#fff', 5, 5); bn.add(put(ball(.62, bm, 0, 0, 0, 1, 1.22, .34), 0, .46, -.36, -.72), put(ball(.5, bm, 0, 0, 0, 1.0, .22, .72), 0, -.02, .0), put(ring(.66, .05, white, 0, 0, 0), 0, .46, -.36, -.72)); bn.children[2].scale.y = 1.2; for (const s of [-1, 1]) bn.add(taper([[s * .62, .28, -.3], [s * .7, .06, .1], [s * .62, .03, .5]], .045, white, 20, 10)); g.add(bn);
    for (const o of [c1, c2, mb, this.toyG, this.rugG, bn]) o.userData.dyn = true; bake(g); bake(this.mobG); bake(bn); this.wallpaper(); this.rug(); this.toy(); return g;
  }
  make_banyo() {
    const g = new T.Group(), white = mat('#ffffff', { roughness: .22 }), Z = -2.2;
    const F = M(new T.PlaneGeometry(14, 10), texMat('tiles', '#fff6ec', '#f3cfc0', '#fff', 9, 6.4, { roughness: .35 }), 0, 0, 2, false); F.rotation.x = -Math.PI / 2; g.add(F);
    g.add(M(new T.PlaneGeometry(14, 7), mat('#ffe3cf'), 0, 3.5, Z - .01, false), M(new T.PlaneGeometry(14, 2.4), texMat('tiles', '#8fd0c4', '#c9ebe3', '#fff', 11, 1.9, { roughness: .25 }), 0, 1.2, Z, false), box(14, .1, .08, white, 0, 2.44, Z + .02, .03));
    const wn = new T.Group(); wn.position.set(-.75, 3.55, Z + .02); const sk = this.sky(1, 1, 0, 0, .01); sk.geometry = new T.CircleGeometry(.56, 48); wn.add(sk, ring(.6, .07, white, 0, 0, .03), box(1.14, .045, .05, white, 0, 0, .04, .02), box(.045, 1.14, .05, white, 0, 0, .04, .02)); g.add(wn);
    // raf + ürünler
    const rf = new T.Group(); rf.position.set(.95, 3.1, Z + .18); rf.add(box(1.1, .06, .28, mat('#e9b987'), 0, 0, 0, .02), put(cyl(.09, .11, .34, '#f58fae', 0, 0, 0), -.34, .2, 0), put(cyl(.05, .05, .09, '#fff', 0, 0, 0), -.34, .41, 0), put(cyl(.1, .1, .24, '#ffd45e', 0, 0, 0), -.05, .15, 0), put(cyl(.105, .105, .06, '#fff', 0, 0, 0), -.05, .3, 0)); for (let i = 0; i < 3; i++) rf.add(box(.36, .085, .22, ['#fff', '#f8bccb', '#fff'][i], .32, .075 + i * .088, 0, .04)); g.add(rf);
    const tub = new T.Group(), prof = [[0, .1], [.9, .1], [1.08, .2], [1.2, .62], [1.24, .96], [1.31, 1.02], [1.36, .97], [1.32, .9], [1.27, .6], [1.14, .14], [.95, .04], [0, .04]]; const tb = lathe(prof.reverse(), white, 72); tb.scale.set(.93, 1, .8); tub.add(tb); for (const x of [-.72, .72]) for (const z of [-.5, .5]) tub.add(ball(.12, mat('#d9a441', { metalness: .35, roughness: .3 }), x, .06, z)); tub.add(blob(1.6, 1.25, 0, .012, .05, .5));
    this.water = M(new T.CircleGeometry(1.15, 56), mat('#9fdcf0', { transparent: true, opacity: .8, roughness: .06 }), 0, .72, 0, false); this.water.rotation.x = -Math.PI / 2; this.water.scale.set(.95, .82, 1); tub.add(this.water);
    this.tubFoam = new T.Group(); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + rnd(.1), r = rnd(.78, 1.02); this.tubFoam.add(ball(rnd(.07, .17), mat('#ffffff', { roughness: .35 }), Math.cos(a) * r, .74, Math.sin(a) * r * .84, 1, .8, 1)); } tub.add(this.tubFoam);
    const dk = this.duck = duck(); dk.scale.setScalar(.52); dk.position.set(.72, .72, .42); dk.rotation.y = -.7; tub.add(dk);
    const tap = mat('#e8b64c', { metalness: .35, roughness: .28 }); tub.add(taper([[-.95, .98, -.2], [-.98, 1.35, -.2], [-.86, 1.55, -.18], [-.68, 1.5, -.15], [-.64, 1.36, -.14]], .05, tap, 26, 14), ball(.08, tap, -1.02, 1.08, .06), ball(.08, tap, -.9, 1.08, -.45));
    tub.position.z = 0; g.add(tub);
    const mt = lathe([[.8, 0], [.75, .03], [0, .03]], mat('#f58fae', { roughness: 1 }), 48); mt.scale.z = .5; mt.position.set(.1, 0, 1.55); g.add(mt);
    const bs = new T.Group(); bs.position.set(1.62, 0, -1.3); bs.add(lathe([[0, 0], [.36, 0], [.42, .8], [.4, .82], [.36, .8], [.3, .05]], texMat('knit', '#e9b987', '#b9773a', '#fff', 8, 5), 36), ball(.3, '#f8bccb', 0, .8, 0, 1.1, .6, 1.1), blob(.6, .5, 0, .012, 0, .45)); g.add(bs); dk.userData.dyn = true; bake(g); bake(dk); return g;
  }
  make_park() {
    const g = new T.Group(), gr = mat('#9bd27c', { roughness: 1 }); g.add(this.sky(60, 26, 0, 8, -20, 110, 48));
    const F = M(new T.CircleGeometry(16, 64), gr, 0, 0, 0, false); F.rotation.x = -Math.PI / 2; g.add(F);
    for (const [x, z, r, c, h] of [[-7, -13, 7, '#b6dfa0', .42], [6, -14, 8, '#c4e6b4', .44], [0, -10, 6, '#a8d88c', .3], [-10, -8, 5, '#a2d585', .35], [10, -8, 5, '#a8d88c', .34]]) g.add(ball(r, mat(c, { roughness: 1 }), x, -.6, z, 1.2, h, .7));
    this.clouds = [[-3.2, 6.2, -15, 2.3], [2.6, 7.6, -16, 2.8], [5.5, 5.4, -15, 1.8]].map(([x, y, z, s]) => { const c = this.cloud(s); c.traverse(o => o.castShadow = false); return put(c, x, y, z); }); g.add(...this.clouds);
    const tree = (x, z, s, c, fr) => { const t = new T.Group(); t.add(taper([[0, 0, 0], [.03, .8, 0], [-.04, 1.6, 0]], q => .2 - q * .08, '#a8714a', 14, 12)); for (const [a, b, d, r] of [[0, 2.35, 0, .88], [-.62, 1.95, .1, .6], [.62, 2.0, .05, .62], [.1, 1.85, .5, .56], [0, 3.0, 0, .55]]) t.add(ball(r, mat(c, { roughness: 1 }), a, b, d)); if (fr) for (let i = 0; i < 13; i++) { const a = -1.3 + i * .22; t.add(ball(.085, fr, Math.sin(a) * .98, 2.05 + ((i * 5) % 7) * .15, .55 + Math.cos(a) * .32)); } t.add(blob(1.2, .9, 0, .015, 0, .4)); t.position.set(x, 0, z); t.scale.setScalar(s); return t; };
    g.add(tree(-1.75, -3.6, 1.15, '#7cc47a', '#e2384d'), tree(2.35, -4.8, 1.25, '#f3a6bb'), tree(-4.6, -5, 1.2, '#8fce7f'), tree(5, -5.6, 1.3, '#7cc47a', '#ffc933'));
    // çit
    for (let i = -14; i <= 14; i++) { const x = i * .42; g.add(box(.2, .72, .06, '#fffaf4', x, .36, -5.3, .025), put(cyl(.0, .1, .12, '#fffaf4', 0, 0, 0, 4), x, .77, -5.3, 0, Math.PI / 4)); } g.add(box(12, .08, .04, '#fffaf4', 0, .28, -5.36, .015), box(12, .08, .04, '#fffaf4', 0, .56, -5.36, .015));
    const G = new T.Group(), cl = ['#e2384d', '#ffffff', '#ffc933', '#f58fae', '#7fb7ea']; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 2 + (i * 37 % 40) / 10, x = Math.cos(a) * r, z = Math.sin(a) * r * .8 - .6; if (Math.abs(x) < 1.3 && z > -1.2 && z < 2.5) continue; const f = new T.Group(), h = .18 + (i % 4) * .04; f.add(cyl(.012, .012, h, '#5fae62', 0, h / 2, 0, 6)); for (let j = 0; j < 5; j++) f.add(ball(.042, cl[i % 5], Math.cos(j * 1.257) * .05, h, Math.sin(j * 1.257) * .05, 1, .6, 1)); f.add(ball(.034, i % 5 === 2 ? '#e2384d' : '#ffc933', 0, h + .015, 0)); f.position.set(x, 0, z); G.add(f); } g.add(G);
    // salıncak
    const sw = this.swing = new T.Group(), b = mat('#5f9fe0', { roughness: .4 }); for (const s of [-1, 1]) for (const q of [-1, 1]) sw.add(taper([[s * 1.02, 3.3, 0], [s * 1.12, 0, q * .85]], .06, b, 4, 12)); const tp = cyl(.07, .07, 2.3, b, 0, 3.32, 0); tp.rotation.z = Math.PI / 2; sw.add(tp, ball(.12, '#ffc933', -1.15, 3.32, 0), ball(.12, '#ffc933', 1.15, 3.32, 0));
    this.seat = new T.Group(); this.seat.position.y = 3.3; for (const s of [-1, 1]) this.seat.add(cyl(.02, .02, 2.55, '#e9c48a', s * .56, -1.28, 0)); this.seat.add(box(1.2, .09, .5, '#e2384d', 0, -2.57, 0, .04)); sw.add(this.seat, blob(.7, .5, 0, .016, 0, .4)); sw.visible = false; g.add(sw);
    // kelebekler
    this.bf = [0, 1, 2].map(i => { const f = new T.Group(), c = ['#ffc933', '#f58fae', '#7fb7ea'][i]; for (const s of [-1, 1]) { const w = new T.Group(); w.add(ball(.09, c, s * .09, .05, 0, 1, 1.1, .1), ball(.06, '#fff', s * .075, -.06, 0, 1, 1, .1)); f.add(w); } f.add(ball(.022, '#4a2b33', 0, 0, 0, 1, 5, 1)); f.userData = { i, dyn: true }; g.add(f); return f; }); for (const c of this.clouds) c.userData.dyn = true; sw.userData.dyn = true; this.seat.userData.dyn = true; bake(g); this.clouds.forEach(bake); sw.userData.dyn = false; sw.visible = true; bake(sw); sw.visible = false; return g;
  }
  update(dt) {
    this.t += dt; const t = this.t; this.dim = lerp(this.dim, this.dimT, 1 - Math.exp(-dt * 2.2)); if (Math.abs(this.dim - this.dimT) < .004) this.dim = this.dimT; this.light();
    if (this.name === 'oda') { this.mobG.rotation.y = t * (this.dim > .5 ? .5 : .22); this.mobile.rotation.z = Math.sin(t * .8) * .02; this.wc[0].position.x = ((t * .02 + .3) % 1) * 1.7 - .85; this.wc[1].position.x = ((t * .013 + .75) % 1) * 1.7 - .85; for (const c of this.wc) { c.visible = Math.abs(c.position.x) < .42; } }
    if (this.name === 'banyo') { this.duck.position.y = .72 + Math.sin(t * 1.7) * .025; this.duck.rotation.z = Math.sin(t * 1.3) * .08; this.duck.rotation.y = -.7 + Math.sin(t * .5) * .3; }
    if (this.name === 'park') { this.clouds.forEach((c, i) => c.position.x += dt * (.05 + i * .02) - (c.position.x > 11 ? 22 : 0)); this.bf.forEach((f, i) => { const a = t * .35 + i * 2.1; f.position.set(Math.cos(a) * (1.3 + i * .2), 1.5 + i * .5 + Math.sin(t * 1.7 + i) * .22, Math.sin(a) * 1.1 - .4); f.rotation.y = -a; f.children[0].rotation.y = Math.sin(t * 16 + i) * .9; f.children[1].rotation.y = -Math.sin(t * 16 + i) * .9; }); }
  }
}
