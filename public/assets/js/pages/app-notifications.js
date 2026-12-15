/**
 * SPACE — Notifications (owner: FE-1). Page: app/Views/pages/app/notifications.php
 * ------------------------------------------------------------------
 *   - GET    /api/v1/notifications              data[]: id, type, title, body, link, read_at, created_at · meta.unread
 *   - POST   /api/v1/notifications/{id}/read
 *   - POST   /api/v1/notifications/read-all
 *   - DELETE /api/v1/notifications/{id}
 * After every change the bell in the header is refreshed (shell.refreshBell).
 */
(function () {
  'use strict';

  var shell, esc;
  var items = [];
  var filter = 'all';

  // Icon per notification type (anything else gets a bell)
  var ICON = [
    [/ONLINE/, 'camera-video'], [/MOVED|CHANGED/, 'arrow-left-right'], [/RELEASE/, 'calendar-x'],
    [/JOIN|ENROLL/, 'person-check'], [/OVERWRIT/, 'arrow-repeat'], [/QUEUE/, 'hourglass-split'],
    [/RESERV|ROOM|BOOK/, 'door-open'], [/PETITION/, 'megaphone'], [/ATTEND/, 'clipboard-check'],
    [/ANNOUNCE/, 'broadcast'], [/HOLIDAY|SUSPEN|BLOCK/, 'calendar-event'],
  ];
  function icon(type) {
    for (var i = 0; i < ICON.length; i++) if (ICON[i][0].test(type || '')) return ICON[i][1];
    return 'bell';
  }

  function q(sel) { return document.querySelector(sel); }

  function load() {
    return shell.call('GET', '/notifications').then(function (res) {
      if (!res.ok) { q('[data-list]').innerHTML = '<div class="alert alert-danger mb-0" role="alert">' + esc(res.error.message || 'Could not load notifications.') + '</div>'; return; }
      items = res.data || [];
      draw();
    });
  }

  function draw() {
    var unread = items.filter(function (n) { return !n.read_at; }).length;
    q('[data-unread-count]').textContent = unread ? '(' + unread + ')' : '';
    q('[data-read-all]').disabled = !unread;
    var list = filter === 'unread' ? items.filter(function (n) { return !n.read_at; }) : items;
    var box = q('[data-list]');
    if (!list.length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-bell-slash" aria-hidden="true"></i><strong>' +
        (filter === 'unread' ? 'All caught up' : 'No notifications yet') + '</strong>' +
        (filter === 'unread' ? 'You have read everything.' : 'Changes to your classes, requests and rooms show here.') + '</div>';
      return;
    }
    box.innerHTML = '<ul class="sp-notif-list">' + list.map(function (n) {
      var unreadNow = !n.read_at;
      var link = shell.pageFor ? shell.pageFor(n.link) : null;
      return '<li class="sp-notif-row' + (unreadNow ? ' is-unread' : '') + '" data-row="' + esc(n.id) + '">' +
        '<span class="sp-notif-row-icon" aria-hidden="true"><i class="bi bi-' + icon(n.type) + '"></i></span>' +
        '<div class="sp-notif-row-main">' +
          (link
            ? '<a class="sp-notif-row-title" href="' + esc(link) + '" data-open="' + esc(n.id) + '">' + esc(n.title) + '</a>'
            : '<span class="sp-notif-row-title">' + esc(n.title) + '</span>') +
          (n.body ? '<span class="sp-notif-row-body">' + esc(n.body) + '</span>' : '') +
          '<span class="sp-notif-row-time">' + esc(shell.when(n.created_at)) + (unreadNow ? ' · <strong>New</strong>' : '') + '</span>' +
        '</div>' +
        '<div class="sp-notif-row-actions">' +
          (unreadNow ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-read="' + esc(n.id) + '">Mark read</button>' : '') +
          '<button type="button" class="btn btn-outline-secondary btn-sm sp-icon-btn" data-delete="' + esc(n.id) + '" aria-label="Delete this notification"><i class="bi bi-trash" aria-hidden="true"></i></button>' +
        '</div>' +
      '</li>';
    }).join('') + '</ul>';
  }

  function find(id) { return items.filter(function (n) { return String(n.id) === String(id); })[0]; }

  function markRead(id) {
    return shell.call('POST', '/notifications/' + encodeURIComponent(id) + '/read').then(function (res) {
      if (!res.ok) { shell.notice(res.error.message || 'Could not mark it read.'); return false; }
      var n = find(id); if (n) n.read_at = n.read_at || new Date().toISOString();
      if (shell.refreshBell) shell.refreshBell();
      return true;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    load();

    document.querySelectorAll('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.getAttribute('data-filter');
        document.querySelectorAll('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        draw();
      });
    });

    q('[data-read-all]').addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      shell.call('POST', '/notifications/read-all').then(function (res) {
        if (!res.ok) { btn.disabled = false; shell.notice(res.error.message || 'Could not mark them read.'); return; }
        if (shell.refreshBell) shell.refreshBell();
        load();
      });
    });

    q('[data-list]').addEventListener('click', function (ev) {
      var r = ev.target.closest('[data-read]');
      if (r) { r.disabled = true; markRead(r.getAttribute('data-read')).then(draw); return; }
      var d = ev.target.closest('[data-delete]');
      if (d) {
        d.disabled = true;
        shell.call('DELETE', '/notifications/' + encodeURIComponent(d.getAttribute('data-delete'))).then(function (res) {
          if (!res.ok) { d.disabled = false; shell.notice(res.error.message || 'Could not delete it.'); return; }
          items = items.filter(function (n) { return String(n.id) !== d.getAttribute('data-delete'); });
          if (shell.refreshBell) shell.refreshBell();
          draw();
        });
        return;
      }
      var open = ev.target.closest('[data-open]');
      if (open) {
        var n = find(open.getAttribute('data-open'));
        if (n && !n.read_at) {
          // Mark read first, then follow the link.
          ev.preventDefault();
          var href = open.getAttribute('href');
          markRead(n.id).then(function () { location.href = href; });
        }
      }
    });
  });
})();
