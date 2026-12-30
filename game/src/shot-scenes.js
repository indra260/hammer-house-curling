// Deterministic screenshot scenes (?shot=cover|aim|end|drill&seed=1).
// Each builds a real match state through the same state and physics code
// the game plays with, so the screenshots are renders of the game itself:
// cover shows a stone sliding with its brush trail into a busy house,
// aim shows the predicted curl, end shows counting stones ringed,
// drill shows the practice ladder and stars.

import { SHEET } from './config.js';
import { makeStone, releaseStone, stepStones } from './physics-stones.js';
import { createMatch, addLog } from './match-state.js';

function place(match, team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  match.stones.push(stone);
  return stone;
}

function busyHouse(match) {
  // End 5, nine stones down: two teal counting, crimson shot stone buried
  // behind a guard, traffic everywhere a take-out would have to thread.
  place(match, 0, SHEET.houseX - 0.35, 0.42, 0.4);   // teal, shot stone
  place(match, 1, SHEET.houseX + 0.55, -0.72, 1.9);  // crimson close
  place(match, 0, SHEET.houseX - 1.15, -0.95, 2.6);  // teal counting
  place(match, 1, SHEET.houseX + 1.35, 0.85, 0.9);   // crimson eight-foot
  place(match, 0, SHEET.houseX + 0.25, 1.55, 3.4);   // teal top house
  place(match, 1, SHEET.houseX - 1.85, 0.25, 1.2);   // crimson front
  place(match, 0, 27.45, 0.55, 2.1);                 // teal centre guard
  place(match, 1, 27.9, -1.5, 0.2);                  // crimson corner guard
  place(match, 1, SHEET.houseX + 2.15, -0.35, 2.9);  // crimson back house
}

export function buildShotScene(name) {
  if (name === 'drill') return drillScene();
  if (name === 'end') return endScene();
  if (name === 'aim') return aimScene();
  return coverScene();
}

function coverScene() {
  const match = createMatch({ ladderIndex: 1 });
  match.end = 5;
  match.endsTotal = 8;
  match.score = [4, 3];
  match.endScores = [[2, 0], [0, 1], [1, 0], [0, 2]];
  match.hammer = 0;
  match.wear = 0.42;
  busyHouse(match);
  match.thrown = [4, 5];
  // The player's fifth stone, mid-slide and being swept hard: run the real
  // integrator part-way so the brush trail is the one physics laid down.
  const thrown = makeStone(0, SHEET.hackX, 0);
  releaseStone(thrown, -0.026, 9.15, 0.8);
  match.stones.push(thrown);
  for (let t = 0; t < 2.55; t += 1 / 60) {
    stepStones(match.stones, 1 / 60, { sweeping: 0.92, sweepTeam: 0, wear: match.wear });
  }
  match.phase = 'sliding';
  addLog(match, 'End 5: Terns lead 4–3, hammer in hand.');
  addLog(match, 'Kessler freezes to shot stone. Crowd murmurs.');
  addLog(match, 'Voss calls the draw behind the centre guard.');
  addLog(match, 'Sweepers on it — carrying, holding the line.');
  return {
    match,
    ui: {
      phase: 'sliding', throwTeam: 0, activeStone: thrown, sweeping: 0.92,
      hint: 'Skip calls the draw behind your guard: bury it where hits cannot reach.',
      message: 'Stone running…',
    },
  };
}

function aimScene() {
  const match = createMatch({ ladderIndex: 1 });
  match.end = 3;
  match.score = [2, 2];
  match.endScores = [[2, 0], [0, 2]];
  match.hammer = 1;
  match.wear = 0.22;
  place(match, 1, SHEET.houseX - 0.3, -0.4, 1.1);
  place(match, 0, SHEET.houseX + 0.9, 0.75, 2.4);
  place(match, 1, 27.5, 0.3, 0.5);
  place(match, 0, SHEET.houseX - 1.5, 1.15, 3.1);
  match.thrown = [2, 2];
  match.phase = 'aim';
  addLog(match, 'End 3: level at 2–2, Otters hold hammer.');
  addLog(match, 'Kessler guards the centre. The house is open behind it.');
  return {
    match,
    ui: {
      phase: 'aim', throwTeam: 0, sweeping: 0,
      aimAngle: -0.038, aimSpin: 0.8, weight: 9.35, callId: 'draw',
      hint: 'Skip calls the draw: weight to the house, curl it in late around the guard.',
      message: 'Your stone',
    },
  };
}

function endScene() {
  const match = createMatch({ ladderIndex: 1 });
  match.end = 6;
  match.score = [6, 3];
  match.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0]];
  match.hammer = 1;
  match.wear = 0.55;
  place(match, 0, SHEET.houseX - 0.28, 0.35, 0.7);
  place(match, 0, SHEET.houseX + 0.62, -0.55, 2.2);
  place(match, 0, SHEET.houseX - 1.05, -0.85, 1.5);
  place(match, 1, SHEET.houseX + 1.55, 0.95, 0.3);
  place(match, 1, SHEET.houseX - 1.9, 0.5, 2.8);
  place(match, 0, 27.6, -0.4, 1.0);
  match.thrown = [8, 8];
  match.phase = 'end-summary';
  match.lastEnd = { team: 0, points: 3, end: 6, row: [3, 0] };
  addLog(match, 'Last stone draws to the four-foot.');
  addLog(match, 'Three counting for the Terns. The rink erupts.');
  return {
    match,
    ui: {
      phase: 'end-summary', throwTeam: -1, sweeping: 0,
      hint: 'Three on the board. Hammer passes to the Otters — defend the lead.',
      message: 'End 6 complete',
    },
  };
}

function drillScene() {
  const match = createMatch({ mode: 'drill' });
  match.drillIndex = 1;
  match.drillStars = [3, 2, 0];
  match.wear = 0.15;
  place(match, 1, SHEET.houseX - 0.4, -0.5, 1.3);
  place(match, 0, 27.35, 1.3, 0.8);
  match.phase = 'aim';
  addLog(match, 'Button Draw: three stars. Textbook weight.');
  addLog(match, 'Corner Guard: two stars — a touch heavy.');
  return {
    match,
    ui: {
      phase: 'aim', throwTeam: 0, sweeping: 0,
      aimAngle: 0.07, aimSpin: -0.8, weight: 8.8, callId: 'guard',
      hint: 'Corner Guard: stop off centre, in front of the house, and make the hit hard.',
      message: 'Practice ice',
    },
  };
}
