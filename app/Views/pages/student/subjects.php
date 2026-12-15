<?php
/**
 * SPACE — My Subjects (owner: FE-1). URL: /student/subjects
 * ------------------------------------------------------------------
 * Design: team export "Subjects.dc.html". One card per subject I am enrolled in:
 * teacher, weekly days and times, room, units, and whether it is online this week.
 * Data: GET /api/v1/me/schedule            (no week_of = regular weekly classes)
 *       GET /api/v1/me/schedule?week_of=…  (this week: online / moved / no class)
 * Script: public/assets/js/pages/student-subjects.js (+ the shared schedule-ui.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-term>Your classes</span>
        <h1>Subjects</h1>
    </div>
</div>

<div class="sp-filters">
    <div>
        <label class="form-label" for="subject-search">Search subjects</label>
        <div class="sp-search">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input id="subject-search" class="form-control" type="search" placeholder="Code, title or teacher" autocomplete="off" data-search>
        </div>
    </div>
    <div class="sp-filter-narrow">
        <label class="form-label" for="subject-mode">Class mode this week</label>
        <select id="subject-mode" class="form-select" data-mode>
            <option value="all">All</option>
            <option value="F2F">Face-to-face</option>
            <option value="ONLINE">Online</option>
        </select>
    </div>
    <p class="sp-filter-count" data-count aria-live="polite"></p>
</div>

<div class="sp-subjects" data-subjects>
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your subjects…</p>
</div>

<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
