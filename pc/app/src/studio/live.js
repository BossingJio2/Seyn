// Runs only while Diagnostics is open. No connection to the audio destination.
function stage(b0,b1,b2,a1,a2){
  let p=0,q=0;
  return x=>{const y=b0*x+p;p=b1*x-a1*y+q;q=b2*x-a2*y;return y;};
}
function weight(){
  const k=Math.tan(Math.PI*1681.974450955533/sampleRate),q=.7071752369554196;
  const high=10**(3.999843853973347/20),middle=high**.4996667741545416;
  const d=1+k/q+k*k;
  const shelf=stage((high+middle*k/q+k*k)/d,2*(k*k-high)/d,(high-middle*k/q+k*k)/d,2*(k*k-1)/d,(1-k/q+k*k)/d);
  const h=Math.tan(Math.PI*38.13547087602444/sampleRate),r=.5003270373238773,b=1+h/r+h*h;
  const hp=stage(1,-2,1,2*(h*h-1)/b,(1-h/r+h*h)/b);
  return x=>hp(shelf(x));
}
// Four phases including the original samples. Windowed sinc reconstruction.
const phases=[.25,.5,.75].map(f=>{
  const taps=Array.from({length:16},(_,i)=>{
    const x=Math.PI*(i-7-f);
    return Math.sin(x)/x*(.5+.5*Math.cos(x/8));
  });
  const sum=taps.reduce((a,b)=>a+b);
  return taps.map(v=>v/sum);
});
class Channel{
  constructor(){this.k=weight();this.ring=new Float64Array(16);this.i=0;this.sum=0;this.peak=0;this.vu=0;}
  add(x){
    const j=this.i;
    this.ring[j]=x;this.i=(j+1)&15;
    this.sum+=x*x;
    let peak=Math.abs(x);
    for(let p=0;p<3;p++){
      let v=0;
      for(let t=0;t<16;t++)v+=this.ring[(j-t)&15]*phases[p][t];
      peak=Math.max(peak,Math.abs(v));
    }
    this.peak=Math.max(peak,this.peak);
    const y=this.k(x);
    return y*y;
  }
  read(count){
    const rms=Math.sqrt(this.sum/count);
    this.vu+=.28347*(rms-this.vu);
    const data={rms,peak:this.peak,vu:this.vu};
    this.sum=0;this.peak=0;
    return data;
  }
}
class Live extends AudioWorkletProcessor{
  constructor(){
    super();this.channels=[new Channel(),new Channel()];this.size=Math.round(sampleRate/10);
    this.n=0;this.sum=0;this.history=[];this.hold=0;this.over=0;
    this.port.onmessage=()=>{this.hold=0;this.over=0;this.history=[];};
  }
  process(inputs){
    const [left,right]=inputs[0]||[];
    if(!left)return true;
    for(let i=0;i<left.length;i++){
      this.sum+=this.channels[0].add(left[i])+this.channels[1].add(right?right[i]:0);
      if(++this.n!==this.size)continue;
      this.history.push(this.sum/this.size);
      if(this.history.length>30)this.history.shift();
      const loud=n=>this.history.length<n?null:-.691+10*Math.log10(this.history.slice(-n).reduce((a,b)=>a+b,0)/n);
      const levels=this.channels.map(c=>c.read(this.n));
      const peak=Math.max(levels[0].peak,levels[1].peak);
      this.hold=Math.max(this.hold,peak);if(peak>=1)this.over++;
      this.port.postMessage({levels,hold:this.hold,over:this.over,moment:loud(4),short:loud(30)});
      this.n=0;this.sum=0;
    }
    return true;
  }
}
registerProcessor('seyn-meter',Live);
