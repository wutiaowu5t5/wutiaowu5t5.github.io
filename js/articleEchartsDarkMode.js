/*
 * @Description: 归档页的 ECharts 统计图跟随明暗模式换字色
 * @Author: 5t5
 * @Time: 2024/1/31 10:43
 *
 * 2026-12-31 重构：
 *  - 三张图的取色代码原来各复制了一遍，改成「图表 + 需要上色的字段」的配置表；
 *  - 直接监听 html[data-theme] 变化（ MutationObserver ），右键菜单里切主题也能跟上，
 *    不再只认 #change_dark_mode 那一个按钮的 click；
 *  - #change_dark_mode 不存在时不再抛错（首页之外也可能没有）；
 *  - option / chart 用 typeof 判空（它们是归档页内联脚本里的全局 var）。
 */
(() => {
  const COLOR = { light: '#4C4948', dark: 'rgba(255,255,255,0.7)' };

  // 每张图：容器 id、读 option、读实例、需要染色的路径（getter 里判空，避免某张图没渲染时炸）
  const CHARTS = [
    {
      id: 'posts-chart',
      option: () => (typeof postsOption === 'undefined' ? null : postsOption),
      chart: () => (typeof postsChart === 'undefined' ? null : postsChart),
      paint: (option, color) => {
        option.title.textStyle.color = color;
        for (const axis of [option.xAxis, option.yAxis]) {
          axis.nameTextStyle.color = color;
          axis.axisLabel.color = color;
          axis.axisLine.lineStyle.color = color;
        }
        option.series[0].markLine.data[0].label.color = color;
      },
    },
    {
      id: 'tags-chart',
      option: () => (typeof tagsOption === 'undefined' ? null : tagsOption),
      chart: () => (typeof tagsChart === 'undefined' ? null : tagsChart),
      paint: (option, color) => {
        option.title.textStyle.color = color;
        for (const axis of [option.xAxis, option.yAxis]) {
          axis.nameTextStyle.color = color;
          axis.axisLabel.color = color;
          axis.axisLine.lineStyle.color = color;
        }
        option.series[0].markLine.data[0].label.color = color;
      },
    },
    {
      id: 'categories-chart',
      option: () => (typeof categoriesOption === 'undefined' ? null : categoriesOption),
      chart: () => (typeof categoriesChart === 'undefined' ? null : categoriesChart),
      paint: (option, color) => {
        option.title.textStyle.color = color;
        option.legend.textStyle.color = color;
        // 有父级分类时是树图，标签颜色另有样式，不覆盖
        if (!(typeof categoryParentFlag !== 'undefined' && categoryParentFlag)) {
          option.series[0].label.color = color;
        }
      },
    },
  ];

  /** 按当前主题给所有已渲染的统计图换色 */
  const paintAll = () => {
    const color = document.documentElement.getAttribute('data-theme') === 'dark' ? COLOR.dark : COLOR.light;

    for (const { id, option, chart, paint } of CHARTS) {
      if (!document.getElementById(id)) continue;
      const opt = option();
      const instance = chart();
      if (!opt || !instance) continue;
      try {
        paint(opt, color);
        instance.setOption(opt);
      } catch (err) {
        console.warn(`[echarts-theme] ${id}`, err);
      }
    }
  };

  // data-theme 一变就重绘（主题切换、右键菜单切换都会改这个属性）
  let scheduled = false;
  const schedulePaint = () => {
    if (scheduled) return;
    scheduled = true;
    // 给主题的 CSS 变量留一帧生效的时间，再重绘
    setTimeout(() => {
      scheduled = false;
      paintAll();
    }, 100);
  };

  new MutationObserver(schedulePaint).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // 页面打开时按当前主题先刷一遍（归档页的图表是带初始颜色画出来的）
  schedulePaint();
})();
