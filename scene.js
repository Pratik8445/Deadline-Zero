/* DEADLINE ZERO - scene presenter. Appearance-only; reads a run snapshot.
   All scene state is applied to the shared artwork source group
   (#dz-scene-art) so every <use> clone reflects it. */
(function () {
  'use strict';
  var E = window.Engine;

  function moodOf(energy, morale, fatigue) {
    if (fatigue >= 2 || energy <= 20) return 'tired';
    if (morale < 40) return 'strained';
    if (morale >= 75 && energy >= 60) return 'pleased';
    return 'focused';
  }

  function sync(run) {
    var art = document.getElementById('dz-scene-art');
    if (!art) return;
    var elapsedFrac = Math.min(1, Math.max(0, (E.TIME_TOTAL - run.timeLeft) / E.TIME_TOTAL));
    var relColor = run.rel >= 70 ? '#3E8E8B' : (run.rel >= 45 ? '#E8A13C' : '#D96A5B');
    art.setAttribute('data-mood-you', moodOf(run.energy, run.morale, run.fatigue.you));
    art.setAttribute('data-mood-ira', moodOf(run.energy, run.morale, run.fatigue.ira));
    art.setAttribute('data-mood-neil', moodOf(run.energy, run.morale, run.fatigue.neil));
    art.classList.toggle('is-late', elapsedFrac > .8);
    art.classList.toggle('is-low-energy', run.energy < 30);
    art.classList.toggle('is-low-rel', run.rel < 40);
    var night = art.querySelector('.art-night');
    if (night) night.style.opacity = String(.15 + elapsedFrac * .6);
    var sunEl = art.querySelector('.art-sun');
    if (sunEl) { sunEl.style.transform = 'translateY(' + Math.round(elapsedFrac * 160) + 'px)'; sunEl.style.opacity = String(Math.max(0, .9 - elapsedFrac * .9)); }
    var moonEl = art.querySelector('.art-moon');
    if (moonEl) { moonEl.style.opacity = String(Math.min(.95, elapsedFrac * 1.4)); moonEl.style.transform = 'translateY(' + Math.round(-60 + elapsedFrac * 70) + 'px)'; }
    var stars = art.querySelector('.art-stars');
    if (stars) stars.style.opacity = String(Math.min(1, elapsedFrac * 1.2));
    art.querySelectorAll('.scene-badge[data-badge="rel"]').forEach(function (b) {
      b.classList.toggle('is-on', run.rel < 40);
    });
    art.querySelectorAll('.scene-badge[data-badge="energy"]').forEach(function (b) {
      b.classList.toggle('is-on', run.energy <= 25);
    });
    art.querySelectorAll('.lt-screen').forEach(function (r) { r.style.fill = relColor; });
    var neil = art.querySelector('.char-neil');
    if (neil) neil.classList.toggle('is-tired', run.fatigue.neil >= 2);
    document.querySelectorAll('.crew-member').forEach(function (li) {
      li.classList.toggle('is-tired', run.fatigue[li.dataset.member] >= 2);
    });
  }

  function bubble(who, text) {
    var layer = document.getElementById('bubble-layer');
    if (!layer || !text) return;
    while (layer.children.length >= 2) layer.removeChild(layer.firstChild);
    var el = document.createElement('div');
    el.className = 'bubble';
    el.setAttribute('data-who', who);
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3500);
  }

  function clearBubbles() {
    var layer = document.getElementById('bubble-layer');
    if (layer) layer.replaceChildren();
  }

  function reset() {
    var art = document.getElementById('dz-scene-art');
    if (!art) return;
    ['you', 'ira', 'neil'].forEach(function (w) { art.setAttribute('data-mood-' + w, 'focused'); });
    art.classList.remove('is-late', 'is-low-energy', 'is-low-rel');
    var night = art.querySelector('.art-night'); if (night) night.style.opacity = '0';
    var sunEl = art.querySelector('.art-sun');
    if (sunEl) { sunEl.style.transform = 'translateY(' + Math.round(elapsedFrac * 160) + 'px)'; sunEl.style.opacity = String(Math.max(0, .9 - elapsedFrac * .9)); }
    var moonEl = art.querySelector('.art-moon');
    if (moonEl) { moonEl.style.opacity = String(Math.min(.95, elapsedFrac * 1.4)); moonEl.style.transform = 'translateY(' + Math.round(-60 + elapsedFrac * 70) + 'px)'; }
    var stars = art.querySelector('.art-stars'); if (stars) stars.style.opacity = '0';
    art.querySelectorAll('.scene-badge').forEach(function (b) { b.classList.remove('is-on'); });
  }

  window.Scene = { sync: sync, bubble: bubble, clearBubbles: clearBubbles, reset: reset };
})();
