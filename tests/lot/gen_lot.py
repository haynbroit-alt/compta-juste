"""Lot SYNTHÉTIQUE (aucune donnée réelle) d'environ 100 pièces comptables d'une micro-entrepreneuse fictive, avec anomalies plantées.
Sortie : fichiers/ (PDF, CSV, ZIP) + verite.json (tous les champs attendus + anomalies plantées).
Montants en centimes (entiers). Graine fixe : le lot est reproductible."""
import json, random, datetime as dt, os, io, zipfile, csv
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
FONTS = {"DV": "Helvetica", "DVB": "Helvetica-Bold", "DVS": "Times-Roman"}  # polices standard (non embarquées) : fichiers légers
VAR = bool(os.environ.get("VARIANTE"))  # lot « témoin » : autre graine, autre identité, mises en page et formulations différentes (variante_rendu.py), jamais utilisé pour régler le lecteur
VNUM = os.environ.get("VARIANTE", "")
SUF = ("-variante" + ("" if VNUM == "1" else VNUM)) if VAR else ""
R = random.Random({"": 20261206, "1": 20261207, "2": 20261208}.get(VNUM, 20261209))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "fichiers" + SUF); os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
D = dt.date
MOIS = ["", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
def eur(c, sep=",", mille=" "): s = f"{abs(c)//100:,}".replace(",", mille) + sep + f"{abs(c)%100:02d}"; return ("-" if c < 0 else "") + s
def d_fr(d): return d.strftime("%d/%m/%Y")
def d_long(d): return f"{d.day} {MOIS[d.month]} {d.year}"
PROFIL = dict(nom={"": "Camille FICTIF", "1": "Sami TEMOIN", "2": "Inès ESSAI"}.get(VNUM, "Noé CONTROLE"), siren={"": "912345678", "1": "823456786", "2": "734567898"}.get(VNUM, "645678909"), activite="service_bic", periodicite="mois", franchise=True, debut="2024-03-01", type="micro", vl=False)
MOI = {"": ["Camille FICTIF — EI", "12 rue Imaginaire, 69000 Lyon", "SIREN : 912 345 678"], "1": ["Sami TEMOIN EI", "4 allée Inventée, 33000 Bordeaux", "SIREN 823 456 786"], "2": ["Inès ESSAI (EI)", "9 impasse du Test, 59000 Lille", "Siren 734 567 898"]}.get(VNUM, ["Noé CONTROLE, entrepreneur individuel", "21 quai Factice, 44000 Nantes", "SIREN : 645678909"])
V = dict(profil=PROFIL, aujourdhui="2026-12-05", pieces=[], mouvements=[], anomalies=[])
def anomalie(code, ref, **k): V["anomalies"].append(dict(code=code, ref=ref, **k))

# ---------- clients et factures émises ----------
CLIENTS = [("BOULANGERIE FICTIVE SAS", "pro", "301234567"), ("CABINET FICTIF CONSEIL", "pro", "402345678"), ("Mme Lucie EXEMPLE", "part", None),
           ("RESTAURANT FICTIF SARL", "pro", "503456789"), ("M. Paul EXEMPLE", "part", None), ("AGENCE FICTIVE COM", "pro", "604567890")]
PRESTA = [("Dépannage informatique", 6500), ("Installation réseau", 18000), ("Maintenance mensuelle", 9000), ("Formation logiciel (heure)", 5500), ("Création site vitrine", 95000), ("Réparation ordinateur", 12000)]
emises = []
num = 0; d = D(2026, 1, 8)
while len(emises) < 40:
    num += 1
    if num == 17: continue  # numéro manquant planté (la facture 017 n'existe pas)
    cl = CLIENTS[R.randrange(len(CLIENTS))]
    lignes = []
    for _ in range(R.choice([1, 1, 2, 3])):
        p = PRESTA[R.randrange(len(PRESTA))]; q = R.choice([1, 1, 2, 3, 4]); lignes.append((p[0], q, p[1]))
    total = sum(q * pu for _, q, pu in lignes)
    delai = 30
    e = dict(type="facture_emise", ref=f"FAC-2026-{num:03d}", numero=f"FAC-2026-{num:03d}", date=d.isoformat(), client=cl[0], client_pro=cl[1] == "pro", client_siren=cl[2],
             lignes=lignes, total=total, tva=0, mentions=dict(numero=True, date=True, siren=True, ei=True, client=True, designation=True, total=True, tva293b=True, echeance=True, penalites=cl[1] == "pro", indemnite40=cl[1] == "pro"),
             tpl=len(emises) % 3)
    if len(emises) == 10: e["mentions"]["tva293b"] = False; anomalie("mention_manquante", e["ref"], mention="tva293b")
    if len(emises) == 22 and e["client_pro"]: e["mentions"]["penalites"] = False; e["mentions"]["indemnite40"] = False; anomalie("mention_manquante", e["ref"], mention="penalites")
    if len(emises) == 22 and not e["client_pro"]:  # forcer un client pro pour cette anomalie
        cl = CLIENTS[0]; e.update(client=cl[0], client_pro=True, client_siren=cl[2]); e["mentions"].update(penalites=False, indemnite40=False); anomalie("mention_manquante", e["ref"], mention="penalites")
    if len(emises) == 30: e["tva"] = total * 20 // 100; e["mentions"]["tva293b"] = False; anomalie("tva_en_franchise", e["ref"])
    if len(emises) == 34: cl = CLIENTS[1]; e.update(client=cl[0], client_pro=True, client_siren=cl[2]); e["mentions"].update(penalites=True, indemnite40=True); delai = 90; anomalie("delai_excessif", e["ref"])
    e["echeance"] = (d + dt.timedelta(days=delai)).isoformat()
    emises.append(e)
    d += dt.timedelta(days=R.choice([5, 6, 7, 8, 9, 10]))
    if num == 24:  # numéro en double planté : une autre facture porte aussi FAC-2026-025
        pass
# double numéro : la facture n°25 existe deux fois (deux clients différents)
i25 = next(i for i, e in enumerate(emises) if e["numero"] == "FAC-2026-025")
dup = json.loads(json.dumps(emises[i25])); dup["ref"] = "FAC-2026-025-bis"; dup["client"] = CLIENTS[2][0]; dup["client_pro"] = False; dup["client_siren"] = None
dup["mentions"].update(penalites=False, indemnite40=False); dup["lignes"] = [("Dépannage informatique", 1, 6500)]; dup["total"] = 6500; dup["date"] = (D.fromisoformat(dup["date"]) + dt.timedelta(days=1)).isoformat(); dup["echeance"] = (D.fromisoformat(dup["date"]) + dt.timedelta(days=30)).isoformat()
emises.insert(i25 + 1, dup); anomalie("numero_double", "FAC-2026-025")
anomalie("numero_manquant", "FAC-2026-017")
# encaissements
impayees_retard = {emises[27]["ref"]}
for e in emises:
    dd = D.fromisoformat(e["date"])
    if e["ref"] in impayees_retard:
        e["echeance"] = "2026-10-30"; e["date"] = "2026-09-30"; e["paye_le"] = None; anomalie("impaye_retard", e["ref"]); continue
    pay = dd + dt.timedelta(days=R.choice([3, 7, 12, 18, 25]))
    if e.get("tva"): pass
    if pay > D(2026, 11, 30): e["paye_le"] = None; assert D.fromisoformat(e["echeance"]) > D(2026, 12, 5), e
    else: e["paye_le"] = pay.isoformat()
for e in emises:
    if e["paye_le"]:
        montant = e["total"] + e["tva"]
        lib = R.choice([f"VIR SEPA {e['client']} {e['numero']}", f"VIR {e['client'][:18]}", f"VIREMENT DE {e['client']} REF {e['numero']}"])
        V["mouvements"].append(dict(date=e["paye_le"], libelle=lib, montant=montant, piece=e["ref"]))

# ---------- fournisseurs et factures reçues ----------
IBAN = {"TELECOM FICTIF SA": "FR76 3000 4000 0100 0012 3456 789", "FOURNITURES FICTIVES SARL": "FR76 1020 7000 2201 2345 6789 012", "ASSURANCE PRO FICTIVE": "FR76 3006 6100 4100 0105 4321 098", "LOGICIEL FICTIF SAS": "FR76 1287 9000 0111 2233 4455 667", "GARAGE FICTIF DU CENTRE": "FR76 1100 6000 2012 3456 7890 123"}
SIREN_F = {"TELECOM FICTIF SA": "380129866", "FOURNITURES FICTIVES SARL": "451234567", "ASSURANCE PRO FICTIVE": "552345678", "LOGICIEL FICTIF SAS": "653456789", "GARAGE FICTIF DU CENTRE": "754567890"}
recues = []
def recue(four, num, date, ht, taux_tva=20, mode="prelevement", **k):
    tva = ht * taux_tva // 100
    r = dict(type="facture_recue", ref=f"{four[:4]}-{num}", fournisseur=four, numero=num, date=date.isoformat(), total_ht=ht, tva=tva, total=ht + tva, iban=IBAN.get(four), siren=SIREN_F.get(four), mode=mode,
             echeance=(date + dt.timedelta(days=30)).isoformat(), tpl=len(recues) % 2, **k)
    recues.append(r); return r
for m in range(1, 12):
    r = recue("TELECOM FICTIF SA", f"TF{m:02d}26-8841", D(2026, m, 3), 3325)
    V["mouvements"].append(dict(date=D(2026, m, 12).isoformat(), libelle="PRLV SEPA TELECOM FICTIF", montant=-r["total"], piece=r["ref"]))
for i, (m, j, ht) in enumerate([(2, 10, 8450), (4, 15, 12990), (6, 2, 4120), (9, 8, 21500), (10, 20, 6380)]):
    r = recue("FOURNITURES FICTIVES SARL", f"FF-2026-{100 + i}", D(2026, m, j), ht, mode="virement")
    if m == 9:
        r["iban"] = "LT12 1000 0111 0100 1000"; anomalie("rib_change", r["ref"])
    V["mouvements"].append(dict(date=(D(2026, m, j) + dt.timedelta(days=10)).isoformat(), libelle=f"VIR FOURNITURES FICTIVES {r['numero']}", montant=-r["total"], piece=r["ref"]))
r = recue("ASSURANCE PRO FICTIVE", "AP-2026-5521", D(2026, 1, 15), 41000, taux_tva=0)
V["mouvements"].append(dict(date="2026-01-25", libelle="PRLV ASSURANCE PRO FICTIVE", montant=-r["total"], piece=r["ref"]))
for q, m in enumerate([1, 4, 7, 10]):
    r = recue("LOGICIEL FICTIF SAS", f"LF{q + 1}-26-0093", D(2026, m, 1), 4500)
    V["mouvements"].append(dict(date=D(2026, m, 5).isoformat(), libelle="PRLV LOGICIEL FICTIF SAS", montant=-r["total"], piece=r["ref"]))
# doublon : la facture de fournitures d'avril envoyée deux fois (même numéro)
src = next(x for x in recues if x["numero"] == "FF-2026-101"); dupr = dict(src); dupr["ref"] = src["ref"] + "-copie"; recues.append(dupr); anomalie("doublon_recue", src["ref"])
# devis puis facture qui le dépasse
devis = [dict(type="devis", ref="D-118", numero="D-118", sens="recu", emetteur="GARAGE FICTIF DU CENTRE", date="2026-05-04", total=64000, tpl=0),
         dict(type="devis", ref="DEV-2026-01", numero="DEV-2026-01", sens="emis", emetteur=PROFIL["nom"], client=CLIENTS[0][0], date="2026-03-02", total=95000, tpl=1),
         dict(type="devis", ref="DEV-2026-02", numero="DEV-2026-02", sens="emis", emetteur=PROFIL["nom"], client=CLIENTS[5][0], date="2026-10-12", total=180000, tpl=1)]
r = recue("GARAGE FICTIF DU CENTRE", "G-2026-0412", D(2026, 5, 20), 65833, mode="carte", devis_ref="D-118")  # 790,00 € TTC > devis 640,00 €
r["total"] = 79000; r["tva"] = 79000 - 65833
anomalie("depasse_devis", r["ref"])
V["mouvements"].append(dict(date="2026-05-20", libelle="CB GARAGE FICTIF 20/05", montant=-79000, piece=r["ref"]))
# fausse obligation : « registre » qui réclame un paiement (non payé)
r = recue("REGISTRE NATIONAL DES ENTREPRISES FICTIF", "RNE-77812", D(2026, 10, 2), 48900, taux_tva=0, mode="virement", arnaque=True)
r["iban"] = "BE68 5390 0754 7034"; r["siren"] = None; anomalie("arnaque_annuaire", r["ref"])
# fournisseur sans SIREN
r = recue("PAPETERIE FICTIVE", "PF-0091", D(2026, 8, 18), 2400, mode="carte"); r["siren"] = None; anomalie("siren_absent", r["ref"])
V["mouvements"].append(dict(date="2026-08-18", libelle="CB PAPETERIE FICTIVE 18/08", montant=-r["total"], piece=r["ref"]))

# ---------- tickets de caisse ----------
MARCH = [("STATION FICTIVE", "Carburant SP95"), ("BUREAU FICTIF", "Ramette papier"), ("INFO FICTIVE", "Câble réseau"), ("PARKING FICTIF", "Stationnement")]
tickets = []
for i in range(15):
    m = R.randrange(1, 12); j = R.randrange(1, 28); mc = MARCH[i % 4]; tot = R.choice([1250, 2380, 4560, 6890, 990, 3120, 5400])
    t = dict(type="ticket", ref=f"T{i + 1:02d}", commercant=mc[0], article=mc[1], date=D(2026, m, j).isoformat(), total=tot, mode="carte", tpl=i % 2)
    tickets.append(t)
    V["mouvements"].append(dict(date=t["date"], libelle=f"CB {mc[0]} {D(2026, m, j).strftime('%d/%m')}", montant=-tot, piece=t["ref"]))

# ---------- Urssaf : déclarations mensuelles (janvier à octobre), prélevées à la fin du mois suivant ----------
TAUX = 2120
TVA_DE = {e["ref"]: e["tva"] for e in emises}
def encaisse(a, m): return sum(x["montant"] - TVA_DE[x["piece"]] for x in V["mouvements"] if x["montant"] > 0 and x.get("piece", "").startswith("FAC") and x["date"][:7] == f"{a}-{m:02d}")
urssaf = []
for m in range(1, 11):
    ca = encaisse(2026, m) // 100 * 100  # déclaré en euros entiers
    taux = TAUX
    u = dict(type="urssaf", ref=f"URSSAF-2026-{m:02d}", periode=f"2026-{m:02d}", ca=ca, tpl=0)
    if m == 6: u["ca"] = ca - 200000; anomalie("urssaf_ca_different", u["ref"])
    if m == 8: taux = 2460; anomalie("urssaf_cotisation_fausse", u["ref"])
    u["cotisations"] = (u["ca"] * taux + 5000) // 10000
    nxt = D(2026, m + 1, 28) if m < 11 else D(2026, 12, 28)
    u["prelevement"] = (D(2026, m + 2, 1) - dt.timedelta(days=1)).isoformat() if m < 11 else "2026-12-31"
    urssaf.append(u)
    if u["prelevement"] <= "2026-11-30":
        V["mouvements"].append(dict(date=u["prelevement"], libelle="PRLV URSSAF COTISATIONS", montant=-u["cotisations"], piece=u["ref"]))
# ---------- CFE ----------
impots = [dict(type="impot", ref="CFE-2026", impot="cfe", annee=2026, montant=28700, date_limite="2026-12-15", tpl=0)]
# ---------- mouvements sans pièce (plantés) ----------
for mv in [dict(date="2026-03-14", libelle="CB RESTAURANT LE FICTIF 14/03", montant=-4560), dict(date="2026-07-02", libelle="PRLV ABONNEMENT INCONNU", montant=-2999),
           dict(date="2026-09-21", libelle="VIR M. DUPONT FICTIF", montant=35000)]:
    V["mouvements"].append(dict(mv, piece=None)); anomalie("debit_sans_piece" if mv["montant"] < 0 else "credit_sans_piece", mv["libelle"])
V["mouvements"].sort(key=lambda x: (x["date"], x["libelle"]))
for i, mv in enumerate(V["mouvements"]): mv["id"] = f"M{i:03d}"

# ---------- rendu PDF ----------
def pdf(nom, pages):
    """pages : liste de fonctions (canvas) -> une page chacune."""
    c = canvas.Canvas(os.path.join(OUT, nom), pagesize=A4); c.setTitle(nom)
    for fn in pages: fn(c); c.showPage()
    c.save()
def txt(c, x, y, s, f="DV", t=10): c.setFont(FONTS[f], t); c.drawString(x, y, s)
def rtxt(c, x, y, s, f="DV", t=10): c.setFont(FONTS[f], t); c.drawRightString(x, y, s)

def page_emise(e):
    def fn(c):
        tpl = e["tpl"]; mt = e["mentions"]; y = 800; tot = e["total"] + e["tva"]
        if tpl == 0:
            txt(c, 50, y, MOI[0], "DVB", 12); txt(c, 50, y - 15, MOI[1]); txt(c, 50, y - 30, MOI[2] if mt["siren"] else "")
            txt(c, 350, y, f"FACTURE N° {e['numero']}", "DVB", 13); txt(c, 350, y - 18, f"Date : {d_fr(D.fromisoformat(e['date']))}")
            txt(c, 350, y - 60, "Facturé à :", "DVB"); txt(c, 350, y - 75, e["client"])
            if e["client_siren"]: txt(c, 350, y - 90, f"SIREN client : {e['client_siren']}")
            y = 640; txt(c, 50, y, "Désignation", "DVB"); rtxt(c, 380, y, "Qté", "DVB"); rtxt(c, 460, y, "Prix unitaire", "DVB"); rtxt(c, 545, y, "Total", "DVB")
            for (lib, q, pu) in e["lignes"]:
                y -= 18; txt(c, 50, y, lib); rtxt(c, 380, y, str(q)); rtxt(c, 460, y, eur(pu) + " €"); rtxt(c, 545, y, eur(q * pu) + " €")
            y -= 36; rtxt(c, 460, y, "Total HT"); rtxt(c, 545, y, eur(e["total"]) + " €")
            if e["tva"]: y -= 16; rtxt(c, 460, y, "TVA 20 %"); rtxt(c, 545, y, eur(e["tva"]) + " €")
            y -= 18; rtxt(c, 460, y, "Net à payer", "DVB"); rtxt(c, 545, y, eur(tot) + " €", "DVB")
            y -= 40; txt(c, 50, y, f"Échéance : {d_fr(D.fromisoformat(e['echeance']))}")
        elif tpl == 1:
            txt(c, 50, y, "Facture", "DVS", 22); txt(c, 50, y - 30, f"Numéro de facture : {e['numero']}"); txt(c, 50, y - 45, f"Émise le {d_long(D.fromisoformat(e['date']))}")
            txt(c, 330, y - 30, "Émetteur", "DVB"); txt(c, 330, y - 45, MOI[0]); txt(c, 330, y - 60, MOI[1])
            if mt["siren"]: txt(c, 330, y - 75, "SIRET : 912 345 678 00021")
            txt(c, 50, y - 90, "Destinataire", "DVB"); txt(c, 50, y - 105, e["client"])
            y = 640; txt(c, 50, y, "Description", "DVB"); rtxt(c, 360, y, "Quantité", "DVB"); rtxt(c, 450, y, "PU HT", "DVB"); rtxt(c, 545, y, "Montant HT", "DVB")
            for (lib, q, pu) in e["lignes"]:
                y -= 18; txt(c, 50, y, lib); rtxt(c, 360, y, str(q)); rtxt(c, 450, y, eur(pu)); rtxt(c, 545, y, eur(q * pu))
            if e["tva"]: y -= 30; rtxt(c, 450, y, "TVA (20 %)"); rtxt(c, 545, y, eur(e["tva"]))
            y -= 30; txt(c, 330, y, "TOTAL À PAYER", "DVB"); rtxt(c, 545, y, eur(tot) + " EUR", "DVB")
            y -= 40; txt(c, 50, y, f"À régler avant le {d_long(D.fromisoformat(e['echeance']))}")
        else:
            txt(c, 50, y, f"{MOI[0]} · {MOI[1]}", "DV", 9)
            if mt["siren"]: txt(c, 50, y - 12, "SIREN 912345678", "DV", 9)
            txt(c, 50, y - 50, f"{e['numero']} — {e['date']}", "DVB", 14); txt(c, 50, y - 70, f"Client : {e['client']}")
            y = 660
            for (lib, q, pu) in e["lignes"]:
                txt(c, 50, y, f"{q} x {lib}"); rtxt(c, 545, y, f"{q * pu / 100:.2f} €"); y -= 16
            if e["tva"]: y -= 10; txt(c, 50, y, "TVA 20 %"); rtxt(c, 545, y, f"{e['tva'] / 100:.2f} €")
            y -= 24; txt(c, 50, y, "Montant total TTC", "DVB"); rtxt(c, 545, y, f"{tot / 100:.2f} €", "DVB")
            y -= 30; txt(c, 50, y, f"Date limite de paiement : {e['echeance']}")
        y -= 18
        if mt["tva293b"] and not e["tva"]: txt(c, 50, y, "TVA non applicable, art. 293 B du CGI"); y -= 14
        if mt["penalites"]: txt(c, 50, y, "En cas de retard, pénalités au taux de 12,40 % l'an."); y -= 14
        if mt["indemnite40"]: txt(c, 50, y, "Indemnité forfaitaire pour frais de recouvrement : 40 €."); y -= 14
        txt(c, 50, y, "Escompte pour paiement anticipé : néant", "DV", 9)
    return fn

def page_recue(r):
    def fn(c):
        y = 800; tpl = r["tpl"]
        txt(c, 50, y, r["fournisseur"], "DVB", 14)
        if r.get("siren"): txt(c, 50, y - 16, f"SIRET {r['siren']}00018 · RCS Lyon" if tpl == 0 else f"SIREN : {r['siren']}")
        if r.get("arnaque"):
            txt(c, 50, y - 40, "AVIS D'INSCRIPTION — mise à jour annuelle", "DVB", 12)
            txt(c, 50, y - 58, "Inscription obligatoire au répertoire professionnel des entreprises.")
            txt(c, 50, y - 72, "Votre fiche doit être validée sous 8 jours.")
        txt(c, 330, y - 40, f"FACTURE {r['numero']}" if tpl == 0 else "Facture", "DVB", 12)
        if tpl == 1: txt(c, 330, y - 56, f"N° : {r['numero']}")
        txt(c, 330, y - 72, f"Date de facture : {d_fr(D.fromisoformat(r['date']))}")
        txt(c, 330, y - 100, "Client :", "DVB"); txt(c, 330, y - 114, "Camille FICTIF EI")
        if r.get("devis_ref"): txt(c, 50, y - 130, f"Travaux selon devis n° {r['devis_ref']}")
        y = 620; txt(c, 50, y, "Désignation", "DVB"); rtxt(c, 545, y, "Montant HT", "DVB")
        y -= 18; txt(c, 50, y, "Abonnement / fournitures du mois" if not r.get("devis_ref") else "Réparation et pièces"); rtxt(c, 545, y, eur(r["total_ht"]) + " €")
        y -= 36; rtxt(c, 460, y, "Total HT"); rtxt(c, 545, y, eur(r["total_ht"]) + " €")
        y -= 16; rtxt(c, 460, y, "TVA 20 %" if r["tva"] else "TVA"); rtxt(c, 545, y, eur(r["tva"]) + " €")
        y -= 18; rtxt(c, 460, y, "Total TTC", "DVB"); rtxt(c, 545, y, eur(r["total"]) + " €", "DVB")
        y -= 40; txt(c, 50, y, f"Date d'échéance : {d_fr(D.fromisoformat(r['echeance']))}")
        if r.get("iban"): y -= 16; txt(c, 50, y, f"IBAN : {r['iban']}")
        y -= 16; txt(c, 50, y, {"prelevement": "Règlement par prélèvement", "virement": "Règlement par virement", "carte": "Payé par carte bancaire"}[r["mode"]])
    return fn

def page_ticket(t):
    def fn(c):
        x = 200; y = 780
        txt(c, x, y, t["commercant"], "DVB", 13); txt(c, x, y - 16, "TICKET DE CAISSE" if t["tpl"] == 0 else "Ticket n° " + t["ref"][1:])
        txt(c, x, y - 34, d_fr(D.fromisoformat(t["date"])) + "  14:32")
        txt(c, x, y - 60, t["article"]); rtxt(c, x + 200, y - 60, eur(t["total"]))
        txt(c, x, y - 84, "TOTAL" if t["tpl"] == 0 else "TOTAL TTC", "DVB", 12); rtxt(c, x + 200, y - 84, eur(t["total"]) + " €", "DVB", 12)
        txt(c, x, y - 102, "Payé CB"); txt(c, x, y - 130, "Merci de votre visite")
    return fn

def page_devis(dv):
    def fn(c):
        y = 800
        txt(c, 50, y, dv["emetteur"] + (" — EI" if dv["sens"] == "emis" else ""), "DVB", 13)
        txt(c, 50, y - 16, "SIREN : 912 345 678" if dv["sens"] == "emis" else "SIREN : 754567890")
        txt(c, 330, y - 40, f"DEVIS N° {dv['numero']}", "DVB", 13); txt(c, 330, y - 56, f"Date : {d_fr(D.fromisoformat(dv['date']))}")
        txt(c, 330, y - 80, "Client : " + (dv.get("client") or "Camille FICTIF EI"))
        y = 640; txt(c, 50, y, "Travaux et fournitures proposés"); rtxt(c, 545, y, eur(dv["total"]) + " €")
        y -= 30; rtxt(c, 460, y, "Total TTC", "DVB"); rtxt(c, 545, y, eur(dv["total"]) + " €", "DVB")
        y -= 30; txt(c, 50, y, "Devis valable 30 jours. Bon pour accord :")
    return fn

def page_urssaf(u):
    def fn(c):
        a, m = map(int, u["periode"].split("-")); y = 800
        txt(c, 50, y, "Urssaf — Auto-entrepreneur", "DVB", 14); txt(c, 50, y - 18, "Justificatif de déclaration et de paiement")
        txt(c, 50, y - 50, f"Période déclarée : {MOIS[m]} {a}"); txt(c, 50, y - 66, "SIREN : 912 345 678")
        txt(c, 50, y - 100, "Prestations de services commerciales ou artisanales (BIC)")
        txt(c, 50, y - 120, "Chiffre d'affaires déclaré"); rtxt(c, 545, y - 120, eur(u["ca"]) + " €")
        txt(c, 50, y - 140, "Montant des cotisations"); rtxt(c, 545, y - 140, eur(u["cotisations"]) + " €")
        txt(c, 50, y - 170, f"Prélèvement le {d_fr(D.fromisoformat(u['prelevement']))}")
    return fn

def page_impot(i):
    def fn(c):
        y = 800
        txt(c, 50, y, "DIRECTION GÉNÉRALE DES FINANCES PUBLIQUES", "DVB", 11); txt(c, 50, y - 20, "AVIS D'IMPÔT 2026", "DVB", 14)
        txt(c, 50, y - 40, "COTISATION FONCIÈRE DES ENTREPRISES")
        txt(c, 50, y - 70, "Redevable : Camille FICTIF — SIREN 912345678")
        txt(c, 50, y - 110, "Montant à payer"); rtxt(c, 545, y - 110, eur(i["montant"]) + " €", "DVB")
        txt(c, 50, y - 130, "Date limite de paiement"); rtxt(c, 545, y - 130, d_fr(D.fromisoformat(i["date_limite"])))
    return fn

def releve_pdf(mois, style):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{mois:02d}"]
    def fn(c):
        y = 800; txt(c, 50, y, "BANQUE FICTIVE", "DVB", 14); txt(c, 50, y - 18, "RELEVÉ DE COMPTE COURANT")
        fin_m = (D(2026, mois + 1, 1) - dt.timedelta(days=1))
        txt(c, 50, y - 36, f"Période du 01/{mois:02d}/2026 au {d_fr(fin_m)}"); txt(c, 50, y - 52, "Titulaire : Camille FICTIF")
        y = 720
        if style == "signe":
            txt(c, 50, y, "Date", "DVB"); txt(c, 130, y, "Opération", "DVB"); rtxt(c, 545, y, "Montant", "DVB")
            for mv in mvs: y -= 16; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 130, y, mv["libelle"][:48]); rtxt(c, 545, y, ("+" if mv["montant"] > 0 else "") + eur(mv["montant"]))
        else:
            txt(c, 50, y, "Date", "DVB"); txt(c, 120, y, "Libellé", "DVB"); rtxt(c, 460, y, "Débit", "DVB"); rtxt(c, 545, y, "Crédit", "DVB")
            for mv in mvs: y -= 16; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 120, y, mv["libelle"][:44]); rtxt(c, 460 if mv["montant"] < 0 else 545, y, eur(abs(mv["montant"])))
    return fn, mvs

