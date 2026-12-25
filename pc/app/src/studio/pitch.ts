// Pitch practice uses an optional user-authored list of start/end seconds and MIDI note numbers.
export function guide(text:string){
  let last=0;
  if(!text.trim())return [];
  return text.trim().split(/\r?\n/).map(line=>{
    const row=line.trim().split(/[\s,]+/).map(Number);
    const [start=NaN,end=NaN,note=NaN]=row;
    if(row.length!==3||!row.every(Number.isFinite)||start<last||end<=start||!Number.isInteger(note)||note<36||note>84)throw Error('Invalid pitch guide');
    last=end;
    return {start,end,note};
  });
}
export function pitch(samples:Float32Array,rate:number){
  const n=Math.floor(samples.length/2);
  let power=0;
  for(let i=0;i<n;i++)power+=samples[i]!**2;
  if(power/n<0.0001)return null;
  let best=0,lag=0,previous=0;
  for(let k=Math.floor(rate/1100);k<=Math.min(n,Math.ceil(rate/60));k++){
    let sum=0,other=0;
    for(let j=0;j<n;j+=2){
      const v=samples[j+k]!;
      sum+=samples[j]!*v;
      other+=v*v;
    }
    const r=2*sum/(power/2+other);
    if(r>best){lag=k;best=r;}
    if(previous>0.9&&r<previous)break;
    previous=r;
  }
  return best>0.78?69+12*Math.log2(rate/(lag*440)):null;
}
export function points(note:number,target:number){
  return Math.round(100*Math.max(0,1-Math.abs(note-target)));
}
