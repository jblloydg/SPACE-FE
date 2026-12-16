/**
 * SPACE — input rules: fields that only take certain characters (owner: FE-1/FE-2).
 * ---------------------------------------------------------------------------------------------
 * Loaded on every app page (layout/app.php) and on the profile form (layout/main.php). Works on
 * fields added later too (pop-up forms), because it listens on the whole page.
 *
 * Put  data-format="…"  on an <input>:
 *   student-id   YYYY-XXXX, exactly 4 numbers, a dash, 4 numbers (e.g. 2026-0001). Only numbers can be
 *                typed; the dash is added by itself. YYYY is a year (1990 to next year).
 *   school-year  YYYY-YYYY, the second year = the first + 1 (e.g. 2026-2027). Only numbers; the dash
 *                is added by itself; typing just "2026" and leaving the field fills in "2026-2027".
 *   letters      letters only, made capital (pre-elective codes such as BAN).
 *   upper-code   letters, numbers and dashes, made capital (section codes such as IT1X).
 *   code         letters, numbers, spaces, dots and dashes (room and subject codes such as RM-101, IT 101).
 * Every <input type="number"> also refuses e, E, + and - (browsers allow them there), and a dot
 * when the field only takes whole numbers (no step, or a whole-number step).
 *
 * SPACE.inputRules.check(input) -> '' when the value is fine (or empty), else a short message.
 * Native forms get the message as the browser's own (setCustomValidity), so they cannot be sent
 * until it is fixed. The server checks every rule again.
 */
