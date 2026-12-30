// Match flow: ends, hammer, alternating throws, scoreboard, drills, ladder.
// Pure state transitions — rendering and input read this, never the reverse.

import { MATCH, DRILLS, LADDER, SHEET } from './config.js';
import { scoreEnd, distanceToButton } from './physics-stones.js';

export function createMatch(options = {}) {
  const endsTotal = options.endsTotal ?? MATCH.ends;
  return {
    mode: options.mode ?? 'match', // 'match' | 'drill' | 'hotseat'
    endsTotal,
    end: 1,
    hammer: options.hammer ?? 1, // team index holding last stone; AI starts with it
    score: [0, 0],
    endScores: [], // per end: [teal, crimson] with the scorer's points filled
    stones: [],
    thrown: [0, 0], // stones thrown this end, per team
    wear: 0, // centre-line polish, grows as stones run
    log: [], // shot-by-shot commentary lines, newest last
    phase: 'aim', // aim | sliding | ai-think | end-summary | match-over | title
    lastEnd: null, // scoreEnd result of the finished end
    drillIndex: 0,
    drillStars: [0, 0, 0],
    ladderIndex: options.ladderIndex ?? 0,
    winner: -1,
    message: '',
  };
}

// Whose stone is next: teams alternate, the hammer team throws the last
// stone of the end, so the other team leads off.
export function nextThrower(match) {
  const total = match.thrown[0] + match.thrown[1];
  if (total >= MATCH.stonesPerEnd * 2) return -1;
  const lead = 1 - match.hammer;
  return total % 2 === 0 ? lead : match.hammer;
}

export function stonesLeft(match, team) {
  return MATCH.stonesPerEnd - match.thrown[team];
}

export function isLastStone(match) {
  return match.thrown[0] + match.thrown[1] === MATCH.stonesPerEnd * 2 - 1;
}

// Close an end: score it, hand the hammer to the team that did not score
// (a blank end keeps the hammer where it is), and set up the next end or
// finish the match. Returns a summary the HUD can announce.
export function finishEnd(match) {
  const result = scoreEnd(match.stones);
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    match.score[result.team] += result.points;
    match.hammer = 1 - result.team;
  }
  match.endScores.push(row);
  match.lastEnd = { ...result, end: match.end, row };
  const tied = match.score[0] === match.score[1];
  const done = match.end >= match.endsTotal && !tied;
  if (done) {
    match.winner = match.score[0] > match.score[1] ? 0 : 1;
    match.phase = 'match-over';
  } else {
    if (match.end >= match.endsTotal && tied) match.endsTotal += 1; // extra end
    match.phase = 'end-summary';
  }
  return match.lastEnd;
}

export function startNextEnd(match) {
  match.end += 1;
  match.stones = [];
  match.thrown = [0, 0];
  match.lastEnd = null;
  match.phase = 'aim';
}

export function addLog(match, line) {
  match.log.push(line);
  if (match.log.length > 40) match.log.shift();
}

// A short read of the house for commentary and the skip panel: who is shot,
// how many are counting, and whether a guard is doing its job.
export function houseRead(match) {
  const result = scoreEnd(match.stones);
  const guards = match.stones.filter(
    (s) => s.live && s.x > SHEET.guardZoneX && s.x < SHEET.houseX - SHEET.houseRings[0],
  );
  return {
    shotTeam: result.team,
    counting: result.points,
    countingIds: new Set(result.counting.map((s) => s.id)),
    shotId: result.shot ? result.shot.id : -1,
    guards: guards.length,
    stonesInHouse: match.stones.filter((s) => s.live && distanceToButton(s) <= SHEET.houseRings[0] + SHEET.stoneRadius).length,
  };
}

// Drill scoring: stars by finishing distance to the drill target, with the
// take-out drill also demanding the red stone be gone from the house.
export function scoreDrill(match, thrown) {
  const drill = DRILLS[match.drillIndex];
  const dist = Math.hypot(thrown.x - drill.target.x, thrown.y - drill.target.y);
  let stars = dist < 0.55 ? 3 : dist < 1.15 ? 2 : dist < 1.9 ? 1 : 0;
  if (drill.id === 'takeout') {
    const redLeft = match.stones.some((s) => s.team === 1 && s.live && distanceToButton(s) <= SHEET.houseRings[0]);
    if (redLeft) stars = Math.min(stars, 1);
    if (!thrown.live) stars = Math.min(stars, 1);
  }
  if (!thrown.live && drill.id !== 'takeout') stars = 0;
  match.drillStars[match.drillIndex] = Math.max(match.drillStars[match.drillIndex], stars);
  return { drill, dist, stars };
}

export function ladderOpponent(match) {
  return LADDER[Math.min(match.ladderIndex, LADDER.length - 1)];
}

// Deterministic pseudo-random from a seed, for screenshot scenes and AI
// noise that must replay identically.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
