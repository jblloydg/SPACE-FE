<?php
/**
 * SPACE — Subjects & teachers of a section (owner: FE-2). URL: /adviser/offerings?section=ID
 * ------------------------------------------------------------------
 * The batch adviser decides which section takes which subject (CLAUDE.md §4.2), can reassign the
 * teacher (first claim wins, the adviser or admin can change it) and set the weekly class times (§4.3).
 *   - My sections         GET /api/v1/sections?adviser_id=<me>&term_id=<active>
 *   - Subjects of it      GET /api/v1/offerings?section_id=      + GET /api/v1/meeting-slots (class times)
 *   - Assign a subject    POST /api/v1/offerings {"section_id","subject_id"}   (subjects: GET /api/v1/subjects)
 *   - Remove a subject    DELETE /api/v1/offerings/{id}   (refused while students are enrolled)
 *   - Reassign teacher    POST /api/v1/offerings/{id}/reassign {"teacher_id"|null,"reason"?}  (teachers: GET /api/v1/users?role=FACULTY)
 *   - Class times         POST/PUT/DELETE /api/v1/meeting-slots   (409 WEEKLY_CONFLICT shown as is)
 * Script: public/assets/js/pages/adviser-offerings.js (+ staff-ui.js)
 */

// The admin opens the same page for EVERY section (app/Views/pages/admin/offerings.php sets $scopeAll = true).
$scopeAll = !empty($scopeAll);
?>
<div class="sp-page-head" data-scope="<?= $scopeAll ? 'all' : 'mine' ?>">
    <div>
        <span class="sp-page-sub"><?= $scopeAll ? 'Admin · every section' : 'Batch adviser' ?></span>
        <h1>Subjects &amp; teachers</h1>
    </div>
</div>

<div class="sp-class-pick" data-pick role="group" aria-label="Choose a section">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your sections…</p>
</div>

<div class="sp-cols" data-view hidden>
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="subj-title">
            <div class="sp-card-head">
                <h2 id="subj-title" data-subj-title>Subjects</h2>
                <span class="sp-hint" data-subj-count></span>
            </div>
            <div class="sp-off-list" data-list aria-live="polite"></div>
        </section>
    </div>
    <aside class="sp-col-side">
        <form class="sp-card" data-assign novalidate aria-labelledby="assign-title">
            <div class="sp-card-head"><h2 id="assign-title">Assign a subject</h2></div>
            <div>
                <label class="form-label" for="as-subject">Subject</label>
                <select class="form-select" id="as-subject" name="subject_id"></select>
                <div class="form-text" data-subject-note></div>
            </div>
            <label class="sp-inline-check"><input class="form-check-input" type="checkbox" data-all-subjects> Show subjects of every year</label>
            <div class="sp-form-actions">
                <button type="submit" class="btn btn-primary" data-assign-go>Assign to section</button>
                <span class="sp-hint" data-assign-status role="status"></span>
            </div>
            <p class="small text-body-secondary m-0">Teachers then claim it under <strong>Claim subjects</strong>, or you give it to one with <strong>Teacher</strong>.</p>
        </form>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
