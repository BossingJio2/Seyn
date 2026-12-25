import {BrowserWindow,screen,app} from 'electron';
import {watch,type FSWatcher} from 'node:fs';
import {join} from 'node:path';
import {libraryFolders} from './folders';
import {appRoot} from './appPaths';

let panel:BrowserWindow|undefined;
let watchers:FSWatcher[]=[];
let timer:ReturnType<typeof setTimeout>|undefined;
export function watchLibrary(owner:BrowserWindow|null,on:boolean){
  for(const w of watchers)w.close();
  watchers=[];clearTimeout(timer);
  if(!on||!owner)return;
  const {roots,destination}=libraryFolders();
  for(const root of new Set([join(appRoot(),'songs'),...roots,destination].filter(Boolean))){
    try{
      const w=watch(root,{recursive:process.platform==='win32',persistent:false},(_,name)=>{
        if(name&&/\.[a-z0-9]{2,5}$/i.test(name)&&!(/\.(flac|m4a|mp3|opus|ogg|webm|wav|aac|alac|mp4|lrc|ttml)$/i.test(name)))return;
        clearTimeout(timer);
        timer=setTimeout(()=>{if(!owner.isDestroyed())owner.webContents.send('seyn:scan');},1200);
      });
      w.on('error',()=>w.close());watchers.push(w);
    }catch{/* Disconnected drives are retried on the next scan. */}
  }
}
app.once('before-quit',()=>{watchLibrary(null,false);panel?.destroy();});

export async function display(owner:BrowserWindow|null,mode:unknown,value:unknown){
  if(!owner)return false;
  if(mode==='update'){
    const w=panel;
    if(!w||w.isDestroyed())return false;
    if(!Array.isArray(value)||value.length!==5||!value.every(s=>typeof s==='string'&&s.length<4096))return true;
    const data=JSON.stringify(value);
    await w.webContents.executeJavaScript('window.render?.('+data+')').catch(()=>{});
    return true;
  }
  if(mode==='unlock'){
    const w=panel;
    if(!w||w.isDestroyed())return false;
    w.setIgnoreMouseEvents(false);
    await w.webContents.executeJavaScript("document.body.classList.remove('locked')");
    return true;
  }
  if(!['mini','lyrics','stage','close'].includes(String(mode)))return false;
  panel?.destroy();
  if(mode==='close')return false;
  const stage=mode==='stage',mini=mode==='mini',transparent=mode==='lyrics';
  const home=screen.getDisplayMatching(owner.getBounds());
  const target=stage?screen.getAllDisplays().find(d=>d.id!==home.id)??home:home;
  const area=target.workArea;
  const width=Math.min(area.width,stage?area.width:mini?390:850);
  const height=Math.min(area.height,stage?area.height:mini?174:270);
  const w=new BrowserWindow({width,height,minWidth:Math.min(width,300),minHeight:Math.min(height,155),show:false,frame:false,transparent,
    x:area.x+Math.floor((area.width-width)/2),y:area.y+Math.max(0,area.height-height-(stage?0:36)),
    alwaysOnTop:!stage,skipTaskbar:false,resizable:!transparent,
    backgroundColor:transparent?'#00000000':'#151423',
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  panel=w;
  const closePanel=()=>{if(!w.isDestroyed())w.destroy();};
  owner.once('closed',closePanel);
  owner.webContents.once('render-process-gone',closePanel);
  w.once('closed',()=>{
    owner.removeListener('closed',closePanel);
    if(!owner.isDestroyed())owner.webContents.removeListener('render-process-gone',closePanel);
  });
  w.on('closed',()=>{if(panel===w)panel=undefined;});
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',event=>event.preventDefault());
  w.on('page-title-updated',(event,title)=>{
    event.preventDefault();
    const action=title.split('|')[0];
    if(action==='close')w.close();
    else if(action==='lock'&&transparent)w.setIgnoreMouseEvents(true,{forward:true});
    else if(action&&['previous','togglePlay','next'].includes(action)&&!owner.isDestroyed())
      owner.webContents.send('bitchord-playback:tray-action',action);
  });
  const html=`<!doctype html><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
  <title>Seyn</title><style>
  *{box-sizing:border-box}
  body{margin:0;color:#fff;font:550 15px "Segoe UI",system-ui;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:7px;padding:14px 22px;height:100vh;-webkit-app-region:drag;overflow:hidden;background:${transparent?'transparent':'radial-gradient(ellipse at 8% 0%,#433661,transparent 78%),#131420'}}
  div{flex-shrink:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:1.25;text-shadow:0 2px 5px #0009}
  div:empty{display:none}
  #line,#second{font-size:${stage?'min(4.1vw,8vh)':'clamp(20px,3.8vw,30px)'};font-weight:700;white-space:normal;overflow-wrap:anywhere;max-height:2.55em}
  #second{color:#a7f1d9;font-size:${stage?'min(2.7vw,5vh)':'20px'}}
  #after{color:#d2cee5;font-size:${stage?'2vw':'15px'}}
  #song{color:${mini?'white':'#d3c7fb'};font-weight:650;font-size:${mini?'21px':'15px'}}
  section{display:flex;align-items:center;justify-content:center;gap:8px;flex:none;margin-top:6px}
  button{display:grid;place-items:center;background:#ffffff12;border:1px solid #ffffff24;color:#fff;border-radius:30px;height:36px;min-width:36px;padding:0 12px;font:600 13px "Segoe UI";cursor:pointer;-webkit-app-region:no-drag}
  button:hover{background:#ffffff32}button:focus-visible{outline:2px solid #cbbaff}
  #play{min-width:82px;background:#e2d8ff;color:#281c46}
  #play:hover{background:white}
  [data-id=close]{position:absolute;right:10px;top:10px;min-width:28px;height:28px;font-size:18px;padding:0}
  body.overlay{background:#10101ed9;border:1px solid #ffffff26;border-radius:20px}
  body.locked{background:transparent;border-color:transparent}
  body.locked section,body.locked #song{display:none}
  body.locked div{text-shadow:0 2px 4px #000,0 0 6px #000,0 0 14px #000}
  #song{padding:0 30px}
  </style><body class="${transparent?'overlay':''}"><div id="song">Seyn</div><div id="line"></div><div id="second"></div><div id="after"></div>
  <section><button data-id="previous" aria-label="Previous track" title="Previous track">❮</button><button data-id="togglePlay" id="play">Play</button><button data-id="next" aria-label="Next track" title="Next track">❯</button>
  ${transparent?'<button data-id="lock" title="Unlock from Desktop displays in Seyn Studio">Click through</button>':''}<button data-id="close" aria-label="Close display" title="Close (Esc)">×</button></section>
  <script>let n=0;document.onclick=e=>{if(e.target.dataset.id==='lock')document.body.classList.add('locked');if(e.target.dataset.id)document.title=e.target.dataset.id+'|'+(++n)};
  document.onkeydown=e=>{if(e.key==='Escape')document.title='close|'+(++n)};
  window.render=arr=>['song','line','second','after','play'].forEach((id,i)=>document.getElementById(id).textContent=arr[i])</script>`;
  try{await w.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));}catch(e){closePanel();throw e;}
  if(w.isDestroyed())return false;
  if(stage)w.setFullScreen(true);
  w.show();return true;
}
