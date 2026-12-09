// Compta Juste — Worker « lecture d'une pièce comptable en photo » (aperçu). Séparé de Paie Juste (autre nom, autre KV).
// Reçoit UNE image (en mémoire), la fait LIRE par Cloudflare Workers AI (binding env.AI, aucune clé, quota gratuit) et renvoie
// uniquement les champs utiles. Aucun stockage de l'image ni du contenu, aucun journal du contenu. L'IA ne calcule rien.
//
// Protection de Paie Juste : le quota gratuit (10 000 neurones / jour) est partagé par tout le compte. Paie Juste s'autorise au plus
// 9 600 neurones par jour (9 000 + 600 de repli). Compta Juste se limite donc à 10 000 − 9 600 = 400 neurones par jour (BUDGET_JOUR) :
// même si Paie Juste utilise tout son budget, il reste assez pour lui. Au-delà, les photos « attendent demain » (réponse 429).
export const MODELE_PRINCIPAL = "@cf/mistralai/mistral-small-3.1-24b-instruct"; // mesuré 6 déc. 2026 : 100 neurones / photo
export const MODELE_PRECIS = "@cf/qwen/qwen3.8-27b"; // mesuré 6 déc. 2026 : 109 neurones / photo ; estimation conservatrice 167
export const ESTIME = { [MODELE_PRINCIPAL]: 100, [MODELE_PRECIS]: 167 };
export const BUDGET_JOUR = 400;
const LIMITE_IP_JOUR = 10, LIMITE_GLOBALE_JOUR = 8, MAX_OCTETS = 4_000_000;
const ORIGINES = [/^https:\/\/([a-z0-9-]+\.)?compta-juste\.pages\.dev$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

/** Quels modèles appeler selon le budget restant : les deux si possible, sinon le précis seul s'il tient, sinon le principal seul. */
export function choisirModeles(neurones) {
  const p = ESTIME[MODELE_PRINCIPAL], q = ESTIME[MODELE_PRECIS];
  if (neurones + p + q <= BUDGET_JOUR) return [MODELE_PRINCIPAL, MODELE_PRECIS];
  if (neurones + q <= BUDGET_JOUR) return [MODELE_PRECIS];
  if (neurones + p <= BUDGET_JOUR) return [MODELE_PRINCIPAL];
  return [];
}

export const SCHEMA = {
  type: "object", additionalProperties: false,
  properties: {
    type: { type: "string", enum: ["facture", "devis", "ticket", "urssaf", "impot", "autre"], description: "nature de la pièce" },
    lisible: { type: "boolean" },
    numero: { type: ["string", "null"], description: "numéro de facture ou de devis" },
    date: { type: ["string", "null"], description: "date de la pièce, AAAA-MM-JJ" },
    echeance: { type: ["string", "null"], description: "date limite de paiement, AAAA-MM-JJ" },
    emetteur: { type: ["string", "null"], description: "nom de l'entreprise qui a émis la pièce (vendeur, commerçant)" },
    emetteur_siren: { type: ["string", "null"], description: "SIREN (9 chiffres) ou SIRET de l'émetteur" },
    client: { type: ["string", "null"], description: "nom du client (seulement si c'est une entreprise ; sinon null)" },
    total_ht: { type: ["number", "null"] }, tva: { type: ["number", "null"] }, total_ttc: { type: ["number", "null"], description: "total à payer" },
    iban: { type: ["string", "null"], description: "IBAN du vendeur imprimé sur la facture" },
    devis_ref: { type: ["string", "null"], description: "numéro du devis cité sur la facture" },
    mode: { type: ["string", "null"], enum: ["carte", "especes", "virement", "prelevement", "cheque", null] },
    inscription_payante: { type: "boolean", description: "true si la pièce réclame un paiement pour une inscription à un annuaire, registre ou répertoire" },
    periode: { type: ["string", "null"], description: "Urssaf : période déclarée AAAA-MM" }, ca: { type: ["number", "null"], description: "Urssaf : chiffre d'affaires déclaré" },
    cotisations: { type: ["number", "null"], description: "Urssaf : montant des cotisations" }, date_limite: { type: ["string", "null"], description: "avis d'impôt : date limite de paiement AAAA-MM-JJ" },
  },
  required: ["type", "lisible", "numero", "date", "echeance", "emetteur", "emetteur_siren", "client", "total_ht", "tva", "total_ttc", "iban", "devis_ref", "mode", "inscription_payante", "periode", "ca", "cotisations", "date_limite"],
};
export const CONSIGNE = `Tu lis une photo de pièce comptable française (facture, ticket de caisse, devis, justificatif Urssaf, avis d'impôt) pour un outil de vérification.
Recopie les valeurs exactement comme imprimées (virgule française -> point ; dates en AAAA-MM-JJ). N'invente rien : null si absent ou illisible. Ne calcule rien.
Ne recopie aucune donnée personnelle d'un particulier (nom, adresse, téléphone). L'IBAN n'est recopié que s'il est celui du vendeur.
Réponds uniquement avec le JSON demandé.`;
const d8 = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const num = (v) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e8 ? Math.round(v * 100) / 100 : null);
const txt = (v, n = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
export function nettoyer(x) {
  return { type: SCHEMA.properties.type.enum.includes(x?.type) ? x.type : "autre", lisible: x?.lisible !== false, numero: txt(x?.numero, 40), date: d8(x?.date), echeance: d8(x?.echeance),
    emetteur: txt(x?.emetteur), emetteur_siren: typeof x?.emetteur_siren === "string" ? x.emetteur_siren.replace(/\D/g, "").slice(0, 14) || null : null, client: txt(x?.client),
    total_ht: num(x?.total_ht), tva: num(x?.tva), total_ttc: num(x?.total_ttc), iban: typeof x?.iban === "string" && /^[A-Z]{2}\d{2}[A-Z0-9 ]{8,40}$/.test(x.iban.trim()) ? x.iban.trim() : null,
    devis_ref: txt(x?.devis_ref, 40), mode: SCHEMA.properties.mode.enum.includes(x?.mode) ? x.mode : null, inscription_payante: x?.inscription_payante === true,
    periode: typeof x?.periode === "string" && /^\d{4}-\d{2}$/.test(x.periode) ? x.periode : null, ca: num(x?.ca), cotisations: num(x?.cotisations), date_limite: d8(x?.date_limite) };
}
/** Lecture incohérente ? (total absent, HT + TVA ≠ TTC, champs Urssaf manquants) */
export function douteux(p) {
  const d = []; if (!p.lisible || p.type === "autre") return ["image"];
  if (["facture", "ticket", "devis"].includes(p.type) && p.total_ttc === null) d.push("total");
  if (p.total_ht !== null && p.tva !== null && p.total_ttc !== null && Math.abs(p.total_ht + p.tva - p.total_ttc) > 0.02) d.push("total");
  if (p.type === "urssaf") {
    if (p.ca === null) d.push("ca"); if (p.cotisations === null) d.push("cotisations"); if (!p.periode) d.push("periode");
  } else if (!p.date) d.push("date");
  return d;
}
/** Extrait l'objet JSON d'une réponse Workers AI (objet déjà parsé, texte, clôture markdown). Pas de journal du contenu. */
export function extraireJson(r) {
  let x = r?.response ?? r?.result ?? r?.choices?.[0]?.message?.content;
  if (Array.isArray(x)) x = x.map((p) => (typeof p === "string" ? p : (p?.text || p?.content || ""))).join("\n").trim() || x[0];
  if (x && typeof x === "object" && !Array.isArray(x)) return x;
  if (typeof x !== "string") return null;
  const s = x.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
  const debut = s.indexOf("{");
  if (debut < 0) { try { return JSON.parse(s); } catch { return null; } }
  let profondeur = 0, dansChaine = false, echappe = false;
  for (let i = debut; i < s.length; i++) {
    const c = s[i];
    if (dansChaine) { if (echappe) echappe = false; else if (c === "\\") echappe = true; else if (c === "\"") dansChaine = false; continue; }
    if (c === "\"") dansChaine = true;
    else if (c === "{") profondeur++;
    else if (c === "}") { profondeur--; if (profondeur === 0) { try { return JSON.parse(s.slice(debut, i + 1)); } catch { return null; } } }
  }
  return null;
}
const json = (o, s, cors) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors } });
async function hacher(t, sel) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(sel), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(t)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join(""); }
const info = (n, p) => ({ neurones_jour: Math.round(n), budget_neurones: BUDGET_JOUR, photos_restantes: Math.max(0, Math.min(LIMITE_GLOBALE_JOUR - p, Math.floor((BUDGET_JOUR - n) / ESTIME[MODELE_PRINCIPAL]))), remise_a_zero: "00:00 UTC" });

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || ""; const okO = ORIGINES.some((r) => r.test(origin));
    const cors = okO ? { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } : {};
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: okO ? 204 : 403, headers: cors });
    const jour = new Date().toISOString().slice(0, 10);
    if (url.pathname === "/sante") { const n = Number((await env.QUOTAS.get(`neurones:${jour}`)) || 0), p = Number((await env.QUOTAS.get(`jour:${jour}`)) || 0); return json({ ok: true, ia_cloudflare: !!env.AI, quota: info(n, p) }, 200, cors); }
    if (url.pathname !== "/lire" || req.method !== "POST") return json({ erreur: "introuvable" }, 404, cors);
    if (!okO) return json({ erreur: "origine" }, 403, cors);
    if (!env.AI) return json({ erreur: "service_non_configure" }, 503, cors);
    const ip = req.headers.get("CF-Connecting-IP") || "0";
    if (env.RL) { const { success } = await env.RL.limit({ key: ip }); if (!success) return json({ erreur: "trop_vite" }, 429, cors); }
    const h = await hacher(ip, env.SEL || "sel"); const kIp = `ip:${jour}:${h}`, kJour = `jour:${jour}`, kN = `neurones:${jour}`;
    const [nIp, nJour, nN] = await Promise.all([kIp, kJour, kN].map(async (k) => Number((await env.QUOTAS.get(k)) || 0)));
    const liste = choisirModeles(nN);
    if (nJour >= LIMITE_GLOBALE_JOUR || !liste.length) return json({ erreur: "quota_jour", quota: info(nN, nJour) }, 429, cors);
    if (nIp >= LIMITE_IP_JOUR) return json({ erreur: "quota_ip" }, 429, cors);
    if (Number(req.headers.get("Content-Length") || 0) > MAX_OCTETS + 2000) return json({ erreur: "image_trop_lourde" }, 413, cors);
    let corps; try { corps = await req.json(); } catch { return json({ erreur: "format" }, 400, cors); }
    const type = corps?.type, img = corps?.image;
    if (!["image/jpeg", "image/png", "image/webp"].includes(type) || typeof img !== "string" || img.length > MAX_OCTETS || !/^[A-Za-z0-9+/=]+$/.test(img.slice(0, 200))) return json({ erreur: "format" }, 400, cors);
    await Promise.all([env.QUOTAS.put(kIp, String(nIp + 1), { expirationTtl: 172800 }), env.QUOTAS.put(kJour, String(nJour + 1), { expirationTtl: 172800 })]);
    let neurones = nN, quotaIA = false; const appels = []; let best = null, doutes = ["lecture"];
    for (const modele of liste) {
      if (best && !doutes.length) break;
      if (neurones + ESTIME[modele] > BUDGET_JOUR) break;
      try {
        const r = await env.AI.run(modele, {
          messages: [{ role: "system", content: CONSIGNE }, { role: "user", content: [{ type: "image_url", image_url: { url: `data:${type};base64,${img}` } }, { type: "text", text: "Lis cette pièce et réponds uniquement avec le JSON demandé." }] }],
          max_tokens: 1800, temperature: 0, response_format: { type: "json_schema", json_schema: { name: "piece", schema: SCHEMA } },
          ...(modele === MODELE_PRECIS ? { chat_template_kwargs: { enable_thinking: false } } : {}),
        });
        const x = extraireJson(r);
        const n = Number(r?.usage?.neurons) || ESTIME[modele]; neurones += n; appels.push({ modele, neurones: Math.round(n) });
        if (x && typeof x === "object" && !Array.isArray(x)) { const p = nettoyer(x); const d = douteux(p); if (!best || d.length < doutes.length) { best = p; doutes = d; } }
      } catch (e) { if (/allocation|neurons|4006|quota|limit/i.test(String(e && e.message))) { quotaIA = true; break; } }
    }
    corps = null;
    await env.QUOTAS.put(kN, String(Math.round(neurones)), { expirationTtl: 172800 });
    if (!best) return quotaIA ? json({ erreur: "quota_ia" }, 429, cors) : json({ erreur: "lecture_impossible" }, 502, cors);
    return json({ ok: true, piece: best, doutes, modele: appels[appels.length - 1]?.modele, appels, quota: info(neurones, nJour + 1) }, 200, cors);
  },
};
