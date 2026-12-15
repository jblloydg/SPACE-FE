<?php
/**
 * SPACE — layout for every logged-in page (owner: FE-1).
 * ------------------------------------------------------------------
 * Follows the team's design ("SPACE Website Layout"):
 *   - charcoal header: logo, SPACE, panel name, bell, user
 *   - campus photo inside the header, fading out at the bottom and to the left
 *   - woven stripe under the header
 *   - STUDENT layout (student, mayor): white tab bar + centred page
 *   - STAFF layout (faculty, adviser, program head, admin): left sidebar
 *
 * PageController renders a page file (app/Views/pages/<area>/<page>.php),
 * puts its HTML in $content and calls this layout with:
 *   $user (App\Domain\User), $area, $page, $csrfToken, $content
 *
 * The layout also gives every page:
 *   - meta tags api.js needs: space-base, csrf-token, space-use-mocks
 *   - flash messages from the session
 *   - the page's own script when it exists: public/assets/js/pages/<area>-<page>.js
 * Everything printed goes through e() (XSS protection).
 */

use App\Core\Cookie;
use App\Core\Csrf;
use App\Core\Session;
use App\Core\View;

$publicDir = __DIR__ . '/../../../public';
$viewsDir  = __DIR__ . '/..';

// Asset URL with a version number, so browsers load the new file after a change.
$asset = static function (string $path) use ($publicDir): string {
    $file = $publicDir . '/assets/' . $path;
    return url('/assets/' . $path) . (is_file($file) ? '?v=' . filemtime($file) : '');
};
$pageExists = static fn (string $a, string $p): bool => is_file("$viewsDir/pages/$a/$p.php");
$pageUrl    = static fn (string $a, string $p): string => url('/' . $a . ($p === 'dashboard' ? '' : '/' . $p));

// ---- Who is logged in -----------------------------------------------------------
$row        = $user->row;
$fullName   = trim(($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? '')) ?: $user->email;
$activeRole = $user->activeRole();
$roleCode   = $activeRole?->code() ?? '';
$roleArea   = $activeRole ? ltrim($activeRole->dashboard(), '/') : 'app';

// A person with two staff roles (e.g. Instructor + Batch Adviser) may open the other role's pages
// (the server allows it). Then the sidebar and the panel name follow the page being viewed.
$areaRole = ['faculty' => 'FACULTY', 'adviser' => 'BATCH_ADVISER', 'program-head' => 'PROGRAM_HEAD', 'admin' => 'ADMIN'][$area] ?? null;
if ($areaRole !== null && $areaRole !== $roleCode && isset($user->roles()[$areaRole])) {
    $activeRole = $user->roles()[$areaRole];
    $roleCode   = $areaRole;
    $roleArea   = $area;
}

// Students and mayors get the tab layout; everyone else gets the sidebar.
$isStudentLayout = in_array($area, ['student', 'mayor'], true)
    || ($area === 'app' && in_array($roleCode, ['STUDENT', 'MAYOR'], true));
$panelName = [
    'FACULTY'       => 'Instructor Panel',
    'BATCH_ADVISER' => 'Batch Adviser Panel',
    'PROGRAM_HEAD'  => 'Program Head Panel',
    'ADMIN'         => 'Admin Panel',
][$roleCode] ?? 'Information Technology Program';
$roleLabel = $roleCode === 'FACULTY' ? 'Instructor' : ($activeRole?->label() ?? '');

// ---- Menus (only pages that exist) ----------------------------------------------------
$menu  = require __DIR__ . '/nav.php';
$items = static function (string $a, ?string $place = null) use ($menu, $pageExists): array {
    return array_values(array_filter($menu[$a] ?? [], static fn ($i) =>
        $pageExists($a, $i[0]) && ($place === null || ($i[3] ?? 'main') === $place)));
};
$isCurrent = static fn (string $a, string $p): bool => $a === $area && $p === $page;

