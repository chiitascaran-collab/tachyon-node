// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Sets up the Python training environment and runs training jobs (trainer/train.py).
'use strict';
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { prepare } = require('./dataset');
const { TEMPLATES } = require('./templates');

const WIN = process.platform === 'win32';
const PYTHON = '3.12';
const QUANTS = ['Q4_K_M', 'Q5_K_M', 'Q6_K', 'Q8_0', 'F16'];
const DEFAULT_PARAMS = {
  method: 'lora', epochs: 3, maxSteps: 0, learningRate: 2e-4, batchSize: 1, gradAccum: 4, maxLength: 1024,
  loraRank: 16, loraAlpha: 32, loraDropout: 0, weightDecay: 0.01, evalEvery: 0, evalSplit: 10, keepBest: true,
  checkpointing: false, trainOnAll: false, seed: 42, device: 'auto', quant: 'Q4_K_M', saveAdapter: true,
};
const LIMITS = {
  epochs: [0.01, 1000], maxSteps: [0, 1e7], learningRate: [1e-7, 0.1], batchSize: [1, 512], gradAccum: [1, 1024], maxLength: [16, 131072],
  loraRank: [1, 512], loraAlpha: [1, 1024], loraDropout: [0, 0.9], weightDecay: [0, 1], evalEvery: [0, 1e7], evalSplit: [0, 50], seed: [0, 2 ** 31 - 1],
};

// The trained model runs from a fixed set of values, so check them before starting anything slow.
function checkParams(input) {
  const p = { ...DEFAULT_PARAMS, ...input };
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    const v = Number(p[k]);
    if (!Number.isFinite(v) || v < lo || v > hi) throw new Error(`${k} must be a number from ${lo} to ${hi}.`);
    p[k] = v;
  }
  if (!['lora', 'qlora', 'full'].includes(p.method)) throw new Error('Unknown training method.');
  if (!QUANTS.includes(p.quant)) throw new Error('Unknown GGUF quality.');
  return p;
}

