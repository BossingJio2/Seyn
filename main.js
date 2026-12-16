'use strict';
const {app,BrowserWindow,WebContentsView,session,ipcMain,shell}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {providers,shortcuts,providerFor,allowed,blockedTracker,destination}=require('./policy');
let win, profile, prefs, active=0, nextId=1, blocked=0, quitting=false;
const tabs=new Map(); const defaults={shields:true,theme:'dark',favorites:[]};
const settingsPath=()=>path.join(app.getPath('userData'),'seyn-settings.json');
function readPrefs(){try{const p=JSON.parse(fs.readFileSync(settingsPath(),'utf8'));return {shields:p.shields!==false,theme:p.theme==='light'?'light':'dark',favorites:Array.isArray(p.favorites)?p.favorites.filter(x=>x&&providerFor(x.url)&&typeof x.title==='string').slice(0,100):[]}}catch{return {...defaults,favorites:[]}}}
function save(){try{fs.writeFileSync(settingsPath(),JSON.stringify(prefs,null,2))}catch(e){console.warn('Settings save failed:',e.message)}}
function current(){return tabs.get(active)}
function status(){if(!win||win.isDestroyed()||win.webContents.isDestroyed())return;win.webContents.send('state',{active,blocked,shields:prefs.shields,theme:prefs.theme,favorites:prefs.favorites,shortcuts,tabs:[...tabs.values()].map(t=>({id:t.id,title:t.title,url:t.url,loading:t.loading,audible:t.audible,muted:t.w.isAudioMuted(),error:t.error,back:t.w.navigationHistory.canGoBack(),forward:t.w.navigationHistory.canGoForward()}))})}
function bounds(){if(!win||win.isDestroyed())return;const [width,height]=win.getContentSize();for(const t of tabs.values()){t.view.setBounds({x:224,y:100,width:Math.max(1,width-224),height:Math.max(1,height-54-100)});t.view.setVisible(t.id===active&&!t.error)}}
function select(id){active=tabs.has(id)?id:0;bounds();status()}
function closeTab(id){const t=tabs.get(id);if(!t)return;tabs.delete(id);win.contentView.removeChildView(t.view);if(!t.w.isDestroyed())t.w.close();if(active===id)active=[...tabs.keys()].at(-1)||0;bounds();status()}
function load(t,url){if(!allowed(url)){t.error='Only YouTube Music and Google sign-in can open here.';bounds();status();return}t.error='';t.url=url;t.title=providerFor(url)?.name||'Sign in';t.loading=true;bounds();status();t.w.loadURL(url).catch(e=>{if(!tabs.has(t.id)||t.url!==url||String(e).includes('ERR_ABORTED'))return;t.error='This service could not load. Retry or open it in your default browser.';t.loading=false;bounds();status()})}
function openTab(url){if(!allowed(url))return;if(tabs.size>=12){win.webContents.send('notice','Close a tab before opening another (12-tab limit).');return;}const view=new WebContentsView({webPreferences:{partition:'persist:seyn-music',nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,backgroundThrottling:false,allowRunningInsecureContent:false,spellcheck:false}});
 const w=view.webContents,id=nextId++,t={id,view,w,url,title:providerFor(url)?.name||'Sign in',loading:true,audible:false,error:''};tabs.set(id,t);win.contentView.addChildView(view);view.setVisible(false);
 const guard=(event,oldUrl)=>{const target=event.url||oldUrl;if(event.isMainFrame===false)return;if(!allowed(target)){event.preventDefault();if(t.id===active){win.webContents.send('notice','Navigation outside YouTube Music was blocked.')}}};
 w.on('will-navigate',guard);w.on('will-redirect',guard);
 w.setWindowOpenHandler(({url})=>{if(allowed(url))setImmediate(()=>openTab(url));else win.webContents.send('notice','External pop-up blocked.');return {action:'deny'}});
 w.on('page-title-updated',(_e,title)=>{t.title=String(title).slice(0,100);status()});
 w.on('did-start-loading',()=>{t.loading=true;status()});
 w.on('did-stop-loading',()=>{t.loading=false;status()});
 w.on('did-navigate',(_e,url)=>{t.url=url;t.error='';bounds();status()});
 w.on('did-navigate-in-page',(_e,url,main)=>{if(main){t.url=url;status()}});
 w.on('did-fail-load',(_e,code,description,url,isMain)=>{if(isMain&&code!==-3){t.error='Unable to load this service ('+description+').';t.loading=false;bounds();status()}});
 w.on('media-started-playing',()=>{t.audible=true;status()});w.on('media-paused',()=>{t.audible=w.isCurrentlyAudible();status()});w.on('audio-state-changed',()=>{t.audible=w.isCurrentlyAudible();status()});
 w.on('render-process-gone',()=>{t.error='This tab stopped unexpectedly. Reload to recover.';t.loading=false;bounds();status()});
 w.on('before-input-event',(event,input)=>{if(input.type!=='keyDown'||!input.control)return;const k=input.key.toLowerCase();if(['l','t','w'].includes(k)){event.preventDefault();if(k==='w')closeTab(id);if(k==='t')openTab(providers[0].url);if(k==='l'){win.webContents.focus();win.webContents.send('focus-address')}}});
 select(id);load(t,url);
}
function setupProfile(){profile=session.fromPartition('persist:seyn-music');profile.setPermissionRequestHandler((_w,p,cb)=>cb(false));profile.setPermissionCheckHandler(()=>false);
 profile.webRequest.onBeforeRequest({urls:['https://*/*']},(d,cb)=>{const denyNavigation=d.resourceType==='mainFrame'&&!allowed(d.url);const filtered=d.resourceType!=='mainFrame'&&prefs.shields&&blockedTracker(d.url);cb({cancel:denyNavigation||filtered});if(filtered){blocked++;if(blocked%5===1)status()}});
 profile.on('will-download',(event)=>{event.preventDefault();if(win&&!win.isDestroyed())win.webContents.send('notice','Downloads are disabled in music mode.')});
}
function createWindow(){win=new BrowserWindow({width:1280,height:800,minWidth:900,minHeight:600,show:false,backgroundColor:'#101017',title:'Seyn',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.removeMenu();win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
 win.on('resize',bounds);win.on('closed',()=>{for(const t of tabs.values())if(!t.w.isDestroyed())t.w.close();tabs.clear();active=0;win=null});
 win.webContents.on('did-finish-load',status);win.webContents.once('did-finish-load',()=>openTab(providers[0].url));win.once('ready-to-show',()=>win.show());win.loadFile(path.join(__dirname,'ui','index.html'));
}
function trusted(event){return win&&!win.isDestroyed()&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame}
ipcMain.handle('seyn:command',async(event,cmd,arg)=>{if(!trusted(event))return;const t=current();switch(cmd){
 case 'state':status();break;
 case 'home':select(0);break;
 case 'shortcut':if(shortcuts.some(s=>s.url===arg)){if(t)load(t,arg);else openTab(arg)}break;
 case 'open':if(typeof arg==='string')openTab(arg);break;
 case 'select':select(Number(arg));break;
 case 'close':closeTab(Number(arg));break;
 case 'navigate':{const url=destination(arg?.value);if(!url){win.webContents.send('notice','Enter a YouTube Music URL or search for a song.');break}if(t)load(t,url);else openTab(url);break;}
 case 'back':if(t?.w.navigationHistory.canGoBack())t.w.navigationHistory.goBack();break;
 case 'forward':if(t?.w.navigationHistory.canGoForward())t.w.navigationHistory.goForward();break;
 case 'reload':if(t)load(t,t.url);break;
 case 'mute':if(t)t.w.setAudioMuted(!t.w.isAudioMuted());status();break;
 case 'mute-tab':{const tab=tabs.get(Number(arg));if(tab)tab.w.setAudioMuted(!tab.w.isAudioMuted());status();break;}
 case 'playpause':{const target=tabs.get(Number(arg))||t;if(target&&providerFor(target.url)){try{const result=await target.w.executeJavaScript("(()=>{const m=[...document.querySelectorAll('audio,video')].find(x=>!x.paused)||document.querySelector('audio,video');if(!m)return false;if(m.paused){m.play().catch(()=>{});}else m.pause();return true})()");if(!result)win.webContents.send('notice','Use YouTube Music’s playback controls for this tab.')}catch{win.webContents.send('notice','Playback controls are unavailable.')}}break;}
 case 'shield':prefs.shields=!prefs.shields;save();status();break;
 case 'theme':prefs.theme=prefs.theme==='dark'?'light':'dark';save();status();break;
 case 'favorite':if(t&&providerFor(t.url)){if(prefs.favorites.some(f=>f.url===t.url))prefs.favorites=prefs.favorites.filter(f=>f.url!==t.url);else prefs.favorites=[{url:t.url,title:t.title},...prefs.favorites].slice(0,100);save();status()}break;
 case 'remove-favorite':prefs.favorites=prefs.favorites.filter(f=>f.url!==arg);save();status();break;
 case 'external':if(t&&allowed(t.url))await shell.openExternal(t.url);break;
 case 'clear-data':{for(const id of [...tabs.keys()])closeTab(id);await profile.clearStorageData();await profile.clearCache();blocked=0;status();win.webContents.send('notice','Music-site cookies and cache cleared.');break;}
}});
app.whenReady().then(()=>{prefs=readPrefs();setupProfile();createWindow();app.on('activate',()=>{if(!win)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
