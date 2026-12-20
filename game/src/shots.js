// MAILWING screenshot scenes (?shot=cover|start|landing|upgrade&seed=N).
// Each frame is reached by flying the real rules forward with the autopilot
// in logic.js, so every screenshot is a genuine game state and the same seed
// always gives the same frame. The cover is the densest decision moment:
// mid-Leg-2 over the coastal cliffs, banked toward the next village ring
// with a bird flock crossing, a supply balloon in reach and the full
// instrument panel lit.

import {
  createRun, startLeg, step, autopilotInput, applyUpgrade, nextRing,
} from './logic.js';
import { drawScene } from './render.js';

const DT = 1 / 30;

function flyUntil(run, predicate, maxSeconds = 500) {
  let t = 0;
  while (run.screen === 'play' && !predicate(run) && t < maxSeconds) {
    step(run, autopilotInput(run), DT);
    t += DT;
  }
  return run;
}

function freshRun(seed) {
  const run = createRun(seed);
  startLeg(run, 0);
  return run;
}

export function stageShot(name, seed) {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let run;
  if (name === 'start') {
    run = createRun(seed);
    run.screen = 'start';
    document.getElementById('screen-start').classList.add('visible');
    drawScene(ctx, run, { parked: true });
    return run;
  }
  if (name === 'cover') {
    // Fly Leg 1 clean, refit with the tuned prop, then stop mid-Leg-2 as the
    // autopilot banks onto a ring with traffic in the frame.
    run = freshRun(seed);
    flyUntil(run, () => run.screen !== 'play');
    if (run.screen === 'upgrade') applyUpgrade(run, 'prop');
    flyUntil(run, (r) => {
      const ring = nextRing(r);
      return r.leg === 1 && r.delivered >= 12 && ring
        && ring.dist - r.plane.dist < 320 && ring.dist - r.plane.dist > 190;
    });
    run.banner = { text: 'Delivered to Gullhaven  ×2.25', at: run.time - 0.6 };
    drawScene(ctx, run);
    return run;
  }
  if (name === 'landing') {
    run = freshRun(seed);
    flyUntil(run, (r) => !nextRing(r)
      && r.course.stripDist - r.plane.dist < 300
      && r.course.stripDist - r.plane.dist > 170);
    run.banner = { text: 'All mail away — line up on Mailwing Field', at: run.time - 0.6 };
    drawScene(ctx, run);
    return run;
  }
  if (name === 'upgrade') {
    run = freshRun(seed);
    flyUntil(run, () => run.screen !== 'play');
    const landing = run.landings[run.landings.length - 1] || { grade: 'firm', points: 500 };
    document.getElementById('upgrade-sub').textContent =
      'Dawn Valley flown — ' + landing.grade + ' landing (+' + landing.points
      + '). Score ' + run.score.toLocaleString('en-US') + ', ' + run.delivered
      + ' villages served. The crew refuels and patches her; pick one refit '
      + 'before Leg 2 · Coastal Cliffs.';
    document.getElementById('screen-upgrade').classList.add('visible');
    const offers = document.getElementById('offers');
    const cards = [
      ['Long-range tank', '+35 max fuel, filled on the spot. The storm pass is thirsty work.'],
      ['Reinforced airframe', '+30 max hull and the crew patches 45 hull before you roll again.'],
      ['Tuned propeller', 'Cruise 12% faster and sip 18% less fuel at every throttle setting.'],
    ];
    for (const [title, text] of cards) {
      const btn = document.createElement('button');
      btn.className = 'offer';
      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = text;
      btn.append(h, p);
      offers.appendChild(btn);
    }
    drawScene(ctx, run, { noHud: true });
    return run;
  }
  run = freshRun(seed);
  flyUntil(run, (r) => r.time > 20);
  drawScene(ctx, run);
  return run;
}
