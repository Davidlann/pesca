import { Calendar, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import type { DateMode } from '../types/fishing';
import { addDaysIso, formatDateShortEs, getNextWeekendDates, toIsoDate } from '../lib/regulations';

interface DatePickerModalProps {
  open: boolean;
  selectedDate: string;
  rangeEndDate: string;
  dateMode: DateMode;
  onSelectDate: (iso: string, mode: DateMode, endIso?: string) => void;
  onClose: () => void;
}

const SEASON_PRESETS_2026 = [
  { label: 'Apertura Sur (21 mar)', date: '2026-03-21', mode: 'single' as DateMode },
  { label: 'Apertura Norte (28 mar)', date: '2026-03-28', mode: 'single' as DateMode },
  { label: 'Semana Santa (28 mar–5 abr)', date: '2026-03-28', endDate: '2026-04-05', mode: 'range' as DateMode },
  { label: '10 julio (Verano)', date: '2026-07-10', mode: 'single' as DateMode },
  { label: '1–15 julio (Periodo)', date: '2026-07-01', endDate: '2026-07-15', mode: 'range' as DateMode },
  { label: 'Prórroga otoño (26 sep)', date: '2026-09-26', mode: 'weekend' as DateMode },
];

export function DatePickerModal({
  open,
  selectedDate,
  rangeEndDate,
  dateMode,
  onSelectDate,
  onClose,
}: DatePickerModalProps) {
  if (!open) return null;

  const todayIso = toIsoDate(new Date());
  const tomorrowIso = addDaysIso(todayIso, 1);
  const [nextSat, nextSun] = getNextWeekendDates(new Date());

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-5 pb-safe shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">Simular fecha o periodo</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Elige un día concreto, un fin de semana o un periodo de varios días (hasta 31 días) para ver exactamente qué días puedes pescar y cuáles no.
        </p>

        {/* Selector de modo: Un día / Finde / Periodo */}
        <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => onSelectDate(selectedDate, 'single')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition ${
              dateMode === 'single' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Un día
          </button>
          <button
            onClick={() => onSelectDate(selectedDate, 'weekend')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition ${
              dateMode === 'weekend' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            Finde
          </button>
          <button
            onClick={() => {
              const end = rangeEndDate >= selectedDate ? rangeEndDate : addDaysIso(selectedDate, 6);
              onSelectDate(selectedDate, 'range', end);
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition ${
              dateMode === 'range' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Periodo
          </button>
        </div>

        {/* Inputs según el modo */}
        {dateMode === 'range' ? (
          <div className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-3 space-y-2.5">
            <span className="block text-xs font-bold text-teal-950">
              Rango de fechas (máx. 31 días para ver calendario día a día)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Desde</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const nextEnd =
                      rangeEndDate >= e.target.value ? rangeEndDate : addDaysIso(e.target.value, 6);
                    onSelectDate(e.target.value, 'range', nextEnd);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hasta</label>
                <input
                  type="date"
                  value={rangeEndDate}
                  min={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) onSelectDate(selectedDate, 'range', e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-3">
            <label className="block text-xs font-bold text-teal-950 mb-1.5">
              Simular cualquier día del año (ej. 10 de julio)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onSelectDate(addDaysIso(selectedDate, -1), 'single')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:border-teal-600 active:scale-95"
                title="Día anterior"
                aria-label="Día anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onSelectDate(e.target.value, 'single');
                }}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-hidden"
              />
              <button
                onClick={() => onSelectDate(addDaysIso(selectedDate, 1), 'single')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:border-teal-600 active:scale-95"
                title="Día siguiente"
                aria-label="Día siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Accesos rápidos actuales */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            onClick={() => {
              onSelectDate(todayIso, 'single');
              onClose();
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center text-xs font-semibold text-slate-800 hover:border-teal-600"
          >
            Hoy
            <span className="block text-[10px] font-normal text-slate-500">
              {formatDateShortEs(todayIso)}
            </span>
          </button>
          <button
            onClick={() => {
              onSelectDate(tomorrowIso, 'single');
              onClose();
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center text-xs font-semibold text-slate-800 hover:border-teal-600"
          >
            Mañana
            <span className="block text-[10px] font-normal text-slate-500">
              {formatDateShortEs(tomorrowIso)}
            </span>
          </button>
          <button
            onClick={() => {
              onSelectDate(nextSat, 'weekend');
              onClose();
            }}
            className="rounded-xl border border-teal-200 bg-teal-50 px-2 py-2 text-center text-xs font-semibold text-teal-900 hover:border-teal-600"
          >
            Próximo finde
            <span className="block text-[10px] font-normal text-teal-700">
              {nextSat.slice(8)}-{nextSun.slice(8)}
            </span>
          </button>
        </div>

        {/* Fechas y periodos clave 2026 */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Simular fechas y periodos clave 2026</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SEASON_PRESETS_2026.map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  onSelectDate(preset.date, preset.mode, preset.endDate);
                  onClose();
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white active:scale-[0.99]"
        >
          Ver tramos en el mapa
        </button>
      </div>
    </div>
  );
}
