import {useState,useRef,useEffect} from 'react';
import {usePlayer} from '@/state/player';
import {resolveLocalDownload,useDownloads} from '@/playback/downloadedStore';
import {usePrefs} from './history';
import {correction,type Reading} from './loudness';
import Analyze from './measure.worker?worker';

export function Measure(){
  const id=usePlayer(s=>s.nowPlaying?.videoId);
  const meta=useDownloads(s=>id?s.meta[id]:null);
  const p=usePrefs(),set=usePrefs.setState;
  const key=id&&meta?[id,meta.sizeBytes,meta.downloadedAt].join(':'):'';
  const reading=p.readings[key];
  const [note,say]=useState(''),[busy,wait]=useState(false);
  const task=useRef<AbortController|null>(null);
  useEffect(()=>{
    say('');wait(false);
    return ()=>task.current?.abort();
  },[key]);
  async function analyze(){
    if(!id||!meta||busy)return;
    const control=new AbortController(),signal=control.signal;
    task.current=control;wait(true);say('Analyzing local audio…');
    let worker:Worker|undefined;
    try{
      const file=await resolveLocalDownload(id);
      if(!file)throw Error();
      const response=await fetch(file.url,{signal});
      if(!response.ok||Number(response.headers.get('content-length'))>64000000)throw Error();
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength>64000000)throw Error();
      signal.throwIfAborted();
      const audio=await new OfflineAudioContext(2,1,48000).decodeAudioData(bytes);
      signal.throwIfAborted();
      if(audio.numberOfChannels>2||audio.duration>600||audio.sampleRate!==48000)throw Error();
      const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i).slice());
      worker=new Analyze();
      const result=await new Promise<Reading>((resolve,reject)=>{
        signal.addEventListener('abort',()=>reject(),{once:true});
        worker!.onerror=()=>reject();
        worker!.onmessage=e=>e.data.reading?resolve(e.data.reading):reject();
        worker!.postMessage(channels,channels.map(c=>c.buffer));
      });
      signal.throwIfAborted();
      set(s=>({readings:{...s.readings,[key]:result}}));say('');
    }catch{if(!signal.aborted)say('Unable to measure. Check the local file, duration and format.');}
    finally{worker?.terminate();if(!signal.aborted)wait(false);}
  }
  return <div>
    <h2>Loudness and music discovery</h2>
    <p>Analyze the current local file, up to 64 MB and 10 minutes in mono or stereo. Select LUFS above and enable DSP to match measured tracks. Unmeasured tracks stay unchanged.</p>
    <div className="ss-row">
      <button disabled={busy||!meta||meta.sizeBytes>64000000||(meta.track.durationSec??0)>600} onClick={()=>void analyze()}>Analyze track</button>
      <label>Target <select value={p.target} onChange={e=>set({target:Number(e.target.value)})}>{[-14,-16,-18,-23].map(v=><option key={v} value={v}>{v} LUFS</option>)}</select></label>
    </div>
    {reading&&<p>{reading.lufs.toFixed(1)} LUFS · {reading.peakDb.toFixed(1)} dBFS sample peak · {correction(reading,p.target).toFixed(1)} dB correction before EQ</p>}
    {reading?.energy&&<p>Estimated {reading.bpm?reading.bpm+' BPM':'tempo unknown'} · Energy {reading.energy}/10 · {reading.mood}. Edit mood and energy in Library.</p>}
    <p role="status">{note}</p>
  </div>;
}
