// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Settings page, and starting everything up (this file loads last).
'use strict';
/* global api, $, esc, state, pages, fmtSize, toast, cleanErr, attempt, showDialog, renderLibrary, chat */
const NUM = { sTemp: 'temperature', sTopP: 'topP', sTopK: 'topK', sMinP: 'minP', sRepeat: 'repeatPenalty', sMax: 'maxTokens', sCtx: 'ctx', sGpu: 'gpuLayers', sThreads: 'threads' };
const TEXT = { sSystem: 'systemPrompt', sTemplate: 'template', sTemplateFile: 'templateFile', sServer: 'serverPath', sExtra: 'extraArgs', sTheme: 'theme' };

async function fill() {
  state.info = await api.info(); state.settings = await api.getSettings();
  const i = state.info;
  $('sTemplate').innerHTML = i.templateOptions.map((o) => `<option value="${o.id}">${esc(o.label)}</option>`).join('');
  for (const [id, k] of Object.entries({ ...NUM, ...TEXT })) $(id).value = state.settings[k];
  $('templateFileRow').hidden = $('sTemplate').value !== 'file';
  $('sModels').value = i.modelsDir;
  $('sToken').value = ''; $('sToken').placeholder = i.hasToken ? 'A token is saved' : 'hf_…'; $('clearToken').hidden = !i.hasToken;
  $('serverFound').textContent = i.serverPath ? `Using ${i.serverPath}` : 'No engine found. Choose the llama-server program from a llama.cpp download.';
  $('sysInfo').textContent = `Version ${i.version} · ${i.platform} ${i.arch} · ${i.cpus} CPU threads · ${fmtSize(i.totalMemBytes)} memory`;
}
$('settingsForm').onsubmit = (e) => {
  e.preventDefault();
  attempt(async () => {
    const patch = { modelsDir: $('sModels').value === state.info.modelsDir ? state.settings.modelsDir : $('sModels').value };
    for (const [id, k] of Object.entries(NUM)) patch[k] = Number($(id).value);
    for (const [id, k] of Object.entries(TEXT)) patch[k] = $(id).value;
    await api.setSettings(patch); await fill();
    toast('Settings saved.', 'ok', 2500);
  });
};
$('resetSettings').onclick = () => attempt(async () => { if (await api.confirm({ message: 'Restore the default settings?', detail: 'Models, conversations and your access token are kept.', action: 'Restore' })) { await api.resetSettings(); await fill(); } });
$('sTemplate').onchange = () => { $('templateFileRow').hidden = $('sTemplate').value !== 'file'; };
const choose = (btn, input, opts) => { $(btn).onclick = async () => { const [p] = await api.pick(opts); if (p) $(input).value = p; }; };
choose('pickTemplate', 'sTemplateFile', { title: 'Choose a chat template', filters: [{ name: 'Jinja template', extensions: ['jinja', 'j2', 'txt'] }] });
choose('pickServer', 'sServer', { title: 'Choose llama-server' });
choose('pickModels', 'sModels', { title: 'Choose a folder for models', folder: true });
$('saveToken').onclick = () => attempt(async () => { if (!$('sToken').value.trim()) return; await api.setToken($('sToken').value); $('sToken').value = ''; await fill(); toast('Token saved.', 'ok', 2500); });
$('clearToken').onclick = () => attempt(async () => { await api.setToken(''); await fill(); });
$('tokenLink').onclick = () => api.openExternal('https://huggingface.co/settings/tokens');
$('openData').onclick = () => api.openDataFolder();
$('openLog').onclick = async () => { const el = showDialog('Engine log', '<pre class="log"></pre>'); el.firstChild.textContent = await api.serverLog() || 'Nothing yet. Load a model first.'; el.firstChild.scrollTop = 1e9; };
$('removeEnv').onclick = () => attempt(async () => {
  if (!await api.confirm({ message: 'Remove the training tools?', detail: 'This frees several GB. Your models are kept, and you can set training up again later.', action: 'Remove' })) return;
  await api.trainRemoveEnv(); toast('The training tools were removed.', 'ok');
});
pages.settings = fill;

(async () => {
  await fill();
  state.library = await api.getLibrary(); state.chats = await api.getChats();
  $('version').textContent = `Version ${state.info.version}`;
  renderLibrary(); chat.renderChats(); chat.render();
  if (!state.info.serverPath) toast('The llama.cpp engine was not found. Choose it in Settings.', 'error', 15000);
})().catch((e) => toast(cleanErr(e), 'error'));