(function () {
  'use strict';

  var FORMATS = {
    'student-id': {
      keep: /[0-9]/, max: 8, dashAfter: 4,
      hint: '4 numbers, a dash, then 4 numbers, like 2026-0001',
      check: function (v) {
        if (!/^[0-9]{4}-[0-9]{4}$/.test(v)) return 'Use 4 numbers, a dash, then 4 numbers, like 2026-0001.';
        var year = Number(v.slice(0, 4)), next = new Date().getFullYear() + 1;
        if (year < 1990 || year > next) return 'The first 4 numbers are a year (1990 to ' + next + '), like 2026-0001.';
        return '';
      },
    },
    'school-year': {
      keep: /[0-9]/, max: 8, dashAfter: 4,
      hint: 'Like 2026-2027',
      fill: function (v) { return /^[0-9]{4}-?$/.test(v) ? v.slice(0, 4) + '-' + (Number(v.slice(0, 4)) + 1) : v; },
      check: function (v) {
        if (!/^[0-9]{4}-[0-9]{4}$/.test(v)) return 'Use two years with a dash, like 2026-2027.';
        if (Number(v.slice(5)) !== Number(v.slice(0, 4)) + 1) return 'The second year must be the first + 1, like 2026-2027.';
        return '';
      },
    },
    'letters':    { keep: /[A-Za-z]/, upper: true, check: function (v) { return /^[A-Z]+$/.test(v) ? '' : 'Letters only.'; } },
    'upper-code': { keep: /[A-Za-z0-9\-]/, upper: true, check: function (v) { return /^[A-Z0-9\-]+$/.test(v) ? '' : 'Letters, numbers and dashes only.'; } },
    'code':       { keep: /[A-Za-z0-9 .\-]/, check: function (v) { return /^[A-Za-z0-9 .\-]+$/.test(v) ? '' : 'Letters, numbers, spaces, dots and dashes only.'; } },
  };

  function ruleOf(input) { return input && input.dataset ? FORMATS[input.dataset.format] : null; }

  function clean(rule, raw) {
    var out = '';
    String(raw || '').split('').forEach(function (ch) { if (rule.keep.test(ch)) out += ch; });
    if (rule.upper) out = out.toUpperCase();
    if (rule.max) out = out.slice(0, rule.max);
    if (rule.dashAfter && out.length > rule.dashAfter) out = out.slice(0, rule.dashAfter) + '-' + out.slice(rule.dashAfter);
    return out;
  }

  // Cursor position in the new text with the same number of kept characters before it.
  function caretFor(rule, text, keptBefore) {
    if (keptBefore <= 0) return 0;
    var seen = 0;
    for (var i = 0; i < text.length; i++) {
      if (rule.keep.test(text[i])) seen++;
      if (seen === keptBefore) return i + 1;
    }
    return text.length;
  }

  function wholeNumberOnly(input) {
    var step = input.getAttribute('step');
    return !step || (step !== 'any' && Number(step) === Math.floor(Number(step)));
  }

  function check(input) {
    var rule = ruleOf(input), v = String(input.value || '').trim();
    if (!rule || v === '') return '';
    return rule.check(v);
  }

  function prepare(input) {
    var rule = ruleOf(input);
    if (!rule || input.dataset.formatReady) return;
    input.dataset.formatReady = '1';
    // No maxlength on these: the browser would cut a pasted "2026 / 0001" before it is cleaned.
    // The cleaning below keeps at most 8 numbers.
    if (rule.dashAfter) {
      input.setAttribute('inputmode', 'numeric');
      input.removeAttribute('maxlength');
    }
    input.setAttribute('autocomplete', 'off');
    if (rule.hint && !input.getAttribute('title')) input.setAttribute('title', rule.hint);
    if (input.value) input.value = clean(rule, input.value);
  }

  // Stop a wrong key before it appears (one typed character). Longer inserts (paste, autofill,
  // phone suggestions) go through and are cleaned in "input", so "2026 / 0001" becomes 2026-0001.
  document.addEventListener('beforeinput', function (e) {
    var t = e.target;
    if (!(t instanceof HTMLInputElement) || e.inputType !== 'insertText' || !e.data || e.data.length !== 1) return;
    var rule = ruleOf(t);
    if (rule) {
      prepare(t);
      if (!rule.keep.test(e.data)) e.preventDefault();
    }
  }, true);

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== 'number' || e.ctrlKey || e.metaKey) return;
    if (e.key === 'e' || e.key === 'E' || e.key === '+' || e.key === '-' || (e.key === '.' && wholeNumberOnly(t))) e.preventDefault();
  }, true);

  document.addEventListener('paste', function (e) {
    var t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== 'number') return;
    var text = (e.clipboardData || window.clipboardData).getData('text');
    var ok = wholeNumberOnly(t) ? /^[0-9]+$/ : /^[0-9]*\.?[0-9]+$/;
    if (!ok.test(text.trim())) e.preventDefault();
  }, true);

  document.addEventListener('input', function (e) {
    var t = e.target, rule = ruleOf(t);
    if (!rule) return;
    prepare(t);
    var before = t.value;
    var pos = t.selectionStart == null ? before.length : t.selectionStart;
    var keptBefore = before.slice(0, pos).split('').filter(function (ch) { return rule.keep.test(ch); }).length;
    var next = clean(rule, before);
    if (next !== before) {
      t.value = next;
      var c = caretFor(rule, next, keptBefore);
      try { t.setSelectionRange(c, c); } catch (err) { /* no cursor on this field */ }
    }
    t.setCustomValidity('');   // the message comes back on leave or submit if it is still wrong
    t.classList.remove('is-invalid');
  }, true);

  document.addEventListener('focusout', function (e) {
    var t = e.target, rule = ruleOf(t);
    if (!rule) return;
    if (rule.fill) t.value = rule.fill(t.value);
    t.setCustomValidity(check(t));
  }, true);

  // Native forms (the profile form): block sending while a field breaks its rule.
  document.addEventListener('submit', function (e) {
    var bad = null;
    e.target.querySelectorAll('input[data-format]').forEach(function (input) {
      var rule = ruleOf(input);
      if (rule && rule.fill) input.value = rule.fill(input.value);
      var msg = check(input);
      input.setCustomValidity(msg);
      if (msg && !bad) bad = input;
    });
    if (bad && !e.target.noValidate) { e.preventDefault(); bad.reportValidity(); }
  }, true);

  function init() { document.querySelectorAll('input[data-format]').forEach(prepare); }

  window.SPACE = window.SPACE || {};
  window.SPACE.inputRules = {
    check: check,
    /** Pop-up forms: returns [{input, message}] for every field in `root` that breaks its rule. */
    problems: function (root) {
      var out = [];
      root.querySelectorAll('input[data-format]').forEach(function (input) {
        var rule = ruleOf(input);
        if (rule && rule.fill) input.value = rule.fill(input.value);
        var msg = check(input);
        if (msg) out.push({ input: input, message: msg });
      });
      return out;
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
