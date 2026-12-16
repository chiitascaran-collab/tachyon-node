<?php
// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// AI Oracle: one chat window for a local GGUF model (llama.cpp) or a cloud service (14.8).
// API keys are stored encrypted in the settings table and are only ever sent to their own provider.
require '/usr/share/tachyon/lib/tachyon.php';

const MODELS = '/var/lib/tachyon/models';
const STATE  = '/var/lib/tachyon/oracle';
const ANTHROPIC_VERSION = '2026-10-21';

// id => [label, chat style, base URL, default model, where to get a key]
$P = [
  'local'     => ['This computer (llama.cpp)', 'openai', 'http://127.0.0.1:8091/v1', 'local', ''],
  'anthropic' => ['Claude (Anthropic)', 'anthropic', 'https://api.anthropic.com/v1', 'claude-opus-5-5', 'https://console.anthropic.com/'],
  'openai'    => ['OpenAI', 'openai', 'https://api.openai.com/v1', '', 'https://platform.openai.com/api-keys'],
  'xai'       => ['Grok (xAI)', 'openai', 'https://api.x.ai/v1', '', 'https://console.x.ai/'],
  'gemini'    => ['Gemini (Google)', 'openai', 'https://generativelanguage.googleapis.com/v1beta/openai', '', 'https://aistudio.google.com/apikey'],
  'moonshot'  => ['Kimi (Moonshot AI)', 'openai', 'https://api.moonshot.ai/v1', '', 'https://platform.moonshot.ai/'],
];
$SYSTEM = "You are the Oracle, the assistant built into Tachyon Node, a Linux distribution for amateur radio, "
        . "radio listening, space weather and space science. Answer clearly and say when you are unsure. "
        . "Never encourage transmitting without the right licence for the band and power.";

function key_for(string $p): ?string { return $p === 'local' ? null : tachyon_setting("oracle_key_$p"); }

function provider_models(string $p): array {
    global $P;
    [, $style, $base] = $P[$p];
    $h = $style === 'anthropic'
        ? ['x-api-key: ' . key_for($p), 'anthropic-version: ' . ANTHROPIC_VERSION]
        : ($p === 'local' ? [] : ['Authorization: Bearer ' . key_for($p)]);
    $r = tachyon_http("$base/models", ['headers' => $h, 'timeout' => 20]);
    $d = json_decode($r['body'], true);
    if ($r['code'] !== 200 || !is_array($d)) throw new RuntimeException("could not list models (HTTP {$r['code']})");
    $ids = array_map(fn($m) => preg_replace('#^models/#', '', $m['id'] ?? ''), $d['data'] ?? []);
    sort($ids);
    return array_values(array_filter($ids));
}

function ask(string $p, string $model, array $messages): string {
    global $P, $SYSTEM;
    [, $style, $base] = $P[$p];
    if ($style === 'anthropic') {
        // Messages API: no temperature/top_p (rejected on API version 2026-10-21); adaptive thinking is
        // the model's default. Server-side fallback reroutes a request a safety classifier declines.
        $body = ['model' => $model, 'max_tokens' => 16000, 'system' => $SYSTEM, 'messages' => $messages,
                 'fallbacks' => 'default'];
        $r = tachyon_http("$base/messages", ['timeout' => 600, 'post' => json_encode($body), 'headers' => [
            'content-type: application/json', 'x-api-key: ' . key_for($p), 'anthropic-version: ' . ANTHROPIC_VERSION,
            'anthropic-beta: server-side-fallback-2026-07-01']]);
        $d = json_decode($r['body'], true);
        if ($r['code'] !== 200) throw new RuntimeException($d['error']['message'] ?? "Claude API error (HTTP {$r['code']})");
        if (($d['stop_reason'] ?? '') === 'refusal') return '(The model declined to answer this request.)';
        $text = implode('', array_map(fn($b) => $b['text'] ?? '', array_filter($d['content'] ?? [], fn($b) => ($b['type'] ?? '') === 'text')));
        if (($d['stop_reason'] ?? '') === 'max_tokens') $text .= "\n\n(The answer was cut off at the length limit.)";
        return $text;
    }
    $h = ['Content-Type: application/json'];
    if ($p !== 'local') $h[] = 'Authorization: Bearer ' . key_for($p);
    $body = ['model' => $model, 'messages' => array_merge([['role' => 'system', 'content' => $SYSTEM]], $messages)];
    $r = tachyon_http("$base/chat/completions", ['timeout' => 600, 'post' => json_encode($body), 'headers' => $h]);
    $d = json_decode($r['body'], true);
    if ($r['code'] !== 200) {
        if ($p === 'local' && $r['code'] === 0) throw new RuntimeException('the local engine is not running: choose a model first, or wait while it loads');
        throw new RuntimeException($d['error']['message'] ?? "provider error (HTTP {$r['code']})");
    }
    return $d['choices'][0]['message']['content'] ?? '';
}

function local_status(): array {
    $models = [];
    foreach (glob(MODELS . '/*.gguf') ?: [] as $f) $models[] = ['file' => basename($f), 'size' => filesize($f)];
    $h = tachyon_http('http://127.0.0.1:8091/health', ['timeout' => 2]);
    return ['models' => $models, 'current' => basename(trim((string)@file_get_contents(STATE . '/current-model'))),
            'engine' => $h['code'] === 200 ? 'ready' : ($h['code'] === 503 ? 'loading' : 'stopped'),
            'download' => json_decode((string)@file_get_contents(STATE . '/download.json'), true),
            'ram_gb' => round((int)preg_replace('/\D/', '', (string)shell_exec("grep MemTotal /proc/meminfo")) / 1048576, 1)];
}

