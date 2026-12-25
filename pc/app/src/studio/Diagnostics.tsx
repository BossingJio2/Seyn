import {useEffect,useRef,useState} from 'react';
import {getAudioPipelineRuntime,usePlayer} from '@/state/player';
import {useMeter,useTone} from './audio';
import {usePrefs} from './history';
import {LiveMeter} from './LiveMeter';
import {Meter} from './Meter';
export function Diagnostics(){
  const node=useMeter(s=>s.node),fx=useTone(s=>s.enabled);
  const [data,set]=useState(getAudioPipelineRuntime);
  const track=usePlayer(s=>s.nowPlaying);
  const ref=useRef<HTMLCanvasElement>(null);
  const fps=usePrefs(p=>p.game?10:p.fps);
  const {fft,game}=usePrefs();
  const active=!!data.exclusive?.active;
  useEffect(()=>{const timer=setInterval(()=>set(getAudioPipelineRuntime()),600);return ()=>clearInterval(timer);},[]);
  useEffect(()=>{
    const g=ref.current?.getContext('2d');
    if(!node||!g||active)return;
    node.fftSize=fft;
    const ctx=node.context,split=ctx.createChannelSplitter(2);
    node.connect(split);
    const sides=[0,1].map(i=>{
      const n=ctx.createAnalyser();n.fftSize=2048;split.connect(n,i);return n;
    });
    const l=new Float32Array(2048),r=new Float32Array(2048),bins=new Uint8Array(node.frequencyBinCount);
    const timer=setInterval(()=>{
      if(document.hidden)return;
      sides[0]!.getFloatTimeDomainData(l);sides[1]!.getFloatTimeDomainData(r);node.getByteFrequencyData(bins);
      g.drawImage(g.canvas,1,0,609,230,0,0,609,230);
      for(let y=0;y<230;y++){
        const b=bins[Math.floor(25*800**(y/230)*node.fftSize/ctx.sampleRate)]??0;
        g.fillStyle='hsl('+(270-b/2)+' 76% '+(5+b/4)+'%)';g.fillRect(609,229-y,1,1);
      }
      g.fillStyle='#10101a';g.fillRect(610,0,350,230);
      g.fillStyle='#786b94';g.fillRect(779,10,1,174);g.fillRect(680,97,200,1);
      let left=0,right=0,cross=0,peak=0;
      g.fillStyle='#7ceaca';
      for(let i=0;i<l.length;i++){
        const a=l[i]!,b=r[i]!;
        left+=a*a;right+=b*b;cross+=a*b;peak=Math.max(peak,Math.abs(a),Math.abs(b));
        g.fillRect(780+48*(a-b),97-48*(a+b),2,2);
      }
      g.font='16px monospace';g.fillStyle=peak>=1?'#ff8074':'#ddd';
      g.fillText('Phase '+(left*right?(cross/Math.sqrt(left*right)).toFixed(2):'—')+'  '+(peak>=1?'CLIP':'Peak '+peak.toFixed(3)),650,212);
    },1000/fps);
    return ()=>{clearInterval(timer);node.disconnect(split);split.disconnect();};
  },[node,fps,active,fft]);
  const ex=data.exclusive;
  return <section><h2>Signal path</h2>
    <p>{track?.format||track?.streamInfo||'Source'} → {active?'WASAPI Exclusive':fx&&data.webAudioActive?'Seyn DSP → Windows mixer':'Windows mixer'} → {ex?.deviceName||data.sinkId||'System output'}</p>
    <div className="ss-row"><strong>{data.outputSampleRateHz??'—'} Hz</strong>
    <span>{ex?.outputBitDepth?ex.outputBitDepth+' bit':'Shared output precision managed by Windows'}</span>
    <span>Output latency {data.outputLatencyMs??'—'} ms</span><span>Base latency {data.baseLatencyMs??'—'} ms</span></div>
    {data.exclusiveFallbackReason&&<p>{data.exclusiveFallbackReason}</p>}
    {active?<p>Exclusive audio bypasses visual analysis and processing.</p>:!node?<p>Play a track in shared mode to start analysis.</p>:<>
      <label>FFT size <select value={fft} onChange={e=>usePrefs.setState({fft:Number(e.target.value)})}>{[1024,2048,4096,8192,16384].map(n=><option key={n}>{n}</option>)}</select></label>
      {!game?<LiveMeter key={track?.videoId} node={node}/>:<p>Game mode pauses live loudness analysis.</p>}
      <Meter key={fft}/><h2>Spectrogram and stereo vectorscope</h2>
      <canvas ref={ref} width={960} height={230} style={{width:'100%',background:'#10101a',borderRadius:14}}/>
      <p>25 Hz to 20 kHz · newest samples on the right · peak values are sampled before the Windows mixer.</p></>}
  </section>;
}
