// Tests unitaires du Worker de lecture (env simulé : faux Workers AI, faux KV). Vérifie surtout la garantie « ne peut pas affamer Paie Juste ».
import assert from "assert";
import W, { BUDGET_JOUR, ESTIME, nettoyer, douteux, extraireJson, choisirModeles, MODELE_PRINCIPAL, MODELE_PRECIS } from "../worker/lecture.js";
const res = []; const t = async (nom, fn) => { try { await fn(); res.push(["✓", nom]); } catch (e) { res.push(["✗", nom + " — " + e.message]); } };
const kv = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m }; };
const bonne = { type: "facture", lisible: true, numero: "F-1", date: "2026-11-02", echeance: null, emetteur: "TELECOM FICTIF SA", emetteur_siren: "380 129 866", client: null, total_ht: 33.25, tva: 6.65, total_ttc: 39.9,
  iban: "FR76 3000 4000 0100 0012 3456 789", devis_ref: null, mode: "prelevement", inscription_payante: false, periode: null, ca: null, cotisations: null, date_limite: null };
const env = (reponses, appels) => ({ QUOTAS: kv(), SEL: "test", AI: { run: async (modele) => { appels.push(modele); const r = reponses[modele]; if (r instanceof Error) throw r; return { response: r }; } } });
const req = (o = {}) => new Request("https://x.workers.dev/lire", { method: "POST", headers: { Origin: o.origin ?? "https://compta-juste.pages.dev", "Content-Type": "application/json", "CF-Connecting-IP": o.ip ?? "1.2.3.4" }, body: JSON.stringify({ type: "image/jpeg", image: "QUJDRA==" }) });
const espions = []; for (const k of ["log", "info", "warn", "error"]) { const o = console[k]; console[k] = (...a) => { espions.push(a.join(" ")); }; console[`_${k}`] = o; }
await t("budget du jour = 400 neurones (10 000 − 9 600 réservés à Paie Juste)", () => assert.equal(BUDGET_JOUR, 400));
await t("origine inconnue refusée (403)", async () => { const r = await W.fetch(req({ origin: "https://evil.example" }), env({}, [])); assert.equal(r.status, 403); });
await t("/sante répond sans rien consommer", async () => { const ap = []; const r = await W.fetch(new Request("https://x/sante"), env({}, ap)); assert.equal(r.status, 200); assert.equal(ap.length, 0); });
await t("lecture nette : un seul appel au modèle principal, euros rendus tels quels", async () => { const ap = []; const r = await W.fetch(req(), env({ [MODELE_PRINCIPAL]: bonne }, ap)); const j = await r.json();
  assert.equal(r.status, 200); assert.deepEqual(ap, [MODELE_PRINCIPAL]); assert.equal(j.piece.total_ttc, 39.9); assert.equal(j.piece.emetteur_siren, "380129866"); });
await t("lecture incohérente (HT + TVA ≠ TTC) : 2e avis du modèle précis", async () => { const ap = []; const r = await W.fetch(req(), env({ [MODELE_PRINCIPAL]: { ...bonne, total_ttc: 49.9 }, [MODELE_PRECIS]: bonne }, ap)); const j = await r.json();
  assert.deepEqual(ap, [MODELE_PRINCIPAL, MODELE_PRECIS]); assert.equal(j.piece.total_ttc, 39.9); assert.deepEqual(j.doutes, []); });
await t("garantie : jamais plus de 400 neurones estimés par jour, quoi qu'il arrive", async () => {
  const ap = []; const e = env({ [MODELE_PRINCIPAL]: { ...bonne, total_ttc: 1 }, [MODELE_PRECIS]: { ...bonne, total_ttc: 2 } }, ap); let ok = 0, refus = 0;
  for (let i = 0; i < 20; i++) { const r = await W.fetch(req({ ip: "9.9.9." + i }), e); if (r.status === 200) ok++; else if (r.status === 429) refus++; }
  const n = Number(e.QUOTAS.m.get(`neurones:${new Date().toISOString().slice(0, 10)}`)); assert.ok(n <= BUDGET_JOUR, `neurones ${n}`); assert.ok(refus > 0); });
