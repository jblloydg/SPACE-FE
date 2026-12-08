/**
 * SPACE — Mayor: Request a room (owner: FE-1). Page: app/Views/pages/mayor/rooms.php
 * ------------------------------------------------------------------
 *   - GET  /api/v1/reservations/types        (we offer REVIEW and ORG; meta.time_grid = 15-minute steps)
 *   - GET  /api/v1/rooms, GET /api/v1/sections, GET /api/v1/me (my sections = sections where I am mayor)
 *   - POST /api/v1/reservations/check        dry run, sent by itself when room + date + times are set
 *   - POST /api/v1/reservations              then read data.status: PENDING = waits for the Program Head
 *   - GET  /api/v1/reservations?mine=1       my requests
 *   - POST /api/v1/reservations/{id}/cancel  {"reason"?}
 * The approval rule is never hard-coded: the page shows what the server answers (needs_approval / status).
 */
(function () {
  'use strict';

  var shell, esc;
  var MAYOR_TYPES = ['REVIEW', 'ORG'];       // what a mayor books (others are teachers' class types)
  var checkTimer = null, checkSeq = 0, lastOk = false;
  var STATUS = { PENDING: 'Waiting for approval', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled', COMPLETED: 'Done', OVERWRITTEN: 'Overwritten' };

  function q(sel) { return document.querySelector(sel); }
  function timeText(t) {
    t = String(t || '').slice(0, 5);
    var h = +t.slice(0, 2), m = t.slice(3);
    return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM'));
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dateText(iso) {
    var p = String(iso).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  // ---------- lists ----------
  function loadLists() {
    return Promise.all([
      shell.call('GET', '/reservations/types'),
      shell.call('GET', '/rooms?per_page=100'),
      shell.call('GET', '/sections?per_page=100'),
      shell.call('GET', '/me'),
    ]).then(function (r) {
      if (!r[0].ok) throw new Error(r[0].error.message || 'Could not load the request types.');
      if (!r[1].ok) throw new Error(r[1].error.message || 'Could not load rooms.');
      q('#rr-type').innerHTML = (r[0].data || []).filter(function (t) { return MAYOR_TYPES.indexOf(t.code) >= 0; })
        .map(function (t) { return '<option value="' + esc(t.code) + '">' + esc(t.label) + '</option>'; }).join('');

      q('#rr-room').innerHTML = '<option value="">Choose a room</option>' + (r[1].data || []).map(function (room) {
        return '<option value="' + esc(room.id) + '">' + esc(room.code + ' · ' + room.name + (room.capacity ? ' · ' + room.capacity + ' seats' : '')) + '</option>';
      }).join('');

      var grid = (r[0].meta && r[0].meta.time_grid) || { steps: [] };
      var steps = grid.steps || [];
      q('#rr-start').innerHTML = steps.slice(0, -1).map(function (s) { return '<option value="' + s + '">' + timeText(s) + '</option>'; }).join('');
      q('#rr-end').innerHTML = steps.slice(1).map(function (s) { return '<option value="' + s + '">' + timeText(s) + '</option>'; }).join('');
      q('#rr-start').value = '13:00'; q('#rr-end').value = '15:00';

      var meId = r[3].ok ? String(r[3].data.id) : '';
      var mine = (r[2].ok ? r[2].data : []).filter(function (s) { return String(s.mayor_id) === meId; });
      q('#rr-section').innerHTML = mine.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.code) + '</option>'; }).join('');
      q('[data-section-wrap]').hidden = mine.length < 2;      // one section: nothing to choose

      var date = q('#rr-date');
      date.min = todayIso();
      date.value = todayIso();

      // Opened from a room page: /mayor/rooms?room=ID&date=YYYY-MM-DD
      var sp = new URLSearchParams(location.search);
      if (sp.get('room') && q('#rr-room option[value="' + CSS.escape(sp.get('room')) + '"]')) q('#rr-room').value = sp.get('room');
      if (/^\d{4}-\d{2}-\d{2}$/.test(sp.get('date') || '') && sp.get('date') >= todayIso()) date.value = sp.get('date');
    });
  }

  function body() {
    var b = {
      type: q('#rr-type').value,
      room_id: +q('#rr-room').value || null,
      date: q('#rr-date').value,
      start_time: q('#rr-start').value,
      end_time: q('#rr-end').value,
      purpose: q('#rr-purpose').value.trim(),
    };
    if (q('#rr-section').value && b.type === 'REVIEW') b.section_id = +q('#rr-section').value;   // the section must be free too
    return b;
  }

  // ---------- dry run ----------
  function scheduleCheck() {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(check, 350);
  }

  function setSend(ok, hint) {
    lastOk = ok;
    q('[data-send]').disabled = !ok;
    q('[data-send-hint]').textContent = hint;
  }

  function check() {
    var b = body();
    var box = q('[data-check]');
    if (!b.room_id || !b.date || !b.start_time || !b.end_time) { box.innerHTML = ''; setSend(false, 'Pick a room, date and time first.'); return; }
    if (b.end_time <= b.start_time) { box.innerHTML = '<div class="alert alert-warning mb-0">The end time must be after the start time.</div>'; setSend(false, ''); return; }
    var seq = ++checkSeq;
    box.innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Checking the room…</p>';
    shell.call('POST', '/reservations/check', Object.assign({}, b, { purpose: b.purpose || 'Check' })).then(function (res) {
      if (seq !== checkSeq) return;           // an older answer: ignore
      if (!res.ok) {
        box.innerHTML = '<div class="alert alert-danger mb-0" role="alert">' + esc(errorText(res.error)) + '</div>';
        setSend(false, '');
        return;
      }
      var d = res.data;
      var html = '';
      if (d.ok_to_book) {
        html += '<div class="sp-check is-free"><i class="bi bi-check-circle-fill" aria-hidden="true"></i><div><strong>The room is free at this time.</strong>' +
          (d.needs_approval ? '<span>Your request will wait for the Program Head\'s approval.</span>' : '<span>It is booked as soon as you send it.</span>') + '</div></div>';
      } else {
        html += '<div class="sp-check is-taken"><i class="bi bi-x-circle-fill" aria-hidden="true"></i><div><strong>Not free at this time.</strong>' +
          (d.conflicts || []).map(function (c) {
            return '<span>' + esc(conflictText(c)) + (c.start_time ? ' · ' + esc(timeText(c.start_time) + ' – ' + timeText(c.end_time)) : '') + '</span>';
          }).join('') + '</div></div>';
      }
      if (!d.ok_to_book && (d.suggestions || []).length) {
        html += '<div class="sp-suggest"><p>Free instead:</p>' + d.suggestions.map(function (s) {
          return '<button type="button" class="btn btn-outline-secondary btn-sm" data-suggest=\'' + esc(JSON.stringify(s)) + '\'>' +
            esc(s.room_code + ' · ' + dateText(s.date) + ', ' + timeText(s.start_time) + ' – ' + timeText(s.end_time)) +
            (s.why ? ' <small>(' + esc(s.why) + ')</small>' : '') + '</button>';
        }).join('') + '</div>';
      }
      box.innerHTML = html;
      setSend(!!d.ok_to_book, d.ok_to_book ? (b.purpose ? '' : 'Write the purpose, then send.') : 'Choose a free time or room.');
    });
  }

  function conflictText(c) {
    var what = { ROOM: 'Room taken', SECTION: 'Your section has a class', TEACHER: 'Teacher busy', BLOCKED: 'Blocked date' }[c.check] || 'Conflict';
    return what + (c.label ? ': ' + c.label : '');
  }
  function errorText(err) {
    var f = err.fields || {};
    var keys = Object.keys(f);
    return keys.length ? keys.map(function (k) { return [].concat(f[k]).join(' '); }).join(' ') : (err.message || 'Something went wrong.');
  }

  // ---------- send ----------
  function send(ev) {
    ev.preventDefault();
    document.querySelectorAll('[data-room-form] [data-error]').forEach(function (e) { e.textContent = ''; });
    document.querySelectorAll('[data-room-form] .is-invalid').forEach(function (e) { e.classList.remove('is-invalid'); });
    var b = body();
    if (!b.purpose) {
      q('#rr-purpose').classList.add('is-invalid');
      q('[data-error="purpose"]').textContent = 'Write what the room is for.';
      q('#rr-purpose').focus();
      return;
    }
    if (!lastOk) return;
    var btn = q('[data-send]');
    btn.disabled = true;
    shell.call('POST', '/reservations', b).then(function (res) {
      btn.disabled = false;
      if (!res.ok) {
        var f = res.error.fields || {}, shown = false;
        Object.keys(f).forEach(function (k) {
          var box = q('[data-room-form] [data-error="' + k + '"]');
          if (box) { box.textContent = [].concat(f[k]).join(' '); var i = q('[data-room-form] [name="' + k + '"]'); if (i) i.classList.add('is-invalid'); shown = true; }
        });
        if (!shown) shell.notice(res.error.message || 'Could not send the request.');
        check();
        return;
      }
      shell.notice(res.data.status === 'PENDING' ? 'Request sent. It now waits for the Program Head.' : 'Room booked.', 'success');
      q('#rr-purpose').value = '';
      check();
      loadMine();
    });
  }

  // ---------- my requests ----------
  function loadMine() {
    var box = q('[data-mine]');
    shell.call('GET', '/reservations?mine=1&per_page=50').then(function (res) {
      if (!res.ok) { box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load your requests.') + '</div>'; return; }
      var list = res.data || [];
      if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No room requests yet.</p>'; return; }
      var today = todayIso();
      box.innerHTML = '<div class="sp-list">' + list.map(function (r) {
        var canCancel = (r.status === 'PENDING' || r.status === 'APPROVED') && r.date >= today;
        return '<article class="sp-list-item sp-request">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc((r.room ? r.room.code : 'Room') + ' · ' + dateText(r.date)) + '</span>' +
            '<span class="sp-list-sub">' + esc(timeText(r.start_time) + ' – ' + timeText(r.end_time) + ' · ' + (r.type_label || r.type)) + '</span>' +
            '<span class="sp-list-sub">' + esc(r.purpose || '') + '</span>' +
            (r.decision_note ? '<p class="sp-request-note">' + esc(r.decision_note) + '</p>' : '') +
          '</div>' +
          '<div class="sp-request-actions">' +
            '<span class="sp-chip" data-status="' + esc(r.status) + '">' + esc(STATUS[r.status] || r.status) + '</span>' +
            (canCancel ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-cancel="' + esc(r.id) + '">Cancel</button>' : '') +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    loadLists().then(check).catch(function (err) {
      q('[data-check]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(err.message) + '</div>';
    });
    loadMine();

    ['#rr-type', '#rr-section', '#rr-room', '#rr-date', '#rr-start', '#rr-end'].forEach(function (s) {
      q(s).addEventListener('change', scheduleCheck);
    });
    q('#rr-purpose').addEventListener('input', function () {
      this.classList.remove('is-invalid');
      if (lastOk) q('[data-send-hint]').textContent = this.value.trim() ? '' : 'Write the purpose, then send.';
    });
    q('[data-room-form]').addEventListener('submit', send);

    document.addEventListener('click', function (ev) {
      var s = ev.target.closest('[data-suggest]');
      if (s) {
        var d = JSON.parse(s.getAttribute('data-suggest'));
        q('#rr-room').value = String(d.room_id); q('#rr-date').value = d.date;
        q('#rr-start').value = d.start_time; q('#rr-end').value = d.end_time;
        check();
        return;
      }
      var c = ev.target.closest('[data-cancel]');
      if (c) {
        if (!window.confirm('Cancel this room request?')) return;
        c.disabled = true;
        shell.call('POST', '/reservations/' + encodeURIComponent(c.getAttribute('data-cancel')) + '/cancel', {}).then(function (res) {
          if (!res.ok) { c.disabled = false; shell.notice(res.error.message || 'Could not cancel.'); return; }
          shell.notice('Room request cancelled.', 'success');
          loadMine();
          check();
        });
      }
    });
  });
})();
