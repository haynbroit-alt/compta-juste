# Témoin n° 3 (final) : écrit après les réglages sur les témoins 1 et 2, mesuré UNE fois, sans retoucher le lecteur ensuite.
# Pièges : en-têtes de tableau avec valeurs EN DESSOUS (Date | N° | Échéance), totaux empilés, libellés abrégés, montants « 1 234.50 ».
def ddp(d): return d.strftime("%d/%m/%Y")

def page_emise(e):
    def fn(c):
        tpl = e["tpl"]; mt = e["mentions"]; tot = e["total"] + e["tva"]; y = 800
        de, ech = D.fromisoformat(e["date"]), D.fromisoformat(e["echeance"])
        txt(c, 50, y, MOI[0], "DVB", 11); txt(c, 50, y - 13, MOI[1], "DV", 9)
        if mt["siren"]: txt(c, 50, y - 26, MOI[2], "DV", 9)
        if tpl == 0:  # bandeau : en-têtes sur une ligne, valeurs sur la ligne suivante
            txt(c, 50, y - 70, "FACTURE", "DVB", 16)
            y2 = y - 100
            for x, h in [(50, "Date"), (170, "N° facture"), (310, "Échéance"), (430, "Client")]: txt(c, x, y2, h, "DVB", 9)
            for x, v in [(50, ddp(de)), (170, e["numero"]), (310, ddp(ech)), (430, e["client"][:22])]: txt(c, x, y2 - 14, v, "DV", 9)
            y = 640; txt(c, 50, y, "Réf.", "DVB"); txt(c, 100, y, "Désignation", "DVB"); rtxt(c, 545, y, "Montant", "DVB")
            for k, (lib, q, pu) in enumerate(e["lignes"]): y -= 16; txt(c, 50, y, f"L{k + 1}"); txt(c, 100, y, f"{lib} x{q}"); rtxt(c, 545, y, f"{q * pu / 100:,.2f}".replace(",", " "))
            y -= 26; rtxt(c, 450, y, "Total HT"); rtxt(c, 545, y, f"{e['total'] / 100:,.2f}".replace(",", " "))
            y -= 14; rtxt(c, 450, y, "TVA"); rtxt(c, 545, y, f"{e['tva'] / 100:,.2f}".replace(",", " "))
            y -= 14; rtxt(c, 450, y, "Total TTC", "DVB"); rtxt(c, 545, y, f"{tot / 100:,.2f}".replace(",", " "), "DVB")
        elif tpl == 1:  # libellés à gauche, valeurs alignées à droite sur la même ligne
            txt(c, 330, y, "FACTURE", "DVB", 16)
            yy = y - 24
            for k, v in [("Numéro", e["numero"]), ("Date", d_long(de)), ("Échéance", d_long(ech))]: txt(c, 330, yy, k, "DV", 9); rtxt(c, 545, yy, v, "DV", 9); yy -= 13
            txt(c, 50, y - 90, "Client", "DVB", 9); txt(c, 50, y - 103, e["client"])
            if e["client_siren"]: txt(c, 50, y - 116, f"SIREN {e['client_siren']}", "DV", 9)
            y = 640
            for (lib, q, pu) in e["lignes"]: txt(c, 50, y, lib); rtxt(c, 380, y, f"{q} h" if "heure" in lib else str(q)); rtxt(c, 545, y, eur(q * pu)); y -= 16
            y -= 10; rtxt(c, 450, y, "Total HT"); rtxt(c, 545, y, eur(e["total"]))
            if e["tva"]: y -= 14; rtxt(c, 450, y, "TVA 20 %"); rtxt(c, 545, y, eur(e["tva"]))
            y -= 16; rtxt(c, 450, y, "À payer", "DVB"); rtxt(c, 545, y, eur(tot) + " €", "DVB")
        else:  # facture courte façon reçu
            txt(c, 50, y - 60, f"Facture {e['numero']}", "DVB", 14); txt(c, 300, y - 60, f"du {ddp(de)}")
            txt(c, 50, y - 80, f"Client : {e['client']}")
            y = 680
            for (lib, q, pu) in e["lignes"]: txt(c, 50, y, f"{lib} — {q} × {eur(pu)}"); rtxt(c, 545, y, eur(q * pu)); y -= 15
            if e["tva"]: txt(c, 50, y, "TVA 20 %"); rtxt(c, 545, y, eur(e["tva"])); y -= 15
            y -= 6; txt(c, 50, y, "Total", "DVB"); rtxt(c, 545, y, eur(tot) + " €", "DVB")
            y -= 24; txt(c, 50, y, f"Merci de régler avant le {ddp(ech)}.")
        y -= 26
        if mt["tva293b"] and not e["tva"]: txt(c, 50, y, "TVA non applicable – art. 293 B du CGI.", "DV", 8); y -= 11
        if mt["penalites"]: txt(c, 50, y, "Pénalités de retard : 3 fois le taux légal.", "DV", 8); y -= 11
        if mt["indemnite40"]: txt(c, 50, y, "Indemnité forfaitaire pour frais de recouvrement : 40 euros.", "DV", 8); y -= 11
    return fn

