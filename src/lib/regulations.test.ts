import { describe, expect, it } from 'vitest';
import {
  evaluateStretch,
  evaluateStretchOnDate,
  filterStretches,
  getNextWeekendDates,
  haversineKm,
} from './regulations';
import type { FilterState, FishingStretchFeature, FishingStretchProperties, StretchEvaluation } from '../types/fishing';

const HOLIDAYS = new Set(['2026-04-02', '2026-04-03', '2026-05-01', '2026-08-15']);

function makeStretch(overrides: Partial<FishingStretchProperties> = {}): FishingStretchProperties {
  return {
    id: 'test-1',
    code: 'TEST-1',
    name: 'Río Tormes · AREC Prueba',
    river: 'Río Tormes',
    ccaaId: 'castilla_y_leon',
    ccaaName: 'Castilla y León',
    province: 'Ávila',
    basin: 'Duero',
    category: 'arec',
    categoryCode: 'AREC',
    categoryLabel: 'AREC',
    isTroutWater: true,
    modality: 'mixto',
    needsPermit: true,
    permitType: 'arec',
    permitInfo: 'Pase de control gratuito',
    permitUrl: 'https://example.com',
    minSizeCm: 22,
    dailyQuota: 2,
    baits: 'Artificiales',
    baitsSM: 'Mosca sin muerte',
    upperLimit: 'Puente A',
    lowerLimit: 'Puente B',
    lengthKm: 5.5,
    periods: [
      {
        label: 'Periodo general',
        startDate: '2026-03-21',
        endDate: '2026-07-15',
        modality: 'mixto',
        allowedDaysSM: [0, 1, 4, 6], // Dom, Lun, Jue, Sáb
        holidaysSM: true,
        allowedDaysCM: [2, 3, 5], // Mar, Mié, Vie
        holidaysCM: false,
      },
      {
        label: 'Prórroga sin muerte',
        startDate: '2026-07-16',
        endDate: '2026-10-15',
        modality: 'sin_muerte',
        allowedDaysSM: [0, 1, 2, 3, 4, 5, 6],
        holidaysSM: true,
        allowedDaysCM: [],
        holidaysCM: false,
      },
    ],
    notes: '',
    sourceType: 'gis_oficial',
    officialInfoUrl: 'https://example.com',
    centroid: [-5.5, 40.3],
    ...overrides,
  };
}

