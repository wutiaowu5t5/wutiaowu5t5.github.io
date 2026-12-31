/*
 * @Description: 数字递增滚动（CountUp.js 1.9.2 的等价重写）
 * @Author: 5t5
 * @Time: 2024/3/5 12:00
 *
 * 2026-12-31 重构：改为 class 写法，去掉 requestAnimationFrame 的 webkit/moz/ms/o 前缀回退，
 * 不再往 window 上污染中间变量。对外 API 与原版一致：
 *   const c = new CountUp(target, startVal, endVal, decimals, duration, options)
 *   c.start(callback) / c.pauseResume() / c.reset() / c.update(newEndVal) / c.version()
 */
(() => {
  'use strict';

  const easeOutExpo = (t, b, c, d) => (c * (-(10 ** ((-10 * t) / d)) + 1) * 1024) / 1023 + b;
  const isNumber = (n) => typeof n === 'number' && !Number.isNaN(n);

  class CountUp {
    constructor(target, startVal, endVal, decimals = 0, duration = 2, options = null) {
      this.options = {
        useEasing: true,
        useGrouping: true,
        separator: ',',
        decimal: '.',
        easingFn: easeOutExpo,
        prefix: '',
        suffix: '',
        numerals: [],
        ...(options && typeof options === 'object' ? options : {}),
      };
      if (this.options.separator === '') this.options.useGrouping = false;

      this.target = target;
      this.startVal = Number(startVal);
      this.endVal = Number(endVal);
      this.decimals = Math.max(0, decimals || 0);
      this.duration = Number(duration) * 1000 || 2000;
      this.countDown = this.startVal > this.endVal;
      this.frameVal = this.startVal;
      this.initialized = false;
      this.paused = false;
      this.error = '';

      if (this.initialize()) this.printValue(this.startVal);
    }

    version() {
      return '1.9.2';
    }

    initialize() {
      if (this.initialized) return true;
      this.error = '';
      this.el = typeof this.target === 'string' ? document.getElementById(this.target) : this.target;
      if (!this.el) {
        this.error = '[CountUp] target is null or undefined';
        return false;
      }
      if (!isNumber(this.startVal) || !isNumber(this.endVal)) {
        this.error = `[CountUp] startVal (${this.startVal}) or endVal (${this.endVal}) is not a number`;
        return false;
      }
      this.dec = 10 ** this.decimals;
      this.initialized = true;
      return true;
    }

    /** 带千分位 / 小数位 / 自定义数字的格式化 */
    format(value) {
      const { decimal, separator, useGrouping, numerals, prefix, suffix } = this.options;
      const [intPart, decPart] = value.toFixed(this.decimals).split('.');

      const grouped = useGrouping ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator) : intPart;
      const decimals = decPart === undefined ? '' : decimal + decPart;

      const localize = (str) =>
        numerals.length ? str.replace(/\d/g, (d) => numerals[Number(d)]) : str;

      return prefix + localize(grouped) + localize(decimals) + suffix;
    }

    printValue(value) {
      const result = this.format(value);
      if (this.el.tagName === 'INPUT') this.el.value = result;
      else if (this.el.tagName === 'text' || this.el.tagName === 'tspan') this.el.textContent = result;
      else this.el.innerHTML = result;
    }

    count = (timestamp) => {
      this.startTime ??= timestamp;
      const progress = timestamp - this.startTime;
      this.remaining = this.duration - progress;

      const { easingFn, useEasing } = this.options;
      if (useEasing) {
        this.frameVal = this.countDown
          ? this.startVal - easingFn(progress, 0, this.startVal - this.endVal, this.duration)
          : easingFn(progress, this.startVal, this.endVal - this.startVal, this.duration);
      } else {
        const ratio = progress / this.duration;
        this.frameVal = this.countDown
          ? this.startVal - (this.startVal - this.endVal) * ratio
          : this.startVal + (this.endVal - this.startVal) * ratio;
      }

      // 插值可能冲过头，钳一下
      this.frameVal = this.countDown
        ? Math.max(this.frameVal, this.endVal)
        : Math.min(this.frameVal, this.endVal);
      this.frameVal = Math.round(this.frameVal * this.dec) / this.dec;

      this.printValue(this.frameVal);

      if (progress < this.duration) this.rAF = requestAnimationFrame(this.count);
      else this.callback?.();
    };

    start(callback) {
      if (!this.initialize()) return;
      this.callback = callback;
      this.rAF = requestAnimationFrame(this.count);
    }

    pauseResume() {
      if (!this.paused) {
        this.paused = true;
        cancelAnimationFrame(this.rAF);
        return;
      }
      this.paused = false;
      this.startTime = undefined;
      this.duration = this.remaining;
      this.startVal = this.frameVal;
      requestAnimationFrame(this.count);
    }

    reset() {
      this.paused = false;
      this.startTime = undefined;
      this.initialized = false;
      if (!this.initialize()) return;
      cancelAnimationFrame(this.rAF);
      this.frameVal = this.startVal;
      this.printValue(this.startVal);
    }

    update(newEndVal) {
      if (!this.initialize()) return;
      const endVal = Number(newEndVal);
      if (!isNumber(endVal)) {
        this.error = `[CountUp] update() - new endVal is not a number: ${newEndVal}`;
        return;
      }
      this.error = '';
      if (endVal === this.frameVal) return;

      cancelAnimationFrame(this.rAF);
      this.paused = false;
      this.startTime = undefined;
      this.startVal = this.frameVal;
      this.endVal = endVal;
      this.countDown = this.startVal > this.endVal;
      this.rAF = requestAnimationFrame(this.count);
    }
  }

  window.CountUp = CountUp;
})();
