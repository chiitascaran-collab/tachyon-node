// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Loss chart: training and evaluation loss by step, with a crosshair and a table view.
'use strict';
/* exported lossChart */
/* global esc */
function lossChart(box, steps, evals) {
  if (steps.length + evals.length < 2) { box.innerHTML = '<p class="muted">The chart appears after the first steps.</p>'; return; }
  const W = Math.max(360, box.clientWidth || 700); const H = 240;
  const m = { l: 46, r: 92, t: 12, b: 30 };
  // Average neighbouring steps so long runs stay readable.
  const every = Math.max(1, Math.ceil(steps.length / 200));
  const line = [];
  for (let i = 0; i < steps.length; i += every) { const g = steps.slice(i, i + every); line.push([g[g.length - 1][0], g.reduce((s, x) => s + x[1], 0) / g.length]); }
  const all = [...line, ...evals];
  const maxX = Math.max(...all.map((d) => d[0]), 1);
  const top = Math.max(...all.map((d) => d[1]), 1e-6);
  const unit = 10 ** Math.floor(Math.log10(top / 4));
  const tick = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((u) => top / u <= 5);
  const maxY = Math.ceil(top / tick) * tick;
  const x = (v) => m.l + (v / maxX) * (W - m.l - m.r);
  const y = (v) => H - m.b - (v / maxY) * (H - m.t - m.b);
  const path = (d) => d.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
  const num = (v) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(3));
  const tickNum = (v) => Number(v.toPrecision(6)).toString();
  let grid = '';
  for (let v = 0; v <= maxY + tick / 2; v += tick) grid += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${tickNum(v)}</text>`;
  const xs = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxX * f)))];
  const ends = [line.length && ['Training', line.at(-1), 'train'], evals.length && ['Evaluation', evals.at(-1), 'eval']].filter(Boolean).map(([n, p, c]) => ({ n, p, c, ly: y(p[1]) }));
  if (ends.length === 2 && Math.abs(ends[0].ly - ends[1].ly) < 15) { const [a, b] = ends[0].ly <= ends[1].ly ? ends : [ends[1], ends[0]]; const mid = Math.min((a.ly + b.ly) / 2, H - m.b - 8); a.ly = mid - 8; b.ly = mid + 8; }
  box.innerHTML = `
    <div class="legend"><span><i class="key train"></i>Training loss</span>${evals.length ? '<span><i class="key eval"></i>Evaluation loss</span>' : ''}<span class="muted">Lower is better</span></div>
    <div class="plot"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Loss by training step. The table below has the values.">
      ${grid}${xs.map((v) => `<text x="${x(v)}" y="${H - 10}" text-anchor="middle">${v}</text>`).join('')}
      <path class="line train" d="${path(line)}"/><path class="line eval" d="${path(evals)}"/>
      ${evals.length <= 30 ? evals.map((p) => `<circle class="dot-mark eval" cx="${x(p[0])}" cy="${y(p[1])}" r="4"/>`).join('') : ''}
      ${ends.map((e) => `<text class="end" x="${x(e.p[0]) + 9}" y="${e.ly + 4}">${e.n}</text>`).join('')}
      <line class="cross" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0" visibility="hidden"/>
      <rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/>
    </svg><div class="tip" hidden></div></div>
    <details class="more"><summary>Show as a table</summary><div class="table-wrap"><table><thead><tr><th>Step</th><th>Evaluation loss</th></tr></thead><tbody>${evals.map((p) => `<tr><td>${p[0]}</td><td>${num(p[1])}</td></tr>`).join('') || '<tr><td colspan="2">No evaluation data</td></tr>'}</tbody></table><table><thead><tr><th>Step</th><th>Training loss</th></tr></thead><tbody>${line.map((p) => `<tr><td>${p[0]}</td><td>${num(p[1])}</td></tr>`).join('')}</tbody></table></div></details>`;
  const svg = box.querySelector('svg'); const cross = box.querySelector('.cross'); const tip = box.querySelector('.tip');
  const near = (d, v) => d.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a));
  const hit = box.querySelector('.hit');
  hit.onpointermove = (e) => {
    const r = svg.getBoundingClientRect();
    const v = (((e.clientX - r.left) * (W / r.width) - m.l) / (W - m.l - m.r)) * maxX;
    const t = line.length ? near(line, v) : near(evals, v);
    const ev = evals.length ? near(evals, v) : null;
    cross.setAttribute('x1', x(t[0])); cross.setAttribute('x2', x(t[0])); cross.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.innerHTML = `<strong>Step ${esc(t[0])}</strong>${line.length ? `<br><i class="key train"></i>Training ${num(t[1])}` : ''}${ev ? `<br><i class="key eval"></i>Evaluation ${num(ev[1])}${ev[0] !== t[0] ? ` (step ${ev[0]})` : ''}` : ''}`;
    const px = x(t[0]) * (r.width / W);
    tip.style.left = `${px > r.width / 2 ? px - tip.offsetWidth - 10 : px + 10}px`;
  };
  hit.onpointerleave = () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
}
