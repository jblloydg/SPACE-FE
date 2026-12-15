<?php
/**
 * SPACE — Terms (owner: FE-2). URL: /admin/terms
 * A term = school year + semester (or summer). Sections are made again every term. One term is active.
 *   GET/POST /api/v1/terms · PUT /terms/{id} · DELETE /terms/{id} (refused while sections use it) · POST /terms/{id}/activate
 * Script: public/assets/js/pages/admin-terms.js (+ staff-ui.js, admin-crud.js)
 */
?>
<div class="sp-page-head"><div><span class="sp-page-sub">Admin</span><h1>Terms</h1></div></div>
<section class="sp-card" data-crud aria-label="Terms"></section>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/admin-crud.js')) ?>"></script>
