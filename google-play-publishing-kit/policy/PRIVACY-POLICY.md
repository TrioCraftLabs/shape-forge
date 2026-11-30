# Privacy Policy Draft — Shape Forge

> **[OWNER ACTION REQUIRED]:** Replace bracketed placeholders, review with legal counsel if needed, and host this policy at a publicly accessible HTTPS URL before submitting to Google Play Console.

**Effective Date:** `[OWNER ACTION REQUIRED]`  
**Developer / Publisher:** `[OWNER ACTION REQUIRED]`  
**Contact Email:** `[OWNER ACTION REQUIRED]`  
**Application:** Shape Forge (`com.shapeforge.game`)

## 1. Overview

Shape Forge is an offline-capable 8×8 block puzzle game. This privacy policy explains what data is stored locally on your device and how third-party SDKs included in the Android application behave.

## 2. Information Stored Locally on Your Device

Shape Forge does **not** require account creation, login, or cloud storage. The game saves the following gameplay preferences and state strictly in local device storage (`WebView localStorage`):
- Best score, Forge Star wallet balance, purchased Magic Hammer and Shape Shuffle counts, Crystal Theme unlock/active state
- Sound effects, background music, and vibration toggle preferences
- Local ad frequency counters (completed round counter and timestamp)

Uninstalling the app or clearing app storage deletes this local data.

## 3. Advertising & Consent (Android Build)

The Android build includes the **Google Mobile Ads SDK** and **Google User Messaging Platform (UMP)** via `@capacitor-community/admob`.
- `[VERIFY BEFORE PUBLISH: If shipping with AdMob enabled in live mode]`: Google Mobile Ads and UMP may collect and process device identifiers (such as Google Advertising ID), IP addresses, coarse diagnostics, and ad interaction data in accordance with Google's privacy policy: https://policies.google.com/privacy
- Where required by regional law, UMP displays a consent message before ad requests are initialized, and users can revisit choices via **Settings → Ad privacy options** inside the app.
- `[IF SHIPPING AD-FREE INSTEAD: Remove @capacitor-community/admob and its manifest metadata/permissions before building the release AAB and update this section accordingly.]`

## 4. Children's Privacy

`[OWNER ACTION REQUIRED: State accurately whether the app is directed to children or restricted to general/older audiences matching your Play Console Target Audience declaration and AdMob configuration (`childDirected` / `underAgeOfConsent`).]`

## 5. Contact

For privacy questions, contact `[OWNER ACTION REQUIRED: support email]`.
