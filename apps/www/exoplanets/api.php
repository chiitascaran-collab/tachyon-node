<?php
// SPDX-License-Identifier: GPL-2.0-only — Exoplanet Database queries (14.5)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
$db = tachyon_db('tachyon_exoplanets');
$q = $_GET;
if (($q['stats'] ?? '') === '1') {
    tachyon_json([
        'total'    => (int)$db->query('SELECT COUNT(*) FROM planets')->fetchColumn(),
        'synced'   => $db->query('SELECT MAX(synced_at) FROM sync_log')->fetchColumn(),
        'byYear'   => $db->query('SELECT disc_year y, COUNT(*) n FROM planets WHERE disc_year IS NOT NULL GROUP BY disc_year ORDER BY disc_year')->fetchAll(),
        'byMethod' => $db->query('SELECT discoverymethod m, COUNT(*) n FROM planets GROUP BY discoverymethod ORDER BY n DESC')->fetchAll(),
    ]);
}
$where = []; $args = [];
if (($s = trim($q['search'] ?? '')) !== '') { $where[] = '(pl_name LIKE ? OR hostname LIKE ?)'; $args[] = "%$s%"; $args[] = "%$s%"; }
if (($m = $q['method'] ?? '') !== '')       { $where[] = 'discoverymethod = ?'; $args[] = $m; }
if (is_numeric($q['year_from'] ?? null))     { $where[] = 'disc_year >= ?'; $args[] = (int)$q['year_from']; }
if (is_numeric($q['max_dist'] ?? null))      { $where[] = 'sy_dist <= ?'; $args[] = (float)$q['max_dist']; }
if (($q['earthlike'] ?? '') === '1')         { $where[] = 'pl_rade BETWEEN 0.5 AND 1.6 AND pl_insol BETWEEN 0.35 AND 1.75'; }
$sortable = ['pl_name','hostname','disc_year','pl_rade','pl_bmasse','pl_orbper','pl_eqt','sy_dist'];
$sort = in_array($q['sort'] ?? '', $sortable, true) ? $q['sort'] : 'disc_year';
$dir = ($q['dir'] ?? 'desc') === 'asc' ? 'ASC' : 'DESC';
$sql = 'SELECT pl_name, hostname, discoverymethod, disc_year, disc_facility, pl_orbper, pl_rade, pl_bmasse, pl_eqt, pl_insol,
               st_spectype, st_teff, sy_dist, ra, `dec` FROM planets'
     . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . " ORDER BY $sort IS NULL, $sort $dir LIMIT 500";
$st = $db->prepare($sql); $st->execute($args);
if (($q['format'] ?? '') === 'csv') {
    header('Content-Type: text/csv'); header('Content-Disposition: attachment; filename="exoplanets.csv"');
    $out = fopen('php://output', 'w'); $first = true;
    while ($r = $st->fetch()) { if ($first) { fputcsv($out, array_keys($r)); $first = false; } fputcsv($out, $r); }
    exit;
}
tachyon_json(['rows' => $st->fetchAll()]);
