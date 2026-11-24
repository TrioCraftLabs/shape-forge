> Native Android builds now select the separate AdMob provider. See [ANDROID-ADMOB.md](ANDROID-ADMOB.md). The following applies to the web browser only.

# Web advertising integration

## Run locally

Run `npm start` in this project. Open `http://127.0.0.1:8765/?ads=demo` to test optional rewarded and interstitial ads. The developer-only dialog offers Complete test ad / No thanks; it is not an advertisement and earns no money. Open the normal URL without the query for ad-free play. Demo rewards are real local game items, so test on a separate browser profile or clear development save data before distribution.

## Enable approved Google H5 Games Ads

1. Apply for H5 Games Ads at https://support.google.com/adsense/answer/1705831 and get your website and publisher account approved.
2. Deploy the game over HTTPS to an approved site. Follow https://support.google.com/adsense/answer/9955214.
3. Configure a certified CMP when required (https://support.google.com/adsense/answer/13554116), privacy choices, applicable age/child-directed restrictions and privacy policy. Edit `privacy.html` with your actual operator identity, contact and data practices.
4. In `src/ads/ad-config.js`, set your own `publisherId` (`ca-pub-` plus 16 digits), choose `google-test`, and implement `canRequestAds` with your consent system. It must return true only when requests are permitted. The default deliberately returns false. Do not simply force it to true.
5. Test actual Google test ads, no-fill, decline, full view, audio and pause/resume on your approved site. Confirm any portal rules, e.g. portals may require their own advertising SDK instead of Google.
6. When approved and tested, change mode to `google-live`. The adapter removes the Google test attribute in this mode. Never click or generate artificial impressions on your own live ads.

Web SDK reference: https://developers.google.com/ad-placement/apis/adbreak . Reward is granted only after `adViewed` and completion of the break, never on a click or dismissal. No banner/preroll ads. No mid-game interstitials. If ads are unavailable, standard play, earned coins/Stars, and normal rewards continue. No live SDK network traffic in off/demo mode. Consent, provider eligibility, revenue, and real ad delivery are not verified by local tests. Native Capacitor builds intentionally disable web ads: native AdMob and consent require a separate integration.

`npm test` runs original logic tests plus adapter tests with simulated SDK callbacks.

Shape Forge: once per completed round, optionally earn 2 Stars after a completed rewarded ad. Interstitial opportunity on Retry or Home after at least three completed rounds and at least two minutes since an interstitial or rewarded ad. No changes to scoring or Star Shop prices.
