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
  if(mode==='unlock'){panel?.setIgnoreMouseEvents(false);return !!panel;}
  if(!['mini','lyrics','stage','close'].includes(String(mode)))return false;
  panel?.destroy();
  if(mode==='close')return false;
  const stage=mode==='stage',mini=mode==='mini',transparent=mode==='lyrics';
  const home=screen.getDisplayMatching(owner.getBounds());
  const target=stage?screen.getAllDisplays().find(d=>d.id!==home.id)??home:home;
  const area=target.workArea;
  const width=Math.min(area.width,stage?area.width:mini?390:850);
  const height=Math.min(area.height,stage?area.height:mini?174:232);
  const w=new BrowserWindow({width,height,show:false,frame:false,transparent,
    x:area.x+Math.floor((area.width-width)/2),y:area.y+Math.max(0,area.height-height-(stage?0:36)),
    alwaysOnTop:!stage,skipTaskbar:false,resizable:!transparent,
    backgroundColor:transparent?'#00000000':'#151423',
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  panel=w;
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
  *{box-sizing:border-box}body{margin:0;color:white;font:600 15px system-ui;text-align:center;display:grid;align-content:center;height:100vh;-webkit-app-region:drag;overflow:hidden;background:${transparent?'transparent':'radial-gradient(circle at top left,#493677,#141322 85%)'}}
  div{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:3px 15px;text-shadow:0 2px 5px black,0 0 8px #000}
  #line,#second{font-size:${stage?'4.3vw':'29px'};white-space:normal;line-height:1.2;max-height:3.6em}
  #second{color:#9bffe0;font-size:${stage?'3vw':'22px'}}#after{opacity:.8;font-size:${stage?'2vw':'17px'}}
  #song{color:#e1d4ff;margin-bottom:7px;font-size:${mini?'20px':'16px'}}
  button{background:#242338df;border:1px solid #ffffff44;color:white;border-radius:32px;padding:7px 14px;cursor:pointer;margin:7px 3px;-webkit-app-region:no-drag}button:hover{background:#624cb1}
  </style><div id="song">Seyn</div><div id="line"></div><div id="second"></div><div id="after"></div>
  <section><button data-id="previous">Back</button><button data-id="togglePlay" id="play">Play</button><button data-id="next">Next</button>
  ${transparent?'<button data-id="lock" title="Unlock in Seyn Studio">Click through</button>':''}<button data-id="close">Close</button></section>
  <script>let n=0;document.onclick=e=>{if(e.target.dataset.id)document.title=e.target.dataset.id+'|'+(++n)};
  document.onkeydown=e=>{if(e.key==='Escape')document.title='close|'+(++n)};
  window.render=arr=>['song','line','second','after','play'].forEach((id,i)=>document.getElementById(id).textContent=arr[i])</script>`;
  await w.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
  if(w.isDestroyed())return false;
  if(stage)w.setFullScreen(true);
  w.show();return true;
}
