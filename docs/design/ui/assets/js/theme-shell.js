/* 原型外壳主题探针：静态直开页面时标记 shell 模式。
   由各 HTML 在 <head> 中以同步脚本引入，等价于原内联逻辑。 */
(function () {
  try {
    if (!/^v1_|_static\./.test(location.pathname.split('/').pop())) {
      document.documentElement.setAttribute('data-theme', 'shell');
    }
  } catch (e) {}
})();
