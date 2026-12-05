/**
 * SPACE — components/ui.js  (owner: FE-2)
 * Small shared UI helpers used by every staff page:
 *   esc()        escape text before putting it in HTML (XSS protection)
 *   toast()      short message in the corner
 *   confirm()    Yes/No dialog            -> Promise<boolean>
 *   formModal()  dialog with a form       -> Promise<result | null>
 *   badge()      coloured status label
 *   time/date formatters, loading / empty / error blocks
 * Uses Bootstrap 5 (modal, toast). Look and colours follow FE-1's design system.
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});

  // ---- text and formatting -------------------------------------------------
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  /** "13:30:00" -> "1:30 PM" */
  function time(t) {
    if (!t) return '';
    const [h, m] = String(t).split(':').map(Number);
    const suffix = h >= 12 ? 'PM' : 'AM';
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
  }
  const timeRange = (a, b) => `${time(a)} – ${time(b)}`;

  /** "2026-12-07" -> "Mon, Dec 7, 2026" */
  function date(d) {
    if (!d) return '';
    const dt = new Date(String(d).slice(0, 10) + 'T00:00:00');
    return dt.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  /** Monday of the week that contains `d` (YYYY-MM-DD). */
  function mondayOf(d) {
    const dt = new Date((d || today()) + 'T00:00:00');
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function addDays(d, n) {
    const dt = new Date(d + 'T00:00:00');
    dt.setDate(dt.getDate() + n);
    return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  // ---- status badges (one place, so every page uses the same colours) --------
  const BADGE = {
    PENDING: 'warning', OPEN: 'info', OPENED: 'info', ACTIVE: 'success', APPROVED: 'success', CONFIRMED: 'success',
    SCHEDULED: 'success', COMPLETED: 'secondary', CLOSED: 'secondary', REJECTED: 'danger', CANCELLED: 'secondary',
    REMOVED: 'danger', REVOKED: 'danger', DISABLED: 'secondary', OVERWRITTEN: 'danger', RELEASED: 'secondary',
    MOVED: 'warning', UNDONE: 'secondary', THRESHOLD_REACHED: 'primary', FACULTY_ASSIGNED: 'primary',
    PRESENT: 'success', ABSENT: 'danger', LATE: 'warning', EXCUSED: 'info', HOLIDAY: 'info', SUSPENSION: 'danger', ADMIN: 'secondary',
    WAITING: 'warning',
  };
  const label = (s) => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const badge = (status, text) => status
    ? `<span class="badge text-bg-${BADGE[status] || 'secondary'} space-badge">${esc(text || label(status))}</span>` : '';

  // ---- page states -----------------------------------------------------------
  const loading = (text) => `<div class="space-state text-muted"><div class="spinner-border spinner-border-sm me-2"></div>${esc(text || 'Loading…')}</div>`;
  const empty = (text, icon) => `<div class="space-state text-muted"><i class="bi bi-${icon || 'inbox'} fs-3 d-block mb-2"></i>${esc(text || 'Nothing here yet.')}</div>`;
  const errorBox = (err) => `<div class="alert alert-danger mb-0"><strong>${esc(err.code || 'Error')}:</strong> ${esc(err.message || err)}</div>`;

  // ---- toast -------------------------------------------------------------------
  function toast(message, type) {
    let holder = document.getElementById('space-toasts');
    if (!holder) {
      holder = document.createElement('div');
      holder.id = 'space-toasts';
      holder.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      document.body.appendChild(holder);
    }
    const color = { success: 'success', error: 'danger', warning: 'warning', info: 'primary' }[type || 'success'];
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${color} border-0`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    holder.appendChild(el);
    const t = new bootstrap.Toast(el, { delay: 3500 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }

  /** Shows an ApiError (or any error) as a toast. */
  const toastError = (err) => toast(err && err.message ? err.message : String(err), 'error');

  // ---- modal base ---------------------------------------------------------------
  function modal({ title, body, footer, size }) {
    const el = document.createElement('div');
    el.className = 'modal fade';
    el.tabIndex = -1;
    el.innerHTML = `<div class="modal-dialog modal-dialog-scrollable ${size ? 'modal-' + size : ''}"><div class="modal-content">
      <div class="modal-header"><h2 class="modal-title fs-5">${esc(title)}</h2>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}</div></div>`;
    document.body.appendChild(el);
    const instance = new bootstrap.Modal(el);
    el.addEventListener('hidden.bs.modal', () => { instance.dispose(); el.remove(); });
    instance.show();
    return { el, close: () => instance.hide() };
  }

  /** Yes/No dialog. Resolves true when confirmed. */
  function confirm({ title, message, okText, danger }) {
    return new Promise((resolve) => {
      let answered = false;
      const m = modal({
        title: title || 'Are you sure?',
        body: `<p class="mb-0">${message || ''}</p>`,
        footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                 <button class="btn btn-${danger ? 'danger' : 'primary'}" data-ok>${esc(okText || 'Confirm')}</button>`,
      });
      m.el.querySelector('[data-ok]').addEventListener('click', () => { answered = true; resolve(true); m.close(); });
      m.el.addEventListener('hidden.bs.modal', () => { if (!answered) resolve(false); });
    });
  }

  // ---- form builder -----------------------------------------------------------------
  /**
   * fields: [{ name, label, type, options, required, help, placeholder, min, max, step, show(values), readonly }]
   *   type: text | number | date | time | email | select | textarea | checkbox | checkboxes | file | static | password
   *   options: [{ value, label }] for select / checkboxes
   */
  function fieldHtml(f, value) {
    const id = `f-${f.name}-${Math.random().toString(36).slice(2, 7)}`;
    const req = f.required ? 'required' : '';
    const ro = f.readonly ? 'readonly' : '';
    const help = f.help ? `<div class="form-text">${esc(f.help)}</div>` : '';
    const err = `<div class="invalid-feedback" data-error-for="${esc(f.name)}"></div>`;
    const lbl = `<label class="form-label" for="${id}">${esc(f.label)}${f.required ? ' <span class="text-danger">*</span>' : ''}</label>`;
    const v = value ?? f.default ?? '';
    let input;
    switch (f.type) {
      case 'select':
        input = `<select class="form-select" id="${id}" name="${esc(f.name)}" ${req}>
          ${f.required ? '' : '<option value="">—</option>'}
          ${(f.options || []).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>`;
        break;
      case 'textarea':
        input = `<textarea class="form-control" id="${id}" name="${esc(f.name)}" rows="${f.rows || 3}" ${req} ${ro} placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
        break;
      case 'checkbox':
        return `<div class="mb-3 form-check" data-field="${esc(f.name)}">
          <input class="form-check-input" type="checkbox" id="${id}" name="${esc(f.name)}" ${v && v !== '0' ? 'checked' : ''}>
          <label class="form-check-label" for="${id}">${esc(f.label)}</label>${help}${err}</div>`;
      case 'checkboxes': {
        const chosen = Array.isArray(v) ? v.map(String) : String(v).split(',').filter(Boolean);
        return `<div class="mb-3" data-field="${esc(f.name)}"><div class="form-label">${esc(f.label)}</div>
          ${(f.options || []).map((o, i) => `<div class="form-check">
            <input class="form-check-input" type="checkbox" id="${id}-${i}" name="${esc(f.name)}" value="${esc(o.value)}" ${chosen.includes(String(o.value)) ? 'checked' : ''}>
            <label class="form-check-label" for="${id}-${i}">${esc(o.label)}</label></div>`).join('')}
          ${help}<div class="invalid-feedback d-block" data-error-for="${esc(f.name)}"></div></div>`;
      }
      case 'static':
        return `<div class="mb-3" data-field="${esc(f.name)}">${f.label ? `<div class="form-label">${esc(f.label)}</div>` : ''}<div>${f.html || esc(v)}</div></div>`;
      case 'file':
        input = `<input class="form-control" type="file" id="${id}" name="${esc(f.name)}" ${f.accept ? `accept="${esc(f.accept)}"` : ''} ${f.multiple ? 'multiple' : ''} ${req}>`;
        break;
      default:
        input = `<input class="form-control" type="${f.type || 'text'}" id="${id}" name="${esc(f.name)}" value="${esc(v)}"
          ${req} ${ro} ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''}
          ${f.step ? `step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}">`;
    }
    return `<div class="mb-3" data-field="${esc(f.name)}">${lbl}${input}${help}${err}</div>`;
  }

  function readForm(form, fields) {
    const values = {};
    fields.forEach((f) => {
      if (f.type === 'static') return;
      const els = form.querySelectorAll(`[name="${CSS.escape(f.name)}"]`);
      if (!els.length) return;
      if (f.type === 'checkbox') values[f.name] = els[0].checked;
      else if (f.type === 'checkboxes') values[f.name] = [...els].filter((e) => e.checked).map((e) => e.value);
      else if (f.type === 'file') values[f.name] = f.multiple ? [...els[0].files] : els[0].files[0] || null;
      else if (f.type === 'number') values[f.name] = els[0].value === '' ? null : Number(els[0].value);
      else values[f.name] = els[0].value === '' ? null : els[0].value;
    });
    return values;
  }

  function showFieldErrors(form, fields) {
    form.querySelectorAll('.is-invalid').forEach((e) => e.classList.remove('is-invalid'));
    form.querySelectorAll('[data-error-for]').forEach((e) => { e.textContent = ''; });
    Object.entries(fields || {}).forEach(([name, messages]) => {
      const box = form.querySelector(`[data-error-for="${CSS.escape(name)}"]`);
      const input = form.querySelector(`[name="${CSS.escape(name)}"]`);
      if (box) box.textContent = [].concat(messages).join(' ');
      if (input) input.classList.add('is-invalid');
    });
  }

  /**
   * Opens a form dialog. onSubmit(values) may call the API; if it throws an ApiError with
   * field errors, they are shown under the fields and the dialog stays open.
   * Resolves with onSubmit's result, or null when cancelled.
   * onChange(values, form) lets a page react to inputs (e.g. live section-code preview).
   */
  function formModal({ title, fields, values, submitText, onSubmit, onChange, size, intro }) {
    return new Promise((resolve) => {
      let done = false;
      const visible = (f, vals) => !f.show || f.show(vals);
      const render = (vals) => fields.filter((f) => visible(f, vals)).map((f) => fieldHtml(f, vals[f.name])).join('');
      const m = modal({
        title,
        size,
        body: `${intro ? `<div class="mb-3">${intro}</div>` : ''}<form novalidate><div data-fields>${render(values || {})}</div>
          <div class="alert alert-danger d-none" data-form-error></div><button type="submit" class="d-none"></button></form>`,
        footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                 <button class="btn btn-primary" data-submit>${esc(submitText || 'Save')}</button>`,
      });
      const form = m.el.querySelector('form');
      const holder = form.querySelector('[data-fields]');
      const formError = form.querySelector('[data-form-error]');
      const btn = m.el.querySelector('[data-submit]');

      // Re-render when a field with show() conditions depends on another field.
      const hasConditions = fields.some((f) => f.show);
      form.addEventListener('change', () => {
        const current = { ...(values || {}), ...readForm(form, fields) };
        if (hasConditions) holder.innerHTML = render(current);
        if (onChange) onChange(current, form);
      });
      form.addEventListener('input', () => { if (onChange) onChange({ ...(values || {}), ...readForm(form, fields) }, form); });
      if (onChange) setTimeout(() => onChange({ ...(values || {}), ...readForm(form, fields) }, form), 0);

      async function submit(e) {
        if (e) e.preventDefault();
        const vals = readForm(form, fields.filter((f) => visible(f, { ...(values || {}), ...readForm(form, fields) })));
        const missing = fields.filter((f) => f.required && visible(f, vals) && (vals[f.name] === null || vals[f.name] === '' || vals[f.name] === undefined));
        if (missing.length) {
          showFieldErrors(form, Object.fromEntries(missing.map((f) => [f.name, ['This field is required.']])));
          return;
        }
        btn.disabled = true;
        formError.classList.add('d-none');
        try {
          const result = onSubmit ? await onSubmit(vals) : vals;
          done = true;
          resolve(result === undefined ? vals : result);
          m.close();
        } catch (err) {
          showFieldErrors(form, err.fields);
          formError.textContent = err.message || String(err);
          formError.classList.remove('d-none');
        } finally {
          btn.disabled = false;
        }
      }
      btn.addEventListener('click', submit);
      form.addEventListener('submit', submit);
      m.el.addEventListener('hidden.bs.modal', () => { if (!done) resolve(null); });
    });
  }

  // ---- options helpers (load <select> choices from the API) ------------------------------
  async function options(path, query, toOption) {
    const { data } = await SPACE.api.get(path, { per_page: 100, ...(query || {}) });
    return (data || []).map(toOption);
  }

  SPACE.ui = {
    esc, time, timeRange, date, today, mondayOf, addDays, DAYS, label, badge,
    loading, empty, errorBox, toast, toastError, modal, confirm, formModal, options,
  };
})(window);
