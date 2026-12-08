"""
Utilidades de parseo de fechas normativas españolas, días de la semana y simplificación GIS.
Solo usa la biblioteca estándar de Python 3.
"""
from __future__ import annotations

import calendar
import datetime as dt
import math
import re
from typing import Any

MONTHS_ES = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "setiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}

WEEKDAYS_ES = {
    "domingo": 0,
    "domingos": 0,
    "lunes": 1,
    "martes": 2,
    "mrtes": 2,  # Typo real presente en el WFS oficial de CyL
    "miercoles": 3,
    "miércoles": 3,
    "jueves": 4,
    "viernes": 5,
    "sabado": 6,
    "sábado": 6,
    "sabados": 6,
    "sábados": 6,
}

ORDINALS_ES = {
    "primer": 1,
    "primero": 1,
    "1er": 1,
    "1.er": 1,
    "segundo": 2,
    "2o": 2,
    "2º": 2,
    "tercer": 3,
    "tercero": 3,
    "3er": 3,
    "3.er": 3,
    "cuarto": 4,
    "4o": 4,
    "4º": 4,
    "ultimo": -1,
    "último": -1,
}


def _nth_weekday_of_month(year: int, month: int, weekday_js: int, nth: int) -> dt.date:
    """
    Calcula el n-ésimo día de la semana (0=Dom..6=Sáb) de un mes, o el último si nth == -1.
    """
    # Python calendar: Monday=0 .. Sunday=6
    py_wd = (weekday_js - 1) % 7
    _, days_in_month = calendar.monthrange(year, month)
    matches = [
        dt.date(year, month, day)
        for day in range(1, days_in_month + 1)
        if dt.date(year, month, day).weekday() == py_wd
    ]
    if nth == -1:
        return matches[-1]
    return matches[nth - 1]


def parse_spanish_date(text: str | None, year: int) -> str | None:
    """
    Convierte fechas normativas españolas a YYYY-MM-DD:
    - "15 de julio", "01 de enero", "1 abril", "15 mayo"
    - "Tercer sábado de marzo", "Último sábado de marzo", "Segundo domingo de abril"
    """
    if not text:
        return None
    s = text.strip().lower()
    if not s or s in {"-", "null", "none", "no procede"}:
        return None

    # ISO already
    if re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return s

    # Explicit "DD de <mes>" or "DD <mes>"
    m = re.search(r"(\d{1,2})\s*(?:de\s+)?([a-záéíóú]+)", s)
    if m and m.group(2) in MONTHS_ES:
        day = int(m.group(1))
        month = MONTHS_ES[m.group(2)]
        _, max_d = calendar.monthrange(year, month)
        day = min(day, max_d)
        return dt.date(year, month, day).isoformat()

    # Relative "<ordinal> <weekday> de <mes>"
    m_rel = re.search(
        r"(primer|primero|1er|1\.er|segundo|2[oº]|tercer|tercero|3er|3\.er|cuarto|4[oº]|último|ultimo)\s+"
        r"([a-záéíóú]+)\s+(?:de\s+)?([a-záéíóú]+)",
        s,
    )
    if m_rel:
        ord_tok, wd_tok, mon_tok = m_rel.group(1), m_rel.group(2), m_rel.group(3)
        if ord_tok in ORDINALS_ES and wd_tok in WEEKDAYS_ES and mon_tok in MONTHS_ES:
            return _nth_weekday_of_month(
                year, MONTHS_ES[mon_tok], WEEKDAYS_ES[wd_tok], ORDINALS_ES[ord_tok]
            ).isoformat()

    return None


def parse_cyl_weekdays(text: str | None) -> tuple[list[int], bool]:
    """
    Parsea cadenas como "Lunes, Martes, Mrtes, Jueves, Sábado, Domingo, Festivo".
    Devuelve (lista ordenada de días 0..6, incluye_festivos).
    """
    if not text:
        return [], False
    s = text.strip().lower()
    if not s or s in {"-", "ninguno", "no"}:
        return [], False
    if "todos" in s and "excepto" not in s:
        return [0, 1, 2, 3, 4, 5, 6], True

    days: set[int] = set()
    holidays = "festivo" in s or "festivos" in s
    for token in re.split(r"[,;/]+", s):
        tok = token.strip()
        for word, wd in WEEKDAYS_ES.items():
            if word in tok:
                days.add(wd)
    return sorted(days), holidays


