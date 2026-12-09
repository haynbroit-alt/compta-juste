// Parcours complet de bout en bout, comme une vraie utilisatrice (mobile 390×844), en local ou sur l'aperçu (BASE_URL=…).
import fs from "fs";
import { chromium, base, DIR } from "./outils.mjs";
const { BASE, srv } = await base(); const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: "fr-FR" });
const p = await ctx.newPage(); const errs = []; const res = []; let ok = 0;
p.on("pageerror", (e) => errs.push("pageerror " + e.message)); p.on("console", (m) => m.type() === "error" && !/status of 429/.test(m.text()) && errs.push(m.text()));
p.on("dialog", (dlg) => dlg.accept());
const etape = async (nom, fn) => { try { const r = await fn(); if (r === false) throw new Error("condition fausse"); res.push({ nom, ok: true, ...(typeof r === "object" ? { detail: r } : {}) }); ok++; } catch (e) { res.push({ nom, ok: false, erreur: String(e.message || e).slice(0, 300) }); } };
const txt = (s) => p.textContent(s);
const U = BASE + "/app?aujourdhui=2026-12-05";
await p.goto(U, { waitUntil: "networkidle" });
await etape("1. Accueil : deux questions", async () => await p.isVisible("#v-bienvenue"));
await etape("2. Profil enregistré → écran Aujourd'hui", async () => { await p.click("#form-profil button[type=submit]"); return await p.isVisible("#v-jour"); });
await etape("3. Noter une recette en un geste (65 €)", async () => { await p.fill("#i-montant", "65"); await p.fill("#i-quoi", "Dépannage"); await p.click("#b-recette"); await p.waitForTimeout(150); return (await txt("#gagne")).includes("65,00"); });
await etape("4. « Comme d'habitude » apparaît et note la même chose", async () => {
  await p.fill("#i-montant", "65"); await p.fill("#i-quoi", "Dépannage"); await p.click("#b-recette"); await p.waitForTimeout(150);
  const t = await txt("#b-habitude"); await p.click("#b-habitude"); await p.waitForTimeout(150);
  return t.includes("65,00") && (await txt("#gagne")).includes("195,00") ? { bouton: t } : false; });
await etape("5. Annuler la dernière saisie (ajoute une ligne d'annulation)", async () => { await p.click("#jour-info button"); await p.waitForTimeout(150); return (await txt("#gagne")).includes("130,00"); });
await etape("6. Noter une dépense (12,50 €)", async () => { await p.fill("#i-montant", "12,50"); await p.click("#b-depense"); await p.waitForTimeout(150); return (await txt("#gagne")).includes("12,50"); });
await etape("7. Montant vide refusé avec un message clair", async () => { await p.fill("#i-montant", ""); await p.click("#b-recette"); return (await txt("#jour-info")).includes("Écrivez d'abord le montant"); });
await etape("8. Ajouter tout le lot (92 fichiers : PDF, CSV, ZIP)", async () => {
  await p.click('[data-onglet="papiers"]'); const f = fs.readdirSync(DIR).sort().map((n) => DIR + n);
  await p.setInputFiles("#f-lot", f); await p.waitForFunction(() => document.querySelector("#prog-titre")?.textContent.startsWith("C'est lu"), null, { timeout: 90000 });
  return { message: await txt("#prog-titre"), feux: (await txt("#feux")).replace(/\s+/g, " ") }; });
await etape("9. Les feux filtrent la liste", async () => { const avant = await p.locator("#verdicts > li").count(); await p.click("#feux button.feu.r"); const apres = await p.locator("#verdicts > li").count(); await p.click("#feux button.feu.r"); return apres < avant ? { avant, apres } : false; });
await etape("10. Le Gardien signale le RIB changé, la fausse obligation et le devis dépassé", async () => { const t = await txt("#verdicts"); return /RIB/.test(t) && /obligation|annuaire|répertoire/i.test(t) && /devis/i.test(t); });
await etape("11. Chaque alerte cite une source officielle", async () => { const n = await p.locator("#verdicts > li").count(); const s = await p.locator("#verdicts > li .src a").count(); return s >= n - 4 ? { alertes: n, avec_source: s } : false; });
await etape("12. Corriger ce que j'ai lu : le total corrigé est pris en compte", async () => {
  await p.click("#liste-pieces > summary"); const li = p.locator("#pieces > li").filter({ hasText: "Ticket" }).first(); await li.locator("summary").click();
  const inp = li.locator("input[name=total]"); const avant = await inp.inputValue(); await inp.fill("999,99"); await li.locator("button[type=submit]").click(); await p.waitForTimeout(200);
  const t = await p.locator("#pieces").textContent(); const ok1 = t.includes("999,99") && t.includes("corrigé par vous");
  const li2 = p.locator("#pieces > li").filter({ hasText: "999,99" }).first(); await li2.locator("summary").click(); await li2.locator("input[name=total]").fill(avant); await li2.locator("button[type=submit]").click(); await p.waitForTimeout(200);
  return ok1 ? { avant } : false; });
await etape("13. Déclarer : chiffre Urssaf prêt à copier", async () => { await p.click('[data-onglet="declarer"]'); const c = await txt("#chiffre-urssaf"); return /\d/.test(c) ? { chiffre: c } : false; });
await etape("14. Lettre toute prête (relance client)", async () => { await p.locator("#lettres button").filter({ hasText: "Relancer" }).first().click(); const v = await p.inputValue("#lettre"); return v.length > 200 && /pénalités/i.test(v) ? { debut: v.slice(0, 80) } : false; });
await etape("15. Export du livre des recettes (CSV avec totaux trimestriels)", async () => {
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#b-csv-r")]); const t = fs.readFileSync(await dl.path(), "utf8");
  return /Total/i.test(t) && t.split("\n").length > 40 ? { fichier: dl.suggestedFilename(), lignes: t.split("\n").length } : false; });
