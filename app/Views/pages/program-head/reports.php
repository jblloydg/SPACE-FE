<?php
/**
 * SPACE — Reports (owner: FE-2). URL: /program-head/reports
 * ------------------------------------------------------------------
 *   1. Faculty activity per month   GET /api/v1/reports/faculty-activity?month=YYYY-MM
 *      who teaches on which day; chart per day (holding / online / no class, stacked)
 *   2. Room usage                   GET /api/v1/reports/room-usage?date_from=&date_to=
 *      scheduled vs used (attendance "room used") vs booked hours per room, "Others", peak hours
 *   Each has CSV + Google Sheets export (faculty-activity, room-usage). Teaching load: its own page.
 * Script: public/assets/js/pages/program-head-reports.js (+ staff-ui.js, charts.js, Chart.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Reports</h1>
    </div>
</div>

<div class="sp-stack">
    <section class="sp-card" aria-labelledby="fa-title">
        <div class="sp-card-head">
            <div><h2 id="fa-title">Faculty activity</h2><span class="sp-hint">Who taught on which day</span></div>
            <div class="sp-list-tools">
                <label class="visually-hidden" for="fa-month">Month</label>
                <input class="form-control form-control-sm" type="month" id="fa-month">
                <span data-fa-export class="d-inline-flex gap-2"></span>
            </div>
        </div>
        <div data-fa-chart></div>
        <div data-fa-table></div>
    </section>

    <section class="sp-card" aria-labelledby="ru-title">
        <div class="sp-card-head">
            <div><h2 id="ru-title">Room usage</h2><span class="sp-hint">Hours per room</span></div>
            <div class="sp-list-tools">
                <label class="visually-hidden" for="ru-from">From</label>
                <input class="form-control form-control-sm" type="date" id="ru-from">
                <span aria-hidden="true">to</span>
                <label class="visually-hidden" for="ru-to">To</label>
                <input class="form-control form-control-sm" type="date" id="ru-to">
                <span data-ru-export class="d-inline-flex gap-2"></span>
            </div>
        </div>
        <div class="sp-report-grid">
            <div><h3 class="sp-sub-title">Hours per room</h3><div data-ru-chart></div></div>
            <div><h3 class="sp-sub-title">Busiest hours</h3><div data-ru-peak></div></div>
        </div>
        <div data-ru-table></div>
    </section>
</div>

<script defer src="<?= e(url('/assets/vendor/chartjs/chart.umd.min.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/charts.js')) ?>"></script>
