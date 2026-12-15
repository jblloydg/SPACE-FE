/**
 * SPACE — Admin dashboard (owner: FE-2). Page: app/Views/pages/admin/dashboard.php
 *   GET /reports/summary · GET /reports/room-usage (this week) · GET /petitions/demand
 *   GET /reservations (this month, every page) + /reservations/types -> bookings per kind, stacked by status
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

    // Bookings this month per kind. The three groups add up to all bookings of that kind.
    var first = new Date(now.getFullYear(), now.getMonth(), 1), last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    q('[data-types-month]').textContent = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    var GROUPS = [['Approved or done', ['APPROVED', 'COMPLETED']], ['Waiting for approval', ['PENDING']], ['Cancelled, rejected or overwritten', ['CANCELLED', 'REJECTED', 'OVERWRITTEN']]];
    function allBookings(n, rows) {
      return shell.call('GET', '/reservations?per_page=100&page=' + n + '&date_from=' + iso(first) + '&date_to=' + iso(last)).then(function (res) {
        if (!res.ok) return res;
        rows = rows.concat(res.data || []);
        return n < ((res.meta && res.meta.total_pages) || 1) && n < 20 ? allBookings(n + 1, rows) : { ok: true, data: rows };
      });
    }
    Promise.all([shell.call('GET', '/reservations/types'), allBookings(1, [])]).then(function (r) {
      var box = q('[data-chart="types"]');
      if (!r[0].ok || !r[1].ok) { box.innerHTML = U.errorBox(U.errorText((r[0].ok ? r[1] : r[0]).error)); return; }
      var types = r[0].data || [], rows = r[1].data || [];
      var data = {
        labels: types.map(function (t) { return t.label || t.code; }),
        series: GROUPS.map(function (g) {
          return { name: g[0], values: types.map(function (t) {
            return rows.filter(function (b) { return b.type === t.code && g[1].indexOf(b.status) !== -1; }).length;
          }) };
        }),
      };
      C.bar(box, data, { horizontal: true, stacked: true, unit: 'bookings', ariaLabel: 'Room bookings this month per kind, by status' });
    });

    shell.call('GET', '/petitions/demand').then(function (res) {
      if (!res.ok) { q('[data-chart="petitions"]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      C.bar(q('[data-chart="petitions"]'), (res.data.charts || {}).demand, { horizontal: true, unit: 'students', ariaLabel: 'Petitioners and the number needed, per subject' });
    });
  });
})();
