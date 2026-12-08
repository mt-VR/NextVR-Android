import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import path from 'node:path';

const root=path.resolve('xfc-game/desktop');
test('Windows installer bundles the real game and stays independent of Android',async()=>{
 const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
 assert.equal(pkg.build.win.target[0].target,'nsis');
 assert.equal(pkg.build.nsis.oneClick,false);
 assert.ok(pkg.build.extraResources[0].filter.includes('assets/**'));
 assert.ok(pkg.build.extraResources[0].filter.includes('src/**'));
 assert.equal(pkg.build.nsis.createDesktopShortcut,true);
});

test('desktop secure origin, fullscreen controls and navigation protections',async()=>{
 const script=await readFile(path.join(root,'main.cjs'),'utf8');
 const handlers={},ipc={},hooks={},scheme={};let instance,protocolHandler;
 class FakeWindow {
  constructor(options){this.options=options;instance=this;this.webContents={on:(k,f)=>hooks[k]=f,setWindowOpenHandler:f=>hooks.open=f};}
  setFullScreen(value){this.full=value;} isFullScreen(){return this.full??true;}
  on(k,f){hooks[k]=f;} async loadURL(url){this.url=url;}
 }
 const fake={app:{isPackaged:false,whenReady:()=>Promise.resolve(),on(){},quit(){}},BrowserWindow:FakeWindow,
  ipcMain:{handle:(k,f)=>ipc[k]=f},protocol:{registerSchemesAsPrivileged:x=>scheme.data=x,handle:(k,f)=>protocolHandler=f},
  net:{fetch:url=>url}};
 const require=createRequire(import.meta.url);
 vm.runInNewContext(script,{require:id=>id==='electron'?fake:require(id),__dirname:root,process,URL,Response,console});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(scheme.data[0].privileges.secure,true);
 assert.equal(instance.url,'xfc://xfc.local/');assert.equal(instance.options.fullscreen,true);
 assert.equal(instance.options.webPreferences.nodeIntegration,false);
 assert.equal(instance.options.webPreferences.contextIsolation,true);
 assert.match(protocolHandler({url:'xfc://xfc.local/src/main.js'}),/src\/main\.js$/);
 assert.equal((await protocolHandler({url:'xfc://xfc.local/%2e%2e%2fsecret'})).status,404);
 assert.equal((await protocolHandler({url:'xfc://evil.local/index.html'})).status,404);
 assert.equal(ipc['xfc:fullscreen:set']({sender:{}},false),false);
 assert.equal(ipc['xfc:fullscreen:set']({sender:instance.webContents},false),true);assert.equal(instance.full,false);
 let prevented=false;hooks['before-input-event']({preventDefault(){prevented=true;}},{type:'keyDown',key:'F11'});
 assert.equal(prevented,true);assert.equal(instance.full,true);
 assert.equal(hooks.open().action,'deny');
});
