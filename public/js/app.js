// @ts-check
/** Compta Juste — interface (DOM uniquement, aucun innerHTML). Les calculs viennent de moteur.js et controles.js. */
import * as st from "./store.js";
import { decouper, lireLot, devinerSiren } from "./lot.js";
import { controler, eur, dateFr, moisFr } from "./controles.js";
import { centimes } from "./lecture-texte.js";
import { SOURCES, ACTIVITES, MAJ } from "./pays/fr.js";
import { csvRecettes, csvAchats, lettre } from "./sorties.js";
import * as att from "./attente.js";

const $ = (s) => /** @type {HTMLElement} */ (document.querySelector(s));
function h(tag, a = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v === null || v === undefined || v === false) continue; if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
  for (const c of enfants.flat()) if (c !== null && c !== undefined && c !== false) e.append(typeof c === "string" ? document.createTextNode(c) : c);
  return e;
}
const vider = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };
const aujourdhui = () => { const q = new URLSearchParams(location.search).get("aujourdhui"); return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : new Date().toLocaleDateString("sv-SE"); };
let d = st.charger();
const PROFIL_DEFAUT = { type: "micro", activite: "service_bic", periodicite: "mois", franchise: true, vl: false, nom: "", siren: "", debut: "" };
const profil = () => ({ ...PROFIL_DEFAUT, ...(d.profil || {}) });
let calc = null, filtre = new Set(["anomalie", "verifier"]);
const NIV = { anomalie: { cl: "rouge", ico: "!", mot: "Anomalie" }, verifier: { cl: "orange", ico: "?", mot: "À vérifier" }, ok: { cl: "vert", ico: "✓", mot: "Conforme" }, info: { cl: "info", ico: "i", mot: "Bon à savoir" } };
const TYPES = { facture_emise: "Facture envoyée", facture_recue: "Facture reçue", ticket: "Ticket", devis: "Devis", releve: "Relevé bancaire", urssaf: "Urssaf", impot: "Avis d'impôt" };
function lienSource(id) { const s = SOURCES[id]; if (!s) return null; return h("p", { class: "src" }, "Source : ", h("a", { href: s.url, rel: "noopener", target: "_blank" }, `${s.editeur} — ${s.titre}`)); }

function recalculer() { calc = controler({ pieces: d.pieces, mouvements: d.mouvements, saisies: st.saisies(d), confirmations: d.confirmations }, profil(), aujourdhui()); }
function tout() { recalculer(); rendreJour(); rendrePapiers(); rendreDeclarer(); rendreAide(); }

// ---------- onglets ----------
function aller(vue, focus = true) {
  for (const s of document.querySelectorAll(".vue")) s.hidden = s.getAttribute("data-vue") !== vue;
  for (const b of document.querySelectorAll(".onglets button")) b.getAttribute("data-onglet") === vue ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  /** @type {HTMLElement} */ (document.querySelector(".onglets")).hidden = vue === "bienvenue";
  if (focus) { const t = document.querySelector(`[data-vue="${vue}"] h1`); if (t) { t.setAttribute("tabindex", "-1"); /** @type {HTMLElement} */ (t).focus(); } }
  if (vue !== "bienvenue") history.replaceState(null, "", location.pathname + location.search + "#" + vue);
}
document.querySelector(".onglets")?.addEventListener("click", (e) => { const b = /** @type {HTMLElement} */ (e.target).closest("button"); if (b) aller(b.getAttribute("data-onglet") || "jour"); });

// ---------- bienvenue ----------
const choixProfil = { ...PROFIL_DEFAUT };
function presser(groupe, attr, val) { for (const b of document.querySelectorAll(`[${attr}]`)) b.setAttribute("aria-pressed", String(b.getAttribute(attr) === val)); }
$("#form-profil").addEventListener("click", (e) => {
  const b = /** @type {HTMLElement} */ (e.target).closest("button"); if (!b) return;
  if (b.hasAttribute("data-qui")) { choixProfil.type = b.getAttribute("data-qui"); presser(null, "data-qui", choixProfil.type); $("#q-activite").hidden = $("#q-plus").hidden = choixProfil.type === "particulier"; }
  if (b.hasAttribute("data-act")) { choixProfil.activite = b.getAttribute("data-act"); presser(null, "data-act", choixProfil.activite); }
  if (b.hasAttribute("data-per")) { choixProfil.periodicite = b.getAttribute("data-per"); presser(null, "data-per", choixProfil.periodicite); }
});
$("#form-profil").addEventListener("submit", (e) => {
  e.preventDefault();
  d.profil = { ...choixProfil, nom: /** @type {HTMLInputElement} */ ($("#p-nom")).value.trim(), siren: /** @type {HTMLInputElement} */ ($("#p-siren")).value.replace(/\D/g, "").slice(0, 9),
    debut: /** @type {HTMLInputElement} */ ($("#p-debut")).value, vl: /** @type {HTMLInputElement} */ ($("#p-vl")).checked };
  st.enregistrer(d); tout(); aller("jour");
});
$("#b-profil").addEventListener("click", () => { Object.assign(choixProfil, profil()); presser(null, "data-qui", choixProfil.type); presser(null, "data-act", choixProfil.activite); presser(null, "data-per", choixProfil.periodicite);
  /** @type {HTMLInputElement} */ ($("#p-nom")).value = choixProfil.nom || ""; /** @type {HTMLInputElement} */ ($("#p-siren")).value = choixProfil.siren || ""; aller("bienvenue"); });

