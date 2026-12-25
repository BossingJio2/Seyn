export const frequencies = [20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
export const flat = {
  enabled:false, bands:frequencies.map(()=>0), preamp:0, auto:true, balance:0, width:100,
  bass:0, vocal:0, treble:0, compressor:false, threshold:-24, ratio:4, limiter:true,
  reduction:0,exciter:0,surround:0,center:1200, boost:0, q:1,
};
export type Tone = typeof flat;
export function validate(raw: unknown): Tone {
  if (!raw || typeof raw !== 'object') throw Error('Invalid preset');
  const t = raw as Tone;
  function check(n:number,min:number,max:number) {
    if (!Number.isFinite(n) || n<min || n>max) throw Error('Invalid control value');
    return n;
  }
  if (!Array.isArray(t.bands) || t.bands.length!==31 ||
      [t.enabled,t.auto,t.compressor,t.limiter].some(v=>typeof v!=='boolean')) throw Error('Incomplete preset');
  return { reduction:check(t.reduction??0,0,100),exciter:check(t.exciter??0,0,100),surround:check(t.surround??0,0,100),enabled:t.enabled, auto:t.auto, compressor:t.compressor, limiter:t.limiter,
    bands:t.bands.map(n=>check(n,-12,12)), preamp:check(t.preamp,-24,6),
    balance:check(t.balance,-100,100), width:check(t.width,0,180),
    bass:check(t.bass,-12,12), vocal:check(t.vocal,-12,12), treble:check(t.treble,-12,12),
    threshold:check(t.threshold,-60,0), ratio:check(t.ratio,1,20),
    center:check(t.center,30,16000), boost:check(t.boost,-12,12), q:check(t.q,0.1,12) };
}
export const headroom = (t:Tone) => t.preamp - (t.auto ? Math.max(0,...t.bands) +
  Math.max(0,t.bass,t.vocal,t.treble) + Math.max(0,t.boost) : 0);
export function panMatrix(width:number,balance:number,reduction=0) {
  // Attenuate the common (mid) component without changing the difference signal.
  const common=1-reduction/100;
  const mid=(common+width/100)/2, side=(common-width/100)/2;
  const left=Math.min(1,1-balance/100), right=Math.min(1,1+balance/100);
  return [mid*left,side*left,side*right,mid*right];
}
export function distribute<T>(pool:readonly T[], recent:string[], gap:number, artist:(t:T)=>string) {
  const pending=[...pool], history=[...recent], result:T[]=[];
  while (pending.length) {
    const blocked=gap ? history.slice(-gap) : [];
    const index=pending.findIndex(t=>!blocked.includes(artist(t)));
    const next=pending.splice(Math.max(0,index),1)[0]!;
    result.push(next);
    history.push(artist(next));
  }
  return result;
}
