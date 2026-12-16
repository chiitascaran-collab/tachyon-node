<?php
// SPDX-License-Identifier: GPL-2.0-only — NASA Data (14.4)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('NASA Data', 'tachyon-nasa-data');
?>
<div class="card" id="keybox"><h2>API key</h2>
  <p class="muted" id="keymsg"></p>
  <div class="row"><input id="key" type="password" placeholder="Your key from api.nasa.gov" size="44"><button id="savekey">Save</button></div></div>
<div class="grid" style="grid-template-columns:2fr 1fr;margin-top:1rem">
  <div class="card"><h2>Astronomy Picture of the Day</h2><div id="apod">Loading…</div></div>
  <div class="card"><h2>Solar events, last 7 days (DONKI)</h2><div id="donki">Loading…</div></div>
</div>
<div class="card" style="margin-top:1rem"><h2>Near-Earth asteroids passing in the next 3 days</h2>
  <table><thead><tr><th>Name</th><th>Closest (UTC)</th><th>Miss distance (lunar)</th><th>Size (m)</th><th>Hazard</th></tr></thead><tbody id="neo"></tbody></table></div>
<script>
const day = o => new Date(Date.now() + o * 864e5).toISOString().slice(0, 10);
async function keyStatus() { const s = await T.api('api.php?action=key_status');
  T.$('#keymsg').textContent = s.demo ? 'Using DEMO_KEY (about 30 requests an hour). A free personal key is at api.nasa.gov.' : 'Your personal key is saved (encrypted).'; }
T.$('#savekey').onclick = async () => { await T.api('api.php', { action: 'save_key', key: T.$('#key').value }); T.$('#key').value = ''; keyStatus(); };
async function apod() { try { const d = (await T.api('api.php?endpoint=apod')).data;
  T.$('#apod').innerHTML = `<h3>${T.esc(d.title)}</h3>` + (d.media_type === 'image'
    ? `<a href="${T.esc(d.hdurl || d.url)}" target="_blank"><img src="${T.esc(d.url)}" style="max-width:100%;border-radius:6px"></a>`
    : `<p><a href="${T.esc(d.url)}" target="_blank">Open today's video</a></p>`) + `<p>${T.esc(d.explanation)}</p><p class="muted">${T.esc(d.copyright || 'Public domain')} · ${T.esc(d.date)}</p>`;
  } catch (e) { T.$('#apod').textContent = e.message; } }
async function donki() { const q = `&startDate=${day(-7)}&endDate=${day(0)}`; try {
  const [f, c, g] = await Promise.all(['flr', 'cme', 'gst'].map(e => T.api('api.php?endpoint=' + e + q)));
  const li = (a, fn) => (a.data || []).slice(-8).reverse().map(fn).join('') || '<li class="muted">none</li>';
  T.$('#donki').innerHTML = `<h3>Flares</h3><ul>${li(f, x => `<li>${T.esc(x.classType)} · ${T.esc(x.peakTime)}</li>`)}</ul>
    <h3>CMEs</h3><ul>${li(c, x => `<li>${T.esc(x.startTime)}${x.note ? ' — ' + T.esc(x.note.slice(0, 90)) : ''}</li>`)}</ul>
    <h3>Geomagnetic storms</h3><ul>${li(g, x => `<li>${T.esc(x.startTime)} · max Kp ${T.esc(Math.max(...(x.allKpIndex || []).map(k => k.kpIndex), 0))}</li>`)}</ul>`;
  } catch (e) { T.$('#donki').textContent = e.message; } }
async function neo() { try { const d = (await T.api(`api.php?endpoint=neo&start_date=${day(0)}&end_date=${day(3)}`)).data;
  const rows = Object.values(d.near_earth_objects || {}).flat().map(o => ({ o, a: o.close_approach_data[0] }))
    .sort((x, y) => x.a.epoch_date_close_approach - y.a.epoch_date_close_approach);
  T.$('#neo').innerHTML = rows.map(({ o, a }) => `<tr><td>${T.esc(o.name)}</td><td>${T.esc(a.close_approach_date_full)}</td>
    <td>${(+a.miss_distance.lunar).toFixed(1)}</td><td>${o.estimated_diameter.meters.estimated_diameter_min.toFixed(0)}–${o.estimated_diameter.meters.estimated_diameter_max.toFixed(0)}</td>
    <td class="${o.is_potentially_hazardous_asteroid ? 'warn' : ''}">${o.is_potentially_hazardous_asteroid ? 'Potentially hazardous' : '—'}</td></tr>`).join('');
  } catch (e) { T.$('#neo').innerHTML = `<tr><td colspan="5">${T.esc(e.message)}</td></tr>`; } }
keyStatus(); apod(); donki(); neo();
</script>
<?php tachyon_page_foot();
