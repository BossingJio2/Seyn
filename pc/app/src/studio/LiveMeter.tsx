import {useEffect,useRef,useState} from 'react';
import url from './live.js?no-inline&url';
type Level={rms:number,peak:number,vu:number};
type Snapshot={levels:Level[],hold:number,over:number,moment:number|null,short:number|null};
const loaded=new WeakMap<BaseAudioContext,Promise<void>>();
const db=(v:number)=>20*Math.log10(v);
const fmt=(n:number|null)=>n===null?'…':Number.isFinite(n)?n.toFixed(1):'−∞';
export function LiveMeter({node}:{node:AnalyserNode}){
  const [data,set]=useState<Snapshot>(),[failed,error]=useState(false);
  const ref=useRef<AudioWorkletNode|null>(null);
  useEffect(()=>{
    let closed=false;
    const ctx=node.context;
    async function connect(){
      if(!loaded.has(ctx))loaded.set(ctx,ctx.audioWorklet.addModule(url));
      await loaded.get(ctx);
      if(closed)return;
      const tap=new AudioWorkletNode(ctx,'seyn-meter',{numberOfInputs:1,numberOfOutputs:0});
      ref.current=tap;
      tap.port.onmessage=e=>set(e.data);
      tap.onprocessorerror=()=>error(true);
      node.connect(tap);
    }
    void connect().catch(()=>{if(!closed)error(true);});
    return ()=>{closed=true;const tap=ref.current;if(tap){node.disconnect(tap);tap.port.close();ref.current=null;}};
  },[node]);
  if(failed)return <p>Live loudness is unavailable in this audio context.</p>;
  if(!data)return <p>Waiting for audio…</p>;
  return <div>
    <h2>Live loudness</h2>
    <div className="ss-row"><strong>{fmt(data.moment)} LUFS · 400 ms</strong><strong>{fmt(data.short)} LUFS · 3 s</strong>
      <span>Peak hold {fmt(db(data.hold))} dBTP</span><span>Overloads {data.over}</span>
      <button onClick={()=>ref.current?.port.postMessage('reset')}>Reset</button></div>
    {data.levels.map((v,i)=><div key={i} className="ss-row"><b>{i?'R':'L'}</b>
      <meter min={-40} max={12} low={-12} high={0} optimum={-6} value={Math.max(-40,db(v.vu)+18)}/>
      <span>{fmt(db(v.vu)+18)} VU</span><span>{fmt(db(v.rms))} dBFS RMS</span>
      <span>{fmt(db(v.peak))} dBTP</span></div>)}
    <p>VU reference −18 dBFS RMS · 4× peak estimate · overloads count 100 ms blocks reaching 0 dBTP. Measurements start when Diagnostics opens.</p>
  </div>;
}