$db = tachyon_db();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    tachyon_require_local();
    switch ($_GET['action'] ?? 'status') {
        case 'status':
            $prov = [];
            foreach ($P as $id => [$label, , , $def, $keyurl]) $prov[] = ['id' => $id, 'label' => $label, 'default_model' => $def,
                'key_url' => $keyurl, 'has_key' => $id === 'local' || key_for($id) !== null];
            tachyon_json(['providers' => $prov, 'local' => local_status(),
                'chats' => $db->query('SELECT id, title, provider, model, created_at FROM oracle_chats ORDER BY id DESC LIMIT 100')->fetchAll()]);
        case 'chat':
            $st = $db->prepare('SELECT role, content, created_at FROM oracle_messages WHERE chat_id = ? ORDER BY id');
            $st->execute([(int)($_GET['id'] ?? 0)]);
            tachyon_json(['messages' => $st->fetchAll()]);
        case 'models':
            $p = $_GET['provider'] ?? '';
            if (!isset($P[$p])) tachyon_json(['error' => 'unknown provider'], 400);
            try { tachyon_json(['models' => provider_models($p)]); } catch (Throwable $e) { tachyon_json(['error' => $e->getMessage()], 502); }
    }
    tachyon_json(['error' => 'unknown action'], 400);
}

tachyon_require_api_write();
$in = tachyon_input();
try {
    switch ($in['action'] ?? '') {
        case 'save_key':
            $p = $in['provider'] ?? '';
            if (!isset($P[$p]) || $p === 'local') tachyon_json(['error' => 'unknown provider'], 400);
            $k = trim((string)($in['key'] ?? ''));
            tachyon_set_setting("oracle_key_$p", $k === '' ? null : $k, true);
            tachyon_json(['ok' => true]);
        case 'send':
            set_time_limit(660);   // local models on a CPU, and long cloud answers, can take minutes
            $p = $in['provider'] ?? ''; $model = trim((string)($in['model'] ?? ''));
            $text = trim((string)($in['message'] ?? ''));
            if (!isset($P[$p]) || $model === '' || $text === '') tachyon_json(['error' => 'choose a provider and model, and type a message'], 400);
            if ($p !== 'local' && key_for($p) === null) tachyon_json(['error' => 'add an API key for ' . $P[$p][0] . ' first'], 400);
            $chat = (int)($in['chat_id'] ?? 0);
            if (!$chat) {
                $db->prepare('INSERT INTO oracle_chats (title, provider, model) VALUES (?, ?, ?)')->execute([mb_substr($text, 0, 80), $p, $model]);
                $chat = (int)$db->lastInsertId();
            }
            $db->prepare('INSERT INTO oracle_messages (chat_id, role, content) VALUES (?, "user", ?)')->execute([$chat, $text]);
            $st = $db->prepare('SELECT role, content FROM oracle_messages WHERE chat_id = ? AND role <> "system" ORDER BY id');
            $st->execute([$chat]);
            $reply = ask($p, $model, $st->fetchAll());
            $db->prepare('INSERT INTO oracle_messages (chat_id, role, content) VALUES (?, "assistant", ?)')->execute([$chat, $reply]);
            $db->prepare('UPDATE oracle_chats SET provider = ?, model = ? WHERE id = ?')->execute([$p, $model, $chat]);
            tachyon_json(['chat_id' => $chat, 'reply' => $reply]);
        case 'delete_chat':
            $db->prepare('DELETE FROM oracle_chats WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
            tachyon_json(['ok' => true]);
        case 'download':
            $url = trim((string)($in['url'] ?? ''));
            if (!preg_match('#^https://huggingface\.co/[\w.-]+/[\w.-]+/resolve/[\w.-]+/[\w./-]+\.gguf$#', $url))
                tachyon_json(['error' => 'paste a huggingface.co ".../resolve/main/<file>.gguf" download address'], 400);
            file_put_contents(STATE . '/download-request', $url . "\n");   // tachyon-oracle-download.path starts the download
            tachyon_json(['ok' => true]);
        case 'use_model':
            $f = basename((string)($in['file'] ?? ''));
            if (!is_file(MODELS . "/$f") || !str_ends_with($f, '.gguf')) tachyon_json(['error' => 'no such model'], 400);
            file_put_contents(STATE . '/current-model', MODELS . "/$f\n");     // tachyon-oracle-llm.path restarts the engine
            tachyon_json(['ok' => true]);
        case 'delete_model':
            $f = basename((string)($in['file'] ?? ''));
            if (!str_ends_with($f, '.gguf') || !is_file(MODELS . "/$f")) tachyon_json(['error' => 'no such model'], 400);
            if (basename(trim((string)@file_get_contents(STATE . '/current-model'))) === $f) tachyon_json(['error' => 'choose another model before deleting this one'], 400);
            unlink(MODELS . "/$f");
            tachyon_json(['ok' => true]);
    }
} catch (Throwable $e) {
    tachyon_json(['error' => $e->getMessage()], 502);
}
tachyon_json(['error' => 'unknown action'], 400);
