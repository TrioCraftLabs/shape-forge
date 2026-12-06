import test from 'node:test';
import assert from 'node:assert/strict';
import { WebAds } from '../src/ads/web-ads.js';

const off = { mode: 'off', publisherId: '', canRequestAds: async () => false };
const make = (hostname = 'localhost', search = '?ads=demo') => ({ location: { hostname, search } });

test('demo explicitly enabled on localhost only; native stays off', async () => {
  assert.equal(new WebAds(off, make()).mode, 'demo');
  assert.equal(new WebAds(off, make('example.com')).mode, 'off');
  const native = make();
  native.Capacitor = { isNativePlatform: () => true };
  assert.equal(new WebAds(off, native).mode, 'off');
  assert.equal(await new WebAds(off, make('localhost', '')).initialize(), false);
});

test('test reward requires completion and rejects concurrent requests', async () => {
  const a = new WebAds(off, make());
  let finish;
  let opened = 0;
  let closed = 0;
  a.prompt = () =>
    new Promise((r) => {
      finish = r;
    });
  const first = a.request('reward', 'stars', {
    onOpen: () => opened++,
    onClose: () => closed++,
  });
  assert.equal(await a.request('reward', 'duplicate'), false);
  finish(false);
  assert.equal(await first, false);
  assert.equal(a.lastReward, 0);
  assert.equal(opened, 1);
  assert.equal(closed, 1);

  a.prompt = async () => true;
  assert.equal(await a.request('reward', 'stars'), true);
  assert.ok(a.lastReward > 0);
});

test('Google no-fill, dismissed, and completed callback paths', async () => {
  const env = make();
  env.adConfig = () => {};
  const a = new WebAds({ ...off, mode: 'google-test', canRequestAds: async () => true }, env);
  a.ready = true;
  a.prompt = async () => true;

  env.adBreak = (o) => o.adBreakDone({ breakStatus: 'noAdPreloaded' });
  assert.equal(await a.request('reward', 'x'), false);

  env.adBreak = (o) =>
    o.beforeReward(() => {
      o.beforeAd();
      o.adDismissed();
      o.afterAd();
      o.adBreakDone({ breakStatus: 'dismissed' });
    });
  assert.equal(await a.request('reward', 'x'), false);

  env.adBreak = (o) =>
    o.beforeReward(() => {
      o.beforeAd();
      o.adViewed();
      o.adViewed();
      o.afterAd();
      o.adBreakDone({ breakStatus: 'viewed' });
    });
  assert.equal(await a.request('reward', 'x'), true);

  env.adBreak = (o) => {
    o.beforeAd();
    o.adBreakDone({ breakStatus: 'viewed' });
  };
  assert.equal(await a.request('interstitial', 'end'), true);

  a.prompt = async () => false;
  env.adBreak = (o) => o.beforeReward(() => assert.fail('declined ad should not display'));
  assert.equal(await a.request('reward', 'x'), false);
});

test('consent rejection and missing publisher never load SDK', async () => {
  const env = make();
  env.document = { createElement: () => assert.fail('script load') };
  assert.equal(
    await new WebAds({ ...off, mode: 'google-live', publisherId: 'ca-pub-1234567890123456' }, env).initialize(),
    false
  );
  assert.equal(await new WebAds({ ...off, mode: 'google-live' }, env).initialize(), false);
});
