// Desenha as vistas de cima dos navios (proa para cima) em assets/topo/.
//   node tools/draw-topo.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const INK = "#111", W = 550, CX = W / 2;
const n = v => Math.round(v * 10) / 10;
const line = (x1, y1, x2, y2, w = 2) => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke-width="${w}"/>`;
const rect = (x, y, w, h, fill = "#fff", sw = 3, r = 2) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}" stroke-width="${sw}"/>`;
const circle = (x, y, r, fill = "#fff", sw = 3) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" stroke-width="${sw}"/>`;

// Casco: proa no alto, boca máxima em "full" do comprimento, popa com largura "stern".
function hullPath({top, len, beam, stern, full, sharp}, inset = 0) {
  const b = beam / 2 - inset, s = Math.max(4, stern / 2 - inset), y0 = top + inset * 2.2, y1 = top + len - inset;
  const ym = top + len * full;
  return `M${CX} ${n(y0)}` +
    `C${n(CX + b * sharp)} ${n(y0 + (ym - y0) * 0.3)} ${n(CX + b)} ${n(y0 + (ym - y0) * 0.6)} ${n(CX + b)} ${n(ym)}` +
    `C${n(CX + b)} ${n(ym + (y1 - ym) * 0.45)} ${n(CX + s + (b - s) * 0.35)} ${n(y1 - (y1 - ym) * 0.2)} ${n(CX + s)} ${n(y1)}` +
    `Q${CX} ${n(y1 + s * 0.22)} ${n(CX - s)} ${n(y1)}` +
    `C${n(CX - s - (b - s) * 0.35)} ${n(y1 - (y1 - ym) * 0.2)} ${n(CX - b)} ${n(ym + (y1 - ym) * 0.45)} ${n(CX - b)} ${n(ym)}` +
    `C${n(CX - b)} ${n(y0 + (ym - y0) * 0.6)} ${n(CX - b * sharp)} ${n(y0 + (ym - y0) * 0.3)} ${CX} ${n(y0)}Z`;
}

// Meia largura aproximada do casco na altura y, para encostar canhões e enxárcias na borda.
function halfBeam({top, len, beam, stern, full, sharp}, y) {
  const t = (y - top) / len, b = beam / 2, s = stern / 2;
  if (t <= full) return b * Math.pow(Math.max(0, Math.sin(t / full * Math.PI / 2)), 0.55 + (1 - sharp) * 0.35);
  const u = (t - full) / (1 - full);
  return b - (b - s) * u * u;
}

function planks(h, inset) {
  let out = "";
  const gap = h.beam > 300 ? 22 : 17;
  for (let x = CX - h.beam / 2 + inset, i = 0; x < CX + h.beam / 2; x += gap, i++) {
    out += line(x, h.top, x, h.top + h.len + 30, 1.6);
    for (let y = h.top + 40 + (i * 53) % 90; y < h.top + h.len; y += 118) out += line(x, y, x + gap, y, 1.4);
  }
  return out;
}

const grating = (y, w, hgt) => {
  let out = rect(CX - w / 2 - 6, y - 6, w + 12, hgt + 12, "#fff", 4) + rect(CX - w / 2, y, w, hgt, INK, 2, 0);
  for (let x = CX - w / 2 + 9; x < CX + w / 2 - 4; x += 12) out += `<path d="M${n(x)} ${n(y)}v${n(hgt)}" stroke="#fff" stroke-width="3"/>`;
  for (let yy = y + 9; yy < y + hgt - 4; yy += 12) out += `<path d="M${n(CX - w / 2)} ${n(yy)}h${n(w)}" stroke="#fff" stroke-width="3"/>`;
  return out;
};

