#!/usr/bin/env node
/**
 * Genera todas las ilustraciones SVG de public/img/ (logo, favicon, hero,
 * puestos y productos). No requiere dependencias externas: se puede volver a
 * ejecutar con `npm run gen:images` en cualquier momento.
 */
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "public", "img");
fs.mkdirSync(OUT, { recursive: true });

const W = 800;
const H = 600;

let seed = 1;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
function r(min, max) {
  return min + rand() * (max - min);
}

function crispyDots(cx, cy, rx, ry, count, color = "#8a3d12") {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = r(0, Math.PI * 2);
    const d = Math.sqrt(rand()) * 0.8;
    out += `<circle cx="${(cx + Math.cos(a) * rx * d).toFixed(1)}" cy="${(cy + Math.sin(a) * ry * d).toFixed(1)}" r="${r(1.4, 3.4).toFixed(1)}" fill="${color}" opacity="${r(0.2, 0.5).toFixed(2)}"/>`;
  }
  return out;
}

/** Pieza de pollo estilo drumstick (pierna/muslo). */
function drumstick(x, y, rot = 0, scale = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
    <ellipse cx="0" cy="8" rx="46" ry="38" fill="#b65a1d"/>
    <ellipse cx="-2" cy="4" rx="42" ry="34" fill="url(#crispy)"/>
    ${crispyDots(-2, 4, 34, 26, 16)}
    <path d="M30 -14 C46 -26 62 -22 66 -10 C70 2 60 14 46 12 C40 11 34 4 32 -2 Z" fill="#f3e3c9"/>
    <path d="M54 -18 C64 -22 74 -16 76 -8 C78 0 72 8 64 8" fill="none" stroke="#e2cdae" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="-10" cy="-6" rx="18" ry="12" fill="#f7b267" opacity="0.55"/>
  </g>`;
}

/** Pieza de pecho (más grande y ovalada). */
function breast(x, y, rot = 0, scale = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
    <path d="M-62 6 C-64 -34 -34 -56 4 -56 C44 -56 70 -34 68 0 C66 34 40 54 2 54 C-36 54 -60 36 -62 6 Z" fill="#b65a1d"/>
    <path d="M-56 4 C-58 -30 -30 -50 4 -50 C40 -50 64 -30 62 0 C60 30 36 48 2 48 C-32 48 -54 32 -56 4 Z" fill="url(#crispy)"/>
    ${crispyDots(2, 0, 50, 40, 22)}
    <path d="M-40 -18 C-24 -38 4 -42 24 -34" fill="none" stroke="#f7b267" stroke-width="7" stroke-linecap="round" opacity="0.5"/>
  </g>`;
}

/** Alita. */
function wing(x, y, rot = 0, scale = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
    <path d="M-58 18 C-54 -16 -22 -36 12 -32 C40 -28 56 -6 52 16 C48 36 22 42 -4 38 C-26 35 -44 34 -58 18 Z" fill="#b65a1d"/>
    <path d="M-50 14 C-46 -12 -18 -28 10 -25 C34 -22 48 -4 45 13 C42 28 20 34 -3 31 C-22 28 -38 28 -50 14 Z" fill="url(#crispy)"/>
    <path d="M16 -22 C36 -22 50 -8 50 10" fill="none" stroke="#f3e3c9" stroke-width="8" stroke-linecap="round" opacity="0.85"/>
    ${crispyDots(-10, 6, 32, 22, 14)}
  </g>`;
}

/** Papas fritas. */
function fries(x, y, count = 9, spread = 70, baseY = 0, box = false) {
  let out = `<g transform="translate(${x} ${y})">`;
  for (let i = 0; i < count; i++) {
    const px = -spread + (i / Math.max(1, count - 1)) * spread * 2 + r(-6, 6);
    const h = r(70, 115);
    const rot = r(-22, 22);
    out += `<rect x="${(px - 7).toFixed(1)}" y="${(baseY - h).toFixed(1)}" width="14" height="${h.toFixed(1)}" rx="4" fill="${i % 3 === 0 ? "#f3b62e" : i % 3 === 1 ? "#ffd056" : "#e9a121"}" transform="rotate(${rot.toFixed(1)} ${px.toFixed(1)} ${baseY})" stroke="#b9770a" stroke-width="1.5"/>`;
  }
  if (box) {
    out += `<path d="M-92 ${baseY - 10} L92 ${baseY - 10} L78 ${baseY + 84} L-78 ${baseY + 84} Z" fill="#2e9bd6"/>
      <path d="M-86 ${baseY + 14} L86 ${baseY + 14} L82 ${baseY + 38} L-82 ${baseY + 38} Z" fill="#fff6d6"/>
      <path d="M-92 ${baseY - 10} L92 ${baseY - 10}" stroke="#1f7fb3" stroke-width="8" stroke-linecap="round"/>`;
  }
  return out + "</g>";
}

