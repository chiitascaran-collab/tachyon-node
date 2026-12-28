// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Search Hugging Face and download a small model with the app's own code (needs internet access).
//   node test/hub.live.js path/to/save.gguf
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Hub } = require('../lib/hub');
const { summarize } = require('../lib/gguf');

const REPO = 'bartowski/SmolLM2-135M-Instruct-GGUF';
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tachyon-hub-'));
  const hub = new Hub({ fetch });
  const found = await hub.search('SmolLM2-135M-Instruct');
  assert.ok(found.some((m) => m.id === REPO), 'search should find the model');
  const file = (await hub.files(REPO)).find((f) => f.quant === 'Q8_0');
  assert.ok(file.size > 1e8 && file.parts[0].sha256, JSON.stringify(file));
  const p = await hub.downloadModel(REPO, file, dir);
  const s = summarize(p);
  console.log(s.name, s.quantization, s.sizeBytes, s.templateCheck.issues);
  assert.strictEqual(s.quantization, 'Q8_0'); assert.ok(s.templateCheck.ok);
  if (process.argv[2]) fs.copyFileSync(p, process.argv[2]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Hugging Face test passed.');
})().catch((e) => { console.error('FAILED:', e.stack); process.exit(1); });
