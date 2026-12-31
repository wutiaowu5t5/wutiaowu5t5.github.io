/*
 * @Description: 右键菜单（自定义 contextmenu）
 * @Author: 5t5
 * @Time: 2024/1/26 17:24
 *
 * 2026-12-31 重构：
 *  - 去掉 jQuery 依赖（原来每个菜单项都 $() 一次，现在纯 DOM）；
 *  - 修 3 个必现的报错：rmf.yinyong 里 d 是未定义变量；rmf.open 调 pjax.loadUrl 但站内没开 pjax；
 *    rmf.saveAs 用 url.split('/')[-1]（Ruby 写法）导致下载名是 undefined；
 *  - 复制统一走 siteTool.copy（Clipboard API + 兜底），不再临时插 textarea 再 execCommand；
 *  - 遮罩/关闭逻辑收敛成 openMenu / closeMenu，不再每次右键都挂新的 window.onscroll、$(window).resize；
 *  - 所有 window 级的监听只挂一次，用 addEventListener，不占 window.oncontextmenu。
 */
(() => {
  const { $, $$, copy, toast } = window.siteTool;

  const menu = document.getElementById('rightMenu');
  if (!menu) return;

  const hasPost = () => !!(document.getElementById('post') || document.getElementById('page'));
  const groups = () => $$('.rightMenu-group', menu);
  const showGroup = (selector) => {
    const el = $(selector);
    if (el) el.style.display = 'block';
  };

  let mask = null;

  const closeMenu = () => {
    menu.style.display = 'none';
    mask?.remove();
    mask = null;
  };

  // 半透明遮罩：接住「点空白处」的那一下
  const ensureMask = () => {
    if (mask) return mask;
    mask = document.createElement('div');
    mask.className = 'rmMask';
    Object.assign(mask.style, {
      position: 'fixed',
      inset: '0',
      background: '#fff',
      opacity: '0',
      zIndex: '998',
    });
    menu.style.zIndex = '19198';
    mask.addEventListener('click', closeMenu);
    document.body.appendChild(mask);
    return mask;
  };

  window.rmf = window.rmf || {};

  // ---------- 菜单本身 ----------

  rmf.showRightMenu = (visible, x = 0, y = 0) => {
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.style.display = visible ? 'block' : 'none';
    if (!visible) mask?.remove(), (mask = null);
  };

  // ---------- 各个动作 ----------

  /** 夜间/白天切换（和 switchNightMode 的区别：这里不播动画） */
  rmf.switchDarkMode = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (dark) {
      window.activateLightMode?.();
      window.saveToLocal?.set('theme', 'light', 2);
    } else {
      window.activateDarkMode?.();
      window.saveToLocal?.set('theme', 'dark', 2);
    }
    if (typeof window.utterancesTheme === 'function') window.utterancesTheme();
    if (typeof window.FB === 'object' && window.FB) window.loadFBComment?.();
    if (window.DISQUS && document.getElementById('disqus_thread')?.children.length) {
      setTimeout(() => window.disqusReset?.(), 200);
    }
  };

  /** 把选中的文字引用进评论框 */
  rmf.yinyong = () => {
    const textarea = $('.el-textarea__inner');
    const text = window.getSelection()?.toString() ?? '';
    if (!textarea) {
      toast('这里还没有评论框，引用不了哦', { pos: 'top-center' });
      return;
    }
    textarea.value = `> ${text}\n\n`;
    // 主动派发 input，Vue 那层才认这次改动
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    toast('已引用到评论框，建议不要删掉空行', { pos: 'top-center' });
  };

  /** 复制本文地址 */
  rmf.copyWordsLink = async () => {
    const ok = await copy(location.href);
    toast(ok ? '链接复制成功！快去分享吧！' : '复制失败，请手动复制地址栏', { pos: 'top-right' });
  };

  /** 阅读模式 */
  rmf.switchReadMode = () => {
    const body = document.body;
    body.classList.add('read-mode');
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'fas fa-sign-out-alt exit-readmode';
    exit.addEventListener(
      'click',
      () => {
        body.classList.remove('read-mode');
        exit.remove();
      },
      { once: true }
    );
    body.appendChild(exit);
  };

  /** 全屏切换 */
  rmf.fullScreen = async () => {
    const label = document.getElementById('fullScreenText');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (err) {
      console.warn('[fullScreen]', err);
    }
    if (label) label.textContent = document.fullscreenElement ? '退出全屏' : '进入全屏';
  };

  /** 复制选中的文字 */
  rmf.copySelect = async () => {
    const text = window.getSelection()?.toString();
    if (!text) return;
    const ok = await copy(text);
    if (!ok) toast('复制失败，请手动复制', { pos: 'top-center' });
  };

  /** 回到顶部 */
  rmf.scrollToTop = () => {
    // 旧版顺手清掉导航栏的内联样式（另一个魔改留下的），保留这一步
    document.getElementsByClassName('menus_items')[1]?.setAttribute('style', '');
    window.btf?.scrollToDest?.(0, 500);
  };

  /** 繁简转换（触发主题隐藏的 #translateLink 按钮） */
  rmf.translate = () => document.getElementById('translateLink')?.click();

  /** 另存图片到本地（文件名取 URL 最后一段） */
  const downloadImage = (url) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = decodeURIComponent(new URL(url, location.href).pathname.split('/').pop() || 'image');
    a.click();
  };

  // ---------- 右键时根据「点到了什么」决定显示哪些分组 ----------

  const isLinkSelector = (target) => target?.tagName === 'A';

  const bindLinkActions = (link) => {
    const href = link.href;
    rmf.open = () => (location.href = href);
    rmf.openWithNewTab = () => window.open(href, '_blank', 'noopener');
    rmf.copyLink = async (url = href) => {
      const ok = await copy(url);
      if (ok) toast('链接已复制', { pos: 'top-right' });
    };
  };

  const bindImageActions = (img) => {
    rmf.openWithNewTab = () => window.open(img.src, '_blank', 'noopener');
    rmf.click = () => img.click();
    rmf.copyLink = async () => {
      const ok = await copy(img.src);
      if (ok) toast('图片链接已复制', { pos: 'top-right' });
    };
    rmf.saveAs = () => downloadImage(img.src);
  };

  /** 光标处插入文本（粘贴用） */
  const insertAtCursor = (field, value) => {
    const { selectionStart: start, selectionEnd: end, scrollTop } = field;
    if (typeof start !== 'number') {
      field.value += value;
      return;
    }
    field.value = field.value.slice(0, start) + value + field.value.slice(end);
    field.selectionStart = field.selectionEnd = start + value.length;
    field.scrollTop = scrollTop;
    field.focus();
  };

  const bindInputActions = (field) => {
    rmf.paste = async () => {
      try {
        insertAtCursor(field, await navigator.clipboard.readText());
      } catch {
        toast('请允许读取剪贴板！', { pos: 'top-center' });
      }
    };
  };

  const URL_RE = /^(?:https?:\/\/)?[\w.-]+(?:\.[\w.-]+)+[\w\-._~:/?#@!$&'*+,;=]+$/i;

  const openMenu = (event) => {
    // 窄屏 / 按住 Ctrl：不接管，交给浏览器默认菜单（addEventListener 里必须 return + preventDefault，
    // 旧版靠 window.oncontextmenu = ... return false 才能拦住，addEventListener 的返回值没人管）
    if (event.ctrlKey || document.body.clientWidth < 900) return;

    // 先全部收起（.rightMenu-group.hide 的 display:none 由 CSS 负责）
    groups().forEach((g) => (g.style.display = ''));

    const target = event.target;
    const selected = window.getSelection()?.toString() ?? '';

    if (selected) showGroup('#menu-text');
    if (hasPost()) showGroup('#menu-post');
    if (selected && URL_RE.test(selected.trim()) && !isLinkSelector(target)) showGroup('#menu-too');

    if (isLinkSelector(target)) {
      showGroup('#menu-to');
      bindLinkActions(target);
    }

    if (target?.tagName === 'IMG') {
      showGroup('#menu-img');
      bindImageActions(target);
    } else if (target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT') {
      showGroup('#menu-paste');
      bindInputActions(target);
    }

    // 贴着鼠标放，但别超出视口
    const { clientX, clientY } = event;
    const { offsetWidth: menuWidth, offsetHeight: menuHeight } = menu;
    const left = clientX + 10 + menuWidth > window.innerWidth ? clientX - menuWidth - 10 : clientX + 10;
    const top = clientY + menuHeight > window.innerHeight ? clientY - menuHeight : clientY;

    event.preventDefault();
    ensureMask();
    rmf.showRightMenu(true, left, top);
  };

  // ---------- 全局监听（只挂一次） ----------

  window.addEventListener('contextmenu', openMenu);
  window.addEventListener('click', (e) => {
    // 点菜单项自己不算（由菜单项处理完再关）
    if (!menu.contains(e.target)) closeMenu();
  });
  window.addEventListener(
    'scroll',
    () => {
      if (menu.style.display === 'block') closeMenu();
    },
    { passive: true }
  );
  window.addEventListener('resize', closeMenu);

  // 菜单项点击后统一收起
  menu.addEventListener('click', closeMenu);

})();
