export type StretchCategory =
  | 'libre'
  | 'libre_excepcion'
  | 'coto'
  | 'coto_sin_muerte'
  | 'coto_intensivo'
  | 'arec'
  | 'are'
  | 'eds'
  | 'tpc'
  | 'tpe'
  | 'zpc'
  | 'privado'
  | 'refugio'
  | 'vedado';

export type PermitType =
  | 'libre'
  | 'coto'
  | 'arec'
  | 'eds'
  | 'zpc'
  | 'pase_control'
  | 'privado'
  | 'prohibido';

export type StretchModality = 'sin_muerte' | 'con_muerte' | 'mixto' | 'vedado';

export interface FishingPeriod {
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  modality: 'sin_muerte' | 'con_muerte' | 'mixto';
  allowedDaysSM: number[]; // 0=Dom .. 6=Sáb
  holidaysSM: boolean;
  allowedDaysCM: number[];
  holidaysCM: boolean;
  rawPeriod?: string;
  notes?: string;
}

export interface FishingStretchProperties {
  id: string;
  code: string;
  name: string;
  river: string;
  ccaaId: string;
  ccaaName: string;
  province: string;
  basin: string;
  category: StretchCategory;
  categoryCode: string;
  categoryLabel: string;
  isTroutWater: boolean;
  modality: StretchModality;
  needsPermit: boolean;
  permitType: PermitType;
  permitInfo: string;
  permitUrl: string;
  minSizeCm: number | null;
  dailyQuota: number | null;
  baits: string;
  baitsSM: string;
  upperLimit: string;
  lowerLimit: string;
  lengthKm: number | null;
  periods: FishingPeriod[];
  notes: string;
  sourceType: 'gis_oficial' | 'boletin_oficial_2026' | 'catalogo_base_2026';
  sourceName?: string;
  sourceDocument?: string;
  sourceRawUrl?: string;
  officialInfoUrl: string;
  centroid: [number, number]; // [lon, lat]
}

export interface FishingStretchFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString' | 'MultiLineString' | 'Point';
    coordinates: number[][] | number[][][] | number[];
  };
  properties: FishingStretchProperties;
}

export interface FishingGeoJSON {
  type: 'FeatureCollection';
  features: FishingStretchFeature[];
}

export interface HolidayEntry {
  date: string;
  name: string;
}

export interface CcaaMeta {
  id: string;
  name: string;
  coverageType: 'gis_oficial' | 'boletin_oficial_2026' | 'catalogo_base_2026' | 'sin_trucha';
  normativa2026: string;
  boletinUrl: string;
  permisosUrl: string;
  interautonomicaValida: boolean;
  resumenGeneral2026: string;
  diasInhabilesGenerales: string;
  gisSourceNote: string;
  stretchCount?: number;
  troutCount?: number;
}

export interface DatasetMeta {
  year: number;
  generatedAt: string;
  totalStretches: number;
  troutStretches: number;
  holidays: Record<string, HolidayEntry[]>;
  ccaa: CcaaMeta[];
}

export type EvaluationStatus =
  | 'open_cm'
  | 'open_sm'
  | 'open_partial'
  | 'closed_weekday'
  | 'closed_season'
  | 'vedado';

export interface StretchEvaluation {
  status: EvaluationStatus;
  canKeepFish: boolean;
  canCatchAndRelease: boolean;
  headline: string;
  subline: string;
  activePeriods: FishingPeriod[];
  nextOpenDate: string | null;
  dayBreakdown?: {
    date: string;
    label: string;
    status: EvaluationStatus;
  }[];
}

export type DateMode = 'single' | 'weekend' | 'range';

export interface FilterState {
  search: string;
  ccaaId: string;
  onlyOpen: boolean;
  onlyTrout: boolean;
  permitFilter: 'all' | 'free_only' | 'permit_only';
  modalityFilter: 'all' | 'sin_muerte' | 'con_muerte';
  categoryFilter: string;
  baitFilter: 'all' | 'mosca' | 'cucharilla' | 'cebo_natural';
  maxDistanceKm: number | null;
  hideVedados: boolean;
}
