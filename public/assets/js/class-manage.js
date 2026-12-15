/*
 * SPACE — "Manage this class" window for teachers (owner: FE-2).
 * Used by /faculty (today's classes) and /faculty/timetable (tap a class).
 *
 *   SPACE.classManage.open(entry, onDone)
 *     entry  = one class from GET /api/v1/me/timetable?week_of=… (meeting_slot_id, date, status, …)
 *     onDone = called after a change is saved, so the page can reload its classes
 *
 * What a teacher can do for ONE date of a class (docs/planning/FRONTEND-HANDOFF.md §5.6, CLAUDE.md §4.7):
 *   Turn off   POST   /meeting-slots/{id}/release {"date","scope":"DATE|WEEKLY","reason"?}
 *              Students see "There's no class in this hour." Anonymous: no name, no notification.
 *   Turn on    DELETE /meeting-slots/{id}/release?date=&scope=
 *              If someone booked the room meanwhile, the teacher joins the queue as the schedule owner.
 *   Move       POST   /meeting-slots/{id}/changes {"date","change_type":"MOVED","room_id","start_time","end_time","reason"?}
 *   Online     POST   /meeting-slots/{id}/changes {"date","change_type":"ONLINE","meet_link"?,"reason"?}
 *   Undo       DELETE /slot-changes/{id}   (the id comes from GET /slot-changes?mine=1&date=&meeting_slot_id=)
 * Needs shell.js (SPACE.shell) and schedule-ui.js (SPACE.schedule). The window is built here, not in the page.
 */
