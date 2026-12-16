import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ARCH, ROOM, ZONES } from "../data/layout.js";

const PI = Math.PI;

/* ------------------------------------------------------------------ */
/* Palette — desaturated clay tones taken from the manga axonometric   */
/* ------------------------------------------------------------------ */
const C = {
  foundation: 0x454850,
  subfloor: 0xd6cfc2,
  outerWall: 0xc4c7cb,
  innerWall: 0xd3d5d4,
  wallCap: 0xf5f3ed,
  door: 0xe7e3da,
  threshold: 0xe8e2d6,
  handle: 0x3a3c42,
  switchDark: 0x3b3e45,
  switchLight: 0x5c6068,

  charcoal: 0x282a30,
  charcoalSoft: 0x30333a,
  blackBench: 0x25272c,
  ironDark: 0x383b43,
  tvBody: 0x24262b,
  tvScreen: 0x5d6470,
  standBody: 0x978f84,
  standTop: 0x6b655f,
  standInset: 0x383b42,

  fridge: 0xd7d6d1,
  fridgeTop: 0x4d5057,
  fridgeSeam: 0xb1b2ad,
  blue: 0x4f6a8c,
  blueDeep: 0x55678a,
  blueSoft: 0x7489a5,

  sofaBase: 0x8f897f,
  sofaSeat: 0xbdb6a8,
  sofaBack: 0xb2ab9d,
  sofaArm: 0xa69f92,
  pillowDark: 0x76716b,
  pillowLight: 0xcbc4b6,

  tableTop: 0x767271,
  paper: 0xdad4c7,
  paperWhite: 0xf0ece2,

  fridgeBottleCream: 0xd9d2c2,
  fridgeBottleBlue: 0x8092a3,
  fridgeBottleOchre: 0xbfa26e,
  fridgeBottleSlate: 0x8e97a2,

  cabinetGrey: 0xa2a4a4,
  cabinetGreyCap: 0xc7c6c2,
  cabinetCream: 0xcbc7bc,
  cabinetCreamCap: 0xdcd8cf,
  cabinetCreamPanel: 0xbdb9ae,
  counter: 0x555a63,
  counterCap: 0x3a3d45,
  shelf: 0x5a6374,
  shelfInner: 0x464d5c,
  shelfBoard: 0x4b5261,
  steel: 0xa9adb3,

  kotatsuHem: 0x3e5a3c,
  kotatsuDrape: 0x4a6b45,
  kotatsuBody: 0x55784d,
  kotatsuQuilt: 0x618458,
  kotatsuWoodDark: 0x452a1b,
  cushionWhite: 0xefe9dc,
  cushionWhiteSoft: 0xf4eee2,
  cushionWhiteWarm: 0xeae2d3,
  cushionTuft: 0xd7cbb7,
  ceramicCream: 0xebe4d6,
  ceramicCeladon: 0xd5ddcd,
  ceramicIndigo: 0x3e526a,
  ceramicRust: 0x9c5b45,
  ceramicCoaster: 0x6f4a30,
  teaGreen: 0x8b9953,
  basketRattan: 0x9c7047,

  deskTop: 0x3f434e,
  deskBase: 0xc7c2b7,
  deskBaseLine: 0x9f9a90,
  screenOn: 0xa9bccd,
  keyLight: 0x8f949d,
  mouseDark: 0x4a4e57,
  chair: 0x5b6374,
  chairBack: 0x646c7d,
  chairArm: 0x4e5565,
  chairBase: 0x3d414b,
  chairCaster: 0x2e3138,

  storageBase: 0xb1ada4,
  storageOffwhite: 0xdcd7cc,
  storageRose: 0xb5828d,
  storageCharcoal: 0x56585d,

  bottleWhite: 0xe5e0d6,
};

const ACCENT = 0xe0a36b;

/* ------------------------------------------------------------------ */
/* Small builder helpers                                               */
/* ------------------------------------------------------------------ */
function createMaterials() {
  const cache = new Map();
  return function mat(color, params = {}) {
    const key = `${color}-${JSON.stringify(params)}`;
    if (!cache.has(key)) {
      cache.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.86,
          metalness: 0,
          ...params,
        }),
      );
    }
    return cache.get(key);
  };
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeFloorTexture() {
  const cell = 128;
  const cols = ROOM.width;
  const rows = ROOM.depth;
  const canvas = document.createElement("canvas");
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext("2d");
  const rand = seeded(20261216);

  // Muted sage-grey tile base: rgb(85, 102, 82).
  ctx.fillStyle = "#556652";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle per-tile variation — keeps the floor from looking like a flat fill.
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dr = -4 + Math.floor(rand() * 9);
      const dg = -4 + Math.floor(rand() * 9);
      const db = -4 + Math.floor(rand() * 8);
      ctx.fillStyle = `rgb(${85 + dr}, ${102 + dg}, ${82 + db})`;
      ctx.fillRect(c * cell, r * cell, cell, cell);

      // Very faint light/dark checker drift.
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = "rgba(228, 238, 218, 0.035)";
        ctx.fillRect(c * cell, r * cell, cell, cell);
      } else {
        ctx.fillStyle = "rgba(26, 38, 28, 0.045)";
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }
  }

  // Fine stone grain.
  for (let i = 0; i < 6500; i++) {
    const x = rand() * canvas.width;
    const y = rand() * canvas.height;
    const a = 0.02 + rand() * 0.04;
    ctx.fillStyle = rand() > 0.5 ? `rgba(34, 46, 34, ${a})` : `rgba(198, 214, 188, ${a})`;
    ctx.fillRect(x, y, 1 + (rand() > 0.85 ? 1 : 0), 1);
  }

  // Grout joints on every 1 m tile, plus a slightly heavier perimeter joint.
  ctx.lineCap = "square";
  ctx.strokeStyle = "rgba(39, 51, 40, 0.68)";
  ctx.lineWidth = 2.4;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cell, 0);
    ctx.lineTo(c * cell, canvas.height);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cell);
    ctx.lineTo(canvas.width, r * cell);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(208, 224, 198, 0.22)";
  ctx.lineWidth = 1;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cell + 2, 0);
    ctx.lineTo(c * cell + 2, canvas.height);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cell + 2);
    ctx.lineTo(canvas.width, r * cell + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  return tex;
}

function makeRugGeometry(rx, rz, exponent = 3.0, segments = 112) {
  const shape = new THREE.Shape();
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / exponent);
    const y = rz * Math.sign(s) * Math.pow(Math.abs(s), 2 / exponent);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 1);

  // ShapeGeometry keeps world-space XY in its UVs; normalise so the rug
  // artwork maps cleanly across the superellipse.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + rx) / (rx * 2), (pos.getY(i) + rz) / (rz * 2));
  }
  uv.needsUpdate = true;
  return geo;
}

/* ------------------------------------------------------------------ */
/* Procedural textures — local, tileable, no external assets           */
/* ------------------------------------------------------------------ */
function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function finishTexture(canvas, { repeat = false, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function makeRugTexture() {
  const W = 512;
  const H = 768;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const rand = seeded(9241);

  // Terracotta / brick-red ground with gentle dye abrash.
  const ground = ctx.createLinearGradient(0, 0, W, H);
  ground.addColorStop(0, "#9b5140");
  ground.addColorStop(0.5, "#934b3b");
  ground.addColorStop(1, "#844034");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 18; i++) {
    const y = rand() * H;
    const h = 10 + rand() * 32;
    ctx.fillStyle = i % 2 ? "rgba(248, 206, 170, 0.035)" : "rgba(46, 18, 13, 0.045)";
    ctx.fillRect(0, y, W, h);
  }

  // Micro weave: warp + weft threads and stray fibres.
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "rgba(255, 226, 188, 0.055)" : "rgba(47, 16, 11, 0.075)";
    ctx.fillRect(0, y, W, 1.5);
  }
  for (let x = 0; x < W; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? "rgba(255, 226, 188, 0.045)" : "rgba(47, 16, 11, 0.065)";
    ctx.fillRect(x, 0, 1.5, H);
  }
  for (let i = 0; i < 7000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 224, 184, 0.05)" : "rgba(44, 14, 10, 0.06)";
    ctx.fillRect(x, y, rand() > 0.82 ? 2 : 1, 1);
  }

  // Inner field: quiet diamond lattice with small cream dots.
  const inset = 74;
  ctx.save();
  roundedRectPath(ctx, inset, inset, W - inset * 2, H - inset * 2, 20);
  ctx.clip();
  ctx.strokeStyle = "rgba(240, 205, 158, 0.19)";
  ctx.lineWidth = 2;
  for (let k = -H; k < W + H; k += 64) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + H, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k - H, H);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(244, 216, 174, 0.32)";
  for (let row = 0, y = inset + 16; y < H - inset; y += 64, row++) {
    for (let x = inset + 16 + (row % 2 ? 32 : 0); x < W - inset; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Framed borders: dark selvedge, cream guards, corner diamonds.
  ctx.strokeStyle = "rgba(58, 23, 18, 0.44)";
  ctx.lineWidth = 20;
  roundedRectPath(ctx, 2, 2, W - 4, H - 4, 34);
  ctx.stroke();
  ctx.strokeStyle = "rgba(64, 26, 20, 0.40)";
  ctx.lineWidth = 6;
  roundedRectPath(ctx, 62, 62, W - 124, H - 124, 20);
  ctx.stroke();
  ctx.strokeStyle = "rgba(236, 201, 150, 0.86)";
  ctx.lineWidth = 5;
  roundedRectPath(ctx, 30, 30, W - 60, H - 60, 24);
  ctx.stroke();
  ctx.strokeStyle = "rgba(236, 201, 150, 0.58)";
  ctx.lineWidth = 2.5;
  roundedRectPath(ctx, 46, 46, W - 92, H - 92, 16);
  ctx.stroke();

  ctx.fillStyle = "rgba(238, 206, 158, 0.85)";
  for (const [cx, cy] of [
    [38, 38],
    [W - 38, 38],
    [38, H - 38],
    [W - 38, H - 38],
  ]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(PI / 4);
    ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.restore();
  }

  // Small slits along the border band for a hand-woven feel.
  ctx.strokeStyle = "rgba(84, 37, 28, 0.42)";
  ctx.lineWidth = 2;
  for (let y = 78; y < H - 62; y += 24) {
    ctx.beginPath();
    ctx.moveTo(38, y);
    ctx.lineTo(48, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 48, y);
    ctx.lineTo(W - 38, y);
    ctx.stroke();
  }
  for (let x = 78; x < W - 62; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x, 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, H - 48);
    ctx.lineTo(x, H - 38);
    ctx.stroke();
  }

  return finishTexture(canvas);
}