def parse_navarra_days(text: str | None) -> tuple[list[int], bool]:
    """
    Parsea DIASHABIL de Navarra, ej: "todos", "todos excepto el martes no festivo".
    """
    all_days = [0, 1, 2, 3, 4, 5, 6]
    if not text:
        return all_days, True
    s = text.strip().lower()
    if not s or s == "-" or s == "todos":
        return all_days, True
    if "excepto" in s:
        excluded: set[int] = set()
        for word, wd in WEEKDAYS_ES.items():
            if word in s:
                excluded.add(wd)
        allowed = [d for d in all_days if d not in excluded]
        holidays = "no festivo" in s or "salvo festivo" in s
        return allowed, holidays
    return parse_cyl_weekdays(text)


def parse_navarra_periods(
    text: str | None, year: int, default_modality: str, days_text: str | None
) -> list[dict[str, Any]]:
    """
    Parsea PERIODOHAB de Navarra, incluyendo casos duales como:
    "1 abril? 31 julio (1 agosto - 30 septiembre únicamente en captura y suelta)"
    "14 marzo ? 15 noviembre", "1 mayo-30 junio", "todo el año".
    """
    if not text:
        return []
    raw = text.strip()
    s = raw.lower().replace("?", "-").replace("–", "-")
    if s in {"-", "no procede", "vedado", ""}:
        return []

    allowed_days, holidays = parse_navarra_days(days_text)

    if "todo el año" in s:
        mod = "sin_muerte" if default_modality == "sin_muerte" else default_modality
        return [
            {
                "label": "Todo el año",
                "startDate": f"{year}-01-01",
                "endDate": f"{year}-12-31",
                "modality": mod,
                "allowedDaysSM": allowed_days if mod in {"sin_muerte", "mixto"} else [],
                "holidaysSM": holidays if mod in {"sin_muerte", "mixto"} else False,
                "allowedDaysCM": allowed_days if mod in {"con_muerte", "mixto"} else [],
                "holidaysCM": holidays if mod in {"con_muerte", "mixto"} else False,
                "rawPeriod": raw,
            }
        ]

    periods: list[dict[str, Any]] = []
    # Extract parenthetical secondary period if present
    paren_match = re.search(r"\(([^)]+)\)", s)
    main_part = re.sub(r"\([^)]+\)", "", s).strip()

    def build_range(part: str, label: str, mod_override: str | None = None) -> dict[str, Any] | None:
        m = re.search(
            r"(\d{1,2}\s+(?:de\s+)?[a-záéíóú]+)\s*[-a]\s*(\d{1,2}\s+(?:de\s+)?[a-záéíóú]+)",
            part,
        )
        if not m:
            return None
        d1 = parse_spanish_date(m.group(1), year)
        d2 = parse_spanish_date(m.group(2), year)
        if not d1 or not d2:
            return None
        mod = mod_override or default_modality
        return {
            "label": label,
            "startDate": d1,
            "endDate": d2,
            "modality": mod,
            "allowedDaysSM": allowed_days if mod in {"sin_muerte", "mixto"} else [],
            "holidaysSM": holidays if mod in {"sin_muerte", "mixto"} else False,
            "allowedDaysCM": allowed_days if mod in {"con_muerte", "mixto"} else [],
            "holidaysCM": holidays if mod in {"con_muerte", "mixto"} else False,
            "rawPeriod": raw,
        }

    p1 = build_range(main_part, "Periodo general")
    if p1:
        periods.append(p1)

    if paren_match:
        p_txt = paren_match.group(1)
        mod2 = "sin_muerte" if ("captura y suelta" in p_txt or "sin muerte" in p_txt) else default_modality
        p2 = build_range(p_txt, "Prórroga captura y suelta" if mod2 == "sin_muerte" else "Periodo 2", mod2)
        if p2:
            periods.append(p2)

    return periods


