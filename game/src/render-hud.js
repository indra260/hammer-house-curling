// Broadcast HUD: scorebug, end-by-end scoreboard, hammer and stones-left
// pips, weight meter with shot-call marks, skip panel, shot log, ladder,
// and the title / end-summary / match-over overlays.

import { TEAMS, PALETTE, SHOT_CALLS, DRILLS, LADDER, MATCH } from './config.js';
import { roundRect, hexA } from './render-sheet.js';
import { stonesLeft, ladderOpponent } from './match-state.js';

export const LAYOUT = {
  width: 1280,
  height: 800,
  sheet: { x: 24, y: 104, w: 900, h: 248 },
  houseCam: { x: 940, y: 104, w: 316, h: 316 },
  scoreboard: { x: 24, y: 366, w: 560, h: 196 },
  shotLog: { x: 600, y: 366, w: 324, h: 196 },
  skipPanel: { x: 940, y: 434, w: 316, h: 128 },
  controlBar: { x: 24, y: 576, w: 1232, h: 200 },
};

export function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.height);
  grad.addColorStop(0, '#0d2230');
  grad.addColorStop(0.55, '#123043');
  grad.addColorStop(1, '#0a1a26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  // Arena crowd: rows of dim dots above the sheet, floodlight glow corners.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 90; i++) {
      const x = 18 + i * 14 + (row % 2) * 7;
      const y = 88 + row * 5;
      ctx.fillStyle = `rgba(247,243,232,${0.05 + ((i * 7 + row * 3) % 5) * 0.02})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const cx of [70, 1210]) {
    const glow = ctx.createRadialGradient(cx, 30, 4, cx, 30, 260);
    glow.addColorStop(0, 'rgba(255,240,200,0.20)');
    glow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 260, 0, 520, 300);
  }
}

export function drawScorebug(ctx, match, ui) {
  const y = 18;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 24, y, 900, 70, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('HAMMER HOUSE', 42, y + 34);
  ctx.fillStyle = 'rgba(247,243,232,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  const opp = ladderOpponent(match);
  const sub = match.mode === 'drill'
    ? 'Practice ice — three drills, three stars each'
    : match.mode === 'hotseat'
      ? 'Hot-seat match — two skips, one sheet'
      : `Season ladder vs ${opp.name}`;
  ctx.fillText(sub, 42, y + 57);
  // Team score blocks with hammer pill and stones-left pips.
  TEAMS.forEach((team, i) => {
    const bx = 470 + i * 226;
    ctx.fillStyle = hexA(team.stone, 0.22);
    roundRect(ctx, bx, y + 9, 214, 52, 10);
    ctx.fill();
    ctx.strokeStyle = team.stone;
    ctx.lineWidth = ui.throwTeam === i && ui.phase !== 'title' ? 3 : 1.2;
    ctx.stroke();
    ctx.fillStyle = team.stoneLight;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(team.name.toUpperCase(), bx + 12, y + 29);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(match.score[i]), bx + 200, y + 44);
    ctx.textAlign = 'left';
    drawStonePips(ctx, bx + 12, y + 47, stonesLeft(match, i), team);
    if (match.hammer === i && match.mode !== 'drill') drawHammerPill(ctx, bx + 108, y + 38);
  });
  // End indicator, right of the scorebug.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 940, y, 316, 70, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 24px system-ui, sans-serif';
  const endLabel = match.mode === 'drill'
    ? `DRILL ${match.drillIndex + 1} / ${DRILLS.length}`
    : `END ${Math.min(match.end, match.endsTotal)} / ${match.endsTotal}`;
  ctx.fillText(endLabel, 1098, y + 32);
  ctx.fillStyle = 'rgba(247,243,232,0.85)';
  ctx.font = '700 14px system-ui, sans-serif';
  const hammerText = match.mode === 'drill'
    ? DRILLS[match.drillIndex].label
    : `Hammer: ${TEAMS[match.hammer].name}`;
  ctx.fillText(hammerText, 1098, y + 56);
  ctx.textAlign = 'left';
}

function drawStonePips(ctx, x, y, left, team) {
  for (let i = 0; i < MATCH.stonesPerEnd; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 13, y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? team.stone : 'rgba(247,243,232,0.18)';
    ctx.fill();
  }
}

// A little hammer glyph in a pill: last-stone advantage, readable at a glance.
export function drawHammerPill(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = PALETTE.amber;
  roundRect(ctx, x, y, 66, 18, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAMMER', x + 38, y + 13);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 14);
  ctx.lineTo(x + 14, y + 6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(x + 10, y + 2, 9, 5);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawScoreboard(ctx, rect, match) {
  panel(ctx, rect, 'SCOREBOARD — END BY END');
  const ends = Math.max(match.endsTotal, match.endScores.length);
  const colW = Math.min(46, (rect.w - 190) / ends);
  const startX = rect.x + 150;
  const rowY = [rect.y + 62, rect.y + 104];
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let e = 0; e < ends; e++) {
    const cx = startX + e * colW + colW / 2;
    ctx.fillStyle = e + 1 === match.end ? PALETTE.amber : 'rgba(247,243,232,0.6)';
    ctx.fillText(String(e + 1), cx, rect.y + 44);
    const row = match.endScores[e];
    TEAMS.forEach((team, i) => {
      const cy = rowY[i];
      ctx.fillStyle = e + 1 === match.end ? 'rgba(242,181,68,0.14)' : 'rgba(247,243,232,0.05)';
      roundRect(ctx, startX + e * colW + 2, cy - 17, colW - 4, 34, 6);
      ctx.fill();
      ctx.fillStyle = row && row[i] > 0 ? '#ffffff' : 'rgba(247,243,232,0.45)';
      ctx.font = '900 19px system-ui, sans-serif';
      ctx.fillText(row ? String(row[i]) : '·', cx, cy + 7);
      ctx.font = '800 13px system-ui, sans-serif';
    });
  }
  TEAMS.forEach((team, i) => {
    ctx.fillStyle = team.stone;
    ctx.beginPath();
    ctx.arc(rect.x + 26, rowY[i], 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.short, rect.x + 42, rowY[i] + 5);
    ctx.fillStyle = 'rgba(247,243,232,0.65)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(i === 0 ? 'you skip' : `skip ${team.skip}`, rect.x + 42, rowY[i] + 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(String(match.score[i]), rect.x + rect.w - 18, rowY[i] + 9);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(247,243,232,0.7)';
  ctx.font = '600 12.5px system-ui, sans-serif';
  const read = match.lastEnd
    ? 'Counting stones are ringed green, shot stone in amber.'
    : 'Blank end keeps the hammer. Score and the hammer changes hands.';
  ctx.fillText(read, rect.x + 18, rect.y + rect.h - 16);
}

export function drawShotLog(ctx, rect, match) {
  panel(ctx, rect, 'SHOT BY SHOT');
  ctx.font = '600 13px system-ui, sans-serif';
  const lines = match.log.slice(-7);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : 'rgba(247,243,232,0.62)';
    ctx.fillText(clip(line, 46), rect.x + 16, rect.y + 52 + i * 20);
  });
  if (lines.length === 0) {
    ctx.fillStyle = 'rgba(247,243,232,0.62)';
    ctx.fillText('The sheet is fresh. First stone sets the story.', rect.x + 16, rect.y + 52);
  }
}

export function drawSkipPanel(ctx, rect, match, ui) {
  panel(ctx, rect, 'SKIP’S CALL');
  ctx.font = '700 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  wrapText(ctx, ui.hint || 'Read the house, then commit to a line.', rect.x + 16, rect.y + 50, rect.w - 32, 20, 3);
  ctx.fillStyle = 'rgba(247,243,232,0.7)';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(`Ice wear ${(match.wear * 100).toFixed(0)}% — centre line running faster`, rect.x + 16, rect.y + rect.h - 14);
}

// Weight meter: release speed with the three shot calls marked, plus the
// curl (turn) indicator. The filled bar is what the throw will actually do.
export function drawWeightMeter(ctx, rect, ui) {
  const minW = 7.4;
  const maxW = 14.6;
  const x0 = rect.x + 18;
  const x1 = rect.x + rect.w - 18;
  const y = rect.y + 58;
  ctx.fillStyle = 'rgba(247,243,232,0.12)';
  roundRect(ctx, x0, y, x1 - x0, 22, 11);
  ctx.fill();
  const frac = (ui.weight - minW) / (maxW - minW);
  const grad = ctx.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, '#2fd08c');
  grad.addColorStop(0.55, PALETTE.amber);
  grad.addColorStop(1, '#e63b4e');
  ctx.fillStyle = grad;
  if (frac > 0.01) {
    roundRect(ctx, x0, y, (x1 - x0) * Math.min(1, frac), 22, 11);
    ctx.fill();
  }
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const call of SHOT_CALLS) {
    const cx = x0 + ((call.weight - minW) / (maxW - minW)) * (x1 - x0);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, y - 6);
    ctx.lineTo(cx, y + 28);
    ctx.stroke();
    ctx.fillStyle = ui.callId === call.id ? PALETTE.amber : 'rgba(247,243,232,0.8)';
    ctx.fillText(`${call.key} ${call.label.toUpperCase()}`, cx, y + 48);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(`WEIGHT ${ui.weight.toFixed(2)} m/s`, x0, rect.y + 34);
  const turn = ui.aimSpin > 0.15 ? 'IN-TURN ↷ curls late' : ui.aimSpin < -0.15 ? 'OUT-TURN ↶ curls late' : 'FLAT — no turn';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(turn, x1, rect.y + 34);
  ctx.textAlign = 'left';
}

export function drawControlBar(ctx, rect, match, ui) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  if (ui.phase === 'aim') {
    drawWeightMeter(ctx, { x: rect.x, y: rect.y, w: 760, h: 110 }, ui);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    const who = match.mode === 'hotseat' ? `${TEAMS[ui.throwTeam].name} to throw` : 'Your stone';
    ctx.fillText(`${who} — move mouse to aim, hold SPACE to charge, release to throw`, rect.x + 18, rect.y + 140);
    ctx.fillStyle = 'rgba(247,243,232,0.75)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('Q / E turn the handle · 1 Guard · 2 Draw · 3 Take-out · ← → fine aim · dotted line is the predicted curl', rect.x + 18, rect.y + 166);
  } else if (ui.phase === 'sliding') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    const swept = ui.sweeping > 0.05;
    ctx.fillText(swept ? 'SWEEPING — carrying it farther, holding it straighter' : 'Stone running…', rect.x + 18, rect.y + 52);
    ctx.fillStyle = 'rgba(247,243,232,0.8)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Hold MOUSE or S to sweep your stone: less friction, less curl. Let it curl when you want the bend.', rect.x + 18, rect.y + 82);
    drawSweepGauge(ctx, rect.x + 18, rect.y + 104, 560, ui.sweeping);
    if (ui.activeStone) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = '800 16px system-ui, sans-serif';
      const speed = Math.hypot(ui.activeStone.vx, ui.activeStone.vy);
      ctx.fillText(`Stone speed ${speed.toFixed(1)} m/s`, rect.x + 620, rect.y + 124);
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(ui.message || 'Hammer House', rect.x + 18, rect.y + 52);
    ctx.fillStyle = 'rgba(247,243,232,0.75)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('Mouse + keyboard · M match · P practice drills · H hot-seat · R restart', rect.x + 18, rect.y + 82);
  }
  drawLadder(ctx, { x: rect.x + 800, y: rect.y + 14, w: 414, h: rect.h - 28 }, match, ui);
}

function drawSweepGauge(ctx, x, y, w, value) {
  ctx.fillStyle = 'rgba(247,243,232,0.12)';
  roundRect(ctx, x, y, w, 20, 10);
  ctx.fill();
  if (value > 0.02) {
    ctx.fillStyle = PALETTE.good;
    roundRect(ctx, x, y, w * Math.min(1, value), 20, 10);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(247,243,232,0.8)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('BRUSH PRESSURE', x, y + 42);
}

export function drawLadder(ctx, rect, match, ui) {
  ctx.fillStyle = 'rgba(247,243,232,0.06)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(match.mode === 'drill' ? 'PRACTICE DRILLS' : 'SEASON LADDER', rect.x + 14, rect.y + 24);
  if (match.mode === 'drill') {
    DRILLS.forEach((drill, i) => {
      const y = rect.y + 52 + i * 38;
      ctx.fillStyle = i === match.drillIndex ? '#ffffff' : 'rgba(247,243,232,0.65)';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(`${i + 1}. ${drill.label}`, rect.x + 14, y);
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(247,243,232,0.6)';
      ctx.fillText(drill.goal, rect.x + 14, y + 17);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.amber;
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillText('★'.repeat(match.drillStars[i]) + '☆'.repeat(3 - match.drillStars[i]), rect.x + rect.w - 14, y + 4);
      ctx.textAlign = 'left';
    });
    return;
  }
  LADDER.forEach((opp, i) => {
    const y = rect.y + 52 + i * 38;
    const current = i === match.ladderIndex;
    ctx.fillStyle = current ? '#ffffff' : 'rgba(247,243,232,0.6)';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${opp.name}`, rect.x + 14, y);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(247,243,232,0.6)';
    ctx.fillText(opp.style, rect.x + 14, y + 17);
    ctx.textAlign = 'right';
    ctx.fillStyle = current ? PALETTE.amber : 'rgba(247,243,232,0.45)';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText(current ? 'ON ICE' : `SKILL ${Math.round(opp.skill * 100)}`, rect.x + rect.w - 14, y + 2);
    ctx.textAlign = 'left';
  });
}

