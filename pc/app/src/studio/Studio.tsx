import {AnalyzeLibrary} from './AnalyzeLibrary';
import {CueTools} from './CueTools';
import {useEffect,useState} from 'react';
import {PageHeader} from '@/components/PageHeader';
import {usePlayer,armStudio} from '@/state/player';
import {useTone,useMeter,save} from './audio';
import {flat,frequencies,headroom,validate,type Tone} from './model';
import {usePrefs,useReplay} from './history';
import {Displays} from './Displays';
import {Measure} from './Measure';
import {Meter} from './Meter';
import './studio.css';
import {Link} from 'react-router';
import {useDesktopSettings} from '@/desktop';
import {Diagnostics} from './Diagnostics';
import {Extras,LibraryMix,Recap} from './Extras';
import {LyricsTools} from './LyricsTools';
const presets:Record<string,Partial<Tone>>={
  Flat:{},'Warm bass':{bass:4,treble:-1},'Clear vocals':{vocal:3,bass:-2},
  'Small speakers':{bass:2,center:180,boost:2,q:0.9,vocal:1},
  Midnight:{compressor:true,threshold:-32,ratio:6,bass:-3,preamp:-4},
};
function download(name:string,data:unknown) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download=name+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function Range({name,value,change,min=-12,max=12,step=1,unit=' dB'}:{name:string,value:number,change:(v:number)=>void,min?:number,max?:number,step?:number,unit?:string}){
  return <label className="ss-range"><span>{name} <output>{value}{unit}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>change(e.target.valueAsNumber)}/></label>;
}
function Rack(){
  const t=useTone(), set=useTone.setState;
  const gainMode=usePrefs(p=>p.gainMode);
  const [notice,message]=useState('');
  const [saved,store]=useState<[string,Tone][]>(()=>{
    try{return JSON.parse(localStorage.getItem('seyn.presets')||'[]') as [string,Tone][];}catch{return [];}
  });
  const persist=(next:[string,Tone][])=>{store(next); save('presets',next);};
  const [name,rename]=useState('');
  const range=(key:keyof Tone,label:string,min=-12,max=12,unit=' dB',step=1)=>
    <Range name={label} value={Number(t[key])} min={min} max={max} step={step} unit={unit} change={v=>set({[key]:v})}/>;
  const toggle=(key:'auto'|'limiter'|'compressor',label:string)=>
    <label><input type="checkbox" checked={t[key]} onChange={e=>set({[key]:e.target.checked})}/> {label}</label>;
  return <>
    <section><div className="ss-row">{Object.entries(presets).map(([label,patch])=>
      <button key={label} onClick={()=>set({...flat,...patch,enabled:t.enabled})}>{label}</button>)}</div>
    <h2>31-band equalizer</h2>
    <div style={{overflowX:'auto'}}><div className="ss-bands">
      {frequencies.map((f,i)=><label key={f}><output>{t.bands[i]}</output>
        <input aria-label={f+' Hz'} title={f+' Hz'} type="range" min="-12" max="12" value={t.bands[i]}
          onDoubleClick={()=>set({bands:t.bands.with(i,0)})}
          onChange={e=>set({bands:t.bands.with(i,e.target.valueAsNumber)})}/>
        {f>=1000?f/1000+'k':f}</label>)}
    </div></div>
    <div className="ss-row">{toggle('auto','Auto preamp')}<small>Effective gain {headroom(t)} dB</small>{toggle('limiter','Limiter')}</div>
    <div className="ss-grid">{range('preamp','Preamp',-24,6)}{range('balance','Balance',-100,100,'%')}{range('width','Stereo width',0,180,'%')}
      {range('bass','Bass')}{range('vocal','Vocal presence')}{range('treble','Air')}</div>
    <div className="ss-grid">{range('exciter','Harmonic exciter',0,100,'%')}{range('surround','Virtual surround',0,100,'%')}{range('reduction','Vocal reduction',0,100,'%')}</div>
    <p>Vocal reduction lowers all centered sounds, including bass and drums. Full reduction silences mono tracks.</p>
    <h2>Level matching</h2>
    <label>Normalization <select value={gainMode} onChange={e=>usePrefs.setState({gainMode:e.target.value})}>
      {['Off','Track','Album','Source','LUFS'].map(v=><option key={v}>{v}</option>)}</select></label>
    <p>Track and Album read scanned FLAC and MP3 ID3 gain tags. Source attenuates tracks with positive loudness metadata. Missing tags leave gain unchanged.</p><Measure/>
    <h2>Parametric EQ</h2><div className="ss-grid">{range('center','Frequency',30,16000,' Hz',10)}{range('boost','Gain')}{range('q','Q',0.1,12,'',0.1)}</div>
    {toggle('compressor','Compressor')}
    {t.compressor&&<div className="ss-grid">{range('threshold','Threshold',-60,0)}{range('ratio','Ratio',1,20,':1')}</div>}
    </section>
    <section><h2>Sound profiles</h2>
      <div className="ss-row"><input placeholder="Profile name" maxLength={48} value={name} onChange={e=>rename(e.target.value)}/>
      <button disabled={!name.trim()} onClick={()=>{persist([[name.trim(),t],...saved.filter(([n])=>n!==name.trim())]);rename('');}}>Save profile</button>
      <button onClick={()=>download('Seyn-tone',t)}>Export JSON</button>
      <label className="ss-file">Import JSON<input type="file" accept=".json" onChange={async e=>{
        const file=e.target.files?.[0]; e.target.value='';
        if(!file)return;
        try{if(file.size>64000)throw Error();set({...validate(JSON.parse(await file.text())),enabled:false});message('Loaded in bypass. Check gain before enabling.');}
        catch{message('Invalid Seyn tone profile.');}
      }}/></label></div><p role="status">{notice}</p>
      {saved.map(([n,v])=><div key={n} className="ss-row"><button onClick={()=>set({...validate(v),enabled:t.enabled})}>{n}</button>
        <button onClick={()=>persist(saved.filter(([k])=>k!==n))}>Remove</button></div>)}
    </section>
  </>;
}
function Replay(){
  const prefs=usePrefs(),set=usePrefs.setState, rows=useReplay(s=>s.rows);
  const [days,period]=useState(30);
  const since=new Date(); since.setHours(0,0,0,0); since.setDate(since.getDate()-days+1);
  if(days===-1)since.setFullYear(new Date().getFullYear(),new Date().getMonth(),1);
  if(days===-2)since.setFullYear(new Date().getFullYear(),0,1);
  const list=rows.filter(r=>new Date(r.day+'T00:00:00')>=since);
  const top=new Map<string,number>(), artists=new Map<string,number>();
  for(const r of list){
    const k=r.title+' · '+r.artist;
    top.set(k,(top.get(k)??0)+r.seconds);
    artists.set(r.artist,(artists.get(r.artist)??0)+r.seconds);
  }
  const rank=(map:Map<string,number>)=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>
    <div key={k} className="ss-score"><span>{k}</span><strong>{Math.round(v/60)} min</strong></div>);
  return <section><h2>Replay</h2><div className="ss-row">
    <label><input type="checkbox" checked={prefs.record} onChange={e=>set({record:e.target.checked})}/> Count listening time locally</label>
    <label><input type="checkbox" checked={prefs.privateMode} onChange={e=>set({privateMode:e.target.checked})}/> Pause Replay and personalization</label>
    <select aria-label="Replay period" value={days} onChange={e=>period(Number(e.target.value))}><option value={-1}>This month</option><option value={-2}>This year</option>{[1,7,30,365].map(d=><option key={d} value={d}>{d===1?'Today':'Last '+d+' days'}</option>)}</select></div>
    <p>Stores up to 3,000 daily track totals here. External account history is managed separately.</p>
    <h2>{Math.floor(list.reduce((n,r)=>n+r.seconds,0)/60)} minutes · {top.size} tracks · {artists.size} artists</h2>
    <Recap rows={list}/><div className="ss-grid"><div><h3>Top tracks</h3>{rank(top)}</div><div><h3>Top artists</h3>{rank(artists)}</div></div>
    <div className="ss-row"><button onClick={()=>download('Seyn-replay',rows)}>Export all</button>
      <button onClick={()=>{if(confirm('Clear all local Replay history?'))useReplay.setState({rows:[]});}}>Clear history</button></div>
  </section>;
}
function Personal(){
  const prefs=usePrefs(),set=usePrefs.setState;
  return <section><h2>Full-screen artwork</h2><div className="ss-row">
    {['Cover','Vinyl','CD','Cassette','Poster'].map(s=><button key={s} aria-pressed={prefs.skin===s} onClick={()=>set({skin:s})}>{s}</button>)}</div>
    <label><input type="checkbox" checked={prefs.noBlur} onChange={e=>set({noBlur:e.target.checked})}/> Keep inactive lyric lines sharp</label>
    <h2>Radio and AutoPlay</h2>
    <div className="ss-grid"><Range name="Artist cooldown" value={prefs.gap} change={gap=>set({gap})} min={0} max={10} unit=" tracks"/>
    <Range name="Avoid recent repeats" value={prefs.cooldown} change={cooldown=>set({cooldown})} min={0} max={100} unit=" tracks"/>
    <Range name="Favor unheard tracks"  min={0} max={100} unit="%" value={prefs.discovery} change={discovery=>set({discovery})}/></div>
    <p>Applies to new suggestions when alternatives exist. Discovery uses your local Replay history.</p>
    <h2>Analyzer refresh rate</h2><div className="ss-row">{[10,20,30,60].map(f=>
      <button key={f} aria-pressed={prefs.fps===f} onClick={()=>set({fps:f})}>{f} fps</button>)}</div>
  </section>;
}
export default function Studio(){
  const requested=useDesktopSettings().data?.bitPerfectAudio;
  const [tab,open]=useState('Audio Studio');
  const enabled=useTone(s=>s.enabled), exclusive=usePlayer(s=>!!s.exclusiveState?.active);
  const status=usePlayer(s=>s.status),error=useMeter(s=>s.error);
  useEffect(()=>{if((tab==='Audio Studio'||tab==='Diagnostics')&&status==='playing'&&!exclusive&&!requested)armStudio();},[tab,status,exclusive,requested]);
  return <div className="seyn-studio"><PageHeader title="Seyn Studio"/>
    <nav className="ss-row">{['Audio Studio','Diagnostics','Library','Lyrics','Personalize','Replay'].map(s=>
      <button key={s} aria-pressed={tab===s} onClick={()=>open(s)}>{s}</button>)}</nav>
    {error&&<p role="alert">{error}</p>}
    {tab==='Audio Studio'&&<>
      <Link to="/settings/playback" className="ss-score"><strong>Bit-perfect · WASAPI Exclusive</strong><span>{exclusive?'Active':requested?'Requested · shared fallback or standby':'Off'} →</span></Link>
      <div className="ss-row"><button disabled={exclusive} aria-pressed={enabled} onClick={()=>useTone.setState({enabled:!enabled})}>{enabled?'DSP on · Bypass':'Enable DSP'}</button>
      <span>{exclusive?'Exclusive output bypasses DSP':status!=='playing'?'Play a song to see levels':enabled?'Processing shared output':'Dry signal'}</span></div>
      {!exclusive&&<Meter/>}<fieldset disabled={exclusive}><Rack/></fieldset></>}
    {tab==='Personalize'&&<><Displays/><Personal/><Extras/></>}
    {tab==='Replay'&&<Replay/>}
    {tab==='Library'&&<><LibraryMix/><AnalyzeLibrary/><CueTools/></>}
    {tab==='Lyrics'&&<><Displays/><LyricsTools/></>}
    {tab==='Diagnostics'&&<Diagnostics/>}
  </div>;
}
