```json
{
  "erreurs_bloquantes": [
    {
      "ou": "pays/fr.js — RETARD.taux_penalites = 1240 (12,40 %)",
      "probleme": "Le taux des pénalités de retard entre professionnels est le taux directeur de la BCE majoré de 10 points, révisé chaque semestre. Pour le 2e semestre 2026 il n'est pas possible de le confirmer à 12,40 % sans source officielle publiée. Si le chiffre est faux, les lettres de relance et les calculs d'intérêts affichés à l'utilisateur seront erronés.",
      "correction": "Vérifier et mettre à jour le taux au 1er juillet 2026 sur le site de la Banque de France ou la page Service-Public citée. Indiquer dans l'UI que le taux est « indicatif, à vérifier » si la mise à jour automatique n'est pas possible."
    },
    {
      "ou": "pays/fr.js — SEUILS.tva.service.base = 3 750 000 c (37 500 €) et majore = 4 125 000 c (41 250 €)",
      "probleme": "La loi n° 2025-1044 du 3 novembre 2025 (art. 293 B CGI) a effectivement relevé les seuils, mais les nouveaux montants applicables à compter du 1er juin 2025 sont 37 500 € (base) et 41 250 € (tolérance) pour les prestations de services, et 85 000 € / 93 500 € pour les livraisons. Le code stocke les bons chiffres pour les services MAIS le groupe 'vente' utilise SEUILS.tva[g] avec g = 'vente', or SEUILS.tva n'a que deux clés : 'vente' et 'service'. Pour les activités 'service_bic', 'bnc', 'cipav', le groupe est 'service' → correct. Pour 'vente' → 85 000 / 93 500 → correct. Le seul risque est si un tiers groupe est ajouté sans la clé correspondante (accès silencieux à undefined). Ce n'est pas bloquant en l'état, mais la source loi_2025_1044 pointe vers un JORF ID qui doit être vérifié ; l'URL semble plausible mais n'est pas vérifiable ici avec certitude.",
      "correction": "Confirmer que l'URL Légifrance est exacte. Ajouter un garde-fou dans bilan() : si SEUILS.tva[g] est undefined, lever une erreur explicite plutôt que de propager NaN."
    },
    {
      "ou": "pays/fr.js — PENALITE_DECLARATION_OUBLIEE = 6010 (60,10 €)",
      "probleme": "La pénalité pour déclaration Urssaf manquante chez l'auto-entrepreneur est forfaitaire mais son montant exact (souvent cité comme 52 € ou 1,5 % du plafond mensuel de la Sécurité sociale) doit être vérifié pour 2026. 60,10 € n'est pas un montant que je retrouve dans les textes avec certitude ; la source citée (obligations_comptables) est une page générale, pas un texte réglementaire précis.",
      "correction": "Vérifier le montant sur autoentrepreneur.urssaf.fr ou dans le décret fixant les pénalités (art. R. 133-30-5 du CSS, à vérifier). Si incertain, afficher « jusqu'à X € » ou « pénalité possible » sans chiffre précis, pour ne pas induire en erreur."
    },
    {
      "ou": "controles.js — lettre 'relance', article cité : « L441-10 du Code de commerce »",
      "probleme": "L'article L. 441-10 du Code de commerce concerne les délais de paiement (plafonds). Les pénalités de retard sont prévues à l'article L. 441-6 (devenu L. 441-10 après recodification en 2019). Depuis la recodification, les pénalités sont à l'article L. 441-10 al. 1 et l'indemnité forfaitaire à l'article L. 441-10 al. 4. Cependant citer cet article dans une lettre de relance adressée à un professionnel est pertinent, mais il faut s'assurer que la numérotation en vigueur au 5/12/2026 n'a pas changé. Je ne peux pas l'affirmer avec certitude, donc signaler le risque.",
      "correction": "Vérifier la numérotation en vigueur sur Légifrance au 5/12/2026. Si confirmée, OK ; sinon corriger. Ajouter en note dans la lettre : « vérifiez la numérotation en vigueur »."
    }
  ],
  "a_corriger": [
    {
      "ou": "pays/fr.js — ACTIVITES.service_bic.taux = 2120 (21,20 %) et bnc.taux = 2560 (25,60 %) et cipav.taux = 2320 (23,20 %)",
      "probleme": "Les taux micro-social 2026 ont été modifiés. Pour les BIC services, le taux 2026 est généralement cité à 21,20 % ; pour les BNC (hors Cipav), 23,20 % ou 24,60 % selon les sources ; pour Cipav, 23,20 %. Je ne peux pas confirmer 25,60 % pour BNC avec certitude au 5/12/2026. Une erreur de taux génère des alertes fausses (contrôle urssaf_cotisation_fausse) et de mauvaises provisions.",
      "correction": "Vérifier les taux 2026 sur autoentrepreneur.urssaf.fr (page taux_bnc_urssaf citée) et corriger. Afficher la date de mise à jour dans l'UI."
    },
    {
      "ou": "pays/fr.js — ACTIVITES.vente.taux = 1230 (12,30 %)",
      "probleme": "Le taux micro-social pour la vente de marchandises 2026 est couramment cité à 12,30 %, ce qui paraît plausible, mais doit être confirmé sur la source officielle. La source citée (taux_micro_social → entreprendre.service-public.fr/vosdroits/F37353) est appropriée.",
      "correction": "Confirmer sur la source ; si juste, annoter OK. Sinon corriger."
    },
    {
      "ou": "controles.js — info 'facture_electronique' : « réception obligatoire depuis le 1er septembre 2026 » et « émission obligatoire à partir du 1er septembre 2027 »",
      "probleme": "Les dates de déploiement de la facturation électronique obligatoire ont été reportées plusieurs fois. Au 5/12/2026, la date de réception obligatoire pour toutes les entreprises (1er septembre 2026) et l'obligation d'émission (1er septembre 2027 pour les PME/micro) semblent conformes au calendrier issu de l'ordonnance de 2021 et des reports successifs, mais je ne peux pas le confirmer avec certitude pour le 5/12/2026 sans connaître d'éventuels nouveaux reports en 2025-2026.",
      "correction": "Vérifier sur impots.gouv.fr ou économie.gouv.fr que ces dates n'ont pas été à nouveau reportées. Si incertain, formuler « à partir du [date], sauf nouveau report » et citer la source."
    },
    {
      "ou": "pays/fr.js — SEUILS.micro.vente = 20 310 000 c (203 100 €) et service = 8 360 000 c (83 600 €)",
      "probleme": "Ces seuils pour 2026-2028 (203 100 € vente, 83 600 € services) correspondent aux chiffres annoncés après revalorisation. Ils paraissent plausibles au regard des sources citées, mais la source seuils_micro renvoie vers une actualité service-public.fr dont l'URL exacte ne peut être vérifiée ici. Un montant erroné générerait des fausses alertes de dépassement.",
      "correction": "Confirmer sur entreprendre.service-public.fr et autoentrepreneur.urssaf.fr. Si confirmés, OK."
    },
    {
      "ou": "pays/fr.js — RETARD.plancher = 825 (8,25 %) et indemnite = 4000 (40 €)",
      "probleme": "L'indemnité forfaitaire de 40 € est bien fixée par décret (D. 441-5 C.com.) et stable. Le taux plancher (3 fois le taux d'intérêt légal) n'est pas 8,25 % en valeur fixe : il varie chaque année. 8,25 % semble être une valeur 2024/2025 ; pour 2026 il faut vérifier la publication au JO. Ce chiffre est utilisé dans les affichages mais pas dans les calculs (calculs utilisent taux_penalites) — risque d'information erronée si affiché.",
      "correction": "Vérifier le taux d'intérêt légal 2026 publié au JO et recalculer le plancher. Ou ne pas afficher ce chiffre mais renvoyer vers le site de la Banque de France."
    },
    {
      "ou": "pays/fr.js — RETARD.delai_max_jours = 60 et mention des 45 jours fin de mois dans controles.js",
      "probleme": "La règle L. 441-10 C.com. prévoit bien 60 jours calendaires à compter de la date d'émission de la facture, ou 45 jours fin de mois. Le code ne détecte que le dépassement des 60 jours calendaires et ignore l'alternative 45 jours fin de mois, qui peut être plus restrictive. Un délai de 58 jours calendaires peut dépasser 45 jours fin de mois : faux négatif possible.",
      "correction": "Ajouter dans le contrôle delai_excessif le calcul en « 45 jours fin de mois » et prendre le plus favorable des deux plafonds pour l'alerte."
    },
    {
      "ou": "controles.js — compte_dedie : niveau 'info', texte « Plus de 10 000 € encaissés cette année »",
      "probleme": "L'obligation de compte dédié (art. L. 613-10 C.com.) s'applique si le CA dépasse 10 000 € pendant deux années civiles consécutives. Le code détecte correctement le seuil annuel courant (SEUILS.compte_dedie) mais le message dit seulement « cette année » sans vérifier si l'année précédente était aussi au-dessus. L'utilisateur peut croire être obligé alors qu'il ne l'est peut-être pas encore (première année de dépassement).",
      "correction": "Passer en paramètre le CA de l'année N-1 et n'afficher l'alerte « compte obligatoire » que si les deux années sont au-dessus de 10 000 €. Pour la première année, afficher : « si ce seuil est à nouveau atteint l'an prochain, un compte dédié sera obligatoire »."
    },
    {
      "ou": "controles.js — seuil_tva : texte « vous facturerez la TVA à partir du 1er janvier prochain »",
      "probleme": "La règle exacte (art. 293 B CGI après loi 2025-1044) est que si le CA de l'année N dépasse le seuil de base (ex. 37 500 €) sans dépasser le seuil majoré (41 250 €), la franchise continue s'applique jusqu'au 31 décembre N ; la TVA est due à compter du 1er janvier N+1. C'est ce que dit le texte, donc c'est correct. Mais le texte devrait aussi préciser que si le seuil majoré est franchi en cours d'année N, la TVA est due immédiatement (dès le jour du dépassement), ce que le code gère bien dans seuil_tva/anomalie. Le message du cas 'verifier' (seuil_base atteint) est donc exact mais incomplet : il devrait rappeler de surveiller le seuil majoré en temps réel.",
      "correction": "Ajouter dans le texte du cas 'verifier' : « Attention : si vous franchissez [seuil majoré] en cours d'année, la TVA sera due immédiatement, sans délai. »"
    },
    {
      "ou": "moteur.js — attendu() pour type 'urssaf' : fin = 25 jours",
      "probleme": "La fenêtre de rapprochement de 25 jours pour un prélèvement Urssaf semble arbitraire et pourrait manquer des prélèvements effectués en décalage (ex. rejet puis nouveau prélèvement). Ce n'est pas une erreur de droit mais un risque de faux négatif (impayé Urssaf non détecté).",
      "correction": "Élargir à 45 jours ou documenter la logique dans un commentaire."
    }
  ],
  "ok": [
    "MENTIONS : la liste des mentions obligatoires (SIREN, EI, numéro de facture, date, désignation, total, art. 293 B CGI, échéance, pénalités, indemnité 40 €) est conforme à l'article L. 441-9 C.com. et aux textes sur les micro-entrepreneurs.",
    "ECHEANCES_FIXES : CFE au 15 décembre 2026 et dépôt 1447-C-SD au 31 décembre pour les créations de l'année sont corrects (source cfe_2026 citée de façon appropriée).",
    "CFE exonération l'année de création (contrôle cfe_creation) : règle exacte, niveau anomalie approprié.",
    "Délai de paiement 60 jours entre professionnels : règle exacte (L. 441-10 C.com.), niveau anomalie approprié pour le dépassement.",
    "Doublon de numéro de facture → anomalie : correct en droit (numérotation continue et chronologique obligatoire, art. L. 441-9 C.com.).",
    "Faux RIB → anomalie avec lettre de vérification avant paiement : conseil conforme aux recommandations Cybermalveillance.gouv.fr, source correcte.",
    "Arnaque annuaire → anomalie, renvoi vers SignalConso : correct et approprié, source DGCCRF citée.",
    "TVA facturée en franchise → anomalie avec conseil de facture rectificative et reversement : correct en droit.",
    "Versement libératoire (vl) correctement séparé des cotisations sociales dans cotisations() et dans les affichages.",
    "Franchise TVA art. 293 B CGI : mention obligatoire correctement conditionnée à profil.franchise et absence de TVA sur la facture.",
    "Lettre 'annuaire' : ton non-agressif, conseil de ne pas payer et de signaler sur signal.conso.gouv.fr — approprié.",
    "CSV recettes : structure conforme aux obligations du livre des recettes (date, client, référence, mode de règlement, montant) ; sous-totaux trimestriels utiles."
  ],
  "avis_global": "Le code est globalement sérieux : les règles de droit (TVA, délais, mentions, CFE, Urssaf) sont bien structurées et les sources citées sont pertinentes. Quatre points méritent correction urgente avant mise en production : (1) le taux des pénalités de retard (12,40 %) et le taux plancher doivent être vérifiés pour le 2e semestre 2026 — un chiffre faux génère des lettres de relance erronées ; (2) le montant de la pénalité Urssaf (60,10 €) doit être sourçé précisément ; (3) les taux micro-social BNC (25,60 %) doivent être confirmés pour 2026 — une erreur déclenche de fausses alertes de mauvais calcul de cotisations ; (4) les dates de la facturation électronique doivent être vérifiées (risque de report non pris en compte). Les autres points (compte dédié sur deux ans, 45 jours fin de mois, message seuil TVA incomplet) sont des améliorations importantes pour éviter de fausses alertes ou des omissions, mais ne constituent pas des erreurs de droit graves. Aucun conseil dangereux n'a été détecté ; le ton et les niveaux d'alerte sont globalement appropriés."
}
```