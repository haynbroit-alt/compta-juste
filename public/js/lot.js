// @ts-check
/**
 * Compta Juste — lecture d'un LOT de pièces (1 à des centaines) : PDF (une ou plusieurs pages), CSV de banque, photos, ZIP.
 * PDF avec texte et CSV : lus DANS le navigateur (pdf.js + règles locales). Rien n'est envoyé, aucun quota.
 * Photos et pages scannées : envoyées une par une au service de lecture (Workers AI) sous un budget ;
 * quand le quota du jour est atteint, elles « attendent demain » au lieu d'échouer (repris de Paie Juste v3).
 * L'IA ne fait que LIRE : tous les calculs sont faits ensuite par moteur.js (code testé).
 */
import { lignesDepuisItems } from "./pdfpage.js";
import { lignesCellules } from "./pdfcellules.js";
import { lireZip } from "./zip.js";
import { lirePiece, lireReleve, lireCsv, typeDe } from "./lecture-texte.js";

export const API = "https://compta-juste-lecture.lasto.workers.dev/lire";
const PDFJS = "/vendor/pdfjs/pdf.min.mjs";
export async function empreinte(x) {
  const b = typeof x === "string" ? new TextEncoder().encode(x) : x;
  const d = await crypto.subtle.digest("SHA-256", b);
  return [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const estPdf = (n, t) => t === "application/pdf" || /\.pdf$/i.test(n);
const estCsv = (n, t) => /csv/.test(t || "") || /\.csv$/i.test(n);
const estImage = (n, t) => /^image\//.test(t || "") || /\.(jpe?g|png|webp|heic)$/i.test(n);
const estZip = (n, t) => /zip/.test(t || "") || /\.zip$/i.test(n);

export async function jpegReduit(blob, max = 1600) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
  return /** @type {Blob} */ (await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.82)));
}
const b64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

/** Découpe les fichiers en pages : {nom, fichier, page, empreinte, texte?, cellules?, csv?, image?} */
export async function decouper(fichiers, prog = () => {}) {
  const pages = []; const file = [];
  for (const f of fichiers) file.push({ name: f.name, type: f.type, data: new Uint8Array(await f.arrayBuffer()) });
  let pdfjs = null;
  for (let i = 0; i < file.length; i++) {
    const f = file[i]; prog({ etape: "ouvrir", fait: i, total: file.length });
    if (estZip(f.name, f.type)) {
      for (const e of await lireZip(f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength))) file.push({ name: e.nom.split("/").pop(), type: "", data: e.donnees });
    } else if (estCsv(f.name, f.type)) {
      const texte = new TextDecoder().decode(f.data);
      pages.push({ nom: f.name, fichier: f.name, page: 1, csv: texte, empreinte: await empreinte(texte) });
    } else if (estPdf(f.name, f.type)) {
      pdfjs = pdfjs || (await import(PDFJS)); pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ data: f.data.slice(), isEvalSupported: false }).promise;
      for (let n = 1; n <= doc.numPages; n++) {
        const pg = await doc.getPage(n); const items = (await pg.getTextContent()).items;
        const texte = lignesDepuisItems(items).join("\n"); const aTexte = texte.replace(/\s/g, "").length >= 40;
        const rendre = async () => { const vp = pg.getViewport({ scale: 2 }); const cv = document.createElement("canvas"); cv.width = vp.width; cv.height = vp.height;
          await pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise; return /** @type {Blob} */ (await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.85))); };
        pages.push({ nom: doc.numPages > 1 ? `${f.name} · page ${n}` : f.name, fichier: f.name, page: n, texte: aTexte ? texte : null, cellules: aTexte ? lignesCellules(items) : null, image: rendre,
          empreinte: await empreinte(aTexte ? texte : f.name + "#" + n + "#" + f.data.length) });
      }
    } else if (estImage(f.name, f.type)) {
      const data = f.data; pages.push({ nom: f.name, fichier: f.name, page: 1, image: async () => new Blob([data]), empreinte: await empreinte(data) });
    }
  }
  return pages;
}

