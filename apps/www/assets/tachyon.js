// SPDX-License-Identifier: GPL-2.0-only — Tachyon apps shared script
'use strict';
const T = {
  async api(url, body) {
    const opt = body === undefined ? {} : {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Tachyon': '1' } };
    const r = await fetch(url, opt);
    const d = await r.json().catch(() => ({ error: 'bad answer (' + r.status + ')' }));
    if (!r.ok || d.error) throw new Error(d.error || ('HTTP ' + r.status));
    return d;
  },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  $(sel) { return document.querySelector(sel); },
  // Tiny line chart on a <canvas>: points = [[t, v], ...]
  chart(canvas, points, opts = {}) {
    const c = canvas.getContext('2d'), w = canvas.width = canvas.clientWidth * devicePixelRatio,
          h = canvas.height = canvas.clientHeight * devicePixelRatio;
    c.clearRect(0, 0, w, h);
    if (points.length < 2) return;
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = opts.min ?? Math.min(...ys), y1 = opts.max ?? Math.max(...ys);
    if (opts.log) { y0 = Math.log10(Math.max(y0, 1e-9)); y1 = Math.log10(Math.max(y1, 1e-9)); }
    if (y1 === y0) y1 = y0 + 1;
    c.strokeStyle = opts.color || '#39c5cf'; c.lineWidth = 2 * devicePixelRatio; c.beginPath();
    points.forEach(([x, y], i) => {
      const yy = opts.log ? Math.log10(Math.max(y, 1e-9)) : y;
      const px = (x - x0) / (x1 - x0 || 1) * w, py = h - (yy - y0) / (y1 - y0) * h;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    });
    c.stroke();
  }
};
