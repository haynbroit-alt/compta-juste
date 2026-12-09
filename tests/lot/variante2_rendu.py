# Témoin n° 2 : écrit APRÈS le réglage sur le témoin n° 1, mesuré UNE fois sans retoucher le lecteur.
# Autres formulations encore (montants sans centimes, dates à points, « Exonération de TVA », périodes « du … au … »).
MOIS_C2 = ["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
def e2(c):  # « 120 € » si rond, sinon « 120,50 € »
    return (f"{c // 100}" if c % 100 == 0 else eur(c, ",", " ")) + " €"
def pt(d): return d.strftime("%d.%m.%Y")

def page_emise(e):
    def fn(c):
        tpl = e["tpl"]; mt = e["mentions"]; tot = e["total"] + e["tva"]; y = 800
        de, ech = D.fromisoformat(e["date"]), D.fromisoformat(e["echeance"])
        if tpl == 0:
            txt(c, 50, y, MOI[0], "DVB", 12); txt(c, 50, y - 14, MOI[1], "DV", 9)
            if mt["siren"]: txt(c, 50, y - 27, MOI[2], "DV", 9)
            rtxt(c, 545, y - 50, f"Lille, le {d_long(de)}")
            txt(c, 50, y - 80, "FACTURE", "DVB", 18); txt(c, 50, y - 98, f"Numéro : {e['numero']}")
            txt(c, 300, y - 98, f"À l'attention de : {e['client']}")
            y = 640; txt(c, 50, y, "Article", "DVB"); rtxt(c, 340, y, "Qté", "DVB"); rtxt(c, 440, y, "Prix", "DVB"); rtxt(c, 545, y, "Total", "DVB")
            for (lib, q, pu) in e["lignes"]: y -= 17; txt(c, 50, y, lib); rtxt(c, 340, y, str(q)); rtxt(c, 440, y, e2(pu)); rtxt(c, 545, y, e2(q * pu))
            if e["tva"]: y -= 24; rtxt(c, 440, y, "TVA 20%"); rtxt(c, 545, y, e2(e["tva"]))
            y -= 24; rtxt(c, 440, y, "TOTAL NET :", "DVB"); rtxt(c, 545, y, e2(tot), "DVB")
            y -= 34; txt(c, 50, y, f"Date de règlement : avant le {d_fr(ech)}")
        elif tpl == 1:
            txt(c, 50, y, f"Facture n°{e['numero']}", "DVB", 15); txt(c, 50, y - 18, f"Date de facturation : {e['date']}")
            txt(c, 330, y, MOI[0]);
            if mt["siren"]: txt(c, 330, y - 14, "SIREN : 734567898")
            txt(c, 50, y - 50, f"Client : {e['client']}")
            if e["client_siren"]: txt(c, 50, y - 64, f"Siren du client : {e['client_siren']}")
            y = 650
            for (lib, q, pu) in e["lignes"]: txt(c, 50, y, f"{lib}"); rtxt(c, 400, y, f"{q} unité(s)"); rtxt(c, 545, y, eur(q * pu) + " €"); y -= 16
            if e["tva"]: txt(c, 50, y - 4, "TVA 20 %"); rtxt(c, 545, y - 4, eur(e["tva"]) + " €"); y -= 20
            y -= 10; txt(c, 50, y, "Total TTC :", "DVB"); rtxt(c, 545, y, eur(tot) + " €", "DVB")
            y -= 30; txt(c, 50, y, f"Échéance : {(ech - de).days} jours ({d_fr(ech)})")
        else:
            txt(c, 50, y, MOI[0] + " — " + MOI[1], "DV", 9)
            if mt["siren"]: txt(c, 50, y - 12, MOI[2], "DV", 9)
            txt(c, 50, y - 50, f"Facture numéro {e['numero']} émise le {de.day} {MOIS_C2[de.month]} {de.year}", "DVB", 12)
            txt(c, 50, y - 68, f"Pour : {e['client']}")
            y = 660
            for (lib, q, pu) in e["lignes"]: txt(c, 50, y, f"{q} × {lib}"); rtxt(c, 545, y, e2(q * pu)); y -= 16
            if e["tva"]: txt(c, 50, y, "TVA (20 %)"); rtxt(c, 545, y, e2(e["tva"])); y -= 16
            y -= 8; txt(c, 50, y, "Montant à régler", "DVB"); rtxt(c, 545, y, e2(tot), "DVB")
            y -= 26; txt(c, 50, y, f"Payable au plus tard le {pt(ech)}")
        y -= 22
        if mt["tva293b"] and not e["tva"]: txt(c, 50, y, "Exonération de TVA, article 293 B du CGI", "DV", 9); y -= 12
        if mt["penalites"]: txt(c, 50, y, "Taux des pénalités de retard : 12,40 % par an", "DV", 9); y -= 12
        if mt["indemnite40"]: txt(c, 50, y, "Indemnité de recouvrement en cas de retard : 40 €", "DV", 9); y -= 12
    return fn

def page_recue(r):
    def fn(c):
        y = 800; tpl = r["tpl"]; de = D.fromisoformat(r["date"])
        txt(c, 50, y, r["fournisseur"], "DVB", 13)
        if r.get("siren"): txt(c, 50, y - 14, (f"Siren {r['siren']}" if tpl == 0 else f"RCS Lille {r['siren'][:3]} {r['siren'][3:6]} {r['siren'][6:]} — SIREN {r['siren']}"), "DV", 9)
        if r.get("arnaque"):
            txt(c, 50, y - 36, "Offre de parution — Guide national des entreprises", "DVB", 11)
            txt(c, 50, y - 50, "Inscription obligatoire : merci de régler sous 10 jours.", "DV", 10)
        txt(c, 330, y - 70, "Votre facture", "DVB", 12); txt(c, 330, y - 86, f"Numéro de facture {r['numero']}"); txt(c, 330, y - 100, f"Date : {pt(de)}")
        txt(c, 330, y - 120, f"Client : {PROFIL['nom']}")
        if r.get("devis_ref"): txt(c, 50, y - 120, f"Suivant notre devis n° {r['devis_ref']}")
        y = 610; txt(c, 50, y, "Détail", "DVB"); rtxt(c, 545, y, "HT", "DVB")
        y -= 17; txt(c, 50, y, "Service mensuel" if not r.get("devis_ref") else "Main-d'œuvre et pièces"); rtxt(c, 545, y, e2(r["total_ht"]))
        y -= 28; rtxt(c, 450, y, "Total HT"); rtxt(c, 545, y, e2(r["total_ht"]))
        y -= 15; rtxt(c, 450, y, "TVA 20 %" if r["tva"] else "TVA"); rtxt(c, 545, y, e2(r["tva"]))
        y -= 17; rtxt(c, 450, y, "Net à payer TTC", "DVB"); rtxt(c, 545, y, e2(r["total"]), "DVB")
        y -= 34; txt(c, 50, y, f"Date limite de paiement : {pt(D.fromisoformat(r['echeance']))}")
        if r.get("iban"): y -= 15; txt(c, 50, y, f"IBAN : {r['iban']}")
        y -= 15; txt(c, 50, y, {"prelevement": "Paiement par prélèvement automatique", "virement": "Paiement par virement", "carte": "Réglé par carte"}[r["mode"]])
    return fn

def page_ticket(t):
    def fn(c):
        x = 200; y = 790
        txt(c, x, y, t["commercant"], "DVB", 12); txt(c, x, y - 14, "TICKET CLIENT", "DV", 9)
        txt(c, x, y - 30, pt(D.fromisoformat(t["date"])) + " 18:05")
        txt(c, x, y - 54, t["article"]); rtxt(c, x + 200, y - 54, eur(t["total"]))
        txt(c, x, y - 76, "MONTANT", "DVB", 12); rtxt(c, x + 200, y - 76, eur(t["total"]) + " EUR", "DVB", 12)
        txt(c, x, y - 94, "VISA")
    return fn

def page_devis(dv):
    def fn(c):
        y = 800; emis = dv["sens"] == "emis"
        txt(c, 50, y, (MOI[0] if emis else dv["emetteur"]), "DVB", 12); txt(c, 50, y - 14, MOI[2] if emis else "Siren 754567890", "DV", 9)
        txt(c, 50, y - 50, f"DEVIS ESTIMATIF N° {dv['numero']}", "DVB", 13); txt(c, 50, y - 66, f"Date du devis : {d_fr(D.fromisoformat(dv['date']))}")
        txt(c, 330, y - 66, "Client : " + (dv.get("client") or PROFIL["nom"]))
        y = 640; txt(c, 50, y, "Travaux"); rtxt(c, 545, y, e2(dv["total"]))
        y -= 26; rtxt(c, 450, y, "Total TTC", "DVB"); rtxt(c, 545, y, e2(dv["total"]), "DVB")
    return fn

def page_urssaf(u):
    def fn(c):
        a, m = map(int, u["periode"].split("-")); y = 800
        fin = D(a + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)
        txt(c, 50, y, "Urssaf", "DVB", 16); txt(c, 50, y - 18, "Déclaration de chiffre d'affaires — mensuelle")
        txt(c, 50, y - 44, f"Période : du 01/{m:02d}/{a} au {d_fr(fin)}")
        txt(c, 50, y - 74, "Montant du chiffre d'affaires déclaré"); rtxt(c, 545, y - 74, eur(u["ca"]) + " €")
        txt(c, 50, y - 90, "Montant total des cotisations"); rtxt(c, 545, y - 90, eur(u["cotisations"]) + " €")
        txt(c, 50, y - 116, f"Date d'exigibilité : {d_fr(D.fromisoformat(u['prelevement']))}")
    return fn

def page_impot(i):
    def fn(c):
        y = 800
        txt(c, 50, y, "Avis d'impôt 2026 — Cotisation foncière des entreprises", "DVB", 12)
        txt(c, 50, y - 30, f"{PROFIL['nom']} — Siren 734 567 898")
        txt(c, 50, y - 60, "Montant de votre impôt"); rtxt(c, 545, y - 60, eur(i["montant"]) + " €", "DVB")
        txt(c, 50, y - 78, "Date limite de paiement"); rtxt(c, 545, y - 78, d_long(D.fromisoformat(i["date_limite"])))
    return fn

def releve_pdf(mois, style):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{mois:02d}"]
    def fn(c):
        y = 800; txt(c, 50, y, "BANQUE D'ESSAI", "DVB", 13); txt(c, 50, y - 16, f"RELEVÉ DE COMPTE N° {mois} — {PROFIL['nom']}")
        y = 730
        if style == "signe":
            txt(c, 50, y, "Date", "DVB"); txt(c, 120, y, "Opérations", "DVB"); rtxt(c, 545, y, "Montant", "DVB")
            for mv in mvs: y -= 15; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 120, y, mv["libelle"][:46]); rtxt(c, 545, y, eur_pt2(mv["montant"]) + " EUR")
        else:
            txt(c, 50, y, "Date", "DVB"); txt(c, 120, y, "Libellé", "DVB"); rtxt(c, 460, y, "Débit (€)", "DVB"); rtxt(c, 545, y, "Crédit (€)", "DVB")
            for mv in mvs: y -= 15; txt(c, 50, y, d_fr(D.fromisoformat(mv["date"]))); txt(c, 120, y, mv["libelle"][:42]); rtxt(c, 460 if mv["montant"] < 0 else 545, y, eur_pt2(abs(mv["montant"])))
    return fn, mvs
def eur_pt2(c): s = f"{abs(c)//100:,}".replace(",", ".") + "," + f"{abs(c)%100:02d}"; return ("-" if c < 0 else "") + s

def releve_csv_variante(m):
    mvs = [x for x in V["mouvements"] if x["date"][:7] == f"2026-{m:02d}"]; nom = f"operations-2026-{m:02d}.csv"
    with open(os.path.join(OUT, nom), "w", encoding="utf-8", newline="") as f:
        if m == 10:
            f.write("Date de l'opération;Libellé de l'opération;Montant de l'opération\n")
            for mv in mvs: f.write(f"{d_fr(D.fromisoformat(mv['date']))};{mv['libelle']};{eur(mv['montant'], ',', '')}\n")
        else:
            f.write("\ufeffDate;Libelle;Montant(EUROS)\n")
            for mv in mvs: f.write(f"{d_fr(D.fromisoformat(mv['date']))};\"{mv['libelle']}\";{eur(mv['montant'], ',', '')}\n")
    return nom, mvs
