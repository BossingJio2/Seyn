import {useEffect,useRef} from 'react';
import {useMeter} from './audio';
import {usePrefs} from './history';
export function Meter() {
  const canvas=useRef<HTMLCanvasElement>(null);
  const node=useMeter(s=>s.node),fps=usePrefs(s=>s.game?10:s.fps);
  useEffect(()=>{
    const c=canvas.current, g=c?.getContext('2d');
    if(!c||!g||!node) return;
    const bins=new Uint8Array(node.frequencyBinCount), samples=new Float32Array(node.fftSize);
    const gradient=g.createLinearGradient(0,0,0,180);
    gradient.addColorStop(0,'#65f8d5'); gradient.addColorStop(1,'#916bff');
    const db=(v:number)=>v? (20*Math.log10(v)).toFixed(1):'−∞';
    const timer=setInterval(()=>{
      if(document.hidden) return;
      node.getByteFrequencyData(bins); node.getFloatTimeDomainData(samples);
      let peak=0,sum=0;
      for(const v of samples){peak=Math.max(peak,Math.abs(v)); sum+=v*v;}
      g.clearRect(0,0,960,180); g.fillStyle=gradient;
      const bin=(i:number)=>Math.floor(30*1000**(i/120)*node.fftSize/node.context.sampleRate);
      for(let i=0;i<120;i++){
        let n=0;
        for(let b=bin(i);b<Math.max(bin(i)+1,bin(i+1));b++) n=Math.max(n,bins[b]??0);
        const h=2+n*0.52;
        g.fillRect(i*8,180-h,6,h);
      }
      g.font='18px monospace'; g.fillStyle=peak>=1?'#ff8679':'#ddd';
      g.fillText('PEAK '+db(peak)+' dBFS    RMS '+db(Math.sqrt(sum/samples.length))+' dBFS    '+node.context.sampleRate+' Hz',12,24);
    },1000/fps);
    return ()=>clearInterval(timer);
  },[node,fps]);
  return <canvas ref={canvas} width={960} height={180} aria-label="Master spectrum and mono peak and RMS levels" style={{width:'100%',background:'#10101a',borderRadius:14}}/>;
}