def page_recue(r):
    def fn(c):
        y = 800; tpl = r["tpl"]; de = D.fromisoformat(r["date"]); ech = D.fromisoformat(r["echeance"])
        txt(c, 50, y, r["fournisseur"], "DVB", 13)
        if r.get("siren"): txt(c, 50, y - 14, f"SIREN {r['siren']} — TVA intracom. FR00{r['siren']}", "DV", 8)
        if r.get("arnaque"): txt(c, 50, y - 34, "Annuaire officiel des entreprises : inscription obligatoire, mise à jour annuelle.", "DVB", 9)
        txt(c, 50, y - 70, "FACTURE", "DVB", 14)
        y2 = y - 96
        for x, h in [(50, "N°"), (190, "Date"), (300, "Échéance"), (420, "Votre réf.")]: txt(c, x, y2, h, "DVB", 9)
        for x, v in [(50, r["numero"]), (190, ddp(de)), (300, ddp(ech)), (420, PROFIL["nom"][:20])]: txt(c, x, y2 - 13, v, "DV", 9)
        if r.get("devis_ref"): txt(c, 50, y - 130, f"Selon devis n° {r['devis_ref']}")
        y = 610; txt(c, 50, y, "Prestation du mois" if not r.get("devis_ref") else "Réparation"); rtxt(c, 545, y, eur(r["total_ht"]))
        y -= 24; rtxt(c, 450, y, "Total HT"); rtxt(c, 545, y, eur(r["total_ht"]))
        y -= 14; rtxt(c, 450, y, "TVA 20,0 %" if r["tva"] else "TVA 0 %"); rtxt(c, 545, y, eur(r["tva"]))
        y -= 16; rtxt(c, 450, y, "Total TTC", "DVB"); rtxt(c, 545, y, eur(r["total"]) + " €", "DVB")
        y -= 30
        if r.get("iban"): txt(c, 50, y, f"IBAN : {r['iban']}", "DV", 9); y -= 13
        txt(c, 50, y, {"prelevement": "Prélèvement SEPA à échéance", "virement": "Règlement par virement à réception", "carte": "Payée par CB"}[r["mode"]], "DV", 9)
    return fn

def page_ticket(t):
    def fn(c):
        x = 210; y = 790
        txt(c, x, y, t["commercant"], "DVB", 11); txt(c, x, y - 13, "*** CAISSE 02 ***", "DV", 8)
        txt(c, x, y - 28, D.fromisoformat(t["date"]).strftime("%d/%m/%y") + "  11:47")
        txt(c, x, y - 48, t["article"][:18]); rtxt(c, x + 180, y - 48, eur(t["total"]))
        txt(c, x, y - 68, "A PAYER", "DVB", 11); rtxt(c, x + 180, y - 68, eur(t["total"]), "DVB", 11)
        txt(c, x, y - 84, "CARTE BANCAIRE"); txt(c, x, y - 100, "A bientot !")
    return fn