// ---------- Aujourd'hui ----------
function rendreJour() {
  const p = profil(), B = calc.bilan, micro = p.type !== "particulier";
  $("#jour-date").textContent = dateFr(aujourdhui());
  const g = vider($("#gagne"));
  g.append(h("h2", { class: "q" }, micro ? `Combien j'ai gagné depuis le 1er janvier ?` : "Combien il me reste depuis le 1er janvier ?"),
    h("p", { class: "gros-chiffre" + (B.reste < 0 ? " neg" : "") }, eur(micro ? B.reste : B.caHT - B.depenses)),
    h("p", { class: "petit" }, micro ? "Ce que vous avez encaissé, moins vos dépenses et l'argent à mettre de côté pour l'Urssaf." : "Ce qui est entré, moins ce qui est sorti."),
    h("div", { class: "trio" },
      h("div", {}, h("b", {}, eur(B.caHT)), h("span", {}, micro ? "encaissé" : "entré")),
      h("div", {}, h("b", {}, eur(B.depenses)), h("span", {}, micro ? "dépensé" : "sorti")),
      micro ? h("div", {}, h("b", {}, eur(B.aMettreDeCote)), h("span", {}, "à mettre de côté")) : h("div", {}, h("b", {}, String(d.pieces.length)), h("span", {}, "papiers"))),
    micro ? h("p", { class: "petit" }, `Déjà payé à l'Urssaf cette année : ${eur(B.urssafPaye)}. Encore à prévoir : ${eur(B.resteAPayerUrssaf)}.`) : null);
  // comme d'habitude + récents
  const ss = st.saisies(d).slice(-60); const cpt = new Map();
  for (const s of ss) { const k = `${s.sens}|${s.libelle}|${s.montant}`; cpt.set(k, { s, n: (cpt.get(k)?.n || 0) + 1 }); }
  const hab = [...cpt.values()].sort((a, b) => b.n - a.n || b.s.seq - a.s.seq)[0];
  const bh = $("#b-habitude");
  if (hab) { bh.hidden = false; bh.textContent = `Comme d'habitude : ${hab.s.sens > 0 ? "+" : "−"} ${eur(hab.s.montant)}${hab.s.libelle ? " · " + hab.s.libelle : ""}`; bh.onclick = () => noter(hab.s.sens, hab.s.montant, hab.s.libelle); }
  else bh.hidden = true;
  const rc = vider($("#recents")); const libs = [...new Set(ss.map((s) => s.libelle).filter(Boolean).reverse())].slice(0, 4);
  for (const l of libs) rc.append(h("button", { type: "button", class: "puce", onclick: () => { /** @type {HTMLInputElement} */ ($("#i-quoi")).value = l; } }, l));
  // seuils
  const sz = vider($("#seuils"));
  if (micro) {
    sz.append(h("h2", {}, "Mes plafonds de l'année"));
    const ligne = (titre, s, src, cl, prev) => { const pc = Math.min(100, Math.floor(s.part * 100));
      return h("div", { class: "seuil " + cl }, h("p", {}, h("b", {}, titre), ` — ${eur(s.ca)} sur ${eur(s.seuil)}`),
        h("div", { class: "barre", role: "progressbar", "aria-label": titre, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pc) }, h("span", { "data-w": String(pc) })), h("p", { class: "petit" }, prev), lienSource(src)); };
    const rythme = (s) => (s.date === "atteint" ? "Atteint." : s.date === "pas_cette_annee" ? "À ce rythme : pas atteint cette année." : `À ce rythme : atteint vers le ${dateFr(s.date)}.`);
    const tb = B.seuils.tva_base, tm = B.seuils.tva_majore;
    if (tm.date === "atteint") sz.append(ligne("Franchise de TVA", tm, "tva_franchise", "r", "Dépassé : la TVA est due depuis le jour du dépassement."));
    else if (tb.date === "atteint") sz.append(ligne("Franchise de TVA (cette année)", tm, "tva_franchise", "o", `Vous avez passé ${eur(tb.seuil)} : TVA à facturer dès le 1er janvier prochain. Cette année, restez sous ${eur(tm.seuil)}. ${rythme(tm)}`));
    else sz.append(ligne("Franchise de TVA", tb, "tva_franchise", tb.part >= 0.8 ? "o" : "", rythme(tb)));
    const mi = B.seuils.micro; sz.append(ligne("Plafond micro-entreprise", mi, "seuils_micro", mi.part >= 1 ? "r" : mi.part >= 0.8 ? "o" : "", rythme(mi)));
    for (const s of sz.querySelectorAll("[data-w]")) /** @type {HTMLElement} */ (s).style.width = s.getAttribute("data-w") + "%";
  } else sz.hidden = true;
  // à faire
  const af = vider($("#a-faire")); const V = calc.verdicts; const n = (x) => V.filter((v) => v.niveau === x).length;
  af.append(h("h2", {}, "Mes papiers en un coup d'œil"), h("div", { class: "feux" },
    h("button", { type: "button", class: "feu r", onclick: () => { filtre = new Set(["anomalie"]); rendrePapiers(); aller("papiers"); } }, h("b", {}, `🔴 ${n("anomalie")}`), "anomalies"),
    h("button", { type: "button", class: "feu o", onclick: () => { filtre = new Set(["verifier"]); rendrePapiers(); aller("papiers"); } }, h("b", {}, `🟠 ${n("verifier")}`), "à vérifier"),
    h("button", { type: "button", class: "feu v", onclick: () => { filtre = new Set(["ok"]); rendrePapiers(); aller("papiers"); } }, h("b", {}, `🟢 ${[...calc.parPiece.values()].filter((x) => x === "ok").length}`), "papiers conformes")));
  if (micro && calc.echeances[0]) af.append(h("p", {}, h("b", {}, "Prochaine date : "), `${dateFr(calc.echeances[0].date)} — ${calc.echeances[0].titre}`));
}
async function noter(sens, montant, libelle, mode) {
  const r = await st.sceller(d, { type: "saisie", sens, date: aujourdhui(), montant, libelle: libelle || "", mode: mode || "" });
  tout();
  const inf = vider($("#jour-info"));
  inf.append(`Noté : ${sens > 0 ? "+" : "−"} ${eur(montant)}${libelle ? " · " + libelle : ""}. `, h("button", { type: "button", class: "b", onclick: async () => { await st.sceller(d, { type: "annulation", annule: r.seq }); tout(); $("#jour-info").textContent = "Annulé (la correction est notée)."; } }, "Annuler"));
}
for (const [id, sens] of [["#b-recette", 1], ["#b-depense", -1]]) $(id).addEventListener("click", () => {
  const i = /** @type {HTMLInputElement} */ ($("#i-montant")); const c = centimes(i.value.replace(/€/g, "").trim());
  if (!c || c <= 0) { $("#jour-info").textContent = "Écrivez d'abord le montant, par exemple 45 ou 45,50."; i.focus(); return; }
  noter(sens, c, /** @type {HTMLInputElement} */ ($("#i-quoi")).value.trim()); i.value = ""; /** @type {HTMLInputElement} */ ($("#i-quoi")).value = "";
});

