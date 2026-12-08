import { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Navigation,
  Ruler,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import type { CcaaMeta, FishingStretchProperties, StretchEvaluation } from '../types/fishing';
import { formatWeekdayPills } from '../lib/regulations';
import { HookBarblessIcon, OfficialSealIcon, TroutIcon } from './Icons';

interface StretchSheetProps {
  stretch: FishingStretchProperties | null;
  evaluation: StretchEvaluation | null;
  ccaaMeta: CcaaMeta | undefined;
  distanceKm: number | null;
  onClose: () => void;
  onOpenGlossary: (termId: string) => void;
}

function getStatusStyles(status: StretchEvaluation['status']) {
  switch (status) {
    case 'open_cm':
      return {
        bg: 'bg-emerald-50 border-emerald-200',
        badge: 'bg-emerald-600 text-white',
        text: 'text-emerald-950',
        Icon: CheckCircle2,
      };
    case 'open_sm':
      return {
        bg: 'bg-sky-50 border-sky-200',
        badge: 'bg-sky-600 text-white',
        text: 'text-sky-950',
        Icon: CheckCircle2,
      };
    case 'open_partial':
      return {
        bg: 'bg-lime-50 border-lime-200',
        badge: 'bg-lime-600 text-white',
        text: 'text-lime-950',
        Icon: CalendarClock,
      };
    case 'closed_weekday':
      return {
        bg: 'bg-amber-50 border-amber-200',
        badge: 'bg-amber-600 text-white',
        text: 'text-amber-950',
        Icon: CalendarClock,
      };
    case 'vedado':
      return {
        bg: 'bg-red-50 border-red-200',
        badge: 'bg-red-600 text-white',
        text: 'text-red-950',
        Icon: ShieldAlert,
      };
    default:
      return {
        bg: 'bg-slate-100 border-slate-200',
        badge: 'bg-slate-600 text-white',
        text: 'text-slate-900',
        Icon: XCircle,
      };
  }
}

function mapCategoryToGlossary(code: string, category: string): string {
  const c = code.toUpperCase().trim();
  if (c === 'AT-AM') return 'AT_AM';
  if (c === 'AT-BM') return 'AT_BM';
  if (c === 'CE') return 'CE';
  if (c === 'CI' || c === 'CRS') return 'COTO_INTENSIVO';
  if (c === 'TPS') return 'TPS';
  if (c === 'ED' || c.includes('EDS') || c.includes('EDP') || c.includes('EFP')) return 'EDS';
  if (c === 'APP') return 'APP';
  if (c === 'VD' || c.includes('/VP') || c.includes('/VT') || c.includes('VED')) return 'VEDADO';
  if (c === 'RP' || c.includes('REFUG')) return 'REFUGIO';
  if (c.startsWith('RSS') || c.startsWith('RSM') || c.startsWith('RC/')) return 'RSS_RSM';
  if (c === 'AT-CYS' || c === 'ZT' || c === 'ZT-SM') return 'TRUCHERO';
  if (c.includes('AREC')) return 'AREC';
  if (c.includes('ARE')) return 'ARE';
  if (c.includes('TPC')) return 'TPC';
  if (c.includes('TPE')) return 'TPE';
  if (c.includes('AAL_E')) return 'AAL_E';
  if (c.includes('AAL')) return 'AAL';
  if (c.includes('ZPC')) return 'ZPC';
  if (c.includes('LSM')) return 'LSM';
  if (category === 'refugio') return 'REFUGIO';
  if (category === 'vedado') return 'VEDADO';
  if (category === 'coto_sin_muerte') return 'COTO_SM';
  if (category === 'coto_intensivo') return 'COTO_INTENSIVO';
  if (category === 'coto') return 'COTO';
  return 'AAL';
}

export function StretchSheet({
  stretch,
  evaluation,
  ccaaMeta,
  distanceKm,
  onClose,
  onOpenGlossary,
}: StretchSheetProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  if (!stretch || !evaluation) return null;

  const handleCopyCode = () => {
    const val = stretch.code || stretch.id;
    navigator.clipboard?.writeText(val).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    });
  };

  const st = getStatusStyles(evaluation.status);
  const StatusIcon = st.Icon;
  const glossaryCatId = mapCategoryToGlossary(stretch.categoryCode, stretch.category);
  const categoryBadgeText =
    stretch.categoryCode === 'AT-BM'
      ? 'Tramo libre · Baja Montaña (AT-BM)'
      : stretch.categoryCode === 'AT-AM'
        ? 'Tramo libre · Alta Montaña (AT-AM)'
        : stretch.categoryCode &&
            stretch.categoryLabel &&
            !stretch.categoryLabel.includes(stretch.categoryCode)
          ? `${stretch.categoryCode} · ${stretch.categoryLabel}`
          : stretch.categoryLabel || stretch.categoryCode;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${stretch.centroid[1]},${stretch.centroid[0]}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center pointer-events-none pb-16 sm:pb-20">
      <div className="pointer-events-auto flex max-h-[74dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Drag handle & Header */}
        <div className="shrink-0 px-4 pt-2.5 pb-3 border-b border-slate-100">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-300" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <span>{stretch.ccaaName}</span>
                {stretch.province && (
                  <>
                    <span>·</span>
                    <span>{stretch.province}</span>
                  </>
                )}
                {distanceKm !== null && (
                  <>
                    <span>·</span>
                    <span className="text-indigo-700 font-bold">a {distanceKm.toFixed(1)} km</span>
                  </>
                )}
              </div>
              <h2 className="mt-0.5 text-lg font-extrabold text-slate-900 leading-snug">
                {stretch.name}
              </h2>
              {stretch.river && stretch.river !== stretch.name && (
                <p className="text-xs font-medium text-slate-500">
                  {stretch.river}
                  {stretch.basin ? ` · Cuenca ${stretch.basin}` : ''}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="shrink-0 rounded-full bg-slate-100 p-2 text-slate-500 hover:bg-slate-200"
              aria-label="Cerrar ficha"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Interactive Glossary Badges */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => onOpenGlossary(glossaryCatId)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <span>{categoryBadgeText}</span>
              <HelpCircle className="h-3 w-3 opacity-80" />
            </button>

            <button
              onClick={() => onOpenGlossary('TRUCHERO')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                stretch.isTroutWater
                  ? 'border-teal-200 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              <TroutIcon className="h-3.5 w-3.5" />
              {stretch.isTroutWater ? 'Aguas Trucheras' : 'No Truchero'}
            </button>

            <button
              onClick={() =>
                onOpenGlossary(
                  stretch.modality === 'sin_muerte'
                    ? 'SIN_MUERTE'
                    : stretch.modality === 'con_muerte'
                      ? 'CON_MUERTE'
                      : 'MIXTO'
                )
              }
              className="inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-cyan-900"
            >
              {stretch.modality === 'sin_muerte' && <HookBarblessIcon className="h-3 w-3" />}
              <span>
                {stretch.modality === 'sin_muerte'
                  ? 'Sin muerte'
                  : stretch.modality === 'con_muerte'
                    ? 'Con muerte'
                    : stretch.modality === 'vedado'
                      ? 'Vedado'
                      : 'Mixto'}
              </span>
              <HelpCircle className="h-3 w-3 opacity-70" />
            </button>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                stretch.needsPermit
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {stretch.needsPermit ? <Ticket className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
              {stretch.needsPermit ? 'Requiere permiso/pase' : 'Sin permiso diario'}
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
          {/* Status Banner for selected date */}
          <div className={`rounded-2xl border p-3.5 ${st.bg}`}>
            <div className="flex items-start gap-2.5">
              <StatusIcon className={`h-5 w-5 shrink-0 mt-0.5 ${st.text}`} />
              <div>
                <p className={`text-sm font-extrabold ${st.text}`}>{evaluation.headline}</p>
                <p className={`mt-0.5 text-xs ${st.text} opacity-85`}>{evaluation.subline}</p>
              </div>
            </div>
            {evaluation.dayBreakdown && evaluation.dayBreakdown.length > 0 && (
              <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                {evaluation.dayBreakdown.map((d) => {
                  const tag =
                    d.status === 'open_cm'
                      ? { txt: 'Con muerte', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' }
                      : d.status === 'open_sm'
                        ? { txt: 'Sin muerte', cls: 'text-sky-700 bg-sky-50 border-sky-200' }
                        : d.status === 'closed_weekday'
                          ? { txt: 'Inhábil', cls: 'text-amber-800 bg-amber-50 border-amber-200' }
                          : d.status === 'vedado'
                            ? { txt: 'Vedado', cls: 'text-red-700 bg-red-50 border-red-200' }
                            : { txt: 'Veda', cls: 'text-slate-600 bg-slate-100 border-slate-200' };
                  return (
                    <div
                      key={d.date}
                      className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${tag.cls}`}
                    >
                      <span className="truncate">{d.label}</span>
                      <span className="shrink-0 font-bold">{tag.txt}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Periodos hábiles (soporta 1 o 2 periodos) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Periodos hábiles 2026 ({stretch.periods.length})
            </h3>
            {stretch.periods.length === 0 ? (
              <p className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-900 border border-red-100">
                Sin periodo hábil de pesca (tramo vedado o refugio de pesca).
              </p>
            ) : (
              <div className="space-y-2">
                {stretch.periods.map((per, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{per.label}</span>
                      <span className="rounded-lg bg-white px-2 py-0.5 font-semibold text-teal-800 border border-slate-200">
                        {per.startDate} → {per.endDate}
                      </span>
                    </div>
                    {per.rawPeriod && (
                      <p className="mt-1 text-[11px] text-slate-500">{per.rawPeriod}</p>
                    )}
                    <div className="mt-2 space-y-1">
                      {per.allowedDaysSM.length > 0 && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-sky-50/80 px-2.5 py-1.5 text-sky-950">
                          <span className="font-semibold">Sin muerte:</span>
                          <span className="text-right">
                            {formatWeekdayPills(per.allowedDaysSM, per.holidaysSM)}
                          </span>
                        </div>
                      )}
                      {per.allowedDaysCM.length > 0 && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/80 px-2.5 py-1.5 text-emerald-950">
                          <span className="font-semibold">Con muerte:</span>
                          <span className="text-right">
                            {formatWeekdayPills(per.allowedDaysCM, per.holidaysCM)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Permiso y Licencia */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-slate-500">Permisos y Licencia</span>
              {ccaaMeta && (
                <button
                  onClick={() => onOpenGlossary('LICENCIA_INTERAUTONOMICA')}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    ccaaMeta.interautonomicaValida
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  {ccaaMeta.interautonomicaValida
                    ? 'Válida Interautonómica'
                    : 'Solo licencia autonómica'}
                </button>
              )}
            </div>
            <p className="text-slate-700 leading-relaxed">{stretch.permitInfo}</p>
          </div>

          {/* Detalles técnicos: Límites, talla, cupo, cebos */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Talla mínima</span>
              <span className="mt-0.5 block font-bold text-slate-900">
                {stretch.minSizeCm ? `${stretch.minSizeCm} cm` : 'Sin talla (SM / N.A.)'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Cupo diario</span>
              <span className="mt-0.5 block font-bold text-slate-900">
                {stretch.dailyQuota === 0
                  ? '0 (Captura y suelta)'
                  : stretch.dailyQuota
                    ? `${stretch.dailyQuota} truchas`
                    : 'Según orden'}
              </span>
            </div>
            {stretch.lengthKm && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                  <Ruler className="h-3 w-3" /> Longitud
                </span>
                <span className="mt-0.5 block font-bold text-slate-900">{stretch.lengthKm} km</span>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Código tramo</span>
                <button
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-teal-700 hover:text-teal-900"
                  title="Copiar código para buscarlo en el visor oficial"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3 w-3" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copiar
                    </>
                  )}
                </button>
              </div>
              <span className="mt-0.5 block font-mono font-bold text-slate-900 truncate">
                {stretch.code || stretch.id}
              </span>
            </div>
          </div>

          {/* Tarjeta dedicada de trazabilidad oficial */}
          <div
            className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
              stretch.sourceType === 'catalogo_base_2026'
                ? 'border-amber-200 bg-amber-50/70'
                : 'border-emerald-200 bg-emerald-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <OfficialSealIcon
                  className={`h-4 w-4 ${
                    stretch.sourceType === 'catalogo_base_2026' ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                />
                <span>Fuente oficial de este tramo</span>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  stretch.sourceType === 'catalogo_base_2026'
                    ? 'bg-amber-200/80 text-amber-950'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {stretch.sourceType === 'gis_oficial'
                  ? 'GIS Oficial 2026'
                  : stretch.sourceType === 'boletin_oficial_2026'
                    ? 'Boletín Oficial 2026'
                    : 'Orientativo · Verificar BO'}
              </span>
            </div>

            <div className="space-y-1 text-slate-700">
              {(stretch.sourceDocument || ccaaMeta?.normativa2026) && (
                <p>
                  <span className="font-semibold text-slate-900">Normativa: </span>
                  {stretch.sourceDocument || ccaaMeta?.normativa2026}
                </p>
              )}
              {stretch.sourceName && (
                <p>
                  <span className="font-semibold text-slate-900">Origen: </span>
                  {stretch.sourceName}
                </p>
              )}
            </div>

            {stretch.sourceType === 'catalogo_base_2026' && (
              <p className="flex items-start gap-1.5 text-[11px] text-amber-950 pt-0.5">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700 mt-0.5" />
                <span>
                  Esta comunidad aún no publica capa GIS abierta: comprueba los límites exactos en su Boletín Oficial antes de pescar.
                </span>
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {stretch.officialInfoUrl && (
                <a
                  href={stretch.officialInfoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-900 border border-slate-200 shadow-2xs hover:border-teal-600"
                >
                  <ExternalLink className="h-3 w-3 text-teal-700" />
                  {stretch.ccaaId === 'madrid'
                    ? 'Abrir PDF BOCM 2026'
                    : stretch.sourceType === 'gis_oficial'
                      ? 'Abrir Visor GIS oficial'
                      : 'Abrir fuente oficial'}
                </a>
              )}
              {stretch.sourceRawUrl && stretch.sourceRawUrl !== stretch.officialInfoUrl && (
                <a
                  href={stretch.sourceRawUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 border border-slate-200 shadow-2xs hover:border-teal-600"
                >
                  <ExternalLink className="h-3 w-3 text-slate-500" />
                  {stretch.sourceType === 'gis_oficial'
                    ? 'Ver visor cartográfico oficial'
                    : 'Boletín oficial CCAA'}
                </a>
              )}
              {ccaaMeta?.boletinUrl &&
                ccaaMeta.boletinUrl !== stretch.officialInfoUrl &&
                ccaaMeta.boletinUrl !== stretch.sourceRawUrl && (
                  <a
                    href={ccaaMeta.boletinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 border border-slate-200 shadow-2xs hover:border-teal-600"
                  >
                    <ExternalLink className="h-3 w-3 text-slate-500" />
                    Normativa CCAA
                  </a>
                )}
            </div>
          </div>

          {(stretch.upperLimit || stretch.lowerLimit) && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Límites del tramo</span>
              {stretch.upperLimit && (
                <p className="text-slate-700">
                  <span className="font-semibold">Superior / Info: </span>
                  {stretch.upperLimit}
                </p>
              )}
              {stretch.lowerLimit && (
                <p className="text-slate-700">
                  <span className="font-semibold">Inferior: </span>
                  {stretch.lowerLimit}
                </p>
              )}
            </div>
          )}

          {(stretch.baitsSM || stretch.baits) && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Cebos y artes</span>
              {stretch.baitsSM && (
                <p className="text-slate-700">
                  <span className="font-semibold">Sin muerte: </span>
                  {stretch.baitsSM}
                </p>
              )}
              {stretch.baits && stretch.baits !== stretch.baitsSM && (
                <p className="text-slate-700">
                  <span className="font-semibold">General / Con muerte: </span>
                  {stretch.baits}
                </p>
              )}
            </div>
          )}

          {stretch.notes && (
            <p className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-950 border border-amber-200/60">
              <span className="font-bold">Observaciones: </span>
              {stretch.notes}
            </p>
          )}
        </div>

        {/* Sticky bottom actions */}
        <div className="shrink-0 grid grid-cols-3 gap-2 border-t border-slate-100 bg-white px-4 py-3">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white active:scale-95"
          >
            <Navigation className="h-3.5 w-3.5" />
            Cómo llegar
          </a>
          <a
            href={stretch.permitUrl || ccaaMeta?.permisosUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-800 active:scale-95"
          >
            <Ticket className="h-3.5 w-3.5" />
            Permisos
          </a>
          <a
            href={ccaaMeta?.boletinUrl || stretch.officialInfoUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-800 active:scale-95"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Normativa
          </a>
        </div>
      </div>
    </div>
  );
}
