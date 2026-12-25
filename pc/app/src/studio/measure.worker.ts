import {integrated} from './loudness';
self.onmessage=(e:MessageEvent<Float32Array[]>)=>{
  try{self.postMessage({reading:integrated(e.data)});}
  catch{self.postMessage({error:'No measurable audio.'});}
};
