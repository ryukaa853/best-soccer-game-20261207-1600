// Kickoff Clash — the brains. Three jobs: the away team plays to win, the
// home teammates who are not under human control support the play, and both
// goalkeepers guard their line. Every decision here is a small readable rule.

import {
  AI_PASS_RANGE,
  AI_SHOOT_RANGE,
  BALL_R,
  GOAL_MOUTH,
  KICK_SPEED,
  PASS_SPEED,
  PITCH,
  PLAYER_R,
  SHOT_SPEED_MAX,
  SHOT_SPEED_MIN,
} from './config.js';
import { attackDirection, goalCenterX, goalMouthY, isGoalkeeper } from './world.js';
import { kickBall, movePlayer } from './physics.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Where a team's goalkeeper should stand: on its line, shadowing the ball.
export function keeperSpot(player, ball) {
  const ownGoalX = goalCenterX(player.team.key);
  const dir = player.team.key === 'home' ? 1 : -1; // step out of the goal
  const cy = PITCH.y + PITCH.h / 2;
  const ballPull = clamp((ball.y - cy) / (PITCH.h / 2), -1, 1) * (GOAL_MOUTH / 2 - 14);
  const out = ball.owner === player ? 26 : 14;
  return { x: ownGoalX + dir * out, y: cy + ballPull * 0.7 };
}

