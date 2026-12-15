/**
 * SPACE — Batch adviser dashboard (owner: FE-2). Page: app/Views/pages/adviser/dashboard.php
 *   GET /me, GET /terms (active term), GET /sections?adviser_id=&term_id=, GET /offerings?term_id=,
 *   GET /join-requests?status=PENDING
 */
(function () {
  'use strict';

  var shell, U, esc;
  function q(sel) { return document.querySelector(sel); }
  var YEARS = { 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' };

  function load() {
    Promise.all([shell.call('GET', '/me'), shell.call('GET', '/terms?per_page=50')]).then(function (r) {
      if (!r[0].ok) { q('[data-sections]').innerHTML = U.errorBox(U.errorText(r[0].error)); return; }
      var me = r[0].data;
      var terms = r[1].ok ? r[1].data || [] : [];
      var term = terms.filter(function (t) { return Number(t.is_active) === 1; })[0] || terms[0];
      if (term) q('[data-term]').textContent = 'Batch adviser · ' + term.label;
      var tq = term ? '&term_id=' + term.id : '';
      return Promise.all([
        shell.call('GET', '/sections?per_page=100&adviser_id=' + me.id + tq),
        shell.call('GET', '/offerings?per_page=100' + tq),
        shell.call('GET', '/join-requests?status=PENDING&per_page=100'),
      ]).then(function (x) {
        if (!x[0].ok) { q('[data-sections]').innerHTML = U.errorBox(U.errorText(x[0].error)); return; }
        var sections = x[0].data || [];
        var ids = sections.map(function (s) { return String(s.id); });
        var offerings = (x[1].ok ? x[1].data || [] : []).filter(function (o) { return ids.indexOf(String(o.section_id)) >= 0; });
        var joins = (x[2].ok ? x[2].data || [] : []).filter(function (j) { return j.can_decide; });
        var open = offerings.filter(function (o) { return !o.teacher_id; });
        q('[data-stat="sections"]').textContent = sections.length;
        q('[data-stat="open"]').textContent = open.length;
        q('[data-stat="joins"]').textContent = joins.length;
        drawSections(sections, offerings, joins);
        drawJoins(joins, sections);
      });
    });
  }

  function sectionOf(j) { return String(j.section_id || j.target_section_id || ''); }

  function drawSections(sections, offerings, joins) {
    var box = q('[data-sections]');
    if (!sections.length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-collection" aria-hidden="true"></i><strong>No sections yet this term</strong>' +
        'Create your sections first, then assign their subjects.</div>';
      return;
    }
    box.innerHTML = sections.map(function (s) {
      var mine = offerings.filter(function (o) { return String(o.section_id) === String(s.id); });
      var open = mine.filter(function (o) { return !o.teacher_id; }).length;
      var waiting = joins.filter(function (j) { return sectionOf(j) === String(s.id); }).length;
      return '<article class="sp-section-card">' +
        '<div class="sp-section-code">' + esc(s.code) + '</div>' +
        '<div class="sp-section-meta">' + esc(YEARS[s.year_level] + (s.pre_elective_code ? ' · ' + s.pre_elective_code : '')) + '</div>' +
        '<ul class="sp-section-facts">' +
          '<li><i class="bi bi-journal-bookmark" aria-hidden="true"></i> ' + esc(mine.length + (mine.length === 1 ? ' subject' : ' subjects')) +
            (open ? ' · <strong>' + esc(open) + ' with no teacher</strong>' : '') + '</li>' +
          '<li><i class="bi bi-person-badge" aria-hidden="true"></i> Mayor: ' + esc(s.mayor_name || 'none yet') + '</li>' +
          (waiting ? '<li class="is-alert"><i class="bi bi-person-plus" aria-hidden="true"></i> ' + esc(waiting + (waiting === 1 ? ' join request' : ' join requests')) + '</li>' : '') +
        '</ul>' +
        '<div class="sp-section-links">' +
          '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/adviser/offerings?section=' + s.id) + '">Subjects</a>' +
          '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/adviser/students?section=' + s.id) + '">Students</a>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function drawJoins(joins, sections) {
    var box = q('[data-joins]');
    if (!joins.length) { box.innerHTML = '<p class="sp-empty-line">No join requests are waiting.</p>'; return; }
    var codeOf = {};
    sections.forEach(function (s) { codeOf[s.id] = s.code; });
    box.innerHTML = '<div class="sp-list">' + joins.slice(0, 8).map(function (j) {
      var sec = sectionOf(j);
      return '<a class="sp-list-item sp-at-past" href="' + esc(U.base() + '/adviser/students?section=' + sec) + '">' +
        '<div class="sp-list-main"><span class="sp-list-title">' + esc(U.listName(j)) + '</span>' +
        '<span class="sp-list-sub">' + esc((j.request_type === 'REGULAR' ? 'Whole section ' : (j.subject_code || '') + ' · ') + (j.section_code || codeOf[sec] || '')) + '</span></div>' +
        '<i class="bi bi-chevron-right" aria-hidden="true"></i></a>';
    }).join('') + '</div>' + (joins.length > 8 ? '<p class="sp-empty-line mt-2">And ' + (joins.length - 8) + ' more.</p>' : '');
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    load();
  });
})();
