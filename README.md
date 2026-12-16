# Seyn — ReChord-based Android music player

Seyn is being initialized as a modified GPL-3.0 derivative of [ReChord](https://github.com/dabestakoh/ReChord), itself based on [BitChord](https://github.com/kushagrasinghx/BitChord). Pinned upstream: f598392eecd1138bda115b505931a0dcbfaed4bc.

The import workflow copies the complete corresponding upstream source (including its licenses and notices), applies Seyn branding and privacy defaults, and builds an ARM64 Android APK. See Actions for status. This initial bootstrap commit is not the complete application; the import job commits the resulting source to main. No third-party credentials are required for the import. The application uses upstream music sources, not an official Spotify raw-stream API. No guarantee of ad-free streaming or compatibility with every provider.
