<?php
/**
 * SPACE — sign-up page (owner: FE-1). URL: /register
 * Same look as the sign-in page: campus photo, logos, dark card with the woven stripe.
 *
 * Receives from AuthController::registerPage() (docs/api/contracts/auth.md):
 *   $flash, $errors (['email' => ['…'], …] from the last try), $old (first_name, last_name, email;
 *   never passwords), $domain, $captchaKey, $googleReady, $devLogin.
 *
 * POST /register {first_name, last_name, email, password, password_confirm, remember, _csrf}
 *   Success → signed in, sent to /profile (the 2-step profile form).
 *   Mistakes → back here; every message is shown under its own field.
 * Any email works (Gmail, Yahoo, school…). New accounts are Students.
 * The browser checks the same rules as the server (public/assets/js/auth-rules.js) only to show
 * mistakes early; the server checks everything again.
 */

use App\Core\Csrf;

$errors = is_array($errors ?? null) ? $errors : [];
$old    = is_array($old ?? null) ? $old : [];
$googleReady = !empty($googleReady);

/** First error for a field, or ''. */
$err = static function (string $field) use ($errors): string {
    $list = (array) ($errors[$field] ?? []);
    return $list ? (string) reset($list) : '';
};
/** Attributes for an input that has (or may get) an error. */
$invalid = static function (string $field) use ($err): string {
    return $err($field) !== '' ? ' is-invalid" aria-invalid="true' : '';
};
$oldValue = static fn (string $key): string => (string) ($old[$key] ?? '');

$publicDir = __DIR__ . '/../../../public';
$img = static function (string $file) use ($publicDir): ?string {
    $path = "$publicDir/assets/img/$file";
    return is_file($path) ? url("/assets/img/$file") . '?v=' . filemtime($path) : null;
};
$seal  = $img('dorsu-seal.png');
$logo  = $img('space-logo.png');
$photo = $img('login-bg.jpg') ?? $img('campus.jpg');

