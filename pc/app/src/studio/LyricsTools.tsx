import {useEffect,useState,useRef} from 'react';
import {createPortal} from 'react-dom';
import {getPlayhead,usePlayer} from '@/state/player';
import {useLyrics,useLyricsUi} from '@/lyrics/useLyrics';
import {parseSavedLyrics} from '@/lyrics/parse';
import {forgetLyrics} from '@/lyrics/repository';
import {queryClient} from '@/lib/queryClient';
type Pip={requestWindow:(size:{width:number,height:number})=>Promise<Window>};
function Microphone(){
  const stop=useRef<(()=>void)|null>(null);
  const [running,set]=useState(false),[error,report]=useState('');
  const volume=useRef<GainNode|null>(null),wet=useRef<GainNode|null>(null);
  const busy=useRef(false);
  useEffect(()=>()=>{busy.current=false;stop.current?.();},[]);
  async function begin(){
    if(busy.current)return;
    busy.current=true;report('');
    let stream:MediaStream|undefined,ctx:AudioContext|undefined;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!busy.current){stream.getTracks().forEach(t=>t.stop());return;}
      ctx=new AudioContext({latencyHint:'interactive'});
      const source=ctx.createMediaStreamSource(stream),verb=ctx.createConvolver();
      const buffer=ctx.createBuffer(2,Math.round(ctx.sampleRate*1.2),ctx.sampleRate);
      for(let ch=0;ch<2;ch++){
        const data=buffer.getChannelData(ch);
        for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3;
      }
      verb.buffer=buffer;
      const output=new GainNode(ctx,{gain:0}),send=new GainNode(ctx,{gain:0});
      volume.current=output;wet.current=send;
      source.connect(output);source.connect(verb).connect(send).connect(output);
      output.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      stop.current=()=>{busy.current=false;stream?.getTracks().forEach(t=>t.stop());void ctx?.close();stop.current=null;};
      set(true);
    }catch{stream?.getTracks().forEach(t=>t.stop());void ctx?.close();busy.current=false;report('Microphone unavailable. Check Windows permissions.');}
  }
  return <section><h2>Microphone monitor</h2><p>Use headphones to prevent feedback. Monitoring starts muted and stops when you leave this view.</p>
    <button onClick={()=>running?(stop.current?.(),set(false)):void begin()}>{running?'Stop microphone':'Enable microphone'}</button>
    {running&&<div className="ss-grid">{[volume,wet].map((ref,i)=><label key={i}>{i?'Reverb':'Monitor volume'}<input type="range" min={0} max={0.8} step={0.01} defaultValue={0}
      onChange={e=>{const n=ref.current;if(n)n.gain.setTargetAtTime(e.target.valueAsNumber,n.context.currentTime,0.02);}}/></label>)}</div>}
    <p role="status">{error}</p></section>;
}
function Floating({close}:{close:()=>void}){
  const {data}=useLyrics();
  const now=usePlayer(s=>s.nowPlaying),playing=usePlayer(s=>s.status==='playing');
  const [ms,tick]=useState(0);
  useEffect(()=>{const id=setInterval(()=>tick((getPlayhead()?.sec??0)*1000),100);return ()=>clearInterval(id);},[]);
  const lines=data?.lines??[];
  const i=lines.findLastIndex(l=>l.timeMs<=ms);
  return <div style={{background:'#12111b',color:'white',minHeight:'100vh',font:'600 22px system-ui',padding:'5vw'}}>
    <button onClick={close} style={{float:'right'}}>Close</button><small>{now?.title}</small>
    <div style={{marginTop:14,display:'flex',gap:12}}>
      <button onClick={()=>usePlayer.getState().previous()}>Previous</button>
      <button onClick={()=>usePlayer.getState().togglePlay()}>{playing?'Pause':'Play'}</button>
      <button onClick={()=>usePlayer.getState().next()}>Next</button>
    </div><p>{lines[i]?.text||'…'}</p><p style={{opacity:0.5}}>{lines[i+1]?.text}</p></div>;
}
export function LyricsTools(){
  const id=usePlayer(s=>s.nowPlaying?.videoId),title=usePlayer(s=>s.nowPlaying?.title);
  const [draft,edit]=useState(''),[note,say]=useState('');
  const [pip,show]=useState<Window|null>(null);
  const api=(window as Window&{documentPictureInPicture?:Pip}).documentPictureInPicture;
  useEffect(()=>{edit(id?localStorage.getItem('seyn.lrc.'+id)??'':'');say('');},[id]);
  useEffect(()=>()=>pip?.close(),[pip]);
  function commit(){
    if(!id)return;
    try{
      if(draft.trim()&&!parseSavedLyrics('lrc',draft)?.lines.length)throw Error();
      if(draft.trim())localStorage.setItem('seyn.lrc.'+id,draft);else localStorage.removeItem('seyn.lrc.'+id);
      forgetLyrics();useLyricsUi.getState().pick(id,null);
      void queryClient.invalidateQueries({queryKey:['lyrics',id]});
      say(draft.trim()?'Local lyrics saved.':'Using standard lyric sources.');
    }catch{say('Check the timestamps and available local storage.');}
  }
  return <><section><h2>{title||'Play a song to edit its lyrics'}</h2>
    {id&&<><label className="ss-file">Open LRC<input type="file" accept=".lrc" onChange={async e=>{
      const f=e.target.files?.[0];if(!f)return;if(f.size>500000)return say('File exceeds 500 KB.');
      const body=await f.text();if(usePlayer.getState().nowPlaying?.videoId===id)edit(body);
    }}/></label>
    <textarea aria-label="Timed lyrics" rows={9} placeholder="[00:12.50] Enter your own words" style={{width:'100%',marginTop:16,border:'1px solid #8886',padding:12}} value={draft} onChange={e=>edit(e.target.value)}/>
    <div className="ss-row"><button onClick={commit}>{draft.trim()?'Save for this song':'Remove override'}</button>
    {api&&<button onClick={async()=>{try{const w=await api.requestWindow({width:620,height:270});w.document.body.style.margin='0';show(w);w.onpagehide=()=>show(null);}catch{say('Floating display unavailable on this system.');}}}>Float lyrics</button>}</div></>}
    {pip&&createPortal(<Floating close={()=>pip.close()}/>,pip.document.body)}
    <p role="status">{note}</p></section><Microphone/></>;
}
