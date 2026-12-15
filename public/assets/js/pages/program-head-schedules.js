/**
 * SPACE — Class schedules, day by day (owner: FE-2). Page: app/Views/pages/program-head/schedules.php
 *   GET /reports/daily?date=&teacher_id=&section_id=&status=   GET /users?role=FACULTY   GET /sections
 */
(function () {
  'use strict';

  var shell, U, esc, teachersById = {}, seq = 0;
  function q(sel) { return document.querySelector(sel); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return iso(d); }
  function params() {
    return { date: q('#sch-date').value, teacher_id: q('#sch-teacher').value, section_id: q('#sch-section').value, status: q('#sch-status').value };
  }

  function loadFilters() {
    return Promise.all([shell.call('GET', '/users?role=FACULTY&per_page=100'), shell.call('GET', '/sections?per_page=100')]).then(function (r) {
      var t = (r[0].ok ? r[0].data || [] : []).sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      t.forEach(function (u) { teachersById[u.id] = U.listName(u); });
      q('#sch-teacher').innerHTML = '<option value="">All teachers</option>' + t.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(U.listName(u)) + '</option>'; }).join('');
      var s = r[1].ok ? r[1].data || [] : [];
      q('#sch-section').innerHTML = '<option value="">All sections</option>' + s.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.code + (x.term_label ? ' · ' + x.term_label : '')) + '</option>'; }).join('');
    });
  }

  function load() {
    var p = params(), mine = ++seq;
    var u = new URL(location.href); u.searchParams.set('date', p.date); history.replaceState(null, '', u.toString());
    q('[data-day-title]').textContent = 'Classes on ' + U.dateText(p.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    q('[data-classes]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>';
    var qs = Object.keys(p).filter(function (k) { return p[k]; }).map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
    shell.call('GET', '/reports/daily?' + qs).then(function (res) {
      if (mine !== seq) return;
      if (!res.ok) { q('[data-classes]').innerHTML = U.errorBox(U.errorText(res.error)); q('[data-totals]').innerHTML = ''; return; }
      var d = res.data, t = d.totals || {};
      q('[data-totals]').innerHTML = [['classes', 'class', 'classes', ''], ['held', 'holding class', 'holding class', 'PRESENT'], ['online', 'online', 'online', 'EXCUSED'],
        ['no_class', 'no class', 'no class', 'ABSENT'], ['waiting_room', 'waiting for a room', 'waiting for a room', 'LATE']]
        .map(function (x) {
          var n = Number(t[x[0]] || 0);
          return '<span class="sp-at-count"' + (x[3] ? ' data-st="' + x[3] + '"' : '') + '><strong>' + esc(n) + '</strong> ' + (n === 1 ? x[1] : x[2]) + '</span>';
        }).join('');
      var blocked = (d.blocked || []).map(function (b) { return '<div class="alert alert-warning" role="status"><i class="bi bi-calendar-x" aria-hidden="true"></i> ' + esc((b.name || b.note || 'Blocked date') + (b.type ? ' · ' + b.type : '')) + '</div>'; }).join('');
      var list = (d.classes || []).slice().sort(function (a, b) { return a.start_time === b.start_time ? (a.section_code < b.section_code ? -1 : 1) : (a.start_time < b.start_time ? -1 : 1); });
      if (!list.length) { q('[data-classes]').innerHTML = blocked + '<p class="sp-empty-line">No classes match on this day.</p>'; return; }
      q('[data-classes]').innerHTML = blocked + '<div class="table-responsive"><table class="table sp-roster sp-day-table align-middle mb-0"><thead><tr>' +
        '<th scope="col">Time</th><th scope="col">Class</th><th scope="col">Teacher</th><th scope="col">Room</th><th scope="col">Status</th><th scope="col">Students</th></tr></thead><tbody>' +
        list.map(row).join('') + '</tbody></table></div>';
    });
  }

  function row(c) {
    var off = ['RELEASED', 'HOLIDAY', 'SUSPENDED'].indexOf(c.status) >= 0;
    var room = c.status === 'ONLINE' ? 'Online' + (c.meet_link ? ' · Meet' : '') : (c.room_used || (c.room ? c.room.code : '—'));
    var extra = c.status === 'RELEASED'
      ? 'Turned off by ' + (teachersById[c.released_by] || (c.teacher && String(c.teacher.id) === String(c.released_by) ? c.teacher.name : 'its teacher'))
      : (c.overwrite && c.overwrite.label ? c.overwrite.label : (c.note && c.status !== 'SCHEDULED' ? c.note : ''));
    var time = { DONE: 'Done', ONGOING: 'Now', NEXT: 'Next', UPCOMING: '' }[c.time_status] || '';
    return '<tr class="' + (c.time_status === 'DONE' ? 'is-done' : '') + '">' +
      '<td><span class="sp-roster-name">' + esc(U.timeText(c.start_time)) + '</span><span class="sp-roster-email">to ' + esc(U.timeText(c.end_time)) + (time ? ' · ' + esc(time) : '') + '</span></td>' +
      '<td><span class="sp-roster-name">' + esc(c.subject_code + ' · ' + c.section_code) + '</span><span class="sp-roster-email">' + esc(c.subject_title + (c.slot_type === 'LAB' ? ' · Lab' : '')) + '</span></td>' +
      '<td>' + esc(c.teacher ? c.teacher.name : 'No teacher') + '</td>' +
      '<td>' + esc(room) + '</td>' +
      '<td><span class="sp-chip" data-status="' + esc(off ? 'RELEASED' : c.status) + '">' + esc(c.status_label || c.status) + '</span>' +
        (extra ? '<span class="sp-roster-email">' + esc(extra) + '</span>' : '') + '</td>' +
      '<td>' + esc(c.enrolled_count) + (c.attendance_taken ? ' <i class="bi bi-clipboard-check text-success" aria-label="attendance taken" title="Attendance taken"></i>' : '') + '</td>' +
    '</tr>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    var want = new URLSearchParams(location.search).get('date');
    q('#sch-date').value = /^\d{4}-\d{2}-\d{2}$/.test(want || '') ? want : iso(new Date());
    U.exportBar(q('[data-export]'), 'daily', params);
    document.querySelectorAll('[data-day-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = Number(b.getAttribute('data-day-go'));
        q('#sch-date').value = n === 0 ? iso(new Date()) : addDays(q('#sch-date').value, n);
        load();
      });
    });
    ['#sch-date', '#sch-teacher', '#sch-section', '#sch-status'].forEach(function (s) { q(s).addEventListener('change', load); });
    loadFilters().then(load);
  });
})();