// Password rules shown as a checklist (same order as the server's message).
$rules = [
    'length'  => '8 to 72 characters',
    'upper'   => 'An uppercase letter',
    'lower'   => 'A lowercase letter',
    'number'  => 'A number',
    'symbol'  => 'A symbol, like # or !',
    'nospace' => 'No spaces',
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

    <section class="sp-login-card" data-bs-theme="dark" aria-labelledby="register-title">
        <div class="sp-stripe" aria-hidden="true"></div>
        <div class="sp-login-body">
            <h1 id="register-title">Create your account</h1>
            <p class="sp-login-sub">Use any email to join</p>
            <p class="sp-login-name">S.P.A.C.E</p>
            <p class="sp-login-meaning"><span class="sp-meaning-text"><span class="sp-ini">S</span>cheduling <span class="sp-ini">P</span>latform for <span class="sp-ini">A</span>cademic <span class="sp-ini">C</span>lasses and <span class="sp-ini">E</span>vents</span></p>

            <form method="post" action="<?= e(url('/register')) ?>" class="sp-login-form" id="register-form" novalidate>
                <?= Csrf::field() ?>

                <div class="sp-login-names">
                    <div>
                        <label class="form-label" for="reg-first">First name</label>
                        <input class="form-control<?= $invalid('first_name') ?>" type="text" id="reg-first" name="first_name"
                               value="<?= e($oldValue('first_name')) ?>" autocomplete="given-name" maxlength="100"
                               aria-describedby="reg-first-error" required>
                        <div class="invalid-feedback d-block" id="reg-first-error"<?= $err('first_name') === '' ? ' hidden' : '' ?>><?= e($err('first_name')) ?></div>
                    </div>
                    <div>
                        <label class="form-label" for="reg-last">Last name</label>
                        <input class="form-control<?= $invalid('last_name') ?>" type="text" id="reg-last" name="last_name"
                               value="<?= e($oldValue('last_name')) ?>" autocomplete="family-name" maxlength="100"
                               aria-describedby="reg-last-error" required>
                        <div class="invalid-feedback d-block" id="reg-last-error"<?= $err('last_name') === '' ? ' hidden' : '' ?>><?= e($err('last_name')) ?></div>
                    </div>
                </div>

                <div>
                    <label class="form-label" for="reg-email">Email</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-envelope" aria-hidden="true"></i>
                        <input class="form-control<?= $invalid('email') ?>" type="email" id="reg-email" name="email" inputmode="email"
                               value="<?= e($oldValue('email')) ?>" placeholder="name@gmail.com" autocomplete="email" maxlength="254"
                               aria-describedby="reg-email-error" required>
                    </div>
                    <div class="invalid-feedback d-block" id="reg-email-error"<?= $err('email') === '' ? ' hidden' : '' ?>><?= e($err('email')) ?></div>
                </div>

                <div>
                    <label class="form-label" for="reg-password">Password</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-lock" aria-hidden="true"></i>
                        <input class="form-control<?= $invalid('password') ?>" type="password" id="reg-password" name="password"
                               autocomplete="new-password" maxlength="72" aria-describedby="reg-password-rules reg-password-error" required>
                        <button type="button" class="sp-input-btn" data-toggle-password="reg-password" aria-controls="reg-password" aria-pressed="false">Show</button>
                    </div>
                    <ul class="sp-pw-rules" id="reg-password-rules" data-pw-rules="reg-password" aria-label="Password rules">
                        <?php foreach ($rules as $key => $label): ?>
                            <li data-rule="<?= e($key) ?>"><i class="bi bi-circle" aria-hidden="true"></i><span class="visually-hidden">not yet: </span><?= e($label) ?></li>
                        <?php endforeach; ?>
                    </ul>
                    <div class="invalid-feedback d-block" id="reg-password-error"<?= $err('password') === '' ? ' hidden' : '' ?>><?= e($err('password')) ?></div>
                </div>

                <div>
                    <label class="form-label" for="reg-confirm">Confirm password</label>
                    <div class="sp-input-icon">
                        <i class="bi bi-lock" aria-hidden="true"></i>
                        <input class="form-control<?= $invalid('password_confirm') ?>" type="password" id="reg-confirm" name="password_confirm"
                               autocomplete="new-password" maxlength="72" aria-describedby="reg-confirm-error" required>
                        <button type="button" class="sp-input-btn" data-toggle-password="reg-confirm" aria-controls="reg-confirm" aria-pressed="false">Show</button>
                    </div>
                    <div class="invalid-feedback d-block" id="reg-confirm-error"<?= $err('password_confirm') === '' ? ' hidden' : '' ?>><?= e($err('password_confirm')) ?></div>
                </div>

                <div class="form-check m-0">
                    <input class="form-check-input" type="checkbox" name="remember" value="1" id="reg-remember">
                    <label class="form-check-label" for="reg-remember">Remember me on this device</label>
                </div>

                <?php if (!empty($captchaKey)): ?>
                    <script src="https://www.google.com/recaptcha/api.js" async defer></script>
                    <div class="g-recaptcha" data-sitekey="<?= e($captchaKey) ?>" data-theme="dark"></div>
                <?php endif; ?>

                <button type="submit" class="btn btn-primary sp-login-main">Create account <i class="bi bi-arrow-right" aria-hidden="true"></i></button>
            </form>

            <p class="sp-login-switch">Already have an account? <a href="<?= e(url('/login')) ?>">Sign in</a></p>

            <?php if ($googleReady): ?>
            <div id="google-block">
                <div class="sp-login-or" aria-hidden="true"><span>or</span></div>
                <a class="btn sp-login-google" href="<?= e(url('/auth/google')) ?>" id="google-link">
                    <i class="bi bi-google" aria-hidden="true"></i>Sign up with Google
                </a>
            </div>
            <p class="sp-login-offline" id="offline-note" role="status" hidden>
                <i class="bi bi-wifi-off" aria-hidden="true"></i>You are in offline mode. Sign up with your email and a password.
            </p>
            <?php endif; ?>

            <p class="sp-login-foot">After this you fill in your profile: full name and Student ID.</p>
        </div>
    </section>
</div>

<script src="<?= e(url('/assets/js/auth-rules.js')) ?>?v=<?= e((string) @filemtime($publicDir . '/assets/js/auth-rules.js')) ?>"></script>
<script>
    (function () {
        var A = window.SPACE.auth;
        var form = document.getElementById('register-form');
        var f = {
            first: document.getElementById('reg-first'),
            last: document.getElementById('reg-last'),
            email: document.getElementById('reg-email'),
            password: document.getElementById('reg-password'),
            confirm: document.getElementById('reg-confirm')
        };

        // Each check returns the server's own message, or '' when fine.
        var checks = {
            first: function () { return A.checkName(f.first.value, 'First name'); },
            last: function () { return A.checkName(f.last.value, 'Last name'); },
            email: function () { return A.checkEmail(f.email.value); },
            password: function () { return A.checkPassword(f.password.value); },
            confirm: function () {
                if (f.confirm.value === '') return 'Type the password again.';
                return f.confirm.value === f.password.value ? '' : A.MSG.mismatch;
            }
        };

        // Check a field when the person leaves it; clear the message as soon as they fix it.
        Object.keys(f).forEach(function (key) {
            f[key].addEventListener('blur', function () {
                if (f[key].value !== '') A.setFieldError(f[key], checks[key]());
            });
            f[key].addEventListener('input', function () {
                if (f[key].classList.contains('is-invalid')) A.setFieldError(f[key], checks[key]());
            });
        });
        // Changing the password re-checks "Confirm password" if it was already typed.
        f.password.addEventListener('input', function () {
            if (f.confirm.value !== '') A.setFieldError(f.confirm, checks.confirm());
        });

        form.addEventListener('submit', function (event) {
            var first = null;
            Object.keys(f).forEach(function (key) {
                var message = checks[key]();
                A.setFieldError(f[key], message);
                if (message && !first) first = f[key];
            });
            if (first) {
                event.preventDefault();
                first.focus();
            }
        });

        // Google is hidden while the computer has no internet.
        var block = document.getElementById('google-block');
        if (!block) return;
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