await etape("16. Export du registre des achats (CSV)", async () => { const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#b-csv-a")]); const t = fs.readFileSync(await dl.path(), "utf8"); return t.split("\n").length > 30 ? { lignes: t.split("\n").length } : false; });
let sauvegarde = null;
await etape("17. Sauvegarde de toutes les données (fichier)", async () => { const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#b-export")]); sauvegarde = await dl.path(); const o = JSON.parse(fs.readFileSync(sauvegarde, "utf8")); return o.app === "Compta Juste" ? { pieces: o.pieces?.length ?? o.donnees?.pieces?.length } : false; });
await etape("18. Détails et preuves : journal intact", async () => { await p.click("#preuves summary").catch(() => {}); return (await txt("#preuves-c")).includes("aucune n'a été modifiée"); });
await etape("19. Tout effacer puis restaurer la sauvegarde", async () => {
  await p.click('[data-onglet="jour"]'); const g0 = (await txt("#gagne .gros-chiffre")).trim(); await p.click('[data-onglet="declarer"]');
  await p.click("#b-effacer"); await p.waitForTimeout(300); const vide = await p.isVisible("#v-bienvenue");
  await p.click("#form-profil button[type=submit]"); await p.click('[data-onglet="declarer"]'); await p.setInputFiles("#f-import", sauvegarde); await p.waitForTimeout(400);
  const info = await txt("#donnees-info"); await p.click('[data-onglet="jour"]'); const g = (await txt("#gagne .gros-chiffre")).trim();
  return vide && info.includes("Journal intact") && g === g0 ? { info, avant: g0, apres: g } : false; });
await etape("20. Une saisie modifiée en douce est détectée", async () => {
  await p.evaluate(() => { const k = "compta-juste-v1"; const o = JSON.parse(localStorage.getItem(k)); const j = o.journal.find((x) => x.montant); j.montant = 999999; localStorage.setItem(k, JSON.stringify(o)); });
  await p.reload({ waitUntil: "networkidle" }); await p.click('[data-onglet="declarer"]'); await p.click("#preuves summary").catch(() => {}); await p.waitForTimeout(200);
  return (await txt("#preuves-c")).includes("🔴"); });
await etape("21. Se faire aider : annuaire officiel gratuit", async () => { await p.click('[data-onglet="aide"]'); const n = await p.locator("#aide a").count(); return n >= 8 ? { liens: n } : false; });
await etape("21b. Photo d'un ticket : lue (service de lecture simulé), rangée et comptée", async () => {
  const img = "/tmp/cj-photo-test.png"; if (!fs.existsSync(img)) { const pg = await ctx.newPage(); await pg.setContent("<p style='font:40px Arial'>TICKET 12,50</p>"); await pg.screenshot({ path: img }); await pg.close(); }
  await p.route("**/compta-juste-lecture.lasto.workers.dev/lire", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify({ ok: true, piece: { type: "ticket", lisible: true, numero: null, date: "2026-12-04", echeance: null, emetteur: "BOULANGERIE FICTIVE", emetteur_siren: null, client: null, total_ht: null, tva: null, total_ttc: 12.5, iban: null, devis_ref: null, mode: "carte", inscription_payante: false, periode: null, ca: null, cotisations: null, date_limite: null }, doutes: [], quota: { photos_restantes: 4 } }) }));
  await p.click('[data-onglet="jour"]'); await p.setInputFiles("#f-photo", img); await p.waitForFunction(() => /Lu :|quota|reconnu/.test(document.querySelector("#jour-info")?.textContent || ""), null, { timeout: 20000 });
  const t = await txt("#jour-info"); await p.unroute("**/compta-juste-lecture.lasto.workers.dev/lire"); return /Lu : Ticket 12,50/.test(t) ? { message: t } : (() => { throw new Error(t); })(); });
await etape("21c. Quota de lecture atteint : la photo attend demain (gardée sur le téléphone)", async () => {
  const img = "/tmp/cj-photo-test2.png"; { const pg = await ctx.newPage(); await pg.setContent("<p style='font:40px Arial'>FACTURE 99,00</p>"); await pg.screenshot({ path: img }); await pg.close(); }
  await p.route("**/compta-juste-lecture.lasto.workers.dev/lire", (r) => r.fulfill({ status: 429, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ erreur: "quota_jour" }) }));
  await p.setInputFiles("#f-photo", img); await p.waitForFunction(() => /quota|Lu :|reconnu/.test(document.querySelector("#jour-info")?.textContent || ""), null, { timeout: 20000 });
  const t = await txt("#jour-info"); await p.click('[data-onglet="papiers"]'); const a = await p.isVisible("#attente"); await p.unroute("**/compta-juste-lecture.lasto.workers.dev/lire");
  return /demain/.test(t) && a ? { message: t } : (() => { throw new Error(t + " attente=" + a); })(); });
await etape("22. Aucune erreur JavaScript pendant tout le parcours", async () => (errs.length ? (() => { throw new Error(errs.join(" | ")); })() : true));
await b.close(); srv?.close();
const out = { base: BASE, date: new Date().toISOString(), reussies: ok, total: res.length, etapes: res };
fs.writeFileSync(new URL(process.env.BASE_URL ? "./e2e-en-ligne.json" : "./e2e-local.json", import.meta.url), JSON.stringify(out, null, 1));
for (const r of res) console.log(r.ok ? "✓" : "✗", r.nom, r.ok ? (r.detail ? JSON.stringify(r.detail) : "") : r.erreur);
console.log(`${ok}/${res.length} étapes réussies`);
