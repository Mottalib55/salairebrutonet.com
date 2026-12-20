#!/usr/bin/env python3
"""
Tests du moteur brut → net et des chiffres cités sur l'accueil (RECETTE §17.4 et §22).

Lancement : npm test (ou python3 scripts/test_calcul.py depuis la racine du site).

Sources des cas chiffrés (relevées le 2026-10-31) :
  - taux salariaux 2026 : service-public.gouv.fr F2302 (vérifié le 1er janvier 2026) —
    vieillesse 6,90 % plafonnée + 0,40 % déplafonnée, Agirc-Arrco 3,15 % T1 / 8,64 % T2,
    CEG 0,86 % T1 / 1,08 % T2, CET 0,14 % au-delà du plafond, APEC 0,024 %,
    CSG 9,2 % (dont 2,4 % non déductible) et CRDS 0,5 % sur 98,25 % du brut,
    pas de cotisation chômage salariale depuis le 1er octobre 2018 ;
    taux Agirc-Arrco confirmés par reglementation.agirc-arrco.fr (cotisations 2026) ;
  - SMIC : service-public.gouv.fr F2300 (vérifié le 1er décembre 2026) — 1 897,35 € brut, 1 501,94 € net « à titre indicatif » ;
  - position INSEE : Insee Première n° 2132 (22/10/2026), figure 4, salaires mensuels nets
    EQTP du secteur privé en 2025, colonne Ensemble.
"""

import json
import os
import re
import shutil
import subprocess
import sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RACINE)

import calcul  # noqa: E402

echecs = []


def verifier(condition, message):
    if not condition:
        echecs.append(message)


# 1. Moteur Python (miroir de js/brut-net.js)
CAS = [
    # (brut mensuel, statut, net avant impôt attendu)
    (1897.35, "non-cadre", 1501.94),   # SMIC du 1er décembre 2026, net indicatif de service-public F2300
    (2500, "non-cadre", 1978.99),      # 2 500 × (1 − 11,31 % − 9,70 % × 98,25 %)
    (2500, "cadre", 1978.39),          # + APEC 0,024 %
    (3000, "non-cadre", 2374.79),
    (5000, "non-cadre", 3962.83),      # tranche 2 et CET au-delà de 4 005 €
    # Bornes de F2302 : CSG-CRDS sur 98,25 % jusqu'à 4 PASS (16 020 €) puis 100 % ;
    # tranche 2 (Agirc-Arrco 8,64 %, CEG 1,08 %, CET 0,14 %) jusqu'à 8 PASS (32 040 €)
    (16000, "non-cadre", 12785.90),    # sous 4 PASS : abattement de 1,75 % sur tout le brut
    (16100, "non-cadre", 12865.97),    # 80 € au-delà de 4 PASS soumis à 9,70 % sans abattement
    (32000, "non-cadre", 25592.33),    # sous 8 PASS : tranche 2 sur 27 995 €
    (32100, "non-cadre", 25678.29),    # tranche 2 plafonnée à 28 035 € (7 PASS)
]
for brut, statut, attendu in CAS:
    net = calcul.calculer_brut_vers_net(brut, statut)["net_avant_impot"]
    verifier(abs(net - attendu) < 0.005, f"calcul.py : {brut} € {statut} → {net} (attendu {attendu})")

detail, _ = calcul.calculer_cotisations_salariales(2500, "non-cadre")
verifier(not any("hômage" in k for k in detail), "calcul.py : aucune cotisation chômage salariale ne doit exister")

# 2. Moteur JavaScript servi aux visiteurs : mêmes résultats que calcul.py
node = shutil.which("node")
if node:
    script = (
        "const fs=require('fs');eval(fs.readFileSync(process.argv[1],'utf8')+"
        "';globalThis.f=calculerBrutVersNet;');"
        "const cas=JSON.parse(process.argv[2]);"
        "console.log(JSON.stringify(cas.map(c=>f(c[0],c[1],1,{}).netAvantImpot)));"
    )
    sortie = subprocess.run(
        [node, "-e", script, os.path.join(RACINE, "js", "brut-net.js"), json.dumps(CAS)],
        capture_output=True, text=True, check=True,
    ).stdout
    for (brut, statut, attendu), net in zip(CAS, json.loads(sortie)):
        verifier(abs(net - attendu) < 0.005, f"js/brut-net.js : {brut} € {statut} → {net} (attendu {attendu})")
else:
    print("node absent : moteur JavaScript non testé")

