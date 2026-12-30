// Aiming input: the mouse sets the line, SPACE charges the weight, Q/E set
// the turn, 1/2/3 snap to a shot call. While the stone runs, holding the
// mouse or S sweeps. Pure mapping helpers live here; main.js owns state.

import { SHEET, SHOT_CALLS } from './config.js';
import { clamp } from './physics-stones.js';

export const AIM = {
  minWeight: 7.4,
  maxWeight: 14.6,
  chargeRate: 3.4, // m/s of weight per second held
  maxAngle: 0.085, // radians off centre the line can be set
};

export function createAim() {
  return {
    angle: -0.032, // compensates a standard in-turn draw to the button
    weight: SHOT_CALLS[1].weight,
    spin: 0.8,
    callId: 'draw',
    charging: false,
    chargeDir: 1,
  };
}

// Mouse position over the sheet becomes an aim angle: point where the stone
// should cross the far hog line, the way a skip holds a broom.
export function angleFromMouse(view, mouseX, mouseY) {
  const worldX = (mouseX - view.originX) / view.scale;
  const worldY = (view.centreY - mouseY) / view.scale;
  if (worldX < SHEET.hackX + 2) return null;
  const angle = Math.atan2(worldY, worldX - SHEET.hackX);
  return clamp(angle, -AIM.maxAngle, AIM.maxAngle);
}

export function applyShotCall(aim, callId) {
  const call = SHOT_CALLS.find((c) => c.id === callId);
  if (!call) return aim;
  aim.callId = call.id;
  aim.weight = call.weight;
  return aim;
}

export function callForWeight(weight) {
  let best = SHOT_CALLS[0];
  for (const call of SHOT_CALLS) {
    if (Math.abs(call.weight - weight) < Math.abs(best.weight - weight)) best = call;
  }
  return Math.abs(best.weight - weight) < 0.45 ? best.id : 'custom';
}

// Holding SPACE sweeps the weight up and down the meter (ping-pong), so a
// throw is timing, not a fixed menu pick. Releasing throws.
export function chargeWeight(aim, dt) {
  aim.weight += aim.chargeDir * AIM.chargeRate * dt;
  if (aim.weight >= AIM.maxWeight) { aim.weight = AIM.maxWeight; aim.chargeDir = -1; }
  if (aim.weight <= AIM.minWeight) { aim.weight = AIM.minWeight; aim.chargeDir = 1; }
  aim.callId = callForWeight(aim.weight);
  return aim;
}

export function turnHandle(aim, direction) {
  aim.spin = clamp(aim.spin + direction * 0.8, -0.8, 0.8);
  if (Math.abs(aim.spin) < 0.2) aim.spin = 0;
  return aim;
}

export function nudgeAim(aim, direction) {
  aim.angle = clamp(aim.angle + direction * 0.0016, -AIM.maxAngle, AIM.maxAngle);
  return aim;
}

// Sweep pressure builds while held and decays when released, so sweeping
// is a commitment the brush trail can show honestly.
export function updateSweep(current, held, dt) {
  const target = held ? 1 : 0;
  const rate = held ? 3.2 : 2.0;
  return clamp(current + (target - current) * Math.min(1, rate * dt), 0, 1);
}
