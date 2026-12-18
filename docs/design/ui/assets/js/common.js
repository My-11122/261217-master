/* ==========================================================================
   共享模块：权限判定、页面外壳（侧栏 / 顶栏）、通用交互、图表
   ========================================================================== */
(function () {
  'use strict';

  const CG = window.CG;
  const icon = CG.icon;

  /* 截图 / 独立壳模式：用预置 query 覆盖当前页面的查询参数（file:// 下无法带 ?a=b） */
  if (window.CG_QUERY && window.CG_QUERY.trim()) {
    const q = window.CG_QUERY.trim();
    window.__CG_PARAMS__ = {};
    q.split('&').forEach(function (kv) {
      const p = kv.split('=');
      if (p[0]) window.__CG_PARAMS__[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
  }
  CG.q = function () {
    const base = {};
    new URLSearchParams(location.search).forEach(function (v, k) { base[k] = v; });
    if (window.__CG_PARAMS__) {
      Object.keys(window.__CG_PARAMS__).forEach(function (k) { base[k] = window.__CG_PARAMS__[k]; });
    }
    const api = {
      get: function (k) { return Object.prototype.hasOwnProperty.call(base, k) ? base[k] : null; },
      has: function (k) { return Object.prototype.hasOwnProperty.call(base, k); }
    };
    return api;
  };

  /* ------------------------------------------------------------------------
     权限判定（与 PRD 10.1.3 / FR-4.2 一致）
     ------------------------------------------------------------------------ */
  CG.hasPerm = function (code, persona) {
    if (!persona) return true;
    if (persona.superuser) return true;
    const list = persona.codes || [];
    if (list.indexOf(code) !== -1) return true;
    const res = code.split(':')[0];
    if (list.indexOf(res + ':*') !== -1) return true;
    if (list.indexOf('*') !== -1) return true;
    return false;
  };

  CG.hasAll = function (codes, persona) {
    return codes.every(function (c) { return CG.hasPerm(c, persona); });
  };

  CG.getPersona = function () {
    let key = 'admin';
    try {
      key = sessionStorage.getItem('cg_persona') || 'admin';
    } catch (e) {
      key = 'admin';
    }
    return CG.PERSONAS[key] || CG.PERSONAS.admin;
  };

  CG.setPersona = function (key) {
    try {
      sessionStorage.setItem('cg_persona', key);
    } catch (e) {
      /* ignore */
    }
  };

  /* ------------------------------------------------------------------------
     菜单定义
     ------------------------------------------------------------------------ */
  const MENU = [
    { group: '平台功能' },
    { path: 'index.html', label: '工作台', icon: 'layout' },
    { path: 'agents.html', label: 'Agent管理', icon: 'bot', perm: 'agent:read' },
    { path: 'models.html', label: '模型管理', icon: 'brain', perm: 'model:read' },
    { path: 'providers.html', label: '供应商管理', icon: 'server', perm: 'provider:read' },
    { path: 'prompts.html', label: 'Prompt管理', icon: 'fileText', perm: 'prompt:read' },
    { path: 'knowledge.html', label: '知识库', icon: 'database', perm: 'knowledge:read' },
    { path: 'tools.html', label: '工具管理', icon: 'wrench', perm: 'tool:read' },
    { path: 'conversations.html', label: '对话日志', icon: 'message' },
    { path: 'analytics.html', label: '数据统计', icon: 'chart' },
    { group: '系统设置' },
    {
      key: 'system', label: '系统管理', icon: 'settings', children: [
        { path: 'system-users.html', label: '用户管理', perm: 'user:read' },
        { path: 'system-roles.html', label: '角色管理', perm: 'role:read' },
        { path: 'system-permissions.html', label: '权限管理', perm: 'permission:read' },
        { path: 'system-api-keys.html', label: 'API密钥' },
        { path: 'system-audit.html', label: '审计日志' },
        { path: 'system-alerts.html', label: '告警规则' },
        { path: 'system-settings.html', label: '系统配置' }
      ]
    }
  ];

  CG.MENU = MENU;

  /* ------------------------------------------------------------------------
     工具函数
     ------------------------------------------------------------------------ */
  CG.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };

  CG.fmt = function (n) {
    return Number(n).toLocaleString('en-US');
  };

  CG.fmtCompact = function (n) {
    if (n >= 1e8) return (n / 1e8).toFixed(2) + ' 亿';
    if (n >= 1e4) return (n / 1e4).toFixed(2) + ' 万';
    return CG.fmt(n);
  };

  CG.initial = function (name) {
    const s = String(name || '').trim();
    if (!s) return '?';
    return s.charAt(0).toUpperCase();
  };

  /* ------------------------------------------------------------------------
     页面外壳
     opts = { active, title, crumb, actions(html), content(html), perm, needPerms:[...] }
     ------------------------------------------------------------------------ */
  /* 菜单链接改写：在 /docs/design/ui/prototype/ 预览模式下 → prototype/<file>；其余（如 v1_ 静态壳）保持同目录 */
  CG.href = function (path) {
    if (document.documentElement.getAttribute('data-mode') === 'prototype' && /^[a-z0-9-]+\.html/.test(path)) {
      return 'prototype/' + path;
    }
    return path;
  };

  CG.mount = function (opts) {
    const persona = CG.getPersona();
    const roleKey = (function () {
      try { return sessionStorage.getItem('cg_persona') || 'admin'; } catch (e) { return 'admin'; }
    })();

    const denied = opts.needPerms && !CG.hasAll(opts.needPerms, persona);

    /* ---- 侧栏菜单 ---- */
    let navHtml = '';
    MENU.forEach(function (item) {
      if (item.group) {
        navHtml += '<li class="nav-group">' + CG.esc(item.group) + '</li>';
        return;
      }
      if (item.children) {
        const visible = item.children.filter(function (c) { return !c.perm || CG.hasPerm(c.perm, persona); });
        if (!visible.length) return;
        const isSysActive = item.children.some(function (c) { return c.path === opts.active; });
        const open = isSysActive || opts.active.indexOf('system-') === 0;
        navHtml += '<li><button class="nav-item' + (isSysActive ? ' active-sub' : '') + '" type="button" data-toggle="sys" aria-expanded="' + open + '">' +
          '<span class="nav-ico">' + icon(item.icon) + '</span><span>' + item.label + '</span>' + icon('chevronDown', 'nav-chevron') + '</button>' +
          '<ul class="nav-sub" data-sub="sys"' + (open ? '' : ' hidden') + '>' +
          visible.map(function (c) {
            return '<li><a class="nav-subitem' + (c.path === opts.active ? ' active' : '') + '" href="' + CG.href(c.path) + '">' + c.label + '</a></li>';
          }).join('') +
          '</ul></li>';
        return;
      }
      if (item.perm && !CG.hasPerm(item.perm, persona)) return;
      navHtml += '<li><a class="nav-item' + (item.path === opts.active ? ' active' : '') + '" href="' + CG.href(item.path) + '"' +
        (item.path === opts.active ? ' aria-current="page"' : '') + '><span class="nav-ico">' + icon(item.icon) + '</span><span>' + item.label + '</span></a></li>';
    });

    /* ---- 角色切换器 ---- */
    const roleOptions = Object.keys(CG.PERSONAS).map(function (k) {
      return '<option value="' + k + '"' + (k === roleKey ? ' selected' : '') + '>' + CG.esc(CG.PERSONAS[k].label) + '</option>';
    }).join('');

    const crumbs = (opts.crumb || [opts.title]).map(function (c, i, arr) {
      if (i === arr.length - 1) return '<span class="crumb-current">' + CG.esc(c) + '</span>';
      return '<a href="' + CG.href(opts.crumbLinks && opts.crumbLinks[i] ? opts.crumbLinks[i] : 'index.html') + '">' + CG.esc(c) + '</a><span class="crumb-sep">/</span>';
    }).join('');

    const html =
      '<div class="app">' +
        '<aside class="sidebar" aria-label="主导航">' +
          '<a class="brand" href="index.html">' +
            '<span class="brand-mark">' + icon('sun') + '</span>' +
            '<span class="brand-text"><span class="brand-name">辰光 Agent</span><span class="brand-sub">企业级 Agent 平台</span></span>' +
          '</a>' +
          '<nav class="nav"><ul>' + navHtml + '</ul></nav>' +
          '<div class="sidebar-foot">' +
            '<a class="sidebar-user" href="profile.html">' +
              '<span class="avatar avatar-onnav">' + (persona.superuser ? '管' : CG.initial(persona.label)) + '</span>' +
              '<span class="su-meta"><span class="su-name">' + (persona.superuser ? '系统管理员' : CG.esc(persona.label.split('（')[0])) + '</span><span class="su-mail">' + (persona.superuser ? 'admin@example.com' : '当前演示角色') + '</span></span>' +
              '<span class="su-gear" title="个人中心">' + icon('settings') + '</span>' +
            '</a>' +
          '</div>' +
        '</aside>' +
        '<div class="main">' +
          '<header class="topbar">' +
            '<nav class="crumbs" aria-label="面包屑">' + crumbs + '</nav>' +
            '<span class="topbar-spacer"></span>' +
            '<label class="top-search">' + icon('search') + '<input type="search" placeholder="搜索 Agent、模型、Prompt…" aria-label="全局搜索"></label>' +
            '<div class="role-switch" title="仅原型演示：切换角色查看菜单/按钮权限显隐">' +
              '<span class="role-label">演示角色</span>' +
              '<select id="personaSelect" aria-label="切换演示角色">' + roleOptions + '</select>' +
            '</div>' +
            '<a class="icon-btn" href="system-alerts.html" title="通知" aria-label="通知">' + icon('bell') + '<span class="ping"></span></a>' +
            '<div class="user-menu">' +
              '<button class="user-trigger" type="button" id="userTrigger" aria-haspopup="true" aria-expanded="false">' +
                '<span class="avatar avatar-sm">' + (persona.superuser ? '管' : CG.initial(persona.label)) + '</span>' +
                '<span class="u-name">' + (persona.superuser ? '管理员' : '演示角色') + '</span>' + icon('chevronDown') +
              '</button>' +
              '<div class="menu" id="userMenu" hidden>' +
                '<div class="menu-head"><div class="mh-name">' + (persona.superuser ? '系统管理员' : CG.esc(persona.label.split('（')[0])) + '</div><div class="mh-sub">' + (persona.superuser ? 'admin@example.com' : '权限演示视图') + '</div></div>' +
                '<div class="menu-sep"></div>' +
                '<a class="menu-item" href="profile.html">' + icon('user') + '我的账户</a>' +
                '<a class="menu-item" href="settings.html">' + icon('settings') + '账户设置</a>' +
                '<div class="menu-sep"></div>' +
                '<a class="menu-item is-danger" href="login.html">' + icon('logout') + '退出登录</a>' +
              '</div>' +
            '</div>' +
          '</header>' +
          '<main class="content"><div class="page" id="pageRoot">' + (denied ? CG.deniedHtml(opts.needPerms) : (opts.content || '')) + '</div></main>' +
        '</div>' +
      '</div>' +
      '<div class="toast-root" id="toastRoot" aria-live="polite"></div>';

    document.body.innerHTML = html;

    /* ---- 顶栏交互 ---- */
    const keepHref = function (h) {
      if (!h) return h;
      if (/^[a-z0-9-]+\.html/.test(h)) return CG.href(h);
      return h;
    };
    document.getElementById('pageRoot').addEventListener('click', function (e) {
      const a = e.target.closest('a[href]');
      if (a) a.setAttribute('href', keepHref(a.getAttribute('href')));
    });

    const ps = document.getElementById('personaSelect');
    if (ps) {
      ps.addEventListener('change', function () {
        CG.setPersona(ps.value);
        window.location.reload();
      });
    }

    const trigger = document.getElementById('userTrigger');
    const menu = document.getElementById('userMenu');
    if (trigger && menu) {
      trigger.addEventListener('click', function (e) {
        e.stopPropagation();
        const open = menu.hidden;
        menu.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('click', function (e) {
        if (!menu.hidden && !menu.contains(e.target)) {
          menu.hidden = true;
          trigger.setAttribute('aria-expanded', 'false');
        }
      });
    }

    /* 侧栏、面包屑、品牌、用户菜单里的链接（在 prototype 预览模式下改写为 prototype/<file>） */
    document.querySelectorAll('.sidebar a[href], .crumbs a[href], .menu a[href]').forEach(function (a) {
      a.setAttribute('href', keepHref(a.getAttribute('href')));
    });
    document.querySelectorAll('.denied a[href]').forEach(function (a) {
      a.setAttribute('href', keepHref(a.getAttribute('href')));
    });

    document.querySelectorAll('[data-toggle="sys"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const sub = document.querySelector('[data-sub="sys"]');
        if (!sub) return;
        const open = sub.hidden;
        sub.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
      });
    });

    return { persona: persona, denied: denied, root: document.getElementById('pageRoot') };
  };

  CG.deniedHtml = function (perms) {
    const list = (perms || []).map(function (p) {
      return '<span class="code-chip">' + CG.esc(p) + '</span>';
    }).join(' ');
    return '<div class="denied">' +
      '<span class="denied-icon">' + icon('shield') + '</span>' +
      '<h2>抱歉，您没有权限访问该页面</h2>' +
      '<p>当前账号缺少访问此页面所需的权限。如需访问，请联系管理员在角色管理中为您分配相应权限。</p>' +
      (list ? '<div class="denied-code">所需权限：' + list + '</div>' : '') +
      '<div class="denied-actions"><a class="btn btn-primary" href="index.html">' + icon('home') + '返回首页</a><a class="btn" href="forbidden.html">查看 403 说明</a></div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------------
     轻提示
     ------------------------------------------------------------------------ */
  CG.toast = function (msg, type) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'warn' ? ' is-warn' : '');
    el.innerHTML = icon(type === 'warn' ? 'alert' : 'circleCheck') + '<span>' + CG.esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 220);
    }, 2400);
  };

  /* ------------------------------------------------------------------------
     弹窗（确认框 / 自定义内容）
     ------------------------------------------------------------------------ */
  CG.closeModal = function () {
    document.querySelectorAll('.modal-backdrop').forEach(function (n) { n.remove(); });
  };

  CG.modal = function (opts) {
    CG.closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML =
      '<div class="modal' + (opts.wide ? ' is-wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + CG.esc(opts.title) + '">' +
        '<div class="modal-head">' +
          '<div><div class="modal-title">' + CG.esc(opts.title) + '</div>' + (opts.desc ? '<div class="modal-desc">' + CG.esc(opts.desc) + '</div>' : '') + '</div>' +
          '<button class="btn btn-icon" type="button" data-close aria-label="关闭">' + icon('x') + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('[data-close]')) CG.closeModal();
    });
    return wrap;
  };

  CG.confirm = function (title, message, okText, onOk) {
    const w = CG.modal({
      title: title,
      desc: message,
      body: '',
      foot: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-danger-solid" type="button" id="confirmOk">' + CG.esc(okText || '确认') + '</button>'
    });
    w.querySelector('#confirmOk').addEventListener('click', function () {
      CG.closeModal();
      if (onOk) onOk();
    });
  };

  /* ------------------------------------------------------------------------
     图表
     ------------------------------------------------------------------------ */
  CG.spark = function (values, color, w, h) {
    w = w || 76; h = h || 24;
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    const range = max - min || 1;
    const pts = values.map(function (v, i) {
      const x = (i / (values.length - 1)) * (w - 2) + 1;
      const y = h - 2 - ((v - min) / range) * (h - 5);
      return [x, y];
    });
    const line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    const area = line + ' L' + (w - 1) + ' ' + h + ' L1 ' + h + ' Z';
    const id = 'sg' + Math.random().toString(36).slice(2, 8);
    const last = pts[pts.length - 1];
    return '<svg class="metric-spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + color + '" stop-opacity="0.22"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + id + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.4" fill="' + color + '" stroke="#fff" stroke-width="1.2"/>' +
    '</svg>';
  };

  CG.lineChart = function (labels, series, opts) {
    opts = opts || {};
    const W = opts.w || 640, H = opts.h || 240;
    const padL = 46, padR = 18, padT = 16, padB = 30;
    const iw = W - padL - padR, ih = H - padT - padB;
    const all = [];
    series.forEach(function (s) { all.push.apply(all, s.values); });
    let max = Math.max.apply(null, all);
    const min = opts.min != null ? opts.min : 0;
    if (opts.round) max = Math.ceil(max / opts.round) * opts.round;
    const range = (max - min) || 1;
    const x = function (i) { return padL + (i / Math.max(1, labels.length - 1)) * iw; };
    const y = function (v) { return padT + ih - ((v - min) / range) * ih; };

    let html = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + CG.esc(opts.aria || '折线图') + '">';
    html += '<defs>';
    series.forEach(function (s, si) {
      html += '<linearGradient id="lg' + si + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.color + '" stop-opacity="0.22"/><stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient>';
    });
    html += '</defs>';

    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const v = min + (range * i) / ticks;
      const yy = y(v);
      html += '<line class="grid-line" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yy + '" y2="' + yy + '"/>';
      html += '<text x="' + (padL - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + (opts.tickFmt ? opts.tickFmt(v) : Math.round(v).toLocaleString('en-US')) + '</text>';
    }
    labels.forEach(function (l, i) {
      html += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + CG.esc(l) + '</text>';
    });

    series.forEach(function (s, si) {
      const pts = s.values.map(function (v, i) { return [x(i), y(v)]; });
      const line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      if (s.area !== false) {
        html += '<path d="' + line + ' L' + x(labels.length - 1).toFixed(1) + ' ' + (padT + ih) + ' L' + padL + ' ' + (padT + ih) + ' Z" fill="url(#lg' + si + ')"/>';
      }
      html += '<path d="' + line + '" fill="none" stroke="' + s.color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"' + (s.dash ? ' stroke-dasharray="5 4"' : '') + '/>';
      pts.forEach(function (p) {
        html += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="#fff" stroke="' + s.color + '" stroke-width="2"/>';
      });
    });
    html += '</svg>';
    return html;
  };

  CG.barChart = function (labels, values, opts) {
    opts = opts || {};
    const W = opts.w || 640, H = opts.h || 240;
    const padL = 46, padR = 18, padT = 16, padB = 30;
    const iw = W - padL - padR, ih = H - padT - padB;
    let max = Math.max.apply(null, values);
    if (opts.round) max = Math.ceil(max / opts.round) * opts.round;
    const range = max || 1;
    const n = values.length;
    const slot = iw / n;
    const bw = Math.min(opts.barW || 34, slot * 0.56);

    let html = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + CG.esc(opts.aria || '柱状图') + '">';
    html += '<defs><linearGradient id="barG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A93F5"/><stop offset="1" stop-color="#1F6FEB"/></linearGradient></defs>';
    for (let i = 0; i <= 4; i++) {
      const v = (range * i) / 4;
      const yy = padT + ih - (v / range) * ih;
      html += '<line class="grid-line" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yy + '" y2="' + yy + '"/>';
      html += '<text x="' + (padL - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + (opts.tickFmt ? opts.tickFmt(v) : Math.round(v).toLocaleString('en-US')) + '</text>';
    }
    values.forEach(function (v, i) {
      const h = (v / range) * ih;
      const cx = padL + slot * i + slot / 2;
      const fill = opts.colors && opts.colors[i] ? opts.colors[i] : 'url(#barG)';
      html += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (padT + ih - h).toFixed(1) + '" width="' + bw + '" height="' + Math.max(0, h).toFixed(1) + '" rx="5" fill="' + fill + '"/>';
      html += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + CG.esc(labels[i]) + '</text>';
    });
    html += '</svg>';
    return html;
  };

  CG.donut = function (items, centerValue, centerLabel) {
    const size = 168, r = 62, c = 2 * Math.PI * r, cx = 100, cy = 100;
    const total = items.reduce(function (a, b) { return a + b[1]; }, 0) || 1;
    let off = 0;
    let segs = '';
    items.forEach(function (it) {
      const len = (it[1] / total) * c;
      segs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + it[2] + '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>';
      off += len;
    });
    return '<div class="donut-wrap">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 200 200" role="img" aria-label="' + CG.esc(centerLabel || '占比图') + '">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#E7F0FA" stroke-width="20"/>' + segs +
      '</svg>' +
      '<div class="donut-center"><div class="dc-value">' + CG.esc(centerValue) + '</div><div class="dc-label">' + CG.esc(centerLabel) + '</div></div>' +
    '</div>';
  };

  CG.stars = function (n) {
    let h = '<span class="stars" aria-label="评分 ' + n + ' / 5">';
    for (let i = 1; i <= 5; i++) h += icon('star', i <= n ? '' : 'off');
    return h + '</span>';
  };

  CG.permChip = function (code) {
    const res = code.split(':')[0];
    const wild = code.indexOf(':') === code.length - 1 || code === '*' || /:\*$/.test(code);
    const cls = /^[a-z]+:/.test(code) && !wild ? 'res res-' + res : 'is-wild';
    return '<span class="code-chip ' + cls + '">' + CG.esc(code) + '</span>';
  };

  CG.emptyRows = function (cols, text) {
    return '<tr><td colspan="' + cols + '"><div class="empty">' + icon('inbox') + '<div class="e-title">' + CG.esc(text || '暂无数据') + '</div></div></td></tr>';
  };

  /* 给按钮绑定演示 Toast（静态原型：操作只做提示反馈） */
  CG.demoAction = function (root) {
    if (!root) return;
    root.addEventListener('click', function (e) {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      e.preventDefault();
      CG.toast(el.getAttribute('data-action'), el.getAttribute('data-tone') === 'warn' ? 'warn' : 'ok');
    });
  };
})();
