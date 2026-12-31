/*
 * @Description: 右下角分享按钮：复制「标题 + 链接」到剪贴板
 * @Author: 5t5
 * @Time: 2024/1/30 9:52
 *
 * 2026-12-31 重构：
 *  - alert() 换成 Snackbar 轻提示；
 *  - 复制走 siteTool.copy（Clipboard API 失败会退到 execCommand，非 https 也能用），
 *    回读结果显示成功/失败，不再「写失败也弹成功」；
 *  - 站点标题后缀用正则去，不再硬编码 length - 14。
 */
(() => {
  const { copy, toast, debounce } = window.siteTool;

  window.share = debounce(async () => {
    const { origin, pathname } = location;
    const title = document.title.replace(/\s*\|\s*Nanami Kento$/, '');
    const text = `Nanami Kento的站内分享\n标题：${title}\n链接：${origin}${pathname}\n欢迎来访！`;

    const ok = await copy(text);
    toast(ok ? '链接已复制，快去粘贴给小伙伴吧 🎉' : '复制失败，请手动复制地址栏链接', {
      pos: 'top-center',
    });
  }, 300);
})();
