import {useState} from 'react';
import {splitCue} from './cue';
export function CueTools(){
  const [wave,setWave]=useState<File>(),[sheet,setSheet]=useState<File>();
  const [parts,setParts]=useState<Awaited<ReturnType<typeof splitCue>>>([]);
  const [note,say]=useState(''),[busy,wait]=useState(false);
  async function run(){
    if(!wave||!sheet)return;
    wait(true);say('');setParts([]);
    try{
      if(sheet.size>1000000)throw Error('Use a CUE sheet smaller than 1 MB.');
      setParts(await splitCue(wave,await sheet.text()));
    }catch(e){say(e instanceof Error?e.message:'Unable to read files.');}finally{wait(false);}
  }
  return <section><h2>CUE splitter</h2><p>Choose a single PCM WAV and its CUE sheet. Save each track from its INDEX 01 marker. The original files stay unchanged.</p>
    <div className="ss-grid">
      <label>WAV <input type="file" disabled={busy} accept=".wav" onChange={e=>{setWave(e.target.files?.[0]);setParts([]);}}/></label>
      <label>CUE <input type="file" disabled={busy} accept=".cue" onChange={e=>{setSheet(e.target.files?.[0]);setParts([]);}}/></label>
    </div>
    <button disabled={busy||!wave||!sheet} onClick={()=>void run()}>Split tracks</button>
    <p role="status">{note}</p>
    {parts.map(part=><div key={part.name} className="ss-score">{part.name}<button onClick={()=>{
      const link=document.createElement('a');link.href=URL.createObjectURL(part.blob);link.download=part.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }}>Save WAV</button></div>)}</section>;
}
