/**
 * SPACE — ask Google-only accounts to set a password (owner: FE-1/FE-2).
 * ---------------------------------------------------------------------------------------------
 * Loaded by layout/app.php (every app page) and by layout/main.php when someone is signed in (the
 * profile form a brand-new Google account sees first).
 * Someone who signs in with Google has no password in S.P.A.C.E (GET /me → "has_password": false),
 * so they could not sign in when the computer is offline. Right after such a sign-in (the first page
 * they open: the profile form for a brand-new account, otherwise their dashboard), this window asks them to set one:
 *   PUT /api/v1/me/password {"password", "password_confirm"}   (no current password needed the first time)
 * "Later" closes it for this browser session; it asks again at the next sign-in. It never shows when
 * has_password is true or missing (a back end without email + password sign-in), and not on My profile,
 * which has its own "Set a password" panel. Rules and messages: auth-rules.js (the server checks again).
 */
(function () {
  'use strict';

  var LATER_KEY = 'sp-pw-prompt-later';
  var RULES = [['length', '8 to 72 characters'], ['upper', 'An uppercase letter'], ['lower', 'A lowercase letter'],
    ['number', 'A number'], ['symbol', 'A symbol, like # or !'], ['nospace', 'No spaces']];

  // layout/main.php (the profile form right after the first Google sign-in) has no shell.js:
  // these three small helpers do the same job there (same CSRF header, same answer envelope).
  function miniShell() {
    var meta = function (n) { var el = document.querySelector('meta[name="' + n + '"]'); return el ? el.getAttribute('content') : ''; };
    return {
      esc: function (v) {
        return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      },
      call: function (method, path, body) {
        var headers = { Accept: 'application/json' };
        if (body) headers['Content-Type'] = 'application/json';
        if (method !== 'GET') headers['X-CSRF-Token'] = meta('csrf-token');
        return fetch(base() + '/api/v1' + path, { method: method, headers: headers, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined })
          .then(function (res) {
            if (res.status === 204) return { ok: true, data: null, meta: {} };
            return res.json().catch(function () { return { ok: false, error: { message: 'Unexpected answer from the server (' + res.status + ').' } }; });
          })
          .catch(function () { return { ok: false, error: { message: 'Cannot reach the server. Check your connection.' } }; });
      },
      notice: function (text, kind) {
        var box = document.createElement('div');
        box.className = 'alert alert-' + (kind || 'danger') + ' position-fixed bottom-0 start-50 translate-middle-x mb-4 shadow';
        box.style.zIndex = 2000;
        box.style.maxWidth = 'calc(100vw - 2rem)';
        box.setAttribute('role', kind === 'success' ? 'status' : 'alert');
        box.textContent = text;
        document.body.appendChild(box);
        setTimeout(function () { box.remove(); }, 5000);
      },
    };
  }
  function shellOf() { return (window.SPACE && window.SPACE.shell) || miniShell(); }

  function later() { try { return sessionStorage.getItem(LATER_KEY) === '1'; } catch (e) { return false; } }
  function setLater() { try { sessionStorage.setItem(LATER_KEY, '1'); } catch (e) { /* storage blocked: it just asks again */ } }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }

  // auth-rules.js is only on the sign-in pages: load it when the window is needed.
  function loadRules(done) {
    if (window.SPACE && window.SPACE.auth) { done(); return; }
    var s = document.createElement('script');
    s.src = base() + '/assets/js/auth-rules.js';
    s.onload = done;
    document.head.appendChild(s);
  }

  function field(id, label, rules) {
    return '<div>' +
      '<label class="form-label" for="' + id + '">' + label + '</label>' +
      '<div class="input-group">' +
        '<input class="form-control" type="password" id="' + id + '" maxlength="72" autocomplete="new-password" aria-describedby="' +
          (rules ? id + '-rules ' : '') + id + '-error" required>' +
        '<button type="button" class="btn btn-outline-secondary" data-toggle-password="' + id + '" aria-controls="' + id + '" aria-pressed="false">Show</button>' +
      '</div>' +
      (rules ? '<ul class="sp-pw-rules" id="' + id + '-rules" data-pw-rules="' + id + '" aria-label="Password rules">' +
        RULES.map(function (r) {
          return '<li data-rule="' + r[0] + '"><i class="bi bi-circle" aria-hidden="true"></i><span class="visually-hidden">not yet: </span>' + r[1] + '</li>';
        }).join('') + '</ul>' : '') +
      '<div class="invalid-feedback d-block" id="' + id + '-error" hidden></div>' +
    '</div>';
  }

  function open(me) {
    var shell = shellOf(), A = window.SPACE.auth, esc = shell.esc;
    var el = document.createElement('div');
    el.className = 'modal fade';
    el.id = 'pw-prompt';
    el.tabIndex = -1;
    el.setAttribute('aria-labelledby', 'pw-prompt-title');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="modal-dialog modal-dialog-centered"><form class="modal-content" novalidate>' +
        '<div class="modal-header"><h2 class="modal-title fs-5" id="pw-prompt-title"><i class="bi bi-wifi-off me-2" aria-hidden="true"></i>Set a password for offline sign-in</h2>' +
          '<button type="button" class="btn-close" data-pw-later aria-label="Later"></button></div>' +
        '<div class="modal-body">' +
          '<p class="mb-3">You signed in with Google. Set a password so you can also sign in with <strong>' + esc(me.email || 'your email') +
            '</strong> and this password, even when there is no internet.</p>' +
          '<div class="sp-form-grid">' + field('pwp-new', 'New password', true) + field('pwp-confirm', 'Confirm password', false) + '</div>' +
        '</div>' +
        '<div class="modal-footer"><span class="me-auto small" data-pwp-status role="status"></span>' +
          '<button type="button" class="btn btn-outline-secondary" data-pw-later>Later</button>' +
          '<button type="submit" class="btn btn-primary" data-pwp-submit>Set password</button></div>' +
      '</form></div>';
    document.body.appendChild(el);
    A.init(el);

    var modal = bootstrap.Modal.getOrCreateInstance(el, { backdrop: 'static' });
    var pw = el.querySelector('#pwp-new'), confirm = el.querySelector('#pwp-confirm');
    var status = el.querySelector('[data-pwp-status]'), submit = el.querySelector('[data-pwp-submit]');
    var setStatus = function (text, kind) { status.textContent = text; status.className = 'me-auto small' + (kind ? ' text-' + kind : ''); };
    [pw, confirm].forEach(function (input) { input.addEventListener('input', function () { A.setFieldError(input, ''); setStatus('', ''); }); });

    el.querySelectorAll('[data-pw-later]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLater();
        modal.hide();
        shell.notice('You can set a password later under My profile → ☰ → Set a password.', 'info');
      });
    });
    el.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { setLater(); } });
    el.addEventListener('hidden.bs.modal', function () { el.remove(); });
    el.addEventListener('shown.bs.modal', function () { pw.focus(); });

    el.querySelector('form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var errPw = A.checkPassword(pw.value), errConfirm = confirm.value === pw.value ? '' : A.MSG.mismatch;
      A.setFieldError(pw, errPw);
      A.setFieldError(confirm, errConfirm);
      if (errPw) { pw.focus(); return; }
      if (errConfirm) { confirm.focus(); return; }
      submit.disabled = true;
      setStatus('Saving…', 'body-secondary');
      shell.call('PUT', '/me/password', { password: pw.value, password_confirm: confirm.value }).then(function (res) {
        submit.disabled = false;
        if (!res.ok) {
          var f = (res.error && res.error.fields) || {};
          var first = function (x) { return x ? [].concat(x)[0] : ''; };
          A.setFieldError(pw, first(f.password));
          A.setFieldError(confirm, first(f.password_confirm));
          setStatus(Object.keys(f).length ? 'Check the fields marked in red.' : ((res.error && res.error.message) || 'Could not save.'), 'danger');
          var bad = el.querySelector('.is-invalid'); if (bad) bad.focus();
          return;
        }
        modal.hide();
        shell.notice('Password set. You can now sign in with your email and password, even offline.', 'success');
      });
    });

    modal.show();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var shell = shellOf();
    if (!window.bootstrap || later()) return;
    var body = document.body;
    if (body.getAttribute('data-area') === 'app' && body.getAttribute('data-page') === 'profile') return; // has its own panel
    shell.call('GET', '/me').then(function (res) {
      if (!res.ok || !res.data || res.data.has_password !== false) return;   // has one, or this back end has no passwords
      loadRules(function () { setTimeout(function () { open(res.data); }, 400); });
    });
  });
})();
