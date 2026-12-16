<?php
// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Shared helpers for the Tachyon apps (guidebook Part 2, 14.1)
declare(strict_types=1);

const TACHYON_ETC = '/etc/tachyon';

/** Refuse anything that isn't this computer talking to itself, by address and by Host name. */
function tachyon_require_local(): void {
    $addr = $_SERVER['REMOTE_ADDR'] ?? '';
    $host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
    $okHost = in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);   // stops DNS rebinding
    if (!in_array($addr, ['127.0.0.1', '::1'], true) || !$okHost) {
        http_response_code(403);
        exit('The Tachyon apps only answer this computer.');
    }
}

/** For API calls that change something: same origin plus a custom header, so other web pages can't post here. */
function tachyon_require_api_write(): void {
    tachyon_require_local();
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && !preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin)) {
        tachyon_json(['error' => 'cross-site request refused'], 403);
    }
    if (($_SERVER['HTTP_X_TACHYON'] ?? '') !== '1') {
        tachyon_json(['error' => 'missing X-Tachyon header'], 403);
    }
}

function tachyon_db(?string $name = null): PDO {
    static $pdo = [];
    $cfg = require TACHYON_ETC . '/db.php';
    $name ??= $cfg['name'];
    if (!isset($pdo[$name])) {
        $dsn = 'mysql:unix_socket=/run/mariadb/mariadb.sock;dbname=' . $name . ';charset=utf8mb4';
        $pdo[$name] = new PDO($dsn, $cfg['user'], $cfg['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::MYSQL_ATTR_LOCAL_INFILE => true,
        ]);
    }
    return $pdo[$name];
}

function tachyon_json($data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function tachyon_input(): array {
    $raw = file_get_contents('php://input');
    $d = json_decode($raw ?: '[]', true);
    return is_array($d) ? $d : [];
}

// ---- Settings, with optional encryption (API keys) -------------------------------------------
function tachyon_secret(): string {
    $k = @file_get_contents(TACHYON_ETC . '/secret.key');
    if ($k === false || strlen($k) < 32) throw new RuntimeException('secret.key missing: run tachyon-db-init');
    return substr($k, 0, 32);
}

function tachyon_encrypt(string $plain): string {
    $iv = random_bytes(12);
    $ct = openssl_encrypt($plain, 'aes-256-gcm', tachyon_secret(), OPENSSL_RAW_DATA, $iv, $tag);
    return base64_encode($iv . $tag . $ct);
}

function tachyon_decrypt(string $blob): ?string {
    $b = base64_decode($blob, true);
    if ($b === false || strlen($b) < 29) return null;
    $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', tachyon_secret(), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16));
    return $p === false ? null : $p;
}

function tachyon_setting(string $name, ?string $default = null): ?string {
    $st = tachyon_db()->prepare('SELECT value, encrypted FROM settings WHERE name = ?');
    $st->execute([$name]);
    $r = $st->fetch();
    if (!$r || $r['value'] === null) return $default;
    return $r['encrypted'] ? tachyon_decrypt($r['value']) : $r['value'];
}

function tachyon_set_setting(string $name, ?string $value, bool $encrypt = false): void {
    $v = ($value !== null && $encrypt) ? tachyon_encrypt($value) : $value;
    tachyon_db()->prepare('INSERT INTO settings (name, value, encrypted) VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE value = VALUES(value), encrypted = VALUES(encrypted)')
        ->execute([$name, $v, $encrypt ? 1 : 0]);
}

// ---- Outbound HTTP (cURL) --------------------------------------------------------------------
function tachyon_http(string $url, array $opt = []): array {
    $ch = curl_init($url);
    $headers = $opt['headers'] ?? [];
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => $opt['timeout'] ?? 30,
        CURLOPT_USERAGENT => 'TachyonNode/0.1 (+local apps)',
        CURLOPT_HTTPHEADER => $headers,
    ]);
    if (isset($opt['post'])) {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $opt['post']);
    }
    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    return ['code' => $code, 'body' => $body === false ? '' : $body, 'error' => $err];
}

function tachyon_page_head(string $title, string $icon): void {
    $t = htmlspecialchars($title);
    echo "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
       . "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
       . "<title>$t — Tachyon Node</title>"
       . "<link rel=\"icon\" href=\"/tachyon/assets/icons/$icon.svg\">"
       . "<link rel=\"stylesheet\" href=\"/tachyon/assets/tachyon.css\">"
       . "<script src=\"/tachyon/assets/tachyon.js\"></script></head><body>"
       . "<header class=\"bar\"><a href=\"/tachyon/hub/\" class=\"home\">Tachyon Node</a><h1>$t</h1></header><main>";
}

function tachyon_page_foot(string $script = ''): void {
    echo '</main>';
    if ($script !== '') echo '<script src="' . htmlspecialchars($script) . '"></script>';
    echo "</body></html>\n";
}
