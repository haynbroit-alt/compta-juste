import { chromium, base, V as lireV } from "./outils.mjs";
const V = lireV(); const { BASE, srv } = await base(); const b = await chromium.launch(); const p = await b.newPage();
await p.goto(BASE + "/404");
const r = await p.evaluate(async ({ profil }) => {
  const lot = await import("/js/lot.js"), ctl = await import("/js/controles.js");
  const blob = await (await fetch("/exemple/papiers-exemple.zip")).blob();
  const pages = await lot.decouper([new File([blob], "x.zip", { type: "application/zip" })]);
  const r = await lot.lireLot(pages, { profil });
  const c = ctl.controler({ pieces: r.pieces, mouvements: r.mouvements, saisies: [] }, profil, "2026-12-05");
  const ur = r.pieces.filter((x) => x.type === "urssaf");
  return { n: r.pieces.length, m: r.mouvements.length, paye: c.bilan.urssafPaye, ur: ur.map((u) => [u.periode, u.cotisations, c.bilan.livres.R.parPiece.get(u.id) ? r.mouvements.find((m) => m.id === c.bilan.livres.R.parPiece.get(u.id)).montant : null]) };
}, { profil: { type: "micro", activite: "service_bic", periodicite: "mois", franchise: true, vl: false, nom: "Camille FICTIF (exemple)", siren: "912345678", debut: "2024-03-01" } });
console.log(JSON.stringify(r)); await b.close(); srv?.close();
