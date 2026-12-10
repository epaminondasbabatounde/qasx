#!/usr/bin/env python3
"""Régénère data.js à partir de donnees/carte_classes_sportives.xlsx.

Usage (depuis le dossier du projet) :
    pip install openpyxl
    python3 outils/generer_data.py [chemin/vers/fichier.xlsx]
"""
import json
import sys
import unicodedata
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "donnees" / "carte_classes_sportives.xlsx"
OUT = ROOT / "data.js"


def slug(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
    return "-".join("".join(c if c.isalnum() else " " for c in s).split())


def rows(wb, name):
    ws = wb[name]
    it = ws.iter_rows(values_only=True)
    head = [str(h).strip() if h else "" for h in next(it)]
    for r in it:
        if not any(v not in (None, "") for v in r):
            continue
        yield {h: ("" if v is None else (v.strip() if isinstance(v, str) else v)) for h, v in zip(head, r)}


def main():
    wb = load_workbook(SRC, data_only=True)
    errors = []

    deps = [{"nom": r["Département"], "couleur": r["Couleur"] or "#555555",
             "zone": r["Zone (proposition)"], "groupe": r["Groupe FBBB"],
             "ancre": r.get("Ancre des associations sans commune", "")} for r in rows(wb, "Départements")]
    dep_names = {d["nom"] for d in deps}
    groupes = {}
    for d in deps:
        groupes.setdefault(d["groupe"], []).append(d["nom"])

    communes = {}
    for r in rows(wb, "Communes"):
        if r["Département"] not in dep_names:
            errors.append(f"Communes : département inconnu « {r['Département']} » ({r['Commune']})")
            continue
        try:
            lat, lon = float(r["Latitude"]), float(r["Longitude"])
        except (TypeError, ValueError):
            errors.append(f"Communes : coordonnées invalides pour {r['Commune']}")
            continue
        cid = slug(r["Commune"])
        communes[cid] = {"id": cid, "nom": r["Commune"], "departement": r["Département"],
                         "division": r["Département"], "coords": [round(lat, 5), round(lon, 5)],
                         "precision": r["Précision"] or "centre de commune", "ceg": [], "associations": []}

    for r in rows(wb, "Classes sportives"):
        cid = slug(r["Commune"])
        if cid not in communes:
            errors.append(f"Classes sportives : commune « {r['Commune']} » absente de l'onglet Communes ({r['Établissement']})")
            continue
        communes[cid]["ceg"].append({"nom": r["Établissement"], "statut": r["Statut"] or "Non renseigné",
                                     "remarque": r["Remarque"]})

    sans_donnee = {}
    for r in rows(wb, "Communes sans donnée"):
        sans_donnee[r["Département"]] = [c.strip() for c in str(r["Communes (séparées par des virgules)"]).split(",") if c.strip()]

    non_localisees = {}
    total_assoc = 0
    for r in rows(wb, "Associations"):
        total_assoc += 1
        a = {"nom": r["Association"], "groupe": r["Groupe FBBB"], "fiabilite": r["Fiabilité localisation"],
             "remarque": r["Remarque"]}
        if r["Groupe FBBB"] not in groupes:
            errors.append(f"Associations : groupe FBBB inconnu « {r['Groupe FBBB']} » ({r['Association']})")
        cid = slug(r["Commune (si connue)"]) if r["Commune (si connue)"] else ""
        if cid and cid in communes:
            communes[cid]["associations"].append(a)
        else:
            if cid:
                errors.append(f"Associations : commune « {r['Commune (si connue)']} » absente de l'onglet Communes ({r['Association']})")
            non_localisees.setdefault(r["Groupe FBBB"], []).append(a)

    recos = []
    for r in rows(wb, "Recommandations"):
        cid = slug(r["Commune centre"])
        if cid not in communes:
            errors.append(f"Recommandations : commune « {r['Commune centre']} » absente de l'onglet Communes")
            continue
        recos.append({"departement": r["Département"], "commune": cid, "intitule": r["Intitulé"], "motif": r["Motif"]})

    ancres = {}
    for d in deps:
        if d["ancre"] and d["groupe"] not in ancres:
            aid = slug(d["ancre"])
            if aid in communes:
                ancres[d["groupe"]] = aid
            else:
                errors.append(f"Départements : ancre « {d['ancre']} » absente de l'onglet Communes")
    for g in non_localisees:
        if g not in ancres:
            errors.append(f"Départements : aucune ancre pour le groupe {g} (associations sans commune non affichées)")
        else:
            communes[ancres[g]]["sansCommune"] = non_localisees[g]

    villes = [c for c in communes.values() if c["ceg"] or c["associations"] or c.get("sansCommune")]
    for c in villes:
        c.setdefault("sansCommune", [])
        c["stats"] = {"classes sportives": len(c["ceg"]), "associations": len(c["associations"])}

    js = "/* Fichier généré par outils/generer_data.py — ne pas modifier à la main :\n" \
         " * modifier donnees/carte_classes_sportives.xlsx puis relancer le script. */\n"
    for name, val in [("TSIMAP_DIVISIONS", deps), ("TSIMAP_GROUPES_FBBB", groupes), ("TSIMAP_VILLES", villes),
                      ("TSIMAP_SANS_DONNEE", sans_donnee), ("TSIMAP_ASSOC_NON_LOCALISEES", non_localisees),
                      ("TSIMAP_RECO_MANUELLES", recos), ("TSIMAP_ANCRES", ancres)]:
        js += f"window.{name} = {json.dumps(val, ensure_ascii=False, indent=1)};\n"
    OUT.write_text(js, encoding="utf-8")

    n_ceg = sum(len(c["ceg"]) for c in villes)
    print(f"data.js généré : {len(villes)} communes, {n_ceg} classes sportives, {total_assoc} associations "
          f"({total_assoc - sum(len(v) for v in non_localisees.values())} localisées).")
    if errors:
        print("\nÀ corriger dans le fichier Excel :")
        for e in errors:
            print(" -", e)
        sys.exit(1)


if __name__ == "__main__":
    main()
