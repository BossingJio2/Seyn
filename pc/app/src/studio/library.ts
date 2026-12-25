export function duplicates<T extends {track:{title:string,artists:{name:string}[]}}>(rows:T[]){
  const key=(r:T)=>[r.track.title,r.track.artists[0]?.name??''].map(s=>s.trim().toLowerCase()).join('|');
  const count=new Map<string,number>();
  for(const r of rows) count.set(key(r),(count.get(key(r))??0)+1);
  return rows.filter(r=>count.get(key(r))!>1);
}
export function playlist<T extends {path:string}>(rows:T[],text:string){
  const clean=(p:string)=>p.trim().replaceAll('\\','/').toLowerCase();
  const map=new Map(rows.map(r=>[clean(r.path),r]));
  const names=new Map<string,T|null>();
  for(const [path,row] of map){
    const name=path.split('/').pop()!;
    names.set(name,names.has(name)?null:row);
  }
  const result:T[]=[];
  for(const line of text.split(/\r?\n/)){
    const p=clean(line);
    if(!p||p.startsWith('#'))continue;
    const found=map.get(p)??names.get(p.split('/').pop()!);
    if(found)result.push(found);
  }
  return result;
}
