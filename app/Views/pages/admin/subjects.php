<?php
/**
 * SPACE — Subjects (owner: FE-2). URL: /admin/subjects
 * The IT curriculum (code, title, units, year level, pre-elective). "Delete" hides a subject; offerings keep it.
 *   GET /api/v1/subjects?include_hidden=1&q=&year_level=&pre_elective_id= · POST · PUT /{id} ({"restore":true}) · DELETE (hide)
 * Script: public/assets/js/pages/admin-subjects.js (+ staff-ui.js, admin-crud.js)
 */
?>
<div class="sp-page-head"><div><span class="sp-page-sub">Admin</span><h1>Subjects</h1></div></div>
<section class="sp-card" data-crud aria-label="Subjects"><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></section>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/admin-crud.js')) ?>"></script>
