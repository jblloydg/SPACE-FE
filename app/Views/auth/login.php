<?php
/**
 * SPACE — sign-in page (owner: FE-1). URL: /login
 * Follows the team's login design: campus photo, the two logos, a dark card with the
 * woven stripe, "Welcome back", email/ID + password, then "Continue with Google".
 *
 * Receives from AuthController::loginPage(): $devLogin, $domain, $captchaKey, $flash.
 * layout/main.php shows this page full-screen (no header) because $devLogin is set.
 *
 * TWO WAYS TO SIGN IN (+ a test login on the team's own computers)
 * 1. Google (works now):      GET /auth/google?remember=1
 * 2. Email/ID + password:     POST /login  {email, password, remember, _csrf}
 *    INTEGRATION: the back end has NO password login yet (CLAUDE.md §5 chose Google only).
 *    Needs from L/BE: a password column, POST /login (check email or student ID + password,
 *    then log in like Google does), and a password reset. Until then $passwordLoginReady
 *    stays false and the Sign in button explains this instead of sending the form
 *    (so nobody sees a "405" error during the demo).
 * 3. Test login (local only): GET /dev/login?email=…  (only when APP_ENV=local + AUTH_DRIVER=dev)
 */

use App\Core\Csrf;

$passwordLoginReady = false; // INTEGRATION: set to true when the back end has POST /login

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
            <p class="sp-login-sub">Sign in to continue to <span>SPACE</span>.</p>

            <!-- 1. Email/ID + password -->
            <form method="post" action="<?= e(url('/login')) ?>" class="sp-login-form" id="password-form"
                  data-ready="<?= $passwordLoginReady ? '1' : '0' ?>" novalidate>
                <?= Csrf::field() ?>
                <div>
                    <label class="form-label" for="login-email">DOrSU email or ID number</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-person" aria-hidden="true"></i>
                        <input class="form-control" type="text" id="login-email" name="email"
                               placeholder="name@<?= e($domain) ?>" autocomplete="username" required>
                    </div>
                </div>
                <div>
                    <label class="form-label" for="login-password">Password</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-lock" aria-hidden="true"></i>
                        <input class="form-control" type="password" id="login-password" name="password"
                               placeholder="Enter your password" autocomplete="current-password" required>
                        <button type="button" class="sp-input-btn" id="toggle-password" aria-controls="login-password" aria-pressed="false">Show</button>
                    </div>
                </div>
                <div class="sp-login-row">
                    <div class="form-check m-0">
                        <input class="form-check-input" type="checkbox" name="remember" value="1" id="remember">
                        <label class="form-check-label" for="remember">Remember me</label>
                    </div>
                    <button type="button" class="sp-link-btn" id="forgot-btn" aria-expanded="false" aria-controls="forgot-note">Forgot password?</button>
                </div>
                <p class="sp-login-note" id="forgot-note" hidden>Ask the IT Program office to reset your password, or use <strong>Continue with Google</strong>.</p>
                <?php if (!empty($captchaKey)): ?>
                    <script src="https://www.google.com/recaptcha/api.js" async defer></script>
                    <div class="g-recaptcha" data-sitekey="<?= e($captchaKey) ?>" data-theme="dark"></div>
                <?php endif; ?>
                <button type="submit" class="btn btn-primary sp-login-main">Sign in <i class="bi bi-arrow-right" aria-hidden="true"></i></button>
                <p class="sp-login-note" id="password-note" role="status" hidden>
                    Password sign-in is not switched on yet. Use <strong>Continue with Google</strong><?= $devLogin ? ' or the Test login below' : '' ?>.
                </p>
            </form>

            <div class="sp-login-or" aria-hidden="true"><span>or</span></div>

            <!-- 2. Google -->
            <a class="btn sp-login-google" href="<?= e(url('/auth/google')) ?>" id="google-link">
                <i class="bi bi-google" aria-hidden="true"></i>Continue with Google
            </a>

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

<script>
    (function () {
        // Show / hide the password
        var pass = document.getElementById('login-password');
        var toggle = document.getElementById('toggle-password');
        toggle.addEventListener('click', function () {
            var show = pass.type === 'password';
            pass.type = show ? 'text' : 'password';
            toggle.textContent = show ? 'Hide' : 'Show';
            toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
        });

        // "Forgot password?" shows a short note
        var forgot = document.getElementById('forgot-btn');
        var note = document.getElementById('forgot-note');
        forgot.addEventListener('click', function () {
            note.hidden = !note.hidden;
            forgot.setAttribute('aria-expanded', note.hidden ? 'false' : 'true');
        });

        // "Remember me" also applies to Google sign-in (GET /auth/google?remember=1)
        var remember = document.getElementById('remember');
        var google = document.getElementById('google-link');
        var googleBase = google.getAttribute('href');
        remember.addEventListener('change', function () {
            google.setAttribute('href', googleBase + (remember.checked ? '?remember=1' : ''));
        });

        // Until the back end has POST /login, explain instead of sending the form.
        var form = document.getElementById('password-form');
        form.addEventListener('submit', function (event) {
            if (form.getAttribute('data-ready') !== '1') {
                event.preventDefault();
                document.getElementById('password-note').hidden = false;
            }
        });
    })();
</script>
