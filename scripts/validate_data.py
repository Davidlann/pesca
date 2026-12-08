"""
Valida integridad, esquema, fechas y coordenadas del dataset generado para España.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "data")

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def check_coords(coords, geom_type: str) -> list[str]:
    errs = []
    pts = []
    if geom_type == "Point":
        pts = [coords]
    elif geom_type == "LineString":
        pts = coords
    elif geom_type == "MultiLineString":
        for line in coords:
            pts.extend(line)

    for pt in pts:
        lon, lat = pt[0], pt[1]
        if not (-10.0 <= lon <= 5.0 and 35.5 <= lat <= 44.2):
            errs.append(f"Coordenada fuera de España peninsular/Baleares: [{lon}, {lat}]")
            break
    return errs


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--year", type=int, default=2026)
    args = parser.parse_args()

    gj_path = os.path.join(OUT_DIR, f"tramos_{args.year}.geojson")
    meta_path = os.path.join(OUT_DIR, f"meta_{args.year}.json")

    if not os.path.isfile(gj_path) or not os.path.isfile(meta_path):
        print("ERROR: Faltan archivos generados en public/data/")
        return 1

    with open(gj_path, "r", encoding="utf-8") as fh:
        gj = json.load(fh)
    with open(meta_path, "r", encoding="utf-8") as fh:
        meta = json.load(fh)

    valid_ccaa = {c["id"] for c in meta["ccaa"]}
    errors: list[str] = []
    by_ccaa: dict[str, int] = {}
    by_cat: dict[str, int] = {}

    feats = gj.get("features", [])
    if not feats:
        errors.append("Dataset vacío (0 tramos).")

    for i, feat in enumerate(feats):
        p = feat.get("properties") or {}
        g = feat.get("geometry") or {}
        if p.get("ccaaId") not in valid_ccaa:
            errors.append(f"Feature {i} ({p.get('id')}): ccaaId inválido '{p.get('ccaaId')}'")
        if not p.get("name"):
            errors.append(f"Feature {i} ({p.get('id')}): falta name")
        for pr in p.get("periods", []):
            if not DATE_RE.match(pr.get("startDate", "")) or not DATE_RE.match(pr.get("endDate", "")):
                errors.append(f"Feature {i} ({p.get('id')}): fecha inválida {pr}")
        errors.extend(check_coords(g.get("coordinates", []), g.get("type", "")))
        by_ccaa[p.get("ccaaId", "?")] = by_ccaa.get(p.get("ccaaId", "?"), 0) + 1
        by_cat[p.get("category", "?")] = by_cat.get(p.get("category", "?"), 0) + 1

    print(f"Total tramos: {len(feats)}")
    print("Desglose por CCAA:")
    for k, v in sorted(by_ccaa.items(), key=lambda x: -x[1]):
        print(f"  {k:24s} -> {v}")
    print("Desglose por categoría:")
    for k, v in sorted(by_cat.items(), key=lambda x: -x[1]):
        print(f"  {k:24s} -> {v}")

    if errors:
        print(f"\nERRORES ({len(errors)}):")
        for e in errors[:20]:
            print(" -", e)
        return 1

    print("\nVALIDACIÓN OK: 0 errores.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