if ($isStudentLayout) {
    // Main tabs: the mayor's own pages first (if mayor), then the student pages.
    $mainTabs = [];
    if (in_array('MAYOR', $user->roleCodes(), true)) { // a mayor is also a student: one tab bar for both
        foreach ($items('mayor') as $i) { $mainTabs[] = ['mayor', $i]; }
    }
    foreach ($items('student', 'main') as $i) { $mainTabs[] = ['student', $i]; }
    $moreLinks = [];
    foreach ($items('student', 'more') as $i) { $moreLinks[] = ['student', $i]; }
    foreach ($items('app', 'more') as $i)     { $moreLinks[] = ['app', $i]; }
} else {
    $sideGroups = [];
    if ($items($roleArea)) {
        $sideGroups[] = [$roleArea, $roleLabel, $items($roleArea)];
    }
    if ($items('app', 'more')) {
        $sideGroups[] = ['app', 'Everyone', $items('app', 'more')];
    }
}

// Page title for the browser tab = the menu label of this page.
$title = ucwords(str_replace('-', ' ', $page === 'dashboard' ? $area : $page));
foreach ($menu[$area] ?? [] as $i) {
    if ($i[0] === $page) { $title = $i[1]; }
}

// Role switcher: where each role goes (its dashboard, or the session demo until it exists).
$roleTargets = [];
foreach ($user->roles() as $code => $role) {
    $a = ltrim($role->dashboard(), '/');
    $roleTargets[$code] = $pageExists($a, 'dashboard') ? $pageUrl($a, 'dashboard') : url('/demo/state');
}
$homeUrl     = $roleTargets[$roleCode] ?? url('/');
$settingsUrl = $pageExists('app', 'settings') ? $pageUrl('app', 'settings') : url('/profile');
$notifUrl    = $pageExists('app', 'notifications') ? $pageUrl('app', 'notifications') : null;

// Images from the team's design (public/assets/img). Optional: the layout works without them.
$logoFile  = is_file("$publicDir/assets/img/space-logo.png") ? 'img/space-logo.png' : null;
$photoFile = is_file("$publicDir/assets/img/campus.jpg") ? 'img/campus.jpg' : null;

// Every page that exists ("student/schedule", …), so shell.js can link notifications to pages.
$existingPages = [];
foreach (glob("$viewsDir/pages/*/*.php") ?: [] as $f) {
    $existingPages[] = basename(dirname($f)) . '/' . basename($f, '.php');
}

$theme  = Cookie::getTheme();                // light | dark | system (cookie)
$flash  = $flash ?? Session::getFlash();     // one-time messages
$pageJs = "js/pages/$area-$page.js";          // optional script for this page
?>
<!DOCTYPE html>
<html lang="en" data-theme="<?= e($theme) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= e($title) ?> · S.P.A.C.E</title>
    <meta name="space-base" content="<?= e(View::basePath()) ?>">
    <meta name="csrf-token" content="<?= e($csrfToken) ?>">
    <meta name="space-use-mocks" content="off">
    <script>
        // Apply the saved theme before the page paints (no white flash in dark mode).
        // "system" follows the phone/computer setting.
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
    <script defer src="<?= e($asset('js/shell.js')) ?>"></script>
    <script defer src="<?= e($asset('js/password-prompt.js')) ?>"></script>
    <?php if (is_file("$publicDir/assets/$pageJs")): ?>
    <script defer src="<?= e($asset($pageJs)) ?>"></script>
    <?php endif; ?>
</head>
<body class="sp-app <?= $isStudentLayout ? 'is-student' : 'is-staff' ?>"
      data-area="<?= e($area) ?>" data-page="<?= e($page) ?>" data-role="<?= e($roleCode) ?>"
      data-pages="<?= e(json_encode($existingPages)) ?>">
<a class="sp-skip" href="#main">Skip to content</a>

