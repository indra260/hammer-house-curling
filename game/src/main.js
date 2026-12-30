// Hammer House — main loop and match direction.
// Phases: title -> aim -> sliding -> (ai-think -> sliding) -> end-summary
// -> aim ... -> match-over. Drills reuse aim/sliding with their own scoring.
// Physics, AI, rendering and sound live in their own modules; this file
// only decides what happens next and says it out loud in the shot log.

import { SHEET, TEAMS, SHOT_CALLS, DRILLS } from './config.js';
import {
  makeStone, releaseStone, stepStones, anyMoving, simulateThrow,
  speedOf, inHouse, distanceToButton, clamp,
} from './physics-stones.js';
import {
  createMatch, nextThrower, finishEnd, startNextEnd, addLog,
  houseRead, scoreDrill, ladderOpponent, isLastStone,
} from './match-state.js';
import { planAiShot, skipHint } from './ai-skip.js';
import { sheetView, drawSheet, drawHouseCloseUp } from './render-sheet.js';
import {
  LAYOUT, drawBackdrop, drawScorebug, drawScoreboard, drawShotLog,
  drawSkipPanel, drawControlBar, drawTitleOverlay, drawEndSummary, drawMatchOver,
} from './render-hud.js';
import {
  createAim, angleFromMouse, applyShotCall, chargeWeight,
  turnHandle, nudgeAim, updateSweep, AIM,
} from './input-aim.js';
import { IceAudio } from './audio-ice.js';
import { buildShotScene } from './shot-scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new IceAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let match = createMatch();
let aim = createAim();
let phase = 'title';
let throwTeam = 0;
let activeStone = null;
let sweeping = 0;
let sweepHeld = false;
let aiSweep = 0;
let aiTimer = 0;
let aiPlan = null;
let hint = 'Read the house, then commit to a line.';
let message = 'Hammer House';
let particles = [];
let predictedPath = null;
let predictedKey = '';
let liveBeforeThrow = 0;
let hitThisThrow = false;
let mouse = { x: 640, y: 400, down: false };
let time = 0;
let lastTimestamp = 0;
let ladderIndex = 0;

function setPhase(next) {
  phase = next;
  match.phase = next;
}

function startMatch(mode) {
  match = createMatch({ mode, ladderIndex });
  aim = createAim();
  activeStone = null;
  sweeping = 0;
  particles = [];
  if (mode === 'drill') {
    setupDrill(0);
    message = 'Practice ice — three drills';
  } else {
    throwTeam = nextThrower(match);
    message = mode === 'hotseat' ? 'Hot-seat match' : `Match vs ${ladderOpponent(match).name}`;
    addLog(match, `End 1: ${TEAMS[1 - match.hammer].name} lead off, hammer with ${TEAMS[match.hammer].short}.`);
    beginAimOrAi();
  }
  announce(message);
}

function setupDrill(index) {
  match.drillIndex = index;
  match.stones = [];
  match.thrown = [0, 0];
  const drill = DRILLS[index];
  if (drill.id === 'guard' || drill.id === 'takeout') {
    const red = makeStone(1, drill.id === 'takeout' ? drill.target.x : SHEET.houseX - 0.4, drill.id === 'takeout' ? drill.target.y : -0.5);
    match.stones.push(red);
  }
  throwTeam = 0;
  aim = createAim();
  if (drill.id === 'guard') { applyShotCall(aim, 'guard'); aim.angle = 0.045; aim.spin = -0.8; }
  if (drill.id === 'takeout') { applyShotCall(aim, 'takeout'); aim.angle = -0.012; }
  hint = `${drill.label}: ${drill.goal}.`;
  message = drill.label;
  setPhase('aim');
  predictedKey = '';
}

function isHumanTurn(team) {
  if (match.mode === 'hotseat' || match.mode === 'drill') return true;
  return team === 0;
}

function beginAimOrAi() {
  throwTeam = nextThrower(match);
  if (throwTeam < 0) return;
  activeStone = null;
  sweeping = 0;
  if (isHumanTurn(throwTeam)) {
    setPhase('aim');
    aim.charging = false;
    aim.chargeDir = 1;
    predictedKey = '';
    refreshHint();
    message = match.mode === 'hotseat' ? `${TEAMS[throwTeam].name} to throw` : 'Your stone';
  } else {
    setPhase('ai-think');
    aiTimer = 0.85;
    aiPlan = null;
    message = `${ladderOpponent(match).name} is reading the house…`;
    hint = 'The opposing skip studies the house. Watch the call.';
  }
  announce(message);
}

