/**
 * SPACE — Blocked dates (owner: FE-2). Page: app/Views/pages/admin/blocked-dates.php
 * Holidays (synced or by hand), admin blocks and class suspensions.
 */
(function () {
  'use strict';

  var KINDS = {
    HOLIDAY: { chip: 'HOLIDAY', text: 'Holiday', help: 'No classes. Bookings made before stay; new bookings are blocked.' },
    ADMIN: { chip: 'CLOSED', text: 'Admin block', help: 'Rooms cannot be booked (e.g. an event). Bookings made before stay.' },
    SUSPENSION: { chip: 'SUSPENDED', text: 'Class suspension', help: 'Cancels every booking it covers and tells the people affected.' },
  };

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc;
    var yearSel = document.getElementById('bd-year'), typeSel = document.getElementById('bd-type'), pastBox = document.getElementById('bd-past');
    var listBox = document.querySelector('[data-list]'), countBox = document.querySelector('[data-count]');
    var rows = [], rooms = [], grid = { from: '07:00', to: '22:00' }, seq = 0;

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    var thisYear = new Date().getFullYear();
    for (var y = thisYear - 1; y <= thisYear + 2; y++) {
      yearSel.insertAdjacentHTML('beforeend', '<option value="' + y + '"' + (y === thisYear ? ' selected' : '') + '>' + y + '</option>');
    }

    function roomLabel(id) {
      var r = rooms.filter(function (x) { return String(x.id) === String(id); })[0];
      return r ? r.code + ' · ' + r.name : 'Room #' + id;
    }
    function scopeText(b) {
      var where = b.room_id ? roomLabel(b.room_id) : 'All rooms';
      var when = b.start_time ? 'From ' + U.timeText(b.start_time) : 'Whole day';
      return when + ' · ' + where;
    }

    // ---------- List ----------
    function load() {
      var mine = ++seq, year = yearSel.value;
      var from = year + '-01-01', today = todayIso();
      if (!pastBox.checked && today > from) from = today;
      var qs = '?date_from=' + from + '&date_to=' + year + '-12-31' + (typeSel.value ? '&type=' + typeSel.value : '');
      listBox.setAttribute('aria-busy', 'true');
      shell.call('GET', '/blocked-dates' + qs).then(function (res) {
        if (mine !== seq) return;
        listBox.removeAttribute('aria-busy');
        if (!res.ok) { listBox.innerHTML = U.errorBox(U.errorText(res.error)); countBox.textContent = ''; return; }
        rows = res.data || [];
        draw();
      });
    }

    function draw() {
      countBox.textContent = rows.length + (rows.length === 1 ? ' blocked date' : ' blocked dates');
      if (!rows.length) {
        listBox.innerHTML = '<p class="sp-empty-line">No blocked dates' + (pastBox.checked ? '' : ' from today on') + ' in ' + esc(yearSel.value) +
          '. Use "Sync holidays" to bring in the public holidays.</p>';
        return;
      }
      var today = todayIso(), html = '', month = '';
      rows.forEach(function (b) {
        var m = U.dateText(b.blocked_date, { month: 'long', year: 'numeric' });
        if (m !== month) {
          html += (month ? '</div>' : '') + '<h2 class="sp-sub-title mt-3">' + esc(m) + '</h2><div class="sp-list">';
          month = m;
        }
        var k = KINDS[b.type] || { chip: 'CLOSED', text: b.type };
        var past = b.blocked_date < today;
        html += '<article class="sp-list-item sp-request' + (past ? ' is-done' : '') + '"><div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc(U.dateText(b.blocked_date, { weekday: 'short', month: 'short', day: 'numeric' })) + ' · ' + esc(b.name) + '</span>' +
          '<span class="sp-list-sub">' + esc(scopeText(b)) + ' · ' + (b.source === 'NAGER' ? 'From the holiday list' : 'Added by hand') + '</span>' +
          (b.note ? '<span class="sp-list-sub">' + esc(b.note) + '</span>' : '') +
          '</div><div class="sp-request-actions">' +
            '<span class="sp-chip" data-status="' + k.chip + '">' + esc(k.text) + '</span>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-edit="' + esc(b.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-remove="' + esc(b.id) + '">Remove</button>' +
          '</div></article>';
      });
      listBox.innerHTML = html + '</div>';
    }

    function find(id) { return rows.filter(function (r) { return String(r.id) === String(id); })[0]; }

    // ---------- Add ----------
    function timeOptions() {
      var out = '<option value="">Whole day</option>', p = grid.from.split(':'), end = grid.to.split(':');
      var t = (+p[0]) * 60 + (+p[1]), last = (+end[0]) * 60 + (+end[1]);
      for (; t < last; t += 15) {
        var v = pad(Math.floor(t / 60)) + ':' + pad(t % 60);
        out += '<option value="' + v + '">From ' + esc(U.timeText(v)) + '</option>';
      }
      return out;
    }
    function field(name, label, input, help, optional) {
      return '<div' + (name === 'name' || name === 'note' || name === 'type' ? ' class="sp-fields-wide"' : '') + '>' +
        '<label class="form-label" for="bd-f-' + name + '">' + esc(label) + (optional ? ' <span class="text-body-secondary">(optional)</span>' : '') + '</label>' +
        input + (help ? '<div class="form-text" data-help-' + name + '>' + esc(help) + '</div>' : '') +
        '<div class="invalid-feedback d-block" data-field-error="' + name + '" hidden></div></div>';
    }

    function openAdd() {
      var html = '<div class="sp-fields">' +
        field('blocked_date', 'Date', '<input class="form-control" type="date" id="bd-f-blocked_date" name="blocked_date" required min="' + todayIso() + '">') +
        field('type', 'Kind', '<select class="form-select" id="bd-f-type" name="type">' +
          Object.keys(KINDS).map(function (k) { return '<option value="' + k + '">' + esc(KINDS[k].text) + '</option>'; }).join('') + '</select>', KINDS.HOLIDAY.help) +
        field('name', 'Name', '<input class="form-control" id="bd-f-name" name="name" maxlength="150" required placeholder="e.g. Eid\'l Fitr">') +
        field('start_time', 'Time', '<select class="form-select" id="bd-f-start_time" name="start_time">' + timeOptions() + '</select>', 'Half-day blocks start at a time and last to the end of the day.') +
        field('room_id', 'Room', '<select class="form-select" id="bd-f-room_id" name="room_id"><option value="">All rooms</option>' +
          rooms.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.code + ' · ' + r.name) + '</option>'; }).join('') + '</select>') +
        field('note', 'Note', '<input class="form-control" id="bd-f-note" name="note" maxlength="255" placeholder="e.g. Proclamation No. …">', '', true) +
        '</div>' +
        '<div class="alert alert-warning mt-3 mb-0" data-suspend-warning hidden role="note"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' +
          'A class suspension <strong>cancels the bookings it covers right away</strong> and notifies everyone affected. Removing it later does not bring them back.</div>';
      U.dialog({
        title: 'Block a date', go: 'Block date', html: html,
        init: function (body) {
          var type = body.querySelector('[name="type"]'), help = body.querySelector('[data-help-type]');
          var warn = body.querySelector('[data-suspend-warning]'), go = document.querySelector('#staff-dialog [data-dialog-go]');
          type.addEventListener('change', function () {
            var s = type.value === 'SUSPENSION';
            help.textContent = KINDS[type.value].help;
            warn.hidden = !s;
            go.textContent = s ? 'Declare suspension' : 'Block date';
            go.className = 'btn ' + (s ? 'btn-danger' : 'btn-primary');
          });
          body.querySelector('[name="blocked_date"]').focus();
        },
        run: function (body) {
          var v = {};
          ['blocked_date', 'type', 'name', 'note', 'start_time', 'room_id'].forEach(function (k) {
            var val = body.querySelector('[name="' + k + '"]').value.trim();
            if (val !== '') v[k] = k === 'room_id' ? Number(val) : val;
          });
          var missing = [];
          if (!v.blocked_date) missing.push(['blocked_date', 'Pick a date.']);
          if (!v.name) missing.push(['name', 'Give it a name.']);
          if (missing.length) {
            missing.forEach(function (m) { var s = body.querySelector('[data-field-error="' + m[0] + '"]'); s.textContent = m[1]; s.hidden = false; });
            return U.stop('Fill in the fields marked in red.');
          }
          return shell.call('POST', '/blocked-dates', v);
        },
        after: function (res) {
          var d = res.data || {};
          if (d.type === 'SUSPENSION') {
            var n = Number(d.cancelled_bookings) || 0;
            shell.notice('Suspension declared. ' + (n ? n + (n === 1 ? ' booking was' : ' bookings were') + ' cancelled and the people were told.' : 'No bookings were affected.'), 'success');
          } else {
            shell.notice(d.name + ' is blocked.', 'success');
          }
          var y = String(d.blocked_date || '').slice(0, 4);
          if (y && yearSel.querySelector('option[value="' + y + '"]')) yearSel.value = y;
          load();
        },
      });
    }

    // ---------- Edit, remove ----------
    function openEdit(b) {
      U.dialog({
        title: 'Edit ' + U.dateText(b.blocked_date), go: 'Save',
        html: '<p class="small text-body-secondary">Only the name and note can change. To change the date or kind, remove it and block the date again.</p><div class="sp-fields">' +
          field('name', 'Name', '<input class="form-control" id="bd-f-name" name="name" maxlength="150" required value="' + esc(b.name) + '">') +
          field('note', 'Note', '<input class="form-control" id="bd-f-note" name="note" maxlength="255" value="' + esc(b.note || '') + '">', '', true) + '</div>',
        init: function (body) { body.querySelector('[name="name"]').focus(); },
        run: function (body) {
          var name = body.querySelector('[name="name"]').value.trim(), note = body.querySelector('[name="note"]').value.trim();
          if (!name) { var s = body.querySelector('[data-field-error="name"]'); s.textContent = 'Give it a name.'; s.hidden = false; return U.stop('Fill in the fields marked in red.'); }
          return shell.call('PUT', '/blocked-dates/' + b.id, { name: name, note: note || null });
        },
        after: function () { shell.notice('Saved.', 'success'); load(); },
      });
    }

    function openRemove(b) {
      var text = b.type === 'SUSPENSION'
        ? 'Rooms can be booked on this date again. Bookings the suspension cancelled stay cancelled.'
        : 'Rooms can be booked on this date again. It is kept in the history.';
      U.dialog({
        title: 'Remove this blocked date?', go: 'Remove', goClass: 'btn-danger',
        html: '<p class="mb-0"><strong>' + esc(U.dateText(b.blocked_date) + ' · ' + b.name) + '</strong><br>' + esc(text) + '</p>',
        run: function () { return shell.call('DELETE', '/blocked-dates/' + b.id); },
        after: function () { shell.notice('Removed ' + b.name + '.', 'success'); load(); },
      });
    }

    // ---------- Sync holidays ----------
    function openSync() {
      var y = yearSel.value;
      U.dialog({
        title: 'Sync public holidays for ' + y + '?', go: 'Sync holidays',
        html: '<p>Copies the Philippine public holidays for <strong>' + esc(y) + '</strong> from the holiday service (Nager.Date). Dates already in the list are skipped.</p>' +
          '<p class="mb-0 small text-body-secondary">Bookings made before stay. Eid\'l Fitr, Eid\'l Adha and sudden proclamations are not in the list, so add them by hand.</p>',
        run: function () {
          return shell.call('POST', '/blocked-dates/sync', { year: Number(y) }).then(function (res) {
            if (!res.ok && res.error && res.error.code === 'HOLIDAY_SERVICE_DOWN') {
              return U.stop('The holiday service cannot be reached right now. Booking still works; add the dates by hand or try again later.');
            }
            return res;
          });
        },
        after: function (res) {
          var d = res.data || {};
          shell.notice('Holidays for ' + d.year + ': ' + (d.added || 0) + ' added, ' + (d.already_there || 0) + ' already in the list.', 'success');
          load();
        },
      });
    }

    document.querySelector('[data-add]').addEventListener('click', openAdd);
    document.querySelector('[data-sync]').addEventListener('click', openSync);
    [yearSel, typeSel, pastBox].forEach(function (el) { el.addEventListener('change', load); });
    listBox.addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-edit]'))) openEdit(find(t.getAttribute('data-edit')));
      else if ((t = ev.target.closest('[data-remove]'))) openRemove(find(t.getAttribute('data-remove')));
    });

    // Rooms (for names and the add form) and the school day (for the time list), then the list.
    function loadRooms(n) {
      return shell.call('GET', '/rooms?per_page=100&page=' + n).then(function (res) {
        if (!res.ok) return;
        rooms = rooms.concat(res.data || []);
        if (n < ((res.meta && res.meta.total_pages) || 1) && n < 5) return loadRooms(n + 1);
      });
    }
    Promise.all([
      loadRooms(1),
      shell.call('GET', '/config').then(function (res) { if (res.ok && res.data.time_grid) grid = res.data.time_grid; }),
    ]).then(function () {
      rooms.sort(function (a, b) { return a.code < b.code ? -1 : 1; });
      load();
    });
  });
})();
