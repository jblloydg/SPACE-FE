<?php
/**
 * SPACE — Petition classes, Program Head (owner: FE-2). URL: /program-head/petitions
 * ------------------------------------------------------------------
 * CLAUDE.md §4.12. Demand only, not enrollment.
 *   OPEN → THRESHOLD_REACHED → (Open) OPENED → teacher claims → (Confirm) FACULTY_ASSIGNED → (Schedule) SCHEDULED → (Close) CLOSED
 *   or Cancel (low demand) at any point before it closes.
 *   - List                GET /api/v1/petitions                       - Demand chart   GET /api/v1/petitions/demand?term_id=
 *   - Best times          GET /api/v1/petitions/{id}/demand?minutes=  ("best slot fits 22 of 27" + day/hour counts)
 *   - Actions             POST /petitions/{id}/open | confirm-claim {"accept"} | schedule {"room_id","day_of_week","start_time","end_time"}
 *                         | close | cancel {"note"?}
 * Script: public/assets/js/pages/program-head-petitions.js (+ staff-ui.js, charts.js, Chart.js)
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Program Head</span>
        <h1>Petitions</h1>
    </div>
    <div class="sp-page-actions">
        <label class="visually-hidden" for="pt-term">Term</label>
        <select class="form-select" id="pt-term" data-term></select>
    </div>
</div>

<div class="sp-petition-flow" aria-label="Steps of a petition class">
    <span>Students petition</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span>Enough signatures</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span class="is-you">You open it</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span>A teacher claims</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span class="is-you">You confirm</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span class="is-you">You schedule</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span class="is-you">Close</span>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="list-title">
            <div class="sp-card-head">
                <h2 id="list-title">Petitions</h2>
                <span class="sp-hint" data-count></span>
            </div>
            <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>
    </div>
    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="demand-title">
            <div class="sp-card-head"><h2 id="demand-title">Demand</h2><span class="sp-hint">students per subject</span></div>
            <div data-chart></div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/vendor/chartjs/chart.umd.min.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/charts.js')) ?>"></script>
