'use strict';
const providers = [
 {id:'ytm',name:'YouTube Music',host:'music.youtube.com',url:'https://music.youtube.com/',search:'https://music.youtube.com/search?q=',mark:'▶',color:'#fa4756',desc:'Songs, albums, videos and mixes'}
];
const shortcuts=[
 {name:'Home',url:'https://music.youtube.com/',mark:'⌂',desc:'Personalized recommendations and mixes'},
 {name:'Explore',url:'https://music.youtube.com/explore',mark:'◈',desc:'New releases, charts and genres'},
 {name:'Library',url:'https://music.youtube.com/library',mark:'▤',desc:'Your saved music and playlists'},
 {name:'Liked songs',url:'https://music.youtube.com/playlist?list=LM',mark:'♥',desc:'Music you have liked'},
 {name:'History',url:'https://music.youtube.com/history',mark:'↻',desc:'Your recent listening'},
 {name:'Playlists',url:'https://music.youtube.com/library/playlists',mark:'♫',desc:'Your YouTube Music playlists'}
];
const authHosts=['accounts.google.com'];
const trackers=['google-analytics.com','analytics.google.com','googletagmanager.com','doubleclick.net','googlesyndication.com','adservice.google.com','scorecardresearch.com','quantserve.com','hotjar.com','clarity.ms','segment.io','amplitude.com','mixpanel.com'];
function matches(host,domain){return host===domain||host.endsWith('.'+domain)}
function parse(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null}catch{return null}}
function providerFor(value){const u=parse(value);if(!u)return null;return u.hostname===providers[0].host?providers[0]:null}
function allowed(value){const u=parse(value);return !!u&&(!!providerFor(value)||authHosts.includes(u.hostname))}
function blockedTracker(value){const u=parse(value);return !!u&&trackers.some(t=>matches(u.hostname,t))}
function destination(value){const input=String(value||'').trim();if(!input)return null;
 if(/^[a-z][a-z0-9+.-]*:/i.test(input))return allowed(input)?input:null;
 if(/^[^\s/]+\.[a-z]{2,}(?:[/?#]|$)/i.test(input)){const url='https://'+input;return allowed(url)?url:null;}
 return providers[0].search+encodeURIComponent(input);
}
module.exports={providers,shortcuts,providerFor,allowed,blockedTracker,destination};
