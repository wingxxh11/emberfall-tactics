// Emberfall Tactics — movement, ranges, flank maths, telegraphs, enemy AI.
// Pure functions over the unit list so the playtest bot can reuse them.
import { COLS, ROWS, terrainAt } from "./world.js";

export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

// Dijkstra over terrain costs; occupied tiles block passage and landing.
export function reachableTiles(unit, units) {
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t || t.blocked) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ !== unit) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      if (best.has(key(x, y)) && best.get(key(x, y)) <= cost) continue;
      best.set(key(x, y), cost);
      queue.push({ x, y, cost });
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}
export function attackTiles(unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= unit.range) tiles.push({ x, y });
  }
  return tiles;
}
export function targetsInRange(unit, units) {
  return units.filter((u) => u.alive && u.side !== unit.side && dist(unit, u) <= unit.range);
}
// Flank: an ally of the attacker stands on the far side of the defender,
// or two allies hug the defender. The signature positioning reward.
export function flankBonus(attacker, defender, units) {
  const allies = units.filter((u) => u.alive && u.side === attacker.side && u !== attacker);
  const opposite = allies.some((a) =>
    a.x - defender.x === -(attacker.x - defender.x) &&
    a.y - defender.y === -(attacker.y - defender.y) &&
    Math.abs(a.x - defender.x) + Math.abs(a.y - defender.y) === 1);
  if (opposite) return 6;
  const hugging = allies.filter((a) => dist(a, defender) === 1).length;
  return hugging >= 1 && dist(attacker, defender) === 1 ? 3 : 0;
}
export function previewDamage(attacker, defender, units) {
  const flank = flankBonus(attacker, defender, units);
  const cover = terrainAt(defender.x, defender.y).cover;
  const high = terrainAt(attacker.x, attacker.y).high;
  const mark = defender.marked > 0 && attacker.kind !== "archer" ? 3 : 0;
  const shield = units.some((u) => u.alive && u.kind === "knight" && u.side === defender.side &&
    u !== defender && dist(u, defender) === 1) ? 2 : 0;
  const total = Math.max(1, attacker.dmg + flank + high + mark - cover - shield);
  const parts = [`${attacker.dmg} base`];
  if (flank) parts.push(`+${flank} FLANK`);
  if (high) parts.push(`+${high} high ground`);
  if (mark) parts.push(`+${mark} marked`);
  if (cover) parts.push(`-${cover} cover`);
  if (shield) parts.push(`-${shield} shieldwall`);
  return { total, flank, cover, high, mark, shield, text: parts.join(" · ") };
}
export function applyAttack(attacker, defender, units, fx) {
  const preview = previewDamage(attacker, defender, units);
  defender.hp -= preview.total;
  defender.flash = 1;
  if (attacker.kind === "archer") defender.marked = 2;
  if (fx) fx.push({ kind: "damage", x: defender.x, y: defender.y, text: `-${preview.total}`,
    flank: preview.flank > 0, t: 0 });
  const splashed = [];
  if (attacker.kind === "mage") {
    for (const u of units) {
      if (u.alive && u.side !== attacker.side && u !== defender && dist(u, defender) === 1) {
        u.hp -= 4; u.flash = 1; splashed.push(u);
        if (fx) fx.push({ kind: "damage", x: u.x, y: u.y, text: "-4", flank: false, t: 0 });
      }
    }
  }
  for (const u of [defender, ...splashed]) if (u.hp <= 0) { u.hp = 0; u.alive = false; }
  return preview;
}
// Telegraph: where each enemy means to strike next phase, shown all turn.
export function enemyIntent(enemy, units) {
  const heroes = units.filter((u) => u.alive && u.side === "hero");
  if (!heroes.length) return null;
  const target = heroes.slice().sort((a, b) => dist(enemy, a) - dist(enemy, b) || a.hp - b.hp)[0];
  return { enemy, target, damage: previewDamage(enemy, target, units).total,
    inRange: dist(enemy, target) <= enemy.range + enemy.move };
}
// Shortest path (terrain costs) from a unit to any tile in range of a
// target, ignoring the move budget — so foes route around the brazier and
// broken rail instead of stalling in a pocket.
export function pathToward(unit, target, units) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  let goal = null;
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (Math.abs(cur.x - target.x) + Math.abs(cur.y - target.y) <= unit.range &&
        !(cur.x === target.x && cur.y === target.y)) { goal = cur; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t || t.blocked) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ !== unit) continue;
      const cost = cur.cost + t.cost;
      if (best.has(key(x, y)) && best.get(key(x, y)) <= cost) continue;
      best.set(key(x, y), cost);
      prev.set(key(x, y), key(cur.x, cur.y));
      queue.push({ x, y, cost });
    }
  }
  if (!goal) return [];
  const path = [];
  let k = key(goal.x, goal.y);
  while (k !== start) {
    const [x, y] = k.split(",").map(Number);
    path.unshift({ x, y, cost: best.get(k) });
    k = prev.get(k);
    if (!k) return [];
  }
  return path;
}
// One enemy activation: step toward its telegraphed hero, strike if able.
export function enemyAct(enemy, units, fx) {
  const intent = enemyIntent(enemy, units);
  if (!intent) return null;
  const { target } = intent;
  if (dist(enemy, target) > enemy.range) {
    const path = pathToward(enemy, target, units);
    const step = path.filter((p) => p.cost <= enemy.move).pop();
    if (step) { enemy.x = step.x; enemy.y = step.y; }
  }
  if (target.alive && dist(enemy, target) <= enemy.range) {
    return applyAttack(enemy, target, units, fx);
  }
  return null;
}
export function turnOrder(units) {
  return units.filter((u) => u.alive).slice().sort((a, b) => b.speed - a.speed);
}
export function sideAlive(units, side) {
  return units.some((u) => u.alive && u.side === side);
}
