// @ts-check
/** Photos en attente du quota de demain : gardées UNIQUEMENT sur cet appareil (IndexedDB), effacées dès qu'elles sont lues. */
const BASE = "compta-juste-attente", MAG = "photos";
const ouvrir = () => new Promise((ok, ko) => { const r = indexedDB.open(BASE, 1); r.onupgradeneeded = () => r.result.createObjectStore(MAG); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const tx = async (mode, fn) => { const db = await ouvrir(); return new Promise((ok, ko) => { const t = db.transaction(MAG, mode); const s = t.objectStore(MAG); const r = fn(s); t.oncomplete = () => ok(r && "result" in r ? r.result : undefined); t.onerror = () => ko(t.error); }); };
export const garder = (cle, nom, blob) => tx("readwrite", (s) => s.put({ nom, blob }, cle));
export const oublier = (cle) => tx("readwrite", (s) => s.delete(cle));
export const toutOublier = () => tx("readwrite", (s) => s.clear());
export async function toutes() { const db = await ouvrir(); return new Promise((ok, ko) => { const out = []; const t = db.transaction(MAG, "readonly"); const c = t.objectStore(MAG).openCursor(); c.onsuccess = () => { const x = c.result; if (x) { out.push({ cle: x.key, ...x.value }); x.continue(); } }; t.oncomplete = () => ok(out); t.onerror = () => ko(t.error); }); }
