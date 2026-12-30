// Stone physics: sliding friction, curl from rotation, sweeping, collisions.
// A stone is { x, y, vx, vy, spin, team, id, live, swept } in metres.
// spin is +1 (in-turn, curls toward +y late) or -1 (out-turn, toward -y),
// scaled by how hard the thrower turned the handle.

import { SHEET } from './config.js';

export const ICE = {
  friction: 1.55,       // m/s^2 on fresh pebble: a draw at 9.35 m/s stops at the tee
  sweepFrictionCut: 0.12, // sweeping polishes the path: up to 12% less friction
  sweepCurlCut: 0.5,      // ...and holds the stone straighter: half the curl
  curlAccel: 0.032,       // lateral accel per (spin * speed), grows as stone slows
  restitution: 0.93,      // granite on granite is lively, not billiard-perfect
  stopSpeed: 0.045,       // below this a stone is at rest
  wearPerStone: 0.012,    // each stone down the sheet polishes the centre line
};

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,
    angle: Math.random() * Math.PI * 2,
    live: true,       // still in play (not removed / not out)
    moving: false,
    swept: 0,         // 0..1 how hard the sweepers are working on it now
    trail: [],        // recent positions, for the brush trail and slide streak
    thrownBy: team,
  };
}

export function releaseStone(stone, angle, weight, spin) {
  stone.x = SHEET.hackX;
  stone.y = 0;
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.spin = spin;
  stone.moving = true;
  stone.live = true;
  stone.trail.length = 0;
  return stone;
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// One physics step for every stone. `sweeping` is 0..1 for the thrown stone
// of `sweepTeam`; `wear` is 0..1 centre-line polish built up over the match.
// Returns the list of collision events { a, b, impact } for sound and sparks.
export function stepStones(stones, dt, options = {}) {
  const events = [];
  const sweeping = options.sweeping ?? 0;
  const sweepTeam = options.sweepTeam ?? -1;
  const wear = options.wear ?? 0;
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const stone of stones) {
      if (!stone.live || !stone.moving) continue;
      integrateStone(stone, h, sweeping, sweepTeam, wear);
    }
    collideStones(stones, events);
  }
  for (const stone of stones) {
    if (!stone.live) continue;
    if (stone.moving && speedOf(stone) <= ICE.stopSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false; stone.swept = 0;
    }
    if (stone.x - SHEET.stoneRadius > SHEET.backLineX && stone.moving === false) {
      stone.live = false;
    }
    if (Math.abs(stone.y) > SHEET.halfWidth + SHEET.stoneRadius) stone.live = false;
    if (stone.x > SHEET.length + 1) stone.live = false;
  }
  return events;
}

function integrateStone(stone, h, sweeping, sweepTeam, wear) {
  const speed = speedOf(stone);
  if (speed <= 0) { stone.moving = false; return; }
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const isSwept = stone.thrownBy === sweepTeam && stone.moving;
  const sweepNow = isSwept ? sweeping : 0;
  stone.swept = sweepNow;
  // Polished centre ice runs faster; the wings stay grippy. Sweeping cuts
  // friction on top of that, which is how a light stone is carried home.
  const centrePolish = 1 - wear * 0.16 * Math.exp(-(stone.y * stone.y) / 1.4);
  const friction = ICE.friction * centrePolish * (1 - ICE.sweepFrictionCut * sweepNow);
  // Curl: rotation bites harder as the stone slows, so the bend comes late,
  // exactly where a skip wants it. Sweeping holds the line straighter.
  const lateBite = 1.65 - Math.min(1.2, speed / 7);
  const curl = stone.spin * ICE.curlAccel * speed * lateBite
    * (1 - ICE.sweepCurlCut * sweepNow);
  stone.vx += (-ux * friction - uy * curl) * h;
  stone.vy += (-uy * friction + ux * curl) * h;
  if (speedOf(stone) <= ICE.stopSpeed && speed <= friction * h * 1.6) {
    stone.vx = 0; stone.vy = 0; stone.moving = false;
    return;
  }
  stone.x += stone.vx * h;
  stone.y += stone.vy * h;
  stone.angle += stone.spin * h * (2.2 - Math.min(1.6, speed / 6));
  if (stone.trail.length === 0 || distance(stone, stone.trail[stone.trail.length - 1]) > 0.22) {
    stone.trail.push({ x: stone.x, y: stone.y, swept: sweepNow });
    if (stone.trail.length > 220) stone.trail.shift();
  }
}

