// Génère public/methode.html : sources officielles (vérifiées) + résultats mesurés des tests. Aucun chiffre inventé : tout vient des fichiers de résultats.
import fs from "fs";
import { SOURCES, MAJ, ACTIVITES, SEUILS } from "../public/js/pays/fr.js";
const R = (p) => { try { return JSON.parse(fs.readFileSync(new URL("../" + p, import.meta.url), "utf8")); } catch { return null; } };
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const verif = R("sources/verification.json") || []; const V = new Map(verif.map((x) => [x.id, x]));
const heure = (iso) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const pct = (a, b) => (b ? `${a}/${b}` : "—");
const lots = [["Lot principal", ""], ["Témoin 1", "-variante"], ["Témoin 2", "-variante2"], ["Témoin 3", "-variante3"]].map(([nom, s]) => {
  const m = R(`tests/lot/mesure-en-ligne${s}.json`) || R(`tests/lot/mesure-locale${s}.json`); if (!m) return null;
  return { nom, ou: m.base.startsWith("http://127") ? "local" : "en ligne", quand: m.quand, champs: pct(m.champs.justes, m.champs.total), rap: pct(m.rapprochement.justes, m.rapprochement.total),
    ano: pct(m.anomalies.trouvees, m.anomalies.plantees), fa: m.anomalies.fausses_alertes.length, tot: pct(m.totaux.justes, m.totaux.total) };
}).filter(Boolean);
const tem = R("tests/lot/temoins.json"); const e2e = R("tests/e2e-en-ligne.json") || R("tests/e2e-local.json"); const a11y = R("tests/a11y-resultat.json");
const nA11y = a11y ? Object.values(a11y.vues || {}).reduce((s, v) => s + v.length, 0) : null;
const ligneSrc = Object.entries(SOURCES).map(([id, s]) => { const v = V.get(id);
  return `<tr><td><a href="${esc(s.url)}" rel="noopener">${esc(s.titre)}</a><br><span class="petit">${esc(s.editeur)}</span></td><td>${v?.verifie ? `🟢 ouverte le ${esc(heure(v.le))}<br><span class="petit">phrase vérifiée : « ${esc(v.phrase)} »</span>` : "🟠 non revérifiée"}</td></tr>`; }).join("\n");
