"""Construit public/exemple/papiers-exemple.zip à partir du lot synthétique (fictif) tests/lot/fichiers/."""
import zipfile, os
H = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(H, "../tests/lot/fichiers"); OUT = os.path.join(H, "../public/exemple/papiers-exemple.zip")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in sorted(os.listdir(SRC)): z.write(os.path.join(SRC, f), f)
print(OUT, os.path.getsize(OUT))
