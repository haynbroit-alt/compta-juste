// @ts-check
/**
 * Données de Compta Juste, UNIQUEMENT sur cet appareil (localStorage). Rien n'est envoyé à un serveur.
 * Les saisies du jour le jour vont dans un journal en ajout seul : chaque ligne porte l'empreinte SHA-256 de la précédente (repris de Paie Juste).
 * Une correction ne modifie rien : elle ajoute une ligne « annulation ». Le scellement montre seulement que les données de CET appareil
 * n'ont pas été modifiées après coup ; ce n'est pas une preuve légale (quelqu'un qui contrôle l'appareil peut refaire toute la chaîne).
 */
import { sealRecord, verifyChain } from "./chain.js";
const CLE = "compta-juste-v1";
const vide = () => ({ version: 1, profil: null, pieces: [], mouvements: [], journal: [], confirmations: {}, attente: [], vus: [] });
export function charger() { try { return { ...vide(), ...JSON.parse(localStorage.getItem(CLE) || "{}") }; } catch { return vide(); } }
export function enregistrer(d) { localStorage.setItem(CLE, JSON.stringify(d)); }
export function toutEffacer() { localStorage.removeItem(CLE); }
export async function sceller(d, rec) {
  const prev = d.journal.length ? d.journal[d.journal.length - 1].hash : undefined;
  const r = await sealRecord({ seq: d.journal.length + 1, le: new Date().toISOString(), ...rec }, prev);
  d.journal.push(r); enregistrer(d); return r;
}
export const verifier = (d) => (d.journal.length ? verifyChain(d.journal) : Promise.resolve({ ok: true, errors: [], head: null }));
/** Saisies en vigueur (les annulées sont retirées). */
export function saisies(d) {
  const annulees = new Set(d.journal.filter((r) => r.type === "annulation").map((r) => r.annule));
  return d.journal.filter((r) => r.type === "saisie" && !annulees.has(r.seq)).map((r) => ({ id: "s" + r.seq, seq: r.seq, sens: r.sens, date: r.date, montant: r.montant, libelle: r.libelle, mode: r.mode }));
}
export const exporter = (d) => JSON.stringify({ app: "Compta Juste", version: 1, exporte_le: new Date().toISOString(), ...d }, null, 1);
export async function importer(txt) {
  const o = JSON.parse(txt);
  if (o.app !== "Compta Juste" || !Array.isArray(o.journal) || !Array.isArray(o.pieces)) throw new Error("format");
  const v = o.journal.length ? await verifyChain(o.journal) : { ok: true, errors: [] };
  const d = { ...vide(), profil: o.profil || null, pieces: o.pieces, mouvements: o.mouvements || [], journal: o.journal, confirmations: o.confirmations || {}, attente: o.attente || [], vus: o.vus || [] };
  return { d, verification: v };
}
