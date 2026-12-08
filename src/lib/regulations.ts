import type {
  DateMode,
  EvaluationStatus,
  FilterState,
  FishingStretchFeature,
  FishingStretchProperties,
  StretchEvaluation,
} from '../types/fishing';

const WEEKDAY_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_SHORT_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDaysIso(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

export function formatDateShortEs(iso: string): string {
  const dt = parseIsoDate(iso);
  const wd = WEEKDAY_SHORT_ES[dt.getDay()];
  const day = dt.getDate();
  const mon = MONTH_SHORT_ES[dt.getMonth()];
  return `${wd} ${day} ${mon}`;
}

export function formatDayMonthEs(iso: string): string {
  const dt = parseIsoDate(iso);
  return `${dt.getDate()} ${MONTH_SHORT_ES[dt.getMonth()]} ${dt.getFullYear()}`;
}

/**
 * Devuelve [sábado, domingo] del fin de semana actual (si es sáb/dom) o del próximo fin de semana.
 */
export function getNextWeekendDates(fromDate: Date = new Date()): [string, string] {
  const d = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate(), 12, 0, 0);
  const wd = d.getDay(); // 0=Dom .. 6=Sáb
  if (wd === 6) {
    return [toIsoDate(d), addDaysIso(toIsoDate(d), 1)];
  }
  if (wd === 0) {
    const sat = addDaysIso(toIsoDate(d), -1);
    return [sat, toIsoDate(d)];
  }
  const daysUntilSat = 6 - wd;
  const sat = addDaysIso(toIsoDate(d), daysUntilSat);
  return [sat, addDaysIso(sat, 1)];
}

/**
 * Comprueba si `isoDate` cae dentro de [startDate, endDate] (soportando rangos que cruzan año).
 */
export function isDateInPeriod(isoDate: string, startDate: string, endDate: string): boolean {
  if (!startDate || !endDate) return false;
  if (startDate <= endDate) {
    return isoDate >= startDate && isoDate <= endDate;
  }
  // Cross-year range (e.g. 2026-11-01 to 2026-02-28 normalized to month-day)
  const md = isoDate.slice(5);
  const sMd = startDate.slice(5);
  const eMd = endDate.slice(5);
  return md >= sMd || md <= eMd;
}

function isAllowedOnWeekday(
  allowedDays: number[],
  holidaysAllowed: boolean,
  weekday: number,
  isHoliday: boolean
): boolean {
  if (allowedDays.includes(weekday)) return true;
  if (isHoliday && holidaysAllowed) return true;
  return false;
}

function probePeriodFrom(
  p: FishingStretchProperties['periods'][number],
  startCand: string,
  limitIso: string,
  holidaysSet: Set<string>,
  best: string | null
): string | null {
  const hasWeekdays = p.allowedDaysSM.length > 0 || p.allowedDaysCM.length > 0;
  if (hasWeekdays) {
    let cur = startCand;
    for (let i = 0; i < 7; i++) {
      if (cur > limitIso || (best !== null && cur >= best)) break;
      if (isDateInPeriod(cur, p.startDate, p.endDate)) {
        const wd = parseIsoDate(cur).getDay();
        const isHol = holidaysSet.has(cur);
        if (
          isAllowedOnWeekday(p.allowedDaysSM, p.holidaysSM, wd, isHol) ||
          isAllowedOnWeekday(p.allowedDaysCM, p.holidaysCM, wd, isHol)
        ) {
          return cur;
        }
      }
      cur = addDaysIso(cur, 1);
    }
  }
  if (p.holidaysSM || p.holidaysCM) {
    for (const holIso of holidaysSet) {
      if (holIso < startCand || holIso > limitIso) continue;
      if (best !== null && holIso >= best) continue;
      if (!isDateInPeriod(holIso, p.startDate, p.endDate)) continue;
      const wd = parseIsoDate(holIso).getDay();
      if (
        isAllowedOnWeekday(p.allowedDaysSM, p.holidaysSM, wd, true) ||
        isAllowedOnWeekday(p.allowedDaysCM, p.holidaysCM, wd, true)
      ) {
        best = holIso;
      }
    }
  }
  return best;
}

