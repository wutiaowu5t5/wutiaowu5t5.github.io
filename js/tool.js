/*
 * @Description: 站点公共工具（所有 source/js 脚本共用）
 * @Author: 5t5
 * @Time: 2026-12-31
 *
 * 经典脚本（非 ESM），挂到 window.siteTool；inject.bottom 里第一个加载，其余脚本直接取用。
 * 只放「多个脚本都会用到」的东西，业务逻辑仍留在各自文件里。
 */
(() => {
  'use strict';

  /** 简写 querySelector / querySelectorAll（返回真数组） */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /** 定时器版 sleep，配合 async/await 写顺序流程 */
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** 移动端（含平板）判断：UA 里带这些关键字就当移动端 */
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Windows Phone/i.test(
    navigator.userAgent
  );

  /** DOM 就绪后执行（脚本是 defer 的话通常已经就绪） */
  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  /**
   * 防抖：连续触发只在停止 wait 毫秒后执行一次。
   * 每个返回值带自己的定时器，多个调用点互不干扰（旧版全局只有一个 TT，会互相顶掉）。
   */
  const debounce = (fn, wait = 200, { leading = false } = {}) => {
    let timer = null;
    const debounced = function (...args) {
      if (leading && timer === null) fn.apply(this, args);
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (!leading) fn.apply(this, args);
      }, wait);
    };
    debounced.cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    return debounced;
  };

  /** 节流：每 wait 毫秒最多执行一次，保证最后一次也会执行（尾部补一次） */
  const throttle = (fn, wait = 200) => {
    let last = 0;
    let timer = null;
    return function (...args) {
      const now = Date.now();
      const remain = wait - (now - last);
      if (remain <= 0) {
        last = now;
        fn.apply(this, args);
      } else if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          last = Date.now();
          fn.apply(this, args);
        }, remain);
      }
    };
  };

  /** 每帧最多执行一次（scroll / resize / mousemove 这类高频事件的正确做法） */
  const rafThrottle = (fn) => {
    let ticking = false;
    let lastArgs = null;
    return function (...args) {
      lastArgs = args;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        fn.apply(this, lastArgs);
      });
    };
  };

  /** 轻提示：优先用页面已加载的 Snackbar，没有就退化成 console */
  const toast = (text, { pos = 'top-right', duration = 3000 } = {}) => {
    const snackbar = window.Snackbar;
    if (snackbar?.show) return snackbar.show({ text, pos, showAction: false, duration });
    console.info('[toast]', text);
  };

  /**
   * 复制文本：先走 Clipboard API，失败（非 https / 没权限）再退到 execCommand。
   * 返回 Promise<boolean>，调用方据此决定提示什么。
   */
  const copy = async (text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* 落到下面的兜底路径 */
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    textarea.remove();
    return ok;
  };

  window.siteTool = { $, $$, sleep, isMobile, ready, debounce, throttle, rafThrottle, toast, copy };
})();
