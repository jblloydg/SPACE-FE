/**
 * SPACE — Mayor: Join requests (owner: FE-1). Page: app/Views/pages/mayor/dashboard.php
 * ------------------------------------------------------------------
 *   - GET  /api/v1/join-requests?status=PENDING&per_page=100   waiting (Confirm / Reject only when can_decide)
 *   - GET  /api/v1/join-requests?per_page=50                    the latest decided ones
 *   - POST /api/v1/join-requests/{id}/confirm                   {"note"?}
 *   - POST /api/v1/join-requests/{id}/reject                    {"note"?}
 *   - GET  /api/v1/attendance-sessions/qr-open                  for the "Scan QR" shortcut
 * No Remove button: mayors cannot remove students (CLAUDE.md §4.4).
 */
(function () {
  'use strict';

  var shell, esc;
  var waiting = [];
  var rejecting = null;
  var STATUS = { PENDING: 'Waiting', CONFIRMED: 'Confirmed', REJECTED: 'Rejected', CANCELLED: 'Cancelled' };

  function q(sel) { return document.querySelector(sel); }
  /** Lists use "Last, First" (CLAUDE.md §5). */
  function listName(r) { return [r.last_name, r.first_name].filter(Boolean).join(', '); }
  function target(r) {
    return r.request_type === 'REGULAR'
      ? 'Whole section ' + (r.section_code || '')
      : (r.subject_code || 'Subject') + ' · ' + (r.section_code || '') + (r.subject_title ? ' (' + r.subject_title + ')' : '');
  }

  function rowHtml(r, withButtons) {
    return '<article class="sp-list-item sp-jr">' +
      '<div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(listName(r)) + '</span>' +
        '<span class="sp-list-sub">' + esc([r.student_number, r.email].filter(Boolean).join(' · ')) + '</span>' +
        '<span class="sp-list-sub"><i class="bi bi-arrow-return-right" aria-hidden="true"></i> ' + esc(target(r)) + ' · sent ' + esc(shell.when(r.created_at)) + '</span>' +
        (r.message ? '<p class="sp-request-note"><span class="visually-hidden">Message: </span>' + esc(r.message) + '</p>' : '') +
        (!withButtons && r.decision_note ? '<p class="sp-request-note"><span class="visually-hidden">Note: </span>' + esc(r.decision_note) + '</p>' : '') +
      '</div>' +
      '<div class="sp-request-actions">' +
        (withButtons
          ? (r.can_decide
            ? '<button type="button" class="btn btn-primary" data-confirm="' + esc(r.id) + '"><i class="bi bi-check2" aria-hidden="true"></i> Confirm</button>' +
              '<button type="button" class="btn btn-outline-secondary" data-reject="' + esc(r.id) + '">Reject</button>'
            : '<span class="sp-hint">For the adviser or teacher</span>')
          : '<span class="sp-chip" data-status="' + esc(r.status) + '">' + esc(STATUS[r.status] || r.status) + '</span>' +
            (r.decided_at ? '<span class="sp-hint">' + esc(shell.when(r.decided_at)) + '</span>' : '')) +
      '</div>' +
    '</article>';
  }

  function load() {
    shell.call('GET', '/join-requests?status=PENDING&per_page=100').then(function (res) {
      var box = q('[data-waiting]');
      if (!res.ok) { box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load requests.') + '</div>'; return; }
      waiting = res.data || [];
      var mine = waiting.filter(function (r) { return r.can_decide; }).length;
      q('[data-wait-count]').textContent = mine ? mine + ' waiting' : '';
      box.innerHTML = waiting.length
        ? '<div class="sp-list">' + waiting.map(function (r) { return rowHtml(r, true); }).join('') + '</div>'
        : '<div class="sp-empty"><i class="bi bi-inbox" aria-hidden="true"></i><strong>No requests waiting</strong>New requests to join your section show here.</div>';
    });
    shell.call('GET', '/join-requests?per_page=50').then(function (res) {
      var box = q('[data-decided]');
      if (!res.ok) { box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load requests.') + '</div>'; return; }
      var done = (res.data || []).filter(function (r) { return r.status !== 'PENDING'; }).slice(0, 20);
      box.innerHTML = done.length
        ? '<div class="sp-list">' + done.map(function (r) { return rowHtml(r, false); }).join('') + '</div>'
        : '<p class="sp-empty-line">Nothing decided yet.</p>';
    });
  }

  function loadSections(meId) {
    shell.call('GET', '/sections?per_page=100').then(function (res) {
      if (!res.ok) return;
      var mine = (res.data || []).filter(function (s) { return String(s.mayor_id) === String(meId); }).map(function (s) { return s.code; });
      if (mine.length) q('[data-sections]').textContent = 'Class mayor · ' + mine.join(', ');
    });
  }

  function loadScanHint() {
    var hint = q('[data-scan-hint]');
    if (!hint) return;
    shell.call('GET', '/attendance-sessions/qr-open').then(function (res) {
      if (!res.ok) { hint.textContent = 'When the teacher allows it'; return; }
      var n = (res.data || []).length;
      hint.textContent = n ? n + (n === 1 ? ' class is' : ' classes are') + ' open for scanning' : 'No class open for scanning now';
    });
  }

  function decide(id, action, note, btn) {
    if (btn) btn.disabled = true;
    return shell.call('POST', '/join-requests/' + encodeURIComponent(id) + '/' + action, note ? { note: note } : {}).then(function (res) {
      if (btn) btn.disabled = false;
      if (!res.ok) { shell.notice(res.error.message || 'Could not save the decision.'); return false; }
      shell.notice(action === 'confirm' ? 'Confirmed. The classes now show on the student\'s schedule.' : 'Request rejected.', 'success');
      load();
      return true;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    load();
    loadScanHint();
    shell.call('GET', '/me').then(function (res) { if (res.ok) loadSections(res.data.id); });

    document.addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-confirm]');
      if (c) { decide(c.getAttribute('data-confirm'), 'confirm', null, c); return; }
      var r = ev.target.closest('[data-reject]');
      if (r) {
        rejecting = waiting.filter(function (x) { return String(x.id) === r.getAttribute('data-reject'); })[0];
        if (!rejecting) return;
        q('[data-reject-who]').textContent = listName(rejecting) + ' · ' + target(rejecting);
        q('#jr-note').value = '';
        q('[data-reject-error]').textContent = '';
        window.bootstrap.Modal.getOrCreateInstance(q('#jr-reject')).show();
      }
    });
    q('[data-reject-form]').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!rejecting) return;
      decide(rejecting.id, 'reject', q('#jr-note').value.trim(), q('[data-reject-send]')).then(function (ok) {
        if (ok) window.bootstrap.Modal.getOrCreateInstance(q('#jr-reject')).hide();
      });
    });
  });
})();
