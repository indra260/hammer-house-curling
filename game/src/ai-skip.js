// The AI skip: it calls a shot the way a human skip does — look at the
// house, name the options (draw, guard, take-out, freeze, peel), simulate
// each one on the real physics, and play the line that leaves the best
// house. Skill widens or tightens the execution noise, never the reading.

import { SHEET, SHOT_CALLS } from './config.js';
import { simulateThrow, scoreEnd, shotStone, distanceToButton, inHouse, clamp } from './physics-stones.js';
import { stonesLeft, isLastStone } from './match-state.js';

// Value of a finished position for `team`: counting stones are gold, shot
// stone with hammer is better than shot stone without, guards in front of
// your own counting stones protect them, and a buried stone is worth more
// than an open one the opponent can simply hit.
export function evaluateHouse(stones, team, context = {}) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 2.2 + result.points * 1.55;
  else if (result.team === 1 - team) value -= 2.2 + result.points * 1.55;
  const mine = stones.filter((s) => s.live && s.team === team);
  const theirs = stones.filter((s) => s.live && s.team !== team);
  for (const stone of mine) {
    if (inHouse(stone)) value += Math.max(0, 0.85 - distanceToButton(stone) * 0.28);
    if (isGuardFor(stone, mine)) value += 0.42;
    if (isBuried(stone, stones)) value += 0.5;
  }
  for (const stone of theirs) {
    if (inHouse(stone)) value -= Math.max(0, 0.85 - distanceToButton(stone) * 0.28);
    if (isGuardFor(stone, theirs)) value -= 0.42;
    if (isBuried(stone, stones)) value -= 0.5;
  }
  // With hammer and stones running out, a blank is fine; without hammer a
  // blank wastes the end, so press for a steal or force the single.
  if (context.hammer === team && result.team === -1) value += 0.35;
  if (context.hammer !== team && result.team === -1) value -= 0.3;
  // Last stone of the end: only the score matters, style points are off.
  if (context.lastStone) value *= 1.6;
  return value;
}

function isGuardFor(stone, teamStones) {
  if (stone.x <= SHEET.guardZoneX || stone.x >= SHEET.houseX - SHEET.houseRings[0]) return false;
  return teamStones.some((s) => s !== stone && inHouse(s) && Math.abs(s.y - stone.y) < 0.75);
}

// Buried: an opponent stone or guard sits on the line from the hack, so a
// take-out has to come through traffic or curl around it.
export function isBuried(stone, stones) {
  if (!inHouse(stone)) return false;
  return stones.some((other) => {
    if (other === stone || !other.live || other.team === stone.team) return false;
    if (other.x >= stone.x - 0.4) return false;
    const t = (other.x - SHEET.hackX) / Math.max(0.001, stone.x - SHEET.hackX);
    const lineY = stone.y * t;
    return Math.abs(other.y - lineY) < 0.62;
  });
}

// Candidate lines the skip considers. Angles are solved by trying a small
// fan around the geometric line and keeping the simulated finish nearest
// the intended target, so curl is accounted for, not guessed.
export function candidateShots(match, team) {
  const stones = match.stones;
  const shot = shotStone(stones);
  const candidates = [];
  const drawWeight = SHOT_CALLS[1].weight;
  const guardWeight = SHOT_CALLS[0].weight;
  const hitWeight = SHOT_CALLS[2].weight;
  const targets = [
    { call: 'draw', label: 'Draw to the button', x: SHEET.houseX, y: 0, weight: drawWeight },
    { call: 'draw', label: 'Draw to the four-foot', x: SHEET.houseX - 0.55, y: 0.55, weight: drawWeight - 0.12 },
    { call: 'draw', label: 'Draw to the four-foot', x: SHEET.houseX - 0.55, y: -0.55, weight: drawWeight - 0.12 },
    { call: 'draw', label: 'Corner draw', x: SHEET.houseX - 0.9, y: 1.45, weight: drawWeight - 0.2 },
    { call: 'draw', label: 'Corner draw', x: SHEET.houseX - 0.9, y: -1.45, weight: drawWeight - 0.2 },
    { call: 'guard', label: 'Centre guard', x: 27.5, y: 0, weight: guardWeight },
    { call: 'guard', label: 'Corner guard', x: 27.6, y: 1.3, weight: guardWeight },
    { call: 'guard', label: 'Corner guard', x: 27.6, y: -1.3, weight: guardWeight },
  ];
  if (shot && shot.team !== team) {
    targets.push({ call: 'takeout', label: 'Take-out on shot stone', x: shot.x, y: shot.y, weight: hitWeight, hitId: shot.id });
    targets.push({ call: 'draw', label: 'Freeze to shot stone', x: shot.x - 0.72, y: shot.y, weight: drawWeight + 0.18 });
    targets.push({ call: 'takeout', label: 'Hit and roll', x: shot.x, y: shot.y, weight: hitWeight - 0.9, hitId: shot.id, roll: true });
  }
  const enemyGuards = stones.filter(
    (s) => s.live && s.team !== team && s.x > SHEET.guardZoneX && s.x < SHEET.houseX - SHEET.houseRings[0],
  );
  for (const guard of enemyGuards.slice(0, 2)) {
    targets.push({ call: 'takeout', label: 'Peel the guard', x: guard.x, y: guard.y, weight: hitWeight, hitId: guard.id });
  }
  const myGuards = stones.filter(
    (s) => s.live && s.team === team && s.x > SHEET.guardZoneX && s.x < SHEET.houseX - SHEET.houseRings[0],
  );
  for (const guard of myGuards.slice(0, 1)) {
    targets.push({ call: 'draw', label: 'Draw behind the guard', x: SHEET.houseX - 0.7, y: guard.y * 0.8, weight: drawWeight - 0.08 });
  }
  for (const target of targets) {
    for (const spin of [0.8, -0.8]) {
      const solved = solveLine(stones, team, target, spin, match.wear);
      if (solved) candidates.push({ ...target, spin, ...solved });
    }
  }
  return candidates;
}

