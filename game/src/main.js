// Kickoff Clash — the main loop. Owns the animation frame, the clock, the
// phases and the human player's actions; the rules live in physics.js and
// ai.js, the drawing in render.js.

import { CANVAS_H, CANVAS_W, MATCH_SECONDS, PASS_SPEED, PITCH, SHOT_CHARGE_MAX, SHOT_SPEED_MAX, SHOT_SPEED_MIN } from './config.js';
import { createMatch, PHASE, resetKickoff } from './world.js';
import { applyGoal, kickBall, movePlayer, stepConfetti, stepMatch } from './physics.js';
import { aiWithBall, aiWithoutBall, choosePass } from './ai.js';
import { createInput, endFrame, held, moveVector, wasPressed } from './input.js';
import { render } from './render.js';
import {
  createAudio,
  playGoalHorn,
  playKick,
  playPass,
  playWhistle,
  setCheerLevel,
  startCheer,
  stopCheer,
  toggleMute,
  unlockAudio,
} from './audio.js';
import { shotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || String(Date.now() % 100000)) || 1;

const match = createMatch(seed);
const input = createInput(canvas);
const audio = createAudio();

let frozen = null; // set by ?shot=: one deterministic frame, no loop
let lastNow = performance.now();
let pausedFrom = null;

if (params.has('shot')) {
  frozen = shotState(match, params);
  render(ctx, match, frozen.t);
} else {
  resetKickoff(match, true);
  requestAnimationFrame(frame);
}

function startMatch() {
  match.phase = PHASE.PLAYING;
  match.elapsed = 0;
  match.timeLeft = MATCH_SECONDS;
  playWhistle(audio, false);
  startCheer(audio);
}

function endMatch() {
  match.phase = PHASE.FULLTIME;
  playWhistle(audio, true);
  stopCheer(audio);
}

function humanShoot(power) {
  const player = match.controlled;
  if (!player || !match.ball.owner || match.ball.owner !== player) return;
  if (player.kickCooldown > 0) return;
  const dir = player.team.key === 'home' ? 1 : -1;
  const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const mouthY = PITCH.y + PITCH.h / 2;
  // Aim where the keeper is not. The old code always aimed at the far
  // corner, but that shot's path crosses the keeper's gloves: he stands
  // near the middle with a 30 px parry radius, so a far-corner shot from a
  // set keeper was parried from almost every spot. When the keeper holds
  // the middle, shoot to the corner on the shooter's own side — the path
  // stays clear of him; when he is shaded to one side, shoot to the
  // opposite corner.
  const keeper = match.away[0];
  const keeperShade = keeper.y - mouthY;
  let targetY;
  if (Math.abs(keeperShade) < 20) {
    targetY = player.y < mouthY ? mouthY - 58 : mouthY + 58;
  } else {
    targetY = keeperShade < 0 ? mouthY + 58 : mouthY - 58;
  }
  const angle = Math.atan2(targetY - player.y, goalX - player.x);
  const speed = SHOT_SPEED_MIN + (SHOT_SPEED_MAX - SHOT_SPEED_MIN) * power;
  // Lift is calibrated so a charged shot arrives at the line 18-26 px high:
  // over the keeper's gloves (it cannot trap above 18) but under the bar
  // (a ball over 26 at the line bounces off the back wall, not in). The old
  // 60 + power * 170 lift arrived at 34-44 px from normal shooting range,
  // so every charged shot sailed over the goal and could never score.
  const lift = 40 + power * 110;
  kickBall(match, player, angle, speed, lift);
  match.stats.homeShots += 1;
  playKick(audio, power > 0.5);
}

