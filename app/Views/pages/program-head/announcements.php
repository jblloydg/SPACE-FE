<?php
/**
 * SPACE — Announcements, manage (owner: FE-2). URL: /program-head/announcements
 * ------------------------------------------------------------------
 *   - List (current, expired and hidden)  GET /api/v1/announcements?all=1
 *   - Post                                POST /api/v1/announcements {"title","body","audience":"ALL|STUDENTS|FACULTY","expires_at"?,"notify"?}
 *   - Edit                                PUT /api/v1/announcements/{id}
 *   - Hide / show again                   DELETE /api/v1/announcements/{id} · PUT {"restore": true}
 * Everyone reads them on their dashboard and at /app/announcements.
 * Script: public/assets/js/pages/program-head-announcements.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Announcements</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-primary" data-new><i class="bi bi-plus-lg" aria-hidden="true"></i> New announcement</button>
    </div>
</div>

<section class="sp-card" aria-labelledby="an-title">
    <div class="sp-card-head">
        <h2 id="an-title">All announcements</h2>
        <label class="sp-inline-check"><input class="form-check-input" type="checkbox" data-show-hidden> Show hidden and expired</label>
    </div>
    <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
