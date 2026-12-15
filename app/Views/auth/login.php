<?php
/**
 * SPACE — sign-in page (owner: FE-1). URL: /login
 * Follows the team's login design: campus photo, the two logos, a dark card with the
 * woven stripe, "Welcome back", email + password, then "Continue with Google".
 *
 * Receives from AuthController::loginPage(): $devLogin, $domain, $captchaKey, $flash, $googleReady.
 * layout/main.php shows this page full-screen (no header) because $devLogin is set.
 *
 * THREE WAYS IN (docs/api/contracts/auth.md, Dec 14)
 * 1. Email + password (main way, works offline): POST /login {email, password, remember, _csrf}
 *    Any email (Gmail, Yahoo, school…). No account yet → "Create an account" (/register).
 * 2. Google (second way): GET /auth/google?remember=1. Shown only when $googleReady is true
 *    (the Google keys are set) AND the browser is online; offline → "You are in offline mode".
 * 3. Test login (local only): GET /dev/login?email=…  (only when APP_ENV=local + AUTH_DRIVER=dev)
 */

use App\Core\Csrf;

$googleReady = !empty($googleReady); // false: the Google keys are not set on this computer

$publicDir = __DIR__ . '/../../../public';
$img = static function (string $file) use ($publicDir): ?string {
    $path = "$publicDir/assets/img/$file";
    return is_file($path) ? url("/assets/img/$file") . '?v=' . filemtime($path) : null;
};
$seal  = $img('dorsu-seal.png');                       // DOrSU seal (optional)
$logo  = $img('space-logo.png');                       // IT Program logo
$photo = $img('login-bg.jpg') ?? $img('campus.jpg');   // background photo
$seeded = [
    'student1'    => 'Student (regular)',
    'student2'    => 'Student (irregular)',
    'student3'    => 'Student (3rd year)',
    'mayor1'      => 'Mayor',
    'faculty1'    => 'Instructor',
    'faculty2'    => 'Instructor 2',
    'adviser1'    => 'Batch Adviser',
    'programhead' => 'Program Head',
    'admin'       => 'Admin',
];
?>
<?php if ($photo): ?>
    <div class="sp-login-bg" style="background-image: url('<?= e($photo) ?>')" aria-hidden="true"></div>
<?php endif; ?>

