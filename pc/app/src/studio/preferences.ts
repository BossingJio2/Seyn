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
    const quiet=p.midnight&&(hour>=22||hour<6);
    if(quiet&&!night){
      night=useTone.getState();
      scheduledTone(night);useTone.setState(quietSettings(night));
    }else if(!quiet&&night){scheduledTone();useTone.setState(night);night=undefined;}
    root.dataset.seyn=[p.oled?'oled':'',p.game?'game':'',p.compact?'compact':'',p.focus?'focus':'',p.atmosphere&&!p.game&&!quiet?'ambient':'',quiet?'night':''].join(' ');
    if(p.accent)root.style.setProperty('--keyColor',p.accent);else root.style.removeProperty('--keyColor');
    root.style.setProperty('--seyn-font',p.font||'inherit');
    root.style.setProperty('--seyn-blur',p.blur+'px');
    localStorage.setItem('seyn.filename',p.template);
  }
  apply();void changed();
  const stop=usePrefs.subscribe(apply);
  const timer=setInterval(apply,60000);
  navigator.mediaDevices?.addEventListener('devicechange',changed);
  let busy=false;
  const scan=setInterval(async()=>{
    if(busy||!usePrefs.getState().watch||document.hidden)return;
    busy=true;
    try{await (await import('@/playback/download')).syncDownloadsWithDisk();}finally{busy=false;}
  },60000);
  return ()=>{alive=false;stop();if(night){scheduledTone();useTone.setState(night);}stopLevel();stopIndex();clearInterval(timer);clearInterval(scan);navigator.mediaDevices?.removeEventListener('devicechange',changed);};
}
