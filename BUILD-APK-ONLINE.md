# Build a Shape Forge Android APK online (no Android Studio)

This project contains the **approved Shape Forge v1.3 game with original audio and generated logo**. A GitHub Actions workflow builds an installable Android **debug** APK in the cloud using Capacitor and Android Gradle tools.

## Easiest steps using GitHub

1. Extract `shape-forge-v1.3-audio.zip` on a computer. Open the extracted `shape-forge` folder.
2. Sign in to [github.com](https://github.com/) and create a **new private repository** (for example, `shape-forge-android`), with no initial README.
3. Upload **the contents of the `shape-forge` folder**, including the hidden `.github/workflows/build-debug-apk.yml` directory. Do **not** upload only the ZIP. GitHub's upload screen can accept multiple files and directories; if it does not preserve `.github`, use Git or add the workflow file through the editor.
4. Commit/upload those files to the default branch (`main`). The workflow should run on push. Alternatively, open **Actions → Build Shape Forge Android APK → Run workflow**.
5. Open the completed workflow run. In **Artifacts**, download **shape-forge-v1.3-android-debug-apk**.
6. Extract the downloaded artifact ZIP. It contains `app-debug.apk`. Transfer that APK to your Android phone and open it to install. If Android blocks the install, allow **Install unknown apps** for the app you used to open the file.

If the run fails, open the first failing step in GitHub Actions; do not assume an APK was produced.

## Terminal alternative on Windows, macOS or Linux

From the `shape-forge` directory, after installing Node.js 22+, Android Studio/SDK and JDK 21:

```bash
npm install
npm test
npm run android:init
cd android
# macOS/Linux:
./gradlew assembleDebug
# Windows: use gradlew.bat assembleDebug instead
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Important limitations

- The workflow is provided but has **not been run in GitHub Actions from this environment**. It requires an internet-connected GitHub runner and may need adjustments if upstream packages or Android tools change.
- This APK is a **debug build**, not a Google Play release AAB. It is signed with Android's automatically generated debug key. It is for testing only; it is not a store-ready release artifact.
- The app ID is currently `com.shapeforge.game` and remains provisional. Set a unique ID you own before publishing.
- Never publish keystores or passwords to a repository. Later, back up your release upload keystore securely.
- Building in GitHub Actions does not change gameplay logic, Forge Fever, missions or local saved data behavior. Verify these on a real device after installation.
