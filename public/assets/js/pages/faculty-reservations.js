/**
 * SPACE — Room reservations for teachers (owner: FE-2). Page: app/Views/pages/faculty/reservations.php
 * ------------------------------------------------------------------
 * Four tabs (kept in the address as ?tab=…): Book a room · My bookings · Queue · Overwrites.
 *
 * Book a room
 *   lists      GET /reservations/types (+ meta.time_grid.steps), GET /rooms, GET /offerings?mine=1, GET /sections
 *   dry run    POST /reservations/check  (after every change, 300 ms later)
 *   actions    all go through one confirm window; room actions take the room lock first:
 *              POST /slot-locks {"room_id","date","action":"RESERVE|QUEUE|OVERWRITE"} … DELETE /slot-locks when done
 *   lock line  GET /slot-locks/status?room_id=&date= every 2 s -> "[Name] is claiming this room…"
 *   Book       POST /reservations           Overwrite (class)  POST /meeting-slots/{id}/overwrite {"date","reason"}
 *   Queue      POST /queue                  Overwrite (booking) POST /reservations/{id}/overwrite {"reason"}
 *   Request an overwritten slot:  GET /reservations/{id} (overwrite_chain) -> POST /reservations {"on_overwrite_id"}
 * Lists
 *   GET /reservations?mine=1 (cancel: POST /reservations/{id}/cancel) · GET /queue (leave: DELETE /queue/{id})
 *   GET /overwrites (undo: POST /overwrites/{id}/undo; chain: GET /overwrites/{id})
 *   GET /approvals -> overwrite_requests (approve / reject: POST /reservations/{id}/approve|reject)
 */
