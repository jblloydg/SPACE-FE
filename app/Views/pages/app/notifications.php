<?php
/**
 * SPACE — Notifications (owner: FE-1). URL: /app/notifications   (any logged-in user; "See all" in the bell)
 * ------------------------------------------------------------------
 *   - GET    /api/v1/notifications            (latest 100; meta.unread)
 *   - POST   /api/v1/notifications/{id}/read
 *   - POST   /api/v1/notifications/read-all
 *   - DELETE /api/v1/notifications/{id}
 * Opening a notification goes to the page it is about (shell.js pageFor), and marks it read.
 * Script: public/assets/js/pages/app-notifications.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Your account</span>
        <h1>Notifications</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary" data-read-all disabled>
            <i class="bi bi-check2-all" aria-hidden="true"></i> Mark all as read
        </button>
    </div>
</div>

<div class="sp-segment sp-notif-filter" role="group" aria-label="Show">
    <button type="button" data-filter="all" aria-pressed="true">All</button>
    <button type="button" data-filter="unread" aria-pressed="false">Unread <span data-unread-count></span></button>
</div>

<section class="sp-card" aria-label="Notification list">
    <div data-list aria-live="polite">
        <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
    </div>
</section>