function makeFabricTexture() {
  const S = 128;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = "rgba(48, 38, 28, 0.07)";
    ctx.fillRect(0, y, S, 1);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(0, y + 2, S, 1);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = "rgba(48, 38, 28, 0.055)";
    ctx.fillRect(x, 0, 1, S);
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.fillRect(x + 2, 0, 1, S);
  }
  ctx.strokeStyle = "rgba(58, 46, 32, 0.035)";
  ctx.lineWidth = 1;
  for (let k = -S; k < S * 2; k += 8) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + S, S);
    ctx.stroke();
  }

  return finishTexture(canvas, { repeat: true });
}

function makeQuiltStitchTexture() {
  const W = 512;
  const H = 576;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Quiet diagonal quilting lines inside the top panel.
  ctx.save();
  roundedRectPath(ctx, 32, 32, W - 64, H - 64, 40);
  ctx.clip();
  ctx.strokeStyle = "rgba(224, 236, 206, 0.12)";
  ctx.lineWidth = 2;
  for (let k = -H; k < W + H; k += 72) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + H, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k - H, H);
    ctx.stroke();
  }
  ctx.restore();

  // Cream running-stitch border.
  ctx.strokeStyle = "rgba(242, 228, 194, 0.9)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.setLineDash([15, 11]);
  roundedRectPath(ctx, 28, 28, W - 56, H - 56, 42);
  ctx.stroke();

  // Inner seam line + corner knots.
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(40, 66, 38, 0.42)";
  ctx.lineWidth = 3;
  roundedRectPath(ctx, 43, 43, W - 86, H - 86, 32);
  ctx.stroke();
  ctx.fillStyle = "rgba(242, 228, 194, 0.9)";
  for (const [cx, cy] of [
    [49, 49],
    [W - 49, 49],
    [49, H - 49],
    [W - 49, H - 49],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, PI * 2);
    ctx.fill();
  }

  return finishTexture(canvas);
}

function makeWoodTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const rand = seeded(5183);

  const base = ctx.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, "#875535");
  base.addColorStop(0.48, "#78492b");
  base.addColorStop(1, "#693d23");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Broad tonal bands.
  for (let i = 0; i < 9; i++) {
    const y = rand() * H;
    const h = 5 + rand() * 16;
    ctx.fillStyle = i % 2 ? "rgba(232, 184, 128, 0.055)" : "rgba(42, 21, 10, 0.07)";
    ctx.fillRect(0, y, W, h);
  }

  // Wavy timber grain.
  for (let i = 0; i < 38; i++) {
    const y0 = rand() * H;
    const amp = 1 + rand() * 4;
    const phase = rand() * PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = y0 + Math.sin(x * 0.035 + phase) * amp + Math.sin(x * 0.012 + phase * 1.7) * amp * 0.7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? "rgba(44, 22, 10, 0.23)" : "rgba(218, 170, 116, 0.11)";
    ctx.lineWidth = 0.7 + rand() * 1.6;
    ctx.stroke();
  }

  // Fine pores.
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = rand() * H;
    ctx.fillStyle = rand() > 0.45 ? "rgba(38, 20, 10, 0.14)" : "rgba(230, 186, 132, 0.10)";
    ctx.fillRect(x, y, 2 + rand() * 8, 1);
  }

  return finishTexture(canvas);
}

function makeWovenTexture() {
  const W = 128;
  const H = 64;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#b7895a";
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 8) {
    ctx.fillStyle = (y / 8) % 2 ? "rgba(242, 206, 156, 0.20)" : "rgba(72, 42, 22, 0.12)";
    ctx.fillRect(0, y, W, 7);
    ctx.fillStyle = "rgba(56, 30, 14, 0.45)";
    ctx.fillRect(0, y + 7, W, 1);
  }
  for (let x = 0; x < W; x += 16) {
    ctx.fillStyle = "rgba(68, 38, 18, 0.45)";
    ctx.fillRect(x, 0, 2, H);
    ctx.fillStyle = "rgba(248, 218, 170, 0.28)";
    ctx.fillRect(x + 2, 0, 1.5, H);
  }

  return finishTexture(canvas, { repeat: true });
}

