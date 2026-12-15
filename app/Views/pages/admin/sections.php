<?php
/**
 * SPACE — sections for the admin (owner: FE-2). URL: /admin/sections
 * The admin sees and manages EVERY section (not only one adviser's). It is the batch adviser's page
 * (app/Views/pages/adviser/sections.php + public/assets/js/pages/adviser-sections.js) with $scopeAll = true.
 */
$scopeAll = true;
require __DIR__ . '/../adviser/sections.php';
?>
<script defer src="<?= e(url('/assets/js/pages/adviser-sections.js')) ?>"></script>