def _perp_distance(pt: list[float], a: list[float], b: list[float]) -> float:
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    if dx == 0.0 and dy == 0.0:
        return math.hypot(pt[0] - a[0], pt[1] - a[1])
    t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    proj_x = a[0] + t * dx
    proj_y = a[1] + t * dy
    return math.hypot(pt[0] - proj_x, pt[1] - proj_y)


def douglas_peucker(points: list[list[float]], tolerance: float) -> list[list[float]]:
    """
    Algoritmo iterativo de Douglas-Peucker para simplificar polilíneas sin recursión profunda.
    """
    n = len(points)
    if n <= 2:
        return [[round(p[0], 5), round(p[1], 5)] for p in points]

    keep = [False] * n
    keep[0] = True
    keep[-1] = True
    stack = [(0, n - 1)]

    while stack:
        start, end = stack.pop()
        if end - start <= 1:
            continue
        max_dist = -1.0
        index = -1
        a = points[start]
        b = points[end]
        for i in range(start + 1, end):
            d = _perp_distance(points[i], a, b)
            if d > max_dist:
                max_dist = d
                index = i
        if max_dist > tolerance and index != -1:
            keep[index] = True
            stack.append((start, index))
            stack.append((index, end))

    return [[round(points[i][0], 5), round(points[i][1], 5)] for i in range(n) if keep[i]]


def simplify_geometry(geom: dict[str, Any] | None, tolerance: float = 0.00025) -> tuple[dict[str, Any] | None, list[float] | None]:
    """
    Simplifica geometrías GeoJSON (LineString, MultiLineString, Polygon, MultiPolygon->LineString/MultiLineString)
    y calcula el centroide [lon, lat].
    """
    if not geom or not geom.get("coordinates"):
        return None, None

    gtype = geom.get("type")
    coords = geom["coordinates"]

    all_pts: list[list[float]] = []

    if gtype == "Point":
        pt = [round(float(coords[0]), 5), round(float(coords[1]), 5)]
        return {"type": "Point", "coordinates": pt}, pt

    if gtype == "LineString":
        simp = douglas_peucker([[float(c[0]), float(c[1])] for c in coords], tolerance)
        if len(simp) < 2:
            return None, None
        all_pts = simp
        mid = all_pts[len(all_pts) // 2]
        return {"type": "LineString", "coordinates": simp}, mid

    if gtype == "MultiLineString":
        lines = []
        for line in coords:
            if len(line) >= 2:
                simp = douglas_peucker([[float(c[0]), float(c[1])] for c in line], tolerance)
                if len(simp) >= 2:
                    lines.append(simp)
                    all_pts.extend(simp)
        if not lines:
            return None, None
        mid = all_pts[len(all_pts) // 2]
        if len(lines) == 1:
            return {"type": "LineString", "coordinates": lines[0]}, mid
        return {"type": "MultiLineString", "coordinates": lines}, mid

    if gtype == "Polygon":
        ring = coords[0] if coords else []
        if len(ring) >= 2:
            simp = douglas_peucker([[float(c[0]), float(c[1])] for c in ring], tolerance)
            if len(simp) >= 2:
                mid = simp[len(simp) // 2]
                return {"type": "LineString", "coordinates": simp}, mid

    if gtype == "MultiPolygon":
        lines = []
        for poly in coords:
            if poly and len(poly[0]) >= 2:
                simp = douglas_peucker([[float(c[0]), float(c[1])] for c in poly[0]], tolerance)
                if len(simp) >= 2:
                    lines.append(simp)
                    all_pts.extend(simp)
        if lines:
            mid = all_pts[len(all_pts) // 2]
            return {"type": "MultiLineString", "coordinates": lines}, mid

    return None, None
