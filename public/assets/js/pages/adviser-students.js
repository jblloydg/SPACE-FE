/**
 * SPACE — Students of a section (owner: FE-2). Page: app/Views/pages/adviser/students.php
 *   GET  /me, /terms, /sections?adviser_id=&term_id=, /offerings?section_id=, /enrollments?section_id=&status=ACTIVE,
 *        /join-requests?status=PENDING, /users?role=MAYOR, /users?role=STUDENT
 *   PUT  /sections/{id} {"mayor_id"}   POST /join-requests/{id}/confirm|reject   POST /enrollments   DELETE /enrollments/{id}
 */
(function () {
  'use strict';

  var shell, U, esc;
  var sections = [], current = null, offerings = [], students = [], joins = [], mayors = [], allStudents = null;

  function q(sel) { return document.querySelector(sel); }
  // "all" when the admin opens this page (/admin/…): every section, not only the adviser's own.
  function scopeAll() { var h = document.querySelector('[data-scope]'); return !!h && h.getAttribute('data-scope') === 'all'; }
  function area() { return scopeAll() ? '/admin' : '/adviser'; }

  function load() {
    Promise.all([shell.call('GET', '/me'), shell.call('GET', '/terms?per_page=50'), shell.call('GET', '/users?role=MAYOR&per_page=100')]).then(function (r) {
      if (!r[0].ok) { q('[data-pick]').innerHTML = U.errorBox(U.errorText(r[0].error)); return; }
      var terms = r[1].ok ? r[1].data || [] : [];
      var term = terms.filter(function (t) { return Number(t.is_active) === 1; })[0] || terms[0];
      mayors = (r[2].ok ? r[2].data || [] : []).sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      return shell.call('GET', '/sections?per_page=100' + (scopeAll() ? '' : '&adviser_id=' + r[0].data.id) + (term ? '&term_id=' + term.id : '')).then(function (res) {
        if (!res.ok) { q('[data-pick]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
        sections = res.data || [];
        if (!sections.length) {
          q('[data-pick]').innerHTML = '<div class="sp-card w-100"><div class="sp-empty"><i class="bi bi-collection" aria-hidden="true"></i><strong>No sections yet</strong>' +
            'Create a section first under <a href="' + esc(U.base() + area() + '/sections') + '">Sections</a>.</div></div>';
          return;
        }
        var want = new URLSearchParams(location.search).get('section');
        current = sections.filter(function (s) { return String(s.id) === want; })[0] || sections[0];
        drawPick();
        loadSection();
      });
    });
  }

  function drawPick() {
    q('[data-pick]').innerHTML = sections.map(function (s) {
      var on = s === current;
      return '<button type="button" class="sp-class-tab' + (on ? ' is-on' : '') + '" data-section="' + esc(s.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<strong>' + esc(s.code) + '</strong><span>' + esc(['', '1st', '2nd', '3rd', '4th'][s.year_level] + ' year' + (s.pre_elective_code ? ' · ' + s.pre_elective_code : '')) + '</span>' +
        '<span class="sp-class-tab-count" data-pending-for="' + esc(s.id) + '"></span></button>';
    }).join('');
  }

  function sectionOfJoin(j) { return String(j.section_id || j.target_section_id || ''); }

  /** All active enrollments of the section (pages of 100). */
  function loadEnrollments(sectionId) {
    var all = [];
    function page(n) {
      return shell.call('GET', '/enrollments?status=ACTIVE&per_page=100&page=' + n + '&section_id=' + sectionId).then(function (res) {
        if (!res.ok) return res;
        all = all.concat(res.data || []);
        return n < ((res.meta && res.meta.total_pages) || 1) && n < 10 ? page(n + 1) : { ok: true, data: all };
      });
    }
    return page(1);
  }

  function loadSection() {
    var s = current;
    var u = new URL(location.href); u.searchParams.set('section', s.id); history.replaceState(null, '', u.toString());
    q('[data-view]').hidden = false;
    q('[data-st-title]').textContent = 'Students of ' + s.code;
    q('[data-students]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>';
    return Promise.all([
      shell.call('GET', '/offerings?per_page=100&section_id=' + s.id),
      loadEnrollments(s.id),
      shell.call('GET', '/join-requests?status=PENDING&per_page=100'),
      shell.call('GET', '/sections/' + s.id),
    ]).then(function (r) {
      if (s !== current) return;
      if (!r[1].ok) { q('[data-students]').innerHTML = U.errorBox(U.errorText(r[1].error)); return; }
      if (r[3].ok) Object.assign(current, r[3].data);
      offerings = (r[0].ok ? r[0].data || [] : []).slice().sort(function (a, b) { return a.subject_code < b.subject_code ? -1 : 1; });
      var byStudent = {};
      (r[1].data || []).forEach(function (e) {
        var st = byStudent[e.student_id] = byStudent[e.student_id] || { student_id: e.student_id, last_name: e.last_name, first_name: e.first_name,
          middle_name: e.middle_name, suffix: e.suffix, student_number: e.student_number, email: e.email, enrollments: [] };
        st.enrollments.push(e);
      });
      students = Object.keys(byStudent).map(function (k) { return byStudent[k]; }).sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      var allJoins = r[2].ok ? (r[2].data || []).filter(function (j) { return j.can_decide; }) : [];
      joins = allJoins.filter(function (j) { return sectionOfJoin(j) === String(s.id); });
      sections.forEach(function (x) {
        var n = allJoins.filter(function (j) { return sectionOfJoin(j) === String(x.id); }).length;
        var el = q('[data-pending-for="' + x.id + '"]'); if (el) el.textContent = n ? n + ' waiting' : '';
      });
      drawMayor(); drawJoins(); drawStudents();
    });
  }

  // ---------- Mayor ----------
  function drawMayor() {
    var s = current;
    var inSection = students.map(function (x) { return String(x.student_id); });
    q('[data-mayor]').innerHTML =
      '<p class="sp-mayor-now">' + (s.mayor_id ? '<i class="bi bi-person-badge" aria-hidden="true"></i> <strong>' + esc(s.mayor_name || '') + '</strong>' : 'No mayor yet.') + '</p>' +
      '<label class="form-label" for="mayor-pick">Set the mayor</label>' +
      '<select class="form-select" id="mayor-pick"><option value="">No mayor</option>' + mayors.map(function (m) {
        var here = inSection.indexOf(String(m.id)) >= 0;
        return '<option value="' + esc(m.id) + '"' + (String(m.id) === String(s.mayor_id) ? ' selected' : '') + '>' + esc(U.listName(m) + (m.student_number ? ' · ' + m.student_number : '') + (here ? ' (in this section)' : '')) + '</option>';
      }).join('') + '</select>' +
      '<button type="button" class="btn btn-primary btn-sm mt-2" data-mayor-save>Save mayor</button> <span class="small" data-mayor-status role="status"></span>' +
      '<p class="small text-body-secondary mt-3 mb-0">Only accounts with the <strong>Mayor</strong> role are listed; the admin gives that role. The mayor can confirm join requests and scan QR codes when the teacher allows it, but cannot remove students.</p>';
  }
  function saveMayor() {
    var v = q('#mayor-pick').value, status = q('[data-mayor-status]');
    if (String(v) === String(current.mayor_id || '')) { status.textContent = 'No change.'; return; }
    status.textContent = 'Saving…';
    shell.call('PUT', '/sections/' + current.id, { mayor_id: v ? Number(v) : null }).then(function (res) {
      if (!res.ok) { status.textContent = U.errorText(res.error); status.className = 'small text-danger'; return; }
      Object.assign(current, res.data);
      shell.notice(res.data.mayor_id ? (res.data.mayor_name || 'The mayor') + ' is now the mayor of ' + current.code + '.' : current.code + ' has no mayor now.', 'success');
      drawMayor();
    });
  }

  // ---------- Join requests ----------
  function drawJoins() {
    q('[data-joins-card]').hidden = !joins.length;
    q('[data-joins]').innerHTML = '<div class="sp-list">' + joins.map(function (j) {
      return '<article class="sp-list-item sp-request"><div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(U.listName(j)) + '</span>' +
        '<span class="sp-list-sub">' + esc((j.student_number || 'No student ID') + ' · ' + (j.email || '')) + '</span>' +
        '<span class="sp-list-sub">' + esc(j.request_type === 'REGULAR' ? 'Whole section (regular)' : (j.subject_code || '') + ' only (irregular)') + ' · asked ' + esc(U.dateText(j.created_at)) + '</span>' +
        (j.message ? '<p class="sp-request-note">' + esc(j.message) + '</p>' : '') +
        '</div><div class="sp-request-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-join="confirm" data-id="' + esc(j.id) + '">Confirm</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-join="reject" data-id="' + esc(j.id) + '">Reject</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }
  function decide(kind, id) {
    var j = joins.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!j) return;
    var yes = kind === 'confirm';
    U.dialog({
      title: yes ? 'Confirm this student?' : 'Reject this request?', go: yes ? 'Confirm' : 'Reject', goClass: yes ? 'btn-primary' : 'btn-danger',
      html: '<p class="mb-2"><strong>' + esc(U.listName(j)) + '</strong><br>' + esc((j.student_number || '') + ' · ' + (j.email || '')) + '</p>' +
        '<label class="form-label" for="dl-note">Note to the student <span class="text-body-secondary">(optional)</span></label><input class="form-control" id="dl-note" maxlength="255">',
      run: function (body) {
        var note = body.querySelector('#dl-note').value.trim();
        return shell.call('POST', '/join-requests/' + j.id + '/' + kind, note ? { note: note } : {});
      },
      after: function () { shell.notice(yes ? U.listName(j) + ' was added.' : 'Request rejected.', 'success'); loadSection(); },
    });
  }

  // ---------- Students ----------
  function drawStudents() {
    var needle = q('#st-search').value.trim().toLowerCase();
    var list = students.filter(function (s) { return !needle || (U.listName(s) + ' ' + (s.student_number || '') + ' ' + (s.email || '')).toLowerCase().indexOf(needle) >= 0; });
    q('[data-st-count]').textContent = students.length + (students.length === 1 ? ' student' : ' students') + ' · ' + offerings.length + (offerings.length === 1 ? ' subject' : ' subjects');
    var box = q('[data-students]');
    if (!students.length) { box.innerHTML = '<p class="sp-empty-line">No students yet. Confirm their join requests, or add them yourself.</p>'; return; }
    if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No student matches your search.</p>'; return; }
    box.innerHTML = '<div class="sp-list">' + list.map(function (s) {
      var codes = s.enrollments.map(function (e) { return e.subject_code; }).sort();
      var all = codes.length >= offerings.length && offerings.length > 0;
      return '<article class="sp-list-item sp-request"><div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(U.listName(s)) + (String(s.student_id) === String(current.mayor_id) ? ' <span class="sp-chip" data-status="NEXT">Mayor</span>' : '') + '</span>' +
        '<span class="sp-list-sub">' + esc((s.student_number || 'No student ID') + ' · ' + (s.email || '')) + '</span>' +
        '<span class="sp-st-subjects">' + (all ? '<span class="sp-chip" data-status="APPROVED">All ' + offerings.length + ' subjects</span>' :
          codes.map(function (c) { return '<span class="sp-chip" data-status="UPCOMING">' + esc(c) + '</span>'; }).join('') +
          ' <span class="sp-list-sub">(' + codes.length + ' of ' + offerings.length + ')</span>') + '</span>' +
        '</div><div class="sp-request-actions">' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-subjects="' + esc(s.student_id) + '">Subjects</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-remove="' + esc(s.student_id) + '">Remove</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  function checkboxes(checked) {
    if (!offerings.length) return '<p class="sp-empty-line">This section has no subjects yet. Assign them under <strong>Subjects &amp; teachers</strong>.</p>';
    return '<fieldset class="sp-check-list"><legend class="form-label">Subjects</legend>' + offerings.map(function (o) {
      return '<label class="form-check"><input class="form-check-input" type="checkbox" value="' + esc(o.id) + '"' + (checked(o) ? ' checked' : '') + '> ' +
        '<span class="form-check-label">' + esc(o.subject_code + ' · ' + o.subject_title) + '</span></label>';
    }).join('') + '</fieldset>';
  }

  /** Add the checked subjects and remove the unchecked ones for one student. */
  function applySubjects(studentId, body, current_, reason) {
    var want = Array.prototype.map.call(body.querySelectorAll('.sp-check-list input:checked'), function (i) { return String(i.value); });
    var have = {}; (current_ || []).forEach(function (e) { have[String(e.offering_id)] = e; });
    var calls = [];
    want.forEach(function (id) { if (!have[id]) calls.push(function () { return shell.call('POST', '/enrollments', { student_id: Number(studentId), offering_id: Number(id) }); }); });
    Object.keys(have).forEach(function (id) {
      if (want.indexOf(id) < 0) calls.push(function () { return shell.call('DELETE', '/enrollments/' + have[id].id + (reason ? '?reason=' + encodeURIComponent(reason) : '')); });
    });
    if (!calls.length) return Promise.resolve(U.stop('Nothing changed.'));
    // One at a time, stop at the first error.
    return calls.reduce(function (p, fn) { return p.then(function (res) { return res && !res.ok ? res : fn(); }); }, Promise.resolve({ ok: true }));
  }

  function editSubjects(studentId) {
    var s = students.filter(function (x) { return String(x.student_id) === String(studentId); })[0];
    if (!s) return;
    var enrolledIn = s.enrollments.map(function (e) { return String(e.offering_id); });
    U.dialog({
      title: 'Subjects of ' + U.listName(s), go: 'Save subjects',
      html: '<p class="small text-body-secondary">Tick the subjects this student takes in ' + esc(current.code) + '. Irregular students may take only some.</p>' +
        checkboxes(function (o) { return enrolledIn.indexOf(String(o.id)) >= 0; }),
      run: function (body) { return applySubjects(s.student_id, body, s.enrollments, null); },
      after: function () { shell.notice(U.dot('Subjects saved for ' + U.listName(s)), 'success'); loadSection(); },
    });
  }

  function removeStudent(studentId) {
    var s = students.filter(function (x) { return String(x.student_id) === String(studentId); })[0];
    if (!s) return;
    U.dialog({
      title: 'Remove from ' + current.code + '?', go: 'Remove', goClass: 'btn-danger',
      html: '<p class="mb-2"><strong>' + esc(U.listName(s)) + '</strong><br>' + esc(s.student_number || '') + '</p>' +
        '<p class="small text-body-secondary">They leave all ' + s.enrollments.length + ' subject(s) of this section. Past attendance stays. They can ask to join again.</p>' +
        '<label class="form-label" for="dl-reason">Reason <span class="text-body-secondary">(optional)</span></label><input class="form-control" id="dl-reason" maxlength="255">',
      run: function (body) {
        var reason = body.querySelector('#dl-reason').value.trim();
        return s.enrollments.reduce(function (p, e) {
          return p.then(function (res) { return res && !res.ok ? res : shell.call('DELETE', '/enrollments/' + e.id + (reason ? '?reason=' + encodeURIComponent(reason) : '')); });
        }, Promise.resolve({ ok: true }));
      },
      after: function () { shell.notice(U.listName(s) + ' was removed from ' + current.code + '.', 'success'); loadSection(); },
    });
  }

  function addStudent() {
    var open = function () {
      var inSection = students.map(function (x) { return String(x.student_id); });
      var choices = allStudents.filter(function (u) { return inSection.indexOf(String(u.id)) < 0; });
      U.dialog({
        title: 'Add a student to ' + current.code, go: 'Add student',
        html: '<label class="form-label" for="dl-find">Find the student</label>' +
          '<input class="form-control" id="dl-find" type="search" placeholder="Name or student ID" autocomplete="off">' +
          '<select class="form-select mt-2" id="dl-student" size="6" aria-label="Students">' + choices.map(function (u) {
            return '<option value="' + esc(u.id) + '">' + esc(U.listName(u) + (u.student_number ? ' · ' + u.student_number : '')) + '</option>';
          }).join('') + '</select>' +
          '<div class="mt-3">' + checkboxes(function () { return true; }) + '</div>',
        init: function (body) {
          var find = body.querySelector('#dl-find'), sel = body.querySelector('#dl-student');
          find.addEventListener('input', function () {
            var n = find.value.trim().toLowerCase();
            Array.prototype.forEach.call(sel.options, function (o) { o.hidden = !!n && o.textContent.toLowerCase().indexOf(n) < 0; });
          });
          find.focus();
        },
        run: function (body) {
          var id = body.querySelector('#dl-student').value;
          if (!id) return U.stop('Choose a student from the list.');
          if (!body.querySelector('.sp-check-list input:checked')) return U.stop('Tick at least one subject.');
          return applySubjects(id, body, [], null);
        },
        after: function () { shell.notice('Student added to ' + current.code + '.', 'success'); loadSection(); },
      });
    };
    if (allStudents) { open(); return; }
    shell.call('GET', '/users?role=STUDENT&per_page=100').then(function (res) {
      if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
      allStudents = (res.data || []).filter(function (u) { return u.status !== 'DISABLED'; }).sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      open();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    q('[data-pick]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-section]');
      if (!b) return;
      current = sections.filter(function (s) { return String(s.id) === b.getAttribute('data-section'); })[0];
      drawPick(); loadSection();
    });
    q('#st-search').addEventListener('input', drawStudents);
    q('[data-add]').addEventListener('click', addStudent);
    document.addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-join]'))) decide(t.getAttribute('data-join'), t.getAttribute('data-id'));
      else if ((t = ev.target.closest('[data-subjects]'))) editSubjects(t.getAttribute('data-subjects'));
      else if ((t = ev.target.closest('[data-remove]'))) removeStudent(t.getAttribute('data-remove'));
      else if (ev.target.closest('[data-mayor-save]')) saveMayor();
    });
    load();
  });
})();
