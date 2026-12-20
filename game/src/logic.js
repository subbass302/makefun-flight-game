// MAILWING — The Dawn Post Run: pure flight and mission rules (no DOM).
// You fly a mail biplane down a dawn valley, through delivery rings over
// villages, along coastal cliffs, and through a storm pass, landing between
// legs to refit. Throttle, pitch and bank are flown by hand; fuel, hull,
// crosswind gusts and bird flocks turn every leg into decisions. The same
// module drives the browser game, the screenshot staging and the Node tests,
// and every course is generated from a seed, so a run is reproducible.

export const LEGS = [
  {
    name: 'Leg 1 · Dawn Valley', short: 'Dawn Valley', rings: 8, ringRadius: 27,
    gust: 0.35, birds: 2, balloons: 2, baseAlt: 0,
    palette: { skyTop: '#2e4a7a', skyMid: '#e8906a', skyLow: '#ffd9a0', sun: '#fff3c4',
      far: '#5a6f9e', mid: '#4a7a5e', near: '#35684a', floor: '#7fae5a', river: '#7fd4e8' },
  },
  {
    name: 'Leg 2 · Coastal Cliffs', short: 'Coastal Cliffs', rings: 10, ringRadius: 24,
    gust: 0.8, birds: 4, balloons: 2, baseAlt: 10,
    palette: { skyTop: '#1d5f8a', skyMid: '#7fc4d8', skyLow: '#ffe9b8', sun: '#fff8d8',
      far: '#4a7a9e', mid: '#3e7a6e', near: '#2c5f52', floor: '#8ab86a', river: '#3fa8d8' },
  },
  {
    name: 'Leg 3 · Storm Pass', short: 'Storm Pass', rings: 12, ringRadius: 21,
    gust: 1.35, birds: 6, balloons: 3, baseAlt: 26,
    palette: { skyTop: '#2a2a4a', skyMid: '#8a5a7a', skyLow: '#f0a868', sun: '#ffd8a8',
      far: '#4a4a72', mid: '#3d5a52', near: '#2a463e', floor: '#6a9a58', river: '#6ab8d8' },
  },
];

export const UPGRADES = [
  { id: 'tank', name: 'Long-range tank', text: '+35 max fuel, filled on the spot. The storm pass is thirsty work.' },
  { id: 'plating', name: 'Reinforced airframe', text: '+30 max hull and the crew patches 45 hull before you roll again.' },
  { id: 'prop', name: 'Tuned propeller', text: 'Cruise 12% faster and sip 18% less fuel at every throttle setting.' },
];

const RING_SPACING = 430;
const STRIP_AFTER_LAST_RING = 900;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Terrain height in metres at lateral offset x and course distance dist.
// A flat valley floor with a meandering river, rising to ridged hills and
// cliffs at the edges; the landing strip flattens its own patch of ground.
export function terrainHeight(leg, x, dist) {
  const cfg = LEGS[leg];
  const edge = Math.pow(clamp(Math.abs(x) / 178, 0, 1.6), 2.4);
  const ridge = Math.sin(dist * 0.004 + leg * 2.1) * 11 + Math.sin(dist * 0.011 + x * 0.02) * 6;
  let h = cfg.baseAlt + edge * (64 + ridge) + Math.max(0, Math.abs(x) - 128) * 0.42;
  if (Math.abs(x) < 46) h = cfg.baseAlt + Math.sin(dist * 0.002) * 2;
  return h;
}

export function riverCenterX(leg, dist) {
  return Math.sin(dist * 0.0016 + leg * 1.7) * 34;
}

function generateLeg(seed, leg) {
  const cfg = LEGS[leg];
  const rng = makeRng(seed * 7919 + leg * 104729 + 13);
  const rings = [];
  let x = 0;
  let alt = 105;
  for (let i = 0; i < cfg.rings; i++) {
    x = clamp(x + (rng() - 0.5) * 115, -72, 72);
    alt = clamp(alt + (rng() - 0.5) * 78, 58, 178);
    rings.push({
      dist: 520 + i * RING_SPACING, x, alt, radius: cfg.ringRadius,
      state: 'open', village: VILLAGES[(seed + leg * 3 + i) % VILLAGES.length],
    });
  }
  const stripDist = rings[rings.length - 1].dist + STRIP_AFTER_LAST_RING;
  const birds = [];
  for (let i = 0; i < cfg.birds; i++) {
    birds.push({
      dist: 800 + rng() * (stripDist - 1300), x: (rng() - 0.5) * 190,
      alt: 70 + rng() * 95, vx: (rng() < 0.5 ? -1 : 1) * (9 + rng() * 7),
      count: 5 + Math.floor(rng() * 5), phase: rng() * 6.28, hit: false,
    });
  }
  const balloons = [];
  for (let i = 0; i < cfg.balloons; i++) {
    balloons.push({
      dist: 1000 + i * ((stripDist - 1600) / Math.max(1, cfg.balloons)) + rng() * 300,
      x: (rng() - 0.5) * 110, alt: 72 + rng() * 80, taken: false,
    });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    houses.push({
      dist: rng() * stripDist, x: (rng() < 0.5 ? -1 : 1) * (34 + rng() * 78),
      size: 5 + rng() * 7, tone: rng(),
    });
  }
  houses.sort((a, b) => a.dist - b.dist);
  return { rings, birds, balloons, houses, stripDist, stripLength: 420 };
}

