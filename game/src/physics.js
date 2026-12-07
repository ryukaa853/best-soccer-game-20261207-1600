// Kickoff Clash — the physics step: players run, the ball rolls and flies,
// tackles steal it, shots rise, and a ball over the line is a goal.
// Pure numbers in, numbers out; rendering never leaks in here.

import {
  ACCEL,
  BALL_FRICTION,
  BALL_MAX_SPEED,
  BALL_R,
  DRIBBLE_PUSH,
  GOAL_DEPTH,
  GOAL_MOUTH,
  LOW_STAMINA,
  PITCH,
  PLAYER_R,
  SPRINT_DRAIN,
  SPRINT_SPEED,
  STAMINA_REGEN,
  TACKLE_COOLDOWN,
  TACKLE_RANGE,
  WALK_SPEED,
} from './config.js';
import { goalMouthY, isGoalkeeper, nearestToBall, opponentsOf, PHASE } from './world.js';

const GRAVITY = 520; // px/s^2 pulling a rising ball back down

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Move one player toward a desired velocity, with acceleration and stamina.
// Returns nothing; mutates the player.
export function movePlayer(player, wantX, wantY, sprint, dt) {
  const speed = wantX === 0 && wantY === 0 ? 0 : 1;
  if (speed === 0) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const len = Math.hypot(wantX, wantY);
    const gassed = player.stamina < LOW_STAMINA;
    let top = sprint && !gassed ? SPRINT_SPEED : WALK_SPEED;
    if (gassed) top *= 0.82;
    const tx = (wantX / len) * top;
    const ty = (wantY / len) * top;
    player.vx += clamp(tx - player.vx, -ACCEL * dt, ACCEL * dt);
    player.vy += clamp(ty - player.vy, -ACCEL * dt, ACCEL * dt);
    player.facing = Math.atan2(ty, tx);
    player.sprinting = sprint && !gassed;
    if (player.sprinting) {
      player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
    }
  }
  if (!player.sprinting) {
    player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
  }
  player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

