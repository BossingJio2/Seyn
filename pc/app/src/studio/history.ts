import {create} from 'zustand';
import {save} from './audio';
import {distribute} from './model';
import type {Track} from '@/data/music/types';
import type {Candidate} from '@/playback/queue/builder';
type Entry={id:string,title:string,artist:string,day:string,seconds:number,quality?:string,plays?:number,skips?:number};
import type {Reading} from './loudness';
import {migrate,type Theme} from './options';
const defaults={fft:4096,startNight:22,endNight:6,buffer:512,reactive:false,theme:undefined as Theme|undefined,hidden:[] as string[],cooldown:0,target:-16,readings:{} as Record<string,Reading>,gainMode:"Off",accent:'',font:'',compact:false,blur:14,focus:false,game:false,watch:false,autoDevice:false,pauseDisconnect:false,hideNew:false,home:[] as string[],customName:'{artist} - {title}',template:'Artist - Title',noBlur:false,record:false,gap:0,discovery:0,skin:'Cover',fps:30,privateMode:false};
function read<T>(key:string,fallback:T):T {
  try {return JSON.parse(localStorage.getItem('seyn.'+key) || 'null')??fallback;}
  catch {return fallback;}
}
export const usePrefs=create(()=>{
  const saved={...defaults,...read('prefs',defaults)};
  const {midnight,oled,atmosphere,profile,...clean}=saved as typeof saved & {midnight?:boolean,oled?:boolean,atmosphere?:boolean,profile?:string};
  return {...clean,...migrate({...clean,midnight,oled,atmosphere})};
});
usePrefs.subscribe(p=>save('prefs',p));
export const useReplay=create<{rows:Entry[]}>(()=>({rows:read<Entry[]>('replay',[])}));
useReplay.subscribe(s=>save('replay',s.rows));
export function recordTime(track:{videoId:string,title:string,artist:string,format?:string|null}, seconds:number,started=false) {
  const p=usePrefs.getState();
  if (!p.record||p.privateMode||seconds<=0) return;
  const d=new Date();
  const day=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  useReplay.setState(({rows})=>{
    const old=rows.find(e=>e.id===track.videoId&&e.day===day);
    const entry={skips:old?.skips,id:track.videoId,title:track.title,artist:track.artist,day,quality:track.format??old?.quality,plays:(old?.plays??0)+(started?1:0),seconds:(old?.seconds??0)+seconds};
    return {rows:[entry,...rows.filter(e=>e!==old)].slice(0,3000)};
  });
}
const artist=(t:Track)=>t.artists[0]?.name?.toLowerCase()||'';
export function tuneStation(previous:Track[],pool:readonly Candidate[]) {
  const {gap,discovery,privateMode,cooldown}=usePrefs.getState();
  if(!gap&&!discovery&&!cooldown) return [...pool];
  const seen=new Set(privateMode?[]:useReplay.getState().rows.map(r=>r.id));
  const blocked=new Set(previous.slice(-cooldown).map(t=>t.videoId));
  const rank=(c:Candidate,i:number)=>i+(cooldown&&blocked.has(c.track.videoId)?pool.length*2:0)+(seen.has(c.track.videoId)?discovery*pool.length/100:0);
  const ordered=pool.map((c,i)=>({c,rank:rank(c,i)})).sort((a,b)=>a.rank-b.rank).map(r=>r.c);
  return distribute(ordered,previous.slice(-gap).map(artist),gap,c=>artist(c.track));
}
