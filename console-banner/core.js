/*
 * hexo-console-banner — pure logic (no DOM, no globals)
 *
 * UMD: `module.exports` under Node (unit tests, `hexo cb preview`),
 *      `window.CCBannerCore` in the browser.
 *
 * Everything here is deterministic: "now" and "days" are passed in, so the
 * tests never depend on the machine clock.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CCBannerCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // ---------- i18n ----------
  var I18N = {
    'zh-CN': {
      title: '欢迎来到{author}的 Blog!',
      titleNoAuthor: '欢迎来到我的 Blog!',
      daysLabel: '已运行',
      daysUnit: '天',
      copyright: '©{year} By {author}',
      copyrightNoAuthor: '©{year}'
    },
    en: {
      title: 'Welcome to {author}\u2019s blog!',
      titleNoAuthor: 'Welcome to my blog!',
      daysLabel: 'running for',
      daysUnit: 'days',
      copyright: '©{year} by {author}',
      copyrightNoAuthor: '©{year}'
    }
  };

  function lookup(obj, key) {
    if (!obj || typeof obj !== 'object') return undefined;
    if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
    var parts = String(key).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function makeT(locale, overrides) {
    var strings = I18N[locale === 'en' ? 'en' : 'zh-CN'];
    return function t(key, vars) {
      var val = lookup(overrides, key);
      if (val === undefined) val = strings[key];
      if (val === undefined) return key;
      if (!vars) return val;
      return String(val).replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] === undefined || vars[k] === null ? m : String(vars[k]);
      });
    };
  }

  // ---------- dates ----------
  // Accepts 'YYYY-MM-DD', 'YYYY/MM/DD', optionally followed by ' HH:mm' or 'THH:mm:ss'.
  function parseDate(value) {
    if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
    var m = String(value === undefined || value === null ? '' : value).trim()
      .match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var date = new Date(y, mo - 1, d, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    // reject overflow such as 2026-02-31
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
    if (+(m[4] || 0) > 23 || +(m[5] || 0) > 59 || +(m[6] || 0) > 59) return null;
    return date;
  }

  function daysBetween(from, to) {
    return Math.floor((to.getTime() - from.getTime()) / 86400000);
  }

  // whole days since `value`; future dates clamp to 0, invalid returns null
  function daysSince(value, now) {
    var start = parseDate(value);
    if (!start) return null;
    var end = now === undefined || now === null ? new Date() : parseDate(now);
    if (!end) return null;
    var n = daysBetween(start, end);
    return n < 0 ? 0 : n;
  }

  function formatDate(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  // ---------- styles ----------
  // Accepts a bare colour ('#39c5bb', 'rgb(0,0,0)', 'teal') and returns the CSS
  // declaration DevTools expects after %c — or '' for "no styling".
  function colorStyle(value) {
    var v = String(value === undefined || value === null ? '' : value).trim();
    if (!v) return '';
    if (/^color\s*:/i.test(v)) return v;
    return 'color:' + v;
  }

  function badgeStyle(color) {
    var v = String(color || '').trim();
    if (!v) v = '#10bcc0';
    return 'color:white;background-color:' + v;
  }

  function normalizeMethod(type) {
    var m = String(type || 'log').toLowerCase();
    if (m === 'info' || m === 'warn' || m === 'error' || m === 'debug') return m;
    return 'log';
  }

  // ---------- template variables ({author} / {year} / {days}) ----------
  function varsFor(cfg, ctx) {
    ctx = ctx || {};
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var days = typeof ctx.days === 'number' ? ctx.days : daysSince(cfg.build_date, now);
    return {
      author: String(cfg.author === undefined || cfg.author === null ? '' : cfg.author).trim(),
      year: ctx.year !== undefined ? ctx.year : now.getFullYear(),
      days: days === null || days === undefined ? '' : days
    };
  }

  function applyVars(text, vars) {
    var s = String(text === undefined || text === null ? '' : text);
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) {
      if (!Object.prototype.hasOwnProperty.call(vars, k)) return m;
      if (vars[k] === undefined || vars[k] === null || vars[k] === '') return m;
      return String(vars[k]);
    });
  }

  // ---------- the header (title + art + days + copyright) ----------
  // Returns an array of { key, text, style } segments. Empty segments are
  // dropped so a missing part never leaves a dangling "%c" placeholder.
  function headerSegments(cfg, t, ctx) {
    ctx = ctx || {};
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var show = cfg.show || {};
    var vars = varsFor(cfg, ctx);
    var author = vars.author;
    var year = vars.year;
    var segs = [];

    if (show.title !== false) {
      var title = String(cfg.title || '').trim();
      if (!title) title = author ? t('title', { author: author }) : t('titleNoAuthor');
      title = applyVars(title, vars);
      if (title) segs.push({ key: 'title', text: title, style: colorStyle(cfg.colors && cfg.colors.title) });
    }

    if (show.art !== false && cfg.art) {
      // always on its own lines: "\n<art>\n"
      var art = '\n' + String(cfg.art).replace(/^\n+/, '').replace(/\s+$/, '') + '\n';
      segs.push({ key: 'art', text: art, style: colorStyle(cfg.colors && cfg.colors.art) });
    }

    if (show.days !== false) {
      var days = typeof ctx.days === 'number' ? ctx.days : daysSince(cfg.build_date, now);
      if (days !== null && days !== undefined) {
        var daysCss = colorStyle(cfg.colors && cfg.colors.days);
        segs.push({ key: 'daysLabel', text: t('daysLabel'), style: daysCss });
        segs.push({ key: 'days', text: String(days), style: daysCss });
        segs.push({ key: 'daysUnit', text: t('daysUnit', { n: days }), style: daysCss });
      }
    }

    if (show.copyright !== false) {
      var copyright = String(cfg.copyright || '').trim();
      if (!copyright) copyright = author ? t('copyright', { year: year, author: author }) : t('copyrightNoAuthor', { year: year });
      copyright = applyVars(copyright, vars);
      if (copyright) segs.push({ key: 'copyright', text: copyright, style: colorStyle(cfg.colors && cfg.colors.meta) });
    }

    return segs;
  }

  // One console call for the header: "%c…%c…" plus one CSS argument per %c.
  function headerCall(cfg, t, ctx) {
    var segs = headerSegments(cfg, t, ctx);
    if (!segs.length) return null;
    return {
      kind: 'header',
      method: 'log',
      format: segs.map(function (s) { return '%c' + s.text; }).join(' '),
      args: segs.map(function (s) { return s.style; }),
      segments: segs
    };
  }

  // ---------- one `lines[]` entry ----------
  function lineCall(entry, index, vars) {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'string') entry = { text: entry };
    var badge = entry.badge ? applyVars(entry.badge, vars) : '';
    var text = entry.text ? applyVars(entry.text, vars) : '';
    if (!badge && !text) return null;
    var call = { kind: 'line', index: index, method: normalizeMethod(entry.type) };
    if (badge) {
      call.format = '%c ' + badge + ' %c ' + text;
      call.args = [badgeStyle(entry.color), colorStyle(entry.text_color)];
    } else {
      call.format = '%c' + text;
      call.args = [colorStyle(entry.text_color)];
    }
    if (entry.delay !== undefined && entry.delay !== null && isFinite(Number(entry.delay))) {
      call.delay = Math.max(0, Number(entry.delay));
    }
    return call;
  }

  // ---------- every console call, with its offset ----------
  // `at` is the ms offset from page start: each call starts `delay_step` after
  // the previous one (plus its own `delay`).
  function buildCalls(cfg, t, ctx) {
    var calls = [];
    var vars = varsFor(cfg, ctx);
    var header = headerCall(cfg, t, ctx);
    if (header) calls.push(header);

    (cfg.lines || []).forEach(function (entry, i) {
      var call = lineCall(entry, i, vars);
      if (call) calls.push(call);
    });

    if (cfg.footer) {
      var footer = applyVars(cfg.footer, vars);
      if (footer) calls.push({ kind: 'footer', method: 'log', format: '%c' + footer, args: [colorStyle(cfg.colors && cfg.colors.meta)] });
    }

    var step = Number(cfg.delay_step) > 0 ? Number(cfg.delay_step) : 0;
    var running = 0;
    calls.forEach(function (call, i) {
      var own = call.delay || 0;
      call.at = i === 0 ? own : running + own;
      running = call.at + step;
    });
    return calls;
  }

  // Plain-text rendering used by `hexo cb preview` (and tests).
  function renderPlain(cfg, t, ctx) {
    ctx = ctx || {};
    var show = cfg.show || {};
    var vars = varsFor(cfg, ctx);
    var author = vars.author;
    var year = vars.year;
    var out = [];

    if (show.title !== false) {
      var title = String(cfg.title || '').trim();
      if (!title) title = author ? t('title', { author: author }) : t('titleNoAuthor');
      title = applyVars(title, vars);
      if (title) out.push(title);
    }
    if (show.art !== false && cfg.art) out.push(String(cfg.art).replace(/^\n+/, '').replace(/\s+$/, ''));

    var tail = [];
    if (show.days !== false) {
      var days = vars.days;
      if (days !== '' && days !== null && days !== undefined) tail.push(t('daysLabel') + ' ' + days + ' ' + t('daysUnit', { n: days }));
    }
    if (show.copyright !== false) {
      var copyright = String(cfg.copyright || '').trim();
      if (!copyright) copyright = author ? t('copyright', { year: year, author: author }) : t('copyrightNoAuthor', { year: year });
      copyright = applyVars(copyright, vars);
      if (copyright) tail.push(copyright);
    }
    if (tail.length) out.push(tail.join('  '));

    (cfg.lines || []).forEach(function (entry) {
      if (entry === null || entry === undefined) return;
      if (typeof entry === 'string') { if (entry.trim()) out.push(applyVars(entry, vars)); return; }
      var badge = entry.badge ? applyVars(entry.badge, vars) : '';
      var text = entry.text ? applyVars(entry.text, vars) : '';
      if (!badge && !text) return;
      out.push((badge ? ' ' + badge + ' ' : '') + text);
    });
    if (cfg.footer) out.push(applyVars(cfg.footer, vars));
    return out.join('\n');
  }

  // ---------- routing ----------
  // page entries: exact path ('/', '/about/'), glob ('/archives/*') or
  // 'regex:^/posts/'. Empty include list = every page.
  function toRegExp(entry) {
    if (entry.indexOf('regex:') === 0) {
      try { return new RegExp(entry.slice(6)); } catch (e) { return null; }
    }
    if (entry.indexOf('*') !== -1) {
      var src = entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      try { return new RegExp('^' + src + '$'); } catch (e) { return null; }
    }
    return null;
  }

  function normalizePath(pathname, root) {
    var base = String(root || '/');
    if (base.charAt(base.length - 1) !== '/') base += '/';
    var p = String(pathname || '/').replace(/index\.html?$/, '');
    if (p.charAt(p.length - 1) !== '/') p += '/';
    return { path: p, base: base };
  }

  function pathMatches(entry, pathname, root) {
    var np = normalizePath(pathname, root);
    var e = String(entry === undefined || entry === null ? '' : entry).trim();
    if (!e) return false;
    var re = toRegExp(e);
    if (re) return re.test(np.path);
    var target;
    if (e === '/') {
      target = np.base;
    } else {
      // entries are site-relative: prefix the site root unless already there
      target = e;
      var baseNoSlash = np.base.slice(0, -1);
      if (np.base !== '/' && target.indexOf(np.base) !== 0 && target !== baseNoSlash) {
        target = np.base + target.replace(/^\//, '');
      }
      if (target.charAt(target.length - 1) !== '/') target += '/';
    }
    return np.path === target;
  }

  function matchesAny(list, pathname, root) {
    if (!Array.isArray(list)) return false;
    for (var i = 0; i < list.length; i++) if (pathMatches(list[i], pathname, root)) return true;
    return false;
  }

  function pagesAllowed(pathname, cfg, root) {
    if (matchesAny(cfg.exclude_pages, pathname, root)) return false;
    if (!cfg.pages || !cfg.pages.length) return true;
    return matchesAny(cfg.pages, pathname, root);
  }

  // local hostnames + RFC1918 addresses
  var LOCAL_HOST = /^(localhost|127(\.\d{1,3}){3}|0\.0\.0\.0|\[?::1\]?|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/i;

  function isLocalHost(hostname) {
    return LOCAL_HOST.test(String(hostname || '').trim());
  }

  // Should the banner print on this page? Returns { ok, reason }.
  function shouldRun(pathname, hostname, cfg, root) {
    if (!cfg || cfg.enable === false) return { ok: false, reason: 'disabled' };
    if (cfg.skip_localhost && isLocalHost(hostname)) return { ok: false, reason: 'localhost' };
    if (!pagesAllowed(pathname, cfg, root)) return { ok: false, reason: 'pages' };
    return { ok: true, reason: '' };
  }

  // ---------- art normalisation (for `hexo cb import` and art_file) ----------
  // Line endings → \n, trailing whitespace per line removed (it never affects
  // alignment), leading/trailing blank lines dropped. Leading spaces are KEPT:
  // they are the whole point of an ASCII drawing.
  function normalizeArt(text) {
    var s = String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n');
    var rows = s.split('\n').map(function (line) { return line.replace(/[ \t]+$/, ''); });
    while (rows.length && !rows[0].trim()) rows.shift();
    while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
    return rows.join('\n');
  }

  // ---------- art stats (for `hexo cb check`) ----------
  function artStats(art) {
    var text = String(art === undefined || art === null ? '' : art).replace(/\r\n?/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '');
    if (!text) return { lines: 0, width: 0, tabs: 0, nonAscii: 0 };
    var rows = text.split('\n');
    var width = 0, tabs = 0, nonAscii = 0;
    rows.forEach(function (row) {
      if (row.length > width) width = row.length;
      if (row.indexOf('\t') !== -1) tabs++;
      for (var i = 0; i < row.length; i++) if (row.charCodeAt(i) > 0x7e) nonAscii++;
    });
    return { lines: rows.length, width: width, tabs: tabs, nonAscii: nonAscii };
  }

  return {
    I18N: I18N,
    makeT: makeT,
    parseDate: parseDate,
    formatDate: formatDate,
    daysBetween: daysBetween,
    daysSince: daysSince,
    colorStyle: colorStyle,
    badgeStyle: badgeStyle,
    normalizeMethod: normalizeMethod,
    varsFor: varsFor,
    applyVars: applyVars,
    headerSegments: headerSegments,
    headerCall: headerCall,
    lineCall: lineCall,
    buildCalls: buildCalls,
    renderPlain: renderPlain,
    pathMatches: pathMatches,
    pagesAllowed: pagesAllowed,
    isLocalHost: isLocalHost,
    shouldRun: shouldRun,
    artStats: artStats,
    normalizeArt: normalizeArt
  };
});
