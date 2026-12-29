// Ortak 3D yardımcıları: malzeme, doku ve yumuşak şekiller
import * as T from './vendor/three.module.min.js';
export { T };

// Kenarlarda hafif kadifemsi ışıltı veren yumuşak malzeme
function soften(m) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      `float rimK = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4);
       outgoingLight *= mix(vec3(1.0), vec3(1.28, 1.14, 1.12), rimK);
       #include <opaque_fragment>`);
  };
  return m;
}
const mats = new Map();
export function mat(color, o = {}) {
  const k = String(color) + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, soften(new T.MeshStandardMaterial({ color, roughness: .72, metalness: 0, ...o })));
  return mats.get(k);
}
const texs = new Map();
export function texMat(kind, a, b = '#fff', c = '#fff', rx = 4, ry = 2, o = {}) {
  const k = [kind, a, b, c, rx, ry, JSON.stringify(o)].join('|');
  if (!texs.has(k)) {
    const t = pattern(kind, a, b, c); t.repeat.set(rx, ry);
    texs.set(k, soften(new T.MeshStandardMaterial({ map: t, roughness: .78, ...o })));
  }
  return texs.get(k);
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}
export function heartPath(g, x, y, s) {
  g.beginPath(); g.moveTo(x, y + s * .9);
  g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s * 1.1, x, y - s * .35);
  g.bezierCurveTo(x + s * .8, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); g.closePath();
}
export function starPath(g, x, y, r, k = .5, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
function flower(g, x, y, r, p, c) {
  g.fillStyle = p; for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62, r * .48, 0, 7); g.fill(); }
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r * .36, 0, 7); g.fill();
}
export function pattern(kind, a, b, c) {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = a; g.fillRect(0, 0, w, w); g.fillStyle = b;
    const at = (n, f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f((x + .5 + (y % 2) * .5) % n * w / n, (y + .5) * w / n, x + y * n); };
    if (kind === 'dots') at(4, (x, y) => { for (const d of [0, -w]) { g.beginPath(); g.arc(x + d, y, 13, 0, 7); g.fill(); } });
    if (kind === 'stripes') for (let i = 0; i < 4; i++) g.fillRect(0, i * 64, w, 30);
    if (kind === 'vstripes') for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 28, w);
    if (kind === 'hearts') at(4, (x, y) => { for (const d of [0, -w, w]) { heartPath(g, x + d, y, 13); g.fill(); } });
    if (kind === 'stars') at(4, (x, y) => { for (const d of [0, -w, w]) { starPath(g, x + d, y, 15); g.fill(); } });
    if (kind === 'flowers') at(4, (x, y, i) => { for (const d of [0, -w, w]) flower(g, x + d, y, 24, i % 3 ? b : c, i % 3 ? c : '#fff'); });
    if (kind === 'gingham') { g.globalAlpha = .45; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 32, w); g.fillRect(0, i * 64, w, 32); } }
    if (kind === 'knit') { g.strokeStyle = b; g.lineWidth = 5; g.globalAlpha = .5; for (let y = -16; y < w; y += 22) for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y + 16); g.lineTo(x + 32, y); g.stroke(); } }
    if (kind === 'melon') { g.fillStyle = b; at(4, (x, y) => { g.beginPath(); g.ellipse(x, y, 6, 11, 0, 0, 7); g.fill(); }); }
    if (kind === 'clouds') at(3, (x, y) => { for (const d of [0, -w, w]) for (const [ox, oy, r] of [[-15, 4, 12], [0, -4, 17], [16, 4, 12]]) { g.beginPath(); g.arc(x + ox + d, y + oy, r, 0, 7); g.fill(); } });
    if (kind === 'tiles') { g.strokeStyle = b; g.lineWidth = 7; for (let i = 0; i <= 2; i++) { g.strokeRect(i * 128, -10, 128, 400); g.strokeRect(-10, i * 128, 400, 128); } }
    if (kind === 'wood') { for (let i = 0; i < 4; i++) { g.globalAlpha = [.0, .35, .15, .5][i]; g.fillRect(i * 64, 0, 64, w); g.globalAlpha = .9; g.fillStyle = c; g.fillRect(i * 64, 0, 2.5, w); g.fillRect(i * 64, [40, 170, 100, 220][i], 64, 2.5); g.fillStyle = b; } }
    if (kind === 'denim') { g.globalAlpha = .13; for (let i = -256; i < 256; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.lineWidth = 3; g.strokeStyle = b; g.stroke(); } }
    if (kind === 'sparkle') { for (let i = 0; i < 70; i++) { g.globalAlpha = .3 + (i * 37 % 7) / 10; starPath(g, i * 97 % 256, i * 61 % 256, 3 + i % 5, .3, 4); g.fill(); } }
  });
}

