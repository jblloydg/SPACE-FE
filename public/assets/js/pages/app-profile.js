/**
 * SPACE — My profile page (owner: FE-1). Page: app/Views/pages/app/profile.php
 * ------------------------------------------------------------------
 * Uses SPACE.shell.call() from shell.js (it adds the CSRF header).
 *   - Sections (student)   GET  /api/v1/me/schedule          -> unique section codes
 *   - Pre-elective list    GET  /api/v1/pre-electives
 *   - Save my info         PUT  /api/v1/me/profile           (422 -> errors under each field)
 *   - Theme / view         PUT  /api/v1/me/preferences       (the back end sets the cookies)
 *   - My QR                GET  /api/v1/me/qr, POST /api/v1/me/qr/reset
 *   - My schedule (grid)   GET  /api/v1/me/schedule?week_of=<today>  (students)  or  /api/v1/me/timetable?week_of=<today> (teachers)
 *   - Set / change password PUT /api/v1/me/password       (rules checked first by auth-rules.js)
 *   - ☰ menu               a Bootstrap side panel (#profile-menu): Edit profile / Settings / Password / My QR, one at a time
 * Every API error is shown on the page (never silent).
 */
(function () {
  'use strict';

  var shell, esc;

  // ---------- Profile card: sections ----------
  function loadSections() {
    var box = document.querySelector('[data-fact="sections"]');
    if (!box) return;
    shell.call('GET', '/me/schedule').then(function (res) {
      if (!res.ok) { box.textContent = '—'; return; }
      var codes = {};
      // data.offerings = the subjects this student is enrolled in (each has section_code)
      (res.data.offerings || []).forEach(function (o) { if (o.section_code) codes[o.section_code] = true; });
      var list = Object.keys(codes).sort();
      box.textContent = list.length ? list.join(', ') : 'Not in a section yet';
    });
  }

  // ---------- Edit my info ----------
  function loadPreElectives() {
    var select = document.getElementById('pf-pre');
    if (!select) return;
    var current = select.getAttribute('data-current');
    shell.call('GET', '/pre-electives?per_page=100').then(function (res) {
      if (!res.ok) return;
      (res.data || []).forEach(function (pe) {
        if (pe.is_active === false || pe.is_active === 0) return;
        var opt = document.createElement('option');
        opt.value = pe.id;
        opt.textContent = pe.code + (pe.name ? ' · ' + pe.name : '');
        if (String(pe.id) === current) opt.selected = true;
        select.appendChild(opt);
      });
    });
  }

  function clearErrors(form) {
    form.querySelectorAll('.is-invalid').forEach(function (el) { el.classList.remove('is-invalid'); });
    form.querySelectorAll('[data-error]').forEach(function (el) { el.textContent = ''; });
  }

  function showErrors(form, fields) {
    Object.keys(fields || {}).forEach(function (name) {
      var input = form.querySelector('[name="' + name + '"]');
      var slot = form.querySelector('[data-error="' + name + '"]');
      var text = [].concat(fields[name]).join(' ');
      if (input) input.classList.add('is-invalid');
      if (slot) { slot.textContent = text; slot.classList.add('d-block'); }
    });
    var first = form.querySelector('.is-invalid');
    if (first) first.focus();
  }

  function initForm() {
    var form = document.getElementById('profile-form');
    if (!form) return;
    var status = form.querySelector('[data-form-status]');
    var middle = document.getElementById('pf-middle');
    var noMiddle = document.getElementById('pf-nomiddle');
    var year = document.getElementById('pf-year');

    function syncMiddle() { middle.readOnly = noMiddle.checked; if (noMiddle.checked) middle.value = ''; }
    noMiddle.addEventListener('change', syncMiddle);
    syncMiddle();
    form.addEventListener('reset', function () { setTimeout(function () { syncMiddle(); clearErrors(form); status.textContent = ''; }, 0); });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearErrors(form);
      var body = {
        last_name: form.last_name.value.trim(),
        first_name: form.first_name.value.trim(),
        middle_name: form.middle_name.value.trim() || null,
        no_middle_name: noMiddle.checked,
        suffix: form.suffix.value || null,
      };
      if (form.student_id) {
        // YYYY-XXXX, numbers only (input-rules.js); the server checks again.
        var idProblem = window.SPACE.inputRules ? window.SPACE.inputRules.check(form.student_id) : '';
        if (idProblem) {
          showErrors(form, { student_id: [idProblem] });
          status.textContent = 'Check the fields marked in red.';
          status.className = 'me-auto small text-danger';
          return;
        }
        body.student_id = form.student_id.value.trim();
        body.year_level = Number(year.value);
        body.pre_elective_id = form.pre_elective_id.value ? Number(form.pre_elective_id.value) : null;
      }
      var button = form.querySelector('[type="submit"]');
      button.disabled = true;
      status.textContent = 'Saving…';
      status.className = 'me-auto small text-body-secondary';

      shell.call('PUT', '/me/profile', body).then(function (res) {
        button.disabled = false;
        if (!res.ok) {
          status.textContent = res.error.fields ? 'Check the fields marked in red.' : (res.error.message || 'Could not save.');
          status.className = 'me-auto small text-danger';
          showErrors(form, res.error.fields);
          return;
        }
        status.textContent = 'Saved.';
        status.className = 'me-auto small text-success';
        // Update the profile card and the header with the new names.
        var d = res.data;
        document.querySelectorAll('[data-name-display]').forEach(function (el) { el.textContent = d.name_first_last; });
        document.querySelectorAll('[data-name-list]').forEach(function (el) { el.textContent = d.name_last_first; });
        var headerName = document.querySelector('.sp-user-name');
        if (headerName) headerName.textContent = (d.first_name + ' ' + d.last_name).trim();
        if (d.student_profile) {
          var years = { 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' };
          var set = function (key, text) { var el = document.querySelector('[data-fact="' + key + '"]'); if (el) el.textContent = text; };
          set('student_id', d.student_profile.student_id);
          set('year_level', years[d.student_profile.year_level] || '—');
          var pre = form.pre_elective_id;
          set('pre_elective', pre && pre.value ? pre.options[pre.selectedIndex].textContent.split(' · ')[0] : 'None');
        }
        // New "reset" point = what was just saved.
        form.querySelectorAll('input, select').forEach(function (el) {
          if (el.type === 'checkbox') el.defaultChecked = el.checked;
          else if (el.tagName === 'SELECT') Array.prototype.forEach.call(el.options, function (o) { o.defaultSelected = o.selected; });
          else el.defaultValue = el.value;
        });
      });
    });
  }

  // ---------- Settings (cookies) ----------
  function initSettings() {
    document.querySelectorAll('[data-pref]').forEach(function (group) {
      var key = group.getAttribute('data-pref');
      group.addEventListener('click', function (event) {
        var btn = event.target.closest('button[data-value]');
        if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
        var before = group.querySelector('[aria-pressed="true"]');
        var press = function (b) {
          group.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        };
        press(btn);
        var body = {};
        body[key] = btn.getAttribute('data-value');
        if (key === 'theme') {
          // Same as the theme menu in the header: change now, save in the background.
          var themeBtn = document.querySelector('[data-theme-choice="' + body.theme + '"]');
          if (themeBtn) { themeBtn.click(); return; }
        }
        shell.call('PUT', '/me/preferences', body).then(function (res) {
          if (!res.ok) { press(before); shell.notice(res.error.message); }
          else { shell.notice('Saved.', 'success'); }
        });
      });
    });
  }

  // ---------- My QR ----------
  function drawQr(payload) {
    var box = document.querySelector('[data-qr]');
    if (typeof window.qrcode !== 'function') {
      box.innerHTML = '<p class="small text-danger m-0">The QR library did not load.</p>';
      return;
    }
    var qr = window.qrcode(0, 'M');   // type 0 = pick the size by itself, error correction M
    qr.addData(payload);
    qr.make();
    // Only the random token is in the QR (never an ID or student number).
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: 'My SPACE QR code' });
  }

  function loadQr() {
    shell.call('GET', '/me/qr').then(function (res) {
      var box = document.querySelector('[data-qr]');
      if (!res.ok) { box.innerHTML = '<p class="small text-danger m-0">' + esc(res.error.message) + '</p>'; return; }
      drawQr(res.data.payload);
      if (res.data.note) document.querySelector('[data-qr-note]').textContent = res.data.note;
    });
  }

  function initQrReset() {
    var btn = document.querySelector('[data-qr-reset]');
    btn.addEventListener('click', function () {
      if (!window.confirm('Make a new QR? Your old QR will stop working.')) return;
      btn.disabled = true;
      shell.call('POST', '/me/qr/reset').then(function (res) {
        btn.disabled = false;
        if (!res.ok) { shell.notice(res.error.message); return; }
        drawQr(res.data.payload);
        shell.notice('New QR made. The old one no longer works.', 'success');
      });
    });
  }

  // ---------- Password: set (Google accounts, no password yet) or change ----------
  // PUT /me/password  {password, password_confirm}                       when has_password is false
  //                   {current_password, password, password_confirm}     when has_password is true
  function initPassword() {
    var form = document.getElementById('password-form');
    var A = window.SPACE.auth;
    if (!form || !A) return;
    var current = document.getElementById('pw-current');
    var pw = document.getElementById('pw-new');
    var confirm = document.getElementById('pw-confirm');
    var status = form.querySelector('[data-pw-status]');
    var submit = form.querySelector('[data-pw-submit]');
    var hasPassword = function () { return form.getAttribute('data-has-password') === '1'; };
    var setStatus = function (text, kind) { status.textContent = text; status.className = 'me-auto small' + (kind ? ' text-' + kind : ''); };

    [current, pw, confirm].forEach(function (input) {
      input.addEventListener('input', function () { A.setFieldError(input, ''); setStatus('', ''); });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      // Same rules as the server, with its words (the server checks again).
      var errors = {
        current: hasPassword() && current.value === '' ? 'Type your current password.' : '',
        pw: A.checkPassword(pw.value),
        confirm: confirm.value === pw.value ? '' : A.MSG.mismatch
      };
      A.setFieldError(current, errors.current);
      A.setFieldError(pw, errors.pw);
      A.setFieldError(confirm, errors.confirm);
      var bad = errors.current ? current : (errors.pw ? pw : (errors.confirm ? confirm : null));
      if (bad) { bad.focus(); return; }

      var body = { password: pw.value, password_confirm: confirm.value };
      if (hasPassword()) body.current_password = current.value;
      submit.disabled = true;
      setStatus('Saving…', 'body-secondary');
      shell.call('PUT', '/me/password', body).then(function (res) {
        submit.disabled = false;
        if (!res.ok) {
          var f = res.error.fields || {};
          var first = function (x) { return x ? [].concat(x)[0] : ''; };
          A.setFieldError(current, first(f.current_password));
          A.setFieldError(pw, first(f.password));
          A.setFieldError(confirm, first(f.password_confirm));
          setStatus(res.error.fields ? 'Check the fields marked in red.' : (res.error.message || 'Could not save.'), 'danger');
          var target = form.querySelector('.is-invalid');
          if (target) target.focus();
          return;
        }
        var wasSet = !hasPassword();
        form.reset();
        form.querySelectorAll('[data-pw-rules]').forEach(function (list) {
          list.querySelectorAll('li').forEach(function (li) {
            li.classList.remove('is-met');
            var icon = li.querySelector('.bi'); if (icon) icon.className = 'bi bi-circle';
          });
        });
        setStatus(wasSet ? 'Password set. You can now sign in with your email and password.' : 'Password changed.', 'success');
        if (wasSet) {
          // From now on this account has a password: switch the panel to "Change password".
          form.setAttribute('data-has-password', '1');
          form.querySelector('[data-pw-current]').hidden = false;
          submit.textContent = 'Change password';
          var item = document.querySelector('[data-menu-open="password"]');
          if (item) item.setAttribute('data-title', 'Change password');
          var openTitle = document.querySelector('#profile-menu [data-menu-title]');
          if (openTitle) openTitle.textContent = 'Change password';
          var label = document.querySelector('[data-pw-menu-label]');
          if (label) label.textContent = 'Change password';
          var hint = document.querySelector('[data-pw-menu-hint]');
          if (hint) hint.textContent = 'Sign in with your email and password';
          var intro = document.querySelector('[data-pw-intro]');
          if (intro) intro.textContent = 'Type your current password, then the new one. Other devices that remembered you will need to sign in again.';
        }
      });
    });
  }

  // ---------- ☰ menu: list first, then one panel with a Back button ----------
  function initMenu() {
    var menu = document.getElementById('profile-menu');
    if (!menu) return;
    var home = menu.querySelector('[data-menu-home]');
    var back = menu.querySelector('[data-menu-back]');
    var title = menu.querySelector('[data-menu-title]');
    function show(name) {
      menu.querySelectorAll('[data-menu-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-menu-panel') !== name; });
      home.hidden = !!name;
      back.hidden = !name;
      var item = name ? menu.querySelector('[data-menu-open="' + name + '"]') : null;
      title.textContent = item ? item.getAttribute('data-title') : 'Menu';
      var focusTarget = name ? menu.querySelector('[data-menu-panel="' + name + '"] input, [data-menu-panel="' + name + '"] button') : home.querySelector('button');
      if (focusTarget) focusTarget.focus();
    }
    menu.querySelectorAll('[data-menu-open]').forEach(function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-menu-open')); });
    });
    back.addEventListener('click', function () { show(null); });
    menu.addEventListener('hidden.bs.offcanvas', function () { show(null); });
  }

  // ---------- My schedule this week (grid on computers, day list on phones) ----------
  function loadWeek() {
    var box = document.querySelector('[data-week]');
    var S = window.SPACE.schedule, G = window.SPACE.scheduleGrid;
    if (!box || !S || !G) return;
    var today = S.isoDate(new Date());
    var path = box.getAttribute('data-source') === 'timetable' ? '/me/timetable' : '/me/schedule';
    shell.call('GET', path + '?week_of=' + today).then(function (res) {
      if (!res.ok) {
        box.innerHTML = '<div class="alert alert-danger mb-0" role="alert">' + esc(res.error.message || 'Could not load your schedule.') + '</div>';
        return;
      }
      var all = S.flatten(res.data.days);
      var week = res.data.week;
      if (week) {
        var a = S.parseDate(week.start), b = S.parseDate(week.end); b.setDate(b.getDate() - 1);
        var label = document.querySelector('[data-week-label]');
        if (label) label.textContent = 'This week · ' + a.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' – ' +
          b.toLocaleDateString('en-US', a.getMonth() === b.getMonth() ? { day: 'numeric' } : { month: 'short', day: 'numeric' });
      }
      if (!all.length || !week) {
        box.innerHTML = '<div class="sp-empty"><i class="bi bi-calendar-x" aria-hidden="true"></i><strong>No classes this week</strong>' +
          (path === '/me/schedule' ? 'Once you are in a section, your classes show here.' : 'Classes you teach show here.') + '</div>';
        return;
      }
      var days = G.visibleDays(week.start, all);
      var g = G.grid(days, all, today, { section: path === '/me/timetable' });
      var list = '<div class="sp-day-list">' + days.map(function (d) {
        var items = all.filter(function (e) { return e.date === d; });
        if (!items.length) return '';
        var dt = S.parseDate(d);
        return '<section class="sp-day' + (d === today ? ' is-today' : '') + '"><h3 class="sp-day-head">' +
          esc(dt.toLocaleDateString('en-US', { weekday: 'long' })) + ' <span class="sp-day-date">' + esc(dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + '</span>' +
          (d === today ? ' <span class="sp-chip" data-status="NEXT">Today</span>' : '') + '</h3>' + items.map(S.classRow).join('') + '</section>';
      }).join('') + '</div>';
      box.innerHTML = g.html + list;
      box.onclick = function (ev) {
        var btn = ev.target.closest('[data-entry]');
        if (btn && g.entries[btn.getAttribute('data-entry')]) G.openDetail(g.entries[btn.getAttribute('data-entry')]);
      };
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    loadSections();
    loadPreElectives();
    initForm();
    initSettings();
    loadQr();
    initQrReset();
    initPassword();
    initMenu();
    loadWeek();
  });
})();
