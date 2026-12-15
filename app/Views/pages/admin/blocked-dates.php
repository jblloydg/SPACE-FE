<?php
/**
 * SPACE — Blocked dates (owner: FE-2). URL: /admin/blocked-dates
 * ------------------------------------------------------------------
 * Holidays, admin blocks and class suspensions (CLAUDE.md §4.6).
 *   GET    /api/v1/blocked-dates?date_from=&date_to=&type=
 *   POST   /api/v1/blocked-dates {"blocked_date","type":"HOLIDAY|SUSPENSION|ADMIN","name","note"?,"room_id"?,"start_time"?}
 *          SUSPENSION cancels the covered bookings and tells everyone affected (cannot be undone).
 *          A HOLIDAY or ADMIN block added later keeps existing bookings; only new bookings are blocked.
 *   PUT    /api/v1/blocked-dates/{id} {"name","note"?}   DELETE = hide
 *   POST   /api/v1/blocked-dates/sync {"year"}  public holidays from Nager.Date; 502 HOLIDAY_SERVICE_DOWN = add by hand
 * Script: public/assets/js/pages/admin-blocked-dates.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Blocked dates</h1></div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary" data-sync><i class="bi bi-arrow-repeat" aria-hidden="true"></i> Sync holidays</button>
        <button type="button" class="btn btn-primary" data-add><i class="bi bi-plus-lg" aria-hidden="true"></i> Block a date</button>
    </div>
</div>

<section class="sp-card">
    <div class="sp-crud-tools">
        <div class="sp-crud-filters">
            <label class="visually-hidden" for="bd-year">Year</label>
            <select class="form-select" id="bd-year"></select>
            <label class="visually-hidden" for="bd-type">Kind</label>
            <select class="form-select" id="bd-type">
                <option value="">Every kind</option>
                <option value="HOLIDAY">Holidays</option>
                <option value="SUSPENSION">Class suspensions</option>
                <option value="ADMIN">Admin blocks</option>
            </select>
            <label class="sp-inline-check"><input class="form-check-input" type="checkbox" id="bd-past"> Show past dates</label>
        </div>
    </div>
    <p class="sp-hint mb-2">Holiday lists leave out Eid'l Fitr, Eid'l Adha and sudden proclamations. Add those with "Block a date".</p>
    <p class="sp-hint mb-2" data-count aria-live="polite"></p>
    <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
