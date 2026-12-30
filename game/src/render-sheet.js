// Drawing the sheet from above: ice, lines, house, stones, brush trail,
// sweepers, aim prediction, and the broadcast house close-up inset.
// All geometry comes from config.js; this file only turns metres into pixels.

import { SHEET, TEAMS, PALETTE } from './config.js';
import { seededRandom } from './match-state.js';

// Pebble texture points, fixed by seed so the ice never shimmers.
const PEBBLES = (() => {
  const rand = seededRandom(20261230);
  const points = [];
  for (let i = 0; i < 900; i++) {
    points.push({ x: rand() * SHEET.length, y: (rand() * 2 - 1) * SHEET.halfWidth, r: 0.5 + rand() * 1.3 });
  }
  return points;
})();

export function sheetView(rect) {
  const scale = rect.w / (SHEET.length + 0.8);
  return { ...rect, scale, originX: rect.x + 0.4 * scale, centreY: rect.y + rect.h / 2 };
}

export function houseView(rect) {
  const scale = rect.w / 7.7;
  return {
    ...rect, scale,
    originX: rect.x + rect.w / 2 - SHEET.houseX * scale,
    centreY: rect.y + rect.h / 2,
  };
}

export function worldToScreen(view, x, y) {
  return { x: view.originX + x * view.scale, y: view.centreY - y * view.scale };
}

export function drawSheet(ctx, view, match, ui) {
  const { x, y, w, h, scale } = view;
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();
  drawIce(ctx, view, match);
  drawLines(ctx, view);
  drawHouse(ctx, view);
  drawBrushTrails(ctx, view, match, ui);
  if (ui.predictedPath && ui.phase === 'aim') drawPredictedPath(ctx, view, ui.predictedPath);
  drawStones(ctx, view, match, ui);
  drawSweepers(ctx, view, match, ui);
  drawThrower(ctx, view, match, ui);
  ctx.restore();
  ctx.strokeStyle = PALETTE.boardTrim;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  drawSheetLabels(ctx, view);
}

function drawIce(ctx, view, match) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x, view.y + view.h);
  grad.addColorStop(0, '#cfe6f1');
  grad.addColorStop(0.5, PALETTE.ice);
  grad.addColorStop(1, '#c3dfee');
  ctx.fillStyle = grad;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Centre-line polish: the path stones have worn shiny all match.
  const wear = match ? match.wear : 0;
  if (wear > 0.02) {
    const sheen = ctx.createLinearGradient(0, view.centreY - 46, 0, view.centreY + 46);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${0.1 + wear * 0.3})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(view.x, view.centreY - 46, view.w, 92);
  }
  ctx.fillStyle = 'rgba(91,147,184,0.20)';
  for (const p of PEBBLES) {
    const s = worldToScreen(view, p.x, p.y);
    if (s.x < view.x || s.x > view.x + view.w || s.y < view.y || s.y > view.y + view.h) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Boards top and bottom, with fictional rink sponsors painted on.
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(view.x, view.y, view.w, 16);
  ctx.fillRect(view.x, view.y + view.h - 16, view.w, 16);
  ctx.fillStyle = 'rgba(247,243,232,0.85)';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const sponsors = ['NORTHLIGHT ICE', 'PEBBLE & CO', 'HAMMER HOUSE', 'TERN AIR', 'OTTERWORKS'];
  sponsors.forEach((name, i) => {
    const sx = view.x + (i + 0.5) * (view.w / sponsors.length);
    ctx.fillText(name, sx, view.y + 12);
    ctx.fillText(sponsors[sponsors.length - 1 - i], sx, view.y + view.h - 5);
  });
}

