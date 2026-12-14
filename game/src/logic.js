// Tidebound Tactics — shove the deep back into the deep.
// Displacement is the weapon: every hero pushes or pulls, and the harbor
// itself (whirlpools, storm pylons, coral spikes) does the killing.
// Enemies telegraph exactly where they will strike, so one good shove
// turns their own plan against them.

const W = 8, H = 6;
const key = (x, y) => x + "," + y;
const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Terrain: '.' planks, '~' water channel, 'O' whirlpool (drowns),
// 'Z' storm pylon (zaps), '^' coral spikes, '#' crate (blocks).
const MAPS = [
  ["..#..O..", ".~~..#Z.", "..^..~~.", ".#..O...", "..~~.^#.", "Z...#..O"],
  ["O..#...Z", ".~~.^#..", "..#..~~.", ".^..O#..", "..~~..^.", "Z.#...O."],
  [".#..O..#", "..~~..Z.", "^..##...", "...O..^.", ".#~~..#.", "Z...^..O"],
];

const HERO_DEFS = [
  { id: "bram", name: "Bram", role: "Tide Hammer", hp: 36, move: 3, dmg: 8, range: 1,
    skill: "SHOVE", blurb: "Hammer shoves 1 tile into hazards.",
    color: "#2e6fd8", trim: "#ffd166", skin: "#f2c49b" },
  { id: "sella", name: "Sella", role: "Harpooner", hp: 28, move: 3, dmg: 6, range: 4,
    skill: "DRAG", blurb: "Harpoon drags target 2 tiles in.",
    color: "#0e9b8a", trim: "#ffe8a3", skin: "#c98a5e" },
  { id: "mira", name: "Mira", role: "Wave Caller", hp: 30, move: 3, dmg: 5, range: 1,
    skill: "WAVE SLAM", blurb: "Pushes every adjacent enemy away.",
    color: "#7b4fd0", trim: "#9be7ff", skin: "#f6d7b8" },
];

const ENEMY_DEFS = {
  crab:   { name: "Crab Brute", hp: 20, move: 2, dmg: 7, range: 1, color: "#d84a35" },
  eel:    { name: "Eel Spitter", hp: 13, move: 2, dmg: 5, range: 3, color: "#37b24d" },
  urchin: { name: "Urchin", hp: 15, move: 1, dmg: 5, range: 1, color: "#3b2d5c", thorns: 3 },
  levi:   { name: "Old Leviathan", hp: 74, move: 1, dmg: 11, range: 1, color: "#14506e", boss: true },
};

const WAVES = [
  [["crab", 6, 1], ["crab", 7, 3], ["eel", 7, 0], ["urchin", 5, 4]],
  [["crab", 7, 2], ["eel", 6, 0], ["eel", 7, 5], ["urchin", 5, 2], ["crab", 6, 4]],
  [["levi", 6, 2], ["eel", 7, 0], ["crab", 7, 4], ["urchin", 4, 5]],
];

const UPGRADES = [
  { id: "boots", icon: "»", title: "Swift Boots", text: "Every hero +1 move" },
  { id: "tide", icon: "≈", title: "Rising Tide", text: "Shoves push 1 extra tile" },
  { id: "feast", icon: "✚", title: "Harbor Feast", text: "Heal the squad 14" },
];

function terrainAt(state, x, y) { return inB(x, y) ? state.map[y][x] : "#"; }
function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}
function alive(state, side) { return state.units.filter((u) => u.hp > 0 && u.side === side); }

function createState(wave = 0, carry = null) {
  const heroes = HERO_DEFS.map((d, i) => ({
    ...d, side: "hero", x: 0, y: 1 + i * 2,
    hp: carry ? Math.min(d.hp, carry[i]) : d.hp, maxHp: d.hp,
    moved: false, acted: false,
  }));
  const foes = WAVES[wave].map(([kind, x, y], i) => ({
    ...ENEMY_DEFS[kind], kind, id: kind + i, side: "foe", x, y,
    maxHp: ENEMY_DEFS[kind].hp,
  }));
  const state = {
    wave, turn: 1, phase: "player", map: MAPS[wave],
    units: [...heroes, ...foes], log: [],
    shoveBonus: carry && carry.shove ? 1 : 0,
    moveBonus: carry && carry.boots ? 1 : 0, drowned: 0,
  };
  planIntents(state);
  return state;
}

