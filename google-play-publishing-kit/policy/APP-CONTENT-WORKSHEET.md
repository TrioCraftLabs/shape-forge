# Google Play App Content Worksheet — Shape Forge

| Play Console Section | Recommended / Observed Answer | Status / Notes |
|---|---|---|
| **Privacy Policy** | Must link to hosted HTTPS URL of `PRIVACY-POLICY.md` | **OWNER ACTION REQUIRED** |
| **App Access** | All features work without login or special credentials | **VERIFIED** (offline guest play) |
| **Ads Declaration** | **Yes, my app contains ads** (while `@capacitor-community/admob` is included; currently in `mode: 'test'`) | **OWNER ACTION REQUIRED** — switch `android-config.js` to verified live units OR remove AdMob plugin before production release |
| **Advertising ID (`AD_ID`)** | **Yes** (`com.google.android.gms.permission.AD_ID` present in merged manifest from Play Services Ads) | **OWNER ACTION REQUIRED** — declare Advertising/Marketing use in Play Console, or remove AdMob if ad-free |
| **Target Audience & Content** | Do not infer from visual style; `android-config.js` sets `childDirected: false`, `underAgeOfConsent: false` | **OWNER ACTION REQUIRED** — confirm intended age groups (13+/18+ vs Families). If children are included, Families policy & SDK compliance are mandatory before enabling live ads |
| **Content Rating (IARC)** | Mild abstract puzzle gameplay; no violence, gambling, user-generated content, or location sharing | **OWNER ACTION REQUIRED** — complete Play Console IARC questionnaire |
| **News / COVID / Gov / Financial / Health** | Not applicable (None) | **VERIFIED** |
| **Personal Account Closed Test (Accounts created after Nov 13, 2023)** | At least 12 opted-in testers continuously for 14 consecutive days before applying for production access | **OWNER ACTION REQUIRED** (if applicable to your Play Console account type) |