const VILLAGES = [
  'Emberwick', 'Saltmarsh', 'Kittiwake', 'Low Fen', 'Brambleford', 'Gullhaven',
  'Millrace', 'Thistledown', 'Port Sorrow', 'Heron Bay', 'Copperfield', 'Windmere',
];

export function createRun(seed = 20261220) {
  const run = {
    seed, screen: 'start', leg: 0, time: 0, score: 0, best: 0,
    delivered: 0, missed: 0, streak: 0, bestStreak: 0,
    fuel: 100, maxFuel: 100, hull: 100, maxHull: 100,
    upgrades: [], propTuned: false, landings: [], events: [], banner: null,
    plane: null, course: null, wind: 0, gustWarn: 0, invuln: 0, shake: 0,
    overReason: '', winGrade: '', paused: false,
  };
  startLeg(run, 0, true);
  return run;
}

export function startLeg(run, leg, fresh = false) {
  run.leg = leg;
  run.course = generateLeg(run.seed, leg);
  run.plane = {
    x: 0, alt: 108, dist: 0, heading: 0, bank: 0, pitch: 0,
    speed: 40, throttle: 0.66, vspeed: 0, propPhase: 0, landed: false,
  };
  run.wind = 0;
  run.invuln = 0;
  run.screen = 'play';
  if (!fresh) pushEvent(run, 'leg', LEGS[leg].name + ' — deliver to ' + run.course.rings.length + ' villages');
}

function pushEvent(run, kind, text, points = 0) {
  run.events.push({ kind, text, points, at: run.time });
  if (run.events.length > 40) run.events.shift();
  run.banner = { text, at: run.time };
}

export function nextRing(run) {
  return run.course.rings.find((r) => r.state === 'open') || null;
}

export function comboMultiplier(run) {
  return 1 + Math.min(run.streak, 8) * 0.25;
}

export function altitudeAgl(run) {
  return run.plane.alt - terrainHeight(run.leg, run.plane.x, run.plane.dist);
}

export function headingDeg(run) {
  return ((Math.round(90 + run.plane.heading) % 360) + 360) % 360;
}

export function speedKnots(run) {
  return Math.round(run.plane.speed * 1.944);
}

// One physics step. input: {pitch -1..1 (up positive), bank -1..1,
// throttleDelta -1..1, brake bool}. Returns nothing; read run.events.
export function step(run, input, dt) {
  if (run.screen !== 'play' || run.paused) return;
  const p = run.plane;
  const cfg = LEGS[run.leg];
  run.time += dt;
  run.invuln = Math.max(0, run.invuln - dt);
  run.shake = Math.max(0, run.shake - dt * 2.2);

  // Throttle and airspeed: climb bleeds speed, descent buys it back.
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt * 0.55, 0, 1);
  const engineOut = run.fuel <= 0;
  const cruise = (run.propTuned ? 1.12 : 1) * (20 + p.throttle * 40);
  const targetSpeed = engineOut ? 24 : cruise - p.pitch * 9 - (input.brake ? 13 : 0);
  p.speed += clamp(targetSpeed - p.speed, -dt * 7, dt * 5.2);
  p.speed = clamp(p.speed, 12, 74);

  // Pitch and bank answer at every speed, softer when slow.
  const authority = clamp(p.speed / 42, 0.45, 1.15);
  p.pitch = lerp(p.pitch, clamp(input.pitch || 0, -1, 1), 1 - Math.exp(-dt * 3.4));
  p.bank = lerp(p.bank, clamp(input.bank || 0, -1, 1) * 0.92, 1 - Math.exp(-dt * 3.0));
  p.heading = clamp(p.heading + p.bank * 26 * authority * dt, -52, 52);
  if (Math.abs(input.bank || 0) < 0.05) p.heading = lerp(p.heading, 0, 1 - Math.exp(-dt * 0.55));

  // Wind: a slow crosswind plus seeded gust fronts that shove the airframe.
  const gustPhase = Math.sin(run.time * 0.37 + run.leg * 2.4) + Math.sin(run.time * 0.91) * 0.6;
  run.wind = gustPhase * 4.6 * cfg.gust;
  run.gustWarn = Math.abs(run.wind) > 5.2 * cfg.gust && cfg.gust > 0.5 ? Math.sign(run.wind) : 0;

  const stall = p.speed < 23;
  const liftSink = stall ? -11 : 0;
  p.vspeed = p.pitch * 15 * authority + (p.speed - 34) * 0.14 + liftSink
    + Math.sin(run.time * 1.7 + p.dist * 0.01) * 1.5 * cfg.gust;
  const prevDist = p.dist;
  const prevAlt = p.alt;
  const prevX = p.x;
  p.dist += Math.cos(p.heading * Math.PI / 180) * p.speed * dt;
  p.x += (Math.sin(p.heading * Math.PI / 180) * p.speed + run.wind) * dt;
  p.x = clamp(p.x, -175, 175);
  p.alt += p.vspeed * dt;
  p.alt = Math.min(p.alt, 320);
  p.propPhase += dt * (engineOut ? 3 : 14 + p.throttle * 30);

  // Fuel burns with throttle; a tuned prop sips less.
  if (!engineOut) {
    const burn = (0.34 + p.throttle * 0.78) * (run.propTuned ? 0.82 : 1);
    run.fuel = Math.max(0, run.fuel - burn * dt);
    if (run.fuel === 0) pushEvent(run, 'warn', 'Engine out — glide for the strip!');
  }

  checkRings(run, prevDist, prevX, prevAlt);
  checkBirds(run, dt);
  checkBalloons(run);
  checkGround(run);
}

