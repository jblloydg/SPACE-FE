/**
 * SPACE — Settings (owner: FE-2). Page: app/Views/pages/admin/settings.php
 * One form; only changed values are saved, one PUT per value, each with its own message.
 */
(function () {
  'use strict';

  var TYPES = [['MAKEUP', 'Make-up class'], ['SPECIAL', 'Special class'], ['DEFENSE', 'Defense or presentation'], ['REVIEW', 'Review session'], ['ORG', 'Org activity or meeting']];

  // What the server allows (SettingsService). Checked here first so mistakes show at once.
  var SECTIONS = [
    { title: 'Room bookings', fields: [
      { key: 'booking_approval_required', type: 'switch', label: 'Some bookings wait for the Program Head',
        help: 'Off: every booking is approved at once. On: teachers\' bookings of the kinds below wait for the Program Head. Students\' and mayors\' bookings always wait.' },
      { key: 'booking_approval_types', type: 'types', label: 'Kinds that wait for approval', dependsOn: 'booking_approval_required' },
      { key: 'booking_min_lead_minutes', type: 'number', label: 'Book at least this far ahead', unit: 'minutes', min: 0, max: 10080 },
      { key: 'booking_max_minutes', type: 'number', label: 'Longest booking', unit: 'minutes', min: 15, max: 900 },
      { key: 'slot_lock_seconds', type: 'number', label: 'Hold a slot during a claim', unit: 'seconds', min: 30, max: 300,
        help: 'Others see "… is claiming this room" for at most this long.' },
    ] },
    { title: 'School day', hint: 'Every schedule and time picker uses this range, in 15-minute steps.', fields: [
      { key: 'schedule_day_start', type: 'time', label: 'Day starts' },
      { key: 'schedule_day_end', type: 'time', label: 'Day ends' },
    ] },
    { title: 'Petitions and attendance', fields: [
      { key: 'petition_min_default', type: 'number', label: 'Petitioners needed to reach the threshold', unit: 'students', min: 1, max: 500,
        help: 'The Program Head can set a different number on a petition.' },
      { key: 'qr_late_after_minutes', type: 'number', label: 'QR scans count as late after', unit: 'minutes', min: 0, max: 120,
        help: 'Counted from the start of the class.' },
    ] },
    { title: 'Notifications', fields: [
      { key: 'email_notifications', type: 'switch', label: 'Send every notification by email too', help: 'In-app notifications always appear under the bell.' },
    ] },
    { title: 'Student accounts', fields: [
      { key: 'student_id_pattern', type: 'pattern', label: 'Student ID format', help: 'A pattern every Student ID must match. ^[0-9]{4}-[0-9]{4}$ means 4 digits, a dash, 4 digits. The forms only let people type YYYY-XXXX (numbers and the dash), so keep this pattern unless the school changes its IDs.' },
      { key: 'student_id_example', type: 'text', label: 'Example shown to students', max: 40 },
      { key: 'default_signup_role', type: 'select', label: 'New sign-ups', options: [['STUDENT', 'Become students right away'], ['', 'Wait until an admin gives them a role']] },
    ] },
    { title: 'API', fields: [
      { key: 'api_rate_limit_per_minute', type: 'number', label: 'Calls per minute for each API key', unit: 'calls', min: 10, max: 10000 },
    ] },
  ];
  var FIELDS = [];
  SECTIONS.forEach(function (s) { FIELDS = FIELDS.concat(s.fields); });

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function duration(min) {
    min = Number(min);
    if (!isFinite(min)) return '';
    if (min < 60) return min + (min === 1 ? ' minute' : ' minutes');
    var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60, out = [];
    if (d) out.push(d + (d === 1 ? ' day' : ' days'));
    if (h) out.push(h + (h === 1 ? ' hour' : ' hours'));
    if (m) out.push(m + (m === 1 ? ' minute' : ' minutes'));
    return out.join(' ');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc;
    var form = document.querySelector('[data-settings]'), box = form.querySelector('[data-sections]');
    var bar = form.querySelector('[data-bar]'), dirtyText = form.querySelector('[data-dirty]');
    var saveBtn = form.querySelector('[data-save]'), resetBtn = form.querySelector('[data-reset]');
    var saved = {};

    // ---------- Drawing ----------
    function timeOptions() {
      var out = '';
      for (var t = 0; t < 24 * 60; t += 15) {
        var v = pad(Math.floor(t / 60)) + ':' + pad(t % 60);
        out += '<option value="' + v + '">' + esc(U.timeText(v)) + '</option>';
      }
      return out;
    }
    var TIME_OPTIONS = timeOptions();

    function fieldHtml(f) {
      var id = 'st-' + f.key, err = '<div class="invalid-feedback d-block" data-field-error="' + f.key + '" hidden></div>';
      var help = f.help ? '<div class="form-text">' + esc(f.help) + '</div>' : '';
      if (f.type === 'switch') {
        return '<div class="sp-fields-wide"><div class="form-check form-switch">' +
          '<input class="form-check-input" type="checkbox" role="switch" id="' + id + '" data-key="' + f.key + '">' +
          '<label class="form-check-label" for="' + id + '">' + esc(f.label) + '</label></div>' + help + err + '</div>';
      }
      if (f.type === 'types') {
        return '<fieldset class="sp-fields-wide" data-types-box><legend class="form-label">' + esc(f.label) + '</legend><div class="sp-check-grid">' +
          TYPES.map(function (t) {
            return '<label class="sp-inline-check"><input class="form-check-input" type="checkbox" value="' + t[0] + '" data-type-check> ' + esc(t[1]) + '</label>';
          }).join('') + '</div><div class="form-text" data-types-note></div>' + err + '</fieldset>';
      }
      var input;
      if (f.type === 'time') input = '<select class="form-select" id="' + id + '" data-key="' + f.key + '">' + TIME_OPTIONS + '</select>';
      else if (f.type === 'select') input = '<select class="form-select" id="' + id + '" data-key="' + f.key + '">' +
        f.options.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select>';
      else if (f.type === 'number') input = '<div class="input-group"><input class="form-control" type="number" inputmode="numeric" id="' + id + '" data-key="' + f.key +
        '" min="' + f.min + '" max="' + f.max + '" step="1"><span class="input-group-text">' + esc(f.unit) + '</span></div>' +
        '<div class="form-text" data-say="' + f.key + '"></div>';
      else input = '<input class="form-control' + (f.type === 'pattern' ? ' font-monospace' : '') + '" id="' + id + '" data-key="' + f.key + '" autocomplete="off" spellcheck="false"' +
        (f.max ? ' maxlength="' + f.max + '"' : '') + '>' + (f.type === 'pattern' ? '<div class="form-text" data-pattern-test></div>' : '');
      return '<div' + (f.type === 'pattern' ? ' class="sp-fields-wide"' : '') + '><label class="form-label" for="' + id + '">' + esc(f.label) + '</label>' + input + help + err + '</div>';
    }

    box.innerHTML = SECTIONS.map(function (s, i) {
      return '<section class="sp-card" aria-labelledby="st-sec-' + i + '"><div class="sp-card-head"><div><h2 id="st-sec-' + i + '">' + esc(s.title) + '</h2>' +
        (s.hint ? '<span class="sp-hint">' + esc(s.hint) + '</span>' : '') + '</div></div><div class="sp-fields">' + s.fields.map(fieldHtml).join('') + '</div></section>';
    }).join('');

    // ---------- Reading and writing the form ----------
    function el(key) { return box.querySelector('[data-key="' + key + '"]'); }
    function typesValue() {
      return Array.prototype.map.call(box.querySelectorAll('[data-type-check]:checked'), function (c) { return c.value; }).join(',');
    }
    function read(f) {
      if (f.type === 'types') return typesValue();
      var e = el(f.key);
      if (f.type === 'switch') return e.checked ? '1' : '0';
      return e.value.trim();
    }
    function norm(f, v) {
      v = v == null ? '' : String(v);
      if (f.type === 'types') return v.split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(Boolean).sort().join(',');
      if (f.type === 'switch') return v === '0' || v === '' ? '0' : '1';
      if (f.type === 'time') return v.slice(0, 5);
      return v;
    }
    function fill(f, v) {
      if (f.type === 'types') {
        var on = norm(f, v).split(',');
        box.querySelectorAll('[data-type-check]').forEach(function (c) { c.checked = on.indexOf(c.value) !== -1; });
        return;
      }
      var e = el(f.key);
      if (f.type === 'switch') e.checked = norm(f, v) === '1';
      else e.value = norm(f, v);
    }
    function changed() { return FIELDS.filter(function (f) { return norm(f, read(f)) !== norm(f, saved[f.key]); }); }

    // Checks in the browser (the server checks again).
    function problem(f) {
      var v = read(f);
      if (f.type === 'number') {
        if (!/^\d+$/.test(v) || +v < f.min || +v > f.max) return 'Use a whole number from ' + f.min + ' to ' + f.max + '.';
      }
      if ((f.key === 'schedule_day_start' || f.key === 'schedule_day_end') && el('schedule_day_start').value >= el('schedule_day_end').value) return 'The day must end after it starts.';
      if (f.type === 'pattern') {
        if (!v) return 'Type a pattern.';
        try { new RegExp(v); } catch (e) { return 'This is not a valid pattern.'; }
      }
      if (f.type === 'types' && read(FIELDS[0]) === '1' && !v) return 'Pick at least one kind, or turn the switch off.';
      return '';
    }
    function showError(key, text) {
      var slot = box.querySelector('[data-field-error="' + key + '"]'), input = el(key);
      if (!slot) return;
      slot.textContent = text || ''; slot.hidden = !text;
      if (input) input.classList.toggle('is-invalid', !!text);
    }

    function refresh() {
      FIELDS.forEach(function (f) {
        if (f.type === 'number') {
          var say = box.querySelector('[data-say="' + f.key + '"]'), v = read(f);
          say.textContent = f.unit === 'minutes' && /^\d+$/.test(v) && +v >= 60 ? '= ' + duration(+v) : '';
        }
      });
      // Approval kinds matter only while the switch is on.
      var on = read(FIELDS[0]) === '1', tb = box.querySelector('[data-types-box]');
      tb.classList.toggle('is-muted', !on);
      tb.querySelector('[data-types-note]').textContent = on ? 'Teachers\' bookings of these kinds wait. Other kinds are approved at once.' : 'The switch is off, so these do not matter now.';
      // Does the example match the pattern?
      var pt = box.querySelector('[data-pattern-test]'), pat = read(FIELDS.filter(function (f) { return f.type === 'pattern'; })[0]), ex = el('student_id_example').value.trim();
      try {
        var ok = new RegExp(pat).test(ex);
        pt.innerHTML = ex ? (ok ? '<i class="bi bi-check-circle text-success" aria-hidden="true"></i> The example ' + esc(ex) + ' matches.'
          : '<i class="bi bi-exclamation-triangle text-warning" aria-hidden="true"></i> The example ' + esc(ex) + ' does not match this pattern.') : '';
      } catch (e) { pt.textContent = ''; }
      var n = changed().length;
      dirtyText.textContent = n ? n + (n === 1 ? ' unsaved change' : ' unsaved changes') : 'No changes';
      saveBtn.disabled = resetBtn.disabled = !n;
      bar.classList.toggle('is-dirty', !!n);
    }

    function fillAll() {
      FIELDS.forEach(function (f) { fill(f, saved[f.key]); showError(f.key, ''); });
      refresh();
    }

    // ---------- Save ----------
    function save(ev) {
      ev.preventDefault();
      var list = changed(), bad = 0;
      FIELDS.forEach(function (f) { showError(f.key, ''); });
      list.forEach(function (f) { var p = problem(f); if (p) { showError(f.key, p); bad++; } });
      if (bad) { shell.notice('Fix the fields marked in red first.'); return; }
      // When the day moves later, save its end first so "end after start" holds at every step.
      var keys = list.map(function (f) { return f.key; });
      var si = keys.indexOf('schedule_day_start'), ei = keys.indexOf('schedule_day_end');
      if (si !== -1 && ei !== -1 && read(FIELDS.filter(function (f) { return f.key === 'schedule_day_start'; })[0]) >= norm({ type: 'time' }, saved.schedule_day_end)) {
        list.splice(ei, 1); list.splice(si, 0, FIELDS.filter(function (f) { return f.key === 'schedule_day_end'; })[0]);
      }
      saveBtn.disabled = resetBtn.disabled = true;
      dirtyText.textContent = 'Saving…';
      var failed = [], done = 0;
      list.reduce(function (p, f) {
        return p.then(function () {
          var body = {}; body[f.key] = read(f);
          return shell.call('PUT', '/settings', body).then(function (res) {
            if (res.ok) { done++; saved[f.key] = (res.data || {})[f.key]; return; }
            var fe = (res.error && res.error.fields) || {};
            failed.push(f.key);
            showError(f.key, fe[f.key] ? fe[f.key].join(' ') : U.errorText(res.error));
          });
        });
      }, Promise.resolve()).then(function () {
        refresh();
        FIELDS.forEach(function (f) { if (failed.indexOf(f.key) === -1) showError(f.key, ''); });
        if (!failed.length) shell.notice(done === 1 ? 'Setting saved.' : done + ' settings saved.', 'success');
        else shell.notice((done ? done + ' saved. ' : '') + failed.length + ' not saved; see the fields marked in red.');
        if (failed.length) { var first = el(failed[0]) || box.querySelector('[data-type-check]'); if (first) first.focus(); }
      });
    }

    box.addEventListener('input', refresh);
    box.addEventListener('change', refresh);
    form.addEventListener('submit', save);
    resetBtn.addEventListener('click', function () { fillAll(); shell.notice('Changes undone.', 'success'); });
    window.addEventListener('beforeunload', function (ev) { if (changed().length) { ev.preventDefault(); ev.returnValue = ''; } });

    shell.call('GET', '/settings').then(function (res) {
      form.querySelector('[data-loading]').remove();
      if (!res.ok) { box.hidden = false; box.innerHTML = U.errorBox(U.errorText(res.error)); return; }
      saved = res.data || {};
      box.hidden = false; bar.hidden = false;
      fillAll();
    });
  });
})();
