<?php
// SPDX-License-Identifier: GPL-2.0-only — Station Log: contacts, station profile, ADIF import/export (14.6)
require '/usr/share/tachyon/lib/tachyon.php';
$db = tachyon_db();
$COLS = ['call','qso_date','time_on','time_off','band','freq_mhz','mode','submode','rst_sent','rst_rcvd',
         'gridsquare','name','qth','country','dxcc','comment'];

function band_for(float $mhz): ?string {
    $b = [[1.8,2,'160m'],[3.5,4,'80m'],[5.3,5.45,'60m'],[7,7.3,'40m'],[10.1,10.15,'30m'],[14,14.35,'20m'],[18.068,18.168,'17m'],
          [21,21.45,'15m'],[24.89,24.99,'12m'],[28,29.7,'10m'],[50,54,'6m'],[144,148,'2m'],[222,225,'1.25m'],[420,450,'70cm']];
    foreach ($b as [$lo, $hi, $n]) if ($mhz >= $lo && $mhz <= $hi) return $n;
    return null;
}
function norm_date(string $d): string { $d = preg_replace('/\D/', '', $d); return substr($d, 0, 4) . '-' . substr($d, 4, 2) . '-' . substr($d, 6, 2); }
function norm_time(string $t): string { $t = str_pad(preg_replace('/\D/', '', $t), 6, '0'); return substr($t, 0, 2) . ':' . substr($t, 2, 2) . ':' . substr($t, 4, 2); }

/** Insert one contact from ADIF-style fields; returns 1 if new, 0 if it was already logged. */
function save_qso(array $f, string $source): int {
    global $db, $COLS;
    $f = array_change_key_case($f, CASE_LOWER);
    if (isset($f['freq']) && !isset($f['freq_mhz'])) $f['freq_mhz'] = $f['freq'];
    unset($f['freq']);
    if (empty($f['call']) || empty($f['qso_date']) || empty($f['time_on'])) return 0;
    $f['call'] = strtoupper(trim($f['call']));
    $f['qso_date'] = norm_date($f['qso_date']);
    $f['time_on'] = norm_time($f['time_on']);
    if (!empty($f['time_off'])) $f['time_off'] = norm_time($f['time_off']);
    if (empty($f['band']) && !empty($f['freq_mhz'])) $f['band'] = band_for((float)$f['freq_mhz']);
    if (!empty($f['band'])) $f['band'] = strtolower($f['band']);
    if (!empty($f['mode'])) $f['mode'] = strtoupper($f['mode']);
    $row = []; $extra = [];
    foreach ($f as $k => $v) { if (in_array($k, $COLS, true)) $row[$k] = $v === '' ? null : $v; elseif ($k !== 'id') $extra[$k] = $v; }
    $row['source'] = $source;
    $row['adif_extra'] = $extra ? json_encode($extra) : null;
    $row['station_id'] = $db->query('SELECT id FROM stations WHERE is_default LIMIT 1')->fetchColumn() ?: null;
    $keys = array_keys($row);
    $st = $db->prepare('INSERT IGNORE INTO qsos (`' . implode('`,`', $keys) . '`) VALUES (' . rtrim(str_repeat('?,', count($keys)), ',') . ')');
    $st->execute(array_values($row));
    return $st->rowCount();
}

/** Parse ADIF text: <FIELD:len[:type]>value ... <EOR> */
function parse_adif(string $text): array {
    $pos = stripos($text, '<eoh>');
    if ($pos !== false) $text = substr($text, $pos + 5);
    $recs = []; $cur = []; $i = 0; $n = strlen($text);
    while (($lt = strpos($text, '<', $i)) !== false) {
        $gt = strpos($text, '>', $lt); if ($gt === false) break;
        $tag = substr($text, $lt + 1, $gt - $lt - 1); $i = $gt + 1;
        $parts = explode(':', $tag);
        $name = strtolower(trim($parts[0]));
        if ($name === 'eor') { if ($cur) $recs[] = $cur; $cur = []; continue; }
        if (isset($parts[1]) && ctype_digit($parts[1])) { $cur[$name] = substr($text, $i, (int)$parts[1]); $i += (int)$parts[1]; }
    }
    return $recs;
}

function adif_field(string $k, $v): string { $v = (string)$v; return '<' . strtoupper($k) . ':' . strlen($v) . '>' . $v . ' '; }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    tachyon_require_api_write();
    $in = tachyon_input();
    switch ($in['action'] ?? '') {
        case 'add':
            tachyon_json(['added' => save_qso($in['qso'] ?? [], 'manual')]);
        case 'import':
            $recs = parse_adif((string)($in['adif'] ?? ''));
            $new = 0; foreach ($recs as $r) $new += save_qso($r, 'adif-import');
            tachyon_json(['records' => count($recs), 'added' => $new]);
        case 'delete':
            $db->prepare('DELETE FROM qsos WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
            tachyon_json(['ok' => true]);
        case 'station':
            $s = $in['station'] ?? [];
            $db->exec('UPDATE stations SET is_default = FALSE');
            $db->prepare('INSERT INTO stations (callsign, operator_name, grid, rig, antenna, power_w, is_default) VALUES (?,?,?,?,?,?,TRUE)')
               ->execute([strtoupper(trim($s['callsign'] ?? '')), $s['operator_name'] ?? null, $s['grid'] ?? null,
                          $s['rig'] ?? null, $s['antenna'] ?? null, ($s['power_w'] ?? '') === '' ? null : (int)$s['power_w']]);
            tachyon_json(['ok' => true]);
    }
    tachyon_json(['error' => 'unknown action'], 400);
}

tachyon_require_local();
if (($_GET['format'] ?? '') === 'adif') {
    header('Content-Type: text/plain; charset=utf-8');
    header('Content-Disposition: attachment; filename="tachyon-log-' . gmdate('Ymd') . '.adi"');
    echo "Tachyon Node Station Log export\n" . adif_field('adif_ver', '3.1.4') . adif_field('programid', 'Tachyon Station Log') . "<EOH>\n";
    foreach ($db->query('SELECT * FROM qsos ORDER BY qso_date, time_on') as $q) {
        $line = '';
        foreach ($COLS as $c) {
            if ($q[$c] === null || $q[$c] === '') continue;
            $v = $q[$c];
            if ($c === 'qso_date') $v = str_replace('-', '', $v);
            if ($c === 'time_on' || $c === 'time_off') $v = str_replace(':', '', $v);
            $line .= adif_field($c === 'freq_mhz' ? 'freq' : $c, $v);
        }
        foreach (json_decode($q['adif_extra'] ?? 'null', true) ?? [] as $k => $v) $line .= adif_field($k, $v);
        echo $line . "<EOR>\n";
    }
    exit;
}
$station = $db->query('SELECT * FROM stations WHERE is_default LIMIT 1')->fetch() ?: null;
$rows = $db->query('SELECT id, `call`, qso_date, time_on, band, freq_mhz, mode, rst_sent, rst_rcvd, gridsquare, name, comment, source
                    FROM qsos ORDER BY qso_date DESC, time_on DESC LIMIT 200')->fetchAll();
$stats = $db->query('SELECT COUNT(*) total, COUNT(DISTINCT `call`) calls, COUNT(DISTINCT dxcc) dxcc FROM qsos')->fetch();
tachyon_json(['station' => $station, 'rows' => $rows, 'stats' => $stats]);
