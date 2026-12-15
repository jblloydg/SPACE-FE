/**
 * SPACE — Petition classes for teachers (owner: FE-2). Page: app/Views/pages/faculty/petitions.php
 * ------------------------------------------------------------------
 *   GET  /api/v1/me                     my id
 *   GET  /api/v1/petitions?per_page=100 every petition (subject {code,title}, term {label}, kind, status,
 *                                       signature_count, min_required, progress, claimed_by {id,name}, claim_confirmed)
 *   POST /api/v1/petitions/{id}/claim   first claim wins; then the Program Head confirms it
 * Statuses (CLAUDE.md §4.12): OPEN → THRESHOLD_REACHED → OPENED → FACULTY_ASSIGNED → SCHEDULED → CLOSED / CANCELLED.
 */
(function () {
  'use strict';

  var shell, esc, meId = null, petitions = [], claiming = null, modal;
  var STATUS = {
    OPEN: 'Collecting signatures', THRESHOLD_REACHED: 'Enough signatures', OPENED: 'Open for teachers',
    FACULTY_ASSIGNED: 'Teacher confirmed', SCHEDULED: 'Scheduled', CLOSED: 'Closed', CANCELLED: 'Cancelled – low demand',
  };
  var KIND = { SUMMER: 'Summer class', REGULAR: 'Petitioned class (regular term)' };

  function q(sel) { return document.querySelector(sel); }
  function isMine(p) { return p.claimed_by && String(p.claimed_by.id) === String(meId); }
  function subject(p) { return p.subject ? p.subject.code + ' · ' + p.subject.title : 'Subject'; }
  function chip(p) {
    // An opened class that a teacher already claimed waits for the Program Head: say "Claimed", not "Open for teachers".
    if (p.status === 'OPENED' && p.claimed_by && !p.claim_confirmed) return '<span class="sp-chip" data-status="PENDING">Claimed</span>';
    return '<span class="sp-chip" data-status="' + esc(p.status) + '">' + esc(STATUS[p.status] || p.status) + '</span>';
  }

  function meter(p) {
    var pct = Math.max(0, Math.min(100, Number(p.progress) || 0));
    return '<div class="sp-pt-meter" role="img" aria-label="' + esc(p.signature_count + ' of ' + p.min_required + ' signatures needed') + '">' +
      '<span style="width:' + pct + '%"></span></div>' +
      '<span class="sp-list-sub">' + esc(p.signature_count + (Number(p.signature_count) === 1 ? ' student' : ' students') + ' · needs ' + p.min_required) + '</span>';
  }

  function row(p, action) {
    return '<article class="sp-list-item sp-request">' +
      '<div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(subject(p)) + '</span>' +
        '<span class="sp-list-sub">' + esc((KIND[p.kind] || p.kind) + (p.term && p.term.label ? ' · ' + p.term.label : '')) + '</span>' +
        meter(p) +
        (p.claimed_by && !isMine(p) ? '<span class="sp-res-who">Claimed by ' + esc(p.claimed_by.name) + '</span>' : '') +
        (p.status_note ? '<p class="sp-request-note">' + esc(p.status_note) + '</p>' : '') +
      '</div>' +
      '<div class="sp-request-actions">' + chip(p) + (action || '') + '</div>' +
    '</article>';
  }

  function list(items, empty, actionFor) {
    return items.length ? '<div class="sp-list">' + items.map(function (p) { return row(p, actionFor ? actionFor(p) : ''); }).join('') + '</div>'
      : '<p class="sp-empty-line">' + empty + '</p>';
  }

  function load() {
    return Promise.all([meId === null ? shell.call('GET', '/me') : Promise.resolve(null), shell.call('GET', '/petitions?per_page=100')]).then(function (r) {
      if (r[0]) { if (r[0].ok) meId = r[0].data.id; }
      if (!r[1].ok) {
        q('[data-open]').innerHTML = '<div class="alert alert-danger mb-0" role="alert">' + esc(r[1].error.message || 'Could not load the petitions.') + '</div>';
        return;
      }
      petitions = r[1].data || [];
      draw();
    });
  }

  function draw() {
    var open = petitions.filter(function (p) { return p.status === 'OPENED' && !p.claimed_by; });
    var mine = petitions.filter(isMine);
    var other = petitions.filter(function (p) { return open.indexOf(p) < 0 && mine.indexOf(p) < 0; });
    q('[data-open-count]').textContent = open.length ? open.length + (open.length === 1 ? ' class' : ' classes') : '';
    q('[data-open]').innerHTML = list(open, 'No petition class is open for teachers right now. The Program Head opens one when enough students sign.', function (p) {
      return '<button type="button" class="btn btn-primary btn-sm" data-claim="' + esc(p.id) + '"><i class="bi bi-hand-index" aria-hidden="true"></i> Claim</button>';
    });
    q('[data-mine]').innerHTML = list(mine, 'You have not claimed a petition class.', function (p) {
      if (p.status === 'OPENED' && !p.claim_confirmed) return '<span class="sp-pt-wait"><i class="bi bi-hourglass-split" aria-hidden="true"></i> Waiting for the Program Head to confirm</span>';
      if (p.status === 'FACULTY_ASSIGNED') return '<span class="sp-pt-wait"><i class="bi bi-calendar-plus" aria-hidden="true"></i> The Program Head schedules it next</span>';
      return '';
    });
    q('[data-other]').innerHTML = list(other, 'No other petitions this term.');
  }

  function startClaim(id) {
    var p = petitions.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!p) return;
    claiming = p;
    q('[data-modal-body]').innerHTML = '<p class="mb-2"><strong>' + esc(subject(p)) + '</strong><br>' +
      esc((KIND[p.kind] || p.kind) + (p.term && p.term.label ? ' · ' + p.term.label : '') + ' · ' + p.signature_count + ' students') + '</p>' +
      '<p class="small text-body-secondary mb-0">The first teacher to claim it gets it. The Program Head then confirms your claim (your teaching load is checked) and schedules the class into a room. The students who petitioned are told.</p>';
    q('[data-modal-status]').textContent = '';
    q('[data-modal-go]').disabled = false;
    modal.show();
  }

  function confirmClaim() {
    if (!claiming) return;
    var p = claiming, go = q('[data-modal-go]');
    go.disabled = true;
    shell.call('POST', '/petitions/' + p.id + '/claim', {}).then(function (res) {
      go.disabled = false;
      if (!res.ok) {
        if (res.error.code === 'ALREADY_CLAIMED' || res.error.code === 'CONFLICT') {
          modal.hide();
          shell.notice(res.error.message || 'Another teacher claimed it first.', 'warning');
          load();
          return;
        }
        q('[data-modal-status]').textContent = res.error.message || 'Could not claim it.';
        return;
      }
      claiming = null;
      modal.hide();
      shell.notice('You claimed ' + (p.subject ? p.subject.code : 'the class') + '. It now waits for the Program Head to confirm.', 'success');
      load();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    modal = bootstrap.Modal.getOrCreateInstance(q('#pt-modal'));
    q('#pt-modal').addEventListener('hidden.bs.modal', function () { claiming = null; });
    q('[data-modal-go]').addEventListener('click', confirmClaim);
    q('[data-open]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-claim]');
      if (b) startClaim(b.getAttribute('data-claim'));
    });
    load();
  });
})();
