<?php
// SPDX-License-Identifier: GPL-2.0-only — Radio Streams (14.7)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('Radio Streams', 'tachyon-radio-streams');
?>
<div class="card"><div class="row"><b id="playing">Nothing playing</b><audio id="player" controls style="flex:1"></audio></div></div>
<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:1rem">
<div class="card"><h2>My stations</h2><div id="saved"></div>
  <h2>Add a stream by address</h2>
  <form class="row" id="add"><input name="name" placeholder="Name" required><input name="url" placeholder="https://…/stream.mp3" required size="30">
  <select name="kind"><option value="broadcast">Broadcast</option><option value="scanner">Scanner</option><option value="ham-net">Ham net / repeater</option><option value="websdr">WebSDR (opens page)</option><option value="other">Other</option></select>
  <button>Save</button></form>
  <p class="muted">Scanner feeds and repeater audio usually come from services that publish their own stream address. WebSDR receivers are web pages: they open in a new tab.</p></div>
<div class="card"><h2>Find internet radio</h2>
  <form class="row" id="find"><input name="search" placeholder="Station name"><input name="tag" placeholder="Tag (news, jazz, scanner…)" size="14">
  <input name="country" placeholder="Country (US)" size="6"><button>Search</button></form>
  <p class="muted">Directory: Radio Browser (radio-browser.info), run by volunteers.</p><div id="results"></div></div>
</div>
<script>
const player = T.$('#player');
function play(name, url, kind) {
  if (kind === 'websdr') { window.open(url, '_blank', 'noopener'); return; }
  player.src = url; player.play().catch(e => T.$('#playing').textContent = 'Could not play: ' + e.message);
  T.$('#playing').textContent = name;
}
const item = (s, saved) => `<div class="row"><button class="secondary" data-play='${T.esc(JSON.stringify([s.name, s.url, s.kind || 'broadcast']))}'>▶</button>
  <span style="flex:1">${T.esc(s.name)} <span class="muted">${T.esc([s.country, s.codec, s.bitrate ? s.bitrate + ' kbps' : '', s.kind].filter(Boolean).join(' · '))}</span></span>
  ${saved ? `<button class="secondary" data-del="${s.id}">✕</button>` : `<button class="secondary" data-save='${T.esc(JSON.stringify(s))}'>☆ Save</button>`}</div>`;
async function load() { const d = await T.api('api.php'); T.$('#saved').innerHTML = d.saved.map(s => item(s, true)).join('') || '<p class="muted">No saved stations yet.</p>'; }
document.body.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.play) play(...JSON.parse(b.dataset.play));
  if (b.dataset.save) { await T.api('api.php', { action: 'save', ...JSON.parse(b.dataset.save) }); load(); }
  if (b.dataset.del) { await T.api('api.php', { action: 'delete', id: b.dataset.del }); load(); }
});
T.$('#add').onsubmit = async e => { e.preventDefault(); await T.api('api.php', { action: 'save', ...Object.fromEntries(new FormData(e.target)) }); e.target.reset(); load(); };
T.$('#find').onsubmit = async e => { e.preventDefault(); T.$('#results').textContent = 'Searching…';
  try { const d = await T.api('api.php?' + new URLSearchParams(new FormData(e.target)));
    T.$('#results').innerHTML = d.results.map(s => item(s, false)).join('') || '<p class="muted">No stations found.</p>'; }
  catch (err) { T.$('#results').textContent = err.message; } };
load();
</script>
<?php tachyon_page_foot();
