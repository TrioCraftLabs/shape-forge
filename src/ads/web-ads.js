// Shared web-only ad adapter. No network requests unless explicitly configured.
import { AndroidAds, isAndroid } from './android-ads.js';
import { AD_CONFIG } from './ad-config.js';

export class WebAds {
  constructor(config = AD_CONFIG, env = globalThis) {
    this.config = config;
    this.env = env;
    this.busy = false;
    this.ready = false;
    this.lastReward = 0;
    this.initPromise = null;
    const host = env.location?.hostname;
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(host);
    const hasDemoQuery = new URLSearchParams(env.location?.search).get('ads') === 'demo';
    this.mode = env.Capacitor?.isNativePlatform?.()
      ? 'off'
      : config.mode === 'off' && isLocalHost && hasDemoQuery
        ? 'demo'
        : config.mode;
    if (this.mode === 'demo' && !isLocalHost) this.mode = 'off';
    if (this.mode === 'demo') this.ready = true;
  }

  async initialize() {
    if (this.ready || this.mode === 'off') return this.ready;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.loadGoogle();
    return this.initPromise;
  }

  async loadGoogle() {
    const e = this.env;
    const c = this.config;
    if (!['google-test', 'google-live'].includes(this.mode) || !/^ca-pub-\d{16}$/.test(c.publisherId) || !e.document) {
      return false;
    }
    // A publisher-provided consent gate MUST reflect a certified CMP where required.
    if (!(await this.consentAllowed())) return false;
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.ready = ok;
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), 12000);
      try {
        e.adsbygoogle = e.adsbygoogle || [];
        e.adBreak = e.adConfig = (o) => e.adsbygoogle.push(o);
        const script = e.document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + c.publisherId;
        script.dataset.adClient = c.publisherId;
        if (this.mode === 'google-test') script.dataset.adbreakTest = 'on';
        script.onerror = () => finish(false);
        e.adConfig({ preloadAdBreaks: 'on', sound: 'off', onReady: () => finish(true) });
        e.document.head.append(script);
      } catch {
        finish(false);
      }
    });
  }

  async consentAllowed() {
    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => this.config.canRequestAds()),
        new Promise((r) => {
          timer = setTimeout(() => r(false), 8000);
        }),
      ]);
      return result === true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  available() {
    return this.ready && !this.busy;
  }

  async request(kind, name, { reward = '', onOpen = () => {}, onClose = () => {}, sound = false } = {}) {
    if (!this.available()) return false;
    this.busy = true;
    let opened = false;
    const open = () => {
      if (!opened) {
        opened = true;
        onOpen();
      }
    };
    try {
      open();
      if (this.mode !== 'demo' && !(await this.consentAllowed())) return false;
      const result =
        this.mode === 'demo'
          ? await this.demo(kind, reward, open)
          : await this.google(kind, name, reward, open, sound);
      if (result && kind === 'reward') this.lastReward = Date.now();
      return result;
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

  // Local developer-only ad simulation. Never loads or impersonates paid ads.
  demo(kind, reward, open) {
    open();
    return this.prompt(
      kind === 'reward' ? 'Test rewarded ad' : 'Test interstitial',
      kind === 'reward'
        ? `Developer test only. Reward: ${reward}. No advertiser or revenue.`
        : 'Developer test only. No advertiser or revenue.',
      kind === 'reward' ? 'Complete test ad' : 'Continue',
      true
    );
  }

  prompt(title, description, accept, allowCancel = true) {
    const d = this.env.document;
    return new Promise((resolve) => {
      const el = d.createElement('dialog');
      el.className = 'web-ad-dialog';
      const h = d.createElement('h2');
      h.textContent = title;
      const p = d.createElement('p');
      p.textContent = description;
      const yes = d.createElement('button');
      yes.textContent = accept;
      el.append(h, p, yes);
      let ended = false;
      const finish = (ok) => {
        if (ended) return;
        ended = true;
        el.close();
        el.remove();
        resolve(ok);
      };
      yes.onclick = () => finish(true);
      if (allowCancel) {
        const no = d.createElement('button');
        no.textContent = 'No thanks';
        no.onclick = () => finish(false);
        el.append(no);
      }
      el.addEventListener('cancel', (ev) => {
        ev.preventDefault();
        finish(false);
      });
      d.body.append(el);
      try {
        el.showModal();
      } catch {
        el.remove();
        resolve(false);
      }
    });
  }

  google(kind, name, reward, open, sound) {
    return new Promise((resolve) => {
      let done = false;
      let viewed = false;
      let shown = false;
      let prompting = false;
      let started = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(value);
      };
      // The initialized SDK promises adBreakDone even when there is no fill.
      // Never time out a displayed ad or a player's reward choice.
      const timer = setTimeout(() => {
        if (!started && !prompting) {
          this.ready = false;
          finish(false);
        }
      }, 15000);
      const options = {
        type: kind === 'reward' ? 'reward' : 'next',
        name,
        beforeAd: () => {
          if (done) return;
          started = true;
          shown = true;
          open();
        },
        afterAd: () => {},
        adBreakDone: (info) => finish(kind === 'reward' ? viewed : shown && info?.breakStatus === 'viewed'),
      };
      if (kind === 'reward') {
        Object.assign(options, {
          beforeReward: async (show) => {
            if (done) return;
            prompting = true;
            clearTimeout(timer);
            open();
            const ok = await this.prompt('Optional rewarded ad', `Watch an ad to receive ${reward}.`, 'Watch ad');
            if (done) return;
            if (!ok) {
              finish(false);
              return;
            }
            started = true;
            try {
              show();
            } catch {
              finish(false);
            }
          },
          adDismissed: () => {
            viewed = false;
          },
          adViewed: () => {
            if (!done) viewed = true;
          },
        });
      }
      try {
        this.env.adConfig({ sound: sound ? 'on' : 'off' });
        this.env.adBreak(options);
      } catch {
        finish(false);
      }
    });
  }
}

export const webAds = isAndroid()
  ? new AndroidAds(undefined, globalThis, (reward) =>
      WebAds.prototype.prompt.call({ env: globalThis }, 'Optional rewarded ad', `Watch an ad to receive ${reward}.`, 'Watch ad')
    )
  : new WebAds();