function checkRings(run, prevDist, prevX, prevAlt) {
  const p = run.plane;
  for (const ring of run.course.rings) {
    if (ring.state !== 'open' || prevDist >= ring.dist || p.dist < ring.dist) continue;
    const t = (ring.dist - prevDist) / Math.max(0.001, p.dist - prevDist);
    const cx = lerp(prevX, p.x, t);
    const ca = lerp(prevAlt, p.alt, t);
    const off = Math.hypot(cx - ring.x, ca - ring.alt);
    if (off <= ring.radius) {
      ring.state = 'delivered';
      run.delivered++;
      run.streak++;
      run.bestStreak = Math.max(run.bestStreak, run.streak);
      const centre = off <= ring.radius * 0.38;
      const points = Math.round((centre ? 160 : 100) * comboMultiplier(run));
      run.score += points;
      pushEvent(run, 'ring',
        (centre ? 'Dead centre! ' : 'Delivered to ') + ring.village
        + '  ×' + comboMultiplier(run).toFixed(2), points);
    } else {
      ring.state = 'missed';
      run.missed++;
      run.streak = 0;
      pushEvent(run, 'miss', 'Missed ' + ring.village + ' — the mail stays aboard');
    }
  }
}

function checkBirds(run, dt) {
  const p = run.plane;
  for (const flock of run.course.birds) {
    flock.x += flock.vx * dt;
    if (flock.x > 185) flock.x = -185;
    if (flock.x < -185) flock.x = 185;
    if (flock.hit || run.invuln > 0) continue;
    if (Math.abs(flock.dist - p.dist) < 9 && Math.abs(flock.x - p.x) < 13
      && Math.abs(flock.alt - p.alt) < 12) {
      flock.hit = true;
      run.invuln = 2.2;
      run.shake = 1;
      run.streak = 0;
      damage(run, 13, 'Bird strike! Hull patched with hope and canvas');
    }
  }
}

function checkBalloons(run) {
  const p = run.plane;
  for (const b of run.course.balloons) {
    if (b.taken) continue;
    if (Math.abs(b.dist - p.dist) < 11 && Math.abs(b.x - p.x) < 15
      && Math.abs(b.alt - p.alt) < 15) {
      b.taken = true;
      run.fuel = Math.min(run.maxFuel, run.fuel + 28);
      run.score += 40;
      pushEvent(run, 'fuel', 'Supply balloon snagged  +28 fuel', 40);
    }
  }
}

function damage(run, amount, text) {
  run.hull -= amount;
  pushEvent(run, 'hit', text);
  if (run.hull <= 0) {
    run.hull = 0;
    run.screen = 'over';
    run.overReason = 'The airframe gave up over ' + LEGS[run.leg].short
      + '. The mail went down with her, mostly dry.';
  }
}

export function onStrip(run) {
  const p = run.plane;
  return p.dist >= run.course.stripDist && p.dist <= run.course.stripDist + run.course.stripLength
    && Math.abs(p.x) <= 20;
}

