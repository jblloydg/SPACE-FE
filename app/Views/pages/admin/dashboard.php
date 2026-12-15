<?php
/**
 * SPACE — Admin dashboard (owner: FE-2). URL: /admin
 * ------------------------------------------------------------------
 *   - Numbers + "users by role" + today's classes   GET /api/v1/reports/summary
 *   - Room hours and busiest hours this week        GET /api/v1/reports/room-usage?date_from=&date_to=
 *   - Petition demand                               GET /api/v1/petitions/demand
 *   - Bookings this month per kind, by status       GET /api/v1/reservations?date_from=&date_to= (all pages) + /reservations/types
 * Script: public/assets/js/pages/admin-dashboard.js (+ staff-ui.js, charts.js, Chart.js)
 */
$firstName = trim((string) ($user->row['first_name'] ?? '')) ?: 'there';
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub" data-today>Admin</span><h1>Good day, <?= e($firstName) ?></h1></div>
</div>

<div class="sp-stats mb-4" data-tiles aria-live="polite"><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>

<div class="sp-chart-grid">
    <section class="sp-card" aria-labelledby="c-rooms"><div class="sp-card-head"><h2 id="c-rooms">Room hours this week</h2></div><div data-chart="rooms"></div></section>
    <section class="sp-card" aria-labelledby="c-peak"><div class="sp-card-head"><h2 id="c-peak">Busiest hours this week</h2></div><div data-chart="peak"></div></section>
    <section class="sp-card" aria-labelledby="c-types"><div class="sp-card-head"><h2 id="c-types">Bookings by kind</h2><span class="sp-hint" data-types-month>this month</span></div><div data-chart="types"></div></section>
    <section class="sp-card" aria-labelledby="c-users"><div class="sp-card-head"><h2 id="c-users">People by role</h2></div><div data-chart="users"></div></section>
    <section class="sp-card" aria-labelledby="c-pet"><div class="sp-card-head"><h2 id="c-pet">Petition demand</h2><span class="sp-hint">current term</span></div><div data-chart="petitions"></div></section>
</div>

<script defer src="<?= e(url('/assets/vendor/chartjs/chart.umd.min.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/charts.js')) ?>"></script>
