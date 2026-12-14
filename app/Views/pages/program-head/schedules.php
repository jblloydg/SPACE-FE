<?php
/**
 * SPACE — Class schedules, day by day (owner: FE-2). URL: /program-head/schedules  (?date=YYYY-MM-DD)
 * ------------------------------------------------------------------
 * Instructor's must-have (CLAUDE.md §4.13): who teaches each day and the status of every class.
 *   - GET /api/v1/reports/daily?date=&teacher_id=&section_id=&status=
 *     every class: holding class / online / no class (+ who turned it off: Program Head and admin only) /
 *     waiting for the room / overwritten / holiday / suspended; DONE / ONGOING / NEXT / UPCOMING; room used; attendance taken
 *   - Filters: GET /api/v1/users?role=FACULTY, GET /api/v1/sections
 *   - Export: CSV (GET /api/v1/exports/daily?format=csv&date=) or Google Sheets (POST /api/v1/exports/daily)
 * Script: public/assets/js/pages/program-head-schedules.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Class schedules</h1>
    </div>
    <div class="sp-page-actions" data-export></div>
</div>

<div class="sp-card sp-filter-bar mb-3">
    <div class="sp-day-nav" role="group" aria-label="Choose a day">
        <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-day-go="-1" aria-label="Previous day"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
        <label class="visually-hidden" for="sch-date">Date</label>
        <input class="form-control" type="date" id="sch-date">
        <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-day-go="1" aria-label="Next day"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
        <button type="button" class="btn btn-primary" data-day-go="0">Today</button>
    </div>
    <div class="sp-filter-fields">
        <label class="visually-hidden" for="sch-teacher">Teacher</label>
        <select class="form-select" id="sch-teacher"><option value="">All teachers</option></select>
        <label class="visually-hidden" for="sch-section">Section</label>
        <select class="form-select" id="sch-section"><option value="">All sections</option></select>
        <label class="visually-hidden" for="sch-status">Status</label>
        <select class="form-select" id="sch-status">
            <option value="">Every status</option>
            <option value="SCHEDULED">Holding class</option>
            <option value="MOVED">Moved</option>
            <option value="ONLINE">Online</option>
            <option value="RELEASED">No class (turned off)</option>
            <option value="WAITING_ROOM">Waiting for the room</option>
            <option value="OVERWRITTEN">Overwritten</option>
            <option value="HOLIDAY">Holiday</option>
            <option value="SUSPENDED">Suspended</option>
        </select>
    </div>
</div>

<div class="sp-at-counts mb-3" data-totals aria-live="polite"></div>

<section class="sp-card" aria-labelledby="day-title">
    <div class="sp-card-head"><h2 id="day-title" data-day-title>Classes</h2></div>
    <div data-classes aria-live="polite"><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