function collideStones(stones, events) {
  const r = SHEET.stoneRadius;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      const minDist = r * 2;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate on screen.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const closing = relVx * nx + relVy * ny;
      if (closing >= 0) continue;
      const impulse = -(1 + ICE.restitution) * closing / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit hands some rotation to the struck stone: hit-and-roll.
      const tangent = relVx * -ny + relVy * nx;
      b.spin = clamp(b.spin + tangent * 0.12, -1.4, 1.4);
      a.spin = clamp(a.spin - tangent * 0.08, -1.4, 1.4);
      a.moving = speedOf(a) > ICE.stopSpeed;
      b.moving = speedOf(b) > ICE.stopSpeed;
      events.push({ a, b, impact: -closing, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y);
}

export function inHouse(stone) {
  return stone.live && distanceToButton(stone) <= SHEET.houseRings[0] + SHEET.stoneRadius;
}

export function inGuardZone(stone) {
  return stone.live && stone.x > SHEET.guardZoneX && stone.x < SHEET.houseX - SHEET.houseRings[0]
    && Math.abs(stone.y) < 2.4;
}

// Score an end: the team owning the closest stone counts every stone of
// theirs that sits closer than the opponents' best. Returns the counting
// stones too, so the summary can ring them on the house.
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: -1, points: 0, counting: [], shot: null };
  const winner = inPlay[0].team;
  const bestOther = inPlay.find((s) => s.team !== winner);
  const limit = bestOther ? distanceToButton(bestOther) : Infinity;
  const counting = inPlay.filter((s) => s.team === winner && distanceToButton(s) < limit);
  return { team: winner, points: counting.length, counting, shot: inPlay[0] };
}

// Who is shot stone (closest to the button) right now, or null on a blank house.
export function shotStone(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return inPlay.length ? inPlay[0] : null;
}

// Predict a throw without touching the live stones: clone, release, run the
// same integrator to rest. The aim line, the AI skip and the drills all read
// from this, so what is predicted is what physics will actually do.
export function simulateThrow(stones, team, angle, weight, spin, options = {}) {
  const clones = stones.filter((s) => s.live).map(cloneStone);
  const thrown = makeStone(team, SHEET.hackX, 0);
  thrown.id = -1;
  releaseStone(thrown, angle, weight, spin);
  clones.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  const sweepPlan = options.sweepPlan ?? null; // (t, stone) => 0..1
  let t = 0;
  const dt = 1 / 120;
  let firstHit = null;
  while (t < 16 && anyMoving(clones)) {
    const sweeping = sweepPlan ? sweepPlan(t, thrown) : 0;
    const events = stepStones(clones, dt, { sweeping, sweepTeam: team, wear: options.wear ?? 0 });
    if (!firstHit && events.length) firstHit = events[0];
    t += dt;
    if (path.length === 0 || distance(thrown, path[path.length - 1]) > 0.3) {
      path.push({ x: thrown.x, y: thrown.y });
    }
  }
  // Hog-line rule: a stone that never crossed the far hog line and touched
  // nothing is removed, unless it stopped in the house.
  const crossed = thrown.x > SHEET.farHogLineX || inHouse(thrown) || firstHit;
  if (!crossed) thrown.live = false;
  return { stones: clones, thrown, path, firstHit, seconds: t };
}

export function cloneStone(stone) {
  return { ...stone, trail: [] };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