function humanPass(target) {
  const player = match.controlled;
  if (!player || !match.ball.owner || match.ball.owner !== player) return;
  if (player.kickCooldown > 0) return;
  // Click: pass toward the mouse. X: pass to the best open teammate.
  let angle;
  if (target) {
    angle = Math.atan2(target.y - player.y, target.x - player.x);
  } else {
    const mate = choosePass(match, player);
    if (!mate) return;
    angle = Math.atan2(mate.y - player.y, mate.x - player.x);
  }
  kickBall(match, player, angle, PASS_SPEED, 0);
  match.stats.homePasses += 1;
  playPass(audio);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  const t = now / 1000;

  // Global keys, in any phase.
  if (wasPressed(input, 'KeyM')) toggleMute(audio);
  if (wasPressed(input, 'Enter') || wasPressed(input, 'NumpadEnter')) {
    unlockAudio(audio);
    if (match.phase === PHASE.MENU) startMatch();
  }
  if (wasPressed(input, 'KeyR') && match.phase === PHASE.FULLTIME) {
    const fresh = createMatch((Date.now() % 100000) || 1);
    Object.assign(match, fresh);
    resetKickoff(match, true);
    match.phase = PHASE.MENU;
  }
  if (wasPressed(input, 'KeyP')) {
    if (match.phase === PHASE.PLAYING) {
      pausedFrom = PHASE.PLAYING;
      match.phase = PHASE.PAUSED;
    } else if (match.phase === PHASE.PAUSED) {
      match.phase = pausedFrom || PHASE.PLAYING;
    }
  }

  if (match.phase === PHASE.PLAYING) {
    match.elapsed += dt;
    match.timeLeft = Math.max(0, MATCH_SECONDS - match.elapsed);
    if (match.timeLeft <= 0) {
      endMatch();
    } else {
      updatePlay(dt, t);
    }
  } else if (match.phase === PHASE.GOAL) {
    stepConfetti(match, dt);
    if (match.elapsed >= (match.goalBanner?.until ?? 0)) {
      // The team that conceded kicks off.
      const concededHome = match.goalBanner.team === 'away';
      resetKickoff(match, concededHome);
      match.phase = PHASE.PLAYING;
    } else {
      match.elapsed += dt;
      match.timeLeft = Math.max(0, MATCH_SECONDS - match.elapsed);
    }
  } else if (match.phase === PHASE.FULLTIME || match.phase === PHASE.MENU || match.phase === PHASE.PAUSED) {
    stepConfetti(match, dt);
  }

  setCheerLevel(audio, match.cheer);
  render(ctx, match, t);
  endFrame(input);
  requestAnimationFrame(frame);
}

function updatePlay(dt, t) {
  // Human player: move, charge a shot, pass.
  const player = match.controlled;
  if (player) {
    const mv = moveVector(input);
    const sprint = held(input, 'ShiftLeft', 'ShiftRight');
    movePlayer(player, mv.x, mv.y, sprint, dt);
    if (match.ball.owner === player) {
      if (held(input, 'Space')) {
        match.shotCharging = true;
        match.shotCharge = Math.min(1, match.shotCharge + dt / SHOT_CHARGE_MAX);
      } else if (match.shotCharging) {
        humanShoot(match.shotCharge);
        match.shotCharging = false;
        match.shotCharge = 0;
      }
      if (wasPressed(input, 'KeyX')) humanPass(null);
      if (input.click) humanPass(input.click);
    } else {
      match.shotCharging = false;
      match.shotCharge = 0;
    }
  }

  // Everyone else thinks for themselves.
  for (const p of match.away) {
    if (match.ball.owner === p) aiWithBall(match, p, dt, match.elapsed);
    else aiWithoutBall(match, p, dt, match.elapsed);
  }
  for (const p of match.home) {
    if (p === match.controlled) continue;
    if (match.ball.owner === p) aiWithBall(match, p, dt, match.elapsed);
    else aiWithoutBall(match, p, dt, match.elapsed);
  }

  // The ball, the tackles and the goals.
  const goal = stepMatch(match, dt, match.elapsed);
  stepConfetti(match, dt);
  if (goal) {
    applyGoal(match, goal);
    playGoalHorn(audio);
    playWhistle(audio, false);
    startCheer(audio);
  }
  void t;
}

export { CANVAS_W, CANVAS_H };
