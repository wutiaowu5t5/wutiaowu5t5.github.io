/*
 * @Description: 随机跳转一篇文章（菜单「随机跳转」javascript:randomPost()）
 * @Author: 5t5
 * @Time: 2024/1/4 16:28
 *
 * 2026-12-31 重构：
 *  - sitemap 只拉一次、解析结果缓存，反复点不再重复下载；
 *  - 旧版 while(true) 在只剩自己这一条时会死循环；改成先把当前页过滤掉，没有候选就直接返回；
 *  - 失败时提示而不是静默。
 */
(() => {
  const { toast } = window.siteTool;

  let urlListPromise = null;

  const loadUrls = () => {
    urlListPromise ??= fetch('/baidusitemap.xml')
      .then((res) => {
        if (!res.ok) throw new Error(`sitemap HTTP ${res.status}`);
        return res.text();
      })
      .then((xml) => new DOMParser().parseFromString(xml, 'text/xml'))
      .then((doc) => [...doc.querySelectorAll('url loc')].map((n) => n.textContent.trim()).filter(Boolean))
      .catch((err) => {
        urlListPromise = null; // 失败了允许下次重试
        throw err;
      });
    return urlListPromise;
  };

  window.randomPost = async () => {
    try {
      const urls = await loadUrls();
      const candidates = urls.filter((url) => url !== location.href);
      if (!candidates.length) return;
      location.href = candidates[Math.floor(Math.random() * candidates.length)];
    } catch (err) {
      console.warn('[randomPost]', err);
      toast('没能读到站点地图，随机跳转失败', { pos: 'top-center' });
    }
  };
})();
