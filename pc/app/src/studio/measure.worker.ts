import {features} from './discovery';
import {integrated} from './loudness';
self.onmessage=(e:MessageEvent<Float32Array[]>)=>{
  try{const reading=integrated(e.data);self.postMessage({reading:{...reading,...features(e.data[0]!,reading.lufs)}});}
  catch{self.postMessage({error:'No measurable audio.'});}
};
