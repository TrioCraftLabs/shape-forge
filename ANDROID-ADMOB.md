# Android AdMob integration — setup and testing

This source distribution adds Android-only Google Mobile Ads through Capacitor 8.6.2 and `@capacitor-community/admob` 8.4.2 (MIT-licensed community plugin). The Google SDK and UMP have their own terms. Browser ads still use the existing web adapter and settings; no iOS project or SDK integration is included. Full-screen rewarded and interstitial ads use the native Android SDK, not a WebView ad tag.

## Build a test APK

Requirements: Node.js 22+, npm, Android Studio 2025.2.1 or newer, JDK 21, Android SDK platform 36 and build-tools 36.0.0. Capacitor 8 targets Android API 24+; verify the final generated Gradle configuration. First build requires network access. Run inside the extracted project directory:

```sh
npm install
npm test
npm run android:init
npm run android:open
```

The init script builds `www`, generates `android/` if absent, writes the AdMob application ID into AndroidManifest.xml, sets portrait orientation and app version, creates launcher/splash resources, and syncs the native plugins. Wait for Android Studio Gradle sync. To build from the terminal instead:

```sh
npm run android:apk
```

If the Gradle wrapper is not executable on Linux/macOS, use `chmod +x android/gradlew`. Android Studio Build > Generate App Bundles or APKs > Generate APKs is another option. Output: `android/app/build/outputs/apk/debug/app-debug.apk`. Install using Android Studio Run or `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`. A debug signing key mismatch requires the original key or uninstalling (uninstall deletes local game progress).

Alternatively, upload this complete source tree, including `.github/workflows`, to its own GitHub repository. In Actions, select the Android APK workflow and Run workflow. Download the artifact from a successful build. The cloud workflow is included but has not been executed in the authoring environment. Keep repositories private if the game assets are not licensed for public distribution.

## Default test configuration

Edit `src/ads/android-config.js`. `mode: 'test'` uses Google's Android sample application and demo units:

- App ID: `ca-app-pub-3940256099942544~3347511713`
- Rewarded: `ca-app-pub-3940256099942544/5224354917`
- Interstitial: `ca-app-pub-3940256099942544/1033173712`

Test ads do not generate revenue. UMP must still return `canRequestAds: true`; a failed consent update, no fill, network failure or denied permission leaves gameplay available without ads. Test mode never substitutes simulated rewards if native ads fail. In Settings, use Ad privacy options to show the UMP form when required. If the form is unavailable, the UI reports that instead. When testing locally in a browser, `?ads=demo` still activates the separate web simulation on localhost only.

## Live configuration (do not enable before approval)

1. Confirm the permanent Android package ID before publishing. Create a separate Android app in your AdMob dashboard for each game, then create a rewarded and an interstitial unit for each app. Link the store listing and complete AdMob app readiness requirements. Do not reuse the demo units for production.
2. Review the actual target audience and Google Play Families rules. The provided live-mode guard permits only an explicitly reviewed non-child-directed, non-under-age-of-consent audience. If children are included in the audience or age is unknown where an age screen is required, keep live mode off and implement/review the appropriate age treatment, Families SDK and ad format requirements first. In particular, Pawfies may appeal to children; graphics alone do not determine target audience. Do not misdeclare the audience to bypass policy.
3. In AdMob Privacy & messaging create and publish applicable consent/privacy messages (including European regulations and other applicable regions). The Android adapter updates consent each launch, displays the required form, and initializes Google Mobile Ads only when UMP allows ad requests. Settings exposes privacy choices. Verify denial, withdrawal, underage handling as applicable, and regional consent behavior on a real device. Test using Google's documented debug device and geography controls as needed; remove debug geography overrides from production.
4. Update `src/ads/android-config.js` with your own app ID and two unit IDs (different per game), set `audienceReviewed: true` only when the above review is complete, and `mode: 'live'`. The configuration rejects sample IDs in live mode. Keep `maxAdContentRating` appropriate to the actual audience. The build script updates the Android manifest from the same config; no separate manual app ID entry needed. Use `mode: 'off'` to disable ads; the manifest uses the sample app ID in that mode so the linked SDK has valid metadata.
5. Run `npm run android:sync`, rebuild and test on registered test devices (configure these in AdMob before requesting live-unit ads). Never click your own live ads. Verify the Google Test Ad label on development devices. Test ad revenue is zero. No private keys or passwords are needed in source code.
6. Publish a complete app-specific privacy policy and make accurate Play Console Data safety, Ads, content-rating and target-audience declarations. The included privacy.html is a development notice, not a completed legal policy. Verify advertising-ID permissions and SDK data disclosures, and set up app-ads.txt as required by AdMob. Create a signed AAB with your own upload keystore; back it up securely. Check current Play target API requirements before submission. Increase versionCode above any previously published version.

## Device checklist

- Open with internet and confirm consent flow when applicable. Test with internet off: normal play remains available, no fabricated ad reward.
- Watch an opted-in rewarded ad fully: reward granted exactly once after the SDK reward and dismissal. Close early: no reward. Cancel the confirmation: no ad. Tap repeatedly: no overlapping ads.
- Verify game-over navigation interstitial only at the existing frequency thresholds. No interstitial during active gameplay, app launch or app exit. No banner or app-open ads.
- Confirm the game and audio stay paused while an ad is active, then resume after closing; background/foreground, back button, screen orientation, saved score/wallet and normal gameplay all work.
- Open Settings > Ad privacy options. Verify updated permission blocks future ads when required; no ad request is made while consent is not permitted.
- The native callbacks and real SDK delivery must be verified on an emulator or physical Android device. The source package has been tested with mocked plugin calls; the native build, ad revenue, cloud build, consent geography, and release signing have not been verified here. If native callbacks fail to settle a displayed ad, restart the app and collect logcat; no fake reward or arbitrary timeout is used to resume beneath an active ad.

## References

- https://developers.google.com/admob/android/test-ads
- https://developers.google.com/admob/android/privacy
- https://github.com/capacitor-community/admob/releases
- https://github.com/capacitor-community/admob/blob/main/docs/rewarded.md
- https://capacitorjs.com/docs/getting-started/environment-setup
- https://support.google.com/googleplay/android-developer/answer/9893335 (Families policy)

## Game-specific placement rules

Shape Forge v1.5.0, package ID `com.shapeforge.game`. Game-over reward: 2 Forge Stars, once per round. Interstitial on retry/home following game over: at least 3 completed rounds and 120 seconds since last interstitial or reward. Existing Star Shop and music are unchanged.
