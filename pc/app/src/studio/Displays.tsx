import {useEffect,useState,useMemo} from 'react';
import {create} from 'zustand';
import {desktop} from '@/desktop';
import {usePlayer,getPlayhead} from '@/state/player';
import {useLyrics} from '@/lyrics/useLyrics';
import {useLyricsSettings,adjustedLyricsPositionMs} from '@/lyrics/settings';
import {parseSavedLyrics} from '@/lyrics/parse';
import {usePrefs} from './history';

import {MonitorPlay,Mic2,Subtitles,LockOpen,X,Check,ArrowUpRight} from 'lucide-react';
const modes=[
  {key:'mini',title:'Mini player',detail:'Keep playback controls on top.',Icon:MonitorPlay},
  {key:'lyrics',title:'Transparent lyrics',detail:'Float synced lines over other apps.',Icon:Subtitles},
  {key:'stage',title:'Karaoke screen',detail:'Show lyrics full screen on a second display when connected.',Icon:Mic2},
];
const useDisplay=create(()=>({mode:'',error:'',busy:false}));
export function Displays(){
  const {mode,error,busy}=useDisplay();
  const active=modes.find(m=>m.key===mode);
  async function select(value:string){
    if(useDisplay.getState().busy)return;
    useDisplay.setState({busy:true,error:''});
    try{
      const ok=await desktop?.studioDisplay?.(value);
      useDisplay.setState({mode:ok?(value==='unlock'?mode:value):'',error:!ok&&value!=='close'?'Display closed. Select a display to reopen it.':''});
    }catch{useDisplay.setState({mode:'',error:'Unable to open the display. Try again.'});}
    finally{useDisplay.setState({busy:false});}
  }
  if(!desktop?.studioDisplay)return null;
  return <section className="ss-panel">
    <div className="ss-heading"><h2>Desktop displays</h2>
      <span className="ss-status" role="status" data-live={!!active}>{busy?'Updating…':active?active.title+' open':'Off'}</span>
    </div>
    <div className="ss-choices">
      {modes.map(({key,title,detail,Icon})=>
        <button className="ss-choice" key={key} disabled={busy} aria-pressed={mode===key}
          onClick={()=>{if(mode!==key)void select(key);}}>
          <span className="ss-heading"><span className="ss-symbol"><Icon size={22}/></span>{mode===key?<Check size={17}/>:<ArrowUpRight size={16}/>}</span>
          <strong>{title}</strong><span className="ss-detail">{detail}</span>
        </button>)}
    </div>
    {active&&<div className="ss-actions">
      <span className="ss-detail">{mode==='stage'?'Press Esc to exit full screen.':mode==='lyrics'?'Drag the lyrics to move them. Unlock to restore mouse controls.':'Drag the title to move the player.'}</span>
      {mode==='lyrics'&&<button disabled={busy} onClick={()=>void select('unlock')}><LockOpen size={15}/>Unlock overlay</button>}
      <button disabled={busy} onClick={()=>void select('close')}><X size={15}/>Close display</button>
    </div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
function Feed({mode}:{mode:string}){
  const now=usePlayer(s=>s.nowPlaying),playing=usePlayer(s=>s.status==='playing');
  const {data}=useLyrics();
  const offset=useLyricsSettings(s=>s.offsetMs);
  const second=useMemo(()=>{
    try{return parseSavedLyrics('lrc',localStorage.getItem('seyn.second.'+now?.videoId)??'')?.lines??[];}catch{return [];}
  },[now?.videoId,mode]);
  useEffect(()=>{
    let busy=false,done=false,last='',pulse=0;
    const tick=async()=>{
      if(busy||done)return;
      const ms=adjustedLyricsPositionMs((getPlayhead()?.sec??0)*1000,offset);
      const lines=data?.lines??[],i=lines.findLastIndex(l=>l.timeMs<=ms);
      const values=[now?.title||'Seyn',mode==='mini'?'':lines[i]?.text??'',
        mode==='mini'?'':second.findLast(l=>l.timeMs<=ms)?.text??'',
        mode==='mini'?now?.artist??'':lines[i+1]?.text??'',playing?'Pause':'Play'].map(s=>s.slice(0,2000));
      const key=JSON.stringify(values);
      if(last===key&&++pulse<10)return;
      pulse=0;last=key;busy=true;
      try{
        const active=await desktop?.studioDisplay?.('update',values);
        if(!active&&!done)useDisplay.setState({mode:''});
      }catch{if(!done)useDisplay.setState({mode:''});}finally{busy=false;}
    };
    void tick();const timer=setInterval(tick,150);
    return ()=>{done=true;clearInterval(timer);};
  },[now,data,mode,playing,second,offset]);
  return null;
}
export function StudioBackground(){
  const mode=useDisplay(s=>s.mode),watch=usePrefs(s=>s.watch);
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    const changed=()=>refresh(n=>n+1);
    window.addEventListener('seyn-folders',changed);
    return ()=>window.removeEventListener('seyn-folders',changed);
  },[]);
  useEffect(()=>{
    if(!watch)return;
    let scanning=false,again=false,done=false;
    async function scan(){
      if(scanning){again=true;return;}
      scanning=true;
      try{do{
        again=false;await (await import('@/playback/download')).syncDownloadsWithDisk();
      }while(again&&!done);}catch{/* Retry on the next change. */}finally{scanning=false;}
    }
    const stop=desktop?.monitor?.(true,()=>void scan());
    const timer=setInterval(()=>{if(!document.hidden)void scan();},300000);
    return ()=>{done=true;stop?.();clearInterval(timer);};
  },[watch,revision]);
  return mode?<Feed mode={mode}/>:null;
}
