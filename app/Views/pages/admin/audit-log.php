<?php
/**
 * SPACE — Audit log (owner: FE-2). URL: /admin/audit-log
 * ------------------------------------------------------------------
 *   GET /api/v1/audit-logs ?action= &entity_type= &entity_id= &actor_id= &page= &per_page= (max 100), newest first
 *   Every sensitive action: sign-ins, joins and removals, claims, releases, overwrites, approvals,
 *   settings, API keys, blocked dates, imports/exports (CLAUDE.md §12). Read-only.
 * Script: public/assets/js/pages/admin-audit-log.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Audit log</h1></div>
</div>

<section class="sp-card">
    <p class="sp-hint">A record of every sensitive action in SPACE: who did what, and when. It cannot be changed.</p>
    <div class="sp-crud-tools">
        <div class="sp-crud-filters sp-audit-filters">
            <label class="visually-hidden" for="al-action">Action</label>
            <select class="form-select" id="al-action"><option value="">Every action</option></select>
            <label class="visually-hidden" for="al-actor">Person</label>
            <select class="form-select" id="al-actor"><option value="">Everyone</option></select>
            <label class="visually-hidden" for="al-type">Record type</label>
            <select class="form-select" id="al-type"><option value="">Every record type</option></select>
            <label class="visually-hidden" for="al-id">Record number</label>
            <input class="form-control" type="number" min="1" id="al-id" placeholder="Record #" inputmode="numeric">
        </div>
    </div>
    <p class="sp-hint mb-2" data-count aria-live="polite"></p>
    <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
    <div class="text-center mt-3"><button type="button" class="btn btn-outline-secondary" data-more hidden>Show older</button></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
