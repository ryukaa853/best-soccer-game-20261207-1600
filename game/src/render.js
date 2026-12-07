// Kickoff Clash — rendering. Everything the eye sees: the stands and crowd,
// the marked pitch, the goals and nets, the players and their kits, the ball
// with its shadow, and the scoreboard, clock and banners. No game logic here.

import {
  BALL_R,
  CANVAS_H,
  CANVAS_W,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PITCH,
  PLAYER_R,
} from './config.js';
import { goalMouthY, PHASE } from './world.js';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// The stands: a dark ring around the pitch with rows of fans. Fans bounce
// with the crowd's excitement; on a goal the whole stand erupts.
function drawCrowd(ctx, match, t) {
  const crowd = match.crowd;
  const excite = 0.25 + match.cheer * 0.75;
  let i = 0;
  // Top and bottom stands, four rows each.
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 44; col += 1) {
      const fan = crowd[i % crowd.length];
      i += 1;
      const x = 34 + col * 22 + (row % 2 === 0 ? 0 : 11);
      const bounce = Math.abs(Math.sin(t * fan.speed + fan.bob)) * fan.amp * excite;
      const yTop = 14 + row * 11 - bounce;
      const yBottom = CANVAS_H - 14 - row * 11 - bounce;
      ctx.fillStyle = fan.shirt;
      circle(ctx, x, yTop, 4.2);
      circle(ctx, x, yBottom, 4.2);
    }
  }
  // Left and right stands, three columns each.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 26; col += 1) {
      const fan = crowd[i % crowd.length];
      i += 1;
      const y = 78 + col * 20 + (row % 2 === 0 ? 0 : 10);
      const bounce = Math.abs(Math.sin(t * fan.speed + fan.bob)) * fan.amp * excite;
      const xLeft = 14 + row * 13 - bounce * 0.4;
      const xRight = CANVAS_W - 14 - row * 13 + bounce * 0.4;
      ctx.fillStyle = fan.shirt;
      circle(ctx, xLeft, y, 4.2);
      circle(ctx, xRight, y, 4.2);
    }
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mown stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2a9a4c' : '#238a40';
    ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
  }
  // Border.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  circle(ctx, x + w / 2, y + h / 2, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(bx, y + h / 2 - 110, dir * 120, 220);
    ctx.strokeRect(bx, y + h / 2 - 62, dir * 52, 124);
    ctx.beginPath();
    ctx.arc(bx + dir * 120, y + h / 2, 46, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    circle(ctx, bx + dir * 84, y + h / 2, 3);
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0],
    [x + w, y, Math.PI / 2],
    [x + w, y + h, Math.PI],
    [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const mouth = goalMouthY();
  const { x, y, w, h } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net pocket behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir < 0 ? -GOAL_DEPTH : 0), mouth.top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let ny = mouth.top + 12; ny < mouth.bottom; ny += 12) {
      ctx.beginPath();
      ctx.moveTo(gx + (dir < 0 ? -GOAL_DEPTH : 0), ny);
      ctx.lineTo(gx + (dir < 0 ? 0 : GOAL_DEPTH), ny);
      ctx.stroke();
    }
    for (let nx = 6; nx < GOAL_DEPTH; nx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * nx, mouth.top);
      ctx.lineTo(gx + dir * nx, mouth.bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    circle(ctx, gx, mouth.top, 4);
    circle(ctx, gx, mouth.bottom, 4);
  }
  void y;
  void h;
}

