import { create } from 'zustand';
import { flat, frequencies, headroom, panMatrix, validate, type Tone } from './model';

function readTone() {
  try { return validate(JSON.parse(localStorage.getItem('seyn.tone') || 'null')); }
  catch { return flat; }
}
export const useTone=create<Tone>(()=>readTone());
export const useMeter=create<{node:AnalyserNode|null, error:string}>(()=>({node:null,error:''}));
export function save(key:string,value:unknown) {
  try { localStorage.setItem('seyn.'+key,JSON.stringify(value)); }
  catch { useMeter.setState({error:'Could not save changes on this device.'}); }
}
useTone.subscribe(t=>save('tone',t));

/** A dry route costs no filter work. Rebuild only when toggling the rack. */
export function installRack(ctx:AudioContext,master:GainNode) {
  const meter=ctx.createAnalyser();
  meter.fftSize=4096;
  meter.connect(ctx.destination);
  useMeter.setState({node:meter});
  let update:((t:Tone)=>void)|undefined;
  function apply(t:Tone) {
    if (!t.enabled) {
      master.disconnect();
      master.connect(meter);
      update=undefined;
      return;
    }
    if (!update) {
      const input=ctx.createGain();
      input.channelCountMode='explicit';
      input.channelCount=2;
      const filter=(frequency:number,type:BiquadFilterType='peaking',q=4.32)=>
        new BiquadFilterNode(ctx,{type,frequency:Math.min(ctx.sampleRate*0.49,frequency),Q:q});
      const eq=frequencies.map(f=>filter(f));
      const bass=filter(110,'lowshelf'), voice=filter(2300,'peaking',0.85), air=filter(8000,'highshelf'), param=filter(1200);
      const split=ctx.createChannelSplitter(2), merge=ctx.createChannelMerger(2);
      let last:AudioNode=input;
      for(const node of [...eq,bass,voice,air,param]) last=last.connect(node);
      last.connect(split);
      const matrix=[0,1,2,3].map(i=>{
        const gain=ctx.createGain();
        split.connect(gain,i%2);
        gain.connect(merge,0,Math.floor(i/2));
        return gain;
      });
      const compressor=ctx.createDynamicsCompressor();
      const limiter=new DynamicsCompressorNode(ctx,{threshold:-2,knee:0,ratio:20,attack:0.001,release:0.09});
      let mode='';
      update=(v:Tone)=>{
        const set=(p:AudioParam,n:number)=>p.setTargetAtTime(n,ctx.currentTime,0.014);
        set(input.gain,10**(headroom(v)/20));
        eq.forEach((n,i)=>set(n.gain,frequencies[i]!<ctx.sampleRate/2?v.bands[i]!:0));
        set(bass.gain,v.bass); set(voice.gain,v.vocal); set(air.gain,v.treble);
        set(param.frequency,Math.min(ctx.sampleRate*0.49,v.center)); set(param.Q,v.q); set(param.gain,v.boost);
        panMatrix(v.width,v.balance).forEach((n,i)=>set(matrix[i]!.gain,n));
        set(compressor.threshold,v.threshold); set(compressor.ratio,v.ratio);
        const routing=String(v.compressor)+v.limiter;
        if(mode!==routing) {
          mode=routing;
          merge.disconnect(); compressor.disconnect(); limiter.disconnect();
          let out:AudioNode=merge;
          if(v.compressor) out=out.connect(compressor);
          if(v.limiter) out=out.connect(limiter);
          out.connect(meter);
        }
      };
      input.gain.value=10**(headroom(t)/20);
      master.disconnect(); master.connect(input);
    }
    update(t);
  }
  apply(useTone.getState());
  return useTone.subscribe(apply);
}
