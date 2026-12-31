/*
 * @Description: 夜间/白天模式切换动画（覆盖主题的 switchNightMode）
 * @Author: 5t5
 * @Time: 2024/1/28 21:02
 *
 * 2026-12-31 重构：原来是一串四层 setTimeout 嵌套的逗号表达式，读不出顺序；
 * 现在用 async/await + sleep 写成从上到下的流程，节流用 setTimeout 的固定时长不变。
 */
(() => {
  const { sleep, toast } = window.siteTool;

  const SKY_HTML =
    '<div class="Cuteen_DarkSky"><div class="Cuteen_DarkPlanet"><div id="sun"></div><div id="moon"></div></div></div>';
  const ICON_DARK = '#icon-sun';   // 深色模式下按钮显示太阳（点了切回亮色）
  const ICON_LIGHT = '#icon-moon';

  const setIcon = (href) => document.getElementById('modeicon')?.setAttribute('xlink:href', href);
  const fade = (el, prop, value) => el && (el.style[prop] = value);

  /** 播放「遮天幕 → 淡出」的背景动画，不阻塞主题切换本身 */
  async function playSkyTransition(toDark) {
    if (document.querySelector('.Cuteen_DarkSky')) return;

    document.body.insertAdjacentHTML('beforeend', SKY_HTML);
    const sky = document.querySelector('.Cuteen_DarkSky');
    const sun = document.getElementById('sun');
    const moon = document.getElementById('moon');

    // 贴到页面上的瞬间不要过渡，避免从上一状态闪一下
    document.body.classList.toggle('DarkMode', toDark);
    fade(sun, 'opacity', toDark ? '1' : '0');
    fade(moon, 'opacity', toDark ? '0' : '1');

    await sleep(1000);
    fade(sun, 'opacity', toDark ? '0' : '1');
    fade(moon, 'opacity', toDark ? '1' : '0');

    await sleep(2000);
    sky.style.transition = 'opacity 3s';
    sky.style.opacity = '0';
    await sleep(1000);
    sky.remove();
  }

  window.switchNightMode = () => {
    const toDark = document.documentElement.getAttribute('data-theme') !== 'dark';

    // 1. 主题本身要立刻切，动画只是盖在上面的装饰
    if (toDark) {
      window.activateDarkMode?.();
      window.saveToLocal?.set('theme', 'dark', 2);
      localStorage.setItem('isDark', '1');
      setIcon(ICON_DARK);
    } else {
      window.activateLightMode?.();
      window.saveToLocal?.set('theme', 'light', 2);
      localStorage.setItem('isDark', '0');
      setIcon(ICON_LIGHT);
      // 开灯后稍等一下再提示，跟动画节奏对得上
      setTimeout(() => toast('开灯啦🌞 当前已成功切换至白天模式！', { pos: 'top-left' }), 2000);
    }

    // 2. 背景动画（失败/被打断都不影响主题）
    playSkyTransition(toDark).catch(() => {});

    // 3. 评论组件跟随主题
    if (typeof window.utterancesTheme === 'function') window.utterancesTheme();
    if (typeof window.FB === 'object' && window.FB) window.loadFBComment?.();
    if (window.DISQUS && document.getElementById('disqus_thread')?.children.length) {
      setTimeout(() => window.disqusReset?.(), 200);
    }
  };
})();