(function () {
  'use strict';

  var shell, S, esc;
  var modal, bsModal, entry, onDone;
  var rooms = null;          // GET /rooms, loaded once
  var grid = null;           // GET /config -> time_grid {step_minutes, from, to}

  function q(sel) { return modal.querySelector(sel); }
  function fmtDate(iso, opts) { return S.parseDate(iso).toLocaleDateString('en-US', opts); }
  function todayIso() { return S.isoDate(new Date()); }

  // ---------- Things loaded once ----------
  function loadRooms() {
    if (rooms) return Promise.resolve(rooms);
    return shell.call('GET', '/rooms?per_page=100').then(function (res) {
      rooms = res.ok ? res.data : [];
      return rooms;
    });
  }
  function loadGrid() {
    if (grid) return Promise.resolve(grid);
    return shell.call('GET', '/config').then(function (res) {
      grid = res.ok && res.data.time_grid ? res.data.time_grid : { step_minutes: 15, from: '07:00', to: '22:00' };
      return grid;
    });
  }

  /** <option>s every 15 minutes between the school's opening and closing times. */
  function timeOptions(selected) {
    var step = grid.step_minutes || 15, out = '';
    for (var m = S.minutes(grid.from); m <= S.minutes(grid.to); m += step) {
      var hhmm = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      out += '<option value="' + hhmm + '"' + (hhmm === selected ? ' selected' : '') + '>' + esc(S.time(hhmm)) + '</option>';
    }
    return out;
  }

  // ---------- The window (made once, kept in <body>) ----------
  function build() {
    modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.id = 'class-manage';
    modal.tabIndex = -1;
    modal.setAttribute('aria-labelledby', 'class-manage-title');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML =
      '<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">' +
        '<div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title fs-5" id="class-manage-title">Class</h2>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>' +
          '</div>' +
          '<div class="modal-body sp-cm">' +
            '<div class="sp-detail-chips" data-cm-chips></div>' +
            '<dl class="sp-detail" data-cm-summary></dl>' +
            '<div data-cm-result aria-live="polite" tabindex="-1"></div>' +
            '<div data-cm-actions></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
    bsModal = bootstrap.Modal.getOrCreateInstance(modal);
    modal.addEventListener('click', onClick);
    modal.addEventListener('submit', onSubmit);
  }

  // ---------- Which actions fit this class on this date ----------
  function actionsFor(e) {
    if (e.date < todayIso()) return [];
    switch (e.status) {
      case 'SCHEDULED': return ['off', 'move', 'online'];
      case 'MOVED':
      case 'ONLINE': return e.from_attendance ? ['off'] : ['off', 'move', 'online', 'undo'];
      case 'RELEASED': return ['on'];
      case 'WAITING_ROOM': return ['off'];
      default: return []; // HOLIDAY, SUSPENDED, OVERWRITTEN
    }
  }

  var LABEL = {
    off: ['Turn off', 'bi-toggle-off'],
    on: ['Turn on', 'bi-toggle-on'],
    move: ['Move', 'bi-signpost-split'],
    online: ['Online', 'bi-camera-video'],
    undo: ['Undo', 'bi-arrow-counterclockwise'],
  };

  function summary(e) {
    var rows = [
      ['When', fmtDate(e.date, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + S.range(e.start_time, e.end_time)],
      ['Section', e.section_code + ' · ' + (e.slot_type === 'LAB' ? 'Laboratory' : 'Lecture')],
    ];
    if (e.status === 'RELEASED') rows.push(['Status', "Off. Students see \"There's no class in this hour.\""]);
    else if (e.status === 'HOLIDAY' || e.status === 'SUSPENDED') rows.push(['Status', (e.note || '') + (e.note ? ' · ' : '') + 'No class']);
    else rows.push(['Where', S.isOnline(e) ? 'Online via Google Meet' : 'Face-to-face · ' + S.place(e)]);
    if (S.note(e)) rows.push(['Note', S.note(e)]);
    if (e.status === 'ONLINE' && e.meet_link) rows.push(['Meet link', e.meet_link]);
    return rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
  }

  /** Short explanation when nothing can be changed. */
  function noActionText(e) {
    if (e.date < todayIso()) return 'This date has passed, so it can no longer be changed.';
    if (e.status === 'HOLIDAY') return 'No class: this date is a holiday.';
    if (e.status === 'SUSPENDED') return 'Classes are suspended on this date.';
    if (e.status === 'OVERWRITTEN') return 'Another teacher overwrote this date. You can undo it under Room reservations → Overwrites.';
    return 'Nothing to change here.';
  }

  function drawActions(e, chosen) {
    var list = actionsFor(e);
    var box = q('[data-cm-actions]');
    if (!list.length) {
      box.innerHTML = '<p class="sp-cm-none"><i class="bi bi-info-circle" aria-hidden="true"></i> ' + esc(noActionText(e)) + '</p>';
      return;
    }
    chosen = list.indexOf(chosen) >= 0 ? chosen : list[0];
    var tabs = list.length > 1
      ? '<div class="sp-segment sp-cm-tabs" role="group" aria-label="What do you want to do?">' + list.map(function (a) {
          return '<button type="button" data-cm-tab="' + a + '" aria-pressed="' + (a === chosen ? 'true' : 'false') + '">' +
            '<i class="bi ' + LABEL[a][1] + '" aria-hidden="true"></i>' + LABEL[a][0] + '</button>';
        }).join('') + '</div>'
      : '';
    box.innerHTML = tabs + '<form class="sp-cm-form" data-cm-form="' + chosen + '" novalidate>' + formHtml(chosen, e) + '</form>';
  }

  function scopeRadios(name, labelDate, labelWeekly) {
    return '<fieldset class="sp-cm-scope"><legend class="form-label">For</legend>' +
      '<div class="form-check"><input class="form-check-input" type="radio" name="scope" value="DATE" id="' + name + '-date" checked>' +
      '<label class="form-check-label" for="' + name + '-date">' + esc(labelDate) + '</label></div>' +
      '<div class="form-check"><input class="form-check-input" type="radio" name="scope" value="WEEKLY" id="' + name + '-weekly">' +
      '<label class="form-check-label" for="' + name + '-weekly">' + esc(labelWeekly) + '</label></div></fieldset>';
  }
  function reasonField() {
    return '<div><label class="form-label" for="cm-reason">Reason <span class="text-body-secondary">(optional)</span></label>' +
      '<input class="form-control" id="cm-reason" name="reason" maxlength="255" placeholder="Only you, the Program Head and the admin see this"></div>';
  }
  function submitRow(text, kind) {
    return '<div class="sp-cm-submit"><span class="small" data-cm-status role="status"></span>' +
      '<button type="submit" class="btn btn-' + (kind || 'primary') + '">' + esc(text) + '</button></div>';
  }

  function formHtml(action, e) {
    var day = fmtDate(e.date, { weekday: 'long' });
    var dateText = fmtDate(e.date, { month: 'short', day: 'numeric' });
    if (action === 'off') {
      return '<p class="sp-cm-help">Students will see <strong>"There\'s no class in this hour."</strong> Your name is not shown, nobody is notified, and the room becomes free for others.</p>' +
        scopeRadios('off', 'Only ' + dateText, dateText + ' and every ' + day + ' after it this term') +
        reasonField() + submitRow('Turn class off', 'dark');
    }
    if (action === 'on') {
      return '<p class="sp-cm-help">The class comes back. If someone booked the room meanwhile, you wait in the queue as the schedule owner and get the room back when it frees up.</p>' +
        scopeRadios('on', 'Only ' + dateText, dateText + ' and every ' + day + ' after it this term') +
        submitRow('Turn class back on');
    }
    if (action === 'move') {
      var orig = e.original || {};
      var roomId = e.room ? e.room.id : (orig.room ? orig.room.id : '');
      var start = (e.status === 'MOVED' ? e.start_time : (orig.start_time || e.start_time));
      var end = (e.status === 'MOVED' ? e.end_time : (orig.end_time || e.end_time));
      return '<p class="sp-cm-help">For ' + esc(dateText) + ' only. Students see "Moved to …" and the old room is freed for the queue.</p>' +
        '<div><label class="form-label" for="cm-room">Room</label><select class="form-select" id="cm-room" name="room_id" required>' +
          (rooms || []).map(function (r) {
            return '<option value="' + r.id + '"' + (String(r.id) === String(roomId) ? ' selected' : '') + '>' +
              esc(r.code + (r.name && r.name !== r.code ? ' · ' + r.name : '') + (r.capacity ? ' · ' + r.capacity + ' seats' : '')) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="sp-cm-times">' +
          '<div><label class="form-label" for="cm-start">Starts</label><select class="form-select" id="cm-start" name="start_time">' + timeOptions(start) + '</select></div>' +
          '<div><label class="form-label" for="cm-end">Ends</label><select class="form-select" id="cm-end" name="end_time">' + timeOptions(end) + '</select></div>' +
        '</div>' +
        '<div class="invalid-feedback d-block" data-cm-error="time" hidden></div>' +
        reasonField() + submitRow(e.status === 'MOVED' ? 'Save the move' : 'Move this class');
    }
    if (action === 'online') {
      return '<p class="sp-cm-help">For ' + esc(dateText) + ' only. Students see a <strong>Join Google Meet</strong> button. The room is freed for the queue.</p>' +
        '<div><label class="form-label" for="cm-meet">Google Meet link <span class="text-body-secondary">(optional)</span></label>' +
        '<input class="form-control" id="cm-meet" name="meet_link" type="url" inputmode="url" maxlength="255" placeholder="https://meet.google.com/abc-defg-hij" value="' + esc(e.meet_link || '') + '">' +
        '<div class="invalid-feedback d-block" data-cm-error="meet_link" hidden></div></div>' +
        reasonField() + submitRow(e.status === 'ONLINE' ? 'Save the link' : 'Make it online');
    }
    if (action === 'undo') {
      return '<p class="sp-cm-help">' + (e.status === 'MOVED' ? 'The class goes back to its usual room and time on ' : 'The class goes back to face-to-face in its usual room on ') +
        esc(dateText) + ' (if the room is still free).</p>' + submitRow(e.status === 'MOVED' ? 'Undo the move' : 'Undo online', 'outline-secondary');
    }
    return '';
  }

  // ---------- Saving ----------
  function setStatus(text, kind) {
    var el = q('[data-cm-status]');
    if (el) { el.textContent = text; el.className = 'small' + (kind ? ' text-' + kind : ''); }
  }
  function showError(field, text) {
    var el = q('[data-cm-error="' + field + '"]');
    if (el) { el.textContent = text || ''; el.hidden = !text; }
  }

  /** After a save: say what happened, reload the page's classes, and refresh the window. */
  function done(message, kind) {
    var result = q('[data-cm-result]');
    result.innerHTML = '<div class="alert alert-' + (kind || 'success') + ' py-2" role="status">' + esc(message) + '</div>';
    result.focus();   // the form is redrawn, so keep keyboard focus inside the window (Esc still closes it)
    if (typeof onDone === 'function') {
      Promise.resolve(onDone(entry)).then(function (fresh) {
        if (fresh) { entry = fresh; fill(false); }
        else q('[data-cm-actions]').innerHTML = '';
      });
    } else {
      q('[data-cm-actions]').innerHTML = '';
    }
  }

  function findChangeId(e) {
    return shell.call('GET', '/slot-changes?mine=1&date=' + encodeURIComponent(e.date) + '&meeting_slot_id=' + e.meeting_slot_id).then(function (res) {
      if (!res.ok) return null;
      var match = (res.data || []).filter(function (c) { return String(c.meeting_slot_id) === String(e.meeting_slot_id) && c.change_date === e.date; })[0];
      return match ? match.id : null;
    });
  }

  function onSubmit(ev) {
    var form = ev.target.closest('[data-cm-form]');
    if (!form) return;
    ev.preventDefault();
    var action = form.getAttribute('data-cm-form');
    var e = entry, id = e.meeting_slot_id, request;
    var reason = form.reason && form.reason.value.trim() ? form.reason.value.trim() : undefined;
    showError('time', ''); showError('meet_link', '');

    if (action === 'move' && S.minutes(form.end_time.value) <= S.minutes(form.start_time.value)) {
      showError('time', 'The class must end after it starts.');
      return;
    }
    if (action === 'online' && form.meet_link.value.trim() && !/^https:\/\/meet\.google\.com\/\S+$/.test(form.meet_link.value.trim())) {
      showError('meet_link', 'Paste a Google Meet link, like https://meet.google.com/abc-defg-hij.');
      return;
    }

    var button = form.querySelector('[type="submit"]');
    button.disabled = true;
    setStatus('Saving…', 'body-secondary');

    if (action === 'off') {
      request = shell.call('POST', '/meeting-slots/' + id + '/release', { date: e.date, scope: form.scope.value, reason: reason });
    } else if (action === 'on') {
      request = shell.call('DELETE', '/meeting-slots/' + id + '/release?date=' + encodeURIComponent(e.date) + '&scope=' + form.scope.value);
    } else if (action === 'move') {
      request = shell.call('POST', '/meeting-slots/' + id + '/changes', {
        date: e.date, change_type: 'MOVED', room_id: Number(form.room_id.value),
        start_time: form.start_time.value, end_time: form.end_time.value, reason: reason,
      });
    } else if (action === 'online') {
      request = shell.call('POST', '/meeting-slots/' + id + '/changes', {
        date: e.date, change_type: 'ONLINE', meet_link: form.meet_link.value.trim() || undefined, reason: reason,
      });
    } else if (action === 'undo') {
      request = findChangeId(e).then(function (changeId) {
        if (!changeId) return { ok: false, error: { message: 'Could not find this change. Reload the page and try again.' } };
        return shell.call('DELETE', '/slot-changes/' + changeId);
      });
    }

    request.then(function (res) {
      button.disabled = false;
      if (!res.ok) {
        var f = (res.error && res.error.fields) || {};
        if (f.meet_link) showError('meet_link', [].concat(f.meet_link)[0]);
        if (f.start_time || f.end_time) showError('time', [].concat(f.start_time || f.end_time)[0]);
        setStatus(res.error.message || 'Could not save.', 'danger');
        return;
      }
      setStatus('', '');
      done(resultText(action, res.data), resultKind(action, res.data));
    });
  }

  function queued(data) {
    return !!(data && data.results && data.results.some(function (r) { return r.status === 'QUEUED' || r.status === 'WAITING_ROOM'; }));
  }
  function resultText(action, data) {
    var n = data && data.results ? data.results.length : 1;
    var dates = n > 1 ? ' (' + n + ' dates)' : '';
    if (action === 'off') return 'Class turned off' + dates + '. Students see "There\'s no class in this hour."';
    if (action === 'on') {
      return queued(data)
        ? 'Waiting for the room: someone booked it meanwhile. You are in the queue as the schedule owner and get it back when it frees up.'
        : 'Class turned back on' + dates + '.';
    }
    if (action === 'move') return 'Class moved for this date. Students see the new room and time.';
    if (action === 'online') return 'Class is online for this date. Students see the Join Google Meet button.';
    return 'Change undone. The class is back to normal for this date.';
  }
  function resultKind(action, data) { return action === 'on' && queued(data) ? 'warning' : 'success'; }

  // ---------- Clicks inside the window ----------
  function onClick(ev) {
    var tab = ev.target.closest('[data-cm-tab]');
    if (tab) drawActions(entry, tab.getAttribute('data-cm-tab'));
  }

  function fill(clearResult) {
    q('#class-manage-title').textContent = entry.subject_code + ' · ' + entry.subject_title;
    q('[data-cm-chips]').innerHTML = S.chips(entry);
    q('[data-cm-summary]').innerHTML = summary(entry);
    if (clearResult !== false) q('[data-cm-result]').innerHTML = '';
    drawActions(entry);
  }

  function open(e, callback) {
    shell = window.SPACE.shell; S = window.SPACE.schedule; esc = S.esc;
    if (!modal) build();
    entry = e; onDone = callback;
    q('[data-cm-actions]').innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>';
    q('[data-cm-result]').innerHTML = '';
    bsModal.show();
    Promise.all([loadRooms(), loadGrid()]).then(function () { fill(); });
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.classManage = { open: open };
})();