export function drawTitleOverlay(ctx, match, ui) {
  ctx.fillStyle = 'rgba(7,20,29,0.72)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.fillText('HAMMER HOUSE', 640, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Eight ends. Sixteen stones an end. One hammer, and it changes hands.', 640, 292);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,243,232,0.85)';
  ctx.fillText('Draw behind guards, freeze to shot stone, sweep to carry and straighten —', 640, 330);
  ctx.fillText('the dotted line shows the curl physics will actually give you.', 640, 356);
  const buttons = [
    ['M', 'Match vs the ladder'],
    ['P', 'Practice drills'],
    ['H', 'Hot-seat, two skips'],
  ];
  buttons.forEach(([key, label], i) => {
    const bx = 330 + i * 220;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, bx, 400, 200, 74, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(key, bx + 100, 434);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(label, bx + 100, 458);
  });
  ctx.fillStyle = 'rgba(247,243,232,0.7)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Mouse aims · hold SPACE for weight · Q/E turn · hold mouse to sweep', 640, 528);
  ctx.textAlign = 'left';
}

export function drawEndSummary(ctx, match, ui) {
  const last = match.lastEnd;
  if (!last) return;
  ctx.fillStyle = 'rgba(7,20,29,0.38)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  const rect = { x: 390, y: 250, w: 500, h: 240 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`END ${last.end} COMPLETE`, 640, rect.y + 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px system-ui, sans-serif';
  const line = last.team < 0
    ? 'Blank end — hammer stays put.'
    : `${TEAMS[last.team].name} score ${last.points}`;
  ctx.fillText(line, 640, rect.y + 102);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,243,232,0.9)';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]} — ${match.score[1]} ${TEAMS[1].short}`, 640, rect.y + 140);
  ctx.fillText(`Hammer next end: ${TEAMS[match.hammer].name}`, 640, rect.y + 172);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('Press SPACE for the next end', 640, rect.y + 212);
  ctx.textAlign = 'left';
}

export function drawMatchOver(ctx, match, ui) {
  ctx.fillStyle = 'rgba(7,20,29,0.62)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 58px system-ui, sans-serif';
  const winner = TEAMS[match.winner] || TEAMS[0];
  ctx.fillText(`${winner.name.toUpperCase()} WIN`, 640, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText(`Final score ${match.score[0]} — ${match.score[1]} over ${match.endScores.length} ends`, 640, 350);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,243,232,0.85)';
  ctx.fillText(match.winner === 0 && match.mode === 'match'
    ? 'The ladder stirs. Press N for the next skip, R to run it back.'
    : 'Press R for a rematch, M for the ladder, P for drills.', 640, 396);
  ctx.textAlign = 'left';
}

function panel(ctx, rect, title) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, rect.x + 16, rect.y + 26);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