const barrel = (x, y, r = 15) => circle(x, y, r) + circle(x, y, r * 0.62, "none", 2) + line(x - r * 0.6, y, x + r * 0.6, y, 2);
const crate = (x, y, s = 34) => rect(x - s / 2, y - s / 2, s, s) + line(x - s / 2 + 4, y - s / 2 + 4, x + s / 2 - 4, y + s / 2 - 4) + line(x + s / 2 - 4, y - s / 2 + 4, x - s / 2 + 4, y + s / 2 - 4);
const sack = (x, y) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="21" ry="15" fill="#fff" stroke-width="3"/>` + line(x - 8, y - 6, x + 6, y + 8, 1.6) + line(x - 1, y - 9, x + 12, y + 4, 1.6);
const coil = (x, y, r = 17) => circle(x, y, r, "#fff", 4) + circle(x, y, r * 0.65, "none", 3) + circle(x, y, r * 0.3, "none", 2.5);

function cannon(h, y, side, size) {
  const edge = CX + side * halfBeam(h, y);
  const x = edge - side * size * 0.9, len = size * 1.55;
  return rect(side > 0 ? x : x - len, y - size * 0.22, len, size * 0.44, "#fff", 3.5) +
    rect(side > 0 ? x + len - 7 : x - len, y - size * 0.3, 7, size * 0.6, INK, 2) +
    rect(edge - side * size * 0.95 - 9, y - size * 0.4, 18, size * 0.8, "#fff", 3);
}
const guns = (h, count, from, to, size = 30) => Array.from({length: count}, (_, i) => {
  const y = h.top + h.len * (count === 1 ? (from + to) / 2 : from + (to - from) * i / (count - 1));
  return cannon(h, y, -1, size) + cannon(h, y, 1, size);
}).join("");

// Castelo: convés elevado com amurada e sombra na frente (popa) ou atrás (proa).
function castle(h, from, to, shadowAt) {
  const y0 = h.top + h.len * from, y1 = h.top + h.len * to;
  const steps = 6, side = s => Array.from({length: steps + 1}, (_, i) => {
    const y = y0 + (y1 - y0) * i / steps;
    return [CX + s * (halfBeam(h, y) - 20), y];
  });
  const points = [...side(1), ...side(-1).reverse()].map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
  const edge = shadowAt === "top" ? y0 : y1, dir = shadowAt === "top" ? -1 : 1;
  const w = halfBeam(h, edge) - 22;
  let out = `<rect x="${n(CX - w)}" y="${n(dir < 0 ? edge - 16 : edge)}" width="${n(2 * w)}" height="16" fill="url(#h)" stroke="none"/>`;
  out += `<polygon points="${points}" fill="#fff" stroke-width="5"/>`;
  out += `<g clip-path="url(#c)">`;
  for (let x = CX - w + 14; x < CX + w - 8; x += 19) out += line(x, y0 + 8, x, y1 - 8, 1.4);
  out += "</g>";
  // Balaústres e escadas na borda do castelo.
  out += line(CX - w, edge - dir * 12, CX + w, edge - dir * 12, 3);
  for (let x = CX - w + 8; x < CX + w; x += 15) out += line(x, edge, x, edge - dir * 12, 2.4);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out += rect(CX + s * w * 0.55 - 16, edge + dir * (4 + i * 8), 32, 6, "#fff", 2);
  return out;
}

// Mastro com verga atravessada, pano ferrado e enxárcias.
function squareMast(h, at, yard, mast = 17) {
  const y = h.top + h.len * at, edge = halfBeam(h, y + 55) - 8;
  let out = "";
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) out += line(CX + s * 6, y, CX + s * (edge + 6), y + 34 + i * 17, 2.2);
    for (let k = 0.35; k < 1; k += 0.2) out += line(CX + s * edge * k, y + 34 * k, CX + s * edge * k, y + 85 * k, 1.3);
    out += rect(CX + s * edge - 9, y + 26, 18, 68, "#fff", 3);
    for (let i = 0; i < 4; i++) out += circle(CX + s * edge, y + 34 + i * 17, 4.5, INK, 1);
  }
  const half = yard / 2, puffs = 6, step = (yard - 40) / puffs;
  let sail = `M${n(CX - half + 20)} ${n(y - 7)}`;
  for (let i = 0; i < puffs; i++) sail += `q${n(step / 2)} ${-19 - (i % 2) * 4} ${n(step)} 0`;
  sail += `v12q${n(-(yard - 40) / 4)} 9 ${n(-(yard - 40) / 2)} 1q${n(-(yard - 40) / 4)} 8 ${n(-(yard - 40) / 2)} -1z`;
  out += `<path d="${sail}" fill="#fff" stroke-width="3.5"/>`;
  for (let i = 1; i < puffs; i++) out += line(CX - half + 20 + step * i, y - 9, CX - half + 20 + step * i + 3, y + 8, 2);
  out += `<path d="M${n(CX - half)} ${n(y + 7)}L${CX} ${n(y + 3)}L${n(CX + half)} ${n(y + 7)}v7L${CX} ${n(y + 17)}L${n(CX - half)} ${n(y + 14)}z" fill="#fff" stroke-width="3.5"/>`;
  return out + circle(CX, y + 4, mast, "#fff", 5) + circle(CX, y + 4, mast * 0.55, INK, 1);
}

// Retranca ao longo do convés com o pano enrolado (chalupa, sumaca, escuna).
function boomMast(h, at, boom, lean = 0, mast = 15) {
  const y = h.top + h.len * at, end = y + boom, x = CX + lean;
  let out = "";
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) out += line(CX, y, CX + s * (halfBeam(h, y + 30 + i * 16) - 10), y + 30 + i * 16, 2.2);
  out += `<path d="M${n(CX - 7)} ${n(y)}L${n(x - 5)} ${n(end)}h10L${n(CX + 7)} ${n(y)}z" fill="#fff" stroke-width="3.5"/>`;
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.7) / 5.4, px = CX + (x - CX) * k, py = y + boom * k;
    out += `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(19 - i * 1.6)}" ry="${n(boom / 10)}" fill="#fff" stroke-width="3"/>`;
    out += line(px - 18, py + boom / 11, px + 18, py + boom / 11 - 4, 2.4);
  }
  return out + line(CX, y, x, end, 3) + circle(CX, y, mast, "#fff", 5) + circle(CX, y, mast * 0.55, INK, 1);
}

