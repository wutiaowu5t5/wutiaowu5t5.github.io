/*
 * @Description: GitHub 贡献日历 v2（自研实现，不依赖 hexo-githubcalendar 插件）
 * @Author: 5t5
 * @Time: 2026-12-31
 *
 * 设计要点（旧版是 canvas 手绘 371 个方块 + 运行时注入 <style>，见 _githubcalendar.legacy.js）：
 *  1. DOM + CSS Grid：排版、DPR、resize、横向滚动全部交给浏览器，不用 ResizeObserver 重绘
 *  2. 颜色走 CSS 变量：明暗模式切换只改 [data-theme] 上的变量，不用 MutationObserver 重画
 *  3. 骨架屏 → 数据到了按列渐入；prefers-reduced-motion 下自动关掉动画
 *  4. 两个数据源自动切换（circle-api → jogruber），localStorage 缓存 30 分钟（先显示旧的再后台刷新）
 *  5. 交互：鼠标/触屏 tooltip 跟随、键盘方向键逐格浏览、回车打开 GitHub 对应日期、↻ 强制刷新
 *  6. 统计：过去一年 / 近 30 天 / 近 7 天 / 当前连续 / 最长连续 / 最活跃一天
 *  7. 调试：在控制台执行 localStorage.GHC_DEBUG=1 后刷新（或 URL 加 ?ghc_debug）会打印全链路日志
 *
 * 想把它抽成独立 Hexo 插件时：CONFIG 换成读 hexo 配置即可，其余文件零依赖。
 */
