/**
 * SPACE — Attendance (owner: FE-2). Page: app/Views/pages/faculty/attendance.php
 * ------------------------------------------------------------------
 * Without ?session=  : start a session (class, date, time, ROOM USED) + recent sessions
 *   GET  /offerings?mine=1, GET /attendance-sessions/room-suggestion?offering_id=&date=, GET /attendance-sessions
 *   POST /attendance-sessions  -> opens ?session=<new id>
 * With ?session=ID   : roll call, QR scanning, room used, close / reopen / delete
 *   GET  /attendance-sessions/{id}            (records: every enrolled student)
 *   POST /attendance-sessions/{id}/records    {"records":[{"student_id","status"}]}   saved on every tap
 *   PUT  /attendance-sessions/{id}/qr-mode    {"mode"}
 *   POST /attendance-sessions/{id}/scan       {"qr"}  -> {"scanned": name, "status"}
 *   PUT  /attendance-sessions/{id}            {"status":"CLOSED"|"OPEN"} or {"room_id"|"room_other"}
 *   DELETE /attendance-sessions/{id}          (also takes back the "moved" record of that date)
 * Names in lists: "Last, First M." (CLAUDE.md §5).
 */
(function () {
  'use strict';

  var shell, esc;
  var offerings = [], rooms = [], grid = null;
  var suggestion = null;          // last room-suggestion answer
  var session = null;             // the open session (with records)
  var scanner = null, scanBusy = false;
  var modal, modalAction = null;
  var STATUSES = [['PRESENT', 'Present', 'P'], ['LATE', 'Late', 'L'], ['ABSENT', 'Absent', 'A'], ['EXCUSED', 'Excused', 'E']];
  var OTHER = '__other';

  function q(sel) { return document.querySelector(sel); }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hhmm(t) { return String(t || '').slice(0, 5); }
  function minutes(t) { var p = hhmm(t).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || 0, 10); }
  function timeText(t) {
    var p = hhmm(t).split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    if (isNaN(h)) return '';
    var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }
  function dateText(iso) {
    var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
  /** "Last, First M." */
  function listName(r) {
    var middle = (r.middle_name || '').trim();
    return (r.last_name || '') + ', ' + (r.first_name || '') + (middle ? ' ' + middle.charAt(0) + '.' : '') + (r.suffix ? ' ' + r.suffix : '');
  }
  function errorBox(msg) { return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>'; }

  // ================================================================
  // Start a session
  // ================================================================
  function timeOptions(sel, value) {
    var out = '', step = (grid && grid.step_minutes) || 15, from = (grid && grid.from) || '07:00', to = (grid && grid.to) || '22:00';
    for (var m = minutes(from); m <= minutes(to); m += step) {
      var v = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      out += '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + timeText(v) + '</option>';
    }
    q(sel).innerHTML = out;
  }

  function roomOptions(select, selectedId, scheduledId) {
    select.innerHTML = '<option value="">Choose the room used</option>' + rooms.map(function (r) {
      return '<option value="' + esc(r.id) + '"' + (String(r.id) === String(selectedId) ? ' selected' : '') + '>' +
        esc(r.code + (r.name && r.name !== r.code ? ' · ' + r.name : '') + (String(r.id) === String(scheduledId) ? ' (scheduled)' : '')) + '</option>';
    }).join('') + '<option value="' + OTHER + '">Others…</option>';
  }

  function loadStart() {
    q('#at-date').value = todayIso();
    shell.call('GET', '/offerings?mine=1&per_page=100').then(function (res) {
      if (!res.ok) { q('[data-class-hint]').innerHTML = errorBox(res.error.message || 'Could not load your classes.'); return; }
      offerings = res.data || [];
      if (!offerings.length) {
        q('[data-start-form]').innerHTML = '<div class="sp-empty"><i class="bi bi-journal" aria-hidden="true"></i><strong>You have no classes yet</strong>' +
          'Claim a subject first under <a href="' + esc(base() + '/faculty/claim') + '">Claim subjects</a>.</div>';
        return;
      }
      var want = new URLSearchParams(location.search).get('offering');
      q('#at-offering').innerHTML = offerings.map(function (o) {
        return '<option value="' + esc(o.id) + '"' + (String(o.id) === want ? ' selected' : '') + '>' +
          esc(o.subject_code + ' · ' + o.section_code + ' · ' + o.subject_title + ' (' + o.enrolled_count + ' students)') + '</option>';
      }).join('');
      suggest();
    });
    loadPast();
  }

  /** Class time and scheduled room for the chosen class and date. */
  function suggest() {
    var off = q('#at-offering').value, date = q('#at-date').value;
    if (!off || !date) return;
    var hint = q('[data-class-hint]');
    hint.innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Finding the class time…</p>';
    shell.call('GET', '/attendance-sessions/room-suggestion?offering_id=' + encodeURIComponent(off) + '&date=' + encodeURIComponent(date)).then(function (res) {
      if (!res.ok) { hint.innerHTML = errorBox(res.error.message || 'Could not find the class time.'); return; }
      suggestion = res.data;
      grid = res.data.time_grid || grid;
      rooms = res.data.rooms || rooms;
      var d = res.data;
      timeOptions('#at-start', d.start_time || '08:00');
      timeOptions('#at-end', d.end_time || '09:00');
      roomOptions(q('#at-room'), d.suggested_room ? d.suggested_room.id : '', d.suggested_room ? d.suggested_room.id : '');
      q('#at-room-other').hidden = true;
      if (d.meeting_slot_id) {
        var off2 = d.class_status && d.class_status !== 'SCHEDULED';
        hint.innerHTML = '<p class="sp-at-class' + (off2 ? ' is-warn' : '') + '"><i class="bi ' + (off2 ? 'bi-exclamation-circle' : 'bi-calendar-check') + '" aria-hidden="true"></i> ' +
          esc('Class on this day: ' + timeText(d.start_time) + ' – ' + timeText(d.end_time) + (d.suggested_room ? ' in ' + d.suggested_room.code : '')) +
          (off2 ? esc(' · status: ' + statusWord(d.class_status)) : '') + '</p>';
      } else {
        hint.innerHTML = '<p class="sp-at-class is-warn"><i class="bi bi-info-circle" aria-hidden="true"></i> This class does not meet on this day. Set the time and room yourself (for example, a make-up class).</p>';
      }
      roomChanged();
    });
  }
  function statusWord(s) {
    return ({ RELEASED: 'turned off', MOVED: 'moved', ONLINE: 'online', WAITING_ROOM: 'waiting for the room', OVERWRITTEN: 'overwritten', HOLIDAY: 'holiday', SUSPENDED: 'suspended' })[s] || s.toLowerCase();
  }

  function roomChanged() {
    var v = q('#at-room').value;
    var other = v === OTHER;
    q('#at-room-other').hidden = !other;
    if (other) q('#at-room-other').focus();
    var scheduled = suggestion && suggestion.suggested_room ? String(suggestion.suggested_room.id) : '';
    q('[data-moved-warning]').hidden = !(scheduled && v && v !== scheduled);
    setError('');
  }
  function setError(text) { var e = q('[data-error="room"]'); e.textContent = text; e.hidden = !text; }

  function startSession(ev) {
    ev.preventDefault();
    var room = q('#at-room').value, other = q('#at-room-other').value.trim();
    if (!room) { setError('Choose the room used. It is required.'); q('#at-room').focus(); return; }
    if (room === OTHER && !other) { setError('Type where the class was held.'); q('#at-room-other').focus(); return; }
    var start = q('#at-start').value, end = q('#at-end').value;
    if (minutes(end) <= minutes(start)) { setError('The class must end after it starts.'); return; }
    var body = {
      offering_id: Number(q('#at-offering').value), session_date: q('#at-date').value,
      start_time: start, end_time: end, default_status: 'PRESENT',
    };
    if (room === OTHER) body.room_other = other; else body.room_id = Number(room);
    var btn = q('[data-start-go]'), status = q('[data-start-status]');
    btn.disabled = true; status.textContent = 'Starting…';
    shell.call('POST', '/attendance-sessions', body).then(function (res) {
      btn.disabled = false; status.textContent = '';
      if (!res.ok) {
        var f = res.error.fields || {};
        var msgs = Object.keys(f).map(function (k) { return [].concat(f[k]).join(' '); });
        setError(msgs.length ? msgs.join(' ') : (res.error.message || 'Could not start the session.'));
        return;
      }
      var moved = res.data.class_moved, over = res.data.auto_overwrites || [];
      var note = (moved ? ' The class is marked as moved to ' + (res.data.room_used_label || 'that room') + ' for this date.' : '') +
        (over.length ? ' The room belonged to someone else at that time, so an overwrite was recorded.' : '');
      try { sessionStorage.setItem('space-at-note', note); } catch (e) { /* storage blocked: skip the note */ }
      location.href = base() + '/faculty/attendance?session=' + encodeURIComponent(res.data.id);
    });
  }

  function loadPast() {
    shell.call('GET', '/attendance-sessions?per_page=15').then(function (res) {
      var box = q('[data-past]');
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your sessions.'); return; }
      var list = (res.data || []).slice().sort(function (a, b) { return a.session_date === b.session_date ? (a.start_time < b.start_time ? 1 : -1) : (a.session_date < b.session_date ? 1 : -1); });
      if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No attendance taken yet.</p>'; return; }
      box.innerHTML = '<div class="sp-list">' + list.map(function (s) {
        return '<a class="sp-list-item sp-at-past" href="' + esc(base() + '/faculty/attendance?session=' + s.id) + '">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc(s.subject_code + ' · ' + s.section_code) + '</span>' +
            '<span class="sp-list-sub">' + esc(dateText(s.session_date).replace(/^\w+, /, '') + ' · ' + timeText(s.start_time) + ' · ' + (s.room_used_label || '')) + '</span>' +
            '<span class="sp-list-sub">' + esc(s.present_count + ' present · ' + s.late_count + ' late · ' + s.absent_count + ' absent' + (Number(s.excused_count) ? ' · ' + s.excused_count + ' excused' : '')) + '</span>' +
          '</div>' +
          '<span class="sp-chip" data-status="' + (s.status === 'OPEN' ? 'ONGOING' : 'CLOSED') + '">' + (s.status === 'OPEN' ? 'Open' : 'Closed') + '</span>' +
        '</a>';
      }).join('') + '</div>';
    });
  }

  // ================================================================
  // One session
  // ================================================================
  function loadSession(id) {
    return shell.call('GET', '/attendance-sessions/' + encodeURIComponent(id)).then(function (res) {
      if (!res.ok) {
        q('[data-facts]').innerHTML = errorBox(res.error.message || 'Could not open this session.');
        q('[data-roll]').innerHTML = '';
        document.querySelectorAll('.sp-at-buttons .btn').forEach(function (b) { b.disabled = true; });
        return;
      }
      session = res.data;
      drawSession();
    });
  }

  function isClosed() { return session && session.status === 'CLOSED'; }

  function drawSession() {
    var s = session;
    q('[data-head-sub]').textContent = s.subject_code + ' · ' + s.section_code;
    q('[data-head-title]').textContent = 'Attendance · ' + dateText(s.session_date).replace(/^\w+, /, '');
    q('[data-facts]').innerHTML =
      fact('bi-journal', s.subject_code + ' · ' + s.subject_title) +
      fact('bi-calendar-event', dateText(s.session_date) + ', ' + timeText(s.start_time) + ' – ' + timeText(s.end_time)) +
      fact('bi-door-open', 'Room used: ' + (s.room_other ? s.room_other + ' (Others)' : (s.room_used_label || '—'))) +
      '<span class="sp-chip" data-status="' + (isClosed() ? 'CLOSED' : 'ONGOING') + '">' + (isClosed() ? 'Closed' : 'Open') + '</span>';
    drawCounts();
    q('[data-close]').hidden = isClosed();
    q('[data-reopen]').hidden = !isClosed();
    q('[data-change-room]').disabled = isClosed();
    q('[data-closed-note]').hidden = !isClosed();
    document.querySelectorAll('[data-qr-mode] [data-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === (s.qr_mode || 'OFF') ? 'true' : 'false');
      b.disabled = isClosed();
    });
    q('[data-scanner]').hidden = isClosed() || (s.qr_mode || 'OFF') === 'OFF';
    if (q('[data-scanner]').hidden && scanner) scanner.stop();
    drawRoll();
  }
  function fact(icon, text) { return '<span class="sp-at-fact"><i class="bi ' + icon + '" aria-hidden="true"></i> ' + esc(text) + '</span>'; }

  function drawCounts() {
    var c = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
    (session.records || []).forEach(function (r) { if (c[r.status] !== undefined) c[r.status]++; });
    q('[data-counts]').innerHTML = STATUSES.map(function (st) {
      return '<span class="sp-at-count" data-st="' + st[0] + '"><strong>' + c[st[0]] + '</strong> ' + st[1] + '</span>';
    }).join('') + '<span class="sp-at-count is-total"><strong>' + (session.records || []).length + '</strong> in class</span>';
  }

  function drawRoll() {
    var list = (session.records || []).slice().sort(function (a, b) { return listName(a).localeCompare(listName(b)); });
    var needle = q('#roll-search').value.trim().toLowerCase();
    var box = q('[data-roll]');
    if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No students in this class yet. Confirm their join requests under <strong>My classes</strong>.</p>'; return; }
    box.innerHTML = '<ul class="sp-roll">' + list.map(function (r) {
      var name = listName(r);
      var hide = needle && (name + ' ' + (r.student_number || '')).toLowerCase().indexOf(needle) < 0;
      return '<li class="sp-roll-row" data-student="' + esc(r.student_id) + '"' + (hide ? ' hidden' : '') + '>' +
        '<div class="sp-roll-who"><span class="sp-roll-name">' + esc(name) + '</span>' +
          '<span class="sp-roll-sub">' + esc(r.student_number || '') + (r.method === 'QR' ? ' · scanned' : '') + '</span></div>' +
        '<div class="sp-roll-marks" role="radiogroup" aria-label="' + esc('Attendance of ' + name) + '">' + STATUSES.map(function (st) {
          var on = r.status === st[0];
          return '<button type="button" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" class="sp-mark" data-mark="' + st[0] + '"' +
            (isClosed() ? ' disabled' : '') + ' title="' + st[1] + '"><span aria-hidden="true">' + st[2] + '</span><span class="visually-hidden">' + st[1] + '</span></button>';
        }).join('') + '</div>' +
      '</li>';
    }).join('') + '</ul>';
  }

  function mark(studentId, status, button) {
    var rec = (session.records || []).filter(function (r) { return String(r.student_id) === String(studentId); })[0];
    if (!rec || rec.status === status || isClosed()) return;
    var old = rec.status;
    rec.status = status; rec.method = 'MANUAL';     // show it at once; put it back if the server says no
    var row = button.closest('.sp-roll-row');
    row.querySelectorAll('[data-mark]').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-mark') === status ? 'true' : 'false'); });
    row.classList.add('is-saving');
    drawCounts();
    shell.call('POST', '/attendance-sessions/' + session.id + '/records', { records: [{ student_id: Number(studentId), status: status }] }).then(function (res) {
      row.classList.remove('is-saving');
      if (!res.ok) {
        rec.status = old;
        row.querySelectorAll('[data-mark]').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-mark') === old ? 'true' : 'false'); });
        drawCounts();
        shell.notice(res.error.message || 'Could not save.');
        return;
      }
      if (Array.isArray(res.data)) { session.records = res.data; drawCounts(); }
    });
  }

  // ---------- QR ----------
  function setQrMode(mode) {
    var old = session.qr_mode;
    shell.call('PUT', '/attendance-sessions/' + session.id + '/qr-mode', { mode: mode }).then(function (res) {
      if (!res.ok) { shell.notice(res.error.message || 'Could not change QR scanning.'); session.qr_mode = old; drawSession(); return; }
      session.qr_mode = res.data.qr_mode || mode;
      drawSession();
      shell.notice(mode === 'OFF' ? 'QR scanning is off.' : (mode === 'TEACHER' ? 'QR scanning is on (you only).' : 'QR scanning is on (you and the class mayor).'), 'success');
    });
  }

  function showScan(kind, html) {
    var box = q('[data-scan-result]');
    box.className = 'sp-scan-result is-' + kind;
    box.innerHTML = html;
    box.hidden = false;
  }

  function sendScan(text) {
    if (scanBusy || !session) return;
    scanBusy = true;
    shell.call('POST', '/attendance-sessions/' + session.id + '/scan', { qr: text }).then(function (res) {
      scanBusy = false;
      if (!res.ok) {
        showScan('bad', '<i class="bi bi-x-circle" aria-hidden="true"></i> ' + esc(res.error.message || 'Not accepted.'));
        return;
      }
      var st = res.data.status;
      showScan(st === 'LATE' ? 'late' : 'ok', '<i class="bi bi-check-circle" aria-hidden="true"></i> <strong>' + esc(res.data.scanned) + '</strong> · ' +
        esc(st === 'LATE' ? 'Late' : 'Present'));
      if (navigator.vibrate) navigator.vibrate(80);
      loadSession(session.id);    // refresh the list and counts
    });
  }

  function initScanner() {
    scanner = window.SPACE.qrScanner.create({
      video: q('[data-video]'),
      onText: sendScan,
      onState: function (state, message) {
        q('[data-scan-view]').hidden = state !== 'on';
        q('[data-cam-start]').hidden = state === 'on';
        q('[data-cam-stop]').hidden = state !== 'on';
        var help = q('[data-scan-help]');
        help.textContent = message || '';
        help.classList.toggle('text-danger', state === 'error');
      },
    });
    q('[data-cam-start]').addEventListener('click', function () { scanner.start(); });
    q('[data-cam-stop]').addEventListener('click', function () { scanner.stop(); });
    q('[data-photo]').addEventListener('change', function () {
      var file = this.files[0]; this.value = '';
      scanner.readFile(file).then(function (text) {
        if (text) sendScan(text);
        else showScan('bad', '<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> No QR found in the photo. Hold the phone closer and try again.');
      });
    });
  }

  // ---------- Room used / close / reopen / delete ----------
  function openModal(a) {
    modalAction = a;
    q('#at-modal-title').textContent = a.title;
    q('[data-modal-body]').innerHTML = a.html;
    var go = q('[data-modal-go]');
    go.textContent = a.go; go.className = 'btn ' + (a.goClass || 'btn-primary'); go.disabled = false;
    q('[data-modal-status]').textContent = '';
    modal.show();
    if (a.init) a.init();
  }

  function changeRoom() {
    var current = session.room_other ? OTHER : String(session.room_id || '');
    openModal({
      title: 'Room used', go: 'Save room',
      html: '<label class="form-label" for="md-room">Where was the class held?</label><select class="form-select" id="md-room"></select>' +
        '<input class="form-control mt-2" type="text" id="md-room-other" maxlength="100" placeholder="Example: Covered court" aria-label="Other place"' +
        (session.room_other ? ' value="' + esc(session.room_other) + '"' : ' hidden') + '>' +
        '<p class="small text-body-secondary mt-3 mb-0">A room that is not the scheduled one marks the class as Moved there for this date. Changing it back takes that back.</p>',
      init: function () {
        var fill = function () {
          roomOptions(q('#md-room'), current, suggestion && suggestion.suggested_room ? suggestion.suggested_room.id : '');
          if (current === OTHER) q('#md-room').value = OTHER;
          q('#md-room').addEventListener('change', function () { var o = this.value === OTHER; q('#md-room-other').hidden = !o; if (o) q('#md-room-other').focus(); });
        };
        if (rooms.length) { fill(); return; }
        shell.call('GET', '/attendance-sessions/room-suggestion?offering_id=' + session.offering_id + '&date=' + session.session_date).then(function (res) {
          if (res.ok) { suggestion = res.data; rooms = res.data.rooms || []; }
          fill();
        });
      },
      run: function () {
        var v = q('#md-room').value, other = q('#md-room-other').value.trim();
        if (!v) return Promise.resolve({ ok: false, error: { message: 'Choose the room used.' } });
        if (v === OTHER && !other) return Promise.resolve({ ok: false, error: { message: 'Type where the class was held.' } });
        return shell.call('PUT', '/attendance-sessions/' + session.id, v === OTHER ? { room_other: other } : { room_id: Number(v) });
      },
      after: function () { shell.notice('Room used saved.', 'success'); loadSession(session.id); },
    });
  }

  function closeSession(reopen) {
    openModal({
      title: reopen ? 'Reopen this session?' : 'Close this session?', go: reopen ? 'Reopen' : 'Close session', goClass: reopen ? 'btn-primary' : 'btn-dark',
      html: '<p class="mb-0">' + (reopen ? 'You can change the marks again. Close it again when you are done.' :
        'The marks are locked and QR scanning stops. You can reopen it later if you need to fix something.') + '</p>',
      run: function () { return shell.call('PUT', '/attendance-sessions/' + session.id, { status: reopen ? 'OPEN' : 'CLOSED' }); },
      after: function () { if (scanner) scanner.stop(); shell.notice(reopen ? 'Session reopened.' : 'Session closed.', 'success'); loadSession(session.id); },
    });
  }

  function deleteSession() {
    openModal({
      title: 'Delete this session?', go: 'Delete', goClass: 'btn-danger',
      html: '<p class="mb-0">All marks of this session are removed. If the room used made the class "Moved" for this date, that is taken back too.</p>',
      run: function () { return shell.call('DELETE', '/attendance-sessions/' + session.id); },
      after: function () { location.href = base() + '/faculty/attendance'; },
    });
  }

  function modalSubmit(ev) {
    ev.preventDefault();
    if (!modalAction) return;
    var go = q('[data-modal-go]'), a = modalAction;
    go.disabled = true;
    a.run().then(function (res) {
      go.disabled = false;
      if (!res.ok) {
        var f = res.error.fields || {}, msgs = Object.keys(f).map(function (k) { return [].concat(f[k]).join(' '); });
        q('[data-modal-status]').textContent = msgs.length ? msgs.join(' ') : (res.error.message || 'Could not save.');
        return;
      }
      modalAction = null;
      modal.hide();
      a.after(res);
    });
  }

  // ================================================================
  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    modal = bootstrap.Modal.getOrCreateInstance(q('#at-modal'));
    q('[data-modal-form]').addEventListener('submit', modalSubmit);

    var id = new URLSearchParams(location.search).get('session');
    if (!id) {
      q('[data-start-view]').hidden = false;
      q('[data-session-view]').hidden = true;
      q('#at-offering').addEventListener('change', suggest);
      q('#at-date').addEventListener('change', suggest);
      q('#at-room').addEventListener('change', roomChanged);
      q('[data-start-form]').addEventListener('submit', startSession);
      loadStart();
      return;
    }

    q('[data-start-view]').hidden = true;
    q('[data-session-view]').hidden = false;
    q('[data-back]').hidden = false;
    try {
      var note = sessionStorage.getItem('space-at-note');
      if (note !== null) { sessionStorage.removeItem('space-at-note'); shell.notice(('Attendance started. Everyone is Present; mark the others.' + note).trim(), 'success'); }
    } catch (e) { /* storage blocked */ }
    initScanner();
    q('[data-roll]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-mark]');
      if (b && !b.disabled) mark(b.closest('[data-student]').getAttribute('data-student'), b.getAttribute('data-mark'), b);
    });
    q('#roll-search').addEventListener('input', drawRoll);
    q('[data-qr-mode]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-mode]');
      if (b && session && b.getAttribute('aria-pressed') !== 'true') setQrMode(b.getAttribute('data-mode'));
    });
    q('[data-change-room]').addEventListener('click', changeRoom);
    q('[data-close]').addEventListener('click', function () { closeSession(false); });
    q('[data-reopen]').addEventListener('click', function () { closeSession(true); });
    q('[data-delete]').addEventListener('click', deleteSession);
    loadSession(id);
  });
})();
