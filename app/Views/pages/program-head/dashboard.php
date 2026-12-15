<?php
/**
 * SPACE — Program Head dashboard (owner: FE-2). URL: /program-head
 * ------------------------------------------------------------------
 *   - Numbers + today's chart     GET /api/v1/reports/summary
 *   - Today's classes and teachers GET /api/v1/reports/daily?date=<today>
 *     (the Program Head sees who released a class — CLAUDE.md §4.7; students never do)
 * Script: public/assets/js/pages/program-head-dashboard.js (+ staff-ui.js, charts.js, Chart.js)
 */
$firstName = trim((string) ($user->row['first_name'] ?? '')) ?: 'there';
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-today>Program Head</span>
        <h1>Good day, <?= e($firstName) ?></h1>
    </div>
</div>

<div class="sp-stats mb-4" data-tiles aria-live="polite">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="today-title">
            <div class="sp-card-head">
                <h2 id="today-title">Today's classes</h2>
                <a class="sp-more-link" href="<?= e(url('/program-head/schedules')) ?>">Every day <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
            </div>
            <div data-classes><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>
    </div>
    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="status-title">
            <div class="sp-card-head"><h2 id="status-title">Today at a glance</h2></div>
            <div data-chart-status></div>
        </section>
        <section class="sp-card" aria-labelledby="who-title">
            <div class="sp-card-head"><h2 id="who-title">Who teaches today</h2></div>
            <div data-faculty></div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/vendor/chartjs/chart.umd.min.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/charts.js')) ?>"></script>
