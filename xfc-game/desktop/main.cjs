'use strict';
const {app, BrowserWindow, ipcMain, protocol, net} = require('electron');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

// Stable secure origin: modules, gamepads and saved games without a server.
protocol.registerSchemesAsPrivileged([{scheme:'xfc', privileges:{standard:true, secure:true, supportFetchAPI:true, corsEnabled:true, stream:true}}]);
const origin = 'xfc://xfc.local';
let window;
function gamePath(url, root) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'xfc:' || parsed.hostname !== 'xfc.local') return null;
  let request;
  try { request = decodeURIComponent(parsed.pathname); } catch { return null; }
  if (request.includes('\0') || request.includes('\\')) return null;
  const target = path.resolve(root, '.' + (request === '/' ? '/index.html' : request));
  const relative = path.relative(root, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return target;
}
async function launch() {
  const root = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.resolve(__dirname, '..');
  protocol.handle('xfc', request => {
    const target = gamePath(request.url, root);
    return target ? net.fetch(pathToFileURL(target).href) : new Response('Não encontrado', {status:404});
  });
  window = new BrowserWindow({
    title:'XFC 27', width:1280, height:720, minWidth:800, minHeight:450,
    fullscreen:true, backgroundColor:'#080d17', autoHideMenuBar:true,
    icon:path.join(root,'assets/brand/xfc-icon.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'), nodeIntegration:false, contextIsolation:true, sandbox:true}
  });
  window.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin + '/')) event.preventDefault();
  });
  window.webContents.on('before-input-event', (event,input) => {
    if (input.type === 'keyDown' && !input.isAutoRepeat && (input.key === 'F11' || (input.alt && input.key === 'Enter'))) {
      window.setFullScreen(!window.isFullScreen()); event.preventDefault();
    }
  });
  window.on('closed', () => { window = null; });
  await window.loadURL(origin + '/');
}
ipcMain.handle('xfc:fullscreen:get', event => event.sender === window?.webContents && window.isFullScreen());
ipcMain.handle('xfc:fullscreen:set', (event, value) => {
  if (event.sender !== window?.webContents || typeof value !== 'boolean') return false;
  window.setFullScreen(value); return true;
});
app.whenReady().then(launch).catch(error => {console.error(error); app.quit();});
app.on('window-all-closed', () => app.quit());