/** Montículo de arroz. */
function rice(x, y, scale = 1) {
  let dots = "";
  for (let i = 0; i < 46; i++) {
    const px = r(-58, 58);
    const py = r(-44, 20);
    if ((px * px) / (58 * 58) + (py * py) / (46 * 46) < 1) {
      dots += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="3" ry="1.8" fill="#fff" opacity="${r(0.5, 0.95).toFixed(2)}" transform="rotate(${r(0, 180).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})"/>`;
    }
  }
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-68 26 C-70 -18 -40 -48 0 -50 C40 -48 70 -18 68 26 C46 40 -46 40 -68 26 Z" fill="#eef5fb"/>
    <path d="M-58 22 C-58 -12 -32 -38 0 -40 C32 -38 58 -12 58 22 C38 32 -38 32 -58 22 Z" fill="#f7fbfe"/>
    ${dots}
  </g>`;
}

/** Ensalada. */
function salad(x, y, scale = 1) {
  let bits = "";
  const colors = ["#4f9d3a", "#65b34a", "#e0483a", "#f2f2f2", "#f08a3c", "#8bc34a"];
  for (let i = 0; i < 26; i++) {
    const px = r(-46, 46);
    const py = r(-34, 16);
    if ((px * px) / (46 * 46) + (py * py) / (36 * 36) < 1) {
      bits += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r(5, 10).toFixed(1)}" fill="${colors[i % colors.length]}" opacity="0.95"/>`;
    }
  }
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cx="0" cy="18" rx="66" ry="30" fill="#c9d9e6"/>
    <ellipse cx="0" cy="10" rx="58" ry="26" fill="#eef5fb"/>
    <ellipse cx="0" cy="0" rx="50" ry="30" fill="#7cc05a"/>
    <ellipse cx="-10" cy="-6" rx="36" ry="20" fill="#5fa841"/>
    ${bits}
  </g>`;
}

/** Llajua en pocillo. */
function llajua(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cx="0" cy="14" rx="44" ry="18" fill="#d9c8b2"/>
    <path d="M-40 -4 C-38 26 -22 38 0 38 C22 38 38 26 40 -4 Z" fill="#f5efe4"/>
    <ellipse cx="0" cy="-4" rx="40" ry="16" fill="#c73a25"/>
    <ellipse cx="0" cy="-5" rx="32" ry="11" fill="#e0502f"/>
    <circle cx="-12" cy="-7" r="3.5" fill="#f4c542"/>
    <circle cx="9" cy="-2" r="3" fill="#3f7d2c"/>
    <circle cx="16" cy="-9" r="2.6" fill="#f4c542"/>
    <circle cx="-4" cy="1" r="2.6" fill="#3f7d2c"/>
  </g>`;
}

/** Plato base con sombra. */
function plate(cx = 400, cy = 360, rx = 290, ry = 185) {
  return `<ellipse cx="${cx}" cy="${cy + 18}" rx="${rx + 14}" ry="${ry + 14}" fill="#d9cbb8" opacity="0.55"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx - 22}" ry="${ry - 18}" fill="#fdfaf4"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx - 56}" ry="${ry - 44}" fill="none" stroke="#efe6d8" stroke-width="4"/>`;
}

function backdrop(id = "bg", c1 = "#fdeee1", c2 = "#f7d9bf") {
  return `<defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="crispy" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#f7b267"/>
      <stop offset="0.45" stop-color="#dd8231"/>
      <stop offset="1" stop-color="#a34a15"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="36" fill="url(#${id})"/>
  <circle cx="690" cy="90" r="120" fill="#ffffff" opacity="0.28"/>
  <circle cx="90" cy="520" r="150" fill="#2e9bd6" opacity="0.08"/>`;
}

function steam(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.65">
    <path d="M0 0 C-18 -28 18 -46 0 -78"/>
    <path d="M38 8 C20 -20 56 -38 38 -70"/>
    <path d="M-38 8 C-56 -20 -20 -38 -38 -70"/>
  </g>`;
}

/** Plato de pollo con guarniciones. pieces = cantidad de presas. */
function chickenPlate({ pieces = 2, variant = "mixto", withSides = true }) {
  seed = 7 + pieces * 13;
  let content = backdrop();
  content += plate();

  // Guarniciones al costado
  if (withSides) {
    content += rice(575, 395, 0.86);
    content += salad(235, 440, 0.92);
    content += fries(560, 300, 8, 52, 150);
    content += llajua(660, 495, 0.82);
  }

  // Presas según variante
  const spots = [
    [345, 320, -16, 1.18],
    [475, 330, 18, 1.12],
    [400, 415, 4, 1.1],
    [330, 430, -24, 1],
    [500, 430, 22, 1],
    [400, 240, -4, 1.05],
    [300, 250, -30, 0.95],
    [510, 250, 26, 0.95],
  ];

  for (let i = 0; i < pieces; i++) {
    const [x, y, rot, sc] = spots[i % spots.length];
    const kind =
      variant === "pierna"
        ? "drumstick"
        : variant === "pecho"
          ? "breast"
          : variant === "ala"
            ? "wing"
            : i % 2 === 0
              ? "drumstick"
              : "breast";
    if (kind === "drumstick") content += drumstick(x, y, rot, sc);
    else if (kind === "breast") content += breast(x, y, rot, sc * 0.82);
    else content += wing(x, y, rot, sc);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Bebida (lata/botella estilizada). */
function drink({ label, c1, c2, textColor = "#ffffff" }) {
  let content = backdrop("bg", "#f4f7fb", "#dbe7f3");
  content += `<ellipse cx="400" cy="520" rx="150" ry="34" fill="#b9c6d4" opacity="0.5"/>
    <g transform="translate(400 300)">
      <rect x="-95" y="-190" width="190" height="390" rx="42" fill="${c2}"/>
      <rect x="-95" y="-190" width="190" height="390" rx="42" fill="url(#canShade)"/>
      <rect x="-95" y="-52" width="190" height="110" fill="${c1}"/>
      <ellipse cx="0" cy="-190" rx="95" ry="26" fill="#d7dee6"/>
      <ellipse cx="0" cy="-190" rx="76" ry="18" fill="#b7c1cb"/>
      <ellipse cx="0" cy="198" rx="95" ry="22" fill="#aab4bf"/>
      <text x="0" y="16" text-anchor="middle" font-family="Anton, Impact, Arial Narrow, sans-serif" font-size="46" font-weight="700" fill="${textColor}">${label}</text>
      <circle cx="-52" cy="-120" r="12" fill="#ffffff" opacity="0.28"/>
      <circle cx="-30" cy="-104" r="7" fill="#ffffff" opacity="0.24"/>
      <circle cx="48" cy="88" r="54" fill="#ffffff" opacity="0.12"/>
    </g>
    <defs>
      <linearGradient id="canShade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity="0.22"/>
        <stop offset="0.3" stop-color="#fff" stop-opacity="0.35"/>
        <stop offset="0.62" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity="0.28"/>
      </linearGradient>
    </defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Agua mineral (botella). */
function water() {
  let content = backdrop("bg", "#eef8fb", "#cfe8f2");
  content += `<ellipse cx="400" cy="530" rx="130" ry="30" fill="#a9c8d6" opacity="0.55"/>
    <g transform="translate(400 300)">
      <rect x="-62" y="-70" width="124" height="300" rx="34" fill="#e8f6fb" stroke="#b9dce8" stroke-width="4"/>
      <path d="M-44 -70 C-44 -110 -28 -130 -22 -170 L22 -170 C28 -130 44 -110 44 -70 Z" fill="#e8f6fb" stroke="#b9dce8" stroke-width="4"/>
      <rect x="-26" y="-200" width="52" height="36" rx="8" fill="#2f8fd0"/>
      <rect x="-62" y="-10" width="124" height="120" fill="#3aa0dd"/>
      <rect x="-62" y="-10" width="124" height="120" fill="url(#canShade)"/>
      <text x="0" y="58" text-anchor="middle" font-family="Anton, Impact, Arial Narrow, sans-serif" font-size="34" font-weight="700" fill="#ffffff">AGUA</text>
      <path d="M-34 20 C-20 6 -6 28 8 12 C22 -2 34 18 42 6" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.75"/>
      <rect x="-48" y="-160" width="12" height="70" rx="6" fill="#ffffff" opacity="0.55"/>
    </g>
    <defs>
      <linearGradient id="canShade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity="0.16"/>
        <stop offset="0.28" stop-color="#fff" stop-opacity="0.4"/>
        <stop offset="0.7" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity="0.2"/>
      </linearGradient>
    </defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Plato de hervido (sopa/caldo). */
function soup(kind) {
  seed = kind === "pollo" ? 31 : 47;
  const isPollo = kind === "pollo";
  let content = backdrop("bg", isPollo ? "#fff5e6" : "#fbeee8", isPollo ? "#f3ddba" : "#efcfbf");
  content += `<ellipse cx="400" cy="478" rx="230" ry="46" fill="#c9b9a3" opacity="0.45"/>
    <ellipse cx="400" cy="365" rx="250" ry="130" fill="#f2e8d8"/>
    <ellipse cx="400" cy="345" rx="236" ry="120" fill="#ffffff"/>
    <ellipse cx="400" cy="345" rx="205" ry="100" fill="${isPollo ? "#e9b55a" : "#d98d5c"}"/>
    <ellipse cx="400" cy="338" rx="190" ry="88" fill="${isPollo ? "#f2c877" : "#e5a271"}"/>
    ${steam(400, 190, 1.15)}
    <g transform="translate(400 340)">
      ${isPollo
        ? `${drumstick(-70, -4, -24, 0.8)}${rice(40, 12, 0.62)}
           <ellipse cx="-6" cy="36" rx="42" ry="20" fill="#f7e9c8"/>
           <ellipse cx="-6" cy="34" rx="34" ry="14" fill="#fff6e0"/>
           <circle cx="98" cy="-6" r="16" fill="#e2732f"/><circle cx="90" cy="-14" r="10" fill="#5fa841"/>
           <circle cx="-130" cy="26" r="13" fill="#f4c542"/>`
        : `<path d="M-96 18 C-96 -12 -66 -30 -24 -30 C24 -30 62 -12 82 18 C50 36 -60 38 -96 18 Z" fill="#8a4b2a"/>
           <path d="M-78 14 C-76 -8 -50 -20 -20 -20 C22 -20 48 -8 62 14 C36 28 -52 30 -78 14 Z" fill="#a8603a"/>
           ${crispyDots(-8, 0, 44, 16, 8, "#5d2f16")}
           <circle cx="96" cy="-4" r="16" fill="#e2732f"/><circle cx="88" cy="-12" r="10" fill="#5fa841"/>
           <circle cx="-120" cy="24" r="13" fill="#f4c542"/>
           <ellipse cx="20" cy="34" rx="42" ry="18" fill="#f7e9c8"/>
           <path d="M-40 30 C-30 18 -12 22 -2 16 C10 10 26 14 34 22" fill="none" stroke="#ffe9a8" stroke-width="8" stroke-linecap="round"/>`}
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Porción de papas fritas. */
function friesPlate() {
  seed = 59;
  let content = backdrop("bg", "#fff6dd", "#f5dfae");
  content += `<ellipse cx="400" cy="505" rx="210" ry="42" fill="#c9b280" opacity="0.45"/>`;
  content += fries(400, 400, 16, 128, 30, true);
  content += `<rect x="300" y="430" width="200" height="46" rx="12" fill="#1f7fb3"/>
    <text x="400" y="462" text-anchor="middle" font-family="Anton, Impact, Arial Narrow, sans-serif" font-size="26" font-weight="700" fill="#fff6d6">PAPAS</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Ensalada extra. */
function saladPlate() {
  seed = 61;
  let content = backdrop("bg", "#eef8e9", "#cfe8c2");
  content += `<ellipse cx="400" cy="490" rx="220" ry="44" fill="#9db78f" opacity="0.4"/>
    <ellipse cx="400" cy="380" rx="250" ry="130" fill="#f7f3ea"/>
    <ellipse cx="400" cy="360" rx="230" ry="116" fill="#ffffff"/>`;
  content += salad(400, 340, 2.7);
  content += `<circle cx="290" cy="300" r="17" fill="#e0483a"/><circle cx="520" cy="330" r="15" fill="#f08a3c"/>
    <circle cx="360" cy="250" r="16" fill="#4f9d3a"/><circle cx="470" cy="420" r="14" fill="#e0483a"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

/** Llajua extra. */
function llajuaPlate() {
  seed = 67;
  let content = backdrop("bg", "#fdeee9", "#f3c9bc");
  content += `<ellipse cx="400" cy="500" rx="210" ry="44" fill="#c99c90" opacity="0.45"/>`;
  content += llajua(400, 360, 4.2);
  content += tomato(215, 250, 1) + tomato(600, 420, 0.9) + locoto(575, 210, 1) + locoto(230, 450, 0.85);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

function tomato(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <circle cx="0" cy="0" r="46" fill="#d93b2b"/>
    <circle cx="-12" cy="-12" r="16" fill="#ef6a5a" opacity="0.7"/>
    <path d="M-16 -38 C-6 -48 6 -48 16 -38 C6 -32 -6 -32 -16 -38 Z" fill="#4f8f36"/>
    <path d="M0 -46 L0 -26" stroke="#3f7d2c" stroke-width="6" stroke-linecap="round"/>
  </g>`;
}

function locoto(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-40 4 C-38 -28 -10 -42 16 -34 C40 -26 46 2 30 26 C14 48 -24 44 -40 4 Z" fill="#4f9d3a"/>
    <path d="M-24 -10 C-10 -24 14 -24 26 -12" fill="none" stroke="#8bd16b" stroke-width="8" stroke-linecap="round" opacity="0.7"/>
    <path d="M14 -36 C22 -46 34 -44 38 -36" fill="none" stroke="#3f7d2c" stroke-width="7" stroke-linecap="round"/>
  </g>`;
}

/** Logo cuadrado con presa estilizada. */
function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" role="img">
    <defs>
      <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f27145"/>
        <stop offset="1" stop-color="#1f7fb3"/>
      </linearGradient>
      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff4e2"/>
        <stop offset="1" stop-color="#ffe3be"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" rx="24" fill="url(#lg)"/>
    <circle cx="72" cy="22" r="24" fill="#ffffff" opacity="0.12"/>
    <circle cx="22" cy="78" r="28" fill="#000000" opacity="0.08"/>
    <circle cx="48" cy="50" r="30" fill="#ffffff" opacity="0.14"/>
    <g transform="translate(48 50) rotate(-32) scale(0.62)">
      <ellipse cx="-4" cy="8" rx="46" ry="38" fill="#ffe9c9"/>
      <ellipse cx="-4" cy="6" rx="40" ry="32" fill="url(#gr)"/>
      <g fill="#2e9bd6" opacity="0.85">
        <circle cx="-16" cy="0" r="4"/><circle cx="2" cy="-8" r="3.5"/><circle cx="8" cy="10" r="4"/>
        <circle cx="-8" cy="16" r="3"/><circle cx="-24" cy="14" r="3"/>
      </g>
      <path d="M30 -14 C46 -26 62 -22 66 -10 C70 2 60 14 46 12 C40 11 34 4 32 -2 Z" fill="#fff4e2"/>
      <path d="M54 -18 C64 -22 74 -16 76 -8 C78 0 72 8 64 8" fill="none" stroke="#ffe0b8" stroke-width="5" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function faviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img">
    <defs>
      <linearGradient id="fg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f27145"/>
        <stop offset="1" stop-color="#1f7fb3"/>
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#fg)"/>
    <g transform="translate(32 33) rotate(-32) scale(0.44)">
      <ellipse cx="-4" cy="8" rx="46" ry="38" fill="#ffe9c9"/>
      <ellipse cx="-4" cy="6" rx="40" ry="32" fill="#fff4e2"/>
      <g fill="#2e9bd6" opacity="0.85">
        <circle cx="-16" cy="0" r="5"/><circle cx="2" cy="-8" r="4.5"/><circle cx="8" cy="10" r="5"/>
        <circle cx="-8" cy="16" r="4"/>
      </g>
      <path d="M30 -14 C46 -26 62 -22 66 -10 C70 2 60 14 46 12 C40 11 34 4 32 -2 Z" fill="#fff4e2"/>
    </g>
  </svg>`;
}

/** Hero: plato grande con pollo, papas, arroz, ensalada y llajua. */
function heroSvg() {
  seed = 101;
  let content = `<defs>
    <linearGradient id="hbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe9d4"/>
      <stop offset="0.55" stop-color="#f8c9a4"/>
      <stop offset="1" stop-color="#e88a5f"/>
    </linearGradient>
    <radialGradient id="hcrispy" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#f9b96f"/>
      <stop offset="0.45" stop-color="#dd8231"/>
      <stop offset="1" stop-color="#9c4412"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="40" fill="url(#hbg)"/>
  <circle cx="680" cy="110" r="180" fill="#ffffff" opacity="0.25"/>
  <circle cx="110" cy="520" r="220" fill="#1f7fb3" opacity="0.12"/>
  <circle cx="70" cy="90" r="70" fill="#f2a91c" opacity="0.25"/>
  <g opacity="0.95">
    <ellipse cx="400" cy="430" rx="310" ry="150" fill="#8f3f1a" opacity="0.22"/>
    <ellipse cx="400" cy="390" rx="300" ry="172" fill="#ffffff"/>
    <ellipse cx="400" cy="388" rx="272" ry="150" fill="#fdf8ef"/>
    <ellipse cx="400" cy="388" rx="232" ry="122" fill="none" stroke="#efe3d0" stroke-width="5"/>
  </g>`;
  // Guarniciones traseras
  content += rice(575, 315, 0.95);
  content += salad(225, 345, 1.05);
  content += fries(585, 330, 10, 56, 150);
  // Pollo protagonista
  content += `<g transform="translate(0 0)">`;
  content += `<g transform="translate(0 20)">`;
  content += drumstick(330, 290, -26, 1.35);
  content += breast(430, 280, 12, 1.05);
  content += drumstick(480, 390, 28, 1.3);
  content += wing(345, 420, -18, 1.25);
  content += breast(390, 390, -8, 0.95);
  content += `</g></g>`;
  content += llajua(680, 470, 1.0);
  content += `<g opacity="0.85">${steam(300, 180, 0.8)}${steam(520, 160, 0.65)}</g>`;
  content += `<g transform="translate(88 70)">
    <rect width="196" height="52" rx="26" fill="#ffffff" opacity="0.92"/>
    <circle cx="28" cy="26" r="9" fill="#2e9bd6"/>
    <text x="48" y="33" font-family="Anton, Impact, Arial Narrow, sans-serif" font-size="22" font-weight="700" fill="#111111">Recién hecho</text>
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${content}</svg>`;
}

const files = {
  "logo.svg": logoSvg(),
  "favicon.svg": faviconSvg(),
  "hero.svg": heroSvg(),
  "puesto-octavo.svg": chickenPlate({ pieces: 1 }),
  "puesto-cuarto.svg": chickenPlate({ pieces: 2 }),
  "puesto-medio.svg": chickenPlate({ pieces: 4 }),
  "puesto-trescuartos.svg": chickenPlate({ pieces: 6 }),
  "puesto-entero.svg": chickenPlate({ pieces: 8 }),
  "producto-octavo.svg": chickenPlate({ pieces: 1 }),
  "producto-pollo.svg": chickenPlate({ pieces: 2 }),
  "producto-pierna.svg": chickenPlate({ pieces: 2, variant: "pierna" }),
  "producto-pecho.svg": chickenPlate({ pieces: 2, variant: "pecho" }),
  "producto-ala.svg": chickenPlate({ pieces: 2, variant: "ala" }),
  "producto-mixto.svg": chickenPlate({ pieces: 2, variant: "mixto" }),
  "producto-medio.svg": chickenPlate({ pieces: 4 }),
  "producto-trescuartos.svg": chickenPlate({ pieces: 6 }),
  "producto-entero.svg": chickenPlate({ pieces: 8 }),
  "producto-hervido-pollo.svg": soup("pollo"),
  "producto-hervido-res.svg": soup("res"),
  "producto-coca.svg": drink({ label: "Coca-Cola", c1: "#d62828", c2: "#b71c1c" }),
  "producto-fanta.svg": drink({ label: "Fanta", c1: "#f77f00", c2: "#e85d04", textColor: "#fff8e7" }),
  "producto-sprite.svg": drink({ label: "Sprite", c1: "#2a9d4b", c2: "#1b7a37" }),
  "producto-agua.svg": water(),
  "producto-papas.svg": friesPlate(),
  "producto-ensalada.svg": saladPlate(),
  "producto-llajua.svg": llajuaPlate(),
};

for (const [name, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), svg, "utf8");
}

console.log(`Generadas ${Object.keys(files).length} imágenes SVG en ${OUT}`);
