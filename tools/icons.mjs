import { createRequire } from "module";
import fs from "node:fs";
const require = createRequire("/home/box/.npm/_npx/9833c18b2d85bc59/node_modules/");
const { chromium } = require("playwright");
const OUT = new URL("../public/icons/", import.meta.url).pathname;
const svg = (size, pad = 0, rx = 14) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#ffc72c"/><g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 64})"><text x="32" y="43" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="30" fill="#1b1b1b">CJ</text></g></svg>`;
fs.writeFileSync(OUT + "favicon.svg", svg(64));
const b = await chromium.launch(); const p = await b.newPage();
for (const [name, size, pad, rx] of [["icon-180.png", 180, 0, 0], ["icon-192.png", 192, 0, 14], ["icon-512.png", 512, 0, 14], ["icon-maskable-512.png", 512, 10, 0]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<body style="margin:0;background:transparent">${svg(size, pad, rx)}</body>`);
  await p.screenshot({ path: OUT + name, omitBackground: true });
}
await b.close();
console.log(fs.readdirSync(OUT).join(" "));
