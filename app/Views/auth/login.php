<?php
/**
 * Sign-in page (owner: FE-1). Rendered inside layout/auth.php.
 * ------------------------------------------------------------------
 * Frontend-only for now: the email + password fields are ready for a
 * backend POST /login endpoint (to be wired later).
 *
 * Keep these when restyling:
 *   - field names:  email, password, remember
 *   - form action:  POST /login
 *   - the hidden _csrf field (Csrf::field())
 */
use App\Core\Csrf;
?>
<header class="sp-auth-head">
    <?php if (is_file(__DIR__ . '/../../../public/assets/img/space-logo.png')): ?>
        <img class="sp-auth-logo" src="<?= e(url('/assets/img/space-logo.png')) ?>" alt="IT Program, FaCET DOrSU logo">
    <?php else: ?>
        <span class="sp-auth-logo sp-logo-fallback" aria-hidden="true">IT</span>
    <?php endif; ?>
    <h1 class="sp-auth-title">SPACE</h1>
    <p class="sp-auth-sub">Scheduling Platform for Academic Classes and Events</p>
    <p class="sp-auth-lead">Class schedules, attendance, room reservations and petition classes for the IT Program.</p>
</header>

<form class="sp-auth-form" method="post" action="<?= e(url('/login')) ?>">
    <div class="sp-auth-form-head">
        <h2 class="sp-auth-form-title">Sign in</h2>
        <p class="sp-auth-form-sub">Use your @<?= e($domain) ?> account</p>
    </div>

    <?= Csrf::field() ?>

    <div>
        <label class="form-label" for="email">Email</label>
        <input class="form-control" type="email" id="email" name="email"
               placeholder="you@<?= e($domain) ?>" autocomplete="username" required autofocus>
    </div>

    <div>
        <label class="form-label" for="password">Password</label>
        <input class="form-control" type="password" id="password" name="password"
               placeholder="Your password" autocomplete="current-password" required>
    </div>

    <div class="form-check sp-auth-remember">
        <input class="form-check-input" type="checkbox" id="remember" name="remember" value="1">
        <label class="form-check-label" for="remember">Remember me on this device</label>
    </div>

    <?php if (!empty($captchaKey)): ?>
        <script src="https://www.google.com/recaptcha/api.js" async defer></script>
        <div class="g-recaptcha" data-sitekey="<?= e($captchaKey) ?>"></div>
    <?php endif; ?>

    <button class="btn btn-primary sp-auth-primary" type="submit">Sign in</button>
</form>

<div class="sp-auth-divider"><span>or</span></div>

<a class="btn sp-auth-secondary" href="<?= e(url('/auth/google')) ?>">
    <i class="bi bi-google" aria-hidden="true"></i> Sign in with Google
</a>

<p class="sp-auth-signup">
    Don't have an account? <a href="<?= e(url('/register')) ?>">Make an account</a>
</p>
