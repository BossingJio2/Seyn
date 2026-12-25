export async function splitCue(wav:Blob,cue:string){
  const read=async(start:number,length:number)=>new DataView(await wav.slice(start,start+length).arrayBuffer());
  const head=await read(0,12);
  if(head.byteLength!==12||head.getUint32(0)!==0x52494646||head.getUint32(8)!==0x57415645)throw Error('Select a RIFF WAV file.');
  let fmt:DataView|undefined,base=0,size=0;
  for(let pos=12,n=0;pos+8<=wav.size&&n<1024;n++){
    const chunk=await read(pos,8),id=chunk.getUint32(0),length=chunk.getUint32(4,true);
    if(pos+8+length>wav.size)throw Error('Incomplete WAV file.');
    if(id===0x666d7420&&length>=16)fmt=await read(pos+8,16);
    if(id===0x64617461){base=pos+8;size=length;break;}
    pos+=8+length+(length%2);
  }
  if(!size||!fmt||fmt.getUint16(0,true)!==1)throw Error('Only uncompressed PCM WAV is supported.');
  const rate=fmt.getUint32(4,true),align=fmt.getUint16(12,true),channels=fmt.getUint16(2,true),bits=fmt.getUint16(14,true);
  if(!rate||![1,2].includes(channels)||![8,16,24,32].includes(bits)||align!==channels*bits/8||size%align||rate*align!==fmt.getUint32(8,true))throw Error('Invalid PCM format.');
  const tracks:{name:string,start:number}[]=[];
  let files=0;
  for(const line of cue.split(/\r?\n/)){
    const s=line.trim();
    if(/^FILE\s/i.test(s)&&++files>1)throw Error('Use a single-file CUE sheet.');
    if(/^TRACK\s/i.test(s)){
      if(!/^TRACK\s+\d+\s+AUDIO$/i.test(s)||tracks.length===999)throw Error('Expected an audio track.');
      tracks.push({name:'Track',start:-1});
    }
    const row=tracks.at(-1);
    if(!row)continue;
    if(/^TITLE\s/i.test(s))row.name=s.slice(6).trim().replace(/^"|"$/g,'').replace(/[\\/:*?"<>|]/g,'-').slice(0,110);
    const index=/^INDEX\s+01\s+(\d+):(\d\d):(\d\d)$/i.exec(s);
    if(index){
      const [,m,sec,f]=index.map(Number);
      if(row.start!==-1||sec!>=60||f!>=75)throw Error('Invalid CUE time.');
      row.start=Math.round(((m!*60+sec!)*75+f!)*rate/75)*align;
    }
  }
  if(!tracks.length)throw Error('No tracks in sheet.');
  const format=fmt;
  return tracks.map(({name,start},i)=>{
    const end=tracks[i+1]?.start??size,len=end-start;
    if(start<0||end>size||len<=0||!Number.isSafeInteger(len))throw Error('Check INDEX 01 times against the selected WAV.');
    const header=new DataView(new ArrayBuffer(44));
    header.setUint32(0,0x52494646);header.setUint32(4,36+len+len%2,true);
    header.setUint32(8,0x57415645);header.setUint32(12,0x666d7420);header.setUint32(16,16,true);
    new Uint8Array(header.buffer,20,16).set(new Uint8Array(format.buffer));
    header.setUint32(36,0x64617461);header.setUint32(40,len,true);
    const blob=new Blob([header.buffer,wav.slice(base+start,base+end),new Uint8Array(len%2)],{type:'audio/wav'});
    return {name:String(i+1).padStart(2,'0')+' - '+name+'.wav',blob};
  });
}
