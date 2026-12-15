/**
 * SPACE — Subjects & teachers of a section (owner: FE-2). Page: app/Views/pages/adviser/offerings.php
 *   GET  /me, /terms, /sections?adviser_id=&term_id=, /offerings?section_id=, /meeting-slots, /subjects,
 *        /users?role=FACULTY, /rooms, /config
 *   POST /offerings · DELETE /offerings/{id} · POST /offerings/{id}/reassign
 *   POST /meeting-slots · PUT /meeting-slots/{id} · DELETE /meeting-slots/{id}
 */
(function () {
  'use strict';

  var shell, U, esc;
  var sections = [], current = null, offerings = [], slotsBy = {}, subjects = [], teachers = [], rooms = [], grid = null;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function q(sel) { return document.querySelector(sel); }
  // "all" when the admin opens this page (/admin/…): every section, not only the adviser's own.
  function scopeAll() { var h = document.querySelector('[data-scope]'); return !!h && h.getAttribute('data-scope') === 'all'; }
  function area() { return scopeAll() ? '/admin' : '/adviser'; }
  function minutes(t) { var p = String(t || '').slice(0, 5).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || 0, 10); }

  // ---------- Load once ----------
  function load() {
    Promise.all([
      shell.call('GET', '/me'), shell.call('GET', '/terms?per_page=50'), shell.call('GET', '/subjects?per_page=100'),
      shell.call('GET', '/users?role=FACULTY&per_page=100'), shell.call('GET', '/rooms?per_page=100'), shell.call('GET', '/config'),
    ]).then(function (r) {
      if (!r[0].ok) { q('[data-pick]').innerHTML = U.errorBox(U.errorText(r[0].error)); return; }
      var terms = r[1].ok ? r[1].data || [] : [];
      var term = terms.filter(function (t) { return Number(t.is_active) === 1; })[0] || terms[0];
      subjects = r[2].ok ? r[2].data || [] : [];
      teachers = (r[3].ok ? r[3].data || [] : []).filter(function (u) { return u.status !== 'DISABLED'; })
        .sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      rooms = r[4].ok ? r[4].data || [] : [];
      grid = r[5].ok && r[5].data.time_grid ? r[5].data.time_grid : { step_minutes: 15, from: '07:00', to: '22:00' };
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
        '<strong>' + esc(s.code) + '</strong><span>' + esc(['', '1st', '2nd', '3rd', '4th'][s.year_level] + ' year' + (s.pre_elective_code ? ' · ' + s.pre_elective_code : '')) + '</span></button>';
    }).join('');
  }

  // ---------- One section ----------
  function loadSection() {
    var s = current;
    var u = new URL(location.href); u.searchParams.set('section', s.id); history.replaceState(null, '', u.toString());
    q('[data-view]').hidden = false;
    q('[data-subj-title]').textContent = 'Subjects of ' + s.code;
    q('[data-list]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>';
    return Promise.all([shell.call('GET', '/offerings?per_page=100&section_id=' + s.id), shell.call('GET', '/meeting-slots?per_page=100')]).then(function (r) {
      if (s !== current) return;
      if (!r[0].ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(r[0].error)); return; }
      offerings = (r[0].data || []).slice().sort(function (a, b) { return a.subject_code < b.subject_code ? -1 : 1; });
      slotsBy = {};
      if (r[1].ok) (r[1].data || []).forEach(function (x) { (slotsBy[x.offering_id] = slotsBy[x.offering_id] || []).push(x); });
      drawList();
      fillSubjects();
    });
  }

  function slotLine(x) {
    return '<li><span class="sp-off-slot">' + esc(DAYS[x.day_of_week].slice(0, 3) + ' ' + U.timeText(x.start_time) + ' – ' + U.timeText(x.end_time) +
      ' · ' + (x.room_code || 'No room') + ' · ' + (x.slot_type === 'LAB' ? 'Lab' : 'Lecture')) + '</span>' +
      '<button type="button" class="btn btn-link btn-sm" data-slot-edit="' + esc(x.id) + '">Change</button>' +
      '<button type="button" class="btn btn-link btn-sm" data-slot-remove="' + esc(x.id) + '">Remove</button></li>';
  }

  function drawList() {
    var box = q('[data-list]');
    q('[data-subj-count]').textContent = offerings.length + (offerings.length === 1 ? ' subject' : ' subjects');
    if (!offerings.length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-journal-plus" aria-hidden="true"></i><strong>No subjects yet</strong>Assign this section\'s subjects with the form.</div>';
      return;
    }
    box.innerHTML = offerings.map(function (o) {
      var slots = (slotsBy[o.id] || []).slice().sort(function (a, b) { return a.day_of_week - b.day_of_week || minutes(a.start_time) - minutes(b.start_time); });
      return '<article class="sp-off-row">' +
        '<div class="sp-off-main">' +
          '<div class="sp-claim-head"><h3 class="sp-claim-title">' + esc(o.subject_code + ' · ' + o.subject_title) + '</h3>' +
            (o.teacher_id ? '<span class="sp-chip" data-status="APPROVED">' + esc(o.teacher_name) + '</span>' : '<span class="sp-chip" data-status="OPEN">No teacher yet</span>') + '</div>' +
          '<p class="sp-claim-meta">' + esc(Number(o.units) + ' units · ' + o.enrolled_count + (Number(o.enrolled_count) === 1 ? ' student' : ' students')) + '</p>' +
          '<ul class="sp-off-slots" aria-label="Weekly class times">' + (slots.length ? slots.map(slotLine).join('') : '<li class="text-body-secondary">No weekly class times yet</li>') + '</ul>' +
        '</div>' +
        '<div class="sp-off-actions">' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-teacher="' + esc(o.id) + '"><i class="bi bi-person-gear" aria-hidden="true"></i> Teacher</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-slot-add="' + esc(o.id) + '"><i class="bi bi-plus-lg" aria-hidden="true"></i> Class time</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-remove="' + esc(o.id) + '">Remove</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  // ---------- Assign a subject ----------
  function fillSubjects() {
    var all = q('[data-all-subjects]').checked;
    var taken = offerings.map(function (o) { return String(o.subject_id); });
    var s = current;
    var list = subjects.filter(function (x) {
      if (taken.indexOf(String(x.id)) >= 0) return false;
      if (all) return true;
      if (Number(x.year_level) !== Number(s.year_level)) return false;
      return !x.pre_elective_id || !s.pre_elective_id || String(x.pre_elective_id) === String(s.pre_elective_id);
    }).sort(function (a, b) { return a.code < b.code ? -1 : 1; });
    q('#as-subject').innerHTML = list.length
      ? list.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.code + ' · ' + x.title + ' (' + Number(x.units) + ' units, year ' + x.year_level + ')') + '</option>'; }).join('')
      : '<option value="">No more subjects to assign</option>';
    q('[data-assign-go]').disabled = !list.length;
    q('[data-subject-note]').textContent = all ? 'All subjects in the curriculum.' : 'Subjects for ' + ['', '1st', '2nd', '3rd', '4th'][s.year_level] + ' year' +
      (s.pre_elective_code ? ' (' + s.pre_elective_code + ' track or common)' : '') + '.';
  }

  function assign(ev) {
    ev.preventDefault();
    var id = Number(q('#as-subject').value);
    if (!id) return;
    var btn = q('[data-assign-go]'), status = q('[data-assign-status]');
    btn.disabled = true; status.textContent = 'Assigning…';
    shell.call('POST', '/offerings', { section_id: current.id, subject_id: id }).then(function (res) {
      btn.disabled = false; status.textContent = '';
      if (!res.ok) { status.textContent = U.errorText(res.error); return; }
      shell.notice(res.data.subject_code + ' assigned to ' + current.code + '.', 'success');
      loadSection();
    });
  }

  function findOffering(id) { return offerings.filter(function (o) { return String(o.id) === String(id); })[0]; }
  function findSlot(id) {
    var found = null;
    Object.keys(slotsBy).forEach(function (k) { slotsBy[k].forEach(function (x) { if (String(x.id) === String(id)) found = x; }); });
    return found;
  }

  function removeOffering(id) {
    var o = findOffering(id);
    if (!o) return;
    var hasStudents = Number(o.enrolled_count) > 0;
    U.dialog({
      title: 'Remove ' + o.subject_code + ' from ' + current.code + '?', go: 'Remove', goClass: 'btn-danger',
      html: '<p class="mb-0">' + (hasStudents
        ? 'This subject still has ' + esc(o.enrolled_count) + ' student(s). Remove them under <strong>Students</strong> first.'
        : 'The subject and its weekly class times leave this section.' + (o.teacher_id ? ' ' + esc(o.teacher_name) + ' no longer teaches it here.' : '')) + '</p>',
      run: hasStudents ? null : function () { return shell.call('DELETE', '/offerings/' + o.id); },
      after: function () { shell.notice(o.subject_code + ' removed from ' + current.code + '.', 'success'); loadSection(); },
    });
  }

  // ---------- Teacher (reassign) ----------
  function reassign(id) {
    var o = findOffering(id);
    if (!o) return;
    U.dialog({
      title: 'Teacher of ' + o.subject_code + ' · ' + current.code, go: 'Save teacher',
      html: '<p class="small text-body-secondary">' + (o.teacher_id ? 'Now: <strong>' + esc(o.teacher_name) + '</strong>. ' : 'No teacher yet. ') +
          'The first teacher to claim a subject gets it; you can change it here.</p>' +
        '<label class="form-label" for="dl-teacher">Teacher</label>' +
        '<select class="form-select" id="dl-teacher" name="teacher_id"><option value="">No teacher (open for claiming)</option>' +
          teachers.map(function (t) { return '<option value="' + esc(t.id) + '"' + (String(t.id) === String(o.teacher_id) ? ' selected' : '') + '>' + esc(U.listName(t)) + '</option>'; }).join('') +
        '</select><div class="invalid-feedback d-block" data-field-error="teacher_id" hidden></div>' +
        '<label class="form-label mt-3" for="dl-reason">Reason <span class="text-body-secondary">(optional)</span></label>' +
        '<input class="form-control" id="dl-reason" name="reason" maxlength="255">',
      run: function (body) {
        var v = body.querySelector('#dl-teacher').value;
        if (String(v) === String(o.teacher_id || '')) return U.stop('That is already the teacher.');
        return shell.call('POST', '/offerings/' + o.id + '/reassign', { teacher_id: v ? Number(v) : null, reason: body.querySelector('#dl-reason').value.trim() || null });
      },
      after: function (res) {
        shell.notice(res.data.teacher_id ? U.dot(o.subject_code + ' is now taught by ' + res.data.teacher_name) : o.subject_code + ' is open for claiming.', 'success');
        loadSection();
      },
    });
  }

  // ---------- Class times ----------
  function timeOptions(value) {
    var out = '', step = grid.step_minutes || 15;
    for (var m = minutes(grid.from); m <= minutes(grid.to); m += step) {
      var v = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      out += '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + U.timeText(v) + '</option>';
    }
    return out;
  }
  function slotDialog(o, slot) {
    U.dialog({
      title: (slot ? 'Change class time · ' : 'Add a class time · ') + o.subject_code + ' · ' + current.code, go: 'Save',
      html: '<div class="sp-fields">' +
          '<div><label class="form-label" for="dl-kind">Kind</label><select class="form-select" id="dl-kind" name="slot_type">' +
            '<option value="LEC"' + (slot && slot.slot_type === 'LAB' ? '' : ' selected') + '>Lecture</option><option value="LAB"' + (slot && slot.slot_type === 'LAB' ? ' selected' : '') + '>Laboratory</option></select></div>' +
          '<div><label class="form-label" for="dl-day">Day</label><select class="form-select" id="dl-day" name="day_of_week">' +
            [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<option value="' + d + '"' + (slot && Number(slot.day_of_week) === d ? ' selected' : '') + '>' + DAYS[d] + '</option>'; }).join('') + '</select></div>' +
          '<div><label class="form-label" for="dl-start">Starts</label><select class="form-select" id="dl-start" name="start_time">' + timeOptions(slot ? String(slot.start_time).slice(0, 5) : '08:00') + '</select></div>' +
          '<div><label class="form-label" for="dl-end">Ends</label><select class="form-select" id="dl-end" name="end_time">' + timeOptions(slot ? String(slot.end_time).slice(0, 5) : '09:00') + '</select></div>' +
          '<div class="sp-fields-wide"><label class="form-label" for="dl-room">Room</label><select class="form-select" id="dl-room" name="room_id">' +
            rooms.map(function (r) { return '<option value="' + esc(r.id) + '"' + (slot && String(slot.room_id) === String(r.id) ? ' selected' : '') + '>' + esc(r.code + (r.name && r.name !== r.code ? ' · ' + r.name : '')) + '</option>'; }).join('') +
          '</select></div></div>' +
        '<p class="small text-body-secondary mt-3 mb-0">Repeats every week until the term ends. Students of this subject are told.</p>',
      run: function (body) {
        var data = {
          slot_type: body.querySelector('#dl-kind').value, day_of_week: Number(body.querySelector('#dl-day').value),
          start_time: body.querySelector('#dl-start').value, end_time: body.querySelector('#dl-end').value, room_id: Number(body.querySelector('#dl-room').value),
        };
        if (minutes(data.end_time) <= minutes(data.start_time)) return U.stop('The class must end after it starts.');
        return slot ? shell.call('PUT', '/meeting-slots/' + slot.id, data) : shell.call('POST', '/meeting-slots', Object.assign({ offering_id: o.id }, data));
      },
      after: function (res) {
        var eff = res.data.effects || {};
        shell.notice((slot ? 'Class time changed.' : 'Class time added.') + (eff.notified ? ' ' + eff.notified + ' student(s) were told.' : ''), 'success');
        loadSection();
      },
    });
  }
  function removeSlot(id) {
    var x = findSlot(id), o = x && findOffering(x.offering_id);
    if (!x || !o) return;
    U.dialog({
      title: 'Remove this class time?', go: 'Remove', goClass: 'btn-danger',
      html: '<p class="mb-0"><strong>' + esc(o.subject_code + ' · ' + current.code) + '</strong><br>' +
        esc(DAYS[x.day_of_week] + ', ' + U.timeText(x.start_time) + ' – ' + U.timeText(x.end_time) + ' · ' + (x.room_code || '')) + '</p>',
      run: function () { return shell.call('DELETE', '/meeting-slots/' + x.id); },
      after: function () { shell.notice('Class time removed.', 'success'); loadSection(); },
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
    q('[data-all-subjects]').addEventListener('change', fillSubjects);
    q('[data-assign]').addEventListener('submit', assign);
    q('[data-list]').addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-teacher]'))) reassign(t.getAttribute('data-teacher'));
      else if ((t = ev.target.closest('[data-remove]'))) removeOffering(t.getAttribute('data-remove'));
      else if ((t = ev.target.closest('[data-slot-add]'))) slotDialog(findOffering(t.getAttribute('data-slot-add')), null);
      else if ((t = ev.target.closest('[data-slot-edit]'))) { var x = findSlot(t.getAttribute('data-slot-edit')); if (x) slotDialog(findOffering(x.offering_id), x); }
      else if ((t = ev.target.closest('[data-slot-remove]'))) removeSlot(t.getAttribute('data-slot-remove'));
    });
    load();
  });
})();
