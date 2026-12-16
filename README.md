# Seyn — Android music browser

Seyn is an independent native Android app for YouTube Music, with a dark purple, music-first interface inspired by modern streaming apps. It is not Pure Tuber, Deezer or an official YouTube app.

## Features
- Native home, search, library, player, settings, light/dark theme and mini-player.
- Official YouTube Music pages, playback and catalog through Android WebView. Search and music-only navigation, favorites and optional local page history.
- Privacy shields: 25 known ad/tracker domains, third-party cookie blocking, request counter; toggle in settings. No advertising or analytics SDK in Seyn.
- Fullscreen media, manual picture-in-picture (on compatible devices), best-effort HTML media play/pause and metadata. Native site player provides queue, lyrics, playlist and audio/video features where available.
- Local data controls, TLS error cancellation, HTTPS-only top-level navigation, no download or file upload access.

## Install
Go to Actions > Build Seyn Android APK > latest successful run > Artifacts > Seyn-Android-APK. Extract the ZIP and install Seyn-v1.0.0.apk on Android 8.0+. Enable installation from the source you use only if you trust this build. The artifact is a debug-signed development APK, not a Play Store release. Debug signing keys on fresh CI runners may differ between runs; updates may require uninstalling the previous version (which clears app data).

## Build locally
Install JDK 17, Android SDK 35, build tools 35.0.0 and Gradle 8.9, or open the project with a compatible Android Studio version. Run:

    gradle :app:testDebugUnitTest :app:assembleDebug

APK: app/build/outputs/apk/debug/app-debug.apk.

## Honest limitations
Seyn does not extract direct media streams, bypass subscriptions/DRM, or bundle music. Shields filter known request domains, not every in-stream or first-party ad, and WebView interception cannot see every request or redirect. Disabling third-party cookies can affect login or playback. Google may reject embedded sign-in; external browser sessions are separate. Picture-in-picture availability and screen-off/background playback depend on WebView, the device and YouTube Music account/service restrictions. The app does not force background playback or promise no ads. No offline downloads or proprietary Pure Tuber/Deezer assets. Live playback and UI on physical Android devices require testing.
