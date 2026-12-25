import test from 'node:test';
import assert from 'node:assert/strict';
import {flat,validate,headroom,panMatrix,distribute} from '../app/src/studio/model.ts';
import {duplicates,playlist} from '../app/src/studio/library.ts';
test('tone round trip and no extra keys',()=>assert.deepEqual(validate({...flat,unknown:1}),flat));
test('reject bad gain, malformed controls and wrong lengths',()=>{
  for(const v of [null,{}, {...flat,bands:[]},{...flat,bands:flat.bands.with(0,13)},{...flat,width:Infinity},{...flat,auto:'yes'},{...flat,q:0}])
    assert.throws(()=>validate(v));
});
test('preamp responds to boosts and respects manual mode',()=>{
  const tone={...flat,bass:3,boost:2,bands:flat.bands.with(4,4)};
  assert.equal(headroom(tone),-9);
  assert.equal(headroom({...tone,auto:false,preamp:-2}),-2);
});
test('normal width is identity, mono and balance work',()=>{
  assert.deepEqual(panMatrix(100,0),[1,0,0,1]);
  assert.deepEqual(panMatrix(0,0),[.5,.5,.5,.5]);
  assert.deepEqual(panMatrix(100,-100),[1,0,0,0]);
});
test('artist cooldown preserves fallback tracks and zero keeps input order',()=>{
  const rows=['a','a','b','c'];
  assert.deepEqual(distribute(rows,['a'],1,x=>x),['b','a','c','a']);
  assert.deepEqual(distribute(rows,[],0,x=>x),rows);
});
test('M3U preserves order and skips ambiguous or missing files',()=>{
  const rows=['C:/A/song.mp3','D:/song.mp3','D:/other.wav'].map(path=>({path}));
  assert.deepEqual(playlist(rows,'#EXTM3U\r\nsong.mp3\nOTHER.wav\nC:/a/song.mp3\nmissing'),[rows[2],rows[0]]);
});
test('duplicate filter matches both copies and respects artist',()=>{
 const rows=['A','B','a'].map(name=>({track:{title:'Test',artists:[{name}]}}));
 assert.deepEqual(duplicates(rows),[rows[0],rows[2]]);
});
import {readMediaTags} from '../desktop/src/mediaTags.ts';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
test('read track and album ReplayGain from synthetic FLAC comments',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'seyn-test-'));
 try{
   const file=join(folder,'metadata.flac');
   const little=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
   const tags=['REPLAYGAIN_TRACK_GAIN=-6.25 dB','REPLAYGAIN_ALBUM_GAIN=-4.5 dB'];
   const data=Buffer.concat([little(0),little(tags.length),...tags.flatMap(s=>[little(s.length),Buffer.from(s)])]);
   await writeFile(file,Buffer.concat([Buffer.from('fLaC'),Buffer.from([0,0,0,34]),Buffer.alloc(34),Buffer.from([132,0,0,data.length]),data]));
   const meta=await readMediaTags(file);
   assert.equal(meta.trackGain,-6.25);assert.equal(meta.albumGain,-4.5);
 }finally{await rm(folder,{recursive:true,force:true});}
});
test('legacy presets import with new effects off',()=>{
 const {exciter,surround,...old}=flat;
 assert.deepEqual(validate(old),flat);
 assert.throws(()=>validate({...flat,exciter:120}));
});
test('vocal reduction cancels center, preserves side and loads older presets',()=>{
  const [a,b,c,d]=panMatrix(100,0,100);
  assert.equal(a+b,0);assert.equal(c+d,0);assert.equal(a-b,1);
  assert.equal(validate({...flat,reduction:undefined}).reduction,0);
  assert.throws(()=>validate({...flat,reduction:101}));
});
import {integrated,correction} from '../app/src/studio/loudness.ts';
test('48 kHz 1 kHz reference sine, mono and stereo, absolute gate',()=>{
  const sine=Float32Array.from({length:96000},(_,i)=>Math.sin(2*Math.PI*i/48)*0.1);
  const mono=integrated([sine]),stereo=integrated([sine,sine]);
  assert.ok(Math.abs(mono.lufs+23.004)<0.05);
  assert.ok(Math.abs(stereo.lufs-mono.lufs-3.0103)<0.001);
  assert.ok(Math.abs(mono.peakDb+20)<0.001);
  assert.throws(()=>integrated([new Float32Array(48000)]));
  assert.throws(()=>integrated([sine,sine,sine]));
});
test('normalization respects gain limits and sample peak margin',()=>{
  assert.equal(correction({lufs:-30,peakDb:-2},-14),1);
  assert.equal(correction({lufs:-30,peakDb:-17},-14),6);
  assert.equal(correction({lufs:-10,peakDb:0},-16),-6);
});
import {guide,pitch,points} from '../app/src/studio/pitch.ts';
test('mic practice rejects silence, recognizes A4 and scores exact notes',()=>{
  assert.equal(pitch(new Float32Array(4096),48000),null);
  const a=pitch(Float32Array.from({length:4096},(_,i)=>.1*Math.sin(2*Math.PI*440*i/48000)),48000);
  assert.ok(Math.abs(a-69)<0.05);
  assert.equal(points(69,69),100);assert.equal(points(70,69),0);
  assert.equal(guide('0 1 69')[0].note,69);
  assert.throws(()=>guide('0 2 69\n1 3 70'));
});
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function tap(rate){
  let Meter;
  const results=[];
  vm.runInNewContext(readFileSync(new URL('../app/src/studio/live.js',import.meta.url),'utf8'),{
    sampleRate:rate,AudioWorkletProcessor:class{port={postMessage:r=>results.push(r)};},
    registerProcessor:(_,impl)=>{Meter=impl;}
  });
  return {tap:new Meter(),results};
}
test('live loudness uses independent channels and 400 ms and 3 s windows',()=>{
  for(const rate of [44100,48000]){
    const {tap:meter,results}=tap(rate);
    const l=Float32Array.from({length:rate*3},(_,i)=>0.1*Math.sin(2000*Math.PI*i/rate));
    meter.process([[l,new Float32Array(l.length)]]);
    assert.equal(results[2].moment,null);assert.equal(results[28].short,null);
    const last=results.at(-1);
    assert.ok(Math.abs(last.short+23)<0.1);
    assert.ok(Math.abs(last.levels[0].rms-0.07071)<0.0001);
    assert.equal(last.levels[1].peak,0);
    assert.equal(last.over,0);
  }
});
test('inter-sample overs are counted and peak hold resets',()=>{
  const {tap:meter,results}=tap(48000);
  const x=Float32Array.from({length:4800},(_,i)=>i%4<2?0.85:-0.85);
  meter.process([[x]]);assert.ok(results[0].hold>1);assert.equal(results[0].over,1);
  meter.port.onmessage();meter.process([[new Float32Array(9600)]]);
  assert.equal(results.at(-1).levels[0].peak,0);
});
import {features,inSchedule,forgotten} from '../app/src/studio/discovery.ts';
test('onset analysis and a quiet signal',()=>{
  const pcm=new Float32Array(480000);
  for(let i=0;i<pcm.length;i+=24000)pcm.fill(.7,i,i+960);
  assert.equal(features(pcm,-12).bpm,120);
  assert.equal(features(new Float32Array(48000),-50).bpm,0);
});
test('Midnight supports both overnight and same-day schedules',()=>{
  assert.equal(inSchedule(2,22,6),true);assert.equal(inSchedule(6,22,6),false);
  assert.equal(inSchedule(14,12,15),true);assert.equal(inSchedule(15,12,15),false);
});
test('Forgotten Favorites applies both playtime and recency',()=>{
  const now=Date.parse('2026-03-14');
  assert.equal(forgotten('2026-01-01',180,now),true);
  assert.equal(forgotten('2026-01-01',179,now),false);
  assert.equal(forgotten('2026-03-13',999,now),false);
});
test('ID3v2.3 and 2.4 title, artist and gain tags',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'seyn-id3-'));
 try{
   for(const v of [3,4]){
     const frame=(id,text)=>{
       const bytes=Buffer.from(text);
       return Buffer.concat([Buffer.from(id),Buffer.from([0,0,0,bytes.length+1,0,0,3]),bytes]);
     };
     const body=Buffer.concat([frame('TIT2','Track'),frame('TPE1','Artist'),frame('TXXX','REPLAYGAIN_TRACK_GAIN\0-5.5 dB')]);
     const file=join(folder,'sample.mp3');
     await writeFile(file,Buffer.concat([Buffer.from('ID3'),Buffer.from([v,0,0,0,0,0,body.length]),body]));
     const result=await readMediaTags(file);
     assert.equal(result.trackGain,-5.5);assert.equal(result.artist,'Artist');assert.equal(result.title,'Track');
   }
 }finally{await rm(folder,{recursive:true,force:true});}
});
import {splitCue} from '../app/src/studio/cue.ts';
test('CUE boundaries preserve PCM bytes and reject missing or overlapping markers',async()=>{
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(36+88200,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(44100,24);header.writeUInt32LE(88200,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(88200,40);
  const file=new Blob([header,Buffer.alloc(1176,12),Buffer.alloc(87024,4)]);
  const cue='TRACK 01 AUDIO\nINDEX 01 00:00:00\nTRACK 02 AUDIO\nINDEX 01 00:00:01';
  const parts=await splitCue(file,cue);
  assert.equal(parts[0].blob.size,1220);assert.equal(parts[1].blob.size,87068);
  assert.equal(new Uint8Array(await parts[1].blob.arrayBuffer())[44],4);
  await assert.rejects(splitCue(file,cue.slice(0,-1)+'0'));
  await assert.rejects(splitCue(file,'TRACK 01 AUDIO'));
  await assert.rejects(splitCue(file,'FILE x WAVE\nFILE y WAVE\n'+cue));
});
import {romanize,markTime} from '../app/src/studio/roman.ts';
test('basic local script conversion and LRC timestamps',()=>{
  assert.equal(romanize('[00:01.02]カメラ 한글 しゃ'),'[00:01.02]kamera hangeul sha');
  assert.equal(markTime(59998),'[01:00.00]');
  assert.equal(markTime(60010),'[01:00.01]');
});
test('tempo handles fractional hop intervals without counting a slower multiple',()=>{
  for(const bpm of [60,75,85,90,100,110,120,128,140,150,160,170,180]){
    const data=new Float32Array(480000);
    for(let n=0;n<data.length;n+=48000*60/bpm)data.fill(.5,n,n+960);
    assert.ok(Math.abs(features(data,-16).bpm-bpm)<=2,'tempo '+bpm);
  }
});
import {profile} from '../app/src/studio/discovery.ts';
test('listening profile weights play time and excludes missing tempo',()=>{
  const result=profile([{id:'a',seconds:90},{id:'b',seconds:30},{id:'c',seconds:120}],
    id=>id==='a'?{energy:8,mood:'Happy',bpm:130}:id==='b'?{energy:4,mood:'Calm'}:undefined);
  assert.equal(result.energy,7);assert.equal(result.coverage,50);assert.equal(result.bpm,130);
  assert.deepEqual(result.moods,[['Happy',90],['Calm',30]]);
});
import {zoomTarget} from '../desktop/src/zoom.ts';
import {profileName,profiles,migrate} from '../app/src/studio/options.ts';
test('Windows zoom handles both + gestures, numpad, minus, reset and limits',()=>{
  const input={control:true,alt:false,meta:false,type:'keyDown'};
  for(const [key,code] of [['=','Equal'],['+','Equal'],['+','NumpadAdd'],['+','BracketRight']]){
    assert.equal(zoomTarget({...input,key,code},1),1.1);
    assert.equal(zoomTarget({...input,key,code},3),3);
  }
  for(const code of ['Minus','NumpadSubtract']){
    assert.equal(zoomTarget({...input,key:'-',code},1.1),1);
    assert.equal(zoomTarget({...input,key:'-',code},.5),.5);
  }
  assert.equal(zoomTarget({...input,key:'0',code:'Digit0'},1.8),1);
  assert.equal(zoomTarget({...input,key:'0',code:'Numpad0'},.7),1);
  for(const patch of [{control:false},{alt:true},{meta:true},{isComposing:true},{type:'keyUp'}])
    assert.equal(zoomTarget({...input,key:'+',code:'Equal',...patch},1),undefined);
});
test('legacy themes resolve to one mode and invalid night schedules are repaired',()=>{
  const old={startNight:22,endNight:6,oled:true,midnight:true,atmosphere:true};
  assert.equal(migrate(old).theme,'Midnight');
  assert.equal(migrate({...old,midnight:false}).theme,'OLED black');
  assert.equal(migrate({...old,theme:'Default'}).theme,'Default');
  assert.equal(migrate({...old,theme:'Atmosphere',endNight:22}).endNight,6);
});
test('performance profile tracks manual changes and can be restored',()=>{
  for(const [name,p] of Object.entries(profiles)){
    assert.equal(profileName(p),name);
    assert.equal(profileName({...p,game:!p.game}),'Custom');
  }
});