fichiers = []
if VAR: exec(open(os.path.join(HERE, "variante_rendu.py" if VNUM == "1" else f"variante{VNUM}_rendu.py"), encoding="utf-8").read())
def ajoute(nom, pieces): fichiers.append(dict(fichier=nom, pieces=[p["ref"] for p in pieces]))
for e in emises:
    nom = f"facture-{e['ref']}.pdf"; pdf(nom, [page_emise(e)]); e["fichier"] = nom; ajoute(nom, [e])
for r in recues:
    if r["fournisseur"] == "TELECOM FICTIF SA": continue
    nom = f"achat-{r['ref']}.pdf"; pdf(nom, [page_recue(r)]); r["fichier"] = nom; ajoute(nom, [r])
tel = [r for r in recues if r["fournisseur"] == "TELECOM FICTIF SA"]
pdf("telecom-2026-toutes.pdf", [page_recue(r) for r in tel]); ajoute("telecom-2026-toutes.pdf", tel)  # un PDF de 11 pages
for k, r in enumerate(tel): r["fichier"] = "telecom-2026-toutes.pdf"; r["nom"] = f"telecom-2026-toutes.pdf · page {k + 1}"
# tickets : 5 dans un ZIP, 10 en PDF séparés
zbuf = io.BytesIO()
with zipfile.ZipFile(zbuf, "w", zipfile.ZIP_DEFLATED) as z:
    for t in tickets[:5]:
        b = io.BytesIO(); c = canvas.Canvas(b, pagesize=A4); page_ticket(t)(c); c.showPage(); c.save(); z.writestr(f"ticket-{t['ref']}.pdf", b.getvalue()); t["fichier"] = "tickets.zip"; t["nom"] = f"ticket-{t['ref']}.pdf"