function drawLines(ctx, view) {
  const top = view.y + 16;
  const bottom = view.y + view.h - 16;
  const line = (worldX, colour, width, dash = []) => {
    const s = worldToScreen(view, worldX, 0);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(s.x, top);
    ctx.lineTo(s.x, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // Guard zone shading: where free guards are protected early in the end.
  const gz = worldToScreen(view, SHEET.guardZoneX, 0);
  const houseEdge = worldToScreen(view, SHEET.houseX - SHEET.houseRings[0], 0);
  ctx.fillStyle = 'rgba(242,181,68,0.13)';
  ctx.fillRect(gz.x, top, houseEdge.x - gz.x, bottom - top);
  line(SHEET.hogLineX, '#d64550', 4);
  line(SHEET.farHogLineX, '#d64550', 4);
  line(SHEET.teeLineX, PALETTE.iceLine, 2);
  line(SHEET.backLineX, PALETTE.iceLine, 2);
  // Centre line the length of the sheet.
  ctx.strokeStyle = 'rgba(91,147,184,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.x + 8, view.centreY);
  ctx.lineTo(view.x + view.w - 8, view.centreY);
  ctx.stroke();
  // Hacks: the footholds the thrower pushes from.
  for (const dy of [-0.55, 0.55]) {
    const s = worldToScreen(view, SHEET.hackX - 0.35, dy);
    ctx.fillStyle = '#274b63';
    roundRect(ctx, s.x - 12, s.y - 4, 24, 8, 3);
    ctx.fill();
  }
}

function drawHouse(ctx, view) {
  const centre = worldToScreen(view, SHEET.houseX, 0);
  const ringColours = ['#2e6fb7', '#f4f8fb', '#d64550', '#f4f8fb'];
  SHEET.houseRings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius * view.scale, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,34,46,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
}

function drawBrushTrails(ctx, view, match, ui) {
  if (!match) return;
  for (const stone of match.stones) {
    if (!stone.trail || stone.trail.length < 2) continue;
    const team = TEAMS[stone.team];
    for (let i = 1; i < stone.trail.length; i++) {
      const a = worldToScreen(view, stone.trail[i - 1].x, stone.trail[i - 1].y);
      const b = worldToScreen(view, stone.trail[i].x, stone.trail[i].y);
      const swept = stone.trail[i].swept || 0;
      const fade = i / stone.trail.length;
      // The polished brush trail: a pale swept lane, brighter where the
      // sweepers worked hardest, edged with the team's colour.
      ctx.strokeStyle = `rgba(255,255,255,${0.06 + swept * 0.42 * fade * fade})`;
      ctx.lineWidth = (6 + swept * 11) * (view.scale / 25);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (swept > 0.25) {
        ctx.strokeStyle = hexA(team.stone, 0.35 * swept * fade);
        ctx.lineWidth = 2.4 * (view.scale / 25);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  // Sweep sparkle: ice crystals kicked up by the brooms.
  if (ui && ui.particles) {
    for (const p of ui.particles) {
      const s = worldToScreen(view, p.x, p.y);
      ctx.fillStyle = `rgba(255,255,255,${p.life * 0.85})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawPredictedPath(ctx, view, path) {
  if (!path || path.length < 2) return;
  ctx.save();
  for (let i = 0; i < path.length; i += 2) {
    const s = worldToScreen(view, path[i].x, path[i].y);
    const t = i / path.length;
    ctx.fillStyle = `rgba(16,34,46,${0.25 + t * 0.55})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.2 + t * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const end = worldToScreen(view, path[path.length - 1].x, path[path.length - 1].y);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(end.x, end.y, SHEET.stoneRadius * view.scale * 1.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawStones(ctx, view, match, ui) {
  if (!match) return;
  const counting = ui && ui.countingIds ? ui.countingIds : new Set();
  const sorted = [...match.stones].filter((s) => s.live).sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, view, stone, counting.has(stone.id), ui && ui.shotId === stone.id);
  // The stone about to be thrown, resting in the hack during the aim.
  if (ui && ui.phase === 'aim' && ui.throwTeam >= 0) {
    const ghost = { x: SHEET.hackX, y: 0, team: ui.throwTeam, angle: ui.aimSpin * 0.6, id: -9 };
    drawStone(ctx, view, ghost, false, false);
  }
}

export function drawStone(ctx, view, stone, counting, isShot) {
  const team = TEAMS[stone.team];
  const s = worldToScreen(view, stone.x, stone.y);
  const r = Math.max(9, SHEET.stoneRadius * view.scale * 1.28);
  ctx.save();
  ctx.fillStyle = 'rgba(16,34,46,0.28)';
  ctx.beginPath();
  ctx.ellipse(s.x + 2.5, s.y + 4, r * 0.98, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.15, s.x, s.y, r);
  body.addColorStop(0, '#8fa5b3');
  body.addColorStop(0.55, '#5d7484');
  body.addColorStop(1, '#33485a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,46,0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Coloured handle plate with the team's initial, turning as it curls.
  ctx.fillStyle = team.stone;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.stoneDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  const hx = Math.cos(stone.angle || 0) * r * 0.34;
  const hy = Math.sin(stone.angle || 0) * r * 0.34;
  ctx.strokeStyle = team.stoneLight;
  ctx.lineWidth = Math.max(2.4, r * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - hx, s.y - hy);
  ctx.lineTo(s.x + hx, s.y + hy);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  if (counting || isShot) {
    ctx.strokeStyle = isShot ? PALETTE.amber : 'rgba(47,208,140,0.9)';
    ctx.lineWidth = isShot ? 3.4 : 2.4;
    ctx.setLineDash(isShot ? [] : [5, 4]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

// Two sweepers flank the running stone, brooms scrubbing the ice ahead of
// it. They only appear while the stone travels, like a broadcast cutaway.
function drawSweepers(ctx, view, match, ui) {
  if (!match || !ui || ui.phase !== 'sliding' || !ui.activeStone) return;
  const stone = ui.activeStone;
  if (!stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.4) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const team = TEAMS[stone.team];
  const scrub = Math.sin(ui.time * 22) * 0.16 * (0.4 + (ui.sweeping || 0));
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 0.85 - uy * side * 0.72;
    const by = stone.y + uy * 0.85 + ux * side * 0.72;
    const brush = worldToScreen(view, bx + ux * scrub, by + uy * scrub);
    const bodyPos = worldToScreen(view, bx - ux * 0.55 - uy * side * 0.25, by - uy * 0.55 + ux * side * 0.25);
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyPos.x, bodyPos.y);
    ctx.lineTo(brush.x, brush.y);
    ctx.stroke();
    ctx.fillStyle = team.stone;
    ctx.save();
    ctx.translate(brush.x, brush.y);
    ctx.rotate(Math.atan2(uy, ux) + side * 0.5);
    roundRect(ctx, -11, -4, 22, 8, 3);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = team.cloth;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y, Math.max(7, view.scale * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 2, Math.max(4, view.scale * 0.17), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.stoneDark;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 4, Math.max(4, view.scale * 0.17), Math.PI, Math.PI * 2);
    ctx.fill();
  }
}

function drawThrower(ctx, view, match, ui) {
  if (!ui || ui.throwTeam < 0) return;
  if (ui.phase !== 'aim' && ui.phase !== 'sliding') return;
  const team = TEAMS[ui.throwTeam];
  const s = worldToScreen(view, SHEET.hackX - 1.05, 1.15);
  ctx.fillStyle = team.cloth;
  ctx.beginPath();
  ctx.arc(s.x, s.y, Math.max(8, view.scale * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(s.x, s.y - 3, Math.max(4.5, view.scale * 0.19), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.stoneDark;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 5, Math.max(4.5, view.scale * 0.19), Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawSheetLabels(ctx, view) {
  ctx.fillStyle = 'rgba(16,34,46,0.72)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const labels = [
    [SHEET.hackX, 'HACK'],
    [SHEET.hogLineX, 'HOG LINE'],
    [SHEET.guardZoneX + 1.1, 'GUARD ZONE'],
    [SHEET.houseX, 'HOUSE'],
  ];
  for (const [wx, text] of labels) {
    const s = worldToScreen(view, wx, 0);
    ctx.fillText(text, s.x, view.y + 32);
  }
}

// Broadcast inset: the house at three times the size, stones ringed the
// same way, so counting stones can be read at a glance.
export function drawHouseCloseUp(ctx, rect, match, ui) {
  const view = houseView(rect);
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.clip();
  ctx.fillStyle = PALETTE.ice;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = 'rgba(91,147,184,0.16)';
  for (const p of PEBBLES) {
    const s = worldToScreen(view, p.x, p.y);
    if (s.x < rect.x || s.x > rect.x + rect.w || s.y < rect.y || s.y > rect.y + rect.h) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLines(ctx, { ...view, y: rect.y - 16, h: rect.h + 32 });
  drawHouse(ctx, view);
  if (match) {
    drawBrushTrails(ctx, view, match, ui);
    const counting = ui && ui.countingIds ? ui.countingIds : new Set();
    for (const stone of match.stones.filter((s) => s.live)) {
      drawStone(ctx, view, stone, counting.has(stone.id), ui && ui.shotId === stone.id);
    }
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.boardTrim;
  ctx.lineWidth = 3;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, rect.x + 8, rect.y + 8, 104, 24, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOUSE CAM', rect.x + 18, rect.y + 25);
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
