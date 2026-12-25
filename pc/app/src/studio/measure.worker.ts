import {features} from './discovery';
import {integrated} from './loudness';
self.onmessage=async(e:MessageEvent<Float32Array[]>)=>{
  try{
    const reading=integrated(e.data);
    const hashes:string[]=[];
    if(self.crypto?.subtle){
      for(const channel of e.data){
        const hash=await self.crypto.subtle.digest('SHA-256',channel.buffer as ArrayBuffer);
        hashes.push(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''));
      }
    }
    self.postMessage({reading:{...reading,...features(e.data[0]!,reading.lufs),fingerprint:hashes.join(':')}});
  }catch{self.postMessage({error:'No measurable audio.'});}
};
