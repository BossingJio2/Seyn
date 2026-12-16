from pathlib import Path
import json
import re

root = Path("pc")
def read(path):
    return (root/path).read_text(encoding="utf-8")
def write(path, content):
    (root/path).write_text(content, encoding="utf-8")
def replace(path, old, new):
    s=read(path)
    if old not in s: raise RuntimeError(f"Missing expected text in {path}: {old}")
    write(path,s.replace(old,new))

# Do not rename protocol identifiers, namespaces, or bridge APIs.
pkg=json.loads(read("desktop/package.json"))
pkg.update(description="Seyn for Windows",homepage="https://github.com/BossingJio2/Seyn",version="1.0.0")
# Keep original author metadata; Jio's visible credit belongs only in Settings.
write("desktop/package.json",json.dumps(pkg,indent=2)+"\n")
replace("desktop/electron-builder.yml","appId: in.bitchord.desktop","appId: com.seyn.desktop")
replace("desktop/electron-builder.yml","productName: BitChord","productName: Seyn")
replace("desktop/electron-builder.yml","asar: true","extraResources:\n  - from: ../LICENSE\n    to: LICENSE.txt\n  - from: ../SEYN-NOTICE.md\n    to: SEYN-NOTICE.md\nasar: true")
# The upstream installer removes an older BitChord MSI. Seyn must not touch it.
(root/"desktop/build/installer.nsh").unlink(missing_ok=True)
replace("desktop/src/appPaths.ts","DEV ? 'BitChord-Dev' : 'BitChord'","DEV ? 'Seyn-Dev' : 'Seyn'")
replace("desktop/src/updateRelease.ts","export const UPDATE_REPO = 'TeamBitChord/BitChord-PC';","export const UPDATE_REPO = 'BossingJio2/Seyn';")
replace("desktop/src/main.ts","title: 'BitChord',","title: 'Seyn',")
replace("app/src/config.ts","https://github.com/kushagrasinghx/BitChord/releases/latest","https://github.com/BossingJio2/Seyn/actions")
replace("app/index.html","<title>BitChord</title>","<title>Seyn</title>")
# Remove anonymous live-count pings rather than redirecting them.
write("app/src/playback/livePresence.ts","/** Seyn: no anonymous active-device presence pings. */\nexport function startLivePresence(): () => void { return () => {}; }\n")
for p in ["app/src/shell/Sidebar.tsx","app/src/shell/MobileTopBar.tsx","desktop/src/tray.ts","desktop/src/tray.html"]:
    s=read(p)
    s=re.sub(r"\bBitChord\b", "Seyn", s)
    write(p,s)