function makePhoneScreenTexture() {
  const W = 128;
  const H = 256;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#6f9eab");
  sky.addColorStop(0.46, "#3c6882");
  sky.addColorStop(1, "#1d2f4c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Low sun and layered dusk hills — reads as a lock-screen wallpaper.
  const sun = ctx.createRadialGradient(88, 82, 4, 88, 82, 40);
  sun.addColorStop(0, "rgba(252, 231, 182, 0.95)");
  sun.addColorStop(0.55, "rgba(244, 201, 142, 0.55)");
  sun.addColorStop(1, "rgba(244, 201, 142, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(40, 34, 96, 96);
  ctx.fillStyle = "rgba(252, 233, 190, 0.92)";
  ctx.beginPath();
  ctx.arc(88, 82, 20, 0, PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(49, 83, 108, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, 178);
  ctx.quadraticCurveTo(36, 148, 74, 168);
  ctx.quadraticCurveTo(104, 184, W, 158);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(21, 39, 62, 0.88)";
  ctx.beginPath();
  ctx.moveTo(0, 204);
  ctx.quadraticCurveTo(46, 182, 92, 200);
  ctx.quadraticCurveTo(112, 208, W, 192);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Lock-screen clock and date.
  ctx.fillStyle = "rgba(250, 246, 236, 0.94)";
  ctx.textAlign = "center";
  ctx.font = "600 44px 'DejaVu Sans', 'WenQuanYi Zen Hei', sans-serif";
  ctx.fillText("21:40", W / 2, 66);
  ctx.font = "500 12px 'DejaVu Sans', 'WenQuanYi Zen Hei', sans-serif";
  ctx.fillStyle = "rgba(244, 238, 224, 0.82)";
  ctx.fillText("WED · 16", W / 2, 86);

  // Notification pip and bottom gesture bar.
  ctx.fillStyle = "rgba(248, 244, 234, 0.86)";
  roundedRectPath(ctx, 22, 202, 84, 14, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  roundedRectPath(ctx, 40, 238, 48, 4, 2);
  ctx.fill();

  // Front camera punch-hole.
  ctx.fillStyle = "#111722";
  ctx.beginPath();
  ctx.arc(W / 2, 16, 4.2, 0, PI * 2);
  ctx.fill();

  return finishTexture(canvas);
}

/* ------------------------------------------------------------------ */
/* Room builder                                                        */
/* ------------------------------------------------------------------ */
export function buildRoom() {
  const mat = createMaterials();
  const fabricTexture = makeFabricTexture();
  const fabricCache = new Map();

  /** Woven-cloth material: tileable micro weave multiplied over the base tint. */
  function fabricMat(color, { repeat = 3, roughness = 0.96 } = {}) {
    const key = `${color}-${repeat}-${roughness}`;
    if (!fabricCache.has(key)) {
      const map = fabricTexture.clone();
      map.needsUpdate = true;
      map.repeat.set(repeat, repeat);
      fabricCache.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          map,
          bumpMap: map,
          bumpScale: 0.004,
          roughness,
          metalness: 0,
        }),
      );
    }
    return fabricCache.get(key);
  }

  const root = new THREE.Group();
  root.name = "KageuraSquadRoom";

  const architecture = new THREE.Group();
  architecture.name = "Architecture";
  const furniture = new THREE.Group();
  furniture.name = "Furniture_Massing";
  const zoneLayer = new THREE.Group();
  zoneLayer.name = "Zone_Overlays";
  root.add(architecture, furniture, zoneLayer);

  const outlineMaterial = new THREE.LineBasicMaterial({
    color: 0x20242b,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  function addEdges(mesh, opacity = 0.34) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 32);
    const lineMat =
      opacity === 0.34
        ? outlineMaterial
        : new THREE.LineBasicMaterial({
            color: 0x20242b,
            transparent: true,
            opacity,
            depthWrite: false,
          });
    const lines = new THREE.LineSegments(edges, lineMat);
    lines.renderOrder = 2;
    mesh.add(lines);
    return lines;
  }

  /**
   * Add a box whose base sits at `yBase`. `r` rounds all edges (clay-like block).
   */
  function blk(
    parent,
    material,
    w,
    h,
    d,
    x,
    yBase,
    z,
    { r = 0, ry = 0, rx = 0, rz = 0, outline = false, cast = true, receive = true, name } = {},
  ) {
    const geo =
      r > 0
        ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))
        : new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, yBase + h / 2, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    if (outline) addEdges(mesh);
    parent.add(mesh);
    return mesh;
  }

  function cyl(
    parent,
    material,
    rTop,
    rBottom,
    h,
    x,
    yBase,
    z,
    { seg = 28, rx = 0, ry = 0, rz = 0, cast = true, receive = true, name } = {},
  ) {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, yBase + h / 2, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  /** Add a mesh by its centre point — used for lathes, spheres, tori and decals. */
  function addMesh(
    parent,
    geometry,
    material,
    x,
    y,
    z,
    { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = true, receive = true, name } = {},
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function piece(name, parent = furniture) {
    const g = new THREE.Group();
    g.name = name;
    parent.add(g);
    return g;
  }

  function addWall(x0, x1, z0, z1, material, name, height = ROOM.cutHeight) {
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const capH = 0.038;
    blk(architecture, material, w, height - capH, d, cx, 0, cz, {
      r: 0.016,
      name: `${name}-body`,
    });
    blk(architecture, mat(C.wallCap), w, capH, d, cx, height - capH, cz, {
      r: 0.012,
      name: `${name}-cut-cap`,
    });
  }

  /* ---------------------------------------------------------------- */
  /* Shell, floor & architecture                                      */
  /* ---------------------------------------------------------------- */
  const T = ROOM.outerT;
  const W = ROOM.width;
  const D = ROOM.depth;
  const H = ROOM.cutHeight;

  // Plinth/foundation and floating clay base.
  blk(root, mat(C.foundation), W + 0.5, 0.16, D + 0.5, W / 2, -0.18, D / 2, {
    r: 0.035,
    name: "foundation-slab",
  });
  blk(architecture, mat(C.subfloor), W, 0.04, D, W / 2, -0.045, D / 2, {
    name: "floor-slab",
  });

  const floorTexture = makeFloorTexture();
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTexture,
    roughness: 0.94,
    metalness: 0,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMaterial);
  floor.rotation.x = -PI / 2;
  floor.position.set(W / 2, 0.002, D / 2);
  floor.receiveShadow = true;
  floor.name = "tiled-floor";
  architecture.add(floor);

  // Outer walls — butt-jointed, no overlapping caps.
  addWall(-T, W + T, -T, 0, mat(C.outerWall), "north-wall");
  addWall(-T, 0, 0, D, mat(C.outerWall), "west-wall");
  addWall(W, W + T, 0, D, mat(C.outerWall), "east-wall");
  addWall(-T, ARCH.entry.x0, D, D + T, mat(C.outerWall), "south-wall-entry-left");
  addWall(ARCH.entry.x1, W + T, D, D + T, mat(C.outerWall), "south-wall-entry-right");

  const innerWall = mat(C.innerWall);

  // Kitchen / living partition (stops at the door).
  addWall(3.0 - 0.07, 3.0 + 0.07, 0, ARCH.wallAEnd, innerWall, "partition-kitchen-living");

  // Kitchen / kotatsu partition.
  addWall(0, ARCH.wallB.xEnd, ARCH.wallB.z - 0.07, ARCH.wallB.z + 0.07, innerWall, "partition-kitchen-lounge");

  // Cabinet-head stub with the light switch / outlet facing the corridor.
  addWall(ARCH.stub.x0, ARCH.stub.x1, ARCH.stub.z0, ARCH.stub.z1, innerWall, "stub-cabinet-head");

  // Living / office partition.
  addWall(
    ARCH.wallD.x0,
    ARCH.wallD.x1,
    ARCH.wallD.z - ARCH.wallD.t / 2,
    ARCH.wallD.z + ARCH.wallD.t / 2,
    innerWall,
    "partition-living-office",
  );

  // Kitchen door (closed, set in the opened wall slot).
  const doorG = piece("kitchen-door", architecture);
  blk(doorG, mat(C.door), 0.046, 1.3, 0.9, 3.0, 0, 2.59, {
    r: 0.012,
    outline: true,
    name: "door-leaf",
  });
  blk(doorG, mat(C.handle), 0.034, 0.17, 0.04, 3.046, 0.7, 2.86, {
    r: 0.014,
    name: "door-handle",
  });

  // Threshold strips: entrance and the living → office opening.
  blk(architecture, mat(C.threshold), 1.0, 0.026, 0.2, 3.76, 0, 7.09, {
    r: 0.006,
    name: "entry-threshold",
  });
  blk(architecture, mat(C.threshold), 0.96, 0.02, 0.18, 3.8, 0, 3.15, {
    r: 0.005,
    name: "passage-threshold",
  });

  // Entry switch plate on the exterior south wall.
  blk(architecture, mat(C.switchDark), 0.135, 0.19, 0.022, 4.48, 0.61, D + T + 0.011, {
    r: 0.01,
    name: "entry-switch-plate",
  });
  blk(architecture, mat(C.switchLight), 0.07, 0.1, 0.014, 4.48, 0.655, D + T + 0.027, {
    r: 0.008,
    name: "entry-switch-rocker",
  });

  // Outlet plate on the corridor face of the cabinet stub.
  blk(architecture, mat(C.switchDark), 0.022, 0.17, 0.1, ARCH.stub.x1 + 0.011, 0.63, 3.15, {
    r: 0.01,
    name: "corridor-outlet-plate",
  });
  blk(architecture, mat(C.switchLight), 0.014, 0.08, 0.05, ARCH.stub.x1 + 0.027, 0.675, 3.15, {
    r: 0.007,
    name: "corridor-outlet-rocker",
  });

  /* ---------------------------------------------------------------- */
  /* Kitchen (Zone 01)                                                */
  /* ---------------------------------------------------------------- */
  {
    // Long black low table by the north wall.
    const table = piece("kitchen-long-table");
    const tx = 1.91;
    const tz = 0.43;
    blk(table, mat(C.blackBench), 1.38, 0.1, 0.62, tx, 0.3, tz, {
      r: 0.03,
      outline: true,
      name: "long-table-top",
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        blk(table, mat(C.charcoal), 0.09, 0.3, 0.09, tx + sx * 0.56, 0, tz + sz * 0.21, {
          r: 0.015,
        });
      }
    }

    // Three black low stools aligned along the south partition.
    const stoolXs = [0.37, 0.98, 1.59];
    const stoolZ = 2.15;
    stoolXs.forEach((sx, i) => {
      const stool = piece(`kitchen-stool-${i + 1}`);
      blk(stool, mat(C.blackBench), 0.58, 0.13, 0.66, sx, 0.17, stoolZ, {
        r: 0.03,
        outline: true,
        name: `stool-${i + 1}-top`,
      });
      for (const dx of [-0.21, 0.21]) {
        for (const dz of [-0.24, 0.24]) {
          blk(stool, mat(C.charcoal), 0.055, 0.17, 0.055, sx + dx, 0, stoolZ + dz, {
            r: 0.012,
          });
        }
      }
    });

    // Dark side unit tucked into the south-east corner of the kitchen.
    const sideUnit = piece("kitchen-side-unit");
    blk(sideUnit, mat(C.charcoalSoft), 0.36, 0.56, 0.42, 2.43, 0, 2.34, {
      r: 0.045,
      outline: true,
      name: "kitchen-side-unit-body",
    });
    blk(sideUnit, mat(C.ironDark), 0.34, 0.035, 0.4, 2.43, 0.56, 2.34, {
      r: 0.018,
    });
    blk(sideUnit, mat(C.ironDark), 0.26, 0.05, 0.22, 2.43, 0.595, 2.34, {
      r: 0.025,
    });
  }

  /* ---------------------------------------------------------------- */
  /* Shared prop builders                                             */
  /* ---------------------------------------------------------------- */
  function buildTVUnit(name, { x, standZ, standW, standD, standH, screenW, screenH }) {
    const g = piece(name);
    const standBodyH = standH - 0.08;
    // Feet.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        blk(g, mat(C.charcoal), 0.055, 0.05, 0.055, x + sx * (standW / 2 - 0.09), 0, standZ + sz * (standD / 2 - 0.08), {
          r: 0.012,
        });
      }
    }
    // Cabinet body, top slab, two low open cubbies.
    blk(g, mat(C.standBody), standW, standBodyH, standD, x, 0.05, standZ, {
      r: 0.028,
      outline: true,
      name: `${name}-cabinet`,
    });
    blk(g, mat(C.standTop), standW + 0.02, 0.035, standD + 0.02, x, standH - 0.035, standZ, {
      r: 0.016,
    });
    const cubbyW = standW * 0.36;
    const cubbyH = Math.min(standBodyH * 0.38, 0.14);
    const cubbyX = standW * 0.225;
    for (const sx of [-1, 1]) {
      blk(
        g,
        mat(C.standInset),
        cubbyW,
        cubbyH,
        0.028,
        x + sx * cubbyX,
        0.05 + (standBodyH - cubbyH) * 0.56,
        standZ + standD / 2 + 0.002,
        { r: 0.012, cast: false, name: `${name}-cubby` },
      );
    }
    // A slim divider between the two openings.
    blk(g, mat(C.standBody), 0.035, cubbyH + 0.03, 0.03, x, 0.05 + (standBodyH - cubbyH) * 0.56 - 0.015, standZ + standD / 2 + 0.004, {
      r: 0.008,
      cast: false,
    });

    // TV feet and panel toward the rear of the cabinet top.
    const panelZ = standZ - standD * 0.13;
    for (const sx of [-1, 1]) {
      blk(g, mat(C.charcoal), 0.075, 0.05, 0.26, x + sx * screenW * 0.27, standH, panelZ, {
        r: 0.016,
      });
    }
    const panelH = screenH;
    const panelY = standH + 0.05;
    const panelCenterY = panelY + panelH / 2;
    blk(g, mat(C.tvBody), screenW, panelH, 0.064, x, panelY, panelZ, {
      r: 0.03,
      outline: true,
      name: `${name}-panel`,
    });
    blk(g, mat(C.tvScreen, { roughness: 0.42, metalness: 0.12 }), screenW - 0.11, panelH - 0.11, 0.016, x, panelY + 0.055, panelZ + 0.039, {
      r: 0.012,
      cast: false,
      name: `${name}-screen`,
    });
    // A tiny stand neck adds readability to the silhouette.
    blk(g, mat(C.charcoalSoft), 0.12, 0.035, 0.12, x, panelY + 0.01, panelZ - 0.01, {
      r: 0.015,
    });
    return g;
  }

  function buildTrashBin(name, x, z, scale = 1) {
    const g = piece(name);
    const r = 0.11 * scale;
    const h = 0.28 * scale;
    cyl(g, mat(0xa8a7a2), r, r * 0.82, h, x, 0, z, { seg: 28, name: `${name}-body` });
    cyl(g, mat(0xd4d0c7), r + 0.008, r + 0.008, 0.018, x, h - 0.012, z, { seg: 28 });
    cyl(g, mat(0x45474c), r * 0.72, r * 0.72, 0.012, x, h + 0.004, z, { seg: 24, cast: false });
    const paperMat = mat(0xe2ddd2, { roughness: 0.95 });
    for (const [dx, dz, rr, dy] of [
      [-0.03, 0.025, 0.045, 0.045],
      [0.035, -0.02, 0.038, 0.038],
      [0.005, -0.01, 0.028, 0.07],
    ]) {
      const paper = new THREE.Mesh(new THREE.IcosahedronGeometry(rr * scale, 1), paperMat);
      paper.position.set(x + dx * scale, h + 0.01 + dy * scale, z + dz * scale);
      paper.rotation.set(dx * 30, dz * 40, 0.4);
      paper.castShadow = true;
      paper.receiveShadow = true;
      g.add(paper);
    }
    return g;
  }

  function buildCushion(name, { x, z, yBase, w = 0.54, d = 0.52, h = 0.1, ry = 0, color }) {
    const g = piece(name);
    const soft = fabricMat(color, { repeat: 2, roughness: 0.97 });
    // Two merged puffs give the zabuton a plumper, softer silhouette than a
    // single slab — no hard outline on fabric.
    blk(g, soft, w, h * 0.68, d, x, yBase, z, {
      r: 0.06,
      ry,
      name: `${name}-pad`,
    });
    blk(g, soft, w * 0.92, h * 0.44, d * 0.92, x, yBase + h * 0.56, z, {
      r: 0.06,
      ry,
      name: `${name}-puff`,
    });
    // Quiet centre tuft so the pad reads as a cushion.
    addMesh(g, new THREE.CylinderGeometry(0.025, 0.029, 0.004, 20), mat(C.cushionTuft, { roughness: 0.97 }), x, yBase + h - 0.001, z, {
      cast: false,
      name: `${name}-tuft`,
    });
    return g;
  }

  /* ---------------------------------------------------------------- */
  /* Living room (Zone 02)                                            */
  /* ---------------------------------------------------------------- */
  {
    // Fridge in the north-west corner, just east of the kitchen partition.
    const fridge = piece("fridge");
    const fx = 3.385;
    const fz = 0.305;
    blk(fridge, mat(C.fridge), 0.56, 0.95, 0.55, fx, 0, fz, {
      r: 0.04,
      outline: true,
      name: "fridge-body",
    });
    blk(fridge, mat(C.fridgeTop), 0.57, 0.04, 0.56, fx, 0.95, fz, {
      r: 0.016,
      name: "fridge-worktop",
    });
    blk(fridge, mat(C.fridgeSeam), 0.52, 0.011, 0.008, fx, 0.32, fz + 0.277, {
      cast: false,
    });
    blk(fridge, mat(C.fridgeSeam), 0.011, 0.6, 0.008, fx - 0.03, 0.35, fz + 0.277, {
      cast: false,
    });
    blk(fridge, mat(0x5b5e65), 0.032, 0.19, 0.04, fx - 0.205, 0.52, fz + 0.289, {
      r: 0.014,
      name: "fridge-handle",
    });

    // Bottles and jars standing on the fridge worktop.
    const bottles = [
      [fx - 0.13, fz - 0.1, 0.03, 0.13, C.fridgeBottleCream],
      [fx - 0.02, fz - 0.14, 0.036, 0.16, C.fridgeBottleBlue],
      [fx + 0.11, fz - 0.1, 0.03, 0.13, C.fridgeBottleOchre],
      [fx + 0.17, fz + 0.03, 0.032, 0.15, C.fridgeBottleCream],
      [fx + 0.02, fz + 0.05, 0.028, 0.11, C.bottleWhite],
      [fx - 0.12, fz + 0.08, 0.028, 0.115, C.fridgeBottleSlate],
    ];
    bottles.forEach(([bx, bz, br, bh, color], i) => {
      cyl(fridge, mat(color, { roughness: 0.65 }), br, br * 1.06, bh, bx, 0.99, bz, {
        seg: 16,
        name: `fridge-bottle-${i + 1}`,
      });
      cyl(fridge, mat(C.charcoalSoft), br * 0.55, br * 0.55, 0.022, bx, 0.99 + bh, bz, {
        seg: 12,
        cast: false,
      });
    });

    // Blue basin on the floor tucked between the fridge and the TV cabinet.
    const basin = piece("living-blue-basin");
    cyl(basin, mat(C.blue), 0.128, 0.1, 0.095, 3.8, 0.005, 0.38, {
      seg: 28,
      name: "blue-basin-body",
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.018, 12, 32), mat(C.blueDeep));
    rim.rotation.x = PI / 2;
    rim.position.set(3.8, 0.1, 0.38);
    rim.castShadow = true;
    basin.add(rim);
    cyl(basin, mat(0x3c4e69), 0.09, 0.09, 0.012, 3.8, 0.078, 0.38, {
      seg: 24,
      cast: false,
    });

    // TV cabinet against the north wall.
    buildTVUnit("living-tv-unit", {
      x: 4.52,
      standZ: 0.3,
      standW: 1.14,
      standD: 0.44,
      standH: 0.42,
      screenW: 0.96,
      screenH: 0.55,
    });

    buildTrashBin("living-trash-bin", 5.3, 0.29, 1.02);

    // Low coffee table between the TV and the sofa.
    const coffee = piece("living-coffee-table");
    const cx = 4.46;
    const cz = 0.97;
    const topY = 0.39;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        blk(coffee, mat(C.charcoal), 0.058, 0.34, 0.058, cx + sx * 0.47, 0, cz + sz * 0.18, {
          r: 0.014,
        });
      }
    }
    blk(coffee, mat(C.tableTop), 1.12, 0.062, 0.5, cx, topY - 0.062, cz, {
      r: 0.035,
      outline: true,
      name: "coffee-table-top",
    });
    // Dark magazine case + light booklet, as in the manga.
    const caseG = new THREE.Group();
    caseG.position.set(3.99, topY, 0.96);
    caseG.rotation.y = 0.22;
    blk(caseG, mat(C.charcoalSoft), 0.34, 0.075, 0.25, 0, 0, 0, {
      r: 0.02,
      outline: true,
    });
    blk(caseG, mat(C.paper), 0.23, 0.014, 0.17, 0.01, 0.075, 0.0, {
      r: 0.008,
      ry: 0.1,
    });
    coffee.add(caseG);

    const bookG = new THREE.Group();
    bookG.position.set(4.95, topY, 0.99);
    bookG.rotation.y = -0.3;
    blk(bookG, mat(C.paperWhite), 0.23, 0.044, 0.19, 0, 0, 0, {
      r: 0.017,
      outline: true,
    });
    blk(bookG, mat(0x9e9b96), 0.018, 0.008, 0.16, 0.04, 0.044, 0, { r: 0.004 });
    coffee.add(bookG);

    // L-shaped sofa hugging the south-east corner of the living zone.
    const sofa = piece("living-l-sofa");
    const sofaMatBase = mat(C.sofaBase);
    const sofaMatSeat = mat(C.sofaSeat);
    const sofaMatBack = mat(C.sofaBack);
    const sofaMatArm = mat(C.sofaArm);

    // Inset feet.
    for (const [fx2, fz2] of [
      [3.7, 1.25],
      [5.76, 1.86],
      [5.76, 0.9],
      [3.7, 1.84],
    ]) {
      cyl(sofa, mat(C.charcoalSoft), 0.038, 0.032, 0.05, fx2, 0, fz2, { seg: 16 });
    }
    // Base plinths — butt-jointed at z = 1.21 so no coplanar tops overlap.
    blk(sofa, sofaMatBase, 2.16, 0.21, 0.73, 4.72, 0.04, 1.575, {
      r: 0.06,
      name: "sofa-base-long",
    });
    blk(sofa, sofaMatBase, 0.7, 0.21, 0.35, 5.45, 0.04, 1.035, {
      r: 0.06,
      name: "sofa-base-return",
    });

    // Long seats + the return seat north of the corner.
    blk(sofa, sofaMatSeat, 1.015, 0.2, 0.62, 4.2275, 0.245, 1.55, {
      r: 0.06,
      name: "sofa-seat-west",
    });
    blk(sofa, sofaMatSeat, 1.05, 0.2, 0.62, 5.275, 0.245, 1.55, {
      r: 0.06,
      name: "sofa-seat-east",
    });
    blk(sofa, sofaMatSeat, 0.64, 0.2, 0.28, 5.48, 0.245, 1.09, {
      r: 0.06,
      name: "sofa-seat-return",
    });

    // Backrests (south run + east run) and the two arms.
    blk(sofa, sofaMatBack, 2.03, 0.62, 0.2, 4.645, 0.22, 1.88, {
      r: 0.07,
      name: "sofa-back-south",
    });
    blk(sofa, sofaMatBack, 0.2, 0.62, 1.18, 5.76, 0.22, 1.39, {
      r: 0.07,
      name: "sofa-back-east",
    });
    blk(sofa, sofaMatArm, 0.16, 0.44, 0.78, 3.625, 0.22, 1.58, {
      r: 0.055,
      name: "sofa-arm-west",
    });
    blk(sofa, sofaMatArm, 0.56, 0.44, 0.145, 5.38, 0.22, 0.8725, {
      r: 0.055,
      name: "sofa-arm-north",
    });

    // Two loose pillows tucked into the corner (one dark, one pale).
    const pillowA = new THREE.Group();
    pillowA.position.set(5.43, 0.545, 1.4);
    pillowA.rotation.set(-0.12, 0.42, -0.42);
    blk(pillowA, mat(C.pillowDark), 0.4, 0.13, 0.4, 0, 0, 0, {
      r: 0.055,
      outline: true,
    });
    sofa.add(pillowA);

    const pillowB = new THREE.Group();
    pillowB.position.set(5.06, 0.56, 1.66);
    pillowB.rotation.set(-0.26, -0.5, 0.2);
    blk(pillowB, mat(C.pillowLight), 0.4, 0.13, 0.38, 0, 0, 0, {
      r: 0.055,
      outline: true,
    });
    sofa.add(pillowB);

    // Tall side cabinet / speaker column at the east wall, south of the sofa.
    const sideCab = piece("living-side-cabinet");
    blk(sideCab, mat(0x55585f), 0.37, 0.93, 0.72, 5.8, 0.05, 2.38, {
      r: 0.035,
      outline: true,
      name: "side-cabinet-body",
    });
    blk(sideCab, mat(0x3c3f46), 0.385, 0.04, 0.735, 5.8, 0.94, 2.38, {
      r: 0.018,
      name: "side-cabinet-top",
    });
    for (const dz of [-0.28, 0.28]) {
      blk(sideCab, mat(C.charcoal), 0.06, 0.05, 0.07, 5.78, 0, 2.38 + dz, { r: 0.012 });
    }

    // Blue pouf and the small grey controller tucked at the west end of
    // partition D so both read from the entrance-side axonometric.
    const pouf = piece("living-blue-pouf");
    blk(pouf, mat(C.blueDeep), 0.46, 0.33, 0.44, 3.98, 0.02, 2.5, {
      r: 0.085,
      outline: true,
      name: "blue-pouf-body",
    });
    blk(pouf, mat(C.blueSoft), 0.43, 0.05, 0.41, 3.98, 0.335, 2.5, {
      r: 0.05,
      name: "blue-pouf-piping",
    });

    const consoleG = new THREE.Group();
    consoleG.position.set(4.42, 0, 2.56);
    consoleG.rotation.y = 0.48;
    blk(consoleG, mat(0x6f7278), 0.25, 0.12, 0.18, 0, 0.005, 0, {
      r: 0.045,
      outline: true,
    });
    blk(consoleG, mat(0xc9c4b9), 0.09, 0.02, 0.055, 0.02, 0.122, 0, {
      r: 0.015,
    });
    furniture.add(consoleG);
  }

  /* ---------------------------------------------------------------- */
  /* Kotatsu lounge (Zone 04) — Phase 02 detail focus                 */
  /* ---------------------------------------------------------------- */
  {
    const rugTopY = 0.018;
    const kx = 1.1;
    const kz = 4.78;
    const tableTopY = 0.358;

    const rugTexture = makeRugTexture();
    const quiltTexture = makeQuiltStitchTexture();
    const woodTexture = makeWoodTexture();
    const wovenTexture = makeWovenTexture();
    wovenTexture.repeat.set(3, 1.15);

    const woodTopMat = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.5,
      metalness: 0.02,
    });
    const woodDarkMat = mat(C.kotatsuWoodDark, { roughness: 0.58 });
    const ceramicCreamMat = new THREE.MeshStandardMaterial({
      color: C.ceramicCream,
      roughness: 0.3,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ceramicCeladonMat = new THREE.MeshStandardMaterial({
      color: C.ceramicCeladon,
      roughness: 0.32,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ceramicIndigoMat = new THREE.MeshStandardMaterial({
      color: C.ceramicIndigo,
      roughness: 0.36,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const ceramicRustMat = new THREE.MeshStandardMaterial({
      color: C.ceramicRust,
      roughness: 0.4,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const phoneScreenTexture = makePhoneScreenTexture();
    const glassScreenMat = new THREE.MeshStandardMaterial({
      map: phoneScreenTexture,
      emissiveMap: phoneScreenTexture,
      emissive: 0xffffff,
      emissiveIntensity: 0.24,
      roughness: 0.16,
      metalness: 0.05,
    });
    const phoneBodyMat = mat(0x2f3540, { roughness: 0.34, metalness: 0.28 });

    /* ----- Tabletop + surrounding prop builders ----- */
    function buildFruitBasket(parent, x, yBase, z, ry = 0) {
      const g = new THREE.Group();
      g.name = "kotatsu-fruit-basket";
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      const weaveMat = new THREE.MeshStandardMaterial({
        map: wovenTexture,
        roughness: 0.88,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      addMesh(g, new THREE.CylinderGeometry(0.138, 0.098, 0.076, 30, 1, true), weaveMat, 0, 0.04, 0, {
        name: "fruit-basket-body",
      });
      addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.014, 28), woodDarkMat, 0, 0.007, 0, {
        cast: false,
      });
      addMesh(
        g,
        new THREE.CylinderGeometry(0.123, 0.113, 0.013, 28),
        fabricMat(0xebe2d1, { repeat: 2 }),
        0,
        0.043,
        0,
        { cast: false },
      );
      addMesh(g, new THREE.TorusGeometry(0.133, 0.009, 10, 36), mat(0xdfd4bf, { roughness: 0.95 }), 0, 0.069, 0, {
        rx: PI / 2,
        cast: false,
      });
      addMesh(g, new THREE.TorusGeometry(0.14, 0.0125, 12, 40), mat(C.basketRattan, { roughness: 0.8 }), 0, 0.078, 0, {
        rx: PI / 2,
        name: "fruit-basket-rim",
      });

      const fruitGeo = new THREE.SphereGeometry(1, 20, 14);
      const orange = mat(0xdc8b3f, { roughness: 0.58 });
      const orangeDeep = mat(0xc97430, { roughness: 0.6 });
      const orangeLight = mat(0xe6a04b, { roughness: 0.56 });
      const appleRed = mat(0xb54a38, { roughness: 0.42 });
      const appleGreen = mat(0x9dac58, { roughness: 0.45 });
      const fruits = [
        [-0.06, 0.09, 0.028, 0.043, orange],
        [0.046, 0.09, 0.046, 0.04, orangeDeep],
        [0.055, 0.09, -0.048, 0.041, appleRed],
        [-0.024, 0.09, -0.064, 0.041, orangeLight],
        [0.004, 0.146, 0.002, 0.042, appleGreen],
      ];
      fruits.forEach(([fx, fy, fz, r, material], i) => {
        addMesh(g, fruitGeo, material, fx, fy, fz, {
          sx: r,
          sy: r * 0.94,
          sz: r,
          ry: i * 0.9,
          rz: i === 3 ? 0.12 : 0,
          name: `fruit-${i + 1}`,
        });
      });

      // Stems and a small leaf so the top fruit reads clearly.
      const stemMat = mat(0x5a3a22, { roughness: 0.85 });
      addMesh(g, new THREE.CylinderGeometry(0.004, 0.005, 0.02, 8), stemMat, 0.004, 0.187, 0.002, {
        rz: 0.12,
      });
      addMesh(g, new THREE.SphereGeometry(1, 12, 8), mat(0x5f7d43, { roughness: 0.8 }), 0.028, 0.19, 0.01, {
        sx: 0.028,
        sy: 0.006,
        sz: 0.014,
        ry: 0.45,
        rz: 0.32,
        name: "fruit-leaf",
      });
      addMesh(g, new THREE.CylinderGeometry(0.0035, 0.0045, 0.017, 8), stemMat, 0.055, 0.135, -0.048, {
        rz: -0.1,
      });
    }

    function buildTeacup(parent, x, yBase, z, { bodyMat, bandMat, ry = 0, name = "teacup" }) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      addMesh(g, new THREE.CylinderGeometry(0.067, 0.07, 0.011, 28), mat(C.ceramicCoaster, { roughness: 0.6 }), 0, 0.0055, 0, {
        cast: false,
        name: `${name}-coaster`,
      });

      // Handleless yunomi profile: foot, gently flared wall, rolled lip, hollow inside.
      const profile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.034, 0.0),
        new THREE.Vector2(0.037, 0.008),
        new THREE.Vector2(0.043, 0.024),
        new THREE.Vector2(0.046, 0.05),
        new THREE.Vector2(0.045, 0.07),
        new THREE.Vector2(0.0415, 0.078),
        new THREE.Vector2(0.038, 0.078),
        new THREE.Vector2(0.0355, 0.068),
        new THREE.Vector2(0.033, 0.032),
        new THREE.Vector2(0.0, 0.025),
      ];
      addMesh(g, new THREE.LatheGeometry(profile, 30), bodyMat, 0, 0.011, 0, {
        name: `${name}-body`,
      });
      addMesh(g, new THREE.CylinderGeometry(0.0461, 0.0454, 0.013, 30, 1, true), bandMat, 0, 0.011 + 0.058, 0, {
        cast: false,
        receive: false,
        name: `${name}-glaze-band`,
      });
      addMesh(
        g,
        new THREE.CylinderGeometry(0.0345, 0.0345, 0.004, 24),
        mat(C.teaGreen, { roughness: 0.2, metalness: 0.05 }),
        0,
        0.011 + 0.064,
        0,
        { cast: false, receive: false, name: `${name}-tea` },
      );
    }

    function buildSnackPlate(parent, x, yBase, z, ry = 0) {
      const g = new THREE.Group();
      g.name = "kotatsu-snack-plate";
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      const plateProfile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.07, 0),
        new THREE.Vector2(0.086, 0.006),
        new THREE.Vector2(0.116, 0.02),
        new THREE.Vector2(0.122, 0.027),
        new THREE.Vector2(0.118, 0.03),
        new THREE.Vector2(0.094, 0.016),
        new THREE.Vector2(0.066, 0.01),
        new THREE.Vector2(0, 0.01),
      ];
      addMesh(g, new THREE.LatheGeometry(plateProfile, 36), ceramicCreamMat, 0, 0, 0, {
        name: "snack-plate-body",
      });
      addMesh(g, new THREE.TorusGeometry(0.108, 0.0035, 8, 40), ceramicIndigoMat, 0, 0.0205, 0, {
        rx: PI / 2,
        cast: false,
      });

      // Green shiso-style leaf under the rice crackers.
      addMesh(g, new THREE.SphereGeometry(1, 14, 8), mat(0x5e7c46, { roughness: 0.7 }), -0.012, 0.018, 0.0, {
        sx: 0.092,
        sy: 0.004,
        sz: 0.042,
        ry: 0.36,
        cast: false,
        name: "snack-leaf",
      });

      // Senbei (rice crackers).
      addMesh(g, new THREE.CylinderGeometry(0.044, 0.045, 0.012, 24), mat(0xcb9553, { roughness: 0.72 }), -0.036, 0.027, -0.008, {
        ry: 0.4,
        rz: 0.05,
        sx: 1.05,
        sz: 0.88,
        name: "snack-senbei-1",
      });
      addMesh(g, new THREE.CylinderGeometry(0.041, 0.042, 0.012, 24), mat(0xc48a48, { roughness: 0.74 }), 0.032, 0.029, -0.026, {
        ry: -0.3,
        rz: -0.04,
        sx: 1,
        sz: 0.9,
        name: "snack-senbei-2",
      });
      addMesh(g, new THREE.CylinderGeometry(0.024, 0.024, 0.002, 20), mat(0x6f4a2a, { roughness: 0.5 }), 0.032, 0.036, -0.026, {
        cast: false,
      });
      blk(g, mat(0x37452f, { roughness: 0.8 }), 0.052, 0.005, 0.02, 0.032, 0.035, -0.026, {
        r: 0.004,
        ry: -0.3,
        cast: false,
      });

      // Two small sweets (mochi / cookies) at the front.
      const sweetGeo = new THREE.SphereGeometry(1, 16, 10);
      addMesh(g, sweetGeo, mat(0xe7cc8d, { roughness: 0.65 }), -0.018, 0.036, 0.05, {
        sx: 0.025,
        sy: 0.02,
        sz: 0.025,
        name: "snack-sweet-1",
      });
      addMesh(g, sweetGeo, mat(0xdba66e, { roughness: 0.6 }), 0.018, 0.035, 0.055, {
        sx: 0.023,
        sy: 0.019,
        sz: 0.023,
        name: "snack-sweet-2",
      });

      // Wrapped candy at the right edge.
      const candy = new THREE.Group();
      candy.position.set(0.062, 0.016, 0.032);
      candy.rotation.y = 0.55;
      const wrapMat = mat(0xd98b74, { roughness: 0.55 });
      blk(candy, wrapMat, 0.058, 0.024, 0.034, 0, 0, 0, { r: 0.014, name: "snack-candy" });
      blk(candy, mat(0xefe4cf, { roughness: 0.6 }), 0.014, 0.025, 0.035, 0, -0.0005, 0, {
        r: 0.006,
        cast: false,
      });
      for (const sx of [-1, 1]) {
        blk(candy, wrapMat, 0.02, 0.017, 0.028, sx * 0.035, 0.003, 0, {
          r: 0.008,
          ry: sx * 0.35,
        });
      }
      g.add(candy);
    }

    function buildPhone(parent, x, yBase, z, ry = 0) {
      const g = new THREE.Group();
      g.name = "kotatsu-phone";
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      blk(g, phoneBodyMat, 0.088, 0.012, 0.176, 0, 0, 0, {
        r: 0.014,
        outline: true,
        name: "phone-body",
      });
      blk(g, glassScreenMat, 0.077, 0.0025, 0.156, 0, 0.0115, 0, {
        r: 0.01,
        cast: false,
        receive: false,
        name: "phone-screen",
      });
      // Slim side key keeps the silhouette phone-like.
      blk(g, mat(0x5a606c, { roughness: 0.38, metalness: 0.35 }), 0.004, 0.006, 0.032, 0.045, 0.003, -0.03, {
        r: 0.002,
        cast: false,
      });
    }

    function buildTissueBox(parent, x, yBase, z, ry = 0) {
      const g = new THREE.Group();
      g.name = "lounge-tissue-box";
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      blk(g, fabricMat(0xd8ccb8, { repeat: 2, roughness: 0.86 }), 0.14, 0.104, 0.24, 0, 0, 0, {
        r: 0.024,
        outline: true,
        name: "tissue-box-body",
      });
      blk(g, mat(0xc7b9a2, { roughness: 0.82 }), 0.144, 0.012, 0.244, 0, 0.088, 0, {
        r: 0.02,
        cast: false,
      });
      blk(g, mat(0x3a332c, { roughness: 0.9 }), 0.038, 0.004, 0.145, 0, 0.102, 0, {
        r: 0.017,
        cast: false,
      });

      // One full, softly rippled sheet pulled up through the top slot.
      const tissueW = 0.165;
      const tissueH = 0.15;
      const tissueGeo = new THREE.PlaneGeometry(tissueW, tissueH, 12, 7);
      const pos = tissueGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const u = px / tissueW;
        const v = py / tissueH + 0.5; // 0 at slot, 1 at top edge
        const flare = 0.54 + 0.58 * v;
        const wave =
          Math.sin((u + 0.5) * PI * 2.0 + v * 0.7) * (0.012 + 0.014 * v) +
          Math.sin(v * PI * 1.15) * 0.016 * Math.cos((u + 0.5) * PI * 0.9);
        pos.setXY(i, px * flare, py + Math.sin((u + 0.5) * PI) * 0.014 * v);
        pos.setZ(i, wave);
      }
      tissueGeo.computeVertexNormals();
      tissueGeo.rotateY(PI / 2); // long edge runs along the box slot (local z)
      const tissueMat = new THREE.MeshStandardMaterial({
        color: 0xfaf6ed,
        roughness: 0.96,
        side: THREE.DoubleSide,
      });
      addMesh(g, tissueGeo, tissueMat, 0.002, 0.16, 0, {
        ry: -0.45,
        rz: -0.08,
        name: "tissue-paper",
      });
    }

    function buildBookStack(parent, x, yBase, z, ry = 0) {
      const g = new THREE.Group();
      g.name = "lounge-book-stack";
      g.position.set(x, yBase, z);
      g.rotation.y = ry;
      parent.add(g);

      const pageMat = mat(C.paperWhite, { roughness: 0.92 });
      function book(y, w, h, d, coverColor, rotY, obiColor = null) {
        const b = new THREE.Group();
        b.position.y = y;
        b.rotation.y = rotY;
        g.add(b);
        const coverMat = mat(coverColor, { roughness: 0.8 });
        blk(b, coverMat, w, 0.007, d, 0, 0, 0, { r: 0.005, name: "book-cover-bottom" });
        blk(b, pageMat, w - 0.024, h - 0.012, d - 0.024, 0.007, 0.006, 0, {
          r: 0.003,
          cast: false,
        });
        blk(b, coverMat, w, 0.007, d, 0, h - 0.007, 0, {
          r: 0.006,
          outline: true,
          name: "book-cover-top",
        });
        blk(b, coverMat, 0.014, h - 0.01, d, -w / 2 + 0.007, 0.005, 0, { r: 0.004 });
        if (obiColor !== null) {
          blk(b, mat(obiColor, { roughness: 0.82 }), w + 0.002, h + 0.001, 0.036, 0, 0, d * 0.24, {
            r: 0.004,
            cast: false,
          });
        }
        blk(b, mat(0xefe8d9, { roughness: 0.9 }), w * 0.3, 0.002, d * 0.38, -w * 0.08, h, -d * 0.08, {
          r: 0.001,
          cast: false,
        });
      }
      book(0, 0.255, 0.036, 0.185, 0x3e5068, 0.15, 0xded4c0);
      book(0.036, 0.235, 0.03, 0.17, 0xb68156, -0.2, 0x8f4a3b);
      book(0.066, 0.205, 0.024, 0.15, 0x5a756c, 0.3, null);
    }

    /* ----- Rug + preserved zone furniture ----- */
    const rug = new THREE.Mesh(
      makeRugGeometry(1.08, 1.45, 3.0, 112),
      new THREE.MeshStandardMaterial({
        map: rugTexture,
        roughness: 0.97,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    );
    rug.rotation.x = -PI / 2;
    rug.position.set(1.22, 0.015, 5.02);
    rug.receiveShadow = true;
    rug.name = "lounge-rug";
    furniture.add(rug);

    // TV unit against the south face of the kitchen/lounge partition.
    buildTVUnit("lounge-tv-unit", {
      x: 1.22,
      standZ: 3.32,
      standW: 1.08,
      standD: 0.44,
      standH: 0.41,
      screenW: 0.92,
      screenH: 0.52,
    });
    buildTrashBin("lounge-trash-bin", 1.92, 3.3, 0.94);

    /* ----- Green-futon kotatsu + low wooden table ----- */
    const kotatsu = piece("lounge-kotatsu");
    const futonHemMat = fabricMat(C.kotatsuHem, { repeat: 3, roughness: 0.97 });
    const futonDrapeMat = fabricMat(C.kotatsuDrape, { repeat: 3, roughness: 0.97 });
    const futonBodyMat = fabricMat(C.kotatsuBody, { repeat: 3, roughness: 0.97 });
    const futonQuiltMat = fabricMat(C.kotatsuQuilt, { repeat: 3, roughness: 0.97 });

    // Layered futon: a slightly flared hem near the rug, main green drape,
    // body and a lighter quilted top panel around the tabletop.
    blk(kotatsu, futonHemMat, 1.48, 0.09, 1.66, kx, 0.018, kz, {
      r: 0.072,
      name: "kotatsu-hem",
    });
    blk(kotatsu, futonDrapeMat, 1.41, 0.13, 1.59, kx, 0.056, kz, {
      r: 0.075,
      name: "kotatsu-drape",
    });
    blk(kotatsu, futonBodyMat, 1.33, 0.112, 1.51, kx, 0.132, kz, {
      r: 0.065,
      name: "kotatsu-quilt-body",
    });
    blk(kotatsu, futonQuiltMat, 1.25, 0.056, 1.43, kx, 0.212, kz, {
      r: 0.055,
      name: "kotatsu-quilt-top",
    });

    // Stitched/quilting decal on the top panel.
    const decalMat = new THREE.MeshStandardMaterial({
      map: quiltTexture,
      transparent: true,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stitching = addMesh(kotatsu, new THREE.PlaneGeometry(1.22, 1.4), decalMat, kx, 0.2687, kz, {
      rx: -PI / 2,
      cast: false,
      receive: false,
      name: "kotatsu-quilt-stitching",
    });
    stitching.renderOrder = 1;

    // Short wooden legs, dark apron and the rounded walnut tabletop.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        blk(kotatsu, woodDarkMat, 0.058, 0.064, 0.058, kx + sx * 0.37, 0.262, kz + sz * 0.31, {
          r: 0.014,
          name: "kotatsu-leg",
        });
      }
    }
    blk(kotatsu, woodDarkMat, 0.87, 0.016, 0.75, kx, 0.302, kz, {
      r: 0.014,
      cast: false,
      name: "kotatsu-table-apron",
    });
    blk(kotatsu, woodTopMat, 0.92, 0.046, 0.8, kx, 0.312, kz, {
      r: 0.04,
      outline: true,
      name: "kotatsu-tabletop",
    });

    // Tea-table still life: fruit basket, two yunomi, snack plate, phone.
    buildFruitBasket(kotatsu, kx + 0.15, tableTopY, kz - 0.13, 0.16);
    buildTeacup(kotatsu, kx - 0.305, tableTopY, kz + 0.195, {
      bodyMat: ceramicCreamMat,
      bandMat: ceramicIndigoMat,
      ry: 0.22,
      name: "kotatsu-teacup-west",
    });
    buildTeacup(kotatsu, kx + 0.325, tableTopY, kz + 0.19, {
      bodyMat: ceramicCeladonMat,
      bandMat: ceramicRustMat,
      ry: -0.35,
      name: "kotatsu-teacup-east",
    });
    buildSnackPlate(kotatsu, kx - 0.19, tableTopY, kz - 0.15, 0.12);
    buildPhone(kotatsu, kx + 0.005, tableTopY, kz + 0.26, 0.36);

    // Four warm-white zabuton: stacked pair west, one east, one in front.
    buildCushion("lounge-cushion-west-lower", {
      x: 0.176,
      z: 4.55,
      yBase: rugTopY,
      w: 0.33,
      d: 0.47,
      h: 0.105,
      ry: 0.08,
      color: C.cushionWhite,
    });
    buildCushion("lounge-cushion-west-upper", {
      x: 0.172,
      z: 4.38,
      yBase: rugTopY + 0.106,
      w: 0.31,
      d: 0.41,
      h: 0.09,
      ry: -0.12,
      color: C.cushionWhiteSoft,
    });
    buildCushion("lounge-cushion-east", {
      x: 2.062,
      z: 4.55,
      yBase: rugTopY,
      w: 0.38,
      d: 0.48,
      h: 0.105,
      ry: 0.08,
      color: C.cushionWhiteWarm,
    });
    buildCushion("lounge-cushion-south", {
      x: 1.08,
      z: 5.72,
      yBase: rugTopY,
      w: 0.56,
      d: 0.32,
      h: 0.102,
      ry: -0.04,
      color: C.cushionWhite,
    });

    // Small daily objects around the rug: books front-left, tissues front-right.
    buildBookStack(furniture, 0.58, rugTopY, 5.73, 0.08);
    buildTissueBox(furniture, 1.94, rugTopY, 5.78, -0.12);
  }

  /* ---------------------------------------------------------------- */
  /* Central cabinet row (acts as the room divider)                   */
  /* ---------------------------------------------------------------- */
  {
    const row = piece("central-cabinet-row");

    function cabinetModule(x, z, w, d, bodyH, bodyColor, capColor, y0 = 0, { panel = false } = {}) {
      const capH = 0.03;
      blk(row, mat(bodyColor), w, bodyH - capH, d, x, y0, z, {
        r: 0.016,
        outline: true,
      });
      blk(row, mat(capColor), w + 0.004, capH, d + 0.004, x, y0 + bodyH - capH, z, {
        r: 0.012,
      });
      if (panel) {
        // Simple inset door plate on the corridor-facing (east) face.
        blk(row, mat(C.cabinetCreamPanel), 0.014, bodyH - 0.34, d - 0.11, x + w / 2 + 0.004, y0 + 0.15, z, {
          r: 0.012,
          cast: false,
        });
        blk(row, mat(0x7d8085), 0.016, 0.085, 0.022, x + w / 2 + 0.016, y0 + bodyH * 0.5, z - d * 0.28, {
          r: 0.008,
          cast: false,
        });
      }
    }

    // West column, north: two tall grey storage modules.
    cabinetModule(2.48, 3.526, 0.36, 0.532, 1.26, C.cabinetGrey, C.cabinetGreyCap);
    cabinetModule(2.48, 4.074, 0.36, 0.532, 1.26, C.cabinetGrey, C.cabinetGreyCap);

    // West column, south: low dark counter with kettle and papers.
    blk(row, mat(C.counter), 0.36, 0.81, 1.44, 2.48, 0, 5.08, {
      r: 0.03,
      outline: true,
      name: "west-counter-body",
    });
    blk(row, mat(C.counterCap), 0.385, 0.04, 1.46, 2.48, 0.81, 5.08, {
      r: 0.018,
      name: "west-counter-top",
    });
    // Drawer seams on the west (lounge-facing) front.
    for (const dz of [-0.18, 0.2]) {
      blk(row, mat(C.ironDark), 0.01, 0.011, 0.3, 2.297, 0.18, 5.08 + dz, {
        cast: false,
      });
    }
    // Kettle / thermos on the north half of the counter.
    cyl(row, mat(C.steel, { roughness: 0.35, metalness: 0.55 }), 0.056, 0.064, 0.18, 2.48, 0.85, 4.54, {
      seg: 24,
      name: "counter-kettle",
    });
    cyl(row, mat(C.charcoalSoft), 0.047, 0.052, 0.026, 2.48, 1.03, 4.54, { seg: 20 });
    cyl(row, mat(C.charcoalSoft), 0.02, 0.02, 0.015, 2.48, 1.056, 4.54, { seg: 12 });
    // A small stack of trays / papers on the south half.
    blk(row, mat(C.paper), 0.24, 0.055, 0.28, 2.48, 0.85, 5.4, {
      r: 0.02,
      ry: 0.06,
      outline: true,
    });
    blk(row, mat(C.charcoalSoft), 0.18, 0.03, 0.22, 2.48, 0.905, 5.4, {
      r: 0.014,
      ry: -0.09,
    });
    blk(row, mat(C.paperWhite), 0.22, 0.012, 0.18, 2.48, 0.935, 5.4, {
      r: 0.008,
      ry: 0.03,
    });

    // East column, north: three tall cream storage modules with door plates.
    const creamOpts = { panel: true };
    cabinetModule(2.88, 3.49, 0.4, 0.46, 1.3, C.cabinetCream, C.cabinetCreamCap, 0, creamOpts);
    cabinetModule(2.88, 3.965, 0.4, 0.46, 1.3, C.cabinetCream, C.cabinetCreamCap, 0, creamOpts);
    cabinetModule(2.88, 4.44, 0.4, 0.46, 1.3, C.cabinetCream, C.cabinetCreamCap, 0, creamOpts);

    // Hanging cord + pale charm on the counter's south end face.
    blk(row, mat(C.charcoalSoft), 0.012, 0.2, 0.012, 2.41, 0.47, 5.806, { cast: false });
    cyl(row, mat(0xdcd7cd), 0.03, 0.026, 0.115, 2.41, 0.35, 5.814, { seg: 18, name: "counter-charm" });
    cyl(row, mat(C.charcoalSoft), 0.036, 0.036, 0.022, 2.41, 0.668, 5.808, { seg: 18, rx: PI / 2, cast: false });

    // East column, south: open equipment shelves facing the corridor.
    const shelf = piece("east-equipment-shelf", row);
    const sx = 2.88;
    const sw = 0.4;
    const sz0 = 4.72;
    const sz1 = 5.8;
    const szc = (sz0 + sz1) / 2;
    const sd = sz1 - sz0;
    const shell = mat(C.shelf);
    const board = mat(C.shelfBoard);
    const inner = mat(C.shelfInner);

    blk(shelf, inner, 0.02, 0.86, sd - 0.1, 2.72, 0.06, szc, { cast: false });
    blk(shelf, shell, 0.06, 0.98, sd, 2.71, 0, szc, { r: 0.02, outline: true });
    blk(shelf, shell, 0.34, 0.06, sd, 2.91, 0, szc, { r: 0.016 });
    blk(shelf, shell, 0.37, 0.06, sd, 2.91, 0.92, szc, { r: 0.016, outline: true });
    blk(shelf, shell, 0.34, 0.86, 0.05, 2.91, 0.06, sz0 + 0.025, { r: 0.014 });
    blk(shelf, shell, 0.34, 0.86, 0.05, 2.91, 0.06, sz1 - 0.025, { r: 0.014 });
    blk(shelf, board, 0.34, 0.035, sd - 0.1, 2.91, 0.335, szc, { r: 0.01 });
    blk(shelf, board, 0.34, 0.035, sd - 0.1, 2.91, 0.615, szc, { r: 0.01 });
    blk(shelf, board, 0.34, 0.86, 0.028, 2.91, 0.06, 5.26, { r: 0.008 });

    // Equipment and stored objects inside the bays.
    blk(shelf, mat(C.cabinetCream), 0.27, 0.2, 0.34, 2.92, 0.06, 5.005, {
      r: 0.022,
      outline: true,
    });
    blk(shelf, mat(C.charcoal), 0.05, 0.12, 0.06, 3.065, 0.1, 4.91, { r: 0.01 });
    blk(shelf, mat(C.charcoal), 0.05, 0.12, 0.06, 3.065, 0.1, 5.07, { r: 0.01 });

    blk(shelf, mat(C.charcoalSoft), 0.25, 0.14, 0.34, 2.93, 0.37, 5.005, {
      r: 0.02,
      outline: true,
    });
    blk(shelf, mat(0xa6abb3), 0.014, 0.045, 0.12, 3.061, 0.425, 5.005, {
      r: 0.006,
      cast: false,
    });

    blk(shelf, mat(C.cabinetCream), 0.27, 0.1, 0.32, 2.92, 0.65, 5.005, {
      r: 0.02,
    });

    blk(shelf, mat(C.cabinetCream), 0.27, 0.18, 0.1, 2.92, 0.06, 5.33, {
      r: 0.014,
      outline: true,
    });
    blk(shelf, mat(0xc3b3a5), 0.27, 0.16, 0.1, 2.92, 0.06, 5.445, {
      r: 0.014,
    });
    blk(shelf, mat(C.paperWhite), 0.27, 0.15, 0.09, 2.92, 0.06, 5.55, {
      r: 0.014,
    });
    blk(shelf, mat(C.cabinetCream), 0.26, 0.15, 0.36, 2.92, 0.37, 5.5, {
      r: 0.022,
      outline: true,
    });
    blk(shelf, mat(C.cabinetGrey), 0.26, 0.13, 0.36, 2.92, 0.65, 5.5, {
      r: 0.02,
    });
  }

  /* ---------------------------------------------------------------- */
  /* Office (Zone 03)                                                 */
  /* ---------------------------------------------------------------- */
  {
    const desk = piece("office-desk");
    const dx = 4.91;
    const dz = 4.95;
    const deskTopY = 0.755;

    // Dark top slab.
    blk(desk, mat(C.deskTop), 0.78, 0.06, 1.46, dx, deskTopY - 0.06, dz, {
      r: 0.035,
      outline: true,
      name: "desk-top",
    });

    // Pale drawer pedestal on the west (corridor) side, leaving knee space east.
    blk(desk, mat(C.deskBase), 0.31, 0.66, 1.26, 4.715, 0.04, 4.95, {
      r: 0.028,
      outline: true,
      name: "desk-drawer-pedestal",
    });
    blk(desk, mat(C.charcoalSoft), 0.27, 0.05, 1.18, 4.715, 0, 4.95, { r: 0.012 });
    for (const y of [0.27, 0.49]) {
      blk(desk, mat(C.deskBaseLine), 0.018, 0.009, 1.17, 4.876, y, 4.95, {
        cast: false,
      });
    }
    // A slim dark apron under the top for a believable shadow line.
    blk(desk, mat(C.charcoalSoft), 0.72, 0.04, 1.38, dx, deskTopY - 0.1, dz, {
      r: 0.01,
    });

    // Monitor — faces east toward the chair.
    const monitor = new THREE.Group();
    monitor.position.set(4.83, deskTopY, 4.6);
    monitor.rotation.y = -0.17;
    blk(monitor, mat(C.charcoalSoft), 0.22, 0.022, 0.28, -0.015, 0.0, 0, {
      r: 0.02,
      outline: true,
    });
    cyl(monitor, mat(C.charcoalSoft), 0.023, 0.029, 0.1, -0.012, 0.02, 0, { seg: 18 });
    blk(monitor, mat(C.tvBody), 0.046, 0.35, 0.58, 0, 0.045, 0, {
      r: 0.024,
      outline: true,
      name: "monitor-panel",
    });
    blk(
      monitor,
      mat(C.screenOn, { roughness: 0.3, metalness: 0.05, emissive: 0x25313d, emissiveIntensity: 0.22 }),
      0.012,
      0.305,
      0.525,
      0.028,
      0.067,
      0,
      { r: 0.008, cast: false, name: "monitor-display" },
    );
    desk.add(monitor);

    // Keyboard with a lighter key plate.
    const keyboard = new THREE.Group();
    keyboard.position.set(5.065, deskTopY, 5.0);
    keyboard.rotation.y = 0.03;
    blk(keyboard, mat(C.ironDark), 0.15, 0.026, 0.46, 0, 0, 0, {
      r: 0.018,
      outline: true,
    });
    blk(keyboard, mat(C.keyLight), 0.116, 0.014, 0.4, 0.004, 0.024, 0, {
      r: 0.01,
    });
    // Three quiet key-row grooves.
    for (const gz of [-0.11, 0, 0.11]) {
      blk(keyboard, mat(0x5d626c), 0.1, 0.006, 0.012, 0.004, 0.038, gz, {
        cast: false,
      });
    }
    desk.add(keyboard);

    // Mouse + pad, north-east of the keyboard.
    blk(desk, mat(C.paper), 0.14, 0.014, 0.18, 5.145, deskTopY, 4.43, {
      r: 0.022,
      ry: 0.06,
      outline: true,
    });
    blk(desk, mat(C.mouseDark), 0.058, 0.03, 0.095, 5.145, deskTopY + 0.014, 4.43, {
      r: 0.028,
      ry: 0.06,
    });

    // Handset on the south-west of the desktop.
    const phone = new THREE.Group();
    phone.position.set(4.64, deskTopY, 5.24);
    phone.rotation.y = 0.16;
    blk(phone, mat(C.charcoalSoft), 0.065, 0.035, 0.25, 0, 0, 0, {
      r: 0.026,
      outline: true,
    });
    blk(phone, mat(C.mouseDark), 0.07, 0.045, 0.07, 0, 0.035, -0.09, { r: 0.03 });
    blk(phone, mat(C.mouseDark), 0.07, 0.045, 0.07, 0, 0.035, 0.09, { r: 0.03 });
    desk.add(phone);

    // Leaning tablet / frame at the north edge.
    const tablet = new THREE.Group();
    tablet.position.set(4.67, deskTopY, 4.3);
    tablet.rotation.x = -0.24;
    tablet.rotation.y = 0.05;
    blk(tablet, mat(C.paperWhite), 0.2, 0.21, 0.028, 0, 0.0, 0, {
      r: 0.018,
      outline: true,
      name: "desk-tablet-stand",
    });
    blk(tablet, mat(0x6d7480), 0.15, 0.155, 0.01, 0, 0.028, 0.015, {
      r: 0.01,
      cast: false,
    });
    blk(desk, mat(0xb9b6ae), 0.22, 0.022, 0.07, 4.67, deskTopY, 4.35, { r: 0.012 });
    desk.add(tablet);

    // Office chair — facing west, slightly angled toward the desk.
    const chair = new THREE.Group();
    chair.position.set(5.5, 0, 4.98);
    chair.rotation.y = -0.1;

    // Five-star base and casters.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + 0.35;
      const arm = new THREE.Group();
      arm.rotation.y = a;
      blk(arm, mat(C.chairBase), 0.052, 0.036, 0.28, 0, 0.072, 0.145, {
        r: 0.014,
      });
      const caster = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), mat(C.chairCaster));
      caster.position.set(0, 0.038, 0.28);
      caster.castShadow = true;
      arm.add(caster);
      chair.add(arm);
    }
    cyl(chair, mat(C.chairBase), 0.055, 0.07, 0.08, 0, 0.09, 0, { seg: 20 });
    cyl(chair, mat(C.chairBase), 0.034, 0.042, 0.31, 0, 0.15, 0, { seg: 18 });

    // Seat pan and cushion.
    blk(chair, mat(C.chairBase), 0.46, 0.04, 0.5, 0, 0.44, 0, { r: 0.016 });
    blk(chair, mat(C.chair), 0.51, 0.105, 0.56, 0, 0.468, 0, {
      r: 0.052,
      outline: true,
      name: "chair-seat",
    });

    // Backrest, tilted slightly backwards.
    const back = new THREE.Group();
    back.position.set(0.3, 0.54, 0);
    back.rotation.z = -0.12;
    blk(back, mat(C.chairBack), 0.11, 0.68, 0.53, 0, 0, 0, {
      r: 0.055,
      outline: true,
      name: "chair-backrest",
    });
    blk(back, mat(C.chair), 0.028, 0.55, 0.43, -0.062, 0.07, 0, {
      r: 0.034,
      name: "chair-back-cushion",
    });
    chair.add(back);
    // Spine connector between seat and backrest.
    blk(chair, mat(C.chairBase), 0.085, 0.22, 0.11, 0.265, 0.42, 0, { r: 0.022 });

    // Armrests.
    for (const sz of [-0.33, 0.33]) {
      blk(chair, mat(C.chairBase), 0.05, 0.22, 0.05, 0.2, 0.5, sz, { r: 0.014 });
      blk(chair, mat(C.chairArm), 0.4, 0.05, 0.065, 0.07, 0.695, sz, {
        r: 0.024,
        outline: true,
      });
    }
    furniture.add(chair);

    // Low storage modules against the south wall, right of the entrance.
    const storage = piece("office-south-storage");
    blk(storage, mat(C.storageBase), 1.18, 0.25, 0.32, 4.99, 0.015, 6.82, {
      r: 0.035,
      outline: true,
      name: "south-storage-rack",
    });
    const cubes = [
      [4.585, -0.04, C.storageOffwhite],
      [4.86, 0.03, C.storageRose],
      [5.13, -0.025, C.storageOffwhite],
      [5.405, 0.045, C.storageCharcoal],
    ];
    cubes.forEach(([x, ry, color], i) => {
      blk(storage, mat(color), 0.245, 0.125, 0.25, x, 0.265, 6.8, {
        r: 0.024,
        ry,
        outline: true,
        name: `south-storage-module-${i + 1}`,
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* Zone overlays + invisible planar pick targets                    */
  /* ---------------------------------------------------------------- */
  const zoneVisuals = {};
  const pickMeshes = [];

  for (const zone of ZONES) {
    const { x0, x1, z0, z1 } = zone.bounds;
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;

    const fillMat = new THREE.MeshBasicMaterial({
      color: ACCENT,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fillMat);
    fill.rotation.x = -PI / 2;
    fill.position.set(cx, 0.012, cz);
    fill.renderOrder = 1;
    zoneLayer.add(fill);

    const lineMat = new THREE.LineBasicMaterial({
      color: ACCENT,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const pts = [
      new THREE.Vector3(x0, 0.016, z0),
      new THREE.Vector3(x1, 0.016, z0),
      new THREE.Vector3(x1, 0.016, z1),
      new THREE.Vector3(x0, 0.016, z1),
    ];
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
    outline.renderOrder = 2;
    zoneLayer.add(outline);

    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pick = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pickMat);
    pick.rotation.x = -PI / 2;
    pick.position.set(cx, 0.03, cz);
    pick.userData.zoneId = zone.id;
    pick.name = `zone-pick-${zone.id}`;
    zoneLayer.add(pick);
    pickMeshes.push(pick);

    zoneVisuals[zone.id] = {
      zone,
      fillMat,
      lineMat,
      pick,
      targetFill: 0,
      targetLine: 0,
      fillOpacity: 0,
      lineOpacity: 0,
    };
  }

  function updateZoneVisual(zoneId, { hovered = false, selected = false } = {}) {
    const v = zoneVisuals[zoneId];
    if (!v) return;
    v.targetFill = selected ? 0.115 : hovered ? 0.07 : 0;
    v.targetLine = selected ? 0.95 : hovered ? 0.72 : 0;
  }

  function tickZoneVisuals(dt) {
    const k = 1 - Math.exp(-dt * 12);
    for (const v of Object.values(zoneVisuals)) {
      v.fillOpacity += (v.targetFill - v.fillOpacity) * k;
      v.lineOpacity += (v.targetLine - v.lineOpacity) * k;
      v.fillMat.opacity = v.fillOpacity;
      v.lineMat.opacity = v.lineOpacity;
    }
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj.isMesh || obj.isLineSegments || obj.isLineLoop) {
        obj.geometry?.dispose();
      }
    });
    floorTexture.dispose();
    floorMaterial.dispose();
  }

  return {
    root,
    architecture,
    furniture,
    zoneLayer,
    floor,
    zoneVisuals,
    pickMeshes,
    updateZoneVisual,
    tickZoneVisuals,
    dispose,
  };
}
