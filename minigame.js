/* DEADLINE ZERO - the Mystery Bug debugging mini-game. Pure UI; resolves
   exclusively through Engine.applyMinigameOutcome. */
(function () {
  'use strict';
  var root = null, keyHandler = null;
  var state = { phase: 'lines', wrongPicks: 0 };

  var LINES = [
    { n: 1, code: 'activeCart = cart          // scratch state for this checkout' },
    { n: 2, code: 'showSummary(activeCart)' },
    { n: 3, code: 'charge(user, activeCart)    // runs for whoever checks out' },
    { n: 4, code: 'markPaid(user)' },
    { n: 5, code: '// activeCart is shared by every user tonight' }
  ];
  var FAULTY = 1;

  var FIXES = [
    { key: '1', label: 'Clear the scratch state the moment a new checkout begins.',
      outcome: 'fixed',
      feedback: 'The second user gets a clean slate. Checkout lives.' },
    { key: '2', label: 'Give each request its own copy of the cart instead of sharing one.',
      outcome: 'contained',
      feedback: 'Each checkout owns its state, and a regression test locks it in.' },
    { key: '3', label: 'Wrap the charge step in a try/catch so errors vanish.',
      outcome: 'skipped',
      feedback: 'Quieter, not fixed — the second user still pays with someone else\'s cart.' }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }
  function text(el, s) { if (el) el.textContent = s == null ? '' : String(s); }

  function close(onResolve, outcome) {
    if (keyHandler) { document.removeEventListener('keydown', keyHandler, true); keyHandler = null; }
    if (root) { root.replaceChildren(); root.hidden = true; root = null; }
    window.DZ.overlay = false;
    if (onResolve && outcome) onResolve(outcome);
  }

  function renderShell(onResolve) {
    root = document.getElementById('minigame-root');
    root.replaceChildren();
    root.hidden = false;
    window.DZ.overlay = true;
    var card = document.createElement('div');
    card.className = 'mg-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'mg-title');
    card.innerHTML =
      '<h2 id="mg-title">debugger.js — checkout bug</h2>' +
      '<p class="mg-caption">Checkout works for the first user and crashes for the second. ' +
      'Read the snippet like a recipe and pick the line where the shared scratchpad goes stale.</p>' +
      '<pre class="mg-code" id="mg-code"></pre>' +
      '<p class="mg-feedback" id="mg-feedback" role="status"></p>' +
      '<div class="mg-actions" id="mg-actions"></div>' +
      '<button type="button" class="mg-skip" id="mg-skip">Skip debugging</button>';
    root.appendChild(card);
    var code = card.querySelector('#mg-code');
    LINES.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mg-line';
      b.dataset.n = String(l.n);
      b.setAttribute('aria-label', 'Line ' + l.n + ': ' + l.code);
      b.innerHTML = '<span class="mg-num">' + l.n + '</span><code>' + esc(l.code) + '</code>';
      b.addEventListener('click', function () { pickLine(l.n, onResolve); });
      code.appendChild(b);
    });
    card.querySelector('#mg-skip').addEventListener('click', function () {
      text(card.querySelector('#mg-feedback'), 'You close the editor. The bug stays exactly where it was.');
      close(onResolve, 'skipped');
    });
    root.addEventListener('click', function (e) {
      if (e.target === root) close(onResolve, null);
    });
    keyHandler = function (e) {
      if (e.key === 'Escape') { close(onResolve, null); return; }
      var k = e.key;
      if (state.phase === 'lines' && k >= '1' && k <= '5') {
        pickLine(Number(k), onResolve);
      } else if (state.phase === 'fixes' && k >= '1' && k <= '3') {
        var f = FIXES[Number(k) - 1];
        if (f) chooseFix(f, onResolve);
      }
    };
    document.addEventListener('keydown', keyHandler, true);
    var first = root.querySelector('.mg-line');
    if (first) first.focus();
  }

  function pickLine(n, onResolve) {
    if (state.phase !== 'lines') return;
    var fb = root.querySelector('#mg-feedback');
    if (n === FAULTY) {
      state.phase = 'fixes';
      text(fb, 'Found it. This line hands every user the same scratchpad — and nothing ever clears it. Now choose the fix.');
      var actions = root.querySelector('#mg-actions');
      actions.replaceChildren();
      FIXES.forEach(function (f) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'mg-fix';
        b.textContent = f.key + '. ' + f.label;
        b.addEventListener('click', function () { chooseFix(f, onResolve); });
        actions.appendChild(b);
      });
      root.querySelectorAll('.mg-line').forEach(function (b) { b.disabled = true; });
      var fbBtn = actions.querySelector('.mg-fix');
      if (fbBtn) fbBtn.focus();
      return;
    }
    state.wrongPicks += 1;
    if (state.wrongPicks >= 2) {
      text(fb, 'Second dead end. The editor window closes with the bug still inside it.');
      close(onResolve, 'failed');
      return;
    }
    text(fb, 'That line runs fine for the first user — the bug only bites the second. Ten minutes gone.');
  }

  function chooseFix(f, onResolve) {
    if (state.phase !== 'fixes') return;
    var outcome = f.outcome;
    if (outcome === 'fixed' && state.wrongPicks > 0) outcome = 'wrongThenFixed';
    text(root.querySelector('#mg-feedback'), f.feedback);
    close(onResolve, outcome);
  }

  window.Minigame = {
    open: function (run, onResolve) {
      if (!run || window.DZ.overlay) return;
      state = { phase: 'lines', wrongPicks: 0 };
      renderShell(onResolve);
    }
  };
})();
