// BS.1770 K weighting at 48 kHz. Only mono and stereo inputs are accepted.
function filter(b0:number,b1:number,b2:number,a1:number,a2:number){
  let z1=0,z2=0;
  return (x:number)=>{
    const y=b0*x+z1;
    z1=b1*x-a1*y+z2;
    z2=b2*x-a2*y;
    return y;
  };
}
export function integrated(channels:Float32Array[]){
  const length=channels[0]?.length??0;
  if(!length||channels.length>2||channels.some(c=>c.length!==length))throw Error('Use mono or stereo audio.');
  const hop=4800,energy=new Float64Array(Math.floor(length/hop));
  let peak=0;
  for(const samples of channels){
    const shelf=filter(1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585);
    const hp=filter(1,-2,1,-1.99004745483398,0.99007225036621);
    let sum=0;
    for(let i=0;i<length;i++){
      const x=samples[i]!,y=hp(shelf(x));
      peak=Math.max(peak,Math.abs(x));sum+=y*y;
      if((i+1)%hop===0){
        const j=Math.floor(i/hop);
        energy[j]=energy[j]!+sum/hop;sum=0;
      }
    }
  }
  const blocks:number[]=[];
  const absolute=10**((-70+0.691)/10);
  for(let i=3;i<energy.length;i++){
    const mean=(energy[i]!+energy[i-1]!+energy[i-2]!+energy[i-3]!)/4;
    if(mean>absolute)blocks.push(mean);
  }
  if(!blocks.length||!Number.isFinite(peak))throw Error('No measurable program audio.');
  const average=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const relative=average(blocks)/10;
  return {lufs:-0.691+10*Math.log10(average(blocks.filter(n=>n>relative))),peakDb:20*Math.log10(peak)};
}
export type Reading=ReturnType<typeof integrated>&{fingerprint?:string,bpm?:number,mood?:string,energy?:number};
export function correction(reading:Reading,target:number){
  return Math.max(-24,Math.min(6,target-reading.lufs,-1-reading.peakDb));
}
