'use strict';
const providers = [
 {id:'ytm',name:'YouTube Music',host:'music.youtube.com',url:'https://music.youtube.com/',search:'https://music.youtube.com/search?q=',mark:'▶',color:'#fa4756',desc:'Songs, albums, videos and mixes'},
 {id:'spotify',name:'Spotify',host:'open.spotify.com',url:'https://open.spotify.com/',search:'https://open.spotify.com/search/',mark:'≋',color:'#1ed760',desc:'Your library, playlists and podcasts'},
 {id:'soundcloud',name:'SoundCloud',host:'soundcloud.com',url:'https://soundcloud.com/',search:'https://soundcloud.com/search/sounds?q=',mark:'☁',color:'#ff773b',desc:'Independent artists and discoveries'},
 {id:'apple',name:'Apple Music',host:'music.apple.com',url:'https://music.apple.com/',search:'https://music.apple.com/us/search?term=',mark:'♫',color:'#fb5275',desc:'Albums, stations and curated music'},
 {id:'bandcamp',name:'Bandcamp',host:'bandcamp.com',url:'https://bandcamp.com/',search:'https://bandcamp.com/search?q=',mark:'◢',color:'#68c4d7',desc:'Explore and support independent artists'},
 {id:'deezer',name:'Deezer',host:'deezer.com',url:'https://www.deezer.com/',search:'https://www.deezer.com/search/',mark:'♥',color:'#aa78ff',desc:'Discover music and personal mixes'},
 {id:'radio',name:'Radio Garden',host:'radio.garden',url:'https://radio.garden/',search:null,mark:'◎',color:'#62d8af',desc:'Explore live radio around the world'}
];
const authHosts=['accounts.google.com','accounts.spotify.com','appleid.apple.com','account.apple.com','idmsa.apple.com','secure.soundcloud.com','connect.soundcloud.com','account.soundcloud.com'];
const trackers=['google-analytics.com','analytics.google.com','googletagmanager.com','doubleclick.net','googlesyndication.com','adservice.google.com','scorecardresearch.com','quantserve.com','hotjar.com','clarity.ms','segment.io','amplitude.com','mixpanel.com'];
function matches(host,domain){return host===domain||host.endsWith('.'+domain)}
function parse(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null}catch{return null}}
function providerFor(value){const u=parse(value);if(!u)return null;return providers.find(p=>p.id==='bandcamp'||p.id==='soundcloud'||p.id==='deezer'?matches(u.hostname,p.host):u.hostname===p.host)||null}
function allowed(value){const u=parse(value);return !!u&&(!!providerFor(value)||authHosts.includes(u.hostname))}
function blockedTracker(value){const u=parse(value);return !!u&&trackers.some(t=>matches(u.hostname,t))}
function destination(value,providerId='ytm'){const input=String(value||'').trim();if(!input)return null;
 if(/^[a-z][a-z0-9+.-]*:/i.test(input))return allowed(input)?input:null;
 if(/^[^\s/]+\.[a-z]{2,}(?:[/?#]|$)/i.test(input)){const url='https://'+input;return allowed(url)?url:null;}
 const p=providers.find(p=>p.id===providerId)||providers[0];return p.search?p.search+encodeURIComponent(input):p.url;
}
module.exports={providers,providerFor,allowed,blockedTracker,destination};
