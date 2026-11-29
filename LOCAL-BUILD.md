# Shape Forge - Local Windows Android Build Guide

This project is built and packaged 100% locally on Windows 10/11 using Microsoft OpenJDK 21, Android SDK API 36/37, Gradle 8.14.3, and Capacitor 8.6.2.

---

## 1. Quick One-Click Scripts

For fastest execution, double-click the following batch scripts in the project root:

1. **`SETUP.bat`**: Verifies prerequisites, runs `npm install`, executes `npm test`, and runs `npm run android:init`.
2. **`BUILD-APK.bat`**: Runs tests, builds web assets, synchronizes Android, compiles the debug APK, and saves it to `D:\GameStudio\APK\ShapeForge-v1.5.0-debug.apk`.
3. **`BUILD-AAB.bat`**: Runs tests, builds web assets, compiles release bundle (`.aab`), verifies jarsigner signature, and saves it to `D:\GameStudio\AAB\ShapeForge-v1.5.0-release.aab`.
4. **`OPEN-ANDROID.bat`**: Launches the native Android project in Android Studio.

---

## 2. Command Line Workflow

### Environment Setup (PowerShell)

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
```

### Build Commands

```bash
# 1. Install dependencies
npm install

# 2. Run automated tests (37 unit tests)
npm test

# 3. Build web distribution
npm run build

# 4. Initialize native Android platform (first time or after clean)
npm run android:init

# 5. Synchronize web assets to native Android
npm run android:sync

# 6. Build local Debug APK
npm run android:apk

# 7. Build local Signed Release AAB
npm run android:aab

# 8. Open in Android Studio
npm run android:open
```

---

## 3. Directory Layout

- **Debug APK Output**: `D:\GameStudio\APK\ShapeForge-v1.5.0-debug.apk`
- **Release AAB Output**: `D:\GameStudio\AAB\ShapeForge-v1.5.0-release.aab`
- **Upload Keystore**: `D:\GameStudio\Keystore\`
- **Local Gradle Distribution**: `D:\GameStudio\Gradle\Distributions\gradle-8.14.3-bin.zip`
