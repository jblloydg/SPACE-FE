<?php
/**
 * SPACE — Settings (owner: FE-2). URL: /admin/settings
 * ------------------------------------------------------------------
 *   GET /api/v1/settings     all values (strings)
 *   PUT /api/v1/settings     {"key": "value", …}  only the changed keys are sent, one at a time,
 *                            so each one is saved (and audit-logged) or refused with its own message.
 *   The booking approval switch can only be changed by a signed-in admin (not an API key).
 *   Server rules (SettingsService): numbers in a range, times on 15-minute steps, day end after start,
 *   approval types from MAKEUP, SPECIAL, DEFENSE, REVIEW, ORG, a valid Student ID pattern.
 * Script: public/assets/js/pages/admin-settings.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Settings</h1></div>
</div>

<form class="sp-stack" data-settings novalidate>
    <p class="sp-loading" data-loading><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
    <div data-sections hidden></div>
    <div class="sp-settings-bar" data-bar hidden>
        <span class="sp-hint" data-dirty aria-live="polite">No changes</span>
        <button type="button" class="btn btn-outline-secondary" data-reset disabled>Undo changes</button>
        <button type="submit" class="btn btn-primary" data-save disabled>Save changes</button>
    </div>
</form>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
