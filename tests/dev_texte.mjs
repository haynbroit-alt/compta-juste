import { chromium, base, fichiersLot } from "./outils.mjs";
const { BASE, srv } = await base(); const b = await chromium.launch(); const p = await b.newPage();
await p.goto(BASE + "/404", { waitUntil: "domcontentloaded" });
const noms = process.argv.slice(2);
const r = await p.evaluate(async ({ fichiers }) => {
  const lot = await import("/js/lot.js");
  const files = fichiers.map((f) => ({ name: f.name, type: f.type, arrayBuffer: async () => Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)).buffer }));
  return (await lot.decouper(files)).map((x) => ({ nom: x.nom, texte: x.texte, cellules: x.cellules }));
}, { fichiers: fichiersLot().filter((f) => noms.some((n) => f.name.includes(n))) });
for (const x of r) { console.log("=====", x.nom); console.log(x.texte); if (process.env.CEL) console.log(JSON.stringify(x.cellules.slice(0, 12))); }
await b.close(); srv?.close();
