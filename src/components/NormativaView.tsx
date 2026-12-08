import { ExternalLink, RefreshCw, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import type { CcaaMeta } from '../types/fishing';
import { OfficialSealIcon } from './Icons';

interface NormativaViewProps {
  year: number;
  ccaaList: CcaaMeta[];
  onFilterByCcaa: (ccaaId: string) => void;
}

export function NormativaView({ year, ccaaList, onFilterByCcaa }: NormativaViewProps) {
  return (
    <div className="h-full overflow-y-auto bg-slate-50 pb-24 pt-safe">
      <div className="border-b border-slate-200 bg-white px-4 py-4">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center gap-2">
            <OfficialSealIcon className="h-5 w-5 text-teal-700" />
            <h1 className="text-lg font-bold text-slate-900">Normativa {year} por Comunidad</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Resumen oficial de órdenes de vedas {year}, validez de la Licencia Interautonómica y cobertura GIS en toda España.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-3 p-4">
        {/* Aviso legal */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <p>
            <strong>Aviso importante:</strong> esta app facilita la consulta sobre el terreno, pero el único documento con validez jurídica es la Orden de Vedas publicada en el Boletín Oficial de cada comunidad autónoma.
          </p>
        </div>

        {/* Tarjetas por CCAA */}
        {ccaaList.map((c) => (
          <article
            key={c.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">{c.name}</h2>
                <p className="text-[11px] font-medium text-slate-500">{c.normativa2026}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  c.coverageType === 'gis_oficial' || c.coverageType === 'boletin_oficial_2026'
                    ? 'bg-emerald-100 text-emerald-900'
                    : c.coverageType === 'catalogo_base_2026'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {c.coverageType === 'gis_oficial'
                  ? `GIS Oficial (${c.stretchCount ?? 0})`
                  : c.coverageType === 'boletin_oficial_2026'
                    ? `BO Oficial ${year} (${c.stretchCount ?? 0})`
                    : c.coverageType === 'catalogo_base_2026'
                      ? `Orientativo ${year} · Verificar BO (${c.stretchCount ?? 0})`
                      : 'Sin trucha'}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-700">{c.resumenGeneral2026}</p>

            <div className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Días inhábiles: </span>
              {c.diasInhabilesGenerales}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  c.interautonomicaValida
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-800'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {c.interautonomicaValida
                  ? 'Acepta Licencia Interautonómica'
                  : 'Requiere licencia propia'}
              </span>

              <div className="flex items-center gap-2">
                {(c.stretchCount ?? 0) > 0 && (
                  <button
                    onClick={() => onFilterByCcaa(c.id)}
                    className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Ver en mapa
                  </button>
                )}
                <a
                  href={c.boletinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Portal <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </article>
        ))}

        {/* Cómo actualizar cada año (2027+) */}
        <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-teal-950">
            <RefreshCw className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold">¿Cómo actualizar la app para 2027?</h2>
          </div>
          <p className="text-xs leading-relaxed text-teal-900">
            Entre diciembre y marzo salen las nuevas Órdenes de Vedas. El proyecto incluye un pipeline en Python para actualizar todo en pocos minutos:
          </p>
          <ol className="list-decimal pl-4 space-y-1.5 text-xs text-teal-950">
            <li>
              <strong>Re-sincronizar capas oficiales (CyL, Navarra, CLM):</strong> descarga automáticamente los nuevos tramos y fechas del año.
            </li>
            <li>
              <strong>Actualizar festivos y catálogos regionales:</strong> edita <code>data/holidays.json</code> y los JSON en <code>data/manual_ccaa_2026/</code> (las fechas relativas como &ldquo;Tercer sábado de marzo&rdquo; se recalculan solas para 2027).
            </li>
            <li>
              <strong>Reconstruir y validar:</strong> genera el GeoJSON optimizado para el móvil y valida que no haya errores.
            </li>
          </ol>
          <div className="rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-teal-200 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-slate-400 mb-1">
              <Terminal className="h-3.5 w-3.5" /> Comandos de actualización anual
            </div>
            <div>python scripts/sync_gis.py --year 2027</div>
            <div>python scripts/build_dataset.py --year 2027</div>
            <div>python scripts/validate_data.py</div>
          </div>
          <p className="text-[11px] text-teal-800">
            Consulta el archivo <code>ACTUALIZACION_ANUAL.md</code> del proyecto para la guía paso a paso y la plantilla de prompt para extraer cambios directamente desde los PDFs de los boletines de 2027.
          </p>
        </section>
      </div>
    </div>
  );
}
