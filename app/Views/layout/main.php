<?php
/**
 * SPACE — simple layout (owner: FE-1).
 * ------------------------------------------------------------------
 * Used by the pages that are NOT inside the app shell:
 *   /login (auth/login.php), /register (auth/register.php), /profile (profile/form.php), /demo/state (demo/state.php).
 * Same look as layout/app.php (header, campus photo, woven stripe), but without
 * menus, because the user is not logged in yet or has not finished the profile.
 *
 * The plain classes the older views use (.card, .row, .btn, .muted, .err, bare
 * inputs/buttons/tables) are styled at the bottom of app.css (".sp-simple"),
 * so /demo/state keeps working without editing it.
 */

use App\Core\Cookie;
use App\Core\Csrf;
use App\Core\Session;
use App\Core\View;

$publicDir = __DIR__ . '/../../../public';
$asset = static function (string $path) use ($publicDir): string {
    $file = $publicDir . '/assets/' . $path;
    return url('/assets/' . $path) . (is_file($file) ? '?v=' . filemtime($file) : '');
};
$logoFile  = is_file("$publicDir/assets/img/space-logo.png") ? 'img/space-logo.png' : null;
$photoFile = is_file("$publicDir/assets/img/campus.jpg") ? 'img/campus.jpg' : null;
$theme     = Cookie::getTheme();
$flash     = $flash ?? [];
// The login and sign-up pages have their own full-screen design (no header).
// AuthController::loginPage() and ::registerPage() are the only ones that pass $devLogin,
// so that is how this layout knows it is one of them.
$isLogin   = isset($devLogin);
// Signed in but outside the app shell (the profile form right after the first Google sign-in):
// load password-prompt.js here too, so a brand-new Google account is asked for a password at once.
$signedIn  = !$isLogin && Session::userId() !== null;
?>
<!DOCTYPE html>
<html lang="en" data-theme="<?= e($theme) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= e($pageTitle ?? 'S.P.A.C.E') ?></title>
    <script>
        (function () {
            var t = document.documentElement.getAttribute('data-theme');
            if (t !== 'light' && t !== 'dark') {
                t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            }
            document.documentElement.setAttribute('data-bs-theme', t);
        })();
    </script>
    <link rel="stylesheet" href="<?= e($asset('vendor/bootstrap/css/bootstrap.min.css')) ?>">
    <link rel="stylesheet" href="<?= e($asset('vendor/bootstrap-icons/bootstrap-icons.min.css')) ?>">
    <link rel="stylesheet" href="<?= e($asset('css/theme.css')) ?>">
    <link rel="stylesheet" href="<?= e($asset('css/app.css')) ?>">
    <?php if ($signedIn): ?>
    <meta name="space-base" content="<?= e(View::basePath()) ?>">
    <meta name="csrf-token" content="<?= e(Csrf::token()) ?>">
    <script defer src="<?= e($asset('vendor/bootstrap/js/bootstrap.bundle.min.js')) ?>"></script>
    <script defer src="<?= e($asset('js/password-prompt.js')) ?>"></script>
    <script defer src="<?= e($asset('js/input-rules.js')) ?>"></script>
    <?php endif; ?>
</head>
<?php if ($isLogin): ?>
<body class="sp-app sp-login-page">
<main id="main">
    <?php
    // Sign-up page: the field errors ($errors) are already shown under each field,
    // so they are not repeated here; one short line points to them instead.
    $fieldMessages = [];
    foreach ((array) ($errors ?? []) as $list) {
        foreach ((array) $list as $m) { $fieldMessages[] = (string) $m; }
    }
    if ($fieldMessages && isset($flash['error'])) {
        $flash['error'] = array_values(array_diff((array) $flash['error'], $fieldMessages));
        array_unshift($flash['error'], 'Please fix the fields marked below.');
    }
    ?>
    <?php foreach ($flash as $type => $messages): foreach ((array) $messages as $m): ?>
        <?php $kind = ['error' => 'danger', 'success' => 'success', 'warning' => 'warning'][$type] ?? 'info'; ?>
        <div class="alert alert-<?= e($kind) ?> sp-login-flash" role="<?= $kind === 'danger' ? 'alert' : 'status' ?>"><?= e($m) ?></div>
    <?php endforeach; endforeach; ?>
    <?= $content ?>
</main>
</body>
</html>
<?php return; endif; ?>
<body class="sp-app is-student sp-simple">
<a class="sp-skip" href="#main">Skip to content</a>
<div class="sp-page">
    <header class="sp-header">
        <?php if ($photoFile): ?>
            <div class="sp-header-photo" style="background-image: url('<?= e($asset($photoFile)) ?>')" aria-hidden="true"></div>
        <?php endif; ?>
        <div class="sp-header-inner">
            <a class="sp-brand" href="<?= e(url('/')) ?>">
                <?php if ($logoFile): ?>
                    <img class="sp-logo" src="<?= e($asset($logoFile)) ?>" alt="IT Program, FaCET DOrSU logo">
                <?php else: ?>
                    <span class="sp-logo sp-logo-fallback" aria-hidden="true">IT</span>
                <?php endif; ?>
                <span class="sp-brand-text">
                    <span class="sp-brand-name">S.P.A.C.E</span>
                    <span class="sp-brand-meaning"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span>
                    <span class="sp-brand-panel">Information Technology Program</span>
                    <span class="sp-brand-sub">FaCET · DOrSU</span>
                </span>
            </a>
        </div>
    </header>
    <div class="sp-stripe" aria-hidden="true"></div>

    <main id="main" class="sp-main" tabindex="-1">
        <?php foreach ($flash as $type => $messages): foreach ((array) $messages as $m): ?>
            <?php $kind = ['error' => 'danger', 'success' => 'success', 'warning' => 'warning'][$type] ?? 'info'; ?>
            <div class="alert alert-<?= e($kind) ?> sp-flash" role="<?= $kind === 'danger' ? 'alert' : 'status' ?>"><?= e($m) ?></div>
        <?php endforeach; endforeach; ?>

        <?= $content ?>
    </main>
</div>
</body>
</html>
