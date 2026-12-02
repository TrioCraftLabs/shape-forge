"use strict";

// Platform shell only. Never changes puzzle scoring, line clearing, or input mechanics.
export function registerAndroidBackButton({ ui, game, actions, isAdBusy = ()=>false, isNetworkBlocked = ()=>false }) {
  const capacitor = window.Capacitor;
  if (!capacitor?.isNativePlatform?.() || capacitor.getPlatform?.() !== "android") return;
  const app = capacitor.Plugins?.App;
  if (!app?.addListener) return;

  Promise.resolve(app.addListener("backButton", () => {
    if (isNetworkBlocked()) return;
    if (isAdBusy()) { document.querySelector(".web-ad-dialog button:last-child")?.click(); return; }
    if (ui.privacyOpen) { actions.closePrivacy(); return; }
    if (ui.dailyOpen) { actions.closeDaily(); return; }
    if (ui.blueprintsOpen) { actions.closeBlueprints(); return; }
    if (ui.screen === "shop") { actions.closeShop(); return; }
    if (ui.missionsOpen) { actions.closeMissions(); return; }
    if (ui.screen === "settings") { actions.menu(); return; }
    if (ui.screen === "game") {
      if (game.status === "playing") { actions.pause(); return; }
      if (game.status === "paused") { actions.home(); return; }
      // A completed run must honor finishRound interstitial policy and return cleanly.
      (actions.overHome || actions.home)();
      return;
    }
    if (ui.screen === "menu") {
      app.exitApp?.();
    }
  })).catch((error) => console.warn("Android back-button listener unavailable:", error));
}
