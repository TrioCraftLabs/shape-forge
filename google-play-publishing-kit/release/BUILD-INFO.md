# Shape Forge — Release Build Information

- **Build Timestamp:** 2026-11-29 (Local Windows Build)
- **Package ID:** `com.shapeforge.game`
- **Version Name:** `1.5.0`
- **Version Code:** `10500`
- **Target / Compile / Min SDK:** `36` / `36` / `24`
- **Capacitor:** `8.6.2` (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`)

## Artifacts Built & Verified

1. **Debug APK (`VERIFIED — LOCAL TESTING ONLY`)**
   - Paths:
     - `D:\GameStudio\Projects\shape-forge\android\app\build\outputs\apk\debug\app-debug.apk`
     - `D:\GameStudio\Projects\shape-forge\APK\ShapeForge-v1.5.0-debug.apk`
     - `D:\GameStudio\APK\ShapeForge-v1.5.0-debug.apk`
   - Size: `21,965,168` bytes (`20.95 MB`)
   - SHA-256: `47CBE069A9B0BCE37F6E96E732971D65A431813531A9EBBA7A0CB56A0FEBE376`
   - Signature: Android debug key (`apksigner verify` v2 verified)
   - Alignment: `zipalign -c -P 16 4` Verification successful; 64-bit `.so` `PT_LOAD 0x4000`

2. **Release AAB (`UNSIGNED — BLOCKED / NOT UPLOAD READY`)**
   - Path: `D:\GameStudio\Projects\shape-forge\android\app\build\outputs\bundle\release\app-release.aab`
   - Size: `13,963,080` bytes (`13.32 MB`)
   - SHA-256: `0F872531F18967AFC07B2DB557862CE7AD26FBB0A53CC44C3A23FDA20E7DCAA2`
   - Status: Compiled and passed `:app:lintVitalRelease`, but **NOT signed** because `D:\GameStudio\Keystore\` contains no upload keystore (`android/keystore.properties` not configured). Not copied to `D:\GameStudio\AAB\`.

## Exact Local Commands to Build Signed Release AAB

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

# After placing keystore in D:\GameStudio\Keystore\ and configuring android\keystore.properties:
.\BUILD-AAB.bat
```