function refreshHint() {
  if (match.mode === 'drill') return;
  hint = 'Skip is reading the house…';
  const snapshot = match;
  const team = throwTeam;
  setTimeout(() => {
    if (match === snapshot && phase === 'aim') hint = skipHint(match, team);
  }, 40);
}

function throwStone(team, angle, weight, spin, callLabel) {
  const stone = makeStone(team, SHEET.hackX, 0);
  releaseStone(stone, angle, weight, spin);
  match.stones.push(stone);
  match.thrown[team] += 1;
  match.wear = clamp(match.wear + 0.014, 0, 1);
  activeStone = stone;
  throwTeam = team;
  liveBeforeThrow = match.stones.filter((s) => s.live).length;
  hitThisThrow = false;
  sweeping = 0;
  setPhase('sliding');
  audio.ensure();
  audio.release();
  const call = SHOT_CALLS.find((c) => Math.abs(c.weight - weight) < 0.45);
  addLog(match, `${TEAMS[team].short} stone ${match.thrown[team]}: ${callLabel || (call ? call.label : 'custom weight')} at ${weight.toFixed(1)} m/s.`);
  announce(`${TEAMS[team].name} throw`);
}

function settleStone() {
  const stone = activeStone;
  audio.updateSlide(0, 0);
  if (stone && stone.live && !hitThisThrow && stone.x <= SHEET.farHogLineX && !inHouse(stone)) {
    stone.live = false;
    addLog(match, 'Hogged! Never crossed the far hog line — stone removed.');
  }
  const removed = liveBeforeThrow - match.stones.filter((s) => s.live).length;
  describeResult(stone, removed);
  activeStone = null;
  sweeping = 0;
  if (match.mode === 'drill') {
    const result = scoreDrill(match, stone);
    message = `${result.drill.label}: ${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)} — finished ${result.dist.toFixed(2)} m from target`;
    addLog(match, message);
    setPhase('drill-done');
    announce(message);
    return;
  }
  if (nextThrower(match) < 0) {
    const last = finishEnd(match);
    setPhase(match.phase);
    if (last.team >= 0) audio.crowdSwell(last.points);
    message = last.team < 0
      ? `End ${last.end} blank — hammer stays with ${TEAMS[match.hammer].short}`
      : `${TEAMS[last.team].name} score ${last.points} in end ${last.end}`;
    addLog(match, message);
    announce(message);
    return;
  }
  beginAimOrAi();
}

function describeResult(stone, removed) {
  if (!stone) return;
  const read = houseRead(match);
  const parts = [];
  if (removed > 0 && hitThisThrow) parts.push(removed > 1 ? `${removed} stones cleared out` : 'a stone removed');
  if (stone.live && inHouse(stone)) {
    const d = distanceToButton(stone);
    parts.push(d < 0.45 ? 'sitting on the button' : `in the house, ${d.toFixed(1)} m from the button`);
  } else if (stone.live && stone.x > SHEET.guardZoneX && stone.x < SHEET.houseX - SHEET.houseRings[0]) {
    parts.push('stops as a guard');
  } else if (stone.live) {
    parts.push('stops short of the house');
  } else if (hitThisThrow) {
    parts.push('shooter rolls out');
  }
  if (read.shotTeam >= 0) {
    parts.push(`${TEAMS[read.shotTeam].short} lying ${read.counting}`);
  } else {
    parts.push('house is blank');
  }
  if (isLastStone(match)) parts.push('hammer still to come');
  addLog(match, `→ ${parts.join('; ')}.`);
}