// Pick the best pass: the teammate furthest upfield who is open (no
// opponent within a lane of the pass) and inside range.
export function choosePass(match, passer) {
  const mates = (passer.team.key === 'home' ? match.home : match.away)
    .filter((p) => p !== passer && !isGoalkeeper(p));
  const foes = passer.team.key === 'home' ? match.away : match.home;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d > AI_PASS_RANGE || d < 40) continue;
    // Is the lane clear? An opponent near the segment blocks the pass.
    let blocked = false;
    for (const foe of foes) {
      const t = clamp(
        ((foe.x - passer.x) * (mate.x - passer.x) + (foe.y - passer.y) * (mate.y - passer.y)) / (d * d),
        0,
        1,
      );
      const px = passer.x + (mate.x - passer.x) * t;
      const py = passer.y + (mate.y - passer.y) * t;
      if (dist(foe.x, foe.y, px, py) < 34) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    // Prefer a teammate ahead of the ball, toward the attack.
    const dir = attackDirection(passer);
    const progress = (mate.x - passer.x) * dir;
    const score = progress * 1.4 - d * 0.4 + (mate.role === 'FWD' ? 30 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Shoot at the far corner of the goal the passer attacks. Returns the angle
// and speed; a longer shot is hit harder and lifted so it rises. No finish
// is perfect: the aim wobbles more the further out the shot is taken from.
export function aimShot(match, shooter) {
  const dir = attackDirection(shooter);
  const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const mouth = goalMouthY();
  const farCorner = shooter.y < mouth.cy ? mouth.bottom - 12 : mouth.top + 12;
  const d = dist(shooter.x, shooter.y, goalX, farCorner);
  const wobble = (match.rng() - 0.5) * (24 + d * 0.12);
  const targetY = farCorner + wobble;
  const angle = Math.atan2(targetY - shooter.y, goalX - shooter.x);
  const speed = clamp(SHOT_SPEED_MIN + d * 0.9, SHOT_SPEED_MIN, SHOT_SPEED_MAX);
  const lift = d > 220 ? 170 : 60;
  return { angle, speed, lift, distance: d };
}

// One AI decision for a player who has the ball: shoot when close, pass
// when pressed, otherwise dribble upfield. Called every frame; the player
// only acts when its kick cooldown has cleared.
export function aiWithBall(match, player, dt, now) {
  if (player.kickCooldown > 0) return;
  const dir = attackDirection(player);
  const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const dGoal = dist(player.x, player.y, goalX, PITCH.y + PITCH.h / 2);
  const foes = player.team.key === 'home' ? match.away : match.home;
  const nearestFoe = Math.min(...foes.map((f) => dist(player.x, player.y, f.x, f.y)));

  if (dGoal < AI_SHOOT_RANGE) {
    const shot = aimShot(match, player);
    kickBall(match, player, shot.angle, shot.speed, shot.lift);
    if (player.team.key === 'home') match.stats.homeShots += 1;
    else match.stats.awayShots += 1;
    return;
  }
  if (nearestFoe < 52) {
    const mate = choosePass(match, player);
    if (mate) {
      const angle = Math.atan2(mate.y - player.y, mate.x - player.x);
      const d = dist(player.x, player.y, mate.x, mate.y);
      kickBall(match, player, angle, PASS_SPEED + d * 0.25, 0);
      if (player.team.key === 'home') match.stats.homePasses += 1;
      else match.stats.awayPasses += 1;
      return;
    }
  }
  // Dribble: push upfield, steering away from the nearest opponent.
  let mx = dir;
  let my = 0;
  const foe = foes.reduce((a, b) =>
    (dist(player.x, player.y, a.x, a.y) < dist(player.x, player.y, b.x, b.y) ? a : b));
  const fd = dist(player.x, player.y, foe.x, foe.y);
  if (fd < 90) {
    const push = (90 - fd) / 90;
    mx += ((player.x - foe.x) / fd) * push * 1.4;
    my += ((player.y - foe.y) / fd) * push * 1.4;
  }
  // Stay inside the pitch and drift toward the open half.
  if (player.y < PITCH.y + 70) my += 0.5;
  if (player.y > PITCH.y + PITCH.h - 70) my -= 0.5;
  movePlayer(player, mx, my, fd > 120, dt);
}

// One AI step for a player without the ball.
export function aiWithoutBall(match, player, dt, now) {
  const ball = match.ball;
  const hasBall = ball.owner;
  const myTeamHasIt = hasBall && hasBall.team.key === player.team.key;
  const dir = attackDirection(player);

  if (isGoalkeeper(player)) {
    const ownGoalX = goalCenterX(player.team.key);
    const dir = player.team.key === 'home' ? 1 : -1;
    const mouth = goalMouthY();
    // A shot flying at the goal: cut to where it will cross the line. The
    // keeper reads the shot, not the future: the guess wobbles, a dive is a
    // committed lunge at a fixed pace (not a sprint), and it takes a beat
    // to react — a well-placed shot beats it.
    if (!hasBall && Math.hypot(ball.vx, ball.vy) > 150) {
      const towardGoal = player.team.key === 'home' ? ball.vx < 0 : ball.vx > 0;
      const reacted = now - (ball.looseAt || 0) > 0.2;
      if (towardGoal && Math.abs(ball.vx) > 40 && reacted) {
        const t = (ownGoalX - ball.x) / ball.vx;
        if (t > 0 && t < 1.2) {
          const guess = (match.rng() - 0.5) * 60;
          const predY = clamp(ball.y + ball.vy * t + guess, mouth.top + 8, mouth.bottom - 8);
          // Lunge: 130 px/s toward the guessed crossing point, no faster.
          player.y += clamp(predY - player.y, -130 * dt, 130 * dt);
          player.x += clamp(ownGoalX + dir * 16 - player.x, -130 * dt, 130 * dt);
          player.facing = dir > 0 ? 0 : Math.PI;
          return;
        }
      }
    }
    // An attacker carrying the ball near the goal: hold the middle of the
    // mouth, shaded a little toward the ball, so either corner is a dive
    // away — never stand on the carrier's line, or the far corner is open.
    if (hasBall && ball.owner.team.key !== player.team.key) {
      const dGoal = dist(ball.owner.x, ball.owner.y, ownGoalX, PITCH.y + PITCH.h / 2);
      if (dGoal < 340) {
        const cy = PITCH.y + PITCH.h / 2;
        const lineY = clamp(cy + (ball.owner.y - cy) * 0.25, mouth.top + 10, mouth.bottom - 10);
        movePlayer(player, ownGoalX + dir * 16 - player.x, lineY - player.y, true, dt);
        return;
      }
    }
    const spot = keeperSpot(player, ball);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    // Rush out only when the loose ball is right in front of the goal.
    if (!hasBall && dist(ball.x, ball.y, goalCenterX(player.team.key), PITCH.y + PITCH.h / 2) < 130) {
      movePlayer(player, ball.x - player.x, ball.y - player.y, true, dt);
    } else if (Math.hypot(dx, dy) > 4) {
      movePlayer(player, dx, dy, false, dt);
    } else {
      movePlayer(player, 0, 0, false, dt);
    }
    return;
  }

  if (!hasBall) {
    // Loose ball: the closest two outfielders chase it, the rest hold shape.
    const mates = (player.team.key === 'home' ? match.home : match.away)
      .filter((p) => !isGoalkeeper(p));
    const sorted = [...mates].sort((a, b) =>
      dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const chasing = sorted[0] === player || sorted[1] === player;
    if (chasing) {
      movePlayer(player, ball.x - player.x, ball.y - player.y, true, dt);
    } else {
      holdShape(match, player, dt);
    }
    return;
  }

  if (myTeamHasIt) {
    // Support: spread out ahead of the ball carrier, offering a passing lane.
    const carrier = ball.owner;
    const laneX = carrier.x + dir * 170;
    const laneY = clamp(
      carrier.y + (player.index % 2 === 0 ? -110 : 110),
      PITCH.y + 40,
      PITCH.y + PITCH.h - 40,
    );
    const tx = player.role === 'FWD' ? laneX + dir * 90 : laneX;
    movePlayer(player, tx - player.x, laneY - player.y, false, dt);
    return;
  }

  // Defending: the nearest outfielder presses the carrier, the rest fall
  // back between the ball and their own goal.
  const mates = (player.team.key === 'home' ? match.home : match.away)
    .filter((p) => !isGoalkeeper(p));
  const sorted = [...mates].sort((a, b) =>
    dist(a.x, a.y, ball.owner.x, ball.owner.y) - dist(b.x, b.y, ball.owner.x, ball.owner.y));
  if (sorted[0] === player) {
    movePlayer(player, ball.owner.x - player.x, ball.owner.y - player.y, true, dt);
  } else {
    const ownGoalX = goalCenterX(player.team.key);
    const midX = (ball.owner.x + ownGoalX) / 2;
    const midY = (ball.owner.y + PITCH.y + PITCH.h / 2) / 2;
    movePlayer(player, midX - player.x, midY - player.y, false, dt);
  }
}

// Hold the team's shape: drift back to the player's home spot, shifted
// toward the ball so the team stays compact.
function holdShape(match, player, dt) {
  const dir = attackDirection(player);
  const spotX = PITCH.x + (player.index === 1 || player.index === 2 ? 0.28 : 0.55) * PITCH.w;
  const fx = dir > 0 ? spotX : PITCH.x + PITCH.w - (spotX - PITCH.x);
  const baseY = PITCH.y + (player.index % 2 === 0 ? 0.3 : 0.7) * PITCH.h;
  const pull = 0.25;
  const tx = fx + (match.ball.x - fx) * pull;
  const ty = baseY + (match.ball.y - baseY) * pull;
  movePlayer(player, tx - player.x, ty - player.y, false, dt);
}

export { KICK_SPEED, BALL_R, PLAYER_R };
