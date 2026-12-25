import {useEffect,useState} from 'react';
import { Monitor } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { desktop, useDesktopSettings, useSetDesktopSettings } from '@/desktop';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

/** Desktop app window and tray/menu bar behaviour. */
export default function DesktopSettingsPage() {
  const settings = useDesktopSettings();
  const set = useSetDesktopSettings();
  const [opts,update]=useState<{bindings:string[],software:boolean,small:boolean,login:boolean,keys:boolean,pin:boolean}|null>(null);
  const [problem,report]=useState('');
  function change(key?:string,on?:boolean|string[]){
    if(desktop?.platform!=='win32')return;
    void desktop.windowsOptions?.(key,on).then(next=>{
      update(next);
      report(key && key!=='bindings' && next[key as keyof typeof next]!==on?'Windows did not apply this setting.':'');
    }).catch(()=>report('Cannot apply Windows settings. Check startup permissions or shortcut conflicts.'));
  }
  useEffect(()=>{change();},[]);
  const mac = desktop?.platform === 'darwin';

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Desktop" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <Toggle
            label={mac ? 'Keep in Menu Bar When Closed' : 'Keep in System Tray When Closed'}
            detail={
              mac
                ? 'Closing the window keeps the music playing. Quit from the menu bar icon or with ⌘Q.'
                : 'Closing the window keeps the music playing. Quit from the tray icon.'
            }
            icon={<Monitor size={18} />}
            checked={settings.data?.closeToTray ?? true}
            onChange={(on) => set.mutate({ closeToTray: on })}
          />
          {opts&&<>
            <Toggle icon={<Monitor size={18}/>} label="Start with Windows" detail="Open Seyn when you sign in." checked={opts.login} onChange={on=>change('login',on)}/>
            {opts.login&&<Toggle icon={<Monitor size={18}/>} label="Start minimized" detail="Applies to sign-in launches." checked={opts.small} onChange={on=>change('small',on)}/>}
            <Toggle icon={<Monitor size={18}/>} label="Global playback shortcuts" detail={opts.bindings.join(' · ')} checked={opts.keys} onChange={on=>change('keys',on)}/>
            <details style={{padding:16}}><summary>Customize global shortcuts</summary>
              {opts.bindings.map((binding,i)=>{
                const parts=binding.split('+'),key=parts.pop()!,modifier=parts.join('+');
                const updateKey=(value:string)=>change('bindings',opts.bindings.with(i,value));
                return <div key={i} className="flex items-center justify-between gap-2 py-2">
                  <span>{['Play / Pause','Previous','Next'][i]}</span>
                  <select aria-label={'Modifiers '+i} value={modifier} onChange={e=>updateKey(e.target.value+'+'+key)}>
                    {['Ctrl+Alt','Ctrl+Shift','Alt+Shift'].map(s=><option key={s}>{s}</option>)}</select>
                  <select aria-label={'Key '+i} value={key} onChange={e=>updateKey(modifier+'+'+e.target.value)}>
                    {['Space','Left','Right','Up','Down',...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')].map(s=><option key={s}>{s}</option>)}</select>
                </div>;
              })}
              <button onClick={()=>change('bindings',['Ctrl+Alt+Space','Ctrl+Alt+Left','Ctrl+Alt+Right'])}>Restore shortcuts</button>
            </details>
            <Toggle icon={<Monitor size={18}/>} label="Software rendering"  detail="Disable hardware acceleration on next launch." checked={opts.software} onChange={on=>change('software',on)}/>
            <Toggle icon={<Monitor size={18}/>} label="Always on top"  detail="Pin this window for this session." checked={opts.pin} onChange={on=>change('pin',on)}/>
          </>}
          {problem&&<p role="alert">{problem}</p>}
        </section>
      </div>
    </div>
  );
}