const safeName = (s) => String(s || '').trim().replace(/[^\w.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80);

class Trainer extends EventEmitter {
  // opts: { root, runsDir, trainerDir, llamaTools, binDir, env() }
  constructor(opts) {
    super();
    Object.assign(this, opts);
    this.proc = null; this.job = null; this.busy = null; this.log = [];
    this.venv = path.join(this.root, 'venv');
    this.python = path.join(this.venv, WIN ? 'Scripts/python.exe' : 'bin/python');
    this.marker = path.join(this.root, 'installed.json');
    this.requirements = path.join(this.trainerDir, 'requirements.txt');
  }

  supported() {
    if (process.platform === 'darwin' && process.arch !== 'arm64') return { ok: false, reason: 'Training needs an Apple Silicon Mac. PyTorch no longer supports Intel Macs. Downloading and chatting work normally.' };
    return { ok: true };
  }

  _reqHash() { return crypto.createHash('sha1').update(fs.readFileSync(this.requirements, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 12); }

  status() {
    let info = null;
    try { info = JSON.parse(fs.readFileSync(this.marker, 'utf8')); } catch { /* not set up yet */ }
    const installed = !!info && fs.existsSync(this.python);
    return { ...this.supported(), installed, outdated: installed && info.requirements !== this._reqHash(), hardware: info?.hardware || null, busy: this.busy, location: this.root };
  }

  _log(line) {
    this.log.push(line);
    if (this.log.length > 4000) this.log.splice(0, this.log.length - 4000);
    this.emit('log', line);
  }

  _spawn(cmd, args, env, onEvent) {
    this._log(`$ ${path.basename(cmd)} ${args.join(' ')}`);
    return new Promise((resolve, reject) => {
      const proc = spawn(cmd, args, { cwd: this.root, env: { ...process.env, PYTHONUTF8: '1', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1', ...env }, windowsHide: true, detached: !WIN });
      this.proc = proc;
      const feed = (stream) => {
        let buf = '';
        stream.setEncoding('utf8');
        const line = (l) => {
          if (l.startsWith('@@') && onEvent) { try { onEvent(JSON.parse(l.slice(2))); return; } catch { /* plain text */ } }
          if (l.trim()) this._log(l);
        };
        stream.on('data', (d) => { buf += d; const parts = buf.split(/\r?\n|\r/); buf = parts.pop(); parts.forEach(line); });
        stream.on('end', () => line(buf));
      };
      feed(proc.stdout); feed(proc.stderr);
      proc.on('error', (e) => { this.proc = null; reject(e); });
      proc.on('close', (code) => { this.proc = null; resolve(code); });
    });
  }

  _uv() {
    const names = [path.join(this.binDir || '', WIN ? 'uv.exe' : 'uv')];
    for (const dir of (process.env.PATH || '').split(path.delimiter)) if (dir) names.push(path.join(dir, WIN ? 'uv.exe' : 'uv'));
    const found = names.find((n) => fs.existsSync(n));
    if (!found) throw new Error('The setup tool (uv) is missing from this copy of the app. Reinstall it.');
    return found;
  }

  async setup() {
    const s = this.supported();
    if (!s.ok) throw new Error(s.reason);
    if (this.busy) throw new Error('Training is already busy.');
    this.busy = 'setup'; this.cancelled = false; this.log = [];
    try {
      const uv = this._uv();
      fs.mkdirSync(this.root, { recursive: true });
      fs.rmSync(this.marker, { force: true });
      fs.rmSync(this.venv, { recursive: true, force: true });
      const env = { UV_PYTHON_INSTALL_DIR: path.join(this.root, 'python'), UV_CACHE_DIR: path.join(this.root, 'cache'), UV_NO_CONFIG: '1' };
      const step = async (message, cmd, args) => {
        this.emit('event', { type: 'setup', message });
        const code = await this._spawn(cmd, args, env);
        if (this.cancelled) throw new Error('Setup was cancelled.');
        if (code !== 0) throw new Error(`${message} failed.\n${this.log.slice(-5).join('\n')}`);
      };
      await step('Downloading Python', uv, ['venv', '--python', PYTHON, '--python-preference', 'only-managed', this.venv]);
      // "auto" picks the PyTorch build for this computer's graphics card, or the CPU one.
      const backend = process.env.TACHYON_TORCH_BACKEND || 'auto';
      await step('Downloading PyTorch and the training libraries (several GB)', uv,
        ['pip', 'install', '--python', this.python, ...(backend === 'pypi' ? [] : ['--torch-backend', backend]), '-r', this.requirements]);
      this.emit('event', { type: 'setup', message: 'Checking the hardware' });
      let hardware = null;
      const code = await this._spawn(this.python, [path.join(this.trainerDir, 'train.py'), '--check'], {}, (e) => { if (e.type === 'hardware') hardware = e; });
      if (code !== 0 || !hardware) throw new Error(`The training libraries were installed but don't start.\n${this.log.slice(-5).join('\n')}`);
      fs.rmSync(env.UV_CACHE_DIR, { recursive: true, force: true });
      fs.writeFileSync(this.marker, JSON.stringify({ requirements: this._reqHash(), hardware, at: Date.now() }));
    } finally { this.busy = null; }
    return this.status();
  }

  remove() {
    if (this.busy) throw new Error('Training is busy.');
    fs.rmSync(this.root, { recursive: true, force: true });
    return this.status();
  }

  // job: { name, base:{kind,value}, trainFiles, evalFiles, systemPrompt, template, outputDir, params }
  async start(job) {
    if (this.busy) throw new Error('A training run is already in progress.');
    if (!this.status().installed) throw new Error('Set up training first.');
    const name = safeName(job.name);
    if (!name) throw new Error('Give the new model a name.');
    if (!job.base?.value) throw new Error('Choose a base model.');
    if (!job.trainFiles?.length) throw new Error('Add at least one training file.');
    const params = checkParams(job.params);
    const final = path.join(job.outputDir, `${name}-${params.quant}.gguf`);
    if (fs.existsSync(final)) throw new Error(`A model named ${path.basename(final)} already exists. Choose another name.`);
    this.busy = 'train'; this.cancelled = false; this.log = [];
    const id = `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${name}`;
    const runDir = path.join(this.runsDir, id);
    const run = { id, name, base: job.base, params, started: Date.now(), state: 'running', steps: [], evals: [], message: 'Preparing the data' };
    this.job = { run, runDir };
    try {
      fs.mkdirSync(runDir, { recursive: true });
      this.emit('event', { type: 'start', run });
      const train = await prepare(job.trainFiles, { out: path.join(runDir, 'train.jsonl'), systemPrompt: job.systemPrompt || '' });
      if (!train.rows) throw new Error(`No usable examples were found in the training files.\n${train.problems.join('\n')}`);
      if (job.evalFiles?.length) {
        const ev = await prepare(job.evalFiles, { out: path.join(runDir, 'eval.jsonl'), systemPrompt: job.systemPrompt || '' });
        if (!ev.rows) throw new Error(`No usable examples were found in the evaluation files.\n${ev.problems.join('\n')}`);
      }
      const config = {
        name, base: job.base, template: job.template || 'auto', params, runDir, outputDir: job.outputDir,
        templates: Object.fromEntries(Object.entries(TEMPLATES).map(([k, t]) => [k, t.jinja])),
        llamaTools: this.llamaTools, quantizeTool: path.join(this.binDir, WIN ? 'llama-quantize.exe' : 'llama-quantize'),
      };
      fs.writeFileSync(path.join(runDir, 'job.json'), JSON.stringify(config, null, 2));
      if (this.cancelled) throw new Error('cancelled');
      const code = await this._spawn(this.python, [path.join(this.trainerDir, 'train.py'), path.join(runDir, 'job.json')],
        { HF_HUB_DISABLE_TELEMETRY: '1', TOKENIZERS_PARALLELISM: 'false', ...this.env() }, (e) => this._event(run, e));
      if (this.cancelled) throw new Error('cancelled');
      if (run.result) { run.state = 'done'; run.message = 'Finished'; }
      else throw new Error(run.error || `Training stopped unexpectedly (code ${code}). Open the log for details.`);
    } catch (e) {
      run.state = this.cancelled ? 'cancelled' : 'failed';
      run.error = this.cancelled ? null : e.message;
      run.message = this.cancelled ? 'Cancelled' : 'Failed';
      fs.rmSync(path.join(runDir, 'work'), { recursive: true, force: true });
      fs.rmSync(`${final}.part`, { force: true });
    } finally {
      run.finished = Date.now();
      try {
        fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(run));
        fs.writeFileSync(path.join(runDir, 'log.txt'), this.log.join('\n'));
      } catch { /* the run result still reaches the window */ }
      this.busy = null; this.job = null;
      this.emit('event', { type: 'end', run });
    }
    return run;
  }

  _event(run, e) {
    if (e.type === 'step') { run.steps.push([e.step, e.loss]); Object.assign(run, { step: e.step, total: e.total, eta: e.eta, epoch: e.epoch, lr: e.lr }); }
    else if (e.type === 'eval') run.evals.push([e.step, e.loss]);
    else if (e.type === 'stage') { run.stage = e.stage; run.message = e.message; }
    else if (e.type === 'error') run.error = e.message;
    else if (e.type === 'done') run.result = e;
    else run[e.type] = e;
    this.emit('event', e);
  }

  current() { return this.job ? this.job.run : null; }

  history() {
    let ids = [];
    try { ids = fs.readdirSync(this.runsDir); } catch { return []; }
    return ids.map((id) => { try { return JSON.parse(fs.readFileSync(path.join(this.runsDir, id, 'run.json'), 'utf8')); } catch { return null; } })
      .filter(Boolean).sort((a, b) => b.started - a.started);
  }

  deleteRun(id) {
    const dir = path.join(this.runsDir, path.basename(id));
    if (this.job && this.job.run.id === id) throw new Error('This run is still in progress.');
    if (dir !== this.runsDir) fs.rmSync(dir, { recursive: true, force: true });
    return this.history();
  }

  // Finish the current step, then save the model as it is now.
  finishEarly() { if (this.job) fs.writeFileSync(path.join(this.job.runDir, 'stop'), ''); }

  // Stop at once and keep nothing.
  cancel() {
    this.cancelled = true;
    const proc = this.proc;
    if (!proc) return;
    if (WIN) spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true });
    else { try { process.kill(-proc.pid, 'SIGKILL'); } catch { try { proc.kill('SIGKILL'); } catch { /* already gone */ } } }
  }
}

module.exports = { Trainer, DEFAULT_PARAMS, QUANTS, checkParams, safeName };
