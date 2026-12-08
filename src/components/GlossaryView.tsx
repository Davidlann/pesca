import { useMemo, useState } from 'react';
import { Lightbulb, MapPin, Search } from 'lucide-react';
import { GLOSSARY_TERMS, type GlossaryTerm } from '../data/glossary';
import { GlossaryBookIcon } from './Icons';

const CATEGORIES: { id: 'all' | GlossaryTerm['category']; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'categorias', label: 'Siglas y tramos' },
  { id: 'modalidades', label: 'Modalidades y días' },
  { id: 'permisos', label: 'Permisos y licencias' },
  { id: 'cebos', label: 'Cebos y artes' },
];

export function GlossaryView() {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | GlossaryTerm['category']>('all');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((t) => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (!q) return true;
      return `${t.term} ${t.summary} ${t.details} ${t.regions}`.toLowerCase().includes(q);
    });
  }, [query, cat]);

  return (
    <div className="h-full overflow-y-auto bg-slate-50 pb-24 pt-safe">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <GlossaryBookIcon className="h-5 w-5 text-teal-700" />
          <h1 className="text-lg font-bold text-slate-900">¿Qué significa cada cosa?</h1>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Siglas autonómicas (AREC, EDS, ZPC, AAL…), días inhábiles, permisos y cebos.
        </p>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar AREC, EDS, ZPC, sin muerte, licencia…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-hidden"
          />
        </div>

        <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                cat === c.id
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-3 p-4">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{item.term}</h2>
              <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                {item.id}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-teal-600" />
              <span>{item.regions}</span>
            </div>

            <p className="mt-2.5 text-sm font-medium text-slate-800">{item.summary}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.details}</p>

            <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50/80 p-2.5 text-xs text-amber-950 border border-amber-200/60">
              <Lightbulb className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>{item.tip}</span>
            </div>
          </article>
        ))}

        {items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No encontramos términos para &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