/** Transforme la réponse du service photo en pièce (mêmes champs que la lecture locale). */
export function pieceDepuisIA(x, profil) {
  if (!x || !x.type || x.type === "autre" || x.lisible === false) return { type: "inconnu", lu: "ia" };
  const c = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) : null);
  const p = { type: x.type, lu: "ia", numero: x.numero || null, date: x.date || null, echeance: x.echeance || null, total: c(x.total_ttc), total_ht: c(x.total_ht), tva: c(x.tva) || 0 };
  const s = String(profil?.siren || "").replace(/\D/g, ""), es = String(x.emetteur_siren || "").replace(/\D/g, "").slice(0, 9);
  if (p.type === "facture") p.type = s && es === s ? "facture_emise" : "facture_recue";
  if (p.type === "facture_recue") Object.assign(p, { fournisseur: x.emetteur || null, siren: es || null, iban: x.iban || null, devis_ref: x.devis_ref || null, mode: x.mode || null, mots_suspects: x.inscription_payante ? ["inscription payante"] : [] });
  if (p.type === "facture_emise") Object.assign(p, { client: x.client || null, client_pro: !!x.client, mentions: null });
  if (p.type === "ticket") Object.assign(p, { commercant: x.emetteur || null, mode: x.mode || null });
  if (p.type === "devis") Object.assign(p, { emetteur: x.emetteur || null, sens: s && es === s ? "emis" : "recu" });
  if (p.type === "urssaf") Object.assign(p, { periode: x.periode || null, ca: c(x.ca), cotisations: c(x.cotisations), prelevement: x.date || null });
  if (p.type === "impot") Object.assign(p, { impot: "autre", montant: c(x.total_ttc), date_limite: x.date_limite || null, annee: x.date ? Number(x.date.slice(0, 4)) : null });
  return p;
}

/**
 * Lit toutes les pages. Retourne {pieces, mouvements, attente, ignorees, erreurs, neurones, quota}.
 * @param {any[]} pages @param {{profil?:any, deja?:Set<string>, prog?:Function, envoyer?:Function, pause?:Function}} o
 */
