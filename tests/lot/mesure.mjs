// Mesure sur le lot synthétique : lit les VRAIS fichiers (PDF, CSV, ZIP) dans Chromium avec les modules de l'appli (en local ou sur l'aperçu : BASE_URL=…),
// puis compare : (1) chaque champ lu à la vérité, (2) les anomalies trouvées aux anomalies plantées, (3) les totaux au calcul Python indépendant (ref.json).
import fs from "fs";
import { chromium, base, fichiersLot, DIR, V as lireV } from "../outils.mjs";
const VN = process.env.VARIANTE || ""; const SUF = VN ? "-variante" + (VN === "1" ? "" : VN) : ""; const V = lireV(SUF); const REF = JSON.parse(fs.readFileSync(new URL(`./ref${SUF}.json`, import.meta.url)));
const { BASE, srv } = await base(); const b = await chromium.launch(); const p = await b.newPage();
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(BASE + "/404", { waitUntil: "domcontentloaded" });
const t0 = Date.now();
const res = await p.evaluate(async ({ fichiers, profil, aujourdhui }) => {
  const lot = await import("/js/lot.js"), ctl = await import("/js/controles.js");
  const files = fichiers.map((f) => ({ name: f.name, type: f.type, arrayBuffer: async () => Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)).buffer }));
  const pages = await lot.decouper(files);
  const r = await lot.lireLot(pages, { profil, envoyer: async () => ({ status: 503, data: { erreur: "non_appele" } }) });
  const c = ctl.controler({ pieces: r.pieces, mouvements: r.mouvements, saisies: [] }, profil, aujourdhui);
  const { livres, ...bil } = c.bilan;
  return { pages: pages.length, r: { attente: r.attente.length, ignorees: r.ignorees, erreurs: r.erreurs }, pieces: r.pieces, mouvements: r.mouvements, verdicts: c.verdicts, bilan: bil,
    recettes: livres.recettes, achats: livres.achats, liens: [...livres.R.parMvt.entries()] };
}, { fichiers: fichiersLot(DIR.replace(/fichiers\/$/, `fichiers${SUF}/`)), profil: V.profil, aujourdhui: V.aujourdhui });
const ms = Date.now() - t0; await b.close(); srv?.close();