function findNextOpenDate(
  stretch: FishingStretchProperties,
  fromIso: string,
  holidaysSet: Set<string>,
  maxDays = 365
): string | null {
  if (stretch.modality === 'vedado' || stretch.category === 'vedado' || stretch.category === 'refugio') {
    return null;
  }
  if (!stretch.periods || stretch.periods.length === 0) return null;

  const tomorrowIso = addDaysIso(fromIso, 1);
  const limitIso = addDaysIso(fromIso, maxDays);
  const baseYear = Number(fromIso.slice(0, 4));
  let best: string | null = null;

  for (const p of stretch.periods) {
    if (!p.startDate || !p.endDate) continue;
    if (
      p.allowedDaysSM.length === 0 &&
      p.allowedDaysCM.length === 0 &&
      !p.holidaysSM &&
      !p.holidaysCM
    ) {
      continue;
    }

    if (isDateInPeriod(tomorrowIso, p.startDate, p.endDate)) {
      best = probePeriodFrom(p, tomorrowIso, limitIso, holidaysSet, best);
      continue;
    }

    const candidates: string[] = [];
    if (p.startDate >= tomorrowIso && p.startDate <= limitIso && isDateInPeriod(p.startDate, p.startDate, p.endDate)) {
      candidates.push(p.startDate);
    }
    const mdStart = p.startDate.slice(4);
    for (const y of [baseYear, baseYear + 1]) {
      const yCand = `${y}${mdStart}`;
      if (yCand >= tomorrowIso && yCand <= limitIso && isDateInPeriod(yCand, p.startDate, p.endDate)) {
        candidates.push(yCand);
      }
    }
    candidates.sort();
    for (const c of candidates) {
      best = probePeriodFrom(p, c, limitIso, holidaysSet, best);
      if (best !== null && best <= c) break;
    }
  }

  return best;
}

export function evaluateStretchOnDate(
  stretch: FishingStretchProperties,
  isoDate: string,
  holidaysSet: Set<string>,
  includeNextOpen = true
): StretchEvaluation {
  if (stretch.modality === 'vedado' || stretch.category === 'vedado' || stretch.category === 'refugio') {
    return {
      status: 'vedado',
      canKeepFish: false,
      canCatchAndRelease: false,
      headline: stretch.category === 'refugio' ? 'Refugio de pesca · Prohibido' : 'Tramo vedado · Prohibido',
      subline: 'Pesca totalmente prohibida todo el año.',
      activePeriods: [],
      nextOpenDate: null,
    };
  }

  const periods = stretch.periods || [];
  const activePeriods = periods.filter((p) => isDateInPeriod(isoDate, p.startDate, p.endDate));

  if (activePeriods.length === 0) {
    const nextOpen = includeNextOpen ? findNextOpenDate(stretch, isoDate, holidaysSet) : null;
    return {
      status: 'closed_season',
      canKeepFish: false,
      canCatchAndRelease: false,
      headline: 'Cerrado · Fuera de periodo',
      subline: nextOpen ? `Próxima apertura: ${formatDayMonthEs(nextOpen)}` : 'Sin periodo hábil activo en este año',
      activePeriods: [],
      nextOpenDate: nextOpen,
    };
  }

  const wd = parseIsoDate(isoDate).getDay();
  const isHol = holidaysSet.has(isoDate);

  let canSM = false;
  let canCM = false;
  for (const p of activePeriods) {
    if (isAllowedOnWeekday(p.allowedDaysSM, p.holidaysSM, wd, isHol)) canSM = true;
    if (isAllowedOnWeekday(p.allowedDaysCM, p.holidaysCM, wd, isHol)) canCM = true;
  }

  if (canCM) {
    const permitText = stretch.needsPermit ? 'Con permiso' : 'Sin permiso diario';
    return {
      status: 'open_cm',
      canKeepFish: true,
      canCatchAndRelease: true,
      headline: `Abierto ${formatDateShortEs(isoDate)} · Con muerte`,
      subline: `${canSM ? 'También captura y suelta · ' : ''}${permitText}`,
      activePeriods,
      nextOpenDate: null,
    };
  }

  if (canSM) {
    const permitText = stretch.needsPermit ? 'Con permiso' : 'Sin permiso diario';
    return {
      status: 'open_sm',
      canKeepFish: false,
      canCatchAndRelease: true,
      headline: `Abierto ${formatDateShortEs(isoDate)} · Sin muerte`,
      subline: `Solo captura y suelta · ${permitText}`,
      activePeriods,
      nextOpenDate: null,
    };
  }

  const nextOpen = includeNextOpen ? findNextOpenDate(stretch, isoDate, holidaysSet, 14) : null;
  return {
    status: 'closed_weekday',
    canKeepFish: false,
    canCatchAndRelease: false,
    headline: `Cerrado el ${formatDateShortEs(isoDate)} · Día inhábil`,
    subline: nextOpen
      ? `En temporada, pero inhábil ese día · Abre el ${formatDateShortEs(nextOpen)}`
      : 'En temporada, pero día inhábil semanal',
    activePeriods,
    nextOpenDate: nextOpen,
  };
}

