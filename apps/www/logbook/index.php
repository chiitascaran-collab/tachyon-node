<?php
// SPDX-License-Identifier: GPL-2.0-only — Station Log (14.6)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('Station Log', 'tachyon-logbook');
?>
<div class="grid" style="grid-template-columns:1fr 1fr">
<div class="card"><h2>My station</h2>
  <form class="row" id="st"><input name="callsign" placeholder="Call sign" required size="10"><input name="operator_name" placeholder="Name">
  <input name="grid" placeholder="Grid (e.g. FN31pr)" size="10"><input name="rig" placeholder="Radio"><input name="antenna" placeholder="Antenna">
  <input name="power_w" type="number" placeholder="Watts" style="width:6em"><button>Save</button></form></div>
<div class="card"><h2>Import and export</h2>
  <p class="muted">ADIF files from fldigi (File → Logs → Export ADIF), JS8Call (<code>~/.local/share/JS8Call/js8call_log.adi</code>), Pat or any logger.</p>
  <div class="row"><input type="file" id="adif" accept=".adi,.adif,.txt"><a href="api.php?format=adif"><button type="button" class="secondary">Export ADIF</button></a></div>
  <p id="impmsg" class="muted"></p></div>
</div>
<div class="card" style="margin-top:1rem"><h2>Log a contact</h2>
<form class="row" id="add">
  <input name="call" placeholder="Call" required size="10"><input name="qso_date" type="date" required><input name="time_on" type="time" step="1" required>
  <input name="freq" placeholder="MHz" size="9"><input name="mode" placeholder="Mode (SSB, CW, FT8…)" size="12">
  <input name="rst_sent" placeholder="RST sent" size="6"><input name="rst_rcvd" placeholder="RST rcvd" size="6">
  <input name="gridsquare" placeholder="Their grid" size="8"><input name="name" placeholder="Name"><input name="comment" placeholder="Comment">
  <button>Log</button> <button type="button" class="secondary" id="now">Now (UTC)</button></form></div>
<p id="stats" class="muted"></p>
<table><thead><tr><th>Date</th><th>UTC</th><th>Call</th><th>Band</th><th>MHz</th><th>Mode</th><th>Sent</th><th>Rcvd</th><th>Grid</th><th>Name</th><th>Source</th><th></th></tr></thead><tbody id="rows"></tbody></table>
<script>
const form = f => Object.fromEntries(new FormData(f));
async function load() {
  const d = await T.api('api.php');
  if (d.station) for (const [k, v] of Object.entries(d.station)) { const i = T.$('#st [name=' + k + ']'); if (i) i.value = v ?? ''; }
  T.$('#stats').textContent = `${d.stats.total} contacts · ${d.stats.calls} different stations · showing the newest 200`;
  T.$('#rows').innerHTML = d.rows.map(r => `<tr><td>${r.qso_date}</td><td>${r.time_on.slice(0, 5)}</td><td><b>${T.esc(r.call)}</b></td><td>${T.esc(r.band)}</td>
    <td>${r.freq_mhz ? (+r.freq_mhz).toFixed(3) : ''}</td><td>${T.esc(r.mode)}</td><td>${T.esc(r.rst_sent)}</td><td>${T.esc(r.rst_rcvd)}</td>
    <td>${T.esc(r.gridsquare)}</td><td>${T.esc(r.name)}</td><td class="muted">${T.esc(r.source)}</td><td><button class="secondary" data-del="${r.id}">✕</button></td></tr>`).join('');
}
T.$('#st').onsubmit = async e => { e.preventDefault(); await T.api('api.php', { action: 'station', station: form(e.target) }); load(); };
T.$('#add').onsubmit = async e => { e.preventDefault(); const r = await T.api('api.php', { action: 'add', qso: form(e.target) });
  if (!r.added) alert('Already in the log.'); e.target.reset(); load(); };
T.$('#now').onclick = () => { const n = new Date().toISOString(); T.$('#add [name=qso_date]').value = n.slice(0, 10); T.$('#add [name=time_on]').value = n.slice(11, 19); };
T.$('#adif').onchange = async e => { const t = await e.target.files[0].text(); const r = await T.api('api.php', { action: 'import', adif: t });
  T.$('#impmsg').textContent = `${r.records} contacts in the file, ${r.added} new.`; load(); };
T.$('#rows').onclick = async e => { const id = e.target.dataset.del; if (id && confirm('Delete this contact?')) { await T.api('api.php', { action: 'delete', id }); load(); } };
load();
</script>
<?php tachyon_page_foot();
