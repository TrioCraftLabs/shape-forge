// Test units are Google's public Android demo IDs. Never earn revenue from them.
export const ANDROID_ADS = Object.freeze({
  mode: 'test', // off | test | live
  appId: 'ca-app-pub-3940256099942544~3347511713',
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',
  interstitialId: 'ca-app-pub-3940256099942544/1033173712',
  // Live mode is deliberately blocked until the operator reviews audience and policy.
  audienceReviewed: false,
  childDirected: false,
  underAgeOfConsent: false,
  maxAdContentRating: 'G',
  loadTimeoutMs: 12000,
});

export function validAndroidConfig(c) {
  if (!['test', 'live'].includes(c.mode)) return false;
  const demo = 'ca-app-pub-3940256099942544';
  if (
    !/^ca-app-pub-\d{16}~\d{10}$/.test(c.appId) ||
    ![c.rewardedId, c.interstitialId].every((v) => /^ca-app-pub-\d{16}\/\d{10}$/.test(v))
  ) {
    return false;
  }
  if (c.mode === 'test') {
    return (
      c.appId === demo + '~3347511713' &&
      c.rewardedId === demo + '/5224354917' &&
      c.interstitialId === demo + '/1033173712'
    );
  }
  // Child/mixed audiences need a separately reviewed Families-compliant implementation.
  return (
    c.audienceReviewed === true &&
    c.childDirected === false &&
    c.underAgeOfConsent === false &&
    ![c.appId, c.rewardedId, c.interstitialId].some((v) => v.startsWith(demo)) &&
    [c.rewardedId, c.interstitialId].every((v) => v.split('/')[0] === c.appId.split('~')[0]) &&
    c.rewardedId !== c.interstitialId
  );
}
