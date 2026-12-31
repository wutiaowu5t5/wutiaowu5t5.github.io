/*
 * @Description: 刷新缓存（右侧栏的「刷新」按钮 onclick="refreshCache()"）
 * @Author: 5t5
 * @Time: 2024/1/28 17:07
 */
(() => {
  window.refreshCache = () => {
    if (confirm('是否确定刷新博文缓存')) location.reload();
  };
})();
