import test from 'node:test';
import assert from 'node:assert/strict';
import {flat,validate,headroom,panMatrix,distribute,fader} from '../app/src/studio/model.ts';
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
test('equal power fader and endpoint isolation',()=>{
  for(let i=-100;i<=100;i++){const [a,b]=fader(i/100);assert.ok(Math.abs(a*a+b*b-1)<1e-9);}
  assert.equal(fader(-1)[1],0);assert.ok(fader(1)[0]<1e-9);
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
import {analyze} from '../app/src/studio/analysis.ts';
test('onset tempo and silent fallback',()=>{
 const data=new Float32Array(2000*10);
 assert.equal(analyze(data,2000).bpm,0);
 for(let i=0;i<data.length;i+=1000)data[i]=1;
 const result=analyze(data,2000);
 assert.equal(result.bpm,120);assert.equal(result.wave.length,300);
});
