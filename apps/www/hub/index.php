<?php
// SPDX-License-Identifier: GPL-2.0-only — Tachyon Hub: the start page (14.2)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('Hub', 'tachyon-node');
$apps = [
  ['spaceweather', 'Space Weather', 'tachyon-spaceweather', 'Kp, solar flux, flares, solar wind and HF conditions'],
  ['oracle', 'AI Oracle', 'tachyon-oracle', 'Local GGUF models or Claude, Grok, Gemini, OpenAI and Kimi'],
  ['logbook', 'Station Log', 'tachyon-logbook', 'Contacts, ADIF import and export'],
  ['streams', 'Radio Streams', 'tachyon-radio-streams', 'Internet radio, scanners, nets and WebSDRs'],
  ['morse', 'Morse Trainer', 'tachyon-morse', 'Koch lessons, copy practice, text to CW'],
  ['nasa', 'NASA Data', 'tachyon-nasa-data', 'Picture of the day, solar events, asteroids'],
  ['exoplanets', 'Exoplanet Database', 'tachyon-exoplanets', 'Every confirmed planet, searchable offline'],
];
$upd = json_decode((string)@file_get_contents('/var/lib/tachyon-updates/status.json'), true);
?>
<div class="grid">
<?php foreach ($apps as [$dir, $name, $icon, $desc]): ?>
  <a class="card tile" href="/tachyon/<?= $dir ?>/"><img src="/tachyon/assets/icons/<?= $icon ?>.svg" alt=""><div><b><?= $name ?></b><div class="muted"><?= $desc ?></div></div></a>
<?php endforeach; ?>
</div>
<div class="grid" style="margin-top:1rem">
  <div class="card"><h2>Space weather now</h2><div id="wx" class="muted">Loading…</div></div>
  <div class="card"><h2>Tachyon Updates</h2><p class="muted"><?=
    $upd ? htmlspecialchars(($upd['updates'] ?? 0) ? $upd['updates'] . ' updates waiting · open Tachyon Updates from the menu' : 'Up to date')
         . ' · last check ' . htmlspecialchars($upd['checked'] ?? 'never')
         : 'Not checked yet' ?></p></div>
  <div class="card"><h2>Winlink email (Pat)</h2><p>Start Pat's mailbox in a terminal with <code>pat http</code>, then open <a href="http://localhost:8080/">localhost:8080</a>. First run: <code>pat configure</code> sets your call sign and grid.</p></div>
  <div class="card"><h2>Packet and APRS (Dire Wolf)</h2><p>Copy an example to your home folder and edit the call sign and sound device:
    <code>cp /usr/share/doc/direwolf/conf/direwolf.conf ~/</code> (or <code>sdr.conf</code> to receive APRS with an RTL-SDR), then run <code>direwolf</code>.</p></div>
  <div class="card"><h2>Radio programs</h2><p class="muted">From the menu, <b>Tachyon Node → Radio and Comms</b>: SDR++, fldigi, flrig, JS8Call, Gpredict. Space: Stellarium and the Science Workbench.</p></div>
  <div class="card"><h2>Before you transmit</h2><p class="muted">Receiving is open to everyone. Transmitting needs an amateur licence for your country, and the band and power it allows.</p></div>
</div>
<script>
T.api('/tachyon/spaceweather/api.php?hours=3').then(d => { const L = k => d.latest[k] ? (+d.latest[k].value) : null;
  T.$('#wx').innerHTML = `Kp <b>${L('kp')?.toFixed(1) ?? '—'}</b> · Solar flux <b>${L('sfi')?.toFixed(0) ?? '—'}</b> · Wind <b>${L('sw_speed')?.toFixed(0) ?? '—'}</b> km/s · Bz <b>${L('sw_bz')?.toFixed(1) ?? '—'}</b> nT`; })
 .catch(e => T.$('#wx').textContent = e.message);
</script>
<?php tachyon_page_foot();
