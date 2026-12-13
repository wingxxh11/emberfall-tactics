// Emberfall Tactics — painterly canvas rendering: dusk gorge, lantern
// bridge, embodied cast with distinct silhouettes, big readable HUD.
import { COLS, ROWS, terrainCode } from "./world.js";
import { attackTiles, enemyIntent, previewDamage, reachableTiles, turnOrder } from "./rules.js";

export const VIEW = { w: 1280, h: 720, boardX: 64, boardY: 118, cell: 96 };
VIEW.boardW = COLS * VIEW.cell;
VIEW.boardH = ROWS * VIEW.cell;
export function tileCenter(x, y, view = VIEW) {
  return { px: view.boardX + x * view.cell + view.cell / 2, py: view.boardY + y * view.cell + view.cell / 2 };
}
function hash(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 974634) >>> 0;
  n = (n ^ (n >> 13)) >>> 0; return ((n * 1274126177) >>> 0) / 4294967295;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function drawBackdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#2b2a55"); sky.addColorStop(0.45, "#7a4468");
  sky.addColorStop(0.75, "#d98a5a"); sky.addColorStop(1, "#3a2b3f");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
  // low sun + layered ridges behind the gorge
  const sun = ctx.createRadialGradient(1050, 150, 10, 1050, 150, 190);
  sun.addColorStop(0, "rgba(255,214,140,.95)"); sun.addColorStop(1, "rgba(255,160,90,0)");
  ctx.fillStyle = sun; ctx.fillRect(830, 0, 450, 380);
  ctx.fillStyle = "#ffd98c"; ctx.beginPath(); ctx.arc(1050, 150, 46, 0, 7); ctx.fill();
  for (const [base, amp, col] of [[300, 70, "#4a3a63"], [400, 90, "#382c4e"], [520, 80, "#2a2138"]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 720);
    for (let x = 0; x <= 1280; x += 64) ctx.lineTo(x, base - hash(x, base) * amp);
    ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
  }
  // river far below, catching the light
  const river = ctx.createLinearGradient(0, 640, 0, 720);
  river.addColorStop(0, "#2e5f74"); river.addColorStop(1, "#17384a");
  ctx.fillStyle = river; ctx.fillRect(0, 656, 1280, 64);
  ctx.strokeStyle = "rgba(255,205,140,.55)"; ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 7) * 1280, y = 664 + hash(i, 9) * 44, len = 26 + hash(i, 3) * 60;
    ctx.beginPath(); ctx.moveTo(x + Math.sin(t / 900 + i) * 4, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  // drifting embers
  ctx.fillStyle = "rgba(255,190,110,.85)";
  for (let i = 0; i < 40; i++) {
    const x = (hash(i, 21) * 1280 + t / 40 * (1 + hash(i, 5))) % 1280;
    const y = 90 + hash(i, 31) * 560 + Math.sin(t / 700 + i * 2) * 8;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + hash(i, 41) * 2.2, 0, 7); ctx.fill();
  }
}
function drawTile(ctx, x, y, view) {
  const px = view.boardX + x * view.cell, py = view.boardY + y * view.cell, c = view.cell;
  const code = terrainCode(x, y);
  const warm = (x + y) % 2 === 0;
  const g = ctx.createLinearGradient(px, py, px, py + c);
  if (code === "M") { g.addColorStop(0, "#4d7a52"); g.addColorStop(1, "#33563a"); }
  else if (code === "H") { g.addColorStop(0, "#a8825c"); g.addColorStop(1, "#7d5f3e"); }
  else { g.addColorStop(0, warm ? "#8a6a52" : "#7a5c46"); g.addColorStop(1, warm ? "#6b4e3a" : "#5d4232"); }
  ctx.fillStyle = g; ctx.fillRect(px, py, c, c);
  // plank seams, grain, stone speckle — texture, not flat colour
  ctx.strokeStyle = "rgba(40,24,16,.45)"; ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, c - 2, c - 2);
  ctx.strokeStyle = "rgba(255,220,180,.13)"; ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const gy = py + 12 + hash(x * 9 + i, y) * (c - 24);
    ctx.beginPath(); ctx.moveTo(px + 6, gy);
    ctx.bezierCurveTo(px + c * 0.35, gy + 4, px + c * 0.65, gy - 4, px + c - 6, gy + 2); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = hash(x, y, i) > 0.5 ? "rgba(0,0,0,.16)" : "rgba(255,230,200,.12)";
    ctx.fillRect(px + hash(x, y, i + 20) * (c - 8), py + hash(y, x, i + 30) * (c - 8), 5, 3);
  }
  if (code === "C") { // cover crates with cross-bracing
    ctx.fillStyle = "#9a7448"; ctx.fillRect(px + 14, py + 30, c - 28, c - 40);
    ctx.fillStyle = "#b08854"; ctx.fillRect(px + 22, py + 16, c - 44, 26);
    ctx.strokeStyle = "#5d4230"; ctx.lineWidth = 4;
    ctx.strokeRect(px + 14, py + 30, c - 28, c - 40);
    ctx.beginPath(); ctx.moveTo(px + 14, py + 30); ctx.lineTo(px + c - 14, py + c - 10);
    ctx.moveTo(px + c - 14, py + 30); ctx.lineTo(px + 14, py + c - 10); ctx.stroke();
  }
  if (code === "H") { // lantern step: raised rim + glowing lamp post
    ctx.strokeStyle = "#e8c85a"; ctx.lineWidth = 4; ctx.strokeRect(px + 6, py + 6, c - 12, c - 12);
    ctx.fillStyle = "#3a2c1e"; ctx.fillRect(px + c - 20, py + 8, 5, 30);
    const lamp = ctx.createRadialGradient(px + c - 17, py + 12, 2, px + c - 17, py + 12, 30);
    lamp.addColorStop(0, "rgba(255,220,140,.95)"); lamp.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = lamp; ctx.fillRect(px + c - 50, py - 16, 66, 60);
    ctx.fillStyle = "#ffe6a3"; ctx.beginPath(); ctx.arc(px + c - 17, py + 12, 7, 0, 7); ctx.fill();
  }
  if (code === "M") { // moss tufts
    ctx.strokeStyle = "#6fae6a"; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const gx = px + 10 + hash(x, y, i + 50) * (c - 20), gy = py + c - 12 - hash(y, x, i + 60) * 30;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 13); ctx.moveTo(gx, gy); ctx.lineTo(gx + 4, gy - 15); ctx.stroke();
    }
  }
  if (code === "R") { // broken rail over the drop
    ctx.fillStyle = "#241a2e"; ctx.fillRect(px + 4, py + 4, c - 8, c - 8);
    ctx.strokeStyle = "#a8835f"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(px + 6, py + 18); ctx.lineTo(px + c * 0.45, py + 34);
    ctx.moveTo(px + c - 6, py + c - 18); ctx.lineTo(px + c * 0.55, py + c - 34); ctx.stroke();
  }
  if (code === "F") { // ember brazier, animated flame
    ctx.fillStyle = "#2e2430"; ctx.fillRect(px + 8, py + 8, c - 16, c - 16);
    ctx.fillStyle = "#4a3542"; ctx.beginPath(); ctx.ellipse(px + c / 2, py + c * 0.68, 30, 13, 0, 0, 7); ctx.fill();
    const fl = ctx.createRadialGradient(px + c / 2, py + c * 0.52, 4, px + c / 2, py + c * 0.52, 44);
    fl.addColorStop(0, "rgba(255,230,160,.98)"); fl.addColorStop(0.5, "rgba(255,140,60,.85)");
    fl.addColorStop(1, "rgba(200,60,30,0)");
    ctx.fillStyle = fl; ctx.beginPath();
    ctx.moveTo(px + c / 2 - 24, py + c * 0.7);
    ctx.quadraticCurveTo(px + c / 2 - 6, py + c * 0.2, px + c / 2 + 4, py + c * 0.12);
    ctx.quadraticCurveTo(px + c / 2 + 22, py + c * 0.38, px + c / 2 + 24, py + c * 0.7);
    ctx.closePath(); ctx.fill();
  }
}
export function drawBoard(ctx, state, view = VIEW) {
  // bridge shadow + rails framing the deck
  ctx.fillStyle = "rgba(16,10,24,.55)";
  roundRect(ctx, view.boardX - 14, view.boardY - 8, view.boardW + 28, view.boardH + 34, 18); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, view);
  const sel = state.selected;
  if (sel && sel.alive && state.phase === "hero" && !sel.acted) {
    if (!sel.moved) for (const k of reachableTiles(sel, state.units).keys()) {
      const [x, y] = k.split(",").map(Number);
      ctx.fillStyle = "rgba(90,180,255,.42)";
      ctx.fillRect(view.boardX + x * view.cell + 4, view.boardY + y * view.cell + 4, view.cell - 8, view.cell - 8);
      ctx.strokeStyle = "rgba(190,230,255,.9)"; ctx.lineWidth = 3;
      ctx.strokeRect(view.boardX + x * view.cell + 4, view.boardY + y * view.cell + 4, view.cell - 8, view.cell - 8);
    }
    for (const t of attackTiles(sel)) {
      ctx.fillStyle = "rgba(255,90,70,.20)";
      ctx.fillRect(view.boardX + t.x * view.cell + 4, view.boardY + t.y * view.cell + 4, view.cell - 8, view.cell - 8);
    }
    for (const u of state.units) {
      if (u.alive && u.side === "enemy" && Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y) <= sel.range) {
        const c = tileCenter(u.x, u.y, view);
        ctx.strokeStyle = "#ff5347"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(c.px, c.py, view.cell * 0.46, 0, 7); ctx.stroke();
      }
    }
  }
  if (state.hover && state.phase === "hero") {
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3;
    ctx.strokeRect(view.boardX + state.hover.x * view.cell + 2, view.boardY + state.hover.y * view.cell + 2, view.cell - 4, view.cell - 4);
  }
  // enemy telegraphs: dashed intent arrows to their chosen hero
  if (state.phase !== "upgrade") for (const u of state.units) {
    if (!u.alive || u.side !== "enemy") continue;
    const intent = enemyIntent(u, state.units);
    if (!intent) continue;
    const a = tileCenter(u.x, u.y, view), b = tileCenter(intent.target.x, intent.target.y, view);
    ctx.strokeStyle = intent.inRange ? "rgba(255,70,60,.85)" : "rgba(255,160,90,.45)";
    ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(a.px, a.py - view.cell * 0.34);
    ctx.quadraticCurveTo((a.px + b.px) / 2, Math.min(a.py, b.py) - 56, b.px, b.py - view.cell * 0.34);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#ff5347";
    ctx.beginPath(); ctx.moveTo(b.px, b.py - view.cell * 0.52);
    ctx.lineTo(b.px - 11, b.py - view.cell * 0.52 - 18); ctx.lineTo(b.px + 11, b.py - view.cell * 0.52 - 18);
    ctx.closePath(); ctx.fill();
    // intent damage pill in the tile's top-left corner, clear of the HP bar
    const pillX = a.px - view.cell * 0.46, pillY = a.py - view.cell * 0.46;
    ctx.fillStyle = intent.inRange ? "#c92a20" : "rgba(160,90,40,.92)";
    roundRect(ctx, pillX, pillY, 52, 34, 9); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = "900 25px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText(`!${intent.damage}`, pillX + 26, pillY + 26);
  }
}
function drawFigure(ctx, u, px, py, s, t) {
  const bob = Math.sin(t / 420 + u.x * 2 + u.y) * 2.2;
  const flash = u.flash > 0;
  ctx.fillStyle = "rgba(10,6,16,.45)";
  ctx.beginPath(); ctx.ellipse(px, py + 34 * s, 30 * s, 10 * s, 0, 0, 7); ctx.fill();
  const body = flash ? "#ffffff" : u.cloak, trim = flash ? "#ffd9d9" : u.color;
  // cloak body — a tapered, shaded silhouette, never a rectangle
  const g = ctx.createLinearGradient(px - 26 * s, py - 30 * s, px + 26 * s, py + 36 * s);
  g.addColorStop(0, trim); g.addColorStop(0.55, body); g.addColorStop(1, "#1d1626");
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(px - 13 * s, py - 26 * s + bob);
  ctx.quadraticCurveTo(px - 30 * s, py + 8 * s, px - 24 * s, py + 36 * s);
  ctx.quadraticCurveTo(px, py + 44 * s, px + 24 * s, py + 36 * s);
  ctx.quadraticCurveTo(px + 30 * s, py + 8 * s, px + 13 * s, py - 26 * s + bob);
  ctx.quadraticCurveTo(px, py - 34 * s + bob, px - 13 * s, py - 26 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(12,8,20,.65)"; ctx.lineWidth = 3 * s; ctx.stroke();
  // belt + chest emblem
  ctx.fillStyle = "rgba(20,12,8,.8)"; ctx.fillRect(px - 17 * s, py + 8 * s + bob, 34 * s, 6 * s);
  ctx.fillStyle = "#ffe6a3"; ctx.beginPath(); ctx.arc(px, py - 4 * s + bob, 6 * s, 0, 7); ctx.fill();
  // head with skin, hair/hood per kind
  const skin = u.side === "hero" ? "#f2c79b" : u.kind === "raider" ? "#b7c97e" : u.kind === "ogre" ? "#c98a7e" : "#a8b39a";
  ctx.fillStyle = flash ? "#fff" : skin;
  ctx.beginPath(); ctx.arc(px, py - 40 * s + bob, 15 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(12,8,20,.5)"; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = "#241a20";
  ctx.beginPath(); ctx.arc(px - 5 * s, py - 40 * s + bob, 2.1 * s, 0, 7);
  ctx.arc(px + 5 * s, py - 40 * s + bob, 2.1 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = "#241a20"; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.arc(px, py - 33 * s + bob, 5 * s, 0.25, Math.PI - 0.25); ctx.stroke();
  if (u.kind === "knight") { // helm plume + shield + sword
    ctx.fillStyle = "#cfd8e6"; ctx.beginPath(); ctx.arc(px, py - 46 * s + bob, 16 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e05252"; ctx.beginPath();
    ctx.moveTo(px, py - 62 * s + bob); ctx.quadraticCurveTo(px + 20 * s, py - 58 * s + bob, px + 15 * s, py - 42 * s + bob);
    ctx.quadraticCurveTo(px + 6 * s, py - 52 * s + bob, px, py - 50 * s + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8fb6dd"; ctx.beginPath();
    ctx.moveTo(px - 34 * s, py - 16 * s + bob); ctx.lineTo(px - 14 * s, py - 22 * s + bob);
    ctx.lineTo(px - 14 * s, py + 16 * s); ctx.quadraticCurveTo(px - 24 * s, py + 28 * s, px - 34 * s, py + 16 * s);
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#274b73"; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.strokeStyle = "#e8eef7"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(px + 20 * s, py + 6 * s); ctx.lineTo(px + 40 * s, py - 34 * s + bob); ctx.stroke();
    ctx.strokeStyle = "#8a6d2a"; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(px + 14 * s, py - 2 * s); ctx.lineTo(px + 27 * s, py + 9 * s); ctx.stroke();
  } else if (u.kind === "archer") { // hood + bow + quiver
    ctx.fillStyle = "#2c5f3a"; ctx.beginPath(); ctx.arc(px, py - 44 * s + bob, 18 * s, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(px + 16 * s, py - 30 * s + bob, px, py - 34 * s + bob);
    ctx.quadraticCurveTo(px - 16 * s, py - 30 * s + bob, px - 18 * s, py - 44 * s + bob); ctx.fill();
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.arc(px + 30 * s, py - 8 * s + bob, 30 * s, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(px + 42 * s, py - 35 * s + bob); ctx.lineTo(px + 42 * s, py + 19 * s + bob); ctx.stroke();
    ctx.fillStyle = "#6b4a2c"; ctx.fillRect(px - 30 * s, py - 30 * s + bob, 9 * s, 30 * s);
  } else if (u.kind === "mage") { // pointed hat + ember staff
    ctx.fillStyle = "#5d2f16"; ctx.beginPath();
    ctx.moveTo(px - 20 * s, py - 48 * s + bob); ctx.lineTo(px + 6 * s, py - 86 * s + bob);
    ctx.lineTo(px + 20 * s, py - 48 * s + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e07b39"; ctx.fillRect(px - 21 * s, py - 52 * s + bob, 42 * s, 7 * s);
    ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(px + 28 * s, py + 30 * s); ctx.lineTo(px + 34 * s, py - 48 * s + bob); ctx.stroke();
    const orb = ctx.createRadialGradient(px + 35 * s, py - 56 * s + bob, 2, px + 35 * s, py - 56 * s + bob, 26 * s);
    orb.addColorStop(0, "rgba(255,240,190,1)"); orb.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(px + 35 * s, py - 56 * s + bob, 26 * s, 0, 7); ctx.fill();
  } else if (u.kind === "cleric") { // circlet + lantern on a crook
    ctx.strokeStyle = "#ffe6a3"; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.arc(px, py - 48 * s + bob, 15 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(px + 26 * s, py + 32 * s); ctx.lineTo(px + 30 * s, py - 52 * s + bob);
    ctx.quadraticCurveTo(px + 44 * s, py - 58 * s + bob, px + 44 * s, py - 44 * s + bob); ctx.stroke();
    const lamp = ctx.createRadialGradient(px + 44 * s, py - 32 * s + bob, 2, px + 44 * s, py - 32 * s + bob, 34 * s);
    lamp.addColorStop(0, "rgba(255,240,190,.98)"); lamp.addColorStop(1, "rgba(255,190,80,0)");
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(px + 44 * s, py - 32 * s + bob, 34 * s, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffe6a3"; roundRect(ctx, px + 36 * s, py - 42 * s + bob, 16 * s, 20 * s, 4 * s); ctx.fill();
    ctx.strokeStyle = "#8a6d2a"; ctx.lineWidth = 2.6 * s; ctx.stroke();
  } else if (u.kind === "raider") { // long ears + twin daggers
    ctx.fillStyle = skin;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(px + dir * 12 * s, py - 48 * s + bob);
      ctx.lineTo(px + dir * 34 * s, py - 62 * s + bob); ctx.lineTo(px + dir * 14 * s, py - 36 * s + bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "#e8eef7"; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(px - 22 * s, py + 4 * s); ctx.lineTo(px - 40 * s, py - 18 * s + bob);
    ctx.moveTo(px + 22 * s, py + 4 * s); ctx.lineTo(px + 40 * s, py - 18 * s + bob); ctx.stroke();
  } else if (u.kind === "brute") { // horned helm + great axe
    ctx.fillStyle = "#5a4632"; ctx.beginPath(); ctx.arc(px, py - 46 * s + bob, 17 * s, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.arc(px - 20 * s, py - 52 * s + bob, 12 * s, 0.4, 2.4);
    ctx.arc(px + 20 * s, py - 52 * s + bob, 12 * s, 0.7, 2.7); ctx.stroke();
    ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(px + 24 * s, py + 30 * s); ctx.lineTo(px + 38 * s, py - 40 * s + bob); ctx.stroke();
    ctx.fillStyle = "#cfd8e6"; ctx.beginPath();
    ctx.moveTo(px + 38 * s, py - 48 * s + bob); ctx.quadraticCurveTo(px + 62 * s, py - 34 * s + bob, px + 44 * s, py - 12 * s + bob);
    ctx.quadraticCurveTo(px + 36 * s, py - 28 * s + bob, px + 38 * s, py - 48 * s + bob); ctx.fill();
  } else if (u.kind === "shaman") { // bone mask + hex staff
    ctx.fillStyle = "#efe6d0"; ctx.beginPath(); ctx.ellipse(px, py - 40 * s + bob, 15 * s, 18 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#2a2138";
    ctx.beginPath(); ctx.arc(px - 6 * s, py - 44 * s + bob, 3.4 * s, 0, 7);
    ctx.arc(px + 6 * s, py - 44 * s + bob, 3.4 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = "#4c3573"; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(px - 7 * s, py - 30 * s + bob); ctx.lineTo(px + 7 * s, py - 30 * s + bob); ctx.stroke();
    ctx.strokeStyle = "#4c3573"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(px + 28 * s, py + 30 * s); ctx.lineTo(px + 34 * s, py - 46 * s + bob); ctx.stroke();
    ctx.fillStyle = "#c9a7ff"; ctx.beginPath(); ctx.arc(px + 35 * s, py - 56 * s + bob, 10 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(201,167,255,.7)"; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(px + 35 * s, py - 56 * s + bob, 17 * s, 0, 7); ctx.stroke();
  } else if (u.kind === "ogre") { // elite: tusks, spiked pauldrons, toll bell club
    ctx.fillStyle = "#efe6d0";
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(px + dir * 8 * s, py - 30 * s + bob);
      ctx.lineTo(px + dir * 13 * s, py - 44 * s + bob); ctx.lineTo(px + dir * 15 * s, py - 29 * s + bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#7a3b4c";
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.arc(px + dir * 27 * s, py - 22 * s + bob, 15 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#cfd8e6";
      ctx.beginPath(); ctx.moveTo(px + dir * 27 * s - 5 * s, py - 34 * s + bob);
      ctx.lineTo(px + dir * 27 * s, py - 52 * s + bob); ctx.lineTo(px + dir * 27 * s + 5 * s, py - 34 * s + bob);
      ctx.closePath(); ctx.fill(); ctx.fillStyle = "#7a3b4c";
    }
    ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 8 * s;
    ctx.beginPath(); ctx.moveTo(px + 30 * s, py + 28 * s); ctx.lineTo(px + 46 * s, py - 30 * s + bob); ctx.stroke();
    ctx.fillStyle = "#e8c85a"; ctx.beginPath(); ctx.arc(px + 48 * s, py - 40 * s + bob, 16 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = "#8a6d2a"; ctx.lineWidth = 3 * s; ctx.stroke();
  }
}
export function drawUnits(ctx, state, t, view = VIEW) {
  const units = state.units.filter((u) => u.alive).slice().sort((a, b) => a.y - b.y);
  for (const u of units) {
    const c = tileCenter(u.x, u.y, view);
    const scale = (view.cell / 96) * (u.elite ? 1.5 : 1.02);
    if (u.elite || state.selected === u) {
      const halo = ctx.createRadialGradient(c.px, c.py, 6, c.px, c.py, view.cell * (u.elite ? 0.85 : 0.62));
      halo.addColorStop(0, u.elite ? "rgba(255,90,110,.5)" : "rgba(255,230,160,.55)");
      halo.addColorStop(1, "rgba(255,200,90,0)");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(c.px, c.py, view.cell * (u.elite ? 0.85 : 0.62), 0, 7); ctx.fill();
      ctx.strokeStyle = u.elite ? "#ff7a90" : "#ffe6a3"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(c.px, c.py + view.cell * 0.4, view.cell * 0.42, view.cell * 0.16, 0, 0, 7); ctx.stroke();
    }
    if (u.acted && u.side === "hero") ctx.globalAlpha = 0.62;
    drawFigure(ctx, u, c.px, c.py + 6, scale, t);
    ctx.globalAlpha = 1;
    // HP bar + big numeral, readable when the sheet shrinks the still
    const bw = view.cell * 0.82, bx = c.px - bw / 2, by = c.py - view.cell * 0.52;
    ctx.fillStyle = "rgba(14,10,22,.82)"; roundRect(ctx, bx - 3, by - 3, bw + 6, 17, 6); ctx.fill();
    ctx.fillStyle = u.side === "hero" ? "#57d977" : "#ff5347";
    roundRect(ctx, bx, by, bw * Math.max(0, u.hp / u.maxHp), 11, 5); ctx.fill();
    ctx.font = "900 25px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(10,6,16,.92)"; ctx.lineWidth = 5;
    ctx.strokeText(String(u.hp), c.px, by - 6);
    ctx.fillStyle = "#fff"; ctx.fillText(String(u.hp), c.px, by - 6);
    if (u.marked > 0) {
      ctx.font = "900 26px system-ui, sans-serif"; ctx.fillStyle = "#ffd94d";
      ctx.strokeText("◎", c.px + bw / 2, by - 6); ctx.fillText("◎", c.px + bw / 2, by - 6);
    }
  }
  // floating damage numerals — the flank strike reads at a glance
  for (const f of state.fx) {
    const c = tileCenter(f.x, f.y, view);
    const rise = Math.min(1, f.t / 900) * 46;
    ctx.font = `900 ${f.flank ? 76 : 58}px system-ui, sans-serif`; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(60,8,8,.95)"; ctx.lineWidth = 10;
    ctx.strokeText(f.text, c.px, c.py - 30 - rise);
    ctx.fillStyle = f.flank ? "#ffd94d" : "#ffffff";
    ctx.fillText(f.text, c.px, c.py - 30 - rise);
    if (f.flank) {
      ctx.font = "900 34px system-ui, sans-serif";
      ctx.strokeText("FLANK!", c.px, c.py - 104 - rise);
      ctx.fillStyle = "#ffd94d"; ctx.fillText("FLANK!", c.px, c.py - 104 - rise);
    }
  }
}
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(24,18,38,.88)"; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,140,.55)"; ctx.lineWidth = 3; ctx.stroke();
}
export function drawHud(ctx, state) {
  // stakes line: bold, four words, huge — the cover promise
  ctx.textAlign = "left";
  ctx.font = "900 52px Georgia, serif";
  ctx.strokeStyle = "rgba(20,10,26,.9)"; ctx.lineWidth = 9;
  ctx.strokeText("HOLD THE BRIDGE", 64, 66);
  const title = ctx.createLinearGradient(64, 20, 560, 70);
  title.addColorStop(0, "#ffe6a3"); title.addColorStop(1, "#ffab63");
  ctx.fillStyle = title; ctx.fillText("HOLD THE BRIDGE", 64, 66);
  ctx.font = "700 25px system-ui, sans-serif"; ctx.fillStyle = "#f4e4ff";
  ctx.fillText("Emberfall Tactics · flank · telegraphs · lanterns", 66, 100);
  // wave / turn numerals at 46px
  panel(ctx, 876, 22, 340, 86);
  ctx.font = "800 24px system-ui, sans-serif"; ctx.fillStyle = "#cbb8e8"; ctx.textAlign = "center";
  ctx.fillText("WAVE", 952, 52); ctx.fillText("TURN", 1108, 52);
  ctx.font = "900 48px system-ui, sans-serif"; ctx.fillStyle = "#ffffff";
  ctx.fillText(`${state.wave}/3`, 952, 100); ctx.fillText(String(state.turn), 1108, 100);
  // turn-order strip with portrait chips
  panel(ctx, 876, 122, 340, 118);
  ctx.font = "800 23px system-ui, sans-serif"; ctx.fillStyle = "#cbb8e8"; ctx.textAlign = "left";
  ctx.fillText("TURN ORDER", 896, 152);
  const order = turnOrder(state.units).slice(0, 9);
  order.forEach((u, i) => {
    const cx = 908 + i * 35, cy = 196;
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.fill();
    ctx.strokeStyle = state.selected === u ? "#ffe6a3" : "rgba(255,255,255,.5)";
    ctx.lineWidth = state.selected === u ? 4 : 2; ctx.stroke();
    ctx.font = "900 19px system-ui, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.fillText(u.name[0], cx, cy + 7);
    if (u.acted && u.side === "hero") { ctx.fillStyle = "rgba(10,8,18,.55)"; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.fill(); }
  });
  // selected unit card + damage preview (feel: preview before you commit)
  panel(ctx, 876, 254, 340, 252);
  const sel = state.selected;
  ctx.textAlign = "left";
  if (sel) {
    drawFigure(ctx, sel, 936, 330, 0.92, 0);
    ctx.font = "900 38px system-ui, sans-serif"; ctx.fillStyle = "#fff";
    ctx.fillText(sel.name, 992, 316);
    ctx.font = "700 25px system-ui, sans-serif"; ctx.fillStyle = "#ffd9a3";
    ctx.fillText(sel.role, 992, 350);
    ctx.font = "900 46px system-ui, sans-serif"; ctx.fillStyle = "#57d977";
    ctx.fillText(`${sel.hp}`, 992, 404);
    ctx.font = "700 22px system-ui, sans-serif"; ctx.fillStyle = "#cbb8e8";
    ctx.fillText(`/${sel.maxHp} HP mv${sel.move} rg${sel.range}`, 1052, 404);
    ctx.font = "600 23px system-ui, sans-serif"; ctx.fillStyle = "#f4e4ff";
    wrapText(ctx, sel.ability, 896, 444, 302, 29);
  }
  if (state.preview) {
    panel(ctx, 876, 520, 340, 96);
    ctx.font = "900 34px system-ui, sans-serif"; ctx.fillStyle = "#ffd94d"; ctx.textAlign = "left";
    ctx.fillText(state.preview.headline, 896, 556);
    ctx.font = "600 21px system-ui, sans-serif"; ctx.fillStyle = "#fff";
    wrapText(ctx, state.preview.text, 896, 584, 304, 25);
  } else {
    panel(ctx, 876, 520, 340, 96);
    ctx.font = "700 24px system-ui, sans-serif"; ctx.fillStyle = "#f4e4ff"; ctx.textAlign = "left";
    wrapText(ctx, state.message, 896, 556, 304, 30);
  }
  // end-turn button
  const btn = state.endTurnRect;
  ctx.fillStyle = state.phase === "hero" ? "#e07b39" : "#5a4a63";
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14); ctx.fill();
  ctx.strokeStyle = "#ffe6a3"; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = "900 32px system-ui, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = "center";
  ctx.fillText(state.phase === "enemy" ? "ENEMY PHASE" : "END TURN ⏎", btn.x + btn.w / 2, btn.y + 42);
  ctx.font = "600 21px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,240,220,.9)"; ctx.textAlign = "left";
  ctx.fillText("Click hero → blue tile moves · red ring attacks · Tab cycles · R restarts", 64, 706);
}
function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = String(text).split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) { ctx.fillText(line, x, yy); line = word; yy += lineH; }
    else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
export function drawUpgrade(ctx, state, t) {
  // split scene + board: surviving squad on a zoomed 6-column crop at left,
  // three upgrade cards at right — never a full-screen panel.
  const view = { boardX: 36, boardY: 132, cell: 118 };
  view.boardW = COLS * view.cell; view.boardH = ROWS * view.cell;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, 740, 720); ctx.clip();
  drawBoard(ctx, { ...state, selected: null, hover: null }, view);
  drawUnits(ctx, state, t, view);
  // victory dressing: lantern bunting, war banners, dropped enemy weapons
  ctx.strokeStyle = "rgba(30,20,40,.85)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(20, 140);
  ctx.quadraticCurveTo(380, 210, 740, 140); ctx.stroke();
  for (let i = 0; i < 11; i++) {
    const lx = 52 + i * 66, ly = 150 + Math.sin(i / 10 * Math.PI) * 34;
    const glow = ctx.createRadialGradient(lx, ly + 16, 2, lx, ly + 16, 30);
    glow.addColorStop(0, "rgba(255,236,180,.95)"); glow.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly + 16, 30, 0, 7); ctx.fill();
    ctx.fillStyle = i % 2 ? "#e05252" : "#e8c85a";
    roundRect(ctx, lx - 10, ly, 20, 28, 7); ctx.fill();
    ctx.strokeStyle = "#5d4230"; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const [bx, col] of [[44, "#3f7fbf"], [668, "#e07b39"]]) {
    ctx.fillStyle = "#3a2c1e"; ctx.fillRect(bx, 250, 7, 300);
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(bx + 7, 258); ctx.lineTo(bx + 62, 278); ctx.lineTo(bx + 7, 330);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe6a3"; ctx.beginPath(); ctx.arc(bx + 24, 290, 9, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "#cfd8e6"; ctx.lineWidth = 5;
  for (const [wx, wy, a] of [[210, 640, 0.6], [520, 430, -0.8], [620, 660, 0.3], [150, 470, 1.1]]) {
    ctx.beginPath(); ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(a) * 52, wy + Math.sin(a) * 52); ctx.stroke();
    ctx.strokeStyle = "#8a6d2a";
    ctx.beginPath(); ctx.moveTo(wx - Math.sin(a) * 12, wy + Math.cos(a) * 12);
    ctx.lineTo(wx + Math.sin(a) * 12, wy - Math.cos(a) * 12); ctx.stroke();
    ctx.strokeStyle = "#cfd8e6";
  }
  ctx.restore();
  ctx.font = "900 52px Georgia, serif"; ctx.textAlign = "left";
  ctx.strokeStyle = "rgba(20,10,26,.9)"; ctx.lineWidth = 9;
  ctx.strokeText("WAVE CLEARED!", 48, 74);
  ctx.fillStyle = "#ffe6a3"; ctx.fillText("WAVE CLEARED!", 48, 74);
  ctx.font = "800 30px system-ui, sans-serif"; ctx.fillStyle = "#fff";
  const squadHp = state.units.filter((u) => u.side === "hero").reduce((s, u) => s + Math.max(0, u.hp), 0);
  ctx.fillText(`Squad HP ${squadHp} · choose one blessing`, 50, 116);
  state.upgradeRects = state.upgrades.map((up, i) => {
    const x = 768, y = 120 + i * 188, w = 452, h = 168;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#4a3566"); g.addColorStop(1, "#2a2138");
    ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = "#ffd98c"; ctx.lineWidth = 4; ctx.stroke();
    ctx.font = "900 64px system-ui, sans-serif"; ctx.fillStyle = "#ffd94d"; ctx.textAlign = "center";
    ctx.fillText(up.icon, x + 66, y + 104);
    ctx.textAlign = "left"; ctx.font = "900 36px system-ui, sans-serif"; ctx.fillStyle = "#fff";
    ctx.fillText(up.title, x + 128, y + 66);
    ctx.font = "600 27px system-ui, sans-serif"; ctx.fillStyle = "#f4e4ff";
    const textEnd = wrapText(ctx, up.text, x + 128, y + 106, 308, 33);
    ctx.font = "800 24px system-ui, sans-serif"; ctx.fillStyle = "#cbb8e8";
    ctx.fillText(`Press ${i + 1}`, x + 128, Math.min(y + 154, textEnd + 38));
    return { x, y, w, h, index: i };
  });
}
export function drawEnd(ctx, state) {
  ctx.fillStyle = "rgba(18,12,30,.62)"; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = "center";
  ctx.font = "900 84px Georgia, serif";
  ctx.strokeStyle = "rgba(20,10,26,.95)"; ctx.lineWidth = 12;
  const headline = state.phase === "won" ? "DAWN BREAKS!" : "THE BRIDGE FALLS";
  ctx.strokeText(headline, 640, 300);
  ctx.fillStyle = state.phase === "won" ? "#ffe6a3" : "#ff9a8a";
  ctx.fillText(headline, 640, 300);
  ctx.font = "700 34px system-ui, sans-serif"; ctx.fillStyle = "#fff";
  ctx.fillText(state.phase === "won"
    ? `All three waves held in ${state.turn} turns. The lanterns still burn.`
    : "The toll is collected in darkness. Regroup and try again.", 640, 362);
  ctx.font = "900 36px system-ui, sans-serif"; ctx.fillStyle = "#ffd94d";
  ctx.fillText("Press R or click to play again", 640, 440);
}
export { previewDamage };
