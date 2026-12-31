/*
 * @Description: 移动端阅读模式（body.read-mode）下隐藏右侧悬浮卡片
 * @Author: 5t5
 * @Time: 2024/1/30 17:21
 *
 * 2026-12-31 重构：删掉残留的 console.log(1111)；UA 判断提成一次（非移动端直接不挂监听）；
 * 只观察 body 的 class 变化，而不是每次任何属性变化都跑一遍。
 */
(() => {
  const { isMobile } = window.siteTool;
  if (!isMobile) return;

  const sync = () => {
    const target = document.getElementById('fixedcard-dashboard');
    if (!target) return;
    if (document.body.classList.contains('read-mode')) {
      target.style.setProperty('display', 'none', 'important');
    } else {
      target.style.removeProperty('display');
    }
  };

  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