function findPath(state, unit, goal) {
  const prev = new Map([[key(unit.x, unit.y), null]]);
  const queue = [{ x: unit.x, y: unit.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy, k = key(nx, ny);
      if (!inB(nx, ny) || prev.has(k)) continue;
      const t = terrainAt(state, nx, ny);
      const occ = unitAt(state, nx, ny);
      const isGoal = nx === goal.x && ny === goal.y;
      if (t === "#" || t === "O" || t === "Z") continue;
      if (occ && occ !== unit && !isGoal) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(key(goal.x, goal.y))) return [];
  const path = [];
  let cur = { x: goal.x, y: goal.y };
  while (cur && !(cur.x === unit.x && cur.y === unit.y)) {
    path.unshift(cur);
    cur = prev.get(key(cur.x, cur.y));
  }
  return path;
}

// Intent: walk toward the nearest hero, strike if in range after the walk.
function planIntents(state) {
  for (const e of alive(state, "foe")) {
    const heroes = alive(state, "hero");
    if (!heroes.length) { e.intent = null; continue; }
    const target = heroes.reduce((a, b) => (dist(e, a) <= dist(e, b) ? a : b));
    const path = findPath(state, e, target);
    const steps = Math.min(e.move, Math.max(0, path.length - 1));
    const dest = steps ? path[steps - 1] : { x: e.x, y: e.y };
    const willHit = Math.abs(dest.x - target.x) + Math.abs(dest.y - target.y) <= e.range;
    e.intent = { dest, targetId: target.id, willHit, dmg: e.dmg };
  }
}

function legalMoves(state, hero) {
  const out = [];
  const seen = new Set([key(hero.x, hero.y)]);
  const queue = [{ x: hero.x, y: hero.y, d: 0 }];
  const budget = hero.move + state.moveBonus;
  while (queue.length) {
    const cur = queue.shift();
    if (cur.d > 0) out.push({ x: cur.x, y: cur.y });
    if (cur.d === budget) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy, k = key(nx, ny);
      if (!inB(nx, ny) || seen.has(k)) continue;
      const t = terrainAt(state, nx, ny);
      if (t === "#" || t === "O" || t === "Z" || unitAt(state, nx, ny)) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return out;
}

function hazardHit(state, unit, events) {
  const t = terrainAt(state, unit.x, unit.y);
  if (t === "O" && !unit.boss) {
    unit.hp = 0;
    if (unit.side === "foe") state.drowned++;
    events.push({ type: "drown", unit: unit.id, x: unit.x, y: unit.y, text: "DROWNED!" });
    return true;
  }
  if (t === "Z") {
    unit.hp -= 12;
    events.push({ type: "zap", unit: unit.id, x: unit.x, y: unit.y, dmg: 12, text: "-12 ZAP" });
  } else if (t === "^") {
    unit.hp -= 6;
    events.push({ type: "spike", unit: unit.id, x: unit.x, y: unit.y, dmg: 6, text: "-6 SPIKES" });
  }
  return unit.hp <= 0;
}

// Push along (dx,dy); wall/unit collision stops the slide, hurting both.
function shove(state, unit, dx, dy, tiles, events) {
  if (unit.boss) tiles = Math.max(0, tiles - 1);
  for (let i = 0; i < tiles; i++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    const t = terrainAt(state, nx, ny);
    const occ = inB(nx, ny) ? unitAt(state, nx, ny) : null;
    if (!inB(nx, ny) || t === "#" || occ) {
      unit.hp -= 4;
      events.push({ type: "slam", unit: unit.id, x: unit.x, y: unit.y, dmg: 4, text: "-4 SLAM" });
      if (occ) {
        occ.hp -= 4;
        events.push({ type: "slam", unit: occ.id, x: occ.x, y: occ.y, dmg: 4, text: "-4 SLAM" });
      }
      break;
    }
    unit.x = nx; unit.y = ny;
    events.push({ type: "slide", unit: unit.id, x: nx, y: ny });
    if (hazardHit(state, unit, events)) break;
  }
  return events;
}

function heroAttack(state, hero, target) {
  const events = [];
  if (hero.acted || target.hp <= 0) return events;
  hero.acted = true;
  target.hp -= hero.dmg;
  events.push({ type: "hit", unit: target.id, x: target.x, y: target.y, dmg: hero.dmg, text: "-" + hero.dmg });
  if (target.thorns && dist(hero, target) === 1) {
    hero.hp -= target.thorns;
    events.push({ type: "hit", unit: hero.id, x: hero.x, y: hero.y, dmg: target.thorns, text: "-" + target.thorns });
  }
  if (target.hp > 0) {
    if (hero.id === "bram") {
      shove(state, target, Math.sign(target.x - hero.x), Math.sign(target.y - hero.y),
        1 + state.shoveBonus, events);
    } else if (hero.id === "sella") {
      for (let i = 0; i < 2 && target.hp > 0; i++) {
        const dx = Math.sign(hero.x - target.x), dy = Math.sign(hero.y - target.y);
        const stepX = Math.abs(hero.x - target.x) >= Math.abs(hero.y - target.y);
        shove(state, target, stepX ? dx : 0, stepX ? 0 : dy, 1, events);
        if (dist(hero, target) <= 1) break;
      }
    }
  }
  checkEnd(state);
  return events;
}

function waveSlam(state, hero) {
  const events = [];
  if (hero.acted) return events;
  hero.acted = true;
  for (const foe of alive(state, "foe")) {
    if (dist(hero, foe) !== 1) continue;
    foe.hp -= hero.dmg;
    events.push({ type: "hit", unit: foe.id, x: foe.x, y: foe.y, dmg: hero.dmg, text: "-" + hero.dmg });
    if (foe.hp > 0) {
      shove(state, foe, Math.sign(foe.x - hero.x), Math.sign(foe.y - hero.y),
        1 + state.shoveBonus, events);
    }
  }
  checkEnd(state);
  return events;
}

function enemyPhase(state) {
  const events = [];
  for (const e of alive(state, "foe")) {
    if (e.hp <= 0) continue;
    const heroes = alive(state, "hero");
    if (!heroes.length) break;
    const target = heroes.reduce((a, b) => (dist(e, a) <= dist(e, b) ? a : b));
    const path = findPath(state, e, target);
    const steps = Math.min(e.move, Math.max(0, path.length - 1));
    for (let i = 0; i < steps; i++) {
      e.x = path[i].x; e.y = path[i].y;
      events.push({ type: "slide", unit: e.id, x: e.x, y: e.y });
      if (hazardHit(state, e, events)) break;
    }
    if (e.hp > 0 && dist(e, target) <= e.range) {
      target.hp -= e.dmg;
      events.push({ type: "hit", unit: target.id, x: target.x, y: target.y, dmg: e.dmg, text: "-" + e.dmg });
      if (e.boss && target.hp > 0) {
        shove(state, target, Math.sign(target.x - e.x), Math.sign(target.y - e.y), 1, events);
      }
    }
  }
  state.turn++;
  for (const h of alive(state, "hero")) { h.moved = false; h.acted = false; }
  planIntents(state);
  checkEnd(state);
  return events;
}

function checkEnd(state) {
  if (!alive(state, "hero").length) state.phase = "lost";
  else if (!alive(state, "foe").length) {
    state.phase = state.wave >= WAVES.length - 1 ? "won" : "upgrade";
  }
  return state.phase;
}

export const TB = { W, H, MAPS, HERO_DEFS, ENEMY_DEFS, WAVES, UPGRADES, createState,
  legalMoves, heroAttack, waveSlam, enemyPhase, planIntents, alive, unitAt,
  terrainAt, dist, shove, checkEnd };