# 2 bis. Plafond 2027 (4 075 €, arrêté du 18/11/2026, service-public A15386) : mêmes taux, seul le plafond change.
# 5 000 € : 70 € passent de la tranche 2 (9,72 % + CET) à la tranche 1 (10,91 % + CET), soit 0,83 € de net en moins.
CAS_2027 = [(3000, "non-cadre", 2374.79), (5000, "non-cadre", 3962.00)]
for brut, statut, attendu in CAS_2027:
    net = calcul.calculer_brut_vers_net(brut, statut, pss=calcul.PSS_MENSUEL_2027)["net_avant_impot"]
    verifier(abs(net - attendu) < 0.005, f"calcul.py 2027 : {brut} € {statut} → {net} (attendu {attendu})")
if node:
    script27 = script.replace("{}).netAvantImpot", "{pss:4075}).netAvantImpot")
    sortie = subprocess.run([node, "-e", script27, os.path.join(RACINE, "js", "brut-net.js"), json.dumps(CAS_2027)],
                            capture_output=True, text=True, check=True).stdout
    for (brut, statut, attendu), net in zip(CAS_2027, json.loads(sortie)):
        verifier(abs(net - attendu) < 0.005, f"js/brut-net.js 2027 : {brut} € {statut} → {net} (attendu {attendu})")

# 2 ter. Net d'une prime (/prime-brut-en-net/) : mêmes montants que le tableau de la page sous le plafond ;
# prime nulle → 0 ; le salaire ne change rien sous le plafond.
if node:
    cas_prime = [(1000, 2500, "non-cadre", 791.60), (500, 2500, "non-cadre", 395.80), (5000, 2500, "non-cadre", 3957.99),
                 (1000, 1250, "non-cadre", 791.60), (1000, 2500, "cadre", 791.36), (0, 2500, "non-cadre", 0), (1000, 0, "non-cadre", 791.60)]
    script_prime = ("const fs=require('fs');eval(fs.readFileSync(process.argv[1],'utf8')+';globalThis.f=calculerPrimeNette;');"
                    "console.log(JSON.stringify(JSON.parse(process.argv[2]).map(c=>f(c[0],c[1],c[2]))));")
    sortie = subprocess.run([node, "-e", script_prime, os.path.join(RACINE, "js", "brut-net.js"), json.dumps(cas_prime)],
                            capture_output=True, text=True, check=True).stdout
    for (prime, salaire, statut, attendu), net in zip(cas_prime, json.loads(sortie)):
        verifier(abs(net - attendu) < 0.015, f"calculerPrimeNette : prime {prime} €, salaire {salaire} € {statut} → {net} (attendu {attendu})")

