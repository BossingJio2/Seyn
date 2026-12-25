import {useEffect,useState,useMemo} from 'react';
import {create} from 'zustand';
import {desktop} from '@/desktop';
import {usePlayer,getPlayhead} from '@/state/player';
import {useLyrics} from '@/lyrics/useLyrics';
import {useLyricsSettings,adjustedLyricsPositionMs} from '@/lyrics/settings';
import {parseSavedLyrics} from '@/lyrics/parse';
import {usePrefs} from './history';

const useDisplay=create(()=>({mode:'',error:''}));
export function Displays(){
  const {mode,error}=useDisplay();
  async function select(value:string){
    try{
      const ok=await desktop?.studioDisplay?.(value);
      useDisplay.setState({mode:ok?(value==='unlock'?mode:value):'',error:''});
    }catch{useDisplay.setState({mode:'',error:'Unable to open the display.'});}
  }
  if(!desktop?.studioDisplay)return null;
  return <section><h2>Desktop displays</h2>
    <div className="ss-row">
      {Object.entries({mini:'Mini player',lyrics:'Transparent lyrics',stage:'Karaoke screen',unlock:'Unlock overlay',close:'Close display'}).map(([key,label])=>
        <button key={key} aria-pressed={mode===key} onClick={()=>void select(key)}>{label}</button>)}
    </div>
    <p>Drag a display by its text. Karaoke opens on another monitor when available. Press Esc to close it. Use Unlock overlay after enabling click-through.</p>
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
