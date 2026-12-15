/**
 * SPACE — Petition classes, Program Head (owner: FE-2). Page: app/Views/pages/program-head/petitions.php
 *   GET  /terms, /petitions, /petitions/demand?term_id=, /petitions/{id}/demand?minutes=, /rooms, /config
 *   POST /petitions/{id}/open | /confirm-claim | /schedule | /close | /cancel
 */
(function () {
  'use strict';

  var shell, U, esc;
  var terms = [], petitions = [], rooms = [], grid = null;
  var STATUS = {
    OPEN: 'Collecting signatures', THRESHOLD_REACHED: 'Enough signatures', OPENED: 'Open for teachers',
    FACULTY_ASSIGNED: 'Teacher confirmed', SCHEDULED: 'Scheduled', CLOSED: 'Closed', CANCELLED: 'Cancelled – low demand',
  };
  var KIND = { SUMMER: 'Summer class', REGULAR: 'Petitioned class (regular term)' };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function q(sel) { return document.querySelector(sel); }
  function minutes(t) { var p = String(t || '').slice(0, 5).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || 0, 10); }
  function subject(p) { return p.subject ? p.subject.code + ' · ' + p.subject.title : 'Subject'; }

  function load() {
    return Promise.all([shell.call('GET', '/terms?per_page=50'), shell.call('GET', '/petitions?per_page=100'), shell.call('GET', '/rooms?per_page=100'), shell.call('GET', '/config')]).then(function (r) {
      if (!r[1].ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(r[1].error)); return; }
      terms = (r[0].ok ? r[0].data || [] : []).slice().sort(function (a, b) { return a.start_date < b.start_date ? 1 : -1; });
      petitions = r[1].data || [];
      rooms = r[2].ok ? r[2].data || [] : [];
      grid = r[3].ok && r[3].data.time_grid ? r[3].data.time_grid : { step_minutes: 15, from: '07:00', to: '22:00' };
      var sel = q('[data-term]'), keep = sel.value;
      sel.innerHTML = terms.map(function (t) {
        var n = petitions.filter(function (p) { return p.term && String(p.term.id) === String(t.id); }).length;
        return '<option value="' + esc(t.id) + '">' + esc(t.label + (Number(t.is_active) ? ' (current)' : '') + ' · ' + n + (n === 1 ? ' petition' : ' petitions')) + '</option>';
      }).join('');
      // Default: the current term, or the term that has petitions when the current one has none.
      var active = terms.filter(function (t) { return Number(t.is_active) === 1; })[0];
      var withPetitions = terms.filter(function (t) { return petitions.some(function (p) { return p.term && String(p.term.id) === String(t.id); }); })[0];
      sel.value = keep || String((active && petitions.some(function (p) { return p.term && String(p.term.id) === String(active.id); }) ? active : (withPetitions || active || terms[0] || {})).id || '');
      draw();
    });
  }

  function termPetitions() {
    var t = q('[data-term]').value;
    return petitions.filter(function (p) { return !t || (p.term && String(p.term.id) === t); });
  }

  function draw() {
    var list = termPetitions();
    var order = ['THRESHOLD_REACHED', 'OPENED', 'FACULTY_ASSIGNED', 'OPEN', 'SCHEDULED', 'CLOSED', 'CANCELLED'];
    list.sort(function (a, b) { return order.indexOf(a.status) - order.indexOf(b.status) || (Number(b.signature_count) - Number(a.signature_count)); });
    q('[data-count]').textContent = list.length + (list.length === 1 ? ' petition' : ' petitions');
    q('[data-list]').innerHTML = list.length ? '<div class="sp-list">' + list.map(row).join('') + '</div>' : '<p class="sp-empty-line">No petitions in this term.</p>';
    var t = q('[data-term]').value;
    shell.call('GET', '/petitions/demand' + (t ? '?term_id=' + t : '')).then(function (res) {
      if (!res.ok) { q('[data-chart]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      window.SPACE.charts.bar(q('[data-chart]'), (res.data.charts || {}).demand, { horizontal: true, unit: 'students', ariaLabel: 'Petitioners and the number needed, per subject' });
    });
  }

  function actionsFor(p) {
    var b = function (act, label, cls) { return '<button type="button" class="btn ' + (cls || 'btn-outline-secondary') + ' btn-sm" data-act="' + act + '" data-id="' + esc(p.id) + '">' + label + '</button>'; };
    var out = b('best', 'Best times');
    if (p.status === 'THRESHOLD_REACHED') out += b('open', 'Open the class', 'btn-primary');
    if (p.status === 'OPENED' && p.claimed_by && !p.claim_confirmed) out += b('confirm', 'Confirm teacher', 'btn-primary') + b('decline', 'Decline');
    if (p.status === 'FACULTY_ASSIGNED') out += b('schedule', 'Schedule', 'btn-primary');
    if (p.status === 'SCHEDULED') out += b('close', 'Close');
    if (['CLOSED', 'CANCELLED', 'SCHEDULED'].indexOf(p.status) < 0) out += b('cancel', 'Cancel');
    return out;
  }

  function row(p) {
    var pct = Math.max(0, Math.min(100, Number(p.progress) || 0));
    var who = p.claimed_by ? (p.claim_confirmed ? 'Teacher: ' : 'Claimed by ') + p.claimed_by.name + (p.claim_confirmed ? '' : ' · waiting for you') : (p.status === 'OPENED' ? 'Waiting for a teacher to claim it' : '');
    return '<article class="sp-list-item sp-request"><div class="sp-list-main">' +
      '<span class="sp-list-title">' + esc(subject(p)) + '</span>' +
      '<span class="sp-list-sub">' + esc(KIND[p.kind] || p.kind) + '</span>' +
      '<div class="sp-pt-meter" role="img" aria-label="' + esc(p.signature_count + ' of ' + p.min_required + ' signatures') + '"><span style="width:' + pct + '%"></span></div>' +
      '<span class="sp-list-sub">' + esc(p.signature_count + (Number(p.signature_count) === 1 ? ' student' : ' students') + ' · needs ' + p.min_required) + '</span>' +
      (who ? '<span class="sp-res-who">' + esc(who) + '</span>' : '') +
      (p.status_note ? '<p class="sp-request-note">' + esc(p.status_note) + '</p>' : '') +
      '</div><div class="sp-request-actions"><span class="sp-chip" data-status="' + esc(p.status) + '">' + esc(STATUS[p.status] || p.status) + '</span>' + actionsFor(p) + '</div></article>';
  }

  function find(id) { return petitions.filter(function (p) { return String(p.id) === String(id); })[0]; }
  function done(msg) { return function () { shell.notice(msg, 'success'); load(); }; }

  // ---------- Best times ----------
  function demandHtml(d) {
    var best = (d.best_slots || []).map(function (s) {
      return '<li><strong>' + esc(s.day_name + ' ' + U.timeText(s.start_time) + ' – ' + U.timeText(s.end_time)) + '</strong> · fits ' + esc(s.fits) + ' of ' + esc(d.signatures) + '</li>';
    }).join('');
    var heat = d.heat_map || {}, hours = [];
    Object.keys(heat).forEach(function (day) { Object.keys(heat[day]).forEach(function (h) { if (hours.indexOf(Number(h)) < 0) hours.push(Number(h)); }); });
    hours.sort(function (a, b) { return a - b; });
    var max = 1;
    Object.keys(heat).forEach(function (day) { Object.keys(heat[day]).forEach(function (h) { max = Math.max(max, heat[day][h]); }); });
    var days = Object.keys(heat).map(Number).sort();
    var table = hours.length ? '<div class="table-responsive mt-3"><table class="table table-sm sp-heat mb-0"><caption class="small">How many petitioners can attend, by day and hour</caption><thead><tr><th scope="col">Day</th>' +
      hours.map(function (h) { return '<th scope="col">' + esc(U.timeText(String(h).padStart(2, '0') + ':00').replace(':00', '')) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      days.map(function (day) {
        return '<tr><th scope="row">' + esc(DAYS[day].slice(0, 3)) + '</th>' + hours.map(function (h) {
          var n = (heat[day] || {})[h] || 0;
          return '<td style="--heat:' + (n / max).toFixed(2) + '"' + (n ? '' : ' class="is-zero"') + '>' + (n || '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' : '';
    return (best ? '<ol class="sp-best">' + best + '</ol>' : '<p class="sp-empty-line">Not enough availability yet.</p>') + table;
  }
  function bestTimes(p) {
    shell.call('GET', '/petitions/' + p.id + '/demand?minutes=90').then(function (res) {
      if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
      U.dialog({ title: 'Best times · ' + (p.subject ? p.subject.code : ''), html: '<p class="small text-body-secondary">For a 90-minute class, from the times the petitioners said they can attend.</p>' + demandHtml(res.data) });
    });
  }

  // ---------- Schedule ----------
  function timeOptions(value) {
    var out = '', step = grid.step_minutes || 15;
    for (var m = minutes(grid.from); m <= minutes(grid.to); m += step) {
      var v = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      out += '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + U.timeText(v) + '</option>';
    }
    return out;
  }
  function schedule(p) {
    shell.call('GET', '/petitions/' + p.id + '/demand?minutes=90').then(function (res) {
      var best = res.ok ? res.data.best_slots || [] : [];
      var first = best[0] || { day_of_week: 1, start_time: '08:00', end_time: '09:30' };
      U.dialog({
        title: 'Schedule ' + (p.subject ? p.subject.code : 'the class'), go: 'Schedule',
        html: (best.length ? '<p class="form-label mb-1">Best times</p><div class="sp-suggest mt-0 mb-3">' + best.map(function (s, i) {
            return '<button type="button" class="btn btn-outline-secondary btn-sm" data-best="' + i + '">' + esc(s.day_name.slice(0, 3) + ' ' + U.timeText(s.start_time) + ' – ' + U.timeText(s.end_time) + ' · fits ' + s.fits) + '</button>';
          }).join('') + '</div>' : '') +
          '<div class="sp-fields">' +
            '<div><label class="form-label" for="dl-day">Day</label><select class="form-select" id="dl-day" name="day_of_week">' +
              [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<option value="' + d + '"' + (Number(first.day_of_week) === d ? ' selected' : '') + '>' + DAYS[d] + '</option>'; }).join('') + '</select></div>' +
            '<div><label class="form-label" for="dl-room">Room</label><select class="form-select" id="dl-room" name="room_id">' +
              rooms.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.code + (r.capacity ? ' · ' + r.capacity + ' seats' : '')) + '</option>'; }).join('') + '</select>' +
              '<div class="invalid-feedback d-block" data-field-error="room_id" hidden></div></div>' +
            '<div><label class="form-label" for="dl-start">Starts</label><select class="form-select" id="dl-start" name="start_time">' + timeOptions(first.start_time) + '</select></div>' +
            '<div><label class="form-label" for="dl-end">Ends</label><select class="form-select" id="dl-end" name="end_time">' + timeOptions(first.end_time) + '</select></div>' +
          '</div>' +
          '<p class="small text-body-secondary mt-3 mb-0">Weekly until the term ends, with the normal conflict check. The petitioners are told, and it goes on the shared IT calendar.</p>',
        init: function (body) {
          body.addEventListener('click', function (ev) {
            var b = ev.target.closest('[data-best]'); if (!b) return;
            var s = best[Number(b.getAttribute('data-best'))];
            body.querySelector('#dl-day').value = String(s.day_of_week);
            body.querySelector('#dl-start').value = s.start_time;
            body.querySelector('#dl-end').value = s.end_time;
          });
        },
        run: function (body) {
          var data = { room_id: Number(body.querySelector('#dl-room').value), day_of_week: Number(body.querySelector('#dl-day').value),
            start_time: body.querySelector('#dl-start').value, end_time: body.querySelector('#dl-end').value };
          if (minutes(data.end_time) <= minutes(data.start_time)) return U.stop('The class must end after it starts.');
          return shell.call('POST', '/petitions/' + p.id + '/schedule', data);
        },
        after: done((p.subject ? p.subject.code : 'The class') + ' is scheduled. The petitioners were told.'),
      });
    });
  }

  function act(kind, id) {
    var p = find(id);
    if (!p) return;
    var code = p.subject ? p.subject.code : 'the class';
    if (kind === 'best') return bestTimes(p);
    if (kind === 'schedule') return schedule(p);
    var cfg = {
      open: ['Open ' + code + '?', 'Open the class', 'btn-primary', 'Teachers can then claim it. You confirm the teacher next.', function () { return shell.call('POST', '/petitions/' + p.id + '/open', {}); }, code + ' is open for teachers.'],
      confirm: ['Confirm ' + (p.claimed_by ? p.claimed_by.name : 'the teacher') + '?', 'Confirm', 'btn-primary', 'Check their teaching load first. Then schedule the class.', function () { return shell.call('POST', '/petitions/' + p.id + '/confirm-claim', { accept: true }); }, U.dot('Teacher confirmed for ' + code)],
      decline: ['Decline this claim?', 'Decline', 'btn-danger', 'The class goes back to "open" so another teacher can claim it.', function () { return shell.call('POST', '/petitions/' + p.id + '/confirm-claim', { accept: false }); }, 'Claim declined.'],
      close: ['Close ' + code + '?', 'Close', 'btn-dark', 'The petition is finished. The scheduled class stays.', function () { return shell.call('POST', '/petitions/' + p.id + '/close', {}); }, code + ' petition closed.'],
    }[kind];
    if (kind === 'cancel') {
      return U.dialog({
        title: 'Cancel the ' + code + ' petition?', go: 'Cancel petition', goClass: 'btn-danger',
        html: '<p>It is marked "Cancelled – low demand" and the petitioners are told.</p><label class="form-label" for="dl-note">Note <span class="text-body-secondary">(optional)</span></label><input class="form-control" id="dl-note" maxlength="255">',
        run: function (body) { var n = body.querySelector('#dl-note').value.trim(); return shell.call('POST', '/petitions/' + p.id + '/cancel', n ? { note: n } : {}); },
        after: done(code + ' petition cancelled.'),
      });
    }
    if (!cfg) return;
    U.dialog({ title: cfg[0], go: cfg[1], goClass: cfg[2], html: '<p class="mb-0">' + esc(cfg[3]) + '</p>', run: cfg[4], after: done(cfg[5]) });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.charts) return;
    esc = shell.esc;
    q('[data-term]').addEventListener('change', draw);
    q('[data-list]').addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-act]');
      if (t) act(t.getAttribute('data-act'), t.getAttribute('data-id'));
    });
    load();
  });
})();
