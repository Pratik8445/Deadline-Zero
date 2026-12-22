/* DEADLINE ZERO - interface glue: rendering, input, audio, persistence. */
(function () {
  'use strict';
  var E = window.Engine, SC = window.SCENARIOS;
  var Scene = window.Scene, Minigame = window.Minigame, Finale = window.Finale;
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.DZ = { overlay: false };
  var state = { run: null, screen: 'title', locked: false, gen: 0, paused: false, announced: {} };
  var sound = { ctx: null, enabled: localStorage.getItem('dz.sound') === 'on' };

  /* ---------------- audio (tiny Web Audio synth, no files) ---------------- */
  function audio() {
    if (!sound.enabled) return null;
    if (!sound.ctx) { try { sound.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return sound.ctx;
  }
  function tone(freq, dur, type, when, gainV) {
    var ctx = audio(); if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(gainV || .06, ctx.currentTime + (when || 0));
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + (when || 0) + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(ctx.currentTime + (when || 0)); o.stop(ctx.currentTime + (when || 0) + dur + .02);
  }
  var sfx = {
    click: function () { tone(520, .07, 'triangle', 0, .05); },
    good: function () { tone(440, .12, 'sine', 0); tone(660, .18, 'sine', .11); },
    bad: function () { tone(200, .3, 'sawtooth', 0, .05); tone(140, .4, 'sawtooth', .1, .04); },
    tick: function () { tone(880, .04, 'square', 0, .025); },
    sting: function () { tone(392, .2, 'sine', 0); tone(523, .2, 'sine', .18); tone(659, .4, 'sine', .36); }
  };

  /* ---------------- screens ---------------- */
  function show(name) {
    state.screen = name;
    ['title', 'game', 'finale', 'end'].forEach(function (n) {
      var el = $('screen-' + n);
      if (el) el.classList.toggle('is-active', n === name);
    });
    Scene.clearBubbles();
    if (name === 'title') Scene.reset();
    window.scrollTo({ top: 0 });
  }

  /* ---------------- safe text helpers ---------------- */
  function text(el, str) { if (el) el.textContent = str == null ? '' : String(str); }
  function fill(el, html) { if (!el) return; el.replaceChildren(); el.insertAdjacentHTML('beforeend', html); }

  /* ---------------- typewriter (skippable, motion-aware) ---------------- */
  var typeState = { token: 0, timer: 0 };
  function typewrite(el, message) {
    el.replaceChildren();
    var token = ++state.gen;
    var cursor = document.createElement('span');
    cursor.className = 'type-cursor';
    if (reduceMotion) { text(el, message); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var i = 0;
      function putChunk() {
        if (token !== state.gen) { resolve(); return; }
        var chunk = message.slice(i, i + 2); i += 2;
        el.insertBefore(document.createTextNode(chunk), cursor);
        if (!cursor.parentNode) el.appendChild(cursor);
        if (i < message.length) { typeState.timer = setTimeout(putChunk, 14); }
        else { cursor.remove(); resolve(); }
      }
      el.appendChild(cursor);
      putChunk();
    });
  }
  function skipTyping() {
    var p = $('event-prompt');
    if (!p || !p.querySelector('.type-cursor')) return;
    state.gen++; clearTimeout(typeState.timer);
    var ev = E.currentEvent(state.run);
    text(p, ev ? ev.prompt : '');
    var c = p.querySelector('.type-cursor'); if (c) c.remove();
  }

  /* ---------------- announcements (threshold crossings only) ---------------- */
  function announce(kind, msg) {
    if (state.announced[kind]) return;
    state.announced[kind] = true;
    text($('sr-status'), msg);
  }

  /* ---------------- rendering ---------------- */
  function renderHUD(run) {
    text($('hud-teamname'), run.teamName);
    var pct = Math.max(0, Math.min(1, run.timeLeft / E.TIME_TOTAL));
    var ring = $('clock-fill');
    if (ring) {
      ring.style.strokeDashoffset = String(188.5 * (1 - pct));
      ring.classList.toggle('is-low', run.timeLeft <= 60);
    }
    var label = E.labelForTime(run.timeLeft);
    text($('clock-time'), label);
    var left = $('clock-left');
    text(left, E.minutesLeftLabel(run.timeLeft) + ' left');
    if (left) left.classList.toggle('is-low', run.timeLeft <= 60);

    [['build', run.build], ['rel', run.rel], ['energy', run.energy], ['morale', run.morale]].forEach(function (pair) {
      var k = pair[0], v = pair[1];
      text($('res-' + k + '-v'), String(v));
      var bar = $('res-' + k + '-bar');
      if (!bar) return;
      bar.style.width = v + '%';
      bar.classList.toggle('is-danger', (k === 'rel' || k === 'energy' || k === 'morale') && v < 35);
      var res = bar.closest('.res');
      if (res) res.classList.toggle('is-danger', (k === 'rel' || k === 'energy' || k === 'morale') && v < 35);
    });
    var marker = $('target-marker-build');
    if (marker) marker.style.left = run.targetBuild + '%';
    var strip = $('hour-fill');
    if (strip) strip.style.width = (100 * (1 - Math.max(0, Math.min(1, run.timeLeft / E.TIME_TOTAL)))) + '%';
    if (run.rel < 40) announce('rel', 'Warning: reliability is in the danger zone.');
    if (run.energy <= 25) announce('energy', 'Warning: the team is running out of energy.');
    if (run.timeLeft <= 60) announce('time', 'Warning: under one hour left.');
    Scene.sync(run);

    var hh = $('hand-h'), mm = $('hand-m');
    var mins = (Number(label.slice(0, 2)) * 60 + Number(label.slice(3)));
    if (hh && mm) {
      hh.setAttribute('transform', 'rotate(' + ((mins / 60) % 12) * 30 + ')');
      mm.setAttribute('transform', 'rotate(' + (mins % 60) * 6 + ')');
    }
  }

  function costChips(cost) {
    var out = [];
    if (cost.time) out.push(['time', '-' + cost.time + ' min']);
    if (cost.build) out.push([cost.build > 0 ? 'up' : 'down', 'Build ' + (cost.build > 0 ? '+' : '') + cost.build]);
    if (cost.rel) out.push([cost.rel > 0 ? 'up' : 'down', 'Reliability ' + (cost.rel > 0 ? '+' : '') + cost.rel]);
    if (cost.energy) out.push([cost.energy > 0 ? 'up' : 'down', 'Energy ' + (cost.energy > 0 ? '+' : '') + cost.energy]);
    if (cost.morale) out.push([cost.morale > 0 ? 'up' : 'down', 'Morale ' + (cost.morale > 0 ? '+' : '') + cost.morale]);
    return out.map(function (c) {
      return '<span class="delta ' + c[0] + '">' + escapeHtml(c[1]) + '</span>';
    }).join('');
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------------- team reactions (per event + choice) ---------------- */
  var SPEAKER = { bug: 'ira', arch: 'ira', dinner: 'neil', slump: 'neil', creep: 'ira',
    mentor: 'you', advice: 'you', scope: 'you', script: 'you', final: 'you', submit: 'you',
    integration: 'ira', rehearsal: 'you' };
  var REACT = {
    scope: ['Lean it is. One flow, done properly.', 'Two features. Bold, expensive.', 'Realtime everything. The repo will remember this.'],
    arch: ['Contract first. Future us says thanks.', 'Everyone codes now; everyone merges later.', 'Pairing costs an hour and saves three.'],
    dinner: ['Pizza line, then keyboards.', 'Snacks at the desk. Fine. Fine!', 'No food. The stomach has logged a complaint.'],
    bug: ['Root cause. It costs tonight and pays at midnight.', 'Swallowed. Nothing to see here. Nothing at all.', 'A cage of tests around it. Contained.'],
    mentor: ['Expert eyes for fifteen minutes.', 'Heads-down. The deadline outranks the mentor.'],
    advice: ['Cut a feature. Judges remember one thing.', 'Rehearse like the demo is the product.'],
    slump: ['Playlist on, tasks swapped, stand-up done.', 'Push harder. The room goes quiet and grey.', 'Neil walks; you take his ticket.'],
    creep: ['Realtime presence, forty minutes, touches everything.', 'Core protected. The shiny thing dies unnamed.', 'A trade: something old dies for something new.'],
    integration: ['Full stop. Everyone merges, carefully, together.', 'Force-push. Pray to the demo gods.'],
    script: ['Tight script, fallback story, ninety seconds.', 'Wing it. The code will speak. Probably.'],
    rehearsal: ['Full journey, end to end.', 'Landing page smoke test. Hope engaged.'],
    final: ['Polish hour. It will sparkle.', 'Hardening hour. Warnings die tonight.', 'Lock early. The team breathes.'],
    submit: ['Push. Ship. Breathe.']
  };
  function reactionFor(evId, idx) {
    var list = REACT[evId];
    if (list && list[idx]) return list[idx];
    return null;
  }

  function emitDeltas(prev, next) {
    [['build', 'Build'], ['rel', 'Reliability'], ['energy', 'Energy'], ['morale', 'Morale']].forEach(function (p) {
      var d = next[p[0]] - prev[p[0]];
      if (!d) return;
      var host = document.querySelector('.res[data-res="' + p[0] + '"]');
      if (!host) return;
      host.appendChild(chip((d > 0 ? '+' : '') + d + ' ' + p[1], d > 0 ? 'up' : 'down'));
    });
    var dt = next.timeLeft - prev.timeLeft;
    if (dt) {
      var clockHost = document.querySelector('.hud-clock');
      if (clockHost) clockHost.appendChild(chip(dt + ' min', 'time'));
    }
  }
  function chip(label, cls) {
    var el = document.createElement('span');
    el.className = 'float-delta ' + cls;
    el.textContent = label;
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, reduceMotion ? 900 : 1500);
    return el;
  }

  function renderEvent(run) {
    var ev = E.currentEvent(run);
    if (!ev) return;
    var evId = E.currentEventId(run);
    text($('event-stage'), ev.stage);
    text($('event-title'), ev.title);
    text($('event-speaker'), ev.speaker);

    var report = run.entryReport;
    var repEl = $('event-report');
    if (report && report.text) {
      repEl.hidden = false;
      var toneCls = /crash|tombstone|vanish|typo|stomach|fell asleep/.test(report.text) ? 'is-bad' : 'is-good';
      repEl.className = 'event-report ' + toneCls;
      text(repEl, report.text);
      Scene.bubble(SPEAKER[evId] || 'you', report.text.slice(0, 90));
    } else { repEl.hidden = true; }
    var reactEl = $('team-reaction');
    if (reactEl) reactEl.hidden = true;

    run.entryReport = null;

    var box = $('choices');
    box.replaceChildren();
    if (evId === 'bug') {
      var dbg = document.createElement('button');
      dbg.type = 'button'; dbg.className = 'choice choice-debug';
      dbg.dataset.key = 'D';
      fill(dbg, 'Open the code editor - debug it yourself.' +
        '<span class="choice-hint">Mini-game &middot; optional &middot; your fix, your consequences</span>');
      dbg.addEventListener('click', function () {
        if (state.locked || state.paused) return;
        sfx.click();
        Minigame.open(state.run, function (outcome) { resolveMinigame(outcome); });
      });
      box.appendChild(dbg);
    }
    E.choicesFor(run).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'choice';
      b.dataset.key = String(c.index + 1);
      fill(b, escapeHtml(c.label) +
        '<span class="choice-hint">' + escapeHtml(c.hint) + ' &middot; ' + costChips(c.cost) +
        (c.debt ? ' <span class="delta debt">delayed consequence</span>' : '') + '</span>');
      b.addEventListener('click', function () { choose(c.index); });
      box.appendChild(b);
    });
    typewrite($('event-prompt'), ev.prompt);
  }

  function flashResources(prev, next) {
    [['build', 'build'], ['rel', 'rel'], ['energy', 'energy'], ['morale', 'morale']].forEach(function (p) {
      if (prev[p[0]] !== next[p[0]]) {
        var bar = $('res-' + p[1] + '-bar');
        if (!bar) return;
        bar.classList.remove('res-flash'); void bar.offsetWidth; bar.classList.add('res-flash');
      }
    });
  }

  /* ---------------- game flow ---------------- */
  function startRun() {
    var name = $('team-name').value.trim();
    state.run = E.newRun(name);
    state.paused = false;
    state.announced = {};
    sfx.click();
    show('game');
    renderHUD(state.run);
    state.locked = true;
    renderEvent(state.run);
    state.locked = false;
  }

  function afterStepCommon(prev, run, evId, idx) {
    emitDeltas(prev, run);
    flashResources(prev, run);
    renderHUD(run);
    var line = reactionFor(evId, idx);
    var reactEl = $('team-reaction');
    if (line && reactEl) {
      reactEl.hidden = false;
      reactEl.className = 'team-reaction';
      text(reactEl, line);
    }
    Scene.bubble(SPEAKER[evId] || 'you', line || '');
  }

  function advance() {
    if (state.run.finale.started) {
      setTimeout(function () {
        show('finale');
        Finale.start(state.run, finish);
      }, reduceMotion ? 0 : 500);
      return;
    }
    if (state.run.ended) {
      setTimeout(finish, 600);
      return;
    }
    setTimeout(function () {
      renderEvent(state.run);
      state.locked = false;
    }, reduceMotion ? 0 : 420);
  }

  function choose(index) {
    if (state.locked || state.paused || window.DZ.overlay || !state.run || state.run.ended || state.run.finale.started) return;
    state.gen++;
    var prev = { build: state.run.build, rel: state.run.rel, energy: state.run.energy, morale: state.run.morale, timeLeft: state.run.timeLeft };
    var evId = E.currentEventId(state.run);
    state.locked = true;
    E.step(state.run, index);
    sfx.click();
    var bad = state.run.entryReport && /crash|tombstone|vanish|typo|fell asleep/.test(state.run.entryReport.text);
    if (bad) sfx.bad(); else sfx.tick();
    afterStepCommon(prev, state.run, evId, index);
    advance();
  }

  function resolveMinigame(outcome) {
    if (state.locked || state.paused || !outcome) return;
    var prev = { build: state.run.build, rel: state.run.rel, energy: state.run.energy, morale: state.run.morale, timeLeft: state.run.timeLeft };
    state.locked = true;
    E.applyMinigameOutcome(state.run, outcome);
    var good = outcome === 'fixed' || outcome === 'wrongThenFixed' || outcome === 'contained';
    if (good) sfx.good(); else sfx.bad();
    afterStepCommon(prev, state.run, 'bug', 0);
    advance();
  }

  /* ---------------- results report ---------------- */
  function finish() {
    var run = state.run;
    var rep = E.report(run);
    sfx.sting();
    if (rep.grade === 'A' || rep.grade === 'B+') sfx.good();
    text($('end-grade'), 'Grade ' + rep.grade + ' - ' + E.labelForTime(run.timeLeft) + ' submission');
    var stamp = $('end-stamp');
    if (stamp) {
      stamp.className = 'end-stamp grade-' + rep.grade.replace('+', 'p').replace('-', 'm');
      text($('end-stamp-grade'), rep.grade);
    }
    text($('end-title'), rep.title);
    text($('end-verdict'), rep.verdict);

    fill($('final-stats'),
      '<li><span>Build vs target</span><span>' + run.build + ' / ' + run.targetBuild + '</span></li>' +
      '<li><span>Reliability</span><span>' + run.rel + '</span></li>' +
      '<li><span>Energy</span><span>' + run.energy + '</span></li>' +
      '<li><span>Morale</span><span>' + run.morale + '</span></li>' +
      '<li><span>' + (run.timeLeft < 0 ? 'Time over deadline' : 'Time to spare') + '</span><span>' +
      Math.abs(run.timeLeft) + ' min</span></li>');

    text($('final-time'), 'Time remaining at push: ' + E.minutesLeftLabel(run.timeLeft) +
      (run.timeLeft < 0 ? ' (submission was late - the form had closed)' : ''));

    var crew = ['you', 'ira', 'neil'].map(function (m) {
      return m + ' fatigue ' + run.fatigue[m] + (run.fatigue[m] >= 2 ? ' (running on fumes)' : '');
    }).join(' - ');
    text($('final-team'), crew);

    fill($('timeline'), rep.timeline.map(function (t) {
      return '<li class="tl-node"><span class="tl-clock">' + escapeHtml(t.clock) + '</span>' +
        '<span class="tl-note"><b>' + escapeHtml(t.stage) + '.</b> ' + escapeHtml(t.note) + '</span></li>';
    }).join(''));

    fill($('top-decisions'), rep.topDecisions.map(function (d) {
      return '<li><b>' + escapeHtml(d.clock) + '</b> - ' + escapeHtml(d.note) +
        ' <span class="tl-min">(' + d.minutes + ' min)</span></li>';
    }).join(''));

    fill($('why-explain'), rep.causes.map(function (c) {
      return '<li>' + escapeHtml(c.text) + '</li>';
    }).join(''));

    fill($('teaches'), rep.lessons.map(function (l) {
      return '<li>' + escapeHtml(l) + '</li>';
    }).join(''));

    var achs = run.achievements || [];
    fill($('achievements'), achs.length
      ? achs.map(function (a) { return '<li>' + escapeHtml(a) + '</li>'; }).join('')
      : '<li>None this run - the night keeps its own ledger.</li>');

    var best = localStorage.getItem('dz.best');
    if (!best || endGradeValue(rep.grade) < endGradeValue(best)) localStorage.setItem('dz.best', rep.grade);
    show('end');
  }
  function endGradeValue(g) {
    var order = ['A', 'B+', 'B-', 'C', 'C-', 'D', 'F'];
    var i = order.indexOf(g);
    return i < 0 ? order.length : i;
  }

  /* ---------------- pause / modals ---------------- */
  function openModal(id) {
    $(id).hidden = false;
    var primary = $(id).querySelector('.btn-primary');
    if (primary) primary.focus();
  }
  function closeModal(id) { $(id).hidden = true; }
  function setPaused(p) {
    state.paused = p;
    $('btn-pause').textContent = p ? 'Resume' : 'Pause';
    $('screen-game').classList.toggle('is-paused', p);
    if (p) openModal('modal-pause'); else closeModal('modal-pause');
  }

  /* ---------------- wiring ---------------- */
  $('btn-start').addEventListener('click', startRun);
  $('team-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') startRun(); });

  $('btn-howto').addEventListener('click', function () { sfx.click(); openModal('modal-howto'); });
  $('btn-close-howto').addEventListener('click', function () { closeModal('modal-howto'); });

  $('btn-sound').addEventListener('click', function () {
    sound.enabled = !sound.enabled;
    localStorage.setItem('dz.sound', sound.enabled ? 'on' : 'off');
    var b = $('btn-sound');
    b.textContent = 'Sound: ' + (sound.enabled ? 'On' : 'Off');
    b.setAttribute('aria-pressed', String(sound.enabled));
    if (sound.enabled) sfx.good();
  });
  (function initSoundButton() {
    var b = $('btn-sound');
    b.textContent = 'Sound: ' + (sound.enabled ? 'On' : 'Off');
    b.setAttribute('aria-pressed', String(sound.enabled));
  })();

  $('btn-pause').addEventListener('click', function () { setPaused(!state.paused); });
  $('btn-resume').addEventListener('click', function () { setPaused(false); });
  $('btn-restart').addEventListener('click', function () { closeModal('modal-pause'); openModal('modal-confirm'); });
  $('btn-quit').addEventListener('click', function () { setPaused(false); refreshBest(); show('title'); });

  $('btn-replay').addEventListener('click', startRun);
  $('btn-title').addEventListener('click', function () { refreshBest(); show('title'); });

  $('btn-confirm-yes').addEventListener('click', function () {
    closeModal('modal-confirm'); closeModal('modal-pause'); state.paused = false; startRun();
  });
  $('btn-confirm-no').addEventListener('click', function () { closeModal('modal-confirm'); });

  function restartFromKey() {
    if (state.screen !== 'game') return;
    if (state.paused) { closeModal('modal-confirm'); setPaused(false); return; }
    openModal('modal-confirm');
  }

  function refreshBest() {
    var best = localStorage.getItem('dz.best');
    var el = $('best-run');
    if (best) { el.hidden = false; text(el, 'Best run so far: grade ' + best); }
  }

  $('event-prompt').addEventListener('click', skipTyping);

  document.addEventListener('keydown', function (e) {
    if (window.DZ.overlay) return;                 // mini-game owns the keyboard
    if (e.key === 'Escape') {
      ['modal-howto', 'modal-confirm'].forEach(closeModal);
      if (state.paused) setPaused(false);
      return;
    }
    var k0 = e.key.toLowerCase();
    if (k0 === 'm') { $('btn-sound').click(); return; }
    if (state.screen === 'title') {
      if (e.key === 'Enter' && $('modal-howto').hidden &&
          document.activeElement !== $('team-name')) startRun();
      return;
    }
    if (state.screen === 'finale') return;        // finale binds its own Enter
    if (state.screen === 'end') {
      if (e.key === 'Enter') startRun();
      return;
    }
    var k = e.key.toLowerCase();
    if (k === 'p') { setPaused(!state.paused); return; }
    if (k === 'r') { restartFromKey(); return; }
    if (k === 'd') {
      if (E.currentEventId(state.run) === 'bug') {
        var btn = document.querySelector('#choices .choice-debug');
        if (btn) btn.click();
      }
      return;
    }
    if (k >= '1' && k <= '4' && state.paused === false && $('modal-confirm').hidden && $('modal-howto').hidden && !state.locked) {
      var btns = document.querySelectorAll('#choices .choice:not(.choice-debug)');
      var btn = btns[Number(k) - 1];
      if (btn) btn.click();
    }
  });

  refreshBest();
})();
