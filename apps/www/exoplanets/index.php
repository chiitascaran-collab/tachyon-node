<?php
// SPDX-License-Identifier: GPL-2.0-only — Exoplanet Database (14.5)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('Exoplanet Database', 'tachyon-exoplanets');
?>
<p class="muted" id="stats">Loading…</p>
<form class="row" id="f">
  <input name="search" placeholder="Planet or star (e.g. TRAPPIST)">
  <select name="method" id="method"><option value="">Any method</option></select>
  <input name="year_from" type="number" placeholder="From year" style="width:8em">
  <input name="max_dist" type="number" placeholder="Max distance (pc)" style="width:11em">
  <label><input type="checkbox" name="earthlike" value="1"> Earth-sized, temperate</label>
  <button>Search</button> <a id="csv" href="#">Download CSV</a>
</form>
<div class="card"><h2>Discoveries per year</h2><canvas id="years"></canvas></div>
<table><thead><tr><th>Planet</th><th>Star</th><th>Method</th><th>Year</th><th>Radius (R⊕)</th><th>Mass (M⊕)</th><th>Period (d)</th><th>Temp (K)</th><th>Distance (pc)</th></tr></thead><tbody id="rows"></tbody></table>
<p class="muted">Source: NASA Exoplanet Archive, Planetary Systems Composite Parameters. This research uses the NASA Exoplanet Archive, operated by Caltech under contract with NASA.</p>
<script>
const n = (v, d = 2) => v === null || v === undefined ? '' : (+v).toFixed(d);
async function stats() {
  const s = await T.api('api.php?stats=1');
  T.$('#stats').textContent = `${s.total.toLocaleString()} confirmed planets · last refreshed ${s.synced ?? 'never'}`;
  T.$('#method').innerHTML += s.byMethod.map(m => `<option>${T.esc(m.m)}</option>`).join('');
  T.chart(T.$('#years'), s.byYear.map(r => [+r.y, +r.n]), { min: 0 });
}
async function search(e) {
  e && e.preventDefault();
  const p = new URLSearchParams(new FormData(T.$('#f')));
  T.$('#csv').href = 'api.php?format=csv&' + p;
  const d = await T.api('api.php?' + p);
  T.$('#rows').innerHTML = d.rows.map(r => `<tr><td>${T.esc(r.pl_name)}</td><td>${T.esc(r.hostname)}</td><td>${T.esc(r.discoverymethod)}</td>
    <td>${r.disc_year ?? ''}</td><td>${n(r.pl_rade)}</td><td>${n(r.pl_bmasse)}</td><td>${n(r.pl_orbper)}</td><td>${n(r.pl_eqt, 0)}</td><td>${n(r.sy_dist, 1)}</td></tr>`).join('');
}
T.$('#f').onsubmit = search; stats().then(search).catch(e => T.$('#stats').textContent = 'No data yet: ' + e.message + ' (run sudo systemctl start tachyon-exoplanets-sync)');
</script>
<?php tachyon_page_foot();
