<?php
/**
 * SPACE — Integrations (owner: FE-2). URL: /admin/integrations
 * ------------------------------------------------------------------
 *   GET  /api/v1/integrations                drivers (fake = test mode, or the real service), calendar sync health, recent failures
 *   POST /api/v1/integrations/test-email     {"to"?}   502 MAIL_SERVICE_DOWN when Brevo refuses
 *   POST /api/v1/integrations/calendar-sync  {"full"?} run the shared-calendar sync now (it also runs every minute)
 * Keys and passwords live only in the server's .env file; this page never shows them.
 * Script: public/assets/js/pages/admin-integrations.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Integrations</h1></div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary" data-reload><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Check again</button>
    </div>
</div>

<p class="sp-hint">The outside services SPACE uses. <strong>Test mode</strong> means nothing leaves this computer: SPACE writes what it would have done to its log files instead. Keys are set in the server's <code>.env</code> file and are never shown here.</p>

<div data-box><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
