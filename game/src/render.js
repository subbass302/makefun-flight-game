// MAILWING rendering: a chase view over a dawn valley, drawn entirely in
// canvas code — layered ridges, a river meandering through fields and
// villages, delivery rings, bird flocks, supply balloons, the landing
// strip, a built-up mail biplane in frame, and a lit instrument panel with
// airspeed, artificial horizon, altimeter, compass, throttle, fuel and hull.

import {
  LEGS, terrainHeight, riverCenterX, nextRing, comboMultiplier,
  headingDeg, speedKnots, altitudeAgl,
} from './logic.js';

const W = 1280;
const H = 720;
const FOCAL = 240;
const K = 7.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp(a >> 16, b >> 16, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawScene(ctx, run, opts = {}) {
  const p = run.plane;
  const pal = LEGS[run.leg].palette;
  const shakeX = run.shake > 0 ? Math.sin(run.time * 61) * run.shake * 7 : 0;
  const shakeY = run.shake > 0 ? Math.cos(run.time * 53) * run.shake * 5 : 0;
  const cam = {
    x: p.x * 0.58,
    alt: p.alt + 7,
    horizon: 318 - p.pitch * 46 + shakeY,
    cx: W / 2 - p.heading * 3.4 + shakeX,
  };
  const project = (x, alt, dist) => {
    const dz = Math.max(1, dist - p.dist);
    const s = FOCAL / (dz + FOCAL);
    return {
      x: cam.cx + (x - cam.x) * s * K,
      y: cam.horizon + (cam.alt - alt) * s * K,
      s, dz,
    };
  };

  drawSky(ctx, run, pal, cam);
  drawRidges(ctx, run, pal, cam);
  drawGround(ctx, run, pal, project);
  drawStrip(ctx, run, project);
  drawHouses(ctx, run, project);
  drawBalloons(ctx, run, project);
  drawRings(ctx, run, project);
  drawBirds(ctx, run, project);
  drawGuideArrow(ctx, run, project);
  drawPlane(ctx, run, opts.parked);
  if (!opts.parked && !opts.noHud) {
    drawHud(ctx, run);
    drawInstruments(ctx, run);
    drawBanner(ctx, run);
  }
  drawVignette(ctx);
}

function drawSky(ctx, run, pal, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon + 130);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.62, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun low over the valley, with a soft halo.
  const sunX = W * 0.68 - run.plane.heading * 4;
  const sunY = cam.horizon - 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,244,200,0.85)');
  halo.addColorStop(0.25, 'rgba(255,214,150,0.35)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, 6.29);
  ctx.fill();
  // Drifting dawn clouds, seeded so a frame is reproducible.
  ctx.fillStyle = 'rgba(255,236,220,0.75)';
  for (let i = 0; i < 14; i++) {
    const span = 2600;
    const rel = ((i * 613 + 200 - run.plane.dist * 0.35) % span + span) % span;
    const cx = (hash(i * 7 + run.leg) * 1500 - 110) - run.plane.heading * 5;
    const cy = 46 + hash(i * 13) * 170 - rel * 0.012;
    const s = 0.55 + hash(i * 3) * 0.9;
    cloud(ctx, cx, cy, s);
  }
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 74 * s, 17 * s, 0, 0, 6.29);
  ctx.ellipse(x - 42 * s, y + 5 * s, 46 * s, 13 * s, 0, 0, 6.29);
  ctx.ellipse(x + 46 * s, y + 4 * s, 52 * s, 14 * s, 0, 0, 6.29);
  ctx.fill();
}

