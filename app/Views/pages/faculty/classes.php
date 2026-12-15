<?php
/**
 * SPACE — My classes (owner: FE-2). URL: /faculty/classes   (?offering=ID picks the class)
 * ------------------------------------------------------------------
 * Who really belongs to my subject (CLAUDE.md §4.4, §4.11):
 *   - Waiting for you   GET /api/v1/join-requests?status=PENDING  (only rows with can_decide, for this class)
 *                       POST /join-requests/{id}/confirm | /reject  {"note"?}
 *   - Class list        GET /api/v1/enrollments?offering_id=      names as "Last, First M."
 *                       attendance per student from GET /api/v1/attendance-records?offering_id=
 *                       Remove: DELETE /api/v1/enrollments/{id}?reason=  (teacher or batch adviser only, never the mayor)
 *   - Download the list as CSV (made in the browser)
 * Script: public/assets/js/pages/faculty-classes.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Students</span>
        <h1>My classes</h1>
    </div>
</div>

<div class="sp-class-pick" data-pick role="group" aria-label="Choose a class">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your classes…</p>
</div>

<div data-class-view hidden>
    <section class="sp-card" data-joins-card aria-labelledby="joins-title" hidden>
        <div class="sp-card-head">
            <h2 id="joins-title">Waiting for you</h2>
            <span class="sp-hint">Students who ask to join this class</span>
        </div>
        <div data-joins></div>
    </section>

    <section class="sp-card" aria-labelledby="list-title">
        <div class="sp-card-head">
            <div>
                <h2 id="list-title">Class list</h2>
                <span class="sp-hint" data-list-count></span>
            </div>
            <div class="sp-list-tools">
                <label class="visually-hidden" for="cl-search">Find a student</label>
                <input class="form-control form-control-sm" type="search" id="cl-search" placeholder="Find a student" autocomplete="off">
                <button type="button" class="btn btn-outline-secondary btn-sm" data-csv><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
                <a class="btn btn-primary btn-sm" data-take-attendance href="#"><i class="bi bi-clipboard-check" aria-hidden="true"></i> Take attendance</a>
            </div>
        </div>
        <div data-roster aria-live="polite"></div>
    </section>
</div>

<!-- Confirm / reject / remove -->
<div class="modal fade" id="cl-modal" tabindex="-1" aria-labelledby="cl-modal-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" data-modal-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="cl-modal-title">Confirm</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-modal-body></div>
            <div class="modal-footer">
                <span class="me-auto small text-danger" data-modal-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-primary" data-modal-go>OK</button>
            </div>
        </form>
    </div>
</div>
