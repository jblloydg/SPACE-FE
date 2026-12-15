<?php
/**
 * SPACE — Pre-electives (owner: FE-2). URL: /admin/pre-electives
 * The admin-managed list of 3rd/4th-year tracks used in section codes (CLAUDE.md §4.1). Never hard-coded.
 *   GET/POST /api/v1/pre-electives · PUT /pre-electives/{id} · DELETE /pre-electives/{id} (refused while used)
 * Script: public/assets/js/pages/admin-pre-electives.js (+ staff-ui.js, admin-crud.js)
 */
?>
<div class="sp-page-head"><div><span class="sp-page-sub">Admin</span><h1>Pre-electives</h1></div></div>
<p class="sp-page-help"><i class="bi bi-info-circle" aria-hidden="true"></i>
    <span>3rd and 4th year sections belong to a pre-elective track. Its code goes into the section code (IT + code + year + letter).</span></p>
<section class="sp-card" data-crud aria-label="Pre-electives"></section>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/admin-crud.js')) ?>"></script>
