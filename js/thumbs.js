// Menü simgeleri oyundaki 3B modellerden çekilir
import { T, grp } from './kit.js';
import { Baby } from './baby.js';
let r, sc, cam, bb; const cache = new Map(), Q = []; let busy = false;
const S = 192;
function init() {
  r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(S, S, false); r.setClearColor(0, 0);
  sc = new T.Scene(); sc.add(new T.HemisphereLight('#ffffff', '#f3c3b6', 2.3)); const d = new T.DirectionalLight('#fff3e0', 2.2); d.position.set(-3, 5, 6); sc.add(d); cam = new T.PerspectiveCamera(24, 1, .1, 60);
}
const grpBox = list => ({ list });
function visBox(o) { const b = new T.Box3(), v = q => { if (!q.visible) return; if (q.isMesh) { const G = q.isInstancedMesh ? q : q.geometry; G.computeBoundingBox(); b.union(G.boundingBox.clone().applyMatrix4(q.matrixWorld)); } q.children.forEach(v); }; (o.list || [o]).forEach(v); return b; }
function shot(o, pad = 1.08, boxOf) {
  sc.add(o); o.updateMatrixWorld(true); const b = visBox(boxOf || o), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), R = Math.max(s.x, s.y, s.z * .8) * .5 * pad;
  const d = R / Math.tan(12 * Math.PI / 180) + s.z * .5; cam.position.set(c.x, c.y + d * .16, c.z + d); cam.lookAt(c); r.render(sc, cam); sc.remove(o); return r.domElement.toDataURL('image/png');
}
export function model(key, make) { if (!cache.has(key)) { r || init(); const g = grp(make()); g.rotation.y = -.25; cache.set(key, shot(g)); g.traverse(m => m.isMesh && m.geometry.dispose()); } return cache.get(key); }
export function wearThumb(slot, id, colIdx, look, months) {
  const key = ['w', slot, id, colIdx, look.skin, look.hair, look.eye, Math.round(months / 6)].join(); if (cache.has(key)) return cache.get(key);
  r || init(); bb ||= new Baby(); bb.pose = 'stand'; const m = Math.max(months, 8), w = { hair: slot === 'hair' ? id : m < 24 ? 'tutam' : 'topuz', outfit: slot === 'outfit' ? id : 'zibin' }; if (slot !== 'hair' && slot !== 'outfit') w[slot] = id;
  bb.build(slot === 'outfit' ? Math.max(m, 18) : m, look, w, { [id]: colIdx }); bb.act = null; bb.moving = 0; bb.setFace({ eyes: 'open', mouth: 'smile', blush: .5 }); bb.open = 1; bb.nextBlink = 9; for (let i = 0; i < 24; i++) bb.update(.05); bb.drawFace();
  const g = bb.root; g.rotation.y = slot === 'extra' && (id === 'kanat' || id === 'canta') ? 2.6 : slot === 'feet' ? -.35 : -.18; let box = null, pad = 1.04;
  const only = (keep, skinToo) => bb.rig.traverse(o => { if (o.isMesh && (!keep(o) || (!skinToo && o.material === bb.skin))) o.visible = false; });
  if (slot === 'feet') { const f = bb.legs.map(l => l.foot); only(o => f.some(q => { let k = o; while (k) { if (k === q) return true; k = k.parent; } })); box = grpBox(f); pad = 1.15; } else if (slot === 'hair' || slot === 'head' || slot === 'face') box = bb.hc; else if (slot === 'extra' && id !== 'kanat') { box = grpBox(bb.arms.map(a => a.sh)); pad = 1.75; }
  if (slot === 'outfit') { bb.head.visible = false; only(() => true); box = bb.hip; }
  cache.set(key, shot(g, pad, box)); return cache.get(key);
}
// Kaydırma takılmasın diye sırayla çizer
export function lazy(img, f) { if (!img.getAttribute('src')) img.src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E'; Q.push([img, f]); if (!busy) { busy = true; const go = () => { const t = performance.now(); while (Q.length && performance.now() - t < 12) { const [i, fn] = Q.shift(); if (i.isConnected) i.src = fn(); } Q.length ? setTimeout(go, 12) : busy = false; }; setTimeout(go, 30); } }