function update(dt) {
  time += dt;
  updateParticles(dt);
  if (phase === 'aim' && aim.charging) chargeWeight(aim, dt);
  if (phase === 'ai-think') {
    aiTimer -= dt;
    if (aiTimer <= 0 && !aiPlan) {
      const opp = ladderOpponent(match);
      aiPlan = planAiShot(match, throwTeam, opp.skill, Math.random);
      aiSweep = aiPlan.sweep;
      hint = `${opp.name} calls: ${aiPlan.label}.`;
      throwStone(throwTeam, aiPlan.angle, aiPlan.weight, aiPlan.spin, aiPlan.label);
      aiPlan = null;
    }
  }
  if (phase === 'sliding') {
    const humanSweeping = isHumanTurn(throwTeam) && (sweepHeld || mouse.down);
    // The AI front end sweeps only a stone that looks light: predicted
    // stopping point short of the house. Sweeping a stone already on
    // weight would carry it through the back, as any skip knows.
    let aiTarget = 0;
    if (!isHumanTurn(throwTeam) && activeStone && activeStone.moving) {
      const v = speedOf(activeStone);
      const predictedStop = activeStone.x + (v * v) / (2 * 1.55);
      if (predictedStop < SHEET.houseX - 0.4) aiTarget = aiSweep;
    }
    const target = isHumanTurn(throwTeam) ? (humanSweeping ? 1 : 0) : aiTarget;
    sweeping = updateSweep(sweeping, target > 0.05, dt) * (isHumanTurn(throwTeam) ? 1 : target);
    const events = stepStones(match.stones, dt, {
      sweeping, sweepTeam: throwTeam, wear: match.wear,
    });
    for (const event of events) {
      hitThisThrow = true;
      audio.clack(event.impact);
      spawnSparks(event.x, event.y, event.impact);
    }
    if (activeStone && activeStone.moving) {
      audio.updateSlide(speedOf(activeStone), sweeping);
      if (sweeping > 0.25) spawnBrushCrystals(activeStone);
    }
    if (!anyMoving(match.stones)) settleStone();
  }
}

function spawnSparks(x, y, impact) {
  for (let i = 0; i < Math.min(22, 6 + impact * 3); i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 0.4 + Math.random() * 1.1;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, r: 1.6 + Math.random() * 2 });
  }
}

function spawnBrushCrystals(stone) {
  for (let i = 0; i < 3; i++) {
    particles.push({
      x: stone.x + 0.8 + (Math.random() - 0.5) * 0.5,
      y: stone.y + (Math.random() - 0.5) * 1.3,
      vx: 0.3 + Math.random() * 0.5,
      vy: (Math.random() - 0.5) * 0.8,
      life: 0.8, r: 1.2 + Math.random() * 1.8,
    });
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.7;
  }
  particles = particles.filter((p) => p.life > 0);
}

function currentPrediction() {
  if (phase !== 'aim') return null;
  const key = [aim.angle.toFixed(4), aim.weight.toFixed(2), aim.spin, match.stones.length, match.wear.toFixed(2)].join('|');
  if (key !== predictedKey) {
    predictedKey = key;
    predictedPath = simulateThrow(match.stones, throwTeam, aim.angle, aim.weight, aim.spin, { wear: match.wear }).path;
  }
  return predictedPath;
}

function draw() {
  const read = houseRead(match);
  const ui = {
    phase, throwTeam, activeStone, sweeping, time,
    weight: aim.weight, callId: aim.callId, aimSpin: aim.spin,
    hint, message, particles,
    predictedPath: currentPrediction(),
    countingIds: read.countingIds, shotId: read.shotId,
  };
  drawBackdrop(ctx);
  drawScorebug(ctx, match, ui);
  drawSheet(ctx, sheetView(LAYOUT.sheet), match, ui);
  drawHouseCloseUp(ctx, LAYOUT.houseCam, match, ui);
  drawScoreboard(ctx, LAYOUT.scoreboard, match);
  drawShotLog(ctx, LAYOUT.shotLog, match);
  drawSkipPanel(ctx, LAYOUT.skipPanel, match, ui);
  drawControlBar(ctx, LAYOUT.controlBar, match, ui);
  if (phase === 'title') drawTitleOverlay(ctx, match, ui);
  if (phase === 'end-summary') drawEndSummary(ctx, match, ui);
  if (phase === 'match-over') drawMatchOver(ctx, match, ui);
}