// ---------- lecture des papiers ----------
async function lireFichiers(fichiers) {
  const pr = $("#progres"); pr.hidden = false; $("#prog-titre").textContent = "Je lis vos papiers…";
  const barre = $("#prog-rempli"); const pb = $("#prog-barre");
  const prog = (m) => { const pc = m.total ? Math.round((100 * m.fait) / m.total) : 0; barre.style.width = pc + "%"; pb.setAttribute("aria-valuenow", String(pc));
    $("#prog-txt").textContent = m.etape === "ia" ? `Photo ${m.fait + 1} sur ${m.total} lue par l'IA…` : m.etape === "pause" ? "Petite pause (limite par minute)…" : `${m.fait} sur ${m.total}`; };
  const pages = await decouper(fichiers, prog);
  let devine = null;
  if (!profil().siren && profil().type !== "particulier") { devine = devinerSiren(pages); if (devine) { d.profil = { ...profil(), siren: devine, siren_devine: true }; st.enregistrer(d); } }
  const r = await lireLot(pages, { profil: profil(), deja: new Set(d.vus), prog });
  const vusM = new Set(d.mouvements.map((m) => m.id));
  d.pieces.push(...r.pieces); d.mouvements.push(...r.mouvements.filter((m) => !vusM.has(m.id)));
  d.vus.push(...r.pieces.map((p) => p.id.replace(/-\d+$/, "")), ...pages.filter((p) => p.csv).map((p) => p.empreinte));
  for (const a of r.attente) { const pg = pages.find((p) => p.empreinte === a.empreinte); if (pg?.image) try { await att.garder(a.empreinte, a.nom, await pg.image()); } catch {} }
  d.attente = [...(d.attente || []).filter((x) => !r.pieces.some((p) => p.id === x.empreinte)), ...r.attente];
  st.enregistrer(d); tout();
  $("#prog-titre").textContent = `C'est lu : ${r.pieces.length} papier${r.pieces.length > 1 ? "s" : ""}${r.mouvements.length ? `, ${r.mouvements.length} lignes de banque` : ""}.`;
  $("#prog-txt").textContent = [r.attente.length ? `${r.attente.length} photo(s) attendent le quota de demain.` : "", r.ignorees.filter((x) => x.raison !== "deja_lue").length ? `${r.ignorees.filter((x) => x.raison !== "deja_lue").length} fichier(s) non reconnu(s).` : "", r.ignorees.filter((x) => x.raison === "deja_lue").length ? `${r.ignorees.filter((x) => x.raison === "deja_lue").length} déjà lu(s), sautés.` : "", r.erreurs.length ? `${r.erreurs.length} illisible(s).` : ""].filter(Boolean).join(" ");
  if (devine) $("#prog-txt").textContent += ` J'ai reconnu votre SIREN sur vos factures (${devine.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}). Si ce n'est pas le vôtre, changez-le dans « Changer mes réponses ».`;
  barre.style.width = "100%"; return r;
}
$("#f-lot").addEventListener("change", async (e) => { const f = [.../** @type {HTMLInputElement} */ (e.target).files || []]; if (f.length) await lireFichiers(f); /** @type {HTMLInputElement} */ (e.target).value = ""; });
$("#f-photo").addEventListener("change", async (e) => { const f = [.../** @type {HTMLInputElement} */ (e.target).files || []]; if (!f.length) return; $("#jour-info").textContent = "Je lis la photo…";
  const r = await lireFichiers(f); $("#jour-info").textContent = r.pieces.length ? `Lu : ${r.pieces.map((p) => (TYPES[p.type] || p.type) + (p.total ? " " + eur(p.total) : "")).join(", ")}. Voir « Papiers ».` : r.attente.length ? "Le quota de lecture du jour est atteint : la photo est gardée sur ce téléphone et sera lue demain, dès que vous rouvrirez l'appli." : "Je n'ai pas reconnu ce papier."; /** @type {HTMLInputElement} */ (e.target).value = ""; });
