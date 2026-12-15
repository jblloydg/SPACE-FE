<?php
/**
 * SPACE — offerings for the admin (owner: FE-2). URL: /admin/offerings
 * The admin sees and manages EVERY section (not only one adviser's). It is the batch adviser's page
 * (app/Views/pages/adviser/offerings.php + public/assets/js/pages/adviser-offerings.js) with $scopeAll = true.
 */
$scopeAll = true;
require __DIR__ . '/../adviser/offerings.php';
?>
<script defer src="<?= e(url('/assets/js/pages/adviser-offerings.js')) ?>"></script>
