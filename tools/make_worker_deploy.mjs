// Génère deploy/deploy-worker.js : code pour le connecteur Cloudflare (crée le KV COMPTA_JUSTE_QUOTAS si besoin, envoie le Worker compta-juste-lecture, active workers.dev).
// Aucune clé : la lecture passe par le binding Workers AI (env.AI). Worker et KV séparés de Paie Juste.
import fs from "fs";
import crypto from "crypto";
const SEL = crypto.randomBytes(24).toString("hex"); // sel du hachage des IP : régénéré à chaque envoi, jamais affiché
const src = fs.readFileSync(new URL("../worker/lecture.js", import.meta.url), "utf8");
const code = `async () => {
  const a = "VOTRE_ACCOUNT_ID_CLOUDFLARE", nom = "compta-juste-lecture";
  const kvs = await cloudflare.request({ method: "GET", path: "/accounts/" + a + "/storage/kv/namespaces?per_page=100" });
  let kv = (kvs.result || []).find((k) => k.title === "COMPTA_JUSTE_QUOTAS");
  if (!kv) kv = (await cloudflare.request({ method: "POST", path: "/accounts/" + a + "/storage/kv/namespaces", body: { title: "COMPTA_JUSTE_QUOTAS" } })).result;
  const metadata = { main_module: "lecture.js", compatibility_date: "2026-11-01", keep_bindings: [],
    observability: { enabled: false }, logpush: false,
    bindings: [{ type: "ai", name: "AI" }, { type: "kv_namespace", name: "QUOTAS", namespace_id: kv.id }, { type: "secret_text", name: "SEL", text: "${SEL}" }, { type: "ratelimit", name: "RL", namespace_id: "26120601", simple: { limit: 10, period: 60 } }] };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("lecture.js", new Blob([${JSON.stringify(src)}], { type: "application/javascript+module" }), "lecture.js");
  let up;
  try { up = await cloudflare.request({ method: "PUT", path: "/accounts/" + a + "/workers/scripts/" + nom, body: form }); }
  catch (e) { return { etape: "upload", erreur: String(e && e.message || e).slice(0, 800) }; }
  let sub; try { sub = await cloudflare.request({ method: "POST", path: "/accounts/" + a + "/workers/scripts/" + nom + "/subdomain", body: { enabled: true, previews_enabled: false } }); } catch (e) { sub = String(e.message || e).slice(0, 300); }
  return { kv: kv.id, script: up.result && { id: up.result.id, modifie: up.result.modified_on }, sousdomaine: sub && (sub.result || sub) };
}`;
fs.writeFileSync(new URL("../deploy/deploy-worker.js", import.meta.url), code);
console.log("deploy-worker.js", code.length, "octets");
