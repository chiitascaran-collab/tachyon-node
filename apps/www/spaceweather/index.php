<?php
// SPDX-License-Identifier: GPL-2.0-only — Space Weather (14.3)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('Space Weather', 'tachyon-spaceweather');
?>
<p class="muted">Data: NOAA Space Weather Prediction Center, refreshed every 10 minutes. Times are UTC.
  <select id="hours"><option value="6">6 hours</option><option value="24" selected>24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></p>
<div class="grid" id="now"></div>
<h2>HF conditions (rule of thumb)</h2><p id="hf" class="card"></p>
<div class="grid">
  <div class="card"><h2>Planetary K index</h2><canvas id="c-kp"></canvas></div>
  <div class="card"><h2>X-ray flux (log)</h2><canvas id="c-xray_flux"></canvas></div>
  <div class="card"><h2>Solar wind speed (km/s)</h2><canvas id="c-sw_speed"></canvas></div>
  <div class="card"><h2>IMF Bz (nT)</h2><canvas id="c-sw_bz"></canvas></div>
  <div class="card"><h2>Protons ≥10 MeV (log)</h2><canvas id="c-proton_10mev"></canvas></div>
  <div class="card"><h2>Solar flux 10.7 cm (30 days)</h2><canvas id="c-sfi"></canvas></div>
</div>
<h2>Alerts, watches and warnings</h2><div id="alerts"></div>
<script>
function flareClass(f) { if (!f) return '—'; const s = [['X',1e-4],['M',1e-5],['C',1e-6],['B',1e-7],['A',1e-8]];
  for (const [c, v] of s) if (f >= v) return c + (f / v).toFixed(1); return 'A0'; }
async function load() {
  const d = await T.api('api.php?hours=' + T.$('#hours').value), L = k => d.latest[k] ? +d.latest[k].value : null;
  const kp = L('kp'), sfi = L('sfi'), x = L('xray_flux'), bz = L('sw_bz'), v = L('sw_speed'), p = L('proton_10mev');
  const tile = (n, val, cls = '') => `<div class="card"><div class="muted">${n}</div><div class="big ${cls}">${val}</div></div>`;
  T.$('#now').innerHTML = tile('Kp', kp?.toFixed(1) ?? '—', kp >= 5 ? 'bad' : kp >= 4 ? 'warn' : 'good')
    + tile('Solar flux', sfi?.toFixed(0) ?? '—') + tile('X-ray', flareClass(x), x >= 1e-5 ? 'bad' : x >= 1e-6 ? 'warn' : 'good')
    + tile('Bz nT', bz?.toFixed(1) ?? '—', bz <= -10 ? 'bad' : bz < 0 ? 'warn' : 'good')
    + tile('Wind km/s', v?.toFixed(0) ?? '—') + tile('Protons pfu', p?.toFixed(2) ?? '—', p >= 10 ? 'bad' : 'good');
  let hf = [];
  hf.push(sfi >= 150 ? 'High solar flux: 10–15 m likely open in daylight.' : sfi >= 100 ? 'Moderate flux: 15–20 m good by day.' : 'Low flux: favour 20–40 m.');
  if (kp >= 5) hf.push('Geomagnetic storm: high-latitude paths degraded, aurora possible on VHF.');
  else if (kp >= 4) hf.push('Unsettled field: expect noisier, fading signals.');
  if (x >= 1e-5) hf.push('M/X flare in progress: sunlit-side HF blackout possible.');
  if (p >= 10) hf.push('Radiation storm: polar cap absorption on polar paths.');
  T.$('#hf').textContent = hf.join(' ');
  for (const k of Object.keys(d.series)) { const c = T.$('#c-' + k); if (c) T.chart(c, d.series[k], { log: /xray|proton/.test(k), min: k === 'kp' ? 0 : undefined, max: k === 'kp' ? 9 : undefined }); }
  T.$('#alerts').innerHTML = d.alerts.map(a => `<details class="card"><summary>${T.esc(a.issued_at)} UTC</summary><pre>${T.esc(a.message)}</pre></details>`).join('') || '<p class="muted">No alerts stored yet.</p>';
}
T.$('#hours').onchange = load; load(); setInterval(load, 300000);
</script>
<?php tachyon_page_foot();
