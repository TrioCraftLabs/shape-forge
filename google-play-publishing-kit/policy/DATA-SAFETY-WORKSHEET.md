# Google Play Data Safety Worksheet — Shape Forge

> **CRITICAL:** Do NOT declare "No data collected or shared" while `@capacitor-community/admob` (Google Mobile Ads + UMP SDK) is compiled into the Android binary (`AD_ID`, `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_TOPICS`, `INTERNET`, `ACCESS_NETWORK_STATE` are present in the merged manifest).

## Actual App Data Flows (Observed in Source & Merged Manifest)

1. **First-Party Game Logic:**
   - **Data Collected by Developer Servers:** None. No backend server, no analytics SDK, no login, no IAP, no cloud backup.
   - **Local Only (`localStorage`):** `shapeForgeBest`, `shapeForgeSound`, `shapeForgeMusic`, `shapeForgeVibration`, `shapeForgeStars`, `shapeForgeHammers`, `shapeForgeShuffles`, `shapeForgeCrystalUnlocked`, `shapeForgeActiveTheme`, `shapeForgeAdRounds`, `shapeForgeAdTime`.

2. **Third-Party SDK Compiled into Android Build (`@capacitor-community/admob@8.4.2` / Google Play Services Ads):**
   - Currently configured in `src/ads/android-config.js` as `mode: 'test'` (`ca-app-pub-3940256099942544~3347511713`), gated behind `requestConsentInfo()` (`canRequestAds === true`).
   - **If shipping with AdMob SDK included (`mode: 'test'` or `'live'`):**
     - **Does your app collect or share any of the required user data types?** → **Yes** (via third-party Google Mobile Ads SDK, unless SDK is removed).
     - **Data types to review against Google's official AdMob Data Safety guide** (https://developers.google.com/admob/android/privacy/play-data-disclosure):
       - **Device or other IDs** (Advertising ID — collected/shared for Advertising or marketing / Fraud prevention & analytics depending on consent).
       - **Approximate location** (derived from IP by Google Ads SDK).
       - **App interactions** (ad views/clicks/SDK interactions) & **Diagnostics** (ad performance/crash metrics).
     - **Is all user data encrypted in transit?** → Yes (HTTPS enforced; `allowMixedContent: false`, no cleartext override in `AndroidManifest.xml`).
     - **Account deletion URL?** → Not applicable (app has no user accounts).
   - **Alternative `[OWNER DECISION]`:** If you intend Shape Forge to be strictly ad-free on Google Play, remove `@capacitor-community/admob` and `src/ads/` before building the release AAB; then the app requires zero `AD_ID` / ad permissions.
