// Test EN LIGNE de la lecture des photos (Workers AI) — À LANCER APRÈS 01:00 (heure de Paris), au plus 3 photos (≈ 210 neurones, sous le budget de 400).
// Images fabriquées à partir de papiers FICTIFS du lot (pdftoppm), envoyées au Worker de l'aperçu, champs comparés à la vérité.
import fs from "fs"; import { execFileSync } from "child_process";
const API = "https://compta-juste-lecture.lasto.workers.dev", ORIGIN = "https://compta-juste.pages.dev";
const V = JSON.parse(fs.readFileSync(new URL("./lot/verite.json", import.meta.url))); const DIR = new URL("./lot/fichiers/", import.meta.url).pathname;
const choix = [["ticket-T08.pdf", "ticket"], ["achat-FOUR-FF-2026-103.pdf", "facture_recue"], ["urssaf-2026-03.pdf", "urssaf"]].slice(0, Number(process.env.N || 3));
const sante = async () => (await (await fetch(API + "/sante")).json()).quota;
const avant = await sante(); console.log("quota avant", avant);
if (avant.photos_restantes < choix.length) { console.log("Pas assez de quota aujourd'hui : on n'envoie rien."); process.exit(0); }
const res = [];
for (const [f, type] of choix) {
  const out = `/tmp/cj-live-${f.replace(".pdf", "")}`; execFileSync("pdftoppm", ["-jpeg", "-r", "110", "-singlefile", DIR + f, out]);
  const img = fs.readFileSync(out + ".jpg").toString("base64");
  const t0 = Date.now(); const r = await fetch(API + "/lire", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ type: "image/jpeg", image: img }) });
  const j = await r.json(); const v = V.pieces.find((p) => p.fichier === f || p.nom === f);
  const lu = j.piece || {}; const att = { total: v.total ?? null, date: v.date ?? null, ca: v.ca ?? null, cotisations: v.cotisations ?? null };
  const cmp = type === "urssaf" ? { ca: Math.round((lu.ca ?? -1) * 100) === att.ca, cotisations: Math.round((lu.cotisations ?? -1) * 100) === att.cotisations, periode: lu.periode === v.periode }
    : { total: Math.round((lu.total_ttc ?? -1) * 100) === att.total, date: lu.date === att.date };
  res.push({ fichier: f, http: r.status, ms: Date.now() - t0, modele: j.modele, appels: j.appels, doutes: j.doutes, justes: cmp, erreur: j.erreur });
  console.log(JSON.stringify(res.at(-1)));
}
const apres = await sante(); console.log("quota après", apres);
fs.writeFileSync(new URL("./live-photos.json", import.meta.url), JSON.stringify({ date: new Date().toISOString(), avant, apres, res }, null, 1));
