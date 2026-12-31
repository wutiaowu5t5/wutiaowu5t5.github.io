/*
 * @Description: 复制选中文字时给个提醒
 * @Author: 5t5
 * @Time: 2024/1/30 9:48
 *
 * 2026-12-31 重构：原先用 new Vue({data(){$notify(...)}}) 弹提示，但页面根本没加载 Vue，
 * 每次复制都抛 ReferenceError；改用全站都在用的 Snackbar（走 siteTool.toast）。
 */
(() => {
  const { debounce, toast } = window.siteTool;

  document.addEventListener(
    'copy',
    debounce(() => {
      toast('哎嘿！复制成功🍬 若要转载最好保留原文链接哦，给你一个大大的赞！', { pos: 'top-left' });
    }, 300)
  );
})();
