// @ts-check
/** Compta Juste — sorties : livre des recettes, registre des achats (CSV), lettres prêtes. Tout est produit sur l'appareil. */
import { eur, dateFr, moisFr } from "./controles.js";
import { RETARD } from "./pays/fr.js";
const c2 = (c) => (c / 100).toFixed(2).replace(".", ",");
const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
/** Livre des recettes : ordre chronologique, mode de règlement, référence de la pièce, total tous les 3 mois (source : registres). */
export function csvRecettes(recettes) {
  const l = ["Date d'encaissement;Client;Référence de la pièce;Mode de règlement;Montant encaissé (€);dont hors taxes (€)"];
  let tri = null, st = 0, stHT = 0;
  const fermer = () => { if (tri) l.push(`;;Total ${tri};;${c2(st)};${c2(stHT)}`); };
  for (const r of recettes) {
    const t = `${Math.floor((Number(r.date.slice(5, 7)) - 1) / 3) + 1}e trimestre ${r.date.slice(0, 4)}`;
    if (t !== tri) { fermer(); tri = t; st = 0; stHT = 0; }
    st += r.montant; stHT += r.ht;
    l.push([r.date, q(r.contrepartie), q(r.ref), r.mode, c2(r.montant), c2(r.ht)].join(";"));
  }
  fermer(); return "\uFEFF" + l.join("\r\n") + "\r\n";
}
export function csvAchats(achats) {
  const l = ["Date de paiement;Fournisseur;Référence du justificatif;Mode de paiement;Montant (€)"];
  for (const a of achats) l.push([a.date, q(a.contrepartie), q(a.ref), a.mode, c2(a.montant)].join(";"));
  return "\uFEFF" + l.join("\r\n") + "\r\n";
}
const nomP = (p) => (p?.nom ? p.nom : "[Votre nom]");
/** Lettres prêtes à copier. v = verdict ; p = pièce ; profil. */
export function lettre(type, v, p, profil, aujourdhui) {
  const moi = `${nomP(profil)} — Entrepreneur individuel${profil?.siren ? " — SIREN " + profil.siren : ""}\n[Votre adresse]\n\nLe ${dateFr(aujourdhui)}\n\n`;
  if (type === "relance") {
    const pe = v.penalites || { interets: 0, indemnite: 0, total: 0, jours: 0 };
    return moi + `À l'attention de ${p?.client || "[client]"}\n\nObjet : relance — facture ${p?.numero} du ${dateFr(p?.date)}\n\nMadame, Monsieur,\n\nSauf erreur de ma part, la facture ${p?.numero} d'un montant de ${eur(p?.total || 0)}, payable au plus tard le ${dateFr(p?.echeance)}, reste impayée à ce jour (${pe.jours} jours de retard).\n\nJe vous remercie de bien vouloir procéder à son règlement dans les meilleurs délais.` +
      (pe.total ? `\n\nConformément à l'article L441-10 du Code de commerce et aux conditions de ma facture, des pénalités de retard sont exigibles sans rappel (${eur(pe.interets)} à ce jour, au taux annuel de ${(RETARD.taux_penalites / 100).toLocaleString("fr-FR")} %, taux applicable par défaut si la facture n'en prévoit pas d'autre), ainsi que l'indemnité forfaitaire pour frais de recouvrement de ${eur(RETARD.indemnite)}.` : "") +
      `\n\nSi votre paiement a été effectué entre-temps, merci de ne pas tenir compte de ce courrier.\n\nCordialement,\n${nomP(profil)}`;
  }
  if (type === "devis") return moi + `À l'attention de ${p?.fournisseur}\n\nObjet : facture ${p?.numero} supérieure au devis ${p?.devis_ref}\n\nMadame, Monsieur,\n\nVotre facture ${p?.numero} s'élève à ${eur(p?.total || 0)}, alors que le devis ${p?.devis_ref} que j'ai accepté prévoyait ${eur((p?.total || 0) - (v.montant || 0))}, soit ${eur(v.montant || 0)} de plus.\n\nJe n'ai pas donné mon accord à ce supplément avant les travaux. Je vous demande donc de m'adresser une facture conforme au devis, ou de me transmettre l'accord écrit que j'aurais signé.\n\nDans l'attente, je règle la somme prévue au devis.\n\nCordialement,\n${nomP(profil)}`;
  if (type === "rib") return `À FAIRE AVANT DE PAYER ${p?.fournisseur} (fiche réflexe Cybermalveillance.gouv.fr) :\n\n1. Ne payez pas tout de suite. Ne répondez pas au courriel qui annonce le nouveau RIB.\n2. Appelez ${p?.fournisseur} au numéro que vous utilisez d'habitude (pas celui écrit sur la facture ou le courriel).\n3. Demandez-lui de confirmer le changement de RIB.\n4. Si c'est une fraude, ou si vous avez déjà payé : appelez votre banque tout de suite, gardez les preuves et déposez plainte.\n\nMessage à envoyer à votre contact habituel :\n\nBonjour,\nJ'ai reçu la facture ${p?.numero} avec un nouveau RIB (${String(p?.iban || "").slice(0, 4)}…). Pouvez-vous me confirmer par téléphone ce changement avant que je paie ?\nMerci,\n${nomP(profil)}`;
  if (type === "annuaire") return moi + `À l'attention de ${p?.fournisseur}\n\nObjet : votre courrier ${p?.numero || ""}\n\nMadame, Monsieur,\n\nJe n'ai rien commandé auprès de vous et je ne donne pas suite à votre proposition d'inscription. Je ne vous dois aucune somme.\n\nCordialement,\n${nomP(profil)}\n\n— — —\nConseil : vous n'êtes pas obligé de répondre. Ne payez pas et signalez ce courrier sur signal.conso.gouv.fr.`;
  if (type === "urssaf") return `CORRIGER UNE DÉCLARATION URSSAF\n\n1. Connectez-vous sur autoentrepreneur.urssaf.fr (votre espace).\n2. Ouvrez « Mes échéances en cours », puis « Déclarer et payer », puis « Modifier la déclaration », si l'échéance n'est pas passée.\n3. Sinon, écrivez par la messagerie de votre espace :\n\nObjet : erreur sur ma déclaration ${moisFr(v.ref)}\n\nBonjour,\nPour ${moisFr(v.ref)}, ${v.code === "urssaf_ca_different" ? `le chiffre d'affaires déclaré ne correspond pas à mes encaissements (écart : ${eur(Math.abs(v.montant || 0))})` : `le montant des cotisations calculé (${v.titre.replace(/^.*: /, "")}) ne correspond pas au taux de mon activité`}. Je vous remercie de bien vouloir corriger.\n\nCordialement,\n${nomP(profil)}${profil?.siren ? " — SIREN " + profil.siren : ""}`;
  return "";
}