def page_devis(dv):
    def fn(c):
        y = 800; emis = dv["sens"] == "emis"
        txt(c, 50, y, (MOI[0] if emis else dv["emetteur"]), "DVB", 11); txt(c, 50, y - 13, MOI[2] if emis else "SIREN 754567890", "DV", 9)
        txt(c, 50, y - 60, "DEVIS", "DVB", 16)
        for x, h in [(50, "N° devis"), (200, "Date"), (330, "Validité")]: txt(c, x, y - 86, h, "DVB", 9)
        for x, v in [(50, dv["numero"]), (200, ddp(D.fromisoformat(dv["date"]))), (330, "30 jours")]: txt(c, x, y - 99, v, "DV", 9)
        txt(c, 50, y - 130, "Client : " + (dv.get("client") or PROFIL["nom"]))
        y = 620; txt(c, 50, y, "Travaux"); rtxt(c, 545, y, eur(dv["total"]))
        y -= 22; rtxt(c, 450, y, "Total TTC", "DVB"); rtxt(c, 545, y, eur(dv["total"]) + " €", "DVB")
    return fn

def page_urssaf(u):
    def fn(c):
        a, m = map(int, u["periode"].split("-")); y = 800
        txt(c, 50, y, "URSSAF", "DVB", 15); txt(c, 50, y - 16, "Attestation de déclaration — micro-entrepreneur", "DV", 10)
        txt(c, 50, y - 40, f"Période de référence : {MOIS[m].capitalize()} {a}")
        for x, h in [(50, "Activité"), (300, "CA déclaré"), (450, "Cotisations")]: txt(c, x, y - 70, h, "DVB", 9)
        txt(c, 50, y - 84, "BIC prestations de services", "DV", 9); rtxt(c, 380, y - 84, eur(u["ca"]), "DV", 9); rtxt(c, 530, y - 84, eur(u["cotisations"]), "DV", 9)
        txt(c, 50, y - 110, f"Montant prélevé le {ddp(D.fromisoformat(u['prelevement']))} : {eur(u['cotisations'])} €")
    return fn

def page_impot(i):
    def fn(c):
        y = 800
        txt(c, 50, y, "FINANCES PUBLIQUES", "DVB", 11); txt(c, 50, y - 18, "CFE 2026 — avis d'imposition", "DVB", 13)
        txt(c, 50, y - 44, "Cotisation foncière des entreprises")
        for x, h in [(50, "Montant dû"), (250, "Date limite")]: txt(c, x, y - 74, h, "DVB", 9)
        txt(c, 50, y - 88, eur(i["montant"]) + " €"); txt(c, 250, y - 88, ddp(D.fromisoformat(i["date_limite"])))
    return fn

def releve_pdf(mois, style):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{mois:02d}"]
    def fn(c):
        y = 800; txt(c, 50, y, "BANQUE CONTROLE", "DVB", 13); txt(c, 50, y - 16, f"Relevé de compte — {MOIS[mois]} 2026")
        y = 730
        if style == "signe":
            txt(c, 50, y, "Date", "DVB"); txt(c, 115, y, "Libellé", "DVB"); rtxt(c, 545, y, "Montant (EUR)", "DVB")
            for mv in mvs: y -= 14; txt(c, 50, y, D.fromisoformat(mv["date"]).strftime("%d/%m")); txt(c, 115, y, mv["libelle"][:46]); rtxt(c, 545, y, f"{mv['montant'] / 100:,.2f}".replace(",", " "))
        else:
            txt(c, 50, y, "Date", "DVB"); txt(c, 115, y, "Libellé", "DVB"); rtxt(c, 460, y, "Débit", "DVB"); rtxt(c, 545, y, "Crédit", "DVB")
            for mv in mvs: y -= 14; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 115, y, mv["libelle"][:42]); rtxt(c, 460 if mv["montant"] < 0 else 545, y, eur(abs(mv["montant"])))
    return fn, mvs

def releve_csv_variante(m):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{m:02d}"]; nom = f"compte-2026-{m:02d}.csv"
    with open(os.path.join(OUT, nom), "w", encoding="utf-8", newline="") as f:
        if m == 10:
            f.write("dateOp;dateVal;label;category;categoryParent;supplierFound;amount;comment;accountNum;accountLabel;accountbalance\n")
            for mv in mvs: f.write(f"{mv['date']};{mv['date']};\"{mv['libelle']}\";Autre;Divers;;{eur(mv['montant'], ',', ' ')};;123;Compte;0\n")
        else:
            f.write("Date,Description,Amount\n")
            for mv in mvs: f.write(f"{D.fromisoformat(mv['date']).strftime('%d/%m/%Y')},\"{mv['libelle']}\",{mv['montant'] / 100:.2f}\n")
    return nom, mvs