open(os.path.join(OUT, "tickets.zip"), "wb").write(zbuf.getvalue()); ajoute("tickets.zip", tickets[:5])
for t in tickets[5:]: nom = f"ticket-{t['ref']}.pdf"; pdf(nom, [page_ticket(t)]); t["fichier"] = nom; ajoute(nom, [t])
for dv in devis: nom = f"devis-{dv['ref']}.pdf"; pdf(nom, [page_devis(dv)]); dv["fichier"] = nom; ajoute(nom, [dv])
for u in urssaf: nom = f"urssaf-{u['periode']}.pdf"; pdf(nom, [page_urssaf(u)]); u["fichier"] = nom; ajoute(nom, [u])
for i in impots: nom = "avis-cfe-2026.pdf"; pdf(nom, [page_impot(i)]); i["fichier"] = nom; ajoute(nom, [i])
releves = []
for m in range(1, 12):
    if m <= 6: fn, mvs = releve_pdf(m, "signe"); nom = f"releve-2026-{m:02d}.pdf"; pdf(nom, [fn])
    elif m <= 9: fn, mvs = releve_pdf(m, "colonnes"); nom = f"releve-2026-{m:02d}.pdf"; pdf(nom, [fn])
    elif VAR and m >= 10: nom, mvs = releve_csv_variante(m)
    elif m == 10:
        mvs = [x for x in V["mouvements"] if x["date"][:7] == "2026-10"]; nom = "releve-2026-10.csv"
        with open(os.path.join(OUT, nom), "w", encoding="utf-8", newline="") as f:
            f.write("Date;Libellé;Montant\n")
            for mv in mvs: f.write(f"{d_fr(D.fromisoformat(mv['date']))};{mv['libelle']};{eur(mv['montant'], ',', '')}\n")
    else:
        mvs = [x for x in V["mouvements"] if x["date"][:7] == "2026-11"]; nom = "releve-2026-11.csv"
        with open(os.path.join(OUT, nom), "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f); w.writerow(["Date", "Description", "Debit", "Credit"])
            for mv in mvs: w.writerow([mv["date"], mv["libelle"], f"{-mv['montant'] / 100:.2f}" if mv["montant"] < 0 else "", f"{mv['montant'] / 100:.2f}" if mv["montant"] > 0 else ""])
    releves.append(dict(type="releve", ref=f"RELEVE-2026-{m:02d}", mois=f"2026-{m:02d}", fichier=nom, nb=len(mvs))); ajoute(nom, [releves[-1]])
V["pieces"] = emises + recues + tickets + devis + urssaf + impots + releves
for p in V["pieces"]: p.setdefault("nom", p["fichier"])
V["fichiers"] = fichiers
# une copie « déjà vue » ne doit pas compter deux fois : la copie de la facture fournisseur est une pièce à part entière (doublon planté)
json.dump(V, open(os.path.join(HERE, f"verite{SUF}.json"), "w"), ensure_ascii=False, indent=1)
print("pièces", len(V["pieces"]), "fichiers", len(fichiers), "mouvements", len(V["mouvements"]), "anomalies", len(V["anomalies"]))
from collections import Counter; print(Counter(p["type"] for p in V["pieces"])); print(Counter(a["code"] for a in V["anomalies"]))
