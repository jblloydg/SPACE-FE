/**
 * SPACE — Announcements, manage (owner: FE-2). Page: app/Views/pages/program-head/announcements.php
 *   GET /announcements?all=1 · POST /announcements · PUT /announcements/{id} · DELETE /announcements/{id} (hide) · PUT {"restore":true}
 */
(function () {
  'use strict';

  var shell, U, esc, list = [];
  var AUDIENCE = { ALL: 'Everyone', STUDENTS: 'Students', FACULTY: 'Faculty and staff' };
  function q(sel) { return document.querySelector(sel); }
  function nowIso() { return new Date().toISOString().slice(0, 19).replace('T', ' '); }
  function isExpired(a) { return a.expires_at && a.expires_at < nowIso(); }

  function load() {
    shell.call('GET', '/announcements?all=1&per_page=100').then(function (res) {
      if (!res.ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      list = (res.data || []).slice().sort(function (a, b) { return (b.published_at || b.created_at) < (a.published_at || a.created_at) ? -1 : 1; });
      draw();
    });
  }

  function draw() {
    var all = q('[data-show-hidden]').checked;
    var shown = list.filter(function (a) { return all || (!a.deleted_at && !isExpired(a)); });
    if (!shown.length) { q('[data-list]').innerHTML = '<p class="sp-empty-line">' + (all ? 'No announcements yet.' : 'No current announcements. Post one with "New announcement".') + '</p>'; return; }
    q('[data-list]').innerHTML = '<div class="sp-list">' + shown.map(function (a) {
      var state = a.deleted_at ? ['CLOSED', 'Hidden'] : (isExpired(a) ? ['DONE', 'Expired'] : ['APPROVED', 'Showing']);
      return '<article class="sp-list-item sp-request"><div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(a.title) + '</span>' +
        '<span class="sp-list-sub">' + esc('For ' + (AUDIENCE[a.audience] || a.audience) + ' · posted ' + U.dateText(a.published_at || a.created_at) + (a.expires_at ? ' · stops on ' + U.dateText(a.expires_at) : '')) + '</span>' +
        '<p class="sp-an-body">' + esc(a.body) + '</p>' +
        '</div><div class="sp-request-actions"><span class="sp-chip" data-status="' + state[0] + '">' + state[1] + '</span>' +
          (a.deleted_at ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-restore="' + esc(a.id) + '">Show again</button>'
            : '<button type="button" class="btn btn-outline-secondary btn-sm" data-edit="' + esc(a.id) + '">Edit</button>' +
              '<button type="button" class="btn btn-outline-secondary btn-sm" data-hide="' + esc(a.id) + '">Hide</button>') +
        '</div></article>';
    }).join('') + '</div>';
  }

  function form(a) {
    var exp = a && a.expires_at ? a.expires_at.slice(0, 10) : '';
    return '<div class="d-flex flex-column gap-3">' +
      '<div><label class="form-label" for="an-title-in">Title</label><input class="form-control" id="an-title-in" name="title" maxlength="150" required value="' + esc(a ? a.title : '') + '">' +
        '<div class="invalid-feedback d-block" data-field-error="title" hidden></div></div>' +
      '<div><label class="form-label" for="an-body">Message</label><textarea class="form-control" id="an-body" name="body" rows="5" maxlength="5000" required>' + esc(a ? a.body : '') + '</textarea>' +
        '<div class="invalid-feedback d-block" data-field-error="body" hidden></div></div>' +
      '<div class="sp-fields">' +
        '<div><label class="form-label" for="an-aud">Who sees it</label><select class="form-select" id="an-aud" name="audience">' +
          Object.keys(AUDIENCE).map(function (k) { return '<option value="' + k + '"' + (a && a.audience === k ? ' selected' : '') + '>' + AUDIENCE[k] + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="form-label" for="an-exp">Stop showing on <span class="text-body-secondary">(optional)</span></label><input class="form-control" type="date" id="an-exp" name="expires_at" value="' + esc(exp) + '">' +
          '<div class="invalid-feedback d-block" data-field-error="expires_at" hidden></div></div>' +
      '</div>' +
      (a ? '' : '<label class="sp-inline-check"><input class="form-check-input" type="checkbox" id="an-notify" checked> Also send it as a notification (and email, when switched on)</label>') +
    '</div>';
  }
  function bodyOf(el, isNew) {
    var title = el.querySelector('#an-title-in').value.trim(), text = el.querySelector('#an-body').value.trim();
    if (!title) return U.stop('Write a title.');
    if (!text) return U.stop('Write the message.');
    var exp = el.querySelector('#an-exp').value;
    var data = { title: title, body: text, audience: el.querySelector('#an-aud').value, expires_at: exp || null };   // a date (YYYY-MM-DD): from that day on it is no longer shown
    if (isNew) data.notify = el.querySelector('#an-notify').checked;
    return data;
  }

  function openNew() {
    U.dialog({
      title: 'New announcement', go: 'Post', html: form(null),
      run: function (el) { var d = bodyOf(el, true); return d ? shell.call('POST', '/announcements', d) : null; },
      after: function () { shell.notice('Announcement posted.', 'success'); load(); },
    });
  }
  function openEdit(id) {
    var a = list.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!a) return;
    U.dialog({
      title: 'Edit announcement', go: 'Save', html: form(a),
      run: function (el) { var d = bodyOf(el, false); return d ? shell.call('PUT', '/announcements/' + a.id, d) : null; },
      after: function () { shell.notice('Announcement saved.', 'success'); load(); },
    });
  }
  function hide(id) {
    var a = list.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!a) return;
    U.dialog({
      title: 'Hide this announcement?', go: 'Hide', goClass: 'btn-dark',
      html: '<p class="mb-0"><strong>' + esc(a.title) + '</strong> stops showing on dashboards. It is kept, so you can show it again.</p>',
      run: function () { return shell.call('DELETE', '/announcements/' + a.id); },
      after: function () { shell.notice('Announcement hidden.', 'success'); load(); },
    });
  }
  function restore(id) {
    shell.call('PUT', '/announcements/' + id, { restore: true }).then(function (res) {
      if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
      shell.notice('Announcement is showing again.', 'success'); load();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    q('[data-new]').addEventListener('click', openNew);
    q('[data-show-hidden]').addEventListener('change', draw);
    q('[data-list]').addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-edit]'))) openEdit(t.getAttribute('data-edit'));
      else if ((t = ev.target.closest('[data-hide]'))) hide(t.getAttribute('data-hide'));
      else if ((t = ev.target.closest('[data-restore]'))) restore(t.getAttribute('data-restore'));
    });
    load();
  });
})();
