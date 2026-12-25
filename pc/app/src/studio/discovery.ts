// Analyze a 48 kHz PCM onset envelope with a 10 ms hop. Tempo is a heuristic.
export function features(samples:Float32Array,lufs:number){
  const count=Math.min(12000,Math.floor(samples.length/480));
  const onset=new Float32Array(count);
  let previous=0,flux=0;
  for(let i=0;i<count;i++){
    let sum=0;
    for(let j=0;j<480;j++)sum+=samples[i*480+j]!**2;
    const level=Math.sqrt(sum/480);
    onset[i]=Math.max(0,level-previous);
    previous=level;flux+=onset[i]!;
  }
  let bpm=0,best=.15;
  const scores=new Float64Array(102);
  for(let lag=32;lag<=101;lag++){
    let xy=0,xx=0,yy=0;
    for(let i=lag;i<count;i++){
      const x=onset[i]!,y=onset[i-lag]!;
      xy+=x*y;xx+=x*x;yy+=y*y;
    }
    scores[lag]=xy/Math.sqrt(xx*yy||1);
  }
  // A pulse interval often straddles two 10 ms bins. Interpolate a local
  // maximum and favor its first occurrence over a slower exact multiple.
  for(let lag=33;lag<=100;lag++){
    const a=scores[lag-1]!,b=scores[lag]!,c=scores[lag+1]!;
    if(!b||b<a||b<c)continue;
    const score=(b+.85*(a+c))*(1-.25*(lag-33)/67);
    if(score>best){
      best=score;
      bpm=Math.max(60,Math.min(180,Math.round(6000/(lag+(c-a)/(a+b+c)))));
    }
  }
  const energy=Math.max(1,Math.min(10,Math.round(4+(lufs+18)/4+((bpm||95)-90)/25+Math.min(2,flux/Math.max(1,count)*70))));
  const mood=energy>=8?'Workout':energy>=6?'Happy':energy<=3?'Calm':bpm&&bpm<84?'Melancholy':'Focus';
  return {energy,mood,bpm};
}
export function inSchedule(hour:number,start:number,end:number){
  return start>end?hour>=start||hour<end:hour>=start&&hour<end;
}
export function forgotten(last:string|undefined,seconds:number,now=Date.now()){
  return !!last&&seconds>=180&&now-Date.parse(last)>=30*86400000;
}
export function profile(rows:{id:string,seconds:number}[],lookup:(id:string)=>{energy?:number,bpm?:number,mood?:string}|undefined){
  let total=0,known=0,bpmTime=0,tempo=0,energy=0;
  const moods=new Map<string,number>();
  for(const row of rows){
    total+=row.seconds;
    const tag=lookup(row.id);
    if(!tag?.energy)continue;
    known+=row.seconds;
    if(tag.bpm){bpmTime+=row.seconds;tempo+=tag.bpm*row.seconds;}
    if(tag.mood)moods.set(tag.mood,(moods.get(tag.mood)??0)+row.seconds);
    energy+=tag.energy*row.seconds;
  }
  return {coverage:Math.round(100*known/(total||1)),energy:energy/(known||1),bpm:Math.round(tempo/(bpmTime||1)),moods:[...moods].sort((a,b)=>b[1]-a[1])};
}
