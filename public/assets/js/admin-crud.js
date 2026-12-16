/*
 * SPACE — one small engine for the admin's list-and-edit pages (owner: FE-2):
 * rooms, terms, pre-electives, subjects (and more in Step 8). Each page only describes its resource.
 *
 *   SPACE.adminCrud({
 *     root: element,                    where the list goes (a search box and filters are added on top)
 *     endpoint: '/rooms',               GET list (?q=&per_page=100&page=), POST, PUT /{id}, DELETE /{id}
 *     noun: 'room',                     used in buttons and messages ("New room", "Room saved.")
 *     hidden: 'include_hidden',         query flag that also lists hidden rows (omit when DELETE really deletes)
 *     filters: [{name, label, options: [[value, text], ...]}],   extra list filters (sent as ?name=value)
 *     fields: [{name, label, type: text|number|select|date|textarea|check, options, required, help, full, placeholder, max}],
 *     title(row), lines(row) -> [text...], chips(row) -> [[status, text]...],
 *     actions(row) -> extra button HTML (with data-extra="…"), onExtra(name, row, reload),
 *     toBody(values, row) -> body to send (optional; default: the values),
 *     sort(a, b), deleteWord: 'Hide' | 'Delete', deleteText(row)
 *   }) -> {reload}
 * The API's field errors appear under the fields; the server checks everything again.
 */
