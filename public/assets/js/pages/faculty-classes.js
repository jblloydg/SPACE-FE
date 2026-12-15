/**
 * SPACE — My classes (owner: FE-2). Page: app/Views/pages/faculty/classes.php
 * ------------------------------------------------------------------
 *   GET    /api/v1/offerings?mine=1                          the classes I teach (picker; ?offering= in the address)
 *   GET    /api/v1/join-requests?status=PENDING              pending joins; shown when can_decide and for this class
 *   POST   /api/v1/join-requests/{id}/confirm | /reject      {"note"?}
 *   GET    /api/v1/enrollments?offering_id=                  class list
 *   GET    /api/v1/attendance-records?offering_id=           attendance counts per student
 *   DELETE /api/v1/enrollments/{id}?reason=                  remove a student who does not belong
 */
(function () {
  'use strict';

  var shell, esc;
  var offerings = [], current = null;
  var roster = [], tally = {}, joins = [];
  var modal, modalAction = null;

  function q(sel) { return document.querySelector(sel); }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }
  function listName(r) {
    var middle = (r.middle_name || '').trim();
    return (r.last_name || '') + ', ' + (r.first_name || '') + (middle ? ' ' + middle.charAt(0) + '.' : '') + (r.suffix ? ' ' + r.suffix : '');
  }
  function dateText(dt) {
    var p = String(dt || '').slice(0, 10).split('-');
    if (p.length < 3) return '';
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function errorBox(msg) { return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>'; }

  // ---------- Classes ----------
  function loadOfferings() {
    shell.call('GET', '/offerings?mine=1&per_page=100').then(function (res) {
      var pick = q('[data-pick]');
      if (!res.ok) { pick.innerHTML = errorBox(res.error.message || 'Could not load your classes.'); return; }
      offerings = (res.data || []).slice().sort(function (a, b) { return (a.subject_code + a.section_code) < (b.subject_code + b.section_code) ? -1 : 1; });
      if (!offerings.length) {
        pick.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-people" aria-hidden="true"></i><strong>You have no classes yet</strong>' +
          'Claim a subject under <a href="' + esc(base() + '/faculty/claim') + '">Claim subjects</a>; its students then show here.</div></div>';
        return;
      }
      var want = new URLSearchParams(location.search).get('offering');
      current = offerings.filter(function (o) { return String(o.id) === want; })[0] || offerings[0];
      drawPick();
      loadClass();
    });
  }

  function drawPick() {
    q('[data-pick]').innerHTML = offerings.map(function (o) {
      var on = o === current;
      return '<button type="button" class="sp-class-tab' + (on ? ' is-on' : '') + '" data-offering="' + esc(o.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<strong>' + esc(o.subject_code + ' · ' + o.section_code) + '</strong><span>' + esc(o.subject_title) + '</span>' +
        '<span class="sp-class-tab-count" data-pending-for="' + esc(o.id) + '"></span></button>';
    }).join('');
  }

  function loadClass() {
    var o = current;
    var u = new URL(location.href); u.searchParams.set('offering', o.id); history.replaceState(null, '', u.toString());
    q('[data-class-view]').hidden = false;
    q('[data-take-attendance]').href = base() + '/faculty/attendance?offering=' + o.id;
    q('[data-roster]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading the class list…</p>';
    Promise.all([
      shell.call('GET', '/enrollments?offering_id=' + o.id + '&per_page=100'),
      loadAllRecords(o.id),
      shell.call('GET', '/join-requests?status=PENDING&per_page=100'),
    ]).then(function (r) {
      if (o !== current) return;     // the teacher picked another class meanwhile
      if (!r[0].ok) { q('[data-roster]').innerHTML = errorBox(r[0].error.message || 'Could not load the class list.'); return; }
      roster = (r[0].data || []).filter(function (e) { return e.status === 'ACTIVE' || !e.status; });
      tally = {};
      (r[1] || []).forEach(function (rec) {
        var t = tally[rec.student_id] = tally[rec.student_id] || { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
        if (t[rec.status] !== undefined) t[rec.status]++;
      });
      var allJoins = r[2].ok ? (r[2].data || []).filter(function (j) { return j.can_decide; }) : [];
      joins = allJoins.filter(function (j) { return forThisClass(j, o); });
      offerings.forEach(function (x) {
        var n = allJoins.filter(function (j) { return forThisClass(j, x); }).length;
        var el = q('[data-pending-for="' + x.id + '"]');
        if (el) el.textContent = n ? n + ' waiting' : '';
      });
      drawJoins();
      drawRoster();
    });
  }

  /** A join request is for this class when it names this offering, or asks for the whole section. */
  function forThisClass(j, o) {
    if (j.offering_id) return String(j.offering_id) === String(o.id);
    return String(j.section_id || j.target_section_id) === String(o.section_id);
  }

  /** Attendance records of a class (up to 5 pages of 100). */
  function loadAllRecords(offeringId) {
    var all = [];
    function page(n) {
      return shell.call('GET', '/attendance-records?offering_id=' + offeringId + '&per_page=100&page=' + n).then(function (res) {
        if (!res.ok) return all;
        all = all.concat(res.data || []);
        var pages = (res.meta && res.meta.total_pages) || 1;
        return n < pages && n < 5 ? page(n + 1) : all;
      });
    }
    return page(1);
  }

  // ---------- Join requests ----------
  function drawJoins() {
    var card = q('[data-joins-card]');
    card.hidden = !joins.length;
    q('[data-joins]').innerHTML = '<div class="sp-list">' + joins.map(function (j) {
      return '<article class="sp-list-item sp-request">' +
        '<div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc(listName(j)) + '</span>' +
          '<span class="sp-list-sub">' + esc((j.student_number || 'No student ID') + ' · ' + (j.email || '')) + '</span>' +
          '<span class="sp-list-sub">' + esc((j.request_type === 'REGULAR' ? 'Whole section ' + (j.section_code || '') : 'This subject only (irregular)') + ' · asked ' + dateText(j.created_at)) + '</span>' +
          (j.message ? '<p class="sp-request-note">' + esc(j.message) + '</p>' : '') +
        '</div>' +
        '<div class="sp-request-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-join="confirm" data-id="' + esc(j.id) + '">Confirm</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-join="reject" data-id="' + esc(j.id) + '">Reject</button>' +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
  }

  function decideJoin(kind, id) {
    var j = joins.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!j) return;
    var yes = kind === 'confirm';
    openModal({
      title: yes ? 'Confirm this student?' : 'Reject this request?', go: yes ? 'Confirm' : 'Reject', goClass: yes ? 'btn-primary' : 'btn-danger',
      html: '<p class="mb-2"><strong>' + esc(listName(j)) + '</strong><br>' + esc((j.student_number || '') + ' · ' + (j.email || '')) + '</p>' +
        '<p class="small text-body-secondary">' + esc(yes
          ? (j.request_type === 'REGULAR' ? 'They join the whole section ' + (j.section_code || '') + ': all its subjects go to their schedule.' : 'This subject goes to their schedule.')
          : 'They are told the request was rejected. They can ask again.') + '</p>' +
        '<label class="form-label" for="md-note">Note to the student <span class="text-body-secondary">(optional)</span></label>' +
        '<input class="form-control" id="md-note" maxlength="255">',
      run: function () {
        var note = q('#md-note').value.trim();
        return shell.call('POST', '/join-requests/' + j.id + '/' + kind, note ? { note: note } : {});
      },
      after: function () { shell.notice(yes ? listName(j) + ' is now in your class.' : 'Request rejected.', 'success'); loadClass(); },
    });
  }

  // ---------- Class list ----------
  function filtered() {
    var needle = q('#cl-search').value.trim().toLowerCase();
    return roster.slice().sort(function (a, b) { return listName(a).localeCompare(listName(b)); }).filter(function (e) {
      return !needle || (listName(e) + ' ' + (e.student_number || '') + ' ' + (e.email || '')).toLowerCase().indexOf(needle) >= 0;
    });
  }

  function drawRoster() {
    var list = filtered();
    q('[data-list-count]').textContent = roster.length + (roster.length === 1 ? ' student' : ' students');
    var box = q('[data-roster]');
    if (!roster.length) { box.innerHTML = '<p class="sp-empty-line">No students yet. They show here after you (or the mayor or adviser) confirm their join requests.</p>'; return; }
    if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No student matches your search.</p>'; return; }
    box.innerHTML = '<div class="table-responsive"><table class="table sp-roster align-middle mb-0">' +
      '<thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Student ID</th><th scope="col">Attendance</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead><tbody>' +
      list.map(function (e, i) {
        var t = tally[e.student_id] || { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
        return '<tr>' +
          '<td class="sp-roster-no">' + (i + 1) + '</td>' +
          '<td><span class="sp-roster-name">' + esc(listName(e)) + '</span><span class="sp-roster-email">' + esc(e.email || '') + '</span></td>' +
          '<td>' + esc(e.student_number || '—') + '</td>' +
          '<td><span class="sp-tally" title="Present, late, absent, excused">' +
            '<span data-st="PRESENT">' + t.PRESENT + ' P</span><span data-st="LATE">' + t.LATE + ' L</span>' +
            '<span data-st="ABSENT">' + t.ABSENT + ' A</span>' + (t.EXCUSED ? '<span data-st="EXCUSED">' + t.EXCUSED + ' E</span>' : '') + '</span></td>' +
          '<td class="text-end"><button type="button" class="btn btn-outline-secondary btn-sm" data-remove="' + esc(e.id) + '" aria-label="Remove ' + esc(listName(e)) + '">Remove</button></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function removeStudent(id) {
    var e = roster.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!e) return;
    openModal({
      title: 'Remove from this class?', go: 'Remove', goClass: 'btn-danger',
      html: '<p class="mb-2"><strong>' + esc(listName(e)) + '</strong><br>' + esc((e.student_number || '') + ' · ' + current.subject_code + ' · ' + current.section_code) + '</p>' +
        '<p class="small text-body-secondary">Use this for someone who does not belong to the class. The subject leaves their schedule; their past attendance stays. They can ask to join again.</p>' +
        '<label class="form-label" for="md-reason">Reason <span class="text-body-secondary">(optional)</span></label>' +
        '<input class="form-control" id="md-reason" maxlength="255" placeholder="Example: Not enrolled in this section">',
      run: function () {
        var reason = q('#md-reason').value.trim();
        return shell.call('DELETE', '/enrollments/' + e.id + (reason ? '?reason=' + encodeURIComponent(reason) : ''));
      },
      after: function () { shell.notice(listName(e) + ' was removed from the class.', 'success'); loadClass(); },
    });
  }

  /** The class list as a CSV file (opens in Excel / Google Sheets). */
  function downloadCsv() {
    var rows = [['No.', 'Name', 'Student ID', 'Email', 'Present', 'Late', 'Absent', 'Excused']];
    roster.slice().sort(function (a, b) { return listName(a).localeCompare(listName(b)); }).forEach(function (e, i) {
      var t = tally[e.student_id] || { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
      rows.push([i + 1, listName(e), e.student_number || '', e.email || '', t.PRESENT, t.LATE, t.ABSENT, t.EXCUSED]);
    });
    var csv = rows.map(function (r) {
      return r.map(function (v) {
        v = String(v);
        if (/^[=+\-@]/.test(v)) v = "'" + v;          // stop spreadsheet formulas
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    }).join('\r\n');
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = ('Class list ' + current.subject_code + ' ' + current.section_code).replace(/[^A-Za-z0-9 ._-]/g, '') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ---------- One window for confirm / reject / remove ----------
  function openModal(a) {
    modalAction = a;
    q('#cl-modal-title').textContent = a.title;
    q('[data-modal-body]').innerHTML = a.html;
    var go = q('[data-modal-go]');
    go.textContent = a.go; go.className = 'btn ' + (a.goClass || 'btn-primary'); go.disabled = false;
    q('[data-modal-status]').textContent = '';
    modal.show();
  }
  function modalSubmit(ev) {
    ev.preventDefault();
    if (!modalAction) return;
    var a = modalAction, go = q('[data-modal-go]');
    go.disabled = true;
    a.run().then(function (res) {
      go.disabled = false;
      if (!res.ok) { q('[data-modal-status]').textContent = res.error.message || 'Could not save.'; return; }
      modalAction = null; modal.hide(); a.after(res);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    modal = bootstrap.Modal.getOrCreateInstance(q('#cl-modal'));
    q('[data-modal-form]').addEventListener('submit', modalSubmit);
    q('[data-pick]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-offering]');
      if (!b) return;
      current = offerings.filter(function (o) { return String(o.id) === b.getAttribute('data-offering'); })[0];
      drawPick(); loadClass();
    });
    q('#cl-search').addEventListener('input', drawRoster);
    q('[data-csv]').addEventListener('click', downloadCsv);
    document.addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-join]'))) decideJoin(t.getAttribute('data-join'), t.getAttribute('data-id'));
      else if ((t = ev.target.closest('[data-remove]'))) removeStudent(t.getAttribute('data-remove'));
    });
    loadOfferings();
  });
})();
