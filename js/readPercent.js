/*
 * @Description: 阅读进度百分比显示在「回到顶部」按钮上
 * @Author: 5t5
 * @Time: 2024/1/29 12:41
 *
 * 2026-12-31 重构：
 *  - 用 addEventListener('scroll') + requestAnimationFrame 节流，不再抢占 window.onscroll
 *    （旧版 window.onscroll = percent，会和 rightMenu.js 之类的赋值互相覆盖）；
 *  - 不再用 childNodes[0]/[1] 取图标和百分比（依赖空白文本节点，很脆），改成 #go-up i 与 #percent；
 *  - 页面高度为 0（极短页面 / 还没渲染完）时不再算出 NaN%。
 */
(() => {
  const up = document.getElementById('go-up');
  const percent = document.getElementById('percent');
  if (!up || !percent) return;
  const icon = up.querySelector('i');

  const update = () => {
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop;
    const max = Math.max(document.body.scrollHeight, doc.scrollHeight) - doc.clientHeight;
    const value = max > 0 ? Math.min(100, Math.round((scrollTop / max) * 100)) : 0;
    const showPercent = value <= 95;

    percent.style.display = showPercent ? 'block' : 'none';
    if (showPercent) percent.textContent = `${value}%`;
    if (icon) icon.style.display = showPercent ? 'none' : 'block';
  };

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    },
    { passive: true }
  );

  update();
})();
