<?php
// SPDX-License-Identifier: GPL-2.0-only — Space Weather: readings for the charts (14.3)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
$hours = max(1, min(24 * 30, (int)($_GET['hours'] ?? 24)));
$db = tachyon_db();
$out = ['latest' => [], 'series' => [], 'alerts' => []];
foreach (['kp', 'sfi', 'xray_flux', 'proton_10mev', 'sw_speed', 'sw_density', 'sw_bz', 'sw_bt'] as $m) {
    $st = $db->prepare('SELECT UNIX_TIMESTAMP(observed_at) t, value v FROM spacewx
                         WHERE metric = ? AND observed_at > UTC_TIMESTAMP() - INTERVAL ? HOUR ORDER BY observed_at');
    $st->execute([$m, $m === 'sfi' ? max($hours, 24 * 30) : $hours]);
    $rows = $st->fetchAll(PDO::FETCH_NUM);
    $out['series'][$m] = array_map(fn($r) => [(int)$r[0], (float)$r[1]], $rows);
    $l = $db->prepare('SELECT observed_at, value FROM spacewx WHERE metric = ? ORDER BY observed_at DESC LIMIT 1');
    $l->execute([$m]);
    $out['latest'][$m] = $l->fetch() ?: null;
}
$out['alerts'] = $db->query('SELECT issued_at, message FROM spacewx_alerts ORDER BY issued_at DESC LIMIT 10')->fetchAll();
tachyon_json($out);
