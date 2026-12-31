/*
 * hexo-contribution-calendar — front-end runtime
 *
 * Classic script (no ESM, no globals leaked except window.ContributionCalendar).
 * Everything is driven by window.__CCAL_CONFIG__ written by the Hexo plugin, so
 * users configure the widget in YAML and never touch this file.
 */
(function () {
  'use strict';

  var CFG = window.__CCAL_CONFIG__;
  if (!CFG || CFG.enable === false) return;

  // ============================== debug ==============================
  var DEBUG = !!CFG.debug;
  if (!DEBUG) {
    try {
      DEBUG = localStorage.getItem('ccal_debug') === '1' || location.search.indexOf('ccal_debug') !== -1;
    } catch (e) { /* private mode */ }
  }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  var T0 = now();
  function stamp() { return '+' + Math.round(now() - T0) + 'ms'; }
  function log() {
    if (!DEBUG || !window.console) return;
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['%c[ccal ' + stamp() + ']', 'color:#2188ff'].concat(args));
  }
  function warn() {
    if (!window.console) return;
    var args = Array.prototype.slice.call(arguments);
    console.warn.apply(console, ['[ccal ' + stamp() + ']'].concat(args));
  }

  // ============================== i18n ==============================
  var I18N = {
    'zh-CN': {
      title: '提交日历',
      weekdays: ['日', '一', '二', '三', '四', '五', '六'],
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      aria: '过去一年 GitHub 提交日历：共 {total} 次提交，当前连续 {current} 天',
      ariaYear: '{year} 年 GitHub 提交日历：共 {total} 次提交',
      less: '少', more: '多',
      stats: {
        total: '过去一年', totalYear: '{year} 年', last30: '近 30 天', last7: '近 7 天',
        current_streak: '当前连续', current_streak_year: '年末连续',
        last30_year: '年末 30 天', last7_year: '年末 7 天',
        longest_streak: '最长连续', best_day: '最活跃一天', last_commit: '最近提交',
        top_weekday: '最活跃星期', weekday_ratio: '工作日 / 周末', avg_per_day: '日均'
      },
      hints: {
        perDay: '日均 {v} 次', keepGoing: '继续保持', idleToday: '今天还没动静',
        until: '截至 {d}', none: '暂无数据', topWeekday: '共 {n} 次',
        ratio: '工作日 {a} 次 · 周末 {b} 次', avg: '每一天都算', span: '{from} → {to}',
        months12: '近 12 个月', coveredDays: '共 {n} 天',
        range: '统计区间 {from} → {to} · 共 {n} 天'
      },
      units: { days: '天', times: '次', perDay: '次/天' },
      tip: { commits: '{n} 次提交', click: '点击在 GitHub 查看', week: '本周 {from} – {to} · 共 {n} 次' },
      views: { heatmap: '热力图', bar: '月度柱状' },
      buttons: {
        refresh: '刷新数据', today: '跳到今天', share: '分享',
        prevYear: '上一年', nextYear: '下一年', viewHeatmap: '热力图视图', viewBar: '月度柱状视图'
      },
      year: { last: '过去一年' },
      meta: { updated: '更新于 {t}', source: '数据源 {p}', cache: '本地缓存', snapshot: '构建快照', network: '在线获取' },
      time: { justNow: '刚刚', minutes: '{n} 分钟前', hours: '{n} 小时前', days: '{n} 天前' },
      notice: {
        error: '提交数据加载失败，点右上角 ↻ 重试',
        stale: '数据来自本地缓存，正在后台更新…',
        offline: '当前离线，显示的是本地缓存',
        empty: '没有取到提交数据'
      },
      range: { summary: '{from} – {to} · {days} 天 · 共 {n} 次 · 日均 {avg} 次' },
      compare: { title: '较上次访问：', up: '+{n} 次', down: '-{n} 次', same: '持平', first: '较上次访问：首次访问，下次来能看到变化' },
      badges: { streak: '连续 {n} 天+', best: '单日 {n} 次+', total: '全年 {n}+' },
      share: {
        text: '{year} 我在 GitHub 提交了 {total} 次提交，当前连续 {current} 天，最长连续 {longest} 天。',
        textYear: '{year} 年我在 GitHub 提交了 {total} 次提交，最长连续 {longest} 天。',
        copied: '已复制到剪贴板', failed: '复制失败'
      },
      bar: { tip: '{month} · 共 {n} 次', empty: '暂无数据' },
      statTitle: '点击高亮对应日期'
    },
    en: {
      title: 'Contribution Calendar',
      weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      aria: 'GitHub contribution calendar for the last year: {total} contributions, {current}-day current streak',
      ariaYear: 'GitHub contribution calendar for {year}: {total} contributions',
      less: 'Less', more: 'More',
      stats: {
        total: 'Past year', totalYear: '{year}', last30: 'Last 30 days', last7: 'Last 7 days',
        current_streak: 'Current streak', current_streak_year: 'Streak at year end',
        last30_year: 'Final 30 days', last7_year: 'Final 7 days',
        longest_streak: 'Longest streak', best_day: 'Best day', last_commit: 'Last commit',
        top_weekday: 'Top weekday', weekday_ratio: 'Weekday / weekend', avg_per_day: 'Daily average'
      },
      hints: {
        perDay: '{v} / day', keepGoing: 'keep it up', idleToday: 'nothing yet today',
        until: 'until {d}', none: 'no data yet', topWeekday: '{n} contributions',
        ratio: '{a} on weekdays · {b} on weekends', avg: 'across every day', span: '{from} → {to}',
        months12: 'Last 12 months', coveredDays: '{n} days',
        range: '{from} → {to} · {n} days'
      },
      units: { days: 'days', times: 'commits', perDay: '/ day' },
      tip: { commits: '{n} contributions', click: 'Open on GitHub', week: 'Week of {from} – {to} · {n} total' },
      views: { heatmap: 'Heatmap', bar: 'Monthly bars' },
      buttons: {
        refresh: 'Refresh', today: 'Jump to today', share: 'Share',
        prevYear: 'Previous year', nextYear: 'Next year', viewHeatmap: 'Heatmap view', viewBar: 'Monthly bar view'
      },
      year: { last: 'Past year' },
      meta: { updated: 'Updated {t}', source: 'source {p}', cache: 'local cache', snapshot: 'build snapshot', network: 'live' },
      time: { justNow: 'just now', minutes: '{n} min ago', hours: '{n} h ago', days: '{n} d ago' },
      notice: {
        error: 'Could not load contributions — hit ↻ to retry',
        stale: 'Showing cached data, refreshing in the background…',
        offline: 'You are offline — showing cached data',
        empty: 'No contribution data'
      },
      range: { summary: '{from} – {to} · {days} days · {n} commits · {avg} / day' },
      compare: { title: 'Since your last visit: ', up: '+{n}', down: '-{n}', same: 'no change', first: 'Since your last visit: first visit — come back later to see the change' },
      badges: { streak: '{n}+ day streak', best: '{n}+ in a day', total: '{n}+ this year' },
      share: {
        text: 'I made {total} contributions on GitHub over the last year — current streak {current} days, longest streak {longest} days.',
        textYear: 'I made {total} contributions on GitHub in {year} — longest streak {longest} days.',
        copied: 'Copied to clipboard', failed: 'Copy failed'
      },
      bar: { tip: '{month} · {n} commits', empty: 'No data' },
      statTitle: 'Click to highlight these days'
    }
  };

  var LOCALE = CFG.locale === 'en' ? 'en' : 'zh-CN';
  var STRINGS = I18N[LOCALE];
  var OVERRIDES = (CFG.locale_overrides && typeof CFG.locale_overrides === 'object') ? CFG.locale_overrides : {};

  function lookup(obj, path) {
    var parts = String(path).split('.'), cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function t(key, vars) {
    var val = lookup(OVERRIDES, key);
    if (val === undefined) val = lookup(STRINGS, key);
    if (val === undefined) return key;
    if (typeof val === 'function') return val(vars || {});
    if (typeof val !== 'string') return val;
    if (!vars) return val;
    return val.replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] === undefined || vars[k] === null ? m : String(vars[k]);
    });
  }

  var W = function (key) { return t(key); };
  var WEEKDAYS = W('weekdays');
  var MONTHS = W('months');

  // ============================== helpers ==============================
  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseDate(str) {
    var p = String(str).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function fmtDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function fmtShort(str) {
    var p = String(str).split('-');
    return Number(p[1]) + '.' + Number(p[2]);
  }
  function fmtDot(str) { return String(str).replace(/-/g, '.'); }
  function fmtSpan(from, to) {
    var a = parseDate(from), b = parseDate(to);
    if (a.getFullYear() === b.getFullYear()) return fmtShort(from) + ' → ' + fmtShort(to);
    return a.getFullYear() + '.' + pad2(a.getMonth() + 1) + '.' + pad2(a.getDate()) +
      ' → ' + b.getFullYear() + '.' + pad2(b.getMonth() + 1) + '.' + pad2(b.getDate());
  }
  function fmtHuman(str) {
    var d = parseDate(str);
    if (LOCALE === 'en') return WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + WEEKDAYS[d.getDay()];
  }
  function num(n) {
    try { return Number(n).toLocaleString(LOCALE); } catch (e) { return String(n); }
  }
  function relTime(ms) {
    var diff = Math.max(0, Date.now() - ms);
    var min = Math.floor(diff / 60000);
    if (min < 1) return t('time.justNow');
    if (min < 60) return t('time.minutes', { n: min });
    var h = Math.floor(min / 60);
    if (h < 24) return t('time.hours', { n: h });
    return t('time.days', { n: Math.floor(h / 24) });
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function later(fn, ms) { return setTimeout(fn, ms); }

  // ============================== providers ==============================
  var PROVIDERS = {
    'circle-api': {
      name: 'circle-api',
      years: 'last',
      url: function (user) {
        var base = CFG.api || 'https://hexo-circle-of-friends-api-jade.vercel.app/api';
        return base + (base.indexOf('?') === -1 ? '?' : '&') + 'user=' + encodeURIComponent(user);
      },
      parse: function (json) {
        var weeks = json && json.contributions;
        if (!Array.isArray(weeks)) throw new Error('unexpected payload');
        var out = [];
        for (var i = 0; i < weeks.length; i++) {
          var week = weeks[i];
          if (!Array.isArray(week)) continue;
          for (var j = 0; j < week.length; j++) if (week[j] && week[j].date) out.push(week[j]);
        }
        return out;
      }
    },
    jogruber: {
      name: 'jogruber',
      years: 'any',
      url: function (user, year) {
        return 'https://github-contributions-api.jogruber.de/v4/' + encodeURIComponent(user) + '?y=' + (year === null || year === undefined ? 'last' : year);
      },
      parse: function (json) {
        var days = json && json.contributions;
        if (!Array.isArray(days)) throw new Error('unexpected payload');
        return days.filter(function (d) { return d && d.date; });
      }
    }
  };

  function providerList() {
    var out = [];
    (CFG.providers || []).forEach(function (name) {
      if (PROVIDERS[name]) out.push(PROVIDERS[name]);
    });
    return out;
  }

  function normalize(raw) {
    var map = {}, order = [];
    for (var i = 0; i < raw.length; i++) {
      var d = raw[i];
      if (!d || !d.date) continue;
      var prev = map[d.date];
      if (!prev) {
        map[d.date] = { date: d.date, count: Number(d.count) || 0, level: d.level };
        order.push(d.date);
      } else {
        prev.count += Number(d.count) || 0;
        if (prev.level === undefined) prev.level = d.level;
      }
    }
    order.sort();
    return order.map(function (k) { return map[k]; });
  }

  function fetchDays(provider, user, year) {
    var url = provider.url(user, year);
    var started = now();
    log('fetch ← ' + provider.name, url);
    var controller = window.AbortController ? new AbortController() : null;
    var timer = null;
    var opts = { headers: { Accept: 'application/json' }, credentials: 'omit', mode: 'cors' };
    if (controller) {
      opts.signal = controller.signal;
      timer = setTimeout(function () { try { controller.abort(); } catch (e) { /* noop */ } }, CFG.timeout);
    }
    return new Promise(function (resolve, reject) {
      fetch(url, opts).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (json) {
        var days = normalize(provider.parse(json));
        if (!days.length) throw new Error('empty contributions');
        clearTimeout(timer);
        log('fetch ✓ ' + provider.name + ' ' + Math.round(now() - started) + 'ms · ' + days.length + ' days');
        resolve({ days: days, provider: provider.name });
      })['catch'](function (err) {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function fetchAll(user, year) {
    var list = providerList().filter(function (p) { return year === null || p.years === 'any'; });
    if (!list.length) return Promise.reject(new Error('no provider can serve year ' + year));
    var index = 0;
    function next() {
      var provider = list[index++];
      return fetchDays(provider, user, year)['catch'](function (err) {
        warn('provider ' + provider.name + ' failed: ' + (err && err.message ? err.message : err));
        if (index < list.length) return next();
        throw err;
      });
    }
    return next();
  }

  function fetchWithRetry(user, year) {
    var attempt = 0;
    function run() {
      return fetchAll(user, year)['catch'](function (err) {
        if (attempt < CFG.retry) {
          attempt++;
          log('retry ' + attempt + '/' + CFG.retry + ' in ' + CFG.retry_delay + 'ms');
          return new Promise(function (resolve, reject) {
            later(function () { run().then(resolve, reject); }, CFG.retry_delay);
          });
        }
        throw err;
      });
    }
    return run();
  }

  // cache: localStorage per user+year
  function cacheKey(user, year) { return 'ccal:v1:' + user + ':' + (year === null ? 'last' : year); }
  function readCache(user, year) {
    try {
      var raw = localStorage.getItem(cacheKey(user, year));
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !Array.isArray(obj.days) || !obj.days.length) return null;
      obj.age = Date.now() - obj.ts;
      obj.fresh = obj.age < CFG.cache_minutes * 60000;
      return obj;
    } catch (e) { return null; }
  }
  function writeCache(user, year, days, provider) {
    try {
      localStorage.setItem(cacheKey(user, year), JSON.stringify({ ts: Date.now(), days: days, provider: provider }));
    } catch (e) { /* quota / private mode */ }
  }
  function snapshotFor(user, year) {
    if (year !== null) return null;
    var snap = CFG.snapshot && CFG.snapshot[user];
    if (snap && Array.isArray(snap.days) && snap.days.length) return snap;
    return null;
  }

  // last-visit comparison: ccal:visit:<user>
  function readVisit(user) {
    try {
      var raw = localStorage.getItem('ccal:visit:' + user);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function writeVisit(user, data) {
    try { localStorage.setItem('ccal:visit:' + user, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }

  // ============================== shape / stats ==============================
  function buildWeeks(days, weekStart) {
    var offset = (parseDate(days[0].date).getDay() - weekStart + 7) % 7;
    var weeks = [], col = [];
    for (var i = 0; i < offset; i++) col.push(null);
    for (var k = 0; k < days.length; k++) {
      col.push(days[k]);
      if (col.length === 7) { weeks.push(col); col = []; }
    }
    if (col.length) {
      while (col.length < 7) col.push(null);
      weeks.push(col);
    }
    return weeks;
  }

  // year === null → rolling 12-month window; otherwise a calendar year.
  // A named year can include future dates (a full-year API payload), so every
  // "last N days" figure is measured up to today, never past it.
  function computeStats(days, year) {
    var n = days.length;
    var today = fmtDate(new Date());
    var currentYear = new Date().getFullYear();
    var isPastYear = year !== null && year < currentYear;
    var includesToday = year === null || year === currentYear;

    var end = n - 1;
    if (includesToday) {
      while (end >= 0 && days[end].date > today) end--;
    }
    var covered = Math.max(0, end + 1);

    var total = 0, best = null, lastCommit = null;
    var byDow = [0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < covered; i++) {
      var d = days[i], c = d.count || 0;
      total += c;
      if (!best || c > best.count) best = { date: d.date, count: c };
      if (c > 0) lastCommit = { date: d.date, count: c };
      byDow[parseDate(d.date).getDay()] += c;
    }
    var last30Start = Math.max(0, covered - 30);
    var last7Start = Math.max(0, covered - 7);
    var last30 = sumRange(days, last30Start, covered);
    var last7 = sumRange(days, last7Start, covered);

    // longest streak
    var longest = { len: 0, from: '', to: '' };
    var start = -1;
    for (var k = 0; k < covered; k++) {
      if ((days[k].count || 0) > 0) {
        if (start < 0) start = k;
        var len = k - start + 1;
        if (len > longest.len) longest = { len: len, from: days[start].date, to: days[k].date };
      } else start = -1;
    }

    // current streak — from the last covered day; a zero "today" does not break it
    var cur = end;
    if (includesToday && cur >= 0 && !(days[cur].count > 0)) cur--;
    var curStart = cur;
    while (curStart >= 0 && (days[curStart].count || 0) > 0) curStart--;
    var current = cur > curStart ? { len: cur - curStart, from: days[curStart + 1].date, to: days[cur].date } : { len: 0, from: '', to: '' };

    // top weekday
    var topDow = 0;
    for (var w = 1; w < 7; w++) if (byDow[w] > byDow[topDow]) topDow = w;
    var weekdaySum = 0, weekendSum = 0;
    for (var v = 0; v < 7; v++) {
      if (v === 0 || v === 6) weekendSum += byDow[v];
      else weekdaySum += byDow[v];
    }

    var stats = {
      year: year,
      isPastYear: isPastYear,
      total: total,
      last30: last30,
      last7: last7,
      current: current,
      longest: longest,
      best: best && best.count ? best : null,
      lastCommit: lastCommit,
      topWeekday: { dow: topDow, count: byDow[topDow] },
      ratio: { weekday: weekdaySum, weekend: weekendSum },
      avgPerDay: covered ? total / covered : 0,
      first: days[0] ? days[0].date : '',
      last: covered ? days[covered - 1].date : '',
      last30From: days[last30Start] ? days[last30Start].date : '',
      last7From: days[last7Start] ? days[last7Start].date : '',
      covered: covered,
      days: n
    };
    log('stats', { total: stats.total, current: stats.current.len, longest: stats.longest.len, covered: covered });
    return stats;
  }

  function sumRange(days, from, to) {
    var s = 0;
    for (var i = from; i < to; i++) s += days[i].count || 0;
    return s;
  }

  function levelOf(day, max) {
    if (!day || !day.count) return 0;
    if (typeof day.level === 'number' && day.level > 0) return Math.min(4, day.level);
    var ratio = max > 0 ? day.count / max : 0;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }

  // ============================== global tooltip ==============================
  var tipEl = null;
  function getTip() {
    if (!tipEl) {
      tipEl = el('div', 'ccal-tip');
      tipEl.hidden = true;
      tipEl.setAttribute('role', 'tooltip');
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }
  function placeTip(html, x, y) {
    var tip = getTip();
    tip.innerHTML = html;
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
    var top = y - h - 14 < 8 ? y + 18 : y - h - 14;
    tip.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)';
  }
  function hideTip() {
    if (tipEl) tipEl.hidden = true;
  }

  // ============================== palette / theme ==============================
  var paletteInjected = false;
  function sanitizeColor(value) {
    return String(value).replace(/[^#(),.%\sa-z0-9-]/gi, '').trim() || 'transparent';
  }
  function injectPaletteStyle() {
    if (paletteInjected) return;
    paletteInjected = true;
    var light = CFG.colors.light, dark = CFG.colors.dark;
    var vars = function (arr, darkMode) {
      return [0, 1, 2, 3, 4].map(function (i) { return '--ccal-l' + i + ':' + sanitizeColor(arr[i]) + ';'; }).join('');
    };
    var css = '';
    if (!CFG.colors.follow_theme) {
      css += '.ccal-card[data-adapter]{' + vars(light) + '}';
      css += '[data-theme="dark"] .ccal-card[data-adapter]{' + vars(dark) + '}';
      css += '@media (prefers-color-scheme: dark){.ccal-card[data-adapter="none"]{' + vars(dark) + '}}';
    }
    if (css) {
      var style = el('style');
      style.id = 'ccal-palette';
      style.textContent = css;
      document.head.appendChild(style);
    }
  }

  function resolveAccent(card) {
    if (!CFG.colors.follow_theme) return;
    var name = CFG.colors.theme_var || '--anzhiyu-main';
    var value = '';
    try { value = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); } catch (e) { /* ignore */ }
    if (value) {
      card.classList.add('ccal-follow-theme');
      card.style.setProperty('--ccal-accent', value);
    } else {
      card.classList.remove('ccal-follow-theme');
    }
  }

  // ============================== shared stat meta ==============================
  // NOTE: every mode renders the SAME number of tiles — dropping tiles in the
  // year view (or letting a hint wrap on one mode only) changes the card height
  // when switching years, which is exactly what we must avoid.
  function buildStatItems(st) {
    var firstDate = st.first;
    var lastDate = st.last;
    var yearMode = st.year !== null;
    var pastYear = st.isPastYear;
    var items = [];
    var intFmt = function (v) { return num(Math.round(v)); };
    var daysFmt = intFmt;
    var timesFmt = intFmt;
    var perDayFmt = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };

    (CFG.stats.items || []).forEach(function (key) {
      var item = null;
      if (key === 'total') {
        item = {
          key: key,
          label: yearMode ? t('stats.totalYear', { year: st.year }) : t('stats.total'),
          n: st.total,
          fmt: intFmt,
          hint: yearMode ? t('hints.coveredDays', { n: num(st.covered) }) : t('hints.months12'),
          title: fmtSpan(firstDate, lastDate),
          focus: { type: 'range', from: firstDate, to: lastDate }
        };
      } else if (key === 'last30' || key === 'last7') {
        var span = key === 'last30' ? 30 : 7;
        var from = (key === 'last30' ? st.last30From : st.last7From) || firstDate;
        var value = key === 'last30' ? st.last30 : st.last7;
        var base = key === 'last30' ? t('stats.last30') : t('stats.last7');
        item = {
          key: key,
          // "近 N 天" only fits the rolling window; a finished calendar year
          // reads "年末 N 天" (same tile count, still meaningful)
          label: pastYear ? t(key === 'last30' ? 'stats.last30_year' : 'stats.last7_year') : base,
          n: value,
          fmt: intFmt,
          hint: t('hints.perDay', { v: (value / span).toFixed(1) }),
          focus: { type: 'range', from: from, to: lastDate }
        };
      } else if (key === 'current_streak') {
        var cur = st.current;
        item = {
          key: key,
          label: (pastYear && st.year !== null) ? t('stats.current_streak_year') : t('stats.current_streak'),
          n: cur.len,
          fmt: daysFmt,
          unit: t('units.days'),
          hint: cur.len ? (pastYear ? t('hints.until', { d: fmtDot(cur.to) }) : t('hints.keepGoing')) : (pastYear ? t('hints.none') : t('hints.idleToday')),
          focus: cur.len ? { type: 'range', from: cur.from, to: cur.to } : null
        };
      } else if (key === 'longest_streak') {
        var lg = st.longest;
        item = {
          key: key,
          label: t('stats.longest_streak'),
          n: lg.len,
          fmt: daysFmt,
          unit: t('units.days'),
          hint: lg.len ? t('hints.until', { d: fmtDot(lg.to) }) : t('hints.none'),
          focus: lg.len ? { type: 'range', from: lg.from, to: lg.to } : null
        };
      } else if (key === 'best_day') {
        item = {
          key: key,
          label: t('stats.best_day'),
          n: st.best ? st.best.count : null,
          text: st.best ? null : '—',
          fmt: timesFmt,
          unit: t('units.times'),
          hint: st.best ? fmtDot(st.best.date) : '',
          focus: st.best ? { type: 'date', date: st.best.date } : null
        };
      } else if (key === 'last_commit') {
        item = {
          key: key,
          label: t('stats.last_commit'),
          n: st.lastCommit ? st.lastCommit.count : null,
          text: st.lastCommit ? null : '—',
          fmt: timesFmt,
          unit: t('units.times'),
          hint: st.lastCommit ? fmtDot(st.lastCommit.date) : '',
          focus: st.lastCommit ? { type: 'date', date: st.lastCommit.date } : null
        };
      } else if (key === 'top_weekday') {
        item = {
          key: key,
          label: t('stats.top_weekday'),
          n: null,
          text: st.topWeekday.count ? WEEKDAYS[st.topWeekday.dow] : '—',
          hint: st.topWeekday.count ? t('hints.topWeekday', { n: num(st.topWeekday.count) }) : '',
          focus: st.topWeekday.count ? { type: 'row', dow: st.topWeekday.dow } : null
        };
      } else if (key === 'weekday_ratio') {
        item = {
          key: key,
          label: t('stats.weekday_ratio'),
          n: null,
          text: num(st.ratio.weekday) + ' / ' + num(st.ratio.weekend),
          hint: t('hints.ratio', { a: num(st.ratio.weekday), b: num(st.ratio.weekend) }),
          focus: null
        };
      } else if (key === 'avg_per_day') {
        item = {
          key: key,
          label: t('stats.avg_per_day'),
          n: st.avgPerDay,
          fmt: perDayFmt,
          unit: t('units.perDay'),
          hint: t('hints.avg'),
          focus: null
        };
      }
      if (item) items.push(item);
    });
    return items;
  }

  function buildBadges(st, stCfg) {
    if (!stCfg || !stCfg.enable) return [];
    var out = [];
    // only the highest threshold reached per category — "10 commits" and
    // "25 commits" at the same time would just be noise
    var top = function (list, value) {
      var best = null;
      (list || []).forEach(function (nth) { if (value >= nth && (best === null || nth > best)) best = nth; });
      return best;
    };
    var streak = top(stCfg.streak, st.longest.len);
    if (streak !== null) out.push(t('badges.streak', { n: streak }));
    var bestDay = top(stCfg.best_day, st.best ? st.best.count : 0);
    if (bestDay !== null) out.push(t('badges.best', { n: bestDay }));
    var total = top(stCfg.total, st.total);
    if (total !== null) out.push(t('badges.total', { n: num(total) }));
    return out;
  }

  // ============================== one card ==============================
  var hotkeysBound = false;

  function createCard(opts) {
    var user = opts.user;
    var mode = opts.mode || 'home';
    var tagOpts = opts.tagOpts || {};
    var titleText = tagOpts.title || (CFG.title && String(CFG.title).trim()) || t('title');

    var S = {
      user: user,
      days: null,
      provider: '',
      ts: 0,
      source: '',
      year: (tagOpts.year !== undefined && tagOpts.year !== '') ? Number(tagOpts.year) : (CFG.year === null || CFG.year === undefined ? null : Number(CFG.year)),
      view: CFG.default_view,
      weeks: [],
      stats: null,
      cells: [],
      byDate: {},
      byCol: [],
      byRow: [],
      weeks_sum: [],
      weeks_span: [],
      hoverCell: null,
      activeIndex: -1,
      drag: null,
      range: null,
      focus: null,
      statItems: [],
      loading: false,
      scrollable: null
    };

    // ---------- skeleton of the DOM ----------
    var card = el('article', 'ccal-card');
    card.dataset.state = 'loading';
    card.dataset.user = user;
    card.dataset.adapter = CFG.theme_adapter === 'none' ? 'none' : 'butterfly';
    card.setAttribute('data-ccal', 'card');
    if (CFG.cell !== null) card.style.setProperty('--ccal-cell', CFG.cell + 'px');
    if (CFG.cell_gap !== null) card.style.setProperty('--ccal-gap', CFG.cell_gap + 'px');
    if (CFG.radius !== null) card.style.setProperty('--ccal-radius', CFG.radius + 'px');

    // ---- head ----
    var head = el('header', 'ccal-head');
    var title = el('div', 'ccal-title');
    title.appendChild(el('span', 'ccal-title-text', titleText));
    var userLink = el('a', 'ccal-user', '@' + user);
    userLink.href = 'https://github.com/' + encodeURIComponent(user);
    userLink.target = '_blank';
    userLink.rel = 'noopener';
    title.appendChild(userLink);
    var badgesBox = el('span', 'ccal-badges');
    title.appendChild(badgesBox);

    var actions = el('div', 'ccal-actions');

    // year nav
    var yearNav = null, prevYearBtn = null, nextYearBtn = null, yearLabel = null;
    if (CFG.year_nav && providerList().some(function (p) { return p.years === 'any'; })) {
      yearNav = el('div', 'ccal-year');
      prevYearBtn = iconBtn('prev', t('buttons.prevYear'), 'M15 5l-7 7 7 7');
      yearLabel = el('span', 'ccal-year-label');
      nextYearBtn = iconBtn('next', t('buttons.nextYear'), 'M9 5l7 7-7 7');
      yearNav.appendChild(prevYearBtn);
      yearNav.appendChild(yearLabel);
      yearNav.appendChild(nextYearBtn);
      actions.appendChild(yearNav);
    }

    // view switch
    var viewsBox = el('div', 'ccal-views');
    if (CFG.views.length > 1) {
      viewsBox.setAttribute('role', 'tablist');
      CFG.views.forEach(function (view) {
        var btn = el('button', 'ccal-view-btn', t('views.' + view));
        btn.type = 'button';
        btn.dataset.view = view;
        btn.setAttribute('role', 'tab');
        btn.title = view === 'bar' ? t('buttons.viewBar') : t('buttons.viewHeatmap');
        viewsBox.appendChild(btn);
      });
      actions.appendChild(viewsBox);
    }

    var todayBtn = null;
    if (CFG.today_button) {
      todayBtn = iconBtn('today', t('buttons.today'), 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0-7a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 2a9 9 0 1 1 0 18 9 9 0 0 1 0-18z');
      actions.appendChild(todayBtn);
    }

    var shareBtn = null;
    if (CFG.share) {
      shareBtn = iconBtn('share', t('buttons.share'), 'M14 5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-2 0V7.41l-8.3 8.3a1 1 0 0 1-1.4-1.42L17.58 6H15a1 1 0 0 1-1-1zM5 5h5a1 1 0 0 1 0 2H5v12h12v-5a1 1 0 0 1 2 0v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z');
      actions.appendChild(shareBtn);
    }

    var refreshBtn = iconBtn('refresh', t('buttons.refresh'), 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8Z');
    refreshBtn.classList.add('ccal-refresh');
    actions.appendChild(refreshBtn);

    head.appendChild(title);
    head.appendChild(actions);

    // ---- heatmap ----
    var scroll = el('div', 'ccal-scroll');
    var inner = el('div', 'ccal-inner');
    var months = el('div', 'ccal-months');
    months.setAttribute('aria-hidden', 'true');
    var body = el('div', 'ccal-body');
    var daysCol = el('div', 'ccal-days');
    daysCol.setAttribute('aria-hidden', 'true');
    var grid = el('div', 'ccal-grid');
    grid.setAttribute('role', 'img');
    grid.tabIndex = 0;
    body.appendChild(daysCol);
    body.appendChild(grid);
    inner.appendChild(months);
    inner.appendChild(body);
    scroll.appendChild(inner);

    // ---- bars ----
    var bars = el('div', 'ccal-bars');
    bars.hidden = true;

    // ---- foot: week summary + legend ----
    var foot = el('div', 'ccal-foot');
    var weekBox = el('div', 'ccal-week');
    if (!CFG.week_summary) weekBox.hidden = true;
    var legend = el('div', 'ccal-legend');
    legend.innerHTML =
      '<span class="ccal-legend-label">' + t('less') + '</span>' +
      [0, 1, 2, 3, 4].map(function (l) { return '<i class="ccal-swatch" data-lvl="' + l + '"></i>'; }).join('') +
      '<span class="ccal-legend-label">' + t('more') + '</span>';
    foot.appendChild(weekBox);
    foot.appendChild(legend);

    // ---- range / notice / stats / compare / meta / toast ----
    var rangeBox = el('div', 'ccal-range');
    rangeBox.hidden = true;
    var notice = el('div', 'ccal-notice');
    notice.hidden = true;
    var statsBox = el('div', 'ccal-stats');
    if (!CFG.stats.enable) statsBox.hidden = true;
    if (CFG.stats.columns) statsBox.style.setProperty('--ccal-stat-cols', String(CFG.stats.columns));
    var compareBox = el('div', 'ccal-compare');
    compareBox.hidden = true;
    var meta = el('div', 'ccal-meta');
    var toast = el('div', 'ccal-toast');
    toast.hidden = true;

    card.appendChild(head);
    card.appendChild(scroll);
    card.appendChild(bars);
    card.appendChild(foot);
    card.appendChild(rangeBox);
    card.appendChild(notice);
    card.appendChild(statsBox);
    card.appendChild(compareBox);
    card.appendChild(meta);
    card.appendChild(toast);

    // ---------- weekday column labels ----------
    var weekStart = CFG.week_start === 'monday' ? 1 : 0;
    var colDows = [1, 3, 5].map(function (dow) { return (dow - weekStart + 7) % 7; });
    function renderDayLabels() {
      daysCol.innerHTML = '';
      [1, 3, 5].forEach(function (dow, i) {
        var s = el('span', '', WEEKDAYS[dow]);
        s.style.gridRow = String(colDows[i] + 1);
        daysCol.appendChild(s);
      });
    }
    renderDayLabels();

    // ---------- view ----------
    function setView(view, silent) {
      if (CFG.views.indexOf(view) === -1) view = CFG.views[0];
      S.view = view;
      card.dataset.view = view;
      var isBar = view === 'bar';
      scroll.hidden = isBar;
      bars.hidden = !isBar;
      foot.hidden = isBar ? true : false;
      Array.prototype.forEach.call(viewsBox.children, function (btn) {
        var on = btn.dataset.view === view;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (isBar) {
        renderBars();
      } else {
        updateScrollable();
        if (!silent) applyInitialScroll();
      }
      if (CFG.remember_view && !silent) {
        try { localStorage.setItem('ccal:view:' + user, view); } catch (e) { /* ignore */ }
      }
    }

    // ---------- scroll helpers ----------
    function updateScrollable() {
      if (!scroll || scroll.hidden) return;
      var on = scroll.scrollWidth > scroll.clientWidth + 1;
      scroll.classList.toggle('is-scrollable', on);
    }
    function cellOffsetLeft(cell) {
      return cell.getBoundingClientRect().left - scroll.getBoundingClientRect().left + scroll.scrollLeft;
    }
    function scrollToCell(cell, behavior) {
      if (!cell || scroll.hidden) return;
      if (scroll.scrollWidth <= scroll.clientWidth + 1) return;
      var left = cellOffsetLeft(cell) - scroll.clientWidth / 2 + cell.offsetWidth / 2;
      left = Math.max(0, Math.min(left, scroll.scrollWidth - scroll.clientWidth));
      if (scroll.scrollTo) scroll.scrollTo({ left: left, behavior: behavior || (reducedMotion() ? 'auto' : 'smooth') });
      else scroll.scrollLeft = left;
    }
    function applyInitialScroll() {
      if (CFG.scroll_to_today === 'never') return;
      if (!S.days) return;
      var overflowing = scroll.scrollWidth > scroll.clientWidth + 1;
      if (CFG.scroll_to_today === 'auto' && !overflowing) return;
      var today = fmtDate(new Date());
      var target = S.byDate[today] || S.cells[S.cells.length - 1];
      if (!target) return;
      var left = CFG.scroll_to_today === 'always' && S.byDate[today]
        ? cellOffsetLeft(target) - scroll.clientWidth / 2 + target.offsetWidth / 2
        : scroll.scrollWidth;
      left = Math.max(0, Math.min(left, scroll.scrollWidth - scroll.clientWidth));
      scroll.scrollLeft = left;
    }

    // ---------- render: heatmap ----------
    function renderGrid() {
      var days = S.days;
      var weeks = S.weeks;
      var max = 0;
      for (var i = 0; i < days.length; i++) if (days[i].count > max) max = days[i].count;

      // month labels + which (month, year) each label means
      var labels = new Array(weeks.length).fill(null);
      var lastMonth = -1;
      weeks.forEach(function (week, wi) {
        for (var k = 0; k < week.length; k++) {
          var d = week[k];
          if (!d) continue;
          var dt = parseDate(d.date);
          if (dt.getDate() === 1 && dt.getMonth() !== lastMonth) {
            labels[wi] = { month: dt.getMonth(), year: dt.getFullYear() };
            lastMonth = dt.getMonth();
            break;
          }
        }
      });
      if (!labels[0]) {
        var firstSet = -1;
        for (var a = 1; a < labels.length; a++) if (labels[a]) { firstSet = a; break; }
        if (firstSet === -1 || firstSet >= 3) {
          var fd = parseDate(days[0].date);
          labels[0] = { month: fd.getMonth(), year: fd.getFullYear() };
        }
      }

      var monthFrag = document.createDocumentFragment();
      labels.forEach(function (info, wi) {
        var cell = el(info ? 'button' : 'span', 'ccal-month');
        if (info) {
          cell.type = 'button';
          cell.tabIndex = -1;
          cell.textContent = MONTHS[info.month];
          cell.dataset.wi = String(wi);
          cell.dataset.month = String(info.month);
          cell.dataset.year = String(info.year);
          cell.title = MONTHS[info.month];
          monthFrag.appendChild(cell);
        } else {
          monthFrag.appendChild(el('span', 'ccal-month'));
        }
      });
      months.replaceChildren(monthFrag);

      // cells
      var frag = document.createDocumentFragment();
      var cells = [], byDate = {}, byCol = [], byRow = [[], [], [], [], [], [], []];
      var weekSums = [], weekSpans = [];
      var today = fmtDate(new Date());
      weeks.forEach(function (week, wi) {
        var col = [];
        var sum = 0, firstDate = null, lastDate = null;
        week.forEach(function (day, row) {
          var cell = el('i', 'ccal-cell');
          if (!day) {
            cell.classList.add('is-empty');
            cell.setAttribute('aria-hidden', 'true');
          } else {
            var lvl = levelOf(day, max);
            cell.dataset.date = day.date;
            cell.dataset.count = String(day.count);
            cell.dataset.lvl = String(lvl);
            cell.dataset.wi = String(wi);
            cell.dataset.row = String(row);
            cell.style.setProperty('--d', wi * 9 + 'ms');
            if (day.count > 0) cell.classList.add('is-active');
            if (day.date === today) cell.classList.add('is-today');
            col.push(cell);
            byDate[day.date] = cell;
            sum += day.count || 0;
            if (!firstDate) firstDate = day.date;
            lastDate = day.date;
            byRow[row].push(cell);
            cells.push(cell);
          }
          frag.appendChild(cell);
        });
        byCol[wi] = col;
        weekSums.push(sum);
        weekSpans.push(firstDate ? [firstDate, lastDate] : null);
      });
      grid.replaceChildren(frag);

      S.cells = cells;
      S.byDate = byDate;
      S.byCol = byCol;
      S.byRow = byRow;
      S.weeks_sum = weekSums;
      S.weeks_span = weekSpans;
      S.activeIndex = -1;
      S.hoverCell = null;

      // aria
      var st = S.stats;
      grid.setAttribute('aria-label', S.year !== null
        ? t('ariaYear', { year: S.year, total: num(st.total) })
        : t('aria', { total: num(st.total), current: st.current.len }));
      card.dataset.state = 'ready';
      log('grid: ' + weeks.length + ' cols × 7 rows · ' + cells.length + ' days');
      updateScrollable();
    }

    // ---------- render: bars ----------
    function renderBars() {
      if (!S.days) return;
      var days = S.days;
      var groups = [], index = {};
      for (var i = 0; i < days.length; i++) {
        var d = parseDate(days[i].date);
        var key = d.getFullYear() + '-' + d.getMonth();
        if (!(key in index)) {
          index[key] = groups.length;
          groups.push({ month: d.getMonth(), year: d.getFullYear(), sum: 0 });
        }
        groups[index[key]].sum += days[i].count || 0;
      }
      var max = 0;
      groups.forEach(function (g) { if (g.sum > max) max = g.sum; });
      // "过去一年" can span two Decembers → prefix the earlier duplicate with its year
      var seen = {};
      groups.forEach(function (g, i) {
        var label = MONTHS[g.month];
        if (S.year === null) {
          var dup = false;
          for (var k = i + 1; k < groups.length; k++) if (groups[k].month === g.month) dup = true;
          if (dup) label = String(g.year).slice(2) + '/' + label;
          seen[g.month] = true;
        }
        g.label = label;
      });

      var frag = document.createDocumentFragment();
      groups.forEach(function (g) {
        var col = el('div', 'ccal-bar-col');
        col.dataset.month = String(g.month);
        col.dataset.sum = String(g.sum);
        col.dataset.label = g.label;
        var val = el('span', 'ccal-bar-val', num(g.sum));
        var wrap = el('span', 'ccal-bar-wrap');
        var bar = el('i', 'ccal-bar');
        bar.style.height = max > 0 ? Math.max(2, Math.round((g.sum / max) * 100)) + '%' : '2%';
        if (!g.sum) bar.classList.add('is-zero');
        wrap.appendChild(bar);
        var label = el('span', 'ccal-bar-label', g.label);
        col.appendChild(val);
        col.appendChild(wrap);
        col.appendChild(label);
        frag.appendChild(col);
      });
      bars.replaceChildren(frag);
      bars.setAttribute('role', 'img');
      bars.setAttribute('aria-label', t('ariaYear', { year: S.year === null ? '' : S.year, total: num(S.stats.total) }).trim());
    }

    // ---------- render: stats ----------
    function renderStats() {
      if (!CFG.stats.enable) return;
      var items = buildStatItems(S.stats);
      S.statItems = items;
      var frag = document.createDocumentFragment();
      items.forEach(function (item) {
        var box = el('div', 'ccal-stat');
        box.dataset.key = item.key;
        if (item.focus) {
          box.classList.add('is-clickable');
          box.title = t('statTitle');
          box.setAttribute('role', 'button');
          box.tabIndex = 0;
        }
        box.appendChild(el('span', 'ccal-stat-label', item.label));
        if (item.title) box.title = item.focus ? item.title + ' · ' + t('statTitle') : item.title;
        var valueNode = el('span', 'ccal-stat-value');
        var numNode = document.createTextNode('');
        valueNode.appendChild(numNode);
        var hasNumber = item.n !== null && item.n !== undefined;
        if (item.unit && hasNumber) valueNode.appendChild(el('em', 'ccal-stat-unit', item.unit));
        if (hasNumber) {
          if (item.n > 0) {
            numNode.nodeValue = item.fmt(0);
            animateNumber(numNode, item.n, item.fmt, CFG.animation ? 520 : 0);
          } else {
            numNode.nodeValue = item.fmt(item.n);
          }
        } else {
          numNode.nodeValue = item.text || '—';
        }
        box.appendChild(valueNode);
        if (item.hint) box.appendChild(el('span', 'ccal-stat-hint', item.hint));
        frag.appendChild(box);
      });
      statsBox.replaceChildren(frag);
    }

    function animateNumber(node, to, fmt, duration) {
      var set = function (v) {
        if (node.nodeType === 3) node.nodeValue = v; else node.textContent = v;
      };
      if (!duration || reducedMotion() || typeof requestAnimationFrame !== 'function') {
        set(fmt(to));
        return;
      }
      var start = now();
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        set(fmt(to));
      };
      function step() {
        if (done) return;
        var p = Math.min(1, (now() - start) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        set(fmt(to * eased));
        if (p < 1) requestAnimationFrame(step);
        else finish();
      }
      requestAnimationFrame(step);
      // background tab / throttled rAF: rAF never fires, so never leave a 0 behind
      setTimeout(finish, duration + 250);
    }

    // ---------- render: badges ----------
    function renderBadges() {
      var list = buildBadges(S.stats, CFG.badges);
      badgesBox.innerHTML = '';
      list.forEach(function (text) {
        badgesBox.appendChild(el('span', 'ccal-badge', text));
      });
    }

    // ---------- render: meta ----------
    function renderMeta() {
      var sourceLabel = S.source === 'snapshot' ? t('meta.snapshot')
        : S.source === 'cache' || S.source === 'stale' ? t('meta.cache')
        : t('meta.network');
      meta.textContent = t('meta.updated', { t: relTime(S.ts) }) + ' · ' + t('meta.source', { p: S.provider || '—' }) + ' · ' + sourceLabel;
    }

    // ---------- compare last visit / range line ----------
    // This line is ALWAYS rendered (fixed height, single row) so the card keeps
    // the same height across years:
    //   rolling window → "较上次访问 +N 次 · 近 30 天 +M 次"
    //   named year     → "统计区间 2025.01.01 → 2025.12.31 · 共 365 天"
    // The visit memory is only read/written for the rolling window — writing it
    // for a named year would treat that year's total as "your last visit".
    function compareVisit() {
      if (!CFG.compare_last_visit) {
        compareBox.hidden = true;
        return;
      }
      compareBox.hidden = false;
      var st = S.stats;

      if (S.year !== null) {
        compareBox.textContent = t('hints.range', { from: fmtDot(st.first), to: fmtDot(st.last), n: num(st.covered) });
        return;
      }

      var prev = readVisit(user);
      var text = '';
      if (prev && prev.total !== undefined) {
        var dTotal = st.total - prev.total;
        var dLast30 = st.last30 - (prev.last30 || 0);
        var parts = [];
        if (dTotal === 0) parts.push(t('compare.title') + t('compare.same'));
        else parts.push(t('compare.title') + (dTotal > 0 ? t('compare.up', { n: dTotal }) : t('compare.down', { n: Math.abs(dTotal) })));
        if (dLast30 !== 0 && S.year === null) parts.push(t('stats.last30') + ' ' + (dLast30 > 0 ? t('compare.up', { n: dLast30 }) : t('compare.down', { n: Math.abs(dLast30) })));
        text = parts.join(' · ');
      } else {
        text = t('compare.first');
      }
      compareBox.textContent = text;
      writeVisit(user, { ts: Date.now(), total: st.total, last30: st.last30, current: st.current.len });
    }

    // ---------- apply data ----------
    function apply(days, provider, ts, source, yearForData) {
      S.days = days;
      S.provider = provider;
      S.ts = ts;
      S.source = source;
      S.weeks = buildWeeks(days, weekStart);
      S.stats = computeStats(days, yearForData === undefined ? S.year : yearForData);
      renderGrid();
      renderStats();
      renderBadges();
      if (S.view === 'bar') renderBars();
      renderMeta();
      compareVisit();
      applyInitialScroll();
      renderYearLabel();
    }

    // ---------- skeleton ----------
    function renderSkeleton() {
      card.dataset.state = 'loading';
      if (S.view === 'bar') {
        var bfrag = document.createDocumentFragment();
        for (var i = 0; i < 12; i++) {
          var col = el('div', 'ccal-bar-col is-skeleton');
          var wrap = el('span', 'ccal-bar-wrap');
          var bar = el('i', 'ccal-bar is-skeleton');
          bar.style.height = (20 + ((i * 37) % 60)) + '%';
          wrap.appendChild(bar);
          col.appendChild(el('span', 'ccal-bar-val', ' '));
          col.appendChild(wrap);
          col.appendChild(el('span', 'ccal-bar-label', MONTHS[i]));
          bfrag.appendChild(col);
        }
        bars.replaceChildren(bfrag);
      } else {
        var frag = document.createDocumentFragment();
        for (var j = 0; j < 53 * 7; j++) frag.appendChild(el('i', 'ccal-cell is-skeleton'));
        grid.replaceChildren(frag);
        months.replaceChildren();
        for (var k = 0; k < 53; k++) months.appendChild(el('span', 'ccal-month'));
      }
      if (CFG.stats.enable) {
        var sfrag = document.createDocumentFragment();
        var tileCount = Math.max(1, (CFG.stats.items || []).length);
        for (var s = 0; s < tileCount; s++) {
          // same three lines as a real tile → the skeleton has exactly the height
          // of the final card, so nothing jumps when the data lands
          var sk = el('div', 'ccal-stat is-skeleton');
          sk.appendChild(el('span', 'ccal-stat-label', '\u00a0'));
          sk.appendChild(el('span', 'ccal-stat-value', '\u00a0'));
          sk.appendChild(el('span', 'ccal-stat-hint', '\u00a0'));
          sfrag.appendChild(sk);
        }
        statsBox.replaceChildren(sfrag);
      }
      badgesBox.innerHTML = '';
      compareBox.textContent = '';
      meta.textContent = '';
    }

    // ---------- notice ----------
    function setNotice(text, kind) {
      if (!text) {
        notice.hidden = true;
        notice.textContent = '';
        notice.removeAttribute('data-kind');
        return;
      }
      notice.hidden = false;
      notice.dataset.kind = kind || 'info';
      notice.textContent = text;
    }
    notice.addEventListener('click', function () {
      if (notice.dataset.kind === 'error') refresh();
    });

    // ---------- toast ----------
    var toastTimer = null;
    function showToast(text) {
      toast.textContent = text;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = later(function () { toast.hidden = true; }, 2200);
    }

    // ---------- year nav ----------
    function renderYearLabel() {
      if (!yearLabel) return;
      yearLabel.textContent = S.year === null ? t('year.last') : String(S.year);
      var maxYear = new Date().getFullYear();
      if (prevYearBtn) prevYearBtn.disabled = false;
      if (nextYearBtn) {
        // order: ... 2024 → 2025 → 2026 → 过去一年 (cycles)
        var canNext = S.year === null ? true : (S.year <= maxYear);
        nextYearBtn.disabled = !canNext;
      }
    }
    function stepYear(delta) {
      if (!CFG.year_nav) return;
      var maxYear = new Date().getFullYear();
      var next;
      if (delta < 0) {
        next = S.year === null ? maxYear - 1 : S.year - 1;
      } else {
        if (S.year === null) next = maxYear;
        else if (S.year >= maxYear) next = null;
        else next = S.year + 1;
      }
      if (next !== null && next < 2008) return;
      S.year = next;
      clearFocus();
      clearRange();
      renderYearLabel();
      load(false);
    }

    // ---------- data load ----------
    // Every call gets a sequence number. A year picked while a request is still
    // in flight must NOT be dropped (that used to leave the previous year's data
    // under the new label), and a late response for an old year must be ignored.
    var reqSeq = 0;

    function load(force) {
      var myId = ++reqSeq;
      refreshBtn.classList.add('is-spinning');
      var year = S.year;
      var cache = force ? null : readCache(user, year);
      var snap = force ? null : snapshotFor(user, year);

      function done() {
        if (myId !== reqSeq) return;
        refreshBtn.classList.remove('is-spinning');
      }

      if (cache && cache.fresh && !force) {
        log('cache fresh (' + Math.round(cache.age / 1000) + 's) · ' + user);
        apply(cache.days, cache.provider, cache.ts, 'cache');
        setNotice('');
        done();
        return Promise.resolve();
      }
      if (snap && !cache) {
        log('build snapshot · ' + user);
        apply(snap.days, snap.provider || 'snapshot', snap.ts || Date.now(), 'snapshot');
        writeCache(user, year, snap.days, snap.provider || 'snapshot');
        setNotice('');
        done();
        return Promise.resolve();
      }
      if (cache) {
        apply(cache.days, cache.provider, cache.ts, 'stale');
        setNotice(t('notice.stale'), 'info');
      } else if (CFG.skeleton) {
        renderSkeleton();
        setNotice('');
      }

      return fetchWithRetry(user, year).then(function (res) {
        if (myId !== reqSeq) {
          log('ignore stale response for year ' + year);
          return;
        }
        writeCache(user, year, res.days, res.provider);
        apply(res.days, res.provider, Date.now(), 'network', year);
        setNotice('');
        if (navigator.onLine === false) setNotice(t('notice.offline'), 'info');
        log('loaded ' + res.days.length + ' days · ' + res.provider);
      })['catch'](function (err) {
        if (myId !== reqSeq) return;
        warn('load failed · ' + user + ' · ' + (err && err.message ? err.message : err));
        if (!S.days) {
          if (CFG.skeleton) renderSkeleton();
          card.dataset.state = 'error';
        }
        setNotice(t('notice.error'), 'error');
      }).then(function () { done(); });
    }

    function refresh() {
      log('manual refresh · ' + user);
      return load(true);
    }

    // ---------- tooltip ----------
    function tipHtml(cell) {
      var count = Number(cell.dataset.count) || 0;
      var html = '<strong>' + t('tip.commits', { n: num(count) }) + '</strong>' +
        '<span>' + fmtHuman(cell.dataset.date) + '</span>';
      if (CFG.click_to_github) html += '<em>' + t('tip.click') + '</em>';
      return html;
    }
    function showTipFor(cell, x, y) {
      if (!CFG.tooltip || !cell) return;
      var html = tipHtml(cell);
      var week = weekSummaryFor(cell);
      if (week) html = '<i class="ccal-tip-week">' + week + '</i>' + html;
      placeTip(html, x, y);
    }
    function weekSummaryFor(cell) {
      if (!CFG.week_summary) return '';
      var wi = Number(cell.dataset.wi);
      var span = S.weeks_span[wi];
      if (!span) return '';
      return t('tip.week', { from: fmtShort(span[0]), to: fmtShort(span[1]), n: num(S.weeks_sum[wi] || 0) });
    }
    function updateWeekBox(cell) {
      if (!CFG.week_summary) return;
      var text = cell ? weekSummaryFor(cell) : '';
      if (weekBox.textContent !== text) weekBox.textContent = text;
    }

    // ---------- hover highlight ----------
    function clearHover() {
      if (!S.hoverCell) return;
      grid.classList.remove('is-hovering');
      var hl = grid.querySelectorAll('.is-hl');
      for (var i = 0; i < hl.length; i++) hl[i].classList.remove('is-hl');
      S.hoverCell = null;
    }
    function setHover(cell) {
      if (!CFG.hover_highlight) return;
      if (S.hoverCell === cell) return;
      clearHover();
      S.hoverCell = cell;
      if (!cell) return;
      var col = S.byCol[Number(cell.dataset.wi)] || [];
      var row = S.byRow[Number(cell.dataset.row)] || [];
      grid.classList.add('is-hovering');
      for (var i = 0; i < col.length; i++) col[i].classList.add('is-hl');
      for (var j = 0; j < row.length; j++) row[j].classList.add('is-hl');
    }

    // ---------- focus / range ----------
    function clearFocus() {
      var f = grid.querySelectorAll('.is-focus');
      for (var i = 0; i < f.length; i++) f[i].classList.remove('is-focus');
      var s = statsBox.querySelectorAll('.ccal-stat.is-active');
      for (var j = 0; j < s.length; j++) s[j].classList.remove('is-active');
      S.focus = null;
    }
    function cellsBetween(from, to) {
      if (from > to) { var tmp = from; from = to; to = tmp; }
      var out = [];
      for (var i = 0; i < S.cells.length; i++) {
        var d = S.cells[i].dataset.date;
        if (d >= from && d <= to) out.push(S.cells[i]);
      }
      return out;
    }
    function focusCells(cells) {
      clearFocus();
      if (!cells || !cells.length) return;
      for (var i = 0; i < cells.length; i++) cells[i].classList.add('is-focus');
      if (S.view === 'heatmap') scrollToCell(cells[0]);
    }
    function focusStat(box, item) {
      if (!item || !item.focus) return;
      var f = item.focus;
      var cells = [];
      if (f.type === 'range') cells = cellsBetween(f.from, f.to);
      else if (f.type === 'date') cells = S.byDate[f.date] ? [S.byDate[f.date]] : [];
      else if (f.type === 'row') cells = S.byRow[f.dow] || [];
      if (!cells.length) return;
      focusCells(cells);
      box.classList.add('is-active');
      S.focus = item.key;
    }

    function clearRange() {
      if (!S.range) return;
      var r = grid.querySelectorAll('.is-range');
      for (var i = 0; i < r.length; i++) r[i].classList.remove('is-range');
      S.range = null;
      rangeBox.hidden = true;
      rangeBox.textContent = '';
    }
    function applyRange(a, b) {
      var from = a <= b ? a : b;
      var to = a <= b ? b : a;
      var cells = S.cells.slice(from, to + 1);
      var prev = grid.querySelectorAll('.is-range');
      for (var i = 0; i < prev.length; i++) prev[i].classList.remove('is-range');
      var total = 0;
      for (var j = 0; j < cells.length; j++) {
        cells[j].classList.add('is-range');
        total += Number(cells[j].dataset.count) || 0;
      }
      if (!cells.length) return;
      S.range = { from: from, to: to, count: total, days: cells.length };
      rangeBox.textContent = t('range.summary', {
        from: fmtShort(cells[0].dataset.date),
        to: fmtShort(cells[cells.length - 1].dataset.date),
        days: cells.length,
        n: num(total),
        avg: (total / cells.length).toFixed(1)
      });
      rangeBox.hidden = false;
    }

    // ---------- keyboard inside the grid ----------
    function setActive(index) {
      if (!S.cells.length) return;
      index = Math.max(0, Math.min(S.cells.length - 1, index));
      if (S.activeIndex >= 0 && S.cells[S.activeIndex]) S.cells[S.activeIndex].classList.remove('is-cursor');
      S.activeIndex = index;
      var cell = S.cells[index];
      cell.classList.add('is-cursor');
      scrollToCell(cell);
      var rect = cell.getBoundingClientRect();
      showTipFor(cell, rect.left + rect.width / 2, rect.top);
      updateWeekBox(cell);
    }

    // ---------- events: grid ----------
    function cellFrom(target) {
      return target && target.closest ? target.closest('.ccal-cell[data-date]') : null;
    }
    grid.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var cell = cellFrom(e.target);
      if (!cell) return;
      setHover(cell);
      showTipFor(cell, e.clientX, e.clientY);
      updateWeekBox(cell);
      if (S.drag) applyRange(S.drag.start, S.cells.indexOf(cell));
    });
    grid.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var cell = cellFrom(e.target);
      if (!cell) return;
      showTipFor(cell, e.clientX, e.clientY);
      if (S.drag) {
        var idx = S.cells.indexOf(cell);
        if (idx !== S.range || S.drag.moved !== true) {
          S.drag.moved = S.drag.moved || idx !== S.drag.start;
          applyRange(S.drag.start, idx);
        }
      }
    });
    grid.addEventListener('pointerleave', function () {
      clearHover();
      hideTip();
      updateWeekBox(null);
    });

    grid.addEventListener('pointerdown', function (e) {
      var cell = cellFrom(e.target);
      if (!cell) return;
      if (e.pointerType === 'touch') {
        showTipFor(cell, e.clientX, e.clientY);
        updateWeekBox(cell);
        return;
      }
      if (CFG.range_select && e.button === 0) {
        S.drag = { start: S.cells.indexOf(cell), moved: false };
        applyRange(S.drag.start, S.drag.start);
      }
    });
    function endDrag() {
      if (!S.drag) return;
      if (S.drag.moved) S.suppressClick = true;
      S.drag = null;
    }
    grid.addEventListener('pointerup', endDrag);
    document.addEventListener('pointerup', endDrag);
    grid.addEventListener('pointercancel', function () { S.drag = null; });

    grid.addEventListener('click', function (e) {
      var cell = cellFrom(e.target);
      if (!cell) return;
      if (S.suppressClick) { S.suppressClick = false; return; }
      if (S.range && S.range.days > 1) { return; }
      if (CFG.click_to_github) {
        window.open('https://github.com/' + encodeURIComponent(user) + '?tab=overview&from=' + cell.dataset.date + '&to=' + cell.dataset.date, '_blank', 'noopener');
      }
    });

    // touch: tap elsewhere hides tooltip / range
    document.addEventListener('pointerdown', function (e) {
      if (card.contains(e.target)) return;
      hideTip();
      clearRange();
      clearHover();
      clearFocus();
    });

    grid.addEventListener('focus', function () {
      if (!S.cells.length) return;
      setActive(S.activeIndex >= 0 ? S.activeIndex : S.cells.length - 1);
    });
    grid.addEventListener('blur', function () {
      if (S.activeIndex >= 0 && S.cells[S.activeIndex]) S.cells[S.activeIndex].classList.remove('is-cursor');
      hideTip();
      updateWeekBox(null);
    });
    grid.addEventListener('keydown', function (e) {
      if (!CFG.keyboard) return;
      var cells = S.cells;
      if (!cells.length) return;
      var map = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
      if (e.key in map) {
        e.preventDefault();
        setActive(S.activeIndex + map[e.key]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setActive(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setActive(cells.length - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (cells[S.activeIndex]) cells[S.activeIndex].click();
      } else if (e.key === 'Escape') {
        hideTip();
        clearRange();
        clearFocus();
      }
    });

    // months click
    months.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.ccal-month[data-month]') : null;
      if (!btn || !S.cells.length) return;
      var month = Number(btn.dataset.month);
      var year = Number(btn.dataset.year);
      var matched = [];
      for (var i = 0; i < S.cells.length; i++) {
        var d = parseDate(S.cells[i].dataset.date);
        if (d.getMonth() === month && d.getFullYear() === year) matched.push(S.cells[i]);
      }
      if (!matched.length) return;
      focusCells(matched);
      scrollToCell(matched[0]);
    });

    // bars hover
    bars.addEventListener('pointerover', function (e) {
      var col = e.target.closest ? e.target.closest('.ccal-bar-col') : null;
      if (!col || !CFG.tooltip) return;
      placeTip('<strong>' + t('bar.tip', { month: col.dataset.label || MONTHS[Number(col.dataset.month)], n: num(col.dataset.sum) }) + '</strong>', e.clientX, e.clientY);
    });
    bars.addEventListener('pointerleave', hideTip);

    // stats interactions
    statsBox.addEventListener('click', function (e) {
      var box = e.target.closest ? e.target.closest('.ccal-stat[data-key]') : null;
      if (!box || !box.classList.contains('is-clickable')) return;
      var item = null;
      for (var i = 0; i < S.statItems.length; i++) if (S.statItems[i].key === box.dataset.key) item = S.statItems[i];
      if (box.classList.contains('is-active')) { clearFocus(); return; }
      focusStat(box, item);
    });
    statsBox.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var box = e.target.closest ? e.target.closest('.ccal-stat[data-key]') : null;
      if (!box || !box.classList.contains('is-clickable')) return;
      e.preventDefault();
      box.click();
    });

    // view buttons
    viewsBox.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.ccal-view-btn') : null;
      if (!btn) return;
      setView(btn.dataset.view);
      log('view → ' + btn.dataset.view);
    });

    // today
    if (todayBtn) {
      todayBtn.addEventListener('click', function () {
        if (S.view !== 'heatmap') setView('heatmap');
        var today = fmtDate(new Date());
        var cell = S.byDate[today];
        if (!cell) { cell = S.cells[S.cells.length - 1]; }
        if (cell) {
          focusCells([cell]);
          scrollToCell(cell);
          showTipFor(cell, cell.getBoundingClientRect().left, cell.getBoundingClientRect().top);
        }
      });
    }

    // share
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        if (!S.stats) return;
        var st = S.stats;
        var pastYear = S.year !== null && S.year < new Date().getFullYear();
        var text = pastYear
          ? t('share.textYear', { year: S.year, total: num(st.total), longest: st.longest.len })
          : t('share.text', { total: num(st.total), current: st.current.len, longest: st.longest.len });
        var url = location.href.split('#')[0];
        var mode = CFG.share_mode || 'auto';
        var wantNative = mode === 'native' || (mode === 'auto' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        if (wantNative && navigator.share) {
          navigator.share({ title: titleText, text: text, url: url })['catch'](function () { /* user cancelled */ });
          return;
        }
        copyText(text + ' ' + url).then(function (ok) {
          showToast(ok ? t('share.copied') : t('share.failed'));
        });
      });
    }

    // refresh
    refreshBtn.addEventListener('click', refresh);

    if (prevYearBtn) prevYearBtn.addEventListener('click', function () { stepYear(-1); });
    if (nextYearBtn) nextYearBtn.addEventListener('click', function () { stepYear(1); });

    // window events
    window.addEventListener('scroll', hideTip, { passive: true });
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      hideTip();
      clearTimeout(resizeTimer);
      resizeTimer = later(function () { updateScrollable(); }, 150);
    });

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { updateScrollable(); });
      ro.observe(inner);
    }

    // follow-theme accent
    if (CFG.colors.follow_theme) {
      resolveAccent(card);
      if (window.MutationObserver) {
        var mo = new MutationObserver(function () { resolveAccent(card); });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
      }
    }

    // keep "updated N min ago" fresh
    setInterval(function () { if (S.ts) renderMeta(); }, 30000);

    // restore remembered view
    if (CFG.remember_view && CFG.views.length > 1) {
      try {
        var saved = localStorage.getItem('ccal:view:' + user);
        if (saved && CFG.views.indexOf(saved) !== -1) S.view = saved;
      } catch (e) { /* ignore */ }
    }

    // ---------- insert into the page ----------
    if (opts.replaceEl) {
      opts.replaceEl.parentNode.replaceChild(card, opts.replaceEl);
    } else if (opts.position === 'append') {
      opts.host.appendChild(card);
    } else if (opts.position === 'after') {
      opts.host.parentNode.insertBefore(card, opts.host.nextSibling);
    } else {
      opts.host.insertBefore(card, opts.host.firstChild);
    }

    setView(S.view, true);
    renderYearLabel();

    // ---------- lazy load ----------
    var start = function () { load(false); };
    // A hidden tab (Ctrl+click, prerender) gets no IntersectionObserver
    // callbacks, so don't wait: load right away, the data is ready when the
    // user switches to the tab.
    var canObserve = CFG.lazy && 'IntersectionObserver' in window && document.visibilityState !== 'hidden';
    if (CFG.lazy && CFG.skeleton && canObserve) renderSkeleton();
    if (canObserve) {
      var margin = typeof CFG.lazy === 'string' ? CFG.lazy : '200px';
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            io.disconnect();
            log('enter viewport → load');
            start();
            break;
          }
        }
      }, { rootMargin: margin });
      io.observe(card);
    } else {
      start();
    }

    // hotkeys (once, on the first card)
    if (!hotkeysBound && CFG.hotkeys) {
      hotkeysBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
        var target = e.target || {};
        var tag = (target.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
        if (e.key === 't') {
          if (todayBtn) todayBtn.click();
        } else if (e.key === 'r') {
          refresh();
        } else if (e.key === '[' || e.key === ']') {
          stepYear(e.key === '[' ? -1 : 1);
        }
      });
    }

    return {
      card: card,
      user: user,
      refresh: refresh,
      load: load,
      setView: setView,
      stepYear: stepYear,
      state: S,
      isHome: mode === 'home'
    };
  }

  function iconBtn(kind, title, path) {
    var btn = el('button', 'ccal-icon ccal-icon-' + kind);
    btn.type = 'button';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="' + path + '"/></svg>';
    return btn;
  }

  function copyText(text) {
    function legacy() {
      return new Promise(function (resolve) {
      try {
        var ta = el('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        resolve(ok);
      } catch (e) { resolve(false); }
      });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, legacy);
    }
    return legacy();
  }

  // ============================== boot ==============================
  var instances = [];

  function isHome(root) {
    var path = location.pathname;
    var base = root || '/';
    if (base.slice(-1) !== '/') base += '/';
    return path === base || path === base + 'index.html' || path === base + 'index.htm';
  }

  function parseTagOpts(elNode) {
    var out = {};
    ['user', 'view', 'year', 'title'].forEach(function (key) {
      var v = elNode.getAttribute('data-ccal-' + key);
      if (v !== null && v !== '') out[key] = v;
    });
    return out;
  }

  function boot() {
    injectPaletteStyle();
    var users = (CFG.users && CFG.users.length) ? CFG.users : (CFG.user ? [CFG.user] : []);

    // 1) tag placeholders (any page)
    var placeholders = document.querySelectorAll('[data-ccal-tag]');
    Array.prototype.forEach.call(placeholders, function (node) {
      var tagOpts = parseTagOpts(node);
      var user = tagOpts.user || users[0];
      if (!user) return;
      var inst = createCard({ user: user, mode: 'tag', tagOpts: tagOpts, replaceEl: node });
      instances.push(inst);
      if (tagOpts.view && CFG.views.indexOf(tagOpts.view) !== -1) inst.setView(tagOpts.view);
    });

    // 2) auto mount (home page, or every page when home_only is false)
    var auto = isHome(CFG.root) || !CFG.home_only;
    if (!auto) {
      log('not the home page and home_only is on → skip auto mount');
      return;
    }
    var host = document.querySelector(CFG.mount);
    if (!host) {
      if (!instances.length) log('mount target not found: ' + CFG.mount);
      return;
    }
    if (host.querySelector('.ccal-card')) {
      log('already mounted');
      return;
    }
    if (!users.length) {
      warn('no user configured — set `contribution_calendar.user`');
      return;
    }
    if (users.length === 1) {
      log('mount · ' + users[0]);
      instances.push(createCard({ user: users[0], host: host, position: CFG.position, mode: 'home' }));
    } else {
      var wrap = el('div', 'ccal-multi');
      var created = users.map(function (user) {
        var inst = createCard({ user: user, host: wrap, position: 'append', mode: 'home' });
        return inst;
      });
      if (CFG.position === 'append') host.appendChild(wrap);
      else if (CFG.position === 'after') host.parentNode.insertBefore(wrap, host.nextSibling);
      else host.insertBefore(wrap, host.firstChild);
      created.forEach(function (i) { instances.push(i); });
    }
  }

  function start() {
    log('boot', { locale: LOCALE, users: CFG.users, user: CFG.user, debug: DEBUG, view: CFG.default_view });
    try {
      boot();
    } catch (err) {
      warn('boot failed', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.ContributionCalendar = {
    version: CFG.version || '0.0.0',
    instances: instances,
    mount: start,
    config: CFG
  };
})();
