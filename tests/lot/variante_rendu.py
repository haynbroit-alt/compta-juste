# Rendus « témoin » : mises en page et formulations DIFFÉRENTES de gen_lot.py, écrites sans regarder le lecteur.
# Chargé par gen_lot.py (exec) quand VARIANTE=1. Mêmes données, autres papiers. Sert à mesurer une fois, sans réglage, la robustesse du lecteur.
MOIS_C = ["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
def d_court(d): return f"{d.day:02d} {MOIS_C[d.month]} {d.year}"
def eur_pt(c): s = f"{abs(c)//100:,}".replace(",", ".") + "," + f"{abs(c)%100:02d}"; return ("-" if c < 0 else "") + s  # 1.234,56

def page_emise(e):
    def fn(c):
        tpl = e["tpl"]; mt = e["mentions"]; tot = e["total"] + e["tva"]; y = 800
        de, ech = D.fromisoformat(e["date"]), D.fromisoformat(e["echeance"])
        if tpl == 0:  # en-tête à droite, client à gauche, dates en mois abrégés, séparateur de milliers « . »
            rtxt(c, 545, y, "FACTURE", "DVB", 20); rtxt(c, 545, y - 22, f"Réf. : {e['numero']}"); rtxt(c, 545, y - 36, f"Date d'émission : {d_court(de)}")
            txt(c, 50, y, MOI[0], "DVB", 11); txt(c, 50, y - 14, MOI[1], "DV", 9)
            if mt["siren"]: txt(c, 50, y - 28, MOI[2], "DV", 9)
            txt(c, 50, y - 80, "Adressée à", "DVB"); txt(c, 50, y - 95, e["client"])
            if e["client_siren"]: txt(c, 50, y - 110, f"N° SIREN : {e['client_siren']}")
            y = 620; txt(c, 50, y, "Prestation", "DVB"); rtxt(c, 330, y, "Nb", "DVB"); rtxt(c, 430, y, "P.U.", "DVB"); rtxt(c, 545, y, "Montant", "DVB")
            for (lib, q, pu) in e["lignes"]:
                y -= 17; txt(c, 50, y, lib); rtxt(c, 330, y, str(q)); rtxt(c, 430, y, eur_pt(pu)); rtxt(c, 545, y, eur_pt(q * pu))
            y -= 30; rtxt(c, 430, y, "Sous-total HT"); rtxt(c, 545, y, eur_pt(e["total"]) + " €")
            if e["tva"]: y -= 15; rtxt(c, 430, y, "TVA à 20 %"); rtxt(c, 545, y, eur_pt(e["tva"]) + " €")
            y -= 18; rtxt(c, 430, y, "Montant dû", "DVB"); rtxt(c, 545, y, eur_pt(tot) + " €", "DVB")
            y -= 36; txt(c, 50, y, f"Paiement à {(ech - de).days} jours, soit au plus tard le {d_fr(ech)}")
        elif tpl == 1:  # tout en une colonne, libellés en majuscules
            txt(c, 50, y, MOI[0].upper(), "DVB", 12)
            if mt["siren"]: txt(c, 50, y - 15, f"SIRET 823 456 786 00014 · {MOI[1]}", "DV", 9)
            else: txt(c, 50, y - 15, MOI[1], "DV", 9)
            txt(c, 50, y - 50, f"FACTURE N° {e['numero']} DU {d_fr(de)}", "DVB", 12)
            txt(c, 50, y - 70, f"CLIENT : {e['client']}")
            y = 680
            for (lib, q, pu) in e["lignes"]:
                txt(c, 50, y, f"{lib} ({q} × {eur(pu)} €)"); rtxt(c, 545, y, eur(q * pu) + " €"); y -= 16
            if e["tva"]: y -= 6; txt(c, 50, y, "TVA 20,00 %"); rtxt(c, 545, y, eur(e["tva"]) + " €"); y -= 16
            y -= 10; txt(c, 50, y, "SOMME À RÉGLER", "DVB"); rtxt(c, 545, y, eur(tot) + " €", "DVB")
            y -= 30; txt(c, 50, y, f"ÉCHÉANCE DE PAIEMENT : {d_fr(ech)}")
        else:  # format « tableur » : étiquette : valeur
            txt(c, 50, y, "Facture", "DVB", 16); txt(c, 300, y, MOI[0], "DV", 10)
            if mt["siren"]: txt(c, 300, y - 13, "Siren : 823456786", "DV", 10)
            y -= 45
            for k, v in [("N° de facture", e["numero"]), ("Date", d_long(de)), ("Client", e["client"]), ("Date d'échéance", d_long(ech))]:
                txt(c, 50, y, k + " :", "DVB"); txt(c, 170, y, v); y -= 16
            y -= 20
            for (lib, q, pu) in e["lignes"]: txt(c, 50, y, f"{lib} — quantité {q}"); rtxt(c, 545, y, f"{q * pu / 100:.2f} EUR"); y -= 16
            if e["tva"]: txt(c, 50, y, "Dont TVA 20 %"); rtxt(c, 545, y, f"{e['tva'] / 100:.2f} EUR"); y -= 16
            y -= 8; txt(c, 50, y, "Total à payer", "DVB"); rtxt(c, 545, y, f"{tot / 100:.2f} EUR", "DVB")
        y -= 22
        if mt["tva293b"] and not e["tva"]: txt(c, 50, y, "TVA non applicable - article 293 B du Code général des impôts", "DV", 9); y -= 12
        if mt["penalites"]: txt(c, 50, y, "Tout retard de paiement entraîne des pénalités égales à trois fois le taux d'intérêt légal.", "DV", 9); y -= 12
        if mt["indemnite40"]: txt(c, 50, y, "Indemnité forfaitaire de 40 euros pour frais de recouvrement (art. L441-10 du Code de commerce).", "DV", 9); y -= 12
    return fn

def page_recue(r):
    def fn(c):
        y = 800; tpl = r["tpl"]; de = D.fromisoformat(r["date"])
        rtxt(c, 545, y, r["fournisseur"], "DVB", 13)
        if r.get("siren"): rtxt(c, 545, y - 15, f"N° SIREN {r['siren'][:3]} {r['siren'][3:6]} {r['siren'][6:]}" if tpl == 0 else f"SIRET : {r['siren']} 00027")
        if r.get("arnaque"):
            txt(c, 50, y - 40, "RENOUVELLEMENT DE VOTRE RÉFÉRENCEMENT", "DVB", 12)
            txt(c, 50, y - 56, "Référencement obligatoire dans l'annuaire des professionnels : à régler sous 8 jours.")
        txt(c, 50, y - 90, f"Facture n° {r['numero']} du {d_fr(de)}", "DVB", 12)
        txt(c, 50, y - 106, f"Destinataire : {PROFIL['nom']}")
        if r.get("devis_ref"): txt(c, 50, y - 122, f"Réf. devis : {r['devis_ref']}")
        y = 620; txt(c, 50, y, "Libellé", "DVB"); rtxt(c, 545, y, "Prix HT", "DVB")
        y -= 17; txt(c, 50, y, "Prestation du mois" if not r.get("devis_ref") else "Intervention atelier"); rtxt(c, 545, y, eur(r["total_ht"]))
        y -= 30; rtxt(c, 450, y, "Montant HT"); rtxt(c, 545, y, eur(r["total_ht"]) + " €")
        y -= 15; rtxt(c, 450, y, "TVA (20 %)" if r["tva"] else "TVA (0 %)"); rtxt(c, 545, y, eur(r["tva"]) + " €")
        y -= 17; rtxt(c, 450, y, "Montant TTC", "DVB"); rtxt(c, 545, y, eur(r["total"]) + " €", "DVB")
        y -= 36; txt(c, 50, y, f"À payer avant le : {d_fr(D.fromisoformat(r['echeance']))}")
        if r.get("iban"): y -= 15; txt(c, 50, y, f"Coordonnées bancaires — IBAN {r['iban']} — BIC FICTFRPPXXX")
        y -= 15; txt(c, 50, y, {"prelevement": "Mode de paiement : prélèvement SEPA", "virement": "Mode de paiement : virement bancaire", "carte": "Mode de paiement : carte bancaire"}[r["mode"]])
    return fn

def page_ticket(t):
    def fn(c):
        x = 210; y = 790
        txt(c, x, y, t["commercant"].title(), "DVB", 12); txt(c, x, y - 15, "Merci de votre achat", "DV", 9)
        txt(c, x, y - 32, f"Le {d_fr(D.fromisoformat(t['date']))} à 09h12")
        txt(c, x, y - 56, "1 " + t["article"]); rtxt(c, x + 190, y - 56, eur(t["total"]))
        txt(c, x, y - 80, "TOTAL EUR", "DVB", 12); rtxt(c, x + 190, y - 80, eur(t["total"]), "DVB", 12)
        txt(c, x, y - 98, "CB SANS CONTACT")
    return fn

def page_devis(dv):
    def fn(c):
        y = 800; emis = dv["sens"] == "emis"
        txt(c, 50, y, "Proposition commerciale — DEVIS", "DVB", 14)
        txt(c, 50, y - 20, f"Devis n° {dv['numero']} établi le {d_long(D.fromisoformat(dv['date']))}")
        txt(c, 50, y - 50, "De : " + (MOI[0] if emis else dv["emetteur"])); txt(c, 50, y - 64, MOI[2] if emis else "SIREN 754 567 890")
        txt(c, 300, y - 50, "Pour : " + (dv.get("client") or PROFIL["nom"]))
        y = 640; txt(c, 50, y, "Ensemble des travaux décrits"); rtxt(c, 545, y, eur(dv["total"]) + " €")
        y -= 28; rtxt(c, 450, y, "Montant total", "DVB"); rtxt(c, 545, y, eur(dv["total"]) + " €", "DVB")
        y -= 28; txt(c, 50, y, "Validité de l'offre : 1 mois. Signature du client précédée de « bon pour accord ».", "DV", 9)
    return fn

def page_urssaf(u):
    def fn(c):
        a, m = map(int, u["periode"].split("-")); y = 800
        txt(c, 50, y, "autoentrepreneur.urssaf.fr", "DV", 9); txt(c, 50, y - 18, "Récapitulatif de votre déclaration", "DVB", 14)
        txt(c, 50, y - 44, f"Mois : {m:02d}/{a}"); txt(c, 50, y - 60, f"Siret : 82345678600014")
        txt(c, 50, y - 90, f"Chiffre d'affaires : {eur(u['ca'])} €")
        txt(c, 50, y - 106, f"Cotisations et contributions sociales : {eur(u['cotisations'])} €")
        txt(c, 50, y - 132, f"Date de prélèvement prévue : {d_long(D.fromisoformat(u['prelevement']))}")
    return fn

def page_impot(i):
    def fn(c):
        y = 800
        txt(c, 50, y, "impots.gouv.fr — espace professionnel", "DV", 9); txt(c, 50, y - 20, "Avis de cotisation foncière des entreprises 2026", "DVB", 13)
        txt(c, 50, y - 50, f"Entreprise : {PROFIL['nom']} — SIREN 823 456 786")
        txt(c, 50, y - 80, f"Somme à payer : {eur(i['montant'])} €", "DVB")
        txt(c, 50, y - 98, f"À payer au plus tard le {d_long(D.fromisoformat(i['date_limite']))}")
    return fn

def releve_pdf(mois, style):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{mois:02d}"]
    def fn(c):
        y = 800; txt(c, 50, y, "CRÉDIT IMAGINAIRE", "DVB", 13); txt(c, 50, y - 16, f"Extrait de compte n° {mois:02d}/2026 — {PROFIL['nom']}")
        y = 730
        if style == "signe":  # date opération + date valeur + libellé + montant signé avec « EUR »
            txt(c, 50, y, "Date opé.", "DVB"); txt(c, 115, y, "Valeur", "DVB"); txt(c, 180, y, "Libellé de l'opération", "DVB"); rtxt(c, 545, y, "Montant EUR", "DVB")
            for mv in mvs:
                d0 = D.fromisoformat(mv["date"]); y -= 15
                txt(c, 50, y, d0.strftime("%d/%m/%y")); txt(c, 115, y, d0.strftime("%d/%m/%y")); txt(c, 180, y, mv["libelle"][:44]); rtxt(c, 545, y, eur(mv["montant"]))
        else:  # colonnes Débit / Crédit inversées (Crédit avant Débit)
            txt(c, 50, y, "Date", "DVB"); txt(c, 115, y, "Nature de l'opération", "DVB"); rtxt(c, 460, y, "Crédit", "DVB"); rtxt(c, 545, y, "Débit", "DVB")
            for mv in mvs:
                y -= 15; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 115, y, mv["libelle"][:42]); rtxt(c, 460 if mv["montant"] > 0 else 545, y, eur(abs(mv["montant"])))
    return fn, mvs

def releve_csv_variante(m):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{m:02d}"]; nom = f"export-banque-2026-{m:02d}.csv"
    with open(os.path.join(OUT, nom), "w", encoding="utf-8", newline="") as f:
        if m == 10:  # Date opération ; Date valeur ; Libellé ; Débit ; Crédit (montants à virgule)
            f.write("Date opération;Date valeur;Libellé;Débit;Crédit\n")
            for mv in mvs: f.write(f"{d_fr(D.fromisoformat(mv['date']))};{d_fr(D.fromisoformat(mv['date']))};{mv['libelle']};{eur(-mv['montant'], ',', '') if mv['montant'] < 0 else ''};{eur(mv['montant'], ',', '') if mv['montant'] > 0 else ''}\n")
        else:  # séparateur virgule, guillemets, montant signé à point décimal, colonne « Catégorie » en plus
            w = csv.writer(f, quoting=csv.QUOTE_ALL); w.writerow(["date", "libelle", "categorie", "montant"])
            for mv in mvs: w.writerow([mv["date"], mv["libelle"], "Divers", f"{mv['montant'] / 100:.2f}"])
    return nom, mvs
