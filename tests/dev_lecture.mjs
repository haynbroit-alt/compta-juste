import { chromium, base, fichiersLot, V } from "./outils.mjs";
const { BASE, srv } = await base(); const b = await chromium.launch(); const p = await b.newPage();
p.on("pageerror", (e) => console.log("pageerror", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text()));
await p.goto(BASE + "/404", { waitUntil: "domcontentloaded" });
const r = await p.evaluate(async ({ fichiers, profil }) => {
  const lot = await import("/js/lot.js");
  const files = fichiers.map((f) => ({ name: f.name, type: f.type, arrayBuffer: async () => Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)).buffer }));
  const pages = await lot.decouper(files);
  return await lot.lireLot(pages, { profil, envoyer: async () => ({ status: 503, data: {} }) });
}, { fichiers: fichiersLot(), profil: V().profil });
const filt = process.argv[2];
for (const x of r.pieces) if (!filt || x.nom.includes(filt) || x.type === filt) console.log(JSON.stringify(x).slice(0, 600));
console.log("pièces", r.pieces.length, "mvts", r.mouvements.length, "ignorées", JSON.stringify(r.ignorees), "attente", r.attente.length, "erreurs", JSON.stringify(r.erreurs));
await b.close(); srv?.close();
