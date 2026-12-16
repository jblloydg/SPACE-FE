/**
 * SPACE — Terms (owner: FE-2). Page: app/Views/pages/admin/terms.php. Uses admin-crud.js.
 */
(function () {
  'use strict';
  var SEM = [['FIRST', '1st semester'], ['SECOND', '2nd semester'], ['SUMMER', 'Summer']];

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.adminCrud) return;
    var esc = shell.esc;
    var year = new Date().getFullYear();
    window.SPACE.adminCrud({
      root: document.querySelector('[data-crud]'), endpoint: '/terms', noun: 'term', deleteWord: 'Delete',
      sort: function (a, b) { return a.start_date < b.start_date ? 1 : -1; },
      title: function (t) { return t.label; },
      lines: function (t) { return [U.dateText(t.start_date) + ' to ' + U.dateText(t.end_date)]; },
      chips: function (t) { return Number(t.is_active) ? [['APPROVED', 'Active term']] : []; },
      actions: function (t) { return Number(t.is_active) ? '' : '<button type="button" class="btn btn-outline-secondary btn-sm" data-extra="activate" data-id="' + esc(t.id) + '">Make active</button>'; },
      onExtra: function (name, t, reload) {
        if (name !== 'activate') return;
        U.dialog({
          title: 'Make ' + t.label + ' the active term?', go: 'Make active',
          html: '<p class="mb-0">Schedules, sections, joins and reports use the active term. Only one term is active at a time.</p>',
          run: function () { return shell.call('POST', '/terms/' + t.id + '/activate', {}); },
          after: function () { shell.notice(t.label + ' is now the active term.', 'success'); reload(); },
        });
      },
      deleteText: function () { return 'Only a term without sections can be deleted.'; },
      formNote: 'The label is made for you (e.g. "1st Sem 2026-2027") unless you type one.',
      fields: [
        { name: 'school_year', label: 'School year', required: true, format: 'school-year', placeholder: year + '-' + (year + 1), help: 'Like 2026-2027 (the second year is the first + 1). Numbers only; type the first year and the rest is filled in.' },
        { name: 'semester', label: 'Semester', type: 'select', required: true, options: SEM, value: 'FIRST' },
        { name: 'start_date', label: 'Starts', type: 'date', required: true },
        { name: 'end_date', label: 'Ends', type: 'date', required: true },
        { name: 'label', label: 'Label', max: 60 },
      ],
      toBody: function (v) {
        if (v.start_date && v.end_date && v.end_date <= v.start_date) return U.stop('The end date must be after the start date.');
        return v;
      },
    });
  });
})();
