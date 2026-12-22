import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { formatINR } from '../utils/format';

export default function MedicineSelect({ medicines, selectedId, valueLabel, onSelect }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const categories = useMemo(() => {
    const set = new Set(medicines.map((m) => m.category).filter(Boolean));
    return Array.from(set).sort();
  }, [medicines]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter((m) => {
      if (category !== 'ALL' && m.category !== category) return false;
      if (!q) return true;
      return (
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.composition && m.composition.toLowerCase().includes(q)) ||
        (m.packSize && m.packSize.toLowerCase().includes(q)) ||
        (m.packingStyle && m.packingStyle.toLowerCase().includes(q))
      );
    });
  }, [medicines, query, category]);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open && searchInputRef.current) searchInputRef.current.focus();
  }, [open]);

  const selectedMed = useMemo(
    () => medicines.find((m) => m.id === selectedId),
    [medicines, selectedId]
  );

  const displayText = selectedMed
    ? `${selectedMed.name} | ${selectedMed.packSize || '-'} | ${selectedMed.packingStyle || '-'}`
    : valueLabel || '';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm hover:border-brand-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      >
        <span className={`truncate ${displayText ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
          {displayText || 'Select medicine (search name or composition)...'}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 w-full min-w-[300px] sm:min-w-[440px] rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="border-b border-slate-200 p-2.5 space-y-2 bg-slate-50 rounded-t-xl">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
                placeholder="Type medicine name or composition..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-8 text-sm focus:border-brand-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
              >
                <option value="ALL">All Categories ({medicines.length})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <span className="shrink-0 text-xs text-slate-500">{filtered.length} shown</span>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-sm text-slate-500">
                {medicines.length === 0
                  ? 'No medicines added yet. You can type the medicine name manually below or import the list in Medicines.'
                  : 'No medicines match your search.'}
              </div>
            ) : (
              filtered.map((m) => {
                const label = `${m.name} | ${m.packSize || '-'} | ${m.packingStyle || '-'}`;
                const missingPrice = m.rate === null || m.mrp === null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelect(m);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-brand-50 transition-colors ${
                      m.id === selectedId ? 'bg-brand-50/80' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{label}</span>
                      {missingPrice ? (
                        <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          Manual price
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-brand-700">
                          Rate: {formatINR(m.rate)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{m.composition || '—'}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {m.category} {m.mrp !== null ? `• MRP ${formatINR(m.mrp)}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