// Vela latina: verga comprida atravessada em diagonal.
function lateen(h, at, length, angle) {
  const y = h.top + h.len * at, dx = Math.sin(angle) * length / 2, dy = Math.cos(angle) * length / 2;
  let out = "";
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out += line(CX, y, CX + s * (halfBeam(h, y + 25 + i * 17) - 10), y + 25 + i * 17, 2.2);
  out += `<path d="M${n(CX - dx)} ${n(y - dy)}L${n(CX + dx)} ${n(y + dy)}" stroke-width="15"/><path d="M${n(CX - dx)} ${n(y - dy)}L${n(CX + dx)} ${n(y + dy)}" stroke="#fff" stroke-width="7"/>`;
  for (let k = -0.8; k <= 0.8; k += 0.2) {
    const px = CX + dx * k, py = y + dy * k;
    out += `<ellipse cx="${n(px + 9)}" cy="${n(py - 4)}" rx="12" ry="${n(length / 15)}" transform="rotate(${n(-angle * 180 / Math.PI)} ${n(px + 9)} ${n(py - 4)})" fill="#fff" stroke-width="3"/>`;
  }
  return out + circle(CX, y, 15, "#fff", 5) + circle(CX, y, 8, INK, 1);
}

const bowsprit = (h, length) => {
  const y = h.top, tip = y - length;
  return `<path d="M${CX - 12} ${n(y + 60)}L${CX - 3} ${n(tip)}h6L${CX + 12} ${n(y + 60)}z" fill="#fff" stroke-width="4"/>` +
    line(CX, tip + 10, CX, y + 50, 1.8) +
    [-1, 1].map(s => line(CX, tip + 18, CX + s * halfBeam(h, y + 90) * 0.7, y + 90, 2)).join("");
};

