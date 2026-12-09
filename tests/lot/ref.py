"""RÉFÉRENCE INDÉPENDANTE (Python, entiers) : recalcule à partir de verite.json (et non de ce que l'appli a lu)
le livre des recettes, le registre des achats, les totaux, le chiffre Urssaf à déclarer, les cotisations et la position des seuils.
Ne partage aucun code avec l'appli. Sortie : ref.json."""
import json, os, datetime as dt
H = os.path.dirname(os.path.abspath(__file__)); VN = os.environ.get("VARIANTE", ""); SUF = ("-variante" + ("" if VN == "1" else VN)) if VN else ""; V = json.load(open(os.path.join(H, f"verite{SUF}.json")))
TAUX = {"vente": 1230, "service_bic": 2120, "bnc": 2560, "cipav": 2320}
def arrondi(n, d):  # arrondi au plus proche, demi vers le haut (entiers positifs)
    return (2 * n + d) // (2 * d)
P = {p["ref"]: p for p in V["pieces"]}
recettes = []
for mv in V["mouvements"]:
    p = P.get(mv["piece"]) if mv["piece"] else None
    if p and p["type"] == "facture_emise" and mv["montant"] > 0:
        recettes.append(dict(date=mv["date"], client=p["client"], ref=p["numero"], montant=mv["montant"], ht=mv["montant"] - p["tva"], mode="virement"))
achats = []
for mv in V["mouvements"]:
    p = P.get(mv["piece"]) if mv["piece"] else None
    if p and p["type"] in ("facture_recue", "ticket") and mv["montant"] < 0:
        achats.append(dict(date=mv["date"], fournisseur=p.get("fournisseur") or p.get("commercant"), ref=p.get("numero") or p["ref"], montant=-mv["montant"]))
par_mois = {}
for r in recettes: par_mois[r["date"][:7]] = par_mois.get(r["date"][:7], 0) + r["ht"]
ca = sum(r["ht"] for r in recettes)
taux = TAUX[V["profil"]["activite"]]
cot_annee = arrondi(ca * taux, 10000)
depenses = sum(a["montant"] for a in achats)
urssaf_paye = -sum(mv["montant"] for mv in V["mouvements"] if mv["piece"] and P[mv["piece"]]["type"] == "urssaf")
a_declarer = par_mois.get("2026-11", 0)
# projection linéaire du seuil TVA « année en cours » (41 250 €) et du seuil de base (37 500 €)
auj = dt.date.fromisoformat(V["aujourdhui"]); jours = (auj - dt.date(2026, 1, 1)).days + 1
def date_seuil(s):
    if ca >= s: return "atteint"
    j = -(-s * jours // ca)  # plus petit nombre de jours où ca * j / jours >= s
    d = dt.date(2026, 1, 1) + dt.timedelta(days=j - 1)
    return d.isoformat() if d.year == 2026 else "pas_cette_annee"
out = dict(nb_recettes=len(recettes), ca_ht=ca, encaisse_ttc=sum(r["montant"] for r in recettes), par_mois=par_mois, a_declarer_novembre=a_declarer,
           cotisations_novembre=arrondi(a_declarer * taux, 10000), cotisations_annee=cot_annee, nb_achats=len(achats), depenses=depenses, urssaf_preleve=urssaf_paye,
           reste_estime=ca - depenses - cot_annee, seuil_tva_base=date_seuil(3750000), seuil_tva_majore=date_seuil(4125000), seuil_micro=date_seuil(8360000),
           mouvements=len(V["mouvements"]), mouvements_avec_piece=sum(1 for m in V["mouvements"] if m["piece"]))
json.dump(out, open(os.path.join(H, f"ref{SUF}.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False, indent=1))
