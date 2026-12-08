import { startTransition, useEffect, useMemo, useState } from 'react';
import { List } from 'lucide-react';
import { GlossaryBookIcon, OfficialSealIcon, RiverMapIcon } from './components/Icons';
import type {
  CcaaMeta,
  DatasetMeta,
  DateMode,
  FilterState,
  FishingGeoJSON,
  FishingStretchFeature,
  StretchEvaluation,
} from './types/fishing';
import {
  addDaysIso,
  evaluateStretch,
  filterStretches,
  getNextWeekendDates,
  haversineKm,
  isStatusOpen,
} from './lib/regulations';
import { FishingMap } from './components/FishingMap';
import { TopSearchBar } from './components/TopSearchBar';
import { DatePickerModal } from './components/DatePickerModal';
import { FilterDrawer } from './components/FilterDrawer';
import { StretchSheet } from './components/StretchSheet';
import { StretchListView } from './components/StretchListView';
import { GlossaryView } from './components/GlossaryView';
import { GlossaryModal } from './components/GlossaryModal';
import { NormativaView } from './components/NormativaView';

type TabId = 'mapa' | 'lista' | 'glosario' | 'normativa';

const DEFAULT_FILTERS: FilterState = {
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

function computeBounds(list: FishingStretchFeature[]): [[number, number], [number, number]] | null {
  if (list.length === 0) return null;
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const f of list) {
    const [lon, lat] = f.properties.centroid;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  if (!Number.isFinite(minLon)) return null;
  if (minLon === maxLon && minLat === maxLat) {
    return [
      [minLon - 0.03, minLat - 0.03],
      [maxLon + 0.03, maxLat + 0.03],
    ];
  }
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}

export function App() {
  const [tab, setTab] = useState<TabId>('mapa');
  const [stretches, setStretches] = useState<FishingStretchFeature[]>([]);
  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(() => getNextWeekendDates(new Date())[0]);
  const [rangeEndDate, setRangeEndDate] = useState<string>(() =>
    addDaysIso(getNextWeekendDates(new Date())[0], 6)
  );
  const [dateMode, setDateMode] = useState<DateMode>('weekend');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<{ center: [number, number]; zoom?: number; ts: number } | null>(
    null
  );
  const [fitBounds, setFitBounds] = useState<{
    bounds: [[number, number], [number, number]];
    ts: number;
  } | null>(null);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);

  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [glossaryTermId, setGlossaryTermId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [gjResp, metaResp] = await Promise.all([
          fetch('/data/tramos_2026.geojson'),
          fetch('/data/meta_2026.json'),
        ]);
        if (!gjResp.ok || !metaResp.ok) {
          throw new Error('No se pudieron cargar los datos de pesca 2026.');
        }
        const gj = (await gjResp.json()) as FishingGeoJSON;
        const m = (await metaResp.json()) as DatasetMeta;
        if (!active) return;
        setStretches(gj.features || []);
        setMeta(m);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Error cargando el mapa');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const holidaysSet = useMemo(() => {
    const yearKey = selectedDate.slice(0, 4);
    const list = meta?.holidays?.[yearKey] ?? meta?.holidays?.['2026'] ?? [];
    return new Set(list.map((h) => h.date));
  }, [meta, selectedDate]);

  const evalMap = useMemo(() => {
    const map = new Map<string, StretchEvaluation>();
    for (const f of stretches) {
      map.set(
        f.properties.id,
        evaluateStretch(f.properties, selectedDate, dateMode, holidaysSet, rangeEndDate)
      );
    }
    return map;
  }, [stretches, selectedDate, dateMode, holidaysSet, rangeEndDate]);

  const filteredStretches = useMemo(
    () => filterStretches(stretches, evalMap, filters, userCoords),
    [stretches, evalMap, filters, userCoords]
  );

  // Mantener siempre visibles los vedados/refugios en el mapa aunque se busque o filtre,
  // salvo que el usuario active explícitamente "Ocultar refugios y vedados".
  const mapFeatures = useMemo(() => {
    if (filters.hideVedados) return filteredStretches;
    const seen = new Set(filteredStretches.map((f) => f.properties.id));
    const out = [...filteredStretches];
    for (const f of stretches) {
      if (seen.has(f.properties.id)) continue;
      if (filters.ccaaId !== 'all' && f.properties.ccaaId !== filters.ccaaId) continue;
      if (evalMap.get(f.properties.id)?.status === 'vedado') {
        out.push(f);
      }
    }
    return out;
  }, [filteredStretches, stretches, evalMap, filters.hideVedados, filters.ccaaId]);

  const openTroutCount = useMemo(() => {
    let n = 0;
    for (const f of stretches) {
      if (!f.properties.isTroutWater) continue;
      const ev = evalMap.get(f.properties.id);
      if (ev && isStatusOpen(ev.status)) n++;
    }
    return n;
  }, [stretches, evalMap]);

  const selectedFeature = useMemo(
    () => stretches.find((f) => f.properties.id === selectedId) ?? null,
    [stretches, selectedId]
  );

  const ccaaMap = useMemo(() => {
    const m = new Map<string, CcaaMeta>();
    for (const c of meta?.ccaa ?? []) m.set(c.id, c);
    return m;
  }, [meta]);

  const handleRequestLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        setUserCoords(coords);
        setFlyTo({ center: coords, zoom: 10.5, ts: Date.now() });
      },
      () => {
        // Fallback silently if denied
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSelectOnMap = (feat: FishingStretchFeature) => {
    setSelectedId(feat.properties.id);
    setTab('mapa');
    setFlyTo({ center: feat.properties.centroid, zoom: 12.5, ts: Date.now() });
  };

  const handleZoomToStretches = (subset: FishingStretchFeature[]) => {
    const b = computeBounds(subset);
    if (!b) return;
    setTab('mapa');
    setFitBounds({ bounds: b, ts: Date.now() });
  };

  const handleFilterByCcaa = (ccaaId: string) => {
    const next = { ...filters, ccaaId };
    setFilters(next);
    setTab('mapa');
    const subset = stretches.filter((s) => s.properties.ccaaId === ccaaId);
    const b = computeBounds(subset);
    if (b) {
      setFitBounds({ bounds: b, ts: Date.now() });
    }
  };

  const selectedDistKm =
    selectedFeature && userCoords
      ? haversineKm(userCoords, selectedFeature.properties.centroid)
      : null;

  if (loading) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
        <p className="mt-4 text-sm font-bold text-slate-800">Cargando tramos y vedas 2026…</p>
        <p className="mt-1 text-xs text-slate-500">Preparando mapa interactivo de toda España</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <p className="text-base font-bold text-red-700">Error cargando datos</p>
        <p className="mt-1 text-sm text-slate-600">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-50">
      {/* Search + Date + Quick Chips shared across Mapa and Lista */}
      {(tab === 'mapa' || tab === 'lista') && (
        <TopSearchBar
          selectedDate={selectedDate}
          rangeEndDate={rangeEndDate}
          dateMode={dateMode}
          filters={filters}
          allStretches={stretches}
          filteredStretches={filteredStretches}
          evalMap={evalMap}
          userCoords={userCoords}
          openTroutCount={openTroutCount}
          onChangeFilters={setFilters}
          onOpenDateModal={() => setDateModalOpen(true)}
          onOpenFilterDrawer={() => setFilterDrawerOpen(true)}
          onRequestLocation={handleRequestLocation}
          onQuickJumpSpring={() => {
            setSelectedDate('2026-03-28');
            setDateMode('weekend');
          }}
          onSelectStretchFromSearch={(feat) => {
            setFilters({
              ...filters,
              search: '',
              onlyTrout: feat.properties.isTroutWater ? filters.onlyTrout : false,
            });
            handleSelectOnMap(feat);
          }}
          onZoomToStretches={handleZoomToStretches}
        />
      )}

      {/* Main Content */}
      <main className="h-full w-full">
        <div className={tab === 'mapa' ? 'h-full w-full' : 'hidden'}>
          <FishingMap
            features={mapFeatures}
            matchCount={filteredStretches.length}
            evalMap={evalMap}
            selectedId={selectedId}
            flyTo={flyTo}
            fitBounds={fitBounds}
            userCoords={userCoords}
            onSelectStretch={(id) => setSelectedId(id)}
            onLocateUser={handleRequestLocation}
          />
        </div>

        {tab === 'lista' && (
          <StretchListView
            features={filteredStretches}
            evalMap={evalMap}
            userCoords={userCoords}
            onSelectOnMap={handleSelectOnMap}
          />
        )}

        {tab === 'glosario' && <GlossaryView />}

        {tab === 'normativa' && (
          <NormativaView
            year={meta?.year ?? 2026}
            ccaaList={meta?.ccaa ?? []}
            onFilterByCcaa={handleFilterByCcaa}
          />
        )}
      </main>

      {/* Stretch Detail Bottom Sheet (only over Map) */}
      {tab === 'mapa' && selectedFeature && (
        <StretchSheet
          stretch={selectedFeature.properties}
          evaluation={evalMap.get(selectedFeature.properties.id) ?? null}
          ccaaMeta={ccaaMap.get(selectedFeature.properties.ccaaId)}
          distanceKm={selectedDistKm}
          onClose={() => setSelectedId(null)}
          onOpenGlossary={(id) => setGlossaryTermId(id)}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {[
            { id: 'mapa', label: 'Mapa', Icon: RiverMapIcon },
            { id: 'lista', label: 'Lista', Icon: List },
            { id: 'glosario', label: 'Glosario', Icon: GlossaryBookIcon },
            { id: 'normativa', label: 'Normativa', Icon: OfficialSealIcon },
          ].map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id as TabId)}
                className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-semibold transition ${
                  active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`h-5 w-5 mb-0.5 ${active ? 'stroke-[2.4]' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <DatePickerModal
        open={dateModalOpen}
        selectedDate={selectedDate}
        rangeEndDate={rangeEndDate}
        dateMode={dateMode}
        holidaysSet={holidaysSet}
        onSelectDate={(iso, mode, endIso) => {
          startTransition(() => {
            setSelectedDate(iso);
            setDateMode(mode);
            if (endIso) setRangeEndDate(endIso);
          });
        }}
        onClose={() => setDateModalOpen(false)}
      />

      <FilterDrawer
        open={filterDrawerOpen}
        filters={filters}
        ccaaList={meta?.ccaa ?? []}
        hasGps={Boolean(userCoords)}
        onChange={setFilters}
        onRequestGps={handleRequestLocation}
        onReset={() => setFilters(DEFAULT_FILTERS)}
        onClose={() => setFilterDrawerOpen(false)}
      />

      <GlossaryModal termId={glossaryTermId} onClose={() => setGlossaryTermId(null)} />
    </div>
  );
}

export default App;
