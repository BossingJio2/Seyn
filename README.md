# Seyn

A music-first desktop browser with a Brave-inspired workflow and an original interface. Seyn is an independent Electron/Chromium application, not affiliated with Brave or any streaming service.

## Features
- Native isolated music tabs for YouTube Music, Spotify, SoundCloud, Apple Music, Bandcamp, Deezer and Radio Garden.
- Provider-specific search, music-only HTTPS navigation, back/forward/reload, favorites, dark/light UI, persistent service sessions.
- Toggleable privacy shields blocking a small, built-in list of known tracking/advertising domains; blocked request counter.
- Background tabs remain loaded when switching; per-tab mute and best-effort HTML media play/pause. Provider playback controls remain available.
- No app telemetry. Site permissions and downloads are denied by default. Clear site data from settings.

## Run on Windows
Install Node.js 24 LTS (or a version supported by the dependencies), then run in the repository folder:

    npm install
    npm run check
    npm start

Build unsigned Windows installer and portable executable:

    npm run dist

The output is in dist/. Windows may display a SmartScreen warning for unsigned executables. This is a desktop project, not a GitHub Pages website.

## Limitations
Seyn opens the actual music sites rather than extracting their streams or bypassing DRM, authentication, paywalls, or subscriptions. Electron does not ship the Widevine CDM by default; protected playback and sign-in can fail, particularly Spotify/Apple Music or Google authentication. The external-browser control is provided for unsupported pages. The shields are a domain-based filter, not Brave's full ad-blocking engine, and cannot guarantee ad-free playback. Background audio is subject to service and OS restrictions; closing a tab or application stops its audio. The app UI has not been validated on Windows at initial commit. No mobile build is provided.

## License
No third-party music content is bundled. Music services retain their own terms and rights.
