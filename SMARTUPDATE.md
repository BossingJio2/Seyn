# Seyn SmartUpdate

Seyn checks the public repository's GitHub Releases directly. Windows and Android use independent version sequences, avoiding false updates from the other platform. This retains the existing application identity, settings and library storage. The old test-signed Android build cannot be guaranteed an in-place migration.

## Initial versions

- Windows 1.0.1 (release tag `v1.0.1`): exact asset `Seyn-1.0.1-win-x64.exe`. The original Windows updater can discover this release because it is designated the repository's latest release and its installer has the expected filename pattern.
- Android 1.21.7, version code 83 (release tag `android-v1.21.7`): exact asset `Seyn-Android-1.21.7_arm64-v8a.apk`. Android's installer will require confirmation and, when prompted, permission to install unknown apps from Seyn. No uninstallation is part of normal updates.

In **Settings → Software Update**, check for a newer build. Desktop also checks shortly after launch and every six hours. Android checks on launch; the existing update notification and top-bar icon open the download/install dialog. Download progress and release notes appear in the existing installer dialogs. No background forced installation or automatic download is enabled.

The clients accept only their own stable release tags, supported installer assets from this repository, and complete size/SHA-256 metadata supplied by GitHub. Android verifies package identity, higher version code and matching installed certificates. Windows verifies the downloaded file again before launching the installer. Windows installers remain unsigned; deploying Authenticode signing in CI is recommended before distributing broadly. Checksums protect transfer integrity, not against repository compromise.

## One-time Android production signing setup (required before publishing)

Do **not** paste private keys or passwords into chat, commit them, or share them with users. If you possess the signing keystore used for the currently installed APK, reuse it. Earlier CI generated a fresh temporary test key on each run; if the original key was not retained, Android will not accept a new signing certificate in place. Export/back up your playlists and settings using the app's available backup features, verify your backup, then migrate once to the production-signed APK. Future updates use the same key. A backup cannot guarantee preservation of every local item.

Generate a new permanent keystore only if the original is unavailable. From a private folder with a JDK installed, run:

```powershell
keytool -genkeypair -keystore seyn-release.jks -storetype PKCS12 -alias seyn -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Seyn Release"
```

Choose a strong unique password; keep a secure offline backup of both the keystore and password. Prefer a printable ASCII password for compatibility with Java properties. To set encrypted repository Actions secrets through the GitHub CLI, authenticate locally with `gh auth login`, then:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path .\seyn-release.jks))) | gh secret set SEYN_ANDROID_KEYSTORE_B64 --repo BossingJio2/Seyn
gh secret set SEYN_ANDROID_STORE_PASSWORD --repo BossingJio2/Seyn
gh secret set SEYN_ANDROID_KEY_ALIAS --repo BossingJio2/Seyn
gh secret set SEYN_ANDROID_KEY_PASSWORD --repo BossingJio2/Seyn
```

Enter the actual store password, alias (e.g. `seyn`) and key password (for PKCS12, typically the same as store password) when prompted. Alternatively use the repository's Settings → Secrets and variables → Actions. Keep the keystore locally; base64 is not encryption. Re-run the Android workflow after configuring all four secrets. Unsigned/test-signed builds remain CI artifacts and never enter the OTA feed.

## Publishing future updates

1. Windows: increment `pc/desktop/package.json` version, commit Windows changes, and push to main. The Windows workflow tests, packages, and publishes the new stable version. Keep the NSIS application ID unchanged.
2. Android: increase both `bitchordVersionName` and `bitchordVersionCode` in root `build.gradle.kts`, commit Android changes, and push to main. The Android workflow verifies its installed package and signs using the configured permanent keystore, then publishes independently of Windows. Never change the package ID or signing key. The CI publisher records the certificate SHA-256 and version code in each release and refuses key changes and version-code downgrades.
3. If a release tag exists, CI skips publishing instead of overwriting its installer. Always increment versions for a new release. The desktop feed is latest; Android releases are published with `--latest=false` for legacy desktop compatibility. Both new clients enumerate stable releases.
4. Test a second signed release over the first on a real Android device, and test an installed Windows upgrade with saved data, before broad distribution.

The stable update system has no beta channel, automatic background download preference, Wi-Fi-only preference or binary-delta update support yet. No paid hosting is needed for public GitHub Releases within GitHub limits.
