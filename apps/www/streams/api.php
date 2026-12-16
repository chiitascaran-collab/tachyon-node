<?php
// SPDX-License-Identifier: GPL-2.0-only — Radio Streams: saved stations and Radio Browser search (14.7)
require '/usr/share/tachyon/lib/tachyon.php';
$db = tachyon_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    tachyon_require_api_write();
    $in = tachyon_input();
    if (($in['action'] ?? '') === 'save') {
        $url = trim((string)($in['url'] ?? ''));
        if (!preg_match('#^https?://#i', $url)) tachyon_json(['error' => 'the address must start with http:// or https://'], 400);
        $kind = in_array($in['kind'] ?? '', ['broadcast','scanner','websdr','ham-net','other'], true) ? $in['kind'] : 'broadcast';
        $db->prepare('INSERT INTO streams (name, url, kind, country, tags) VALUES (?,?,?,?,?)
                      ON DUPLICATE KEY UPDATE name = VALUES(name), kind = VALUES(kind), favorite = TRUE')
           ->execute([mb_substr(trim($in['name'] ?? $url), 0, 160), $url, $kind, $in['country'] ?? null, mb_substr($in['tags'] ?? '', 0, 255)]);
        tachyon_json(['ok' => true]);
    }
    if (($in['action'] ?? '') === 'delete') {
        $db->prepare('DELETE FROM streams WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
        tachyon_json(['ok' => true]);
    }
    tachyon_json(['error' => 'unknown action'], 400);
}

tachyon_require_local();
if (isset($_GET['search'])) {
    // Radio Browser: a free, community directory of internet radio (api.radio-browser.info)
    $q = http_build_query(array_filter([
        'name' => $_GET['search'], 'tag' => $_GET['tag'] ?? '', 'countrycode' => $_GET['country'] ?? '',
        'limit' => 60, 'hidebroken' => 'true', 'order' => 'clickcount', 'reverse' => 'true'], fn($v) => $v !== ''));
    foreach (['de1', 'de2', 'fi1', 'nl1'] as $srv) {
        $r = tachyon_http("https://$srv.api.radio-browser.info/json/stations/search?$q", ['timeout' => 15]);
        if ($r['code'] === 200 && is_array($d = json_decode($r['body'], true))) {
            tachyon_json(['results' => array_map(fn($s) => [
                'name' => $s['name'], 'url' => $s['url_resolved'] ?: $s['url'], 'country' => $s['countrycode'],
                'tags' => $s['tags'], 'codec' => $s['codec'], 'bitrate' => $s['bitrate'], 'homepage' => $s['homepage']], $d)]);
        }
    }
    tachyon_json(['error' => 'Radio Browser did not answer; check the internet connection'], 502);
}
tachyon_json(['saved' => $db->query('SELECT * FROM streams ORDER BY kind, name')->fetchAll()]);
