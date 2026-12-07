<?php
/**
 * SPACE — Student Home (owner: FE-1). URL: /student   (also used by the mayor: they are students too)
 * ------------------------------------------------------------------
 * Design: team export "Main.dc.html".
 *   1. Greeting            — first name from $user (PHP)
 *   2. Next-class reminder — from GET /api/v1/me/schedule (entry with time_status NEXT or ONGOING today)
 *   3. Today's classes     — same call, today's date only. Done = gray, Next = orange, Online = "Join Google Meet"
 *   4. Side                — links to Schedule of the Week / Subjects, and GET /api/v1/announcements
 * Script: public/assets/js/pages/student-dashboard.js (the layout loads it by itself).
 */

$row       = $user->row;
$firstName = trim((string) ($row['first_name'] ?? '')) ?: 'student';
$hasPage   = static fn (string $p): bool => is_file(__DIR__ . "/$p.php");
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-today-label>Home</span>
        <h1>Welcome back, <?= e($firstName) ?></h1>
    </div>
</div>

<!-- 2. Next-class reminder (filled by the script; stays hidden when there is no class left today) -->
<section class="sp-reminder" data-reminder hidden aria-live="polite">
    <span class="sp-reminder-icon" aria-hidden="true"><i class="bi bi-bell"></i></span>
    <div class="sp-reminder-text">
        <strong data-reminder-title></strong>
        <span data-reminder-meta></span>
    </div>
    <div class="sp-reminder-actions" data-reminder-actions></div>
</section>

<div class="sp-cols">
    <div class="sp-col-main">
        <!-- 3. Today's classes -->
        <section class="sp-card" aria-labelledby="today-title">
            <div class="sp-card-head">
                <h2 id="today-title">Today's classes</h2>
                <?php if ($hasPage('schedule')): ?>
                    <a class="sp-more-link" href="<?= e(url('/student/schedule')) ?>">Open full week <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
                <?php endif; ?>
            </div>
            <div data-today>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading today's classes…</p>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <!-- 4. Shortcuts -->
        <nav class="sp-shortcuts" aria-label="Shortcuts">
            <?php if ($hasPage('schedule')): ?>
                <a class="sp-shortcut" href="<?= e(url('/student/schedule')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-calendar-week"></i></span>
                    <span class="sp-shortcut-text"><strong>Schedule of the Week</strong><span>Monday to Saturday at a glance</span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            <?php endif; ?>
            <?php if ($hasPage('subjects')): ?>
                <a class="sp-shortcut" href="<?= e(url('/student/subjects')) ?>">
            <?php else: ?>
                <div class="sp-shortcut is-static">
            <?php endif; ?>
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-journal-text"></i></span>
                    <span class="sp-shortcut-text"><strong>My Subjects</strong><span data-subject-count>Counting your subjects…</span></span>
            <?php if ($hasPage('subjects')): ?>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            <?php else: ?>
                </div>
            <?php endif; ?>
            <?php if ($hasPage('join')): ?>
                <a class="sp-shortcut" href="<?= e(url('/student/join')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-person-plus"></i></span>
                    <span class="sp-shortcut-text"><strong>Join a class</strong><span>Ask to join a section or one subject</span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            <?php endif; ?>
        </nav>

        <section class="sp-card" aria-labelledby="ann-title">
            <div class="sp-card-head">
                <h2 id="ann-title">Announcements</h2>
                <?php if (is_file(dirname(__DIR__) . '/app/announcements.php')): ?>
                    <a class="sp-more-link" href="<?= e(url('/app/announcements')) ?>">See all <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
                <?php endif; ?>
            </div>
            <div data-announcements>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
