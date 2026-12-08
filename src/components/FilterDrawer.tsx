import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { CcaaMeta, FilterState } from '../types/fishing';

interface FilterDrawerProps {
  open: boolean;
  filters: FilterState;
  ccaaList: CcaaMeta[];
  hasGps: boolean;
  onChange: (next: FilterState) => void;
  onRequestGps: () => void;
  onReset: () => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'Todas las categorías' },
  { value: 'libre', label: 'Aguas Libres (AAL / LSM)' },
  { value: 'libre_excepcion', label: 'Libres con excepción de fechas' },
  { value: 'coto_any', label: 'Todos los Cotos (normal, SM, intensivo)' },
  { value: 'arec', label: 'AREC (Extracción Controlada)' },
  { value: 'are', label: 'ARE (Régimen Especial)' },
  { value: 'eds', label: 'EDS / EDP (Escenario Deportivo)' },
  { value: 'tpc', label: 'TPC (Pesca Controlada · Madrid)' },
  { value: 'tpe', label: 'TPE (Pesca Experimental · Madrid)' },
  { value: 'zpc', label: 'ZPC (Zona Pesca Controlada Cat.)' },
  { value: 'refugio', label: 'Refugios de pesca' },
  { value: 'vedado', label: 'Tramos vedados' },
];

export function FilterDrawer({
  open,
  filters,
  ccaaList,
  hasGps,
  onChange,
  onRequestGps,
  onReset,
  onClose,
}: FilterDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full sm:max-w-lg flex-col rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">Filtros avanzados</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onReset}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
              aria-label="Cerrar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Comunidad Autónoma */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Comunidad Autónoma
            </label>
            <select
              value={filters.ccaaId}
              onChange={(e) => onChange({ ...filters, ccaaId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900"
            >
              <option value="all">Toda España</option>
              {ccaaList
                .filter((c) => c.coverageType !== 'sin_trucha')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.stretchCount ?? 0})
                  </option>
                ))}
            </select>
          </div>

          {/* Categoría */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Tipo de tramo / Categoría
            </label>
            <select
              value={filters.categoryFilter}
              onChange={(e) => onChange({ ...filters, categoryFilter: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900"
            >
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Permiso */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              ¿Necesita permiso / coto?
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'free_only', label: 'Sin permiso' },
                { id: 'permit_only', label: 'Con permiso' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() =>
                    onChange({ ...filters, permitFilter: opt.id as FilterState['permitFilter'] })
                  }
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    filters.permitFilter === opt.id
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Modalidad */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Modalidad
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'all', label: 'Cualquiera' },
                { id: 'sin_muerte', label: 'Sin muerte' },
                { id: 'con_muerte', label: 'Con muerte' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() =>
                    onChange({ ...filters, modalityFilter: opt.id as FilterState['modalityFilter'] })
                  }
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    filters.modalityFilter === opt.id
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cebos / Artes */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Arte / Cebo permitido
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'all', label: 'Todos los cebos' },
                { id: 'mosca', label: 'Mosca artificial' },
                { id: 'cucharilla', label: 'Cucharilla / Señuelo' },
                { id: 'cebo_natural', label: 'Cebo natural' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() =>
                    onChange({ ...filters, baitFilter: opt.id as FilterState['baitFilter'] })
                  }
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    filters.baitFilter === opt.id
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Distancia GPS */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Distancia máxima desde tu ubicación
              </label>
              {!hasGps && (
                <button
                  onClick={onRequestGps}
                  className="text-xs font-semibold text-teal-700 underline"
                >
                  Activar GPS
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[null, 25, 50, 100].map((km) => (
                <button
                  key={String(km)}
                  onClick={() => {
                    if (km !== null && !hasGps) onRequestGps();
                    onChange({ ...filters, maxDistanceKm: km });
                  }}
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    filters.maxDistanceKm === km
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {km === null ? 'Sin límite' : `< ${km} km`}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles extra */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <span className="text-sm font-medium text-slate-800">Solo aguas trucheras</span>
              <input
                type="checkbox"
                checked={filters.onlyTrout}
                onChange={(e) => onChange({ ...filters, onlyTrout: e.target.checked })}
                className="h-5 w-5 accent-teal-700"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <span className="text-sm font-medium text-slate-800">Solo abiertos en la fecha elegida</span>
              <input
                type="checkbox"
                checked={filters.onlyOpen}
                onChange={(e) => onChange({ ...filters, onlyOpen: e.target.checked })}
                className="h-5 w-5 accent-teal-700"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <span className="text-sm font-medium text-slate-800">Ocultar refugios y vedados</span>
              <input
                type="checkbox"
                checked={filters.hideVedados}
                onChange={(e) => onChange({ ...filters, hideVedados: e.target.checked })}
                className="h-5 w-5 accent-teal-700"
              />
            </label>
          </div>
        </div>

        <div className="border-t border-slate-100 p-4 pb-safe">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white active:scale-[0.99]"
          >
            Aplicar filtros
          </button>
        </div>
      </div>
    </div>
  );
}
