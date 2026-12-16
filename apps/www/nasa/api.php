<?php
// SPDX-License-Identifier: GPL-2.0-only — NASA Data: api.nasa.gov through a local cache (14.4)
require '/usr/share/tachyon/lib/tachyon.php';
if ($_SERVER['REQUEST_METHOD'] === 'POST') { tachyon_require_api_write(); $in = tachyon_input(); }
else { tachyon_require_local(); $in = $_GET; }
$key = tachyon_setting('nasa_api_key') ?: 'DEMO_KEY';

if (($in['action'] ?? '') === 'save_key' && $_SERVER['REQUEST_METHOD'] === 'POST') {             // POST {action:'save_key', key:'...'}
    $k = trim((string)($in['key'] ?? ''));
    tachyon_set_setting('nasa_api_key', $k === '' ? null : $k, true);
    tachyon_json(['ok' => true]);
}
if (($in['action'] ?? '') === 'key_status') tachyon_json(['demo' => $key === 'DEMO_KEY']);

// endpoint => [path, max age in seconds, allowed query parameters]
$E = [
  'apod'  => ['planetary/apod', 6 * 3600, ['date']],
  'flr'   => ['DONKI/FLR', 3600, ['startDate', 'endDate']],
  'cme'   => ['DONKI/CME', 3600, ['startDate', 'endDate']],
  'gst'   => ['DONKI/GST', 3600, ['startDate', 'endDate']],
  'neo'   => ['neo/rest/v1/feed', 6 * 3600, ['start_date', 'end_date']],
];
$ep = $in['endpoint'] ?? '';
if (!isset($E[$ep])) tachyon_json(['error' => 'unknown endpoint'], 400);
[$path, $maxAge, $allowed] = $E[$ep];
$params = [];
foreach ($allowed as $p) if (isset($in[$p]) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$in[$p])) $params[$p] = $in[$p];
ksort($params);
$qkey = http_build_query($params) ?: '-';

$db = tachyon_db();
$st = $db->prepare('SELECT body, TIMESTAMPDIFF(SECOND, fetched_at, CURRENT_TIMESTAMP) age FROM nasa_cache WHERE endpoint = ? AND query_key = ?');
$st->execute([$ep, $qkey]);
$c = $st->fetch();
if ($c && $c['age'] < $maxAge) tachyon_json(['cached' => true, 'data' => json_decode($c['body'], true)]);

$r = tachyon_http('https://api.nasa.gov/' . $path . '?' . http_build_query($params + ['api_key' => $key]), ['timeout' => 40]);
if ($r['code'] !== 200 || json_decode($r['body']) === null) {
    if ($c) tachyon_json(['cached' => true, 'stale' => true, 'data' => json_decode($c['body'], true)]);
    $msg = $r['code'] === 429 ? 'NASA rate limit reached (DEMO_KEY allows few requests): add your own free key' : "NASA API error (HTTP {$r['code']})";
    tachyon_json(['error' => $msg], 502);
}
$db->prepare('REPLACE INTO nasa_cache (endpoint, query_key, body) VALUES (?, ?, ?)')->execute([$ep, $qkey, $r['body']]);
tachyon_json(['cached' => false, 'data' => json_decode($r['body'], true)]);
