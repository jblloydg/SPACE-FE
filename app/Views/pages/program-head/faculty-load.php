<?php
/**
 * SPACE — Faculty teaching load (owner: FE-2). URL: /program-head/faculty-load
 * ------------------------------------------------------------------
 * Instructor's must-have (CLAUDE.md §4.13): teaching load per teacher with student counts.
 *   - GET /api/v1/reports/teaching-load?term_id=   faculty → subjects → enrolled students, units, attendance taken
 *   - Chart: students per teacher (one measure, one axis; subjects and units are in the table)
 *   - Export: CSV (GET /api/v1/exports/teaching-load?format=csv&term_id=) or Google Sheets (POST /api/v1/exports/teaching-load)
 * Script: public/assets/js/pages/program-head-faculty-load.js (+ staff-ui.js, charts.js, Chart.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Faculty teaching load</h1>
    </div>
    <div class="sp-page-actions">
        <label class="visually-hidden" for="fl-term">Term</label>
        <select class="form-select" id="fl-term"></select>
        <span data-export class="d-inline-flex gap-2"></span>
    </div>
</div>

<div class="sp-stats mb-4" data-tiles></div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="fl-title">
            <div class="sp-card-head"><h2 id="fl-title">Teachers</h2><span class="sp-hint">Tap a teacher to see the subjects</span></div>
            <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>
    </div>
    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="fl-chart-title">
            <div class="sp-card-head"><h2 id="fl-chart-title">Students per teacher</h2></div>
            <div data-chart></div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/vendor/chartjs/chart.umd.min.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/charts.js')) ?>"></script>
