// 2B parçacık katmanı: kalp, yıldız, köpük, konfeti...
import { heartPath, starPath, rnd, pick } from './kit.js';
export class FX {
  constructor(c) { this.c = c; this.g = c.getContext('2d'); this.p = []; }
  size(w, h, d) { this.c.width = w * d; this.c.height = h * d; this.d = d; this.w = w; this.h = h; }
  add(kind, x, y, n = 1, o = {}) {
    for (let i = 0; i < n && this.p.length < 260; i++) {
      const q = { kind, x: x + rnd(-1, 1) * (o.sp || 0), y: y + rnd(-1, 1) * (o.sp || 0), vx: rnd(-40, 40), vy: rnd(-110, -50), g: 0, r: rnd(7, 13), a: rnd(-.4, .4), va: rnd(-1, 1), t: -(o.delay ? rnd(o.delay) : 0), life: rnd(.9, 1.5), c: '#f0728c' };
      if (kind === 'heart') q.c = pick(['#e2384d', '#f0728c', '#f7a8b6']);
      if (kind === 'star') { q.c = pick(['#ffc933', '#ffe08a', '#fff']); q.vx *= 2; q.vy = rnd(-120, 60); q.life = rnd(.5, 1); }
      if (kind === 'bubble') { q.r = rnd(5, 15); q.vy = rnd(-70, -25); q.life = rnd(1.2, 2.4); }
      if (kind === 'drop') { q.r = rnd(3, 5); q.vy = rnd(140, 260); q.vx = rnd(-20, 20); q.g = 500; q.life = .7; q.c = '#6fc3e8'; }
      if (kind === 'confetti') { q.c = pick(['#e2384d', '#ffc933', '#7fb7ea', '#8fd3ba', '#f58fae', '#fff']); q.vx = rnd(-230, 230); q.vy = rnd(-520, -160); q.g = 620; q.r = rnd(5, 9); q.va = rnd(-9, 9); q.life = rnd(1.8, 3); }
      if (kind === 'crumb') { q.c = o.c || '#dda35f'; q.vx = rnd(-70, 70); q.vy = rnd(-90, -10); q.g = 500; q.r = rnd(2, 4.5); q.life = .7; }
      if (kind === 'stink') { q.vx = rnd(-12, 12); q.vy = rnd(-45, -25); q.r = rnd(10, 18); q.life = rnd(1.3, 2); }
      if (kind === 'puff') { q.r = rnd(10, 24); q.vx = rnd(-50, 50); q.vy = rnd(-50, 10); q.life = rnd(.6, 1.1); }
      if (kind === 'zzz') { q.vx = rnd(10, 26); q.vy = rnd(-38, -24); q.r = rnd(14, 24); q.life = 2.4; }
      if (kind === 'note') { q.c = pick(['#a88be0', '#f0728c', '#5f9fe0']); q.r = rnd(12, 18); q.life = 1.6; }
      this.p.push(q);
    }
  }
  update(dt) {
    const g = this.g; if (!this.p.length && !this.was) return; this.was = this.p.length; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.h);
    for (const p of this.p) {
      p.t += dt; if (p.t < 0) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; const k = p.t / p.life, a = Math.min(1, (1 - k) * 2.2), s = Math.min(1, p.t * 7);
      g.save(); g.globalAlpha = Math.max(0, a); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; const r = p.r * s;
      if (p.kind === 'heart') { heartPath(g, 0, 0, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-r * .42, -r * .3, r * .2, r * .13, -.7, 0, 7); g.fill(); }
      else if (p.kind === 'star') { starPath(g, 0, 0, r, .42, 4); g.fill(); }
      else if (p.kind === 'bubble') { g.globalAlpha *= .9; g.fillStyle = 'rgba(255,255,255,.35)'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; g.beginPath(); g.arc(Math.sin(p.t * 3) * 5, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.sin(p.t * 3) * 5 - r * .35, -r * .35, r * .2, 0, 7); g.fill(); }
      else if (p.kind === 'drop') { g.rotate(-p.a); g.beginPath(); g.moveTo(0, -r * 2.2); g.quadraticCurveTo(r * 1.4, r * .6, 0, r); g.quadraticCurveTo(-r * 1.4, r * .6, 0, -r * 2.2); g.fill(); }
      else if (p.kind === 'confetti') { g.scale(1, Math.cos(p.t * 9 + p.r)); g.fillRect(-r * .7, -r * .45, r * 1.4, r * .9); }
      else if (p.kind === 'stink') { g.globalAlpha *= .55; g.strokeStyle = '#a3a04a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(Math.sin(i * .9 + p.t * 5) * 5, -i * 4); g.stroke(); }
      else if (p.kind === 'puff') { g.globalAlpha *= .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      else if (p.kind === 'zzz') { g.rotate(-p.a); g.fillStyle = '#fff'; g.globalAlpha *= .9; g.font = `700 ${p.r}px "Baloo 2",sans-serif`; g.fillText('z', Math.sin(p.t * 2) * 6, 0); }
      else if (p.kind === 'note') { g.rotate(-p.a * .5); g.font = `700 ${p.r * 1.6}px sans-serif`; g.fillText('♪', 0, 0); }
      else { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      g.restore();
    }
    this.p = this.p.filter(p => p.t < p.life);
  }
}
