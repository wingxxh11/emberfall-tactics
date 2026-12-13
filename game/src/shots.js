// Emberfall Tactics — deterministic screenshot scenes (?shot=1..4).
// Each is a real mid-game state of the same rules, frozen for the dossier:
// 1 cover flank setup, 2 flank strike landing, 3 enemy phase, 4 upgrade split.
import { freshHeroes, spawnWave, UPGRADES } from "./world.js";
import { previewDamage } from "./rules.js";

function place(units, id, x, y, hp) {
  const u = units.find((v) => v.id === id);
  if (u) { u.x = x; u.y = y; if (hp !== undefined) u.hp = hp; }
  return u;
}
export function shotState(n) {
  const heroes = freshHeroes();
  if (n === 4) {
    // Wave cleared: survivors on the deck, upgrade cards at right.
    place(heroes, "kael", 3, 2, 29); place(heroes, "sora", 2, 4, 21);
    place(heroes, "pyra", 4, 4, 16); place(heroes, "mira", 2, 1, 22);
    return { units: heroes, wave: 1, turn: 5, phase: "upgrade", selected: heroes[0],
      hover: null, fx: [], preview: null, upgrades: UPGRADES, upgradeRects: [],
      message: "Choose a blessing", endTurnRect: { x: 876, y: 632, w: 340, h: 62 } };
  }
  const enemies = spawnWave(n === 3 ? 3 : 2);
  const units = [...heroes, ...enemies];
  if (n === 1) {
    // Cover: Kael selected, move + attack lit, ogre-scale brute haloed by
    // the wave-3 cast swapped in so the elite reads on the cover.
    const ogreWave = spawnWave(3);
    const cast = [...heroes, ...ogreWave];
    place(cast, "kael", 3, 3, 36); place(cast, "sora", 2, 5, 26);
    place(cast, "pyra", 2, 3, 24); place(cast, "mira", 1, 1, 26);
    place(cast, "ogre3-0", 5, 2, 66); place(cast, "shaman3-1", 7, 0, 22);
    place(cast, "brute3-2", 6, 5, 34); place(cast, "raider3-3", 6, 3, 18);
    place(cast, "raider3-4", 7, 4, 13);
    const kael = cast[0];
    const raider = cast.find((u) => u.id === "raider3-3");
    raider.marked = 2;
    return { units: cast, wave: 3, turn: 4, phase: "hero", selected: kael,
      hover: { x: 4, y: 3 }, fx: [],
      preview: { headline: "Flank for +6!", text: "Ally opposite the raider: " +
        previewDamage(kael, raider, cast).text },
      upgrades: UPGRADES, upgradeRects: [],
      message: "Kael to act", endTurnRect: { x: 876, y: 632, w: 340, h: 62 } };
  }
  if (n === 2) {
    // Flank strike landing: changed board, huge damage numeral, marked brute.
    place(units, "kael", 4, 3, 31); place(units, "sora", 3, 5, 22);
    place(units, "pyra", 2, 2, 19); place(units, "mira", 2, 4, 23);
    const brute = enemies.find((u) => u.kind === "brute");
    place(units, brute.id, 5, 3, 16);
    const raider = enemies.find((u) => u.kind === "raider");
    place(units, raider.id, 6, 3, 18);
    brute.marked = 2;
    return { units, wave: 2, turn: 6, phase: "hero", selected: heroes[0],
      hover: null, fx: [{ kind: "damage", x: 5, y: 3, text: "-18", flank: true, t: 120 }],
      preview: { headline: "-18 FLANK!", text: "9 base · +6 FLANK · +3 marked — the brute reels." },
      upgrades: UPGRADES, upgradeRects: [],
      message: "Flank landed", endTurnRect: { x: 876, y: 632, w: 340, h: 62 } };
  }
  // Shot 3: enemy phase, board-dominant, telegraphs resolving on the squad.
  place(units, "kael", 4, 2, 25); place(units, "sora", 3, 4, 17);
  place(units, "pyra", 3, 2, 15); place(units, "mira", 2, 3, 20);
  place(units, "ogre3-0", 6, 2, 48); place(units, "shaman3-1", 7, 1, 22);
  place(units, "brute3-2", 6, 4, 24); place(units, "raider3-3", 5, 4, 11);
  place(units, "raider3-4", 7, 3, 18);
  heroes[0].acted = true; heroes[1].acted = true;
  return { units, wave: 3, turn: 7, phase: "enemy", selected: heroes[2],
    hover: null, fx: [{ kind: "damage", x: 4, y: 2, text: "-10", flank: false, t: 200 }],
    preview: { headline: "Enemy phase!", text: "Telegraphs resolve — cover blunts the slam." },
    upgrades: UPGRADES, upgradeRects: [],
    message: "Enemy phase", endTurnRect: { x: 876, y: 632, w: 340, h: 62 } };
}
