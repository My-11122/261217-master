/* 原型预览模式探针：在 /prototype/ 目录预览时标记 prototype 模式，
   供 common.js 的 CG.href() 将站内链接改写为 prototype/<file>。
   由各 prototype HTML 在 <head> 中以同步脚本引入，等价于原内联逻辑。 */
(function () {
  try {
    if (!/^v1_|_static\./.test(location.pathname.split('/').pop())) {
      document.documentElement.setAttribute('data-mode', 'prototype');
    }
  } catch (e) {}
})();
