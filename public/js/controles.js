// @ts-check
/**
 * Compta Juste — CONTRÔLES. Chaque contrôle rend un verdict à 3 états et cite sa source officielle :
 *   « anomalie » 🔴, « verifier » 🟠, « ok » 🟢 (les « info » sont des rappels utiles, sans alerte).
 * Code déterministe, sans IA. Montants en centimes.
 */
import { ACTIVITES, SEUILS, RETARD, MENTIONS, MOTS_ARNAQUE, ECHEANCES_FIXES, PENALITE_DECLARATION_OUBLIEE, echeanceUrssaf } from "./pays/fr.js";
import { bilan, cotisations, jour, ajoutJours, arrondi, moisDe, trimestreMois } from "./moteur.js";
import { nomCle } from "./lecture-texte.js";

export const eur = (c) => (c < 0 ? "−" : "") + (Math.abs(c) / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
export const dateFr = (iso) => (iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
const MOISN = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const moisFr = (am) => (/^\d{4}-\d{2}$/.test(am) ? `${MOISN[Number(am.slice(5)) - 1]} ${am.slice(0, 4)}` : am);

/** Pénalités de retard dues sur une facture pro impayée (taux annuel × jours / 365) + indemnité de 40 €. */
export function penalites(montant, echeance, aujourdhui, pro) {
  const jours = Math.max(0, jour(aujourdhui) - jour(echeance));
  if (!pro || !jours) return { jours, interets: 0, indemnite: 0, total: 0 };
  const interets = arrondi(montant * RETARD.taux_penalites * jours, 10000 * 365);
  return { jours, interets, indemnite: RETARD.indemnite, total: interets + RETARD.indemnite };
}

/**
 * Tous les contrôles. @param {{pieces:any[], mouvements:any[], saisies:any[], confirmations?:any}} d @param {any} profil @param {string} aujourdhui
 * @returns {{verdicts:any[], bilan:any, parPiece: Map<string,string>}}
 */
export function controler(d, profil, aujourdhui) {
  const B = bilan(d, profil, aujourdhui); const L = B.livres; const R = L.R;
  const act = ACTIVITES[profil.activite] || ACTIVITES.service_bic; const micro = profil.type !== "particulier";
  const V = []; const add = (v) => V.push(v);
  const pieces = d.pieces; const mv = new Map(d.mouvements.map((m) => [m.id, m]));
  const emises = pieces.filter((p) => p.type === "facture_emise"), recues = pieces.filter((p) => p.type === "facture_recue");
  // 0) lecture incomplète : un champ clé n'a pas été trouvé → 🟠 avec « Corriger ce que j'ai lu » (jamais 🔴 sur une simple lecture ratée)
  const CLES = { facture_emise: ["total", "date"], facture_recue: ["total", "date"], ticket: ["total", "date"], devis: ["total"], urssaf: ["periode", "ca", "cotisations"], impot: ["montant", "date_limite"] };
  const NOMS = { total: "le montant", date: "la date", periode: "la période", ca: "le chiffre d'affaires", cotisations: "les cotisations", montant: "le montant", date_limite: "la date limite" };
  for (const p of pieces) { const manque = (CLES[p.type] || []).filter((k) => p[k] === null || p[k] === undefined);
    if (manque.length) add({ code: "lecture_incomplete", niveau: "verifier", piece: p.id, ref: p.numero || p.nom, corriger: true,
      titre: `${p.nom} : je n'ai pas su lire ${manque.map((k) => NOMS[k]).join(" ni ")}`, texte: "Corrigez-le à la main (bouton ci-dessous) pour que vos comptes soient justes." }); }

  // 1) factures émises : mentions obligatoires, TVA en franchise, délai, impayés
  for (const p of emises) {
    const manque = MENTIONS.filter((m) => {
      if (m.si === "franchise" && (!profil.franchise || p.tva > 0)) return false;
      if (m.si === "pro" && !p.client_pro) return false;
      return p.mentions && p.mentions[m.cle] === false;
    });
    // Mentions « texte » (SIREN, EI, 293 B, pénalités, 40 €) : leur absence se constate de façon fiable sur un PDF texte → 🔴.
    // Mentions « de structure » (numéro, date, client…) : si je ne les trouve pas, c'est peut-être ma lecture → 🟠 à vérifier.
    const txt = manque.filter((m) => m.texte), struct = manque.filter((m) => !m.texte);
    if (txt.length) add({ code: "mention_manquante", niveau: "anomalie", piece: p.id, ref: p.numero, src: "mentions_facture",
      titre: `Facture ${p.numero || p.nom} : il manque ${txt.length === 1 ? "une mention obligatoire" : txt.length + " mentions obligatoires"}`, texte: "Il manque " + txt.map((m) => m.nom).join(", ") + "." + (struct.length ? " Je n'ai pas non plus trouvé : " + struct.map((m) => m.nom).join(", ") + " (vérifiez)." : ""), manque: manque.map((m) => m.cle) });
    else if (struct.length) add({ code: "mention_non_trouvee", niveau: "verifier", piece: p.id, ref: p.numero, src: "mentions_facture",
      titre: `Facture ${p.numero || p.nom} : je n'ai pas trouvé ${struct.length === 1 ? struct[0].nom : struct.length + " mentions"}`, texte: "Vérifiez que la facture indique bien : " + struct.map((m) => m.nom).join(", ") + ". Si oui, tout va bien : c'est ma lecture qui a raté.", manque: struct.map((m) => m.cle) });
    if (micro && profil.franchise && p.tva > 0) add({ code: "tva_en_franchise", niveau: "anomalie", piece: p.id, ref: p.numero, src: "tva_franchise", montant: p.tva,
      titre: `Facture ${p.numero} : vous avez facturé ${eur(p.tva)} de TVA alors que vous en êtes dispensé`, texte: "En franchise de TVA, la facture ne doit pas en contenir. La TVA facturée est due à l'État : faites une facture rectificative (avoir) et rendez la TVA au client, ou reversez-la." });
    if (p.date && p.echeance && jour(p.echeance) - jour(p.date) > RETARD.delai_max_jours && p.client_pro) add({ code: "delai_excessif", niveau: "anomalie", piece: p.id, ref: p.numero, src: "delais_paiement",
      titre: `Facture ${p.numero} : délai de paiement de ${jour(p.echeance) - jour(p.date)} jours`, texte: "Entre professionnels, le délai ne peut pas dépasser 60 jours après la date de la facture (ou 45 jours fin de mois)." });
    if (!R.parPiece.has(p.id) && p.echeance && p.total) {
      if (p.echeance < aujourdhui) {
        const pe = penalites(p.total, p.echeance, aujourdhui, p.client_pro);
        add({ code: "impaye_retard", niveau: "verifier", piece: p.id, ref: p.numero, src: "delais_paiement", montant: p.total, penalites: pe,
          titre: `${p.client || "Client"} ne vous a pas encore payé ${eur(p.total)} (facture ${p.numero})`,
          texte: `Échéance dépassée depuis ${pe.jours} jours.` + (pe.total ? ` Vous pouvez réclamer ${eur(pe.interets)} de pénalités et 40 € d'indemnité de recouvrement.` : " Envoyez une relance."), lettre: "relance" });
      } else add({ code: "en_attente", niveau: "ok", piece: p.id, ref: p.numero, titre: `Facture ${p.numero} : paiement attendu avant le ${dateFr(p.echeance)}`, texte: "Rien à faire pour l'instant.", src: "delais_paiement" });
    }
  }
  // 2) numérotation : doublons et trous
  const parPrefixe = new Map();
  for (const p of emises) { if (!p.numero) continue; const m = p.numero.match(/^(.*?)(\d+)$/); if (!m) continue; const k = m[1]; if (!parPrefixe.has(k)) parPrefixe.set(k, []); parPrefixe.get(k).push({ n: Number(m[2]), w: m[2].length, p }); }
  for (const [pre, l] of parPrefixe) {
    const vus = new Map(); for (const x of l) { if (!vus.has(x.n)) vus.set(x.n, []); vus.get(x.n).push(x.p); }
    for (const [n, ps] of vus) if (ps.length > 1) add({ code: "numero_double", niveau: "anomalie", ref: ps[0].numero, pieces: ps.map((p) => p.id), src: "mentions_facture",
      titre: `Le numéro ${ps[0].numero} est utilisé par ${ps.length} factures différentes`, texte: "Chaque facture doit avoir un numéro unique, dans une suite chronologique et continue. Donnez un nouveau numéro à la plus récente." });
    const ns = [...vus.keys()].sort((a, b) => a - b); const w = l[0].w;
    for (let n = ns[0]; n < ns[ns.length - 1]; n++) if (!vus.has(n)) add({ code: "numero_manquant", niveau: "verifier", ref: pre + String(n).padStart(w, "0"), src: "mentions_facture",
      titre: `Il manque la facture ${pre + String(n).padStart(w, "0")} dans la suite`, texte: "La numérotation doit être continue. Si cette facture a été annulée, gardez une trace (avoir) ; sinon, retrouvez-la." });
  }
  // 3) factures reçues : doublons, RIB changé, fausse obligation, SIREN absent, dépassement de devis, délai
  const parCle = new Map();
  for (const p of recues) { const k = nomCle(p.fournisseur) + "|" + (p.numero || ""); if (!p.numero) continue; if (!parCle.has(k)) parCle.set(k, []); parCle.get(k).push(p); }
  for (const ps of parCle.values()) if (ps.length > 1) add({ code: "doublon_recue", niveau: "anomalie", ref: ps[0].numero, pieces: ps.map((p) => p.id), src: "obligations_comptables",
    titre: `La facture ${ps[0].numero} de ${ps[0].fournisseur} est là ${ps.length} fois`, texte: `Ne la payez et ne la comptez qu'une fois (${eur(ps[0].total || 0)}).` });
  const ribs = new Map(); // fournisseur -> IBAN déjà vus
  for (const p of [...recues].sort((a, b) => (a.date || "").localeCompare(b.date || ""))) {
    const f = nomCle(p.fournisseur); if (!p.iban) continue; const ib = p.iban.replace(/\s/g, "");
    const vus = ribs.get(f) || new Set();
    if (vus.size && !vus.has(ib)) { const avant = [...vus][0]; add({ code: "rib_change", niveau: "anomalie", piece: p.id, ref: p.numero, src: "faux_rib",
      titre: `Le RIB de ${p.fournisseur} a changé sur la facture ${p.numero || p.nom}`, texte: `Avant : ${avant.slice(0, 4)}… ; maintenant : ${ib.slice(0, 4)}…${ib.slice(0, 2) !== avant.slice(0, 2) ? " (compte à l'étranger)" : ""}. C'est la ruse la plus courante des escrocs. Appelez ce fournisseur à son numéro habituel (pas celui de la facture) avant de payer.`, lettre: "rib" }); }
    vus.add(ib); ribs.set(f, vus);
  }
  for (const p of recues) {
    const arnaque = (p.mots_suspects || []).length > 0;
    if (arnaque) add({ code: "arnaque_annuaire", niveau: "anomalie", piece: p.id, ref: p.numero, src: "arnaques_entrepreneurs", montant: p.total,
      titre: `${p.fournisseur} vous demande ${eur(p.total || 0)} : c'est très probablement une offre déguisée, pas une obligation`, texte: `Mots repérés : « ${p.mots_suspects.join(" », « ")} ». Aucune inscription payante à un annuaire ou « registre » privé n'est obligatoire. Ne payez pas ; signalez-le sur SignalConso.`, lettre: "annuaire" });
    if (!arnaque && !p.siren && micro) add({ code: "siren_absent", niveau: "verifier", piece: p.id, ref: p.numero, src: "mentions_facture",
      titre: `La facture ${p.numero || p.nom} de ${p.fournisseur} n'a pas de numéro SIREN`, texte: "Une facture d'entreprise doit porter le SIREN du vendeur. Demandez une facture complète." });
    if (p.devis_ref) { const dv = pieces.find((x) => x.type === "devis" && x.numero === p.devis_ref);
      if (dv && p.total > dv.total) add({ code: "depasse_devis", niveau: "anomalie", piece: p.id, ref: p.numero, src: "devis_depasse", montant: p.total - dv.total,
        titre: `${p.fournisseur} facture ${eur(p.total - dv.total)} de plus que son devis ${dv.numero}`, texte: `Devis : ${eur(dv.total)} ; facture : ${eur(p.total)}. Un supplément doit avoir été accepté avant les travaux. Sinon, contestez.`, lettre: "devis" });
      if (dv && p.total <= dv.total) add({ code: "devis_respecte", niveau: "ok", piece: p.id, ref: p.numero, titre: `Facture ${p.numero} : le devis ${dv.numero} est respecté`, texte: "", src: "devis_depasse" }); }
    if (p.date && p.echeance && jour(p.echeance) - jour(p.date) > RETARD.delai_max_jours) add({ code: "delai_excessif", niveau: "verifier", piece: p.id, ref: p.numero, src: "delais_paiement", titre: `Facture ${p.numero} : délai de paiement de plus de 60 jours`, texte: "" });
  }
  // 4) banque : mouvements sans pièce
  for (const m of d.mouvements) {
    if (R.parMvt.has(m.id) || (d.confirmations || {})[m.id]) continue;
    if (m.montant < 0) add({ code: "debit_sans_piece", niveau: "verifier", mvt: m.id, ref: m.libelle, src: "obligations_comptables", montant: -m.montant,
      titre: `${eur(-m.montant)} payés le ${dateFr(m.date)} sans justificatif`, texte: `« ${m.libelle} ». Ajoutez la facture ou le ticket. Si vous ne reconnaissez pas ce paiement, contactez votre banque.`, choix: ["achat", "perso"] });
    else add({ code: "credit_sans_piece", niveau: "verifier", mvt: m.id, ref: m.libelle, src: "declarer_payer", montant: m.montant,
      titre: `${eur(m.montant)} reçus le ${dateFr(m.date)} sans facture`, texte: `« ${m.libelle} ». Si c'est une recette de votre activité, elle doit être déclarée à l'Urssaf.`, choix: ["recette", "perso"] });
  }
  // 5) Urssaf : chiffre déclaré et cotisations
  if (micro) for (const u of pieces.filter((p) => p.type === "urssaf")) {
    if (!u.periode) continue; let mois;
    const t = u.periode.match(/^(\d{4})-T(\d)$/); mois = t ? trimestreMois(Number(t[1]), Number(t[2])) : [u.periode];
    const ca = L.recettes.filter((r) => mois.includes(moisDe(r.date))).reduce((s, r) => s + r.ht, 0);
    const lab = t ? `du ${t[2]}e trimestre ${t[1]}` : `de ${moisFr(u.periode)}`;
    if (u.ca !== null && u.ca !== undefined && Math.abs(u.ca - ca) >= 100) add({ code: "urssaf_ca_different", niveau: "anomalie", piece: u.id, ref: u.periode, src: "declarer_payer", montant: ca - u.ca,
      titre: `Urssaf ${lab} : vous avez déclaré ${eur(u.ca)}, vos encaissements font ${eur(ca)}`, texte: ca > u.ca ? "Vous avez déclaré moins que ce que vous avez encaissé. Corrigez la déclaration sur autoentrepreneur.urssaf.fr." : "Vous avez déclaré plus que vos encaissements. Vérifiez : vous payez peut-être trop.", lettre: "urssaf" });
    else if (u.ca !== null && u.ca !== undefined) add({ code: "urssaf_ca_ok", niveau: "ok", piece: u.id, ref: u.periode, src: "declarer_payer", titre: `Urssaf ${lab} : le chiffre déclaré correspond à vos encaissements`, texte: "" });
    if (u.ca && u.cotisations !== null && u.cotisations !== undefined) {
      const att = cotisations(u.ca, profil.activite, profil.vl).total;
      if (Math.abs(att - u.cotisations) > 100) add({ code: "urssaf_cotisation_fausse", niveau: "anomalie", piece: u.id, ref: u.periode, src: act.src, montant: u.cotisations - att,
        titre: `Urssaf ${lab} : ${eur(u.cotisations)} de cotisations au lieu de ${eur(att)}`, texte: `Au taux de ${(act.taux / 100).toLocaleString("fr-FR")} % ${profil.vl ? "(+ versement libératoire) " : ""}sur ${eur(u.ca)}, le montant serait ${eur(att)}. Écart : ${eur(u.cotisations - att)}. Vérifiez l'activité choisie sur votre déclaration ; une erreur de taux est déjà arrivée (février 2026).`, lettre: "urssaf" });
    }
  }
  // déclarations manquantes (période échue, recettes présentes, aucun justificatif Urssaf)
  if (micro && pieces.some((p) => p.type === "urssaf")) {
    const declarees = new Set(pieces.filter((p) => p.type === "urssaf").map((p) => p.periode));
    const moisRecettes = new Set(L.recettes.map((r) => moisDe(r.date)));
    for (const am of moisRecettes) {
      const [a, m] = am.split("-").map(Number);
      const per = profil.periodicite === "trimestre" ? `${a}-T${Math.floor((m - 1) / 3) + 1}` : am;
      const ech = profil.periodicite === "trimestre" ? echeanceUrssaf("trimestre", a, m) : echeanceUrssaf("mois", a, m);
      if (ech < aujourdhui && !declarees.has(per)) { declarees.add(per); add({ code: "declaration_absente", niveau: "verifier", ref: per, src: "obligations_comptables", titre: `Pas de justificatif de déclaration Urssaf pour ${moisFr(per)}`, texte: `Si la déclaration n'a pas été faite, une pénalité de ${eur(PENALITE_DECLARATION_OUBLIEE)} peut s'appliquer. Ajoutez le justificatif, ou déclarez sans attendre.` }); }
    }
  }
  // 6) seuils
  if (micro) {
    const s = B.seuils; const g = act.groupe;
    if (s.tva_majore.date === "atteint") add({ code: "seuil_tva", niveau: "anomalie", src: "tva_franchise", titre: `Vous avez dépassé ${eur(s.tva_majore.seuil)} : la TVA est due depuis le jour du dépassement`, texte: "Vos factures doivent maintenant comporter la TVA. Contactez votre service des impôts des entreprises." });
    else if (s.tva_base.date === "atteint") add({ code: "seuil_tva", niveau: "verifier", src: "tva_franchise", titre: `Vous avez dépassé ${eur(s.tva_base.seuil)} cette année`, texte: `Vous gardez la franchise de TVA cette année tant que vous restez sous ${eur(s.tva_majore.seuil)}${s.tva_majore.date !== "pas_cette_annee" ? ` (à ce rythme, vous l'atteindrez vers le ${dateFr(s.tva_majore.date)})` : ""}. Au-delà, la TVA est due dès le jour du dépassement. Et vous facturerez la TVA à partir du 1er janvier prochain.` });
    else if (s.tva_base.part >= 0.8) add({ code: "seuil_tva", niveau: "verifier", src: "tva_franchise", titre: `Vous êtes à ${Math.floor(s.tva_base.part * 100)} % du seuil de TVA (${eur(s.tva_base.seuil)})`, texte: s.tva_base.date !== "pas_cette_annee" ? `À ce rythme, vous l'atteindrez vers le ${dateFr(s.tva_base.date)}.` : "À ce rythme, vous ne l'atteindrez pas cette année." });
    else add({ code: "seuil_tva_ok", niveau: "ok", src: "tva_franchise", titre: `Seuil de TVA : ${Math.floor(s.tva_base.part * 100)} % utilisé`, texte: "" });
    if (s.micro.date === "atteint") add({ code: "seuil_micro", niveau: "anomalie", src: "seuils_micro", titre: `Vous avez dépassé le plafond de la micro-entreprise (${eur(s.micro.seuil)})`, texte: "Si cela se reproduit l'an prochain, vous sortirez du régime. Parlez-en à votre CCI ou CMA." });
    else if (s.micro.part >= 0.8) add({ code: "seuil_micro", niveau: "verifier", src: "seuils_micro", titre: `Vous êtes à ${Math.floor(s.micro.part * 100)} % du plafond micro-entreprise`, texte: "" });
    else add({ code: "seuil_micro_ok", niveau: "ok", src: "seuils_micro", titre: `Plafond micro-entreprise : ${Math.floor(s.micro.part * 100)} % utilisé (${eur(s.micro.seuil)})`, texte: "" });
    if (B.caHT >= SEUILS.compte_dedie.montant) add({ code: "compte_dedie", niveau: "info", src: "obligations_comptables", titre: "Plus de 10 000 € encaissés cette année", texte: "Si c'était aussi le cas l'an dernier, un compte bancaire dédié à l'activité est obligatoire." });
  }
  // 7) échéances
  for (const i of pieces.filter((p) => p.type === "impot")) {
    if (!i.date_limite) continue; const paye = R.parPiece.has(i.id);
    const dans = jour(i.date_limite) - jour(aujourdhui);
    if (!paye && dans >= 0 && dans <= 15) add({ code: "echeance_proche", niveau: "verifier", piece: i.id, ref: i.impot, src: i.impot === "cfe" ? "cfe_2026" : "regime_fiscal", montant: i.montant,
      titre: `${i.impot === "cfe" ? "CFE" : "Impôt"} : ${eur(i.montant || 0)} à payer avant le ${dateFr(i.date_limite)} (dans ${dans} jour${dans > 1 ? "s" : ""})`, texte: "Payez en ligne sur impots.gouv.fr, espace professionnel." });
    else if (!paye && dans < 0) add({ code: "impot_retard", niveau: "anomalie", piece: i.id, ref: i.impot, src: "cfe_2026", titre: `${i.impot === "cfe" ? "CFE" : "Impôt"} : date limite dépassée (${dateFr(i.date_limite)})`, texte: "Une majoration peut s'appliquer. Payez au plus vite et, en cas de difficulté, contactez votre service des impôts." });
    else if (paye) add({ code: "impot_paye", niveau: "ok", piece: i.id, ref: i.impot, src: "cfe_2026", titre: `${i.impot === "cfe" ? "CFE" : "Impôt"} payé`, texte: "" });
    if (i.impot === "cfe" && profil.debut && i.annee && Number(profil.debut.slice(0, 4)) === i.annee) add({ code: "cfe_creation", niveau: "anomalie", piece: i.id, ref: "cfe", src: "cfe_micro", titre: "Avis de CFE l'année de création : vous en êtes exonéré", texte: "L'année de création, aucune CFE n'est due. Contactez votre service des impôts des entreprises." });
  }
  const echeances = [];
  if (micro) {
    echeances.push({ date: B.declaration.echeance, titre: `Déclarer ${eur(B.declaration.ca)} à l'Urssaf (${moisFr(B.declaration.periode)})`, src: "declarer_payer" });
    const an = Number(aujourdhui.slice(0, 4));
    for (const e of ECHEANCES_FIXES) { const dte = `${an}-${e.mmjj}`; if (dte >= aujourdhui && (e.src !== "cfe_micro" || (profil.debut || "").slice(0, 4) === String(an))) echeances.push({ date: dte, titre: e.titre, detail: e.detail, src: e.src }); }
    add({ code: "facture_electronique", niveau: "info", src: "facture_electronique", titre: "Facture électronique : réception obligatoire depuis le 1er septembre 2026", texte: "Vous devez pouvoir recevoir des factures électroniques (via une plateforme agréée). À partir du 1er septembre 2027, vous devrez aussi en émettre, avec 4 nouvelles mentions (dont le SIREN du client professionnel)." });
  }
  echeances.sort((a, b) => a.date.localeCompare(b.date));
  // verdict de chaque pièce : le pire de ses contrôles, sinon 🟢
  const rang = { anomalie: 3, verifier: 2, ok: 1, info: 0 }; const parPiece = new Map();
  for (const p of pieces) parPiece.set(p.id, "ok");
  for (const v of V) for (const id of [v.piece, ...(v.pieces || [])].filter(Boolean)) if ((rang[v.niveau] || 0) > (rang[parPiece.get(id)] || 0)) parPiece.set(id, v.niveau);
  return { verdicts: V, bilan: B, parPiece, echeances };
}
