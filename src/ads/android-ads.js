import { ANDROID_ADS, validAndroidConfig } from './android-config.js';

export const isAndroid = (env = globalThis) =>
  env.Capacitor?.isNativePlatform?.() === true && env.Capacitor?.getPlatform?.() === 'android';

function bounded(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Ad load timed out')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// Uses Capacitor's injected native plugin proxy; no npm imports in the offline web app.
export class AndroidAds {
  constructor(config = ANDROID_ADS, env = globalThis, confirmReward = async () => false) {
    this.config = config;
    this.env = env;
    this.confirmReward = confirmReward;
    this.mode = isAndroid(env) ? config.mode : 'off';
    this.ready = false;
    this.busy = false;
    this.lastReward = 0;
    this.initialized = false;
    this.initPromise = null;
    this.consent = null;
  }

  get plugin() {
    return this.env.Capacitor?.Plugins?.AdMob;
  }

  available() {
    return this.ready && !this.busy && !this.env.document?.hidden && this.env.navigator?.onLine !== false;
  }

  async initialize() {
    if (this.ready) return true;
    if (this.mode === 'off' || !validAndroidConfig(this.config) || !this.plugin) return false;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.refreshConsent()
      .catch(() => false)
      .finally(() => {
        this.initPromise = null;
      });
    return this.initPromise;
  }

  async refreshConsent() {
    this.ready = false;
    const p = this.plugin;
    const c = this.config;
    // Update UMP each launch. No ad requests without affirmative canRequestAds.
    this.consent = await bounded(p.requestConsentInfo({ tagForUnderAgeOfConsent: c.underAgeOfConsent }), 15000);
    if (this.consent?.status === 'REQUIRED' && this.consent.isConsentFormAvailable) {
      this.consent = await p.showConsentForm();
    }
    if (this.consent?.canRequestAds !== true) return false;
    if (!this.initialized) {
      await bounded(
        p.initialize({
          initializeForTesting: c.mode === 'test',
          tagForChildDirectedTreatment: c.childDirected,
          tagForUnderAgeOfConsent: c.underAgeOfConsent,
          maxAdContentRating: c.maxAdContentRating,
        }),
        15000
      );
      this.initialized = true;
    }
    this.ready = true;
    return true;
  }

  async privacyOptions({ onOpen = () => {}, onClose = () => {} } = {}) {
    if (this.busy || this.mode === 'off' || !this.plugin || !validAndroidConfig(this.config)) return false;
    this.busy = true;
    let opened = false;
    try {
      opened = true;
      onOpen();
      if (this.initPromise) await this.initPromise;
      if (this.consent?.privacyOptionsRequirementStatus !== 'REQUIRED') {
        if (!this.ready) await this.refreshConsent();
        if (this.consent?.privacyOptionsRequirementStatus !== 'REQUIRED') return false;
      }
      this.ready = false;
      await this.plugin.showPrivacyOptionsForm();
      await this.refreshConsent();
      return true;
    } catch {
      this.ready = false;
      return false;
    } finally {
      this.busy = false;
      if (opened) {
        try {
          onClose();
        } catch {}
      }
    }
  }

  async request(kind, name, { reward = '', onOpen = () => {}, onClose = () => {}, sound = false } = {}) {
    if (!['reward', 'interstitial'].includes(kind) || !this.available()) return false;
    this.busy = true;
    let opened = false;
    try {
      opened = true;
      onOpen();
      if (kind === 'reward' && !(await this.confirmReward(reward))) return false;
      const p = this.plugin;
      const c = this.config;
      const adId = kind === 'reward' ? c.rewardedId : c.interstitialId;
      await bounded(p.setApplicationMuted({ muted: !sound }), 3000);
      const options = { adId, isTesting: c.mode === 'test', immersiveMode: true };
      await bounded(
        kind === 'reward' ? p.prepareRewardVideoAd(options) : p.prepareInterstitial(options),
        c.loadTimeoutMs
      );
      // Never present a delayed ad over a backgrounded activity.
      if (this.env.document?.hidden || this.env.navigator?.onLine === false) return false;
      const ok = await this.showAndWait(kind, adId);
      if (ok && kind === 'reward') this.lastReward = Date.now();
      return ok;
    } catch {
      return false;
    } finally {
      this.busy = false;
      if (opened) {
        try {
          onClose();
        } catch {}
      }
    }
  }

  async showAndWait(kind, adId) {
    const p = this.plugin;
    const reward = kind === 'reward';
    const handles = [];
    let close;
    let fail;
    const closed = new Promise((r) => {
      close = r;
    });
    const failed = new Promise((r) => {
      fail = r;
    });
    try {
      handles.push(await p.addListener(reward ? 'onRewardedVideoAdDismissed' : 'interstitialAdDismissed', () => close(true)));
      handles.push(await p.addListener(reward ? 'onRewardedVideoAdFailedToShow' : 'interstitialAdFailedToShow', () => fail(false)));
      // The show promise may resolve before dismissal. Wait for BOTH, so the game
      // cannot resume underneath an ad. Only a positive SDK reward result grants items.
      const shown = Promise.resolve()
        .then(() => (reward ? p.showRewardVideoAd({ adId }) : p.showInterstitial({ adId })))
        .then(
          (result) => (reward ? Number.isFinite(result?.amount) && result.amount > 0 : true),
          () => false
        );
      const completed = shown.then(async (ok) => (ok ? await closed : false));
      return await Promise.race([completed, failed]);
    } finally {
      await Promise.allSettled(handles.map((h) => Promise.resolve().then(() => h.remove())));
    }
  }
}
