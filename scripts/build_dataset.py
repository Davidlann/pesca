"""
Combina los tramos sincronizados (data/synced/*.json) y los catálogos manuales
(data/manual_ccaa_2026/*.json) en el dataset final de producción:
  - public/data/tramos_2026.geojson
  - public/data/meta_2026.json

Uso:
  python scripts/build_dataset.py --year 2026
"""
from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import sys
import urllib.parse
from typing import Any

from date_parser import parse_spanish_date, simplify_geometry

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYNCED_DIR = os.path.join(ROOT, "data", "synced")
HOLIDAYS_PATH = os.path.join(ROOT, "data", "holidays.json")
OUT_DIR = os.path.join(ROOT, "public", "data")


def resolve_manual_feature(feat: dict[str, Any], year: int) -> dict[str, Any] | None:
    geom, centroid = simplify_geometry(feat.get("geometry"), tolerance=0.0002)
    if not geom or not centroid:
        return None
    props = dict(feat.get("properties") or {})
    resolved_periods = []
    for p in props.get("periods", []):
        pr = dict(p)
        # Allow relative expressions like "Tercer domingo de marzo" or explicit YYYY-MM-DD
        s_expr = pr.pop("startExpr", None) or pr.get("startDate")
        e_expr = pr.pop("endExpr", None) or pr.get("endDate")
        d1 = parse_spanish_date(s_expr, year)
        d2 = parse_spanish_date(e_expr, year)
        if d1 and d2:
            pr["startDate"] = d1
            pr["endDate"] = d2
            resolved_periods.append(pr)
    props["periods"] = resolved_periods
    props["centroid"] = centroid
    props.setdefault("sourceType", "catalogo_base_2026")
    return {"type": "Feature", "geometry": geom, "properties": props}