function frame(timestamp) {
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  if (!shotName) update(dt);
  draw();
  requestAnimationFrame(frame);
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function resize() {
  const scale = Math.min(window.innerWidth / LAYOUT.width, window.innerHeight / LAYOUT.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(LAYOUT.width * scale * dpr);
  canvas.height = Math.round(LAYOUT.height * scale * dpr);
  canvas.style.width = `${LAYOUT.width * scale}px`;
  canvas.style.height = `${LAYOUT.height * scale}px`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * LAYOUT.width,
    y: (event.clientY - rect.top) / rect.height * LAYOUT.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  mouse = { ...mouse, ...toLogical(event) };
  if (phase === 'aim' && !aim.charging) {
    const angle = angleFromMouse(sheetView(LAYOUT.sheet), mouse.x, mouse.y);
    if (angle !== null) aim.angle = angle;
  }
});
canvas.addEventListener('mousedown', (event) => {
  audio.ensure();
  mouse = { ...mouse, ...toLogical(event), down: true };
  if (phase === 'title') {
    const buttons = ['match', 'drill', 'hotseat'];
    buttons.forEach((mode, i) => {
      const bx = 330 + i * 220;
      if (mouse.x >= bx && mouse.x <= bx + 200 && mouse.y >= 400 && mouse.y <= 474) startMatch(mode);
    });
  } else if (phase === 'aim') {
    aim.charging = true;
    aim.chargeDir = 1;
  }
});
window.addEventListener('mouseup', () => {
  mouse.down = false;
  if (phase === 'aim' && aim.charging) {
    aim.charging = false;
    throwStone(throwTeam, aim.angle, aim.weight, aim.spin);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ') event.preventDefault();
  audio.ensure();
  if (key === 'm' && phase !== 'sliding') return startMatch('match');
  if (key === 'p' && phase !== 'sliding') return startMatch('drill');
  if (key === 'h' && phase !== 'sliding') return startMatch('hotseat');
  if (key === 'r' && phase !== 'sliding') return startMatch(match.mode);
  if (key === 'n' && phase === 'match-over' && match.winner === 0) {
    ladderIndex = Math.min(2, ladderIndex + 1);
    return startMatch('match');
  }
  if (key === 'x') { message = audio.toggleMute() ? 'Sound off' : 'Sound on'; return; }
  if (phase === 'end-summary' && key === ' ') {
    startNextEnd(match);
    addLog(match, `End ${match.end}: hammer with ${TEAMS[match.hammer].short}.`);
    return beginAimOrAi();
  }
  if (phase === 'drill-done' && key === ' ') {
    const next = (match.drillIndex + 1) % DRILLS.length;
    return setupDrill(next);
  }
  if (phase === 'title' && key === ' ') return startMatch('match');
  if (phase === 'sliding' && key === 's') sweepHeld = true;
  if (phase !== 'aim') return;
  if (key === ' ') { aim.charging = true; aim.chargeDir = 1; }
  if (key === '1') applyShotCall(aim, 'guard');
  if (key === '2') applyShotCall(aim, 'draw');
  if (key === '3') applyShotCall(aim, 'takeout');
  if (key === 'q') turnHandle(aim, -1);
  if (key === 'e') turnHandle(aim, 1);
  if (key === 'arrowleft') { event.preventDefault(); nudgeAim(aim, -1); }
  if (key === 'arrowright') { event.preventDefault(); nudgeAim(aim, 1); }
  if (key === 'arrowup') { event.preventDefault(); aim.weight = clamp(aim.weight + 0.06, AIM.minWeight, AIM.maxWeight); }
  if (key === 'arrowdown') { event.preventDefault(); aim.weight = clamp(aim.weight - 0.06, AIM.minWeight, AIM.maxWeight); }
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === 's') sweepHeld = false;
  if (key === ' ' && phase === 'aim' && aim.charging) {
    aim.charging = false;
    throwStone(throwTeam, aim.angle, aim.weight, aim.spin);
  }
});
window.addEventListener('resize', resize);

// Screenshot scenes render one frozen, real game state; normal play starts
// on the title screen over a fresh sheet.
if (shotName) {
  const scene = buildShotScene(shotName);
  match = scene.match;
  phase = scene.ui.phase;
  match.phase = phase;
  throwTeam = scene.ui.throwTeam;
  activeStone = scene.ui.activeStone || null;
  sweeping = scene.ui.sweeping || 0;
  hint = scene.ui.hint;
  message = scene.ui.message;
  if (scene.ui.aimAngle !== undefined) aim.angle = scene.ui.aimAngle;
  if (scene.ui.aimSpin !== undefined) aim.spin = scene.ui.aimSpin;
  if (scene.ui.weight !== undefined) aim.weight = scene.ui.weight;
  if (scene.ui.callId) aim.callId = scene.ui.callId;
  time = 1.25;
} else {
  match = createMatch({ ladderIndex });
  setPhase('title');
  throwTeam = -1;
  hint = 'Eight ends against the ladder. Hammer changes hands when you score.';
  message = 'Hammer House — press M to play';
}
resize();
requestAnimationFrame(frame);
