// Exercise the production renderer on an isolated Windows CI account.
// This file stays outside the packaged app and is never run on user startup.
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fail=e=>{console.error('Studio smoke failed',String(e));app.exit(1);};
setTimeout(()=>fail('Timed out waiting for the main window'),60000);
app.on('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,detail)=>{if(detail?.level==='error')console.error(String(detail.message).slice(0,250));});
  wc.once('did-finish-load',()=>{
    if(!wc.getURL().startsWith('app://bitchord/'))return;
    exercise(win).then(()=>app.exit(0),fail);
  });
});
async function exercise(win){
  const wc=win.webContents;
  const run=src=>wc.executeJavaScript(src,true);
  async function waitFor(expression){
    for(let i=0;i<65;i++){
      if(await run(expression))return;
      await sleep(160);
    }
    throw Error('Missing '+expression+' on '+await run('location.pathname+" "+document.body.innerText.slice(0,160)'));
  }
  const link='[...document.links].filter(a=>a.textContent.trim()==="Seyn Studio")';
  await waitFor(link+'.length');
  assert.equal(await run(link+'.length'),1);
  await run(link+'[0].click()');
  await waitFor('document.querySelector(".ss-tabs")!==null');
  await run('[...document.querySelectorAll(".ss-tabs button")].find(b=>b.textContent==="Personalize").click()');
  await waitFor('document.querySelectorAll(".ss-theme").length===4');
  console.log('Studio smoke passed navigation');
  for(const [index,token] of [[1,'oled'],[2,'ambient'],[3,''],[0,'']]){
    await run('document.querySelectorAll(".ss-theme input")['+index+'].click()');
    await sleep(150);
    assert.equal(await run('document.querySelectorAll(".ss-theme input:checked").length'),1);
    const flags=await run('document.documentElement.dataset.seyn.split(" ").filter(v=>["oled","ambient","night"].includes(v))');
    assert.ok(flags.length<=1&&(!token||flags.includes(token)),String(flags));
  }
  assert.equal(await run('getComputedStyle(document.querySelector(".ss-choices")).display'),'grid');
  for(const [key,code,factor] of [['+','Equal',1.1],['-','Minus',1],['=','Equal',1.1],['0','Digit0',1]]){
    let stopped=false;
    wc.emit('before-input-event',{preventDefault(){stopped=true;}},{control:true,key,code,type:'keyDown'});
    await sleep(120);
    assert.ok(stopped&&Math.abs(wc.getZoomFactor()-factor)<.001,'zoom '+key);
  }
  console.log('Studio smoke passed theme switching, card styles and zoom');
  win.setSize(780,620);
  await sleep(300);
  assert.ok(await run('[...document.querySelectorAll(".ss-panel")].every(n=>n.scrollWidth<=n.clientWidth+2)'),'Narrow settings panel overflow');
  const button='[...document.querySelectorAll(".ss-panel button")]';
  for(const title of ['Mini player','Transparent lyrics','Karaoke screen']){
    await run(button+'.find(b=>b.textContent.includes('+JSON.stringify(title)+')).click()');
    await waitFor('document.querySelector(".ss-status")?.dataset.live==="true"');
    assert.ok(BrowserWindow.getAllWindows().some(w=>w!==win&&w.isVisible()),title);
    assert.equal(await run(button+'.some(b=>b.textContent==="Unlock overlay")'),title==='Transparent lyrics');
    await run(button+'.find(b=>b.textContent==="Close display").click()');
    await waitFor('document.querySelector(".ss-status")?.dataset.live==="false"');
  }
  console.log('Studio smoke passed narrow layout and three desktop windows');
}
require('../desktop/out/main.cjs');