function drawPlayer(ctx, player, isControlled, t) {
  const kit = player.team.kit;
  const trim = player.team.trim;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER_R - 2, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (isControlled) {
    ctx.strokeStyle = `rgba(255,215,94,${0.65 + 0.35 * Math.sin(t * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_R + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit shirt with trim ring and skin head.
  ctx.fillStyle = kit;
  circle(ctx, player.x, player.y, PLAYER_R);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Direction tick: a small nose showing where the player faces.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_R + 3), player.y + Math.sin(player.facing) * (PLAYER_R + 3));
  ctx.stroke();
  // Head.
  ctx.fillStyle = player.team.skin;
  circle(ctx, player.x, player.y - 2, 5.5);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 7);
  // Stamina bar under a tired player.
  if (player.stamina < 40) {
    const bw = 26;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - bw / 2, player.y + PLAYER_R + 4, bw, 4);
    ctx.fillStyle = player.stamina < 25 ? '#ff5a4a' : '#ffd75e';
    ctx.fillRect(player.x - bw / 2, player.y + PLAYER_R + 4, bw * (player.stamina / 100), 4);
  }
}

function drawBall(ctx, ball) {
  const scale = 1 + ball.z / 260; // a rising ball looks bigger
  const shadowR = BALL_R * Math.max(0.4, 1 - ball.z / 300);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  circle(ctx, ball.x, by, BALL_R * scale);
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Classic pentagon patches.
  ctx.fillStyle = '#222222';
  circle(ctx, ball.x, by, 2.6 * scale);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    circle(ctx, ball.x + Math.cos(a) * 5 * scale, by + Math.sin(a) * 5 * scale, 1.4 * scale);
  }
}

function drawConfetti(ctx, match) {
  for (const c of match.confetti) {
    ctx.fillStyle = c.color;
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}
// Scoreboard and clock: a dark pill across the top centre of the pitch.
// Layout inside the pill, left to right: AZR, score, CRV, clock — spaced
// so no two items ever overlap.
export function drawScoreboard(ctx, match) {
  const cx = CANVAS_W / 2;
  const top = 8;
  ctx.fillStyle = 'rgba(6,20,12,0.88)';
  roundRect(ctx, cx - 230, top, 460, 44, 10);
  ctx.fill();
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6db7ff';
  ctx.fillText('AZR', cx - 190, top + 23);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.scoreHome}  -  ${match.scoreAway}`, cx - 30, top + 23);
  ctx.fillStyle = '#ff8a7a';
  ctx.fillText('CRV', cx + 105, top + 23);
  // The clock sits right-aligned at the pill's right end.
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd75e';
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${clockText(match.timeLeft)}`, cx + 215, top + 23);
  ctx.textAlign = 'center';
  // Shot-charge bar while the human holds Space.
  if (match.shotCharging && match.ball.owner === match.controlled) {
    const bw = 150;
    const bx = cx - bw / 2;
    const by = top + 52;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, bx - 4, by - 4, bw + 8, 16, 6);
    ctx.fill();
    const pct = Math.min(1, match.shotCharge);
    ctx.fillStyle = pct < 0.5 ? '#ffd75e' : pct < 0.85 ? '#ff9d3c' : '#ff5a4a';
    ctx.fillRect(bx, by, bw * pct, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('SHOT POWER', cx, by + 24);
  }
}

function banner(ctx, title, sub, color) {
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2 - 40;
  ctx.fillStyle = 'rgba(6,20,12,0.82)';
  roundRect(ctx, cx - 300, cy - 62, 600, 124, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 300, cy - 62, 600, 124, 16);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, cx, cy - 16);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(sub, cx, cy + 32);
  }
}

function panel(ctx, lines) {
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2;
  ctx.fillStyle = 'rgba(6,20,12,0.86)';
  roundRect(ctx, cx - 330, cy - 150, 660, 300, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 330, cy - 150, 660, 300, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = cy - 110;
  for (const line of lines) {
    ctx.fillStyle = line.color || '#ffffff';
    ctx.font = line.font || '17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(line.text, cx, y);
    y += line.gap || 30;
  }
}

export function drawMenu(ctx, match) {
  panel(ctx, [
    { text: 'KICKOFF CLASH', font: 'bold 40px "Trebuchet MS", Verdana, sans-serif', color: '#ffd75e', gap: 46 },
    { text: 'Azure Strikers  vs  Crimson Rovers  ·  2-minute match', color: '#cfe8d4', gap: 30 },
    { text: 'You drive the ringed blue player — the one nearest the ball.', gap: 28 },
    { text: 'WASD / arrows move · Shift sprint · Space shoot (hold to charge)', gap: 26 },
    { text: 'X pass to a teammate · Click passes toward the mouse', gap: 26 },
    { text: 'Win the match before the clock runs out.', color: '#9be08a', gap: 40 },
    { text: '— Press ENTER to kick off —', font: 'bold 19px "Trebuchet MS", Verdana, sans-serif', color: '#ffd75e' },
  ]);
}

export function drawFullTime(ctx, match) {
  const home = match.scoreHome;
  const away = match.scoreAway;
  const result = home > away ? 'AZURE STRIKERS WIN!' : away > home ? 'CRIMSON ROVERS WIN!' : 'IT ENDS ALL SQUARE!';
  const color = home > away ? '#6db7ff' : away > home ? '#ff8a7a' : '#ffd75e';
  panel(ctx, [
    { text: 'FULL TIME', font: 'bold 40px "Trebuchet MS", Verdana, sans-serif', color: '#ffd75e', gap: 44 },
    { text: `Azure Strikers  ${home}  –  ${away}  Crimson Rovers`, font: 'bold 24px "Trebuchet MS", Verdana, sans-serif', gap: 34 },
    { text: result, font: 'bold 22px "Trebuchet MS", Verdana, sans-serif', color, gap: 34 },
    { text: `Shots: AZR ${match.stats.homeShots} – ${match.stats.awayShots} CRV   ·   Passes: AZR ${match.stats.homePasses} – ${match.stats.awayPasses} CRV`, color: '#cfe8d4', gap: 40 },
    { text: '— Press R for a rematch —', font: 'bold 18px "Trebuchet MS", Verdana, sans-serif', color: '#ffd75e' },
  ]);
}

// The one entry point: draw the whole frame for the match's current phase.
export function render(ctx, match, t) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // Arena floor.
  ctx.fillStyle = '#123324';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, match, t);
  drawPitch(ctx);
  drawGoals(ctx);

  // Players, sorted so the ball is drawn after them when it is loose.
  const all = [...match.home, ...match.away].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, p, p === match.controlled && match.phase !== PHASE.MENU, t);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);

  // Overlays by phase.
  if (match.phase === PHASE.PLAYING || match.phase === PHASE.GOAL || match.phase === PHASE.PAUSED) {
    drawScoreboard(ctx, match);
  }
  if (match.phase === PHASE.MENU) {
    drawScoreboard(ctx, match);
    drawMenu(ctx, match);
  }
  if (match.phase === PHASE.GOAL && match.goalBanner) {
    const scorer = match.lastScorer;
    const sub = scorer ? `Finished by ${scorer.name} (#${scorer.number})` : '';
    drawScoreboard(ctx, match);
    banner(ctx, 'GOAL!', `${match.goalBanner.text}  ·  ${sub}`, match.goalBanner.team === 'home' ? '#6db7ff' : '#ff8a7a');
  }
  if (match.phase === PHASE.FULLTIME) {
    drawScoreboard(ctx, match);
    drawFullTime(ctx, match);
  }
  if (match.phase === PHASE.PAUSED) {
    banner(ctx, 'PAUSED', 'Press P to resume', '#ffd75e');
  }
}

export { clockText };
