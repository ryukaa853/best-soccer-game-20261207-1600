// Kickoff Clash — screenshot scenes. `?shot=start|play|goal|end&seed=N`
// freezes the game into a deterministic frame the maker can capture: the
// same seed always renders the same picture. The live game never uses it.

import { MATCH_SECONDS, PITCH, PLAYER_R } from './config.js';
import { PHASE, resetKickoff } from './world.js';
import { applyGoal, spawnConfetti } from './physics.js';

// Place the players in a lively mid-match shape instead of the kickoff
// formation: attackers pushed up, a defender tracking back, the keeper set.
function scatterForPlay(match) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const home = match.home;
  const away = match.away;
  const put = (p, x, y) => {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
  };
  put(home[0], PITCH.x + 46, cy - 30);
  put(home[1], cx - 260, PITCH.y + 120);
  put(home[2], cx - 180, PITCH.y + PITCH.h - 110);
  put(home[3], cx - 40, PITCH.y + 150);
  put(home[4], cx + 60, PITCH.y + PITCH.h - 170);
  put(away[0], PITCH.x + PITCH.w - 46, cy + 40);
  put(away[1], cx + 240, PITCH.y + 110);
  put(away[2], cx + 150, PITCH.y + PITCH.h - 120);
  put(away[3], cx + 20, PITCH.y + 130);
  put(away[4], cx + 130, PITCH.y + PITCH.h - 200);
  for (const p of [...home, ...away]) p.facing = p.team.key === 'home' ? 0 : Math.PI;
  // The ball is loose mid-pass, flying toward the home striker.
  match.ball.owner = null;
  match.ball.x = cx - 10;
  match.ball.y = cy - 40;
  match.ball.vx = 320;
  match.ball.vy = -60;
  match.ball.z = 12;
  match.ball.vz = 60;
  match.ball.lastTouch = home[3];
  match.controlled = home[3];
  home[3].facing = Math.atan2(-60, 320);
}

export function shotState(match, params) {
  const shot = params.get('shot') || 'start';
  const seed = Number(params.get('seed') || '1') || 1;
  match.seed = seed;
  if (shot === 'start') {
    resetKickoff(match, true);
    match.phase = PHASE.MENU;
    match.timeLeft = MATCH_SECONDS;
    return { frozen: true, t: 1.2 };
  }
  if (shot === 'play') {
    resetKickoff(match, true);
    scatterForPlay(match);
    match.phase = PHASE.PLAYING;
    match.timeLeft = 72; // 1:12 left, mid-match
    match.elapsed = MATCH_SECONDS - 72;
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.cheer = 0.4;
    return { frozen: true, t: 2.0 };
  }
  if (shot === 'goal') {
    resetKickoff(match, true);
    scatterForPlay(match);
    match.phase = PHASE.GOAL;
    match.timeLeft = 45;
    match.elapsed = MATCH_SECONDS - 45;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.ball.lastTouch = match.home[4];
    match.lastScorer = match.home[4];
    match.goalBanner = { team: 'home', text: 'GOAL! AZURE STRIKERS', until: match.elapsed + 2.2 };
    match.cheer = 1;
    // The ball sits in the back of the net; confetti mid-burst.
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.w - 8;
    match.ball.y = PITCH.y + PITCH.h / 2 - 20;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.z = 0;
    spawnConfetti(match, 'home');
    for (const c of match.confetti) {
      c.x += c.vx * 0.55;
      c.y += c.vy * 0.55;
      c.life -= 0.55;
    }
    return { frozen: true, t: 2.6 };
  }
  // 'end': the full-time whistle has gone, home ahead by one.
  resetKickoff(match, true);
  scatterForPlay(match);
  match.phase = PHASE.FULLTIME;
  match.timeLeft = 0;
  match.elapsed = MATCH_SECONDS;
  match.scoreHome = 3;
  match.scoreAway = 2;
  match.stats.homeShots = 11;
  match.stats.awayShots = 8;
  match.stats.homePasses = 24;
  match.stats.awayPasses = 19;
  match.cheer = 0.6;
  return { frozen: true, t: 3.1 };
}

export { PLAYER_R };