function drawRidges(ctx, run, pal, cam) {
  const layers = [
    { base: cam.horizon + 26, amp: 96, col: mix(pal.far, pal.skyLow, 0.45), seed: 3, par: 2.2 },
    { base: cam.horizon + 52, amp: 74, col: mix(pal.far, pal.skyLow, 0.18), seed: 11, par: 3.6 },
    { base: cam.horizon + 84, amp: 52, col: pal.mid, seed: 23, par: 5.4 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.col;
    ctx.beginPath();
    ctx.moveTo(-40, H);
    for (let sx = -40; sx <= W + 40; sx += 32) {
      const n = hash(Math.floor((sx + run.plane.heading * layer.par) / 32) + layer.seed * 101);
      const n2 = hash(Math.floor((sx + run.plane.heading * layer.par) / 128) + layer.seed * 57);
      const y = layer.base - (n * 0.45 + n2 * 0.75) * layer.amp
        + Math.abs(sx - W / 2) * 0.028;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W + 40, H);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx, run, pal, project) {
  const p = run.plane;
  const slices = [];
  for (let dz = 2350; dz > 0; dz = dz > 700 ? dz - 260 : dz > 260 ? dz - 110 : dz - 42) {
    slices.push(dz);
  }
  slices.push(0);
  const xs = [-260, -195, -150, -112, -80, -52, -28, 0, 28, 52, 80, 112, 150, 195, 260];
  for (let i = 0; i < slices.length - 1; i++) {
    const farDz = slices[i];
    const nearDz = slices[i + 1];
    const fog = clamp(farDz / 2350, 0, 1) * 0.72;
    for (let j = 0; j < xs.length - 1; j++) {
      const x0 = xs[j];
      const x1 = xs[j + 1];
      const segDist = p.dist + (farDz + nearDz) / 2;
      const field = Math.floor(segDist / 210) + j;
      let col;
      if (Math.abs(x0) < 84 && Math.abs(x1) < 84) {
        col = field % 2 === 0 ? pal.floor : mix(pal.floor, '#c8b96a', 0.42);
      } else if (Math.abs(x0) < 130) {
        col = pal.near;
      } else {
        col = mix(pal.near, pal.far, 0.4);
      }
      ctx.fillStyle = mix(col.startsWith('#') ? col : '#7fae5a', pal.skyLow, fog);
      const a = project(x0, terrainHeight(run.leg, x0, p.dist + farDz), p.dist + farDz);
      const b = project(x1, terrainHeight(run.leg, x1, p.dist + farDz), p.dist + farDz);
      const c = project(x1, terrainHeight(run.leg, x1, p.dist + nearDz), p.dist + nearDz);
      const d = project(x0, terrainHeight(run.leg, x0, p.dist + nearDz), p.dist + nearDz);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    drawRiverSlice(ctx, run, pal, project, farDz, nearDz, fog);
    drawTrees(ctx, run, pal, project, farDz, nearDz, fog);
  }
}

function drawRiverSlice(ctx, run, pal, project, farDz, nearDz, fog) {
  const p = run.plane;
  const width = 13;
  const fc = riverCenterX(run.leg, p.dist + farDz);
  const nc = riverCenterX(run.leg, p.dist + nearDz);
  const a = project(fc - width, LEGS[run.leg].baseAlt + 1.2, p.dist + farDz);
  const b = project(fc + width, LEGS[run.leg].baseAlt + 1.2, p.dist + farDz);
  const c = project(nc + width, LEGS[run.leg].baseAlt + 1.2, p.dist + nearDz);
  const d = project(nc - width, LEGS[run.leg].baseAlt + 1.2, p.dist + nearDz);
  ctx.fillStyle = mix(pal.river, pal.skyLow, fog * 0.8);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function drawTrees(ctx, run, pal, project, farDz, nearDz, fog) {
  const p = run.plane;
  const seg = Math.floor((p.dist + nearDz) / 90);
  for (let i = 0; i < 5; i++) {
    const h1 = hash(seg * 31 + i * 17 + run.leg * 101);
    if (h1 < 0.35) continue;
    const side = h1 < 0.67 ? -1 : 1;
    const x = side * (58 + hash(seg * 7 + i) * 105);
    const dist = p.dist + nearDz + hash(seg * 13 + i * 3) * (farDz - nearDz);
    const base = project(x, terrainHeight(run.leg, x, dist), dist);
    const size = 11 * base.s * K * 0.55;
    if (size < 2 || base.y > H + 40) continue;
    ctx.fillStyle = mix(pal.near, pal.skyLow, fog);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - size);
    ctx.lineTo(base.x - size * 0.42, base.y);
    ctx.lineTo(base.x + size * 0.42, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStrip(ctx, run, project) {
  const { stripDist, stripLength } = run.course;
  const p = run.plane;
  if (stripDist + stripLength < p.dist - 60 || stripDist > p.dist + 2100) return;
  const baseAlt = LEGS[run.leg].baseAlt + 1.6;
  const corners = [
    project(-23, baseAlt, stripDist), project(23, baseAlt, stripDist),
    project(23, baseAlt, stripDist + stripLength), project(-23, baseAlt, stripDist + stripLength),
  ];
  ctx.fillStyle = '#4a4a52';
  ctx.beginPath();
  ctx.moveTo(corners[3].x, corners[3].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.lineTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[0].x, corners[0].y);
  ctx.closePath();
  ctx.fill();
  // Threshold stripes, centreline dashes and edge lights.
  ctx.fillStyle = '#f4ecd8';
  for (let i = -2; i <= 2; i++) {
    const a = project(i * 6 - 1.6, baseAlt, stripDist + 8);
    const b = project(i * 6 + 1.6, baseAlt, stripDist + 8);
    const c = project(i * 6 + 1.6, baseAlt, stripDist + 46);
    const d = project(i * 6 - 1.6, baseAlt, stripDist + 46);
    quad(ctx, a, b, c, d);
  }
  for (let d = 70; d < stripLength - 30; d += 62) {
    const a = project(-1.1, baseAlt, stripDist + d);
    const b = project(1.1, baseAlt, stripDist + d);
    const c = project(1.1, baseAlt, stripDist + d + 30);
    const e = project(-1.1, baseAlt, stripDist + d + 30);
    quad(ctx, a, b, c, e);
  }
  for (let d = 0; d <= stripLength; d += 52) {
    for (const side of [-25, 25]) {
      const pt = project(side, baseAlt + 1, stripDist + d);
      const r = Math.max(1.4, 3.4 * pt.s * 2.2);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, 6.29);
      ctx.fill();
    }
  }
  const label = project(0, baseAlt + 34, stripDist + 30);
  if (label.dz < 1500 && label.dz > 130) {
    ctx.font = '700 ' + clamp(30 * label.s * 2.4, 11, 26) + 'px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,26,40,0.72)';
    const text = 'MAILWING FIELD · LAND HERE';
    const w = ctx.measureText(text).width + 22;
    roundRect(ctx, label.x - w / 2, label.y - 20, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(text, label.x, label.y + 2);
  }
}

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function drawHouses(ctx, run, project) {
  const p = run.plane;
  for (const house of run.course.houses) {
    const dz = house.dist - p.dist;
    if (dz < 24 || dz > 1650) continue;
    const ground = terrainHeight(run.leg, house.x, house.dist);
    const base = project(house.x, ground, house.dist);
    const s = house.size * base.s * K * 0.62;
    if (s < 2.5) continue;
    ctx.fillStyle = house.tone < 0.5 ? '#f0e2c8' : '#e2cfae';
    ctx.fillRect(base.x - s * 0.55, base.y - s * 0.62, s * 1.1, s * 0.62);
    ctx.fillStyle = house.tone < 0.4 ? '#a8402e' : '#7a4a34';
    ctx.beginPath();
    ctx.moveTo(base.x - s * 0.68, base.y - s * 0.62);
    ctx.lineTo(base.x, base.y - s * 1.08);
    ctx.lineTo(base.x + s * 0.68, base.y - s * 0.62);
    ctx.closePath();
    ctx.fill();
    if (s > 9) {
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(base.x - s * 0.3, base.y - s * 0.44, s * 0.2, s * 0.24);
      ctx.fillRect(base.x + s * 0.12, base.y - s * 0.44, s * 0.2, s * 0.24);
    }
  }
}

function drawBalloons(ctx, run, project) {
  const p = run.plane;
  for (const b of run.course.balloons) {
    if (b.taken) continue;
    const dz = b.dist - p.dist;
    if (dz < -30 || dz > 1900) continue;
    const bob = Math.sin(run.time * 1.3 + b.dist * 0.01) * 2.4;
    const pt = project(b.x, b.alt + bob, b.dist);
    const r = Math.max(3, 13 * pt.s * K * 0.62);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c8402e' : '#f4ecd8';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, r * (1 - Math.abs(i - 2) * 0.24), r * 1.14, 0, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,44,30,0.8)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(pt.x - r * 0.5, pt.y + r * 0.95);
    ctx.lineTo(pt.x - r * 0.26, pt.y + r * 1.5);
    ctx.moveTo(pt.x + r * 0.5, pt.y + r * 0.95);
    ctx.lineTo(pt.x + r * 0.26, pt.y + r * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(pt.x - r * 0.3, pt.y + r * 1.5, r * 0.6, r * 0.44);
    if (dz < 950) {
      ctx.font = '700 ' + Math.max(10, r * 0.52) + 'px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3c4';
      ctx.fillText('+ FUEL', pt.x, pt.y - r * 1.45);
    }
  }
}

function drawRings(ctx, run, project) {
  const p = run.plane;
  const target = nextRing(run);
  const sorted = [...run.course.rings].sort((a, b) => b.dist - a.dist);
  for (const ring of sorted) {
    const dz = ring.dist - p.dist;
    if (dz < 18 || dz > 2100) continue;
    const pt = project(ring.x, ring.alt, ring.dist);
    const r = ring.radius * pt.s * K;
    const isTarget = ring === target;
    const pulse = isTarget ? 1 + Math.sin(run.time * 4.2) * 0.035 : 1;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.scale(pulse, pulse * 0.94);
    if (isTarget) {
      ctx.strokeStyle = 'rgba(255,215,106,0.35)';
      ctx.lineWidth = Math.max(3, r * 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 6.29);
      ctx.stroke();
    }
    ctx.strokeStyle = ring.state === 'delivered' ? '#5ad88a'
      : ring.state === 'missed' ? 'rgba(150,150,160,0.55)'
        : isTarget ? '#ffd76a' : 'rgba(255,233,184,0.78)';
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 6.29);
    ctx.stroke();
    ctx.strokeStyle = ring.state === 'open' ? '#c8402e' : 'rgba(120,120,130,0.5)';
    ctx.lineWidth = Math.max(1.5, r * 0.055);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + run.time * (isTarget ? 0.25 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + 0.34);
      ctx.stroke();
    }
    // Pennant at the top of the ring, fluttering in the slipstream.
    if (r > 14) {
      const flap = Math.sin(run.time * 9 + ring.dist) * r * 0.08;
      ctx.fillStyle = '#c8402e';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.52, -r - r * 0.1 + flap);
      ctx.lineTo(0, -r + r * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    if (isTarget && dz > 0) {
      ctx.font = '700 ' + clamp(r * 0.34, 12, 25) + 'px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const text = '✉ ' + ring.village + ' · ' + Math.round(dz) + ' m';
      const w = ctx.measureText(text).width + 24;
      ctx.fillStyle = 'rgba(20,26,40,0.74)';
      roundRect(ctx, pt.x - w / 2, pt.y - r - 46, w, 32, 9);
      ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText(text, pt.x, pt.y - r - 23);
    }
  }
}

function drawBirds(ctx, run, project) {
  const p = run.plane;
  ctx.strokeStyle = 'rgba(34,38,52,0.92)';
  ctx.lineCap = 'round';
  for (const flock of run.course.birds) {
    const dz = flock.dist - p.dist;
    if (dz < -40 || dz > 1500) continue;
    for (let i = 0; i < flock.count; i++) {
      const offX = (i - flock.count / 2) * 7;
      const offAlt = Math.abs(i - flock.count / 2) * -2.2 + Math.sin(i * 2.1) * 1.6;
      const pt = project(flock.x + offX, flock.alt + offAlt, flock.dist + Math.abs(i - flock.count / 2) * 5);
      const s = Math.max(2, 3.4 * pt.s * K * 0.8);
      const flap = Math.sin(run.time * 11 + flock.phase + i * 0.9) * s * 0.55;
      ctx.lineWidth = Math.max(1.2, s * 0.22);
      ctx.beginPath();
      ctx.moveTo(pt.x - s, pt.y - flap);
      ctx.quadraticCurveTo(pt.x - s * 0.4, pt.y + s * 0.25, pt.x, pt.y);
      ctx.quadraticCurveTo(pt.x + s * 0.4, pt.y + s * 0.25, pt.x + s, pt.y - flap);
      ctx.stroke();
    }
  }
}

function drawGuideArrow(ctx, run, project) {
  const ring = nextRing(run);
  const p = run.plane;
  const target = ring
    ? { x: ring.x, alt: ring.alt, dist: ring.dist }
    : { x: 0, alt: LEGS[run.leg].baseAlt + 18, dist: run.course.stripDist + 120 };
  if (target.dist - p.dist < 60) return;
  const pt = project(target.x, target.alt, target.dist);
  const clampedX = clamp(pt.x, 90, W - 90);
  const clampedY = clamp(pt.y, 110, H - 210);
  if (Math.abs(clampedX - pt.x) < 2 && Math.abs(clampedY - pt.y) < 2) return;
  const angle = Math.atan2(pt.y - clampedY, pt.x - clampedX);
  ctx.save();
  ctx.translate(clampedX, clampedY);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255,215,106,0.92)';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The mail biplane, rear three-quarter: crimson wings with cream stripes,
// struts and rigging, a spinning prop disc, pilot and fluttering scarf,
// mail sack on the flank, exhaust puffs trailing from the cowling.
function drawPlane(ctx, run, parked = false) {
  const p = run.plane;
  const cx = W / 2;
  const cy = parked ? 512 : 486 - p.pitch * 26;
  const scale = parked ? 1.18 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(parked ? 0 : -p.bank * 0.52);
  ctx.scale(scale, scale * (parked ? 1 : 1 - Math.abs(p.pitch) * 0.05));

  if (!parked && run.fuel > 0) {
    for (let i = 0; i < 7; i++) {
      const age = ((run.time * 2.6 + i / 7) % 1);
      ctx.fillStyle = 'rgba(240,240,245,' + (0.34 * (1 - age)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(-52 - age * 90, 26 + age * 44, 5 + age * 17, 0, 6.29);
      ctx.fill();
    }
  }

  // Tailplane and fin behind the fuselage.
  ctx.fillStyle = '#a83226';
  wingShape(ctx, -118, 58, 118, 58, 15);
  ctx.fillStyle = '#c8402e';
  ctx.beginPath();
  ctx.moveTo(-6, 62);
  ctx.quadraticCurveTo(0, 6, 10, -2);
  ctx.quadraticCurveTo(22, 26, 16, 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '700 17px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M', 5, 42);

  // Lower wing, then fuselage, then upper wing on its cabane struts.
  ctx.fillStyle = '#b83828';
  wingShape(ctx, -196, 44, 196, 44, 21);
  stripeWing(ctx, -196, 196, 44, 21);
  const body = ctx.createLinearGradient(-40, 0, 40, 0);
  body.addColorStop(0, '#8a2c20');
  body.addColorStop(0.5, '#d85038');
  body.addColorStop(1, '#8a2c20');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, 66);
  ctx.quadraticCurveTo(-38, -6, -24, -44);
  ctx.quadraticCurveTo(0, -58, 24, -44);
  ctx.quadraticCurveTo(38, -6, 30, 66);
  ctx.quadraticCurveTo(0, 78, -30, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(-31, 30, 62, 9);

  // Cockpit, pilot, scarf.
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath();
  ctx.ellipse(0, -34, 21, 15, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath();
  ctx.arc(0, -46, 13, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#6a4630';
  ctx.beginPath();
  ctx.arc(0, -50, 13.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(-12, -50, 24, 6);
  const scarfWave = parked ? 2 : Math.sin(run.time * 13) * 7;
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -38);
  ctx.quadraticCurveTo(34, -30 + scarfWave, 58, -18 + scarfWave * 1.6);
  ctx.stroke();

  // Mail sack on the flank.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.ellipse(-40, 16, 17, 22, 0.25, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#a83226';
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('✉', -40, 22);

  // Upper wing and struts.
  ctx.strokeStyle = 'rgba(70,44,30,0.9)';
  ctx.lineWidth = 4;
  for (const sx of [-150, -86, 86, 150]) {
    ctx.beginPath();
    ctx.moveTo(sx, 40);
    ctx.lineTo(sx * 0.94, -58);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40,36,44,0.55)';
  ctx.lineWidth = 1.4;
  for (const sx of [-150, -86, 86, 150]) {
    ctx.beginPath();
    ctx.moveTo(sx, 40);
    ctx.lineTo(-sx * 0.94, -58);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8402e';
  wingShape(ctx, -212, -66, 212, -66, 24);
  stripeWing(ctx, -212, 212, -66, 24);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '700 19px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('M A I L W I N G', 0, -58);

  // Prop disc and blades ahead of the cowling.
  if (!parked || run.fuel > 0) {
    ctx.fillStyle = 'rgba(230,235,240,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 96, 104, 0, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,235,240,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -6, 96, 104, 0, 0, 6.29);
    ctx.stroke();
    const a = p.propPhase;
    ctx.strokeStyle = 'rgba(90,60,36,0.75)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -88, -6 + Math.sin(a) * -96);
    ctx.lineTo(Math.cos(a) * 88, -6 + Math.sin(a) * 96);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a3a26';
  ctx.beginPath();
  ctx.arc(0, -6, 11, 0, 6.29);
  ctx.fill();

  // Fixed gear.
  ctx.strokeStyle = '#4a3428';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-24, 62);
  ctx.lineTo(-46, 96);
  ctx.moveTo(24, 62);
  ctx.lineTo(46, 96);
  ctx.stroke();
  ctx.fillStyle = '#2c2c34';
  for (const wx of [-50, 50]) {
    ctx.beginPath();
    ctx.ellipse(wx, 100, 13, 17, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath();
    ctx.arc(wx, 100, 5, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#2c2c34';
  }
  ctx.restore();
}

function wingShape(ctx, x0, y0, x1, y1, thick) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, y0 - thick * 0.72, x1, y1);
  ctx.quadraticCurveTo((x0 + x1) / 2, y1 + thick * 0.9, x0, y0);
  ctx.closePath();
  ctx.fill();
}

function stripeWing(ctx, x0, x1, y, thick) {
  ctx.fillStyle = 'rgba(244,236,216,0.92)';
  for (const fx of [0.16, 0.84]) {
    const sx = lerp(x0, x1, fx);
    ctx.fillRect(sx - 13, y - thick * 0.34, 26, thick * 0.95);
  }
  ctx.fillStyle = 'rgba(255,215,106,0.95)';
  for (const fx of [0.055, 0.945]) {
    const sx = lerp(x0, x1, fx);
    ctx.beginPath();
    ctx.arc(sx, y + thick * 0.08, thick * 0.34, 0, 6.29);
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHud(ctx, run) {
  const p = run.plane;
  ctx.fillStyle = 'rgba(16,22,36,0.78)';
  roundRect(ctx, 14, 12, 392, 64, 12);
  ctx.fill();
  roundRect(ctx, W - 406, 12, 392, 64, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 27px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('SCORE ' + run.score.toLocaleString('en-US'), 30, 44);
  ctx.font = '600 17px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('✉ ' + run.delivered + ' delivered · streak ×' + comboMultiplier(run).toFixed(2), 30, 68);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 21px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(LEGS[run.leg].name.toUpperCase(), W - 30, 40);
  const ring = nextRing(run);
  ctx.font = '600 17px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText(ring
    ? 'Next: ' + ring.village + ' · ' + Math.max(0, Math.round(ring.dist - p.dist)) + ' m'
    : 'All mail away — land at Mailwing Field', W - 30, 66);

  drawCompass(ctx, run);
  drawWarnings(ctx, run);
}

function drawCompass(ctx, run) {
  const hdg = headingDeg(run);
  const cx = W / 2;
  ctx.fillStyle = 'rgba(16,22,36,0.78)';
  roundRect(ctx, cx - 190, 12, 380, 52, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 182, 16, 364, 44);
  ctx.clip();
  ctx.font = '700 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let raw = hdg - 62; raw <= hdg + 62; raw++) {
    const deg = ((raw % 360) + 360) % 360;
    if (deg % 5 !== 0) continue;
    const x = cx + (raw - hdg) * 3;
    const major = deg % 30 === 0;
    ctx.fillStyle = major ? '#ffe9b8' : 'rgba(220,230,240,0.55)';
    ctx.fillRect(x - 1, 18, 2, major ? 13 : 7);
    if (major) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
      ctx.fillText(label, x, 50);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(cx - 8, 14);
  ctx.lineTo(cx + 8, 14);
  ctx.lineTo(cx, 26);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(hdg).padStart(3, '0') + '°', cx, 62);
}

function drawWarnings(ctx, run) {
  const p = run.plane;
  const warnings = [];
  if (p.speed < 23) warnings.push(['STALL — nose down, add throttle', '#ff7a5c']);
  if (run.fuel <= 0) warnings.push(['ENGINE OUT — glide for the strip', '#ff7a5c']);
  else if (run.fuel < 18) warnings.push(['LOW FUEL — snag a supply balloon', '#ffd76a']);
  if (run.gustWarn !== 0) warnings.push(['GUST ' + (run.gustWarn > 0 ? '→ pushing right' : '← pushing left'), '#bfe3f2']);
  if (altitudeAgl(run) < 24 && p.vspeed < -5) {
    warnings.push(['TERRAIN — pull up', '#ff7a5c']);
  }
  ctx.textAlign = 'center';
  warnings.slice(0, 2).forEach(([text, col], i) => {
    if (Math.sin(run.time * 6 + i) < -0.55) return;
    ctx.font = '700 19px "Trebuchet MS", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 34;
    ctx.fillStyle = 'rgba(30,16,16,0.8)';
    roundRect(ctx, W / 2 - w / 2, 84 + i * 40, w, 34, 9);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.fillText(text, W / 2, 107 + i * 40);
  });
}

function gauge(ctx, cx, cy, r, label, valueText) {
  ctx.fillStyle = '#1a2233';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#c8a85a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 4);
  ctx.font = '700 17px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(valueText, cx, cy + r + 17);
}

function needle(ctx, cx, cy, r, angle, col = '#ffd76a') {
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.78, cy + Math.sin(angle) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, 6.29);
  ctx.fill();
}

function drawInstruments(ctx, run) {
  const p = run.plane;
  const panelY = H - 128;
  ctx.fillStyle = 'rgba(14,19,31,0.86)';
  roundRect(ctx, 14, panelY, W - 28, 116, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,168,90,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cy = panelY + 48;
  const r = 41;

  // Airspeed.
  const knots = speedKnots(run);
  gauge(ctx, 92, cy, r, 'SPD KT', knots + ' kt');
  ctx.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,238,248,0.8)';
  for (let kt = 0; kt <= 140; kt += 20) {
    const a = Math.PI * 0.75 + (kt / 140) * Math.PI * 1.5;
    ctx.fillText(String(kt), 92 + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13) + 4);
  }
  needle(ctx, 92, cy, r, Math.PI * 0.75 + clamp(knots / 140, 0, 1) * Math.PI * 1.5,
    knots < 45 ? '#ff7a5c' : '#ffd76a');

  // Artificial horizon.
  gauge(ctx, 212, cy, r, 'HORIZON', 'bank ' + Math.round(p.bank * 52) + '°');
  ctx.save();
  ctx.beginPath();
  ctx.arc(212, cy, r - 5, 0, 6.29);
  ctx.clip();
  ctx.translate(212, cy);
  ctx.rotate(p.bank * 0.85);
  ctx.translate(0, p.pitch * 22);
  ctx.fillStyle = '#4a90c8';
  ctx.fillRect(-r, -r - 24, r * 2, r + 24);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r, 0, r * 2, r + 24);
  ctx.strokeStyle = '#f4ecd8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(212 - 24, cy);
  ctx.lineTo(212 - 8, cy);
  ctx.lineTo(212, cy + 6);
  ctx.lineTo(212 + 8, cy);
  ctx.lineTo(212 + 24, cy);
  ctx.stroke();

  // Altimeter (feet, with AGL beneath).
  const feet = Math.round(p.alt * 3.281);
  gauge(ctx, 332, cy, r, 'ALT FT', feet.toLocaleString('en-US') + ' ft');
  needle(ctx, 332, cy, r, -Math.PI / 2 + (feet % 1000) / 1000 * 6.283);
  needle(ctx, 332, cy, r * 0.62, -Math.PI / 2 + (feet % 10000) / 10000 * 6.283, '#bfe3f2');
  ctx.font = '600 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText('AGL ' + Math.max(0, Math.round(altitudeAgl(run))) + ' m', 332, cy + 17);

  // Vertical speed.
  gauge(ctx, 452, cy, r, 'VS M/S', (p.vspeed >= 0 ? '+' : '') + p.vspeed.toFixed(1));
  needle(ctx, 452, cy, r, clamp(p.vspeed / 16, -1, 1) * Math.PI * 0.72,
    p.vspeed < -6 ? '#ff7a5c' : '#8ad88a');

  // Throttle quadrant.
  const tx = 548;
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx + 22, panelY + 22);
  ctx.fillStyle = '#2a3448';
  roundRect(ctx, tx, panelY + 30, 44, 66, 8);
  ctx.fill();
  const th = p.throttle * 58;
  ctx.fillStyle = p.throttle > 0.85 ? '#ff9a5c' : '#ffd76a';
  roundRect(ctx, tx + 5, panelY + 30 + 62 - th, 34, th, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(Math.round(p.throttle * 100) + '%', tx + 22, panelY + 112);

  // Fuel and hull bars with the leg's remaining rings as pips.
  bar(ctx, 640, panelY + 26, 218, 'FUEL', run.fuel / run.maxFuel,
    Math.round(run.fuel) + ' / ' + run.maxFuel, run.fuel < 18 ? '#ff7a5c' : '#ffb84a');
  bar(ctx, 640, panelY + 62, 218, 'HULL', run.hull / run.maxHull,
    Math.round(run.hull) + ' / ' + run.maxHull, run.hull < 32 ? '#ff7a5c' : '#8ad88a');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('MAIL RUN', 640, panelY + 108);
  run.course.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.state === 'delivered' ? '#5ad88a'
      : ring.state === 'missed' ? '#5a5a66' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(724 + i * 19, panelY + 103, 6.5, 0, 6.29);
    ctx.fill();
  });

  // Wind readout.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#bfe3f2';
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  const windText = Math.abs(run.wind) < 1 ? 'wind calm'
    : 'wind ' + (run.wind > 0 ? '→' : '←') + ' ' + Math.abs(run.wind).toFixed(1) + ' m/s';
  ctx.fillText(windText, W - 34, panelY + 40);
  ctx.fillStyle = 'rgba(230,238,248,0.75)';
  ctx.font = '600 12.5px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('W/S throttle · arrows fly · B brake', W - 34, panelY + 66);
  ctx.fillText('P pause · hold mouse to steer', W - 34, panelY + 88);
}

function bar(ctx, x, y, w, label, frac, valueText, col) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = '#2a3448';
  roundRect(ctx, x + 52, y - 9, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = col;
  if (frac > 0.01) {
    roundRect(ctx, x + 54, y - 7, (w - 4) * clamp(frac, 0, 1), 13, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(valueText, x + 60 + w, y + 4);
}

function drawBanner(ctx, run) {
  if (!run.banner) return;
  const age = run.time - run.banner.at;
  if (age > 2.6) return;
  const alpha = age < 0.18 ? age / 0.18 : age > 2.1 ? (2.6 - age) / 0.5 : 1;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.font = '700 25px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(run.banner.text).width + 44;
  ctx.fillStyle = 'rgba(16,22,36,0.82)';
  roundRect(ctx, W / 2 - w / 2, 132, w, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(run.banner.text, W / 2, 162);
  ctx.restore();
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(10,12,24,0)');
  g.addColorStop(1, 'rgba(10,12,24,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
