/**
 * SPACE — Subjects (owner: FE-2). Page: app/Views/pages/admin/subjects.php. Uses admin-crud.js.
 * The pre-elective list comes from GET /api/v1/pre-electives (never typed here).
 */
(function () {
  'use strict';
  var YEARS = [['1', '1st year'], ['2', '2nd year'], ['3', '3rd year'], ['4', '4th year']];
  var SEM = [['FIRST', '1st semester'], ['SECOND', '2nd semester'], ['SUMMER', 'Summer']];
  var KIND = [['LECTURE', 'Lecture'], ['LABORATORY', 'Laboratory'], ['LEC_LAB', 'Lecture + lab']];

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.adminCrud) return;
    shell.call('GET', '/pre-electives?per_page=100').then(function (res) {
      var pes = (res.ok ? res.data || [] : []).map(function (p) { return [String(p.id), p.code + ' · ' + p.name]; });
      var peName = {}; pes.forEach(function (p) { peName[p[0]] = p[1].split(' · ')[0]; });
      var label = function (list, v) { var m = list.filter(function (x) { return String(x[0]) === String(v); })[0]; return m ? m[1] : ''; };
      window.SPACE.adminCrud({
        root: document.querySelector('[data-crud]'), endpoint: '/subjects', noun: 'subject', hidden: 'include_hidden',
        filters: [{ name: 'year_level', label: 'Year', options: YEARS }, { name: 'pre_elective_id', label: 'Pre-elective', options: pes }],
        sort: function (a, b) { return (a.year_level - b.year_level) || (a.code < b.code ? -1 : 1); },
        title: function (s) { return s.code + ' · ' + s.title; },
        lines: function (s) {
          return [[Number(s.units) + ' units', label(KIND, s.subject_type), label(YEARS, s.year_level), label(SEM, s.semester),
            s.pre_elective_id ? (peName[String(s.pre_elective_id)] || '') + ' track' : ''].filter(Boolean).join(' · '), s.description];
        },
        chips: function (s) { return Number(s.is_active) ? [] : [['PENDING', 'Not offered']]; },
        deleteText: function () { return 'It is hidden from new assignments. Sections that already have it keep it.'; },
        fields: [
          { name: 'code', label: 'Code', required: true, max: 20, format: 'code', placeholder: 'IT 105', help: 'Letters, numbers, spaces, dots and dashes.' },
          { name: 'title', label: 'Title', required: true, max: 150 },
          { name: 'units', label: 'Units', type: 'number', required: true, min: 0, maxValue: 10, step: 0.5, value: 3 },
          { name: 'subject_type', label: 'Kind', type: 'select', options: KIND, value: 'LECTURE' },
          { name: 'lecture_hours', label: 'Lecture hours a week', type: 'number', min: 0, maxValue: 20, step: 0.5 },
          { name: 'lab_hours', label: 'Lab hours a week', type: 'number', min: 0, maxValue: 20, step: 0.5 },
          { name: 'year_level', label: 'Year level', type: 'select', options: YEARS },
          { name: 'semester', label: 'Semester', type: 'select', options: SEM },
          { name: 'pre_elective_id', label: 'Pre-elective (3rd/4th year only)', type: 'select', options: pes, full: true },
          { name: 'description', label: 'Description', type: 'textarea', max: 2000, full: true },
          { name: 'is_active', label: 'Offered', type: 'check', value: 1, full: true },
        ],
        toBody: function (v) {
          ['year_level', 'pre_elective_id'].forEach(function (k) { if (v[k] != null) v[k] = Number(v[k]); });
          // Empty hours are sent as 0: the database does not accept "no value" for them.
          ['lecture_hours', 'lab_hours'].forEach(function (k) { if (k in v && v[k] === null) v[k] = 0; });
          return v;
        },
      });
    });
  });
})();