def main() -> int:
    parser = argparse.ArgumentParser(description="Construye tramos_<year>.geojson y meta_<year>.json")
    parser.add_argument("--year", type=int, default=2026)
    args = parser.parse_args()
    year = args.year

    manual_dir = os.path.join(ROOT, "data", f"manual_ccaa_{year}")
    if not os.path.isdir(manual_dir):
        manual_dir = os.path.join(ROOT, "data", "manual_ccaa_2026")

    ccaa_meta_path = os.path.join(ROOT, "data", f"ccaa_meta_{year}.json")
    if not os.path.isfile(ccaa_meta_path):
        ccaa_meta_path = os.path.join(ROOT, "data", "ccaa_meta_2026.json")

    with open(ccaa_meta_path, "r", encoding="utf-8") as fh:
        ccaa_meta: list[dict[str, Any]] = json.load(fh)
    with open(HOLIDAYS_PATH, "r", encoding="utf-8") as fh:
        holidays_doc = json.load(fh)

    all_features: list[dict[str, Any]] = []

    # 1. Synced official GIS datasets
    for p in sorted(glob.glob(os.path.join(SYNCED_DIR, "*.json"))):
        with open(p, "r", encoding="utf-8") as fh:
            items = json.load(fh)
            all_features.extend(items)
            print(f"Cargado GIS sincronizado: {os.path.basename(p)} ({len(items)} tramos)")

    # 2. Manual curated CCAA datasets
    for p in sorted(glob.glob(os.path.join(manual_dir, "*.json"))):
        with open(p, "r", encoding="utf-8") as fh:
            doc = json.load(fh)
            items = doc.get("features", doc) if isinstance(doc, dict) else doc
            count = 0
            for f in items:
                rf = resolve_manual_feature(f, year)
                if rf:
                    all_features.append(rf)
                    count += 1
            print(f"Cargado catálogo CCAA: {os.path.basename(p)} ({count} tramos)")

    # Aggregate counts & enrich official source metadata
    meta_by_id = {c["id"]: c for c in ccaa_meta}
    counts_by_ccaa: dict[str, int] = {}
    trout_by_ccaa: dict[str, int] = {}
    for f in all_features:
        pr = f["properties"]
        cid = pr["ccaaId"]
        c_meta = meta_by_id.get(cid, {})
        pr.setdefault("sourceDocument", c_meta.get("normativa2026", ""))

        if cid == "castilla_y_leon":
            pr["sourceName"] = "IDECyL WFS · Junta de Castilla y León (pesca_cyl_tramos_v)"
            pr["sourceRawUrl"] = "https://medioambiente.jcyl.es/web/es/caza-pesca/mapas-pesca.html"
            pr["officialInfoUrl"] = "https://www.pescacastillayleon.es/visor/"
            pr["permitUrl"] = "https://www.pescacastillayleon.es/peticion-permisos"
        elif cid == "navarra":
            pr["sourceName"] = "IDENA WFS · Gobierno de Navarra (CAZAPE_Lin_AgRegEsp · 2026)"
            pr["sourceRawUrl"] = "https://geoportal.navarra.es/es/idena"
        elif cid == "castilla_la_mancha":
            pr["sourceName"] = "ArcGIS Oficial JCCM · Consejería de Desarrollo Sostenible (Orden 20/2026)"
            pr["sourceRawUrl"] = "https://castillalamancha.maps.arcgis.com/apps/webappviewer/index.html"
            pr["officialInfoUrl"] = "https://www.castillalamancha.es/temas/medio-natural"
            pr["permitUrl"] = "https://www.castillalamancha.es/temas/medio-natural"
        elif cid == "madrid":
            pr["sourceName"] = "IDEM Madrid WFS + BOCM núm. 83 (Orden 815/2026)"
            pr["sourceRawUrl"] = "https://idem.comunidad.madrid/visor/?v=ambiental"
            pr["officialInfoUrl"] = "https://www.bocm.es/boletin/CM_Orden_BOCM/2026/04/09/BOCM-20260409-43.PDF"
        else:
            pr.setdefault("sourceName", f"Resumen orientativo {year} · Verificar en {c_meta.get('name', cid)}")
            pr["sourceRawUrl"] = c_meta.get("boletinUrl", pr.get("officialInfoUrl", ""))
            pr["officialInfoUrl"] = c_meta.get("boletinUrl", pr.get("officialInfoUrl", ""))
            pr["permitUrl"] = c_meta.get("permisosUrl", pr.get("permitUrl", ""))

        counts_by_ccaa[cid] = counts_by_ccaa.get(cid, 0) + 1
        if pr.get("isTroutWater"):
            trout_by_ccaa[cid] = trout_by_ccaa.get(cid, 0) + 1

    for c in ccaa_meta:
        c["stretchCount"] = counts_by_ccaa.get(c["id"], 0)
        c["troutCount"] = trout_by_ccaa.get(c["id"], 0)

    os.makedirs(OUT_DIR, exist_ok=True)
    geojson_out = os.path.join(OUT_DIR, f"tramos_{year}.geojson")
    meta_out = os.path.join(OUT_DIR, f"meta_{year}.json")

    with open(geojson_out, "w", encoding="utf-8") as fh:
        json.dump({"type": "FeatureCollection", "features": all_features}, fh, ensure_ascii=False, separators=(",", ":"))

    meta_payload = {
        "year": year,
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "totalStretches": len(all_features),
        "troutStretches": sum(1 for f in all_features if f["properties"].get("isTroutWater")),
        "holidays": holidays_doc.get("years", {}),
        "ccaa": ccaa_meta,
    }
    with open(meta_out, "w", encoding="utf-8") as fh:
        json.dump(meta_payload, fh, ensure_ascii=False, indent=2)

    size_mb = os.path.getsize(geojson_out) / (1024 * 1024)
    print(f"\nGenerado {geojson_out} ({len(all_features)} tramos, {size_mb:.2f} MB)")
    print(f"Generado {meta_out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
