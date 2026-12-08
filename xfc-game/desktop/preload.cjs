'use strict';
const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('xfcDesktop', Object.freeze({
  isFullscreen: () => ipcRenderer.invoke('xfc:fullscreen:get'),
  setFullscreen: value => ipcRenderer.invoke('xfc:fullscreen:set', value === true)
}));
