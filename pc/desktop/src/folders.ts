import {mkdirSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {ensureAppFolders} from './appPaths';

type Library={recursive?:boolean,roots:string[],destination:string};
let state:Library|undefined;
function file(){return join(ensureAppFolders(),'config','library-folders.json');}
export function libraryFolders():Library{
  if(!state){
    try{
      const parsed=JSON.parse(readFileSync(file(),'utf8')) as Library;
      if(Array.isArray(parsed.roots)&&parsed.roots.every(r=>typeof r==='string')&&typeof parsed.destination==='string')state=parsed;
    }catch{/* Default to the managed library only. */}
  }
  return state??={roots:[],destination:''};
}
export function modifyFolders(action:'recursive'|'shallow'|'add'|'destination'|'remove'|'reset',path:string){
  const old=libraryFolders();
  const next={...old,roots:[...old.roots]};
  if(action==='recursive'||action==='shallow')next.recursive=action==='recursive';
  if(action==='add')next.roots=Array.from(new Set([...next.roots,realpathSync(path)]));
  if(action==='remove')next.roots=next.roots.filter(p=>p!==path);
  if(action==='reset')next.destination='';
  if(action==='destination'){
    const dir=join(realpathSync(path),'Seyn downloads');
    mkdirSync(dir,{recursive:true});
    next.destination=realpathSync(dir);
  }
  if(old.destination&&old.destination!==next.destination&&!next.roots.includes(old.destination))next.roots.push(old.destination);
  writeFileSync(file(),JSON.stringify(next));
  state=next;
}