const anchors = h => [-1, 1].map(s => {
  const y = h.top + h.len * 0.13, x = CX + s * (halfBeam(h, y) + 4);
  return `<path d="M${n(x)} ${n(y - 17)}v36m-11 -9q11 17 22 0M${n(x - 8)} ${n(y - 9)}h16" fill="none" stroke-width="5"/>`;
}).join("");

const wheel = y => circle(CX, y, 17, "none", 4) + [0, 45, 90, 135].map(a => {
  const r = a * Math.PI / 180;
  return line(CX - Math.cos(r) * 22, y - Math.sin(r) * 22, CX + Math.cos(r) * 22, y + Math.sin(r) * 22, 3);
}).join("") + circle(CX, y, 5, INK, 1);

const rudder = h => rect(CX - 7, h.top + h.len - 4, 14, 26, "#fff", 4);

const gallery = h => {
  const y = h.top + h.len - 26, w = h.stern / 2 - 14;
  let out = rect(CX - w, y, 2 * w, 18, "#fff", 3);
  for (let x = CX - w + 7; x < CX + w - 8; x += 17) out += rect(x, y + 4, 9, 10, INK, 1);
  for (const s of [-1, 0, 1]) out += circle(CX + s * w, y + 24 + (s ? 0 : 8), 8, "#fff", 3) + circle(CX + s * w, y + 24 + (s ? 0 : 8), 3, INK, 1);
  return out;
};

// Remo: cabo, pá e toleteira. "reach" é quanto passa para fora do casco.
function oar(h, y, side, reach, sweep = 26, blade = 16) {
  const edge = halfBeam(h, y), x0 = CX + side * (edge - 34), x1 = CX + side * (edge + reach);
  const angle = Math.atan2(sweep, side * (x1 - x0)) * 180 / Math.PI * side;
  return line(x0, y, x1, y + sweep, 7) + `<path d="M${n(x0)} ${n(y)}L${n(x1)} ${n(y + sweep)}" stroke="#fff" stroke-width="2"/>` +
    `<ellipse cx="${n(x1)}" cy="${n(y + sweep)}" rx="${blade}" ry="${n(blade * 0.42)}" transform="rotate(${n(angle)} ${n(x1)} ${n(y + sweep)})" fill="#fff" stroke-width="3"/>` +
    circle(CX + side * (edge - 7), y + sweep * 0.45, 5, INK, 1);
}

// Banco atravessado de barco aberto.
const thwart = (h, at, w = 26) => {
  const y = h.top + h.len * at, half = halfBeam(h, y) - 16;
  return rect(CX - half, y - w / 2, 2 * half, w, "#fff", 4) + line(CX - half + 8, y + 2, CX + half - 8, y + 2, 1.4);
};

// ----- os navios -----
const open = (h, content) => ({h, open: true, over: content(h)});
const ship = (h, over, under = () => "") => ({h, over: over(h), under: under(h)});
const hull = (cells, len, beam, stern, full, sharp, top) => ({cells, len, beam, stern, full, sharp, top});

