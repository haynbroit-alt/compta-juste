"""Ouvre chaque source officielle (liste.tsv), vérifie le code HTTP et la présence de la phrase attendue (texte normalisé).
Les sites qui refusent les robots (403) sont vérifiés à part par lecture web (WebFetch) et notés dans verification_manuelle.json."""
import csv, html, json, re, subprocess, datetime, pathlib
P = pathlib.Path(__file__).parent; (P / "pages").mkdir(exist_ok=True)
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
def norm(s): s = html.unescape(re.sub(r"<[^>]+>", " ", s)); return re.sub(r"[\s\u00a0\u202f\u2009]+", " ", s)
out = []
manu = json.loads((P / "verification_manuelle.json").read_text()) if (P / "verification_manuelle.json").exists() else {}
for row in csv.reader(open(P / "liste.tsv"), delimiter="\t"):
    if not row: continue
    i, url, phrase = row
    r = subprocess.run(["curl", "-sL", "-A", UA, "-H", "Accept-Language: fr-FR,fr", "--max-time", "25", "-o", f"pages/{i}.html", "-w", "%{http_code}", url], cwd=P, capture_output=True, text=True)
    code = int(r.stdout or 0)
    try: txt = norm((P / "pages" / f"{i}.html").read_text(errors="ignore"))
    except Exception: txt = ""
    ok = code == 200 and phrase.lower() in txt.lower()
    e = dict(id=i, url=url, http=code, phrase=phrase, phrase_trouvee=phrase.lower() in txt.lower(), verifie=ok, methode="curl", le=datetime.datetime.now().astimezone().isoformat(timespec="seconds"))
    if not ok and i in manu: e.update(manu[i]); e["methode"] = "lecture web (le site refuse curl)"
    out.append(e); print(i, code, e["verifie"])
(P / "verification.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
print("vérifiées", sum(x["verifie"] for x in out), "/", len(out))
