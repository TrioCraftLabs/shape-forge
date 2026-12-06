import test from 'node:test';
import assert from 'node:assert/strict';
import { AndroidAds } from '../src/ads/android-ads.js';
import { ANDROID_ADS, validAndroidConfig } from '../src/ads/android-config.js';

const consent = {
  status: 'NOT_REQUIRED',
  canRequestAds: true,
  isConsentFormAvailable: false,
  privacyOptionsRequirementStatus: 'NOT_REQUIRED',
};
const tick = () => new Promise((r) => setImmediate(r));

function setup(overrides = {}, cfg = {}, platform = 'android', confirm = async () => true) {
  const callbacks = new Map();
  const calls = [];
  const emit = (name, value) => callbacks.get(name)?.(value);
  const p = {
    requestConsentInfo: async () => {
      calls.push('consent');
      return consent;
    },
    initialize: async () => {
      calls.push('init');
    },
    showConsentForm: async () => {
      calls.push('form');
      return consent;
    },
    showPrivacyOptionsForm: async () => {},
    setApplicationMuted: async () => {},
    prepareRewardVideoAd: async (o) => {
      calls.push(o);
    },
    prepareInterstitial: async (o) => {
      calls.push(o);
    },
    addListener: async (n, fn) => {
      callbacks.set(n, fn);
      return { remove: async () => callbacks.delete(n) };
    },
    showRewardVideoAd: async () => {
      emit('onRewardedVideoAdDismissed');
      return { amount: 1, type: 'reward' };
    },
    showInterstitial: async () => {
      emit('interstitialAdDismissed');
    },
    ...overrides,
  };
  const env = {
    Capacitor: {
      isNativePlatform: () => platform !== 'web',
      getPlatform: () => platform,
      Plugins: { AdMob: p },
    },
    document: { hidden: false },
    navigator: { onLine: true },
  };
  const a = new AndroidAds({ ...ANDROID_ADS, ...cfg }, env, confirm);
  return { a, p, calls, callbacks, emit, env };
}

test('only Android can initialize and test IDs are validated; live mode requires review', async () => {
  for (const platform of ['web', 'ios']) {
    const { a, calls } = setup({}, {}, platform);
    assert.equal(await a.initialize(), false);
    assert.deepEqual(calls, []);
  }
  assert.equal(validAndroidConfig(ANDROID_ADS), true);
  assert.equal(validAndroidConfig({ ...ANDROID_ADS, mode: 'live' }), false);
  assert.equal(validAndroidConfig({ ...ANDROID_ADS, rewardedId: 'invalid' }), false);
});

test('consent failure denies SDK initialization, required form is shown first', async () => {
  const bad = setup({ requestConsentInfo: async () => ({ ...consent, canRequestAds: false }) });
  assert.equal(await bad.a.initialize(), false);
  assert.equal(bad.a.available(), false);
  assert.deepEqual(bad.calls, []);

  const good = setup({
    requestConsentInfo: async () => ({
      ...consent,
      status: 'REQUIRED',
      isConsentFormAvailable: true,
      canRequestAds: false,
    }),
  });
  assert.equal(await good.a.initialize(), true);
  assert.deepEqual(good.calls, ['form', 'init']);
  assert.equal(await good.a.initialize(), true);
  assert.deepEqual(good.calls, ['form', 'init']);
});

test('reward waits for positive SDK result AND dismissal, prevents overlap', async () => {
  const { a, p, emit, callbacks } = setup();
  await a.initialize();
  let opened = 0;
  let closed = 0;
  let settled = false;
  p.showRewardVideoAd = async () => ({ amount: 1, type: 'reward' });
  const result = a
    .request('reward', 'bonus', {
      onOpen: () => opened++,
      onClose: () => closed++,
    })
    .then((v) => {
      settled = true;
      return v;
    });
  await tick();
  assert.equal(a.busy, true);
  assert.equal(settled, false);
  assert.equal(await a.request('reward', 'again'), false);
  emit('onRewardedVideoAdDismissed');
  assert.equal(await result, true);
  assert.equal(opened, 1);
  assert.equal(closed, 1);
  assert.equal(callbacks.size, 0);
  assert.ok(a.lastReward > 0);
});

test('decline, cancellation, zero reward and failed show never grant items', async () => {
  const declined = setup({}, {}, 'android', async () => false);
  await declined.a.initialize();
  assert.equal(await declined.a.request('reward', 'bonus'), false);
  assert.equal(declined.calls.length, 2);

  const { a, p, emit, callbacks } = setup();
  await a.initialize();
  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdDismissed');
    throw Error('REWARDED_AD_CANCELLED');
  };
  assert.equal(await a.request('reward', 'bonus'), false);

  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdDismissed');
    return { amount: 0 };
  };
  assert.equal(await a.request('reward', 'bonus'), false);

  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdFailedToShow');
    return new Promise(() => {});
  };
  assert.equal(await a.request('reward', 'bonus'), false);
  assert.equal(a.lastReward, 0);
  assert.equal(callbacks.size, 0);
});

test('no fill, timeout, offline and background never show ads; cleanup restores UI', async () => {
  const { a, p, env } = setup({}, { loadTimeoutMs: 5 });
  await a.initialize();
  let closed = 0;

  p.prepareRewardVideoAd = async () => {
    throw Error('NO_FILL');
  };
  assert.equal(await a.request('reward', 'bonus', { onClose: () => closed++ }), false);

  p.prepareRewardVideoAd = () => new Promise(() => {});
  assert.equal(await a.request('reward', 'bonus', { onClose: () => closed++ }), false);
  assert.equal(closed, 2);
  assert.equal(a.busy, false);

  env.navigator.onLine = false;
  assert.equal(await a.request('reward', 'bonus'), false);
  env.navigator.onLine = true;

  p.prepareRewardVideoAd = async () => {
    env.document.hidden = true;
  };
  p.showRewardVideoAd = () => assert.fail('should not show');
  assert.equal(await a.request('reward', 'bonus'), false);
});

test('interstitial waits for dismissal and does not set reward timestamp', async () => {
  const { a, p, emit, calls } = setup();
  await a.initialize();
  p.showInterstitial = async () => {};
  let done = false;
  const result = a.request('interstitial', 'end').then((v) => {
    done = true;
    return v;
  });
  await tick();
  assert.equal(done, false);
  emit('interstitialAdDismissed');
  assert.equal(await result, true);
  assert.equal(a.lastReward, 0);
  assert.equal(calls.at(-1).adId, ANDROID_ADS.interstitialId);
  assert.equal(calls.at(-1).isTesting, true);
});

test('privacy choices refresh consent and can disable future ads', async () => {
  let allowed = true;
  const { a } = setup({
    requestConsentInfo: async () => ({
      ...consent,
      canRequestAds: allowed,
      privacyOptionsRequirementStatus: 'REQUIRED',
    }),
    showPrivacyOptionsForm: async () => {
      allowed = false;
    },
  });
  await a.initialize();
  assert.equal(await a.privacyOptions(), true);
  assert.equal(a.ready, false);
  assert.equal(await a.request('reward', 'bonus'), false);
});
