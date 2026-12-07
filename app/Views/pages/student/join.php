<?php
/**
 * SPACE — Join a class (owner: FE-1). URL: /student/join
 * ------------------------------------------------------------------
 * Rules (CLAUDE.md §4.4):
 *   - Regular students ask to join a WHOLE SECTION   POST /api/v1/join-requests {"request_type":"REGULAR","section_id":…}
 *   - Irregular students ask for ONE SUBJECT          POST /api/v1/join-requests {"request_type":"IRREGULAR","offering_id":…}
 *   - The batch adviser, the subject's teacher or the section mayor confirms it.
 *   - A student can cancel a request while it is still pending   DELETE /api/v1/join-requests/{id}
 * Lists: GET /api/v1/sections, GET /api/v1/offerings (this term only), GET /api/v1/join-requests (my own).
 * Script: public/assets/js/pages/student-join.js
 */

$student   = $user->studentProfile ?? [];
$type      = ($student['student_type'] ?? 'REGULAR') === 'IRREGULAR' ? 'IRREGULAR' : 'REGULAR';
$yearLevel = (int) ($student['year_level'] ?? 0);
$years     = [1 => '1st year', 2 => '2nd year', 3 => '3rd year', 4 => '4th year'];
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-term>Classes</span>
        <h1>Join a class</h1>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="ask-title">
            <div class="sp-card-head">
                <h2 id="ask-title">Ask to join</h2>
            </div>
            <p class="sp-join-intro">
                Your batch adviser, the subject's teacher or your section's mayor checks your request.
                Once they confirm it, the classes show on your schedule.
            </p>

            <div class="sp-segment sp-join-type" role="group" aria-label="What do you want to join?">
                <button type="button" data-type="REGULAR" aria-pressed="<?= $type === 'REGULAR' ? 'true' : 'false' ?>">
                    <i class="bi bi-people" aria-hidden="true"></i> My whole section
                </button>
                <button type="button" data-type="IRREGULAR" aria-pressed="<?= $type === 'IRREGULAR' ? 'true' : 'false' ?>">
                    <i class="bi bi-journal-plus" aria-hidden="true"></i> One subject
                </button>
            </div>
            <p class="sp-join-hint" data-type-hint></p>

            <!-- Whole section (regular students) -->
            <div class="sp-join-panel" data-panel="REGULAR" <?= $type === 'REGULAR' ? '' : 'hidden' ?>>
                <div class="sp-join-filters">
                    <label class="form-label" for="join-year">Year level</label>
                    <select class="form-select" id="join-year" data-year>
                        <option value="">All year levels</option>
                        <?php foreach ($years as $n => $label): ?>
                            <option value="<?= $n ?>" <?= $n === $yearLevel ? 'selected' : '' ?>><?= e($label) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div data-sections aria-live="polite">
                    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading sections…</p>
                </div>
            </div>

            <!-- One subject (irregular students) -->
            <div class="sp-join-panel" data-panel="IRREGULAR" <?= $type === 'IRREGULAR' ? '' : 'hidden' ?>>
                <div class="sp-join-filters">
                    <label class="form-label" for="join-search">Find a subject</label>
                    <div class="sp-search">
                        <i class="bi bi-search" aria-hidden="true"></i>
                        <input type="search" class="form-control" id="join-search" data-search
                               placeholder="Subject code, title or section" autocomplete="off">
                    </div>
                </div>
                <div data-offerings aria-live="polite">
                    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading subjects…</p>
                </div>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="mine-title">
            <div class="sp-card-head">
                <h2 id="mine-title">My requests</h2>
            </div>
            <div data-requests aria-live="polite">
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>
    </aside>
</div>

<!-- Send a request -->
<div class="modal fade" id="join-confirm" tabindex="-1" aria-labelledby="join-confirm-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" data-join-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="join-confirm-title">Ask to join</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <p class="mb-3" data-join-what></p>
                <label class="form-label" for="join-message">Message <span class="sp-optional">(optional)</span></label>
                <textarea class="form-control" id="join-message" name="message" rows="3" maxlength="255"
                          placeholder="Example: I'm in this section but missed the first day."></textarea>
                <div class="form-text"><span data-count>0</span>/255</div>
                <div class="invalid-feedback d-block" data-join-error></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Back</button>
                <button type="submit" class="btn btn-primary" data-join-send>Send request</button>
            </div>
        </form>
    </div>
</div>