$("#b-exemple").addEventListener("click", async () => {
  if ((d.pieces.length || d.journal.length) && !confirm("Remplacer vos données par un exemple fictif ? Pensez à sauvegarder avant.")) return;
  d = { ...st.charger(), pieces: [], mouvements: [], journal: [], confirmations: {}, attente: [], vus: [], profil: { ...PROFIL_DEFAUT, nom: "Camille FICTIF (exemple)", siren: "912345678", debut: "2024-03-01", exemple: true } };
  st.enregistrer(d); $("#jour-info").textContent = "";
  const r = await fetch("/exemple/papiers-exemple.zip"); const b = await r.blob();
  await lireFichiers([new File([b], "papiers-exemple.zip", { type: "application/zip" })]);
});
async function relireAttente() {
  const ph = await att.toutes().catch(() => []); if (!ph.length) return;
  const r = await lireFichiers(ph.map((x) => new File([x.blob], x.nom, { type: x.blob.type || "image/jpeg" })));
  for (const p of r.pieces) await att.oublier(p.id.replace(/-\d+$/, "")).catch(() => {});
}

// ---------- Papiers ----------
function verdictLi(v) {
  const n = NIV[v.niveau] || NIV.info;
  const actions = h("div", { class: "actions" });
  if (v.lettre) actions.append(h("button", { type: "button", class: "b", onclick: () => { aller("declarer"); montrerLettre(v); } }, "Préparer la lettre"));
  if (v.corriger && v.piece) actions.append(h("button", { type: "button", class: "b", onclick: () => { const li = document.getElementById("p-" + v.piece.slice(0, 10)); const det = li?.querySelector("details"); if (det) { det.open = true; det.querySelector("input")?.focus(); li.scrollIntoView({ block: "center" }); } } }, "Corriger ce que j'ai lu"));
  if (v.choix) for (const c of v.choix) actions.append(h("button", { type: "button", class: "b", onclick: () => { d.confirmations[v.mvt] = c; st.enregistrer(d); tout(); } }, { recette: "C'est une recette", achat: "C'est un achat pro", perso: "C'est perso" }[c]));
  return h("li", { class: "ano " + n.cl }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, n.ico), h("span", {}, h("span", { class: "vh" }, n.mot + " : "), v.titre)),
    v.texte ? h("p", { class: "ano-m" }, v.texte) : null, lienSource(v.src), actions.childNodes.length ? actions : null);
}
/** « Corriger ce que j'ai lu » : quelques champs simples selon le type de papier. La valeur d'origine est gardée (p.corrige). */
const CHAMPS = { facture_emise: [["numero", "Numéro", "t"], ["date", "Date", "d"], ["total", "Montant total (€)", "m"], ["echeance", "À payer avant le", "d"], ["client", "Client", "t"]],
  facture_recue: [["fournisseur", "Fournisseur", "t"], ["numero", "Numéro", "t"], ["date", "Date", "d"], ["total", "Montant total (€)", "m"]],
  ticket: [["commercant", "Magasin", "t"], ["date", "Date", "d"], ["total", "Montant (€)", "m"]], devis: [["numero", "Numéro", "t"], ["date", "Date", "d"], ["total", "Montant (€)", "m"]],
  urssaf: [["periode", "Mois déclaré (AAAA-MM)", "t"], ["ca", "Chiffre d'affaires déclaré (€)", "m"], ["cotisations", "Cotisations (€)", "m"]], impot: [["montant", "Montant (€)", "m"], ["date_limite", "Date limite", "d"]] };
