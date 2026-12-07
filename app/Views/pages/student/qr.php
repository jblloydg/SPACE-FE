<?php
/**
 * SPACE — My QR (owner: FE-1). URL: /student/qr
 * ------------------------------------------------------------------
 * The account QR, big, so the teacher (or the mayor, when the teacher allows it) can scan it for attendance.
 * The QR holds only "SPACE-QR:<random token>" — never the student number (CLAUDE.md §4.11).
 * It is drawn in the browser by the saved QR library (public/assets/vendor/qrcode); the token never leaves the page.
 * Data: GET /api/v1/me/qr   ·   Reset: POST /api/v1/me/qr/reset
 * Script: public/assets/js/pages/student-qr.js
 */

$data = $user->toArray();
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">For attendance</span>
        <h1>My QR</h1>
    </div>
</div>

<section class="sp-qr-page" aria-label="My attendance QR">
    <div class="sp-qr-big" data-qr>
        <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Making your QR…</p>
    </div>
    <div class="sp-qr-who">
        <strong><?= e($data['name_first_last'] ?? '') ?></strong>
        <?php if (!empty($user->studentProfile['student_id'])): ?>
            <span><?= e($user->studentProfile['student_id']) ?></span>
        <?php endif; ?>
    </div>
    <ul class="sp-qr-tips">
        <li><i class="bi bi-brightness-high" aria-hidden="true"></i> Turn your screen brightness up.</li>
        <li><i class="bi bi-person-check" aria-hidden="true"></i> Show it to your teacher, or your mayor when the teacher allows it.</li>
        <li><i class="bi bi-shield-lock" aria-hidden="true"></i> Don't share a picture of it. Anyone with it can be marked as you.</li>
    </ul>
    <div class="sp-qr-actions">
        <button type="button" class="btn btn-outline-secondary" data-qr-reset>
            <i class="bi bi-arrow-repeat" aria-hidden="true"></i> Make a new QR
        </button>
        <span class="sp-hint">Do this if someone else got a copy. The old one stops working.</span>
    </div>
</section>

<script defer src="<?= e(url('/assets/vendor/qrcode/qrcode.js')) ?>"></script>
