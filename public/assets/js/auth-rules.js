/*
 * SPACE — sign-in, sign-up and password helpers (owner: FE-1).
 * Used by /login, /register and the "Password" panel in My profile.
 *
 * The rules below are copies of the back end's rules (docs/api/contracts/auth.md):
 *   email    → PasswordAuthService::EMAIL_REGEX (+ at most 254 characters)
 *   names    → ProfileService::NAME_REGEX (at most 100 characters)
 *   password → PasswordAuthService::PASSWORD_REGEX
 * They only show mistakes early. The server checks everything again and has the last word.
 *
 * Plain HTML hooks (no JS needed in the page itself):
 *   <button data-toggle-password="ID">Show</button>   shows/hides the password field ID
 *   <ul data-pw-rules="ID"> <li data-rule="length">…   ticks each rule while the person types in ID
 */
(function () {
    'use strict';

    var EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;
    var NAME_RE = /^\p{L}[\p{L}\s.'-]*$/u;
    var PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/;

    // The same words the server uses, so the person never sees two different messages.
    var MSG = {
        emailFormat: 'Enter a valid email address, like name@gmail.com.',
        emailNotId: 'Sign in with your email address.',
        password: 'Password must be 8 to 72 characters with an uppercase letter, a lowercase letter, a number and a symbol, and no spaces.',
        mismatch: "The two passwords don't match.",
        required: function (label) { return label + ' is required.'; },
        name: function (label) { return label + ' can only have letters, spaces, periods, apostrophes and hyphens.'; }
    };

    /** Which password rules are met: {length, upper, lower, number, symbol, nospace}. */
    function passwordChecks(pw) {
        pw = pw || '';
        return {
            length: pw.length >= 8 && pw.length <= 72,
            upper: /[A-Z]/.test(pw),
            lower: /[a-z]/.test(pw),
            number: /\d/.test(pw),
            symbol: /[^A-Za-z0-9\s]/.test(pw),
            nospace: pw.length > 0 && !/\s/.test(pw)
        };
    }

    /** Returns an error message, or '' when the value is fine. */
    function checkEmail(value) {
        value = (value || '').trim();
        if (value === '') return MSG.required('Email');
        if (value.length > 254 || !EMAIL_RE.test(value)) return MSG.emailFormat;
        return '';
    }
    function checkName(value, label) {
        value = (value || '').trim();
        if (value === '') return MSG.required(label);
        if (value.length > 100 || !NAME_RE.test(value)) return MSG.name(label); // same text as the server
        return '';
    }
    function checkPassword(value) {
        return PASSWORD_RE.test(value || '') ? '' : MSG.password;
    }

    /** Puts a message under a field (Bootstrap's is-invalid + .invalid-feedback), or clears it. */
    function setFieldError(input, message) {
        if (!input) return;
        var box = document.getElementById(input.id + '-error');
        input.classList.toggle('is-invalid', !!message);
        if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
        if (box) { box.textContent = message || ''; box.hidden = !message; }
    }

    function initToggles(root) {
        root.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
            if (btn.dataset.ready) return;
            btn.dataset.ready = '1';
            btn.addEventListener('click', function () {
                var input = document.getElementById(btn.getAttribute('data-toggle-password'));
                if (!input) return;
                var show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                btn.textContent = show ? 'Hide' : 'Show';
                btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            });
        });
    }

    function initRuleLists(root) {
        root.querySelectorAll('[data-pw-rules]').forEach(function (list) {
            if (list.dataset.ready) return;
            list.dataset.ready = '1';
            var input = document.getElementById(list.getAttribute('data-pw-rules'));
            if (!input) return;
            var update = function () {
                var ok = passwordChecks(input.value);
                list.querySelectorAll('[data-rule]').forEach(function (li) {
                    var met = !!ok[li.getAttribute('data-rule')];
                    li.classList.toggle('is-met', met);
                    var icon = li.querySelector('.bi');
                    if (icon) icon.className = 'bi ' + (met ? 'bi-check-circle-fill' : 'bi-circle');
                    var sr = li.querySelector('.visually-hidden');
                    if (sr) sr.textContent = met ? 'done: ' : 'not yet: ';
                });
            };
            input.addEventListener('input', update);
            update();
        });
    }

    function init(root) {
        root = root || document;
        initToggles(root);
        initRuleLists(root);
    }

    window.SPACE = window.SPACE || {};
    window.SPACE.auth = {
        EMAIL_RE: EMAIL_RE, NAME_RE: NAME_RE, PASSWORD_RE: PASSWORD_RE, MSG: MSG,
        passwordChecks: passwordChecks,
        checkEmail: checkEmail, checkName: checkName, checkPassword: checkPassword,
        setFieldError: setFieldError, init: init
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { init(document); });
    } else {
        init(document);
    }
})();
