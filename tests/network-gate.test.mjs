import test from "node:test";
import assert from "node:assert/strict";
import { createNetworkGate } from "../src/platform/network-gate.js";

function mockEnv({ onLine = true, fetchImpl } = {}) {
  return {
    navigator: { onLine },
    fetch: fetchImpl,
    AbortController,
    setTimeout,
    clearTimeout,
    window: { addEventListener() {} },
    document: { hidden: false, addEventListener() {} }
  };
}

test("network gate blocks when navigator.onLine is false and unblocks when online", async () => {
  let offlineCount = 0;
  let onlineCount = 0;
  const env = mockEnv({
    onLine: false,
    fetchImpl: async () => ({ ok: true, type: "opaque" })
  });
  const gate = createNetworkGate({
    env,
    onOffline: () => offlineCount++,
    onOnline: () => onlineCount++
  });

  const first = await gate.check();
  assert.equal(first, false);
  assert.equal(gate.blocked, true);
  assert.equal(offlineCount, 1);

  env.navigator.onLine = true;
  const second = await gate.check();
  assert.equal(second, true);
  assert.equal(gate.blocked, false);
  assert.equal(onlineCount, 1);
});

test("network gate blocks when probe fails and ensureReady resolves only once reachable", async () => {
  let allow = false;
  const env = mockEnv({
    onLine: true,
    fetchImpl: async () => {
      if (!allow) throw new Error("ERR_INTERNET_DISCONNECTED");
      return { type: "opaque" };
    }
  });
  const gate = createNetworkGate({ env, timeoutMs: 200 });

  let ready = false;
  const pending = gate.ensureReady().then(() => {
    ready = true;
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(gate.blocked, true);
  assert.equal(ready, false);

  allow = true;
  assert.equal(await gate.check(), true);
  await pending;
  assert.equal(ready, true);
  assert.equal(gate.blocked, false);
});