export const SHIPS = {
  "escaler": open(hull(1, 440, 210, 130, 0.55, 0.72, 55), h =>
    thwart(h, 0.3) + thwart(h, 0.52) + thwart(h, 0.74) + thwart(h, 0.91, 40) + coil(CX, h.top + 78, 20) +
    [-1, 1].map(s => oar(h, h.top + h.len * 0.46, s, 100, 66, 30)).join("") + rudder(h)),

  "piragua": open(hull(1, 490, 128, 26, 0.5, 0.45, 30), h =>
    thwart(h, 0.26, 20) + thwart(h, 0.5, 20) + thwart(h, 0.74, 20) + coil(CX, h.top + h.len * 0.62, 18) +
    oar(h, h.top + h.len * 0.34, -1, 95, 74, 28) + oar(h, h.top + h.len * 0.64, 1, 95, 74, 28)),

  "sumaca": ship(hull(1, 410, 205, 140, 0.55, 0.8, 85), h =>
    castle(h, 0.78, 0.95, "top") + crate(CX - 40, h.top + 150) + crate(CX + 4, h.top + 156, 40) + sack(CX + 44, h.top + 258) +
    sack(CX + 30, h.top + 285) + barrel(CX - 48, h.top + 262) + barrel(CX - 42, h.top + 292) + guns(h, 1, 0.66, 0.66, 26) +
    boomMast(h, 0.4, 195, 26) + wheel(h.top + h.len * 0.86), h => bowsprit(h, 62) + rudder(h)),

  "tartana": ship(hull(1, 420, 190, 118, 0.55, 0.62, 80), h =>
    castle(h, 0.77, 0.95, "top") + grating(h.top + 115, 50, 48) + barrel(CX - 38, h.top + 262) + barrel(CX + 36, h.top + 278) +
    coil(CX - 30, h.top + 300) + guns(h, 1, 0.6, 0.6, 26) + lateen(h, 0.44, 440, 0.5), h => bowsprit(h, 62) + rudder(h)),

  "chalupa": ship(hull(1, 400, 215, 135, 0.52, 0.78, 95), h =>
    castle(h, 0.76, 0.95, "top") + grating(h.top + 105, 56, 46) + guns(h, 1, 0.47, 0.47, 34) + barrel(CX - 45, h.top + 270) +
    squareMast(h, 0.4, 300) + boomMast(h, 0.42, 150) + wheel(h.top + h.len * 0.86), h => bowsprit(h, 78) + rudder(h) + anchors(h)),

  "escuna": ship(hull(1, 425, 190, 112, 0.52, 0.68, 80), h =>
    castle(h, 0.8, 0.96, "top") + grating(h.top + 190, 48, 34) + guns(h, 2, 0.42, 0.66, 27) +
    boomMast(h, 0.3, 120) + boomMast(h, 0.6, 145) + wheel(h.top + h.len * 0.89), h => bowsprit(h, 66) + rudder(h)),

  "bergantim": ship(hull(1, 430, 205, 125, 0.52, 0.66, 80), h =>
    castle(h, 0.8, 0.96, "top") + grating(h.top + 195, 46, 38) + guns(h, 3, 0.38, 0.68, 27) +
    squareMast(h, 0.3, 270, 14) + squareMast(h, 0.62, 300, 15) + wheel(h.top + h.len * 0.89), h => bowsprit(h, 68) + rudder(h)),

  "filibote": ship(hull(2, 920, 360, 170, 0.56, 0.95, 120), h =>
    castle(h, 0.04, 0.2, "bottom") + castle(h, 0.72, 0.96, "top") + grating(h.top + 270, 110, 100) + grating(h.top + 505, 110, 80) +
    crate(CX - 105, h.top + 420) + crate(CX - 62, h.top + 428) + barrel(CX + 100, h.top + 418, 19) + barrel(CX + 108, h.top + 458, 19) +
    guns(h, 2, 0.34, 0.62, 38) + squareMast(h, 0.22, 380, 20) + squareMast(h, 0.48, 450, 24) + boomMast(h, 0.73, 170) +
    wheel(h.top + h.len * 0.9), h => bowsprit(h, 100) + rudder(h) + anchors(h) + gallery(h)),

  "gale": ship(hull(2, 930, 250, 140, 0.5, 0.55, 110), h =>
    castle(h, 0.8, 0.97, "top") + Array.from({length: 11}, (_, i) => {
      const y = h.top + h.len * 0.2 + i * 48;
      return [-1, 1].map(s => rect(CX + s * 58 - 30, y - 9, 60, 18, "#fff", 3)).join("");
    }).join("") + rect(CX - 20, h.top + 170, 40, 560, "#fff", 4) + grating(h.top + 560, 26, 90) +
    cannon(h, h.top + 130, -1, 36) + cannon(h, h.top + 130, 1, 36) + squareMast(h, 0.42, 400, 22) + wheel(h.top + h.len * 0.9),
    h => bowsprit(h, 95) + rudder(h) + gallery(h) +
      Array.from({length: 11}, (_, i) => [-1, 1].map(s => oar(h, h.top + h.len * 0.2 + i * 48, s, 108, 46, 20)).join("")).join("")),

  "corveta": ship(hull(2, 930, 300, 180, 0.52, 0.66, 120), h =>
    castle(h, 0.05, 0.18, "bottom") + castle(h, 0.74, 0.96, "top") + grating(h.top + 275, 84, 74) + grating(h.top + 505, 84, 60) +
    guns(h, 4, 0.27, 0.68, 36) + coil(CX - 60, h.top + 620) + barrel(CX + 62, h.top + 390) +
    squareMast(h, 0.21, 360, 19) + squareMast(h, 0.47, 430, 22) + squareMast(h, 0.67, 310, 18) + wheel(h.top + h.len * 0.86),
    h => bowsprit(h, 100) + rudder(h) + anchors(h) + gallery(h)),

  "fragata-leve": ship(hull(2, 950, 330, 200, 0.52, 0.68, 115), h =>
    castle(h, 0.04, 0.19, "bottom") + castle(h, 0.73, 0.96, "top") + grating(h.top + 280, 96, 84) + grating(h.top + 520, 96, 70) +
    guns(h, 5, 0.26, 0.69, 37) + crate(CX - 72, h.top + 405) + barrel(CX + 74, h.top + 408, 18) + coil(CX + 70, h.top + 640) +
    squareMast(h, 0.21, 400, 20) + squareMast(h, 0.47, 480, 24) + squareMast(h, 0.67, 350, 19) + wheel(h.top + h.len * 0.86),
    h => bowsprit(h, 100) + rudder(h) + anchors(h) + gallery(h)),

  "galeao-mercante": ship(hull(3, 1440, 420, 250, 0.54, 0.9, 140), h =>
    castle(h, 0.04, 0.19, "bottom") + castle(h, 0.68, 0.97, "top") + castle(h, 0.83, 0.95, "top") + grating(h.top + 420, 150, 130) +
    grating(h.top + 770, 150, 110) + crate(CX - 130, h.top + 620, 46) + crate(CX - 76, h.top + 632, 46) + crate(CX - 108, h.top + 680, 46) +
    barrel(CX + 120, h.top + 610, 24) + barrel(CX + 138, h.top + 662, 24) + sack(CX + 92, h.top + 668) + guns(h, 4, 0.27, 0.64, 46) +
    squareMast(h, 0.2, 440, 24) + squareMast(h, 0.43, 510, 28) + squareMast(h, 0.64, 400, 22) + boomMast(h, 0.79, 180) +
    wheel(h.top + h.len * 0.9), h => bowsprit(h, 120) + rudder(h) + anchors(h) + gallery(h)),

  "fragata-da-coroa": ship(hull(3, 1450, 370, 230, 0.52, 0.68, 135), h =>
    castle(h, 0.04, 0.18, "bottom") + castle(h, 0.71, 0.97, "top") + grating(h.top + 400, 116, 118) + grating(h.top + 740, 116, 100) +
    guns(h, 8, 0.24, 0.68, 43) + barrel(CX - 70, h.top + 600, 20) + barrel(CX + 68, h.top + 610, 20) + coil(CX + 66, h.top + 900, 22) +
    squareMast(h, 0.2, 440, 23) + squareMast(h, 0.43, 510, 28) + squareMast(h, 0.64, 390, 22) + boomMast(h, 0.79, 180) +
    wheel(h.top + h.len * 0.9), h => bowsprit(h, 120) + rudder(h) + anchors(h) + gallery(h)),

  "nau-de-guerra": ship(hull(3, 1455, 410, 260, 0.52, 0.78, 135), h =>
    castle(h, 0.03, 0.2, "bottom") + castle(h, 0.7, 0.97, "top") + castle(h, 0.84, 0.95, "top") + grating(h.top + 415, 130, 120) +
    grating(h.top + 750, 130, 100) + guns(h, 9, 0.23, 0.69, 46) + crate(CX - 84, h.top + 610, 42) + barrel(CX + 86, h.top + 615, 22) +
    squareMast(h, 0.2, 460, 25) + squareMast(h, 0.43, 520, 30) + squareMast(h, 0.64, 420, 23) + boomMast(h, 0.79, 170) +
    wheel(h.top + h.len * 0.9), h => bowsprit(h, 120) + rudder(h) + anchors(h) + gallery(h)),

  "navio-de-linha": ship(hull(3, 1470, 440, 290, 0.52, 0.82, 130), h =>
    castle(h, 0.03, 0.2, "bottom") + castle(h, 0.68, 0.97, "top") + castle(h, 0.83, 0.95, "top") + grating(h.top + 415, 150, 120) +
    grating(h.top + 750, 150, 105) + guns(h, 12, 0.2, 0.75, 46) + barrel(CX - 100, h.top + 605, 23) + barrel(CX - 112, h.top + 655, 23) +
    crate(CX + 100, h.top + 615, 46) + coil(CX - 90, h.top + 915, 24) + coil(CX + 90, h.top + 915, 24) +
    squareMast(h, 0.19, 480, 27) + squareMast(h, 0.43, 530, 32) + squareMast(h, 0.64, 450, 25) + boomMast(h, 0.79, 180) +
    wheel(h.top + h.len * 0.91), h => bowsprit(h, 115) + rudder(h) + anchors(h) + gallery(h))
};

