<?php
/**
 * SPACE — Batch adviser dashboard (owner: FE-2). URL: /adviser
 * ------------------------------------------------------------------
 *   - My sections this term      GET /api/v1/sections?adviser_id=<me>&term_id=<active term>
 *   - Subjects with no teacher   GET /api/v1/offerings?term_id=   (teacher_id empty, in my sections)
 *   - Joins waiting for me       GET /api/v1/join-requests?status=PENDING   (can_decide)
 * Script: public/assets/js/pages/adviser-dashboard.js (+ staff-ui.js)
 */
$firstName = trim((string) ($user->row['first_name'] ?? '')) ?: 'there';
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-term>Batch adviser</span>
        <h1>Good day, <?= e($firstName) ?></h1>
    </div>
    <div class="sp-page-actions">
        <a class="btn btn-primary" href="<?= e(url('/adviser/sections')) ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i> New section</a>
    </div>
</div>

<div class="sp-stats mb-4" data-stats aria-live="polite">
    <div class="sp-stat"><span class="sp-stat-label">My sections</span><span class="sp-stat-value" data-stat="sections">–</span><span class="sp-stat-note">this term</span></div>
    <div class="sp-stat"><span class="sp-stat-label">Subjects with no teacher</span><span class="sp-stat-value" data-stat="open">–</span><span class="sp-stat-note">teachers can claim them</span></div>
    <div class="sp-stat"><span class="sp-stat-label">Join requests</span><span class="sp-stat-value" data-stat="joins">–</span><span class="sp-stat-note">waiting for you</span></div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="sec-title">
            <div class="sp-card-head">
                <h2 id="sec-title">My sections</h2>
                <a class="sp-more-link" href="<?= e(url('/adviser/sections')) ?>">Manage <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
            </div>
            <div class="sp-section-cards" data-sections>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>
    </div>
    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="joins-title">
            <div class="sp-card-head"><h2 id="joins-title">Waiting for you</h2></div>
            <div data-joins><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