(function () {
  'use strict';

  function create(cfg) {
    var shell = window.SPACE.shell, U = window.SPACE.staff, esc = shell.esc;
    var rows = [], seq = 0, searchTimer = null;
    var noun = cfg.noun || 'item';
    var Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
    var root = cfg.root;

    // ---------- Tools above the list ----------
    root.innerHTML =
      '<div class="sp-crud-tools">' +
        '<div class="sp-crud-filters">' +
          '<label class="visually-hidden" for="crud-q">Search</label>' +
          '<input class="form-control" type="search" id="crud-q" placeholder="Search" autocomplete="off">' +
          (cfg.filters || []).map(function (f) {
            return '<label class="visually-hidden" for="crud-f-' + f.name + '">' + esc(f.label) + '</label>' +
              '<select class="form-select" id="crud-f-' + f.name + '" data-filter="' + f.name + '"><option value="">' + esc(f.label) + ': all</option>' +
              f.options.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select>';
          }).join('') +
          (cfg.hidden ? '<label class="sp-inline-check"><input class="form-check-input" type="checkbox" data-show-hidden> Show hidden</label>' : '') +
        '</div>' +
        '<button type="button" class="btn btn-primary" data-crud-new><i class="bi bi-plus-lg" aria-hidden="true"></i> New ' + esc(noun) + '</button>' +
      '</div>' +
      '<p class="sp-hint mb-2" data-crud-count aria-live="polite"></p>' +
      '<div data-crud-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>';
    var listBox = root.querySelector('[data-crud-list]');

    function query() {
      var parts = ['per_page=100'];
      var qv = root.querySelector('#crud-q').value.trim();
      if (qv) parts.push('q=' + encodeURIComponent(qv));
      root.querySelectorAll('[data-filter]').forEach(function (s) { if (s.value) parts.push(s.getAttribute('data-filter') + '=' + encodeURIComponent(s.value)); });
      var hid = root.querySelector('[data-show-hidden]');
      if (hid && hid.checked) parts.push(cfg.hidden + '=1');
      return parts.join('&');
    }

    function reload() {
      var mine = ++seq, all = [];
      function page(n) {
        return shell.call('GET', cfg.endpoint + '?' + query() + '&page=' + n).then(function (res) {
          if (mine !== seq) return null;
          if (!res.ok) return res;
          all = all.concat(res.data || []);
          return n < ((res.meta && res.meta.total_pages) || 1) && n < 10 ? page(n + 1) : { ok: true, data: all, meta: res.meta };
        });
      }
      return page(1).then(function (res) {
        if (!res) return;
        if (!res.ok) { listBox.innerHTML = U.errorBox(U.errorText(res.error)); return; }
        rows = res.data;
        if (cfg.sort) rows.sort(cfg.sort);
        draw();
      });
    }

    function isHidden(r) { return !!r.deleted_at; }

    function draw() {
      root.querySelector('[data-crud-count]').textContent = rows.length + ' ' + (rows.length === 1 ? noun : (cfg.plural || noun + 's'));
      if (!rows.length) { listBox.innerHTML = '<p class="sp-empty-line">Nothing here yet. Add one with "New ' + esc(noun) + '".</p>'; return; }
      listBox.innerHTML = '<div class="sp-list">' + rows.map(function (r) {
        var chips = (cfg.chips ? cfg.chips(r) : []).concat(isHidden(r) ? [['CLOSED', 'Hidden']] : []);
        return '<article class="sp-list-item sp-request' + (isHidden(r) ? ' is-done' : '') + '"><div class="sp-list-main">' +
          '<span class="sp-list-title">' + esc(cfg.title(r)) + '</span>' +
          (cfg.lines ? cfg.lines(r) : []).filter(Boolean).map(function (l) { return '<span class="sp-list-sub">' + esc(l) + '</span>'; }).join('') +
          '</div><div class="sp-request-actions">' +
            chips.map(function (c) { return '<span class="sp-chip" data-status="' + esc(c[0]) + '">' + esc(c[1]) + '</span>'; }).join('') +
            (isHidden(r)
              ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-crud-restore="' + esc(r.id) + '">Show again</button>'
              : (cfg.actions ? cfg.actions(r) : '') +
                '<button type="button" class="btn btn-outline-secondary btn-sm" data-crud-edit="' + esc(r.id) + '">Edit</button>' +
                (cfg.noDelete ? '' : '<button type="button" class="btn btn-outline-secondary btn-sm" data-crud-delete="' + esc(r.id) + '">' + esc(cfg.deleteWord || 'Hide') + '</button>')) +
          '</div></article>';
      }).join('') + '</div>';
    }

    // ---------- Form ----------
    function fieldHtml(f, value) {
      var id = 'cf-' + f.name, v = value == null ? '' : value, req = f.required ? ' required' : '';
      var label = '<label class="form-label" for="' + id + '">' + esc(f.label) + (f.required ? '' : ' <span class="text-body-secondary">(optional)</span>') + '</label>';
      var input;
      if (f.type === 'select') {
        input = '<select class="form-select" id="' + id + '" name="' + f.name + '"' + req + '>' + (f.required ? '' : '<option value="">—</option>') +
          (typeof f.options === 'function' ? f.options() : f.options).map(function (o) {
            return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
          }).join('') + '</select>';
      } else if (f.type === 'textarea') {
        input = '<textarea class="form-control" id="' + id + '" name="' + f.name + '" rows="3"' + (f.max ? ' maxlength="' + f.max + '"' : '') + req + '>' + esc(v) + '</textarea>';
      } else if (f.type === 'check') {
        return '<div class="' + (f.full ? 'sp-fields-wide' : '') + '"><label class="sp-inline-check"><input class="form-check-input" type="checkbox" id="' + id + '" name="' + f.name + '"' +
          (v && v !== '0' ? ' checked' : '') + '> ' + esc(f.label) + '</label>' + (f.help ? '<div class="form-text">' + esc(f.help) + '</div>' : '') + '</div>';
      } else {
        input = '<input class="form-control" type="' + (f.type || 'text') + '" id="' + id + '" name="' + f.name + '" value="' + esc(v) + '"' +
          (f.max ? ' maxlength="' + f.max + '"' : '') + (f.min != null ? ' min="' + f.min + '"' : '') + (f.maxValue != null ? ' max="' + f.maxValue + '"' : '') +
          (f.step ? ' step="' + f.step + '"' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') +
          (f.format ? ' data-format="' + esc(f.format) + '"' : '') + req + '>';
      }
      return '<div class="' + (f.full ? 'sp-fields-wide' : '') + '">' + label + input +
        (f.help ? '<div class="form-text">' + esc(f.help) + '</div>' : '') + '<div class="invalid-feedback d-block" data-field-error="' + f.name + '" hidden></div></div>';
    }

    function values(body) {
      var out = {};
      cfg.fields.forEach(function (f) {
        var el = body.querySelector('[name="' + f.name + '"]');
        if (!el) return;
        if (f.type === 'check') out[f.name] = el.checked;
        else if (f.type === 'number') out[f.name] = el.value === '' ? null : Number(el.value);
        else out[f.name] = el.value.trim() === '' ? null : el.value.trim();
      });
      return out;
    }

    function openForm(row) {
      U.dialog({
        title: row ? 'Edit ' + noun : 'New ' + noun, go: row ? 'Save' : 'Add ' + noun,
        html: (cfg.formNote ? '<p class="small text-body-secondary">' + esc(cfg.formNote) + '</p>' : '') +
          '<div class="sp-fields">' + cfg.fields.filter(function (f) { return !(row && f.createOnly); }).map(function (f) {
            var v = row ? row[f.name] : (typeof f.value === 'function' ? f.value() : f.value);
            return fieldHtml(f, v);
          }).join('') + '</div>',
        init: function (body) { if (cfg.onForm) cfg.onForm(body, row); var first = body.querySelector('input,select,textarea'); if (first) first.focus(); },
        run: function (body) {
          var missing = cfg.fields.filter(function (f) {
            var el = body.querySelector('[name="' + f.name + '"]');
            return f.required && el && f.type !== 'check' && !el.value.trim();
          });
          missing.forEach(function (f) {
            var slot = body.querySelector('[data-field-error="' + f.name + '"]'); if (slot) { slot.textContent = f.label + ' is required.'; slot.hidden = false; }
          });
          // Fields with a format (input-rules.js): school year, codes … (checked together with the empty ones)
          var wrong = window.SPACE.inputRules ? window.SPACE.inputRules.problems(body) : [];
          wrong.forEach(function (w) {
            var slot = body.querySelector('[data-field-error="' + w.input.name + '"]'); if (slot) { slot.textContent = w.message; slot.hidden = false; }
            w.input.classList.add('is-invalid');
          });
          if (missing.length || wrong.length) {
            if (wrong.length) wrong[0].input.focus();
            return U.stop(missing.length ? 'Fill in the fields marked in red.' : 'Fix the fields marked in red.');
          }
          var v = values(body);
          // A new record leaves out empty fields, so the database uses its own defaults.
          if (!row) Object.keys(v).forEach(function (k) { if (v[k] === null) delete v[k]; });
          var data = cfg.toBody ? cfg.toBody(v, row) : v;
          if (!data) return null;
          return row ? shell.call('PUT', cfg.endpoint + '/' + row.id, data) : shell.call('POST', cfg.endpoint, data);
        },
        after: function () { shell.notice(row ? Noun + ' saved.' : Noun + ' added.', 'success'); reload(); },
      });
    }

    function find(id) { return rows.filter(function (r) { return String(r.id) === String(id); })[0]; }

    function remove(row) {
      var word = cfg.deleteWord || 'Hide';
      U.dialog({
        title: word + ' this ' + noun + '?', go: word, goClass: word === 'Hide' ? 'btn-dark' : 'btn-danger',
        html: '<p class="mb-0"><strong>' + esc(cfg.title(row)) + '</strong><br>' + esc(cfg.deleteText ? cfg.deleteText(row)
          : (word === 'Hide' ? 'It is hidden from lists but kept, so history stays. You can show it again.' : 'It is removed for good.')) + '</p>',
        run: function () { return shell.call('DELETE', cfg.endpoint + '/' + row.id); },
        after: function () { shell.notice(Noun + (word === 'Hide' ? ' hidden.' : ' deleted.'), 'success'); reload(); },
      });
    }

    function restore(row) {
      shell.call('PUT', cfg.endpoint + '/' + row.id, { restore: true }).then(function (res) {
        if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
        shell.notice(Noun + ' is showing again.', 'success'); reload();
      });
    }

    root.querySelector('[data-crud-new]').addEventListener('click', function () { openForm(null); });
    root.querySelector('#crud-q').addEventListener('input', function () { clearTimeout(searchTimer); searchTimer = setTimeout(reload, 250); });
    root.querySelectorAll('[data-filter], [data-show-hidden]').forEach(function (el) { el.addEventListener('change', reload); });
    listBox.addEventListener('click', function (ev) {
      var t;
      if ((t = ev.target.closest('[data-crud-edit]'))) openForm(find(t.getAttribute('data-crud-edit')));
      else if ((t = ev.target.closest('[data-crud-delete]'))) remove(find(t.getAttribute('data-crud-delete')));
      else if ((t = ev.target.closest('[data-crud-restore]'))) restore(find(t.getAttribute('data-crud-restore')));
      else if ((t = ev.target.closest('[data-extra]')) && cfg.onExtra) cfg.onExtra(t.getAttribute('data-extra'), find(t.getAttribute('data-id')), reload);
    });
    reload();
    return { reload: reload, rows: function () { return rows; } };
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.adminCrud = create;
})();