export function draw(name) {
  const {h, over, under = "", open: boat} = SHIPS[name];
  const height = W * h.cells, inset = boat ? 14 : 19;
  const outer = hullPath(h), inner = hullPath(h, inset);
  // Barco aberto mostra as cavernas; navio, o tabuado do convés.
  let deck = planks(h, inset);
  if (boat) {
    deck = "";
    for (let y = h.top + 34; y < h.top + h.len - 12; y += 27) deck += `<path d="M${CX - h.beam / 2} ${n(y)}Q${CX} ${n(y + 14)} ${CX + h.beam / 2} ${n(y)}" fill="none" stroke-width="2.6"/>`;
    deck += line(CX, h.top + 30, CX, h.top + h.len - 8, 7);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}">
<defs><pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v7" stroke="${INK}" stroke-width="3.2"/></pattern>
<clipPath id="c"><path d="${inner}"/></clipPath></defs>
<g stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">
${under}
<path d="${outer}" fill="#fff" stroke="#fff" stroke-width="22"/>
<path d="${outer}" fill="#fff" stroke-width="9"/>
<path d="${outer}${inner}" fill="url(#h)" fill-rule="evenodd" stroke="none"/>
<g clip-path="url(#c)">${deck}<path d="${inner}" fill="none" stroke="url(#h)" stroke-width="${boat ? 20 : 34}"/></g>
<path d="${inner}" fill="none" stroke-width="4.5"/>
${over}
</g></svg>
`;
}

if (process.argv[1] === import.meta.filename) {
  const out = join(import.meta.dirname, "..", "assets", "topo");
  await mkdir(out, {recursive: true});
  for (const name of Object.keys(SHIPS)) await writeFile(join(out, `${name}.svg`), draw(name));
  console.log(`${Object.keys(SHIPS).length} vistas em ${out}`);
}
