/*
 * @Description: 移动端侧栏悬浮卡片（FixedCardWidget / RemoveFixedCardWidget 由页面内联 onclick 调用）
 * @Author: 5t5
 * @Time: 2024/1/28 17:28
 *
 * 2026-12-31 重构：修掉循环里泄漏的全局变量 i、className.indexOf 判断，统一用 classList。
 */
(() => {
  const FIXED_CLASS = 'fixed-card-widget';
  const QUIT_BOX_ID = 'quit-box';

  const pick = (type, name, index) =>
    type === 'id' ? document.getElementById(name) : document.getElementsByClassName(name)[index];

  const createQuitBox = () => {
    if (document.getElementById(QUIT_BOX_ID)) return;
    document
      .getElementById('aside-content')
      ?.insertAdjacentHTML('beforebegin', '<div id="quit-box" onclick="RemoveFixedCardWidget()"></div>');
  };

  const removeFixedCardWidget = () => {
    document.querySelectorAll(`.${FIXED_CLASS}`).forEach((el) => el.classList.remove(FIXED_CLASS));
    document.getElementById(QUIT_BOX_ID)?.remove();
  };

  const fixedCardWidget = (type, name, index) => {
    const card = pick(type, name, index);
    if (!card) return;

    const alreadyFixed = card.classList.contains(FIXED_CLASS);
    // 先清掉上一个（防止卡片叠加），再决定要不要固定这一张
    removeFixedCardWidget();
    if (alreadyFixed) return;

    createQuitBox();
    card.classList.add(FIXED_CLASS);
  };

  window.FixedCardWidget = fixedCardWidget;
  window.RemoveFixedCardWidget = removeFixedCardWidget;

  // 切换页面后不留残影
  removeFixedCardWidget();
})();
