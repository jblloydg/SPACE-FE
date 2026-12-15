/**
 * SPACE — Room page (owner: FE-1). Page: app/Views/pages/app/room.php   (/app/room?id=…&date=…&days=1|7)
 * ------------------------------------------------------------------
 *   - GET  /api/v1/rooms/{id}                         details + photos
 *   - GET  /api/v1/rooms/{id}/schedule?date=&days=    [{date, day_name, blocked[], items[], queue[], free[]}]
 *       item: kind CLASS|RESERVATION, start_time, end_time, status, label, holder_label, note, meet_link, uses_room
 *   - POST /api/v1/me/recent-rooms {"room_id"}        remembers this room in the cookie
 * The chosen date and view stay in the address, so the page can be shared or reloaded.
 */
(function () {
  'use strict';

  var shell, esc;
  var roomId = null, days = 1, date = null;
  var hasPage = {};
  var TYPE = { CLASSROOM: 'Classroom', LABORATORY: 'Laboratory' };
  var RES_STATUS = { PENDING: 'Waiting for approval', APPROVED: 'Booked', OVERWRITTEN: 'Overwritten', COMPLETED: 'Done' };
  var CLASS_STATUS = { ONLINE: 'Online', MOVED: 'Moved', RELEASED: 'No class', WAITING_ROOM: 'Waiting for room', OVERWRITTEN: 'Overwritten', HOLIDAY: 'Holiday', SUSPENDED: 'Suspended' };

  function q(sel) { return document.querySelector(sel); }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function timeText(t) {
    t = String(t || '').slice(0, 5);
    var h = +t.slice(0, 2), m = t.slice(3);
    return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM'));
  }
  function range(a, b) { return timeText(a) + ' – ' + timeText(b); }

  function setUrl() {
    var u = new URL(location.href);
    u.searchParams.set('id', roomId); u.searchParams.set('date', date);
    if (days === 7) u.searchParams.set('days', '7'); else u.searchParams.delete('days');
    history.replaceState(null, '', u.toString());
  }

  // ---------- room details ----------
  function loadRoom() {
    return shell.call('GET', '/rooms/' + encodeURIComponent(roomId)).then(function (res) {
      if (!res.ok) {
        q('[data-room-body]').hidden = true;
        q('[data-room-error]').innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-door-closed" aria-hidden="true"></i>' +
          '<strong>' + esc(res.error.message || 'Room not found') + '</strong><a href="' + esc(base() + '/app/rooms') + '">Back to the room finder</a></div></div>';
        return;
      }
      var r = res.data;
      document.title = r.code + ' · S.P.A.C.E';
      q('[data-room-title]').textContent = r.code + ' · ' + r.name;
      q('[data-room-facts]').innerHTML =
        '<dt>Type</dt><dd>' + esc(TYPE[r.room_type] || r.room_type || '—') + '</dd>' +
        '<dt>Seats</dt><dd>' + esc(r.capacity || '—') + '</dd>' +
        '<dt>Where</dt><dd>' + esc([r.building, r.floor ? 'Floor ' + r.floor : ''].filter(Boolean).join(' · ') || '—') + '</dd>' +
        (r.notes ? '<dt>Notes</dt><dd>' + esc(r.notes) + '</dd>' : '');
      var photos = r.photos || [];
      q('[data-room-photos]').innerHTML = photos.length
        ? '<div class="sp-room-photos">' + photos.map(function (p) {
            var src = p.url || (p.file_path ? base() + '/' + p.file_path : '');
            return src ? '<figure><img src="' + esc(src) + '" alt="' + esc(p.caption || r.code) + '" loading="lazy">' +
              (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>' : '';
          }).join('') + '</div>'
        : '<div class="sp-room-nophoto"><i class="bi bi-image" aria-hidden="true"></i> No photos yet</div>';
      // Mayors get a shortcut to their room request form (other roles book rooms from their own pages).
      if (hasPage['mayor/rooms']) {
        shell.call('GET', '/me').then(function (me) {
          var roles = me.ok ? (me.data.roles || []).map(function (x) { return x.code; }) : [];
          if (roles.indexOf('MAYOR') < 0) return;
          q('[data-room-actions]').innerHTML = '<a class="btn btn-primary" href="' + esc(base() + '/mayor/rooms?room=' + r.id + '&date=' + date) + '">' +
            '<i class="bi bi-calendar-plus" aria-hidden="true"></i> Request this room</a>';
        });
      }
      // Remember it for "Recently viewed" (cookie). Not important enough to bother the user if it fails.
      shell.call('POST', '/me/recent-rooms', { room_id: Number(roomId) });
    });
  }

  // ---------- schedule ----------
  function rowItem(it) {
    var off = it.uses_room === false;          // online / released / moved away: the room is not used
    var chip = '';
    if (it.kind === 'RESERVATION') {
      chip = '<span class="sp-chip" data-status="' + esc(it.status) + '">' + esc(RES_STATUS[it.status] || it.status) + '</span>';
    } else if (CLASS_STATUS[it.status]) {
      chip = '<span class="sp-chip" data-status="' + esc(it.status) + '">' + esc(CLASS_STATUS[it.status]) + '</span>';
    }
    var kind = it.kind === 'RESERVATION' ? 'Booking' : 'Class';
    var title = it.status === 'RELEASED' ? 'Available' : it.label;
    var note = it.status === 'RELEASED' ? "There's no class in this hour." : (it.note || '');
    if (it.overwrite && it.overwrite.scheduled && it.overwrite.scheduled.name) note = (note ? note + ' · ' : '') + 'Scheduled · ' + it.overwrite.scheduled.name;
    return '<li class="sp-slot' + (off ? ' is-off' : '') + (it.kind === 'RESERVATION' ? ' is-booking' : '') + '">' +
      '<span class="sp-slot-time">' + esc(range(it.start_time, it.end_time)) + '</span>' +
      '<span class="sp-slot-main">' +
        '<span class="sp-slot-title"><span class="sp-slot-kind">' + kind + '</span> ' + esc(title || '') + '</span>' +
        (it.holder_label && it.status !== 'RELEASED' ? '<span class="sp-slot-sub">' + esc(it.holder_label) + '</span>' : '') +
        (note ? '<span class="sp-slot-sub">' + esc(note) + '</span>' : '') +
        (off && it.status !== 'RELEASED' ? '<span class="sp-slot-sub">The room is free at this time.</span>' : '') +
      '</span>' + chip +
    '</li>';
  }
  function rowFree(f) {
    return '<li class="sp-slot is-free"><span class="sp-slot-time">' + esc(range(f.from, f.to)) + '</span>' +
      '<span class="sp-slot-main"><span class="sp-slot-title"><i class="bi bi-check-circle" aria-hidden="true"></i> Free</span></span></li>';
  }

  function dayHtml(d, showHead) {
    var today = iso(new Date());
    var rows = [];
    (d.items || []).forEach(function (it) { rows.push({ at: it.start_time, html: rowItem(it) }); });
    (d.free || []).forEach(function (f) { rows.push({ at: f.from, html: rowFree(f) }); });
    rows.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    var head = showHead ? '<h3 class="sp-day-head">' + esc(d.day_name || parse(d.date).toLocaleDateString('en-US', { weekday: 'long' })) +
      ' <span class="sp-day-date">' + esc(parse(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + '</span>' +
      (d.date === today ? ' <span class="sp-chip" data-status="NEXT">Today</span>' : '') + '</h3>' : '';
    var blocked = (d.blocked || []).map(function (b) {
      return '<div class="sp-room-blocked"><i class="bi bi-calendar-x" aria-hidden="true"></i> ' +
        esc((b.name || b.type) + (b.type === 'SUSPENSION' ? ' · classes suspended' : '')) + '</div>';
    }).join('');
    var queue = (d.queue || []).length ? '<div class="sp-room-queue"><strong>Queue</strong><ul>' + d.queue.map(function (x) {
      return '<li>' + esc((x.start_time ? range(x.start_time, x.end_time) + ' · ' : '') + (x.holder_label || x.label || (x.name ? 'Queue · ' + x.name : 'Waiting'))) + '</li>';
    }).join('') + '</ul></div>' : '';
    var body = rows.length ? '<ul class="sp-slots">' + rows.map(function (r) { return r.html; }).join('') + '</ul>'
      : (blocked ? '' : '<p class="sp-day-empty">Nothing on this day.</p>');
    return '<section class="sp-room-day' + (d.date === today ? ' is-today' : '') + '">' + head + blocked + body + queue + '</section>';
  }

  function loadSchedule() {
    setUrl();
    q('[data-date]').value = date;
    var box = q('[data-schedule]');
    box.setAttribute('aria-busy', 'true');
    shell.call('GET', '/rooms/' + encodeURIComponent(roomId) + '/schedule?date=' + encodeURIComponent(date) + '&days=' + days).then(function (res) {
      box.removeAttribute('aria-busy');
      if (!res.ok) { box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load the schedule.') + '</div>'; return; }
      var list = res.data || [];
      box.innerHTML = days === 1
        ? (list[0] ? '<p class="sp-room-daytitle">' + esc(parse(list[0].date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) + '</p>' + dayHtml(list[0], false) : '')
        : '<div class="sp-room-week">' + list.map(function (d) { return dayHtml(d, true); }).join('') + '</div>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    try { JSON.parse(document.body.getAttribute('data-pages') || '[]').forEach(function (p) { hasPage[p] = true; }); } catch (e) { /* none */ }
    var sp = new URLSearchParams(location.search);
    roomId = sp.get('id');
    date = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('date') || '') ? sp.get('date') : iso(new Date());
    days = sp.get('days') === '7' ? 7 : 1;
    document.querySelectorAll('[data-days]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-days') === days)); });

    if (!roomId || !/^\d+$/.test(roomId)) {
      q('[data-room-body]').hidden = true;
      q('[data-room-error]').innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-door-closed" aria-hidden="true"></i>' +
        '<strong>Which room?</strong><a href="' + esc(base() + '/app/rooms') + '">Pick one in the room finder</a></div></div>';
      return;
    }
    loadRoom();
    loadSchedule();

    document.querySelectorAll('[data-days]').forEach(function (b) {
      b.addEventListener('click', function () {
        days = +b.getAttribute('data-days');
        document.querySelectorAll('[data-days]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        loadSchedule();
      });
    });
    document.querySelectorAll('[data-step]').forEach(function (b) {
      b.addEventListener('click', function () { date = addDays(date, +b.getAttribute('data-step') * days); loadSchedule(); });
    });
    q('[data-today]').addEventListener('click', function () { date = iso(new Date()); loadSchedule(); });
    q('[data-date]').addEventListener('change', function () { if (this.value) { date = this.value; loadSchedule(); } });
  });
})();
