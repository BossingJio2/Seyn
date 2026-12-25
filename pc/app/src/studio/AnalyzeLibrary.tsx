import {useState,useEffect,useRef} from 'react';
import {resolveLocalDownload,useDownloads} from '@/playback/downloadedStore';
import {usePrefs} from './history';
import type {Reading} from './loudness';
import Analyze from './measure.worker?worker';

export async function measureFile(id:string,signal:AbortSignal){
  const file=await resolveLocalDownload(id);
  if(!file)throw Error('Missing file');
  const response=await fetch(file.url,{signal});
  if(!response.ok||Number(response.headers.get('content-length'))>64000000)throw Error('Unreadable or too large');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>64000000)throw Error('Too large');
  signal.throwIfAborted();
  const audio=await new OfflineAudioContext(2,1,48000).decodeAudioData(bytes);
  signal.throwIfAborted();
  if(audio.numberOfChannels>2||audio.duration>600||audio.sampleRate!==48000)throw Error('Unsupported audio');
  const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i).slice());
  const worker=new Analyze();
  try{
    return await new Promise<Reading>((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(),{once:true});
      worker.onerror=()=>reject();
      worker.onmessage=e=>e.data.reading?resolve(e.data.reading):reject();
      worker.postMessage(channels,channels.map(c=>c.buffer));
    });
  }finally{worker.terminate();}
}

export function AnalyzeLibrary(){
  const meta=useDownloads(s=>s.meta), readings=usePrefs(s=>s.readings);
  const [note,say]=useState(''),[running,wait]=useState(false),[failed,report]=useState<string[]>([]);
  const task=useRef<AbortController|null>(null);
  useEffect(()=>()=>task.current?.abort(),[]);
  const entries=Object.entries(meta);
  const groups=new Map<string,string[]>();
  const pending=entries.filter(([id,m])=>{
    const result=readings[[id,m.sizeBytes,m.downloadedAt].join(':')];
    if(result?.fingerprint){
      const group=groups.get(result.fingerprint)??[];
      group.push(m.track.title+' · '+m.track.artists.map(a=>a.name).join(', '));groups.set(result.fingerprint,group);
    }
    return !result?.fingerprint;
  });
  const duplicates=[...groups.values()].filter(g=>g.length>1);
  async function start(){
    const controller=new AbortController();task.current=controller;
    const signal=controller.signal;
    wait(true);report([]);
    let count=0,skipped=0;
    const errors:string[]=[];
    for(const [id,m] of pending){
      if(signal.aborted)break;
      if(m.sizeBytes>64000000||(m.track.durationSec??0)>600){skipped++;continue;}
      say('Analyzing '+m.track.title+' · '+count+' completed');
      try{
        const result=await measureFile(id,signal);
        signal.throwIfAborted();
        const key=[id,m.sizeBytes,m.downloadedAt].join(':');
        usePrefs.setState(s=>({readings:{...s.readings,[key]:result}}));count++;
      }catch{if(!signal.aborted)errors.push(m.track.title);}
      await new Promise(r=>setTimeout(r,200));
    }
    if(task.current!==controller)return;
    report(errors);wait(false);
    say((signal.aborted?'Stopped. ':'')+count+' analyzed · '+skipped+' over limits · '+errors.length+' could not be measured');
  }
  return <section><h2>Analyze local library</h2>
    <p>Measure loudness, estimate tempo and mood, and compare decoded audio locally. Files run one at a time. Limit 64 MB and 10 minutes per mono or stereo file. Leave this view to stop.</p>
    <button disabled={!pending.length&&!running} onClick={()=>running?task.current?.abort():void start()}>{running?'Stop analysis':'Analyze '+pending.length+' remaining'}</button>
    <p role="status">{note}</p>
    {failed.length>0&&<details><summary>Check these files for format, silence or read errors</summary>{failed.map((name,i)=><p key={i}>{name}</p>)}</details>}
    <details><summary>Matching decoded audio · {duplicates.length} groups</summary>
    {duplicates.map((group,i)=><p key={i}>{group.join(' / ')}</p>)}</details>
  </section>;
}