function checkGround(run) {
  const p = run.plane;
  const ground = terrainHeight(run.leg, p.x, p.dist);
  const strip = onStrip(run);
  // Ground effect lets a slow biplane float a few metres; over the strip
  // that float is a touchdown, over the hills it is still flying.
  if (p.alt > ground + (strip ? 4.5 : 2.5)) return;
  const gentle = p.vspeed > -6.5 && p.speed < 44 && Math.abs(p.bank) < 0.45;
  if (strip && gentle) return land(run, p.vspeed > -3 && Math.abs(p.x) < 10 ? 'greased' : 'firm');
  if (strip && p.vspeed > -11 && p.speed < 52) {
    run.hull -= 22;
    if (run.hull <= 0) {
      run.hull = 0;
      run.screen = 'over';
      run.overReason = 'A hard arrival at ' + LEGS[run.leg].short + ' broke her back.';
      return;
    }
    return land(run, 'hard');
  }
  run.hull = 0;
  run.screen = 'over';
  run.overReason = strip
    ? 'Too fast and too steep — the strip ran out before the speed did.'
    : 'You met the ' + LEGS[run.leg].short + ' terrain at flying speed.';
}

function land(run, grade) {
  const p = run.plane;
  p.landed = true;
  p.alt = terrainHeight(run.leg, p.x, p.dist) + 2;
  const points = grade === 'greased' ? 800 : grade === 'firm' ? 500 : 250;
  run.score += points;
  run.landings.push({ leg: run.leg, grade, points });
  pushEvent(run, 'land', 'Touchdown — ' + grade + ' landing', points);
  if (run.leg >= LEGS.length - 1) {
    run.screen = 'win';
    run.winGrade = gradeFor(run);
  } else {
    run.screen = 'upgrade';
  }
}

export function gradeFor(run) {
  const total = LEGS.reduce((n, l) => n + l.rings, 0);
  const ratio = run.delivered / total;
  if (ratio >= 0.93 && run.hull >= 55) return 'S — Postmaster of the Dawn';
  if (ratio >= 0.8) return 'A — First-class airmail';
  if (ratio >= 0.62) return 'B — Reliable, mostly';
  if (ratio >= 0.45) return 'C — The villages forgive you';
  return 'D — The mail is a rumour now';
}

export function applyUpgrade(run, id) {
  if (run.screen !== 'upgrade') return false;
  run.upgrades.push(id);
  if (id === 'tank') {
    run.maxFuel += 35;
    run.fuel = run.maxFuel;
  } else if (id === 'plating') {
    run.maxHull += 30;
    run.hull = Math.min(run.maxHull, run.hull + 45);
  } else if (id === 'prop') {
    run.propTuned = true;
  }
  // The ground crew always refuels and patches a little between legs.
  run.fuel = Math.min(run.maxFuel, run.fuel + 62);
  run.hull = Math.min(run.maxHull, run.hull + 18);
  startLeg(run, run.leg + 1);
  return true;
}

// Autopilot: flies the same controls a player has. Used by the screenshot
// staging and the tests to prove every leg can be flown and landed.
export function autopilotInput(run) {
  const p = run.plane;
  const ring = nextRing(run);
  let tx = 0;
  let talt = 105;
  let wantSpeed = 47;
  const balloon = run.fuel < 34
    ? run.course.balloons.find((b) => !b.taken && b.dist > p.dist - 30)
    : null;
  if (balloon && (!ring || balloon.dist < ring.dist)) {
    tx = balloon.x;
    talt = balloon.alt;
  } else if (ring) {
    tx = ring.x;
    talt = ring.alt;
    // Lead the next ring a little so the line through this one sets up the next.
    const after = run.course.rings[run.course.rings.indexOf(ring) + 1];
    if (after && ring.dist - p.dist < 150) {
      tx = lerp(ring.x, after.x, 0.22);
      talt = lerp(ring.alt, after.alt, 0.22);
    }
  } else {
    // Landing approach: aim at the strip threshold, glide down the slot.
    const toStrip = run.course.stripDist - p.dist;
    tx = 0;
    talt = LEGS[run.leg].baseAlt + clamp(toStrip * 0.085, 3, 95);
    wantSpeed = toStrip < 500 ? 34 : 44;
    if (toStrip < 60) talt = LEGS[run.leg].baseAlt + 2;
  }
  const dx = tx - p.x;
  const dalt = talt - p.alt;
  const bank = clamp(dx * 0.016 - p.heading * 0.02, -1, 1);
  const pitch = clamp(dalt * 0.028 - p.vspeed * 0.03, -1, 1);
  const throttleDelta = clamp((wantSpeed - p.speed) * 0.09, -1, 1);
  return { pitch, bank, throttleDelta, brake: p.speed > wantSpeed + 9 && !ring };
}

export function flyAutopilot(run, maxSeconds = 900) {
  const dt = 1 / 30;
  let t = 0;
  while (run.screen === 'play' && t < maxSeconds) {
    step(run, autopilotInput(run), dt);
    t += dt;
  }
  return t;
}
