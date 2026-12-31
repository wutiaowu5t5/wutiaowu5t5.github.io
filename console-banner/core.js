/*
 * hexo-console-banner — pure logic (no DOM, no globals)
 *
 * UMD: `module.exports` under Node (unit tests, `hexo cb preview`),
 *      `window.CCBannerCore` in the browser.
 *
 * Everything here is deterministic: "now", "days", the RNG and the page
 * context are passed in, so the tests never depend on the machine clock.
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
      copyrightNoAuthor: '©{year}',
      greetDawn: '凌晨好，注意休息',
      greetMorning: '早上好',
      greetNoon: '上午好',
      greetMidday: '中午好',
      greetAfternoon: '下午好',
      greetEvening: '晚上好',
      greetNight: '夜深了，早点休息',
      greetFestival: '🎉 今天是{festival}，{greeting}',
      groupLabel: '关于本站',
      infoCaption: '构建信息',
      infoHexo: 'Hexo 版本',
      infoTheme: '主题',
      infoNode: 'Node',
      infoBuildTime: '本次构建',
      infoPosts: '文章总数',
      infoLastUpdated: '最后更新',
      infoVersion: '插件版本',
      postLabel: '本页',
      postTitle: '标题',
      postWords: '字数',
      postWordsUnit: '字',
      postRead: '阅读',
      postReadUnit: '分钟',
      postTags: '标签',
      postUpdated: '更新'
    },
    en: {
      title: 'Welcome to {author}\u2019s blog!',
      titleNoAuthor: 'Welcome to my blog!',
      daysLabel: 'running for',
      daysUnit: 'days',
      copyright: '©{year} by {author}',
      copyrightNoAuthor: '©{year}',
      greetDawn: 'Still awake?',
      greetMorning: 'Good morning',
      greetNoon: 'Good morning',
      greetMidday: 'Good afternoon',
      greetAfternoon: 'Good afternoon',
      greetEvening: 'Good evening',
      greetNight: 'Working late?',
      greetFestival: '🎉 It is {festival} — {greeting}',
      groupLabel: 'About this site',
      infoCaption: 'Build info',
      infoHexo: 'Hexo',
      infoTheme: 'Theme',
      infoNode: 'Node',
      infoBuildTime: 'Built at',
      infoPosts: 'Posts',
      infoLastUpdated: 'Last update',
      infoVersion: 'Plugin',
      postLabel: 'This page',
      postTitle: 'Title',
      postWords: 'Words',
      postWordsUnit: 'words',
      postRead: 'Read',
      postReadUnit: 'min',
      postTags: 'Tags',
      postUpdated: 'Updated'
    }
  };

  // which I18N keys a `{placeholder}` can read
  var INFO_FIELDS = ['hexo', 'theme', 'node', 'build_time', 'posts', 'last_updated', 'version'];
  var POST_FIELDS = ['title', 'word_count', 'reading_time', 'tags', 'updated'];

  var INFO_LABELS = {
    hexo: 'infoHexo', theme: 'infoTheme', node: 'infoNode', build_time: 'infoBuildTime',
    posts: 'infoPosts', last_updated: 'infoLastUpdated', version: 'infoVersion'
  };
  var POST_LABELS = {
    title: 'postTitle', word_count: 'postWords', reading_time: 'postRead', tags: 'postTags', updated: 'postUpdated'
  };

  // ---------- festivals (month-day; override / extend via `festivals:`) ----------
  var FESTIVALS = {
    'zh-CN': {
      '01-01': '元旦', '02-14': '情人节', '03-08': '妇女节', '04-01': '愚人节',
      '05-01': '劳动节', '05-04': '青年节', '06-01': '儿童节', '07-01': '建党节',
      '08-01': '建军节', '09-10': '教师节', '10-01': '国庆节', '12-24': '平安夜', '12-25': '圣诞节'
    },
    en: {
      '01-01': "New Year's Day", '02-14': "Valentine's Day", '03-08': "Women's Day", '04-01': "April Fools' Day",
      '05-01': 'Labour Day', '05-04': 'Youth Day', '06-01': "Children's Day", '07-01': 'Party Day',
      '08-01': 'Army Day', '09-10': "Teachers' Day", '10-01': 'National Day', '12-24': 'Christmas Eve', '12-25': 'Christmas'
    }
  };

  function festivalFor(now, locale, extra) {
    var key = pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
    if (extra && typeof extra === 'object' && Object.prototype.hasOwnProperty.call(extra, key)) {
      var custom = extra[key];
      if (custom === false || custom === null) return '';
      if (typeof custom === 'string' && custom.trim()) return custom.trim();
    }
    var map = FESTIVALS[locale === 'en' ? 'en' : 'zh-CN'];
    return map[key] || '';
  }

  function greetingKey(hour) {
    if (hour < 5) return 'greetDawn';
    if (hour < 9) return 'greetMorning';
    if (hour < 12) return 'greetNoon';
    if (hour < 14) return 'greetMidday';
    if (hour < 18) return 'greetAfternoon';
    if (hour < 23) return 'greetEvening';
    return 'greetNight';
  }

  function greetingFor(now, locale) {
    var strings = I18N[locale === 'en' ? 'en' : 'zh-CN'];
    return strings[greetingKey(now.getHours())];
  }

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

  function formatDateTime(date) {
    return formatDate(date) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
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

  // ---------- gradients (per-character title colouring) ----------
  var GRADIENTS = {
    rainbow: ['#ff79c6', '#bd93f9', '#8b9dfd', '#50fa7b', '#f1fa8c', '#ffb86c', '#ff5555'],
    sunset: ['#ff7e5f', '#feb47b'],
    cyber: ['#00e5ff', '#7c3aed'],
    neon: ['#39c5bb', '#ff79c6'],
    fire: ['#f83600', '#f9d423'],
    ocean: ['#2193b0', '#6dd5ed']
  };

  function parseColor(value) {
    var v = String(value || '').trim();
    var m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) {
      var r = v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
      if (!r) return null;
      return [+r[1], +r[2], +r[3]];
    }
    var hex = m[1];
    if (hex.length === 3) hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }

  // `name` = a GRADIENTS preset; `custom` = explicit stop colours (wins).
  // Returns `count` CSS colours interpolated across the stops, or null when
  // no valid gradient is configured.
  function gradientColors(name, custom, count) {
    var stops = null;
    if (Array.isArray(custom) && custom.length) stops = custom;
    else if (name) stops = GRADIENTS[String(name).toLowerCase()] || null;
    if (!stops || !stops.length || !(count > 0)) return null;
    var rgb = [];
    for (var s = 0; s < stops.length; s++) {
      var parsed = parseColor(stops[s]);
      if (!parsed) return null;
      rgb.push(parsed);
    }
    var out = [];
    for (var i = 0; i < count; i++) {
      var pos = count === 1 ? 0 : i / (count - 1);
      var x = pos * (rgb.length - 1);
      var a = Math.floor(x);
      var f = x - a;
      var c1 = rgb[a];
      var c2 = rgb[Math.min(a + 1, rgb.length - 1)];
      out.push('rgb(' +
        Math.round(c1[0] + (c2[0] - c1[0]) * f) + ',' +
        Math.round(c1[1] + (c2[1] - c1[1]) * f) + ',' +
        Math.round(c1[2] + (c2[2] - c1[2]) * f) + ')');
    }
    return out;
  }

  // ---------- template variables ----------
  // {author} {year} {days} {greeting} {festival} {version} {commit} {build_time}
  function varsFor(cfg, ctx) {
    ctx = ctx || {};
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var days = typeof ctx.days === 'number' ? ctx.days : daysSince(cfg.build_date, now);
    var locale = ctx.locale || cfg.locale || 'zh-CN';
    var build = cfg.build && typeof cfg.build === 'object' ? cfg.build : {};
    return {
      author: String(cfg.author === undefined || cfg.author === null ? '' : cfg.author).trim(),
      year: ctx.year !== undefined ? ctx.year : now.getFullYear(),
      days: days === null || days === undefined ? '' : days,
      greeting: greetingFor(now, locale),
      festival: festivalFor(now, locale, cfg.festivals),
      version: build.version === undefined ? '' : String(build.version),
      commit: build.commit === undefined ? '' : String(build.commit),
      build_time: build.build_time === undefined ? '' : String(build.build_time)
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

  // ---------- the header (title + days + copyright) ----------
  // Returns an array of { key, text, style, space? } segments. Empty segments
  // are dropped so a missing part never leaves a dangling "%c" placeholder.
  // With a gradient the title is split into one segment per character and
  // `space: false` keeps them glued together.
  function headerSegments(cfg, t, ctx) {
    ctx = ctx || {};
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var show = cfg.show || {};
    var varMap = varsFor(cfg, ctx);
    var author = varMap.author;
    var year = varMap.year;
    var segs = [];

    if (show.title !== false) {
      var title = String(cfg.title || '').trim();
      if (!title) title = author ? t('title', { author: author }) : t('titleNoAuthor');
      title = applyVars(title, varMap);
      if (title) {
        var colors = cfg.colors || {};
        var chars = Array.from(title);
        var grad = ctx.noGradient ? null : gradientColors(colors.gradient, colors.gradient_stops, chars.length);
        if (grad) {
          for (var i = 0; i < chars.length; i++) {
            segs.push({ key: 'title', text: chars[i], style: 'color:' + grad[i], space: i > 0 ? false : undefined });
          }
        } else {
          segs.push({ key: 'title', text: title, style: colorStyle(colors.title) });
        }
      }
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
      copyright = applyVars(copyright, varMap);
      if (copyright) segs.push({ key: 'copyright', text: copyright, style: colorStyle(cfg.colors && cfg.colors.meta) });
    }

    return segs;
  }

  // One console call for the header: "%c…%c…" plus one CSS argument per %c.
  function headerCall(cfg, t, ctx) {
    var segs = headerSegments(cfg, t, ctx);
    if (!segs.length) return null;
    var format = '';
    var args = [];
    segs.forEach(function (s, i) {
      var space = i > 0 && s.space !== false;
      format += (space ? ' ' : '') + '%c' + s.text;
      args.push(s.style);
    });
    return {
      kind: 'header',
      method: 'log',
      format: format,
      args: args,
      segments: segs
    };
  }

  // ---------- greeting line ----------
  function greetingText(cfg, t, ctx) {
    ctx = ctx || {};
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var locale = ctx.locale || cfg.locale || 'zh-CN';
    var greeting = greetingFor(now, locale);
    var festival = festivalFor(now, locale, cfg.festivals);
    if (festival) return t('greetFestival', { greeting: greeting, festival: festival });
    return greeting;
  }

  function greetingCall(cfg, t, ctx) {
    var show = cfg.show || {};
    if (!show.greeting) return null;
    var text = greetingText(cfg, t, ctx);
    if (!text) return null;
    var now = ctx && ctx.now instanceof Date ? ctx.now : new Date();
    var festival = festivalFor(now, (ctx && ctx.locale) || cfg.locale || 'zh-CN', cfg.festivals);
    return {
      kind: 'greeting',
      method: 'log',
      format: '%c' + text,
      args: [colorStyle((cfg.colors && cfg.colors.meta) || '')],
      festival: !!festival
    };
  }

  // ---------- one `lines[]` entry ----------
  // entry: string | { badge, text, color, text_color, type, delay, url }
  function lineCall(entry, index, vars) {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'string') entry = { text: entry };
    var badge = entry.badge ? applyVars(entry.badge, vars) : '';
    var text = entry.text ? applyVars(entry.text, vars) : '';
    var url = entry.url ? applyVars(entry.url, vars) : '';
    if (url) text = text ? text + ' ' + url : url;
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
    if (url) call.url = url;
    return call;
  }

  // ---------- line_pool: random / daily rotating lines ----------
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // small deterministic PRNG (mulberry32) → function() in [0, 1)
  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pick `count` entries from `pool`. mode 'daily' is stable for the whole
  // day (same pick for every visitor); 'random' uses ctx.random / Math.random.
  function pickPool(cfg, ctx) {
    ctx = ctx || {};
    var pool = Array.isArray(cfg.line_pool) ? cfg.line_pool.filter(function (e) { return e && (e.badge || e.text); }) : [];
    if (!pool.length) return [];
    var count = Math.max(0, Math.floor(Number(cfg.line_count) || 0));
    if (!count) return [];
    count = Math.min(count, pool.length);
    var now = ctx.now instanceof Date ? ctx.now : (parseDate(ctx.now) || new Date());
    var rnd = typeof ctx.random === 'function' ? ctx.random : Math.random;
    if (String(cfg.line_mode || 'random').toLowerCase() === 'daily') {
      rnd = seededRandom(hashStr(formatDate(now)));
    }
    var idx = pool.map(function (_, i) { return i; });
    for (var i = idx.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp;
    }
    return idx.slice(0, count).map(function (i) { return pool[i]; });
  }

  // ---------- info card (console.table of build info) ----------
  function infoRows(cfg, t) {
    var ic = cfg.info_card || {};
    var build = cfg.build && typeof cfg.build === 'object' ? cfg.build : {};
    var fields = Array.isArray(ic.fields) && ic.fields.length ? ic.fields : INFO_FIELDS;
    var rows = {};
    var any = false;
    fields.forEach(function (f) {
      var label = INFO_LABELS[f];
      if (!label) return;
      var v = build[f];
      if (v === undefined || v === null || v === '') return;
      rows[t(label)] = String(v);
      any = true;
    });
    return any ? rows : null;
  }

  function infoCardCall(cfg, t) {
    var ic = cfg.info_card || {};
    if (!ic.enable) return null;
    var rows = infoRows(cfg, t);
    if (!rows) return null;
    return {
      kind: 'info',
      method: 'table',
      table: rows,
      caption: String(ic.title || '').trim() || t('infoCaption')
    };
  }

  // ---------- per-page post info ----------
  // info: { title, words, reading, tags: [], updated: 'YYYY-MM-DD', path }
  function postInfoCall(info, cfg, t) {
    var pi = cfg.post_info || {};
    if (!pi.enable || !info) return null;
    var fields = Array.isArray(pi.fields) && pi.fields.length ? pi.fields : POST_FIELDS;
    var value = {
      title: info.title,
      word_count: info.words === undefined || info.words === null ? '' : String(info.words) + ' ' + t('postWordsUnit'),
      reading_time: info.reading === undefined || info.reading === null ? '' : String(info.reading) + ' ' + t('postReadUnit'),
      tags: Array.isArray(info.tags) && info.tags.length ? info.tags.join(', ') : '',
      updated: info.updated || ''
    };
    var segs = [{ key: 'postLabel', text: '▍' + t('postLabel'), style: colorStyle(cfg.colors && cfg.colors.title), strong: true }];
    fields.forEach(function (f) {
      var label = POST_LABELS[f];
      if (!label) return;
      var v = value[f];
      if (v === undefined || v === null || v === '') return;
      segs.push({ key: f, text: t(label) + ' ' + v, style: colorStyle(cfg.colors && cfg.colors.meta) });
    });
    if (segs.length === 1) return null;
    var format = '';
    var args = [];
    segs.forEach(function (s, i) {
      format += (i > 0 ? ' ' : '') + '%c' + s.text;
      args.push(s.style);
    });
    return { kind: 'post', method: 'log', format: format, args: args, segments: segs };
  }

  // Look a page path up in the generated post map. Keys are route paths
  // ('/2024/01/01/slug/'); `root` is the site root ('/' or '/blog/').
  function lookupPost(posts, pathname, root) {
    if (!posts || typeof posts !== 'object') return null;
    var base = String(root || '/');
    if (base.charAt(base.length - 1) !== '/') base += '/';
    var p = String(pathname || '/');
    if (base !== '/' && p.indexOf(base) === 0) p = '/' + p.slice(base.length);
    p = p.replace(/index\.html?$/, '');
    if (p.charAt(p.length - 1) !== '/') p += '/';
    if (Object.prototype.hasOwnProperty.call(posts, p)) return posts[p];
    return null;
  }

  // ---------- every console call, with its offset ----------
  // `at` is the ms offset from page start: each call starts `delay_step` after
  // the previous one (plus its own `delay`).
  function buildCalls(cfg, t, ctx) {
    ctx = ctx || {};
    var calls = [];
    var varMap = varsFor(cfg, ctx);
    var header = headerCall(cfg, t, ctx);
    if (header) calls.push(header);

    if (ctx.post) {
      var post = postInfoCall(ctx.post, cfg, t);
      if (post) calls.push(post);
    }

    var greeting = greetingCall(cfg, t, ctx);
    if (greeting) calls.push(greeting);

    (cfg.lines || []).forEach(function (entry, i) {
      var call = lineCall(entry, i, varMap);
      if (call) calls.push(call);
    });

    pickPool(cfg, ctx).forEach(function (entry, i) {
      var call = lineCall(entry, -1 - i, varMap);
      if (call) {
        call.pool = true;
        calls.push(call);
      }
    });

    var info = infoCardCall(cfg, t);
    if (info) calls.push(info);

    if (cfg.footer) {
      var footer = applyVars(cfg.footer, varMap);
      if (footer) calls.push({ kind: 'footer', method: 'log', format: '%c' + footer, args: [colorStyle(cfg.colors && cfg.colors.meta)] });
    }

    var step = Number(cfg.delay_step) > 0 ? Number(cfg.delay_step) : 0;
    var running = 0;
    calls.forEach(function (call, i) {
      var own = call.delay || 0;
      call.at = i === 0 ? own : running + own;
      running = call.at + step;
    });

    // optional collapsed group around everything
    if (cfg.group) {
      var label = cfg.group === true ? t('groupLabel') : applyVars(String(cfg.group), varMap);
      var lastAt = calls.length ? calls[calls.length - 1].at : 0;
      calls.unshift({
        kind: 'groupStart',
        method: 'groupCollapsed',
        format: '%c' + label,
        args: ['color:inherit;font-weight:bold'],
        at: 0
      });
      calls.push({ kind: 'groupEnd', method: 'groupEnd', at: lastAt });
    }

    return calls;
  }

  // Plain-text rendering used by `hexo cb preview` (and tests).
  function renderPlain(cfg, t, ctx) {
    ctx = ctx || {};
    var show = cfg.show || {};
    var varMap = varsFor(cfg, ctx);
    var author = varMap.author;
    var year = varMap.year;
    var out = [];

    if (cfg.group) {
      var label = cfg.group === true ? t('groupLabel') : applyVars(String(cfg.group), varMap);
      out.push('▾ ' + label);
    }

    if (show.title !== false) {
      var title = String(cfg.title || '').trim();
      if (!title) title = author ? t('title', { author: author }) : t('titleNoAuthor');
      title = applyVars(title, varMap);
      if (title) out.push(title);
    }
    var tail = [];
    if (show.days !== false) {
      var days = varMap.days;
      if (days !== '' && days !== null && days !== undefined) tail.push(t('daysLabel') + ' ' + days + ' ' + t('daysUnit', { n: days }));
    }
    if (show.copyright !== false) {
      var copyright = String(cfg.copyright || '').trim();
      if (!copyright) copyright = author ? t('copyright', { year: year, author: author }) : t('copyrightNoAuthor', { year: year });
      copyright = applyVars(copyright, varMap);
      if (copyright) tail.push(copyright);
    }
    if (tail.length) out.push(tail.join('  '));

    if (show.greeting) {
      var greeting = greetingText(cfg, t, ctx);
      if (greeting) out.push(greeting);
    }

    function pushLine(entry) {
      if (entry === null || entry === undefined) return;
      if (typeof entry === 'string') { if (entry.trim()) out.push(applyVars(entry, varMap)); return; }
      var badge = entry.badge ? applyVars(entry.badge, varMap) : '';
      var text = entry.text ? applyVars(entry.text, varMap) : '';
      if (entry.url) text = text ? text + ' ' + applyVars(entry.url, varMap) : applyVars(entry.url, varMap);
      if (!badge && !text) return;
      out.push((badge ? ' ' + badge + ' ' : '') + text);
    }

    (cfg.lines || []).forEach(pushLine);
    pickPool(cfg, ctx).forEach(pushLine);

    if (ctx.post) {
      var info = postInfoCall(ctx.post, cfg, t);
      if (info) {
        out.push(info.segments.map(function (s) { return s.text; }).join(' '));
      }
    }

    var rows = (cfg.info_card && cfg.info_card.enable) ? infoRows(cfg, t) : null;
    if (rows) {
      out.push('  ' + (String(cfg.info_card.title || '').trim() || t('infoCaption')));
      Object.keys(rows).forEach(function (k) { out.push('    ' + k + ': ' + rows[k]); });
    }

    if (cfg.footer) out.push(applyVars(cfg.footer, varMap));
    return out.join('\n');
  }

  // ---------- word count (build-time helper for post_info) ----------
  function countWords(html) {
    var text = String(html === undefined || html === null ? '' : html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z#0-9]+;/gi, ' ');
    var cjk = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
    var rest = text.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g, ' ');
    var latin = (rest.match(/[A-Za-z0-9_']+/g) || []).length;
    return cjk + latin;
  }

  // minutes needed to read `words` (300 units / minute, at least 1)
  function readingMinutes(words) {
    return Math.max(1, Math.ceil((Number(words) || 0) / 300));
  }

  // ---------- frequency (how often the banner prints per browser) ----------
  // 'always' | 'session' | 'day'; the legacy `once: true` means 'session'.
  function frequency(cfg) {
    var f = String((cfg && cfg.frequency) || '').toLowerCase();
    if (f === 'session' || f === 'day' || f === 'always') return f;
    if (cfg && cfg.once) return 'session';
    return 'always';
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

  return {
    I18N: I18N,
    GRADIENTS: GRADIENTS,
    FESTIVALS: FESTIVALS,
    INFO_FIELDS: INFO_FIELDS,
    POST_FIELDS: POST_FIELDS,
    makeT: makeT,
    parseDate: parseDate,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    daysBetween: daysBetween,
    daysSince: daysSince,
    colorStyle: colorStyle,
    badgeStyle: badgeStyle,
    normalizeMethod: normalizeMethod,
    gradientColors: gradientColors,
    festivalFor: festivalFor,
    greetingFor: greetingFor,
    greetingText: greetingText,
    greetingCall: greetingCall,
    varsFor: varsFor,
    applyVars: applyVars,
    headerSegments: headerSegments,
    headerCall: headerCall,
    lineCall: lineCall,
    pickPool: pickPool,
    seededRandom: seededRandom,
    hashStr: hashStr,
    infoRows: infoRows,
    infoCardCall: infoCardCall,
    postInfoCall: postInfoCall,
    lookupPost: lookupPost,
    countWords: countWords,
    readingMinutes: readingMinutes,
    frequency: frequency,
    buildCalls: buildCalls,
    renderPlain: renderPlain,
    pathMatches: pathMatches,
    pagesAllowed: pagesAllowed,
    isLocalHost: isLocalHost,
    shouldRun: shouldRun
  };
});
