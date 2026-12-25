// Local reading aid for Hangul syllables and kana. Kanji are left intact.
const onset='g kk n d tt r m b pp s ss _ j jj ch k t p h'.split(' ');
const vowel='a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ');
const end='_ k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(' ');
const kana:Record<string,string>={};
for(const [letters,sounds] of [
  ['あいうえお','a i u e o'],['かきくけこ','ka ki ku ke ko'],['がぎぐげご','ga gi gu ge go'],
  ['さしすせそ','sa shi su se so'],['ざじずぜぞ','za ji zu ze zo'],['たちつてと','ta chi tsu te to'],
  ['だぢづでど','da ji zu de do'],['なにぬねの','na ni nu ne no'],['はひふへほ','ha hi fu he ho'],
  ['ばびぶべぼ','ba bi bu be bo'],['ぱぴぷぺぽ','pa pi pu pe po'],['まみむめも','ma mi mu me mo'],
  ['やゆよ','ya yu yo'],['らりるれろ','ra ri ru re ro'],['わをんゔ','wa o n vu'],['ぁぃぅぇぉ','a i u e o']
] as const)Array.from(letters).forEach((c,i)=>{kana[c]=sounds.split(' ')[i]!;});
export function romanize(text:string){
  return text.normalize('NFC').replace(/[가-힣]/g,c=>{
    const n=c.charCodeAt(0)-0xac00;
    return [onset[Math.floor(n/588)],vowel[Math.floor(n/28)%21],end[n%28]].join('').replaceAll('_','');
  }).replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
  .replace(/[ぁ-ゖー]+/g,word=>{
    let out='',double=false;
    for(let i=0;i<word.length;i++){
      const c=word[i]!;
      if(c==='っ'){double=true;continue;}
      if(c==='ー'){out+=out.match(/[aeiou]$/)?.[0]??'';continue;}
      let value=kana[c]??c;
      const next=word[i+1]??'';
      if(/[ゃゅょ]/.test(next)&&value.endsWith('i')){
        const v=next==='ゃ'?'a':next==='ゅ'?'u':'o';
        value=value.slice(0,-1)+(/^(shi|chi|ji)$/.test(value)?'':'y')+v;i++;
      }
      if(double&&/^[a-z]/.test(value))out+=value[0];
      out+=value;double=false;
    }
    return out;
  });
}
export function markTime(ms:number){
  const t=Math.max(0,Math.round(ms/10));
  return '['+[Math.floor(t/6000),Math.floor(t/100)%60,t%100].map(n=>String(n).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')+']';
}
