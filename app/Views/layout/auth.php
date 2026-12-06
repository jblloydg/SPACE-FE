<?php
/**
 * SPACE — layout for the signed-out pages (owner: FE-1).
 * ------------------------------------------------------------------
 * Used by GET /login. Same look as layout/app.php (campus photo,
 * charcoal, FaCET orange, the woven stripe) but without the app menu,
 * because nobody is logged in yet.
 *
 * The page file (app/Views/auth/login.php) fills the card: it gets
 * $content plus $flash. Assets load theme.css + app.css, so every
 * Bootstrap class and every sp-* component matches the rest of SPACE.
 */
use App\Core\Cookie;

$publicDir = __DIR__ . '/../../../public';

// Asset URL with a version number, so browsers load the new file after a change.
$asset = static function (string $path) use ($publicDir): string {
    $file = $publicDir . '/assets/' . $path;
    return url('/assets/' . $path) . (is_file($file) ? '?v=' . filemtime($file) : '');
};

$theme = Cookie::getTheme();                 // light | dark | system (cookie)
$flash = $flash ?? [];                       // one-time messages from the session
// Login background: the campus monument photo (falls back to the shared campus.jpg).
$photoName = is_file("$publicDir/assets/img/login-bg.jpg") ? 'img/login-bg.jpg'
    : (is_file("$publicDir/assets/img/campus.jpg") ? 'img/campus.jpg' : null);
$photo = $photoName ? $asset($photoName) : null;
?>
<!DOCTYPE html>
<html lang="en" data-theme="<?= e($theme) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>Sign in · SPACE</title>
    <script>
        // Apply the saved theme before the page paints (no white flash in dark mode).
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
    <script defer src="<?= e($asset('vendor/bootstrap/js/bootstrap.bundle.min.js')) ?>"></script>
</head>
<body class="sp-auth-page">

<?php if ($photo): ?>
    <!-- Campus photo behind everything: decoration only -->
    <div class="sp-auth-photo" style="background-image: url('<?= e($photo) ?>')" aria-hidden="true"></div>
<?php endif; ?>

<main class="sp-auth-wrap">
    <div class="sp-auth-card">
        <span class="sp-auth-stripe" aria-hidden="true"></span>

        <?php foreach ($flash as $type => $messages): foreach ((array) $messages as $m): ?>
            <?php $kind = ['error' => 'danger', 'success' => 'success', 'warning' => 'warning'][$type] ?? 'info'; ?>
            <div class="alert alert-<?= e($kind) ?> sp-flash" role="alert"><?= e($m) ?></div>
        <?php endforeach; endforeach; ?>

        <?= $content ?>
    </div>
</main>

</body>
</html>