// Search angle (and a touch of weight) so the simulated stone finishes
// nearest the target. Take-outs aim at the stone itself, so finishing near
// it after contact is the wrong test: there the hit must land and the
// target stone must leave, which evaluateHouse already rewards.
export function solveLine(stones, team, target, spin, wear = 0) {
  const baseAngle = Math.atan2(target.y, target.x - SHEET.hackX);
  let best = null;
  for (let da = -0.055; da <= 0.055; da += 0.0055) {
    for (const dw of [0, -0.14, 0.14]) {
      const angle = baseAngle + da;
      const weight = target.weight + dw;
      const sim = simulateThrow(stones, team, angle, weight, spin, { wear });
      const miss = Math.hypot(sim.thrown.x - target.x, sim.thrown.y - target.y);
      const hitBonus = target.hitId && sim.firstHit ? -1.2 : 0;
      const score = miss + hitBonus + (sim.thrown.live ? 0 : 0.9);
      if (!best || score < best.score) best = { angle, weight, sim, score, miss };
    }
  }
  return best;
}

// Plan the AI's throw: evaluate every candidate's resulting house, add a
// small preference for the call that fits the score situation, then apply
// execution noise scaled by (1 - skill). Returns the throw to play plus a
// one-line call the commentary can quote.
export function planAiShot(match, team, skill, random) {
  const candidates = candidateShots(match, team);
  const context = { hammer: match.hammer, lastStone: isLastStone(match) };
  const behind = match.score[team] < match.score[1 - team];
  let best = null;
  for (const cand of candidates) {
    let value = evaluateHouse(cand.sim.stones, team, context);
    if (cand.call === 'guard' && shotStone(match.stones)?.team === team) value += 0.55;
    if (cand.call === 'takeout' && behind) value += 0.25;
    if (cand.call === 'draw' && match.hammer === team && stonesLeft(match, team) <= 2) value += 0.3;
    value += (random() - 0.5) * 0.12; // skips are not spreadsheets
    if (!best || value > best.value) best = { ...cand, value };
  }
  if (!best) {
    return { angle: 0, weight: SHOT_CALLS[1].weight, spin: 0.8, call: 'draw', label: 'Draw to the button' };
  }
  const wobble = 1 - clamp(skill, 0, 1);
  const angle = best.angle + (random() - 0.5) * 0.016 * wobble * 2;
  const weight = best.weight + (random() - 0.5) * 0.55 * wobble * 2;
  // The AI sweeps its own draws when they look light, like a real front end.
  const sweep = best.call === 'draw' || best.call === 'guard' ? 0.55 + skill * 0.4 : 0.15;
  return { angle, weight, spin: best.spin, call: best.call, label: best.label, sweep, value: best.value };
}

// A hint for the human player, from the same reading the AI uses: the best
// call available right now, named in plain words.
export function skipHint(match, team) {
  const candidates = candidateShots(match, team);
  const context = { hammer: match.hammer, lastStone: isLastStone(match) };
  let best = null;
  for (const cand of candidates) {
    const value = evaluateHouse(cand.sim.stones, team, context);
    if (!best || value > best.value) best = { ...cand, value };
  }
  if (!best) return 'Draw to the button and make them chase.';
  const shot = shotStone(match.stones);
  if (best.call === 'takeout' && shot && shot.team !== team) return 'Skip calls the take-out: remove shot stone, roll to cover.';
  if (best.call === 'guard') return 'Skip calls the guard: protect what you own, make them come to you.';
  if (best.label.includes('Freeze')) return 'Skip calls the freeze: sit on shot stone and dare the hit.';
  if (best.label.includes('behind')) return 'Skip calls the draw behind your guard: bury it where hits cannot reach.';
  return 'Skip calls the draw: weight to the house, curl it in late.';
}