(() => {
  'use strict';

  // ============================== 配置 ==============================
  const CONFIG = {
    user: 'wutiaowu5t5',
    timeout: 8000,
    cacheKey: 'ghc:cache:v2',
    cacheTTL: 30 * 60 * 1000, // 30 分钟
    mountSelector: '#recent-posts',
    homePath: /^\/(index\.html)?$/,
    // 按顺序尝试，前一个失败（超时 / 非 2xx / 数据格式不对）自动换下一个
    providers: [
      {
        name: 'circle-api',
        url: (user) => `https://hexo-circle-of-friends-api-jade.vercel.app/api?user=${encodeURIComponent(user)}`,
        // { contributions: [[{date,count}...7], ...] } —— 按周分组
        parse: (json) => {
          const weeks = json?.contributions;
          if (!Array.isArray(weeks)) throw new Error('unexpected payload: contributions is not array');
          return weeks.flat().filter(Boolean).map((d) => ({ date: d.date, count: Number(d.count) || 0, level: d.level }));
        },
      },
      {
        name: 'jogruber',
        url: (user) => `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(user)}?y=last`,
        // { contributions: [{date,count,level}] } —— 扁平数组
        parse: (json) => {
          const days = json?.contributions;
          if (!Array.isArray(days)) throw new Error('unexpected payload: contributions is not array');
          return days.filter(Boolean).map((d) => ({ date: d.date, count: Number(d.count) || 0, level: d.level }));
        },
      },
    ],
  };

  // ============================== 调试日志 ==============================
  const DEBUG = (() => {
    try {
      if (window.__ghcDebug) return true;
      if (new URLSearchParams(location.search).has('ghc_debug')) return true;
      return localStorage.getItem('GHC_DEBUG') === '1';
    } catch {
      return false;
    }
  })();
  const T0 = performance.now();
  const stamp = () => `+${Math.round(performance.now() - T0)}ms`;
  const log = (...args) => DEBUG && console.log(`%c[ghc ${stamp()}]`, 'color:#2188ff', ...args);
  const warn = (...args) => console.warn(`[ghc ${stamp()}]`, ...args);

  // ============================== 常量 & 小工具 ==============================
  const MONTH_NAMES = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];
  const WEEKDAYS_SHOWN = [1, 3, 5]; // 在左边显示 一 / 三 / 五（0=周日）

  const h = (tag, className, props) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (props) Object.assign(node, props);
    return node;
  };

  const parseDate = (str) => new Date(`${str}T00:00:00`);
  const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fmtHuman = (str) => {
    const d = parseDate(str);
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${WEEKDAY_LABELS[d.getDay()]}`;
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ============================== 数据层 ==============================
  const normalize = (raw) => {
    // 按日期排序、去重（同一日期只留一条）
    const map = new Map();
    for (const d of raw) {
      if (!d?.date) continue;
      const prev = map.get(d.date);
      map.set(d.date, { date: d.date, count: (prev?.count || 0) + (Number(d.count) || 0), level: d.level ?? prev?.level });
    }
    const days = [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
    log(`normalize: ${raw.length} 条原始记录 → ${days.length} 天`, { first: days[0]?.date, last: days.at(-1)?.date });
    return days;
  };

  async function fetchProvider(provider) {
    const url = provider.url(CONFIG.user);
    const started = performance.now();
    log(`fetch ← ${provider.name}`, url);
    const res = await fetch(url, {
      signal: AbortSignal.timeout ? AbortSignal.timeout(CONFIG.timeout) : undefined,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const days = normalize(provider.parse(json));
    if (!days.length) throw new Error('empty contributions');
    log(`fetch ✓ ${provider.name} 用时 ${Math.round(performance.now() - started)}ms，共 ${days.length} 天`);
    return days;
  }

  async function fetchAll() {
    let lastErr;
    for (const provider of CONFIG.providers) {
      try {
        const days = await fetchProvider(provider);
        return { days, provider: provider.name };
      } catch (err) {
        warn(`数据源 ${provider.name} 失败：`, err?.message || err);
        lastErr = err;
      }
    }
    throw lastErr || new Error('all providers failed');
  }

  const readCache = () => {
    try {
      const cached = JSON.parse(localStorage.getItem(CONFIG.cacheKey) || 'null');
      if (!cached?.days?.length) return null;
      const age = Date.now() - cached.ts;
      log(`cache ${age < CONFIG.cacheTTL ? '命中(新鲜)' : '命中(过期)'}，年龄 ${Math.round(age / 1000)}s，${cached.days.length} 天`);
      return { ...cached, fresh: age < CONFIG.cacheTTL };
    } catch {
      return null;
    }
  };

  const writeCache = (days, provider) => {
    try {
      localStorage.setItem(CONFIG.cacheKey, JSON.stringify({ ts: Date.now(), days, provider }));
    } catch {
      /* 存储不可用就算了 */
    }
  };

  // 把扁平的天数数组切成 53 列 × 7 行（列 = 周，按周日开头对齐）
  function buildWeeks(days) {
    const offset = parseDate(days[0].date).getDay(); // 第一天是周几
    const weeks = [];
    let col = [];
    for (let i = 0; i < offset; i++) col.push(null);
    for (const day of days) {
      col.push(day);
      if (col.length === 7) {
        weeks.push(col);
        col = [];
      }
    }
    if (col.length) {
      while (col.length < 7) col.push(null);
      weeks.push(col);
    }
    return weeks;
  }

  // ============================== 统计 ==============================
  function computeStats(days) {
    const sum = (arr) => arr.reduce((s, d) => s + (d?.count || 0), 0);
    const { current, longest, longestEnd } = (() => {
      let longestRun = 0;
      let run = 0;
      let longestEnd = days[0]?.date || '';
      for (const d of days) {
        run = d.count > 0 ? run + 1 : 0;
        if (run > longestRun) {
          longestRun = run;
          longestEnd = d.date;
        }
      }
      // 今天还没提交不算断：从昨天开始往回数
      let i = days.length - 1;
      if (i >= 0 && days[i].count === 0) i--;
      let cur = 0;
      while (i >= 0 && days[i].count > 0) {
        cur++;
        i--;
      }
      return { current: cur, longest: longestRun, longestEnd };
    })();

    const best = days.reduce((a, b) => (b.count > (a?.count || 0) ? b : a), days[0]);
    const stats = {
      total: sum(days),
      last30: sum(days.slice(-30)),
      last7: sum(days.slice(-7)),
      current,
      longest,
      longestEnd,
      best,
    };
    log('stats', stats);
    return stats;
  }

  // 有 level 用 level，没有就按相对最大值分 4 档
  function levelOf(day, max) {
    if (!day || !day.count) return 0;
    if (Number.isInteger(day.level) && day.level > 0) return Math.min(4, day.level);
    const ratio = max > 0 ? day.count / max : 0;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }

  // ============================== 视图 ==============================
  const refs = {};

  function mount() {
    if (!CONFIG.homePath.test(location.pathname)) {
      log('非首页，跳过挂载', location.pathname);
      return null;
    }
    const host = document.querySelector(CONFIG.mountSelector);
    if (!host) {
      log('找不到挂载点', CONFIG.mountSelector);
      return null;
    }
    if (host.querySelector('.ghc-card')) {
      log('已经挂过了，跳过');
      return null;
    }

    log('开始挂载', { host: host.id || host.className });

    const card = h('article', 'ghc-card');
    card.dataset.state = 'loading';

    // 头部：标题 + 用户名 + 刷新
    const head = h('header', 'ghc-head');
    const title = h('div', 'ghc-title');
    title.innerHTML = `<span class="ghc-title-text">提交日历</span><a class="ghc-user" href="https://github.com/${esc(CONFIG.user)}" target="_blank" rel="noopener">@${esc(CONFIG.user)}</a>`;
    const refresh = h('button', 'ghc-refresh', { type: 'button', title: '刷新数据', html: '' });
    refresh.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8Z"/></svg>';
    refresh.setAttribute('aria-label', '刷新贡献数据');
    head.append(title, refresh);

    // 滚动容器（窄屏横向滚动）
    const scroll = h('div', 'ghc-scroll');
    const inner = h('div', 'ghc-inner');
    const months = h('div', 'ghc-months');
    months.setAttribute('aria-hidden', 'true');
    const body = h('div', 'ghc-body');
    const daysCol = h('div', 'ghc-days');
    daysCol.setAttribute('aria-hidden', 'true');
    WEEKDAYS_SHOWN.forEach((dow) => {
      const s = h('span', '', { textContent: WEEKDAY_LABELS[dow] });
      s.style.gridRow = String(dow + 1);
      daysCol.append(s);
    });
    const grid = h('div', 'ghc-grid');
    grid.setAttribute('role', 'img');
    grid.tabIndex = 0;
    body.append(daysCol, grid);
    inner.append(months, body);
    scroll.append(inner);

    // 图例 + 数据来源
    const legend = h('div', 'ghc-legend');
    legend.innerHTML =
      '<span class="ghc-legend-label">Less</span>' +
      [0, 1, 2, 3, 4].map((l) => `<i class="ghc-swatch" data-lvl="${l}"></i>`).join('') +
      '<span class="ghc-legend-label">More</span>';

    // 统计卡
    const statsBox = h('div', 'ghc-stats');

    // 提示条（错误 / 过期）
    const notice = h('div', 'ghc-notice', { hidden: true });

    card.append(head, scroll, legend, notice, statsBox);
    host.prepend(card);

    // 全局唯一的 tooltip
    let tip = document.querySelector('.ghc-tip');
    if (!tip) {
      tip = h('div', 'ghc-tip', { hidden: true });
      document.body.append(tip);
    }

    notice.addEventListener('click', onNoticeClick);
    notice.title = '点击重试';

    Object.assign(refs, { card, months, grid, statsBox, notice, tip, refresh, scroll });

    // 内容比容器宽时给右侧加淡出提示（窄屏横向滚动）
    const updateScrollable = () => scroll.classList.toggle('is-scrollable', scroll.scrollWidth > scroll.clientWidth + 1);

    // 事件
    refresh.addEventListener('click', () => {
      log('用户手动刷新');
      refresh.classList.add('is-spinning');
      load({ force: true }).finally(() => refresh.classList.remove('is-spinning'));
    });
    bindGridEvents();
    refs.updateScrollable = updateScrollable;
    updateScrollable();

    // 样式是异步到的（all.css 用 media="defer" 延迟生效），所以光在渲染后量一次不够：
    // 用 ResizeObserver 盯住滚动容器，样式/宽度一变化就重算要不要显示右侧淡出
    if (window.ResizeObserver) {
      // 观察内容本身（.ghc-inner）：样式到位 / 换数据时它的大小会变，滚动容器的外框不会
      refs.scrollObserver = new ResizeObserver(updateScrollable);
      refs.scrollObserver.observe(inner);
    }
    return card;
  }

  // ---------- 网格渲染 ----------
  function renderGrid(days) {
    const weeks = buildWeeks(days);
    const max = days.reduce((m, d) => Math.max(m, d.count), 0);
    log(`render: ${weeks.length} 列 × 7 行，最大单日 ${max} 次`);

    // 月份标签：哪一周里包含了某月的 1 号，就在那一列顶上标月份
    const monthLabels = new Array(weeks.length).fill('');
    let lastMonth = -1;
    weeks.forEach((week, wi) => {
      for (const day of week) {
        if (!day) continue;
        const d = parseDate(day.date);
        if (d.getDate() === 1 && d.getMonth() !== lastMonth) {
          monthLabels[wi] = MONTH_NAMES[d.getMonth()];
          lastMonth = d.getMonth();
          break;
        }
      }
    });
    // 第一列没有 1 号时，用第一天的月份补一个，别让顶上光头
    if (!monthLabels.some(Boolean)) monthLabels[0] = MONTH_NAMES[parseDate(days[0].date).getMonth()];

    const monthFrag = document.createDocumentFragment();
    monthLabels.forEach((label) => {
      const cell = h('span', 'ghc-month', { textContent: label });
      if (label) cell.style.visibility = 'visible';
      monthFrag.append(cell);
    });
    refs.months.replaceChildren(monthFrag);

    // 格子：按「列优先」顺序铺进 grid-auto-flow: column
    const gridFrag = document.createDocumentFragment();
    const today = fmtDate(new Date());
    const cells = [];
    weeks.forEach((week, wi) => {
      week.forEach((day) => {
        const cell = h('i', 'ghc-cell');
        if (!day) {
          cell.classList.add('is-empty');
          cell.setAttribute('aria-hidden', 'true');
        } else {
          const lvl = levelOf(day, max);
          cell.dataset.date = day.date;
          cell.dataset.count = String(day.count);
          cell.dataset.lvl = String(lvl);
          cell.style.setProperty('--d', `${wi * 14}ms`); // 渐入延迟按列递增
          if (day.count > 0) cell.classList.add('is-active');
          if (day.date === today) cell.classList.add('is-today');
          cell.setAttribute('aria-hidden', 'true');
          cells.push(cell);
        }
        gridFrag.append(cell);
      });
    });
    const cellCount = gridFrag.childNodes.length;
    refs.grid.replaceChildren(gridFrag);
    refs.months.style.setProperty('--weeks', String(weeks.length));
    refs.grid.dataset.weeks = String(weeks.length);
    log(`DOM 写入完成：${cellCount} 个格子，其中 ${cells.length} 天有数据`);

    // 无障碍描述
    const stats = computeStats(days);
    refs.grid.setAttribute(
      'aria-label',
      `过去一年 GitHub 提交日历，共 ${stats.total} 次提交，当前连续 ${stats.current} 天`
    );

    refs.cells = [...refs.grid.querySelectorAll('.ghc-cell[data-date]')];
    refs.card.dataset.state = 'ready';
    renderStats(stats, days);
    refs.updateScrollable?.();
  }

  function renderStats(stats, days) {
    const num = (n) => Number(n).toLocaleString();
    const perDay = (n, v) => (n > 0 ? `日均 ${(v / n).toFixed(1)} 次` : '');
    const items = [
      { label: '过去一年', value: num(stats.total), hint: `${days[0].date.replace(/-/g, '.')} → ${days.at(-1).date.replace(/-/g, '.')}` },
      { label: '近 30 天', value: num(stats.last30), hint: perDay(30, stats.last30) },
      { label: '近 7 天', value: num(stats.last7), hint: perDay(7, stats.last7) },
      { label: '当前连续', value: `${stats.current} 天`, hint: stats.current > 0 ? '继续保持' : '今天还没动静' },
      { label: '最长连续', value: `${stats.longest} 天`, hint: stats.longestEnd ? `截至 ${stats.longestEnd}` : '' },
      {
        label: '最活跃一天',
        value: stats.best?.count ? `${stats.best.count} 次` : '—',
        hint: stats.best?.count ? stats.best.date : '',
      },
    ];
    refs.statsBox.replaceChildren(
      ...items.map(({ label, value, hint }) => {
        const box = h('div', 'ghc-stat');
        box.innerHTML = `<span class="ghc-stat-label">${esc(label)}</span><span class="ghc-stat-value">${esc(value)}</span>${hint ? `<span class="ghc-stat-hint">${esc(hint)}</span>` : ''}`;
        return box;
      })
    );
  }

  // ---------- tooltip & 键盘 ----------
  function showTip(cell, x, y) {
    const tip = refs.tip;
    if (!tip || !cell) return;
    const count = Number(cell.dataset.count) || 0;
    tip.innerHTML =
      `<strong>${count} 次提交</strong>` +
      `<span>${esc(fmtHuman(cell.dataset.date))}</span>` +
      `<em>点击在 GitHub 查看</em>`;
    tip.hidden = false;
    // 先放上去再量尺寸，超出视口就翻到另一边
    const { offsetWidth: w, offsetHeight: hh } = tip;
    const left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
    const top = y - hh - 14 < 8 ? y + 18 : y - hh - 14;
    tip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }
  const hideTip = () => {
    if (refs.tip) refs.tip.hidden = true;
  };

  let activeIndex = -1;
  const setActive = (i) => {
    const cells = refs.cells || [];
    if (!cells.length) return;
    i = Math.max(0, Math.min(cells.length - 1, i));
    cells[activeIndex]?.classList.remove('is-cursor');
    activeIndex = i;
    const cell = cells[i];
    cell.classList.add('is-cursor');
    const rect = cell.getBoundingClientRect();
    showTip(cell, rect.left + rect.width / 2, rect.top);
  };

  function bindGridEvents() {
    const grid = refs.grid;

    // 鼠标 / 触屏：事件委托，只在格子上生效
    grid.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const cell = e.target.closest('.ghc-cell[data-date]');
      if (cell) showTip(cell, e.clientX, e.clientY);
    });
    grid.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const cell = e.target.closest('.ghc-cell[data-date]');
      if (cell) showTip(cell, e.clientX, e.clientY);
    });
    grid.addEventListener('pointerleave', hideTip);
    grid.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.ghc-cell[data-date]');
      if (!cell) return;
      if (e.pointerType === 'touch') showTip(cell, e.clientX, e.clientY);
    });
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('.ghc-grid')) hideTip();
    });

    // 点击格子 → 跳到 GitHub 对应日期的贡献记录
    grid.addEventListener('click', (e) => {
      const cell = e.target.closest('.ghc-cell[data-date]');
      if (!cell) return;
      const from = cell.dataset.date;
      const to = from;
      window.open(`https://github.com/${CONFIG.user}?tab=overview&from=${from}&to=${to}`, '_blank', 'noopener');
    });

    // 键盘：方向键逐格，Home/End 到首尾，回车打开
    grid.addEventListener('focus', () => {
      if (!refs.cells?.length) return;
      setActive(activeIndex >= 0 ? activeIndex : refs.cells.length - 1);
    });
    grid.addEventListener('blur', () => {
      refs.cells?.[activeIndex]?.classList.remove('is-cursor');
      hideTip();
    });
    grid.addEventListener('keydown', (e) => {
      const cells = refs.cells || [];
      if (!cells.length) return;
      const map = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
      if (e.key in map) {
        e.preventDefault();
        setActive(activeIndex + map[e.key]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setActive(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setActive(cells.length - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cells[activeIndex]?.click();
      } else if (e.key === 'Escape') {
        hideTip();
      }
    });
    window.addEventListener('scroll', hideTip, { passive: true });
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      hideTip();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => refs.updateScrollable?.(), 150);
    });
  }

  // ============================== 加载流程 ==============================
  let loading = false;

  // 提示条点击也能重试（提示里说“点 ↻”，但直接点提示条更顺手）
  function onNoticeClick() {
    if (refs.notice?.dataset.kind === 'error') refs.refresh?.click();
  }

  function setNotice(text, kind) {
    const n = refs.notice;
    if (!n) return;
    if (!text) {
      n.hidden = true;
      n.textContent = '';
      return;
    }
    n.hidden = false;
    n.dataset.kind = kind || 'info';
    n.innerHTML = esc(text);
  }

  function renderSkeleton() {
    // 先铺一层空壳，卡片高度一开始就定住，不会到数据来了再跳
    refs.card.dataset.state = 'loading';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 53 * 7; i++) frag.append(h('i', 'ghc-cell is-skeleton'));
    refs.grid.replaceChildren(frag);
    refs.months.replaceChildren(...Array.from({ length: 53 }, () => h('span', 'ghc-month')));
    refs.statsBox.replaceChildren(
      ...Array.from({ length: 6 }, () => h('div', 'ghc-stat is-skeleton'))
    );
    log('骨架屏已渲染');
  }

  async function load({ force = false } = {}) {
    if (loading) return;
    loading = true;
    try {
      const cached = force ? null : readCache();
      if (cached?.fresh) {
        renderGrid(cached.days);
        setNotice('');
        log('使用新鲜缓存渲染，跳过请求');
        return;
      }
      if (cached) {
        // 先渲染旧数据，再后台更新（stale-while-revalidate）
        renderGrid(cached.days);
        setNotice('数据来自本地缓存，正在后台更新…', 'info');
      } else {
        renderSkeleton();
        setNotice('');
      }

      const started = performance.now();
      const { days, provider } = await fetchAll();
      writeCache(days, provider);
      renderGrid(days);
      setNotice('');
      log(`加载完成：${days.length} 天，来源 ${provider}，总耗时 ${Math.round(performance.now() - started)}ms`);
    } catch (err) {
      warn('加载失败：', err);
      if (refs.card && !refs.card.querySelector('.ghc-cell[data-date]')) {
        renderSkeleton();
        refs.card.dataset.state = 'error';
      }
      setNotice('提交数据加载失败，点右上角 ↻ 重试', 'error');
    } finally {
      loading = false;
    }
  }

  // ============================== 启动 ==============================
  const start = () => {
    log('启动', { user: CONFIG.user, debug: DEBUG, path: location.pathname });
    if (!mount()) return;
    load();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  // 兼容旧入口（万一还有地方调 GithubCalendar(...)），以及给控制台留个手动入口
  window.GithubCalendar = () => start();
  window.GHC = { mount, load, config: CONFIG, version: '2.0.0' };
  log('脚本已就绪，window.GHC 可用');
})();
