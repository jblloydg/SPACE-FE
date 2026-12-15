<?php
/**
 * SPACE — Approvals inbox (owner: FE-2). URL: /program-head/approvals
 * ------------------------------------------------------------------
 * One list of everything waiting for the Program Head (GET /api/v1/approvals):
 *   - Room requests that need approval   POST /reservations/{id}/approve | /reject  {"note"?}
 *     (which types need it is an admin setting — never hard-coded here)
 *   - Petitions with enough signatures   POST /petitions/{id}/open
 *   - Teachers' petition claims          POST /petitions/{id}/confirm-claim {"accept":true|false}
 * The Program Head has no part in overwrites (CLAUDE.md §4.9), so they are not here.
 * Script: public/assets/js/pages/program-head-approvals.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Approvals</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary" data-refresh><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Refresh</button>
    </div>
</div>

<div class="sp-stack" data-inbox aria-live="polite">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
