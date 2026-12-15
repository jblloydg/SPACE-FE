<?php
/**
 * SPACE — students for the admin (owner: FE-2). URL: /admin/students
 * The admin sees and manages EVERY section (not only one adviser's). It is the batch adviser's page
 * (app/Views/pages/adviser/students.php + public/assets/js/pages/adviser-students.js) with $scopeAll = true.
 */
$scopeAll = true;
require __DIR__ . '/../adviser/students.php';
?>
<script defer src="<?= e(url('/assets/js/pages/adviser-students.js')) ?>"></script>
