import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronRight, MapPin, ShieldCheck, Ticket } from 'lucide-react';
import type { FishingStretchFeature, StretchEvaluation } from '../types/fishing';
import { haversineKm, isStatusOpen } from '../lib/regulations';
import { TroutIcon } from './Icons';

interface StretchListViewProps {
  features: FishingStretchFeature[];
  evalMap: Map<string, StretchEvaluation>;
  userCoords: [number, number] | null;
  onSelectOnMap: (feat: FishingStretchFeature) => void;
}

type SortKey = 'status' | 'distance' | 'name';

const STATUS_BADGE: Record<StretchEvaluation['status'], { label: string; cls: string }> = {
  open_cm: { label: 'Abierto · Con muerte', cls: 'bg-emerald-100 text-emerald-900' },
  open_sm: { label: 'Abierto · Sin muerte', cls: 'bg-sky-100 text-sky-900' },
  open_partial: { label: 'Abierto 1 día finde', cls: 'bg-lime-100 text-lime-900' },
  closed_weekday: { label: 'Cerrado · Día inhábil', cls: 'bg-amber-100 text-amber-900' },
  closed_season: { label: 'Fuera de temporada', cls: 'bg-slate-200 text-slate-700' },
  vedado: { label: 'Vedado / Refugio', cls: 'bg-red-100 text-red-900' },
};

export function StretchListView({
  features,
  evalMap,
  userCoords,
  onSelectOnMap,
}: StretchListViewProps) {
  const [sortBy, setSortBy] = useState<SortKey>(userCoords ? 'distance' : 'status');
  const [limit, setLimit] = useState(50);

  const sorted = useMemo(() => {
    const arr = [...features];
    arr.sort((a, b) => {
      if (sortBy === 'distance' && userCoords) {
        return haversineKm(userCoords, a.properties.centroid) - haversineKm(userCoords, b.properties.centroid);
      }
      if (sortBy === 'status') {
        const ea = evalMap.get(a.properties.id)?.status ?? 'closed_season';
        const eb = evalMap.get(b.properties.id)?.status ?? 'closed_season';
        const oa = isStatusOpen(ea) ? 0 : ea === 'closed_weekday' ? 1 : 2;
        const ob = isStatusOpen(eb) ? 0 : eb === 'closed_weekday' ? 1 : 2;
        if (oa !== ob) return oa - ob;
      }
      return a.properties.name.localeCompare(b.properties.name, 'es');
    });
    return arr;
  }, [features, evalMap, sortBy, userCoords]);

  const visible = sorted.slice(0, limit);

  return (
    <div className="h-full overflow-y-auto bg-slate-50 pt-36 pb-24 px-3">
      <div className="mx-auto max-w-2xl">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-bold text-slate-600">
            Mostrando {visible.length} de {sorted.length.toLocaleString('es-ES')} tramos
          </span>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
            <ArrowUpDown className="h-3.5 w-3.5 text-teal-700" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="bg-transparent focus:outline-hidden"
            >
              <option value="status">Abiertos primero</option>
              {userCoords && <option value="distance">Más cercanos (GPS)</option>}
              <option value="name">Nombre A–Z</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          {visible.map((feat) => {
            const p = feat.properties;
            const ev = evalMap.get(p.id);
            const badge = STATUS_BADGE[ev?.status ?? 'closed_season'];
            const dist = userCoords ? haversineKm(userCoords, p.centroid) : null;

            return (
              <button
                key={p.id}
                onClick={() => onSelectOnMap(feat)}
                className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition active:scale-[0.99] hover:border-teal-500"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {p.categoryCode}
                      </span>
                      {p.isTroutWater && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                          <TroutIcon className="h-3 w-3" /> Trucha
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-slate-900 truncate">{p.name}</h3>
                    <p className="text-xs text-slate-500">
                      {p.ccaaName}
                      {p.province ? ` · ${p.province}` : ''}
                      {dist !== null ? ` · ${dist.toFixed(1)} km` : ''}
                    </p>
                  </div>

                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 mt-1" />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    {p.needsPermit ? (
                      <>
                        <Ticket className="h-3.5 w-3.5 text-amber-600" /> Con permiso/pase
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Libre
                      </>
                    )}
                  </span>
                  {ev?.nextOpenDate && !isStatusOpen(ev.status) && (
                    <span className="text-slate-500">Abre: {ev.nextOpenDate}</span>
                  )}
                  {p.periods[0] && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="h-3 w-3" /> {p.periods[0].startDate} → {p.periods[p.periods.length - 1].endDate}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {sorted.length > visible.length && (
          <button
            onClick={() => setLimit((l) => l + 50)}
            className="mt-4 w-full rounded-xl border border-slate-300 bg-white py-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Cargar 50 tramos más ({sorted.length - visible.length} restantes)
          </button>
        )}

        {sorted.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No hay tramos que coincidan con los filtros actuales. Prueba a cambiar la fecha o ampliar los filtros.
          </div>
        )}
      </div>
    </div>
  );
}
