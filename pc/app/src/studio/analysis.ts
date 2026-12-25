// Small offline preview for local decks. Score repeated energy onsets over a
// bounded window, leaving uncertain and non-rhythmic recordings editable.
export function analyze(samples:Float32Array,hz:number) {
  const wave:number[]=[];
  for(let i=0;i<300;i++){
    let peak=0;
    for(let j=Math.floor(i*samples.length/300);j<(i+1)*samples.length/300;j+=4)
      peak=Math.max(peak,Math.abs(samples[j]??0));
    wave.push(peak);
  }
  const hits:number[]=[];
  const hop=Math.max(1,Math.round(hz/200));
  let previous=0;
  const end=Math.min(samples.length,hz*90);
  for(let start=0;start+hop<=end;start+=hop){
    let power=0;
    for(let j=start;j<start+hop;j++)power+=samples[j]!**2;
    const current=Math.sqrt(power/hop);
    hits.push(Math.max(0,current-previous));
    previous=current;
  }
  let confidence=0.18,bpm=0;
  if(hits.length>1200)for(let lag=Math.ceil(hz*60/(hop*180));lag<=hz*60/(hop*75);lag++){
    let sum=0,left=0,right=0;
    for(let j=lag;j<hits.length;j++){
      const a=hits[j]!,b=hits[j-lag]!;
      sum+=a*b;left+=a*a;right+=b*b;
    }
    const score=sum/Math.sqrt(left*right+1e-10);
    if(score>confidence){confidence=score;bpm=Math.round(60*hz/(hop*lag));}
  }
  return {wave,bpm};
}
