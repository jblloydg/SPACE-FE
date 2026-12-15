/**
 * SPACE — Weekly class times (owner: FE-2). Page: app/Views/pages/faculty/slots.php
 * ------------------------------------------------------------------
 *   GET    /api/v1/offerings?mine=1        my subjects
 *   GET    /api/v1/meeting-slots           all class times (grouped here by offering_id)
 *   GET    /api/v1/rooms, GET /api/v1/config (15-minute grid)
 *   POST   /api/v1/meeting-slots           add      {"offering_id","slot_type","day_of_week","start_time","end_time","room_id"}
 *   PUT    /api/v1/meeting-slots/{id}      change   (same fields)
 *   DELETE /api/v1/meeting-slots/{id}      remove
 * 409 WEEKLY_CONFLICT: the message says what is in the way ("The room is already used by …").
 * After saving, effects.notified = how many students were told; effects.queued_dates = dates waiting for the room.
 */
(function () {
  'use strict';

  var shell, esc;
  var offerings = [], slotsBy = {}, rooms = [], grid = null;
  var editing = null;      // {offering, slot|null}
  var removing = null;     // slot
  var formModal, removeModal;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function q(sel) { return document.querySelector(sel); }
  function hhmm(t) { return String(t || '').slice(0, 5); }
  function timeText(t) {
    var p = hhmm(t).split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }
  function minutes(t) { var p = hhmm(t).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || 0, 10); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function load() {
    return Promise.all([
      shell.call('GET', '/offerings?mine=1&per_page=100'),
      shell.call('GET', '/meeting-slots?per_page=100'),
      rooms.length ? Promise.resolve(null) : shell.call('GET', '/rooms?per_page=100'),
      grid ? Promise.resolve(null) : shell.call('GET', '/config'),
    ]).then(function (r) {
      if (!r[0].ok) {
        q('[data-list]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(r[0].error.message || 'Could not load your subjects.') + '</div>';
        return;
      }
      offerings = (r[0].data || []).slice().sort(function (a, b) { return (a.subject_code + a.section_code) < (b.subject_code + b.section_code) ? -1 : 1; });
      slotsBy = {};
      if (r[1].ok) (r[1].data || []).forEach(function (s) { (slotsBy[s.offering_id] = slotsBy[s.offering_id] || []).push(s); });
      if (r[2]) rooms = r[2].ok ? r[2].data || [] : [];
      if (r[3]) grid = r[3].ok && r[3].data.time_grid ? r[3].data.time_grid : { step_minutes: 15, from: '07:00', to: '22:00' };
      fillSelects();
      draw();
    });
  }

  function fillSelects() {
    var opts = '', step = grid.step_minutes || 15;
    for (var m = minutes(grid.from); m <= minutes(grid.to); m += step) {
      var v = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      opts += '<option value="' + v + '">' + timeText(v) + '</option>';
    }
    q('#sl-start').innerHTML = opts;
    q('#sl-end').innerHTML = opts;
    q('#sl-room').innerHTML = rooms.map(function (room) {
      return '<option value="' + esc(room.id) + '">' + esc(room.code + (room.name && room.name !== room.code ? ' · ' + room.name : '') +
        (room.capacity ? ' · ' + room.capacity + ' seats' : '')) + '</option>';
    }).join('');
  }

  function draw() {
    var box = q('[data-list]');
    if (!offerings.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-journal" aria-hidden="true"></i><strong>You have no subjects yet</strong>' +
        'Claim a subject first under <strong>Claim subjects</strong>; then set its weekly class times here.</div></div>';
      return;
    }
    var focus = new URLSearchParams(location.search).get('offering');
    box.innerHTML = offerings.map(function (o) {
      var list = (slotsBy[o.id] || []).slice().sort(function (a, b) { return ((a.day_of_week || 7) - (b.day_of_week || 7)) || (minutes(a.start_time) - minutes(b.start_time)); });
      var total = list.reduce(function (n, s) { return n + (minutes(s.end_time) - minutes(s.start_time)); }, 0);
      return '<section class="sp-card sp-slot-card' + (String(o.id) === focus ? ' is-focus' : '') + '" id="offering-' + esc(o.id) + '" aria-labelledby="off-' + esc(o.id) + '">' +
        '<div class="sp-card-head">' +
          '<div><h2 id="off-' + esc(o.id) + '">' + esc(o.subject_code) + ' · ' + esc(o.section_code) + '</h2>' +
          '<span class="sp-hint">' + esc(o.subject_title) + ' · ' + esc(Number(o.units)) + ' units' +
            (total ? ' · ' + esc((total / 60).toFixed(total % 60 ? 1 : 0)) + ' hours a week' : '') + '</span></div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-add="' + esc(o.id) + '"><i class="bi bi-plus-lg" aria-hidden="true"></i> Add a class time</button>' +
        '</div>' +
        (list.length
          ? '<ul class="sp-slot-rows">' + list.map(function (s) {
              return '<li class="sp-slot-row">' +
                '<span class="sp-slot-day">' + esc(DAYS[s.day_of_week] || '') + '</span>' +
                '<span class="sp-slot-time">' + esc(timeText(s.start_time) + ' – ' + timeText(s.end_time)) + '</span>' +
                '<span class="sp-slot-room"><i class="bi bi-door-open" aria-hidden="true"></i> ' + esc(s.room_code || 'No room') + '</span>' +
                '<span class="sp-chip" data-status="' + (s.slot_type === 'LAB' ? 'ONLINE' : 'UPCOMING') + '">' + (s.slot_type === 'LAB' ? 'Lab' : 'Lecture') + '</span>' +
                '<span class="sp-slot-actions">' +
                  '<button type="button" class="btn btn-outline-secondary btn-sm" data-edit="' + esc(s.id) + '" aria-label="Change ' + esc(DAYS[s.day_of_week] + ' ' + timeText(s.start_time)) + '">Change</button>' +
                  '<button type="button" class="btn btn-outline-secondary btn-sm" data-remove="' + esc(s.id) + '" aria-label="Remove ' + esc(DAYS[s.day_of_week] + ' ' + timeText(s.start_time)) + '">Remove</button>' +
                '</span>' +
              '</li>';
            }).join('') + '</ul>'
          : '<p class="sp-empty-line">No weekly class times yet. Add one so the class shows on your students\' schedules.</p>') +
      '</section>';
    }).join('');
    if (focus) {
      var el = document.getElementById('offering-' + focus);
      if (el) el.scrollIntoView({ block: 'start' });
    }
  }

  function findSlot(id) {
    var found = null;
    Object.keys(slotsBy).forEach(function (k) { slotsBy[k].forEach(function (s) { if (String(s.id) === String(id)) found = s; }); });
    return found;
  }
  function findOffering(id) { return offerings.filter(function (o) { return String(o.id) === String(id); })[0]; }

  // ---------- Add / change ----------
  function openForm(offering, slot) {
    editing = { offering: offering, slot: slot };
    q('#slot-form-title').textContent = slot ? 'Change this class time' : 'Add a class time';
    q('[data-slot-subject]').textContent = offering.subject_code + ' · ' + offering.section_code + ' · ' + offering.subject_title;
    q('#sl-type').value = slot ? slot.slot_type : 'LEC';
    q('#sl-day').value = slot ? String(slot.day_of_week) : '1';
    q('#sl-start').value = slot ? hhmm(slot.start_time) : '08:00';
    q('#sl-end').value = slot ? hhmm(slot.end_time) : '09:00';
    if (slot && slot.room_id) q('#sl-room').value = String(slot.room_id);
    showError('');
    formModal.show();
  }
  function showError(text) {
    var box = q('[data-slot-error]');
    box.textContent = text; box.hidden = !text;
  }

  function save(ev) {
    ev.preventDefault();
    if (!editing) return;
    var data = {
      slot_type: q('#sl-type').value,
      day_of_week: Number(q('#sl-day').value),
      start_time: q('#sl-start').value,
      end_time: q('#sl-end').value,
      room_id: Number(q('#sl-room').value),
    };
    if (minutes(data.end_time) <= minutes(data.start_time)) { showError('The class must end after it starts.'); return; }
    showError('');
    var btn = q('[data-slot-save]');
    btn.disabled = true;
    var req = editing.slot
      ? shell.call('PUT', '/meeting-slots/' + editing.slot.id, data)
      : shell.call('POST', '/meeting-slots', Object.assign({ offering_id: editing.offering.id }, data));
    req.then(function (res) {
      btn.disabled = false;
      if (!res.ok) {
        var f = res.error.fields || {};
        var fieldMsgs = Object.keys(f).filter(function (k) { return Array.isArray(f[k]); }).map(function (k) { return f[k].join(' '); });
        showError(fieldMsgs.length ? fieldMsgs.join(' ') : (res.error.message || 'Could not save.'));
        return;
      }
      var eff = res.data.effects || {};
      var msg = (editing.slot ? 'Class time changed.' : 'Class time added.') +
        (eff.notified ? ' ' + plural(eff.notified, 'student was', 'students were') + ' told.' : '') +
        ((eff.queued_dates || []).length ? ' ' + plural(eff.queued_dates.length, 'date waits', 'dates wait') + ' in the queue because the room is booked.' : '');
      formModal.hide();
      shell.notice(msg, (eff.queued_dates || []).length ? 'warning' : 'success');
      load();
    });
  }

  // ---------- Remove ----------
  function openRemove(slot) {
    removing = slot;
    var o = findOffering(slot.offering_id) || {};
    q('[data-remove-body]').innerHTML = '<p class="mb-2"><strong>' + esc((o.subject_code || '') + ' · ' + (o.section_code || '')) + '</strong><br>' +
      esc(DAYS[slot.day_of_week] + ', ' + timeText(slot.start_time) + ' – ' + timeText(slot.end_time) + ' · ' + (slot.room_code || '')) + '</p>' +
      '<p class="small text-body-secondary mb-0">This weekly class leaves your schedule and your students\' schedules from now on. Past attendance stays.</p>';
    q('[data-remove-status]').textContent = '';
    removeModal.show();
  }
  function doRemove() {
    if (!removing) return;
    var btn = q('[data-remove-go]');
    btn.disabled = true;
    shell.call('DELETE', '/meeting-slots/' + removing.id).then(function (res) {
      btn.disabled = false;
      if (!res.ok) { q('[data-remove-status]').textContent = res.error.message || 'Could not remove it.'; return; }
      removing = null;
      removeModal.hide();
      shell.notice('Class time removed.', 'success');
      load();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    formModal = bootstrap.Modal.getOrCreateInstance(q('#slot-form-modal'));
    removeModal = bootstrap.Modal.getOrCreateInstance(q('#slot-remove-modal'));
    q('[data-slot-form]').addEventListener('submit', save);
    q('[data-remove-go]').addEventListener('click', doRemove);
    q('#slot-form-modal').addEventListener('hidden.bs.modal', function () { editing = null; });
    q('[data-list]').addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-add]'))) openForm(findOffering(t.getAttribute('data-add')), null);
      else if ((t = ev.target.closest('[data-edit]'))) { var s = findSlot(t.getAttribute('data-edit')); if (s) openForm(findOffering(s.offering_id), s); }
      else if ((t = ev.target.closest('[data-remove]'))) { var r = findSlot(t.getAttribute('data-remove')); if (r) openRemove(r); }
    });
    load();
  });
})();
