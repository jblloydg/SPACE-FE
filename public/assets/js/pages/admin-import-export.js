/**
 * SPACE — Import and export (owner: FE-2). Page: app/Views/pages/admin/import-export.php
 * Import: rooms or the class schedule from a CSV file (read in the browser) or the Google Sheet.
 * Export: preview any report, then download CSV or send it to the Google Sheet (U.exportBar).
 */
(function () {
  'use strict';

  // Columns from database/import/templates/README.md. "optional" columns may be left out of the file.
  var COLUMNS = {
    rooms: {
      help: 'One row per room. Import rooms before the schedule.',
      cols: [
        ['code', 'Short unique code shown on schedules, e.g. RM-101'], ['name', 'e.g. Room 101'], ['building', 'e.g. IT Building'],
        ['floor', 'Number; 0 = ground floor'], ['capacity', 'Seats'], ['room_type', 'CLASSROOM or LABORATORY (LECTURE / LAB also work)'],
        ['photo_files', 'Optional. File names split by ";" (photos go in public/uploads/rooms/)', true], ['notes', 'e.g. Has projector'],
      ],
      sample: [
        ['code', 'name', 'building', 'floor', 'capacity', 'room_type', 'photo_files', 'notes'],
        ['RM-101', 'Room 101', 'IT Building', '1', '40', 'CLASSROOM', '', 'Has projector'],
        ['LAB-201', 'Computer Lab 1', 'IT Building', '2', '35', 'LABORATORY', '', ''],
      ],
    },
    schedule: {
      help: 'One row per class meeting: a subject that meets Mon and Wed is two rows. The term must already exist.',
      cols: [
        ['school_year', 'e.g. 2026-2027'], ['semester', 'FIRST, SECOND or SUMMER'], ['section_code', 'Leave empty to build it from year, pre-elective and letter'],
        ['year_level', '1 to 4'], ['pre_elective', 'Empty for 1st and 2nd year'], ['letter', 'Section letter'],
        ['subject_code', 'e.g. IT 101'], ['subject_title', ''], ['units', 'Empty = 3'],
        ['day', 'Mon, Tue, Wed, Thu, Fri, Sat (or M, T, W, Th, F, Sa)'], ['start_time', '24-hour, e.g. 08:00'], ['end_time', 'e.g. 10:00'],
        ['room_code', 'Must match a room code'], ['slot_type', 'LEC or LAB'],
        ['teacher_email', 'Optional. Usually empty: teachers claim their subjects in SPACE', true],
      ],
      sample: [
        ['school_year', 'semester', 'section_code', 'year_level', 'pre_elective', 'letter', 'subject_code', 'subject_title', 'units', 'day', 'start_time', 'end_time', 'room_code', 'slot_type', 'teacher_email'],
        ['2026-2027', 'FIRST', '', '1', '', 'X', 'IT 101', 'Introduction to Computing', '3', 'Mon', '08:00', '10:00', 'RM-101', 'LEC', ''],
        ['2026-2027', 'FIRST', '', '1', '', 'X', 'IT 101', 'Introduction to Computing', '3', 'Wed', '08:00', '09:00', 'RM-101', 'LEC', ''],
      ],
    },
  };
  var MAX_BYTES = 2 * 1024 * 1024;

  /** Small CSV reader (quotes, commas and new lines inside quotes). Returns rows of cells. */
  function parseCsv(text) {
    var rows = [], row = [], cell = '', q = false;
    text = text.replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.join('').trim() !== ''; });
  }
  function toCsv(rows) {
    return rows.map(function (r) {
      return r.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
    }).join('\r\n') + '\r\n';
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc;

    // ===================== Import =====================
    var form = document.querySelector('[data-import]'), result = document.querySelector('[data-result]');
    var fileInput = document.getElementById('im-file'), fileInfo = form.querySelector('[data-file-info]');
    var file = null, sheetsDriver = 'fake', sheetSet = false;

    function type() { return form.querySelector('[name="type"]:checked').value; }
    function source() { return form.querySelector('[name="source"]:checked').value; }
    function err(text) { var s = form.querySelector('[data-field-error="csv"]'); s.textContent = text || ''; s.hidden = !text; fileInput.classList.toggle('is-invalid', !!text); }

    function drawImportForm() {
      var t = COLUMNS[type()];
      form.querySelector('[data-type-help]').textContent = t.help;
      form.querySelector('[data-csv-box]').hidden = source() !== 'csv';
      form.querySelector('[data-range-box]').hidden = source() !== 'sheets';
      form.querySelector('[data-strict-box]').hidden = type() !== 'schedule';
      document.getElementById('im-range').placeholder = type();
      form.querySelector('[data-sheet-help]').textContent = sheetsDriver === 'fake'
        ? 'Google Sheets is in test mode: it reads the sample file for this tab.'
        : (sheetSet ? 'Reads the tab of the schedule sheet set by the leader.' : 'No Google Sheet is set up yet; use a CSV file.');
      form.querySelector('[data-columns]').innerHTML =
        '<div class="sp-table-wrap mt-2"><table class="table table-sm mb-0"><thead><tr><th scope="col">Column</th><th scope="col">What to put</th></tr></thead><tbody>' +
          t.cols.map(function (c) { return '<tr><td><code>' + esc(c[0]) + '</code></td><td>' + esc(c[1]) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' +
        '<button type="button" class="btn btn-outline-secondary btn-sm mt-2" data-template><i class="bi bi-download" aria-hidden="true"></i> Download a ' + esc(type() === 'rooms' ? 'rooms' : 'schedule') + ' template</button>';
      checkFile();
    }

    // Read the chosen file and check its first row before anything is sent.
    function checkFile() {
      err('');
      if (!file) { fileInfo.textContent = 'Save the sheet as "CSV UTF-8". The first row must be the column names.'; return; }
      var t = COLUMNS[type()], header = (file.rows[0] || []).map(function (h) { return h.trim().toLowerCase(); });
      var missing = t.cols.filter(function (c) { return !c[2] && header.indexOf(c[0]) === -1; }).map(function (c) { return c[0]; });
      if (missing.length) {
        err('This file is missing the column' + (missing.length > 1 ? 's ' : ' ') + missing.join(', ') + '. Is it the ' + (type() === 'rooms' ? 'rooms' : 'schedule') + ' file?');
      }
      else if (file.rows.length < 2) err('This file has no rows under the column names.');
      var n = file.rows.length - 1;
      fileInfo.textContent = file.name + ' · ' + n + (n === 1 ? ' row' : ' rows') + ' after the column names.';
    }

    fileInput.addEventListener('change', function () {
      var f = fileInput.files[0];
      file = null; result.innerHTML = '';
      if (!f) { checkFile(); return; }
      if (f.size > MAX_BYTES) { fileInput.value = ''; checkFile(); err('This file is over 2 MB. Split it, or check it is the right file.'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        file = { name: f.name, text: text, rows: parseCsv(text) };
        checkFile();
      };
      reader.onerror = function () { err('The file could not be read.'); };
      reader.readAsText(f);
    });
    form.addEventListener('change', function (ev) { if (ev.target.name === 'type' || ev.target.name === 'source') { result.innerHTML = ''; drawImportForm(); } });
    form.addEventListener('click', function (ev) {
      if (!ev.target.closest('[data-template]')) return;
      var blob = new Blob(['﻿' + toCsv(COLUMNS[type()].sample)], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = type() + '_template.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });

    function showResult(res) {
      if (!res.ok) {
        var e = res.error || {}, text = e.message || U.errorText(e);
        if (e.code === 'IMPORT_ROW_INVALID' || e.code === 'IMPORT_EMPTY') text = e.message;
        result.innerHTML = U.errorBox(text + (e.code === 'IMPORT_ROW_INVALID' ? ' Nothing was imported; fix that row and try again.' : ''));
        return;
      }
      var d = res.data || {}, w = d.warnings || [];
      result.innerHTML = '<div class="alert alert-success mb-0" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i> ' +
        esc(d.imported + (d.imported === 1 ? ' row' : ' rows') + ' imported into ' + (d.type === 'rooms' ? 'rooms' : 'the class schedule') + '.') +
        (w.length ? '<div class="mt-2"><strong>' + w.length + (w.length === 1 ? ' warning' : ' warnings') + '</strong> (these were still added):<ul class="mb-0 mt-1">' +
          w.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') + '</div>';
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      result.innerHTML = '';
      var body = { source: source() };
      if (source() === 'csv') {
        if (!file) { err('Choose a CSV file first.'); fileInput.focus(); return; }
        checkFile();
        if (!form.querySelector('[data-field-error="csv"]').hidden) { fileInput.focus(); return; }
        body.csv = file.text;
      } else {
        var range = document.getElementById('im-range').value.trim();
        if (range) body.range = range;
      }
      if (type() === 'schedule') body.strict = document.getElementById('im-strict').checked;
      var what = type() === 'rooms' ? 'rooms' : 'class schedule';
      var count = source() === 'csv' ? (file.rows.length - 1) + (file.rows.length === 2 ? ' row' : ' rows') + ' from ' + file.name : 'the "' + (body.range || type()) + '" tab of the Google Sheet';
      U.dialog({
        title: 'Import the ' + what + '?', go: 'Import',
        html: '<p>SPACE will load <strong>' + esc(count) + '</strong>.</p><p class="mb-0 small text-body-secondary">' +
          (type() === 'rooms' ? 'Rooms with the same code are updated. ' : 'Sections, subjects and classes that already exist are updated, not doubled. ') +
          'If any row is wrong, nothing is imported and the row number is shown.</p>',
        run: function () {
          return shell.call('POST', '/imports/' + type(), body).then(function (res) {
            if (!res.ok) { showResult(res); return { ok: true, data: null }; }   // close the window; the message is on the page
            return res;
          });
        },
        after: function (res) {
          if (!res.data) { result.scrollIntoView({ block: 'nearest' }); return; }
          showResult(res);
          shell.notice('Import finished.', 'success');
        },
      });
    });

    // ===================== Export =====================
    var reportSel = document.getElementById('ex-report'), paramBox = document.querySelector('[data-ex-params]');
    var exportBox = document.querySelector('[data-ex-export]'), preview = document.querySelector('[data-ex-preview]');
    var terms = [], seq = 0;

    function termOptions() {
      return terms.map(function (t) { return '<option value="' + esc(t.id) + '"' + (Number(t.is_active) ? ' selected' : '') + '>' + esc(t.label + (Number(t.is_active) ? ' (current)' : '')) + '</option>'; }).join('');
    }
    function drawParams() {
      var r = reportSel.value, d = today(), html = '';
      if (r === 'daily') html = '<label class="visually-hidden" for="ex-date">Date</label><input class="form-control" type="date" id="ex-date" data-p="date" value="' + d + '">';
      else if (r === 'faculty-activity') html = '<label class="visually-hidden" for="ex-month">Month</label><input class="form-control" type="month" id="ex-month" data-p="month" value="' + d.slice(0, 7) + '">';
      else if (r === 'room-usage') html = '<label class="visually-hidden" for="ex-from">From</label><input class="form-control" type="date" id="ex-from" data-p="date_from" value="' + d.slice(0, 8) + '01">' +
        '<label class="visually-hidden" for="ex-to">To</label><input class="form-control" type="date" id="ex-to" data-p="date_to" value="' + d + '">';
      else html = '<label class="visually-hidden" for="ex-term">Term</label><select class="form-select" id="ex-term" data-p="term_id">' + termOptions() + '</select>';
      paramBox.innerHTML = html;
      U.exportBar(exportBox, r, params);
      loadPreview();
    }
    function params() {
      var p = {};
      paramBox.querySelectorAll('[data-p]').forEach(function (el) { if (el.value) p[el.getAttribute('data-p')] = el.value; });
      return p;
    }
    function loadPreview() {
      var mine = ++seq, p = params();
      if (p.date_from && p.date_to && p.date_to < p.date_from) { preview.innerHTML = U.errorBox('The end date must be on or after the start date.'); return; }
      var qs = Object.keys(p).map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
      preview.innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading the preview…</p>';
      shell.call('GET', '/exports/' + reportSel.value + (qs ? '?' + qs : '')).then(function (res) {
        if (mine !== seq) return;
        if (!res.ok) { preview.innerHTML = U.errorBox(U.errorText(res.error)); return; }
        var rows = res.data.rows || [], head = rows[0] || [], body = rows.slice(1), shown = body.slice(0, 25);
        preview.innerHTML = '<p class="sp-hint mb-2">' + esc(res.data.title) + ' · ' + body.length + (body.length === 1 ? ' row' : ' rows') +
          (body.length > shown.length ? ' (showing the first ' + shown.length + '; the file has all of them)' : '') + '</p>' +
          (body.length ? '<div class="sp-table-wrap"><table class="table table-sm mb-0"><thead><tr>' + head.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
            '</tr></thead><tbody>' + shown.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c == null ? '' : c) + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>' : '<p class="sp-empty-line mb-0">No data for this choice.</p>');
      });
    }
    reportSel.addEventListener('change', drawParams);
    paramBox.addEventListener('change', loadPreview);

    // ---------- Start ----------
    drawImportForm();
    shell.call('GET', '/integrations').then(function (res) {
      if (!res.ok) return;
      sheetsDriver = res.data.drivers.sheets; sheetSet = !!res.data.sheet_id_set;
      drawImportForm();
    });
    shell.call('GET', '/terms').then(function (res) {
      if (res.ok) terms = (res.data || []).sort(function (a, b) { return a.start_date < b.start_date ? 1 : -1; });
      drawParams();
    });
  });
})();