<div class="sp-page">
<!-- ================= Header ================= -->
<header class="sp-header">
    <?php if ($photoFile): ?>
        <!-- Campus photo: decoration only; CSS fades its bottom and left side into the header colour -->
        <div class="sp-header-photo" style="background-image: url('<?= e($asset($photoFile)) ?>')" aria-hidden="true"></div>
    <?php endif; ?>
    <div class="sp-header-inner">
        <?php if (!$isStudentLayout): ?>
        <button class="sp-head-btn sp-menu-btn" type="button" data-bs-toggle="offcanvas" data-bs-target="#sp-nav" aria-controls="sp-nav" aria-label="Open menu">
            <i class="bi bi-list" aria-hidden="true"></i>
        </button>
        <?php endif; ?>

        <a class="sp-brand" href="<?= e($homeUrl) ?>">
            <?php if ($logoFile): ?>
                <img class="sp-logo" src="<?= e($asset($logoFile)) ?>" alt="IT Program, FaCET DOrSU logo">
            <?php else: ?>
                <span class="sp-logo sp-logo-fallback" aria-hidden="true">IT</span>
            <?php endif; ?>
            <span class="sp-brand-text">
                <span class="sp-brand-name">S.P.A.C.E</span>
                <span class="sp-brand-meaning"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span>
                <span class="sp-brand-panel"><?= e($panelName) ?></span>
                <span class="sp-brand-sub"><?= $isStudentLayout ? 'FaCET · DOrSU' : 'Information Technology Program · FaCET · DOrSU' ?></span>
            </span>
        </a>

        <div class="sp-header-actions">
            <!-- Bell: unread count + the latest notifications (filled by shell.js) -->
            <div class="dropdown" data-bell>
                <button class="sp-head-btn" type="button" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false" aria-label="Notifications" data-bell-button>
                    <i class="bi bi-bell" aria-hidden="true"></i>
                    <span class="sp-badge-count" data-bell-count hidden></span>
                </button>
                <div class="dropdown-menu dropdown-menu-end sp-notif-menu" role="region" aria-label="Notifications">
                    <div class="sp-notif-head">
                        <strong>Notifications</strong>
                        <button type="button" class="btn btn-link btn-sm text-decoration-none" data-bell-readall>Mark all as read</button>
                    </div>
                    <div class="sp-notif-list" data-bell-list>
                        <div class="sp-loading px-3"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span>Loading…</div>
                    </div>
                    <?php if ($notifUrl): ?>
                        <a class="sp-notif-foot" href="<?= e($notifUrl) ?>">See all notifications</a>
                    <?php endif; ?>
                </div>
            </div>

            <!-- User menu: profile, theme, role switch, session demo, log out -->
            <div class="dropdown">
                <button class="sp-user" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account menu for <?= e($fullName) ?>">
                    <span class="sp-avatar">
                        <?php if (!empty($row['avatar_url'])): ?>
                            <img src="<?= e($row['avatar_url']) ?>" alt="" referrerpolicy="no-referrer">
                        <?php else: ?>
                            <i class="bi bi-person" aria-hidden="true"></i>
                        <?php endif; ?>
                    </span>
                    <span class="sp-user-text">
                        <span class="sp-user-name"><?= e($fullName) ?></span>
                        <span class="sp-user-role" data-user-role><?= e($roleLabel) ?></span>
                    </span>
                </button>
                <div class="dropdown-menu dropdown-menu-end">
                    <?php if (count($user->roles()) > 1): ?>
                        <h6 class="dropdown-header">Use S.P.A.C.E as</h6>
                        <?php foreach ($user->roles() as $code => $role): ?>
                            <button class="dropdown-item<?= $code === $roleCode ? ' active' : '' ?>" type="button"
                                    data-role-choice="<?= e($code) ?>" data-target="<?= e($roleTargets[$code]) ?>"
                                    <?= $code === $roleCode ? 'aria-current="true"' : '' ?>>
                                <i class="bi bi-person-badge" aria-hidden="true"></i><?= e($code === 'FACULTY' ? 'Instructor' : $role->label()) ?>
                            </button>
                        <?php endforeach; ?>
                        <hr class="dropdown-divider">
                    <?php endif; ?>
                    <h6 class="dropdown-header">Theme</h6>
                    <button class="dropdown-item" type="button" data-theme-choice="light"><i class="bi bi-sun" aria-hidden="true"></i>Light</button>
                    <button class="dropdown-item" type="button" data-theme-choice="dark"><i class="bi bi-moon-stars" aria-hidden="true"></i>Dark</button>
                    <button class="dropdown-item" type="button" data-theme-choice="system"><i class="bi bi-laptop" aria-hidden="true"></i>Match my device</button>
                    <hr class="dropdown-divider">
                    <a class="dropdown-item" href="<?= e($pageExists('app', 'profile') ? $pageUrl('app', 'profile') : url('/profile')) ?>"><i class="bi bi-person" aria-hidden="true"></i>My profile</a>
                    <a class="dropdown-item" href="<?= e($settingsUrl) ?>"><i class="bi bi-gear" aria-hidden="true"></i>Account settings</a>
                    <a class="dropdown-item" href="<?= e(url('/demo/state')) ?>"><i class="bi bi-cookie" aria-hidden="true"></i>Session and cookies</a>
                    <hr class="dropdown-divider">
                    <form method="post" action="<?= e(url('/logout')) ?>">
                        <?= Csrf::field() ?>
                        <button class="dropdown-item" type="submit"><i class="bi bi-box-arrow-right" aria-hidden="true"></i>Log out</button>
                    </form>
                </div>
            </div>
        </div>
    </div>
