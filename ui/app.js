'use strict';
const api=window.seyn,$=id=>document.getElementById(id);
let state={tabs:[],providers:[],active:0,favorites:[],shields:true,theme:'dark',blocked:0},page='home',timer;
const command=(name,arg)=>api.command(name,arg).catch(e=>notice(e.message||'Action failed.'));
function notice(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,6000)}
function button(text,fn,cls){const b=document.createElement('button');b.type='button';b.textContent=text;if(cls)b.className=cls;b.addEventListener('click',fn);return b}
function providerMark(p){const mark=document.createElement('span');mark.className='service-mark';mark.style.setProperty('--service',p.color);mark.textContent=p.mark;return mark}
function showPage(p){page=p;command('home');render()}
function open(url){page='home';command('open',url)}
function render(){document.body.classList.toggle('light',state.theme==='light');const t=state.tabs.find(x=>x.id===state.active);
 const tabs=$('tabs');tabs.replaceChildren();for(const tab of state.tabs){const node=document.createElement('div');node.className='tab'+(tab.id===state.active?' active':'');const title=button((tab.loading?'◌ ':tab.audible?'♪ ':'')+tab.title,()=>command('select',tab.id),'tabname');title.title=tab.title;node.append(title,button('×',()=>command('close',tab.id)));tabs.append(node)}
 const provider=$('provider');if(provider.options.length===0){for(const p of state.providers){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;provider.append(option)}}
 if($('services').childElementCount===0){for(const p of state.providers){const b=button('',()=>open(p.url),'side');b.append(providerMark(p),document.createTextNode(p.name));$('services').append(b);const card=button('',()=>open(p.url),'service-card');const name=document.createElement('b'),desc=document.createElement('small');name.textContent=p.name;desc.textContent=p.desc;card.append(providerMark(p),name,desc);$('cards').append(card)}}
 if(document.activeElement!==$('address'))$('address').value=t?.url||'';
 for(const id of ['back','forward','reload','favorite','external'])$(id).disabled=!t;
 $('back').disabled=!t?.back;$('forward').disabled=!t?.forward;
 $('favorite').textContent=t&&state.favorites.some(f=>f.url===t.url)?'★':'☆';
 $('shield').textContent=state.shields?'◇ Shields on':'◇ Shields off';$('setting-shield').textContent=state.shields?'On':'Off';$('theme').textContent=state.theme==='dark'?'Use light theme':'Use dark theme';
 for(const p of ['home','favorites','settings'])$(p+'-page').hidden=!!t||page!==p;
 $('error-page').hidden=!t?.error;$('error-message').textContent=t?.error||'';
 document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',!t&&b.dataset.page===page));
 const playing=state.tabs.find(x=>x.audible&&!x.muted)||state.tabs.find(x=>x.audible)||t;
 $('now-title').textContent=playing?.title||'Nothing playing';$('now-sub').textContent=playing?(playing.muted?'Muted':playing.audible?'Playing from music tab':'Music tab ready'):'Open a music service to begin';$('playpause').disabled=!playing;$('mute').disabled=!playing;$('mute').textContent=playing?.muted?'Muted':'◖))';$('playpause').onclick=()=>command('playpause',playing?.id);$('mute').onclick=()=>command('mute-tab',playing?.id);
 $('privacy-count').textContent='◇ '+state.blocked.toLocaleString()+' requests blocked';
 const list=$('favorites-list');list.replaceChildren();if(!state.favorites.length){const p=document.createElement('p');p.textContent='No favorites saved yet.';list.append(p)}for(const f of state.favorites){const row=document.createElement('div');row.className='favorite-row';row.append(button(f.title,()=>open(f.url),'favorite-link'),button('Remove',()=>command('remove-favorite',f.url)));list.append(row)}
}
api.onState(s=>{state=s;render()});api.onNotice(notice);api.onFocusAddress(()=>$('address').focus());
$('new-tab').onclick=()=>showPage('home');$('home').onclick=()=>showPage('home');for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>showPage(b.dataset.page);
for(const id of ['back','forward','reload','favorite','external','shield','theme'])$(id).onclick=()=>command(id);
$('setting-shield').onclick=()=>command('shield');$('retry').onclick=()=>command('reload');$('error-external').onclick=()=>command('external');
$('clear').onclick=()=>{if(window.confirm('Clear site data and sign out of your music services?'))command('clear-data')};
$('address-form').onsubmit=e=>{e.preventDefault();const value=$('address').value;document.activeElement.blur();command('navigate',{value,provider:$('provider').value})};
$('search-form').onsubmit=e=>{e.preventDefault();const value=$('search').value.trim();if(value)command('navigate',{value,provider:$('provider').value})};
window.addEventListener('keydown',e=>{if(!e.ctrlKey)return;const k=e.key.toLowerCase();if(['l','t','w'].includes(k)){e.preventDefault();if(k==='l')$('address').focus();if(k==='t')showPage('home');if(k==='w'&&state.active)command('close',state.active)}});
command('state');