# 2 quater. Bulletin sans et avec la prime (calculerFichePrime) : l'écart est la différence des deux bulletins,
# prime nulle → écart nul, taux de prélèvement nul puis non nul, changement de statut, mi-temps.
# Repère Urssaf (mon-entreprise.urssaf.fr, relevé le 2026-12-20, mutuelle par défaut des deux côtés) :
# non-cadre 2 500 € → 3 500 € : 2 748,65 − 1 957,05 = 791,60 € ; cadre : 2 742,72 − 1 952,82 = 789,90 €
# (l'Urssaf ajoute la CSG-CRDS sur la prévoyance cadre patronale, que ce moteur ne compte pas).
if node:
    cas_fiche = [(1000, 2500, "non-cadre", None), (1000, 2500, "non-cadre", 0), (1000, 2500, "non-cadre", 0.075),
                 (1000, 2500, "cadre", 0.075), (0, 2500, "non-cadre", 0.075), (1000, 1250, "non-cadre", 0.075),
                 (500, 1250, "non-cadre", None), (1000, 10000, "cadre", 0.2), (333.33, 2777.77, "cadre", 0.113)]
    script_fiche = ("const fs=require('fs');eval(fs.readFileSync(process.argv[1],'utf8')+';globalThis.f=calculerFichePrime;globalThis.p=calculerPrimeNette;');"
                    "console.log(JSON.stringify(JSON.parse(process.argv[2]).map(c=>[f(c[0],c[1],c[2],c[3]),p(c[0],c[1],c[2])])));")
    sortie = subprocess.run([node, "-e", script_fiche, os.path.join(RACINE, "js", "brut-net.js"), json.dumps(cas_fiche)],
                            capture_output=True, text=True, check=True).stdout
    fiches = json.loads(sortie)
    for (prime, salaire, statut, taux), (f, net_prime) in zip(cas_fiche, fiches):
        nom = f"calculerFichePrime({prime}, {salaire}, {statut}, {taux})"
        for cle, v in f["ecart"].items():
            if v is None:
                verifier(taux is None and cle in ("impot", "netApresImpot"), f"{nom} : {cle} vide alors qu'un taux est donné")
                continue
            verifier(abs(f["avec"][cle] - f["sans"][cle] - v) < 0.005, f"{nom} : écart {cle} {v} ≠ avec − sans")
        verifier(abs(f["ecart"]["net"] - net_prime) < 0.0101, f"{nom} : écart de net {f['ecart']['net']} ≠ calculerPrimeNette {net_prime}")
        for col in ("sans", "avec", "ecart"):
            verifier(abs(f[col]["brut"] - f[col]["cotisations"] - f[col]["net"]) < 0.005, f"{nom} : {col}, brut − cotisations ≠ net")
        verifier(abs(f["ecart"]["brut"] - prime) < 0.005, f"{nom} : écart de brut ≠ prime")
        if prime == 0:
            verifier(all(v in (0, None) for v in f["ecart"].values()), f"{nom} : prime nulle, écart non nul")
        if taux == 0:
            verifier(f["ecart"]["netApresImpot"] == f["ecart"]["net"], f"{nom} : taux nul, net après impôt ≠ net")
    verifier(fiches[0][0]["ecart"]["net"] == 791.60, "fiche : 1 000 € non-cadre → 791,60 € (tableau de la page et Urssaf)")
    verifier(fiches[2][0]["ecart"]["netApresImpot"] == 730.09, f"fiche : 1 000 € à 7,5 % → {fiches[2][0]['ecart']['netApresImpot']} (attendu 730,09 = 791,60 − 820,09 × 7,5 %)")
    verifier(fiches[3][0]["ecart"]["net"] == 791.36, "fiche : changement de statut, cadre → 791,36 €")
    verifier(fiches[5][0]["ecart"]["net"] == 791.60, "fiche : salaire à mi-temps, la prime n'est pas proratisée")
    verifier(fiches[6][0]["ecart"]["net"] == 395.80, "fiche : prime déjà réduite de moitié → 395,80 €")
    # Mêmes montants que les deux tableaux de la page (calcul.py arrondit aussi la cotisation, puis soustrait)
    page_prime = open(os.path.join(RACINE, "prime-brut-en-net", "index.html"), encoding="utf-8").read().replace("\u00a0", " ").replace("\u202f", " ")
    tableau = json.loads(subprocess.run([node, "-e", script_fiche, os.path.join(RACINE, "js", "brut-net.js"),
                                         json.dumps([(p, 2500, s, None) for s in ("non-cadre", "cadre") for p in (500, 1000, 2000, 5000)])],
                                        capture_output=True, text=True, check=True).stdout)
    for (f, _) in tableau:
        net = f"{f['ecart']['net']:,.2f}".replace(",", " ").replace(".", ",") + " €"
        verifier(f">{net}</td>" in page_prime, f"fiche : {net} absent des tableaux de la page")

# 3. Accueil : exemples cités = résultats du calculateur
accueil = open(os.path.join(RACINE, "index.html"), encoding="utf-8").read()
exemples = re.findall(r"<li><strong>(\d)[\u00a0\u202f ](\d{3})[\u00a0\u202f ]€ brut</strong>[\u00a0\u202f ]: environ (\d)[\u00a0\u202f ](\d{3})[\u00a0\u202f ]€ net</li>", accueil)
verifier(len(exemples) == 5, f"index.html : 5 exemples brut → net attendus, {len(exemples)} trouvés")
for b1, b2, n1, n2 in exemples:
    brut, net = int(b1 + b2), int(n1 + n2)
    calc = calcul.arrondi(calcul.calculer_brut_vers_net(brut, "non-cadre")["net_avant_impot"])
    verifier(net == calc, f"index.html : {brut} € brut annoncé {net} € net, le calculateur donne {calc:.0f} €")
verifier("22% pour un non-cadre" not in accueil and "25% pour un cadre" not in accueil,
         "index.html : taux forfaitaires 22 % / 25 % encore cités")

# 4. Accueil : déciles INSEE 2025 (Insee Première n° 2132, figure 4, Ensemble)
INSEE_2025 = [[10, 1519], [20, 1702], [30, 1861], [40, 2034], [50, 2238],
              [60, 2497], [70, 2850], [80, 3386], [90, 4441], [95, 5730], [99, 10552]]
m = re.search(r"var INSEE_PCT = (\[[\s\S]*?\]);", accueil)
verifier(m is not None, "index.html : tableau INSEE_PCT introuvable")
if m:
    verifier(json.loads(m.group(1)) == INSEE_2025, "index.html : INSEE_PCT différent des déciles INSEE 2025")

if echecs:
    print("\n".join("ÉCHEC " + e for e in echecs))
    sys.exit(1)
print(f"OK : {len(CAS)} cas du moteur (Python et JavaScript), exemples de l'accueil et déciles INSEE")
