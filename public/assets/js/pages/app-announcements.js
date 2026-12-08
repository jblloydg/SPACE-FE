/**
 * SPACE — Announcements (owner: FE-1). Page: app/Views/pages/app/announcements.php
 * ------------------------------------------------------------------
 *   - GET /api/v1/announcements   current ones for my audience (the server already filters by role and dates)
 * The search works in the browser. Line breaks in the text are kept.
 */
(function () {
  'use strict';

  var shell, esc;
  var all = [];
  var AUDIENCE = { ALL: 'Everyone', STUDENTS: 'Students', FACULTY: 'Teachers' };

  function q(sel) { return document.querySelector(sel); }
  function dateText(stamp) {
    if (!stamp) return '';
    var d = new Date(String(stamp).replace(' ', 'T'));
    return isNaN(d) ? stamp : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  function draw() {
    var text = q('[data-search]').value.trim().toLowerCase();
    var list = all.filter(function (a) { return !text || (a.title + ' ' + (a.body || '')).toLowerCase().indexOf(text) >= 0; });
    q('[data-count]').textContent = all.length + (all.length === 1 ? ' announcement' : ' announcements') + (list.length !== all.length ? ' · showing ' + list.length : '');
    var box = q('[data-list]');
    if (!list.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-broadcast" aria-hidden="true"></i><strong>' +
        (all.length ? 'No match' : 'No announcements right now') + '</strong>' +
        (all.length ? 'Try other words.' : 'News from the IT Program shows here.') + '</div></div>';
      return;
    }
    box.innerHTML = list.map(function (a) {
      return '<article class="sp-ann">' +
        '<div class="sp-ann-top">' +
          '<span class="sp-chip" data-mode="' + (a.audience === 'ALL' ? 'F2F' : 'ONLINE') + '">' + esc(AUDIENCE[a.audience] || a.audience) + '</span>' +
          '<time class="sp-ann-date" datetime="' + esc(String(a.published_at).replace(' ', 'T')) + '">' + esc(dateText(a.published_at)) + '</time>' +
        '</div>' +
        '<h2 class="sp-ann-title">' + esc(a.title) + '</h2>' +
        (a.body ? '<p class="sp-ann-body">' + esc(a.body) + '</p>' : '') +
        (a.expires_at ? '<p class="sp-ann-until">Shown until ' + esc(dateText(a.expires_at)) + '</p>' : '') +
      '</article>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    shell.call('GET', '/announcements').then(function (res) {
      if (!res.ok) { q('[data-list]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load announcements.') + '</div>'; return; }
      all = res.data || [];
      draw();
    });
    q('[data-search]').addEventListener('input', draw);
  });
})();
