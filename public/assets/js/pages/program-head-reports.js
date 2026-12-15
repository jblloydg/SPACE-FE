/**
 * SPACE — Reports (owner: FE-2). Page: app/Views/pages/program-head/reports.php
 *   GET /reports/faculty-activity?month=   GET /reports/room-usage?date_from=&date_to=
 *   exports: faculty-activity {month}, room-usage {date_from, date_to}
 */
(function () {
  'use strict';

  var shell, U, esc, C;
  function q(sel) { return document.querySelector(sel); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function loadActivity() {
    var month = q('#fa-month').value;
    shell.call('GET', '/reports/faculty-activity' + (month ? '?month=' + month : '')).then(function (res) {
      if (!res.ok) { q('[data-fa-chart]').innerHTML = U.errorBox(U.errorText(res.error)); q('[data-fa-table]').innerHTML = ''; return; }
      var d = res.data;
      C.bar(q('[data-fa-chart]'), (d.charts || {}).per_day, { stacked: true, unit: 'classes', height: 260, ariaLabel: 'Classes per day this month: holding, online, no class' });
      var fac = (d.faculty || []).slice().sort(function (a, b) { return b.days_teaching - a.days_teaching; });
      q('[data-fa-table]').innerHTML = fac.length ? '<div class="table-responsive mt-3"><table class="table table-sm mb-0"><thead><tr>' +
        '<th scope="col">Teacher</th><th scope="col" class="text-end">Days teaching</th><th scope="col" class="text-end">Holding class</th><th scope="col" class="text-end">Online</th><th scope="col" class="text-end">No class</th></tr></thead><tbody>' +
        fac.map(function (f) {
          return '<tr><th scope="row">' + esc(f.teacher.name) + '</th><td class="text-end">' + esc(f.days_teaching) + '</td><td class="text-end">' + esc(f.held) + '</td><td class="text-end">' + esc(f.online) + '</td><td class="text-end">' + esc(f.no_class) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="sp-empty-line mt-2">No classes this month.</p>';
    });
  }

  function loadRooms() {
    var from = q('#ru-from').value, to = q('#ru-to').value;
    if (from && to && from > to) { q('[data-ru-table]').innerHTML = U.errorBox('The "from" date must be before the "to" date.'); return; }
    shell.call('GET', '/reports/room-usage?date_from=' + encodeURIComponent(from) + '&date_to=' + encodeURIComponent(to)).then(function (res) {
      if (!res.ok) { q('[data-ru-chart]').innerHTML = U.errorBox(U.errorText(res.error)); q('[data-ru-table]').innerHTML = ''; q('[data-ru-peak]').innerHTML = ''; return; }
      var d = res.data, ch = d.charts || {};
      C.bar(q('[data-ru-chart]'), ch.room_hours, { horizontal: true, unit: 'hours', ariaLabel: 'Scheduled, used and booked hours per room' });
      var peak = ch.peak_hours ? { labels: ch.peak_hours.labels.map(function (h) { return U.timeText(h).replace(':00 ', ' '); }), series: ch.peak_hours.series } : null;
      C.bar(q('[data-ru-peak]'), peak, { unit: 'classes', height: 220, ariaLabel: 'Classes in rooms by hour of the day' });
      var rooms = d.rooms || [];
      q('[data-ru-table]').innerHTML = '<div class="table-responsive mt-3"><table class="table table-sm mb-0"><thead><tr><th scope="col">Room</th>' +
        '<th scope="col" class="text-end">Scheduled h</th><th scope="col" class="text-end">Used h</th><th scope="col" class="text-end">Booked h</th><th scope="col" class="text-end">Used elsewhere</th></tr></thead><tbody>' +
        rooms.map(function (r) {
          return '<tr><th scope="row">' + esc(r.room.code + (r.room.name && r.room.name !== r.room.code ? ' · ' + r.room.name : '')) + '</th><td class="text-end">' + esc(r.scheduled_hours) +
            '</td><td class="text-end">' + esc(r.used_hours) + '</td><td class="text-end">' + esc(r.booked_hours) + '</td><td class="text-end">' + esc(r.mismatches) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="small text-body-secondary mt-2 mb-0">"Used" comes from the room picked when taking attendance. ' + esc(d.others_sessions || 0) + ' session(s) were held in "Others" (a place outside the room list).</p>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    C = window.SPACE && window.SPACE.charts;
    if (!shell || !U || !C) return;
    esc = shell.esc;
    var now = new Date();
    q('#fa-month').value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    var monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    var from = new Date(monday); from.setDate(monday.getDate() - 7);
    var to = new Date(monday); to.setDate(monday.getDate() + 5);
    q('#ru-from').value = iso(from); q('#ru-to').value = iso(to);   // last week and this week
    U.exportBar(q('[data-fa-export]'), 'faculty-activity', function () { return { month: q('#fa-month').value }; });
    U.exportBar(q('[data-ru-export]'), 'room-usage', function () { return { date_from: q('#ru-from').value, date_to: q('#ru-to').value }; });
    q('#fa-month').addEventListener('change', loadActivity);
    q('#ru-from').addEventListener('change', loadRooms);
    q('#ru-to').addEventListener('change', loadRooms);
    loadActivity();
    loadRooms();
  });
})();
