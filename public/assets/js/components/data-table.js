/**
 * SPACE — components/data-table.js  (owner: FE-2)
 * A searchable, filterable, sortable table with paging and row action buttons.
 *
 *   const table = SPACE.DataTable(container, {
 *     columns: [{ key: 'code', label: 'Code', sortable: true }, { key: 'status', label: 'Status', render: (r) => SPACE.ui.badge(r.status) }],
 *     filters: [{ key: 'status', label: 'Status', options: [{ value: 'PENDING', label: 'Pending' }] }],
 *     actions: (row) => [{ name: 'edit', label: 'Edit', icon: 'pencil' }],
 *     onAction: (name, row) => { ... },
 *   });
 *   table.setRows(rows);
 *
 * Search and filters run in the browser over the rows already loaded (lists are small in SPACE).
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});
  const { esc } = SPACE.ui;

  SPACE.DataTable = function DataTable(container, opts) {
    const o = { pageSize: 10, searchable: true, emptyText: 'No records found.', filters: [], toolbar: '', ...opts };
    const state = { rows: [], q: '', filters: {}, sortKey: null, sortDir: 1, page: 1 };

    container.innerHTML = `
      <div class="space-table">
        <div class="d-flex flex-wrap gap-2 align-items-center mb-2">
          ${o.searchable ? `<div class="input-group space-search"><span class="input-group-text"><i class="bi bi-search"></i></span>
            <input type="search" class="form-control" placeholder="Search…" aria-label="Search" data-search></div>` : ''}
          ${o.filters.map((f) => `<select class="form-select w-auto" data-filter="${esc(f.key)}" aria-label="${esc(f.label)}">
              <option value="">${esc(f.label)}: all</option>
              ${f.options.map((op) => `<option value="${esc(op.value)}">${esc(op.label)}</option>`).join('')}
            </select>`).join('')}
          <div class="ms-auto d-flex gap-2" data-toolbar>${o.toolbar}</div>
        </div>
        <div class="table-responsive"><table class="table table-hover align-middle mb-1">
          <thead><tr>${o.columns.map((c) => `<th scope="col" ${c.sortable ? `class="space-sortable" data-sort="${esc(c.key)}"` : ''}>${esc(c.label)}</th>`).join('')}
            ${o.actions ? '<th scope="col" class="text-end">Actions</th>' : ''}</tr></thead>
          <tbody data-body></tbody></table></div>
        <div class="d-flex justify-content-between align-items-center small text-muted" data-pager></div>
      </div>`;

    const body = container.querySelector('[data-body]');
    const pager = container.querySelector('[data-pager]');

    function visibleRows() {
      let list = state.rows;
      Object.entries(state.filters).forEach(([k, v]) => {
        if (v !== '') list = list.filter((r) => String(r[k]) === v);
      });
      if (state.q) {
        const q = state.q.toLowerCase();
        list = list.filter((r) => o.columns.some((c) => String(c.text ? c.text(r) : r[c.key] ?? '').toLowerCase().includes(q)));
      }
      if (state.sortKey) {
        list = list.slice().sort((a, b) => (a[state.sortKey] > b[state.sortKey] ? 1 : a[state.sortKey] < b[state.sortKey] ? -1 : 0) * state.sortDir);
      }
      return list;
    }

    function render() {
      const list = visibleRows();
      const pages = Math.max(1, Math.ceil(list.length / o.pageSize));
      state.page = Math.min(state.page, pages);
      const slice = list.slice((state.page - 1) * o.pageSize, state.page * o.pageSize);
      const cols = o.columns.length + (o.actions ? 1 : 0);

      body.innerHTML = slice.length ? slice.map((row, i) => `<tr data-index="${i}">
          ${o.columns.map((c) => `<td>${c.render ? c.render(row) : esc(row[c.key])}</td>`).join('')}
          ${o.actions ? `<td class="text-end text-nowrap">${o.actions(row).filter(Boolean).map((a) => `
            <button type="button" class="btn btn-sm btn-${a.style || 'outline-secondary'} ms-1" data-action="${esc(a.name)}"
              ${a.disabled ? 'disabled' : ''} title="${esc(a.title || a.label)}">${a.icon ? `<i class="bi bi-${a.icon}"></i> ` : ''}${esc(a.label)}</button>`).join('')}</td>` : ''}
        </tr>`).join('')
        : `<tr><td colspan="${cols}">${SPACE.ui.empty(o.emptyText)}</td></tr>`;

      body.querySelectorAll('[data-action]').forEach((btn) => btn.addEventListener('click', () => {
        const row = slice[Number(btn.closest('tr').dataset.index)];
        o.onAction && o.onAction(btn.dataset.action, row, btn);
      }));

      pager.innerHTML = `<span>${list.length} record${list.length === 1 ? '' : 's'}</span>
        ${pages > 1 ? `<nav aria-label="Pages"><ul class="pagination pagination-sm mb-0">
          <li class="page-item ${state.page === 1 ? 'disabled' : ''}"><button class="page-link" data-page="${state.page - 1}">Previous</button></li>
          <li class="page-item disabled"><span class="page-link">${state.page} / ${pages}</span></li>
          <li class="page-item ${state.page === pages ? 'disabled' : ''}"><button class="page-link" data-page="${state.page + 1}">Next</button></li>
        </ul></nav>` : ''}`;
      pager.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => { state.page = Number(b.dataset.page); render(); }));
    }

    const search = container.querySelector('[data-search]');
    if (search) search.addEventListener('input', () => { state.q = search.value.trim(); state.page = 1; render(); });
    container.querySelectorAll('[data-filter]').forEach((sel) => sel.addEventListener('change', () => {
      state.filters[sel.dataset.filter] = sel.value; state.page = 1; render();
    }));
    container.querySelectorAll('[data-sort]').forEach((th) => th.addEventListener('click', () => {
      state.sortDir = state.sortKey === th.dataset.sort ? -state.sortDir : 1;
      state.sortKey = th.dataset.sort;
      render();
    }));

    render();
    return {
      setRows(rows) { state.rows = rows || []; render(); },
      setLoading() { body.innerHTML = `<tr><td colspan="${o.columns.length + 1}">${SPACE.ui.loading()}</td></tr>`; },
      setError(err) { body.innerHTML = `<tr><td colspan="${o.columns.length + 1}">${SPACE.ui.errorBox(err)}</td></tr>`; },
      toolbar: container.querySelector('[data-toolbar]'),
      get rows() { return state.rows; },
    };
  };

  /**
   * A whole list page for one REST resource (most admin screens):
   * table + "New" button + Edit/Delete dialogs + extra row actions.
   *
   *   SPACE.crudPage(root, {
   *     title, resource: '/terms', query: {}, columns, fields (form), filters,
   *     canCreate, canEdit, canDelete, toForm(row), toBody(values), extraActions(row), onExtraAction(name,row,reload)
   *   });
   */
  SPACE.crudPage = function crudPage(root, cfg) {
    const c = { canCreate: true, canEdit: true, canDelete: true, toForm: (r) => r, toBody: (v) => v, ...cfg };
    const { api, ui } = SPACE;
    root.innerHTML = `${c.intro ? `<p class="text-muted">${c.intro}</p>` : ''}<div class="card"><div class="card-body" data-table></div></div>`;

    const table = SPACE.DataTable(root.querySelector('[data-table]'), {
      columns: c.columns,
      filters: c.filters || [],
      emptyText: c.emptyText,
      toolbar: c.canCreate ? `<button class="btn btn-primary" data-new><i class="bi bi-plus-lg"></i> ${ui.esc(c.newText || 'New')}</button>` : '',
      actions: (row) => [
        ...(c.extraActions ? c.extraActions(row) : []),
        c.canEdit && { name: 'edit', label: 'Edit', icon: 'pencil' },
        c.canDelete && { name: 'delete', label: 'Delete', icon: 'trash', style: 'outline-danger' },
      ],
      onAction: async (name, row) => {
        if (name === 'edit') return openForm(row);
        if (name === 'delete') {
          const yes = await ui.confirm({ title: `Delete ${c.singular || 'record'}?`, message: c.deleteMessage ? c.deleteMessage(row) : 'This cannot be undone.', okText: 'Delete', danger: true });
          if (!yes) return;
          try { await api.del(`${c.resource}/${row.id}`); ui.toast('Deleted.'); load(); } catch (e) { ui.toastError(e); }
          return;
        }
        if (c.onExtraAction) c.onExtraAction(name, row, load);
      },
    });

    async function fieldsFor(row) {
      return typeof c.fields === 'function' ? c.fields(row) : c.fields;
    }

    async function openForm(row) {
      const fields = await fieldsFor(row);
      const result = await ui.formModal({
        title: row ? `Edit ${c.singular || 'record'}` : `New ${c.singular || 'record'}`,
        fields,
        values: row ? c.toForm(row) : {},
        onChange: c.onFormChange,
        onSubmit: (values) => (row ? api.put(`${c.resource}/${row.id}`, c.toBody(values, row)) : api.post(c.resource, c.toBody(values, null))),
      });
      if (result) { ui.toast(row ? 'Saved.' : 'Created.'); load(); }
    }

    async function load() {
      table.setLoading();
      try {
        const { data } = await api.get(c.resource, { per_page: 100, ...(c.query || {}) });
        table.setRows(c.mapRows ? c.mapRows(data) : data);
      } catch (e) {
        table.setError(e);
      }
    }

    const newBtn = root.querySelector('[data-new]');
    if (newBtn) newBtn.addEventListener('click', () => openForm(null));
    load();
    return { reload: load, table };
  };
})(window);
