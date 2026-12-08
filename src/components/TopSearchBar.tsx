import { useMemo, useState } from 'react';
import { Calendar, Filter, MapPin, Navigation, Search, ShieldCheck, X } from 'lucide-react';
import type { DateMode, FilterState, FishingStretchFeature, StretchEvaluation } from '../types/fishing';
import { formatDateShortEs, getNextWeekendDates, isStatusOpen, parseIsoDate } from '../lib/regulations';
import { HookBarblessIcon, TroutIcon } from './Icons';

interface TopSearchBarProps {
  selectedDate: string;
  rangeEndDate: string;
  dateMode: DateMode;
  filters: FilterState;
  allStretches: FishingStretchFeature[];
  filteredStretches: FishingStretchFeature[];
  evalMap: Map<string, StretchEvaluation>;
  userCoords: [number, number] | null;
  openTroutCount: number;
  onChangeFilters: (next: FilterState) => void;
  onOpenDateModal: () => void;
  onOpenFilterDrawer: () => void;
  onRequestLocation: () => void;
  onQuickJumpSpring: () => void;
  onSelectStretchFromSearch: (feat: FishingStretchFeature) => void;
  onZoomToStretches: (subset: FishingStretchFeature[]) => void;
}

export function TopSearchBar({
  selectedDate,
  rangeEndDate,
  dateMode,
  filters,
  allStretches,
  filteredStretches,
  evalMap,
  userCoords,
  openTroutCount,
  onChangeFilters,
  onOpenDateModal,
  onOpenFilterDrawer,
  onRequestLocation,
  onQuickJumpSpring,
  onSelectStretchFromSearch,
  onZoomToStretches,
}: TopSearchBarProps) {
  const [searchFocused, setSearchFocused] = useState(false);

  const activeAdvancedCount = [
    filters.ccaaId !== 'all',
    filters.modalityFilter !== 'all',
    filters.categoryFilter !== 'all',
    filters.baitFilter !== 'all',
    filters.permitFilter !== 'all',
    filters.maxDistanceKm !== null,
    !filters.hideVedados,
  ].filter(Boolean).length;

  let dateLabel = `Simular · ${formatDateShortEs(selectedDate)}`;
  if (dateMode === 'weekend') {
    const [sat, sun] = getNextWeekendDates(parseIsoDate(selectedDate));
    dateLabel = `Finde ${sat.slice(8)}–${formatDateShortEs(sun).slice(4)}`;
  } else if (dateMode === 'range') {
    dateLabel = `${formatDateShortEs(selectedDate).slice(4)} – ${formatDateShortEs(rangeEndDate).slice(4)}`;
  }

  // Sugerencias inteligentes al escribir (agrupaciones por río/cuenca/provincia + tramos concretos)
  const suggestions = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    if (q.length < 2) return { groups: [], items: [] };

    const groupMap = new Map<string, { label: string; kind: string; query: string; list: FishingStretchFeature[] }>();
    const items: FishingStretchFeature[] = [];

    for (const f of allStretches) {
      const p = f.properties;
      const hay = `${p.name} ${p.river} ${p.province} ${p.ccaaName} ${p.code} ${p.basin}`.toLowerCase();
      if (!hay.includes(q)) continue;

      if (items.length < 6) items.push(f);

      if (p.river && p.river.toLowerCase().includes(q)) {
        const key = `river:${p.river}`;
        const g = groupMap.get(key) ?? { label: p.river, kind: 'Río / Masa', query: p.river, list: [] };
        g.list.push(f);
        groupMap.set(key, g);
      }
      if (p.basin && p.basin.toLowerCase().includes(q)) {
        const key = `basin:${p.basin}`;
        const g = groupMap.get(key) ?? { label: `Cuenca ${p.basin}`, kind: 'Cuenca', query: p.basin, list: [] };
        g.list.push(f);
        groupMap.set(key, g);
      }
      if (p.province && p.province.toLowerCase().includes(q)) {
        const key = `prov:${p.province}`;
        const g = groupMap.get(key) ?? { label: p.province, kind: 'Provincia', query: p.province, list: [] };
        g.list.push(f);
        groupMap.set(key, g);
      }
    }

    const groups = [...groupMap.values()]
      .sort((a, b) => b.list.length - a.list.length)
      .slice(0, 4);

    return { groups, items };
  }, [filters.search, allStretches]);

  const showDropdown =
    searchFocused &&
    filters.search.trim().length >= 2 &&
    (suggestions.groups.length > 0 || suggestions.items.length > 0 || filteredStretches.length > 0);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 pt-safe">
      <div className="mx-auto max-w-3xl px-3 pt-2.5">
        {/* Search + Date Pill */}
        <div className="relative pointer-events-auto">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-lg backdrop-blur-md">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={filters.search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredStretches.length > 0) {
                    setSearchFocused(false);
                    onZoomToStretches(filteredStretches);
                  }
                }}
                onChange={(e) => {
                  setSearchFocused(true);
                  onChangeFilters({ ...filters, search: e.target.value });
                }}
                placeholder="Ir a río, cuenca (ej. Tajo), coto o provincia…"
                className="w-full rounded-xl bg-transparent py-2 pl-8 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
              />
              {filters.search && (
                <button
                  onClick={() => onChangeFilters({ ...filters, search: '' })}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={onOpenDateModal}
              title="Simular día, fin de semana o periodo"
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs active:scale-95"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{dateLabel}</span>
            </button>
          </div>

          {/* Dropdown de sugerencias con salto directo en el mapa */}
          {showDropdown && (
            <div className="absolute left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white/98 p-1.5 shadow-2xl backdrop-blur-md z-30">
              {filteredStretches.length > 0 && (
                <button
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSearchFocused(false);
                    onZoomToStretches(filteredStretches);
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-teal-50 px-3 py-2 text-left text-xs font-bold text-teal-900 hover:bg-teal-100 mb-1"
                >
                  <span className="flex items-center gap-1.5">
                    <Navigation className="h-3.5 w-3.5 text-teal-700" />
                    Ir en el mapa a los {filteredStretches.length.toLocaleString('es-ES')} tramos filtrados
                  </span>
                  <span className="text-[10px] text-teal-700">Enter</span>
                </button>
              )}

              {suggestions.groups.length > 0 && (
                <div className="mb-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Zonas, ríos y cuencas
                  </div>
                  {suggestions.groups.map((g) => (
                    <button
                      key={`${g.kind}-${g.label}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchFocused(false);
                        onChangeFilters({ ...filters, search: g.query });
                        onZoomToStretches(g.list);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-100"
                    >
                      <span className="font-semibold text-slate-800">{g.label}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {g.kind} · {g.list.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {suggestions.items.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Tramos concretos
                  </div>
                  {suggestions.items.map((feat) => {
                    const p = feat.properties;
                    const st = evalMap.get(p.id)?.status ?? 'closed_season';
                    const dot = isStatusOpen(st)
                      ? 'bg-emerald-500'
                      : st === 'closed_weekday'
                        ? 'bg-amber-500'
                        : st === 'vedado'
                          ? 'bg-red-500'
                          : 'bg-slate-400';
                    return (
                      <button
                        key={p.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                          onSelectStretchFromSearch(feat);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-100"
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-900">{p.name}</p>
                          <p className="truncate text-[10px] text-slate-500">
                            {p.categoryCode} · {p.province || p.ccaaName}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick filter chips */}
        <div className="pointer-events-auto no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => onChangeFilters({ ...filters, onlyOpen: !filters.onlyOpen })}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              filters.onlyOpen
                ? 'border-emerald-700 bg-emerald-600 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            Abiertos en fecha
          </button>

          <button
            onClick={() => onChangeFilters({ ...filters, onlyTrout: !filters.onlyTrout })}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              filters.onlyTrout
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            <TroutIcon className="h-3.5 w-3.5" />
            Trucheros
          </button>

          <button
            onClick={() =>
              onChangeFilters({
                ...filters,
                permitFilter: filters.permitFilter === 'free_only' ? 'all' : 'free_only',
              })
            }
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              filters.permitFilter === 'free_only'
                ? 'border-sky-700 bg-sky-600 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Sin permiso
          </button>

          <button
            onClick={() =>
              onChangeFilters({
                ...filters,
                modalityFilter: filters.modalityFilter === 'sin_muerte' ? 'all' : 'sin_muerte',
              })
            }
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              filters.modalityFilter === 'sin_muerte'
                ? 'border-cyan-700 bg-cyan-600 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            <HookBarblessIcon className="h-3.5 w-3.5" />
            Sin muerte
          </button>

          <button
            onClick={() => {
              if (!userCoords) {
                onRequestLocation();
              }
              onChangeFilters({
                ...filters,
                maxDistanceKm: filters.maxDistanceKm === 50 ? null : 50,
              });
            }}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              filters.maxDistanceKm !== null
                ? 'border-indigo-700 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            {filters.maxDistanceKm ? `< ${filters.maxDistanceKm} km` : 'Cerca'}
          </button>

          <button
            onClick={onOpenFilterDrawer}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition border ${
              activeAdvancedCount > 0
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white/95 text-slate-700'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Filtros{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
          </button>
        </div>

        {/* Helpful off-season banner when trout is closed in winter */}
        {openTroutCount === 0 && filters.onlyTrout && (
          <div className="pointer-events-auto mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs text-amber-950 shadow-sm backdrop-blur-sm">
            <span>Veda invernal de trucha en {formatDateShortEs(selectedDate)}.</span>
            <button
              onClick={onQuickJumpSpring}
              className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
            >
              Probar 28 mar 2026
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
