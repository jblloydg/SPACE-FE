<?php
/**
 * SPACE — Mayor: Join requests (owner: FE-1). URL: /mayor
 * ------------------------------------------------------------------
 * The mayor checks who asks to join their section and CONFIRMS or REJECTS (CLAUDE.md §4.4).
 * The mayor can never remove a student (only the batch adviser or the subject's teacher can), so there is no Remove button.
 *   - Waiting     GET  /api/v1/join-requests?status=PENDING   (buttons only when can_decide is true)
 *   - Decide      POST /api/v1/join-requests/{id}/confirm | /reject   {"note"?}
 *   - Decided     GET  /api/v1/join-requests                  (the latest ones, read only)
 *   - Side        GET  /api/v1/attendance-sessions/qr-open    (scanning open for me?)
 * Script: public/assets/js/pages/mayor-dashboard.js
 */
$hasPage = static fn (string $p): bool => is_file(__DIR__ . "/$p.php");
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-sections>Class mayor</span>
        <h1>Join requests</h1>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="jr-wait-title">
            <div class="sp-card-head">
                <h2 id="jr-wait-title">Waiting for you</h2>
                <span class="sp-hint" data-wait-count></span>
            </div>
            <p class="sp-join-intro">
                Confirm only students who really belong to your section. Not sure? Leave it for the batch adviser or the teacher.
            </p>
            <div data-waiting aria-live="polite">
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>

        <section class="sp-card" aria-labelledby="jr-done-title">
            <div class="sp-card-head">
                <h2 id="jr-done-title">Already decided</h2>
                <span class="sp-hint">Latest 20</span>
            </div>
            <div data-decided></div>
        </section>
    </div>

    <aside class="sp-col-side">
        <nav class="sp-shortcuts" aria-label="Mayor shortcuts">
            <?php if ($hasPage('scan')): ?>
                <a class="sp-shortcut" href="<?= e(url('/mayor/scan')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-qr-code-scan"></i></span>
                    <span class="sp-shortcut-text"><strong>Scan QR</strong><span data-scan-hint>Checking…</span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            <?php endif; ?>
            <?php if ($hasPage('rooms')): ?>
                <a class="sp-shortcut" href="<?= e(url('/mayor/rooms')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-door-open"></i></span>
                    <span class="sp-shortcut-text"><strong>Request a room</strong><span>Review sessions and org activities</span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            <?php endif; ?>
        </nav>
        <section class="sp-card sp-rules" aria-labelledby="jr-rules-title">
            <h2 id="jr-rules-title">What a mayor can do</h2>
            <ul>
                <li><i class="bi bi-check2-circle" aria-hidden="true"></i> <span>Confirm or reject requests to join your section.</span></li>
                <li><i class="bi bi-qr-code" aria-hidden="true"></i> <span>Scan classmates' QR when the teacher allows it.</span></li>
                <li><i class="bi bi-x-circle" aria-hidden="true"></i> <span>Removing a student is for the batch adviser or the teacher only.</span></li>
            </ul>
        </section>
    </aside>
</div>

<!-- Reject with an optional reason -->
<div class="modal fade" id="jr-reject" tabindex="-1" aria-labelledby="jr-reject-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" data-reject-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="jr-reject-title">Reject request</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <p data-reject-who></p>
                <label class="form-label" for="jr-note">Reason <span class="sp-optional">(optional, the student sees it)</span></label>
                <textarea class="form-control" id="jr-note" rows="3" maxlength="255" placeholder="Example: You are not on our class list. Please ask the batch adviser."></textarea>
                <div class="invalid-feedback d-block" data-reject-error></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Back</button>
                <button type="submit" class="btn btn-danger" data-reject-send>Reject</button>
            </div>
        </form>
    </div>
</div>
