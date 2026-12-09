// Accessibilité automatique (axe-core, WCAG 2.0/2.1 A et AA) sur chaque écran de l'appli remplie + chaque page, en mobile 390×844.
import fs from "fs";
import { chromium, base } from "./outils.mjs";
const AXE = fs.readFileSync(new URL("./axe.min.js", import.meta.url), "utf8");
const { BASE, srv } = await base(); const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true });
const p = await ctx.newPage(); p.on("dialog", (d) => d.accept());
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const run = async () => { if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: AXE });
  return p.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, cible: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), TAGS); };
const vues = {};
await p.goto(BASE + "/app?aujourdhui=2026-12-05", { waitUntil: "networkidle" });
vues["app · bienvenue"] = await run();
await p.click("#form-profil button[type=submit]"); await p.click('[data-onglet="papiers"]'); await p.click("#b-exemple");
await p.waitForFunction(() => document.querySelector("#prog-titre")?.textContent.startsWith("C'est lu"), null, { timeout: 90000 });
await p.click('[data-onglet="jour"]'); await p.fill("#i-montant", "45"); await p.click("#b-recette"); await p.fill("#i-montant", "45"); await p.click("#b-recette");
vues["app · aujourd'hui"] = await run();
await p.click('[data-onglet="papiers"]'); await p.click("#liste-pieces > summary"); await p.locator("#pieces details summary").first().click();
vues["app · papiers (liste ouverte, formulaire de correction ouvert)"] = await run();
await p.click('[data-onglet="declarer"]'); await p.locator("#lettres button").first().click(); await p.click("#preuves summary").catch(() => {});
vues["app · déclarer (lettre et preuves ouvertes)"] = await run();
await p.click('[data-onglet="aide"]'); vues["app · se faire aider"] = await run();
for (const pg of ["/", "/methode", "/confidentialite", "/page-qui-n-existe-pas"]) { await p.goto(BASE + pg, { waitUntil: "networkidle" }); vues["page " + pg] = await run(); }
await b.close(); srv?.close();
const total = Object.values(vues).reduce((s, v) => s + v.length, 0);
fs.writeFileSync(new URL("./a11y-resultat.json", import.meta.url), JSON.stringify({ base: BASE, date: new Date().toISOString(), regles: TAGS, vues }, null, 1));
for (const [k, v] of Object.entries(vues)) console.log(v.length ? "✗" : "✓", k, v.length ? JSON.stringify(v) : "");
console.log(`violations WCAG A/AA : ${total} sur ${Object.keys(vues).length} écrans et pages`);
