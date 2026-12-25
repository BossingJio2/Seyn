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
  for(let lag=33;lag<=100;lag++){
    let xy=0,xx=0,yy=0;
    for(let i=lag;i<count;i++){
      const x=onset[i]!,y=onset[i-lag]!;
      xy+=x*y;xx+=x*x;yy+=y*y;
    }
    const score=xy/Math.sqrt(xx*yy||1)*(1-.12*Math.abs(lag-50)/50);
    if(score>best){best=score;bpm=Math.round(6000/lag);}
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
