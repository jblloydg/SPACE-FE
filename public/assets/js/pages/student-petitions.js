/**
 * SPACE — Petitions (owner: FE-1). Page: app/Views/pages/student/petitions.php
 * ------------------------------------------------------------------
 *   - List       GET    /api/v1/petitions   (each row has i_signed, signature_count, min_required, progress)
 *   - File       POST   /api/v1/petitions   {"subject_id","kind","term_id","availability":[{day_of_week,start_time,end_time}],"note"?}
 *                409 PETITION_EXISTS -> error.fields.petition_id: we offer to sign that one instead
 *   - Sign       POST   /api/v1/petitions/{id}/sign   {"availability":[…],"note"?}
 *   - Withdraw   DELETE /api/v1/petitions/{id}/sign
 *   - Subjects GET /subjects · Terms GET /terms · 15-minute steps GET /config (time_grid)
 * Signing is only possible while the petition is OPEN or THRESHOLD_REACHED.
 */
(function () {
  'use strict';

  var shell, esc;
  var petitions = [];
  var steps = [];              // "07:00", "07:15", … from /config
  var mode = 'file';           // 'file' | 'sign'
  var signId = null;
  var loadedLists = false;
  var defaultTerm = null;      // the next term (petitions are usually for the coming semester or summer)

  var STATUS = {
    OPEN: 'Open', THRESHOLD_REACHED: 'Enough signatures', OPENED: 'Class opened', FACULTY_ASSIGNED: 'Teacher assigned',
    SCHEDULED: 'Scheduled', CLOSED: 'Closed', CANCELLED: 'Cancelled',
  };
  var SIGNING = { OPEN: true, THRESHOLD_REACHED: true };
  var DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function q(sel, root) { return (root || document).querySelector(sel); }
  function modal() { return window.bootstrap.Modal.getOrCreateInstance(q('#petition-form')); }
  function timeText(t) {
    var h = +t.slice(0, 2), m = t.slice(3, 5);
    return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM'));
  }

  // ---------- list ----------
  function load() {
    return shell.call('GET', '/petitions').then(function (res) {
      if (!res.ok) { q('[data-list]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load petitions.') + '</div>'; return; }
      petitions = res.data || [];
      draw();
    });
  }

  function card(p) {
    var need = Math.max(1, Number(p.min_required) || 1);
    var count = Number(p.signature_count) || 0;
    var pct = Math.min(100, Math.round(count / need * 100));
    var canSign = !!SIGNING[p.status];
    var teacher = p.claimed_by && (p.claimed_by.name || p.claimed_by.name_first_last);
    var actions = '';
    if (p.i_signed) {
      actions = '<span class="sp-chip" data-status="CONFIRMED"><i class="bi bi-check2" aria-hidden="true"></i> You signed</span>' +
        (canSign ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-withdraw="' + esc(p.id) + '">Withdraw</button>' : '');
    } else if (canSign) {
      actions = '<button type="button" class="btn btn-primary" data-sign="' + esc(p.id) + '">Sign this petition</button>';
    }
    return '<article class="sp-petition' + (p.i_signed ? ' is-mine' : '') + '">' +
      '<div class="sp-petition-top">' +
        '<span class="sp-code-tag">' + esc(p.subject.code) + '</span>' +
        '<span class="sp-chip" data-kind="' + esc(p.kind) + '">' + (p.kind === 'SUMMER' ? 'Summer class' : 'During a semester') + '</span>' +
        '<span class="sp-chip" data-status="' + esc(p.status) + '">' + esc(STATUS[p.status] || p.status) + '</span>' +
      '</div>' +
      '<h2 class="sp-petition-title">' + esc(p.subject.title) + '</h2>' +
      '<p class="sp-petition-term">' + esc(p.term ? p.term.label : '') + (teacher ? ' · Teacher: ' + esc(teacher) : '') + '</p>' +
      '<div class="sp-petition-progress">' +
        '<div class="sp-petition-count"><strong>' + count + '</strong> of ' + need + ' signatures needed</div>' +
        '<div class="progress" role="progressbar" aria-label="Signatures" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100">' +
          '<div class="progress-bar" style="width:' + pct + '%"></div></div>' +
        (p.status === 'THRESHOLD_REACHED' ? '<p class="sp-petition-note">Enough students signed. Waiting for the Program Head to open the class.</p>' : '') +
        (p.status_note ? '<p class="sp-petition-note">' + esc(p.status_note) + '</p>' : '') +
      '</div>' +
      (actions ? '<div class="sp-petition-actions">' + actions + '</div>' : '') +
    '</article>';
  }

  function draw() {
    var text = q('[data-search]').value.trim().toLowerCase();
    var kind = q('[data-kind]').value;
    var show = q('[data-show]').value;
    var list = petitions.filter(function (p) {
      if (kind && p.kind !== kind) return false;
      if (show === 'active' && !SIGNING[p.status]) return false;
      if (show === 'mine' && !p.i_signed) return false;
      if (text && (p.subject.code + ' ' + p.subject.title).toLowerCase().indexOf(text) < 0) return false;
      return true;
    });
    var box = q('[data-list]');
    if (!list.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-megaphone" aria-hidden="true"></i>' +
        '<strong>' + (petitions.length ? 'No petition matches' : 'No petitions yet') + '</strong>' +
        'Need a subject that is not offered? File a petition so others can sign it.' +
        '<div class="mt-3"><button type="button" class="btn btn-primary" data-file>File a petition</button></div></div></div>';
      return;
    }
    box.innerHTML = list.map(card).join('');
  }

  // ---------- availability rows ----------
  function options(selected) {
    return steps.map(function (s) { return '<option value="' + s + '"' + (s === selected ? ' selected' : '') + '>' + timeText(s) + '</option>'; }).join('');
  }
  function addRow(day, from, to) {
    var n = document.querySelectorAll('[data-avail-row]').length;
    var row = document.createElement('div');
    row.className = 'sp-avail-row';
    row.setAttribute('data-avail-row', '');
    row.innerHTML =
      '<label class="visually-hidden" for="av-day-' + n + '">Day</label>' +
      '<select class="form-select" id="av-day-' + n + '" data-day>' + DAYS.slice(1).map(function (d, i) {
        return '<option value="' + (i + 1) + '"' + (i + 1 === day ? ' selected' : '') + '>' + d + '</option>';
      }).join('') + '</select>' +
      '<label class="visually-hidden" for="av-from-' + n + '">From</label>' +
      '<select class="form-select" id="av-from-' + n + '" data-from>' + options(from) + '</select>' +
      '<span class="sp-avail-to" aria-hidden="true">to</span>' +
      '<label class="visually-hidden" for="av-to-' + n + '">To</label>' +
      '<select class="form-select" id="av-to-' + n + '" data-to>' + options(to) + '</select>' +
      '<button type="button" class="btn btn-outline-secondary sp-icon-btn" data-avail-remove aria-label="Remove this time"><i class="bi bi-x-lg" aria-hidden="true"></i></button>';
    q('[data-avail-rows]').appendChild(row);
  }
  function readRows() {
    return Array.prototype.map.call(document.querySelectorAll('[data-avail-row]'), function (r) {
      return { day_of_week: +q('[data-day]', r).value, start_time: q('[data-from]', r).value, end_time: q('[data-to]', r).value };
    });
  }

  // ---------- form ----------
  function loadLists() {
    if (loadedLists) return Promise.resolve();
    return Promise.all([
      shell.call('GET', '/config'),
      shell.call('GET', '/subjects?per_page=100'),
      shell.call('GET', '/terms?per_page=100'),
    ]).then(function (r) {
      var grid = (r[0].ok && r[0].data.time_grid) || { from: '07:00', to: '22:00', step_minutes: 15 };
      steps = [];
      var toMin = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); };
      for (var m = toMin(grid.from); m <= toMin(grid.to); m += grid.step_minutes || 15) {
        steps.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
      }
      var subj = q('#pf-subject');
      if (!r[1].ok) throw new Error(r[1].error.message || 'Could not load subjects.');
      subj.innerHTML = '<option value="">Choose a subject</option>' + (r[1].data || [])
        .filter(function (s) { return Number(s.is_active) !== 0 && !s.deleted_at; })
        .map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.code + ' · ' + s.title) + '</option>'; }).join('');
      var today = new Date().toISOString().slice(0, 10);
      var terms = (r[2].ok ? r[2].data : []).filter(function (t) { return !t.end_date || t.end_date >= today; })
        .sort(function (a, b) { return a.start_date < b.start_date ? -1 : 1; });
      q('#pf-term').innerHTML = terms.map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.label) + (Number(t.is_active) ? ' (now)' : '') + '</option>';
      }).join('') || '<option value="">Current term</option>';
      // Default to the next term: petitions are usually for the coming semester or summer.
      var next = terms.filter(function (t) { return !Number(t.is_active); })[0];
      if (next) { defaultTerm = String(next.id); q('#pf-term').value = defaultTerm; }
      loadedLists = true;
    });
  }

  function clearErrors() {
    document.querySelectorAll('#petition-form [data-error]').forEach(function (e) { e.textContent = ''; });
    document.querySelectorAll('#petition-form .is-invalid').forEach(function (e) { e.classList.remove('is-invalid'); });
    var box = q('[data-form-error]'); box.hidden = true; box.innerHTML = '';
  }

  function openForm(newMode, petition) {
    loadLists().then(function () {
      mode = newMode;
      signId = petition ? petition.id : null;
      q('[data-form]').reset();
      if (defaultTerm) q('#pf-term').value = defaultTerm;   // reset() picked the first term again
      clearErrors();
      q('[data-avail-rows]').innerHTML = '';
      addRow(1, '08:00', '12:00');
      document.querySelectorAll('[data-file-only]').forEach(function (el) { el.hidden = mode !== 'file'; });
      var what = q('[data-sign-what]');
      what.hidden = mode !== 'sign';
      if (petition) what.textContent = 'You are signing the petition for ' + petition.subject.code + ' · ' + petition.subject.title + ' (' + (petition.term ? petition.term.label : '') + ').';
      q('#petition-form-title').textContent = mode === 'file' ? 'File a petition' : 'Sign this petition';
      q('[data-submit]').textContent = mode === 'file' ? 'File petition' : 'Sign petition';
      modal().show();
    }).catch(function (err) { shell.notice(err.message || 'Could not open the form.'); });
  }

  function showErrors(err) {
    var f = err.fields || {};
    var shown = false;
    Object.keys(f).forEach(function (key) {
      var msg = [].concat(f[key]).join(' ');
      var top = key.split('.')[0];
      var box = q('#petition-form [data-error="' + top + '"]');
      if (box && msg) {
        var rowNo = key.match(/^availability\.(\d+)/);
        box.textContent = (rowNo ? 'Time ' + (+rowNo[1] + 1) + ': ' : '') + msg;
        var input = q('#petition-form [name="' + top + '"]'); if (input) input.classList.add('is-invalid');
        shown = true;
      }
    });
    if (!shown || err.code === 'PETITION_EXISTS') {
      var box2 = q('[data-form-error]');
      box2.hidden = false;
      box2.innerHTML = esc(err.message || 'Could not save.') +
        (err.code === 'PETITION_EXISTS' && f.petition_id ? ' <button type="button" class="btn btn-sm btn-light ms-2" data-sign-existing="' + esc(f.petition_id) + '">Sign it instead</button>' : '');
    }
  }

  function submit(ev) {
    ev.preventDefault();
    clearErrors();
    var body = { availability: readRows() };
    var note = q('#pf-note').value.trim();
    if (note) body.note = note;
    if (!body.availability.length) { q('[data-error="availability"]').textContent = 'Add at least one day and time.'; return; }
    var path = '/petitions/' + signId + '/sign';
    if (mode === 'file') {
      body.subject_id = +q('#pf-subject').value || null;
      body.kind = q('#pf-kind').value;
      if (q('#pf-term').value) body.term_id = +q('#pf-term').value;
      if (!body.subject_id) { q('[data-error="subject_id"]').textContent = 'Choose a subject.'; q('#pf-subject').classList.add('is-invalid'); return; }
      path = '/petitions';
    }
    var btn = q('[data-submit]');
    btn.disabled = true;
    shell.call('POST', path, body).then(function (res) {
      btn.disabled = false;
      if (!res.ok) { showErrors(res.error); return; }
      modal().hide();
      shell.notice(mode === 'file' ? 'Petition filed. Your signature is counted.' : 'Signed. Thank you!', 'success');
      load();
    });
  }

  // ---------- start ----------
  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    load();

    ['[data-search]', '[data-kind]', '[data-show]'].forEach(function (s) {
      q(s).addEventListener(s === '[data-search]' ? 'input' : 'change', draw);
    });
    q('[data-form]').addEventListener('submit', submit);
    q('[data-avail-add]').addEventListener('click', function () {
      var last = readRows().pop();
      addRow(last ? Math.min(7, last.day_of_week + 1) : 1, last ? last.start_time : '08:00', last ? last.end_time : '12:00');
    });

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t.closest('[data-file]')) { openForm('file'); return; }
      var s = t.closest('[data-sign]');
      if (s) { openForm('sign', petitions.filter(function (p) { return String(p.id) === s.getAttribute('data-sign'); })[0]); return; }
      var ex = t.closest('[data-sign-existing]');
      if (ex) {
        var id = ex.getAttribute('data-sign-existing');
        var keep = readRows();
        var p = petitions.filter(function (x) { return String(x.id) === id; })[0];
        if (!p) { shell.notice('That petition is not in the list. Reload the page.'); return; }
        mode = 'sign'; signId = p.id;
        clearErrors();
        document.querySelectorAll('[data-file-only]').forEach(function (el) { el.hidden = true; });
        var what = q('[data-sign-what]'); what.hidden = false;
        what.textContent = 'You are signing the petition for ' + p.subject.code + ' · ' + p.subject.title + '. Your times are kept.';
        q('#petition-form-title').textContent = 'Sign this petition';
        q('[data-submit]').textContent = 'Sign petition';
        if (!keep.length) addRow(1, '08:00', '12:00');
        return;
      }
      if (t.closest('[data-avail-remove]')) {
        var rows = document.querySelectorAll('[data-avail-row]');
        if (rows.length > 1) t.closest('[data-avail-row]').remove();
        else shell.notice('Keep at least one time.', 'warning');
        return;
      }
      var w = t.closest('[data-withdraw]');
      if (w) {
        if (!window.confirm('Withdraw your signature from this petition?')) return;
        w.disabled = true;
        shell.call('DELETE', '/petitions/' + encodeURIComponent(w.getAttribute('data-withdraw')) + '/sign').then(function (res) {
          if (!res.ok) { w.disabled = false; shell.notice(res.error.message || 'Could not withdraw.'); return; }
          shell.notice('Signature withdrawn.', 'success');
          load();
        });
      }
    });
  });
})();
