<?php
/**
 * SPACE — Students of a section (owner: FE-2). URL: /adviser/students?section=ID
 * ------------------------------------------------------------------
 * CLAUDE.md §4.4: regular students join the whole section, irregular ones join single subjects.
 * The batch adviser confirms or rejects, adds or removes students, and sets the class mayor.
 *   - Mayor            PUT /api/v1/sections/{id} {"mayor_id"|null}  (only accounts with the Mayor role: GET /api/v1/users?role=MAYOR)
 *   - Waiting for you  GET /api/v1/join-requests?status=PENDING (can_decide, this section) → POST /join-requests/{id}/confirm|reject
 *   - Students         GET /api/v1/enrollments?section_id=&status=ACTIVE  (grouped per student) + GET /api/v1/offerings?section_id=
 *   - Add / subjects   POST /api/v1/enrollments {"student_id","offering_id"} · DELETE /api/v1/enrollments/{id}?reason=
 *   - Student list     GET /api/v1/users?role=STUDENT (to add someone)
 * Script: public/assets/js/pages/adviser-students.js (+ staff-ui.js)
 */

// The admin opens the same page for EVERY section (app/Views/pages/admin/students.php sets $scopeAll = true).
$scopeAll = !empty($scopeAll);
?>
<div class="sp-page-head" data-scope="<?= $scopeAll ? 'all' : 'mine' ?>">
    <div>
        <span class="sp-page-sub"><?= $scopeAll ? 'Admin · every section' : 'Batch adviser' ?></span>
        <h1>Students</h1>
    </div>
</div>

<div class="sp-class-pick" data-pick role="group" aria-label="Choose a section">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your sections…</p>
</div>

<div class="sp-cols" data-view hidden>
    <div class="sp-col-main">
        <section class="sp-card" data-joins-card aria-labelledby="joins-title" hidden>
            <div class="sp-card-head">
                <h2 id="joins-title">Waiting for you</h2>
                <span class="sp-hint">Students who ask to join</span>
            </div>
            <div data-joins></div>
        </section>

        <section class="sp-card" aria-labelledby="st-title">
            <div class="sp-card-head">
                <div>
                    <h2 id="st-title" data-st-title>Students</h2>
                    <span class="sp-hint" data-st-count></span>
                </div>
                <div class="sp-list-tools">
                    <label class="visually-hidden" for="st-search">Find a student</label>
                    <input class="form-control form-control-sm" type="search" id="st-search" placeholder="Find a student" autocomplete="off">
                    <button type="button" class="btn btn-primary btn-sm" data-add><i class="bi bi-person-plus" aria-hidden="true"></i> Add a student</button>
                </div>
            </div>
            <div data-students aria-live="polite"></div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="mayor-title">
            <div class="sp-card-head"><h2 id="mayor-title">Class mayor</h2></div>
            <div data-mayor></div>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
