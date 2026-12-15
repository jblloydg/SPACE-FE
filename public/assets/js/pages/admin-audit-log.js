/**
 * SPACE — Audit log (owner: FE-2). Page: app/Views/pages/admin/audit-log.php
 * Newest first, 50 at a time ("Show older"), filters by action, person and record.
 */
(function () {
  'use strict';

  // Plain words for the actions AuditLogger writes (unknown ones are shown as they are).
  var ACTIONS = [
    ['auth.login', 'Signed in'],
    ['create', 'Created a record'], ['update', 'Changed a record'], ['delete', 'Hid or deleted a record'],
    ['user.roles', 'Changed someone\'s roles'], ['user.qr_reset', 'Made a new attendance QR'],
    ['join.request', 'Asked to join'], ['join.cancel', 'Cancelled a join request'], ['join.confirm', 'Confirmed a join request'], ['join.reject', 'Rejected a join request'],
    ['enrollment.add', 'Added a student to a class'], ['enrollment.remove', 'Removed a student from a class'],
    ['offering.claim', 'Claimed a subject'], ['offering.reassign', 'Reassigned a subject'], ['offering.unclaim', 'Gave up a subject'],
    ['slot.release', 'Turned a class off'], ['slot.release_undo', 'Turned a class back on'],
    ['slot.change', 'Moved a class or put it online'], ['slot.change_undo', 'Undid a move or online class'],
    ['slot.overwrite', 'Overwrote a room'], ['slot.overwrite_undo', 'Undid an overwrite'],
    ['reservation.create', 'Booked a room'], ['reservation.status', 'Changed a booking\'s status'],
    ['queue.join', 'Joined a queue'], ['queue.promote', 'Got a slot from the queue'], ['queue.cancel', 'Left a queue'],
    ['approval', 'Approved or rejected a request'], ['petition', 'Changed a petition'],
    ['attendance.room_used', 'Set the room used for attendance'], ['attendance.qr_scan', 'Scanned an attendance QR'],
    ['blocked_date', 'Blocked a date'], ['setting.update', 'Changed a setting'],
    ['api_key.create', 'Made an API key'], ['api_key.revoke', 'Revoked an API key'],
    ['integration', 'Used an outside service'],
  ];
  var TYPES = ['user', 'term', 'section', 'subject', 'offering', 'meeting_slot', 'join_request', 'enrollment', 'room', 'reservation', 'overwrite',
    'attendance_session', 'petition', 'announcement', 'blocked_date', 'setting', 'api_key', 'import', 'export', 'integration'];
  var PER_PAGE = 50;

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc, label = {};
    ACTIONS.forEach(function (a) { label[a[0]] = a[1]; });
    var actionSel = document.getElementById('al-action'), actorSel = document.getElementById('al-actor');
    var typeSel = document.getElementById('al-type'), idInput = document.getElementById('al-id');
    var listBox = document.querySelector('[data-list]'), countBox = document.querySelector('[data-count]'), moreBtn = document.querySelector('[data-more]');
    var rows = [], page = 1, seq = 0, timer = null;

    actionSel.insertAdjacentHTML('beforeend', ACTIONS.map(function (a) { return '<option value="' + esc(a[0]) + '">' + esc(a[1]) + '</option>'; }).join(''));
    typeSel.insertAdjacentHTML('beforeend', TYPES.map(function (t) { return '<option value="' + t + '">' + esc(t.replace(/_/g, ' ')) + '</option>'; }).join(''));

    function when(ts) {
      var p = String(ts || '').split(' ');
      return U.dateText(p[0], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + (p[1] ? ', ' + U.timeText(p[1]) : '');
    }
    function valueText(v) {
      if (v === null || v === undefined || v === '') return '—';
      if (typeof v === 'boolean') return v ? 'yes' : 'no';
      if (typeof v === 'object') return JSON.stringify(v);
      return String(v);
    }
    function detailsText(d) {
      if (d === null || d === undefined) return '';
      if (typeof d !== 'object') return String(d);
      var parts = Object.keys(d).map(function (k) { return k.replace(/_/g, ' ') + ': ' + valueText(d[k]); });
      var text = parts.join(' · ');
      return text.length > 240 ? text.slice(0, 237) + '…' : text;
    }

    function query(p) {
      var q = ['per_page=' + PER_PAGE, 'page=' + p];
      if (actionSel.value) q.push('action=' + encodeURIComponent(actionSel.value));
      if (actorSel.value) q.push('actor_id=' + encodeURIComponent(actorSel.value));
      if (typeSel.value) q.push('entity_type=' + encodeURIComponent(typeSel.value));
      var id = idInput.value.trim();
      if (/^\d+$/.test(id)) q.push('entity_id=' + id);
      return '?' + q.join('&');
    }

    function load(more) {
      var mine = ++seq;
      page = more ? page + 1 : 1;
      if (!more) listBox.setAttribute('aria-busy', 'true');
      moreBtn.disabled = true;
      shell.call('GET', '/audit-logs' + query(page)).then(function (res) {
        if (mine !== seq) return;
        listBox.removeAttribute('aria-busy');
        moreBtn.disabled = false;
        if (!res.ok) { listBox.innerHTML = U.errorBox(U.errorText(res.error)); moreBtn.hidden = true; countBox.textContent = ''; return; }
        var got = res.data || [];
        rows = more ? rows.concat(got) : got;
        moreBtn.hidden = got.length < PER_PAGE;
        draw();
      });
    }

    function draw() {
      countBox.textContent = rows.length ? 'Showing the newest ' + rows.length + (rows.length === 1 ? ' entry' : ' entries') : '';
      if (!rows.length) { listBox.innerHTML = '<p class="sp-empty-line">Nothing recorded with these filters.</p>'; return; }
      var day = '', html = '';
      rows.forEach(function (r) {
        var d = String(r.created_at || '').slice(0, 10);
        if (d !== day) {
          html += (day ? '</ol>' : '') + '<h2 class="sp-sub-title mt-3">' + esc(U.dateText(d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })) + '</h2><ol class="sp-audit-list">';
          day = d;
        }
        var what = label[r.action] || r.action;
        var target = r.entity_type ? r.entity_type.replace(/_/g, ' ') + (r.entity_id ? ' #' + r.entity_id : '') : '';
        var details = detailsText(r.details);
        html += '<li class="sp-audit-item">' +
          '<span class="sp-audit-time">' + esc(U.timeText(String(r.created_at).split(' ')[1])) + '</span>' +
          '<div class="sp-audit-main"><span class="sp-list-title">' + esc(r.actor_name || 'SPACE (automatic)') + ' · ' + esc(what) + '</span>' +
            (target ? '<span class="sp-list-sub">' + esc(target) + '</span>' : '') +
            (details ? '<span class="sp-list-sub sp-audit-details">' + esc(details) + '</span>' : '') +
            '<span class="sp-list-sub sp-audit-meta" title="' + esc(r.user_agent || '') + '">' + esc(r.action) + (r.ip_address ? ' · ' + esc(r.ip_address) : '') + ' · ' + esc(when(r.created_at)) + '</span>' +
          '</div></li>';
      });
      listBox.innerHTML = html + '</ol>';
    }

    [actionSel, actorSel, typeSel].forEach(function (el) { el.addEventListener('change', function () { load(false); }); });
    idInput.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { load(false); }, 300); });
    moreBtn.addEventListener('click', function () { load(true); });

    // Everyone who can appear as the person who did it (disabled accounts too).
    function loadUsers(n, all) {
      return shell.call('GET', '/users?per_page=100&page=' + n).then(function (res) {
        if (!res.ok) return all;
        all = all.concat(res.data || []);
        return n < ((res.meta && res.meta.total_pages) || 1) && n < 10 ? loadUsers(n + 1, all) : all;
      });
    }
    loadUsers(1, []).then(function (users) {
      users.sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      actorSel.insertAdjacentHTML('beforeend', users.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(U.listName(u)) + '</option>'; }).join(''));
    });
    load(false);
  });
})();
