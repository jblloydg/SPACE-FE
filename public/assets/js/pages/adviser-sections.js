/**
 * SPACE — Sections with the code builder (owner: FE-2). Page: app/Views/pages/adviser/sections.php
 *   GET  /me, /terms, /pre-electives
 *   GET  /sections/preview-code?year_level=&pre_elective_id=&letter=   (live, while typing)
 *   GET  /sections?adviser_id=&term_id=        POST /sections   PUT /sections/{id}   DELETE /sections/{id}
 */
(function () {
  'use strict';

  var shell, U, esc;
  var meId = null, terms = [], preElectives = [], sections = [];
  var year = 1, editing = null, previewSeq = 0, previewTimer = null, generated = '';
  var YEARS = { 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' };

  function q(sel) { return document.querySelector(sel); }
  // "all" when the admin opens this page (/admin/…): every section, not only the adviser's own.
  function scopeAll() { var h = document.querySelector('[data-scope]'); return !!h && h.getAttribute('data-scope') === 'all'; }
  function area() { return scopeAll() ? '/admin' : '/adviser'; }
  function needsPe() { return year >= 3; }

  function load() {
    return Promise.all([shell.call('GET', '/me'), shell.call('GET', '/terms?per_page=50'), shell.call('GET', '/pre-electives?per_page=100'),
      scopeAll() ? shell.call('GET', '/users?role=BATCH_ADVISER&status=ACTIVE&per_page=100') : Promise.resolve(null)]).then(function (r) {
      if (r[3] && q('#sc-adviser')) {
        var advisers = (r[3].ok ? r[3].data || [] : []).sort(function (a, b) { return U.listName(a).localeCompare(U.listName(b)); });
        q('#sc-adviser').innerHTML = '<option value="">Choose the batch adviser</option>' + advisers.map(function (a) {
          return '<option value="' + esc(a.id) + '">' + esc(U.listName(a)) + '</option>';
        }).join('');
      }
      if (!r[0].ok) { q('[data-list]').innerHTML = U.errorBox(U.errorText(r[0].error)); return; }
      meId = r[0].data.id;
      terms = (r[1].ok ? r[1].data || [] : []).slice().sort(function (a, b) { return Number(b.is_active) - Number(a.is_active) || (a.start_date < b.start_date ? 1 : -1); });
      preElectives = r[2].ok ? r[2].data || [] : [];
      var opts = terms.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.label + (Number(t.is_active) ? ' (current)' : '')) + '</option>'; }).join('');
      q('[data-term-filter]').innerHTML = opts;
      q('#sc-term').innerHTML = opts;
      q('#sc-pe').innerHTML = '<option value="">Choose the pre-elective</option>' + preElectives.map(function (p) {
        return '<option value="' + esc(p.id) + '">' + esc(p.code + (p.name ? ' · ' + p.name : '')) + '</option>';
      }).join('');
      setYear(1);
      loadList();
    });
  }

  // ---------- List ----------
  function loadList() {
    var termId = q('[data-term-filter]').value;
    return shell.call('GET', '/sections?per_page=100' + (scopeAll() ? '' : '&adviser_id=' + meId) + (termId ? '&term_id=' + termId : '')).then(function (res) {
      var box = q('[data-list]');
      if (!res.ok) { box.innerHTML = U.errorBox(U.errorText(res.error)); return; }
      sections = res.data || [];
      q('[data-count]').textContent = sections.length + (sections.length === 1 ? ' section' : ' sections');
      if (!sections.length) {
        box.innerHTML = '<div class="sp-empty"><i class="bi bi-collection" aria-hidden="true"></i><strong>No sections in this term</strong>Make one with the form.</div>';
        return;
      }
      box.innerHTML = '<div class="sp-list">' + sections.map(function (s) {
        return '<article class="sp-list-item sp-request">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title sp-section-code-sm">' + esc(s.code) + '</span>' +
            '<span class="sp-list-sub">' + esc(YEARS[s.year_level] + (s.pre_elective_code ? ' · ' + s.pre_elective_code : '') + ' · letter ' + s.letter) + '</span>' +
            '<span class="sp-list-sub">' + esc(s.offering_count + (Number(s.offering_count) === 1 ? ' subject' : ' subjects') + ' · mayor: ' + (s.mayor_name || 'none yet')) + '</span>' +
            (scopeAll() ? '<span class="sp-list-sub">' + esc('Batch adviser: ' + (s.adviser_name || 'none')) + '</span>' : '') +
          '</div>' +
          '<div class="sp-request-actions">' +
            '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + area() + '/offerings?section=' + s.id) + '">Subjects</a>' +
            '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + area() + '/students?section=' + s.id) + '">Students</a>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-edit="' + esc(s.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-delete="' + esc(s.id) + '">Delete</button>' +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    });
  }

  // ---------- Code builder ----------
  function setYear(y) {
    year = y;
    document.querySelectorAll('[data-year]').forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-year')) === y ? 'true' : 'false'); });
    q('[data-pe-wrap]').hidden = !needsPe();
    q('[data-letter-step]').textContent = needsPe() ? '3' : '2';
    if (!needsPe()) q('#sc-pe').value = '';
    preview();
  }

  function preview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      var letter = q('#sc-letter').value.trim().toUpperCase();
      var pe = q('#sc-pe').value;
      var out = q('[data-code-preview]');
      clearErrors();
      if (!/^[A-Z]$/.test(letter)) { out.textContent = '—'; generated = ''; showErr('letter', letter ? 'Use one letter, A to Z.' : ''); return; }
      if (needsPe() && !pe) { out.textContent = '—'; generated = ''; return; }
      var seq = ++previewSeq;
      shell.call('GET', '/sections/preview-code?year_level=' + year + (needsPe() ? '&pre_elective_id=' + pe : '') + '&letter=' + letter).then(function (res) {
        if (seq !== previewSeq) return;
        if (!res.ok) { out.textContent = '—'; generated = ''; showErr('pre_elective_id', U.errorText(res.error)); return; }
        generated = res.data.code;
        out.textContent = generated;
        if (!q('[data-own-code]').checked) q('#sc-code').value = generated;
      });
    }, 200);
  }

  function clearErrors() {
    document.querySelectorAll('[data-form] [data-field-error]').forEach(function (e) { e.textContent = ''; e.hidden = true; });
  }
  function showErr(field, text) {
    var e = q('[data-form] [data-field-error="' + field + '"]');
    if (e) { e.textContent = text || ''; e.hidden = !text; }
  }

  function startEdit(id) {
    var s = sections.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!s) return;
    editing = s;
    q('[data-form-title]').textContent = 'Edit ' + s.code;
    q('[data-save]').textContent = 'Save changes';
    q('[data-cancel-edit]').hidden = false;
    q('#sc-term').value = String(s.term_id);
    if (q('#sc-adviser')) q('#sc-adviser').value = String(s.adviser_id || '');
    q('#sc-letter').value = s.letter;
    setYear(Number(s.year_level));
    q('#sc-pe').value = s.pre_elective_id ? String(s.pre_elective_id) : '';
    q('[data-own-code]').checked = false;
    q('#sc-code').hidden = true;
    q('#sc-code').value = s.code;
    preview();
    q('[data-form]').scrollIntoView({ block: 'nearest' });
    q('#sc-letter').focus();
  }
  function resetForm() {
    editing = null;
    q('[data-form-title]').textContent = 'New section';
    q('[data-save]').textContent = 'Create section';
    q('[data-cancel-edit]').hidden = true;
    q('#sc-term').value = q('[data-term-filter]').value;
    if (q('#sc-adviser')) q('#sc-adviser').value = '';
    q('#sc-letter').value = 'A';
    q('[data-own-code]').checked = false;
    q('#sc-code').hidden = true;
    q('[data-form-status]').textContent = '';
    setYear(1);
  }

  function save(ev) {
    ev.preventDefault();
    clearErrors();
    var letter = q('#sc-letter').value.trim().toUpperCase();
    var body = { term_id: Number(q('#sc-term').value), year_level: year, letter: letter, pre_elective_id: needsPe() ? Number(q('#sc-pe').value) || null : null };
    if (q('#sc-adviser')) {
      body.adviser_id = Number(q('#sc-adviser').value) || null;
      if (!body.adviser_id) { showErr('adviser_id', 'Choose the batch adviser of this section.'); q('#sc-adviser').focus(); return; }
    }
    if (!/^[A-Z]$/.test(letter)) { showErr('letter', 'Use one letter, A to Z.'); q('#sc-letter').focus(); return; }
    if (needsPe() && !body.pre_elective_id) { showErr('pre_elective_id', 'Pick the pre-elective for 3rd and 4th year sections.'); q('#sc-pe').focus(); return; }
    if (q('[data-own-code]').checked) {
      var code = q('#sc-code').value.trim().toUpperCase();
      if (!/^[A-Z0-9-]{1,20}$/.test(code)) { showErr('code', 'Use letters, numbers and dashes only (up to 20).'); q('#sc-code').focus(); return; }
      body.code = code;
    }
    var btn = q('[data-save]'), status = q('[data-form-status]');
    btn.disabled = true; status.textContent = 'Saving…';
    var req = editing ? shell.call('PUT', '/sections/' + editing.id, body) : shell.call('POST', '/sections', body);
    req.then(function (res) {
      btn.disabled = false; status.textContent = '';
      if (!res.ok) {
        var f = res.error.fields || {}, placed = false;
        ['letter', 'code', 'pre_elective_id', 'year_level', 'term_id', 'adviser_id'].forEach(function (k) {
          if (Array.isArray(f[k])) { showErr(k === 'year_level' || k === 'term_id' ? 'letter' : k, f[k].join(' ')); placed = true; }
        });
        if (!placed) status.textContent = U.errorText(res.error);
        return;
      }
      shell.notice((editing ? 'Section saved: ' : 'Section created: ') + res.data.code + '.', 'success');
      q('[data-term-filter]').value = String(res.data.term_id);
      resetForm();
      loadList();
    });
  }

  function remove(id) {
    var s = sections.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!s) return;
    U.dialog({
      title: 'Delete section ' + s.code + '?', go: 'Delete', goClass: 'btn-danger',
      html: '<p class="mb-0">' + (Number(s.offering_count)
        ? 'This section still has ' + esc(s.offering_count) + ' subject(s). Remove them under <strong>Subjects</strong> first.'
        : 'The section is removed from this term.') + '</p>',
      // With subjects still in it the server refuses, so there is no Delete button then.
      run: Number(s.offering_count) ? null : function () { return shell.call('DELETE', '/sections/' + s.id); },
      after: function () { shell.notice('Section ' + s.code + ' deleted.', 'success'); if (editing && editing.id === s.id) resetForm(); loadList(); },
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    esc = shell.esc;
    document.querySelectorAll('[data-year]').forEach(function (b) { b.addEventListener('click', function () { setYear(Number(b.getAttribute('data-year'))); }); });
    q('#sc-pe').addEventListener('change', preview);
    q('#sc-letter').addEventListener('input', function () { this.value = this.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1); preview(); });
    q('[data-own-code]').addEventListener('change', function () {
      q('#sc-code').hidden = !this.checked;
      if (this.checked) { q('#sc-code').value = generated || q('#sc-code').value; q('#sc-code').focus(); }
      else q('#sc-code').value = generated;
    });
    q('#sc-code').addEventListener('input', function () { this.value = this.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''); });
    q('[data-form]').addEventListener('submit', save);
    q('[data-cancel-edit]').addEventListener('click', resetForm);
    q('[data-term-filter]').addEventListener('change', function () { if (!editing) q('#sc-term').value = this.value; loadList(); });
    q('[data-list]').addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-edit]'))) startEdit(t.getAttribute('data-edit'));
      else if ((t = ev.target.closest('[data-delete]'))) remove(t.getAttribute('data-delete'));
    });
    load();
  });
})();
