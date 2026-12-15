<?php
/**
 * SPACE — error page look for 403 / 404 / 500 (owner: FE-1).
 * ------------------------------------------------------------------
 * Receives: $status (int), $message (string).
 * INTEGRATION: public/index.php (L-only file) still prints its own plain error HTML in
 * respondError(). To use this page, L can replace that echo with:
 *     \App\Core\View::render('errors/error', ['status' => $status, 'message' => $message], null);
 * Standalone page (no layout), so it also works when the error happens before login.
 */
$status  = (int) ($status ?? 500);
$message = (string) ($message ?? 'Something went wrong.');
[$heading, $help] = match ($status) {
    403     => ['This page is for another role', 'Your account cannot open this page. If you have more than one role, switch roles from the account menu.'],
    404     => ['Page not found', 'The address may be mistyped, or the page has not been built yet.'],
    419     => ['Your session expired', 'Refresh the page and try again.'],
    default => ['Something went wrong', 'Try again in a moment. If it keeps happening, tell the project leader what you were doing.'],
};
$css = static function (string $p): string {
    $f = __DIR__ . '/../../../public/assets/' . $p;
    return url('/assets/' . $p) . (is_file($f) ? '?v=' . filemtime($f) : '');
};
?>
<!DOCTYPE html>
<html lang="en" data-bs-theme="light">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($status) ?> · S.P.A.C.E</title>
    <script>
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.setAttribute('data-bs-theme', 'dark');
        }
    </script>
    <link rel="stylesheet" href="<?= e($css('vendor/bootstrap/css/bootstrap.min.css')) ?>">
    <link rel="stylesheet" href="<?= e($css('css/theme.css')) ?>">
    <link rel="stylesheet" href="<?= e($css('css/app.css')) ?>">
</head>
<body class="sp-app is-student">
<div class="sp-page">
    <header class="sp-header">
        <div class="sp-header-inner">
            <a class="sp-brand" href="<?= e(url('/')) ?>">
                <span class="sp-brand-text"><span class="sp-brand-name">S.P.A.C.E</span><span class="sp-brand-meaning"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span><span class="sp-brand-panel">Information Technology Program</span></span>
            </a>
        </div>
    </header>
    <div class="sp-stripe" aria-hidden="true"></div>
    <main class="sp-main" id="main">
        <section class="sp-card" style="max-width: 36rem; margin: 2rem auto; text-align: center; align-items: center;">
            <span class="sp-display" style="font-size: 4rem; line-height: 1; color: var(--sp-orange);"><?= e($status) ?></span>
            <h1 class="h2 m-0"><?= e($heading) ?></h1>
            <p class="m-0 text-body-secondary"><?= e($help) ?></p>
            <?php if ($message !== '' && $message !== $heading): ?>
                <p class="m-0 small"><?= e($message) ?></p>
            <?php endif; ?>
            <a class="btn btn-primary" href="<?= e(url('/')) ?>">Back to S.P.A.C.E</a>
        </section>
    </main>
</div>
</body>
</html>