function enumerateIsoDates(startIso: string, endIso: string, maxDays = 31): string[] {
  const s = startIso <= endIso ? startIso : endIso;
  const e = startIso <= endIso ? endIso : startIso;
  const dates: string[] = [];
  let cur = s;
  while (cur <= e && dates.length < maxDays) {
    dates.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return dates;
}

export function evaluateStretch(
  stretch: FishingStretchProperties,
  isoDate: string,
  dateMode: DateMode,
  holidaysSet: Set<string>,
  rangeEndDate?: string
): StretchEvaluation {
  if (dateMode === 'single') {
    return evaluateStretchOnDate(stretch, isoDate, holidaysSet);
  }

  if (dateMode === 'range') {
    const end = rangeEndDate && rangeEndDate >= isoDate ? rangeEndDate : addDaysIso(isoDate, 6);
    const dates = enumerateIsoDates(isoDate, end, 31);
    const dayEvals = dates.map((d) => ({
      date: d,
      label: formatDateShortEs(d),
      ev: evaluateStretchOnDate(stretch, d, holidaysSet, false),
    }));
    const breakdown = dayEvals.map((x) => ({
      date: x.date,
      label: x.label,
      status: x.ev.status,
    }));

    if (dayEvals.every((x) => x.ev.status === 'vedado')) {
      return { ...dayEvals[0].ev, dayBreakdown: breakdown };
    }

    const openDays = dayEvals.filter((x) => x.ev.status === 'open_cm' || x.ev.status === 'open_sm');
    const total = dayEvals.length;

    if (openDays.length === total) {
      const canKeep = openDays.some((x) => x.ev.canKeepFish);
      return {
        status: canKeep ? 'open_cm' : 'open_sm',
        canKeepFish: canKeep,
        canCatchAndRelease: true,
        headline: `Abierto todos los días (${total}/${total})`,
        subline: `${formatDateShortEs(dates[0])} – ${formatDateShortEs(dates[total - 1])}`,
        activePeriods: openDays[0].ev.activePeriods,
        nextOpenDate: null,
        dayBreakdown: breakdown,
      };
    }

    if (openDays.length > 0) {
      const canKeep = openDays.some((x) => x.ev.canKeepFish);
      return {
        status: 'open_partial',
        canKeepFish: canKeep,
        canCatchAndRelease: true,
        headline: `Abierto ${openDays.length} de ${total} días del periodo`,
        subline: `Primer día hábil: ${openDays[0].label}${canKeep ? ' · Incluye extracción' : ' · Solo sin muerte'}`,
        activePeriods: openDays[0].ev.activePeriods,
        nextOpenDate: null,
        dayBreakdown: breakdown,
      };
    }

    const weekdayClosed = dayEvals.find((x) => x.ev.status === 'closed_weekday');
    if (weekdayClosed) {
      return {
        status: 'closed_weekday',
        canKeepFish: false,
        canCatchAndRelease: false,
        headline: `Cerrado los ${total} días · Días inhábiles`,
        subline: 'En temporada, pero sin días hábiles en el periodo elegido',
        activePeriods: weekdayClosed.ev.activePeriods,
        nextOpenDate: findNextOpenDate(stretch, dates[total - 1], holidaysSet, 14),
        dayBreakdown: breakdown,
      };
    }

    const nextOpen = findNextOpenDate(stretch, dates[total - 1], holidaysSet);
    return {
      ...dayEvals[0].ev,
      headline: `Cerrado todo el periodo (${total} días)`,
      subline: nextOpen ? `Próxima apertura: ${formatDayMonthEs(nextOpen)}` : 'Sin periodo hábil activo en este año',
      nextOpenDate: nextOpen,
      dayBreakdown: breakdown,
    };
  }

  // Weekend mode: Saturday + Sunday around selected date
  const [sat, sun] = getNextWeekendDates(parseIsoDate(isoDate));
  const evalSat = evaluateStretchOnDate(stretch, sat, holidaysSet, false);
  const evalSun = evaluateStretchOnDate(stretch, sun, holidaysSet, false);

  const breakdown = [
    { date: sat, label: formatDateShortEs(sat), status: evalSat.status },
    { date: sun, label: formatDateShortEs(sun), status: evalSun.status },
  ];

  if (evalSat.status === 'vedado' && evalSun.status === 'vedado') {
    return { ...evalSat, dayBreakdown: breakdown };
  }

  const satOpen = evalSat.status === 'open_cm' || evalSat.status === 'open_sm';
  const sunOpen = evalSun.status === 'open_cm' || evalSun.status === 'open_sm';

  if (satOpen && sunOpen) {
    const canKeep = evalSat.canKeepFish || evalSun.canKeepFish;
    const status: EvaluationStatus = canKeep ? 'open_cm' : 'open_sm';
    return {
      status,
      canKeepFish: canKeep,
      canCatchAndRelease: true,
      headline: `Abierto todo el finde · ${canKeep ? 'Con muerte / Mixto' : 'Sin muerte'}`,
      subline: `${formatDateShortEs(sat)} y ${formatDateShortEs(sun)}`,
      activePeriods: evalSat.activePeriods.length ? evalSat.activePeriods : evalSun.activePeriods,
      nextOpenDate: null,
      dayBreakdown: breakdown,
    };
  }

  if (satOpen || sunOpen) {
    const openDay = satOpen ? evalSat : evalSun;
    const openLabel = satOpen ? 'Solo sábado' : 'Solo domingo';
    return {
      status: 'open_partial',
      canKeepFish: openDay.canKeepFish,
      canCatchAndRelease: true,
      headline: `Abierto ${openLabel} (${openDay.canKeepFish ? 'Con muerte' : 'Sin muerte'})`,
      subline: `${formatDateShortEs(sat)}: ${satOpen ? 'Abierto' : 'Cerrado'} · ${formatDateShortEs(sun)}: ${sunOpen ? 'Abierto' : 'Cerrado'}`,
      activePeriods: openDay.activePeriods,
      nextOpenDate: null,
      dayBreakdown: breakdown,
    };
  }

  // Both closed
  if (evalSat.status === 'closed_weekday' || evalSun.status === 'closed_weekday') {
    return {
      status: 'closed_weekday',
      canKeepFish: false,
      canCatchAndRelease: false,
      headline: 'Cerrado el finde · Días inhábiles',
      subline: 'En temporada, pero sin días hábiles ese fin de semana',
      activePeriods: evalSat.activePeriods.length ? evalSat.activePeriods : evalSun.activePeriods,
      nextOpenDate: findNextOpenDate(stretch, sun, holidaysSet, 14),
      dayBreakdown: breakdown,
    };
  }

  const nextOpen = findNextOpenDate(stretch, sun, holidaysSet);
  return {
    ...evalSat,
    subline: nextOpen ? `Próxima apertura: ${formatDayMonthEs(nextOpen)}` : evalSat.subline,
    nextOpenDate: nextOpen,
    dayBreakdown: breakdown,
  };
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

function matchesBait(p: FishingStretchProperties, baitFilter: FilterState['baitFilter']): boolean {
  if (baitFilter === 'all') return true;
  const txt = `${p.baits} ${p.baitsSM}`.toLowerCase();
  if (baitFilter === 'mosca') return txt.includes('mosca') || txt.includes('artificial') || txt.includes('psm');
  if (baitFilter === 'cucharilla') return txt.includes('cucharilla') || txt.includes('señuelo') || txt.includes('artificial');
  if (baitFilter === 'cebo_natural') {
    if (txt.includes('prohibido cebo natural') || txt.includes('únicamente cebos artificiales')) return false;
    return txt.includes('natural') || txt.includes('pn') || txt.includes('lombriz') || txt.includes('todos los legales');
  }
  return true;
}

export function isStatusOpen(status: EvaluationStatus): boolean {
  return status === 'open_cm' || status === 'open_sm' || status === 'open_partial';
}

export function filterStretches(
  features: FishingStretchFeature[],
  evalMap: Map<string, StretchEvaluation>,
  filters: FilterState,
  userCoords: [number, number] | null
): FishingStretchFeature[] {
  const q = filters.search.trim().toLowerCase();

  return features.filter((feat) => {
    const p = feat.properties;
    const ev = evalMap.get(p.id);
    const status = ev?.status ?? 'closed_season';

    if (filters.hideVedados && status === 'vedado') return false;
    if (filters.onlyOpen && !isStatusOpen(status)) return false;
    if (filters.onlyTrout && !p.isTroutWater && status !== 'vedado') return false;
    if (filters.ccaaId && filters.ccaaId !== 'all' && p.ccaaId !== filters.ccaaId) return false;

    if (filters.permitFilter === 'free_only' && p.needsPermit) return false;
    if (filters.permitFilter === 'permit_only' && !p.needsPermit) return false;

    if (filters.modalityFilter === 'sin_muerte') {
      if (filters.onlyOpen) {
        if (!ev?.canCatchAndRelease) return false;
      } else if (p.modality !== 'sin_muerte' && p.modality !== 'mixto') {
        return false;
      }
    } else if (filters.modalityFilter === 'con_muerte') {
      if (filters.onlyOpen) {
        if (!ev?.canKeepFish) return false;
      } else if (p.modality !== 'con_muerte' && p.modality !== 'mixto') {
        return false;
      }
    }

    if (filters.categoryFilter && filters.categoryFilter !== 'all') {
      if (filters.categoryFilter === 'coto_any') {
        if (!p.category.startsWith('coto')) return false;
      } else if (p.category !== filters.categoryFilter) {
        return false;
      }
    }

    if (!matchesBait(p, filters.baitFilter)) return false;

    if (filters.maxDistanceKm !== null && userCoords) {
      const dist = haversineKm(userCoords, p.centroid);
      if (dist > filters.maxDistanceKm) return false;
    }

    if (q) {
      const hay = `${p.name} ${p.river} ${p.province} ${p.ccaaName} ${p.code} ${p.basin} ${p.categoryLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function formatWeekdayPills(days: number[], holidays: boolean): string {
  if (days.length === 7) return 'Todos los días';
  if (days.length === 0 && !holidays) return 'Ninguno';
  const order = [1, 2, 3, 4, 5, 6, 0];
  const labels = order.filter((d) => days.includes(d)).map((d) => WEEKDAY_SHORT_ES[d]);
  if (holidays) labels.push('Festivos');
  return labels.join(', ');
}
