// Emberfall Tactics — the lantern bridge, its terrain, cast and waves.
// One map that ends: hold the bridge through three waves, then dawn breaks.
export const COLS = 8;
export const ROWS = 6;

// Terrain codes: . stone deck, C cover crates, H high lantern step,
// M moss (slow), R rail gap (blocked), F ember brazier (blocked, glows).
export const TERRAIN_ROWS = [
  "..C..H..",
  ".M....C.",
  ".C.RF.C.",
  ".C....M.",
  "..H..C..",
  "....M...",
];
export const TERRAIN = {
  ".": { name: "Stone deck", cover: 0, high: 0, cost: 1, blocked: false },
  C: { name: "Cover crates", cover: 3, high: 0, cost: 1, blocked: false },
  H: { name: "Lantern step", cover: 0, high: 2, cost: 1, blocked: false },
  M: { name: "Wet moss", cover: 0, high: 0, cost: 2, blocked: false },
  R: { name: "Broken rail", cover: 0, high: 0, cost: 99, blocked: true },
  F: { name: "Ember brazier", cover: 0, high: 0, cost: 99, blocked: true },
};
export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[TERRAIN_ROWS[y][x]];
}
export function terrainCode(x, y) {
  return TERRAIN_ROWS[y][x];
}

// The four lantern-keepers. Distinct silhouettes: sword+shield, bow,
// ember staff, healing lantern. Abilities combine: mark, flank, mend.
export const HEROES = [
  { id: "kael", name: "Kael", role: "Knight", kind: "knight", x: 1, y: 2, hp: 36, maxHp: 36,
    move: 3, range: 1, dmg: 9, speed: 6, color: "#3f7fbf", cloak: "#274b73", ability: "Shieldwall: allies beside Kael take -2" },
  { id: "sora", name: "Sora", role: "Archer", kind: "archer", x: 0, y: 4, hp: 26, maxHp: 26,
    move: 3, range: 3, dmg: 7, speed: 9, color: "#4fae62", cloak: "#2c5f3a", ability: "Mark: her target takes +3 from allies" },
  { id: "pyra", name: "Pyra", role: "Ember mage", kind: "mage", x: 1, y: 4, hp: 24, maxHp: 24,
    move: 2, range: 2, dmg: 11, speed: 5, color: "#e07b39", cloak: "#7a3b1e", ability: "Splash: burns tiles beside the target" },
  { id: "mira", name: "Mira", role: "Lantern cleric", kind: "cleric", x: 0, y: 1, hp: 26, maxHp: 26,
    move: 3, range: 2, dmg: 5, speed: 7, color: "#e8c85a", cloak: "#8a6d2a", ability: "Mend: click a hurt ally to heal 10" },
];

// Enemy kinds: raider (fast dagger), brute (slow axe), shaman (ranged hex),
// ogre (elite, 1.5x scale, slams a cross of tiles).
export const ENEMY_KINDS = {
  raider: { name: "Gutter raider", hp: 18, move: 4, range: 1, dmg: 7, speed: 8, color: "#9db35c", cloak: "#55632e" },
  brute: { name: "Bridge brute", hp: 34, move: 2, range: 1, dmg: 10, speed: 3, color: "#b0563f", cloak: "#653226" },
  shaman: { name: "Hex shaman", hp: 22, move: 2, range: 3, dmg: 8, speed: 6, color: "#8a63c9", cloak: "#4c3573" },
  ogre: { name: "Ogre of the Toll", hp: 66, move: 3, range: 1, dmg: 13, speed: 2, color: "#c94f6d", cloak: "#6e2a3c", elite: true },
};
export const WAVES = [
  [ ["raider", 6, 1], ["raider", 7, 3], ["brute", 6, 4], ["shaman", 7, 0] ],
  [ ["raider", 7, 1], ["raider", 6, 5], ["brute", 7, 4], ["shaman", 7, 2], ["raider", 5, 0] ],
  [ ["ogre", 6, 2], ["shaman", 7, 0], ["brute", 7, 5], ["raider", 5, 5], ["raider", 7, 3], ["shaman", 6, 0] ],
];
export const UPGRADES = [
  { id: "boots", title: "Swift Boots", text: "Every hero +1 move", icon: "»" },
  { id: "embers", title: "Hotter Embers", text: "Every hero +2 damage", icon: "✦" },
  { id: "lanterns", title: "Bright Lanterns", text: "Heal the squad 12", icon: "☀" },
];
export function makeUnit(spec, side) {
  return { ...spec, side, alive: true, acted: false, moved: false, marked: 0, flash: 0 };
}
export function spawnWave(n) {
  return WAVES[n - 1].map(([kind, x, y], i) => {
    const base = ENEMY_KINDS[kind];
    return makeUnit({ id: `${kind}${n}-${i}`, kind, x, y, hp: base.hp, maxHp: base.hp,
      move: base.move, range: base.range, dmg: base.dmg, speed: base.speed,
      name: base.name, role: base.name, color: base.color, cloak: base.cloak,
      elite: !!base.elite, ability: base.elite ? "Slam: hits a cross of tiles" : "Telegraphed intent" }, "enemy");
  });
}
export function freshHeroes() {
  return HEROES.map((h) => makeUnit({ ...h }, "hero"));
}
