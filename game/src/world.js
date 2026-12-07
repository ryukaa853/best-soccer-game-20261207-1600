// Kickoff Clash — the match state: who is where, what the score is, what
// phase the match is in. No drawing and no input here, just the world.

import {
  BALL_R,
  GOAL_MOUTH,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  TEAM_AWAY,
  TEAM_HOME,
  TEAM_SIZE,
} from './config.js';
import { makeCrowd, makeRng } from './random.js';

// Match phases. menu -> playing -> (goal banner) -> playing -> fulltime.
export const PHASE = {
  MENU: 'menu',
  PLAYING: 'playing',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

const HOME_NUMBERS = [1, 4, 7, 9, 11];
const AWAY_NUMBERS = [1, 3, 6, 8, 10];
const HOME_NAMES = ['Mara', 'Iko', 'Danu', 'Sari', 'Bimo'];
const AWAY_NAMES = ['Raka', 'Tono', 'Lila', 'Gilang', 'Nadia'];

// Formation spots, in fractions of the pitch, from each team's own goal.
// Index 0 is the goalkeeper; the rest are outfield players.
const SPOTS = [
  { x: 0.05, y: 0.5 },
  { x: 0.28, y: 0.24 },
  { x: 0.28, y: 0.76 },
  { x: 0.55, y: 0.38 },
  { x: 0.55, y: 0.62 },
];

function makePlayer(team, index, x, y) {
  return {
    team,
    index,
    number: team.key === 'home' ? HOME_NUMBERS[index] : AWAY_NUMBERS[index],
    name: team.key === 'home' ? HOME_NAMES[index] : AWAY_NAMES[index],
    role: index === 0 ? 'GK' : index < 3 ? 'DEF' : 'FWD',
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team.key === 'home' ? 0 : Math.PI, // home attacks right
    stamina: 100,
    sprinting: false,
    tackleAt: 0, // last steal attempt, in match time
    hasBall: false,
    kickCooldown: 0,
    supportX: x,
    supportY: y,
  };
}

function lineUp(team, attackRight) {
  const players = [];
  for (let i = 0; i < TEAM_SIZE; i += 1) {
    const spot = SPOTS[i];
    const fx = attackRight ? spot.x : 1 - spot.x;
    const x = PITCH.x + fx * PITCH.w;
    const y = PITCH.y + spot.y * PITCH.h;
    players.push(makePlayer(team, i, x, y));
  }
  return players;
}

export function createMatch(seed) {
  const rng = makeRng(seed);
  const match = {
    seed,
    rng,
    phase: PHASE.MENU,
    phaseAt: 0, // match-clock time when the current phase began
    timeLeft: MATCH_SECONDS,
    elapsed: 0, // seconds of play since kickoff
    scoreHome: 0,
    scoreAway: 0,
    goalBanner: null, // { team, text, until } while a goal is celebrated
    lastScorer: null,
    home: lineUp(TEAM_HOME, true),
    away: lineUp(TEAM_AWAY, false),
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: PITCH.y + PITCH.h / 2,
      vx: 0,
      vy: 0,
      z: 0, // height above the ground: a shot rises
      vz: 0,
      owner: null, // the player dribbling it, or null when loose
      lastTouch: null,
      looseAt: 0, // match time the ball last became loose (keeper reaction)
    },
    controlled: null, // the home player the human drives
    crowd: makeCrowd(rng, 220),
    cheer: 0, // 0..1 crowd excitement, decays after a goal
    confetti: [], // { x, y, vx, vy, color, life }
    shotCharge: 0, // 0..1 while Space is held
    shotCharging: false,
    message: null, // transient centre text, e.g. "FULL TIME"
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
  };
  match.controlled = nearestToBall(match.home, match.ball);
  return match;
}

// The home player nearest the ball is the one the human drives. Called on
// kickoff and whenever possession changes hands.
export function nearestToBall(players, ball) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = (p.x - ball.x) ** 2 + (p.y - ball.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL_MOUTH / 2, bottom: cy + GOAL_MOUTH / 2, cy };
}

// Put everyone back on their spots for a kickoff. The team that conceded
// kicks off: their striker takes the ball at the centre spot.
export function resetKickoff(match, kickingOffHome) {
  const home = lineUp(TEAM_HOME, true);
  const away = lineUp(TEAM_AWAY, false);
  for (let i = 0; i < TEAM_SIZE; i += 1) {
    Object.assign(match.home[i], home[i], { vx: 0, vy: 0, stamina: Math.max(match.home[i].stamina, 60) });
    Object.assign(match.away[i], away[i], { vx: 0, vy: 0, stamina: Math.max(match.away[i].stamina, 60) });
  }
  const kickTaker = kickingOffHome ? match.home[4] : match.away[4];
  match.ball.x = PITCH.x + PITCH.w / 2;
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = kickTaker;
  match.ball.lastTouch = kickTaker;
  kickTaker.hasBall = true;
  kickTaker.x = match.ball.x - (kickingOffHome ? PLAYER_R + BALL_R + 2 : -(PLAYER_R + BALL_R + 2));
  kickTaker.y = match.ball.y;
  match.controlled = nearestToBall(match.home, match.ball);
  match.shotCharge = 0;
  match.shotCharging = false;
}

export function isGoalkeeper(player) {
  return player.index === 0;
}

export function opponentsOf(match, teamKey) {
  return teamKey === 'home' ? match.away : match.home;
}

export function teammatesOf(match, player) {
  return player.team.key === 'home' ? match.home : match.away;
}

export function goalCenterX(teamKey) {
  // The x of the goal line each team defends: home defends the left goal.
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

export function attackDirection(player) {
  // +1 means the player attacks toward the right-hand goal.
  return player.team.key === 'home' ? 1 : -1;
}
