# Seyn v0.2.0

A dedicated YouTube Music desktop browser with a Brave-inspired workflow and original interface. Seyn is an independent Electron/Chromium application, not affiliated with Brave, Google or YouTube.

## Features
- Starts directly in the official YouTube Music web experience.
- Native Chromium tabs, search for songs/artists/albums, Home, Explore, Library, Liked songs, History and Playlists shortcuts.
- Only music.youtube.com and accounts.google.com are allowed as top-level pages. Streaming assets may load from other hosts as required.
- Back/forward/reload, local favorites, dark/light interface, persistent Google session where supported.
- Toggleable privacy shields using a small built-in domain list; blocked-request counter.
- Background tabs remain loaded when switching, per-tab mute and best-effort media play/pause. Native YouTube Music playback controls remain available.
- No app telemetry. Site permissions and downloads are denied by default. Clear site data from settings.

## Run on Windows
Install Node.js 24 LTS, then run in the repository folder:

    npm install
    npm run check
    npm start

Build an unsigned Windows installer and portable executable:

    npm run dist

Output is in dist/. GitHub Actions also builds both executables and uploads the Seyn-Windows artifact. Windows may display a SmartScreen warning for unsigned executables. This is a desktop project, not a GitHub Pages website.

## Limitations
Seyn opens the real YouTube Music site rather than extracting streams or bypassing DRM, authentication, paywalls or subscriptions. Google may reject embedded browser sign-in; protected playback may fail. Use the external-browser control when necessary. Privacy shields are a domain-based filter, not Brave's full ad-blocking engine, and do not guarantee ad-free playback. Features such as lyrics, queues, audio/video mode and offline playback depend on the official service, your region and account plan. Background audio depends on the service and OS; closing the app or music tab stops playback. No mobile build is provided.

No third-party music content is bundled.
