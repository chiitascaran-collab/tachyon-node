// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme, net, safeStorage } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { summarize } = require('./lib/gguf');
const { LlamaServer, findServer, pickTemplate } = require('./lib/server');
const { TEMPLATES, OPTIONS } = require('./lib/templates');
const { Hub } = require('./lib/hub');
const { Trainer, DEFAULT_PARAMS, QUANTS } = require('./lib/trainer');
const dataset = require('./lib/dataset');

const NAME = 'Tachyon Node ML AI';
const DEFAULT_SETTINGS = {
  systemPrompt: '',
  temperature: 0.7, topP: 0.9, topK: 40, minP: 0.05, repeatPenalty: 1, maxTokens: 1024,
  ctx: 8192, gpuLayers: 99, threads: 0,
  template: 'auto', templateFile: '',
  serverPath: '', extraArgs: '', modelsDir: '', theme: 'system',
};

app.setName(NAME);
// Optional custom data folder (useful for portable installs and testing).
if (process.env.TACHYON_USER_DATA) app.setPath('userData', path.resolve(process.env.TACHYON_USER_DATA));
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let quitting = false;
const dataDir = () => app.getPath('userData');
const file = (n) => path.join(dataDir(), n);

function readJSON(name, fallback) {
  try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { return fallback; }
}
function writeJSON(name, value) {
  fs.mkdirSync(dataDir(), { recursive: true });
  const tmp = file(`${name}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file(name));
}

const settings = () => ({ ...DEFAULT_SETTINGS, ...readJSON('settings.json', {}) });
const modelsDir = () => settings().modelsDir || file('models');
const PLAT = { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform];
const res = (dev, packed) => (app.isPackaged ? path.join(process.resourcesPath, packed) : path.join(__dirname, dev));
const binDir = () => res(`bin/${PLAT}-${process.arch}`, 'bin');
const serverPath = (s) => findServer({ override: s.serverPath, binDir: binDir() });
function send(channel, payload) { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); }

// ---------- Hugging Face token (encrypted by the operating system where possible) ----------
function getToken() {
  const t = readJSON('token.json', null);
  if (!t) return '';
  try { return t.enc ? safeStorage.decryptString(Buffer.from(t.enc, 'base64')) : t.plain || ''; } catch { return ''; }
}
function setToken(v) {
  const value = String(v || '').trim();
  if (!value) { fs.rmSync(file('token.json'), { force: true }); return false; }
  writeJSON('token.json', safeStorage.isEncryptionAvailable() ? { enc: safeStorage.encryptString(value).toString('base64') } : { plain: value });
  if (process.platform !== 'win32') fs.chmodSync(file('token.json'), 0o600);
  return true;
}

// ---------- model library ----------
const library = () => readJSON('library.json', []).map((m) => ({ ...m, missing: !fs.existsSync(m.path) }));
function addToLibrary(paths, source) {
  const lib = readJSON('library.json', []);
  const errors = [];
  for (const p of paths) {
    try {
      const s = summarize(p);
      const entry = {
        path: p, name: path.basename(p), sizeBytes: s.sizeBytes, quantization: s.quantization, architecture: s.architecture, sizeLabel: s.sizeLabel,
        contextLength: s.contextLength, adapter: s.isAdapter, templateOk: s.isAdapter || s.templateCheck.ok, source, addedAt: Date.now(),
      };
      const i = lib.findIndex((m) => m.path === p);
      if (i >= 0) lib[i] = { ...entry, source: lib[i].source }; else lib.push(entry);
    } catch (e) { errors.push(`${path.basename(p)}: ${e.message}`); }
  }
  writeJSON('library.json', lib);
  send('library:changed', library());
  return errors;
}
const inLibrary = (p) => { const m = readJSON('library.json', []).find((x) => x.path === p); if (!m) throw new Error('This model is not in your list.'); return m; };

ipcMain.handle('library:get', () => library());
ipcMain.handle('library:add', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Add GGUF models', properties: ['openFile', 'multiSelections'], filters: [{ name: 'GGUF models', extensions: ['gguf'] }] });
  if (r.canceled) return [];
  return addToLibrary(r.filePaths, 'added');
});
ipcMain.handle('library:remove', async (_e, p, deleteFile) => {
  const m = inLibrary(p);
  if (Object.values(servers).some((s) => s.info && s.state !== 'stopped' && (s.info.model === p || s.info.adapter === p))) throw new Error('Unload this model first.');
  if (deleteFile && fs.existsSync(p)) await shell.trashItem(p);
  writeJSON('library.json', readJSON('library.json', []).filter((x) => x.path !== m.path));
  send('library:changed', library());
});
ipcMain.handle('model:inspect', (_e, p) => summarize(p));
ipcMain.handle('model:reveal', (_e, p) => shell.showItemInFolder(p));

// ---------- engines: "a" is the chat model, "b" an optional second model to compare ----------
const servers = { a: new LlamaServer(), b: new LlamaServer() };
for (const [slot, s] of Object.entries(servers)) {
  s.on('log', (line) => send('server:log', { slot, line }));
  s.on('state', (st) => send('server:state', { slot, ...st }));
  s.on('notice', (n) => send('server:notice', n));
}
ipcMain.handle('server:start', async (_e, slot, modelPath, adapter) => {
  inLibrary(modelPath);
  if (adapter) inLibrary(adapter);
  const s = settings();
  const { template, fallbackFamily, notice } = pickTemplate(summarize(modelPath), s.template);
  if (notice) send('server:notice', notice);
  const info = await servers[slot].start({
    serverPath: serverPath(s), model: modelPath, adapter, ctx: s.ctx, gpuLayers: s.gpuLayers, threads: s.threads || 0,
    template, templateFile: s.templateFile, templateDir: dataDir(), extraArgs: s.extraArgs, fallbackFamily,
  });
  const fam = TEMPLATES[info.templateUsed] ? info.templateUsed : fallbackFamily;
  return { ...info, stop: TEMPLATES[fam]?.stop || [] };
});
ipcMain.handle('server:stop', (_e, slot) => servers[slot].stop());
ipcMain.handle('server:log', () => [...servers.a.log, ...(servers.b.log.length ? ['', '--- second model ---', ...servers.b.log] : [])].join('\n'));

// ---------- downloads ----------
const hub = new Hub({ fetch: (u, o) => net.fetch(u, o), token: getToken });
hub.on('progress', (list) => send('hub:progress', list));
const finish = (p) => { const errors = addToLibrary([p], 'downloaded'); if (errors.length) throw new Error(errors[0]); return p; };
ipcMain.handle('hub:search', (_e, q, sort) => hub.search(q, sort));
ipcMain.handle('hub:files', (_e, id) => hub.files(id));
ipcMain.handle('hub:download', async (_e, repo, group) => finish(await hub.downloadModel(repo, group, modelsDir())));
ipcMain.handle('hub:downloadUrl', async (_e, url) => finish(await hub.downloadUrl(url, modelsDir())));
ipcMain.handle('hub:cancel', (_e, id) => hub.cancel(id));
ipcMain.handle('hub:active', () => hub.list());

// ---------- training ----------
let trainer = null;
function initTrainer() {
  trainer = new Trainer({
    root: file('training-env'), runsDir: file('runs'), trainerDir: res('trainer', 'trainer'), llamaTools: res('llama-tools', 'llama-tools'), binDir: binDir(),
    env: () => { const t = getToken(); return { HF_HOME: file('hf-cache'), ...(t ? { HF_TOKEN: t } : {}) }; },
  });
  trainer.on('event', (e) => {
    send('train:event', e);
    if (win && !win.isDestroyed()) win.setProgressBar(e.type === 'step' ? e.step / e.total : -1);
  });
  trainer.on('log', (l) => send('train:log', l));
}
ipcMain.handle('train:status', () => ({ ...trainer.status(), run: trainer.current(), defaults: DEFAULT_PARAMS, quants: QUANTS }));
ipcMain.handle('train:setup', () => trainer.setup());
ipcMain.handle('train:removeEnv', () => trainer.remove());
ipcMain.handle('train:inspectData', (_e, train, evals) => dataset.inspect(train, evals));
ipcMain.handle('train:start', async (_e, job) => {
  const run = await trainer.start({ ...job, outputDir: modelsDir() });
  if (run.result) addToLibrary([run.result.model, run.result.adapter].filter(Boolean), 'trained');
  return run;
});
ipcMain.handle('train:finishEarly', () => trainer.finishEarly());
ipcMain.handle('train:cancel', () => trainer.cancel());
ipcMain.handle('train:log', () => trainer.log.join('\n'));
ipcMain.handle('train:history', () => trainer.history());
ipcMain.handle('train:deleteRun', (_e, id) => trainer.deleteRun(id));

// ---------- app, settings, conversations ----------
ipcMain.handle('app:info', () => ({
  name: NAME, version: app.getVersion(), platform: process.platform, arch: process.arch, cpus: os.cpus().length,
  totalMemBytes: os.totalmem(), serverPath: serverPath(settings()), dataDir: dataDir(), modelsDir: modelsDir(),
  templateOptions: OPTIONS, hasToken: !!getToken(), dataExtensions: dataset.EXTENSIONS,
}));
function applyTheme() { nativeTheme.themeSource = ['light', 'dark'].includes(settings().theme) ? settings().theme : 'system'; }
ipcMain.handle('settings:get', () => settings());
ipcMain.handle('settings:set', (_e, patch) => { const s = { ...settings(), ...patch }; writeJSON('settings.json', s); applyTheme(); return s; });
ipcMain.handle('settings:reset', () => { writeJSON('settings.json', {}); applyTheme(); return settings(); });
ipcMain.handle('settings:token', (_e, v) => setToken(v));
ipcMain.handle('chats:get', () => readJSON('chats.json', []));
ipcMain.handle('chats:save', (_e, chats) => { writeJSON('chats.json', chats); });
ipcMain.handle('chats:export', async (_e, { title, markdown }) => {
  const r = await dialog.showSaveDialog(win, { title: 'Export conversation', defaultPath: `${(title || 'conversation').replace(/[\\/:*?"<>|]+/g, '_')}.md`, filters: [{ name: 'Markdown', extensions: ['md'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, markdown);
  return r.filePath;
});
ipcMain.handle('dialog:pick', async (_e, { title, filters, multi, folder }) => {
  const r = await dialog.showOpenDialog(win, { title, filters, properties: [folder ? 'openDirectory' : 'openFile', ...(multi ? ['multiSelections'] : [])] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('dialog:confirm', async (_e, { message, detail, action }) => {
  const r = await dialog.showMessageBox(win, { type: 'question', message, detail, buttons: [action || 'OK', 'Cancel'], defaultId: 1, cancelId: 1 });
  return r.response === 0;
});
ipcMain.handle('shell:openData', () => shell.openPath(dataDir()));
ipcMain.handle('shell:openExternal', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 940, minHeight: 620, title: NAME,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111418' : '#f7f8fa',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', (e) => {
    if (quitting || !trainer.busy) return;
    const choice = dialog.showMessageBoxSync(win, { type: 'warning', message: 'Training is still running', detail: 'Closing the app now cancels it, and the model is not saved.', buttons: ['Keep training', 'Close and cancel'], defaultId: 0, cancelId: 0 });
    if (choice === 0) e.preventDefault();
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  applyTheme();
  initTrainer();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin' || trainer.busy) app.quit(); });
app.on('before-quit', (e) => {
  if (quitting) return;
  if (win && !win.isDestroyed() && trainer.busy) return; // the window's close prompt decides
  e.preventDefault();
  quitting = true;
  if (trainer.busy) trainer.cancel();
  Promise.all(Object.values(servers).map((s) => s.stop())).finally(() => app.quit());
});