function formCorriger(p) {
  const ch = CHAMPS[p.type]; if (!ch) return null;
  const f = h("form", { class: "corriger" }); const ins = {};
  for (const [k, lab, t] of ch) { const id = `c-${p.id.slice(0, 10)}-${k}`; const v = p[k];
    ins[k] = h("input", { id, name: k, type: t === "d" ? "date" : "text", inputmode: t === "m" ? "decimal" : null, value: v === null || v === undefined ? "" : t === "m" ? (v / 100).toFixed(2).replace(".", ",") : String(v) });
    f.append(h("label", { for: id }, lab), ins[k]); }
  f.append(h("button", { type: "submit", class: "b" }, "Enregistrer"));
  f.addEventListener("submit", (e) => { e.preventDefault(); const avant = {};
    for (const [k, , t] of ch) { const raw = /** @type {HTMLInputElement} */ (ins[k]).value.trim(); let v = raw === "" ? null : raw;
      if (t === "m" && v !== null) { v = centimes(v); if (v === null) { ins[k].focus(); return; } }
      if (v !== p[k]) { avant[k] = p[k] ?? null; p[k] = v; } }
    if (Object.keys(avant).length) { p.corrige = { ...(p.corrige || {}), ...Object.fromEntries(Object.entries(avant).filter(([k]) => !(p.corrige && k in p.corrige))) }; st.enregistrer(d); tout(); } });
  return h("details", { class: "corr" }, h("summary", {}, "Corriger ce que j'ai lu"), f);
}
function rendrePapiers() {
  const V = calc.verdicts; const n = (x) => V.filter((v) => v.niveau === x).length;
  const f = vider($("#feux"));
  for (const [niv, cl, lab] of [["anomalie", "r", "anomalies"], ["verifier", "o", "à vérifier"], ["ok", "v", "conformes"]]) {
    f.append(h("button", { type: "button", class: "feu " + cl, "aria-pressed": String(filtre.has(niv)), onclick: () => { filtre.has(niv) ? filtre.delete(niv) : filtre.add(niv); rendrePapiers(); } }, h("b", {}, `${{ r: "🔴", o: "🟠", v: "🟢" }[cl]} ${n(niv)}`), lab));
  }
  const ul = vider($("#verdicts")); const rang = { anomalie: 0, verifier: 1, ok: 2, info: 3 };
  const liste = V.filter((v) => filtre.has(v.niveau) || (v.niveau === "info" && filtre.has("ok"))).sort((a, b) => rang[a.niveau] - rang[b.niveau]);
  if (!d.pieces.length && !st.saisies(d).length) ul.append(h("li", { class: "ano info" }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, "i"), h("span", {}, "Ajoutez vos papiers : je les range et je vérifie tout."))));
  else if (!liste.length) ul.append(h("li", { class: "ano vert" }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, "✓"), h("span", {}, "Rien à signaler ici."))));
  for (const v of liste) ul.append(verdictLi(v));
  const pl = vider($("#pieces"));
  for (const p of [...d.pieces].sort((a, b) => (a.date || "").localeCompare(b.date || ""))) {
    const niv = calc.parPiece.get(p.id) || "ok"; const nn = NIV[niv];
    const montant = p.total ?? p.cotisations ?? p.montant;
    pl.append(h("li", { class: "ano " + nn.cl, id: "p-" + p.id.slice(0, 10) }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, nn.ico),
      h("span", {}, h("span", { class: "vh" }, nn.mot + " : "), `${TYPES[p.type] || p.type} · ${p.numero || p.fournisseur || p.commercant || p.client || p.periode || p.nom}${p.date ? " · " + dateFr(p.date) : ""}${montant ? " · " + eur(montant) : ""}${p.nb ? ` · ${p.nb} lignes` : ""}`)),
      h("p", { class: "ano-m" }, `${p.nom} — lu ${p.lu === "ia" ? "par l'IA (photo)" : "sur l'appareil"}${p.corrige ? " · corrigé par vous" : ""}`), formCorriger(p)));
  }
  const at = $("#attente"); const na = (d.attente || []).length; at.hidden = !na; vider(at);
  if (na) at.append(h("p", {}, h("b", {}, `${na} photo${na > 1 ? "s" : ""} en attente. `), "Le quota gratuit de lecture du jour est atteint. Elles sont gardées sur ce téléphone et seront lues dès que vous rouvrirez l'appli demain (après 1 h du matin)."), h("button", { type: "button", class: "b", onclick: relireAttente }, "Essayer maintenant"));
}

