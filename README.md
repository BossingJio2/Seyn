# Seyn 2.0 — Native Android music client

An independent music player inspired by modern streaming apps. No WebView, no ads added by Seyn, no analytics SDK, no account requirement. Uses public YouTube Music song search through NewPipe Extractor v0.27.1 and AndroidX Media3 for playback. Not associated with YouTube, Pure Tuber, Deezer or Freefy.

## Features
Native home/mood discovery, song search, artwork, favorites, local playlists (create, rename, delete, add/remove), listening history and private listening, a distinct queue (play next, enqueue, reorder, remove, clear upcoming), shuffle, repeat, seeking, related tracks, mini player and now-playing UI. MediaSessionService enables Android notification/lock-screen controls and background playback. Dark and light appearance.

Network traffic is restricted to HTTPS source domains with known tracking paths blocked, no cookie jar or ad/analytics SDK. No app-inserted audio or in-stream ads: playback uses an available public audio stream rather than an embedded ad-supported website. Source-side tracking cannot be ruled out; embedded sponsorship in recordings cannot be removed. Some tracks may be unavailable because of upstream changes, regional restrictions, authentication or protected content; no paywall/DRM bypass is provided. The source may impose its own terms and restrictions. No offline music downloads or synchronized cloud library.

## Build
Install JDK 17, Android SDK 35 and Gradle 8.9. Run:
```
gradle :app:testDebugUnitTest :app:assembleDebug
```
GitHub Actions builds the debug-signed APK, uploaded as Seyn-Android-APK. Download from latest successful run, extract the ZIP, install APK on Android 8+. Fresh CI debug signing keys may vary, requiring uninstall before update. Physical-device playback and background tests are necessary; compile success is not proof of streaming functionality.

## Third-party software
NewPipe Extractor (GPL-3.0-or-later): https://github.com/TeamNewPipe/NewPipeExtractor/tree/v0.27.1
Media3 (Apache-2.0): https://github.com/androidx/media
OkHttp (Apache-2.0): https://github.com/square/okhttp
Source is available in this repository. Before redistribution ensure all GPL obligations and other dependency notices are fulfilled. GPL text: https://www.gnu.org/licenses/gpl-3.0.html. No music, proprietary artwork or assets from the reference apps are included.
