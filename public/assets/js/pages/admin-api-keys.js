/**
 * SPACE — API keys (owner: FE-2). Page: app/Views/pages/admin/api-keys.php
 * List, create (key shown once, with a copy button), revoke.
 */
(function () {
  'use strict';

  var STATUS = { ACTIVE: ['APPROVED', 'Active'], REVOKED: ['CANCELLED', 'Revoked'], EXPIRED: ['CLOSED', 'Expired'] };

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc;
    var listBox = document.querySelector('[data-list]'), countBox = document.querySelector('[data-count]');
    var statusSel = document.getElementById('ak-status');
    var keys = [], modules = [], users = [], meId = null;

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function when(ts) {
      if (!ts) return '';
      var p = String(ts).split(' ');
      return U.dateText(p[0]) + (p[1] ? ', ' + U.timeText(p[1]) : '');
    }
    function moduleName(m) { var t = m.replace(/-/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); }
    function scopeText(scopes) {
      if (!scopes || !scopes.length || scopes.indexOf('*') !== -1) return 'Full access';
      return scopes.map(function (s) {
        var p = s.split(':');
        return moduleName(p[0]) + (p[1] === 'read' ? ' (read)' : ' (read and write)');
      }).join(', ');
    }

    // ---------- List ----------
    function load() {
      return shell.call('GET', '/api-keys').then(function (res) {
        if (!res.ok) { listBox.innerHTML = U.errorBox(U.errorText(res.error)); return; }
        keys = (res.data || []).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
        draw();
      });
    }
    function draw() {
      var want = statusSel.value, list = keys.filter(function (k) { return !want || k.status === want; });
      countBox.textContent = list.length + (list.length === 1 ? ' key' : ' keys');
      if (!list.length) {
        listBox.innerHTML = '<p class="sp-empty-line">' + (keys.length ? 'No keys with this status.' : 'No API keys yet. Make one with "New key".') + '</p>';
        return;
      }
      listBox.innerHTML = '<div class="sp-list">' + list.map(function (k) {
        var st = STATUS[k.status] || ['CLOSED', k.status];
        var lines = [
          '<code>' + esc(k.key_prefix) + '…</code> · acts as ' + esc((k.user && k.user.email) || 'unknown user'),
          esc(scopeText(k.scopes)),
          'Made ' + esc(when(k.created_at)) + ' · ' + (k.last_used_at ? 'last used ' + esc(when(k.last_used_at)) : 'never used') +
            (k.revoked_at ? ' · revoked ' + esc(when(k.revoked_at)) : k.expires_at ? ' · ' + (k.status === 'EXPIRED' ? 'expired ' : 'expires ') + esc(when(k.expires_at)) : ''),
        ];
        return '<article class="sp-list-item sp-request' + (k.status !== 'ACTIVE' ? ' is-done' : '') + '"><div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc(k.name) + '</span>' + lines.map(function (l) { return '<span class="sp-list-sub">' + l + '</span>'; }).join('') +
          '</div><div class="sp-request-actions"><span class="sp-chip" data-status="' + st[0] + '">' + esc(st[1]) + '</span>' +
          (k.status === 'ACTIVE' ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-revoke="' + esc(k.id) + '">Revoke</button>' : '') +
          '</div></article>';
      }).join('') + '</div>';
    }

    // ---------- New key ----------
    function openNew() {
      var tomorrow = new Date(Date.now() + 864e5), min = tomorrow.getFullYear() + '-' + pad(tomorrow.getMonth() + 1) + '-' + pad(tomorrow.getDate());
      var html = '<div class="sp-fields">' +
        '<div class="sp-fields-wide"><label class="form-label" for="ak-name">Name</label>' +
          '<input class="form-control" id="ak-name" name="name" maxlength="100" required placeholder="e.g. Postman testing">' +
          '<div class="form-text">So you know later which program uses it.</div><div class="invalid-feedback d-block" data-field-error="name" hidden></div></div>' +
        '<div><label class="form-label" for="ak-user">Acts as</label><select class="form-select" id="ak-user" name="user_id">' +
          users.map(function (u) {
            return '<option value="' + esc(u.id) + '"' + (String(u.id) === String(meId) ? ' selected' : '') + '>' + esc(U.listName(u) + ' · ' + u.email) + '</option>';
          }).join('') + '</select><div class="form-text">The key can do only what this person may do.</div><div class="invalid-feedback d-block" data-field-error="user_id" hidden></div></div>' +
        '<div><label class="form-label" for="ak-exp">Expires <span class="text-body-secondary">(optional)</span></label>' +
          '<input class="form-control" type="date" id="ak-exp" name="expires_at" min="' + min + '"><div class="form-text">Empty = until you revoke it.</div>' +
          '<div class="invalid-feedback d-block" data-field-error="expires_at" hidden></div></div>' +
        '<fieldset class="sp-fields-wide"><legend class="form-label">What it may use</legend>' +
          '<label class="sp-inline-check me-3"><input class="form-check-input" type="radio" name="mode" value="all"> Everything</label>' +
          '<label class="sp-inline-check"><input class="form-check-input" type="radio" name="mode" value="some" checked> Only the parts I pick</label>' +
          '<div class="sp-scope-table" data-scope-table>' +
            '<div class="sp-scope-quick"><button type="button" class="btn btn-link btn-sm p-0" data-all-read>Read everything</button>' +
            '<button type="button" class="btn btn-link btn-sm p-0" data-clear>Clear</button></div>' +
            modules.map(function (m) {
              return '<div class="sp-scope-row"><label for="ak-m-' + esc(m) + '">' + esc(moduleName(m)) + '</label>' +
                '<select class="form-select form-select-sm" id="ak-m-' + esc(m) + '" data-module="' + esc(m) + '">' +
                '<option value="">No access</option><option value="read">Read</option><option value="write">Read and write</option></select></div>';
            }).join('') +
          '</div><div class="invalid-feedback d-block" data-field-error="scopes" hidden></div></fieldset>' +
        '</div>';
      U.dialog({
        title: 'New API key', go: 'Make key', html: html,
        init: function (body) {
          var table = body.querySelector('[data-scope-table]');
          body.querySelectorAll('[name="mode"]').forEach(function (r) {
            r.addEventListener('change', function () { table.hidden = body.querySelector('[name="mode"]:checked').value === 'all'; });
          });
          body.querySelector('[data-all-read]').addEventListener('click', function () { table.querySelectorAll('[data-module]').forEach(function (s) { if (!s.value) s.value = 'read'; }); });
          body.querySelector('[data-clear]').addEventListener('click', function () { table.querySelectorAll('[data-module]').forEach(function (s) { s.value = ''; }); });
          body.querySelector('#ak-name').focus();
        },
        run: function (body) {
          var name = body.querySelector('#ak-name').value.trim();
          var err = function (k, t) { var s = body.querySelector('[data-field-error="' + k + '"]'); s.textContent = t; s.hidden = false; };
          var scopes;
          if (body.querySelector('[name="mode"]:checked').value === 'all') scopes = ['*'];
          else scopes = Array.prototype.filter.call(body.querySelectorAll('[data-module]'), function (s) { return s.value; })
            .map(function (s) { return s.getAttribute('data-module') + ':' + s.value; });
          if (!name) err('name', 'Give the key a name.');
          if (!scopes.length) err('scopes', 'Pick at least one part, or choose "Everything".');
          if (!name || !scopes.length) return U.stop('Fill in the fields marked in red.');
          var data = { name: name, user_id: Number(body.querySelector('#ak-user').value), scopes: scopes };
          var exp = body.querySelector('#ak-exp').value;
          if (exp) data.expires_at = exp;
          return shell.call('POST', '/api-keys', data);
        },
        after: function (res) {
          load();
          // Open the key window once the form window has finished closing.
          document.getElementById('staff-dialog').addEventListener('hidden.bs.modal', function () { showKey(res.data); }, { once: true });
        },
      });
    }

    // The full key exists only in this answer. Show it once with a copy button.
    function showKey(k) {
      U.dialog({
        title: 'Copy your new key now', go: 'I copied it',
        html: '<div class="alert alert-warning" role="note"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' +
            'This is the only time the key is shown. SPACE keeps only a scrambled copy, so it cannot show it again. Keep it secret like a password.</div>' +
          '<label class="form-label" for="ak-plain">Key for "' + esc(k.name) + '"</label>' +
          '<div class="input-group"><input class="form-control font-monospace" id="ak-plain" readonly value="' + esc(k.key) + '">' +
          '<button type="button" class="btn btn-outline-secondary" data-copy><i class="bi bi-clipboard" aria-hidden="true"></i> Copy</button></div>' +
          '<div class="form-text" data-copied aria-live="polite"></div>' +
          '<p class="small text-body-secondary mt-3 mb-0">Use it as the header <code>X-API-Key</code> on calls to /api/v1.</p>',
        init: function (body) {
          var input = body.querySelector('#ak-plain'), say = body.querySelector('[data-copied]');
          input.focus(); input.select();
          body.querySelector('[data-copy]').addEventListener('click', function () {
            var done = function () { say.textContent = 'Copied.'; };
            input.select();
            if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(input.value).then(done, function () { say.textContent = 'Press Ctrl+C to copy.'; });
            else { try { document.execCommand('copy'); done(); } catch (e) { say.textContent = 'Press Ctrl+C to copy.'; } }
          });
        },
        run: function () { return Promise.resolve({ ok: true }); },
        after: function () { shell.notice('Key "' + k.name + '" is ready.', 'success'); },
      });
    }

    function openRevoke(k) {
      U.dialog({
        title: 'Revoke this key?', go: 'Revoke', goClass: 'btn-danger',
        html: '<p class="mb-0"><strong>' + esc(k.name) + '</strong> (<code>' + esc(k.key_prefix) + '…</code>)<br>' +
          'Programs using it stop working at once. It stays in the list for the record and cannot be turned back on.</p>',
        run: function () { return shell.call('POST', '/api-keys/' + k.id + '/revoke', {}); },
        after: function () { shell.notice('Key "' + k.name + '" revoked.', 'success'); load(); },
      });
    }

    document.querySelector('[data-add]').addEventListener('click', openNew);
    statusSel.addEventListener('change', draw);
    listBox.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-revoke]');
      if (t) openRevoke(keys.filter(function (k) { return String(k.id) === t.getAttribute('data-revoke'); })[0]);
    });

    function loadUsers(n) {
      return shell.call('GET', '/users?status=ACTIVE&per_page=100&page=' + n).then(function (res) {
        if (!res.ok) return;
        users = users.concat(res.data || []);
        if (n < ((res.meta && res.meta.total_pages) || 1) && n < 10) return loadUsers(n + 1);
      });
    }
    Promise.all([
      shell.call('GET', '/api-keys/scopes').then(function (res) { if (res.ok) modules = res.data.modules || []; }),
      shell.call('GET', '/me').then(function (res) { if (res.ok) meId = res.data.id; }),
      loadUsers(1),
    ]).then(function () {
      users.sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
      load();
    });
  });
})();
