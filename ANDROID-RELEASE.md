# Shape Forge v1.3 — Android debug APK build

The ZIP contains the complete approved v1.3 game with offline audio, integrated original logo, Android icon, original music and splash sources, offline web bundler, Capacitor 8.6.2 configuration and native Android back-button handling. The `android/` directory is created by the official Capacitor CLI on your computer; no APK or pre-generated Gradle project is claimed here.

## Requirements

- Node.js 22 or later, npm, and a working internet connection for the first install.
- Android Studio 2025.2.1 or later with Android SDK installed, Java toolchain supplied by Android Studio.
- An Android phone with USB debugging enabled, or an emulator.

## First-time setup

```bash
npm install
npm test
npm run build
npx cap add android
node scripts/configure-android.mjs
npx @capacitor/assets generate --android
npx cap sync android
npx cap open android
```

The logo source files are in root `assets/`. The icon-only graphic is opaque while foreground/background sources are provided for adaptive icons.

In Android Studio: wait for Gradle sync, select your device, then press Run.

## Build an installable debug APK

On macOS/Linux:

```bash
npm run android:sync
cd android
./gradlew assembleDebug
```

On Windows PowerShell:

```powershell
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

Install via `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` from the project root (or transfer APK to your device and open it).

## Subsequent web edits

Run `npm run android:sync` and rebuild in Android Studio. Do not rerun `cap add android` for an existing native project.

## Native behavior

- Portrait orientation: open `android/app/src/main/AndroidManifest.xml` after `cap add android` and add `android:screenOrientation="portrait"` to the generated `MainActivity` `<activity>` element. You can also run `node scripts/configure-android.mjs` to apply this reproducibly.
- Android back button: missions → close; settings → menu; playing → pause; paused / game-over → menu; menu → exit.
- App state: existing `visibilitychange`/`blur` handling automatically pauses active gameplay when backgrounded.
- WebView content comes from local `www/` assets, not a remote server. Game works offline after install.
- No ad SDK or analytics is included; no new sensitive permissions are requested by app code.

## Signed release (later, not needed for debug APK)

Use Android Studio **Build > Generate Signed Bundle / APK** and select **Android App Bundle (AAB)** for Play Store. Create a secure upload keystore and **back it up**. Maintain versionCode/versionName in `android/app/build.gradle` and use an app ID you own before your first store submission. Prepare a privacy policy, Play Data Safety disclosures, age rating and store assets before publishing; SDK disclosures must reflect the native build and any later services.

## Important

The app ID `com.shapeforge.game` is provisional. Confirm legal use and uniqueness before store upload; changing app ID after publishing creates a distinct store app.
