/* DEADLINE ZERO — interface glue: rendering, input, audio, persistence. */
(function () {
  'use strict';
  var E = window.Engine, SC = window.SCENARIOS;
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = { run: null, screen: 'title', locked: false, gen: 0, paused: false };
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
    ['title', 'game', 'end'].forEach(function (n) {
      $('screen-' + n).classList.toggle('is-active', n === name);
    });
    window.scrollTo({ top: 0 });
  }

  /* ---------------- safe text helpers ---------------- */
  function text(el, str) { el.textContent = str == null ? '' : String(str); }
  function fill(el, html) { el.replaceChildren(); el.insertAdjacentHTML('beforeend', html); }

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
    if (p.querySelector('.type-cursor')) {
      state.gen++; clearTimeout(typeState.timer);
      var ev = E.currentEvent(state.run);
      text(p, ev ? ev.prompt : '');
      p.querySelector('.type-cursor') && p.querySelector('.type-cursor').remove();
    }
  }

  /* ---------------- rendering ---------------- */
  function renderHUD(run) {
    text($('hud-teamname'), run.teamName);
    var pct = Math.max(0, Math.min(1, run.timeLeft / E.TIME_TOTAL));
    var ring = $('clock-fill');
    ring.style.strokeDashoffset = String(188.5 * (1 - pct));
    ring.classList.toggle('is-low', run.timeLeft <= 60);
    var label = E.labelForTime(run.timeLeft);
    text($('clock-time'), label);
    var left = $('clock-left');
    text(left, E.minutesLeftLabel(run.timeLeft) + ' left');
    left.classList.toggle('is-low', run.timeLeft <= 60);

    [['build', run.build], ['rel', run.rel], ['energy', run.energy], ['morale', run.morale]].forEach(function (pair) {
      var k = pair[0], v = pair[1];
      text($('res-' + k + '-v'), String(v));
      var bar = $('res-' + k + '-bar');
      bar.style.width = v + '%';
      bar.classList.toggle('is-danger', (k === 'rel' || k === 'energy' || k === 'morale') && v < 35);
    });
    $('target-marker-build').style.left = run.targetBuild + '%';

    document.querySelectorAll('.crew-member').forEach(function (li) {
      li.classList.toggle('is-tired', run.fatigue[li.dataset.member] >= 2);
    });

    /* scene life */
    var scenes = document.querySelectorAll('.scene');
    var elapsedFrac = Math.min(1, Math.max(0, (E.TIME_TOTAL - run.timeLeft) / E.TIME_TOTAL));
    scenes.forEach(function (s) {
      var art = s.querySelector('.art-night');
      if (art) art.style.opacity = String(.15 + elapsedFrac * .6);
      s.classList.toggle('is-late', elapsedFrac > .8);
      s.classList.toggle('is-low-energy', run.energy < 30);
      s.classList.toggle('is-low-rel', run.rel < 40);
      var neil = s.querySelector('.char-neil');
      if (neil) neil.classList.toggle('is-tired', run.fatigue.neil >= 2);
    });
    var relColor = run.rel >= 70 ? '#3E8E8B' : (run.rel >= 45 ? '#E8A13C' : '#D96A5B');
    document.querySelectorAll('.lt-screen').forEach(function (r) { r.style.fill = relColor; });

    var hh = $('hand-h'), mm = $('hand-m');
    var mins = (Number(label.slice(0, 2)) * 60 + Number(label.slice(3)));
    if (hh && mm) {
      hh.setAttribute('transform', 'rotate(' + ((mins / 60) % 12) * 30 + ')');
      mm.setAttribute('transform', 'rotate(' + (mins % 60) * 6 + ')');
    }
  }

  function costChips(cost) {
    var out = [];
    if (cost.time) out.push(['time', '−' + cost.time + ' min']);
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

  function renderEvent(run) {
    var ev = E.currentEvent(run);
    if (!ev) return;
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
    } else { repEl.hidden = true; }

    run.entryReport = null;

    var box = $('choices');
    box.replaceChildren();
    E.choicesFor(run).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'choice';
      b.dataset.key = String(c.index + 1);
      fill(b, escapeHtml(c.label) +
        '<span class="choice-hint">' + escapeHtml(c.hint) + ' · ' + costChips(c.cost) + '</span>');
      b.addEventListener('click', function () { choose(c.index); });
      box.appendChild(b);
    });
    typewrite($('event-prompt'), ev.prompt);
  }

  function flashResources(prev, next) {
    [['build', 'build'], ['rel', 'rel'], ['energy', 'energy'], ['morale', 'morale']].forEach(function (p) {
      if (prev[p[0]] !== next[p[0]]) {
        var bar = $('res-' + p[1] + '-bar');
        bar.classList.remove('res-flash'); void bar.offsetWidth; bar.classList.add('res-flash');
      }
    });
  }

  /* ---------------- game flow ---------------- */
  function startRun() {
    var name = $('team-name').value.trim();
    state.run = E.newRun(name);
    state.paused = false;
    sfx.click();
    show('game');
    renderHUD(state.run);
    state.locked = true;
    renderEvent(state.run);
    state.locked = false; /* choices stay clickable while text types out */
  }

  function choose(index) {
    if (state.locked || state.paused || !state.run || state.run.ended) return;
    state.gen++; /* cancel any in-flight typewriter */
    var prev = { build: state.run.build, rel: state.run.rel, energy: state.run.energy, morale: state.run.morale };
    state.locked = true;
    var wasLow = state.run.rel < 40 || state.run.energy < 25;
    E.step(state.run, index);
    sfx.click();
    var bad = state.run.entryReport && /crash|tombstone|vanish|typo|fell asleep/.test(state.run.entryReport.text);
    if (bad) sfx.bad(); else sfx.tick();
    flashResources(prev, state.run);
    renderHUD(state.run);

    if (state.run.ended) { setTimeout(finish, bad ? 900 : 500); return; }

    setTimeout(function () {
      renderEvent(state.run);
      state.locked = false;
    }, reduceMotion ? 0 : 420);
  }

  function finish() {
    var run = state.run;
    var end = E.ENDINGS[run.ending] || E.ENDINGS.justship;
    sfx.sting();
    if (end.grade === 'A' || end.grade === 'B+') sfx.good();
    text($('end-grade'), 'Grade ' + end.grade + ' · ' + E.labelForTime(run.timeLeft) + ' submission');
    text($('end-title'), end.title);
    text($('end-verdict'), end.verdict);

    fill($('final-stats'),
      '<li><span>Build vs target</span><span>' + run.build + ' / ' + run.targetBuild + '</span></li>' +
      '<li><span>Reliability</span><span>' + run.rel + '</span></li>' +
      '<li><span>Energy</span><span>' + run.energy + '</span></li>' +
      '<li><span>Morale</span><span>' + run.morale + '</span></li>' +
      '<li><span>Time to spare</span><span>' + Math.max(0, run.timeLeft) + ' min</span></li>');

    text($('final-time'), 'Time remaining at push: ' + E.minutesLeftLabel(run.timeLeft) +
      (run.timeLeft < 0 ? ' (submission was late — the form had closed)' : ''));

    var crew = ['you', 'ira', 'neil'].map(function (m) {
      return m + ' fatigue ' + run.fatigue[m] + (run.fatigue[m] >= 2 ? ' (running on fumes)' : '');
    }).join(' · ');
    text($('final-team'), crew);

    fill($('ledger'), run.ledger.map(function (l) {
      return '<li><b>' + escapeHtml(l.stage + ' — ' + l.title) + ':</b> ' +
        escapeHtml(l.note) + '</li>';
    }).join(''));

    var achs = run.achievements || [];
    fill($('achievements'), achs.length
      ? achs.map(function (a) { return '<li>' + escapeHtml(a) + '</li>'; }).join('')
      : '<li>None this run — the night keeps its own ledger.</li>');

    var best = localStorage.getItem('dz.best');
    if (!best || end.grade < best) localStorage.setItem('dz.best', end.grade);
    show('end');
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

  /* click on the prompt area completes typing instantly */
  $('event-prompt').addEventListener('click', skipTyping);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      ['modal-howto', 'modal-confirm'].forEach(closeModal);
      if (state.paused) setPaused(false);
      return;
    }
    if (state.screen === 'title') {
      if (e.key === 'Enter' && $('modal-howto').hidden) startRun();
      return;
    }
    if (state.screen === 'end') {
      if (e.key === 'Enter') startRun();
      return;
    }
    var k = e.key.toLowerCase();
    if (k === 'p') { setPaused(!state.paused); return; }
    if (k === 'm') { $('btn-sound').click(); return; }
    if (k === 'r') { restartFromKey(); return; }
    if (k >= '1' && k <= '4' && state.paused === false && $('modal-confirm').hidden && $('modal-howto').hidden) {
      var btns = document.querySelectorAll('#choices .choice');
      var btn = btns[Number(k) - 1];
      if (btn) btn.click();
    }
  });

  refreshBest();
})();
