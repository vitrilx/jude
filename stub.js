/* Stands in for the Poki ad SDK so the game can run off Poki. */
(function () {
  const none = function () {}, no = function () { return Promise.resolve(false); };
  window.PokiSDK = { getURLParam: () => '', getLanguage: () => 'en', init: () => Promise.resolve(),
    commercialBreak: no, rewardedBreak: no, gameplayStart: none, gameplayStop: none, gameLoadingStart: none,
    gameLoadingProgress: none, gameLoadingFinished: none, happyTime: none, captureError: none, customEvent: none };
  window.PokiSDK_OK = false;
})();
/* The scorebug script asks whether a match is online. This build has no online play. */
window.RBC27 = { online: function () { return false; }, bothHuman: function () { return false; }, layer: function () {} };
