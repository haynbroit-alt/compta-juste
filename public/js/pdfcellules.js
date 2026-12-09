// @ts-check
/** Lignes d'une page PDF avec la POSITION de chaque case (pour les relevés à colonnes Débit / Crédit). */
export function lignesCellules(items) {
  const cells = items.filter((it) => it.str && it.str.trim() && it.transform).map((it) => {
    const t = it.transform; const h = Math.abs(it.height || t[3] || 10) || 10;
    return { str: it.str.trim(), x: t[4], y: t[5], fin: t[4] + (it.width || it.str.length * h * 0.5), h };
  });
  cells.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const c of cells) {
    const row = rows.find((r) => Math.abs(r.y - c.y) <= Math.max(2, Math.min(r.h, c.h) * 0.45));
    if (row) row.cells.push(c); else rows.push({ y: c.y, h: c.h, cells: [c] });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => r.cells.sort((a, b) => a.x - b.x).map((c) => ({ str: c.str, x: Math.round(c.x), fin: Math.round(c.fin) })));
}
