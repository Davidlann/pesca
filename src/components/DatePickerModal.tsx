import { useEffect, useState } from 'react';
import { Calendar, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import type { DateMode } from '../types/fishing';
import { addDaysIso, formatDateShortEs, getNextWeekendDates, parseIsoDate, toIsoDate } from '../lib/regulations';

interface DatePickerModalProps {
  open: boolean;
  selectedDate: string;
  rangeEndDate: string;
  dateMode: DateMode;
  holidaysSet?: Set<string>;
  onSelectDate: (iso: string, mode: DateMode, endIso?: string) => void;
  onClose: () => void;
}

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const WEEKDAYS_HEADER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const SEASON_PRESETS_2026 = [
  { label: 'Apertura Sur · 21 mar', date: '2026-03-21', mode: 'single' as DateMode },
  { label: 'Apertura Norte · 28 mar', date: '2026-03-28', mode: 'single' as DateMode },
  { label: 'Semana Santa', date: '2026-03-28', endDate: '2026-04-05', mode: 'range' as DateMode },
  { label: '10 de julio', date: '2026-07-10', mode: 'single' as DateMode },
  { label: '1–15 julio', date: '2026-07-01', endDate: '2026-07-15', mode: 'range' as DateMode },
  { label: 'Prórroga otoño · 26 sep', date: '2026-09-26', mode: 'weekend' as DateMode },
];

function diffDaysIso(a: string, b: string): number {
  return Math.round((parseIsoDate(b).getTime() - parseIsoDate(a).getTime()) / 86_400_000);
}

export function DatePickerModal({
  open,
  selectedDate,
  rangeEndDate,
  dateMode,
  holidaysSet,
  onSelectDate,
  onClose,
}: DatePickerModalProps) {
  const [draftMode, setDraftMode] = useState<DateMode>(dateMode);
  const [draftDate, setDraftDate] = useState<string>(selectedDate);
  const [draftEndDate, setDraftEndDate] = useState<string>(rangeEndDate);
  const [viewYear, setViewYear] = useState<number>(() => Number(selectedDate.slice(0, 4)) || 2026);
  const [viewMonth, setViewMonth] = useState<number>(() => (Number(selectedDate.slice(5, 7)) || 1) - 1);
  const [pickingRangeEnd, setPickingRangeEnd] = useState(false);
  const [rangeClamped, setRangeClamped] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraftMode(dateMode);
    setDraftDate(selectedDate);
    const validEnd =
      rangeEndDate >= selectedDate && diffDaysIso(selectedDate, rangeEndDate) < 31
        ? rangeEndDate
        : addDaysIso(selectedDate, 6);
    setDraftEndDate(validEnd);
    setViewYear(Number(selectedDate.slice(0, 4)) || 2026);
    setViewMonth((Number(selectedDate.slice(5, 7)) || 1) - 1);
    setPickingRangeEnd(false);
    setRangeClamped(false);
  }, [open, selectedDate, rangeEndDate, dateMode]);

  if (!open) return null;

  const todayIso = toIsoDate(new Date());
  const tomorrowIso = addDaysIso(todayIso, 1);
  const [nextSat, nextSun] = getNextWeekendDates(new Date());

  const [wkSat, wkSun] = getNextWeekendDates(parseIsoDate(draftDate));
  const rangeDays = Math.max(1, Math.min(31, diffDaysIso(draftDate, draftEndDate) + 1));

  const firstWeekday = new Date(viewYear, viewMonth, 1, 12, 0, 0).getDay();
  const leadingEmpty = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0, 12, 0, 0).getDate();
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const handleModeSwitch = (nextMode: DateMode) => {
    setPickingRangeEnd(false);
    setRangeClamped(false);
    if (nextMode === 'weekend') {
      const [s] = getNextWeekendDates(parseIsoDate(draftDate));
      setDraftDate(s);
    } else if (nextMode === 'range') {
      const end =
        draftEndDate >= draftDate && diffDaysIso(draftDate, draftEndDate) < 31
          ? draftEndDate
          : addDaysIso(draftDate, 6);
      setDraftEndDate(end);
    }
    setDraftMode(nextMode);
  };

  const handleDayClick = (iso: string) => {
    if (draftMode === 'single') {
      setDraftDate(iso);
      return;
    }
    if (draftMode === 'weekend') {
      const [sat] = getNextWeekendDates(parseIsoDate(iso));
      setDraftDate(sat);
      return;
    }
    if (!pickingRangeEnd) {
      setDraftDate(iso);
      setDraftEndDate(iso);
      setPickingRangeEnd(true);
      setRangeClamped(false);
      return;
    }
    const start = iso < draftDate ? iso : draftDate;
    let end = iso < draftDate ? draftDate : iso;
    if (diffDaysIso(start, end) + 1 > 31) {
      end = addDaysIso(start, 30);
      setRangeClamped(true);
    } else {
      setRangeClamped(false);
    }
    setDraftDate(start);
    setDraftEndDate(end);
    setPickingRangeEnd(false);
  };

  const stepMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const applyDraft = () => {
    onSelectDate(draftDate, draftMode, draftMode === 'range' ? draftEndDate : undefined);
    onClose();
  };

  let ctaLabel = `Aplicar · ${formatDateShortEs(draftDate)}`;
  if (draftMode === 'weekend') {
    ctaLabel = `Aplicar finde · ${wkSat.slice(8)}–${formatDateShortEs(wkSun).slice(4)}`;
  } else if (draftMode === 'range') {
    ctaLabel = `Aplicar periodo · ${formatDateShortEs(draftDate).slice(4)} – ${formatDateShortEs(draftEndDate).slice(4)} (${rangeDays} ${rangeDays === 1 ? 'día' : 'días'})`;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full sm:max-w-md flex-col rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">Elegir fecha o periodo</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {/* Accesos instantáneos (1 toque y aplica) */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayIso, 'single');
                onClose();
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center text-xs font-semibold text-slate-800 hover:border-teal-600 active:scale-95"
            >
              Hoy
              <span className="block text-[10px] font-normal text-slate-500">
                {formatDateShortEs(todayIso)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectDate(tomorrowIso, 'single');
                onClose();
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center text-xs font-semibold text-slate-800 hover:border-teal-600 active:scale-95"
            >
              Mañana
              <span className="block text-[10px] font-normal text-slate-500">
                {formatDateShortEs(tomorrowIso)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectDate(nextSat, 'weekend');
                onClose();
              }}
              className="rounded-xl border border-teal-200 bg-teal-50 px-2 py-2 text-center text-xs font-semibold text-teal-900 hover:border-teal-600 active:scale-95"
            >
              Próximo finde
              <span className="block text-[10px] font-normal text-teal-700">
                {nextSat.slice(8)}–{nextSun.slice(8)}
              </span>
            </button>
          </div>

          {/* Selector de modo */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('single')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                draftMode === 'single' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Un día
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('weekend')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                draftMode === 'weekend' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Finde
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('range')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                draftMode === 'range' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Periodo
            </button>
          </div>

          {/* Salto rápido de mes y año + calendario inline */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
            {/* Año y selector rápido de mes */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-teal-600 active:scale-95"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-slate-900">
                  {MONTHS_FULL[viewMonth]}
                </span>
                <div className="flex items-center rounded-lg border border-slate-200 bg-white px-1 py-0.5 text-xs font-bold text-slate-700">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    className="px-1 text-slate-400 hover:text-teal-700"
                    aria-label="Año anterior"
                  >
                    ‹
                  </button>
                  <span className="px-1">{viewYear}</span>
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y + 1)}
                    className="px-1 text-slate-400 hover:text-teal-700"
                    aria-label="Año siguiente"
                  >
                    ›
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-teal-600 active:scale-95"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* 12 meses en 1 toque */}
            <div className="grid grid-cols-6 gap-1">
              {MONTHS_SHORT.map((mLabel, mIdx) => {
                const activeMonth = mIdx === viewMonth;
                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => setViewMonth(mIdx)}
                    className={`rounded-lg py-1 text-[11px] font-bold transition ${
                      activeMonth
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'bg-white text-slate-600 border border-slate-200/80 hover:border-teal-500'
                    }`}
                  >
                    {mLabel}
                  </button>
                );
              })}
            </div>

            {/* Aviso en modo Periodo */}
            {draftMode === 'range' && (
              <div
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  pickingRangeEnd
                    ? 'bg-teal-700 text-white'
                    : 'bg-teal-50 text-teal-900 border border-teal-200'
                }`}
              >
                {pickingRangeEnd
                  ? `Inicio: ${formatDateShortEs(draftDate)} · Toca el día final (máx. 31 días)`
                  : `${formatDateShortEs(draftDate)} – ${formatDateShortEs(draftEndDate)} (${rangeDays} días)${
                      rangeClamped ? ' · Máximo 31 días' : ''
                    }`}
              </div>
            )}

            {/* Cabecera días semana */}
            <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase text-slate-400 pt-0.5">
              {WEEKDAYS_HEADER.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            {/* Rejilla de días */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingEmpty }).map((_, idx) => (
                <span key={`empty-${idx}`} className="h-9" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const iso = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                const isToday = iso === todayIso;
                const isHoliday = holidaysSet?.has(iso) ?? false;

                let isEndpoint = false;
                let isInSpan = false;
                if (draftMode === 'single') {
                  isEndpoint = iso === draftDate;
                } else if (draftMode === 'weekend') {
                  isEndpoint = iso === wkSat || iso === wkSun;
                } else {
                  isEndpoint = iso === draftDate || iso === draftEndDate;
                  isInSpan = iso > draftDate && iso < draftEndDate;
                }

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleDayClick(iso)}
                    className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-bold transition active:scale-95 ${
                      isEndpoint
                        ? 'bg-teal-700 text-white shadow-xs'
                        : isInSpan
                          ? 'bg-teal-100 text-teal-900'
                          : isToday
                            ? 'bg-white text-teal-800 ring-1 ring-teal-600'
                            : 'bg-white text-slate-800 hover:bg-teal-50'
                    }`}
                  >
                    <span>{dayNum}</span>
                    {isHoliday && (
                      <span
                        className={`absolute bottom-1 h-1 w-1 rounded-full ${
                          isEndpoint ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Festivo nacional
              </span>
              {draftMode === 'weekend' && <span>Toca cualquier día para elegir su finde</span>}
            </div>
          </div>

          {/* Presets rápidos de temporada 2026 */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Atajos campaña 2026</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SEASON_PRESETS_2026.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onSelectDate(preset.date, preset.mode, preset.endDate);
                    onClose();
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer fijo con resumen y botón único de aplicar */}
        <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3 pb-safe">
          <button
            type="button"
            onClick={applyDraft}
            className="w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.99]"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
