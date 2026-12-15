/**
 * SPACE — Admin dashboard (owner: FE-2). Page: app/Views/pages/admin/dashboard.php
 *   GET /reports/summary · GET /reports/room-usage (this week) · GET /petitions/demand
 */
(function () {
  'use strict';

  var shell, U, C, esc;
  function q(sel) { return document.querySelector(sel); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var ROLE = { STUDENT: 'Students', MAYOR: 'Mayors', FACULTY: 'Instructors', BATCH_ADVISER: 'Batch advisers', PROGRAM_HEAD: 'Program Head', ADMIN: 'Admins' };
  var TILES = [
    ['classes_today', 'Classes today', null], ['bookings_this_week', 'Bookings this week', null], ['releases_this_week', 'Classes turned off', 'this week'],
    ['active_overwrites', 'Active overwrites', null], ['pending_approvals', 'Waiting for the Program Head', null], ['pending_join_requests', 'Join requests', 'waiting'],
    ['open_petitions', 'Open petitions', null], ['rooms', 'Rooms', '/admin/rooms'],
  ];

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell; U = window.SPACE && window.SPACE.staff; C = window.SPACE && window.SPACE.charts;
    if (!shell || !U || !C) return;
    esc = shell.esc;
    q('[data-today]').textContent = 'Admin · ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

    shell.call('GET', '/reports/summary').then(function (res) {
      if (!res.ok) { q('[data-tiles]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      var t = res.data.tiles || {};
      q('[data-tiles]').innerHTML = TILES.map(function (x) {
        var inner = '<span class="sp-stat-label">' + esc(x[1]) + '</span><span class="sp-stat-value">' + esc(t[x[0]] == null ? 0 : t[x[0]]) + '</span>' +
          (x[2] && x[2].charAt(0) !== '/' ? '<span class="sp-stat-note">' + esc(x[2]) + '</span>' : '');
        return x[2] && x[2].charAt(0) === '/' ? '<a class="sp-stat sp-stat-link" href="' + esc(U.base() + x[2]) + '">' + inner + '</a>' : '<div class="sp-stat">' + inner + '</div>';
      }).join('');
      var users = (res.data.charts || {}).users_by_role;
      if (users) users = { labels: users.labels.map(function (l) { return ROLE[l] || l; }), series: users.series };
      C.bar(q('[data-chart="users"]'), users, { horizontal: true, unit: 'people', ariaLabel: 'People by role' });
    });

    var now = new Date(), monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    var saturday = new Date(monday); saturday.setDate(monday.getDate() + 5);
    shell.call('GET', '/reports/room-usage?date_from=' + iso(monday) + '&date_to=' + iso(saturday)).then(function (res) {
      if (!res.ok) { q('[data-chart="rooms"]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      var ch = res.data.charts || {};
      C.bar(q('[data-chart="rooms"]'), ch.room_hours, { horizontal: true, unit: 'hours', ariaLabel: 'Scheduled, used and booked hours per room this week' });
      var peak = ch.peak_hours ? { labels: ch.peak_hours.labels.map(function (h) { return U.timeText(h).replace(':00 ', ' '); }), series: ch.peak_hours.series } : null;
      C.bar(q('[data-chart="peak"]'), peak, { unit: 'classes', height: 220, ariaLabel: 'Classes in rooms by hour this week' });
    });

    shell.call('GET', '/petitions/demand').then(function (res) {
      if (!res.ok) { q('[data-chart="petitions"]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      C.bar(q('[data-chart="petitions"]'), (res.data.charts || {}).demand, { horizontal: true, unit: 'students', ariaLabel: 'Petitioners and the number needed, per subject' });
    });
  });
})();
