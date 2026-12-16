/**
 * SPACE — Pre-electives (owner: FE-2). Page: app/Views/pages/admin/pre-electives.php. Uses admin-crud.js.
 */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.adminCrud) return;
    window.SPACE.adminCrud({
      root: document.querySelector('[data-crud]'), endpoint: '/pre-electives', noun: 'pre-elective', deleteWord: 'Delete',
      sort: function (a, b) { return a.code < b.code ? -1 : 1; },
      title: function (p) { return p.code + ' · ' + p.name; },
      lines: function (p) { return [p.description]; },
      chips: function (p) { return Number(p.is_active) ? [] : [['PENDING', 'Not offered']]; },
      deleteText: function () { return 'Only a pre-elective that no section or subject uses can be deleted. Otherwise untick "Offered".'; },
      fields: [
        { name: 'code', label: 'Code', required: true, max: 10, format: 'letters', help: '2 to 10 letters (made capital). It becomes part of section codes.' },
        { name: 'name', label: 'Name', required: true, max: 100 },
        { name: 'description', label: 'Description', type: 'textarea', max: 255, full: true },
        { name: 'is_active', label: 'Offered', type: 'check', value: 1, full: true },
      ],
      toBody: function (v) {
        if (v.code && !/^[A-Za-z]{2,10}$/.test(v.code)) return U.stop('The code must be 2 to 10 letters.');
        if (v.code) v.code = v.code.toUpperCase();
        return v;
      },
    });
  });
})();