(function () {
  'use strict';

  var shell, esc;
  var meId = null;
  var types = [], steps = [], myOfferings = [];
  var checkTimer = null, checkSeq = 0, lastCheck = null, lastBody = null;
  var lockTimer = null, lockKey = '';
  var confirmModal, chainModal, action = null;   // action = what the confirm window will do
  var heldLock = null;                            // {room_id, date} while the confirm window holds the room lock

  var STATUS = {
    PENDING: 'Waiting for approval', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled',
    COMPLETED: 'Done', OVERWRITTEN: 'Overwritten', WAITING: 'Waiting', PROMOTED: 'Got the slot',
    LEFT: 'Left', CLOSED: 'Closed', EXPIRED: 'Expired', ACTIVE: 'Active', UNDONE: 'Undone',
  };
  var CLASS_TYPES = ['MAKEUP', 'SPECIAL'];

  function q(sel) { return document.querySelector(sel); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function timeText(t) {
    var p = String(t || '').split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    if (isNaN(h)) return '';
    var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }
  function range(a, b) { return timeText(a) + ' – ' + timeText(b); }
  function dateText(iso, long) {
    var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
  }
  /** Ends a sentence with one period, even when it ends with a name like "Two Faculty Jr." */
  function dot(text) { text = String(text || ''); return /[.!?]$/.test(text) ? text : text + '.'; }
  function chip(status) { return '<span class="sp-chip" data-status="' + esc(status) + '">' + esc(STATUS[status] || status) + '</span>'; }
  function errorBox(msg) { return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>'; }
  function fieldText(err) {
    var f = (err && err.fields) || {};
    var keys = Object.keys(f).filter(function (k) { return k !== 'lock'; });
    return keys.length ? keys.map(function (k) { return [].concat(f[k]).join(' '); }).join(' ') : ((err && err.message) || 'Something went wrong.');
  }

  // ================================================================
  // Book a room
  // ================================================================
  function loadLists() {
    return Promise.all([
      shell.call('GET', '/reservations/types'),
      shell.call('GET', '/rooms?per_page=100'),
      shell.call('GET', '/offerings?mine=1&per_page=100'),
      shell.call('GET', '/sections?per_page=100'),
      shell.call('GET', '/me'),
    ]).then(function (r) {
      if (!r[0].ok || !r[1].ok) { q('[data-check]').innerHTML = errorBox((r[0].error || r[1].error).message || 'Could not load the form.'); return; }
      meId = r[4].ok ? r[4].data.id : null;
      types = r[0].data || [];
      steps = (r[0].meta && r[0].meta.time_grid && r[0].meta.time_grid.steps) || [];
      q('#bk-type').innerHTML = types.map(function (t) { return '<option value="' + esc(t.code) + '">' + esc(t.label) + '</option>'; }).join('');
      q('#bk-room').innerHTML = '<option value="">Choose a room</option>' + (r[1].data || []).map(function (room) {
        return '<option value="' + esc(room.id) + '">' + esc(room.code + (room.name && room.name !== room.code ? ' · ' + room.name : '') +
          (room.capacity ? ' · ' + room.capacity + ' seats' : '')) + '</option>';
      }).join('');
      myOfferings = r[2].ok ? r[2].data || [] : [];
      q('#bk-offering').innerHTML = myOfferings.length
        ? myOfferings.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.subject_code + ' · ' + o.section_code + ' · ' + o.subject_title) + '</option>'; }).join('')
        : '<option value="">You have no claimed subjects</option>';
      var sections = (r[3].ok ? r[3].data || [] : []).slice().sort(function (a, b) { return a.code < b.code ? -1 : 1; });
      q('#bk-section').innerHTML = '<option value="">Choose a section</option>' + sections.map(function (s) {
        return '<option value="' + esc(s.id) + '">' + esc(s.code) + '</option>';
      }).join('');
      q('#bk-start').innerHTML = steps.slice(0, -1).map(function (s) { return '<option value="' + s + '">' + timeText(s) + '</option>'; }).join('');
      q('#bk-end').innerHTML = steps.slice(1).map(function (s) { return '<option value="' + s + '">' + timeText(s) + '</option>'; }).join('');
      q('#bk-start').value = steps.indexOf('08:00') >= 0 ? '08:00' : steps[0];
      q('#bk-end').value = steps.indexOf('09:00') >= 0 ? '09:00' : steps[1];
      var date = q('#bk-date');
      date.min = todayIso();
      date.value = todayIso();
      // A link like ?room=3&date=2026-12-16 (from the room page) fills the form.
      var p = new URLSearchParams(location.search);
      if (p.get('room')) q('#bk-room').value = p.get('room');
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.get('date') || '')) date.value = p.get('date');
      typeChanged();
    });
  }

  /** Show "Which class?" for make-up/special classes and "Section" for review sessions. */
  function typeChanged() {
    var code = q('#bk-type').value;
    var t = types.filter(function (x) { return x.code === code; })[0] || {};
    q('[data-offering-wrap]').hidden = CLASS_TYPES.indexOf(code) < 0;
    q('[data-section-wrap]').hidden = code !== 'REVIEW';
    q('[data-type-note]').textContent = t.needs_approval ? 'This type waits for the Program Head\'s approval.' : 'Booked right away when the room is free.';
  }

  function body() {
    var b = {
      type: q('#bk-type').value,
      room_id: Number(q('#bk-room').value) || null,
      date: q('#bk-date').value,
      start_time: q('#bk-start').value,
      end_time: q('#bk-end').value,
      purpose: q('#bk-purpose').value.trim(),
    };
    if (CLASS_TYPES.indexOf(b.type) >= 0) b.offering_id = Number(q('#bk-offering').value) || null;
    if (b.type === 'REVIEW') b.section_id = Number(q('#bk-section').value) || null;
    return b;
  }

  function clearErrors() {
    document.querySelectorAll('[data-book-form] [data-error]').forEach(function (e) { e.textContent = ''; });
    document.querySelectorAll('[data-book-form] .is-invalid').forEach(function (e) { e.classList.remove('is-invalid'); });
  }
  function showFieldErrors(fields) {
    var shown = false;
    Object.keys(fields || {}).forEach(function (k) {
      var box = q('[data-book-form] [data-error="' + k + '"]');
      var input = q('[data-book-form] [name="' + k + '"]');
      if (box && input) { box.textContent = [].concat(fields[k]).join(' '); input.classList.add('is-invalid'); shown = true; }
    });
    return shown;
  }

  function scheduleCheck() { clearTimeout(checkTimer); checkTimer = setTimeout(check, 300); }

  function check() {
    var b = body();
    var box = q('[data-check]');
    clearErrors();
    watchLock(b.room_id && b.date ? b : null);
    if (!b.room_id || !b.date || !b.start_time || !b.end_time) {
      lastCheck = null;
      box.innerHTML = '<p class="sp-empty-line">Pick a room, date and time. SPACE checks it right away.</p>';
      return;
    }
    if (b.end_time <= b.start_time) {
      lastCheck = null;
      box.innerHTML = '<div class="alert alert-warning mb-0">The end time must be after the start time.</div>';
      return;
    }
    if (CLASS_TYPES.indexOf(b.type) >= 0 && !b.offering_id) {
      lastCheck = null;
      box.innerHTML = '<div class="alert alert-warning mb-0">A make-up or special class needs one of your claimed subjects. Claim a subject first.</div>';
      return;
    }
    if (b.type === 'REVIEW' && !b.section_id) {
      lastCheck = null;
      box.innerHTML = '<p class="sp-empty-line">Choose the section for this review session.</p>';
      return;
    }
    var seq = ++checkSeq;
    box.innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Checking the room…</p>';
    shell.call('POST', '/reservations/check', Object.assign({}, b, { purpose: b.purpose || 'Check' })).then(function (res) {
      if (seq !== checkSeq) return;     // an older answer: ignore
      if (!res.ok) {
        lastCheck = null;
        if (!showFieldErrors(res.error.fields)) box.innerHTML = errorBox(fieldText(res.error));
        else box.innerHTML = '<p class="sp-empty-line">Fix the fields marked in red.</p>';
        return;
      }
      lastCheck = res.data; lastBody = b;
      drawCheck(res.data, b);
    });
  }

  function conflictLine(c) {
    var what = { ROOM: 'Room taken', SECTION: 'The section has a class', TEACHER: 'You have a class', BLOCKED: 'Blocked date' }[c.check] || 'Conflict';
    var who = c.holder ? (c.holder_label ? c.holder_label + ' · ' : '') + c.holder.name : '';
    return '<li class="sp-res-conflict">' +
      '<span><strong>' + esc(what) + '</strong>' + (c.label ? ': ' + esc(c.label) : '') + (c.start_time ? ' · ' + esc(range(c.start_time, c.end_time)) : '') + '</span>' +
      (who ? '<span class="sp-res-who">' + esc(who) + '</span>' : '') +
      '</li>';
  }

  function drawCheck(d, b) {
    var html = '';
    var room = q('#bk-room').selectedOptions[0];
    var where = (room ? room.textContent.split(' · ')[0] : 'Room') + ' · ' + dateText(b.date) + ', ' + range(b.start_time, b.end_time);
    if (d.ok_to_book) {
      html += '<div class="sp-check is-free"><i class="bi bi-check-circle-fill" aria-hidden="true"></i><div><strong>Free: ' + esc(where) + '</strong>' +
        '<span>' + (d.needs_approval ? 'Your booking will wait for the Program Head\'s approval.' : 'It is yours as soon as you book it.') + '</span></div></div>' +
        '<button type="button" class="btn btn-primary w-100" data-act="book"><i class="bi bi-calendar-plus" aria-hidden="true"></i> Book this room</button>';
    } else {
      var conflicts = d.conflicts || [];
      html += '<div class="sp-check is-taken"><i class="bi bi-x-circle-fill" aria-hidden="true"></i><div><strong>Not free: ' + esc(where) + '</strong></div></div>' +
        '<ul class="sp-res-conflicts">' + conflicts.map(conflictLine).join('') + '</ul>';
      var buttons = '';
      var roomConflicts = conflicts.filter(function (c) { return c.check === 'ROOM'; });
      var onlyRoom = roomConflicts.length === conflicts.length;   // overwrite/queue only help when the room is the only problem
      roomConflicts.forEach(function (c, i) {
        if (!onlyRoom) return;
        if (d.can_overwrite && c.overwritable) {
          buttons += '<button type="button" class="btn btn-dark" data-act="overwrite" data-conflict="' + i + '"><i class="bi bi-arrow-left-right" aria-hidden="true"></i> Overwrite ' +
            esc(c.label || 'this') + '</button>';
        } else if (c.kind === 'RESERVATION' && !c.overwritable && c.holder_label === 'Scheduled') {
          buttons += '<button type="button" class="btn btn-outline-secondary" data-act="request" data-conflict="' + i + '"><i class="bi bi-send" aria-hidden="true"></i> Request this slot</button>';
        }
      });
      if (d.can_queue && onlyRoom) {
        buttons += '<button type="button" class="btn btn-outline-secondary" data-act="queue"><i class="bi bi-hourglass-split" aria-hidden="true"></i> Join the queue</button>';
      }
      if (buttons) html += '<div class="sp-res-actions">' + buttons + '</div>';
      if (roomConflicts.some(function (c) { return !c.overwritable && c.holder_label === 'Scheduled'; })) {
        html += '<p class="sp-res-note">This slot was already taken by an overwrite, so it cannot be overwritten again. Ask the person who holds it with <strong>Request this slot</strong>.</p>';
      }
      if ((d.suggestions || []).length) {
        html += '<div class="sp-suggest"><p>Free instead:</p>' + d.suggestions.map(function (s) {
          return '<button type="button" class="btn btn-outline-secondary btn-sm" data-suggest=\'' + esc(JSON.stringify(s)) + '\'>' +
            esc(s.room_code + ' · ' + dateText(s.date) + ', ' + range(s.start_time, s.end_time)) + (s.why ? ' <small>(' + esc(s.why) + ')</small>' : '') + '</button>';
        }).join('') + '</div>';
      }
    }
    q('[data-check]').innerHTML = html;
  }

  /** A suggestion fills the form with that room/time and checks again. */
  function useSuggestion(s) {
    q('#bk-room').value = String(s.room_id);
    q('#bk-date').value = s.date;
    q('#bk-start').value = s.start_time;
    q('#bk-end').value = s.end_time;
    check();
  }

  // ---------- Lock line: "[Name] is claiming this room…" ----------
  function watchLock(b) {
    var key = b ? b.room_id + '|' + b.date : '';
    if (key === lockKey) return;
    lockKey = key;
    clearTimeout(lockTimer);
    q('[data-lock]').innerHTML = '';
    if (key) pollLock();
  }
  function pollLock() {
    var parts = lockKey.split('|');
    if (!lockKey) return;
    if (document.hidden || !q('[data-panel="book"]') || q('[data-panel="book"]').hidden) { lockTimer = setTimeout(pollLock, 2000); return; }
    var key = lockKey;
    shell.call('GET', '/slot-locks/status?room_id=' + encodeURIComponent(parts[0]) + '&date=' + encodeURIComponent(parts[1])).then(function (res) {
      if (key !== lockKey) return;
      var box = q('[data-lock]');
      if (res.ok && res.data.locked && !res.data.mine) {
        box.innerHTML = '<p class="sp-claim-lock" role="status"><span class="spinner-grow spinner-grow-sm" aria-hidden="true"></span> ' +
          esc(res.data.message || ((res.data.holder && res.data.holder.name) || 'Someone') + ' is claiming this room…') + '</p>';
      } else {
        box.innerHTML = '';
      }
      lockTimer = setTimeout(pollLock, 2000);
    });
  }

  // ================================================================
  // The confirm window (one window for every action)
  // ================================================================
  function summaryRows(rows) {
    return '<dl class="sp-detail">' + rows.filter(function (r) { return r[1]; }).map(function (r) {
      return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
    }).join('') + '</dl>';
  }
  function textArea(name, label, required, placeholder) {
    return '<div class="mt-3"><label class="form-label" for="cf-' + name + '">' + esc(label) + (required ? '' : ' <span class="text-body-secondary">(optional)</span>') + '</label>' +
      '<textarea class="form-control" id="cf-' + name + '" name="' + name + '" rows="2" maxlength="255"' + (required ? ' required' : '') +
      ' placeholder="' + esc(placeholder || '') + '"></textarea><div class="invalid-feedback" data-cf-error="' + name + '"></div></div>';
  }

  /** a = {title, go, goClass, html, lock?: {room_id,date,action}, run: function(form) -> Promise(res), after: function(res)} */
  function openConfirm(a) {
    action = a;
    q('#res-confirm-title').textContent = a.title;
    q('[data-confirm-body]').innerHTML = a.html;
    var go = q('[data-confirm-go]');
    go.textContent = a.go;
    go.className = 'btn ' + (a.goClass || 'btn-primary');
    go.disabled = false;
    setConfirmStatus('', '');
    if (!a.lock) { confirmModal.show(); return; }
    // Room actions: take the room lock first, so others see "[Name] is claiming this room…".
    shell.call('POST', '/slot-locks', a.lock).then(function (res) {
      if (!res.ok) {
        q('[data-lock]').innerHTML = '<p class="sp-claim-lock" role="alert"><i class="bi bi-lock" aria-hidden="true"></i> ' + esc(res.error.message || 'Someone else is booking this room right now.') + '</p>';
        action = null;
        return;
      }
      heldLock = { room_id: a.lock.room_id, date: a.lock.date };
      confirmModal.show();
    });
  }
  function setConfirmStatus(text, kind) {
    var el = q('[data-confirm-status]');
    el.textContent = text; el.className = 'me-auto small' + (kind ? ' text-' + kind : '');
  }
  function releaseLock() {
    if (!heldLock) return;
    var l = heldLock; heldLock = null;
    shell.call('DELETE', '/slot-locks?room_id=' + encodeURIComponent(l.room_id) + '&date=' + encodeURIComponent(l.date));
  }

  function confirmSubmit(ev) {
    ev.preventDefault();
    if (!action) return;
    var form = q('[data-confirm-form]');
    form.querySelectorAll('[data-cf-error]').forEach(function (e) { e.textContent = ''; });
    form.querySelectorAll('.is-invalid').forEach(function (e) { e.classList.remove('is-invalid'); });
    var reason = form.querySelector('[name="reason"][required]');
    if (reason && !reason.value.trim()) {
      reason.classList.add('is-invalid');
      form.querySelector('[data-cf-error="reason"]').textContent = 'Write the reason. The other person sees it.';
      reason.focus();
      return;
    }
    var go = q('[data-confirm-go]');
    go.disabled = true;
    setConfirmStatus('Saving…', 'body-secondary');
    var a = action;
    a.run(form).then(function (res) {
      go.disabled = false;
      if (!res.ok) {
        var f = res.error.fields || {};
        Object.keys(f).forEach(function (k) {
          var box = form.querySelector('[data-cf-error="' + k + '"]'), input = form.querySelector('[name="' + k + '"]');
          if (box && input) { box.textContent = [].concat(f[k]).join(' '); input.classList.add('is-invalid'); }
        });
        setConfirmStatus(fieldText(res.error), 'danger');
        return;
      }
      action = null;
      confirmModal.hide();
      if (a.after) a.after(res);
    });
  }

  // ---------- Room actions from the check panel ----------
  function where(b) {
    var room = q('#bk-room').selectedOptions[0];
    return (room ? room.textContent.split(' · ')[0] : 'Room') + ' · ' + dateText(b.date, true) + ', ' + range(b.start_time, b.end_time);
  }
  function needPurpose() {
    var b = body();
    if (b.purpose) return false;
    var input = q('#bk-purpose');
    input.classList.add('is-invalid');
    q('[data-error="purpose"]').textContent = 'Write what the room is for first.';
    input.focus();
    return true;
  }
  function typeLabel(code) { var t = types.filter(function (x) { return x.code === code; })[0]; return t ? t.label : code; }
  function afterRoomAction(message, kind) {
    return function (res) {
      shell.notice(typeof message === 'function' ? message(res) : message, kind || 'success');
      check();
      refreshLists();
    };
  }

  function actBook() {
    if (needPurpose()) return;
    var b = body();
    openConfirm({
      title: 'Book this room?', go: 'Book',
      html: summaryRows([['Room', where(b)], ['What for', typeLabel(b.type)], ['Purpose', b.purpose]]) +
        (lastCheck && lastCheck.needs_approval ? '<p class="small text-body-secondary mt-3 mb-0">This booking waits for the Program Head\'s approval.</p>' : ''),
      lock: { room_id: b.room_id, date: b.date, action: 'RESERVE' },
      run: function () { return shell.call('POST', '/reservations', b); },
      after: afterRoomAction(function (res) {
        return res.data.status === 'PENDING' ? 'Booked. It now waits for the Program Head\'s approval.' : 'Room booked: ' + where(b) + '.';
      }),
    });
  }

  function actQueue() {
    if (needPurpose()) return;
    var b = body();
    openConfirm({
      title: 'Join the queue?', go: 'Join the queue',
      html: summaryRows([['Slot', where(b)], ['Purpose', b.purpose]]) +
        '<p class="small text-body-secondary mt-3 mb-0">If the slot frees up (cancelled, released, moved or undone), the first person in the queue gets it right away and is told.</p>',
      lock: { room_id: b.room_id, date: b.date, action: 'QUEUE' },
      run: function () { return shell.call('POST', '/queue', b); },
      after: afterRoomAction(function (res) { return 'You are number ' + (res.data.position || 1) + ' in the queue.'; }),
    });
  }

  function actOverwrite(c) {
    var b = body();
    var who = c.holder ? c.holder.name : 'the holder';
    openConfirm({
      title: 'Overwrite this slot?', go: 'Overwrite', goClass: 'btn-dark',
      html: summaryRows([
        ['Slot', (q('#bk-room').selectedOptions[0].textContent.split(' · ')[0]) + ' · ' + dateText(b.date, true) + ', ' + range(c.start_time, c.end_time)],
        ['Held by', 'Reserved · ' + who + (c.label ? ' (' + c.label + ')' : '')],
        ['You become', 'Scheduled · you'],
      ]) +
        '<p class="small text-body-secondary mt-3 mb-0">' + esc(who) + ' stays visible as "Reserved" and is told. Only you or they can undo it. ' +
        'You take the whole slot (' + esc(range(c.start_time, c.end_time)) + ').</p>' +
        textArea('reason', 'Reason', true, 'Example: The room was not used and I need it for a make-up class'),
      lock: { room_id: b.room_id, date: b.date, action: 'OVERWRITE' },
      run: function (form) {
        var data = { reason: form.reason.value.trim(), type: b.type, purpose: b.purpose || form.reason.value.trim() };
        if (c.kind === 'CLASS') return shell.call('POST', '/meeting-slots/' + c.id + '/overwrite', Object.assign({ date: b.date }, data));
        return shell.call('POST', '/reservations/' + c.id + '/overwrite', data);
      },
      after: afterRoomAction(function (res) {
        return dot('Done: ' + (res.data.label || 'Overwritten · Scheduled · you')) + ' ' + who + ' was told.';
      }),
    });
  }

  function actRequest(c) {
    if (needPurpose()) return;
    var b = body();
    // The overwrite to request is the last active step of the slot's chain (GET /reservations/{id}).
    shell.call('GET', '/reservations/' + c.id).then(function (res) {
      var chain = res.ok && res.data.overwrite_chain;
      var stepsList = chain ? chain.steps || [] : [];
      var active = stepsList.filter(function (s) { return s.status === 'ACTIVE'; });
      var last = active[active.length - 1] || stepsList[stepsList.length - 1];
      if (!res.ok || !last || (res.data.can && res.data.can.request === false)) {
        shell.notice((res.error && res.error.message) || 'This slot cannot be requested right now.');
        return;
      }
      var holder = last.scheduled ? last.scheduled.name : (c.holder ? c.holder.name : 'the holder');
      openConfirm({
        title: 'Request this slot?', go: 'Send request',
        html: summaryRows([['Slot', where(Object.assign({}, b, { start_time: c.start_time, end_time: c.end_time }))], ['Held by', 'Scheduled · ' + holder], ['Purpose', b.purpose]]) +
          '<p class="small text-body-secondary mt-3 mb-0">' + esc(holder) + ' took this slot by overwrite, so it cannot be overwritten again. ' +
          esc(holder) + ' decides on your request.</p>',
        lock: { room_id: b.room_id, date: b.date, action: 'RESERVE' },
        run: function () { return shell.call('POST', '/reservations', { on_overwrite_id: last.id, purpose: b.purpose, type: b.type }); },
        after: afterRoomAction(dot('Request sent to ' + holder)),
      });
    });
  }

  // ================================================================
  // Lists
  // ================================================================
  var mineList = [], queueList = [], overwriteList = [];

  function refreshLists() { loadMine(); loadQueue(); loadOverwrites(); }

  function loadMine() {
    return shell.call('GET', '/reservations?mine=1&per_page=100').then(function (res) {
      var box = q('[data-mine]');
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your bookings.'); return; }
      mineList = res.data || [];
      drawMine();
    });
  }
  function isCurrent(r) { return r.date >= todayIso() && (r.status === 'PENDING' || r.status === 'APPROVED'); }
  function drawMine() {
    var showAll = q('[data-show-past]').checked;
    var list = mineList.filter(function (r) { return showAll || isCurrent(r); })
      .sort(function (a, b) { return a.date === b.date ? (a.start_time < b.start_time ? -1 : 1) : (a.date < b.date ? -1 : 1); });
    if (showAll) list.reverse();
    q('[data-count="mine"]').textContent = mineList.filter(isCurrent).length || '';
    var box = q('[data-mine]');
    if (!list.length) {
      box.innerHTML = '<p class="sp-empty-line">' + (showAll ? 'No bookings yet.' : 'No upcoming bookings. Tick "Show past and cancelled" to see older ones.') + '</p>';
      return;
    }
    box.innerHTML = '<div class="sp-list">' + list.map(function (r) {
      var canCancel = isCurrent(r);
      var hasChain = r.source === 'OVERWRITE' || r.status === 'OVERWRITTEN' || r.on_overwrite_id;
      return '<article class="sp-list-item sp-request">' +
        '<div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc((r.room ? r.room.code : 'Room') + ' · ' + dateText(r.date)) + ', ' + esc(range(r.start_time, r.end_time)) + '</span>' +
          '<span class="sp-list-sub">' + esc((r.type_label || r.type) + (r.subject_code ? ' · ' + r.subject_code : '') + (r.section_code ? ' · ' + r.section_code : '')) + '</span>' +
          '<span class="sp-list-sub">' + esc(r.purpose || '') + '</span>' +
          (r.holder_label ? '<span class="sp-res-who">' + esc(r.holder_label) + '</span>' : '') +
          (r.decision_note ? '<p class="sp-request-note">' + esc(r.decision_note) + '</p>' : '') +
          (r.cancel_reason ? '<p class="sp-request-note">' + esc(r.cancel_reason) + '</p>' : '') +
        '</div>' +
        '<div class="sp-request-actions">' + chip(r.status) +
          (hasChain ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-chain-res="' + esc(r.id) + '">History</button>' : '') +
          (canCancel ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-cancel="' + esc(r.id) + '">Cancel</button>' : '') +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
  }

  function actCancel(id) {
    var r = mineList.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!r) return;
    openConfirm({
      title: 'Cancel this booking?', go: 'Cancel booking', goClass: 'btn-danger',
      html: summaryRows([['Room', (r.room ? r.room.code : '') + ' · ' + dateText(r.date, true) + ', ' + range(r.start_time, r.end_time)], ['Purpose', r.purpose]]) +
        '<p class="small text-body-secondary mt-3 mb-0">The room becomes free. If someone is waiting in the queue, they get it right away.</p>' +
        textArea('reason', 'Reason', false, ''),
      run: function (form) { return shell.call('POST', '/reservations/' + r.id + '/cancel', { reason: form.reason.value.trim() || undefined }); },
      after: function () { shell.notice('Booking cancelled.', 'success'); refreshLists(); check(); },
    });
  }

  function loadQueue() {
    return shell.call('GET', '/queue').then(function (res) {
      var box = q('[data-queue]');
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your queue.'); return; }
      queueList = res.data || [];
      var waiting = queueList.filter(function (e) { return e.status === 'WAITING'; });
      q('[data-count="queue"]').textContent = waiting.length || '';
      if (!queueList.length) { box.innerHTML = '<p class="sp-empty-line">You are not waiting for any slot. When a room is taken, choose <strong>Join the queue</strong> while booking.</p>'; return; }
      box.innerHTML = '<div class="sp-list">' + queueList.map(function (e) {
        return '<article class="sp-list-item sp-request">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc((e.room ? e.room.code : 'Room') + ' · ' + dateText(e.date)) + ', ' + esc(range(e.start_time, e.end_time)) + '</span>' +
            '<span class="sp-list-sub">' + esc(e.is_class_owner ? 'Your own class (you wait as the schedule owner)' : (e.purpose || '')) + '</span>' +
            (e.status === 'WAITING' ? '<span class="sp-res-who">Number ' + esc(e.position) + ' in line</span>' : '') +
          '</div>' +
          '<div class="sp-request-actions">' + chip(e.status) +
            (e.status === 'WAITING' ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-leave="' + esc(e.id) + '">Leave</button>' : '') +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    });
  }

  function actLeave(id) {
    var e = queueList.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!e) return;
    openConfirm({
      title: 'Leave the queue?', go: 'Leave', goClass: 'btn-danger',
      html: summaryRows([['Slot', (e.room ? e.room.code : '') + ' · ' + dateText(e.date, true) + ', ' + range(e.start_time, e.end_time)]]) +
        (e.is_class_owner ? '<p class="small text-body-secondary mt-3 mb-0">This is your own class. If you leave, the class does not come back to this room by itself.</p>' : ''),
      run: function () { return shell.call('DELETE', '/queue/' + e.id); },
      after: function () { shell.notice('You left the queue.', 'success'); loadQueue(); },
    });
  }

  function loadOverwrites() {
    return Promise.all([shell.call('GET', '/overwrites?per_page=100'), shell.call('GET', '/approvals')]).then(function (r) {
      var box = q('[data-overwrites]');
      if (!r[0].ok) { box.innerHTML = errorBox(r[0].error.message || 'Could not load the overwrites.'); return; }
      overwriteList = r[0].data || [];
      var requests = r[1].ok ? (r[1].data.overwrite_requests || []) : [];
      q('[data-count="overwrites"]').textContent = (overwriteList.filter(function (o) { return o.status === 'ACTIVE'; }).length + requests.length) || '';
      drawRequests(requests);
      if (!overwriteList.length) { box.innerHTML = '<p class="sp-empty-line">No overwrites involve you.</p>'; return; }
      box.innerHTML = '<div class="sp-list">' + overwriteList.map(function (o) {
        var mineScheduled = o.scheduled && String(o.scheduled.id) === String(meId);
        return '<article class="sp-list-item sp-request">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc((o.room ? o.room.code : 'Room') + ' · ' + dateText(o.date)) + ', ' + esc(range(o.start_time, o.end_time)) + '</span>' +
            '<span class="sp-res-chain-line">' +
              '<span>Reserved · ' + esc(o.reserved ? o.reserved.name : '—') + '</span><i class="bi bi-arrow-right" aria-hidden="true"></i>' +
              '<span>Scheduled · ' + esc(o.scheduled ? o.scheduled.name : '—') + '</span></span>' +
            '<span class="sp-list-sub">' + esc((mineScheduled ? 'You took it' : 'Taken from you') + (o.source === 'ATTENDANCE' ? ' (from attendance "room used")' : '') + (o.reason ? ' · ' + o.reason : '')) + '</span>' +
            (o.status === 'UNDONE' ? '<span class="sp-list-sub">Undone by ' + esc(o.undone_by ? o.undone_by.name : '—') + (o.undo_note ? ' · ' + esc(o.undo_note) : '') + '</span>' : '') +
          '</div>' +
          '<div class="sp-request-actions">' + chip(o.status) +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-chain-ow="' + esc(o.id) + '">History</button>' +
            (o.status === 'ACTIVE' ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-undo="' + esc(o.id) + '">Undo</button>' : '') +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    });
  }

  function drawRequests(list) {
    var card = q('[data-requests-card]');
    card.hidden = !list.length;
    q('[data-requests]').innerHTML = '<div class="sp-list">' + list.map(function (r) {
      return '<article class="sp-list-item sp-request">' +
        '<div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc((r.room ? r.room.code : 'Room') + ' · ' + dateText(r.date)) + ', ' + esc(range(r.start_time, r.end_time)) + '</span>' +
          '<span class="sp-list-sub">' + esc((r.holder ? r.holder.name : 'Someone') + ' · ' + (r.type_label || r.type)) + '</span>' +
          '<span class="sp-list-sub">' + esc(r.purpose || '') + '</span>' +
        '</div>' +
        '<div class="sp-request-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-decide="approve" data-id="' + esc(r.id) + '">Give it</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-decide="reject" data-id="' + esc(r.id) + '">Keep it</button>' +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
    requestsById = {};
    list.forEach(function (r) { requestsById[r.id] = r; });
  }
  var requestsById = {};

  function actDecide(kind, id) {
    var r = requestsById[id];
    if (!r) return;
    var give = kind === 'approve';
    openConfirm({
      title: give ? 'Give this slot?' : 'Keep this slot?', go: give ? 'Give it' : 'Keep it', goClass: give ? 'btn-primary' : 'btn-dark',
      html: summaryRows([['Slot', (r.room ? r.room.code : '') + ' · ' + dateText(r.date, true) + ', ' + range(r.start_time, r.end_time)],
        ['Asked by', r.holder ? r.holder.name : ''], ['Purpose', r.purpose]]) +
        '<p class="small text-body-secondary mt-3 mb-0">' + (give ? 'The slot goes to them and your booking for it ends.' : 'You keep the slot. They are told.') + '</p>' +
        textArea('note', 'Note to them', false, ''),
      run: function (form) { return shell.call('POST', '/reservations/' + r.id + '/' + kind, { note: form.note.value.trim() || undefined }); },
      after: function () { shell.notice(give ? 'Slot given.' : 'You kept the slot.', 'success'); refreshLists(); },
    });
  }

  function actUndo(id) {
    var o = overwriteList.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) return;
    openConfirm({
      title: 'Undo this overwrite?', go: 'Undo', goClass: 'btn-dark',
      html: summaryRows([['Slot', (o.room ? o.room.code : '') + ' · ' + dateText(o.date, true) + ', ' + range(o.start_time, o.end_time)],
        ['Goes back to', 'Reserved · ' + (o.reserved ? o.reserved.name : '—')]]) +
        '<p class="small text-body-secondary mt-3 mb-0">The slot goes back to the person who held it before.</p>' +
        textArea('note', 'Note', false, ''),
      run: function (form) { return shell.call('POST', '/overwrites/' + o.id + '/undo', { note: form.note.value.trim() || undefined }); },
      after: function () { shell.notice(dot('Overwrite undone. The slot is back with ' + (o.reserved ? o.reserved.name : 'its holder')), 'success'); refreshLists(); },
    });
  }

  // ---------- History window: original → A → B … ----------
  function showChain(chain, title) {
    var body = q('[data-chain-body]');
    if (!chain || !chain.original) { body.innerHTML = '<p class="sp-empty-line">No overwrite history for this slot.</p>'; chainModal.show(); return; }
    var items = ['<li class="sp-chain-item is-original"><span class="sp-chain-dot" aria-hidden="true"></span><div><strong>' +
      esc((chain.original.label || 'Reserved') + ' · ' + (chain.original.user ? chain.original.user.name : '—')) + '</strong><span>First holder</span></div></li>'];
    (chain.steps || []).forEach(function (s) {
      items.push('<li class="sp-chain-item' + (s.status === 'UNDONE' ? ' is-undone' : '') + '"><span class="sp-chain-dot" aria-hidden="true"></span><div>' +
        '<strong>' + esc(s.label || ('Scheduled · ' + (s.scheduled ? s.scheduled.name : '—'))) + '</strong>' +
        '<span>' + esc((s.reason || '') + (s.created_at ? ' · ' + s.created_at.slice(0, 16) : '')) + '</span>' +
        (s.status === 'UNDONE' ? '<span>Undone by ' + esc(s.undone_by ? s.undone_by.name : '—') + '</span>' : '') +
        '</div></li>');
    });
    q('#res-chain-title').textContent = title || 'Who held this slot';
    body.innerHTML = '<ol class="sp-chain">' + items.join('') + '</ol>';
    chainModal.show();
  }
  function chainFromReservation(id) {
    shell.call('GET', '/reservations/' + id).then(function (res) {
      if (!res.ok) { shell.notice(res.error.message || 'Could not load the history.'); return; }
      showChain(res.data.overwrite_chain, (res.data.room ? res.data.room.code + ' · ' : '') + dateText(res.data.date));
    });
  }
  function chainFromOverwrite(id) {
    shell.call('GET', '/overwrites/' + id).then(function (res) {
      if (!res.ok) { shell.notice(res.error.message || 'Could not load the history.'); return; }
      showChain(res.data.chain, (res.data.room ? res.data.room.code + ' · ' : '') + dateText(res.data.date));
    });
  }

  // ================================================================
  // Tabs and wiring
  // ================================================================
  function showTab(name, keepUrl) {
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tab') === name ? 'true' : 'false'); });
    document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== name; });
    if (!keepUrl) {
      var u = new URL(location.href);
      if (name === 'book') u.searchParams.delete('tab'); else u.searchParams.set('tab', name);
      history.replaceState(null, '', u.toString());
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    var confirmEl = q('#res-confirm');
    confirmModal = bootstrap.Modal.getOrCreateInstance(confirmEl);
    chainModal = bootstrap.Modal.getOrCreateInstance(q('#res-chain'));
    confirmEl.addEventListener('hidden.bs.modal', function () { action = null; releaseLock(); });
    q('[data-confirm-form]').addEventListener('submit', confirmSubmit);

    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    var start = new URLSearchParams(location.search).get('tab');
    showTab(['mine', 'queue', 'overwrites'].indexOf(start) >= 0 ? start : 'book', true);

    q('#bk-type').addEventListener('change', function () { typeChanged(); scheduleCheck(); });
    ['#bk-offering', '#bk-section', '#bk-room', '#bk-date', '#bk-start', '#bk-end'].forEach(function (s) {
      q(s).addEventListener('change', scheduleCheck);
    });
    q('#bk-purpose').addEventListener('input', function () { q('#bk-purpose').classList.remove('is-invalid'); q('[data-error="purpose"]').textContent = ''; });
    q('[data-book-form]').addEventListener('submit', function (ev) { ev.preventDefault(); if (lastCheck && lastCheck.ok_to_book) actBook(); });

    q('[data-check]').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-act]'), sug = ev.target.closest('[data-suggest]');
      if (sug) { useSuggestion(JSON.parse(sug.getAttribute('data-suggest'))); return; }
      if (!btn || !lastCheck) return;
      var act = btn.getAttribute('data-act');
      var c = (lastCheck.conflicts || []).filter(function (x) { return x.check === 'ROOM'; })[Number(btn.getAttribute('data-conflict'))];
      if (act === 'book') actBook();
      else if (act === 'queue') actQueue();
      else if (act === 'overwrite' && c) actOverwrite(c);
      else if (act === 'request' && c) actRequest(c);
    });

    q('[data-show-past]').addEventListener('change', drawMine);
    document.addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-cancel]'))) actCancel(t.getAttribute('data-cancel'));
      else if ((t = ev.target.closest('[data-leave]'))) actLeave(t.getAttribute('data-leave'));
      else if ((t = ev.target.closest('[data-undo]'))) actUndo(t.getAttribute('data-undo'));
      else if ((t = ev.target.closest('[data-decide]'))) actDecide(t.getAttribute('data-decide'), t.getAttribute('data-id'));
      else if ((t = ev.target.closest('[data-chain-res]'))) chainFromReservation(t.getAttribute('data-chain-res'));
      else if ((t = ev.target.closest('[data-chain-ow]'))) chainFromOverwrite(t.getAttribute('data-chain-ow'));
    });

    window.addEventListener('pagehide', function () {
      if (!heldLock) return;
      var meta = document.querySelector('meta[name="csrf-token"]'), base = document.querySelector('meta[name="space-base"]');
      fetch((base ? base.content.replace(/\/$/, '') : '') + '/api/v1/slot-locks?room_id=' + heldLock.room_id + '&date=' + heldLock.date, {
        method: 'DELETE', keepalive: true, credentials: 'same-origin',
        headers: { 'X-CSRF-Token': meta ? meta.content : '', Accept: 'application/json' },
      });
    });

    loadLists().then(check);
    refreshLists();
  });
})();
