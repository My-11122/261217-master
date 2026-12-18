/* 登录页 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;

  const CAPTCHAS = ['7k3P', 'm9Qx', 'B4nR', 't6Wk', 'x2Hd'];
  let capIdx = 0;

  document.body.innerHTML =
    '<div class="login">' +
      '<section class="login-hero" aria-label="平台介绍">' +
        '<a class="brand" href="index.html">' +
          '<span class="brand-mark">' + icon('sun') + '</span>' +
          '<span class="brand-text"><span class="brand-name">辰光 Agent</span><span class="brand-sub">企业级 AI Agent 管理平台</span></span>' +
        '</a>' +
        '<div class="hero-main">' +
          '<span class="hero-kicker"><i></i>统一大模型与 Agent 运营底座</span>' +
          '<h1 class="hero-title">让每一个 Agent 的<em>搭建、发布与运行</em>都有迹可循</h1>' +
          '<p class="hero-desc">从模型接入、提示词工程、知识库检索到工具编排与对话追踪，辰光 Agent 平台把企业内的大模型能力整合成可管理、可审计、可扩展的智能体生产线。</p>' +
          '<div class="hero-points">' +
            '<div class="hero-point"><span class="hp-ico">' + icon('bot') + '</span>Agent 全生命周期管理</div>' +
            '<div class="hero-point"><span class="hp-ico">' + icon('database') + '</span>知识库 RAG 检索增强</div>' +
            '<div class="hero-point"><span class="hp-ico">' + icon('shield') + '</span>RBAC 细粒度权限控制</div>' +
            '<div class="hero-point"><span class="hp-ico">' + icon('activity') + '</span>全链路追踪与运行监控</div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><div class="hs-value">12</div><div class="hs-label">已上线 Agent</div></div>' +
          '<div class="hero-stat"><div class="hs-value">45.7M</div><div class="hs-label">月度 Token 调用</div></div>' +
          '<div class="hero-stat"><div class="hs-value">98.5%</div><div class="hs-label">平均成功率</div></div>' +
        '</div>' +
      '</section>' +
      '<section class="login-panel">' +
        '<div class="login-card">' +
          '<h1>登录辰光 Agent</h1>' +
          '<p class="lc-sub">使用平台账号登录，进入企业级 Agent 管理工作台</p>' +
          '<form class="login-form" id="loginForm" novalidate>' +
            '<div class="field"><label for="username">用户名</label><input class="input" id="username" autocomplete="username" placeholder="请输入用户名" value="admin"></div>' +
            '<div class="field"><label for="password">密码</label><input class="input" id="password" type="password" autocomplete="current-password" placeholder="请输入密码" value="123456"></div>' +
            '<div class="field"><label for="captcha">验证码</label>' +
              '<div class="captcha-row"><input class="input" id="captcha" placeholder="请输入右侧验证码" maxlength="4"><span class="captcha-img" id="captchaImg" role="button" tabindex="0" title="点击刷新验证码" aria-label="验证码图片，点击刷新">' + CAPTCHAS[0] + '</span></div>' +
              '<span class="hint">验证码 5 分钟内有效，点击图片可刷新</span>' +
            '</div>' +
            '<div class="login-error" id="loginError" hidden>' + icon('alert') + '<span></span></div>' +
            '<div class="login-opts"><label class="check"><input type="checkbox"> 记住登录状态</label><button type="button" class="link link-btn" id="forgot">忘记密码？</button></div>' +
            '<button class="btn btn-primary login-btn" type="submit" id="loginBtn">' + icon('logout') + '登录</button>' +
          '</form>' +
          '<div class="login-hint"><span>演示账号：<code>admin</code> / <code>123456</code>，验证码任意 4 位</span><span class="tag tag-blue">Mock</span></div>' +
          '<div class="login-foot">© 2026 辰光 Agent 平台 · 企业级 AI Agent 管理平台</div>' +
        '</div>' +
      '</section>' +
    '</div>' +
    '<div class="toast-root" id="toastRoot" aria-live="polite"></div>';

  document.querySelector('.brand').setAttribute('href', CG.href('index.html'));

  const capImg = document.getElementById('captchaImg');
  function refreshCap() {
    capIdx = (capIdx + 1) % CAPTCHAS.length;
    capImg.textContent = CAPTCHAS[capIdx];
  }
  capImg.addEventListener('click', refreshCap);
  capImg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); refreshCap(); } });

  const err = document.getElementById('loginError');
  const showErr = function (msg) {
    err.hidden = false;
    err.querySelector('span').textContent = msg;
  };

  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value;
    const c = document.getElementById('captcha').value.trim();
    if (!u || !p || !c) return showErr('请输入用户名、密码和验证码');
    if (c.length !== 4) return showErr('验证码错误，请输入 4 位验证码');
    if (u !== 'admin' || p !== '123456') return showErr('用户名或密码错误');
    err.hidden = true;
    const btn = document.getElementById('loginBtn');
    btn.disabled = true;
    btn.textContent = '登录中…';
    setTimeout(function () {
      try {
        localStorage.setItem('access_token', 'demo.' + Date.now() + '.token');
        localStorage.setItem('user', JSON.stringify({ username: u, email: 'admin@example.com' }));
      } catch (ex) { /* ignore */ }
      location.href = CG.href('index.html');
    }, 500);
  });

  document.getElementById('forgot').addEventListener('click', function (e) {
    e.preventDefault();
    CG.toast('请联系系统管理员重置密码（原型演示）', 'warn');
  });
})();
