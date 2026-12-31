/*
 * @Description: 网站特殊日子置灰
 * @Author: 5t5
 * @Time: 2023/12/7 15:37
 *
 * 2026-12-31 重构：不再整段覆盖 <html> 的 style 属性（会把别的内联样式一起冲掉），
 * 只设置 filter；IE 那套 filter:gray / -ms-filter 已经没意义，去掉。
 */
(() => {
  // 需要置灰的日期（MMDD）
  const SPECIAL_DAYS = new Set(['0226', '0403', '0512', '0707', '0918', '0930', '1213']);

  const now = new Date();
  const key = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

  if (SPECIAL_DAYS.has(key)) {
    document.documentElement.style.filter = 'grayscale(100%)';
  }
})();
