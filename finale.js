/* DEADLINE ZERO - the final demo simulation. Cosmetic states only; all
   state changes flow through Engine.resolveFinale. */
(function () {
  'use strict';
  var E = window.Engine;

  var PREVIEW = {
    smooth:    { tone: 'is-ok', judges: 'is-nod', pay: 'Payment complete',
                 copy: 'Judge A checks out. Then Judge B checks out. Both carts charge cleanly - the flow just works, twice in a row.' },
    confident: { tone: 'is-ok', judges: 'is-nod', pay: 'Payment complete',
                 copy: 'The script lands beat for beat. Both judges check out without a hiccup, and the room leans in.' },
    crash:     { tone: 'is-crash', judges: 'is-wince', pay: 'Unhandled error',
                 copy: 'Judge B taps Pay. The shared scratchpad hands them Judge A\'s cart and the app folds in front of everyone.' },
    unfinished:{ tone: 'is-unfinished', judges: 'is-wince', pay: 'Feature not ready',
                 copy: 'The realtime feature spins forever. Half of it exists; none of it finishes; the judges wait politely.' },
    hesitant:  { tone: 'is-hesitant', judges: 'is-neutral', pay: 'Payment... eventually',
                 copy: 'Hands shake on the trackpad, the demo narration stumbles, and the Pay button needs three tries.' }
  };

  var DECISION_HINTS = {
    push: 'Ship what you built tonight. Everything you did - good and buried - goes on stage.',
    fallback: 'Swap to the scripted backup story. Costs ten minutes and some pride, but clears the known crash.'
  };

  function text(el, s) { if (el) el.textContent = s == null ? '' : String(s); }

  function renderPreview(el, state) {
    var p = PREVIEW[state] || PREVIEW.smooth;
    el.hidden = false;
    el.className = 'fp-shell ' + p.tone;
    el.innerHTML =
      '<p class="fp-title">CampusCart - live demo (fictional app)</p>' +
      '<div class="fp-users"><span class="fp-user">Judge A</span><span class="fp-user">Judge B</span></div>' +
      '<div class="fp-cart"><span class="fp-item">Campus meal combo x2</span>' +
      '<span class="fp-total">Total 240</span></div>' +
      '<button type="button" class="fp-pay" tabindex="-1">' + p.pay + '</button>';
    var judges = document.getElementById('judges');
    if (judges) judges.className = 'judges ' + p.judges;
    var note = document.getElementById('finale-note');
    text(note, p.copy);
  }

  window.Finale = {
    start: function (run, onDone) {
      var beats = E.finaleBeats(run);
      var stage = document.getElementById('finale-stage');
      var preview = document.getElementById('finale-preview');
      var actions = document.getElementById('finale-actions');
      var note = document.getElementById('finale-note');
      var countdown = document.getElementById('finale-countdown');
      var judges = document.getElementById('judges');
      var idx = 0, onKey = null;

      function cleanup() {
        if (onKey) document.removeEventListener('keydown', onKey);
      }
      function refresh() {
        var block = document.querySelector('.finale-wrap');
        text(countdown, run.timeLeft >= 0
          ? 'Submission form closes in ' + E.minutesLeftLabel(run.timeLeft)
          : 'Submission form has closed - ' + Math.abs(run.timeLeft) + ' min over');
        if (judges) judges.className = 'judges is-neutral';
      }
      function beatIn() {
        var block = document.querySelector('.finale-wrap');
        if (!block) return;
        block.classList.remove('beat-in');
        void block.offsetWidth;
        block.classList.add('beat-in');
      }

      function renderDecisions() {
        actions.replaceChildren();
        var label = { push: 'git push - ship the real demo.', fallback: 'Switch to the prepared fallback demo.' };
        E.finaleDecisions(run).forEach(function (d) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn ' + (d === 'push' ? 'btn-primary' : 'btn-ghost');
          b.innerHTML = label[d] + '<span class="fin-hint">' + DECISION_HINTS[d] + '</span>';
          b.addEventListener('click', function () {
            cleanup();
            E.resolveFinale(run, d);
            onDone();
          });
          actions.appendChild(b);
        });
        var first = actions.querySelector('button');
        if (first) first.focus();
      }

      function renderBeat() {
        var beat = beats[idx];
        preview.hidden = true;
        text(note, '');
        beatIn();
        if (beat.kind === 'preview') {
          text(stage, 'The demo');
          renderPreview(preview, beat.preview);
          actions.replaceChildren();
          var cont = document.createElement('button');
          cont.type = 'button'; cont.className = 'btn btn-primary'; cont.textContent = 'Continue';
          cont.addEventListener('click', function () { idx += 1; renderBeat(); });
          actions.appendChild(cont);
          cont.focus();
          return;
        }
        text(stage, beat.kind === 'opening' ? 'Zero hour' : 'The final decision');
        text(note, beat.text);
        if (idx < beats.length - 1) {
          actions.replaceChildren();
          var c = document.createElement('button');
          c.type = 'button'; c.className = 'btn btn-primary'; c.textContent = 'Continue';
          c.addEventListener('click', function () { idx += 1; renderBeat(); });
          actions.appendChild(c);
          c.focus();
        } else {
          renderDecisions();
        }
      }

      onKey = function (e) {
        if (e.key === 'Enter') {
          var btn = actions.querySelector('button');
          if (btn && document.activeElement === document.body) btn.click();
        }
      };
      document.addEventListener('keydown', onKey);
      refresh();
      renderBeat();
    }
  };
})();