// ---------- Déclarer ----------
function tableLivre(lignes, recettes) {
  const t = h("table", { class: "livre" }, h("caption", { class: "vh" }, recettes ? "Livre des recettes" : "Registre des achats"),
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Date"), h("th", { scope: "col" }, recettes ? "Client" : "Fournisseur"), h("th", { scope: "col" }, "Pièce"), h("th", { scope: "col" }, "Mode"), h("th", { scope: "col" }, "Montant"))));
  const tb = h("tbody"); let tri = null, s = 0;
  const fermer = () => { if (tri) tb.append(h("tr", { class: "st" }, h("td", { colspan: "4" }, `Total ${tri}`), h("td", { class: "n" }, eur(s)))); };
  for (const l of lignes) { const tt = `${Math.floor((Number(l.date.slice(5, 7)) - 1) / 3) + 1}e trimestre ${l.date.slice(0, 4)}`; if (tt !== tri) { fermer(); tri = tt; s = 0; } s += l.montant;
    tb.append(h("tr", {}, h("td", {}, l.date.split("-").reverse().join("/")), h("td", {}, l.contrepartie), h("td", {}, l.ref), h("td", {}, l.mode), h("td", { class: "n" }, eur(l.montant)))); }
  fermer(); if (!lignes.length) tb.append(h("tr", {}, h("td", { colspan: "5" }, "Rien pour l'instant."))); t.append(tb); return t;
}
const telecharger = (nom, txt, type) => { const a = h("a", { href: URL.createObjectURL(new Blob([txt], { type })), download: nom }); document.body.append(a); a.click(); a.remove(); };
function montrerLettre(v) {
  const p = d.pieces.find((x) => x.id === v.piece) || null; const ta = /** @type {HTMLTextAreaElement} */ ($("#lettre"));
  ta.hidden = false; $("#lettre-actions").hidden = false; ta.value = lettre(v.lettre, v, p, profil(), aujourdhui()); ta.scrollIntoView({ block: "center" }); ta.focus();
}
function rendreDeclarer() {
  const p = profil(), B = calc.bilan, micro = p.type !== "particulier";
  const u = vider($("#urssaf")); u.hidden = !micro;
  if (micro) {
    const dc = B.declaration; const chiffre = (dc.ca / 100).toFixed(2).replace(".", ",");
    u.append(h("h2", {}, `À déclarer à l'Urssaf pour ${moisFr(dc.periode)}`), h("p", { class: "petit" }, `Avant le ${dateFr(dc.echeance)}. C'est la somme encaissée (hors taxes) pendant la période.`),
      h("div", { class: "copier-chiffre" }, h("output", { id: "chiffre-urssaf", "aria-live": "polite" }, eur(dc.ca)), h("button", { type: "button", class: "b", onclick: async () => { try { await navigator.clipboard.writeText(chiffre); $("#donnees-info").textContent = ""; u.querySelector(".info").textContent = `Copié : ${chiffre}`; } catch { u.querySelector(".info").textContent = `À recopier : ${chiffre}`; } } }, "Copier le chiffre")),
      h("p", { class: "info", role: "status", "aria-live": "polite" }),
      h("p", {}, `Cotisations à prévoir : ${eur(dc.cotisations.total)} (taux ${(ACTIVITES[p.activite].taux / 100).toLocaleString("fr-FR")} %${p.vl ? " + versement libératoire" : ""}).`),
      h("p", {}, h("a", { href: "https://www.autoentrepreneur.urssaf.fr/portail/accueil.html", rel: "noopener", target: "_blank" }, "Déclarer sur autoentrepreneur.urssaf.fr")), lienSource("declarer_payer"));
  }
  const e = vider($("#echeances"));
  for (const x of calc.echeances) e.append(h("li", { class: "ano " + (x.date <= isoPlus(15) ? "orange" : "info") }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, x.date <= isoPlus(15) ? "?" : "i"), h("span", {}, `${dateFr(x.date)} — ${x.titre}`)), x.detail ? h("p", { class: "ano-m" }, x.detail) : null, lienSource(x.src)));
  for (const v of calc.verdicts.filter((x) => x.code === "echeance_proche")) e.append(verdictLi(v));
  if (!e.childNodes.length) e.append(h("li", { class: "ano info" }, h("p", { class: "ano-t" }, h("span", { class: "ico", "aria-hidden": "true" }, "i"), h("span", {}, "Aucune date à venir."))));
  vider($("#livre-r")).append(tableLivre(B.livres.recettes, true)); vider($("#livre-a")).append(tableLivre(B.livres.achats, false));
  const l = vider($("#lettres")); const avec = calc.verdicts.filter((v) => v.lettre);
  if (!avec.length) l.append(h("p", { class: "petit" }, "Aucune lettre à préparer pour l'instant."));
  for (const v of avec) l.append(h("button", { type: "button", class: "b", onclick: () => montrerLettre(v) }, { relance: "Relancer un client", devis: "Contester un dépassement de devis", rib: "Vérifier un changement de RIB", annuaire: "Refuser une fausse obligation", urssaf: "Corriger l'Urssaf" }[v.lettre] + (v.ref ? ` (${moisFr(v.ref)})` : "")));
  rendrePreuves();
}
const isoPlus = (n) => new Date(Date.parse(aujourdhui() + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
async function rendrePreuves() {
  const c = vider($("#preuves-c")); const v = await st.verifier(d);
  const ss = st.saisies(d);
  c.append(h("h3", {}, "Mes saisies scellées"), h("p", {}, v.ok ? `🟢 ${d.journal.length} ligne(s) dans le journal : aucune n'a été modifiée sur cet appareil.` : `🔴 Le journal a été modifié : ${v.errors.length} problème(s).`),
    h("p", { class: "petit" }, "Chaque saisie porte l'empreinte de la précédente : on voit si une ligne a été changée après coup. Ce n'est pas une preuve légale : quelqu'un qui contrôle cet appareil peut refaire toute la chaîne. Une correction n'efface rien : elle ajoute une ligne « annulation »."),
    v.head ? h("p", { class: "petit" }, "Empreinte de la dernière ligne : ", h("code", {}, v.head)) : null,
    h("h3", {}, "Ce que j'ai lu"), h("p", { class: "petit" }, `${d.pieces.length} papiers, ${d.mouvements.length} lignes de banque, ${ss.length} saisies. Papiers lus sur l'appareil : ${d.pieces.filter((p) => p.lu !== "ia").length} ; par l'IA (photos) : ${d.pieces.filter((p) => p.lu === "ia").length}.`),
    h("p", { class: "petit" }, `Mouvements bancaires reliés à un papier : ${calc.bilan.livres.R.parMvt.size} sur ${d.mouvements.length}.`),
    h("h3", {}, "Règles et sources"), h("p", { class: "petit" }, `Règles France à jour du ${dateFr(MAJ)} : chaque contrôle cite sa source officielle, ouverte et vérifiée. L'IA ne fait que lire les photos ; tous les calculs sont faits par du code testé.`),
    h("p", { class: "petit" }, h("a", { href: "/methode" }, "Méthode, sources et résultats des tests")));
}
$("#b-csv-r").addEventListener("click", () => telecharger(`livre-des-recettes-${aujourdhui()}.csv`, csvRecettes(calc.bilan.livres.recettes), "text/csv"));
$("#b-csv-a").addEventListener("click", () => telecharger(`registre-des-achats-${aujourdhui()}.csv`, csvAchats(calc.bilan.livres.achats), "text/csv"));
$("#b-imprimer").addEventListener("click", () => { const im = vider($("#imprime")); im.hidden = false; im.append(h("h1", {}, `Livre des recettes — ${profil().nom || ""}`), tableLivre(calc.bilan.livres.recettes, true), h("h1", {}, "Registre des achats"), tableLivre(calc.bilan.livres.achats, false)); window.print(); });
$("#b-copier").addEventListener("click", async () => { const ta = /** @type {HTMLTextAreaElement} */ ($("#lettre")); try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); } });
$("#b-export").addEventListener("click", () => telecharger(`compta-juste-sauvegarde-${aujourdhui()}.json`, st.exporter(d), "application/json"));
$("#f-import").addEventListener("change", async (e) => { const f = /** @type {HTMLInputElement} */ (e.target).files?.[0]; if (!f) return;
  try { const r = await st.importer(await f.text()); d = r.d; st.enregistrer(d); tout(); $("#donnees-info").textContent = r.verification.ok ? "Restauré. Journal intact." : "Restauré, mais le journal a été modifié (voir Détails et preuves)."; } catch { $("#donnees-info").textContent = "Ce fichier n'est pas une sauvegarde Compta Juste."; } });
