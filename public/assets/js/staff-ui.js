/*
 * SPACE — small helpers shared by the staff pages (owner: FE-2): batch adviser, Program Head, admin.
 *
 *   var U = SPACE.staff;
 *   U.listName(row)        "Last, First M." from last_name / first_name / middle_name / suffix (CLAUDE.md §5)
 *   U.timeText("13:30")    "1:30 PM"           U.dateText("2026-12-16") "Dec 16, 2026"
 *   U.errorText(error)     one readable message from an API error (never shows raw database text)
 *   U.errorBox(text)       red alert HTML
 *   U.dialog({title, html, go, goClass, run(body) -> Promise(res), after(res), init(body)})
 *                          one confirm/edit window for the whole page; field errors from the API are shown
 *                          under elements with data-field-error="<field>" inside html
 *   U.base()               the site's base path (for links)
 *   U.dot(text)            adds the final period unless the text already ends with one
 *   U.upload(path, form)   POST a file (FormData) to /api/v1<path>
 *   U.exportBar(...)       CSV + Google Sheets buttons for a report
 * Needs shell.js (SPACE.shell) and Bootstrap.
 */
(function () {
  'use strict';

  function shell() { return window.SPACE.shell; }
  function esc(v) { return shell().esc(v); }

  function listName(r) {
    if (!r) return '';
    var middle = (r.middle_name || '').trim();
    return (r.last_name || '') + ', ' + (r.first_name || '') + (middle ? ' ' + middle.charAt(0) + '.' : '') + (r.suffix ? ' ' + r.suffix : '');
  }
  function timeText(t) {
    var p = String(t || '').slice(0, 5).split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    if (isNaN(h)) return '';
    var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }
  function dateText(iso, opts) {
    var p = String(iso || '').slice(0, 10).split('-');
    if (p.length < 3) return '';
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' });
  }
  /** Ends a sentence with one period, even after a name like "One S." */
  function dot(text) { text = String(text || ''); return /[.!?]$/.test(text) ? text : text + '.'; }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }

  /** Friendly text for an API error. Database details (fields.sql) are never shown. */
  function errorText(err) {
    err = err || {};
    var f = err.fields || {};
    var msgs = Object.keys(f).filter(function (k) { return k !== 'sql' && Array.isArray(f[k]); }).map(function (k) { return f[k].join(' '); });
    if (msgs.length) return msgs.join(' ');
    if (err.code === 'CONFLICT' && f.sql) {
      if (/Duplicate/i.test(f.sql)) return 'That already exists.';
      if (/foreign key|still used/i.test(f.sql + ' ' + (err.message || ''))) return 'It is still used by other records, so it cannot be removed.';
    }
    return err.message || 'Something went wrong.';
  }
  function errorBox(text) {
    return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(text) + '</div>';
  }

  // ---------- One window per page ----------
  var modalEl = null, modal = null, current = null;
  function build() {
    modalEl = document.createElement('div');
    modalEl.className = 'modal fade';
    modalEl.id = 'staff-dialog';
    modalEl.tabIndex = -1;
    modalEl.setAttribute('aria-labelledby', 'staff-dialog-title');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML =
      '<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><form class="modal-content" novalidate>' +
        '<div class="modal-header"><h2 class="modal-title fs-5" id="staff-dialog-title"></h2>' +
          '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
        '<div class="modal-body" data-dialog-body></div>' +
        '<div class="modal-footer"><span class="me-auto small text-danger" data-dialog-status role="status"></span>' +
          '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>' +
          '<button type="submit" class="btn btn-primary" data-dialog-go>OK</button></div>' +
      '</form></div>';
    document.body.appendChild(modalEl);
    modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modalEl.querySelector('form').addEventListener('submit', submit);
    modalEl.addEventListener('hidden.bs.modal', function () { current = null; });
  }
  function dialog(opts) {
    if (!modalEl) build();
    current = opts;
    modalEl.querySelector('#staff-dialog-title').textContent = opts.title || '';
    // A fresh body each time, so listeners added by an earlier init() never run twice.
    var oldBody = modalEl.querySelector('[data-dialog-body]');
    var body = oldBody.cloneNode(false);
    oldBody.replaceWith(body);
    body.innerHTML = opts.html || '';
    var go = modalEl.querySelector('[data-dialog-go]');
    go.textContent = opts.go || 'OK';
    go.className = 'btn ' + (opts.goClass || 'btn-primary');
    go.disabled = false;
    go.hidden = !opts.run;
    modalEl.querySelector('[data-dialog-status]').textContent = '';
    modal.show();
    if (opts.init) opts.init(body);
  }
  function submit(ev) {
    ev.preventDefault();
    if (!current || !current.run) return;
    var opts = current, body = modalEl.querySelector('[data-dialog-body]'), go = modalEl.querySelector('[data-dialog-go]');
    var status = modalEl.querySelector('[data-dialog-status]');
    body.querySelectorAll('[data-field-error]').forEach(function (e) { e.textContent = ''; e.hidden = true; });
    body.querySelectorAll('.is-invalid').forEach(function (e) { e.classList.remove('is-invalid'); });
    status.textContent = '';
    go.disabled = true;
    Promise.resolve(opts.run(body)).then(function (res) {
      go.disabled = false;
      if (!res) return;                         // run() showed its own message (e.g. a missing field)
      if (!res.ok) {
        var f = (res.error && res.error.fields) || {}, placed = false;
        Object.keys(f).forEach(function (k) {
          var slot = body.querySelector('[data-field-error="' + k + '"]');
          if (slot && Array.isArray(f[k])) {
            slot.textContent = f[k].join(' '); slot.hidden = false; placed = true;
            var input = body.querySelector('[name="' + k + '"]'); if (input) input.classList.add('is-invalid');
          }
        });
        status.textContent = placed ? 'Check the fields marked in red.' : errorText(res.error);
        return;
      }
      current = null;
      modal.hide();
      if (opts.after) opts.after(res);
    });
  }
  /** For run(): show a message in the window and stop (returns nothing). */
  function stop(text) {
    if (modalEl) modalEl.querySelector('[data-dialog-status]').textContent = text;
    return null;
  }

  // ---------- Report export buttons: CSV download + Google Sheets ----------
  /**
   * U.exportBar(box, report, params)  report = daily | teaching-load | faculty-activity | room-usage | petition-demand
   *   CSV:    GET  /api/v1/exports/{report}?format=csv&…   (a plain download link; works without Google)
   *   Sheets: POST /api/v1/exports/{report} {…}            (writes its own tab of the shared Google Sheet; 502 when Google is down)
   * params() returns the current filters, e.g. {date: "2026-12-14"}.
   */
  function exportBar(box, report, params) {
    if (!box) return;
    box.innerHTML = '<a class="btn btn-outline-secondary btn-sm" data-export-csv href="#"><i class="bi bi-filetype-csv" aria-hidden="true"></i> CSV</a>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm" data-export-sheets><i class="bi bi-table" aria-hidden="true"></i> Google Sheets</button>';
    var link = box.querySelector('[data-export-csv]');
    var refresh = function () {
      var p = params() || {}, qs = Object.keys(p).filter(function (k) { return p[k] !== '' && p[k] != null; })
        .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(p[k]); }).join('&');
      link.href = base() + '/api/v1/exports/' + report + '?format=csv' + (qs ? '&' + qs : '');
    };
    link.addEventListener('mouseenter', refresh); link.addEventListener('focus', refresh); link.addEventListener('click', refresh);
    refresh();
    box.querySelector('[data-export-sheets]').addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      shell().call('POST', '/exports/' + report, params() || {}).then(function (res) {
        btn.disabled = false;
        if (!res.ok) { shell().notice(errorText(res.error)); return; }
        shell().notice('Sent to Google Sheets: tab "' + (res.data.tab || report) + '", ' + (res.data.rows || 0) + ' rows.', 'success');
      });
    });
    return { refresh: refresh };
  }

  /** Sends a file (multipart form) to the API, with the CSRF header. Same answer shape as shell.call. */
  function upload(path, formData) {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return fetch(base() + '/api/v1' + path, {
      method: 'POST', body: formData, credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-CSRF-Token': meta ? meta.content : '' },
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: { message: 'Unexpected answer from the server (' + res.status + ').' } }; });
    }).catch(function () { return { ok: false, error: { message: 'Cannot reach the server. Check your connection.' } }; });
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.staff = {
    exportBar: exportBar, upload: upload,
    listName: listName, timeText: timeText, dateText: dateText, base: base, dot: dot,
    errorText: errorText, errorBox: errorBox, dialog: dialog, stop: stop,
  };
})();
