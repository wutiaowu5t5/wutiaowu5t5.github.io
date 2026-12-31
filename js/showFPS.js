/*
 * @Description: 每秒算一次 FPS 塞进 #fps
 * @Author: 5t5
 * @Time: 2024/1/28 11:42
 *
 * 2026-12-31 重构：用 requestAnimationFrame 自带的时间戳算帧率，
 * 去掉了 webkitRequestAnimationFrame 回退和重复声明的 fps 变量；#fps 不存在直接退出。
 */
(() => {
  const el = document.getElementById('fps');
  if (!el) return;

  // 从「卡成ppt」到「正常」，命中第一个 fps <= 上限的档
  const LEVELS = [
    [6, '#bd0000', '卡成ppt'],
    [10, 'red', '电竞级帧率'],
    [14, 'yellow', '难受'],
    [24, 'orange', '卡'],
    [40, 'green', '...'],
    [Infinity, '#425aef', '正常'],
  ];

  let frames = 0;
  let windowStart = performance.now();

  const tick = (now) => {
    frames++;
    const elapsed = now - windowStart;
    if (elapsed >= 1000) {
      const fps = Math.round((frames * 1000) / elapsed);
      const [, color, label] = LEVELS.find(([max]) => fps <= max);
      el.innerHTML = `FPS:${fps} <span style="color:${color}">${label}</span>`;
      frames = 0;
      windowStart = now;
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