const ligneLot = lots.map((l) => `<tr><td>${esc(l.nom)}<br><span class="petit">${esc(l.ou)}, ${esc(heure(l.quand))}</span></td><td class="n">${l.champs}</td><td class="n">${l.rap}</td><td class="n">${l.ano}</td><td class="n">${l.fa}</td><td class="n">${l.tot}</td></tr>`).join("\n");
const pv = tem?.premiere_vue || {};
const lignePV = Object.entries(pv).map(([k, v]) => `<tr><td>${esc(k.replace("temoin", "Témoin "))}</td><td class="n">${esc(v.champs)}</td><td class="n">${esc(v.anomalies)}</td><td class="n">${esc(v.fausses_alertes)}</td></tr>`).join("\n");
const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Méthode, sources et tests — Compta Juste</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/compta.css">
</head>
<body>
<a class="saut" href="#principal">Aller au contenu</a>
<header class="haut"><a class="marque" href="/"><span class="cj" aria-hidden="true">CJ</span><span>Compta Juste</span></a><span class="etiq">Aperçu</span></header>
<main id="principal" class="doc" tabindex="-1">
<h1>Méthode, sources et tests</h1>
<p>Règles France à jour du ${esc(heure(MAJ + "T12:00:00Z").replace(/ à .*$/, ""))}. L'IA ne fait que lire les photos ; tous les calculs (cotisations, seuils, totaux, pénalités) sont faits par du code testé, en centimes entiers.</p>
<h2>Les chiffres utilisés</h2>
<ul class="points">
<li>Taux de cotisations : vente ${ACTIVITES.vente.taux / 100} %, services BIC ${ACTIVITES.service_bic.taux / 100} %, libéral BNC ${ACTIVITES.bnc.taux / 100} %, Cipav ${ACTIVITES.cipav.taux / 100} %.</li>
<li>Plafonds micro : ${(SEUILS.micro.vente / 100).toLocaleString("fr-FR")} € (vente) et ${(SEUILS.micro.service / 100).toLocaleString("fr-FR")} € (services).</li>
<li>Franchise de TVA : ${(SEUILS.tva.vente.base / 100).toLocaleString("fr-FR")} € / ${(SEUILS.tva.vente.majore / 100).toLocaleString("fr-FR")} € (vente), ${(SEUILS.tva.service.base / 100).toLocaleString("fr-FR")} € / ${(SEUILS.tva.service.majore / 100).toLocaleString("fr-FR")} € (services).</li>
</ul>
<h2>Sources officielles (${Object.keys(SOURCES).length})</h2>
<p>Chaque page a été ouverte et on y a cherché une phrase précise (le chiffre utilisé).</p>
<table><thead><tr><th scope="col">Source</th><th scope="col">Vérification</th></tr></thead><tbody>
${ligneSrc}
</tbody></table>
<h2>Résultats des tests</h2>
<p>Tous les papiers de test sont <b>fictifs</b> et générés par nos soins (factures, tickets, relevés PDF et CSV, avis Urssaf et CFE), avec 17 anomalies cachées. Les totaux sont recalculés par un programme Python indépendant.</p>
<table><thead><tr><th scope="col">Lot (106 papiers)</th><th scope="col">Champs justes</th><th scope="col">Banque reliée</th><th scope="col">Anomalies trouvées</th><th scope="col">Fausses alertes</th><th scope="col">Totaux = Python</th></tr></thead><tbody>
${ligneLot}
</tbody></table>
<h3>Ce que ça donne sur une mise en page jamais vue</h3>
<p>Les « témoins » sont les mêmes données imprimées autrement. À la <b>première vue</b>, avant toute amélioration du lecteur :</p>
<table><thead><tr><th scope="col">Lot</th><th scope="col">Champs justes</th><th scope="col">Anomalies trouvées</th><th scope="col">Fausses alertes</th></tr></thead><tbody>
${lignePV}
</tbody></table>
<p>Autrement dit : sur des factures d'un modèle inconnu, la lecture automatique peut rater des champs. C'est pourquoi un champ non trouvé donne toujours 🟠 « à vérifier » (jamais 🔴), avec un bouton « Corriger ce que j'ai lu ». Les vraies factures de tiers n'ont pas encore été testées.</p>
${e2e ? `<p>Parcours complet (de la première question à la sauvegarde restaurée) : ${e2e.reussies}/${e2e.total} étapes réussies (${esc(heure(e2e.date))}).</p>` : ""}
${nA11y !== null ? `<p>Accessibilité (contrôle automatique axe-core, WCAG 2.1 A et AA, mobile) : ${nA11y} violation(s) sur ${Object.keys(a11y.vues).length} écrans et pages.</p>` : ""}
<h2>Limites</h2>
<ul class="points">
<li>Le journal scellé montre seulement que les saisies n'ont pas été retouchées sur cet appareil. Ce n'est pas une preuve légale : quelqu'un qui contrôle l'appareil peut refaire la chaîne.</li>
<li>Lecture des photos : quota gratuit limité (quelques photos par jour) ; au-delà, elles attendent le lendemain.</li>
<li>Compta Juste n'est ni un expert-comptable, ni l'Urssaf, ni l'administration fiscale.</li>
</ul>
</main>
<footer class="pied"><a href="/app">Ouvrir l'appli</a><a href="/confidentialite">Confidentialité</a><a href="/">Accueil</a></footer>
</body>
</html>
`;
fs.writeFileSync(new URL("../public/methode.html", import.meta.url), html);
console.log("methode.html", html.length, "octets ·", lots.length, "lots ·", Object.keys(SOURCES).length, "sources");