// (1) champs
const parNom = new Map(V.pieces.map((x) => [x.nom, x]));
const norm = (s) => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
let ok = 0, n = 0; const fautes = [];
const cmp = (nom, k, lu, att) => { n++; const bon = typeof att === "string" ? norm(lu) === norm(att) : lu === att; if (bon) ok++; else fautes.push(`${nom}.${k}: lu ${JSON.stringify(lu)} attendu ${JSON.stringify(att)}`); };
const vusNom = new Set();
for (const x of res.pieces) {
  const v = parNom.get(x.nom); if (!v) { fautes.push("pièce inconnue " + x.nom); continue; } vusNom.add(x.nom);
  cmp(x.nom, "type", x.type, v.type);
  if (v.type === "facture_emise") { cmp(x.nom, "numero", x.numero, v.numero); cmp(x.nom, "date", x.date, v.date); cmp(x.nom, "echeance", x.echeance, v.echeance); cmp(x.nom, "total", x.total, v.total + v.tva); cmp(x.nom, "tva", x.tva, v.tva);
    cmp(x.nom, "client", x.client, v.client); cmp(x.nom, "client_pro", x.client_pro, v.client_pro); for (const k of Object.keys(v.mentions)) cmp(x.nom, "mention." + k, x.mentions?.[k], v.mentions[k]); }
  if (v.type === "facture_recue") { cmp(x.nom, "numero", x.numero, v.numero); cmp(x.nom, "date", x.date, v.date); cmp(x.nom, "echeance", x.echeance, v.echeance); cmp(x.nom, "total", x.total, v.total); cmp(x.nom, "tva", x.tva, v.tva);
    cmp(x.nom, "fournisseur", x.fournisseur, v.fournisseur); cmp(x.nom, "siren", x.siren, v.siren); cmp(x.nom, "iban", x.iban, v.iban); cmp(x.nom, "devis_ref", x.devis_ref, v.devis_ref || null); }
  if (v.type === "ticket") { cmp(x.nom, "date", x.date, v.date); cmp(x.nom, "total", x.total, v.total); cmp(x.nom, "commercant", x.commercant, v.commercant); }
  if (v.type === "devis") { cmp(x.nom, "numero", x.numero, v.numero); cmp(x.nom, "date", x.date, v.date); cmp(x.nom, "total", x.total, v.total); cmp(x.nom, "sens", x.sens, v.sens); }
  if (v.type === "urssaf") { cmp(x.nom, "periode", x.periode, v.periode); cmp(x.nom, "ca", x.ca, v.ca); cmp(x.nom, "cotisations", x.cotisations, v.cotisations); cmp(x.nom, "prelevement", x.prelevement, v.prelevement); }
  if (v.type === "impot") { cmp(x.nom, "impot", x.impot, v.impot); cmp(x.nom, "montant", x.montant, v.montant); cmp(x.nom, "date_limite", x.date_limite, v.date_limite); }
  if (v.type === "releve") cmp(x.nom, "nb_mouvements", x.nb, v.nb);
}
for (const v of V.pieces) if (!vusNom.has(v.nom)) { n++; fautes.push("pièce non lue " + v.nom); }
// mouvements : date + montant + début du libellé
const restants = [...V.mouvements]; let mvOk = 0;
for (const m of res.mouvements) { const i = restants.findIndex((t) => t.date === m.date && t.montant === m.montant && norm(t.libelle).startsWith(norm(m.libelle).slice(0, 12))); if (i >= 0) { mvOk++; restants.splice(i, 1); } else fautes.push(`mouvement en trop ${m.date} ${m.libelle} ${m.montant}`); }
n += V.mouvements.length * 3; ok += mvOk * 3; for (const t of restants) fautes.push(`mouvement manqué ${t.date} ${t.libelle} ${t.montant}`);
// rapprochement : chaque mouvement relié à la bonne pièce ?
const idVersNom = new Map(res.pieces.map((x) => [x.id, x.nom])); const nomVersRef = new Map(V.pieces.map((x) => [x.nom, x.ref]));
const mvLu = new Map(res.mouvements.map((m) => [m.id, m])); let rapOk = 0, rapN = 0; const fautesRap = [];
const lienLu = new Map(res.liens);
for (const m of res.mouvements) {
  const t = V.mouvements.find((x) => x.date === m.date && x.montant === m.montant && norm(x.libelle).startsWith(norm(m.libelle).slice(0, 12)));
  if (!t) continue; rapN++;
  const pid = lienLu.get(m.id); const refLu = pid ? nomVersRef.get(idVersNom.get(pid)) : null;
  const bon = (refLu || null) === (t.piece || null) || (t.piece && refLu && refLu.replace(/-copie$/, "") === t.piece.replace(/-copie$/, ""));
  if (bon) rapOk++; else fautesRap.push(`${m.date} ${m.libelle} ${m.montant}: relié à ${refLu} au lieu de ${t.piece}`);
}
// (2) anomalies
const refNum = new Map(V.pieces.map((x) => [x.ref, x.numero || (x.periode) || x.ref]));
const plantes = V.anomalies.map((a) => ({ ...a, cle: a.code + "|" + norm(refNum.get(a.ref) || a.ref) }));
const alertes = res.verdicts.filter((v) => v.niveau === "anomalie" || v.niveau === "verifier");
const ATTENDUES = [{ code: "seuil_tva", pourquoi: `CA ${REF.ca_ht / 100} € > 37 500 € (seuil de base), < 41 250 €` }, { code: "echeance_proche", pourquoi: "avis CFE, date limite 15/12/2026, non payé" }];
const trouves = [], manques = [], fausses = [], attendues = [];
for (const a of plantes) { const v = alertes.find((x) => x.code + "|" + norm(x.ref) === a.cle); (v ? trouves : manques).push(a.cle + (v ? " [" + v.niveau + "]" : "")); }
for (const v of alertes) { const cle = v.code + "|" + norm(v.ref); if (plantes.some((a) => a.cle === cle)) continue; if (ATTENDUES.some((x) => x.code === v.code)) attendues.push(cle + " [" + v.niveau + "] " + v.titre); else fausses.push(cle + " [" + v.niveau + "] " + v.titre); }
// (3) totaux contre la référence Python
const B = res.bilan; const somme = (l, k) => l.reduce((s, x) => s + x[k], 0);
const tot = [["nombre de recettes", res.recettes.length, REF.nb_recettes], ["CA HT encaissé 2026", B.caHT, REF.ca_ht], ["encaissé TTC", somme(res.recettes, "montant"), REF.encaisse_ttc],
  ["chiffre à déclarer (novembre)", B.declaration.ca, REF.a_declarer_novembre], ["cotisations de novembre", B.declaration.cotisations.total, REF.cotisations_novembre],
  ["cotisations de l'année", B.cotisations.total, REF.cotisations_annee], ["nombre d'achats", res.achats.length, REF.nb_achats], ["dépenses", B.depenses, REF.depenses],
  ["Urssaf déjà prélevé", B.urssafPaye, REF.urssaf_preleve], ["reste estimé", B.reste, REF.reste_estime], ["seuil TVA de base", B.seuils.tva_base.date, REF.seuil_tva_base],
  ["seuil TVA majoré", B.seuils.tva_majore.date, REF.seuil_tva_majore], ["plafond micro", B.seuils.micro.date, REF.seuil_micro]];
for (const [mois, c] of Object.entries(REF.par_mois)) tot.push([`recettes HT ${mois}`, somme(res.recettes.filter((r) => r.date.startsWith(mois)), "ht"), c]);
const totOk = tot.filter(([, a, e]) => a === e).length;
const out = { quand: new Date().toISOString(), base: BASE, duree_ms: ms, pages: res.pages, pieces_lues: res.pieces.length, pieces_attendues: V.pieces.length, mouvements_lus: res.mouvements.length, mouvements_attendus: V.mouvements.length,
  champs: { justes: ok, total: n, fautes }, rapprochement: { justes: rapOk, total: rapN, fautes: fautesRap },
  anomalies: { plantees: plantes.length, trouvees: trouves.length, manquees: manques, fausses_alertes: fausses, alertes_attendues_hors_plantees: attendues, detail_trouvees: trouves },
  totaux: { justes: totOk, total: tot.length, detail: tot.map(([k, a, e]) => ({ k, appli: a, python: e, ok: a === e })) }, lecture: res.r };
fs.writeFileSync(new URL((process.env.BASE_URL ? "./mesure-en-ligne" : "./mesure-locale") + SUF + ".json", import.meta.url), JSON.stringify(out, null, 1));
console.log(`champs ${ok}/${n} · rapprochement ${rapOk}/${rapN} · anomalies ${trouves.length}/${plantes.length} · fausses alertes ${fausses.length} · totaux ${totOk}/${tot.length} · ${ms} ms`);
if (process.argv.includes("-v")) { console.log(fautes.slice(0, 40).join("\n")); console.log("RAP", fautesRap.join("\n")); console.log("MANQUÉES", manques, "\nFAUSSES", fausses, "\nATTENDUES", attendues); console.log(tot.filter(([, a, e]) => a !== e)); }
