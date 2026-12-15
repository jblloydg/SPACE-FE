/**
 * SPACE — Approvals inbox (owner: FE-2). Page: app/Views/pages/program-head/approvals.php
 *   GET  /approvals -> {reservations, overwrite_requests, petitions_to_open, petition_claims}
 *   POST /reservations/{id}/approve|reject {"note"?}
 *   POST /petitions/{id}/open
 *   POST /petitions/{id}/confirm-claim {"accept"}
 */
(function () {
  'use strict';

  var shell, U, esc, data = null;
  function q(sel) { return document.querySelector(sel); }

  function load() {
    shell.call('GET', '/approvals').then(function (res) {
      var box = q('[data-inbox]');
      if (!res.ok) { box.innerHTML = U.errorBox(U.errorText(res.error)); return; }
      data = res.data;
      var rooms = data.reservations || [], toOpen = data.petitions_to_open || [], claims = data.petition_claims || [];
      if (!rooms.length && !toOpen.length && !claims.length) {
        box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-check2-circle" aria-hidden="true"></i><strong>Nothing is waiting for you</strong>New requests show here.</div></div>';
        return;
      }
      box.innerHTML =
        card('Room requests', 'Bookings that need your approval', rooms, function (r) {
          return item(esc((r.room ? r.room.code : 'Room') + ' · ' + U.dateText(r.date, { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' + U.timeText(r.start_time) + ' – ' + U.timeText(r.end_time)),
            [(r.type_label || r.type) + (r.section_code ? ' · ' + r.section_code : '') + (r.subject_code ? ' · ' + r.subject_code : ''), r.holder ? 'Asked by ' + r.holder.name : '', r.purpose],
            '<button type="button" class="btn btn-primary btn-sm" data-room="approve" data-id="' + esc(r.id) + '">Approve</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-room="reject" data-id="' + esc(r.id) + '">Reject</button>');
        }) +
        card('Petitions with enough signatures', 'Open the class so teachers can claim it', toOpen, function (p) {
          return item(esc(p.subject_code), [p.signatures + ' students signed · needs ' + p.min_required],
            '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/program-head/petitions') + '">Details</a>' +
            '<button type="button" class="btn btn-primary btn-sm" data-open="' + esc(p.id) + '">Open the class</button>');
        }) +
        card('Teachers who claimed a petition class', 'Confirm the teacher (check their teaching load)', claims, function (c) {
          return item(esc(c.subject_code), ['Claimed by ' + (c.teacher || 'a teacher')],
            '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/program-head/faculty-load') + '">Teaching load</a>' +
            '<button type="button" class="btn btn-primary btn-sm" data-claim="yes" data-id="' + esc(c.id) + '">Confirm</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-claim="no" data-id="' + esc(c.id) + '">Decline</button>');
        });
    });
  }

  function card(title, hint, list, render) {
    if (!list.length) return '';
    return '<section class="sp-card"><div class="sp-card-head"><h2>' + esc(title) + ' <span class="badge text-bg-secondary">' + list.length + '</span></h2>' +
      '<span class="sp-hint">' + esc(hint) + '</span></div><div class="sp-list">' + list.map(render).join('') + '</div></section>';
  }
  function item(titleHtml, lines, actions) {
    return '<article class="sp-list-item sp-request"><div class="sp-list-main"><span class="sp-list-title">' + titleHtml + '</span>' +
      lines.filter(Boolean).map(function (l) { return '<span class="sp-list-sub">' + esc(l) + '</span>'; }).join('') +
      '</div><div class="sp-request-actions">' + actions + '</div></article>';
  }
  function find(list, id) { return (data[list] || []).filter(function (x) { return String(x.id) === String(id); })[0]; }

  function decideRoom(kind, id) {
    var r = find('reservations', id);
    if (!r) return;
    var yes = kind === 'approve';
    U.dialog({
      title: yes ? 'Approve this room request?' : 'Reject this room request?', go: yes ? 'Approve' : 'Reject', goClass: yes ? 'btn-primary' : 'btn-danger',
      html: '<p class="mb-2"><strong>' + esc((r.room ? r.room.code : '') + ' · ' + U.dateText(r.date, { weekday: 'long', month: 'long', day: 'numeric' })) + '</strong><br>' +
        esc(U.timeText(r.start_time) + ' – ' + U.timeText(r.end_time) + ' · ' + (r.type_label || r.type)) + '<br>' + esc((r.holder ? r.holder.name : '') + ' · ' + (r.purpose || '')) + '</p>' +
        '<label class="form-label" for="dl-note">Note to them <span class="text-body-secondary">(optional)</span></label><input class="form-control" id="dl-note" maxlength="255">',
      run: function (body) { var n = body.querySelector('#dl-note').value.trim(); return shell.call('POST', '/reservations/' + r.id + '/' + kind, n ? { note: n } : {}); },
      after: function () { shell.notice(yes ? 'Room request approved.' : 'Room request rejected.', 'success'); load(); },
    });
  }
  function openPetition(id) {
    var p = find('petitions_to_open', id);
    if (!p) return;
    U.dialog({
      title: 'Open the ' + p.subject_code + ' class?', go: 'Open the class',
      html: '<p class="mb-0">' + esc(p.signatures) + ' students signed (needs ' + esc(p.min_required) + '). Teachers can then claim it; you confirm the teacher and schedule it.</p>',
      run: function () { return shell.call('POST', '/petitions/' + p.id + '/open', {}); },
      after: function () { shell.notice(p.subject_code + ' is open for teachers to claim.', 'success'); load(); },
    });
  }
  function decideClaim(yes, id) {
    var c = find('petition_claims', id);
    if (!c) return;
    U.dialog({
      title: yes ? 'Confirm ' + (c.teacher || 'the teacher') + '?' : 'Decline this claim?', go: yes ? 'Confirm' : 'Decline', goClass: yes ? 'btn-primary' : 'btn-danger',
      html: '<p class="mb-0">' + esc(c.subject_code) + ' · claimed by ' + esc(c.teacher || '') + '. ' +
        (yes ? 'Next, schedule the class under Petitions.' : 'The class goes back to "open" so another teacher can claim it.') + '</p>',
      run: function () { return shell.call('POST', '/petitions/' + c.id + '/confirm-claim', { accept: yes }); },
      after: function () { shell.notice(yes ? 'Teacher confirmed. Schedule the class next.' : 'Claim declined.', 'success'); load(); },
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    q('[data-refresh]').addEventListener('click', load);
    q('[data-inbox]').addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-room]'))) decideRoom(t.getAttribute('data-room'), t.getAttribute('data-id'));
      else if ((t = ev.target.closest('[data-open]'))) openPetition(t.getAttribute('data-open'));
      else if ((t = ev.target.closest('[data-claim]'))) decideClaim(t.getAttribute('data-claim') === 'yes', t.getAttribute('data-id'));
    });
    load();
  });
})();
