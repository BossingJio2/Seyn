# Seyn 3.0 — Spotify companion for Android

Original, Deezer-inspired music interface with a purple editorial design, mood discovery, catalog search, album artwork, a mini-player, now playing, synced saved tracks and playlists, live queue, Spotify Connect devices, dark/light mode. No WebView, app ads or analytics SDKs.

## Connect your account
1. Create an app at https://developer.spotify.com/dashboard (Personal Web API access). Check current access requirements; Premium and approved test users may be required.
2. Add the exact redirect URI `com.seyn.music://callback` and select Web API when configuring the app.
3. Install the APK, open Settings, paste your Client ID (not the Client Secret), tap Connect with Spotify and approve the requested scopes in your browser.
4. Install/open Spotify and start playback on a device. In Seyn, open Devices and select an available Spotify Connect device, then search and play music.

Seyn uses Authorization Code with PKCE, random state, short-lived pending authorization and in-memory access/refresh tokens. It requires no client secret or backend. Reconnect when the app process restarts. No credentials are committed. The app does not store Spotify passwords. Local disconnect clears the app session; you can revoke authorization in Spotify account settings.

## Playback limitations
Spotify Web API is a remote control API, not a raw audio streaming API. Audio plays on the official Spotify client or selected Spotify Connect device, not inside Seyn's own decoding engine. Playback commands require Spotify Premium, an active supported device, and API permissions. Background playback and lock-screen controls are provided by the actual Spotify playback device. Seyn does not suppress Spotify ads, bypass DRM or subscriptions, or provide offline downloads. Personal tier endpoint restrictions, rate limits and account allowlisting can affect features. The app displays up to 20 items per catalog/library view; search supports two pages. Albums can show tracks; playlists and artists can open their Spotify context. Queue display/add is supported, not arbitrary server queue reordering. Branding and developer policy review is required before redistribution.

## Build
JDK 17, Android SDK 35, Gradle 8.9:
```
gradle :app:testDebugUnitTest :app:assembleDebug
```
The GitHub Actions workflow builds a debug-signed APK. Download the Seyn-Android-APK artifact from a successful run, unzip and install Seyn-v3.0.0.apk on Android 8+. Debug signing keys may differ across CI runs, so uninstalling an older APK may be necessary. OAuth and playback require real credentials and device testing.

## Official references
https://developer.spotify.com/personal/documentation/web-api
https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow
https://developer.spotify.com/personal/documentation/web-api/reference/start-a-users-playback
https://developer.spotify.com/documentation/design