# Original frequency-mark logo, consistent with the Android app.
mark='M14,18 Q14,14 18,14 H29 Q33,14 33,18 V47 Q33,51 29,51 H18 Q14,51 14,47 Z M40,6 Q40,2 44,2 H55 Q59,2 59,6 V59 Q59,63 55,63 H44 Q40,63 40,59 Z M66,24 Q66,20 70,20 H81 Q85,20 85,24 V41 Q85,45 81,45 H70 Q66,45 66,41 Z'
write("app/src/assets/logo-mark.svg",f'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g transform="translate(0 17)" fill="currentColor"><path d="{mark}"/></g></svg>\n')
write("app/public/favicon.svg",f'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#21162F"/><g transform="translate(0 17)" fill="#D4B3FF"><path d="{mark}"/></g></svg>\n')
replace("app/src/components/icons/LogoMark.tsx","height: (size * 484) / 730","height: size")
# Preserve existing responsive styles, motion, and artwork-adaptive features.
p="app/src/styles/tokens.css"
s=read(p)
s=s.replace("--keyColor: #d60017","--keyColor: #7542c0").replace("--keyColor-rgb: 214, 0, 23","--keyColor-rgb: 117, 66, 192").replace("--keyColorBG: #d60017","--keyColorBG: #7542c0").replace("--selectionColor: #d60017","--selectionColor: #7542c0").replace("--keyColor-rollover: #a20000","--keyColor-rollover: #60329f").replace("--keyColor-pressed: #bb0000","--keyColor-pressed: #512886")
s=s.replace("--pageBG: #1f1f1f","--pageBG: #151019").replace("--pageBG-rgb: 31, 31, 31","--pageBG-rgb: 21, 16, 25").replace("--keyColor: #fa586a","--keyColor: #d4b3ff").replace("--keyColor-rgb: 250, 88, 106","--keyColor-rgb: 212, 179, 255").replace("--keyColor-rollover: #ff5f7a","--keyColor-rollover: #e5cfff").replace("--keyColor-pressed: #ff4661","--keyColor-pressed: #b28be8").replace("--keyColorBG: #fa233b","--keyColorBG: #7542c0").replace("--selectionColor: #c11b2e","--selectionColor: #7542c0")
write(p,s)
# Same twelve friendly messages as the phone, without names.
notes=[
["GOOD VIBES","Find your frequency.","A little louder. A little freer. Enjoy the music."],
["A LITTLE REMINDER","One day at a time.","You don't have to finish everything today. Small steps count."],
["TAKE FIVE","Rest is productive, too.","Take a break, grab a snack, and play something you like."],
["TODAY'S MOOD","Good songs, good energy.","A little music can make an ordinary day feel better."],
["KEEP GOING","Progress over perfection.","Every small win is still a win."],
["SLOW MORNINGS","At your own pace.","No rush. Some days are made for slow songs."],
["LITTLE JOYS","Make time for fun.","Even a busy day deserves a favorite song."],
["AFTER HOURS","Time to unwind.","Turn down the stress and turn up the playlist."],
["GOOD COMPANY","Music for every mood.","Happy, tired, focused, or just bored — there's a song for that."],
["YOUR SOUNDTRACK","Today, your way.","Pick a song that matches your energy, or changes it."],
["PLOT TWIST","You deserve a break.","Yes, even if your to-do list disagrees."],
["STAY CURIOUS","Discover something new.","Your next favorite song might be one tap away."]]
write("app/src/components/SeynDiscovery.tsx", """import { useEffect, useState } from 'react';
const notes = """+json.dumps(notes,ensure_ascii=False)+""";
export function SeynDiscovery() {
  const [i,setI] = useState(0);
  const [paused,setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setI((v) => (v + 1) % notes.length), 12000);
    return () => window.clearTimeout(timer);
  }, [i,paused]);
  const note = notes[i]!;
  return <section aria-label="Seyn discovery" className="seyn-discovery">
    <div key={i} className="seyn-note">
      <div className="seyn-kicker">SEYN / {note[0]}</div>
      <h2>{note[1]}</h2>
      <p>{note[2]}</p>
    </div>
    <div className="seyn-note-actions">
      <span>{i+1} / {notes.length}</span>
      <button onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
      <button onClick={() => setI((i+1)%notes.length)}>Next note →</button>
    </div>
  </section>;
}
""")
p="app/src/pages/HomePage.tsx"
s=read(p)
s="import { SeynDiscovery } from '@/components/SeynDiscovery';\n"+s
s=s.replace('<PageHeader title="Home" />','<PageHeader title="Home" />\n        <SeynDiscovery />')
write(p,s)
p="app/src/styles/global.css"
s=read(p)
write(p,s+"""
/* Seyn desktop identity and discovery */
.seyn-discovery { margin: 12px var(--body-gutter) 24px; padding: 26px; border-radius: 24px; background: linear-gradient(120deg,#34204e,#6336a0 65%,#814671); color: #fff; }
.seyn-kicker { letter-spacing: .14em; font-size: 11px; font-weight: 700; color: #ebd8ff; }
.seyn-note { min-height: 118px; animation: seyn-fade .35s ease-out; }
.seyn-note h2 { margin: 12px 0 8px; font-size: clamp(24px,3vw,38px); line-height: 1.12; letter-spacing: -.04em; font-weight: 750; }
.seyn-note p { color: #efe1ff; font-size: 14px; line-height: 1.5; }
.seyn-note-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; color: #ebd8ff; font-size: 12px; }
.seyn-note-actions span { margin-right: auto; }
.seyn-note-actions button { padding: 8px 14px; border-radius: 999px; border: 1px solid #c8a4f2; color: white; cursor: pointer; }
.seyn-note-actions button:hover { background: #ffffff22; }
.seyn-note-actions button:focus-visible { outline: 2px solid white; }
.seyn-settings-brand { margin-bottom: 20px; border-radius: 20px; background: linear-gradient(120deg,#35224f,#69418d); color: white; padding: 22px; }
.seyn-settings-brand strong { font-size: 30px; letter-spacing: -.04em; }
.seyn-settings-brand p { color: #e7d4ff; margin-top: 6px; }
@keyframes seyn-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .seyn-note { animation: none; } }
""")
p="app/src/pages/SettingsPage.tsx"
s=read(p)
# Keep licenses accessible while avoiding upstream branding in the main identity.
s=re.sub(r"const DEVELOPER_HREF = [\s\S]*?\] as const;", """const COLOPHON_LINKS = [
  { label: 'GitHub', href: 'https://github.com/BossingJio2/Seyn' },
  { label: 'Open-source notices', href: 'https://github.com/BossingJio2/Seyn/blob/main/pc/SEYN-NOTICE.md' },
  { label: 'GPL-3.0', href: 'https://github.com/BossingJio2/Seyn/blob/main/pc/LICENSE' },
] as const;""",s,count=1)
s=s.replace('<div className={settingsUi.body}>','<div className={settingsUi.body}>\n        {!q && <section className="seyn-settings-brand"><strong>seyn.</strong><p>Find your frequency.</p><p>Rebuilt by Jio</p><p>Windows edition · 1.0.0</p></section>}',1)
s=s.replace('<span>BitChord Desktop</span>','<span>Seyn Desktop</span>').replace('<p>~YouTube Music &amp; Listen Together Backend</p>','<p>Independent music player · GPL-3.0</p>')
write(p,s)
write("SEYN-NOTICE.md","""# Seyn PC — Open-source notices

Seyn PC is a modified GPL-3.0 derivative of [TeamBitChord/BitChord-PC](https://github.com/TeamBitChord/BitChord-PC), pinned at 4fa90c32383839963c84ea8b2722350d0571f32e. Original copyright © Kushagra Singh and upstream contributors. All original third-party notices and source headers are retained.

Changes (2026-12-17): Seyn brand, icon and installer identity, discovery notes, Settings identity, independent data directory and update repository, removal of active-device presence pings and upstream MSI-uninstall hook. The underlying audio, account, and playback implementation remains upstream. Original documentation and source are in this directory.

Corresponding Source: https://github.com/BossingJio2/Seyn/tree/main/pc. See LICENSE for GPL-3.0. No warranty. Not affiliated with any streaming service.
""")
print("Seyn Windows branding applied")
