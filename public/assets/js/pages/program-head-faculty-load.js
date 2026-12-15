/**
 * SPACE — Faculty teaching load (owner: FE-2). Page: app/Views/pages/program-head/faculty-load.php
 *   GET /terms   GET /reports/teaching-load?term_id=   exports: teaching-load
 */
(function () {
  'use strict';

  var shell, U, esc;
  function q(sel) { return document.querySelector(sel); }

  function loadTerms() {
    return shell.call('GET', '/terms?per_page=50').then(function (res) {
      var terms = (res.ok ? res.data || [] : []).slice().sort(function (a, b) { return Number(b.is_active) - Number(a.is_active) || (a.start_date < b.start_date ? 1 : -1); });
      q('#fl-term').innerHTML = terms.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.label + (Number(t.is_active) ? ' (current)' : '')) + '</option>'; }).join('');
    });
  }

  function load() {
    var term = q('#fl-term').value;
    q('[data-list]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>';
    shell.call('GET', '/reports/teaching-load' + (term ? '?term_id=' + term : '')).then(function (res) {
      if (!res.ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      var fac = (res.data.faculty || []).slice().sort(function (a, b) { return b.units - a.units || b.student_count - a.student_count; });
      var sum = function (k) { return fac.reduce(function (n, f) { return n + (Number(f[k]) || 0); }, 0); };
      q('[data-tiles]').innerHTML = [['Teachers with subjects', fac.length], ['Subjects taught', sum('subject_count')], ['Students (per subject)', sum('student_count')], ['Units', sum('units')]]
        .map(function (x) { return '<div class="sp-stat"><span class="sp-stat-label">' + esc(x[0]) + '</span><span class="sp-stat-value">' + esc(x[1]) + '</span></div>'; }).join('');
      q('[data-list]').innerHTML = fac.length ? '<div class="sp-load-list">' + fac.map(function (f) {
        return '<details class="sp-load-item"><summary>' +
          '<span class="sp-load-name">' + esc(f.teacher.name) + '</span>' +
          '<span class="sp-load-figs"><span><strong>' + esc(f.subject_count) + '</strong> subjects</span><span><strong>' + esc(f.student_count) + '</strong> students</span><span><strong>' + esc(f.units) + '</strong> units</span></span>' +
          '</summary><div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th scope="col">Subject</th><th scope="col">Section</th><th scope="col" class="text-end">Units</th><th scope="col" class="text-end">Students</th><th scope="col" class="text-end">Attendance taken</th></tr></thead><tbody>' +
          (f.subjects || []).map(function (s) {
            return '<tr><td>' + esc(s.subject_code + ' · ' + s.subject_title) + '</td><td>' + esc(s.section_code) + '</td><td class="text-end">' + esc(s.units) + '</td><td class="text-end">' + esc(s.enrolled_count) + '</td><td class="text-end">' + esc(s.sessions_taken) + '×</td></tr>';
          }).join('') + '</tbody></table></div></details>';
      }).join('') + '</div>' : '<p class="sp-empty-line">No teacher has a subject in this term yet.</p>';
      // One measure on one axis: students per teacher (subject counts are in the list).
      var c = (res.data.charts || {}).students_per_faculty;
      var students = c && c.series ? { labels: c.labels, series: c.series.filter(function (s) { return s.name === 'Students'; }) } : null;
      window.SPACE.charts.bar(q('[data-chart]'), students, { horizontal: true, unit: 'students', ariaLabel: 'Students per teacher' });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.charts) return;
    esc = shell.esc;
    U.exportBar(q('[data-export]'), 'teaching-load', function () { return { term_id: q('#fl-term').value }; });
    q('#fl-term').addEventListener('change', load);
    loadTerms().then(load);
  });
})();
