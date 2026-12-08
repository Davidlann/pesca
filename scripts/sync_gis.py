"""
Sincroniza las capas oficiales WFS / ArcGIS FeatureServer de las Comunidades Autónomas
con datos vectoriales abiertos en España (Castilla y León, Navarra y Castilla-La Mancha).

Uso:
  python scripts/sync_gis.py --year 2026
  python scripts/sync_gis.py --year 2026 --only cyl,navarra
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from typing import Any

from date_parser import (
    parse_cyl_weekdays,
    parse_navarra_periods,
    parse_spanish_date,
    simplify_geometry,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYNCED_DIR = os.path.join(ROOT, "data", "synced")


def fetch_json(url: str, timeout: int = 45) -> dict[str, Any]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "PescaMapaEspana/1.0 (+https://pescamapa.local)",
            "Accept": "application/json, application/geo+json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def clean_str(val: Any) -> str:
    if val is None:
        return ""
    s = str(val).strip()
    return "" if s.lower() in {"null", "none", "-"} else s


def to_num(val: Any) -> float | None:
    if val is None or val == "":
        return None
    try:
        n = float(val)
        return n if n > 0 else None
    except (ValueError, TypeError):
        return None


def to_int(val: Any) -> int | None:
    n = to_num(val)
    return int(round(n)) if n is not None else None


# ---------------------------------------------------------------------------
# 1. CASTILLA Y LEÓN (IDECyL WFS - pesca:pesca_cyl_tramos_v)
# ---------------------------------------------------------------------------
def sync_cyl(year: int) -> list[dict[str, Any]]:
    print("Sincronizando Castilla y León (IDECyL WFS)...")
    url = (
        "https://idecyl.jcyl.es/geoserver/pesca/wfs"
        "?service=WFS&version=2.0.0&request=GetFeature"
        "&typeNames=pesca:pesca_cyl_tramos_v"
        "&outputFormat=application/json&srsName=EPSG:4326"
    )
    raw = fetch_json(url, timeout=90)
    features_out: list[dict[str, Any]] = []

    cat_map = {
        "AAL": ("libre", "Aguas de Acceso Libre (AAL)", False, "libre"),
        "AAL_E": ("libre_excepcion", "Libre con Excepción de Fechas (AAL_E)", False, "libre"),
        "ARE": ("are", "Aguas en Régimen Especial (ARE)", False, "libre"),
        "AREC": ("arec", "Régimen Especial Controlado (AREC)", True, "arec"),
        "EDS": ("eds", "Escenario Deportivo Social (EDS)", True, "eds"),
        "COTOP": ("coto", "Coto de Pesca", True, "coto"),
        "APP": ("privado", "Aguas de Pesca Privadas", True, "privado"),
        "REFUG": ("refugio", "Refugio de Pesca", True, "prohibido"),
    }

    for idx, feat in enumerate(raw.get("features", [])):
        p = feat.get("properties") or {}
        geom, centroid = simplify_geometry(feat.get("geometry"))
        if not geom or not centroid:
            continue

        carfo = clean_str(p.get("carfo")).upper() or "AAL"
        cat, cat_label, needs_permit, permit_type = cat_map.get(
            carfo, ("libre", clean_str(p.get("categoria")) or "Aguas de Pesca", False, "libre")
        )

        raw_mod = clean_str(p.get("modalidad")).lower()
        if cat in {"refugio", "vedado"} or "vedado" in raw_mod:
            modality = "vedado"
        elif "sin muerte" in raw_mod:
            modality = "sin_muerte"
        elif "con muerte" in raw_mod:
            modality = "con_muerte"
        elif "mixto" in raw_mod:
            modality = "mixto"
        else:
            modality = "sin_muerte"

        if cat == "coto" and modality == "sin_muerte":
            cat = "coto_sin_muerte"

        periods: list[dict[str, Any]] = []
        for p_idx, (fi, ff, dsm_k, dcm_k) in enumerate(
            [
                ("per1_pec_i", "per1_pec_f", "dp1_pec_sm", "dp1_pec_cm"),
                ("per2_pec_i", "per2_pec_f", "dp2_pec_sm", "dp2_pec_cm"),
            ],
            start=1,
        ):
            s_raw = clean_str(p.get(fi))
            e_raw = clean_str(p.get(ff))
            d1 = parse_spanish_date(s_raw, year)
            d2 = parse_spanish_date(e_raw, year)
            if not d1 or not d2:
                continue

            days_sm, hol_sm = parse_cyl_weekdays(p.get(dsm_k))
            days_cm, hol_cm = parse_cyl_weekdays(p.get(dcm_k))

            # Fallback if WFS leaves weekdays empty on open stream
            if not days_sm and not days_cm and modality != "vedado":
                if modality == "sin_muerte":
                    days_sm, hol_sm = [0, 1, 2, 3, 4, 5, 6], True
                elif modality == "con_muerte":
                    days_cm, hol_cm = [0, 1, 2, 3, 4, 5, 6], True

            if days_sm and days_cm:
                p_mod = "mixto"
            elif days_cm:
                p_mod = "con_muerte"
            else:
                p_mod = "sin_muerte"

            periods.append(
                {
                    "label": f"Periodo {p_idx}" if p_idx > 1 or p.get("per2_pec_i") else "Periodo general",
                    "startDate": d1,
                    "endDate": d2,
                    "modality": p_mod,
                    "allowedDaysSM": days_sm,
                    "holidaysSM": hol_sm,
                    "allowedDaysCM": days_cm,
                    "holidaysCM": hol_cm,
                    "rawPeriod": f"{s_raw} - {e_raw}",
                }
            )

        if carfo == "AREC":
            permit_info = "Requiere pase de control gratuito (cupo diario) en la web de la Junta de CyL."
        elif carfo == "EDS":
            permit_info = "Requiere pase de control gratuito (disponible salvo días con competición oficial)."
        elif carfo == "COTOP":
            n_per = clean_str(p.get("n_per_dia_"))
            permit_info = f"Coto con permiso diario de pago{f' ({n_per} permisos/día)' if n_per and n_per != '0' else ''}."
        elif carfo == "REFUG":
            permit_info = "Pesca totalmente prohibida todo el año."
        elif carfo == "APP":
            permit_info = "Aguas privadas: requiere autorización del titular."
        else:
            permit_info = "Acceso libre: basta con licencia de CyL o Licencia Interautonómica."

        code = clean_str(p.get("codigo")) or f"CYL-{idx}"
        name = clean_str(p.get("nombr_tram")) or clean_str(p.get("etiqueta")) or clean_str(p.get("rio_mas_a"))
        river = clean_str(p.get("rio_mas_a")) or name

        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": f"cyl-{code}-{idx}",
                    "code": code,
                    "name": name,
                    "river": river,
                    "ccaaId": "castilla_y_leon",
                    "ccaaName": "Castilla y León",
                    "province": clean_str(p.get("provincia")),
                    "basin": clean_str(p.get("cuenca")),
                    "category": cat,
                    "categoryCode": carfo,
                    "categoryLabel": cat_label,
                    "isTroutWater": clean_str(p.get("truchera")).lower() == "aguas trucheras",
                    "modality": modality,
                    "needsPermit": needs_permit,
                    "permitType": permit_type,
                    "permitInfo": permit_info,
                    "permitUrl": "https://www.pescacastillayleon.es/peticion-permisos",
                    "minSizeCm": to_int(p.get("truch_cm")),
                    "dailyQuota": to_int(p.get("truch_cup_")),
                    "baits": clean_str(p.get("cebos")),
                    "baitsSM": clean_str(p.get("cebos_sm")),
                    "upperLimit": clean_str(p.get("lim_superi")),
                    "lowerLimit": clean_str(p.get("lim_inferi")),
                    "lengthKm": round(float(p["long_km"]), 2) if to_num(p.get("long_km")) else None,
                    "periods": periods,
                    "notes": clean_str(p.get("otras_limi")),
                    "sourceType": "gis_oficial",
                    "officialInfoUrl": clean_str(p.get("inf_adic")) or "https://www.pescacastillayleon.es/visor/",
                    "centroid": centroid,
                },
            }
        )

    print(f"  -> Castilla y León: {len(features_out)} tramos válidos")
    return features_out


# ---------------------------------------------------------------------------
# 2. NAVARRA (IDENA WFS - IDENA:CAZAPE_Lin_AgRegEsp)
# ---------------------------------------------------------------------------
def sync_navarra(year: int) -> list[dict[str, Any]]:
    print("Sincronizando Navarra (IDENA WFS)...")
    url = (
        "https://idena.navarra.es/ogc/wfs"
        "?service=WFS&version=2.0.0&request=GetFeature"
        "&typeNames=IDENA:CAZAPE_Lin_AgRegEsp"
        "&outputFormat=application/json&srsName=EPSG:4326"
    )
    raw = fetch_json(url, timeout=90)
    features_out: list[dict[str, Any]] = []

    for idx, feat in enumerate(raw.get("features", [])):
        p = feat.get("properties") or {}
        geom, centroid = simplify_geometry(feat.get("geometry"))
        if not geom or not centroid:
            continue

        iduso = clean_str(p.get("IDUSO")).upper()
        tramo = clean_str(p.get("TRAMO"))
        region = clean_str(p.get("REGION"))
        talla = clean_str(p.get("TALLA")).lower()
        per_txt = clean_str(p.get("PERIODOHAB"))
        perm_txt = clean_str(p.get("PERMISPASE"))

        is_trout = any(k in region.lower() for k in ["salmonícola", "salmonero"]) or any(
            k in clean_str(p.get("AUTOCTONO")).lower() for k in ["trucha"]
        )

        # Categoría y permisos
        if "/VP" in iduso or "/VT" in iduso or "vedado" in tramo.lower():
            cat = "vedado"
            cat_label = "Tramo Vedado"
            modality = "vedado"
            needs_permit = True
            permit_type = "prohibido"
        elif "CIT" in iduso or "intensivo" in tramo.lower():
            cat = "coto_intensivo"
            cat_label = "Coto Intensivo de Trucha"
            modality = "sin_muerte" if ("cy" in iduso.lower() or "captura y suelta" in talla) else "con_muerte"
            needs_permit = True
            permit_type = "coto"
        elif "CNT" in iduso or "coto natural" in tramo.lower():
            cat = "coto_sin_muerte" if "cy" in iduso.lower() or "captura y suelta" in talla else "coto"
            cat_label = "Coto Natural de Trucha"
            modality = "sin_muerte" if "cy" in iduso.lower() or "captura y suelta" in talla else "mixto"
            needs_permit = True
            permit_type = "coto"
        elif "EDP" in iduso or "EFP" in iduso or "escenario" in tramo.lower():
            cat = "eds"
            cat_label = "Escenario Deportivo de Pesca"
            modality = "sin_muerte"
            needs_permit = True
            permit_type = "eds"
        elif "APP" in iduso or "privad" in tramo.lower():
            cat = "privado"
            cat_label = "Aguas de Pesca Privada"
            modality = "sin_muerte" if "captura y suelta" in talla else "mixto"
            needs_permit = True
            permit_type = "privado"
        else:
            cat = "libre"
            cat_label = clean_str(p.get("USO")) or "Aguas de Pesca Libre"
            modality = "sin_muerte" if ("captura y suelta" in talla or "no procede" in talla) else "mixto"
            needs_permit = "necesario permiso" in perm_txt.lower() or "pase" in perm_txt.lower()
            permit_type = "pase_control" if needs_permit else "libre"

        periods = (
            []
            if modality == "vedado"
            else parse_navarra_periods(per_txt, year, modality, clean_str(p.get("DIASHABIL")))
        )
        if len(periods) > 1 and len({pr["modality"] for pr in periods}) > 1:
            modality = "mixto"

        # Extract URL from PERMISPASE if present
        perm_url = "https://administracionelectronica.navarra.es/permisospesca/default.aspx"
        if "http" in perm_txt:
            for tok in perm_txt.split():
                if tok.startswith("http"):
                    perm_url = tok
                    break

        min_cm = None
        if "cm" in talla:
            import re

            m_cm = re.search(r"(\d{2})\s*cm", talla)
            if m_cm:
                min_cm = int(m_cm.group(1))

        feat_id = clean_str(p.get("FEATURE")) or str(idx)
        rio = clean_str(p.get("RIO")) or clean_str(p.get("CUENCAPERM")) or "Río de Navarra"
        name = f"{rio} · {tramo}" if tramo and tramo.lower() not in rio.lower() else rio

        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": f"nav-{feat_id}-{idx}",
                    "code": iduso or f"NAV-{feat_id}",
                    "name": name,
                    "river": rio,
                    "ccaaId": "navarra",
                    "ccaaName": "Navarra",
                    "province": "Navarra",
                    "basin": clean_str(p.get("CUENCAPERM")) or "Ebro / Cantábrica",
                    "category": cat,
                    "categoryCode": iduso or "NAV",
                    "categoryLabel": cat_label,
                    "isTroutWater": is_trout,
                    "modality": modality,
                    "needsPermit": needs_permit,
                    "permitType": permit_type,
                    "permitInfo": perm_txt or ("Licencia de Navarra" if not needs_permit else "Permiso / pase diario en Navarra"),
                    "permitUrl": perm_url,
                    "minSizeCm": min_cm,
                    "dailyQuota": None,
                    "baits": clean_str(p.get("ANZUYCEBO")),
                    "baitsSM": clean_str(p.get("ANZUYCEBO")),
                    "upperLimit": clean_str(p.get("TRAMO")),
                    "lowerLimit": clean_str(p.get("REGION")),
                    "lengthKm": round(float(p["GEOM_LONG"]) / 1000.0, 2) if to_num(p.get("GEOM_LONG")) else None,
                    "periods": periods,
                    "notes": clean_str(p.get("INFORMACIO")),
                    "sourceType": "gis_oficial",
                    "officialInfoUrl": "https://www.navarra.es/es/tramites/on/-/line/licencia-de-pesca",
                    "centroid": centroid,
                },
            }
        )

    print(f"  -> Navarra: {len(features_out)} tramos válidos")
    return features_out


# ---------------------------------------------------------------------------
# 3. CASTILLA-LA MANCHA (ArcGIS REST JCCM)
# ---------------------------------------------------------------------------
def _fetch_arcgis_layer(base_url: str, layer_id: int) -> list[dict[str, Any]]:
    all_feats: list[dict[str, Any]] = []
    offset = 0
    page_size = 500
    while True:
        q = urllib.parse.urlencode(
            {
                "where": "1=1",
                "outFields": "*",
                "outSR": "4326",
                "f": "geojson",
                "resultOffset": offset,
                "resultRecordCount": page_size,
            }
        )
        data = fetch_json(f"{base_url}/{layer_id}/query?{q}", timeout=45)
        batch = data.get("features", [])
        all_feats.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size
    return all_feats


CLM_PROV = {"AB": "Albacete", "CR": "Ciudad Real", "CU": "Cuenca", "GU": "Guadalajara", "TO": "Toledo",
            "02": "Albacete", "13": "Ciudad Real", "16": "Cuenca", "19": "Guadalajara", "45": "Toledo"}


def _format_clm_prov(prov_raw: str) -> str:
    s = clean_str(prov_raw)
    if not s:
        return "Castilla-La Mancha"
    parts = [CLM_PROV.get(part.strip().upper(), part.strip()) for part in s.split("/") if part.strip()]
    return " / ".join(parts) if parts else "Castilla-La Mancha"


def _split_clm_limits(limits_raw: str) -> tuple[str, str]:
    s = clean_str(limits_raw)
    if not s:
        return "", ""
    if " / " in s:
        a, b = s.split(" / ", 1)
        return a.strip(), b.strip()
    if s.count("/") == 1:
        a, b = s.split("/", 1)
        return a.strip(), b.strip()
    return s, ""


def _infer_clm_basin(masa: str) -> str:
    m = clean_str(masa).lower()
    if any(
        k in m
        for k in (
            "tajo",
            "cabrillas",
            "escabas",
            "cuervo",
            "jarama",
            "dulce",
            "gallo",
            "henares",
            "sorbe",
            "guadiela",
            "lozoya",
            "tajuña",
            "alberche",
            "tiétar",
            "tietar",
        )
    ):
        return "Tajo"
    if any(k in m for k in ("júcar", "jucar", "cabriel", "rincón de uña", "rincon de una", "laguna de uña", "almansa", "trabaque")):
        return "Júcar"
    if any(k in m for k in ("mundo", "segura", "tus", "zumeta")):
        return "Segura"
    if "guadalimar" in m:
        return "Guadalquivir"
    if any(k in m for k in ("guadiana", "guadalmez", "zújar", "zujar", "bullaque")):
        return "Guadiana"
    return ""


def _parse_clm_weekdays(days_text: str | None) -> tuple[list[int], bool]:
    import re

    s = clean_str(days_text).lower()
    if not s or s == "todos":
        return [0, 1, 2, 3, 4, 5, 6], True

    day_word_map = {
        "lunes": 1,
        "martes": 2,
        "miércoles": 3,
        "miercoles": 3,
        "jueves": 4,
        "viernes": 5,
        "sábado": 6,
        "sabado": 6,
        "domingo": 0,
    }
    letter_map = {"l": 1, "m": 2, "x": 3, "j": 4, "v": 5, "s": 6, "d": 0}

    if "excepto" in s:
        allowed = {0, 1, 2, 3, 4, 5, 6}
        part = s.split("excepto", 1)[1]
        part_clean = re.sub(r"\b(si|no|f|festivo|festivos|y)\b", " ", part)
        for word, wd in day_word_map.items():
            if word in part_clean:
                allowed.discard(wd)
        for tok in re.findall(r"\b[lmxjvsd]\b", part_clean):
            allowed.discard(letter_map[tok])
        return sorted(allowed), True

    allowed_set: set[int] = set()
    for word, wd in day_word_map.items():
        if word in s:
            allowed_set.add(wd)
    for tok in re.findall(r"\b[lmxjvsd]\b", s):
        allowed_set.add(letter_map[tok])
    hol = bool(re.search(r"\b(f|festivo|festivos)\b", s))
    if not allowed_set:
        return [0, 1, 2, 3, 4, 5, 6], True
    return sorted(allowed_set), hol


def _parse_clm_period(text: str | None, year: int, default_mod: str, days_text: str | None) -> list[dict[str, Any]]:
    s = clean_str(text).lower()
    days_all, hol = _parse_clm_weekdays(days_text)

    if not s or "todo el año" in s:
        return [
            {
                "label": "Todo el año",
                "startDate": f"{year}-01-01",
                "endDate": f"{year}-12-31",
                "modality": default_mod,
                "allowedDaysSM": days_all if default_mod != "con_muerte" else [],
                "holidaysSM": hol if default_mod != "con_muerte" else False,
                "allowedDaysCM": days_all if default_mod != "sin_muerte" else [],
                "holidaysCM": hol if default_mod != "sin_muerte" else False,
                "rawPeriod": text or "Todo el año",
            }
        ]

    import re

    m = re.search(r"(\d{1,2}\s+(?:de\s+)?[a-záéíóú]+)\s+(?:a|al|-)\s+(\d{1,2}\s+(?:de\s+)?[a-záéíóú]+)", s)
    if m:
        d1 = parse_spanish_date(m.group(1), year)
        d2 = parse_spanish_date(m.group(2), year)
        if d1 and d2:
            return [
                {
                    "label": "Periodo 2026",
                    "startDate": d1,
                    "endDate": d2,
                    "modality": default_mod,
                    "allowedDaysSM": days_all if default_mod != "con_muerte" else [],
                    "holidaysSM": hol if default_mod != "con_muerte" else False,
                    "allowedDaysCM": days_all if default_mod != "sin_muerte" else [],
                    "holidaysCM": hol if default_mod != "sin_muerte" else False,
                    "rawPeriod": text or "",
                }
            ]
    return []


def sync_clm(year: int) -> list[dict[str, Any]]:
    print("Sincronizando Castilla-La Mancha (ArcGIS JCCM)...")
    base = "https://services-eu1.arcgis.com/LVA9E9zjh6QfM7Mo/arcgis/rest/services"
    features_out: list[dict[str, Any]] = []

    def add_feature(
        feat: dict[str, Any],
        uid: str,
        code: str,
        name: str,
        river: str,
        prov_raw: str,
        basin: str,
        cat: str,
        cat_code: str,
        cat_label: str,
        is_trout: bool,
        mod: str,
        needs_permit: bool,
        permit_type: str,
        permit_info: str,
        baits: str,
        limits: str,
        length_m: float | None,
        periods: list[dict[str, Any]],
        notes: str = "",
    ) -> None:
        tol = 0.00008 if cat in ("vedado", "refugio") else 0.0004
        geom, centroid = simplify_geometry(feat.get("geometry"), tolerance=tol)
        if not geom or not centroid:
            return
        prov = _format_clm_prov(prov_raw)
        up_lim, low_lim = _split_clm_limits(limits)
        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": f"clm-{uid}",
                    "code": code,
                    "name": name,
                    "river": river,
                    "ccaaId": "castilla_la_mancha",
                    "ccaaName": "Castilla-La Mancha",
                    "province": prov,
                    "basin": basin,
                    "category": cat,
                    "categoryCode": cat_code,
                    "categoryLabel": cat_label,
                    "isTroutWater": is_trout,
                    "modality": mod,
                    "needsPermit": needs_permit,
                    "permitType": permit_type,
                    "permitInfo": permit_info,
                    "permitUrl": "https://cazaypesca.castillalamancha.es/licencias",
                    "minSizeCm": None,
                    "dailyQuota": 0 if mod == "sin_muerte" else None,
                    "baits": baits,
                    "baitsSM": baits,
                    "upperLimit": up_lim,
                    "lowerLimit": low_lim,
                    "lengthKm": round(length_m / 1000.0, 2) if length_m else None,
                    "periods": periods,
                    "notes": notes,
                    "sourceType": "gis_oficial",
                    "officialInfoUrl": "https://experience.arcgis.com/experience/3a66fd47d1db4310b6ef286dc94047c5",
                    "centroid": centroid,
                },
            }
        )

    # 1. Aguas trucheras (Orden 20/2026: Baja montaña 1 abr-30 sep, Alta montaña 1 may-15 oct, siempre sin muerte)
    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/aguas_trucheras/FeatureServer", 1)):
        p = f.get("properties") or {}
        alta = "ALTA" in clean_str(p.get("ALTA_BAJA")).upper()
        d1 = f"{year}-05-01" if alta else f"{year}-04-01"
        d2 = f"{year}-10-15" if alta else f"{year}-09-30"
        eje = clean_str(p.get("EJE_PRINCI"))
        aff = clean_str(p.get("AFLUENTE"))
        tipo = clean_str(p.get("TIPO")).upper()
        tramo_tipo = clean_str(p.get("TRAMO"))
        if tipo == "AFLUENTE" and aff:
            river = aff
            name = aff
            notes = f"Afluente de {eje}" + (f" · {tramo_tipo}" if tramo_tipo else "") if (eje and eje != aff) else tramo_tipo
        else:
            river = eje or aff or "Río truchero CLM"
            name = river
            notes = tramo_tipo
        add_feature(
            f,
            f"at-{p.get('FID', i)}",
            f"AT-{p.get('ID_TRAMO', i)}",
            name,
            river,
            clean_str(p.get("PROV")),
            clean_str(p.get("CUENCA")),
            "libre",
            "AT-AM" if alta else "AT-BM",
            "Aguas Trucheras · Alta Montaña" if alta else "Aguas Trucheras · Baja Montaña",
            True,
            "sin_muerte",
            False,
            "libre",
            "Acceso libre con licencia de Castilla-La Mancha o Licencia Interautonómica (Orden 20/2026: captura y suelta obligatoria).",
            clean_str(p.get("CEBOS")) or "Mosca artificial, cucharilla y señuelos con anzuelo único sin arponcillo",
            clean_str(p.get("LIMITES")),
            to_num(p.get("Shape__Length")),
            [
                {
                    "label": "Alta montaña" if alta else "Baja montaña",
                    "startDate": d1,
                    "endDate": d2,
                    "modality": "sin_muerte",
                    "allowedDaysSM": [0, 1, 2, 3, 4, 5, 6],
                    "holidaysSM": True,
                    "allowedDaysCM": [],
                    "holidaysCM": False,
                    "rawPeriod": f"{'1 mayo - 15 octubre' if alta else '1 abril - 30 septiembre'} (Orden 20/2026)",
                }
            ],
            notes,
        )

    # 2. Cotos especiales
    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/cotos_especiales_2025/FeatureServer", 2)):
        p = f.get("properties") or {}
        cupo = clean_str(p.get("Cupo")).lower()
        mod = "sin_muerte" if "sin muerte" in cupo else "mixto"
        esp = clean_str(p.get("Especie")).lower()
        nombre = clean_str(p.get("NOMBRE")) or "Coto Especial CLM"
        masa = clean_str(p.get("MASA_AGUA")) or nombre
        add_feature(
            f,
            f"ce-{i}",
            clean_str(p.get("CODIGO")) or f"CE-{i}",
            nombre,
            masa,
            clean_str(p.get("ID_PROV")),
            _infer_clm_basin(masa),
            "coto_sin_muerte" if mod == "sin_muerte" else "coto",
            "CE",
            "Coto Especial (CLM)",
            "trucha" in esp,
            mod,
            True,
            "coto",
            clean_str(p.get("Permisos")) or "Permiso de coto especial JCCM.",
            clean_str(p.get("Cebos")),
            clean_str(p.get("Limites")),
            to_num(p.get("LONGITUD")),
            _parse_clm_period(p.get("P_habil"), year, mod, p.get("Día_hábi")),
        )

    # 3. Cotos intensivos y repoblación sostenida
    for svc, cat_c, cat_l in [
        ("cotos_intensivos", "CI", "Coto Intensivo (CLM)"),
        ("cotos_repoblacion_sostenida_", "CRS", "Coto de Repoblación Sostenida (CLM)"),
    ]:
        for i, f in enumerate(_fetch_arcgis_layer(f"{base}/{svc}/FeatureServer", 2)):
            p = f.get("properties") or {}
            cupo = clean_str(p.get("Cupo")).lower()
            mod = "sin_muerte" if "sin muerte" in cupo else "con_muerte"
            masa = clean_str(p.get("MASA_AGUA")) or clean_str(p.get("NOMBRE"))
            add_feature(
                f,
                f"{cat_c.lower()}-{i}",
                clean_str(p.get("CODIGO")) or f"{cat_c}-{i}",
                clean_str(p.get("NOMBRE")) or masa or cat_l,
                masa,
                clean_str(p.get("ID_PROV")),
                _infer_clm_basin(masa),
                "coto_intensivo",
                cat_c,
                cat_l,
                "trucha" in clean_str(p.get("Especie")).lower() or True,
                mod,
                True,
                "coto",
                clean_str(p.get("Permiso")) or clean_str(p.get("Permisos")) or clean_str(p.get("Sociedad")) or "Requiere permiso diario de coto.",
                clean_str(p.get("Cebos")),
                clean_str(p.get("Limites")),
                to_num(p.get("LONGITUD")),
                _parse_clm_period(p.get("P_habil"), year, mod, p.get("Día_hábi") or p.get("D_a_habil")),
            )

    # 4. Tramos sin muerte (no trucheros / ciprínidos)
    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/tramos_pesca_sinmuerte_2025/FeatureServer", 2)):
        p = f.get("properties") or {}
        add_feature(
            f,
            f"tps-{i}",
            clean_str(p.get("CODIGO")) or f"TPS-{i}",
            clean_str(p.get("MASA_AGUA")) or "Tramo Sin Muerte CLM",
            clean_str(p.get("MASA_AGUA")),
            clean_str(p.get("PROV")),
            clean_str(p.get("CUENCA")),
            "libre",
            "TPS",
            "Tramo de Pesca Sin Muerte",
            False,
            "sin_muerte",
            False,
            "libre",
            "Acceso libre con licencia de CLM o Licencia Interautonómica en modalidad sin muerte.",
            "Cebos autorizados en pesca sin muerte",
            clean_str(p.get("LIMITES")),
            to_num(p.get("LONGITUD")),
            _parse_clm_period("Todo el año", year, "sin_muerte", "Todos"),
        )

    # 5. Escenarios deportivos
    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/escenarios_pesca_2025/FeatureServer", 1)):
        p = f.get("properties") or {}
        add_feature(
            f,
            f"ed-{i}",
            clean_str(p.get("Id")) or f"ED-{i}",
            f"{clean_str(p.get('Embalse_Canal'))} · {clean_str(p.get('Tramo'))}",
            clean_str(p.get("Embalse_Canal")),
            clean_str(p.get("Provincia")),
            "",
            "eds",
            "ED",
            "Escenario Deportivo de Pesca",
            False,
            "sin_muerte",
            True,
            "eds",
            "Uso preferente para competiciones y entrenamientos federados.",
            "Según reglamento del escenario",
            clean_str(p.get("Tramo")),
            to_num(p.get("Shape__Length")),
            _parse_clm_period("Todo el año", year, "sin_muerte", "Todos"),
        )

    # 6. Vedados y Refugios
    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/vedados_pesca/FeatureServer", 2)):
        p = f.get("properties") or {}
        add_feature(
            f,
            f"vd-{i}",
            clean_str(p.get("CODIGO")) or f"VD-{i}",
            f"Vedado · {clean_str(p.get('MASA_AGUA'))}",
            clean_str(p.get("MASA_AGUA")),
            clean_str(p.get("PROV")),
            clean_str(p.get("CUENCA")),
            "vedado",
            "VD",
            "Tramo Vedado",
            False,
            "vedado",
            True,
            "prohibido",
            "Pesca totalmente prohibida.",
            "",
            clean_str(p.get("LIMITES")),
            to_num(p.get("LONGITUD")),
            [],
            clean_str(p.get("Observ")),
        )

    for i, f in enumerate(_fetch_arcgis_layer(f"{base}/refugios_pesca_/FeatureServer", 0)):
        p = f.get("properties") or {}
        add_feature(
            f,
            f"rp-{i}",
            clean_str(p.get("CODIGO_RP")) or f"RP-{i}",
            f"Refugio · {clean_str(p.get('NOMBRE_RP') or p.get('RIO'))}",
            clean_str(p.get("RIO")),
            clean_str(p.get("PROV")),
            clean_str(p.get("CUENCA")),
            "refugio",
            "RP",
            "Refugio de Pesca",
            True,
            "vedado",
            True,
            "prohibido",
            "Pesca totalmente prohibida todo el año.",
            "",
            clean_str(p.get("LIMITES")),
            to_num(p.get("Long_m")),
            [],
            clean_str(p.get("TRAMO")),
        )

    print(f"  -> Castilla-La Mancha: {len(features_out)} tramos válidos")
    return features_out


# ---------------------------------------------------------------------------
# 4. COMUNIDAD DE MADRID (IDEM WFS + Orden 815/2026 BOCM)
# ---------------------------------------------------------------------------
def _mad_period(
    label: str,
    start_expr: str,
    end_expr: str,
    year: int,
    mod: str,
    days_sm: list[int],
    hol_sm: bool,
    days_cm: list[int],
    hol_cm: bool,
    raw: str,
) -> dict[str, Any]:
    return {
        "label": label,
        "startDate": parse_spanish_date(start_expr, year) or start_expr,
        "endDate": parse_spanish_date(end_expr, year) or end_expr,
        "modality": mod,
        "allowedDaysSM": days_sm,
        "holidaysSM": hol_sm,
        "allowedDaysCM": days_cm,
        "holidaysCM": hol_cm,
        "rawPeriod": raw,
    }


def sync_madrid(year: int) -> list[dict[str, Any]]:
    print("Sincronizando Comunidad de Madrid (IDEM WFS + BOCM 815/2026)...")
    base_wfs = (
        "https://idem.comunidad.madrid/geoidem/Zonas/wfs"
        "?service=WFS&version=2.0.0&request=GetFeature"
        "&outputFormat=application/json&srsName=EPSG:4326&typeNames="
    )
    bocm_pdf = "https://www.bocm.es/boletin/CM_Orden_BOCM/2026/04/09/BOCM-20260409-43.PDF"
    perm_cm = "https://www.comunidad.madrid/servicios/urbanismo-medio-ambiente/permisos-autorizaciones-pesca"
    perm_tpc = "https://www.comunidad.madrid/servicios/urbanismo-medio-ambiente/permisos-autorizaciones-pesca#panel-51981"

    # Reglas exactas BOCM Orden 815/2026 indexadas por DS_CODIGO de IDEM
    d_open_no_thu = [0, 1, 2, 3, 5, 6]
    d_open_no_tue = [0, 1, 3, 4, 5, 6]
    d_open_no_mon = [0, 2, 3, 4, 5, 6]
    d_open_all = [0, 1, 2, 3, 4, 5, 6]
    d_cm_no_mon_thu = [0, 2, 3, 5, 6]
    d_cm_no_tue_wed = [0, 1, 4, 5, 6]
    d_cm_no_mon_tue = [0, 3, 4, 5, 6]

    p_truchera_sm = _mad_period(
        "Temporada truchera (Orden 815/2026)",
        "Segundo domingo de marzo",
        "Tercer domingo de julio",
        year,
        "sin_muerte",
        d_open_no_thu,
        True,
        [],
        False,
        "2.º domingo de marzo - 3.er domingo de julio (jueves no festivos vedados; CyS)",
    )

    rules: dict[str, dict[str, Any]] = {
        "CANGO001": {
            "name": "Río Lozoya · Coto I Angostura",
            "river": "Río Lozoya",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "5 no rib. / 3 rib. permisos/día (Comunidad de Madrid).",
            "baits": "Cebos de CyS y cucharilla de un solo arpón sin muerte (una línea, 1 anzuelo).",
            "notes": "Excepción Anexo II.a: 1.er miércoles de mes captura con muerte de trucha común > 40 cm.",
            "periods": [
                _mad_period(
                    "Anexo II.a · Coto I Angostura",
                    "1 de mayo",
                    "Tercer domingo de julio",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de mayo - 3.er domingo de julio (jueves no festivos vedados)",
                )
            ],
        },
        "CRASC00": {
            "name": "Río Lozoya · Coto II Rascafría",
            "river": "Río Lozoya",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "8 no rib. / 3 rib. permisos/día (Comunidad de Madrid).",
            "baits": "Cebos de CyS y cucharilla de un solo arpón sin muerte (una línea, 1 anzuelo).",
            "notes": "Área recreativa «Las Presillas» vedada (Anexo VIII).",
            "periods": [
                _mad_period(
                    "Anexo II.a · Coto II Rascafría",
                    "1 de abril",
                    "Tercer domingo de julio",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de abril - 3.er domingo de julio (jueves no festivos vedados)",
                )
            ],
        },
        "CALAM001": {
            "name": "Río Lozoya · Coto III Alameda",
            "river": "Río Lozoya",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "No rib.: 9 LB / 15 FF; Rib.: 6 permisos/día (Comunidad de Madrid).",
            "baits": "Cebos de CyS y cucharilla de un solo arpón sin muerte (una línea, 1 anzuelo).",
            "notes": "El puente de Pinilla del Valle está vedado.",
            "periods": [p_truchera_sm],
        },
        "CPINI001": {
            "name": "Río Lozoya · Coto IV Embalse de Pinilla",
            "river": "Río Lozoya / Embalse de Pinilla",
            "cat": "coto",
            "mod": "mixto",
            "permitInfo": "No rib.: 125 LB / 225 FF; Rib.: 20 LB / 50 FF (Comunidad de Madrid).",
            "baits": "Según art. 23 zona truchera; 2 cañas/pescador y maíz permitido.",
            "notes": "Trucha común siempre CyS. Margen del Canal de Isabel II vedada.",
            "periods": [
                _mad_period(
                    "Periodo 1 (temporada truchera)",
                    "Segundo domingo de marzo",
                    "Tercer domingo de julio",
                    year,
                    "mixto",
                    d_open_no_thu,
                    True,
                    d_cm_no_mon_thu,
                    True,
                    "2.º dom. marzo - 3.er dom. julio (lunes CyS; jueves no festivos vedados)",
                ),
                _mad_period(
                    "Periodo 2 (resto temporada)",
                    "20 de julio",
                    "12 de octubre",
                    year,
                    "mixto",
                    d_open_no_thu,
                    True,
                    d_cm_no_mon_thu,
                    True,
                    "20 de julio - 12 de octubre (lunes CyS; jueves no festivos vedados)",
                ),
            ],
        },
        "CMOLH001": {
            "name": "Río Lozoya · Molino de la Horcajada Tramo I (Sin Muerte)",
            "river": "Río Lozoya",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "6/día CM + 22/día S.D.P. Valle Alto del Lozoya.",
            "permitUrl": "https://pescarenlozoya.es/",
            "baits": "Solo mosca artificial sin arponcillo.",
            "periods": [
                _mad_period(
                    "Anexo II.a · Tramo I",
                    "1 de marzo",
                    "31 de octubre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de marzo - 31 de octubre (jueves no festivos vedados; solo mosca)",
                )
            ],
        },
        "CMOLH002": {
            "name": "Río Lozoya · Molino de la Horcajada Tramo II (Intensivo)",
            "river": "Río Lozoya",
            "cat": "coto_intensivo",
            "mod": "mixto",
            "quota": 6,
            "permitInfo": "7 LB/13 FF CM + 25 LB/50 FF S.D.P. Valle Alto del Lozoya.",
            "permitUrl": "https://pescarenlozoya.es/",
            "baits": "Art. 23 zona truchera y cucharilla 1 arpón sin muerte (viernes solo CyS).",
            "periods": [
                _mad_period(
                    "Anexo II.a · Tramo II",
                    "1 de marzo",
                    "30 de noviembre",
                    year,
                    "mixto",
                    [5],
                    False,
                    [0, 1, 2, 3, 6],
                    True,
                    "1 de marzo - 30 de noviembre (jueves vedados; viernes CyS; cupo 6 arcoíris)",
                )
            ],
        },
        "CMOLH003": {
            "name": "Río Lozoya · Molino de la Horcajada Tramo III (Intensivo)",
            "river": "Río Lozoya",
            "cat": "coto_intensivo",
            "mod": "mixto",
            "quota": 6,
            "permitInfo": "7 LB/8 FF CM + 25 LB/30 FF S.D.P. Valle Alto del Lozoya.",
            "permitUrl": "https://pescarenlozoya.es/",
            "baits": "Art. 23 zona truchera y cucharilla 1 arpón sin muerte (viernes solo CyS).",
            "periods": [
                _mad_period(
                    "Anexo II.a · Tramo III",
                    "1 de marzo",
                    "30 de noviembre",
                    year,
                    "mixto",
                    [5],
                    False,
                    [0, 1, 2, 3, 6],
                    True,
                    "1 de marzo - 30 de noviembre (jueves vedados; viernes CyS; cupo 6 arcoíris)",
                )
            ],
        },
        "CJARO001": {
            "name": "Embalse de La Jarosa · Coto Consorciado",
            "river": "Embalse de La Jarosa",
            "cat": "coto",
            "mod": "mixto",
            "permitInfo": "13/día CM + 50/día Asoc. Pescadores La Jarosa.",
            "permitUrl": "https://pescalajarosa.es/",
            "baits": "Boilies naturales, maíz, lombriz y artificiales; obligatorio «hair»; 2 cañas.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_no_tue,
                    True,
                    d_cm_no_tue_wed,
                    True,
                    "Todo el año (martes no festivos vedados; miércoles CyS)",
                )
            ],
        },
        "CNAVL001": {
            "name": "Embalse de Navalmedio · Coto General",
            "river": "Embalse de Navalmedio",
            "cat": "coto",
            "mod": "mixto",
            "permitInfo": "35 permisos/día Comunidad de Madrid.",
            "baits": "Según art. 23 para zona truchera.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_no_tue,
                    True,
                    d_cm_no_tue_wed,
                    True,
                    "Todo el año (martes no festivos vedados; miércoles CyS)",
                )
            ],
        },
        "CNAVA001": {
            "name": "Embalse de Navacerrada · Coto General",
            "river": "Embalse de Navacerrada",
            "cat": "coto",
            "mod": "mixto",
            "permitInfo": "40 permisos/día Comunidad de Madrid.",
            "baits": "Según art. 23 para zona truchera.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_no_tue,
                    True,
                    d_cm_no_tue_wed,
                    True,
                    "Todo el año (martes no festivos vedados; miércoles CyS)",
                )
            ],
        },
        "CSMAc002": {
            "name": "Río Cofio · Sta. Mª de la Alameda I Tramo II",
            "river": "Río Cofio",
            "cat": "coto",
            "mod": "mixto",
            "permitInfo": "4/día CM + 14/día C.D.E. Sta. Mª de la Alameda.",
            "baits": "Según art. 23 para zona truchera.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_no_thu,
                    True,
                    d_cm_no_mon_thu,
                    True,
                    "Todo el año (lunes CyS; jueves no festivos vedados)",
                )
            ],
        },
        "CSMAa001": {
            "name": "Río Aceña · Sta. Mª de la Alameda II Tramo I",
            "river": "Río Aceña",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "2/día CM + 8/día C.D.E. Sta. Mª de la Alameda.",
            "baits": "Cebos definidos para «CyS».",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_tue,
                    True,
                    [],
                    False,
                    "Todo el año (CyS; martes no festivos vedados)",
                )
            ],
        },
        "CSMAa002": {
            "name": "Río Aceña · Sta. Mª de la Alameda II Tramo II (Intensivo)",
            "river": "Río Aceña",
            "cat": "coto_intensivo",
            "mod": "mixto",
            "quota": 4,
            "permitInfo": "10/día CM + 40/día C.D.E. Sta. Mª de la Alameda.",
            "baits": "Según art. 23 zona truchera (cupo 4 truchas arcoíris).",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_no_tue,
                    True,
                    d_cm_no_mon_tue,
                    True,
                    "Todo el año (lunes CyS; martes no festivos vedados)",
                )
            ],
        },
        "CSMAa003": {
            "name": "Río Aceña · Sta. Mª de la Alameda II Tramo III",
            "river": "Río Aceña",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "4/día CM + 16/día C.D.E. Sta. Mª de la Alameda.",
            "baits": "Art. 23 tramo CyS y cucharilla de un solo arpón sin muerte.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_tue,
                    True,
                    [],
                    False,
                    "Todo el año (CyS; martes no festivos vedados)",
                )
            ],
        },
        "CMIRA001": {
            "name": "Embalse de Miraflores · Coto Consorciado",
            "river": "Embalse de Miraflores",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "6/día CM + 24/día C.D.E. Miraflores de la Sierra.",
            "baits": "Según art. 23 para zona truchera (CyS).",
            "periods": [
                _mad_period(
                    "Anexo II.a · Miraflores",
                    "1 de marzo",
                    "30 de noviembre",
                    year,
                    "sin_muerte",
                    [0, 2, 3, 5, 6],
                    True,
                    [],
                    False,
                    "1 de marzo - 30 de noviembre (CyS; lunes y jueves no festivos vedados)",
                )
            ],
        },
        "CBARR001": {
            "name": "La Barranca · Embalse del Ejército del Aire",
            "river": "Presas de La Barranca",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "15 permisos/día CM (tramo único para ambos embalses).",
            "baits": "Art. 23 zona truchera/CyS y cucharilla 1 arpón sin muerte.",
            "periods": [
                _mad_period(
                    "Anexo II.a · La Barranca",
                    "1 de mayo",
                    "Tercer domingo de julio",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de mayo - 3.er domingo de julio (jueves no festivos vedados)",
                )
            ],
        },
        "CBARR002": {
            "name": "La Barranca · Embalse del Pueblo de Navacerrada",
            "river": "Presas de La Barranca",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "permitInfo": "15 permisos/día CM (tramo único para ambos embalses).",
            "baits": "Art. 23 zona truchera/CyS y cucharilla 1 arpón sin muerte.",
            "periods": [
                _mad_period(
                    "Anexo II.a · La Barranca",
                    "1 de mayo",
                    "Tercer domingo de julio",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de mayo - 3.er domingo de julio (jueves no festivos vedados)",
                )
            ],
        },
        "CSANT001": {
            "name": "Embalse de Santillana · Tramo A",
            "river": "Embalse de Santillana",
            "cat": "coto",
            "mod": "mixto",
            "trout": False,
            "permitInfo": "22/día CM + 90/día C.D.E. Santillana (tramo único A/B/C).",
            "permitUrl": "http://clubdepescasantillana.com/",
            "baits": "Todos los del art. 23 para aguas no trucheras (lunes CyS).",
            "notes": "Trucha común y barbo común vedados en este coto.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "mixto",
                    d_open_all,
                    True,
                    d_open_no_mon,
                    True,
                    "Todo el año (lunes CyS; trucha y barbo común vedados)",
                )
            ],
        },
        "CVELL001": {
            "name": "Embalse de El Vellón (Pedrezuela) · Tramo I",
            "river": "Embalse de Pedrezuela",
            "cat": "coto",
            "mod": "con_muerte",
            "trout": False,
            "permitInfo": "50 no rib. + 10 rib. CM + 240/día C.D.E. El Vellón.",
            "permitUrl": "https://clubdepescaelvellon.com/",
            "baits": "Todos los del art. 23 para aguas no trucheras. Solo orilla.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "con_muerte",
                    [],
                    False,
                    d_open_no_mon,
                    True,
                    "Todo el año (lunes no festivos vedados)",
                )
            ],
        },
        "CVALM001": {
            "name": "Embalse de Valmayor · Coto Consorciado",
            "river": "Embalse de Valmayor",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "trout": False,
            "permitInfo": "40 LB/60 FF CM + 160 LB/240 FF Fed. Madrileña de Pesca.",
            "permitUrl": "https://www.embalsedevalmayor.com/",
            "baits": "Todos los del art. 23 para aguas no trucheras (CyS).",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_mon,
                    True,
                    [],
                    False,
                    "Todo el año (CyS; lunes no festivos vedados)",
                )
            ],
        },
        "CFUEN001": {
            "name": "Río Tajo · Coto Fuentidueña de Tajo",
            "river": "Río Tajo",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "trout": False,
            "permitInfo": "4 LB/8 FF CM + 16 LB/32 FF C.D.E. Fuenticarp.",
            "permitUrl": "http://www.fuenticarp.es/",
            "baits": "Todos los del art. 23 para aguas no trucheras (CyS).",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_mon,
                    True,
                    [],
                    False,
                    "Todo el año (CyS; lunes no festivos vedados)",
                )
            ],
        },
        "CTAJOA001": {
            "name": "Río Tajo · Coto Aranjuez",
            "river": "Río Tajo",
            "cat": "coto_sin_muerte",
            "mod": "sin_muerte",
            "trout": False,
            "permitInfo": "15 LB/35 FF CM + 60 LB/130 FF Club Pesca Aranjuez.",
            "permitUrl": "https://www.pescaaranjuez.com/",
            "baits": "Todos los del art. 23 para aguas no trucheras (CyS).",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo II.a)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_mon,
                    True,
                    [],
                    False,
                    "Todo el año (CyS; lunes no festivos vedados)",
                )
            ],
        },
        # --- Tramos Libres CyS (Anexos IX y X) ---
        "CYSLO001": {
            "name": "Río Lozoya · Tramo Libre Sin Muerte (Rascafría - Oteruelo)",
            "river": "Río Lozoya",
            "cat": "libre",
            "catCode": "AAL-CyS",
            "catLabel": "Tramo Libre Sin Muerte (Anexos IX y X)",
            "mod": "sin_muerte",
            "needsPermit": False,
            "permitType": "libre",
            "permitInfo": "Acceso libre sin permiso diario: basta con licencia de Madrid o Interautonómica.",
            "baits": "Solo mosca artificial, ninfa o streamer con anzuelo sencillo sin arponcillo.",
            "periods": [p_truchera_sm],
        },
        "CYSRI001": {
            "name": "Embalse de Riosequillo · Tramo Libre Sin Muerte",
            "river": "Río Lozoya / Embalse de Riosequillo",
            "cat": "libre",
            "catCode": "AAL-CyS",
            "catLabel": "Tramo Libre Sin Muerte (Anexo IX.2)",
            "mod": "sin_muerte",
            "needsPermit": False,
            "permitType": "libre",
            "permitInfo": "Tramo libre sin permiso diario (licencia Madrid o Interautonómica).",
            "baits": "Hasta 2 cañas: art. 23.4, cucharilla 1 arpón sin muerte y maíz.",
            "periods": [
                _mad_period(
                    "Anexo IX.2 · Embalse libre",
                    "Segundo domingo de marzo",
                    "12 de octubre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "2.º dom. marzo - 12 de octubre (jueves no festivos vedados; CyS)",
                )
            ],
        },
        "CYSPU001": {
            "name": "Embalse de Puentes Viejas · Tramo Libre Sin Muerte",
            "river": "Río Lozoya / Embalse de Puentes Viejas",
            "cat": "libre",
            "catCode": "AAL-CyS",
            "catLabel": "Tramo Libre Sin Muerte (Anexo IX.2)",
            "mod": "sin_muerte",
            "needsPermit": False,
            "permitType": "libre",
            "permitInfo": "Tramo libre sin permiso diario (licencia Madrid o Interautonómica).",
            "baits": "Hasta 2 cañas: art. 23.4, cucharilla 1 arpón sin muerte y maíz.",
            "periods": [
                _mad_period(
                    "Anexo IX.2 · Embalse libre",
                    "Segundo domingo de marzo",
                    "12 de octubre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "2.º dom. marzo - 12 de octubre (jueves no festivos vedados; CyS)",
                )
            ],
        },
        "CYSVI001": {
            "name": "Embalse de El Villar · Tramo Libre Sin Muerte",
            "river": "Río Lozoya / Embalse de El Villar",
            "cat": "libre",
            "catCode": "AAL-CyS",
            "catLabel": "Tramo Libre Sin Muerte (Anexo IX.2)",
            "mod": "sin_muerte",
            "needsPermit": False,
            "permitType": "libre",
            "permitInfo": "Tramo libre sin permiso diario (licencia Madrid o Interautonómica).",
            "baits": "Hasta 2 cañas: art. 23.4, cucharilla 1 arpón sin muerte y maíz.",
            "periods": [
                _mad_period(
                    "Anexo IX.2 · Embalse libre",
                    "Segundo domingo de marzo",
                    "12 de octubre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "2.º dom. marzo - 12 de octubre (jueves no festivos vedados; CyS)",
                )
            ],
        },
        # --- Tramos de Pesca Controlada (Anexo III) ---
        "ZPCJAR002": {
            "name": "Río Jarama · TPC «Alto Jarama» (Montejo - La Hiruela)",
            "river": "Río Jarama",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "12 permisos/día GRATUITOS (Consejería). Obligatorio entregar resultados.",
            "baits": "Exclusivamente mosca artificial (CyS; vedado para cangrejos).",
            "periods": [
                _mad_period(
                    "Anexo III · TPC Alto Jarama",
                    "1 de mayo",
                    "Tercer domingo de julio",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de mayo - 3.er dom. julio (jueves no festivos vedados; solo mosca)",
                )
            ],
        },
        "ZPCLOZ001": {
            "name": "Río Lozoya · TPC «Patones I»",
            "river": "Río Lozoya",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "trout": True,
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "10 permisos/día GRATUITOS (Consejería). Obligatorio entregar resultados.",
            "baits": "Mosca artificial y cucharilla con anzuelo sencillo sin arponcillo.",
            "periods": [
                _mad_period(
                    "Anexo III · TPC Patones I",
                    "1 de abril",
                    "30 de septiembre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de abril - 30 de septiembre (jueves no festivos vedados)",
                )
            ],
        },
        "ZPCLOJ001": {
            "name": "Ríos Lozoya y Jarama · TPC «Patones II»",
            "river": "Río Lozoya / Jarama",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "trout": True,
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "15 permisos/día GRATUITOS (Consejería). Obligatorio entregar resultados.",
            "baits": "Mosca artificial y cucharilla con anzuelo sencillo sin arponcillo.",
            "periods": [
                _mad_period(
                    "Anexo III · TPC Patones II",
                    "1 de abril",
                    "30 de septiembre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de abril - 30 de septiembre (jueves no festivos vedados)",
                )
            ],
        },
        "ZPCJAR003": {
            "name": "Río Jarama · TPC «Torremocha»",
            "river": "Río Jarama",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "trout": True,
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "20 permisos/día GRATUITOS (Consejería). Obligatorio entregar resultados.",
            "baits": "Trucha (abr-sep): mosca/cucharilla; Ciprinícola (oct-mar): cebo vegetal sin arponcillo.",
            "periods": [
                _mad_period(
                    "Temporada truchera (mosca/cucharilla)",
                    "1 de abril",
                    "30 de septiembre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de abril - 30 de septiembre (jueves no festivos vedados)",
                ),
                _mad_period(
                    "Temporada ciprinícola (cebo vegetal)",
                    "1 de octubre",
                    "31 de marzo",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "1 de octubre - 31 de marzo (jueves no festivos vedados)",
                ),
            ],
        },
        "ZPCBER001": {
            "name": "Embalse de Las Berceas · TPC (Cercedilla)",
            "river": "Embalse de Las Berceas",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "5 permisos/día GRATUITOS (Consejería). Desinfectar aparejos.",
            "baits": "Mosca artificial y cucharilla de un solo arpón (prohibido cebo natural).",
            "periods": [
                _mad_period(
                    "Anexo III · TPC Las Berceas",
                    "Segundo domingo de marzo",
                    "30 de septiembre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "2.º dom. marzo - 30 de septiembre (jueves no festivos vedados)",
                )
            ],
        },
        "ZPCCOF001": {
            "name": "Río Cofio · TPC «Valdemaqueda»",
            "river": "Río Cofio",
            "cat": "tpc",
            "catCode": "TPC",
            "catLabel": "Tramo de Pesca Controlada (Anexo III)",
            "mod": "sin_muerte",
            "trout": False,
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "20 permisos/día GRATUITOS (Consejería). Obligatorio entregar resultados.",
            "baits": "Cebos art. 23 aguas ciprinícolas sobre anzuelo sencillo sin arponcillo.",
            "periods": [
                _mad_period(
                    "Todo el año (Anexo III)",
                    "1 de enero",
                    "31 de diciembre",
                    year,
                    "sin_muerte",
                    d_open_no_thu,
                    True,
                    [],
                    False,
                    "Todo el año (jueves no festivos vedados)",
                )
            ],
        },
        # --- Tramos de Pesca Experimental (Anexo IV) ---
        "ZPEPUEN001": {
            "name": "Río Lozoya · TPE I «Riosequillo / Puentes Viejas»",
            "river": "Río Lozoya",
            "cat": "tpe",
            "catCode": "TPE",
            "catLabel": "Tramo de Pesca Experimental (Anexo IV)",
            "mod": "sin_muerte",
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "Permiso GRATUITO: 1 no rib./día (Consejería) y 2 rib./día (Rte. El Andarrío, Buitrago).",
            "baits": "Solo mosca artificial y señuelos de una sola postura sin muerte.",
            "periods": [
                _mad_period(
                    "Anexo IV · TPE I (solo M, X y S)",
                    "Segundo domingo de marzo",
                    "12 de octubre",
                    year,
                    "sin_muerte",
                    [2, 3, 6],
                    False,
                    [],
                    False,
                    "2.º dom. marzo - 12 de octubre (SOLO martes, miércoles y sábados)",
                )
            ],
        },
        "ZPEHORC001": {
            "name": "Río Madarquillos · TPE II «Madarquillos»",
            "river": "Río Madarquillos",
            "cat": "tpe",
            "catCode": "TPE",
            "catLabel": "Tramo de Pesca Experimental (Anexo IV)",
            "mod": "sin_muerte",
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "Permiso GRATUITO: 2 no rib./día (Consejería) y 1 rib./día (Rte. El Andarrío, Buitrago).",
            "baits": "Solo mosca artificial y señuelos de una sola postura sin muerte.",
            "periods": [
                _mad_period(
                    "Anexo IV · TPE II (solo M, X y S)",
                    "Segundo domingo de marzo",
                    "12 de octubre",
                    year,
                    "sin_muerte",
                    [2, 3, 6],
                    False,
                    [],
                    False,
                    "2.º dom. marzo - 12 de octubre (SOLO martes, miércoles y sábados)",
                )
            ],
        },
        "ZPEMAN001": {
            "name": "Río Manzanares · TPE III «Manzanares»",
            "river": "Río Manzanares",
            "cat": "tpe",
            "catCode": "TPE",
            "catLabel": "Tramo de Pesca Experimental (Anexo IV)",
            "mod": "sin_muerte",
            "permitType": "pase_control",
            "permitUrl": perm_tpc,
            "permitInfo": "Permiso GRATUITO: 4/día CM + 5/día A.P.C.R.",
            "baits": "Caña con anzuelo sencillo, mosca artificial y cucharilla 1 arpón.",
            "periods": [
                _mad_period(
                    "Periodo 1 (primavera - 30 junio)",
                    "Segundo domingo de marzo",
                    "30 de junio",
                    year,
                    "sin_muerte",
                    [0, 2, 3, 5, 6],
                    True,
                    [],
                    False,
                    "2.º dom. marzo - 30 de junio (M, X, V, S, D y festivos)",
                ),
                _mad_period(
                    "Periodo 2 (otoño)",
                    "15 de septiembre",
                    "30 de octubre",
                    year,
                    "sin_muerte",
                    [0, 2, 3, 5, 6],
                    True,
                    [],
                    False,
                    "15 de septiembre - 30 de octubre (M, X, V, S, D y festivos)",
                ),
            ],
        },
    }
    # Alias para subtramos del mismo coto (Santillana B/C y El Vellón II/III)
    rules["CSANT002"] = {**rules["CSANT001"], "name": "Embalse de Santillana · Tramo B"}
    rules["CSANT003"] = {**rules["CSANT001"], "name": "Embalse de Santillana · Tramo C"}
    rules["CVELL002"] = {**rules["CVELL001"], "name": "Embalse de El Vellón (Pedrezuela) · Tramo II"}
    rules["CVELL003"] = {**rules["CVELL001"], "name": "Embalse de El Vellón (Pedrezuela) · Tramo III"}

    features_out: list[dict[str, Any]] = []

    def add_mad_feat(
        uid: str,
        code: str,
        name: str,
        river: str,
        basin: str,
        cat: str,
        cat_code: str,
        cat_label: str,
        is_trout: bool,
        mod: str,
        needs_permit: bool,
        permit_type: str,
        permit_info: str,
        permit_url: str,
        quota: int | None,
        baits: str,
        desc: str,
        acceso: str,
        length_km: float | None,
        periods: list[dict[str, Any]],
        geom: dict[str, Any],
        centroid: list[float],
        notes: str = "",
    ) -> None:
        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": uid,
                    "code": code,
                    "name": name,
                    "river": river,
                    "ccaaId": "madrid",
                    "ccaaName": "Comunidad de Madrid",
                    "province": "Madrid",
                    "basin": basin or "Tajo",
                    "category": cat,
                    "categoryCode": cat_code,
                    "categoryLabel": cat_label,
                    "isTroutWater": is_trout,
                    "modality": mod,
                    "needsPermit": needs_permit,
                    "permitType": permit_type,
                    "permitInfo": permit_info,
                    "permitUrl": permit_url,
                    "minSizeCm": None,
                    "dailyQuota": quota,
                    "baits": baits,
                    "baitsSM": baits if mod != "vedado" else "",
                    "upperLimit": desc,
                    "lowerLimit": acceso,
                    "lengthKm": round(length_km, 2) if length_km else None,
                    "periods": periods,
                    "notes": notes,
                    "sourceType": "gis_oficial",
                    "officialInfoUrl": bocm_pdf,
                    "centroid": centroid,
                },
            }
        )

    # 1-4. Cotos, CyS, TPC y TPE (con geometrías reales de IDEM WFS)
    layer_defs = [
        ("Zonas:IDEM_MA_PESCA_COTOS", "coto", "COTO", "Coto de Pesca (Anexo II.a)", True),
        ("Zonas:IDEM_MA_PESCA_CYS", "libre", "AAL-CyS", "Tramo Libre Sin Muerte (Anexos IX y X)", False),
        ("Zonas:IDEM_MA_PESCA_CONTROL", "tpc", "TPC", "Tramo de Pesca Controlada (Anexo III)", True),
        ("Zonas:IDEM_MA_PESCA_EXPERIM", "tpe", "TPE", "Tramo de Pesca Experimental (Anexo IV)", True),
    ]

    for layer, def_cat, def_code, def_label, def_perm in layer_defs:
        raw = fetch_json(base_wfs + layer, timeout=60)
        feats = raw.get("features", [])
        # Deduplicar TPE repetidos por código quedándonos con el de mayor longitud GIS
        if layer == "Zonas:IDEM_MA_PESCA_EXPERIM":
            best: dict[str, dict[str, Any]] = {}
            for f in feats:
                c = clean_str((f.get("properties") or {}).get("DS_CODIGO"))
                lg = float((f.get("properties") or {}).get("NM_LONGGIS") or 0)
                if c not in best or lg > float((best[c].get("properties") or {}).get("NM_LONGGIS") or 0):
                    best[c] = f
            feats = list(best.values())

        for idx, feat in enumerate(feats):
            p = feat.get("properties") or {}
            geom, centroid = simplify_geometry(feat.get("geometry"), tolerance=0.00015)
            if not geom or not centroid:
                continue
            code = clean_str(p.get("DS_CODIGO")) or f"MAD-{idx}"
            rule = rules.get(code, {})
            is_trout = rule.get("trout", clean_str(p.get("IT_TRUCHA")).upper() == "S")
            cat = rule.get("cat", def_cat)
            mod = rule.get("mod", "sin_muerte")
            periods = rule.get("periods")
            if periods is None:
                if layer == "Zonas:IDEM_MA_PESCA_CYS" and not is_trout:
                    periods = [
                        _mad_period(
                            "Todo el año (no truchero · Anexo X)",
                            "1 de enero",
                            "31 de diciembre",
                            year,
                            "sin_muerte",
                            d_open_all,
                            True,
                            [],
                            False,
                            "Todo el año (captura y suelta)",
                        )
                    ]
                else:
                    periods = [p_truchera_sm]

            add_mad_feat(
                f"mad-{code}-{idx}",
                code,
                rule.get("name") or clean_str(p.get("DS_NOMBRE")) or code,
                rule.get("river") or clean_str(p.get("DS_SUBCUENCA")) or "Comunidad de Madrid",
                clean_str(p.get("DS_CUENCA")) or "Tajo",
                cat,
                rule.get("catCode") or (def_code if cat != "coto_sin_muerte" else "COTO-SM"),
                rule.get("catLabel") or def_label,
                is_trout,
                mod,
                rule.get("needsPermit", def_perm),
                rule.get("permitType", "coto" if def_perm else "libre"),
                rule.get("permitInfo", "Consultar condiciones de acceso en Orden 815/2026."),
                rule.get("permitUrl", perm_cm),
                rule.get("quota", 0 if mod == "sin_muerte" else None),
                rule.get("baits", "Según art. 23 de la Orden 815/2026."),
                clean_str(p.get("DS_DESCRIPCION")),
                clean_str(p.get("DS_ACCESO")),
                to_num(p.get("NM_LONG")),
                periods,
                geom,
                centroid,
                rule.get("notes", ""),
            )

    # 5. Vedados oficiales (IDEM_MA_PESCA_VEDADOS)
    raw_ved = fetch_json(base_wfs + "Zonas:IDEM_MA_PESCA_VEDADOS", timeout=60)
    for idx, feat in enumerate(raw_ved.get("features", [])):
        p = feat.get("properties") or {}
        geom, centroid = simplify_geometry(feat.get("geometry"), tolerance=0.0002)
        if not geom or not centroid:
            continue
        code = clean_str(p.get("DS_CODIGO")) or f"VED-{idx}"
        add_mad_feat(
            f"mad-ved-{code}-{idx}",
            code,
            f"Vedado · {clean_str(p.get('DS_NOMBRE')) or code}",
            clean_str(p.get("DS_SUBCUENCA")) or clean_str(p.get("DS_NOMBRE")),
            clean_str(p.get("DS_CUENCA")) or "Tajo",
            "vedado",
            "VED",
            "Tramo Vedado (Anexo VIII · Orden 815/2026)",
            clean_str(p.get("IT_TRUCHA")).upper() == "S",
            "vedado",
            True,
            "prohibido",
            "Pesca totalmente prohibida todo el año (Anexo VIII).",
            perm_cm,
            0,
            "",
            clean_str(p.get("DS_DESCRIPCION")),
            clean_str(p.get("DS_ACCESO")),
            to_num(p.get("NM_LONG")),
            [],
            geom,
            centroid,
        )

    print(f"  -> Comunidad de Madrid: {len(features_out)} tramos válidos (IDEM WFS)")
    return features_out


def main() -> int:
    parser = argparse.ArgumentParser(description="Sincroniza GIS oficiales de pesca continental en España")
    parser.add_argument("--year", type=int, default=2026, help="Año de la orden de vedas (ej. 2026 o 2027)")
    parser.add_argument("--only", type=str, default="", help="Lista separada por comas: cyl,navarra,clm,madrid")
    args = parser.parse_args()

    os.makedirs(SYNCED_DIR, exist_ok=True)
    targets = {x.strip().lower() for x in args.only.split(",") if x.strip()} or {"cyl", "navarra", "clm", "madrid"}

    jobs = {
        "cyl": ("cyl.json", sync_cyl),
        "navarra": ("navarra.json", sync_navarra),
        "clm": ("clm.json", sync_clm),
        "madrid": ("madrid.json", sync_madrid),
    }

    for key, (fname, fn) in jobs.items():
        if key not in targets:
            continue
        feats = fn(args.year)
        out_path = os.path.join(SYNCED_DIR, fname)
        with open(out_path, "w", encoding="utf-8") as fh:
            json.dump(feats, fh, ensure_ascii=False)
        print(f"Guardado {out_path} ({len(feats)} tramos)")

    return 0


if __name__ == "__main__":
    sys.exit(main())
