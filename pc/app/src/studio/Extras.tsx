import {useState,useEffect} from 'react';
import {Link} from 'react-router';
import {usePlayer} from '@/state/player';
import {persistDownloadedMeta,useDownloads} from '@/playback/downloadedStore';
import {usePrefs,useReplay} from './history';
import {desktop} from '@/desktop';
import {remember} from './preferences';
import {profile,forgotten} from './discovery';
import {distribute} from './model';
import {save} from './audio';
import type {Track} from '@/data/music/types';
import {themes,profiles,profileName} from './options';
import {Check,ChevronRight} from 'lucide-react';
export function Extras(){
  const p=usePrefs(),set=usePrefs.setState;
  const [info,report]=useState('');
  const summary=['Use the app colors.','Deep black background.','Animated color gradients.','Dim the player and soften loud sounds on a schedule.'];
  const active=profileName(p);
  function toggle(key:'game'|'reactive'|'compact'|'watch'|'autoDevice'|'pauseDisconnect',text:string,disabled=false){
    return <label className="ss-setting">{text}<input type="checkbox" role="switch" disabled={disabled} checked={!disabled&&p[key]} onChange={e=>set({[key]:e.target.checked})}/></label>;
  }
  return <>
    <section className="ss-panel">
      <h2>Appearance</h2>
      <div className="ss-choices ss-themes" role="radiogroup" aria-label="Theme">
        {themes.map((name,i)=><label className="ss-theme" key={name}>
          <input type="radio" name="studio-theme" checked={p.theme===name} onChange={()=>set({theme:name})}/>
          <span className={'ss-swatch ss-swatch-'+i}>{p.theme===name&&<Check size={18}/>}</span>
          <strong>{name}</strong><span className="ss-detail">{summary[i]}</span>
        </label>)}
      </div>
      {p.theme==='Midnight'&&<>
        <div className="ss-controls">{(['startNight','endNight'] as const).map(key=><label key={key}>{key==='startNight'?'Start time':'End time'}<select value={p[key]} onChange={e=>set({[key]:Number(e.target.value)})}>
          {Array.from({length:24},(_,hour)=><option key={hour} value={hour} disabled={hour===(key==='startNight'?p.endNight:p.startNight)}>{String(hour).padStart(2,'0')}:00</option>)}
        </select></label>)}</div>
        <p>Outside these hours Seyn uses the default theme. Exclusive playback bypasses compression.</p>
      </>}
      {p.theme==='Atmosphere'&&toggle('reactive',p.game?'Bass response paused in game mode':'React to bass',p.game)}
      <div className="ss-controls">
        <label>Accent color <span className="ss-inline"><input type="color" value={p.accent||'#916bff'} onChange={e=>set({accent:e.target.value})}/><button disabled={!p.accent} onClick={()=>set({accent:''})}>Reset</button></span></label>
        <label>Font<select value={p.font} onChange={e=>set({font:e.target.value})}>{['','Segoe UI','Arial','Georgia','Consolas'].map(s=><option key={s} value={s}>{s||'Default'}</option>)}</select></label>
        <label>Glass blur · {p.blur} px<input type="range" min={0} max={40} value={p.blur} onChange={e=>set({blur:e.target.valueAsNumber})}/></label>
      </div>
      {toggle('compact','Compact layout')}
      <details><summary>Sidebar shortcuts</summary>
        {['/home','/search','/new'].map(item=><label key={item} className="ss-setting">Show {item.slice(1)}
          <input type="checkbox" role="switch" checked={item==='/new'?!p.hideNew:!p.hidden.includes(item)} onChange={e=>item==='/new'?set({hideNew:!e.target.checked}):set({hidden:e.target.checked?p.hidden.filter(r=>r!==item):[...p.hidden,item]})}/>
        </label>)}
      </details>
    </section>
    <section className="ss-panel">
      <div className="ss-heading"><h2>Performance</h2><span className="ss-status">{active}</span></div>
      <div className="ss-choices">
        {Object.entries(profiles).map(([name,values])=><button key={name} className="ss-choice" aria-pressed={active===name} onClick={()=>set(values)}>
          <strong>{name}</strong><span className="ss-detail">{values.fps} fps · {values.fft} FFT<br/>{values.buffer} frames</span>
        </button>)}
      </div>
      {toggle('game','Game mode')}
      <p>{p.game?'Motion and live loudness are paused. Analyzer refresh is limited to 10 fps.':'Changing individual settings updates the profile automatically.'}</p>
      <div className="ss-controls">
        <label>Analyzer refresh<select disabled={p.game} value={p.game?10:p.fps} onChange={e=>set({fps:Number(e.target.value)})}>{[10,20,30,60].map(n=><option key={n} value={n}>{n} fps</option>)}</select></label>
        <label>FFT size<select value={p.fft} onChange={e=>set({fft:Number(e.target.value)})}>{[1024,2048,4096,8192,16384].map(n=><option key={n}>{n}</option>)}</select></label>
        <label>Shared audio buffer<select value={p.buffer} onChange={e=>set({buffer:Number(e.target.value)})}>{[256,512,1024,2048].map(n=><option key={n} value={n}>{n} frames</option>)}</select></label>
      </div>
      <p>Restart to apply the buffer preference. Actual latency depends on Windows and the output device.</p>
    </section>
    <section className="ss-panel"><h2>Audio devices</h2>
      {toggle('autoDevice','Recall saved EQ and volume')}
      {toggle('pauseDisconnect','Pause when the default output changes')}
      <button onClick={()=>void remember().then(report).catch(()=>report('Output unavailable.'))}>Save settings for this output</button>
      <p role="status">{info}</p>
      <div className="ss-actions"><Link to="/settings/desktop">Windows settings <ChevronRight size={15}/></Link><Link to="/settings/connect">Connect to phone <ChevronRight size={15}/></Link></div>
    </section>
    <section className="ss-panel"><h2>Files and folders</h2>
      {toggle('watch','Monitor music folders for changes')}
      <div className="ss-controls"><label>Download names<select value={p.template} onChange={e=>set({template:e.target.value})}>{['Artist - Title','Title','Album - Title','Custom'].map(s=><option key={s}>{s}</option>)}</select></label>
      {p.template==='Custom'&&<label>Filename pattern <input maxLength={120} value={p.customName} onChange={e=>set({customName:e.target.value})}/> Use {'{artist}, {title}, {album}, {track}'}.</label>}</div>
    </section>
  </>;
}
type Rows=ReturnType<typeof useReplay.getState>['rows'];
export function Recap({rows}:{rows:Rows}){
  const meta=useDownloads(s=>s.meta),readings=usePrefs(s=>s.readings),manual=tags();
  const dna=profile(rows,id=>{
    const m=meta[id],r=m?readings[[id,m.sizeBytes,m.downloadedAt].join(':')]:undefined;
    return manual[id]?{...r,...manual[id]}:r;
  });
  const days=new Map<string,number>(),formats=new Map<string,number>();
  for(const e of rows){days.set(e.day,(days.get(e.day)??0)+e.seconds);const f=e.quality||'Unreported';formats.set(f,(formats.get(f)??0)+e.seconds);}
  const ordered=[...days.keys()].sort();
  const skips=new Map<string,number>(),songs=new Map<string,number>();
  for(const row of rows){
    const name=row.title+' · '+row.artist;
    if(row.skips)skips.set(name,(skips.get(name)??0)+row.skips);
    songs.set(row.id,(songs.get(row.id)??0)+(row.plays??0));
  }
  const today=new Date(),dateKey=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  let current=0;
  for(let day=Date.parse(dateKey);days.has(new Date(day).toISOString().slice(0,10));day-=86400000)current++;
  let streak=0,best=0,last=0;
  for(const day of ordered){const n=Date.parse(day);streak=n-last===86400000?streak+1:1;last=n;best=Math.max(best,streak);}
  function card(){
    const c=document.createElement('canvas');c.width=1080;c.height=1080;
    const g=c.getContext('2d')!;const gradient=g.createLinearGradient(0,0,1080,1080);
    gradient.addColorStop(0,'#18132c');gradient.addColorStop(1,'#533b91');g.fillStyle=gradient;g.fillRect(0,0,1080,1080);
    g.fillStyle='#d5c7ff';g.font='bold 54px sans-serif';g.fillText('Seyn   /   Replay',70,140);
    g.fillStyle='white';g.font='bold 90px sans-serif';g.fillText(Math.round(rows.reduce((s,e)=>s+e.seconds,0)/60)+' minutes',70,360,940);
    g.font='42px sans-serif';g.fillText(days.size+' listening days   ·   '+best+' day best streak',70,450,940);
    const totals=new Map<string,number>();for(const row of rows)totals.set(row.artist,(totals.get(row.artist)??0)+row.seconds);
    [...totals].sort((a,b)=>b[1]-a[1]).slice(0,5).forEach(([a],i)=>g.fillText(a,70,605+78*i,940));
    const link=document.createElement('a');link.download='Seyn-Replay.png';link.href=c.toDataURL();link.click();
  }
  return <><p>{days.size} listening days · Best streak {best} days · {rows.reduce((n,r)=>n+(r.plays??0),0)} starts</p>
    <p>Current streak {current} days · {[...songs.values()].filter(v=>v===1).length} tracks started once in this period</p>
    <h2>Listening DNA</h2>
    {dna.energy?<><p>Based on {dna.coverage}% of listening time with energy data. Average energy {dna.energy.toFixed(1)}/10 {dna.bpm?' · Estimated tempo '+dna.bpm+' BPM':''}</p>
      {dna.moods.map(([mood,seconds])=><div key={mood} className="ss-score"><span>{mood}</span><strong>{Math.round(seconds/60)} min</strong></div>)}</>:<p>Analyze local tracks or add mood tags in Library to see your listening profile.</p>}
    <details><summary>Most skipped within 30 seconds</summary>
      {skips.size?[...skips].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,n])=><p key={name}>{name} · {n}</p>):<p>No early skips recorded.</p>}</details>
    <div style={{display:'flex',gap:3,flexWrap:'wrap'}}>{ordered.map(d=><span key={d} title={d+' · '+Math.round(days.get(d)!/60)+' min'} style={{background:'#9877ff',borderRadius:3,width:14,height:14,opacity:Math.min(1,.2+days.get(d)!/3600)}}/>)}</div>
    <div className="ss-row"><button disabled={!rows.length} onClick={card}>Save recap PNG</button>
    <details><summary>Audio formats</summary>{[...formats].map(([k,v])=><p key={k}>{k} · {Math.round(v/60)} min</p>)}</details></div></>;
}
type Tag={mood:string,energy:number,note:string};
const initial:Tag={mood:'',energy:5,note:''};
function tags():Record<string,Tag>{try{return JSON.parse(localStorage.getItem('seyn.tags')||'{}');}catch{return {};}}
export function LibraryMix(){
  const meta=useDownloads(s=>s.meta),queue=usePlayer(s=>s.queue),now=usePlayer(s=>s.nowPlaying);
  const rows=useReplay(s=>s.rows),p=usePrefs();
  const [notes,change]=useState(tags),[mode,pick]=useState('Smart Shuffle'),[mood,choose]=useState('Calm'),[local,limit]=useState(false);
  function tag(id:string){
    const item=meta[id];
    const result=item?p.readings[[id,item.sizeBytes,item.downloadedAt].join(':')]:undefined;
    return notes[id]??(result?.energy?{energy:result.energy,mood:result.mood??'',note:''}:undefined);
  }
  const current=now?tag(now.videoId)??initial:initial;
  function patch(v:Partial<Tag>){
    if(!now)return;const next={...notes,[now.videoId]:{...current,...v}};change(next);save('tags',next);
  }
  const pool=Array.from(new Map([...Object.values(meta).map(m=>m.track),...(local?[]:queue.map(e=>e.track))].map(t=>[t.videoId,t])).values());
  const recent=new Map<string,string>(),seconds=new Map<string,number>();
  if(!p.privateMode)for(const row of rows){if(!recent.has(row.id))recent.set(row.id,row.day);seconds.set(row.id,(seconds.get(row.id)??0)+row.seconds);}
  const hour=new Date().getHours();
  const target=mode==='Time of day'?(hour<6||hour>=21?2:hour<12?6:8):current.energy;
  const energy=(t:Track)=>tag(t.videoId)?.energy??5;
  const artist=(t:Track)=>t.artists[0]?.name??'';
  function build(){
    const items=pool.filter(t=>t.videoId!==now?.videoId&&!t.unavailable);
    for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j]!,items[i]!];}
    if(mode==='Mood Mix')return items.filter(t=>tag(t.videoId)?.mood===mood);
    if(mode==='Forgotten Favorites')return items.filter(t=>forgotten(recent.get(t.videoId),seconds.get(t.videoId)??0)).sort((a,b)=>seconds.get(b.videoId)!-seconds.get(a.videoId)!);
    if(mode==='Journey')return items.filter(t=>tag(t.videoId)).sort((a,b)=>energy(a)-energy(b));
    if(mode==='Time Capsule')return items.filter(t=>recent.has(t.videoId)).sort((a,b)=>recent.get(a.videoId)!.localeCompare(recent.get(b.videoId)!));
    if(mode==='Smart Shuffle')return distribute(items.sort((a,b)=>(seconds.get(a.videoId)??0)-(seconds.get(b.videoId)??0)),[],Math.max(p.gap,1),artist);
    return items.filter(t=>tag(t.videoId)).sort((a,b)=>Math.abs(energy(a)-target)-Math.abs(energy(b)-target));
  }
  const [result,show]=useState<Track[]>([]);
  useEffect(()=>show([]),[mode,mood,local,notes,p.privateMode]);
  return <><Folders/>{now&&meta[now.videoId]&&<TagEditor key={now.videoId} track={meta[now.videoId]!.track}/>}<section><h2>Seyn Letters · {now?.title||'Play a track first'}</h2>
    {now&&<><textarea rows={3} style={{width:'100%',padding:8,border:'1px solid #8886'}} placeholder="A private note for this song" value={current.note} onChange={e=>patch({note:e.target.value})}/>
    <div className="ss-row"><select aria-label="Song mood" value={current.mood} onChange={e=>patch({mood:e.target.value})}>{['','Calm','Happy','Focus','Melancholy','Workout'].map(m=><option key={m} value={m}>{m||'Choose mood'}</option>)}</select>
    <label>Energy {current.energy}<input type="range" min={1} max={10} value={current.energy} onChange={e=>patch({energy:e.target.valueAsNumber})}/></label></div></>}
    <p>Tags and notes stay on this computer. Journey orders tagged songs from low to high energy.</p></section>
    <section><h2>Build a mix</h2><p>Uses {pool.length} songs from Downloads and your queue. Time Capsule uses local Replay history. Forgotten Favorites finds tracks heard for at least three minutes and last played 30 or more days ago.</p>
    <div className="ss-row"><select value={mode} onChange={e=>pick(e.target.value)}>{['Smart Shuffle','Mood Mix','Energy match','Time of day','Time Capsule','Forgotten Favorites','Journey'].map(m=><option key={m}>{m}</option>)}</select>
    {mode==='Mood Mix'&&<select value={mood} onChange={e=>choose(e.target.value)}>{['Calm','Happy','Focus','Melancholy','Workout'].map(m=><option key={m}>{m}</option>)}</select>}
    <label><input type="checkbox" checked={local} onChange={e=>limit(e.target.checked)}/> Downloads only</label>
    <button onClick={()=>show(build().slice(0,50))}>Generate</button>
    <button disabled={!result.length} onClick={()=>usePlayer.getState().playTracks(result,0,{type:'other',title:mode})}>Play {result.length} tracks</button></div>
    {result.map(t=><p key={t.videoId}>{t.title} · {artist(t)}</p>)}
    {!result.length&&<p>Choose a mix and generate it. Analyze local tracks in Audio Studio or add mood and energy tags here.</p>}</section></>;
}
function Folders(){
  const [dirs,update]=useState<{roots:string[],destination:string,recursive?:boolean}>({roots:[],destination:''});
  const [message,report]=useState('');
  async function request(action?:string,target?:string){
    try{
      const state=await desktop?.folders?.(action,target);
      if(!state)return;
      update(state);
      if(action){
        window.dispatchEvent(new Event('seyn-folders'));
        report('Scanning…');
        await (await import('@/playback/download')).syncDownloadsWithDisk();
        report('Scan complete.');
      }
    }catch{report('Could not access this folder. Check its location and permissions.');}
  }
  useEffect(()=>{void request();},[]);
  return <section><h2>Music folders</h2>
    <p>Additional folders are read-only. Add each folder containing tracks directly. Use the subfolders option to include nested albums.</p>
    <label><input type="checkbox" checked={!!dirs.recursive} onChange={e=>void request(e.target.checked?'recursive':'shallow')}/> Include subfolders of linked music folders</label>
    {dirs.roots.map(root=><div key={root} className="ss-score"><span>{root}</span><button onClick={()=>void request('remove',root)}>Unlink</button></div>)}
    <div className="ss-row"><button onClick={()=>void request('add')}>Add music folder</button>
      <button onClick={()=>void request('scan')}>Rescan</button></div>
    <p>Save new songs in {dirs.destination||'Music / Seyn / songs'}</p>
    <div className="ss-row"><button onClick={()=>void request('destination')}>Choose destination</button>
      {dirs.destination&&<button onClick={()=>void request('reset')}>Restore default</button>}</div>
    <p role="status">{message}</p></section>;
}
function TagEditor({track}:{track:Track}){
  const [title,name]=useState(track.title),[artist,by]=useState(track.artists.map(a=>a.name).join(', '));
  const [album,onAlbum]=useState(track.album?.name??''),[notice,say]=useState('');
  function commit(reset:boolean){
    const id=track.videoId,all=useDownloads.getState().meta,old=all[id];
    if(!old)return;
    const original=old.originalTags??{title:track.title,artists:track.artists,album:track.album};
    const values=reset?original:{title:title.trim(),artists:artist.split(',').map(s=>s.trim()).filter(Boolean).map(name=>({name,id:null})),
      album:album.trim()?{id:null,name:album.trim()}:null};
    const meta={...all,[id]:{...old,track:{...old.track,...values},originalTags:reset?undefined:original}};
    persistDownloadedMeta(meta);useDownloads.setState({meta});
    name(values.title);by(values.artists.map(a=>a.name).join(', '));onAlbum(values.album?.name??'');
    say('Updated in Downloads. Queue the song again to see changes in the player.');
  }
  return <section><h2>Local metadata</h2><p>Edits affect the Seyn library only. Original files are unchanged.</p>
    <div className="ss-grid">
      <label>Title <input maxLength={250} value={title} onChange={e=>name(e.target.value)}/></label>
      <label>Artists separated by commas <input maxLength={500} value={artist} onChange={e=>by(e.target.value)}/></label>
      <label>Album <input maxLength={250} value={album} onChange={e=>onAlbum(e.target.value)}/></label>
    </div>
    <div className="ss-row"><button disabled={!title.trim()} onClick={()=>commit(false)}>Save metadata</button>
    <button onClick={()=>commit(true)}>Restore original</button></div><p role="status">{notice}</p>
  </section>;
}
