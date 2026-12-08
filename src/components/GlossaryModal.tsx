import { Lightbulb, MapPin, X } from 'lucide-react';
import { GLOSSARY_TERMS, type GlossaryTerm } from '../data/glossary';
import { GlossaryBookIcon } from './Icons';

interface GlossaryModalProps {
  termId: string | null;
  onClose: () => void;
}

export function GlossaryModal({ termId, onClose }: GlossaryModalProps) {
  if (!termId) return null;

  const entry: GlossaryTerm | undefined = GLOSSARY_TERMS.find(
    (t) => t.id.toLowerCase() === termId.toLowerCase()
  );
  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 pb-safe shadow-2xl border border-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <GlossaryBookIcon className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                Diccionario de Pesca
              </span>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">{entry.term}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-teal-600" />
          <span>Ámbito: {entry.regions}</span>
        </div>

        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-800 border border-slate-100">
          {entry.summary}
        </p>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">{entry.details}</p>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50/90 p-3 text-xs text-amber-950 border border-amber-200/70">
          <Lightbulb className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <span className="font-semibold">Consejo práctico: </span>
            {entry.tip}
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white active:scale-[0.99]"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
