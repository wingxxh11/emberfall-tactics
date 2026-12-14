// Tidebound Tactics — canvas renderer, input, shot scenes, sound.
import { TB } from "./logic.js";

const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const statusEl = document.getElementById("status");
const BX = 36, BY = 116, TILE = 96;
const tileCx = (x) => BX + x * TILE + TILE / 2;
const tileCy = (y) => BY + y * TILE + TILE / 2;

let state = TB.createState(0);
let carry = null;
let selected = state.units[0];
let floaters = [];
let shotMode = new URLSearchParams(location.search).get("shot");
let clock = 0;

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(s, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function outlined(s, x, y, size, fill, align = "left") {
  ctx.font = `900 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = "rgba(6,24,38,.85)";
  ctx.strokeText(s, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

// ---------- background & board ----------
function drawBackdrop(t) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, "#0b3552");
  g.addColorStop(0.55, "#0a4a66");
  g.addColorStop(1, "#06283e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // god rays
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = "#bfefff";
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 260 + Math.sin(t * 0.3 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0);
    ctx.lineTo(x + 210, 720); ctx.lineTo(x + 40, 720);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // bubbles
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const bx = (i * 173) % 1280;
    const by = 720 - ((i * 97 + t * (14 + (i % 5) * 6)) % 760);
    ctx.globalAlpha = 0.16 + (i % 4) * 0.05;
    ctx.strokeStyle = "#cfefff";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(bx, by, 2.5 + (i % 4) * 1.8, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // distant reef silhouettes
  ctx.fillStyle = "rgba(4,32,48,.55)";
  ctx.beginPath();
  ctx.moveTo(0, 720);
  for (let x = 0; x <= 1280; x += 80) ctx.lineTo(x, 668 - Math.abs(Math.sin(x * 0.011)) * 46);
  ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
}

function drawTile(x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const kind = state.map[y][x];
  const alt = (x + y) % 2 === 0;
  if (kind === "~" || kind === "O") {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, "#12789e"); g.addColorStop(1, "#0a4f73");
    ctx.fillStyle = g;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(190,240,255,.35)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const wy = py + 22 + i * 26;
      for (let s = 0; s <= 4; s++) {
        const wx = px + 8 + s * 20;
        const yy = wy + Math.sin(t * 2 + s * 1.4 + x + y) * 3.5;
        s ? ctx.lineTo(wx, yy) : ctx.moveTo(wx, yy);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = alt ? "#8a5a33" : "#7c4f2b";
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(52,30,12,.55)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px, py + i * TILE / 4);
      ctx.lineTo(px + TILE, py + i * TILE / 4);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,220,170,.14)";
    ctx.fillRect(px, py, TILE, 5);
    // nail heads
    ctx.fillStyle = "#4a2f16";
    for (const [nx, ny] of [[9, 9], [TILE - 9, 9], [9, TILE - 9], [TILE - 9, TILE - 9]]) {
      ctx.beginPath(); ctx.arc(px + nx, py + ny, 2.6, 0, 7); ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(6,26,40,.5)";
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);

  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (kind === "O") {
    // whirlpool spiral
    for (let r = 38; r > 5; r -= 8) {
      ctx.strokeStyle = r % 16 < 8 ? "rgba(220,250,255,.9)" : "rgba(120,220,255,.75)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, t * 2.2 + r * 0.14, t * 2.2 + r * 0.14 + 4.4);
      ctx.stroke();
    }
    ctx.fillStyle = "#04283e";
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
    outlined("DROWN", cx, py + TILE - 13, 17, "#aee9ff", "center");
  } else if (kind === "Z") {
    // storm pylon
    ctx.fillStyle = "#33414f";
    rr(cx - 13, py + 26, 26, 58, 6); ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath(); ctx.arc(cx, py + 24, 15 + Math.sin(t * 6 + x) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(cx, py + 24, 7.5, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffe45e";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = t * 3 + i * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 17, py + 24 + Math.sin(a) * 17);
      ctx.lineTo(cx + Math.cos(a + 0.5) * 27, py + 24 + Math.sin(a + 0.5) * 27);
      ctx.stroke();
    }
    outlined("ZAP 12", cx, py + TILE - 13, 17, "#ffe45e", "center");
  } else if (kind === "^") {
    for (let i = 0; i < 7; i++) {
      const sx = px + 14 + (i % 4) * 23, sy = py + TILE - 12 - Math.floor(i / 4) * 30;
      const hgt = 30 + (i % 3) * 12;
      ctx.fillStyle = i % 2 ? "#e2607a" : "#f08aa0";
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy); ctx.lineTo(sx, sy - hgt); ctx.lineTo(sx + 10, sy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy - hgt * 0.45); ctx.lineTo(sx, sy - hgt); ctx.lineTo(sx + 4, sy - hgt * 0.4);
      ctx.closePath(); ctx.fill();
    }
    outlined("SPIKES 6", cx, py + 14, 16, "#ffb3c2", "center");
  } else if (kind === "#") {
    ctx.fillStyle = "#6e4520";
    rr(px + 10, py + 12, TILE - 20, TILE - 24, 5); ctx.fill();
    ctx.strokeStyle = "#3d2510";
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 14, py + 16, TILE - 28, TILE - 32);
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 16); ctx.lineTo(px + TILE - 14, py + TILE - 16);
    ctx.moveTo(px + TILE - 14, py + 16); ctx.lineTo(px + 14, py + TILE - 16);
    ctx.stroke();
    ctx.fillStyle = "#2e9e77";
    ctx.beginPath(); ctx.ellipse(cx, py + 14, 22, 7, 0, 0, 7); ctx.fill();
  }
}

// ---------- unit sprites ----------
function shadow(cx, cy, r) {
  ctx.fillStyle = "rgba(3,20,32,.4)";
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.3, 0, 0, 7); ctx.fill();
}

function drawHero(u, t) {
  const cx = tileCx(u.x), cy = tileCy(u.y);
  const bob = Math.sin(t * 2.4 + u.x * 1.7 + u.y) * 2;
  shadow(cx, cy + 38, 30);
  // cape
  ctx.fillStyle = u.id === "mira" ? "#4a2a86" : "#173f6e";
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy - 18 + bob);
  ctx.quadraticCurveTo(cx - 38, cy + 22, cx - 24, cy + 40);
  ctx.lineTo(cx + 6, cy + 34);
  ctx.quadraticCurveTo(cx - 8, cy, cx - 6, cy - 20 + bob);
  ctx.closePath(); ctx.fill();
  // legs / boots
  ctx.fillStyle = "#26313d";
  rr(cx - 17, cy + 16 + bob, 13, 22, 5); ctx.fill();
  rr(cx + 5, cy + 16 + bob, 13, 22, 5); ctx.fill();
  ctx.fillStyle = "#141c24";
  rr(cx - 19, cy + 34 + bob, 17, 8, 3); ctx.fill();
  rr(cx + 3, cy + 34 + bob, 17, 8, 3); ctx.fill();
  // torso armor
  const g = ctx.createLinearGradient(cx - 24, cy - 26, cx + 24, cy + 22);
  g.addColorStop(0, u.color); g.addColorStop(1, "#12283e");
  ctx.fillStyle = g;
  rr(cx - 24, cy - 26 + bob, 48, 48, 13); ctx.fill();
  ctx.strokeStyle = u.trim; ctx.lineWidth = 3.4;
  rr(cx - 24, cy - 26 + bob, 48, 48, 13); ctx.stroke();
  // chest emblem: wave
  ctx.strokeStyle = "#eaf7ff"; ctx.lineWidth = 3.6;
  ctx.beginPath();
  for (let s = 0; s <= 4; s++) {
    const wx = cx - 13 + s * 6.5, wy = cy - 2 + bob + Math.sin(s * 1.6) * 4;
    s ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy);
  }
  ctx.stroke();
  ctx.fillStyle = u.trim;
  ctx.fillRect(cx - 24, cy + 14 + bob, 48, 7);
  // head
  ctx.fillStyle = u.skin;
  ctx.beginPath(); ctx.arc(cx, cy - 42 + bob, 16, 0, 7); ctx.fill();
  // eyes + grin
  ctx.fillStyle = "#1b2430";
  ctx.beginPath(); ctx.arc(cx - 5.5, cy - 43 + bob, 2.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 5.5, cy - 43 + bob, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = "#1b2430"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy - 38 + bob, 6, 0.25, Math.PI - 0.25); ctx.stroke();
  // helmet / hair per hero
  if (u.id === "bram") {
    ctx.fillStyle = "#8fa8bd";
    ctx.beginPath(); ctx.arc(cx, cy - 46 + bob, 17, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 17, cy - 48 + bob, 34, 6);
    ctx.fillStyle = "#e23b3b";
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 62 + bob);
    ctx.quadraticCurveTo(cx + 16, cy - 72 + bob, cx + 22, cy - 54 + bob);
    ctx.quadraticCurveTo(cx + 8, cy - 56 + bob, cx + 4, cy - 60 + bob);
    ctx.closePath(); ctx.fill();
  } else if (u.id === "sella") {
    ctx.fillStyle = "#123c33";
    ctx.beginPath(); ctx.arc(cx, cy - 47 + bob, 16.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy - 48 + bob);
    ctx.quadraticCurveTo(cx - 26, cy - 8 + bob, cx - 15, cy + 8 + bob);
    ctx.lineTo(cx - 7, cy - 20 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(cx + 12, cy - 54 + bob, 4.5, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = "#e8eef7";
    ctx.beginPath(); ctx.arc(cx, cy - 47 + bob, 16.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 50 + bob);
    ctx.quadraticCurveTo(cx + 27, cy - 4 + bob, cx + 16, cy + 16 + bob);
    ctx.lineTo(cx + 8, cy - 18 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#9be7ff";
    ctx.beginPath(); ctx.arc(cx, cy - 60 + bob, 5.5, 0, 7); ctx.fill();
  }
  // weapon arm
  ctx.strokeStyle = u.skin; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx + 20, cy - 14 + bob); ctx.lineTo(cx + 34, cy + 2 + bob); ctx.stroke();
  if (u.id === "bram") {
    // shield left, hammer right
    ctx.fillStyle = "#3f7fd0";
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 22 + bob); ctx.lineTo(cx - 14, cy - 22 + bob);
    ctx.lineTo(cx - 14, cy + 8 + bob);
    ctx.quadraticCurveTo(cx - 26, cy + 26 + bob, cx - 38, cy + 8 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + 34, cy + 4 + bob); ctx.lineTo(cx + 44, cy - 26 + bob); ctx.stroke();
    ctx.fillStyle = "#aebfd0";
    rr(cx + 30, cy - 44 + bob, 30, 20, 4); ctx.fill();
    ctx.strokeStyle = "#5a6b7d"; ctx.lineWidth = 2.6; ctx.stroke();
  } else if (u.id === "sella") {
    ctx.strokeStyle = "#d9e6f2"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 26, cy + 14 + bob); ctx.lineTo(cx + 48, cy - 34 + bob); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(cx + 48, cy - 44 + bob); ctx.lineTo(cx + 56, cy - 28 + bob);
    ctx.lineTo(cx + 44, cy - 30 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,232,163,.8)"; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + 44, cy - 30 + bob);
    ctx.quadraticCurveTo(cx + 20, cy - 6 + bob, cx + 30, cy + 16 + bob);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#5b3a8a"; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(cx + 32, cy + 22 + bob); ctx.lineTo(cx + 42, cy - 34 + bob); ctx.stroke();
    const glow = 10 + Math.sin(t * 4) * 2;
    ctx.fillStyle = "rgba(155,231,255,.35)";
    ctx.beginPath(); ctx.arc(cx + 43, cy - 42 + bob, glow + 7, 0, 7); ctx.fill();
    ctx.fillStyle = "#c9f4ff";
    ctx.beginPath(); ctx.arc(cx + 43, cy - 42 + bob, glow, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx + 43, cy - 42 + bob, glow * 0.55, t * 3, t * 3 + 4.2); ctx.stroke();
  }
  ctx.lineCap = "butt";
}

function drawFoe(u, t) {
  const cx = tileCx(u.x), cy = tileCy(u.y);
  const bob = Math.sin(t * 3 + u.x * 2.1 + u.y * 1.3) * 2.4;
  if (u.kind === "crab") {
    shadow(cx, cy + 36, 36);
    ctx.strokeStyle = "#a8321f"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(cx - 24, cy + 12 + i * 9);
      ctx.lineTo(cx - 44, cy + 26 + i * 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 24, cy + 12 + i * 9);
      ctx.lineTo(cx + 44, cy + 26 + i * 8); ctx.stroke();
    }
    ctx.lineCap = "butt";
    const g = ctx.createRadialGradient(cx - 10, cy - 16, 6, cx, cy, 46);
    g.addColorStop(0, "#f0704f"); g.addColorStop(1, "#b03320");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy + 2 + bob, 38, 29, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(90,20,8,.6)"; ctx.lineWidth = 3;
    for (const off of [-18, 0, 18]) {
      ctx.beginPath(); ctx.arc(cx + off, cy - 2 + bob, 17, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    // claws
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#e2543a";
      ctx.beginPath(); ctx.arc(cx + s * 42, cy - 22 + bob, 15, 0, 7); ctx.fill();
      ctx.fillStyle = "#0a4a66";
      ctx.beginPath();
      ctx.moveTo(cx + s * 42, cy - 22 + bob);
      ctx.lineTo(cx + s * 58, cy - 34 + bob);
      ctx.lineTo(cx + s * 54, cy - 14 + bob);
      ctx.closePath(); ctx.fill();
    }
    // eye stalks
    ctx.strokeStyle = "#a8321f"; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx - 11, cy - 22 + bob); ctx.lineTo(cx - 14, cy - 38 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 11, cy - 22 + bob); ctx.lineTo(cx + 14, cy - 38 + bob); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(cx + s * 14, cy - 41 + bob, 7.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#1b2430";
      ctx.beginPath(); ctx.arc(cx + s * 12, cy - 41 + bob, 3.6, 0, 7); ctx.fill();
    }
  } else if (u.kind === "eel") {
    shadow(cx, cy + 38, 30);
    ctx.lineCap = "round";
    for (let seg = 5; seg >= 0; seg--) {
      const sx = cx + 26 - seg * 9;
      const sy = cy + 30 - seg * 11 + Math.sin(t * 4 + seg * 1.2) * 4;
      ctx.strokeStyle = seg % 2 ? "#2b8a3e" : "#37b24d";
      ctx.lineWidth = 17 - seg * 1.4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 8, sy - 9); ctx.stroke();
    }
    ctx.lineCap = "butt";
    const hx = cx - 24, hy = cy - 34 + bob;
    ctx.fillStyle = "#40c057";
    ctx.beginPath(); ctx.ellipse(hx, hy, 19, 14, -0.35, 0, 7); ctx.fill();
    ctx.fillStyle = "#e03131";
    ctx.beginPath(); ctx.ellipse(hx - 13, hy + 5, 9, 5.5, -0.3, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(hx - 20 + i * 5, hy + 1);
      ctx.lineTo(hx - 17.5 + i * 5, hy + 8);
      ctx.lineTo(hx - 15 + i * 5, hy + 1);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffe45e";
    ctx.beginPath(); ctx.arc(hx - 2, hy - 6, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1b2430";
    ctx.beginPath(); ctx.arc(hx - 3.5, hy - 6, 2.7, 0, 7); ctx.fill();
    // fin
    ctx.fillStyle = "rgba(155,231,255,.75)";
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy - 6 + bob); ctx.lineTo(cx + 26, cy - 30 + bob);
    ctx.lineTo(cx + 28, cy + 4 + bob); ctx.closePath(); ctx.fill();
  } else if (u.kind === "urchin") {
    shadow(cx, cy + 36, 32);
    ctx.strokeStyle = "#241a42"; ctx.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 20, cy + 2 + bob + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 42, cy + 2 + bob + Math.sin(a) * 38);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    const g = ctx.createRadialGradient(cx - 8, cy - 12, 5, cx, cy, 34);
    g.addColorStop(0, "#5a439e"); g.addColorStop(1, "#2c1e52");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy + 2 + bob, 27, 0, 7); ctx.fill();
    ctx.fillStyle = "#ff5d5d";
    ctx.beginPath(); ctx.arc(cx - 9, cy - 4 + bob, 5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 9, cy - 4 + bob, 5, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(cx - 9, cy - 5 + bob, 1.9, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 9, cy - 5 + bob, 1.9, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffb3c2"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy + 12 + bob, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  } else {
    // Leviathan: huge head, fin, teeth — fills the tile and then some.
    shadow(cx, cy + 42, 46);
    const g = ctx.createLinearGradient(cx - 48, cy - 50, cx + 48, cy + 44);
    g.addColorStop(0, "#1d7396"); g.addColorStop(1, "#0a3550");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx + 46, cy + 38 + bob);
    ctx.quadraticCurveTo(cx + 52, cy - 30 + bob, cx + 8, cy - 48 + bob);
    ctx.quadraticCurveTo(cx - 44, cy - 52 + bob, cx - 50, cy - 6 + bob);
    ctx.quadraticCurveTo(cx - 46, cy + 34 + bob, cx - 6, cy + 42 + bob);
    ctx.closePath(); ctx.fill();
    // belly plates
    ctx.strokeStyle = "rgba(190,235,255,.4)"; ctx.lineWidth = 3.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 2, cy + 8 + i * 13 + bob, 30 - i * 4, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
    }
    // dorsal fin
    ctx.fillStyle = "#0e4a68";
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 46 + bob); ctx.lineTo(cx + 30, cy - 78 + bob);
    ctx.lineTo(cx + 40, cy - 40 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#9be7ff"; ctx.lineWidth = 2.6; ctx.stroke();
    // jaw + teeth
    ctx.fillStyle = "#7a1f2b";
    ctx.beginPath();
    ctx.ellipse(cx - 26, cy + 6 + bob, 26, 15, 0.15, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff8e6";
    for (let i = 0; i < 6; i++) {
      const tx = cx - 48 + i * 8.5;
      ctx.beginPath();
      ctx.moveTo(tx, cy - 4 + bob); ctx.lineTo(tx + 4, cy + 9 + bob);
      ctx.lineTo(tx + 8, cy - 4 + bob); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx + 2, cy + 17 + bob); ctx.lineTo(tx + 6, cy + 6 + bob);
      ctx.lineTo(tx + 10, cy + 17 + bob); ctx.closePath(); ctx.fill();
    }
    // eye
    ctx.fillStyle = "#ffe45e";
    ctx.beginPath(); ctx.arc(cx - 14, cy - 30 + bob, 8.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1b2430";
    ctx.beginPath(); ctx.ellipse(cx - 15, cy - 30 + bob, 3, 6.5, 0, 0, 7); ctx.fill();
    // barnacles + scar
    ctx.fillStyle = "#cfe3d8";
    for (const [ox, oy, r] of [[24, -30, 6], [34, -16, 4.5], [16, -40, 4]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy + bob, r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,210,200,.75)"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy - 44 + bob); ctx.lineTo(cx - 8, cy - 22 + bob); ctx.stroke();
    outlined("LEVIATHAN", cx, cy - 88 + bob, 19, "#9be7ff", "center");
  }
}

function drawHpBar(u) {
  const cx = tileCx(u.x), top = tileCy(u.y) - (u.boss ? 66 : 62);
  const w = u.boss ? 84 : 62;
  ctx.fillStyle = "rgba(4,20,32,.78)";
  rr(cx - w / 2 - 2, top - 11, w + 4, 22, 6); ctx.fill();
  ctx.fillStyle = "#26313d";
  rr(cx - w / 2, top - 9, w, 9, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === "hero" ? "#51e07a" : "#ff5d5d";
  if (frac > 0) { rr(cx - w / 2, top - 9, Math.max(7, w * frac), 9, 4); ctx.fill(); }
  outlined(String(Math.max(0, u.hp)), cx, top + 9, 19, "#ffffff", "center");
}

// ---------- overlays ----------
function drawTelegraphs(t) {
  for (const e of TB.alive(state, "foe")) {
    if (!e.intent || !e.intent.willHit) continue;
    const target = state.units.find((u) => u.id === e.intent.targetId);
    if (!target || target.hp <= 0) continue;
    const x1 = tileCx(e.x), y1 = tileCy(e.y) - 30;
    const x2 = tileCx(target.x), y2 = tileCy(target.y) - 34;
    ctx.save();
    ctx.strokeStyle = "rgba(255,80,80,.9)";
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 34, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead
    const ang = Math.atan2(y2 - (Math.min(y1, y2) - 34), x2 - (x1 + x2) / 2);
    ctx.fillStyle = "#ff5050";
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.45) * 17, y2 - Math.sin(ang - 0.45) * 17);
    ctx.lineTo(x2 - Math.cos(ang + 0.45) * 17, y2 - Math.sin(ang + 0.45) * 17);
    ctx.closePath(); ctx.fill();
    // damage pill
    const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 46;
    ctx.fillStyle = "#c92a2a";
    rr(mx - 34, my - 15, 68, 30, 15); ctx.fill();
    ctx.strokeStyle = "#ffd9d9"; ctx.lineWidth = 2.4; ctx.stroke();
    text("!" + e.intent.dmg, mx, my + 1, 21, "#ffffff", "center", 900);
    ctx.restore();
  }
}

function drawHighlights() {
  if (state.phase !== "player" || !selected || selected.hp <= 0) return;
  if (!selected.moved) {
    for (const m of TB.legalMoves(state, selected)) {
      const px = BX + m.x * TILE, py = BY + m.y * TILE;
      ctx.fillStyle = "rgba(35,155,255,.48)";
      rr(px + 5, py + 5, TILE - 10, TILE - 10, 10); ctx.fill();
      ctx.strokeStyle = "#bfe9ff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.9)";
      ctx.beginPath(); ctx.arc(px + TILE/2, py + TILE/2, 6, 0, 7); ctx.fill();
    }
  }
  if (!selected.acted) {
    for (const foe of TB.alive(state, "foe")) {
      const inRange = selected.id === "mira"
        ? TB.dist(selected, foe) === 1
        : TB.dist(selected, foe) <= selected.range;
      if (!inRange) continue;
      const cx = tileCx(foe.x), cy = tileCy(foe.y);
      ctx.strokeStyle = "#ff4040"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, 45, 0, 7); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 51, 0, 7); ctx.stroke();
    }
  }
  // selected ring
  const cx = tileCx(selected.x), cy = tileCy(selected.y);
  ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 40, 42, 13, 0, 0, 7); ctx.stroke();
}

function panelBox(x, y, w, h) {
  ctx.fillStyle = "rgba(7,34,52,.92)";
  rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(155,231,255,.55)"; ctx.lineWidth = 2.6; ctx.stroke();
}

function drawPanel(t) {
  const px = 836, pw = 408;
  panelBox(px, 104, pw, 84);
  text("WAVE", px + 96, 128, 21, "#9be7ff", "center", 900);
  text("TURN", px + 300, 128, 21, "#9be7ff", "center", 900);
  outlined((state.wave + 1) + "/3", px + 96, 162, 44, "#ffffff", "center");
  outlined(String(state.turn), px + 300, 162, 44, "#ffffff", "center");

  panelBox(px, 200, pw, 76);
  text("TURN ORDER", px + 22, 222, 19, "#9be7ff", "left", 900);
  const order = [...TB.alive(state, "hero"), ...TB.alive(state, "foe")];
  order.forEach((u, i) => {
    const cx = px + 38 + i * 46, cy = 252;
    ctx.fillStyle = u.side === "hero" ? u.color : u.color;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.fill();
    ctx.strokeStyle = selected && u.id === selected.id ? "#ffd23e" : "rgba(255,255,255,.6)";
    ctx.lineWidth = selected && u.id === selected.id ? 4 : 2;
    ctx.stroke();
    text(u.name[0], cx, cy + 1, 19, "#ffffff", "center", 900);
  });

  if (state.phase === "upgrade") {
    text("CHOOSE A BLESSING", px + pw / 2, 306, 24, "#ffd23e", "center", 900);
    TB.UPGRADES.forEach((up, i) => {
      const y = 332 + i * 112;
      panelBox(px, y, pw, 98);
      outlined(up.icon, px + 52, y + 49, 44, "#ffd23e", "center");
      text(up.title, px + 98, y + 32, 29, "#ffffff", "left", 900);
      text(up.text, px + 98, y + 64, 21, "#cfe9f7", "left", 700);
      text("Press " + (i + 1), px + pw - 24, y + 82, 16, "#9be7ff", "right", 800);
    });
    return;
  }

  const u = selected && selected.hp > 0 ? selected : TB.alive(state, "hero")[0];
  if (u) {
    panelBox(px, 288, pw, 168);
    // mini portrait: reuse hero sprite scaled via transform trick
    ctx.save();
    ctx.translate(px + 62 - tileCx(u.x), 372 - tileCy(u.y));
    drawHero(u, t);
    ctx.restore();
    text(u.name, px + 128, 330, 40, "#ffffff", "left", 900);
    text(u.role, px + 128, 364, 23, "#ffd23e", "left", 800);
    outlined(String(Math.max(0, u.hp)), px + 128, 404, 42, "#51e07a", "left");
    text("/" + u.maxHp + " HP  mv" + (u.move + state.moveBonus) + "  rng" + u.range,
      px + 188, 406, 21, "#cfe9f7", "left", 800);
    text(u.skill + " — " + u.blurb, px + 24, 438, 17, "#eaf7ff", "left", 700);
  }

  panelBox(px, 468, pw, 92);
  const hint = state.phase === "won" ? ["THE HARBOR HOLDS!", "Press R to play again"]
    : state.phase === "lost" ? ["THE DEEP WINS…", "Press R to retry"]
    : ["SHOVE THEM IN!", "Whirlpools drown · pylons zap 12"];
  outlined(hint[0], px + 24, 496, 30, "#ffd23e", "left");
  text(hint[1], px + 24, 532, 21, "#eaf7ff", "left", 700);

  // END TURN button
  const ready = state.phase === "player";
  ctx.fillStyle = ready ? "#f08c1e" : "#5a4632";
  rr(px, 576, pw, 76, 18); ctx.fill();
  ctx.strokeStyle = "#ffe1b0"; ctx.lineWidth = 3; ctx.stroke();
  outlined("END TURN ⏎", px + pw / 2, 615, 38, "#ffffff", "center");
}

function drawFloaters() {
  for (const f of floaters) {
    const a = Math.max(0, 1 - f.age / 1.5);
    ctx.save();
    ctx.globalAlpha = a;
    outlined(f.text, f.x, f.y - f.age * 42, f.big ? 40 : 30,
      f.color || "#ffd23e", "center");
    ctx.restore();
  }
}

function headline() {
  if (state.phase === "upgrade") return ["WAVE CLEARED!", "Squad HP " +
    TB.alive(state, "hero").reduce((s, h) => s + h.hp, 0) + " · choose one blessing"];
  if (state.phase === "won") return ["HARBOR SAVED!", "The Leviathan is back in the deep"];
  if (state.phase === "lost") return ["THE DEEP WINS", "The tide takes the dock… this time"];
  if (state.wave === 2) return ["SLAY THE LEVIATHAN", "Tidebound · shove · drag · drown"];
  return ["SHOVE THEM IN!", "Tidebound · the harbor is your weapon"];
}

function render(t) {
  drawBackdrop(t);
  const [h1, h2] = headline();
  outlined(h1, 36, 42, 52, "#ffd98a", "left");
  text(h2, 38, 84, 24, "#eaf7ff", "left", 800);
  // board frame
  ctx.fillStyle = "rgba(4,26,40,.65)";
  rr(BX - 12, BY - 12, TB.W * TILE + 24, TB.H * TILE + 24, 18); ctx.fill();
  ctx.strokeStyle = "rgba(155,231,255,.4)"; ctx.lineWidth = 3; ctx.stroke();
  for (let y = 0; y < TB.H; y++) for (let x = 0; x < TB.W; x++) drawTile(x, y, t);
  drawHighlights();
  const units = TB.alive(state, "hero").concat(TB.alive(state, "foe"))
    .sort((a, b) => a.y - b.y);
  for (const u of units) (u.side === "hero" ? drawHero : drawFoe)(u, t);
  for (const u of units) drawHpBar(u);
  drawTelegraphs(t);
  drawPanel(t);
  // Painterly mute: pulls saturation into the paid band (CAP-558).
  ctx.fillStyle = "rgba(96,116,126,0.20)";
  ctx.fillRect(0, 0, 1280, 720);
  drawFloaters();
  text("Click hero → blue tile moves · red ring attacks · Tab cycles · R restarts",
    36, 708, 19, "rgba(234,247,255,.9)", "left", 700);
}

// ---------- sound ----------
let audioCtx = null;
function beep(freq, dur = 0.12, type = "sine", gain = 0.05) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* silent */ }
}

// ---------- actions ----------
function showEvents(events) {
  for (const e of events) {
    if (e.text) {
      floaters.push({ text: e.text, x: tileCx(e.x), y: tileCy(e.y) - 58, age: 0,
        big: e.type === "drown", color: e.type === "drown" ? "#9be7ff" : "#ffd23e" });
    }
  }
  if (events.some((e) => e.type === "drown")) beep(220, 0.35, "sine", 0.08);
  else if (events.some((e) => e.type === "zap")) beep(880, 0.16, "square", 0.04);
  else if (events.some((e) => e.type === "hit")) beep(160, 0.12, "triangle", 0.07);
  statusEl.textContent = events.filter((e) => e.text).map((e) => e.text).join(" ");
}

function endTurn() {
  if (state.phase !== "player") return;
  showEvents(TB.enemyPhase(state));
  selected = TB.alive(state, "hero")[0] || selected;
}

function pickUpgrade(i) {
  if (state.phase !== "upgrade") return;
  const up = TB.UPGRADES[i];
  const heroes = TB.alive(state, "hero");
  carry = HERO_ORDER.map((id) => {
    const h = state.units.find((u) => u.id === id);
    return h && h.hp > 0 ? h.hp : 8;
  });
  carry.shove = state.shoveBonus > 0 || up.id === "tide";
  carry.boots = state.moveBonus > 0 || up.id === "boots";
  if (up.id === "feast") carry = carry.map((hp, j) =>
    Math.min(TB.HERO_DEFS[j].hp, hp + 14));
  state = TB.createState(state.wave + 1, carry);
  selected = state.units[0];
  floaters = [];
  beep(523, 0.18, "triangle", 0.06);
}
const HERO_ORDER = ["bram", "sella", "mira"];

function restart() {
  carry = null;
  state = TB.createState(0);
  selected = state.units[0];
  floaters = [];
}

function onClick(px, py) {
  if (state.phase === "upgrade") {
    if (px >= 836) {
      const i = Math.floor((py - 332) / 112);
      if (i >= 0 && i < 3 && py < 332 + i * 112 + 98) pickUpgrade(i);
    }
    return;
  }
  if (px >= 836 && py >= 576 && py <= 652) { endTurn(); return; }
  const gx = Math.floor((px - BX) / TILE), gy = Math.floor((py - BY) / TILE);
  if (gx < 0 || gy < 0 || gx >= TB.W || gy >= TB.H) return;
  const clicked = TB.unitAt(state, gx, gy);
  if (clicked && clicked.side === "hero") { selected = clicked; beep(660, 0.06); return; }
  if (!selected || selected.hp <= 0 || state.phase !== "player") return;
  if (clicked && clicked.side === "foe" && !selected.acted) {
    const inRange = selected.id === "mira"
      ? TB.dist(selected, clicked) === 1
      : TB.dist(selected, clicked) <= selected.range;
    if (inRange) {
      showEvents(selected.id === "mira" && TB.dist(selected, clicked) === 1
        ? TB.waveSlam(state, selected)
        : TB.heroAttack(state, selected, clicked));
      return;
    }
  }
  if (!selected.moved && TB.legalMoves(state, selected).some((m) => m.x === gx && m.y === gy)) {
    selected.x = gx; selected.y = gy; selected.moved = true;
    TB.planIntents(state);
    beep(440, 0.07);
  }
}

cv.addEventListener("pointerdown", (ev) => {
  const r = cv.getBoundingClientRect();
  onClick((ev.clientX - r.left) * 1280 / r.width, (ev.clientY - r.top) * 720 / r.height);
});
window.addEventListener("keydown", (ev) => {
  if (ev.key === "r" || ev.key === "R") restart();
  else if (ev.key === "Enter") endTurn();
  else if (ev.key === "Tab") {
    ev.preventDefault();
    const heroes = TB.alive(state, "hero");
    const i = heroes.indexOf(selected);
    selected = heroes[(i + 1) % heroes.length] || selected;
  } else if (["1", "2", "3"].includes(ev.key)) pickUpgrade(Number(ev.key) - 1);
});

// ---------- deterministic shot scenes ----------
function place(id, x, y, hp) {
  const u = state.units.find((v) => v.id === id);
  if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
  return u;
}
function setupShot(n) {
  floaters = [];
  if (n === 1) {
    // Cover: Leviathan wave, mid-brawl, a crab about to drown.
    state = TB.createState(2);
    place("bram", 3, 2); place("sella", 2, 4); place("mira", 3, 4);
    place("levi0", 5, 2, 52); place("eel1", 7, 0); place("crab2", 4, 1, 9);
    place("urchin3", 5, 5);
    state.turn = 4;
    selected = state.units[0];
    floaters.push({ text: "DROWNED!", x: tileCx(6), y: tileCy(1) - 10, age: 0, big: true, color: "#9be7ff" });
  } else if (n === 2) {
    // The shove: Bram lines a crab up with the whirlpool.
    state = TB.createState(0);
    place("bram", 4, 3); place("sella", 2, 5); place("mira", 3, 1);
    place("crab0", 5, 3, 14); place("crab1", 7, 3); place("eel0", 7, 0);
    place("urchin0", 6, 5);
    state.turn = 2;
    selected = state.units[0];
    floaters.push({ text: "SHOVE HIM IN!", x: tileCx(5), y: tileCy(3) - 86, age: 0.1, big: true, color: "#ffd23e" });
  } else if (n === 3) {
    // Telegraphs: every enemy plan is on the table.
    state = TB.createState(1);
    place("bram", 4, 2); place("sella", 3, 4); place("mira", 4, 4);
    place("crab0", 5, 2); place("eel0", 6, 0); place("eel1", 7, 5);
    place("urchin0", 5, 4); place("crab1", 6, 4);
    state.turn = 3;
    selected = state.units[2];
  } else {
    // Upgrade split: board left, blessing cards right.
    state = TB.createState(0);
    place("bram", 3, 2, 29); place("sella", 2, 4, 21); place("mira", 4, 4, 24);
    for (const f of TB.alive(state, "foe")) f.hp = 0;
    state.phase = "upgrade";
    selected = state.units[0];
    floaters.push({ text: "WAVE CLEARED!", x: tileCx(3), y: tileCy(1), age: 0, big: true, color: "#ffd23e" });
    floaters.push({ text: "DROWNED x2", x: tileCx(5), y: tileCy(3), age: 0.2, big: false, color: "#9be7ff" });
  }
  TB.planIntents(state);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = 1280 * dpr;
  cv.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();
if (shotMode) setupShot(Number(shotMode));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (!shotMode) for (const f of floaters) f.age += dt;
  floaters = floaters.filter((f) => f.age < 1.6);
  render(shotMode ? 1.35 : clock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__tidebound = { TB, get state() { return state; } };
