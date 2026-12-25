export const themes=['Default','OLED black','Atmosphere','Midnight'] as const;
export type Theme=typeof themes[number];
export const profiles={
  Economy:{game:true,fps:10,fft:2048,buffer:1024},
  Balanced:{game:false,fps:30,fft:4096,buffer:512},
  Performance:{game:false,fps:60,fft:8192,buffer:256}
};
type Style={game:boolean,fps:number,fft:number,buffer:number};
export function profileName(p:Style){
  return Object.entries(profiles).find(([,v])=>v.game===p.game&&v.fps===p.fps&&v.fft===p.fft&&v.buffer===p.buffer)?.[0]??'Custom';
}
export function migrate(p:{theme?:unknown,oled?:boolean,midnight?:boolean,atmosphere?:boolean,startNight:number,endNight:number}){
  const theme=themes.find(t=>t===p.theme)??(p.midnight?'Midnight':p.oled?'OLED black':p.atmosphere?'Atmosphere':'Default');
  const hour=(n:number,fallback:number)=>Number.isInteger(n)&&n>=0&&n<24?n:fallback;
  const startNight=hour(p.startNight,22),end=hour(p.endNight,6);
  return {theme,startNight,endNight:end===startNight?(startNight+8)%24:end};
}
