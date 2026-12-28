// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);
const on = (channel) => (cb) => { ipcRenderer.on(channel, (_e, payload) => cb(payload)); };

contextBridge.exposeInMainWorld('tachyon', {
  info: call('app:info'), getSettings: call('settings:get'), setSettings: call('settings:set'), resetSettings: call('settings:reset'), setToken: call('settings:token'),
  getLibrary: call('library:get'), addModels: call('library:add'), removeModel: call('library:remove'), inspectModel: call('model:inspect'), revealModel: call('model:reveal'),
  startServer: call('server:start'), stopServer: call('server:stop'), serverLog: call('server:log'),
  hubSearch: call('hub:search'), hubFiles: call('hub:files'), hubDownload: call('hub:download'), hubDownloadUrl: call('hub:downloadUrl'), hubCancel: call('hub:cancel'), hubActive: call('hub:active'),
  trainStatus: call('train:status'), trainSetup: call('train:setup'), trainRemoveEnv: call('train:removeEnv'), trainInspect: call('train:inspectData'), trainStart: call('train:start'),
  trainFinish: call('train:finishEarly'), trainCancel: call('train:cancel'), trainLog: call('train:log'), trainHistory: call('train:history'), trainDeleteRun: call('train:deleteRun'),
  getChats: call('chats:get'), saveChats: call('chats:save'), exportChat: call('chats:export'),
  pick: call('dialog:pick'), confirm: call('dialog:confirm'), openDataFolder: call('shell:openData'), openExternal: call('shell:openExternal'),
  pathOf: (f) => webUtils.getPathForFile(f),
  onLibrary: on('library:changed'), onServerLog: on('server:log'), onServerState: on('server:state'), onNotice: on('server:notice'),
  onHub: on('hub:progress'), onTrain: on('train:event'), onTrainLog: on('train:log'),
});
