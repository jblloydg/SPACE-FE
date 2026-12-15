/**
 * SPACE — Manage users (owner: FE-2). Page: app/Views/pages/admin/users.php
 *   GET /users · POST /users · PUT /users/{id} · PUT /users/{id}/roles · DELETE /users/{id} (disable) · POST /users/{id}/password
 */
(function () {
  'use strict';

  var shell, U, esc, A, users = [], seq = 0, timer = null;
  var ROLES = [
    ['STUDENT', 'Student', 'Joins sections, sees My Schedule'],
    ['MAYOR', 'Class mayor', 'A student who confirms joins for a section'],
    ['FACULTY', 'Instructor', 'Claims subjects, takes attendance, books rooms'],
    ['BATCH_ADVISER', 'Batch adviser', 'Manages sections of a batch'],
    ['PROGRAM_HEAD', 'Program Head', 'Approvals, petitions, reports'],
    ['ADMIN', 'Admin', 'Everything on this site'],
  ];
  var ROLE_NAME = {}; ROLES.forEach(function (r) { ROLE_NAME[r[0]] = r[1]; });

  function q(sel) { return document.querySelector(sel); }
  function rolesOf(u) { return String(u.roles || '').split(',').filter(Boolean); }
  function nameOf(u) { return u.last_name || u.first_name ? U.listName(u) : u.email; }

  function load() {
    var mine = ++seq, parts = ['per_page=100'], all = [];
    var qv = q('#us-q').value.trim(), role = q('#us-role').value, status = q('#us-status').value;
    if (qv) parts.push('q=' + encodeURIComponent(qv));
    if (role) parts.push('role=' + role);
    if (status) parts.push('status=' + status);
    function page(n) {
      return shell.call('GET', '/users?' + parts.join('&') + '&page=' + n).then(function (res) {
        if (mine !== seq) return null;
        if (!res.ok) return res;
        all = all.concat(res.data || []);
        return n < ((res.meta && res.meta.total_pages) || 1) && n < 20 ? page(n + 1) : { ok: true, data: all };
      });
    }
    page(1).then(function (res) {
      if (!res) return;
      if (!res.ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(res.error)); return; }
      users = res.data.sort(function (a, b) { return nameOf(a).localeCompare(nameOf(b)); });
      draw();
    });
  }

  function draw() {
    q('[data-count]').textContent = users.length + (users.length === 1 ? ' person' : ' people');
    if (!users.length) { q('[data-list]').innerHTML = '<p class="sp-empty-line">Nobody matches.</p>'; return; }
    q('[data-list]').innerHTML = '<div class="sp-list">' + users.map(function (u) {
      var off = u.status === 'DISABLED';
      return '<article class="sp-list-item sp-request' + (off ? ' is-done' : '') + '"><div class="sp-list-main">' +
        '<span class="sp-list-title">' + esc(nameOf(u)) + '</span>' +
        '<span class="sp-list-sub">' + esc([u.email, u.student_number].filter(Boolean).join(' · ')) + '</span>' +
        '<span class="sp-st-subjects">' + rolesOf(u).map(function (r) { return '<span class="sp-chip" data-status="UPCOMING">' + esc(ROLE_NAME[r] || r) + '</span>'; }).join('') + '</span>' +
        '<span class="sp-list-sub">' + esc(u.last_login_at ? 'Last sign-in ' + U.dateText(u.last_login_at) : 'Never signed in') + (u.profile_completed_at ? '' : ' · profile not finished') + '</span>' +
        '</div><div class="sp-request-actions">' + (off ? '<span class="sp-chip" data-status="CLOSED">Disabled</span>' : '') +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-act="roles" data-id="' + esc(u.id) + '">Roles</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-act="name" data-id="' + esc(u.id) + '">Name</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-act="password" data-id="' + esc(u.id) + '">Password</button>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-act="' + (off ? 'enable' : 'disable') + '" data-id="' + esc(u.id) + '">' + (off ? 'Enable' : 'Disable') + '</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  function roleBoxes(selected) {
    return '<fieldset class="sp-check-list"><legend class="form-label">Roles</legend>' + ROLES.map(function (r) {
      return '<label class="form-check"><input class="form-check-input" type="checkbox" value="' + r[0] + '"' + (selected.indexOf(r[0]) >= 0 ? ' checked' : '') + '> ' +
        '<span class="form-check-label"><strong>' + esc(r[1]) + '</strong> <span class="text-body-secondary small">· ' + esc(r[2]) + '</span></span></label>';
    }).join('') + '</fieldset><div class="invalid-feedback d-block" data-field-error="roles" hidden></div>';
  }
  function picked(body) { return Array.prototype.map.call(body.querySelectorAll('.sp-check-list input:checked'), function (i) { return i.value; }); }
  function find(id) { return users.filter(function (u) { return String(u.id) === String(id); })[0]; }

  function addStaff() {
    U.dialog({
      title: 'Add a staff member', go: 'Add',
      html: '<p class="small text-body-secondary">Add their email first so their first sign-in already has the right roles. Students usually sign up by themselves.</p>' +
        '<div class="sp-fields">' +
          '<div class="sp-fields-wide"><label class="form-label" for="us-email">Email</label><input class="form-control" type="email" id="us-email" name="email" maxlength="254" required>' +
            '<div class="invalid-feedback d-block" data-field-error="email" hidden></div></div>' +
          '<div><label class="form-label" for="us-first">First name</label><input class="form-control" id="us-first" name="first_name" maxlength="100"><div class="invalid-feedback d-block" data-field-error="first_name" hidden></div></div>' +
          '<div><label class="form-label" for="us-last">Last name</label><input class="form-control" id="us-last" name="last_name" maxlength="100"><div class="invalid-feedback d-block" data-field-error="last_name" hidden></div></div>' +
        '</div><div class="mt-3">' + roleBoxes(['FACULTY']) + '</div>',
      run: function (body) {
        var email = body.querySelector('#us-email').value.trim();
        var err = A ? A.checkEmail(email) : (email ? '' : 'Email is required.');
        if (err) return U.stop(err);
        var first = body.querySelector('#us-first').value.trim(), last = body.querySelector('#us-last').value.trim();
        if (A && first && A.checkName(first, 'First name')) return U.stop(A.checkName(first, 'First name'));
        if (A && last && A.checkName(last, 'Last name')) return U.stop(A.checkName(last, 'Last name'));
        var roles = picked(body);
        if (!roles.length) return U.stop('Pick at least one role.');
        return shell.call('POST', '/users', { email: email.toLowerCase(), first_name: first || null, last_name: last || null, roles: roles });
      },
      after: function () { shell.notice('Staff member added.', 'success'); load(); },
    });
  }

  function act(kind, id) {
    var u = find(id);
    if (!u) return;
    var who = nameOf(u);
    if (kind === 'roles') {
      return U.dialog({
        title: 'Roles of ' + who, go: 'Save roles', html: '<p class="small text-body-secondary">A person may hold more than one role (for example Instructor and Batch adviser).</p>' + roleBoxes(rolesOf(u)),
        run: function (body) { var r = picked(body); if (!r.length) return U.stop('Pick at least one role.'); return shell.call('PUT', '/users/' + u.id + '/roles', { roles: r }); },
        after: function () { shell.notice(U.dot('Roles saved for ' + who), 'success'); load(); },
      });
    }
    if (kind === 'name') {
      return U.dialog({
        title: 'Name of ' + u.email, go: 'Save',
        html: '<div class="sp-fields">' +
          '<div><label class="form-label" for="nm-first">First name</label><input class="form-control" id="nm-first" name="first_name" maxlength="100" value="' + esc(u.first_name || '') + '"><div class="invalid-feedback d-block" data-field-error="first_name" hidden></div></div>' +
          '<div><label class="form-label" for="nm-last">Last name</label><input class="form-control" id="nm-last" name="last_name" maxlength="100" value="' + esc(u.last_name || '') + '"><div class="invalid-feedback d-block" data-field-error="last_name" hidden></div></div>' +
          '<div><label class="form-label" for="nm-mid">Middle name</label><input class="form-control" id="nm-mid" name="middle_name" maxlength="100" value="' + esc(u.middle_name || '') + '"></div>' +
          '<div><label class="form-label" for="nm-suf">Suffix</label><select class="form-select" id="nm-suf" name="suffix"><option value="">None</option>' +
            ['Jr.', 'Sr.', 'II', 'III', 'IV', 'V'].map(function (s) { return '<option' + (u.suffix === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
          '</div>',
        run: function (body) {
          var d = { first_name: body.querySelector('#nm-first').value.trim() || null, last_name: body.querySelector('#nm-last').value.trim() || null,
            middle_name: body.querySelector('#nm-mid').value.trim() || null, suffix: body.querySelector('#nm-suf').value || null };
          if (A) {
            var e1 = d.first_name ? A.checkName(d.first_name, 'First name') : '', e2 = d.last_name ? A.checkName(d.last_name, 'Last name') : '';
            if (e1 || e2) return U.stop(e1 || e2);
          }
          d.no_middle_name = !d.middle_name;
          return shell.call('PUT', '/users/' + u.id, d);
        },
        after: function () { shell.notice('Name saved.', 'success'); load(); },
      });
    }
    if (kind === 'password') {
      return U.dialog({
        title: 'Reset the password of ' + who, go: 'Set password',
        html: '<p class="small text-body-secondary">For someone who forgot their password. Give them the new one in person; they can change it under My profile. They are signed out everywhere.</p>' +
          '<label class="form-label" for="pw-admin">New password</label>' +
          '<div class="input-group"><input class="form-control" type="password" id="pw-admin" name="password" maxlength="72" autocomplete="new-password">' +
          '<button type="button" class="btn btn-outline-secondary" data-toggle-password="pw-admin" aria-pressed="false">Show</button></div>' +
          '<ul class="sp-pw-rules" data-pw-rules="pw-admin" aria-label="Password rules">' +
            [['length', '8 to 72 characters'], ['upper', 'An uppercase letter'], ['lower', 'A lowercase letter'], ['number', 'A number'], ['symbol', 'A symbol, like # or !'], ['nospace', 'No spaces']]
              .map(function (r) { return '<li data-rule="' + r[0] + '"><i class="bi bi-circle" aria-hidden="true"></i><span class="visually-hidden">not yet: </span>' + r[1] + '</li>'; }).join('') +
          '</ul><div class="invalid-feedback d-block" data-field-error="password" hidden></div>',
        init: function (body) { if (A) A.init(body); },
        run: function (body) {
          var pw = body.querySelector('#pw-admin').value;
          if (A && A.checkPassword(pw)) return U.stop(A.checkPassword(pw));
          return shell.call('POST', '/users/' + u.id + '/password', { password: pw }).then(function (res) {
            if (!res.ok && res.error && res.error.code === 'NOT_FOUND' && /endpoint/i.test(res.error.message || '')) {
              res.error.message = 'Password reset needs the Dec 14 back-end update (email + password sign-in).';
            }
            return res;
          });
        },
        after: function () { shell.notice(U.dot('New password set for ' + who), 'success'); },
      });
    }
    if (kind === 'disable') {
      return U.dialog({
        title: 'Disable ' + who + '?', go: 'Disable', goClass: 'btn-danger',
        html: '<p class="mb-0">They can no longer sign in. Their history (attendance, bookings, records) stays. You can enable them again.</p>',
        run: function () { return shell.call('DELETE', '/users/' + u.id); },
        after: function () { shell.notice(U.dot(who + ' is disabled'), 'success'); load(); },
      });
    }
    if (kind === 'enable') {
      shell.call('PUT', '/users/' + u.id, { status: 'ACTIVE' }).then(function (res) {
        if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
        shell.notice(U.dot(who + ' can sign in again'), 'success'); load();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    A = window.SPACE && window.SPACE.auth;
    if (!shell || !U) return;
    esc = shell.esc;
    q('#us-role').innerHTML = '<option value="">Every role</option>' + ROLES.map(function (r) { return '<option value="' + r[0] + '">' + esc(r[1]) + '</option>'; }).join('');
    q('#us-q').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(load, 250); });
    q('#us-role').addEventListener('change', load);
    q('#us-status').addEventListener('change', load);
    q('[data-add]').addEventListener('click', addStaff);
    q('[data-list]').addEventListener('click', function (ev) { var t = ev.target.closest('[data-act]'); if (t) act(t.getAttribute('data-act'), t.getAttribute('data-id')); });
    load();
  });
})();
