/*
 * hexo-console-banner — browser runtime
 *
 * A classic script (no ESM). Reads window.__CCB_CONFIG__ + window.CCBannerCore
 * and prints the banner with console.log / console.info / console.warn /
 * console.error / console.debug / console.table / console.groupCollapsed.
 *
 * Kept small on purpose: everything that decides *what* to print lives in
 * lib/core.js so it can be unit-tested under Node.
 *
 * Globals:  window __CCB_CONFIG__ (input), __CCB_DONE__ (marker),
 *           window.ccb (API: ccb(), ccb.print(), ccb.addLine(), ccb.lines())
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

  var ROOT = CFG.root || '/';
  var T = CORE.makeT(CFG.locale, CFG.locale_overrides);
  var extraLines = [];       // entries registered by other scripts through ccb.addLine()

  // ------------------------------------------------------------------ emit
  function emit(call) {
    var c = window.console;
    if (!c) return;
    try {
      if (call.kind === 'groupEnd') {
        if (typeof c.groupEnd === 'function') c.groupEnd();
        return;
      }
      if (call.kind === 'info') {
        if (typeof c.table === 'function') c.table(call.table, call.caption);
        else if (typeof c.log === 'function') c.log(call.caption, call.table);
        return;
      }
      var fn = c[call.method] || c.log;
      if (typeof fn !== 'function') return;
      fn.apply(c, [call.format].concat(call.args || []));
    } catch (e) { /* a console that cannot do %c — nothing to do */ }
  }

  function schedule(calls) {
    var last = 0;
    calls.forEach(function (call) {
      if (call.at > last) last = call.at;
      var run = function () { emit(call); };
      if (call.at > 0) setTimeout(run, call.at);
      else run();
    });
    return last;
  }

  // ------------------------------------------------------------------ config view
  function effectiveCfg() {
    if (!extraLines.length) return CFG;
    return Object.assign({}, CFG, { lines: (CFG.lines || []).concat(extraLines) });
  }

  function varsNow() {
    return CORE.varsFor(effectiveCfg(), { now: new Date() });
  }

  // ------------------------------------------------------------------ printing
  var silenced = false;
  function silenceConsole() {
    if (silenced) return;
    silenced = true;
    var noop = function () {};
    console.log = noop;
    console.info = noop;
    console.warn = noop;
    console.error = noop;
    console.debug = noop;
  }

  function printBanner(post) {
    var cfg = effectiveCfg();
    var calls = CORE.buildCalls(cfg, T, { now: new Date(), post: post || null });
    if (!calls.length) {
      log('nothing to print');
      return 0;
    }
    var last = schedule(calls);
    var header = calls.filter(function (c) { return c.kind === 'header'; })[0];
    log('printed ' + calls.length + ' console call(s) · ' +
      (header ? header.segments.length : 0) + ' header segment(s) · at ' + last + 'ms');
    if (CFG.silence_console) setTimeout(silenceConsole, last + 60);
    return calls.length;
  }

  // ------------------------------------------------------------------ frequency
  function frequencyPass() {
    var mode = CORE.frequency(CFG);
    if (mode === 'always') return true;
    try {
      if (mode === 'session') {
        if (sessionStorage.getItem('ccb:printed') === '1') {
          log('skipped (already printed this session)');
          return false;
        }
        sessionStorage.setItem('ccb:printed', '1');
        return true;
      }
      // 'day'
      var today = CORE.formatDate(new Date());
      if (localStorage.getItem('ccb:day') === today) {
        log('skipped (already printed today)');
        return false;
      }
      localStorage.setItem('ccb:day', today);
      return true;
    } catch (e) {
      return true; // storage blocked — print anyway
    }
  }

  // ------------------------------------------------------------------ post info
  function withPostInfo(done) {
    var pi = CFG.post_info || {};
    if (!pi.enable) return done(null);
    var url = ROOT + 'console-banner/posts.json';
    if (typeof fetch !== 'function') return done(null);
    fetch(url, { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (map) {
        var info = CORE.lookupPost(map, location.pathname, ROOT);
        done(info || null);
      })
      .catch(function (err) {
        log('posts.json unavailable (' + (err && err.message) + ')');
        done(null);
      });
  }

  // ------------------------------------------------------------------ devtools probe
  // Waits until DevTools is (or becomes) open, using the well-known trick of a
  // style argument whose toString() only fires when the console renders it.
  function whenDevtoolsOpen(done) {
    var opened = false;
    try {
      var probe = /./;
      probe.toString = function () { opened = true; return ''; };
      console.log('%c', probe);
    } catch (e) {
      opened = true;
    }
    var started = Date.now();
    (function poll() {
      if (opened) {
        log('devtools detected after ' + (Date.now() - started) + 'ms');
        return done();
      }
      var elapsed = Date.now() - started;
      setTimeout(poll, elapsed < 15000 ? 250 : 1500);
    })();
  }

  // ------------------------------------------------------------------ start
  function start() {
    var gate = CORE.shouldRun(location.pathname, location.hostname, CFG, ROOT);
    if (!gate.ok) {
      log('skipped (' + gate.reason + ')');
      return;
    }
    var go = function () {
      if (!frequencyPass()) return;
      withPostInfo(function (post) { printBanner(post); });
    };
    if (CFG.devtools_only) whenDevtoolsOpen(go);
    else go();
  }

  // ------------------------------------------------------------------ window.ccb API
  function printEntries(entries) {
    var vars = varsNow();
    var printed = [];
    (entries || []).forEach(function (entry, i) {
      var call = CORE.lineCall(entry, i, vars);
      if (call) {
        emit(call);
        printed.push(call);
      }
    });
    return printed;
  }

  // ccb() → prints the easter-egg lines (when configured)
  var ccb = function () {
    var egg = CFG.easter_egg || {};
    if (!egg.enable || !egg.lines || !egg.lines.length) {
      log('no easter egg lines configured (easter_egg.enable + easter_egg.lines)');
      return [];
    }
    return printEntries(egg.lines);
  };
  ccb.version = CFG.version || '';
  ccb.config = CFG;
  ccb.print = function () { return printBanner(null); };
  ccb.addLine = function (entry) {
    if (entry === null || entry === undefined) return null;
    var norm = typeof entry === 'string' ? { text: entry } : entry;
    extraLines.push(norm);
    var call = CORE.lineCall(norm, extraLines.length - 1, varsNow());
    if (call) emit(call);
    return call;
  };
  ccb.addLines = function (list) {
    return (list || []).map(function (entry) { return ccb.addLine(entry); });
  };
  ccb.lines = function () { return extraLines.slice(); };
  window.ccb = ccb;
  var cmd = (CFG.easter_egg && CFG.easter_egg.command) || 'ccb';
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(cmd) && cmd !== 'ccb') window[cmd] = ccb;

  // Konami code → same as ccb()
  if (CFG.easter_egg && CFG.easter_egg.konami) {
    var SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    var pos = 0;
    window.addEventListener('keydown', function (ev) {
      var key = ev.key;
      if (key === SEQ[pos] || (SEQ[pos].length === 1 && String(key).toLowerCase() === SEQ[pos])) {
        pos += 1;
        if (pos === SEQ.length) {
          pos = 0;
          ccb();
        }
      } else {
        pos = key === SEQ[0] ? 1 : 0;
      }
    });
  }

  start();
})();