<div class="sp-login-wrap">
    <div class="sp-login-logos">
        <?php if ($seal): ?><img src="<?= e($seal) ?>" alt="Davao Oriental State University seal"><?php endif; ?>
        <?php if ($logo): ?><img src="<?= e($logo) ?>" alt="IT Program, FaCET DOrSU logo"><?php endif; ?>
    </div>

    <section class="sp-login-card" data-bs-theme="dark" aria-labelledby="login-title">
        <div class="sp-stripe" aria-hidden="true"></div>
        <div class="sp-login-body">
            <h1 id="login-title">Welcome back</h1>
            <p class="sp-login-sub">Sign in to continue to</p>
            <p class="sp-login-name">S.P.A.C.E</p>
            <p class="sp-login-meaning"><span class="sp-meaning-text"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span></p>

            <!-- 1. Email/ID + password -->
            <form method="post" action="<?= e(url('/login')) ?>" class="sp-login-form" id="password-form" novalidate>
                <?= Csrf::field() ?>
                <div>
                    <label class="form-label" for="login-email">Email</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-envelope" aria-hidden="true"></i>
                        <input class="form-control" type="email" id="login-email" name="email" inputmode="email"
                               placeholder="name@gmail.com" autocomplete="username" maxlength="254"
                               aria-describedby="login-email-error" required>
                    </div>
                    <div class="invalid-feedback d-block" id="login-email-error" hidden></div>
                </div>
                <div>
                    <label class="form-label" for="login-password">Password</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-lock" aria-hidden="true"></i>
                        <input class="form-control" type="password" id="login-password" name="password"
                               placeholder="Enter your password" autocomplete="current-password" maxlength="72"
                               aria-describedby="login-password-error" required>
                        <button type="button" class="sp-input-btn" data-toggle-password="login-password" aria-controls="login-password" aria-pressed="false">Show</button>
                    </div>
                    <div class="invalid-feedback d-block" id="login-password-error" hidden></div>
                </div>
                <div class="sp-login-row">
                    <div class="form-check m-0">
                        <input class="form-check-input" type="checkbox" name="remember" value="1" id="remember">
                        <label class="form-check-label" for="remember">Remember me</label>
                    </div>
                    <button type="button" class="sp-link-btn" id="forgot-btn" aria-expanded="false" aria-controls="forgot-note">Forgot password?</button>
                </div>
                <p class="sp-login-note" id="forgot-note" hidden>Ask the IT Program office (the admin) to reset your password<?= $googleReady ? ', or use <strong>Continue with Google</strong> if your email is a Google account' : '' ?>.</p>
                <?php if (!empty($captchaKey)): ?>
                    <script src="https://www.google.com/recaptcha/api.js" async defer></script>
                    <div class="g-recaptcha" data-sitekey="<?= e($captchaKey) ?>" data-theme="dark"></div>
                <?php endif; ?>
                <button type="submit" class="btn btn-primary sp-login-main">Sign in <i class="bi bi-arrow-right" aria-hidden="true"></i></button>
            </form>

            <p class="sp-login-switch">New to S.P.A.C.E? <a href="<?= e(url('/register')) ?>">Create an account</a></p>

            <?php if ($googleReady): ?>
            <!-- 2. Google: only when the keys are set; hidden again by the script below when offline -->
            <div id="google-block">
                <div class="sp-login-or" aria-hidden="true"><span>or</span></div>
                <a class="btn sp-login-google" href="<?= e(url('/auth/google')) ?>" id="google-link">
                    <i class="bi bi-google" aria-hidden="true"></i>Continue with Google
                </a>
            </div>
            <p class="sp-login-offline" id="offline-note" role="status" hidden>
                <i class="bi bi-wifi-off" aria-hidden="true"></i>You are in offline mode. Sign in with your email and password.
            </p>
            <?php endif; ?>

            <p class="sp-login-foot">Trouble signing in? <span>Contact the IT Program office</span></p>
        </div>
    </section>

    <?php if ($devLogin): ?>
    <!-- 3. Local test login: only when APP_ENV=local and AUTH_DRIVER=dev (never on the real site) -->
    <details class="sp-login-dev" data-bs-theme="dark">
        <summary><i class="bi bi-wrench" aria-hidden="true"></i>Test login (this computer only)</summary>
        <form method="get" action="<?= e(url('/dev/login')) ?>" class="sp-login-form">
            <div>
                <label class="form-label" for="dev-email">Seeded account</label>
                <select class="form-select" id="dev-email" name="email">
                    <?php foreach ($seeded as $u => $label): ?>
                        <option value="<?= e("$u@$domain") ?>"><?= e("$label · $u@$domain") ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="checkbox" name="remember" value="1" id="remember-dev">
                <label class="form-check-label" for="remember-dev">Remember me</label>
            </div>
            <button type="submit" class="btn btn-light">Log in without Google</button>
        </form>
    </details>
    <?php endif; ?>
</div>

<script src="<?= e(url('/assets/js/auth-rules.js')) ?>?v=<?= e((string) @filemtime(__DIR__ . '/../../../public/assets/js/auth-rules.js')) ?>"></script>
<script>
    (function () {
        var A = window.SPACE.auth;

        // "Forgot password?" shows a short note
        var forgot = document.getElementById('forgot-btn');
        var note = document.getElementById('forgot-note');
        forgot.addEventListener('click', function () {
            note.hidden = !note.hidden;
            forgot.setAttribute('aria-expanded', note.hidden ? 'false' : 'true');
        });

        // Check the two boxes before sending, with the server's own words.
        // (The server checks again; this only saves a page reload.)
        var form = document.getElementById('password-form');
        var email = document.getElementById('login-email');
        var pass = document.getElementById('login-password');
        form.addEventListener('submit', function (event) {
            var value = email.value.trim();
            var emailError = value === '' ? A.MSG.required('Email')
                : (value.indexOf('@') === -1 ? A.MSG.emailNotId : A.checkEmail(value));
            var passError = pass.value === '' ? A.MSG.required('Password') : '';
            A.setFieldError(email, emailError);
            A.setFieldError(pass, passError);
            if (emailError || passError) {
                event.preventDefault();
                (emailError ? email : pass).focus();
            }
        });
        [email, pass].forEach(function (input) {
            input.addEventListener('input', function () { A.setFieldError(input, ''); });
        });

        // Google: "Remember me" also applies (GET /auth/google?remember=1),
        // and the button is hidden while the computer has no internet.
        var google = document.getElementById('google-link');
        if (!google) return;
        var remember = document.getElementById('remember');
        var googleBase = google.getAttribute('href');
        remember.addEventListener('change', function () {
            google.setAttribute('href', googleBase + (remember.checked ? '?remember=1' : ''));
        });
        var block = document.getElementById('google-block');
        var offline = document.getElementById('offline-note');
        var showOnline = function () {
            var online = navigator.onLine !== false;
            block.hidden = !online;
            offline.hidden = online;
        };
        window.addEventListener('online', showOnline);
        window.addEventListener('offline', showOnline);
        showOnline();
    })();
</script>
