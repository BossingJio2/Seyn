import {inSchedule} from './discovery';
import {useMeter} from './audio';
import {armStudio} from '@/state/player';
import {usePrefs} from './history';
import {useDownloads} from '@/playback/downloadedStore';
import {useTone,save,normalize,scheduledTone,savedTone} from './audio';
import {validate,type Tone} from './model';
import {desktop} from '@/desktop';
import {usePlayer} from '@/state/player';
import './skin.css';
import {correction} from './loudness';

type Profile={tone:Tone,volume:number};
function profiles():Record<string,Profile>{
  try{return JSON.parse(localStorage.getItem('seyn.outputs')||'{}');}catch{return {};}
}
async function output(){
  const devices=await desktop?.exclusiveAudio?.listDevices();
  return devices?.find(d=>d.isDefault);
}
export async function remember(){
  const device=await output();
  if(!device)return 'No default WASAPI output detected.';
  const items=profiles();
  items[device.id]={tone:savedTone(),volume:usePlayer.getState().volume};
  save('outputs',items);
  usePrefs.setState({autoDevice:true});
  return 'Saved for '+device.name;
}
export function startPreferences(){
  function level(){
    const t=usePlayer.getState().nowPlaying,p=usePrefs.getState();
    const item=t?useDownloads.getState().meta[t.videoId]:undefined;
    const reading=t&&item?p.readings[[t.videoId,item.sizeBytes,item.downloadedAt].join(':')]:undefined;
    normalize(p.gainMode==='LUFS'&&reading?correction(reading,p.target):p.gainMode==='Album'?item?.albumGain??item?.trackGain??0:
      p.gainMode==='Track'?item?.trackGain??0:p.gainMode==='Source'?-Math.max(0,t?.loudnessDb??0):0);
  }
  const stopLevel=usePlayer.subscribe((s,last)=>{if(s.nowPlaying!==last.nowPlaying)level();});
  const stopIndex=useDownloads.subscribe(level);
  const root=document.documentElement;
  let last='',alive=true,night:Tone|undefined;
  async function changed(){
    const device=await output().catch(()=>undefined);
    if(!alive||!device||last===device.id)return;
    const prefs=usePrefs.getState(),player=usePlayer.getState();
    if(last&&prefs.pauseDisconnect&&player.status==='playing')player.togglePlay();
    last=device.id;
    const entry=profiles()[last];
    if(!entry||!prefs.autoDevice||player.exclusiveState?.active)return;
    try{
      const base=validate(entry.tone);
      if(night){night=base;scheduledTone(base);save('tone',base);useTone.setState({...base,...quietSettings(base)});}
      else useTone.setState(base);
      if(!player.muted&&Number.isFinite(entry.volume))player.setVolume(entry.volume);
    }catch{/* Ignore damaged local profiles. */}
  }
  function quietSettings(t:Tone){
    return {compressor:true,threshold:-32,ratio:6,preamp:Math.min(-4,t.preamp),enabled:true};
  }
  function apply(){
    level();
    const p=usePrefs.getState(),hour=new Date().getHours();
    const quiet=p.theme==='Midnight'&&inSchedule(hour,p.startNight,p.endNight);
    if(quiet&&!night){
      night=useTone.getState();
      scheduledTone(night);useTone.setState(quietSettings(night));
    }else if(!quiet&&night){scheduledTone();useTone.setState(night);night=undefined;}
    root.dataset.seyn=[p.theme==='OLED black'?'oled':'',p.game?'game':'',p.compact?'compact':'',p.focus?'focus':'',p.theme==='Atmosphere'?'ambient':'',quiet?'night':''].join(' ');
    if(p.accent)root.style.setProperty('--keyColor',p.accent);else root.style.removeProperty('--keyColor');
    root.style.setProperty('--seyn-font',p.font||'inherit');
    root.style.setProperty('--seyn-blur',p.blur+'px');
    localStorage.setItem('seyn.buffer',String(p.buffer));
    if(p.reactive&&p.theme==='Atmosphere'&&!p.game&&!useMeter.getState().node)armStudio();
    localStorage.setItem('seyn.filename',p.template==='Custom'?'custom:'+p.customName:p.template);
  }
  let motion:ReturnType<typeof setInterval>|undefined;
  function animate(){
    clearInterval(motion);
    const p=usePrefs.getState();
    root.style.removeProperty('--seyn-pulse');
    if(!p.reactive||p.theme!=='Atmosphere'||p.game||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const bins=new Uint8Array(64);
    motion=setInterval(()=>{
      const node=useMeter.getState().node,s=usePlayer.getState();
      if(document.hidden||s.status!=='playing'||s.exclusiveState?.active)return;
      if(!node)return;
      node.getByteFrequencyData(bins);
      const count=Math.min(64,Math.max(1,Math.round(180*node.fftSize/node.context.sampleRate)));
      const bass=bins.subarray(0,count).reduce((a,b)=>a+b,0)/count;
      root.style.setProperty('--seyn-pulse',Math.round(12+32*(bass/255)**2)+'%');
    },100);
  }
  animate();
  const stopMotion=usePrefs.subscribe((p,b)=>{if(b.game!==p.game||b.reactive!==p.reactive||b.theme!==p.theme)animate();});
  apply();void changed();
  const stop=usePrefs.subscribe(apply);
  const timer=setInterval(apply,60000);
  navigator.mediaDevices?.addEventListener('devicechange',changed);
  return ()=>{alive=false;stop();stopMotion();clearInterval(motion);if(night){scheduledTone();useTone.setState(night);}stopLevel();stopIndex();clearInterval(timer);navigator.mediaDevices?.removeEventListener('devicechange',changed);};
}
