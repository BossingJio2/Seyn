import {useEffect,useRef,useState} from 'react';
import {usePlayer} from '@/state/player';
import {analyze} from './analysis';
import {fader} from './model';

function channel(ctx:AudioContext,master:GainNode){
  const audio=new Audio();
  const source=ctx.createMediaElementSource(audio);
  const low=new BiquadFilterNode(ctx,{type:'lowshelf',frequency:180});
  const mid=new BiquadFilterNode(ctx,{type:'peaking',frequency:1200});
  const high=new BiquadFilterNode(ctx,{type:'highshelf',frequency:6000});
  const volume=ctx.createGain(),fade=ctx.createGain();
  source.connect(low).connect(mid).connect(high).connect(volume).connect(fade).connect(master);
  const delay=ctx.createDelay(2), echo=new GainNode(ctx,{gain:0});
  delay.delayTime.value=0.32;
  high.connect(delay).connect(echo).connect(volume);
  return {audio,low,mid,high,volume,fade,echo,bpm:120};
}
function createMixer(){
  const ctx=new AudioContext({latencyHint:'interactive'});
  const master=new GainNode(ctx,{gain:0.55});
  const safety=new DynamicsCompressorNode(ctx,{threshold:-3,ratio:18,knee:2,attack:0.003});
  master.connect(safety).connect(ctx.destination);
  const decks=[channel(ctx,master),channel(ctx,master)];
  return {ctx,master,decks};
}
type Deck=ReturnType<typeof channel>;
function clear(d:Deck){
  d.audio.pause();
  if(d.audio.src.startsWith('blob:'))URL.revokeObjectURL(d.audio.src);
  d.audio.removeAttribute('src'); d.audio.load();
}
const clock=(sec:number)=>Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0');
function Turntable({d,other,id,ctx}:{d:Deck,other:Deck,id:string,ctx:AudioContext}){
  const a=d.audio;
  const [name,setName]=useState('Load an audio file'),[error,warn]=useState('');
  const [time,position]=useState(0),[playing,play]=useState(false),[duration,length]=useState(0);
  const [rate,speed]=useState(1),[cue,mark]=useState(0),[loop,repeat]=useState<number|null>(null);
  const [bpm,tempo]=useState(120);
  const [wave,draw]=useState<number[]>([]);
  const [note,say]=useState('');
  const [points,cues]=useState<number[]>([]);
  const drag=useRef<{x:number,start:number,resume:boolean}|null>(null);
  useEffect(()=>{
    const tick=()=>{
      if(loop!==null&&!a.paused&&a.currentTime>=cue+loop)a.currentTime=cue;
      position(a.currentTime);play(!a.paused);length(Number.isFinite(a.duration)?a.duration:0);
    };
    const timer=setInterval(tick,60);
    a.onerror=()=>{if(a.getAttribute('src'))warn('Cannot decode this file. Try WAV or MP3.');};
    return ()=>{clearInterval(timer);a.onerror=null;};
  },[a,loop,cue]);
  function load(file?:File){
    if(!file)return;
    clear(d);warn('');setName(file.name);mark(0);repeat(null);position(0);length(0);
    const url=URL.createObjectURL(file);
    a.src=url;a.playbackRate=rate;draw([]);cues([]);d.bpm=120;tempo(120);repeat(null);
    if(file.size>32*1024*1024){say('Large file · enter BPM manually');return;}
    say('Analyzing local file…');
    void file.arrayBuffer().then(bytes=>new OfflineAudioContext(1,1,12000).decodeAudioData(bytes)).then(buffer=>{
      if(a.src!==url)return;
      const result=analyze(buffer.getChannelData(0),buffer.sampleRate);
      draw(result.wave);
      if(result.bpm){d.bpm=result.bpm;tempo(result.bpm);repeat(null);}
      say(result.bpm?'Estimated tempo · adjust if needed':'Enter BPM manually');
    }).catch(()=>{if(a.src===url)say('Preview unavailable · enter BPM manually');});
  }
  async function start(){
    try{
      if(usePlayer.getState().status==='playing')usePlayer.getState().togglePlay();
      await ctx.resume();await a.play();warn('');
    }catch{warn('Could not play this deck. Check your output device and file.');}
  }
  const seek=(n:number)=>{if(duration)a.currentTime=Math.max(0,Math.min(n,duration));};
  return <section onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();load(e.dataTransfer.files[0]);}}>
    <div className="ss-row"><strong>Deck {id}</strong><label className="ss-file">Open file<input type="file" accept="audio/*" onChange={e=>{load(e.target.files?.[0]);e.target.value='';}}/></label></div>
    <p style={{overflowWrap:'anywhere'}}>{name}</p>
    <div className="ss-disc" title="Drag horizontally to scrub" onPointerDown={e=>{
      if(!duration)return;
      e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,start:a.currentTime,resume:!a.paused};a.pause();
    }} onPointerMove={e=>{const p=drag.current;if(p)seek(p.start+(e.clientX-p.x)/35);}}
      onLostPointerCapture={()=>{const p=drag.current;drag.current=null;if(p?.resume)void start();}}>
      <div style={{transform:'rotate('+time*200+'deg)'}}>{id}</div>
    </div>
    {wave.length>0&&<svg viewBox="0 0 300 52" width="100%" aria-label="Track waveform" onClick={e=>{
      const rect=e.currentTarget.getBoundingClientRect();seek(duration*(e.clientX-rect.left)/rect.width);
    }}>{wave.map((n,i)=><rect key={i} x={i} y={25-24*n} width=".9" height={1+48*n} fill={i*duration<time*300?'#967af2':'#8691a6'}/>)}</svg>}
    <small>{clock(time)} / {clock(duration)}</small>
    <input aria-label={'Seek '+id} type="range" min={0} max={duration} step={0.01} value={time} onChange={e=>seek(e.target.valueAsNumber)}/>
    <div className="ss-row"><button disabled={!duration} onClick={()=>playing?a.pause():void start()}>{playing?'Pause':'Play'}</button>
      <button disabled={!duration} onClick={()=>{mark(a.currentTime);repeat(null);}}>Set cue</button>
      <button disabled={!duration} onClick={()=>seek(cue)}>Cue {clock(cue)}</button>
      <button disabled={!duration||cue+240/bpm>duration} aria-pressed={loop!==null} onClick={()=>{if(loop===null)seek(cue);repeat(loop===null?240/bpm:null);}}>4 beats</button></div>
    {error&&<p role="alert">{error}</p>}
    <div className="ss-row">{[0,1,2,3].map(i=><button key={i} disabled={!duration} onClick={()=>{
      if(points[i]===undefined)cues(old=>{const next=old.slice();next[i]=a.currentTime;return next;});
      else seek(points[i]!);
    }}>{points[i]===undefined?'Set '+(i+1):clock(points[i]!)}</button>)}<button onClick={()=>cues([])}>Clear pads</button></div>
    <small>{note}</small>
    <div className="ss-row"><button onClick={()=>{
      if(!other.audio.src||!duration){warn('Load both decks to match tempo.');return;}
      const r=other.bpm*other.audio.playbackRate/bpm;
      if(r<0.5||r>1.5){warn('Match outside tempo range.');return;}
      warn('');a.playbackRate=r;speed(r);
    }}>Match tempo</button></div>
    <label>Echo<input type="range" min={0} max={0.65} step={0.01} defaultValue={0} onChange={e=>d.echo.gain.setTargetAtTime(e.target.valueAsNumber,ctx.currentTime,0.015)}/></label>
    <label>Track BPM <input type="number" min={40} max={250} value={bpm} onChange={e=>{d.bpm=Math.min(250,Math.max(1,Number(e.target.value)));tempo(d.bpm);repeat(null);}}/></label>
    <label>Tempo · {(bpm*rate).toFixed(1)} BPM<input type="range" min=".5" max="1.5" step=".005" value={rate} onChange={e=>{a.playbackRate=e.target.valueAsNumber;speed(a.playbackRate);}}/></label>
    {(['low','mid','high','volume'] as const).map(k=><label key={k}>{k}<input type="range" min={k==='volume'?0:-18} max={k==='volume'?1:9} step={0.01} defaultValue={d[k].gain.value} onChange={e=>d[k].gain.setTargetAtTime(e.target.valueAsNumber,ctx.currentTime,0.012)}/></label>)}
  </section>;
}
export default function Mixer(){
  const [mix,set]=useState<ReturnType<typeof createMixer>|null>(null);
  const [x,slide]=useState(0);
  const exclusive=usePlayer(s=>!!s.exclusiveState?.active);
  useEffect(()=>()=>{if(mix){mix.decks.forEach(clear);void mix.ctx.close();}},[mix]);
  useEffect(()=>{mix?.decks.forEach((d,i)=>d.fade.gain.setTargetAtTime(fader(x)[i]!,mix.ctx.currentTime,0.012));},[mix,x]);
  if(!mix)return <section><h2>Local decks</h2><p>Drop a file on each deck. The DJ mixer uses its own volume and bypasses the main rack. Leaving this tab unloads both decks.</p>
    <button disabled={exclusive} onClick={()=>set(createMixer())}>{exclusive?'Switch off exclusive output first':'Start mixer'}</button></section>;
  return <><section><div className="ss-grid"><label>A · Crossfader · B<input type="range" min="-1" max="1" step=".01" value={x} onChange={e=>slide(e.target.valueAsNumber)}/></label>
    <label>DJ master<input type="range" min="0" max="1" step=".01" defaultValue=".55" onChange={e=>mix.master.gain.setTargetAtTime(e.target.valueAsNumber,mix.ctx.currentTime,0.01)}/></label></div>
    <div className="ss-row"><button onClick={()=>slide(0)}>Center</button><button onClick={()=>mix.decks.forEach(d=>d.audio.pause())}>Pause both</button></div></section>
    <div className="ss-grid">{mix.decks.map((d,i)=><Turntable key={i} d={d} other={mix.decks[1-i]!} id={i?'B':'A'} ctx={mix.ctx}/>)}</div></>;
}