describe('evaluateStretchOnDate', () => {
  it('evaluates dual periods correctly (mixto in spring, sin_muerte in autumn)', () => {
    const s = makeStretch();
    // 2026-03-24 is Tuesday -> CM allowed
    const tue = evaluateStretchOnDate(s, '2026-03-24', HOLIDAYS);
    expect(tue.status).toBe('open_cm');
    expect(tue.canKeepFish).toBe(true);

    // 2026-03-28 is Saturday -> SM only
    const sat = evaluateStretchOnDate(s, '2026-03-28', HOLIDAYS);
    expect(sat.status).toBe('open_sm');
    expect(sat.canKeepFish).toBe(false);

    // 2026-08-18 is Tuesday in Period 2 -> SM only
    const aug = evaluateStretchOnDate(s, '2026-08-18', HOLIDAYS);
    expect(aug.status).toBe('open_sm');
    expect(aug.canKeepFish).toBe(false);
  });

  it('detects closed_weekday and unlocks on national holiday', () => {
    // Asturias style: Monday (1) & Thursday (4) closed except holidays
    const ast = makeStretch({
      id: 'ast-1',
      modality: 'sin_muerte',
      periods: [
        {
          label: 'General',
          startDate: '2026-03-15',
          endDate: '2026-08-15',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });

    // 2026-04-09 is Thursday (not holiday) -> closed_weekday
    const thuNormal = evaluateStretchOnDate(ast, '2026-04-09', HOLIDAYS);
    expect(thuNormal.status).toBe('closed_weekday');
    expect(thuNormal.nextOpenDate).toBe('2026-04-10');

    // 2026-04-02 is Jueves Santo (in HOLIDAYS) -> open_sm!
    const thuHoliday = evaluateStretchOnDate(ast, '2026-04-02', HOLIDAYS);
    expect(thuHoliday.status).toBe('open_sm');
  });

  it('reports closed_season in winter and calculates nextOpenDate', () => {
    const s = makeStretch();
    const dec = evaluateStretchOnDate(s, '2026-02-10', HOLIDAYS);
    expect(dec.status).toBe('closed_season');
    expect(dec.nextOpenDate).toBe('2026-03-21');
  });

  it('marks refugios and vedados as vedado', () => {
    const ref = makeStretch({ category: 'refugio', modality: 'vedado', periods: [] });
    const ev = evaluateStretchOnDate(ref, '2026-05-10', HOLIDAYS);
    expect(ev.status).toBe('vedado');
    expect(ev.canCatchAndRelease).toBe(false);
  });
});

describe('weekend evaluation and filtering', () => {
  it('computes weekend dates and handles open_partial', () => {
    const [sat, sun] = getNextWeekendDates(new Date(2026, 3, 8, 12, 0, 0)); // Wed Apr 8 -> Sat Apr 11, Sun Apr 12
    expect(sat).toBe('2026-04-11');
    expect(sun).toBe('2026-04-12');

    const sundayOnly = makeStretch({
      periods: [
        {
          label: 'Solo domingos',
          startDate: '2026-03-21',
          endDate: '2026-07-15',
          modality: 'sin_muerte',
          allowedDaysSM: [0],
          holidaysSM: false,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });
    const ev = evaluateStretch(sundayOnly, '2026-04-08', 'weekend', HOLIDAYS);
    expect(ev.status).toBe('open_partial');
    expect(ev.headline).toContain('Solo domingo');
  });

  it('filters by trout, free_only, open status and GPS distance', () => {
    const s1 = makeStretch({ id: 'open-free', needsPermit: false, isTroutWater: true, centroid: [-5.5, 40.3] });
    const s2 = makeStretch({ id: 'open-coto', needsPermit: true, isTroutWater: true, centroid: [-1.0, 42.5] });
    const features: FishingStretchFeature[] = [
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [[-5.5, 40.3], [-5.51, 40.31]] }, properties: s1 },
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [[-1.0, 42.5], [-1.01, 42.51]] }, properties: s2 },
    ];
    const evalMap = new Map<string, StretchEvaluation>();
    for (const f of features) {
      evalMap.set(f.properties.id, evaluateStretchOnDate(f.properties, '2026-04-11', HOLIDAYS));
    }

    const filters: FilterState = {
      search: '',
      ccaaId: 'all',
      onlyOpen: true,
      onlyTrout: true,
      permitFilter: 'free_only',
      modalityFilter: 'all',
      categoryFilter: 'all',
      baitFilter: 'all',
      maxDistanceKm: 50,
      hideVedados: true,
    };

    const res = filterStretches(features, evalMap, filters, [-5.52, 40.32]);
    expect(res.map((r) => r.properties.id)).toEqual(['open-free']);
    expect(haversineKm([-5.5, 40.3], [-5.52, 40.32])).toBeLessThan(5);
  });

  it('handles cross-year periods (TPC Torremocha) and July 10 simulation (TPE III Manzanares)', () => {
    const torremocha = makeStretch({
      id: 'mad-tpc-torremocha',
      category: 'tpc',
      modality: 'sin_muerte',
      periods: [
        {
          label: 'Trucha',
          startDate: '2026-04-01',
          endDate: '2026-09-30',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 1, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
        {
          label: 'Ciprinícola',
          startDate: '2026-10-01',
          endDate: '2026-03-31',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 1, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });
    // Dec 8 (Tuesday) is inside cross-year Period 2 -> open_sm
    expect(evaluateStretchOnDate(torremocha, '2026-12-08', HOLIDAYS).status).toBe('open_sm');
    // Feb 5 (Thursday) is inhábil -> closed_weekday
    expect(evaluateStretchOnDate(torremocha, '2026-02-05', HOLIDAYS).status).toBe('closed_weekday');

    const tpe3 = makeStretch({
      id: 'mad-tpe-3',
      category: 'tpe',
      modality: 'sin_muerte',
      periods: [
        {
          label: 'P1',
          startDate: '2026-03-08',
          endDate: '2026-06-30',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
        {
          label: 'P2',
          startDate: '2026-09-15',
          endDate: '2026-10-30',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });
    // July 10 (Friday) falls between June 30 and Sept 15 -> closed_season, next open Sept 15
    const jul10 = evaluateStretchOnDate(tpe3, '2026-07-10', HOLIDAYS);
    expect(jul10.status).toBe('closed_season');
    expect(jul10.nextOpenDate).toBe('2026-09-15');
  });

  it('evaluates multi-day date range mode with per-day breakdown', () => {
    // Open every day except Monday (1) and Thursday (4)
    const ast = makeStretch({
      periods: [
        {
          label: 'General',
          startDate: '2026-03-15',
          endDate: '2026-08-15',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 2, 3, 5, 6],
          holidaysSM: true,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });
    // Mon 2026-07-06 to Sun 2026-07-12 (7 days): Mon & Thu closed -> 5/7 open
    const ev = evaluateStretch(ast, '2026-07-06', 'range', HOLIDAYS, '2026-07-12');
    expect(ev.status).toBe('open_partial');
    expect(ev.headline).toContain('5 de 7');
    expect(ev.dayBreakdown).toHaveLength(7);
    expect(ev.dayBreakdown?.[0].status).toBe('closed_weekday'); // Mon
    expect(ev.dayBreakdown?.[3].status).toBe('closed_weekday'); // Thu
    expect(ev.dayBreakdown?.[4].status).toBe('open_sm'); // Fri 10 Jul
  });

  it('keeps vedados visible when onlyTrout is true unless hideVedados or onlyOpen is set', () => {
    const taravilla = makeStretch({
      id: 'clm-vd-100',
      name: 'Vedado · Laguna de Taravilla',
      category: 'vedado',
      categoryCode: 'VD',
      isTroutWater: false,
      modality: 'vedado',
      needsPermit: true,
      permitType: 'prohibido',
      periods: [],
    });
    const features: FishingStretchFeature[] = [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [[-1.975, 40.65], [-1.974, 40.651]] },
        properties: taravilla,
      },
    ];
    const evalMap = new Map<string, StretchEvaluation>([
      ['clm-vd-100', evaluateStretchOnDate(taravilla, '2026-05-10', HOLIDAYS)],
    ]);

    const baseFilters: FilterState = {
      search: '',
      ccaaId: 'all',
      onlyOpen: false,
      onlyTrout: true,
      permitFilter: 'all',
      modalityFilter: 'all',
      categoryFilter: 'all',
      baitFilter: 'all',
      maxDistanceKm: null,
      hideVedados: false,
    };

    expect(filterStretches(features, evalMap, baseFilters, null).map((r) => r.properties.id)).toEqual([
      'clm-vd-100',
    ]);
    expect(
      filterStretches(features, evalMap, { ...baseFilters, hideVedados: true }, null)
    ).toHaveLength(0);
    expect(
      filterStretches(features, evalMap, { ...baseFilters, onlyOpen: true }, null)
    ).toHaveLength(0);
  });

  it('finds next open date quickly across seasons and avoids lag on 31-day closed ranges', () => {
    const s = makeStretch({
      periods: [
        {
          label: 'Primavera',
          startDate: '2026-04-01',
          endDate: '2026-06-30',
          modality: 'sin_muerte',
          allowedDaysSM: [0, 6], // Solo sábados y domingos
          holidaysSM: false,
          allowedDaysCM: [],
          holidaysCM: false,
        },
      ],
    });
    // 2026-04-01 is Wednesday; first weekend is Saturday 2026-04-04
    const winter = evaluateStretchOnDate(s, '2026-01-15', HOLIDAYS);
    expect(winter.status).toBe('closed_season');
    expect(winter.nextOpenDate).toBe('2026-04-04');

    // Full 31-day closed winter range evaluates cleanly with nextOpenDate
    const winterRange = evaluateStretch(s, '2026-01-01', 'range', HOLIDAYS, '2026-01-31');
    expect(winterRange.status).toBe('closed_season');
    expect(winterRange.dayBreakdown).toHaveLength(31);
    expect(winterRange.nextOpenDate).toBe('2026-04-04');
  });
});
