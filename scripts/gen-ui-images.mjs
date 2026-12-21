#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const out = path.join(process.cwd(), "public", "img", "ui");
fs.mkdirSync(out, { recursive: true });

const icons = {
  "arrow-left": `<path d="M15 6 8 12l7 6" /><path d="M9 12h11" />`,
  "arrow-right": `<path d="m9 6 7 6-7 6" /><path d="M15 12H4" />`,
  "banknote": `<rect x="3" y="7" width="18" height="10" rx="1" /><circle cx="12" cy="12" r="2.2" /><path d="M7 10h.01M17 14h.01" />`,
  "calendar": `<rect x="3" y="5" width="18" height="16" rx="1" /><path d="M8 3v4M16 3v4M3 10h18" />`,
  "check": `<path d="m5 12 4 4 10-9" />`,
  "chef-hat": `<path d="M7 18h10v-4a4 4 0 0 0 0-8 4 4 0 0 0-7-1 4 4 0 0 0-3 5 4 4 0 0 0 0 8z" /><path d="M7 18h10" />`,
  "chevron-down": `<path d="m6 9 6 6 6-6" />`,
  "circle-check": `<circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" />`,
  "circle-x": `<circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" />`,
  "clipboard-list": `<rect x="6" y="5" width="12" height="16" rx="1" /><path d="M9 3h6v4H9zM9 11h6M9 15h4" />`,
  "clock": `<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />`,
  "credit-card": `<rect x="3" y="6" width="18" height="12" rx="1" /><path d="M3 10h18M7 15h3" />`,
  "download": `<path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M5 20h14" />`,
  "flame": `<path d="M12 3c2 3 5 4 5 8a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 3 3 3 1-2 0-4 0-6z" />`,
  "image": `<rect x="3" y="5" width="18" height="14" rx="1" /><circle cx="8.5" cy="9.5" r="1.2" /><path d="m6 17 4-4 3 3 2-2 3 3" />`,
  "info": `<circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" />`,
  "lock": `<rect x="5" y="10" width="14" height="10" rx="1" /><path d="M8 10V7a4 4 0 1 1 8 0v3" />`,
  "logout": `<path d="M10 4H5v16h5" /><path d="M14 16l4-4-4-4" /><path d="M9 12h9" />`,
  "map-pin": `<path d="M12 21s-7-5.4-7-10a7 7 0 1 1 14 0c0 4.6-7 10-7 10z" /><circle cx="12" cy="11" r="2.5" />`,
  "menu": `<path d="M4 7h16M4 12h16M4 17h16" />`,
  "minus": `<path d="M5 12h14" />`,
  "package": `<path d="m12 3 8 4-8 4-8-4 8-4z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4V7z" /><path d="M12 11v10" />`,
  "phone": `<path d="M6 4h3l2 5-2 1a12 12 0 0 0 5 5l1-2 5 2v3a2 2 0 0 1-2 2C11 20 4 13 4 6a2 2 0 0 1 2-2z" />`,
  "plus": `<path d="M12 5v14M5 12h14" />`,
  "printer": `<path d="M7 8V4h10v4" /><rect x="5" y="8" width="14" height="9" rx="1" /><path d="M7 17h10v3H7z" />`,
  "qr": `<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM16 16h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />`,
  "receipt": `<path d="M7 3h10v18l-2-1-2 1-1-1-1 1-2-1-2 1V3z" /><path d="M9 8h6M9 12h6M9 16h3" />`,
  "refresh": `<path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M20 12a8 8 0 0 1-13.7 5.7L4 12m0 0a8 8 0 0 1 13.7-5.7L20 12" />`,
  "save": `<path d="M5 4h12l2 2v13H5z" /><path d="M9 4h6v5H9zM8 19v-5h8v5" />`,
  "scroll-text": `<path d="M7 4h12v14a2 2 0 0 1-2 2H7z" /><path d="M7 20a2 2 0 0 1-2-2V8h2" /><path d="M10 8h6M10 12h6M10 16h4" />`,
  "search": `<circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" />`,
  "settings": `<circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-1.8-3.1-2.3.8a7 7 0 0 0-1.7-1l-.3-2.4h-3.6l-.3 2.4a7 7 0 0 0-1.7 1l-2.3-.8L5 9.5 7 11a7 7 0 0 0 0 2l-2 1.5 1.8 3.1 2.3-.8c.5.4 1.1.8 1.7 1l.3 2.4h3.6l.3-2.4c.6-.2 1.2-.6 1.7-1l2.3.8L21 14.5 19 13c.1-.3.1-.7.1-1z" />`,
  "shield-check": `<path d="M12 3 20 6v5c0 5.5-3.8 8.5-8 10-4.2-1.5-8-4.5-8-10V6l8-3z" /><path d="m9 12 2 2 4-5" />`,
  "cart": `<path d="M3 5h2l2.2 10h9.6L19 8H7" /><circle cx="9" cy="19" r="1.5" /><circle cx="16" cy="19" r="1.5" />`,
  "sparkles": `<path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z" /><path d="m19 15 .9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1L16 18l2.1-.9.9-2.1z" />`,
  "star": `<path d="m12 3 2.9 5.9 6.1.9-4.5 4.3 1.1 6.2L12 17.4 6.4 20.3l1.1-6.2L3 9.8l6.1-.9L12 3z" />`,
  "store": `<path d="M4 7 6 4h12l2 3" /><path d="M4 7h16v2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V7z" /><path d="M6 11v9h12v-9M10 20v-5h4v5" />`,
  "tag": `<path d="M3 7V3h4l10 10-4 4L3 7z" /><circle cx="7.5" cy="7.5" r="1" />`,
  "trash": `<path d="M5 7h14" /><path d="M9 7V5h6v2" /><path d="M7 7l1 12h8l1-12" />`,
  "trending-up": `<path d="m3 17 6-6 4 4 7-8" /><path d="M14 7h6v6" />`,
  "truck": `<path d="M3 7h10v8H3z" /><path d="M13 10h4l3 3v2h-7v-5z" /><circle cx="7.5" cy="18" r="1.7" /><circle cx="17.5" cy="18" r="1.7" />`,
  "user": `<circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" />`,
  "users": `<circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="M16 11a2.5 2.5 0 1 0 0-5" /><path d="M16.5 14a4.5 4.5 0 0 1 4.5 4.5V20h-5" />`,
  "utensils": `<path d="M6 3v7a2 2 0 0 0 4 0V3M8 10v11M16 3v8M16 3a2 2 0 0 1 2 2v3a2 2 0 0 1-4 0V5a2 2 0 0 1 2-2zM16 11v10" />`,
  "wallet": `<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v14H5.5A2.5 2.5 0 0 1 3 16.5v-9z" /><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H20v4h-4.5a2.5 2.5 0 0 0 0 5H20v5H5.5A2.5 2.5 0 0 1 3 16.5" /><circle cx="16" cy="11.5" r="1" />`,
  "x": `<path d="M6 6l12 12M18 6 6 18" />`,
  "alert-triangle": `<path d="M12 3 22 20H2L12 3z" /><path d="M12 9v4M12 16h.01" />`,
};

for (const [name, body] of Object.entries(icons)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  fs.writeFileSync(path.join(out, `${name}.svg`), svg);
}

console.log(`Generated ${Object.keys(icons).length} UI images in ${out}`);
