// MAILWING browser shell: keyboard, mouse and touch input, screen flow,
// synthesized engine and event audio, and the fixed-step main loop. All
// rules live in logic.js; this file only feeds it inputs and shows screens.

import {
  LEGS, UPGRADES, createRun, startLeg, step, applyUpgrade,
} from './logic.js';
import { drawScene } from './render.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['start', 'howto', 'upgrade', 'over', 'win'];

export function boot(seed) {
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const run = createRun(seed);
  run.best = Number(localStorage.getItem('mailwing-best') || 0);
  const held = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  let soundOn = true;
  let audio = null;
  let engineOsc = null;
  let engineGain = null;
  let lastEventCount = 0;

  function show(screen) {
    run.screen = screen;
    for (const name of SCREENS) {
      $('screen-' + name).classList.toggle('visible', name === screen);
    }
    const flying = screen === 'play';
    $('btn-pause').classList.toggle('visible', flying);
    $('btn-sound').classList.toggle('visible', flying);
    $('touch-controls').classList.toggle('visible', flying);
    if (screen === 'start') {
      $('best-score').textContent = run.best > 0
        ? 'Best dawn run so far: ' + run.best.toLocaleString('en-US')
        : '';
    }
    if (screen === 'upgrade') fillUpgrade();
    if (screen === 'over') {
      $('over-text').textContent = run.overReason + ' Score '
        + run.score.toLocaleString('en-US') + ' · ' + run.delivered
        + ' villages served · best streak ×' + (1 + Math.min(run.bestStreak, 8) * 0.25).toFixed(2) + '.';
      saveBest();
    }
    if (screen === 'win') {
      const total = LEGS.reduce((n, l) => n + l.rings, 0);
      $('win-text').textContent = 'Grade ' + run.winGrade + '. Score '
        + run.score.toLocaleString('en-US') + ' · ' + run.delivered + ' of ' + total
        + ' villages served · landings: '
        + run.landings.map((l) => l.grade).join(', ')
        + ' · hull ' + Math.round(run.hull) + ' · fuel ' + Math.round(run.fuel) + ' to spare.';
      saveBest();
    }
  }

  function saveBest() {
    if (run.score > run.best) {
      run.best = run.score;
      localStorage.setItem('mailwing-best', String(run.best));
    }
  }

  function fillUpgrade() {
    const landing = run.landings[run.landings.length - 1];
    $('upgrade-title').textContent = 'Down safe at Mailwing Field';
    $('upgrade-sub').textContent = LEGS[run.leg].short + ' flown — '
      + landing.grade + ' landing (+' + landing.points + '). Score '
      + run.score.toLocaleString('en-US') + ', ' + run.delivered
      + ' villages served. The crew refuels and patches her; pick one refit before '
      + LEGS[run.leg + 1].name + '.';
    const offers = $('offers');
    offers.innerHTML = '';
    for (const upgrade of UPGRADES) {
      const btn = document.createElement('button');
      btn.className = 'offer';
      btn.dataset.upgrade = upgrade.id;
      const h = document.createElement('h3');
      h.textContent = upgrade.name;
      const p = document.createElement('p');
      p.textContent = upgrade.text;
      btn.append(h, p);
      btn.addEventListener('click', () => {
        if (applyUpgrade(run, upgrade.id)) show('play');
      });
      offers.appendChild(btn);
    }
  }

  function newRun() {
    const fresh = createRun(seed);
    fresh.best = run.best;
    Object.assign(run, fresh);
    lastEventCount = 0;
    startLeg(run, 0);
    show('play');
    ensureAudio();
  }

  $('btn-start').addEventListener('click', newRun);
  $('btn-again').addEventListener('click', newRun);
  $('btn-again2').addEventListener('click', newRun);
  $('btn-howto').addEventListener('click', () => show('howto'));
  $('btn-back').addEventListener('click', () => show('start'));
  $('btn-pause').addEventListener('click', togglePause);
  $('btn-sound').addEventListener('click', () => {
    soundOn = !soundOn;
    $('btn-sound').textContent = soundOn ? '♪' : '✕';
    if (engineGain) engineGain.gain.value = soundOn ? 0.05 : 0;
  });

  function togglePause() {
    if (run.screen !== 'play') return;
    run.paused = !run.paused;
    $('paused').classList.toggle('visible', run.paused);
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  canvas.addEventListener('pointerdown', (event) => {
    mouse.down = true;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    ensureAudio();
  });
  window.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  for (const btn of document.querySelectorAll('[data-hold]')) {
    const code = 'Touch:' + btn.dataset.hold;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); held.add(code); });
    btn.addEventListener('pointerup', () => held.delete(code));
    btn.addEventListener('pointerleave', () => held.delete(code));
    btn.addEventListener('pointercancel', () => held.delete(code));
  }

  function readInput() {
    let pitch = 0;
    let bank = 0;
    let throttleDelta = 0;
    if (held.has('ArrowUp') || held.has('Touch:pitchU')) pitch += 1;
    if (held.has('ArrowDown') || held.has('Touch:pitchD')) pitch -= 1;
    if (held.has('ArrowLeft') || held.has('KeyA') || held.has('Touch:bankL')) bank -= 1;
    if (held.has('ArrowRight') || held.has('KeyD') || held.has('Touch:bankR')) bank += 1;
    if (held.has('KeyW') || held.has('Touch:thrU')) throttleDelta += 1;
    if (held.has('KeyS') || held.has('Touch:thrD')) throttleDelta -= 1;
    if (mouse.down && run.screen === 'play') {
      const rect = canvas.getBoundingClientRect();
      bank += ((mouse.x - rect.left) / rect.width - 0.5) * 2.6;
      pitch += (0.46 - (mouse.y - rect.top) / rect.height) * 2.6;
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return {
      pitch: clamp(pitch), bank: clamp(bank), throttleDelta,
      brake: held.has('KeyB') || held.has('Space'),
    };
  }

  function ensureAudio() {
    if (audio || typeof AudioContext === 'undefined') return;
    try {
      audio = new AudioContext();
      engineOsc = audio.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = audio.createGain();
      engineGain.gain.value = soundOn ? 0.045 : 0;
      engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
      engineOsc.start();
    } catch {
      audio = null;
    }
  }

  function blip(freq, dur = 0.14, type = 'sine', gain = 0.12) {
    if (!audio || !soundOn) return;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(g).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  }

  function playNewEvents() {
    while (lastEventCount < run.events.length) {
      const event = run.events[lastEventCount++];
      if (event.kind === 'ring') { blip(880); setTimeout(() => blip(1318), 90); }
      else if (event.kind === 'miss') blip(220, 0.22, 'triangle');
      else if (event.kind === 'hit') blip(90, 0.3, 'square', 0.16);
      else if (event.kind === 'fuel') blip(660, 0.18, 'triangle');
      else if (event.kind === 'land') { blip(523); setTimeout(() => blip(784), 120); }
      else if (event.kind === 'warn') blip(330, 0.3, 'square', 0.1);
    }
  }

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (run.screen === 'play' && !run.paused) {
      accumulator += elapsed;
      const dt = 1 / 60;
      while (accumulator >= dt) {
        step(run, readInput(), dt);
        accumulator -= dt;
        if (run.screen !== 'play') break;
      }
      playNewEvents();
      if (engineOsc && audio) {
        engineOsc.frequency.value = run.fuel > 0
          ? 52 + run.plane.throttle * 68 + run.plane.speed * 0.22
          : 30;
      }
      if (run.screen !== 'play') show(run.screen);
    }
    drawScene(ctx, run, {
      parked: run.screen === 'start' || run.screen === 'howto',
      noHud: run.screen !== 'play',
    });
  }

  show('start');
  requestAnimationFrame(frame);
  return { run, show, newRun, readInput };
}