</header>
<div class="sp-stripe" aria-hidden="true"></div>

<?php if ($isStudentLayout && ($mainTabs || $moreLinks)): ?>
<!-- ================= Student tabs ================= -->
<div class="sp-tabs">
    <div class="sp-tabs-inner">
        <nav class="sp-tabs-main" aria-label="Main">
            <?php foreach ($mainTabs as [$a, [$p, $label]]): ?>
                <a href="<?= e($pageUrl($a, $p)) ?>" <?= $isCurrent($a, $p) ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
            <?php endforeach; ?>
        </nav>
        <?php if ($moreLinks): ?>
        <nav class="sp-tabs-more" aria-label="More pages">
            <?php foreach ($moreLinks as [$a, [$p, $label]]): ?>
                <a href="<?= e($pageUrl($a, $p)) ?>" <?= $isCurrent($a, $p) ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
            <?php endforeach; ?>
        </nav>
        <?php endif; ?>
    </div>
</div>
<?php endif; ?>

<div class="sp-body">
    <?php if (!$isStudentLayout): ?>
    <!-- ================= Staff sidebar (drawer on phones) ================= -->
    <aside class="sp-sidebar offcanvas-lg offcanvas-start" tabindex="-1" id="sp-nav" aria-label="Menu">
        <div class="offcanvas-header d-lg-none">
            <span class="sp-offcanvas-brand"><span class="sp-display fs-5">S.P.A.C.E</span><span class="sp-brand-meaning"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span></span>
            <button type="button" class="btn-close" data-bs-dismiss="offcanvas" data-bs-target="#sp-nav" aria-label="Close menu"></button>
        </div>
        <div class="offcanvas-body">
            <?php foreach ($sideGroups as [$a, $groupLabel, $groupItems]): ?>
                <p class="sp-nav-label"><?= e($groupLabel) ?></p>
                <nav aria-label="<?= e($groupLabel) ?> menu">
                    <ul class="sp-nav">
                        <?php foreach ($groupItems as [$p, $label, $icon]): ?>
                            <li><a href="<?= e($pageUrl($a, $p)) ?>" <?= $isCurrent($a, $p) ? 'aria-current="page"' : '' ?>><i class="bi bi-<?= e($icon) ?>" aria-hidden="true"></i><?= e($label) ?></a></li>
                        <?php endforeach; ?>
                    </ul>
                </nav>
            <?php endforeach; ?>
            <?php if (!$sideGroups): ?>
                <p class="sp-nav-label">Pages for this role are coming soon.</p>
            <?php endif; ?>

            <ul class="sp-nav sp-nav-foot">
                <li><a href="<?= e($settingsUrl) ?>"><i class="bi bi-gear" aria-hidden="true"></i>Account settings</a></li>
                <li>
                    <form method="post" action="<?= e(url('/logout')) ?>">
                        <?= Csrf::field() ?>
                        <button type="submit"><i class="bi bi-box-arrow-right" aria-hidden="true"></i>Log out</button>
                    </form>
                </li>
            </ul>
        </div>
    </aside>
    <?php endif; ?>

    <!-- ================= Page ================= -->
    <main id="main" class="sp-main" tabindex="-1">
        <?php foreach ($flash as $type => $messages): foreach ((array) $messages as $m): ?>
            <?php $kind = ['error' => 'danger', 'success' => 'success', 'warning' => 'warning'][$type] ?? 'info'; ?>
            <div class="alert alert-<?= e($kind) ?> alert-dismissible fade show sp-flash" role="alert">
                <?= e($m) ?>
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>
        <?php endforeach; endforeach; ?>

        <?= $content ?>
    </main>
</div>
</div>
</body>
</html>
