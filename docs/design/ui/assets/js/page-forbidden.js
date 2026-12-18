/* 403 无权限页面（独立页） */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const params = CG.q();
  const from = params.get('from') || '/models/create';

  document.body.innerHTML =
    '<main class="forbidden-page">' +
      '<div class="forbidden-card">' +
        '<div class="forbidden-art"><span class="ring"></span><span class="core">' + icon('lock') + '</span></div>' +
        '<div class="forbidden-code">403 FORBIDDEN</div>' +
        '<h1>抱歉，您没有权限访问该页面</h1>' +
        '<p>当前账号的角色未被授予访问此页面所需的权限码。如需访问，请联系管理员在「角色管理 → 分配权限」中为您补充对应权限。</p>' +
        (params.get('from') ? '<div class="forbidden-path">' + icon('pin') + '受限路径：' + CG.esc(from) + '</div>' : '') +
        '<div class="forbidden-actions">' +
          '<a class="btn btn-primary" href="' + CG.href('index.html') + '">' + icon('home') + '返回首页</a>' +
          '<a class="btn" href="' + CG.href('login.html') + '">' + icon('logout') + '退出登录</a>' +
        '</div>' +
      '</div>' +
    '</main>';

  const logout = document.querySelectorAll('.forbidden-actions a')[1];
  if (logout) {
    logout.addEventListener('click', function () {
      try {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
      } catch (e) { /* ignore */ }
    });
  }
})();
