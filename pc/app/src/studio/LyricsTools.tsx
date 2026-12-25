import {useLyricsSettings,adjustedLyricsPositionMs} from '@/lyrics/settings';
import {useEffect,useState,useRef,useMemo} from 'react';
import {createPortal} from 'react-dom';
import {getPlayhead,usePlayer} from '@/state/player';
import {useLyrics,useLyricsUi} from '@/lyrics/useLyrics';
import {parseSavedLyrics} from '@/lyrics/parse';
import {forgetLyrics} from '@/lyrics/repository';
import {queryClient} from '@/lib/queryClient';
import {romanize,markTime} from './roman';
import {guide,pitch,points} from './pitch';
type Pip={requestWindow:(size:{width:number,height:number})=>Promise<Window>};
function Microphone(){
  const stop=useRef<(()=>void)|null>(null);
  const [running,set]=useState(false),[error,report]=useState('');
  const volume=useRef<GainNode|null>(null),wet=useRef<GainNode|null>(null);
  const busy=useRef(false);
  const [score,display]=useState(''),[text,write]=useState('');
  const id=usePlayer(s=>s.nowPlaying?.videoId);
  const targets=useRef<ReturnType<typeof guide>>([]);
  const total=useRef({sum:0,count:0});
  useEffect(()=>{
    const saved=id?localStorage.getItem('seyn.guide.'+id)??'':'';
    write(saved);display('');total.current={sum:0,count:0};
    try{targets.current=guide(saved);}catch{targets.current=[];}
  },[id]);
  function applyGuide(){
    if(!id)return;
    try{
      const rows=guide(text);
      localStorage.setItem('seyn.guide.'+id,text);
      targets.current=rows;total.current={sum:0,count:0};display('');
      report(rows.length+' targets saved.');
    }catch{report('Use ordered, non-overlapping times and MIDI notes from 36 to 84.');}
  }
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
      const analyser=ctx.createAnalyser();analyser.fftSize=4096;
      source.connect(analyser);
      const samples=new Float32Array(4096);
      const timer=setInterval(()=>{
        const sec=getPlayhead()?.sec??0;
        const target=usePlayer.getState().status==='playing'?targets.current.find(r=>r.start<=sec&&sec<r.end):undefined;
        const t=total.current;
        let line='';
        if(target){
          analyser.getFloatTimeDomainData(samples);
          const note=pitch(samples,analyser.context.sampleRate);
          t.count++;t.sum+=note===null?0:points(note,target.note);
          line='Target '+target.note+' · Voice '+(note?.toFixed(1)??'—')+' · ';
        }
        display(t.count?line+'Score '+Math.round(t.sum/t.count)+'%':'');
      },100);
      stop.current=()=>{clearInterval(timer);busy.current=false;stream?.getTracks().forEach(t=>t.stop());void ctx?.close();stop.current=null;};
      set(true);
    }catch{stream?.getTracks().forEach(t=>t.stop());void ctx?.close();busy.current=false;report('Microphone unavailable. Check Windows permissions.');}
  }
  return <section><h2>Microphone monitor</h2><p>Use headphones to prevent feedback. Monitoring starts muted and stops when you leave this view.</p>
    <button onClick={()=>running?(stop.current?.(),set(false)):void begin()}>{running?'Stop microphone':'Enable microphone'}</button>
    {running&&<div className="ss-grid">{[volume,wet].map((ref,i)=><label key={i}>{i?'Reverb':'Monitor volume'}<input type="range" min={0} max={0.8} step={0.01} defaultValue={0}
      onChange={e=>{const n=ref.current;if(n)n.gain.setTargetAtTime(e.target.valueAsNumber,n.context.currentTime,0.02);}}/></label>)}</div>}
    {id&&<details><summary>Karaoke pitch scoring</summary>
      <p>Enter a guide for this song, one line per note with start seconds, end seconds and MIDI note (36–84). Choose Save, enable the microphone and play. Silence during a target scores zero. A semitone away scores zero. Device delay can affect results.</p>
      <textarea aria-label="Pitch guide" placeholder="0 1 69" maxLength={64000} value={text} onChange={e=>write(e.target.value)}/>
      <button onClick={applyGuide}>Save guide and reset score</button></details>}
    <output>{score}</output>
    <p role="status">{error}</p></section>;
}
function Floating({close}:{close:()=>void}){
  const {data}=useLyrics();
  const now=usePlayer(s=>s.nowPlaying),playing=usePlayer(s=>s.status==='playing');
  const [ms,tick]=useState(0);
  useEffect(()=>{const id=setInterval(()=>tick((getPlayhead()?.sec??0)*1000),100);return ()=>clearInterval(id);},[]);
  const lines=data?.lines??[];
  const offset=useLyricsSettings(s=>s.offsetMs);
  const time=adjustedLyricsPositionMs(ms,offset);
  const i=lines.findLastIndex(l=>l.timeMs<=time);
  const secondary=useMemo(()=>{
    const raw=localStorage.getItem('seyn.second.'+now?.videoId);
    return raw?parseSavedLyrics('lrc',raw)?.lines??[]:[];
  },[now?.videoId]);
  const translation=secondary.findLast(l=>l.timeMs<=time);

  return <div style={{background:'#12111b',color:'white',minHeight:'100vh',font:'600 22px system-ui',padding:'5vw'}}>
    <button onClick={close} style={{float:'right'}}>Close</button><small>{now?.title}</small>
    <div style={{marginTop:14,display:'flex',gap:12}}>
      <button onClick={()=>usePlayer.getState().previous()}>Previous</button>
      <button onClick={()=>usePlayer.getState().togglePlay()}>{playing?'Pause':'Play'}</button>
      <button onClick={()=>usePlayer.getState().next()}>Next</button>
    </div><p>{lines[i]?.text||'…'}</p><p style={{color:'#a8eddd'}}>{translation?.text}</p><p style={{opacity:0.5}}>{lines[i+1]?.text}</p></div>;
}
export function LyricsTools(){
  const id=usePlayer(s=>s.nowPlaying?.videoId),title=usePlayer(s=>s.nowPlaying?.title);
  const [draft,edit]=useState(''),[note,say]=useState('');
  const [second,changeSecond]=useState('');
  const offset=useLyricsSettings(s=>s.offsetMs);
  const [pip,show]=useState<Window|null>(null);
  const api=(window as Window&{documentPictureInPicture?:Pip}).documentPictureInPicture;
  useEffect(()=>{changeSecond(id?localStorage.getItem('seyn.second.'+id)??'':'');edit(id?localStorage.getItem('seyn.lrc.'+id)??'':'');say('');},[id]);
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
    <div className="ss-row">
      <button onClick={()=>{
        const area=document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Timed lyrics"]');
        const play=getPlayhead();
        if(!area||!play)return say('Start playback first.');
        const start=draft.lastIndexOf('\n',area.selectionStart-1)+1;
        const end=draft.indexOf('\n',start);
        const line=markTime(play.sec*1000)+draft.slice(start,end<0?undefined:end).replace(/^\[\d+:\d+(?:[.:]\d+)?\]/,'');
        const next=start+line.length+1;
        edit(draft.slice(0,start)+line+(end<0?'\n':draft.slice(end)));
        requestAnimationFrame(()=>{area.focus();area.setSelectionRange(next,next);});
      }}>Stamp cursor line and advance</button>
      <button onClick={commit}>{draft.trim()?'Save for this song':'Remove override'}</button>
    {api&&<button onClick={async()=>{try{const w=await api.requestWindow({width:620,height:270});w.document.body.style.margin='0';show(w);w.onpagehide=()=>show(null);}catch{say('Floating display unavailable on this system.');}}}>Float lyrics</button>}</div></>}
    <label>Lyrics delay {offset} ms<input type="range" min={-5000} max={5000} step={100} value={offset} onChange={e=>useLyricsSettings.getState().setOffsetMs(e.target.valueAsNumber)}/></label>
    {id&&<details><summary>Second language for lyrics displays</summary>
      <p>Generate a basic reading from your local LRC. Check pronunciation and edit any kanji manually.</p>
      <button disabled={!draft.trim()} onClick={()=>{if(!second||confirm('Replace the current second language draft?'))changeSecond(romanize(draft));}}>Romanize Hangul and kana</button>
      <textarea aria-label="Second language LRC"  rows={5} maxLength={250000} placeholder="Paste a translated or romanized LRC here" value={second} onChange={e=>changeSecond(e.target.value)}/>
      <button onClick={()=>{
        try{
          if(second.trim()&&!parseSavedLyrics('lrc',second)?.lines.length)throw Error();
          localStorage.setItem('seyn.second.'+id,second.trim());pip?.close();say('Saved. Open floating lyrics to see the change.');
        }catch{say('Check timestamps and storage.');}
      }}>Save second language</button></details>}
    {pip&&createPortal(<Floating close={()=>pip.close()}/>,pip.document.body)}
    <p role="status">{note}</p></section><Microphone/></>;
}
