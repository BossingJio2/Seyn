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