$("#b-effacer").addEventListener("click", async () => { if (!confirm("Tout effacer de ce téléphone ? Sauvegardez avant si besoin.")) return; st.toutEffacer(); await att.toutOublier().catch(() => {}); d = st.charger(); tout(); aller("bienvenue"); });

// ---------- Aide ----------
const AIDE = [
  ["Urssaf auto-entrepreneur", "https://www.autoentrepreneur.urssaf.fr/portail/accueil.html", "Déclarer, payer, poser une question sur vos cotisations."],
  ["Médiateur des travailleurs indépendants (Urssaf)", "https://www.autoentrepreneur.urssaf.fr/portail/accueil/une-question/toutes-les-fiches-pratiques/saisir-le-mediateur-des-travaill.html", "Un désaccord avec l'Urssaf après une réclamation sans réponse."],
  ["impots.gouv.fr — espace professionnel", "https://www.impots.gouv.fr/professionnel", "CFE, TVA, déclarations, messagerie avec votre service des impôts."],
  ["Médiateur de Bercy", "https://www.economie.gouv.fr/mediateur", "Un litige avec les impôts, après une première démarche restée sans solution."],
  ["Médiateur des entreprises", "https://www.economie.gouv.fr/mediateur-des-entreprises", "Un client professionnel qui ne paie pas, un litige entre entreprises."],
  ["CCI (commerçants)", "https://www.cci.fr/", "Conseils pour créer, gérer et développer votre activité."],
  ["Chambre de métiers et de l'artisanat (artisans)", "https://www.artisanat.fr/", "Conseils et formalités pour les artisans."],
  ["Cybermalveillance.gouv.fr", "https://www.cybermalveillance.gouv.fr/tous-nos-contenus/fiches-reflexes/que-faire-en-cas-de-fraude-au-virement-ou-au-faux-rib", "Faux RIB, faux fournisseur, piratage : que faire tout de suite."],
  ["SignalConso", "https://signal.conso.gouv.fr/", "Signaler une arnaque : faux annuaire, fausse obligation, démarchage abusif."],
  ["Conciliateurs de justice", "https://www.conciliateurs.fr/", "Régler un litige à l'amiable, gratuitement."],
  ["France Num", "https://www.francenum.gouv.fr/", "Outils numériques et facture électronique pour les petites entreprises."],
];
function rendreAide() { const u = vider($("#aide")); for (const [t, url, txt] of AIDE) u.append(h("li", {}, h("a", { href: url, rel: "noopener", target: "_blank" }, t), h("p", {}, txt))); }

// ---------- démarrage ----------
tout();
const vueInit = (location.hash || "").slice(1);
if (!d.profil) aller("bienvenue", false); else aller(["jour", "papiers", "declarer", "aide"].includes(vueInit) ? vueInit : "jour", false);
if ((d.attente || []).length) relireAttente().catch(() => {});
