<?php
/**
 * SPACE — Instructor dashboard (owner: FE-2). URL: /faculty
 * ------------------------------------------------------------------
 *   1. Greeting + next-class reminder   GET /api/v1/me/timetable?week_of=<today>
 *   2. Today's classes                  same call, today only; "Manage" opens class-manage.js (off / move / online)
 *   3. Needs you                        GET /api/v1/join-requests?status=PENDING (only those with can_decide)
 *                                       GET /api/v1/offerings?unclaimed=1  (subjects nobody teaches yet)
 *   4. My teaching load                 GET /api/v1/faculty/{my id}/load   (a teacher sees only their own)
 * Script: public/assets/js/pages/faculty-dashboard.js
 */

$row       = $user->row;
$firstName = trim((string) ($row['first_name'] ?? '')) ?: 'there';
$hasPage   = static fn (string $p): bool => is_file(__DIR__ . "/$p.php");
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-today-label>Dashboard</span>
        <h1>Good day, <?= e($firstName) ?></h1>
    </div>
</div>

<section class="sp-reminder" data-reminder hidden aria-live="polite">
    <span class="sp-reminder-icon" aria-hidden="true"><i class="bi bi-bell"></i></span>
    <div class="sp-reminder-text">
        <strong data-reminder-title></strong>
        <span data-reminder-meta></span>
    </div>
    <div class="sp-reminder-actions" data-reminder-actions></div>
</section>

<div class="sp-cols" data-teacher-id="<?= e((string) $user->id) ?>"
     data-has-timetable="<?= $hasPage('timetable') ? '1' : '0' ?>" data-has-claim="<?= $hasPage('claim') ? '1' : '0' ?>"
     data-has-classes="<?= $hasPage('classes') ? '1' : '0' ?>">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="today-title">
            <div class="sp-card-head">
                <h2 id="today-title">Today's classes</h2>
                <?php if ($hasPage('timetable')): ?>
                    <a class="sp-more-link" href="<?= e(url('/faculty/timetable')) ?>">Open my week <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
                <?php endif; ?>
            </div>
            <div data-today>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading today's classes…</p>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="needs-title">
            <div class="sp-card-head"><h2 id="needs-title">Needs you</h2></div>
            <div class="sp-needs" data-needs>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Checking…</p>
            </div>
        </section>

        <section class="sp-card" aria-labelledby="load-title">
            <div class="sp-card-head"><h2 id="load-title">My teaching load</h2><span class="sp-hint" data-load-term></span></div>
            <div data-load>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/class-manage.js')) ?>"></script>