export async function lireLot(pages, o = {}) {
  const prog = o.prog || (() => {}), deja = o.deja || new Set(), profil = o.profil || {};
  const envoyer = o.envoyer || (async (corps) => { const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); let data = null; try { data = await r.json(); } catch {} return { status: r.status, data }; });
  const pause = o.pause || ((ms) => new Promise((ok) => setTimeout(ok, ms)));
  const pieces = [], mouvements = [], attente = [], ignorees = [], erreurs = []; const aLireIA = [];
  let neurones = 0, quota = null, quotaAtteint = false;
  const ids = new Set(); const idUnique = (e) => { let id = e, k = 1; while (ids.has(id) || deja.has(id)) id = e + "-" + ++k; ids.add(id); return id; }; // même contenu dans 2 fichiers : 2 pièces (le doublon sera signalé)
  const ajoutMvts = async (liste, p) => { const vus = new Map(); for (const m of liste) { const k = `${m.date}|${m.libelle}|${m.montant}`; const n = (vus.get(k) || 0) + 1; vus.set(k, n); mouvements.push({ ...m, id: await empreinte(k + "#" + n), source: p.nom }); } };
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (deja.has(p.empreinte)) { ignorees.push({ nom: p.nom, raison: "deja_lue" }); continue; }
    if (p.csv) { const m = lireCsv(p.csv); if (!m.length) { ignorees.push({ nom: p.nom, raison: "csv_inconnu" }); continue; } await ajoutMvts(m, p); pieces.push({ id: p.empreinte, nom: p.nom, type: "releve", lu: "appareil", nb: m.length }); continue; }
    if (!p.texte) { aLireIA.push(p); continue; }
    const t = typeDe(p.texte, profil);
    if (t === "releve") { const m = lireReleve(p.cellules || []); await ajoutMvts(m, p); pieces.push({ id: p.empreinte, nom: p.nom, type: "releve", lu: "appareil", nb: m.length }); continue; }
    const pc = lirePiece(p.texte, profil, p.cellules || []);
    if (pc.type === "inconnu") { ignorees.push({ nom: p.nom, raison: "pas_reconnu" }); continue; }
    pieces.push({ id: idUnique(p.empreinte), nom: p.nom, ...pc });
    if (i % 10 === 0) prog({ etape: "texte", fait: i + 1, total: pages.length });
  }
  prog({ etape: "texte", fait: pages.length, total: pages.length, attente: aLireIA.length });
  for (let k = 0; k < aLireIA.length; k++) {
    const p = aLireIA[k];
    if (quotaAtteint) { attente.push({ nom: p.nom, empreinte: p.empreinte }); continue; }
    prog({ etape: "ia", fait: k, total: aLireIA.length, nom: p.nom });
    let blob; try { blob = await jpegReduit(await p.image()); } catch { erreurs.push({ nom: p.nom, raison: "image_illisible" }); continue; }
    const corps = { type: "image/jpeg", image: await b64(blob) }; let rep = null;
    for (let essai = 0; essai < 4; essai++) {
      try { rep = await envoyer(corps); } catch { rep = { status: 0, data: null }; }
      if (rep.status === 429 && rep.data?.erreur === "trop_vite") { prog({ etape: "pause", fait: k, total: aLireIA.length }); await pause(20000); continue; }
      break;
    }
    if (rep.status === 429 || rep.status === 503) { quotaAtteint = true; attente.push({ nom: p.nom, empreinte: p.empreinte }); continue; }
    if (rep.status !== 200 || !rep.data?.ok) { erreurs.push({ nom: p.nom, raison: rep.data?.erreur || "reseau" }); continue; }
    neurones += (rep.data.appels || []).reduce((s, a) => s + (a.neurones || 0), 0); quota = rep.data.quota || quota;
    const pc = pieceDepuisIA(rep.data.piece, profil);
    if (pc.type === "inconnu") { ignorees.push({ nom: p.nom, raison: "pas_reconnu" }); continue; }
    pieces.push({ id: idUnique(p.empreinte), nom: p.nom, ...pc, modele: rep.data.modele });
    if (quota && quota.photos_restantes <= 0) quotaAtteint = true;
  }
  prog({ etape: "fini", fait: pages.length, total: pages.length, attente: attente.length });
  return { pieces, mouvements, attente, ignorees, erreurs, neurones, quota };
}

/**
 * Profil sans SIREN : le SIREN qui revient en tête de la plupart des factures est sans doute celui de l'utilisatrice
 * (ce sont SES factures envoyées). Rendu seulement s'il est net : au moins 3 factures et 40 % d'entre elles.
 * @param {{texte?:string|null}[]} pages
 */
export function devinerSiren(pages) {
  const factures = pages.filter((p) => p.texte && /\bfacture\b/i.test(p.texte.split("\n").slice(0, 10).join(" ")));
  const cpt = new Map();
  for (const p of factures) {
    const tete = /** @type {string} */ (p.texte).split("\n").slice(0, 8).filter((l) => !/client|destinataire|factur[ée]e?\s+à|adress[ée]e?\s+à/i.test(l)).join("\n");
    const vus = new Set([...tete.matchAll(/SIRE[NT]\s*:?\s*((?:\d[ \u00a0]?){9})/gi)].map((m) => m[1].replace(/\D/g, "")));
    for (const s of vus) cpt.set(s, (cpt.get(s) || 0) + 1);
  }
  const [best, n] = [...cpt.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  return best && n >= 3 && n >= 0.4 * factures.length ? best : null;
}