// Keep players from standing inside each other: a soft push apart.
function separatePlayers(all) {
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Give the ball to a player: it sticks to their feet while they dribble.
export function giveBall(match, player) {
  if (match.ball.owner) match.ball.owner.hasBall = false;
  match.ball.owner = player;
  match.ball.lastTouch = player;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  player.hasBall = true;
  if (player.team.key === 'home') match.controlled = player;
}

// Kick the ball loose in a direction, with speed and optional lift.
// A lifted ball (z > 0) sails over players and the keeper's gloves.
export function kickBall(match, from, angle, speed, lift) {
  if (from) from.hasBall = false;
  match.ball.owner = null;
  match.ball.vx = Math.cos(angle) * speed;
  match.ball.vy = Math.sin(angle) * speed;
  match.ball.z = 0;
  match.ball.vz = lift;
  match.ball.lastTouch = from;
  match.ball.looseAt = match.elapsed;
  if (from) from.kickCooldown = 0.25;
}

// A defender close to the dribbler can steal the ball, on a cooldown so a
// tackle is a decision, not a magnet.
export function tryTackle(match, defender, now) {
  const ball = match.ball;
  if (!ball.owner || ball.owner.team.key === defender.team.key) return false;
  if (now - defender.tackleAt < TACKLE_COOLDOWN) return false;
  if (defender.kickCooldown > 0) return false;
  if (dist(defender.x, defender.y, ball.x, ball.y) > TACKLE_RANGE + BALL_R) return false;
  defender.tackleAt = now;
  giveBall(match, defender);
  return true;
}

// Step the loose ball: roll, friction, lift, and the boards. Street rules:
// the ball bounces off the touchlines and the wall behind each goal, and
// only the open mouth of a goal lets it in.
function stepBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * (PLAYER_R + BALL_R + 1);
    ball.y = o.y + Math.sin(o.facing) * (PLAYER_R + BALL_R + 1);
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(BALL_FRICTION, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  // Left goal line.
  if (ball.x - BALL_R <= PITCH.x) {
    if (inMouth && ball.z < 26) return 'away'; // into the left goal: away scores
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  // Right goal line.
  if (ball.x + BALL_R >= PITCH.x + PITCH.w) {
    if (inMouth && ball.z < 26) return 'home'; // into the right goal: home scores
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  if (ball.y - BALL_R <= PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL_R >= PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  return null;
}

// A loose ball rolling into a player is trapped — unless it is flying high
// over their head (z above the trap height). A goalkeeper reaches higher:
// it parries a fast shot even while the ball is still in the air.
function trapLooseBall(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  const all = [...match.home, ...match.away];
  for (const p of all) {
    if (p.kickCooldown > 0) continue;
    // A goalkeeper covers more ground than an outfielder: gloves out.
    const reach = isGoalkeeper(p) ? 30 : PLAYER_R + BALL_R + 2;
    if (dist(p.x, p.y, ball.x, ball.y) >= reach) continue;
    if (isGoalkeeper(p)) {
      if (ball.z > 30) continue; // even the keeper cannot reach that high
      // A goalkeeper parries a fast shot instead of trapping it: the ball
      // spills loose in a random-ish direction, never straight back in.
      if (speed > 320) {
        const spread = (p.team.key === 'home' ? 0 : Math.PI) + (match.rng() - 0.5) * 1.6;
        ball.vx = Math.cos(spread) * 260;
        ball.vy = Math.sin(spread) * 260;
        ball.vz = 140;
        p.kickCooldown = 0.4;
        match.cheer = Math.min(1, match.cheer + 0.35);
        return;
      }
      if (ball.z > 18) continue; // a high ball sails over the keeper's gloves
      giveBall(match, p);
      return;
    }
    if (ball.z > 18) continue;
    giveBall(match, p);
    return;
  }
}

// One fixed step of the match. Returns 'home' | 'away' when a goal is
// scored this step, otherwise null. The caller owns the clock and phases.
export function stepMatch(match, dt, now) {
  const all = [...match.home, ...match.away];
  // Dribbling: the ball is nudged ahead of its owner's feet.
  if (match.ball.owner) {
    const o = match.ball.owner;
    const sp = Math.hypot(o.vx, o.vy);
    if (sp > 40) {
      match.ball.x = o.x + (o.vx / sp) * (PLAYER_R + BALL_R + 1) + (o.vx / sp) * DRIBBLE_PUSH * dt * 8;
      match.ball.y = o.y + (o.vy / sp) * (PLAYER_R + BALL_R + 1) + (o.vy / sp) * DRIBBLE_PUSH * dt * 8;
    }
  }
  separatePlayers(all);
  const goal = stepBall(match, dt);
  if (goal) return goal;
  trapLooseBall(match);
  // Tackles: every defender near the dribbler gets a chance.
  if (match.ball.owner) {
    const foes = opponentsOf(match, match.ball.owner.team.key);
    for (const foe of foes) {
      if (tryTackle(match, foe, now)) break;
    }
  }
  match.cheer = Math.max(0, match.cheer - dt * 0.25);
  return null;
}

// After a goal the conceding team kicks off again; the scorer is whoever
// last touched the ball, for the banner.
export function applyGoal(match, scoringTeam) {
  if (scoringTeam === 'home') {
    match.scoreHome += 1;
  } else {
    match.scoreAway += 1;
  }
  match.lastScorer = match.ball.lastTouch;
  match.cheer = 1;
  match.phase = PHASE.GOAL;
  match.phaseAt = match.elapsed;
  match.goalBanner = {
    team: scoringTeam,
    text: scoringTeam === 'home' ? 'GOAL! AZURE STRIKERS' : 'GOAL! CRIMSON ROVERS',
    until: match.elapsed + 2.2,
  };
  spawnConfetti(match, scoringTeam);
  return match.goalBanner;
}

export function spawnConfetti(match, scoringTeam) {
  const colors = scoringTeam === 'home'
    ? ['#2f7fe0', '#bfe0ff', '#ffd75e', '#ffffff']
    : ['#d8402e', '#ffd2c8', '#ffd75e', '#ffffff'];
  const cx = scoringTeam === 'home' ? PITCH.x + PITCH.w - 30 : PITCH.x + 30;
  const cy = PITCH.y + PITCH.h / 2;
  for (let i = 0; i < 90; i += 1) {
    const a = match.rng() * Math.PI * 2;
    const sp = 60 + match.rng() * 260;
    match.confetti.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      color: colors[i % colors.length],
      life: 1.2 + match.rng() * 0.9,
      size: 3 + match.rng() * 4,
    });
  }
}

export function stepConfetti(match, dt) {
  for (const c of match.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 300 * dt;
    c.vx *= 0.99;
    c.life -= dt;
  }
  match.confetti = match.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.h + 60);
}

export { GOAL_MOUTH, GOAL_DEPTH, nearestToBall };
