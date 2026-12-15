/**
 * SPACE — Vacant Room Finder (owner: FE-1). Page: app/Views/pages/app/rooms.php
 * ------------------------------------------------------------------
 *   - GET /api/v1/rooms/vacant?at=&duration=&capacity=&room_type=   (no "at" = now)
 *       data[]: code, name, building, floor, capacity, room_type, notes, free_from, free_until
 *       meta: date, from, to
 *   - GET /api/v1/config         time_grid for the 15-minute "From" list
 *   - GET /api/v1/me + /rooms     recently viewed rooms (cookie last_viewed_rooms)
 * Searches again by itself whenever a filter changes.
 */
(function () {
  'use strict';

  var shell, esc;
  var when = 'now';
  var timer = null, seq = 0;

  function q(sel) { return document.querySelector(sel); }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }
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
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
  var TYPE = { CLASSROOM: 'Classroom', LABORATORY: 'Laboratory' };

  function search() {
    clearTimeout(timer);
    timer = setTimeout(run, 250);
  }

  function run() {
    var params = ['duration=' + encodeURIComponent(q('#finder-duration').value)];
    var cap = parseInt(q('#finder-capacity').value, 10);
    if (cap > 0) params.push('capacity=' + cap);
    if (q('#finder-type').value) params.push('room_type=' + encodeURIComponent(q('#finder-type').value));
    if (when === 'later') {
      var d = q('#finder-date').value, t = q('#finder-time').value;
      if (!d || !t) return;
      params.push('at=' + encodeURIComponent(d + 'T' + t));
    }
    var mySeq = ++seq;
    var box = q('[data-results]');
    box.setAttribute('aria-busy', 'true');
    shell.call('GET', '/rooms/vacant?' + params.join('&')).then(function (res) {
      if (mySeq !== seq) return;
      box.removeAttribute('aria-busy');
      if (!res.ok) {
        q('[data-summary]').textContent = '';
        box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(errorText(res.error)) + '</div>';
        return;
      }
      var m = res.meta || {};
      var list = res.data || [];
      q('[data-summary]').textContent = list.length + (list.length === 1 ? ' room is' : ' rooms are') + ' free ' +
        (when === 'now' ? 'now' : 'on ' + dateText(m.date)) + ', ' + timeText(m.from) + ' – ' + timeText(m.to) + '.';
      if (!list.length) {
        box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-door-closed" aria-hidden="true"></i>' +
          '<strong>No free room for that time</strong>Try a shorter time, fewer seats, or another hour.</div></div>';
        return;
      }
      box.innerHTML = list.map(card).join('');
    });
  }

  function errorText(err) {
    var f = err.fields || {};
    var k = Object.keys(f);
    return k.length ? k.map(function (x) { return [].concat(f[x]).join(' '); }).join(' ') : (err.message || 'Could not search.');
  }

  function card(r) {
    var where = [r.building, r.floor ? 'Floor ' + r.floor : ''].filter(Boolean).join(' · ');
    return '<a class="sp-room-card" href="' + esc(base() + '/app/room?id=' + encodeURIComponent(r.id)) + '">' +
      '<div class="sp-room-top"><span class="sp-room-code">' + esc(r.code) + '</span>' +
        '<span class="sp-chip" data-status="APPROVED"><i class="bi bi-check2" aria-hidden="true"></i> Free</span></div>' +
      '<span class="sp-room-name">' + esc(r.name) + '</span>' +
      '<span class="sp-room-free">Free ' + esc(timeText(r.free_from)) + ' – ' + esc(timeText(r.free_until)) + '</span>' +
      '<ul class="sp-room-facts">' +
        '<li><i class="bi bi-people" aria-hidden="true"></i> ' + esc(r.capacity || '?') + ' seats</li>' +
        '<li><i class="bi bi-' + (r.room_type === 'LABORATORY' ? 'pc-display' : 'easel') + '" aria-hidden="true"></i> ' + esc(TYPE[r.room_type] || r.room_type) + '</li>' +
        (where ? '<li><i class="bi bi-geo-alt" aria-hidden="true"></i> ' + esc(where) + '</li>' : '') +
      '</ul>' +
      (r.notes ? '<span class="sp-room-notes">' + esc(r.notes) + '</span>' : '') +
      '<span class="sp-room-go">See schedule <i class="bi bi-chevron-right" aria-hidden="true"></i></span>' +
    '</a>';
  }

  function loadRecent() {
    Promise.all([shell.call('GET', '/me'), shell.call('GET', '/rooms?per_page=100')]).then(function (r) {
      if (!r[0].ok || !r[1].ok) return;
      var ids = (r[0].data.preferences && r[0].data.preferences.last_viewed_rooms) || [];
      var byId = {};
      (r[1].data || []).forEach(function (room) { byId[room.id] = room; });
      var rooms = ids.map(function (id) { return byId[id]; }).filter(Boolean);
      if (!rooms.length) return;
      q('[data-recent-list]').innerHTML = rooms.map(function (room) {
        return '<a class="sp-recent-chip" href="' + esc(base() + '/app/room?id=' + room.id) + '">' + esc(room.code) + '</a>';
      }).join('');
      q('[data-recent]').hidden = false;
    });
  }

  function loadTimes() {
    return shell.call('GET', '/config').then(function (res) {
      var g = (res.ok && res.data.time_grid) || { from: '07:00', to: '22:00', step_minutes: 15 };
      var toMin = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); };
      var html = '';
      for (var m = toMin(g.from); m < toMin(g.to); m += g.step_minutes || 15) {
        var t = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
        html += '<option value="' + t + '">' + timeText(t) + '</option>';
      }
      q('#finder-time').innerHTML = html;
      // Start at the next quarter hour (or the first step)
      var now = new Date(), next = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
      var pick = String(Math.floor(next / 60)).padStart(2, '0') + ':' + String(next % 60).padStart(2, '0');
      if (q('#finder-time option[value="' + pick + '"]')) q('#finder-time').value = pick;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    q('#finder-date').value = todayIso();
    q('#finder-date').min = todayIso();
    loadTimes();
    loadRecent();
    run();

    document.querySelectorAll('[data-when]').forEach(function (b) {
      b.addEventListener('click', function () {
        when = b.getAttribute('data-when');
        document.querySelectorAll('[data-when]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        document.querySelectorAll('[data-later]').forEach(function (x) { x.hidden = when !== 'later'; });
        run();
      });
    });
    ['#finder-date', '#finder-time', '#finder-duration', '#finder-type'].forEach(function (s) { q(s).addEventListener('change', search); });
    q('#finder-capacity').addEventListener('input', search);
    q('[data-finder]').addEventListener('submit', function (e) { e.preventDefault(); run(); });
    // "Now" changes every minute: refresh the list while the page stays open.
    setInterval(function () { if (when === 'now') run(); }, 60 * 1000);
  });
})();
