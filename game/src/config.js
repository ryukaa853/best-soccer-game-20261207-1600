// Kickoff Clash — tuning constants. One file, one job: every number the
// match is balanced on lives here so the rest of the game reads like rules,
// not arithmetic.

export const CANVAS_W = 1024;
export const CANVAS_H = 640;

// The pitch rectangle (the crowd stands in the margin around it).
export const PITCH = { x: 72, y: 64, w: 880, h: 512 };
export const GOAL_MOUTH = 150; // height of the open goal mouth, in px
export const GOAL_DEPTH = 26; // how far the net pocket sticks out

export const MATCH_SECONDS = 120; // a two-minute match
export const TEAM_SIZE = 5; // 1 goalkeeper + 4 outfield players a side

export const PLAYER_R = 13;
export const BALL_R = 7;

export const WALK_SPEED = 168; // px per second, jogging
export const SPRINT_SPEED = 238; // px per second while sprinting
export const ACCEL = 1400; // how fast a player reaches top speed
export const SPRINT_DRAIN = 26; // stamina points per second of sprinting
export const STAMINA_REGEN = 15; // stamina points per second while not sprinting
export const LOW_STAMINA = 25; // below this, a player is gassed: slower

export const BALL_FRICTION = 0.62; // ball speed kept per second (rolling)
export const BALL_MAX_SPEED = 780;
export const KICK_SPEED = 430; // a tap shoot / a firm pass
export const PASS_SPEED = 380;
export const SHOT_CHARGE_MAX = 0.9; // seconds of holding Space for a full shot
export const SHOT_SPEED_MAX = 760;
export const SHOT_SPEED_MIN = 320;
export const DRIBBLE_PUSH = 200; // ball nudged ahead while dribbling
export const TACKLE_RANGE = 30; // opponent steals the ball this close
export const TACKLE_COOLDOWN = 0.55; // seconds between steal attempts

export const GK_REACH = 34; // goalkeeper's save radius around its gloves
export const AI_SHOOT_RANGE = 260; // AI shoots inside this distance to goal
export const AI_PASS_RANGE = 340; // AI looks for a pass inside this distance

export const TEAM_HOME = {
  key: 'home',
  name: 'Azure Strikers',
  short: 'AZR',
  kit: '#2f7fe0',
  kitDark: '#1c4f92',
  trim: '#bfe0ff',
  skin: '#f2c89b',
};
export const TEAM_AWAY = {
  key: 'away',
  name: 'Crimson Rovers',
  short: 'CRV',
  kit: '#d8402e',
  kitDark: '#8e2318',
  trim: '#ffd2c8',
  skin: '#8a5a3b',
};
