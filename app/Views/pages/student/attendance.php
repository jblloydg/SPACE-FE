<?php
/**
 * SPACE — My attendance (owner: FE-1). URL: /student/attendance   (?offering=ID opens one subject)
 * ------------------------------------------------------------------
 * Per subject: how many times Present / Late / Absent / Excused, then every class day.
 * Data: GET /api/v1/attendance-records   (a student only ever gets their own rows)
 *       GET /api/v1/me/schedule          (subject titles)
 * Script: public/assets/js/pages/student-attendance.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-term>Your classes</span>
        <h1>Attendance</h1>
    </div>
</div>

<div class="sp-filters">
    <div class="sp-filter-narrow">
        <label class="form-label" for="att-subject">Subject</label>
        <select id="att-subject" class="form-select" data-subject>
            <option value="">All subjects</option>
        </select>
    </div>
    <p class="sp-filter-count" data-count aria-live="polite"></p>
</div>

<section class="sp-att-summary" data-summary aria-label="Summary per subject">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your attendance…</p>
</section>

<section class="sp-card" aria-labelledby="att-days-title">
    <div class="sp-card-head">
        <h2 id="att-days-title">Class days</h2>
        <span class="sp-hint">Newest first</span>
    </div>
    <div data-records></div>
</section>