await t("au plus 8 photos par jour au total, limité aussi par le budget de neurones", async () => { const ap = []; const e = env({ [MODELE_PRINCIPAL]: bonne, [MODELE_PRECIS]: bonne }, ap); let ok = 0, refus = 0; for (let i = 0; i < 12; i++) { const r = await W.fetch(req({ ip: "5.5.5." + i }), e); if (r.status === 200) ok++; else if (r.status === 429) refus++; } assert.ok(ok <= 8 && ok >= 3, `ok=${ok}`); assert.ok(refus > 0); });
await t("quota Workers AI épuisé côté Cloudflare → 429 « attendre demain »", async () => { const r = await W.fetch(req(), env({ [MODELE_PRINCIPAL]: new Error("4006: you have used up your daily free allocation of 10,000 neurons") }, [])); assert.equal(r.status, 429); assert.equal((await r.json()).erreur, "quota_ia"); });
await t("nettoyer : type inconnu → autre, IBAN invalide → null, dates invalides → null", () => { const p = nettoyer({ type: "virus", iban: "<script>", date: "02/11/2026", total_ttc: "39,90" }); assert.equal(p.type, "autre"); assert.equal(p.iban, null); assert.equal(p.date, null); assert.equal(p.total_ttc, null); });
await t("douteux : total manquant ou HT + TVA ≠ TTC", () => { assert.deepEqual(douteux(nettoyer(bonne)), []); assert.ok(douteux(nettoyer({ ...bonne, total_ttc: null })).includes("total")); });
await t("aucun contenu de document écrit dans les journaux (console)", () => assert.equal(espions.length, 0, espions.join(" | ")));

await t("choisirModeles : après 209 neurones, le précis seul tient (pas les deux)", () => {
  assert.deepEqual(choisirModeles(209), [MODELE_PRECIS]);
  assert.deepEqual(choisirModeles(0), [MODELE_PRINCIPAL, MODELE_PRECIS]);
  assert.deepEqual(choisirModeles(BUDGET_JOUR), []);
});
await t("estimation du principal = 100 (valeur mesurée), pour ne plus dépasser 400 par sous-estimation", () => assert.equal(ESTIME[MODELE_PRINCIPAL], 100));
await t("extraireJson : objet déjà parsé, ou texte entouré de markdown", () => {
  assert.equal(extraireJson({ response: bonne }).total_ttc, 39.9);
  const entoure = "```json\n" + JSON.stringify(bonne) + "\n```";
  assert.equal(extraireJson({ response: entoure }).total_ttc, 39.9);
  assert.equal(extraireJson({ response: "<<<pas un json>>>" }), null);
});
await t("repro + correctif : après 209 neurones, JSON illisible du principal ne doit plus donner 502 si le précis tient", async () => {
  const ap = [];
  const e = { QUOTAS: kv(), SEL: "test", AI: { run: async (modele) => { ap.push(modele); if (modele === MODELE_PRECIS) return { response: bonne, usage: { neurons: 109 } }; return { response: "<<<pas un json>>>", usage: { neurons: 100 } }; } } };
  const jour = new Date().toISOString().slice(0, 10);
  await e.QUOTAS.put("neurones:" + jour, "209"); await e.QUOTAS.put("jour:" + jour, "1");
  const r = await W.fetch(req(), e); const j = await r.json();
  assert.equal(r.status, 200, "status " + r.status + " " + JSON.stringify(j));
  assert.deepEqual(ap, [MODELE_PRECIS]);
  assert.equal(j.piece.total_ttc, 39.9);
  assert.equal(Number(e.QUOTAS.m.get("neurones:" + jour)), 318);
});
await t("douteux : pièce Urssaf sans CA / cotisations / période", () => {
  const u = nettoyer({ ...bonne, type: "urssaf", total_ttc: null, date: null, ca: 2745, cotisations: 581.94, periode: "2026-03" });
  assert.deepEqual(douteux(u), []);
  assert.ok(douteux(nettoyer({ ...bonne, type: "urssaf", date: null, ca: null, cotisations: null, periode: null })).includes("periode"));
});
for (const k of ["log", "info", "warn", "error"]) console[k] = console[`_${k}`];
for (const [s, n] of res) console.log(s, n); const ko = res.filter((r) => r[0] === "✗").length; console.log(`${res.length - ko}/${res.length} tests Worker réussis`); process.exit(ko ? 1 : 0);
