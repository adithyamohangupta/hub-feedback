// The live map: every person is one dot. Right of the line means the target was met.
// Items: { id, tag, u (0 worst to 1 best, null = not part of this view), ok, warn }
const calm = matchMedia('(prefers-reduced-motion:reduce)');
export class Swarm {
  constructor(pick, hover) {
    this.el = document.createElement('canvas'); this.el.setAttribute('role', 'img'); this.g = this.el.getContext('2d');
    this.dots = new Map(); this.sel = null; this.line = true; this.raf = 0; this.W = 0;
    const at = e => { const b = this.el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, far = this.r + 12; for (const d of this.dots.values()) { if (d.u == null) continue; const n = Math.hypot(d.x - x, d.y - y); if (n < far) { far = n; best = d; } } return best; };
    if (pick) this.el.addEventListener('click', e => { const d = at(e); if (d) pick(d.id); });
    if (hover) this.el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const d = at(e), id = d ? d.id : null; this.el.style.cursor = d ? 'pointer' : ''; if (id && id !== this.sel) hover(id); });
    new ResizeObserver(() => { if (this.el.clientWidth && Math.abs(this.el.clientWidth - this.W) > 1) { this.plan(); this.dots.forEach(d => { d.x = d.tx; d.y = d.ty; }); this.run(); } }).observe(this.el);
  }
  // burst: the dots start together and fly to their places
  set(items, { line = true, burst = false, label = '' } = {}) {
    this.line = line; this.el.setAttribute('aria-label', label); const keep = new Set(items.map(i => i.id));
    for (const id of this.dots.keys()) if (!keep.has(id)) this.dots.delete(id);
    items.forEach((i, n) => { const d = this.dots.get(i.id) || { x: null, vx: 0, vy: 0, a: 0, ok: 0 }; Object.assign(d, i, { n, good: i.ok }); if (burst) d.x = null; this.dots.set(i.id, d); });
    this.plan(); this.t0 = performance.now(); this.run();
  }
  plan() {
    const W = this.W = this.el.clientWidth, H = this.H = this.el.clientHeight; if (!W) return;
    const k = Math.min(devicePixelRatio || 1, 2); this.el.width = W * k; this.el.height = H * k; this.g.setTransform(k, 0, 0, k, 0, 0);
    const D = [...this.dots.values()].filter(d => d.u != null).sort((a, b) => b.u - a.u), r = this.r = Math.max(8, Math.min(19, Math.sqrt(W * H * .2 / Math.max(1, D.length) / Math.PI))), c = W / 2, step = r * .6, put = [];
    const cand = []; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) cand.push([i * step, j * step, Math.abs(i) * 2.4 + Math.abs(j)]); cand.sort((a, b) => a[2] - b[2]);
    for (const d of D) {
      const x0 = r + 4 + d.u * (W - 2 * r - 8); let spot = null;
      for (const [dx, dy] of cand) { // nearest free place on the right side of the line
        const x = x0 + dx, y = H / 2 + dy; if (x < r + 2 || x > W - r - 2 || y < r + 2 || y > H - r - 2) continue;
        if (this.line && (d.good ? x < c + r + 4 : x > c - r - 4)) continue;
        if (put.some(p => (p.tx - x) ** 2 + (p.ty - y) ** 2 < (2 * r + 2) ** 2)) continue; spot = [x, y]; break;
      }
      [d.tx, d.ty] = spot || [x0, H / 2]; put.push(d);
    }
    for (const d of this.dots.values()) { if (d.u == null) { d.tx = d.x == null ? c : d.x; d.ty = H + 30; } if (d.x == null) { d.x = calm.matches ? d.tx : c; d.y = calm.matches ? d.ty : H + 20; d.vx = (d.n * 37 % 21 - 10) * .7; d.vy = -8 - d.n % 5; } }
  }
  run() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(t) {
    let live = false;
    for (const d of this.dots.values()) {
      const go = t - this.t0 > d.n * 9, a = d.u == null ? 0 : 1;
      if (calm.matches) { d.x = d.tx; d.y = d.ty; d.a = a; d.ok = d.good ? 1 : 0; continue; }
      if (!go) { live = true; continue; }
      d.vx = (d.vx + (d.tx - d.x) * .035) * .82; d.vy = (d.vy + (d.ty - d.y) * .035) * .82; d.x += d.vx; d.y += d.vy; d.a += (a - d.a) * .14; d.ok += ((d.good ? 1 : 0) - d.ok) * .12;
      if (Math.abs(d.vx) + Math.abs(d.vy) > .02 || Math.abs(d.tx - d.x) + Math.abs(d.ty - d.y) > .4 || Math.abs(a - d.a) > .01) live = true;
    }
    this.draw(); if (live && this.el.isConnected) this.run();
  }
  draw() {
    const g = this.g, { W, H, r } = this; g.clearRect(0, 0, W, H); if (!W) return;
    if (this.line) { const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#ffffff00'); l.addColorStop(.2, '#ffffff'); l.addColorStop(.8, '#ffffff'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(W / 2 - 1, 0, 2, H); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.max(9, r * .74)}px Manrope,Arial,sans-serif`;
    const mix = (a, b, k) => Math.round(a + (b - a) * k);
    for (const d of this.dots.values()) {
      if (d.a < .02 || d.x == null) continue; g.globalAlpha = d.a; const on = d.id === this.sel, R = on ? r * 1.22 : r;
      g.fillStyle = `rgb(${mix(255, 116, d.ok)},${mix(111, 214, d.ok)},${mix(163, 165, d.ok)})`; g.beginPath(); g.arc(d.x, d.y, R, 0, 7); g.fill();
      if (on || d.warn) { g.lineWidth = 2.5; g.strokeStyle = on ? '#fff' : '#ffc27a'; g.beginPath(); g.arc(d.x, d.y, R + 3.5, 0, 7); g.stroke(); }
      if (r >= 11) { g.fillStyle = '#240a1d'; g.fillText(d.tag, d.x, d.y + .5); }
    }
    g.globalAlpha = 1;
  }
  focus(id) { this.sel = id; this.draw(); }
}