export function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new T.Mesh(geo, typeof m === 'object' ? m : mat(m));
  o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o;
}
export const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(r < .05 ? new T.SphereGeometry(r, 10, 7) : r < .13 ? new T.SphereGeometry(r, 16, 11) : r < .3 ? new T.SphereGeometry(r, 24, 16) : new T.SphereGeometry(r, 32, 22), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
export const cyl = (r1, r2, h, m, x, y, z, seg = 32) => mesh(new T.CylinderGeometry(r1, r2, h, seg), m, x, y, z);
export const ring = (R, r, m, x, y, z, arc = Math.PI * 2) => mesh(new T.TorusGeometry(R, r, 14, 48, arc), m, x, y, z);
export function lathe(pts, m, seg = 40) { return mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(p[0], .0001), p[1])), seg), m); }
export function box(w, h, d, m, x, y, z, r = .06) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.absarc(a, b, .001 + r * .0, 0, Math.PI / 2); s.absarc(-a, b, .001, Math.PI / 2, Math.PI); s.absarc(-a, -b, .001, Math.PI, Math.PI * 1.5); s.absarc(a, -b, .001, Math.PI * 1.5, Math.PI * 2);
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 2 });
  g.translate(0, 0, -(d - 2 * r) / 2); return mesh(g, m, x, y, z);
}
// 2B şekli kabartıp yastık gibi yuvarlayan model (kalp, yıldız...)
export function puffy(draw, depth, bevel, m, x, y, z) {
  const s = new T.Shape(); draw(s);
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 14 });
  g.translate(0, 0, -depth / 2); return mesh(g, m, x, y, z);
}
export const heartShape = k => s => { s.moveTo(0, -.9 * k); s.bezierCurveTo(-1.5 * k, .1 * k, -.8 * k, 1.1 * k, 0, .35 * k); s.bezierCurveTo(.8 * k, 1.1 * k, 1.5 * k, .1 * k, 0, -.9 * k); };
export const starShape = (r, k = .52, n = 5) => s => { for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n + Math.PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } };

// Kalınlığı boyunca değişen kıvrık tüp (saç, kol askısı, sap)
export function taper(points, rad, m, seg = 28, rs = 14, flat = 1) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const fr = curve.computeFrenetFrames(seg, false), pos = [], idx = [], uv = [], v = new T.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), r = Math.max(.0005, typeof rad === 'function' ? rad(t) : rad);
    for (let j = 0; j <= rs; j++) {
      const a = j / rs * Math.PI * 2;
      v.copy(p).addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * flat);
      pos.push(v.x, v.y, v.z); uv.push(j / rs, t);
      if (i < seg && j < rs) { const k = i * (rs + 1) + j; idx.push(k, k + 1, k + rs + 1, k + 1, k + rs + 2, k + rs + 1); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mm = typeof m === 'object' ? m : mat(m); mm.side = T.DoubleSide; return mesh(g, mm);
}
export const grp = (...c) => { const g = new T.Group(); c.forEach(o => o && g.add(o)); return g; };
export const put = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.multiplyScalar(s); return o; };
let blobT;
export function blob(rx, rz, x = 0, y = .012, z = 0, op = .35) {
  blobT ||= canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(70,25,35,1)'); q.addColorStop(.5, 'rgba(70,25,35,.55)'); q.addColorStop(1, 'rgba(70,25,35,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const m = new T.Mesh(new T.PlaneGeometry(rx * 2, rz * 2), new T.MeshBasicMaterial({ map: blobT, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; return m;
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
// Hareketsiz parçaları malzemeye göre tek modelde birleştirir (telefonda daha az çizim)
export function bake(root, max = 1e9) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), G = new Map(), gone = [];
  (function walk(o) {
    if (o.userData.dyn || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && o.material.isMeshStandardMaterial && !o.material.transparent && !o.material.vertexColors && o.geometry.attributes.position.count < max) { const k = o.material.uuid + o.castShadow; if (!G.has(k)) G.set(k, []); G.get(k).push(o); gone.push(o); }
    o.children.forEach(walk);
  })(root);
  const v = new T.Vector3(), nm = new T.Matrix3();
  for (const list of G.values()) {
    const P = [], N = [], U = [], I = [];
    for (const o of list) {
      const g = o.geometry, m = inv.clone().multiply(o.matrixWorld), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, b = P.length / 3, flip = m.determinant() < 0; nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
      const c = g.index ? g.index.count : p.count; for (let i = 0; i < c; i += 3) { const q = j => b + (g.index ? g.index.getX(i + j) : i + j); flip ? I.push(q(0), q(2), q(1)) : I.push(q(0), q(1), q(2)); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    if (list.length < 2 && max < 1e9) { gone.splice(gone.indexOf(list[0]), 1); g.dispose(); continue; } const o = new T.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = true; root.add(o);
  }
  for (const o of gone) { o.geometry.dispose(); if (o.children.length) { const h = new T.Group(); h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); [...o.children].forEach(c => h.add(c)); o.parent.add(h); } o.removeFromParent(); }
  return root;
}
export function dispose(o) { o.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); o.removeFromParent(); }
