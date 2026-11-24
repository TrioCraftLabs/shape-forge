// Web ad configuration. Keep off until approved and consent integration is verified.
export const AD_CONFIG = {
  mode: 'off', // off | demo (localhost only) | google-test | google-live
  publisherId: '', // Your approved ca-pub-... ID (not an AdMob app ID)
  // Replace with your CMP integration: return true ONLY when ad requests are permitted.
  // This fail-closed default never loads Google's SDK or makes an ad request.
  canRequestAds: async () => false,
};
