<?php
/**
 * SPACE — Announcements (owner: FE-1). URL: /app/announcements   (any logged-in user)
 * ------------------------------------------------------------------
 * The current announcements for my audience (everyone / students / teachers), newest first.
 * The Program Head and admin post them (FE-2's pages); this page only shows them.
 *   - GET /api/v1/announcements   -> id, title, body, audience, published_at, expires_at
 * Script: public/assets/js/pages/app-announcements.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">From the IT Program</span>
        <h1>Announcements</h1>
    </div>
</div>

<div class="sp-filters">
    <div>
        <label class="form-label" for="ann-search">Search</label>
        <div class="sp-search">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input id="ann-search" class="form-control" type="search" placeholder="Words in the title or text" autocomplete="off" data-search>
        </div>
    </div>
    <p class="sp-filter-count" data-count aria-live="polite"></p>
</div>

<div class="sp-ann-list" data-list>
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading announcements…</p>
</div>
