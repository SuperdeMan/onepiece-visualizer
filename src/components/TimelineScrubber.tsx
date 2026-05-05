import { Clock, RotateCcw } from 'lucide-react';
import type { Arc } from '../data';

interface TimelineScrubberProps {
  arcs: Arc[];
  value: string;
  onChange: (arcId: string) => void;
}

export default function TimelineScrubber({ arcs, value, onChange }: TimelineScrubberProps) {
  const sortedArcs = [...arcs].sort((left, right) => left.order - right.order);
  const activeArc = sortedArcs.find((arc) => arc.id === value);

  return (
    <div className="border-t border-white/10 bg-neutral-950/45 px-3 py-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">
          <Clock size={14} className="text-amber-400/80" />
          Timeline
        </div>
        <button
          type="button"
          onClick={() => onChange('all')}
          className="flex h-7 items-center gap-2 border border-white/10 px-2 font-mono text-[10px] uppercase tracking-widest text-slate-400 transition-colors hover:border-white/30 hover:bg-white/10"
          title="Show all arcs"
        >
          <RotateCcw size={12} />
          All time
        </button>
      </div>

      <div className="custom-scrollbar flex gap-2 overflow-x-auto pb-1">
        {sortedArcs.map((arc) => {
          const active = arc.id === value;

          return (
            <button
              key={arc.id}
              type="button"
              onClick={() => onChange(arc.id)}
              className={[
                'min-w-28 border px-3 py-2 text-left transition-colors',
                active
                  ? 'border-amber-300 bg-amber-300 text-neutral-950'
                  : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/30 hover:bg-white/10',
              ].join(' ')}
              aria-pressed={active}
            >
              <span className="block font-mono text-[10px] font-bold uppercase tracking-widest">
                {arc.id}
              </span>
              <span className={active ? 'mt-1 block text-[10px] font-semibold text-neutral-700' : 'mt-1 block text-[10px] text-slate-500'}>
                Ch. {arc.chapters}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 font-mono text-[10px] uppercase tracking-widest text-slate-600">
        {activeArc ? `Slice: ${activeArc.id}` : 'Slice: all arcs'}
      </div>
    </div>
  );
}
