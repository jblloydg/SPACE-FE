/**
 * SPACE — shell.js  (owner: FE-1)
 * ------------------------------------------------------------------
 * Makes the layout (app/Views/layout/app.php) work on every page:
 *   1. Theme       -> PUT  /api/v1/me/preferences {"theme"}   (the back end saves it in a COOKIE)
 *   2. Bell        -> GET  /api/v1/notifications?unread=1     (meta.unread = number on the bell)
 *                     GET  /api/v1/notifications?per_page=5  (the list when the bell opens)
 *                     POST /api/v1/notifications/read-all  and  /notifications/{id}/read
 *   3. Role switch -> POST /api/v1/me/active-role {"role"}    (then go to that role's dashboard)
 *
 * It has its own tiny fetch() helper so the layout works on its own.
 * Page scripts (public/assets/js/pages/) can use it too: SPACE.shell.call(method, path, body).
 * INTEGRATION: when FE-2's api.js is merged into dev, pages can use SPACE.api instead.
 */
(function () {
  'use strict';

  var html = document.documentElement;
  var meta = function (name) {
    var el = document.querySelector('meta[name="' + name + '"]');
    return el ? el.getAttribute('content') : '';
  };
  var API = (meta('space-base') || '').replace(/\/$/, '') + '/api/v1';

  /** Escape text before putting it into HTML (XSS protection). */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Calls the API. Always resolves to the envelope {ok, data, meta} or {ok:false, error}. */
  function call(method, path, body) {
    var headers = { Accept: 'application/json' };
    if (body) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-Token'] = meta('csrf-token'); // CSRF protection
    return fetch(API + path, {
      method: method,
      headers: headers,
      credentials: 'same-origin', // sends the PHP session cookie
      body: body ? JSON.stringify(body) : undefined,
    })
      .then(function (res) {
        if (res.status === 204) return { ok: true, data: null, meta: {} };
        return res.json().catch(function () {
          return { ok: false, error: { message: 'Unexpected answer from the server (' + res.status + ').' } };
        });
      })
      .catch(function () { return { ok: false, error: { message: 'Cannot reach the server. Check your connection.' } }; });
  }

  /** Short message at the bottom of the screen (errors are never silent). */
  function notice(text, kind) {
    var box = document.createElement('div');
    box.className = 'alert alert-' + (kind || 'danger') + ' position-fixed bottom-0 start-50 translate-middle-x mb-4 shadow';
    box.style.zIndex = 2000;
    box.style.maxWidth = 'calc(100vw - 2rem)';
    box.setAttribute('role', kind === 'success' ? 'status' : 'alert');
    box.textContent = text;
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 5000);
  }

  /** "2026-12-06 14:33:51" -> "Today, 2:33 PM" / "Dec 4, 2:33 PM" */
  function when(stamp) {
    if (!stamp) return '';
    var d = new Date(String(stamp).replace(' ', 'T'));
    if (isNaN(d)) return stamp;
    var timeText = d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
    var today = new Date();
    if (d.toDateString() === today.toDateString()) return 'Today, ' + timeText;
    return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) + ', ' + timeText;
  }

  // ---- 1. Theme ------------------------------------------------------------
  function applyTheme(choice) {
    html.setAttribute('data-theme', choice);
    var real = choice;
    if (choice !== 'light' && choice !== 'dark') {
      real = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    html.setAttribute('data-bs-theme', real);
    document.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
      var on = btn.getAttribute('data-theme-choice') === choice;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function initTheme() {
    applyTheme(html.getAttribute('data-theme') || 'system');
    document.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var choice = btn.getAttribute('data-theme-choice');
        var before = html.getAttribute('data-theme');
        applyTheme(choice); // change right away, save in the background
        call('PUT', '/me/preferences', { theme: choice }).then(function (res) {
          if (!res.ok) { applyTheme(before); notice(res.error.message); }
        });
      });
    });
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (html.getAttribute('data-theme') === 'system') applyTheme('system');
      });
    }
  }

  // ---- 2. Notification bell -----------------------------------------------
  var bell = {};

  function setCount(n) {
    bell.count.hidden = n === 0;
    bell.count.textContent = n > 99 ? '99+' : String(n);
    bell.button.setAttribute('aria-label', n ? 'Notifications, ' + n + ' unread' : 'Notifications');
  }

  function refreshCount() {
    call('GET', '/notifications?unread=1&per_page=1').then(function (res) {
      if (res.ok) setCount(Number((res.meta && res.meta.unread) || 0));
    });
  }

  /**
   * The back end stores API paths as notification links ("/me/schedule?week_of=…",
   * "/join-requests", "/petitions/5"). This turns them into the matching PAGE,
   * if that page exists (the layout lists existing pages in data-pages).
   */
  function pageFor(link) {
    if (!link) return null;
    if (/^https?:/.test(link)) return link;
    var pages = [];
    try { pages = JSON.parse(document.body.getAttribute('data-pages') || '[]'); } catch (e) { pages = []; }
    var role = document.body.getAttribute('data-role');
    var parts = link.split('?');
    var path = parts[0];
    var query = parts[1] ? '?' + parts[1] : '';
    var id = (path.match(/\/(\d+)$/) || [])[1];
    var target = null;
    if (path === '/me/schedule') target = 'student/schedule' + query;
    else if (path === '/me/timetable') target = 'faculty/timetable' + query;
    else if (path === '/join-requests') {
      target = { MAYOR: 'mayor/dashboard', FACULTY: 'faculty/classes', BATCH_ADVISER: 'adviser/dashboard' }[role] || 'student/join';
    } else if (/^\/petitions/.test(path)) {
      target = ({ PROGRAM_HEAD: 'program-head/petitions', FACULTY: 'faculty/petitions' }[role] || 'student/petitions') + (id ? '?id=' + id : '');
    } else if (/^\/(reservations|overwrites|queue)/.test(path)) {
      target = role === 'PROGRAM_HEAD' ? 'program-head/approvals' : role === 'MAYOR' ? 'mayor/rooms' : 'faculty/reservations';
    }
    if (!target) return null;
    var page = target.split('?')[0];
    if (pages.indexOf(page) === -1) return null; // page not built yet -> no link
    var url = '/' + page.replace(/\/dashboard$/, '') + (target.indexOf('?') > -1 ? target.slice(target.indexOf('?')) : '');
    return (meta('space-base') || '') + url;
  }

  function itemHtml(n) {
    var unread = !n.read_at;
    var link = pageFor(n.link);
    var tag = link ? 'a' : 'div';
    var href = link ? ' href="' + esc(link) + '"' : '';
    return '<' + tag + ' class="sp-notif' + (unread ? ' is-unread' : '') + '"' + href + ' data-id="' + esc(n.id) + '">' +
      '<span class="sp-notif-icon" aria-hidden="true"><i class="bi bi-bell"></i></span>' +
      '<span style="min-width:0"><span class="sp-notif-title">' + esc(n.title) + '</span>' +
      (n.body ? '<span class="sp-notif-body">' + esc(n.body) + '</span>' : '') +
      '<span class="sp-notif-time">' + esc(when(n.created_at)) + (unread ? ' · New' : '') + '</span></span>' +
      '</' + tag + '>';
  }

  function loadList() {
    call('GET', '/notifications?per_page=5').then(function (res) {
      if (!res.ok) {
        bell.list.innerHTML = '<p class="sp-empty mb-0">' + esc(res.error.message) + '</p>';
        return;
      }
      setCount(Number((res.meta && res.meta.unread) || 0));
      var rows = res.data || [];
      bell.list.innerHTML = rows.length
        ? rows.map(itemHtml).join('')
        : '<div class="sp-empty"><i class="bi bi-bell-slash" aria-hidden="true"></i><strong>No notifications yet</strong>Changes to your classes and requests will show here.</div>';
    });
  }

  function initBell() {
    var root = document.querySelector('[data-bell]');
    if (!root) return;
    bell.button = root.querySelector('[data-bell-button]');
    bell.count = root.querySelector('[data-bell-count]');
    bell.list = root.querySelector('[data-bell-list]');

    refreshCount();
    setInterval(function () { if (!document.hidden) refreshCount(); }, 60000); // every minute
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshCount(); });

    // Load the list each time the bell opens.
    root.addEventListener('show.bs.dropdown', loadList);

    // Mark all as read
    root.querySelector('[data-bell-readall]').addEventListener('click', function () {
      call('POST', '/notifications/read-all').then(function (res) {
        if (res.ok) { loadList(); } else { notice(res.error.message); }
      });
    });

    // Opening one marks it as read (then follows its link, if it has one).
    bell.list.addEventListener('click', function (event) {
      var item = event.target.closest('.sp-notif.is-unread');
      if (item) call('POST', '/notifications/' + encodeURIComponent(item.getAttribute('data-id')) + '/read').then(refreshCount);
    });
  }

  // ---- 3. Role switcher ----------------------------------------------------
  function initRoleSwitch() {
    document.querySelectorAll('[data-role-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.classList.contains('active')) return;
        btn.disabled = true;
        call('POST', '/me/active-role', { role: btn.getAttribute('data-role-choice') }).then(function (res) {
          if (res.ok) {
            window.location.href = btn.getAttribute('data-target');
          } else {
            btn.disabled = false;
            notice(res.error.message);
          }
        });
      });
    });
  }

  // Share the helpers with page scripts.
  window.SPACE = window.SPACE || {};
  window.SPACE.shell = { call: call, notice: notice, esc: esc, when: when, refreshBell: refreshCount, pageFor: pageFor };

  /**
   * Bootstrap pop-up windows (.modal) must sit directly in <body>: the page wrapper (.sp-page) has its
   * own layer (z-index), so a window left inside it would show UNDER the dark backdrop and could not be clicked.
   * Pages can write their .modal anywhere; this moves it out when the page loads.
   */
  function liftModals() {
    // Same for side panels (.offcanvas) that a page puts in its content (not the layout's own sidebar).
    document.querySelectorAll('.sp-page .modal, .sp-main .offcanvas').forEach(function (m) { document.body.appendChild(m); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    liftModals();
    initTheme();
    initBell();
    initRoleSwitch();
  });
})();
