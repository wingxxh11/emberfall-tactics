// Emberfall Tactics — game loop, input, phases, upgrades, win and lose.
// Hold the lantern bridge for three waves: position for flanks, read the
// telegraphed enemy intents, spend cover and high ground wisely.
import { freshHeroes, spawnWave, UPGRADES } from "./world.js";
import { applyAttack, dist, enemyAct, previewDamage, reachableTiles, sideAlive, unitAt } from "./rules.js";
import { VIEW, drawBackdrop, drawBoard, drawEnd, drawHud, drawUnits, drawUpgrade } from "./render.js";
import { sfx } from "./audio.js";
import { shotState } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
canvas.width = VIEW.w; canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const shot = Number(params.get("shot") || 0);
let state = shot >= 1 && shot <= 4 ? shotState(shot) : newGame();
let enemyTimer = 0;

function newGame() {
  const heroes = freshHeroes();
  return { units: [...heroes, ...spawnWave(1)], wave: 1, turn: 1, phase: "hero",
    selected: heroes[0], hover: null, fx: [], preview: null, upgrades: UPGRADES,
    upgradeRects: [], message: "Kael to act — blue tiles move, red rings attack.",
    endTurnRect: { x: 876, y: 632, w: 340, h: 62 } };
}
function say(text) {
  state.message = text;
  if (status) status.textContent = text;
}
function heroesReady() {
  return state.units.filter((u) => u.alive && u.side === "hero" && !u.acted);
}
function selectNext() {
  const ready = heroesReady();
  if (!ready.length) return;
  const i = ready.indexOf(state.selected);
  state.selected = ready[(i + 1) % ready.length];
  state.preview = null;
  say(`${state.selected.name} to act — ${state.selected.ability}`);
  sfx.select();
}
function afterHeroAction() {
  if (!sideAlive(state.units, "enemy")) return waveCleared();
  if (!heroesReady().length) return startEnemyPhase();
  selectNext();
}
function waveCleared() {
  if (state.wave >= 3) {
    state.phase = "won"; say("Dawn breaks — the bridge holds!"); sfx.win(); return;
  }
  state.phase = "upgrade";
  say(`Wave ${state.wave} cleared — choose a blessing.`);
  sfx.wave();
}
function chooseUpgrade(index) {
  const up = state.upgrades[index];
  if (!up) return;
  for (const u of state.units) {
    if (u.side !== "hero" || !u.alive) continue;
    if (up.id === "boots") u.move += 1;
    if (up.id === "embers") u.dmg += 2;
    if (up.id === "lanterns") u.hp = Math.min(u.maxHp, u.hp + 12);
  }
  state.wave += 1;
  // The lanterns rekindle fallen keepers at half health between waves.
  for (const u of state.units) {
    if (u.side === "hero" && !u.alive) { u.alive = true; u.hp = Math.ceil(u.maxHp / 2); }
  }
  state.units = [...state.units.filter((u) => u.side === "hero"), ...spawnWave(state.wave)];
  for (const u of state.units) { u.acted = false; u.moved = false; }
  state.turn += 1;
  state.phase = "hero";
  state.selected = heroesReady()[0] || null;
  say(`Wave ${state.wave} — ${up.title}! Read the dashed telegraphs.`);
  sfx.wave();
}
function startEnemyPhase() {
  state.phase = "enemy";
  state.preview = null;
  say("Enemy phase — the telegraphs resolve.");
  enemyTimer = performance.now() + 650;
}
function runEnemyPhase() {
  const foes = state.units.filter((u) => u.alive && u.side === "enemy")
    .sort((a, b) => b.speed - a.speed);
  for (const foe of foes) {
    if (!foe.alive) continue;
    const hit = enemyAct(foe, state.units, state.fx);
    if (hit) sfx.hurt();
    if (!sideAlive(state.units, "hero")) break;
  }
  for (const u of state.units) if (u.marked > 0) u.marked -= 1;
  if (!sideAlive(state.units, "hero")) {
    state.phase = "lost"; say("The bridge falls."); sfx.lose(); return;
  }
  if (!sideAlive(state.units, "enemy")) return waveCleared();
  state.turn += 1;
  state.phase = "hero";
  for (const u of state.units) { u.acted = false; u.moved = false; }
  state.selected = heroesReady()[0] || null;
  say(`Turn ${state.turn} — flank them: ally opposite an enemy is +6.`);
}
function heroAttack(hero, target) {
  const preview = previewDamage(hero, target, state.units);
  applyAttack(hero, target, state.units, state.fx);
  hero.acted = true;
  state.preview = { headline: `-${preview.total}${preview.flank ? " FLANK!" : ""}`,
    text: `${hero.name} hits ${target.name}: ${preview.text}` };
  say(state.preview.text);
  if (preview.flank) sfx.flank(); else sfx.hit();
  setTimeout(afterHeroAction, 420);
}
function heroHeal(cleric, ally) {
  ally.hp = Math.min(ally.maxHp, ally.hp + 10);
  cleric.acted = true;
  state.fx.push({ kind: "damage", x: ally.x, y: ally.y, text: "+10", flank: false, t: 0 });
  say(`Mira mends ${ally.name} for 10.`);
  sfx.heal();
  setTimeout(afterHeroAction, 420);
}
function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (VIEW.w / rect.width);
  const py = (ev.clientY - rect.top) * (VIEW.h / rect.height);
  return { px, py,
    x: Math.floor((px - VIEW.boardX) / VIEW.cell),
    y: Math.floor((py - VIEW.boardY) / VIEW.cell) };
}
canvas.addEventListener("pointermove", (ev) => {
  const { x, y } = tileFromEvent(ev);
  state.hover = x >= 0 && y >= 0 && x < 8 && y < 6 ? { x, y } : null;
  const sel = state.selected;
  if (state.phase === "hero" && sel && !sel.acted && state.hover) {
    const target = unitAt(state.units, x, y);
    if (target && target.side === "enemy" && dist(sel, target) <= sel.range) {
      const p = previewDamage(sel, target, state.units);
      state.preview = { headline: `Hit for ${p.total}?`, text: p.text };
    }
  }
});
canvas.addEventListener("pointerdown", (ev) => {
  if (shot) return;
  const { px, py, x, y } = tileFromEvent(ev);
  if (state.phase === "won" || state.phase === "lost") { state = newGame(); return; }
  if (state.phase === "upgrade") {
    const card = (state.upgradeRects || []).find((r) =>
      px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    if (card) chooseUpgrade(card.index);
    return;
  }
  if (state.phase !== "hero") return;
  const btn = state.endTurnRect;
  if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
    startEnemyPhase(); return;
  }
  if (x < 0 || y < 0 || x >= 8 || y >= 6) return;
  const clicked = unitAt(state.units, x, y);
  const sel = state.selected;
  if (clicked && clicked.side === "hero" && !clicked.acted &&
      (!sel || clicked !== sel) && !(sel && sel.kind === "cleric" && clicked.hp < clicked.maxHp)) {
    state.selected = clicked; state.preview = null;
    say(`${clicked.name} to act — ${clicked.ability}`); sfx.select(); return;
  }
  if (!sel || sel.acted) return;
  if (clicked && clicked.side === "enemy" && dist(sel, clicked) <= sel.range) {
    heroAttack(sel, clicked); return;
  }
  if (clicked && clicked.side === "hero" && sel.kind === "cleric" &&
      clicked !== sel && clicked.hp < clicked.maxHp && dist(sel, clicked) <= sel.range) {
    heroHeal(sel, clicked); return;
  }
  if (!sel.moved && reachableTiles(sel, state.units).has(`${x},${y}`)) {
    sel.x = x; sel.y = y; sel.moved = true;
    say(`${sel.name} moves — now strike a red-ringed enemy, or Tab to pass.`);
    sfx.move();
  }
});
addEventListener("keydown", (ev) => {
  if (shot) return;
  if (ev.key === "r" || ev.key === "R") { state = newGame(); say("A new dawn watch begins."); return; }
  if (state.phase === "upgrade" && ["1", "2", "3"].includes(ev.key)) {
    chooseUpgrade(Number(ev.key) - 1); return;
  }
  if (state.phase !== "hero") return;
  if (ev.key === "Tab") { ev.preventDefault(); selectNext(); }
  if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); startEnemyPhase(); }
  const sel = state.selected;
  if (!sel || sel.acted || sel.moved) return;
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
  if (delta) {
    ev.preventDefault();
    const nx = sel.x + delta[0], ny = sel.y + delta[1];
    if (reachableTiles(sel, state.units).has(`${nx},${ny}`)) {
      sel.x = nx; sel.y = ny; sel.moved = true; sfx.move();
      say(`${sel.name} steps ${ev.key.replace("Arrow", "").toLowerCase()}.`);
    }
  }
});
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  if (!shot) { // screenshot scenes freeze their damage numerals mid-flight
    for (const f of state.fx) f.t += dt;
    state.fx = state.fx.filter((f) => f.t < 1500);
  }
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
  if (state.phase === "enemy" && !shot && now >= enemyTimer) runEnemyPhase();
  drawBackdrop(ctx, shot ? 1200 : now);
  if (state.phase === "upgrade") {
    drawUpgrade(ctx, state, shot ? 1200 : now);
  } else {
    drawBoard(ctx, state);
    drawUnits(ctx, state, shot ? 1200 : now);
    drawHud(ctx, state);
    if (state.phase === "won" || state.phase === "lost") drawEnd(ctx, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
