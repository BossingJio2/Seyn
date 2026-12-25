type Input={type:string,key:string,code:string,control:boolean,alt:boolean,meta:boolean,isComposing?:boolean};
export function zoomTarget(e:Input,current:number):number|undefined{
  if(e.type!=='keyDown'||!e.control||e.alt||e.meta||e.isComposing)return;
  if(e.key==='0'||e.code==='Numpad0'||e.code==='Digit0')return 1;
  const plus=e.key==='+'||e.key==='='||e.code==='NumpadAdd'||(e.code==='Equal'&&!e.key);
  const minus=e.key==='-'||e.code==='NumpadSubtract';
  if(!plus&&!minus)return;
  return Math.max(.5,Math.min(3,(Math.round(current*10)+(plus?1:-1))/10));
}
