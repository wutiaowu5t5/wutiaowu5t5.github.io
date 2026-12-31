/*
 * hexo-console-banner — browser runtime
 *
 * A classic script (no ESM, nothing leaked except one marker global). Reads
 * window.__CCB_CONFIG__ + window.CCBannerCore and prints the banner with
 * console.log / console.info / console.warn / console.error.
 *
 * Kept tiny on purpose: everything that decides *what* to print lives in
 * lib/core.js so it can be unit-tested under Node.
 */
(function () {
  'use strict';

  var CFG = window.__CCB_CONFIG__;
  if (!CFG || CFG.enable === false) return;
  if (window.__CCB_DONE__) return;
  window.__CCB_DONE__ = true;

  var CORE = window.CCBannerCore;
  if (!CORE) {
    if (window.console) console.warn('[ccb] core.js is missing — run `hexo clean && hexo generate` to regenerate the plugin assets');
    return;
  }

  var DEBUG = !!CFG.debug;
  if (!DEBUG) {
    try {
      DEBUG = localStorage.getItem('ccb_debug') === '1' || location.search.indexOf('ccb_debug') !== -1;
    } catch (e) { /* private mode */ }
  }
  function log() {
    if (!DEBUG || !window.console) return;
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['%c[ccb]', 'color:#39c5bb'].concat(args));
  }

  var gate = CORE.shouldRun(location.pathname, location.hostname, CFG, CFG.root || '/');
  if (!gate.ok) {
    log('skipped (' + gate.reason + ')');
    return;
  }

  if (CFG.once) {
    try {
      if (sessionStorage.getItem('ccb:printed') === '1') {
        log('skipped (already printed this session)');
        return;
      }
      sessionStorage.setItem('ccb:printed', '1');
    } catch (e) { /* storage blocked — print anyway */ }
  }

  var t = CORE.makeT(CFG.locale, CFG.locale_overrides);
  var calls = CORE.buildCalls(CFG, t, { now: new Date() });
  if (!calls.length) {
    log('nothing to print');
    return;
  }

  var last = 0;
  calls.forEach(function (call) {
    if (call.at > last) last = call.at;
    var run = function () {
      var fn = console[call.method] || console.log;
      try {
        fn.apply(console, [call.format].concat(call.args));
      } catch (e) { /* a console that cannot do %c — nothing to do */ }
    };
    if (call.at > 0) setTimeout(run, call.at);
    else run();
  });

  log('printed ' + calls.length + ' console call(s) · ' + calls[0].format.split('%c').length + ' segments · at ' + last + 'ms');

  if (CFG.silence_console) {
    setTimeout(function () {
      var noop = function () {};
      console.log = noop;
      console.info = noop;
      console.warn = noop;
      console.error = noop;
      console.debug = noop;
    }, last + 60);
  }
})();
