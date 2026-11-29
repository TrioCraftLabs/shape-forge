# Shape Forge — Local Windows Android APK & AAB Build Guide

Shape Forge uses a local **Capacitor 8.6.2** + **Gradle 8.14.3** build pipeline on Windows to package the offline HTML5 game (`www/`), original audio/logo assets, adaptive launcher icons, splash screen, native Android back-button handling, and AdMob integration (`@capacitor-community/admob`).

## Local Windows Toolchain

Configured local environment:

- **OS:** Windows 10 Pro (64-bit)
- **Node.js / npm:** Node.js 22+ (configured: `26.1.0`, npm `11.13.0`)
- **Java:** Microsoft OpenJDK 21 (`D:\GameStudio\JDK21`)
- **Android Studio:** `D:\GameStudio\AndroidStudio`
- **Android SDK:** `D:\GameStudio\AndroidSDK` (SDK API 36 / 37, Build-Tools 35 / 36 / 37)
- **Capacitor:** `8.6.2`
- **Gradle:** `8.14.3` (local cache: `D:\GameStudio\Gradle`, distribution: `D:\GameStudio\Gradle\Distributions\gradle-8.14.3-bin.zip`)
- **Output & Keystore folders:**
  - Debug/Release APKs: `D:\GameStudio\APK`
  - Signed Release AABs: `D:\GameStudio\AAB`
  - Upload Keystores: `D:\GameStudio\Keystore`

Ensure `JAVA_HOME` points to JDK 21 in PowerShell before invoking Gradle commands if your shell defaults to Android Studio's embedded JBR:

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
java -version
```

## Available Build Commands

Run from the project root (`D:\GameStudio\Projects\shape-forge`):

- `npm install` — Install Node.js, Capacitor, and AdMob plugin dependencies.
- `npm test` — Run all automated Node.js unit tests (`tests/*.test.mjs`).
- `npm run build` — Copy `index.html`, `privacy.html`, `src/`, `styles/`, and `assets/` into `www/`.
- `npm run android:init` — Run `npm run build`, generate `android/` if not already present, apply `scripts/configure-android.mjs`, generate icons/splashes with `@capacitor/assets`, and run `npx cap sync android`.
- `npm run android:sync` — Rebuild `www/`, apply manifest/version configuration (`scripts/configure-android.mjs`), and sync web assets and plugins to `android/`.
- `npm run android:open` — Open the `android/` project in Android Studio.
- `npm run android:apk` — Run `npm run android:sync` and compile an installable debug APK via `android\gradlew.bat assembleDebug`.

## First-Time Setup (Fresh Clone)

```powershell
npm install
npm test
npm run android:init
```

Do not rerun `npx cap add android` once `android/` already exists; use `npm run android:sync` after any web, asset, or `package.json` version changes.

## Building a Local Debug APK

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

npm test
npm run android:apk
```

Output location:

- `android\app\build\outputs\apk\debug\app-debug.apk`

Optional copy to your APK archive directory and install on a USB-connected phone:

```powershell
Copy-Item "android\app\build\outputs\apk\debug\app-debug.apk" "D:\GameStudio\APK\shape-forge-debug.apk" -Force
adb install -r "android\app\build\outputs\apk\debug\app-debug.apk"
```

## Generating a Signed Release AAB Locally

Before creating a store release AAB:

1. Verify `package.json` `version` (for example `1.5.0`) and run `npm run android:sync` so `android/app/build.gradle` updates `versionCode` and `versionName`.
2. Confirm `applicationId` (`com.shapeforge.game`) in `android/app/build.gradle` and `capacitor.config.json`.
3. Verify AdMob settings in `src/ads/android-config.js` (see [ANDROID-ADMOB.md](ANDROID-ADMOB.md)) and run `npm run android:sync`.
4. Never commit `.keystore` or `.jks` files or keystore passwords into Git (`.gitignore` already excludes `*.keystore` and `*.jks`). Back up your upload keystore safely.

### Option 1: Using Android Studio (Recommended)

1. Open the Android project:
   ```powershell
   npm run android:open
   ```
2. Wait for Gradle sync to finish (verify Android Studio Gradle JDK is set to `D:\GameStudio\JDK21` under **Settings > Build, Execution, Deployment > Build Tools > Gradle**).
3. Select **Build > Generate Signed Bundle / APK...**
4. Choose **Android App Bundle** and click **Next**.
5. Select an existing keystore in `D:\GameStudio\Keystore` (or click **Create new...** to create one in `D:\GameStudio\Keystore\shape-forge-upload.jks`), enter the keystore/key passwords and alias, and click **Next**.
6. Select the **release** build variant and set the destination folder to `D:\GameStudio\AAB` (or copy from `android\app\release\app-release.aab`).
7. Click **Create** to generate the signed `.aab`.

### Option 2: Using PowerShell & Gradle CLI

1. Create an upload keystore once (if you do not already have one in `D:\GameStudio\Keystore`):
   ```powershell
   & "D:\GameStudio\JDK21\bin\keytool.exe" -genkeypair -v `
     -keystore "D:\GameStudio\Keystore\shape-forge-upload.jks" `
     -alias shape-forge-upload `
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Build the unsigned release bundle using Java 21:
   ```powershell
   $env:JAVA_HOME = "D:\GameStudio\JDK21"
   $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

   npm run android:sync
   Push-Location android
   .\gradlew.bat bundleRelease
   Pop-Location
   ```
   This produces `android\app\build\outputs\bundle\release\app-release.aab`.
3. Sign the AAB with `jarsigner` (from JDK 21) and save it to `D:\GameStudio\AAB`:
   ```powershell
   Copy-Item "android\app\build\outputs\bundle\release\app-release.aab" "D:\GameStudio\AAB\shape-forge-release.aab" -Force
   & "D:\GameStudio\JDK21\bin\jarsigner.exe" -verbose -sigalg SHA256withRSA -digestalg SHA-256 `
     -keystore "D:\GameStudio\Keystore\shape-forge-upload.jks" `
     "D:\GameStudio\AAB\shape-forge-release.aab" shape-forge-upload
   & "D:\GameStudio\JDK21\bin\jarsigner.exe" -verify -verbose -certs "D:\GameStudio\AAB\shape-forge-release.aab"
   ```

## Native Behavior

- **Portrait orientation:** `scripts/configure-android.mjs` enforces `android:screenOrientation="portrait"` on `MainActivity` in `android/app/src/main/AndroidManifest.xml`.
- **Android back button:** missions → close; settings → menu; playing → pause; paused / game-over → menu; menu → exit.
- **App state:** `visibilitychange` / `blur` and Capacitor app lifecycle handling pause active gameplay and background music when backgrounded.
- **Offline assets:** WebView content loads from bundled `www/` assets rather than a remote server; gameplay works offline after install.

## Important

- The provisional `applicationId` is `com.shapeforge.game`. Confirm uniqueness and ownership before publishing to Google Play.
- Keep your upload keystore and passwords backed up offline in `D:\GameStudio\Keystore` and never commit them to version control.
