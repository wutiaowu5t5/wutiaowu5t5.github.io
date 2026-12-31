/*
 * @Description: GitHub 贡献日历（Zfour/hexo-github-calendar@1.21 的本地 fork + 修复）
 * @Author: 5t5
 * @Time: 2024/1/2（原版）；2026-12-30 修复 dpr / 暗色格子 / onscroll 覆盖；2026-12-31 重构语法
 *
 * 入口：window.GithubCalendar(apiUrl, color, user)，由 githubcalendar_html 里的内联脚本调用。
 * 2026-12-31 重构：去掉一大堆隐式全局变量（git_data / width / height / lastweek / html / style 等
 * 原来都没声明，靠「漏写 var」挂在 window 上），全部改成闭包内变量；tooltip 命中检测从
 * 每次 mousemove 遍历 371 个格子改成一次索引计算；模板字符串拼 HTML。
 * 行为、像素尺寸、颜色、tooltip 位置都与改前一致。
 */
(() => {
  'use strict';

  const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

  const STYLE = `<style>#github_container{text-align:center;margin:0 auto;width:100%;display:flex;display:-webkit-flex;justify-content:center;align-items:center;flex-wrap:wrap;}.gitcalendar-graph text.wday,.gitcalendar-graph text.month{font-size:10px;fill:#aaa;}.contrib-legend{text-align:right;padding:0 14px 10px 0;display:inline-block;float:right;}.contrib-legend .legend{display:inline-block;list-style:none;margin:0 5px;position:relative;bottom:-1px;padding:0;}.contrib-legend .legend li{display:inline-block;width:10px;height:10px;}.text-small{font-size:12px;color:#767676;}.gitcalendar-graph{padding:15px 0 0;text-align:center;}.contrib-column{text-align:center;border-left:1px solid #ddd;border-top:1px solid #ddd;font-size:11px;}.contrib-column-first{border-left:0;}.table-column{padding:10px;display:table-cell;flex:1;vertical-align:top;}.contrib-number{font-weight:300;line-height:1.3em;font-size:24px;display:block;}.gitcalendar img.spinner{width:70px;margin-top:50px;min-height:70px;}.monospace{text-align:center;color:#000;font-family:monospace;}.monospace a{color:#1D75AB;text-decoration:none;}.contrib-footer{font-size:11px;padding:0 10px 12px;text-align:left;width:100%;box-sizing:border-box;height:26px;}.left.text-muted{float:left;margin-left:9px;color:#767676;}.left.text-muted a{color:#4078c0;text-decoration:none;}.left.text-muted a:hover,.monospace a:hover{text-decoration:underline;}h2.f4.text-normal.mb-3{display:none;}.float-left.text-gray{float:left;}#user-activity-overview{display:none;}.day-tooltip{white-space:nowrap;position:absolute;z-index:99999;padding:10px;font-size:12px;color:#959da5;text-align:center;background:rgba(0,0,0,.85);border-radius:3px;display:none;pointer-events:none;}.day-tooltip strong{color:#dfe2e5;}.day-tooltip.is-visible{display:block;}.day-tooltip:after{position:absolute;bottom:-10px;left:50%;width:5px;height:5px;box-sizing:border-box;margin:0 0 0 -5px;content:" ";border:5px solid transparent;border-top-color:rgba(0,0,0,.85)}.position-relative{width:100%;}/* 小屏不再隐藏统计列（原脚本的 media 规则已移除，样式见 css/tool/githubcalendar.css） */.angle-wrapper{z-index:9999;display:inline;width:200px;height:40px;position:relative;padding:5px 0;background:rgba(0,0,0,0.8);border-radius:8px;text-align:center;color:white;}.angle-box{position:fixed;padding:10px}.angle-wrapper span{padding-bottom:1em;}.angle-wrapper:before{content:"";width:0;height:0;border:10px solid transparent;border-top-color:rgba(0,0,0,0.8);position:absolute;left:47.5%;top:100%;}</style>`;

  // 一次调用内的全部状态都放这里，不污染 window
  let state = null;
  let redrawObserver = null; // data-theme 变化重绘
  let resizeObserver = null;
  let redrawTimer = null;

  const scheduleRedraw = () => {
    clearTimeout(redrawTimer);
    redrawTimer = setTimeout(() => draw(), 150);
  };

  // ---------- 工具 ----------

  /** 数值 → 格子颜色（原 git_thiscolor 逻辑） */
  const colorFor = (colors, count) => {
    if (count === 0) return colors[0];
    if (count < 2) return colors[1];
    if (count < 20) return colors[Math.floor(count / 2)];
    return colors[9];
  };

  const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /** 把 HTML 字符串/节点挂到容器里（一次性替换，不逐段 append） */
  const setHtml = (parent, html) => {
    parent.replaceChildren();
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    parent.appendChild(tpl.content);
  };

  const appending = (parent, html) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    parent.appendChild(tpl.content);
  };

  // ---------- 绘制 ----------

  /** 高 DPI 屏放大画布，返回 CSS 像素宽高 */
  const setupCanvas = (canvas, dpr) => {
    const cssWidth = canvas.parentElement.clientWidth || canvas.clientWidth;
    const cssHeight = (9 * 0.96 * cssWidth) / state.weeks.length;

    canvas.style.width = '100%';
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // 以后都按 CSS 像素画
    return { ctx, width: cssWidth, height: cssHeight };
  };

  const draw = () => {
    if (!state) return;
    const canvas = document.getElementById('gitcanvas');
    const canvasBox = document.getElementById('gitcalendarcanvasbox');
    if (!canvas || !canvasBox) return;
    const tooltipContainer = document.getElementById('git_tooltip_container');
    if (!tooltipContainer) return;

    const dpr = window.devicePixelRatio || 1;
    const { ctx, width, height } = setupCanvas(canvas, dpr);
    const cellStep = height / 9; // 格子边长（含间距）
    const cellSize = 0.8 * cellStep; // 实际画的方块
    const originX = 0.02 * width;
    const originY = 0.025 * width;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const cellColor = (count) => (count === 0 && isDark ? '#2a2a2a' : colorFor(state.colors, count));

    // 逐周逐日画格子；顺序是「周在外、日在内」，所以第 n 个格子 = 第 floor(n/7) 周
    const cells = [];
    state.weeks.forEach((week, weekIndex) => {
      week.forEach((day, dayIndex) => {
        const x = originX + weekIndex * cellStep;
        const y = originY + dayIndex * cellStep;
        ctx.fillStyle = cellColor(day.count);
        ctx.fillRect(x, y, cellSize, cellSize);
        cells.push({ date: day.date, count: day.count });
      });
    });

    // 星期标签（宽度够才画）
    if (width >= 560) {
      ctx.font = '9px Arial';
      ctx.fillStyle = '#aaa';
      ['日', '二', '四', '六'].forEach((label, i) => {
        ctx.fillText(label, 0, (1.9 + i * 2) * cellStep);
      });
    }

    // 月份标签：12 等分，靠右时往回收，别跑出画布
    ctx.font = width < 600 ? '9px Arial' : '600 10px Arial';
    ctx.fillStyle = '#aaa';
    const monthStep = width / 12;
    const labelY = Math.max(0.7 * cellStep, width < 600 ? 9 : 10);
    state.months.forEach((month, i) => {
      let x = width / 24 + i * monthStep;
      const w = ctx.measureText(month).width;
      if (x + w > width - 2) x = Math.max(0, width - 2 - w);
      ctx.fillText(month, x, labelY);
    });

    // 悬停提示：直接按坐标反推是哪个格子（O(1)，原版每次 mousemove 扫 371 个）
    const hideTip = () => {
      if (tooltipContainer.querySelector('.gitmessage')) tooltipContainer.innerHTML = '';
    };

    canvas.onmousemove = (event) => {
      hideTip();
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * (width / rect.width);
      const y = (event.clientY - rect.top) * (height / rect.height);

      const weekIndex = Math.floor((x - originX) / cellStep);
      const dayIndex = Math.floor((y - originY) / cellStep);
      if (weekIndex < 0 || weekIndex >= state.weeks.length || dayIndex < 0 || dayIndex >= 7) return;

      // 格子只占 cellSize，留白部分不响应（与原版的边界判断一致）
      const offsetX = x - (originX + weekIndex * cellStep);
      const offsetY = y - (originY + dayIndex * cellStep);
      if (offsetX <= 0 || offsetX >= cellSize || offsetY <= 0 || offsetY >= cellSize) return;

      const cell = state.weeks[weekIndex]?.[dayIndex];
      if (!cell) return;

      const tipX = event.clientX - 100;
      const tipY = event.clientY - 60;
      appending(
        tooltipContainer,
        `<div class="gitmessage" style="top:${tipY}px;left:${tipX}px;position:fixed;z-index:9999"><div class="angle-wrapper" style="display:block"><span>${escapeHtml(cell.date)}&nbsp;</span><span>${escapeHtml(cell.count)} 次上传</span></div></div>`
      );
    };

    canvas.onmouseleave = hideTip;
    tooltipContainer.onmousemove = hideTip;
  };

  // ---------- 模板 ----------

  const infoBox = (user, colors) => {
    const first = document.documentElement.getAttribute('data-theme') === 'dark' ? '#2a2a2a' : colors[0];
    return `<div id="git_tooltip_container"></div>
      <div class="contrib-footer clearfix mt-1 mx-3 px-3 pb-1">
        <div class="float-left text-gray">数据来源 <a href="https://github.com/${escapeHtml(user)}" target="blank">@${escapeHtml(user)}</a></div>
        <div class="contrib-legend text-gray">Less
          <ul class="legend">
            <li style="background-color:${first}"></li>
            <li style="background-color:${colors[2]}"></li>
            <li style="background-color:${colors[4]}"></li>
            <li style="background-color:${colors[6]}"></li>
            <li style="background-color:${colors[8]}"></li>
          </ul>More
        </div>
      </div>`;
  };

  const mainBox = ({ user, colors, total, monthTotal, weekTotal, fromDate, toDate, monthFrom, weekFrom }) => `
    <div class="position-relative">
      <div class="border py-2 graph-before-activity-overview">
        <div class="js-gitcalendar-graph mx-md-2 mx-3 d-flex flex-column flex-items-end flex-xl-items-center overflow-hidden pt-1 is-graph-loading graph-canvas gitcalendar-graph height-full text-center">
          <div id="gitcalendarcanvasbox"><canvas id="gitcanvas" style="animation: none"></canvas></div>
        </div>
        ${infoBox(user, colors)}
      </div>
    </div>
    <div style="display:flex;width:100%">
      <div class="contrib-column contrib-column-first table-column"><span class="text-muted">过去一年提交</span><span class="contrib-number">${total}</span><span class="text-muted">${fromDate}&nbsp;-&nbsp;${toDate}</span></div>
      <div class="contrib-column table-column"><span class="text-muted">最近一月提交</span><span class="contrib-number">${monthTotal}</span><span class="text-muted">${monthFrom}&nbsp;-&nbsp;${toDate}</span></div>
      <div class="contrib-column table-column"><span class="text-muted">最近一周提交</span><span class="contrib-number">${weekTotal}</span><span class="text-muted">${weekFrom}&nbsp;-&nbsp;${toDate}</span></div>
    </div>${STYLE}`;

  // ---------- 统计 ----------

  const sum = (days) => days.reduce((acc, d) => acc + d.count, 0);

  /** 最近一周/最近一月的提交数 + 两个起始日期（原 addweek / addlastmonth 的等价物） */
  const computeTotals = (contributions) => {
    const thisdayindex = contributions[52].length - 1; // 本周已经过去几天
    const lastWeek = contributions[52];
    const beforeWeek = contributions[51];
    const first2date = contributions[48];
    const firstdate = contributions[47];

    // 最近一周：最后一周全部 + 上一周从「今天的位置」起的那几天
    const weekTotal =
      sum(lastWeek) + (thisdayindex === 6 ? 0 : sum(beforeWeek.slice(thisdayindex)));
    const weekFrom = thisdayindex === 6 ? lastWeek[0].date : beforeWeek[thisdayindex + 1].date;

    // 最近一月：最后 4 周 + 第 5 周（再往前数两周的同一位置）
    let monthTotal = sum(contributions[52]) + sum(contributions[51]) + sum(contributions[50]) + sum(contributions[49]);
    let monthFrom;
    if (thisdayindex === 0) {
      monthTotal += sum(contributions[48]) + firstdate[6].count;
      monthFrom = firstdate[6].date;
    } else {
      monthTotal += sum(first2date.slice(thisdayindex - 1));
      monthFrom = first2date[thisdayindex - 1].date;
    }

    return { thisdayindex, weekTotal, weekFrom, monthTotal, monthFrom };
  };

  // ---------- 入口 ----------

  window.GithubCalendar = (apiUrl, colors, rawUser) => {
    const container = document.getElementById('github_container');
    if (!container) return;

    // 配置里 user 写成 "user=wutiaowu5t5"（给 API 用），显示和链接要去掉前缀
    const user = String(rawUser || '').replace(/^user=/, '');

    fetch(apiUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`GitHub calendar API HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        document.getElementById('github_loading')?.remove();

        const weeks = data.contributions;
        const lastWeek = weeks[52];
        const today = lastWeek[lastWeek.length - 1].date;

        // 月份标签从「当前月」开始排，跨年时把前面的月份挪到后面
        const monthIndex = Number(today.slice(5, 7));
        const months = MONTHS.slice(monthIndex).concat(MONTHS.slice(0, monthIndex));

        const { weekTotal, weekFrom, monthTotal, monthFrom } = computeTotals(weeks);

        state = { weeks, colors, months: months.length ? months : MONTHS };

        setHtml(
          container,
          mainBox({
            user,
            colors,
            total: data.total,
            monthTotal,
            weekTotal,
            fromDate: weeks[0][0].date,
            toDate: today,
            monthFrom,
            weekFrom,
          })
        );

        draw();

        // 切深浅色主题时重画（格子颜色跟着变）
        redrawObserver ??= new MutationObserver(() => draw());
        redrawObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        // 容器宽度变化（侧栏折叠 / 滚动条 / 改窗口大小）时重画；不用 window.onresize，避免顶掉别人的监听
        resizeObserver ??= new ResizeObserver(scheduleRedraw);
        resizeObserver.observe(document.getElementById('gitcalendarcanvasbox'));
        window.addEventListener('resize', scheduleRedraw);
        window.addEventListener('orientationchange', scheduleRedraw);

        // 滚动时收起 tooltip（position: fixed，滚走就不该还在）
        window.addEventListener(
          'scroll',
          () => {
            const tip = document.getElementById('git_tooltip_container');
            if (tip?.querySelector('.gitmessage')) tip.innerHTML = '';
          },
          { passive: true }
        );
      })
      .catch((err) => {
        // 接口挂了：把 loading 去掉、至少别一直转圈
        console.warn('[GithubCalendar]', err);
        document.getElementById('github_loading')?.remove();
      });
  };
})();
