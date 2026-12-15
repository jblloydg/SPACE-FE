/**
 * SPACE — Program Head dashboard (owner: FE-2). Page: app/Views/pages/program-head/dashboard.php
 *   GET /reports/summary (tiles, charts.today_status)   GET /reports/daily?date=<today>
 */
(function () {
  'use strict';

  var shell, U, esc;
  function q(sel) { return document.querySelector(sel); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var TILES = [
    ['classes_today', 'Classes today', 'on the schedule', null],
    ['held_today', 'Holding class', 'face-to-face', null],
    ['online_today', 'Online', 'Google Meet', null],
    ['no_class_today', 'No class', 'turned off, holiday or suspended', null],
    ['faculty_teaching_today', 'Teachers teaching', 'today', null],
    ['pending_approvals', 'Waiting for you', 'approvals', '/program-head/approvals'],
    ['open_petitions', 'Open petitions', 'collecting or ready', '/program-head/petitions'],
  ];

  function loadSummary() {
    shell.call('GET', '/reports/summary').then(function (res) {
      if (!res.ok) { q('[data-tiles]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      var t = res.data.tiles || {};
      q('[data-tiles]').innerHTML = TILES.map(function (x) {
        var inner = '<span class="sp-stat-label">' + esc(x[1]) + '</span><span class="sp-stat-value">' + esc(t[x[0]] == null ? 0 : t[x[0]]) + '</span><span class="sp-stat-note">' + esc(x[2]) + '</span>';
        return x[3] ? '<a class="sp-stat sp-stat-link" href="' + esc(U.base() + x[3]) + '">' + inner + '</a>' : '<div class="sp-stat">' + inner + '</div>';
      }).join('');
      window.SPACE.charts.bar(q('[data-chart-status]'), (res.data.charts || {}).today_status, { horizontal: true, unit: 'classes', ariaLabel: "Today's classes by status" });
    });
  }

  function loadDaily() {
    shell.call('GET', '/reports/daily?date=' + todayIso()).then(function (res) {
      if (!res.ok) { q('[data-classes]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      var d = res.data;
      var blocked = (d.blocked || []).map(function (b) { return '<div class="alert alert-warning" role="status">' + esc((b.name || b.note || 'Blocked date') + (b.type ? ' · ' + b.type : '')) + '</div>'; }).join('');
      var list = (d.classes || []).slice().sort(function (a, b) { return a.start_time < b.start_time ? -1 : 1; });
      q('[data-classes]').innerHTML = blocked + (list.length ? '<div class="sp-list">' + list.map(row).join('') + '</div>' :
        '<p class="sp-empty-line">No classes today.</p>');
      var fac = d.faculty || [];
      q('[data-faculty]').innerHTML = fac.length ? '<div class="sp-list">' + fac.map(function (f) {
        return '<div class="sp-list-item"><div class="sp-list-main"><span class="sp-list-title">' + esc(f.teacher.name) + '</span>' +
          '<span class="sp-list-sub">' + esc(f.held + ' holding · ' + f.online + ' online · ' + f.no_class + ' no class') + '</span></div></div>';
      }).join('') + '</div>' : '<p class="sp-empty-line">Nobody teaches today.</p>';
    });
  }

  /** One class of the day (the Program Head may see who released it). */
  function row(c) {
    var off = ['RELEASED', 'HOLIDAY', 'SUSPENDED'].indexOf(c.status) >= 0;
    var where = c.status === 'ONLINE' ? 'Online (Google Meet)' : (c.room_used || (c.room ? c.room.code : 'No room'));
    var sub = [c.section_code, c.teacher ? c.teacher.name : 'No teacher', where, c.enrolled_count + ' students'].join(' · ');
    var note = c.status === 'RELEASED' ? 'Turned off by its teacher' : (c.note || '');
    return '<div class="sp-list-item sp-request' + (c.time_status === 'DONE' ? ' is-done' : '') + '"><div class="sp-list-main">' +
      '<span class="sp-list-title">' + esc(U.timeText(c.start_time) + ' – ' + U.timeText(c.end_time) + ' · ' + c.subject_code) + '</span>' +
      '<span class="sp-list-sub">' + esc(sub) + '</span>' + (note ? '<span class="sp-list-sub">' + esc(note) + '</span>' : '') + '</div>' +
      '<div class="sp-request-actions"><span class="sp-chip" data-status="' + esc(off ? 'RELEASED' : c.status) + '">' + esc(c.status_label || c.status) + '</span>' +
      (c.attendance_taken ? '<span class="sp-chip" data-status="APPROVED">Attendance taken</span>' : '') + '</div></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.charts) return;
    esc = shell.esc;
    q('[data-today]').textContent = 'Program Head · ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    loadSummary();
    loadDaily();
  });
})();
