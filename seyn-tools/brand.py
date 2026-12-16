from pathlib import Path
import re
root=Path(".")
def edit(path, changes, required=True):
    p=Path(path)
    if not p.is_file():
        if required: raise RuntimeError("Missing "+path)
        return
    s=p.read_text(encoding="utf-8")
    for old,new in changes:
        if old not in s and required: raise RuntimeError("Expected text not found in "+path+": "+old)
        s=s.replace(old,new)
    p.write_text(s,encoding="utf-8")
# Keep source namespaces and JNI symbols intact. Change install identity only,
# including exact package IDs used by phone/watch integration.
for p in root.rglob("*"):
    if not p.is_file() or any(x in p.parts for x in (".git",".github","seyn-tools")): continue
    if p.suffix not in (".kt",".kts",".java",".xml",".pro"): continue
    s=p.read_text(encoding="utf-8")
    n=s.replace("com.music.rechord","com.seyn.music").replace("com.rechord.preview","com.seyn.preview")
    if p.name=="strings.xml":
        # Only visible resource values; preserve identifiers and URLs.
        n=re.sub(r'>([^<]*?)<',lambda m:">"+re.sub(r'\bReChord\b',"Seyn",m[1])+"<",n)
    if n!=s:p.write_text(n,encoding="utf-8")
edit("app/build.gradle.kts",[
    ('resValue("string", "app_name", "ReChord Preview")','resValue("string", "app_name", "Seyn Preview")'),
    ('?: "https://bitchord-listen-together.onrender.com"','?: ""'),
    ('val statsApiUrl = (','val configuredStatsApiUrl = ('),
    ('buildConfigField("String", "STATS_API_URL",','val statsApiUrl = "" // Seyn: disable anonymous active-device telemetry.\n        buildConfigField("String", "STATS_API_URL",'),
    ('\\\"ReChord-\\\"','\\\"Seyn-\\\"')
])
edit("wearos/build.gradle.kts",[
    ('resValue("string", "app_name", "ReChord Preview")','resValue("string", "app_name", "Seyn Preview")'),
    ('resValue("string", "app_name", "ReChord")','resValue("string", "app_name", "Seyn")')
])
edit("settings.gradle.kts",[('rootProject.name = "BitChord"','rootProject.name = "Seyn"')])
edit("app/src/main/java/com/music/bitchord/data/AppUpdateChecker.kt",[("https://api.github.com/repos/dabestakoh/ReChord/releases/latest","https://api.github.com/repos/BossingJio2/Seyn/releases/latest")])
edit("app/src/main/java/com/music/bitchord/ui/theme/Theme.kt",[
    ('primary = Color.White,','primary = Color(0xFFD4B3FF),'),
    ('primaryContainer = Color(0xFF2C2C2E),','primaryContainer = Color(0xFF36244C),'),
    ('surface = Color(0xFF0D0D0F),','surface = Color(0xFF151019),'),
    ('surfaceVariant = Color(0xFF1C1C1E),','surfaceVariant = Color(0xFF281D35),'),
    ('surfaceContainer = Color(0xFF141416),','surfaceContainer = Color(0xFF21182D),'),
    ('primary = Color.Black,','primary = Color(0xFF7542C0),')
])
# Original Seyn adaptive launcher art (not an upstream trademark).
vector='<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#FFD4B3FF" android:pathData="M28,53h8v9h-8z M39,43h8v25h-8z M50,32h8v44h-8z M61,43h8v25h-8z M72,53h8v9h-8z"/></vector>\n'
back='<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#FF21162F" android:pathData="M0,0h108v108h-108z"/></vector>\n'
for module in ("app","wearos"):
    d=Path(module)/"src/main/res/drawable"
    for name,content in (("ic_launcher_foreground.xml",vector),("ic_launcher_monochrome.xml",vector.replace("#FFD4B3FF","#FFFFFFFF")),("ic_launcher_background.xml",back)):
        (d/name).write_text(content,encoding="utf-8")
# Keep GPL license and third-party notices intact; mark the derivative.
p=Path("NOTICE")
p.write_text(p.read_text(encoding="utf-8")+"\nSeyn modifications (2026-12-17): app branding, package IDs, theme, update endpoint, disabled active-device telemetry and optional party server default, and independent build workflow. Based on ReChord commit f598392eecd1138bda115b505931a0dcbfaed4bc. Distributed under GPL-3.0; all original credits preserved.\n",encoding="utf-8")
p=Path("README.md")
original=p.read_text(encoding="utf-8")
p.write_text("# Seyn — ReChord-based music player\n\nSeyn is a modified GPL-3.0 derivative of [ReChord](https://github.com/dabestakoh/ReChord) by @dabestakoh, based on [BitChord](https://github.com/kushagrasinghx/BitChord). Pinned upstream commit: f598392eecd1138bda115b505931a0dcbfaed4bc. Original copyright, credits and notices follow below. See LICENSE and NOTICE. Seyn is independent and not affiliated with any music service.\n\n## Seyn build\n\nAndroid 8+, ARM64. GitHub Actions builds a debug-key-signed production variant for testing; APK artifact: Seyn-Android. Build with JDK 17, Android SDK 37, NDK 27 and CMake 3.22.1: generate a local debug keystore at ci-debug.keystore, then run ./gradlew :app:assembleProdRelease -PbitchordArm64Only=true -Pbitchord.bundleWear=false. CI keys are ephemeral, so uninstalling older test builds may be necessary. Device playback and third-party services require verification. No guarantee that all source-side tracking or advertisements are absent. Original upstream documentation below may refer to upstream packages, releases and signing.\n\n---\n\n"+original,encoding="utf-8")
print("Seyn branding applied")
