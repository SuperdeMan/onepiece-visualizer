import { Coins, Filter, Search, Sparkles, X } from 'lucide-react';
import { BountyFilter, FruitFilter, GraphFilters, hasActiveFilters } from '../lib/graphFilters';
import TimelineScrubber from './TimelineScrubber';
import type { Arc, Faction, RelationType } from '../data';

interface FilterPanelProps {
  filters: GraphFilters;
  factions: Faction[];
  arcs: Arc[];
  visibleNodeCount: number;
  totalNodeCount: number;
  visibleLinkCount: number;
  totalLinkCount: number;
  onChange: (filters: GraphFilters) => void;
  onReset: () => void;
}

const bountyOptions: Array<{ value: BountyFilter; label: string }> = [
  { value: 'all', label: 'All bounties' },
  { value: 'known', label: 'Known' },
  { value: 'over-1b', label: '1B+' },
  { value: 'under-100m', label: '<100M' },
  { value: 'unknown', label: 'Unknown' },
];

const fruitOptions: Array<{ value: FruitFilter; label: string }> = [
  { value: 'all', label: 'All fruits' },
  { value: 'with-fruit', label: 'Fruit' },
  { value: 'without-fruit', label: 'No fruit' },
  { value: 'awakened', label: 'Awakened' },
];
const relationOptions: Array<{ value: RelationType | 'all'; label: string }> = [
  { value: 'all', label: 'All relations' },
  { value: 'crew', label: 'Crew' },
  { value: 'family', label: 'Family' },
  { value: 'ally', label: 'Ally' },
  { value: 'enemy', label: 'Enemy' },
  { value: 'rival', label: 'Rival' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'lover', label: 'Lover' },
  { value: 'compatriot', label: 'Compatriot' },
];

export default function FilterPanel({
  filters,
  factions,
  arcs,
  visibleNodeCount,
  totalNodeCount,
  visibleLinkCount,
  totalLinkCount,
  onChange,
  onReset,
}: FilterPanelProps) {
  const active = hasActiveFilters(filters);

  return (
    <section className="absolute top-5 left-5 right-5 z-20 pointer-events-none">
      <div className="pointer-events-auto border border-white/10 bg-slate-950/85 backdrop-blur-md shadow-2xl shadow-black/30">
        <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
          <label className="relative flex min-w-0 flex-1 items-center">
            <Search size={16} className="absolute left-3 text-slate-500" aria-hidden="true" />
            <input
              value={filters.query}
              onChange={(event) => onChange({ ...filters, query: event.target.value })}
              placeholder="Search characters, aliases, crew, rivals"
              className="h-10 w-full border border-white/10 bg-slate-900/80 pl-9 pr-3 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-amber-400/70"
              aria-label="Search characters"
            />
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:flex xl:items-center">
            <label className="relative flex items-center">
              <Filter size={15} className="absolute left-3 text-slate-500" aria-hidden="true" />
              <select
                value={filters.factionId}
                onChange={(event) => onChange({ ...filters, factionId: event.target.value })}
                className="h-10 w-full min-w-44 appearance-none border border-white/10 bg-slate-900/80 pl-9 pr-8 text-xs font-semibold uppercase tracking-wide text-slate-200 outline-none transition-colors focus:border-amber-400/70"
                aria-label="Faction filter"
              >
                <option value="all">All factions</option>
                {factions.map((faction) => (
                  <option key={faction.id} value={faction.id}>{faction.name}</option>
                ))}
              </select>
            </label>

            <label className="relative flex items-center">
              <Coins size={15} className="absolute left-3 text-slate-500" aria-hidden="true" />
              <select
                value={filters.bounty}
                onChange={(event) => onChange({ ...filters, bounty: event.target.value as BountyFilter })}
                className="h-10 w-full min-w-32 appearance-none border border-white/10 bg-slate-900/80 pl-9 pr-8 text-xs font-semibold uppercase tracking-wide text-slate-200 outline-none transition-colors focus:border-amber-400/70"
                aria-label="Bounty filter"
              >
                {bountyOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="relative flex items-center">
              <Sparkles size={15} className="absolute left-3 text-slate-500" aria-hidden="true" />
              <select
                value={filters.fruit}
                onChange={(event) => onChange({ ...filters, fruit: event.target.value as FruitFilter })}
                className="h-10 w-full min-w-32 appearance-none border border-white/10 bg-slate-900/80 pl-9 pr-8 text-xs font-semibold uppercase tracking-wide text-slate-200 outline-none transition-colors focus:border-amber-400/70"
                aria-label="Devil fruit filter"
              >
                {fruitOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="relative flex items-center">
              <Filter size={15} className="absolute left-3 text-slate-500" aria-hidden="true" />
              <select
                value={filters.relationType}
                onChange={(event) => onChange({ ...filters, relationType: event.target.value as RelationType | 'all' })}
                className="h-10 w-full min-w-36 appearance-none border border-white/10 bg-slate-900/80 pl-9 pr-8 text-xs font-semibold uppercase tracking-wide text-slate-200 outline-none transition-colors focus:border-amber-400/70"
                aria-label="Relation type filter"
              >
                {relationOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={onReset}
            disabled={!active}
            className="flex h-10 w-full items-center justify-center gap-2 border border-white/10 px-3 text-xs font-bold uppercase tracking-widest text-slate-300 transition-colors hover:border-white/30 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 sm:w-auto"
            aria-label="Reset filters"
            title="Reset filters"
          >
            <X size={15} />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-slate-500">
          <span>{visibleNodeCount} / {totalNodeCount} nodes</span>
          <span>{visibleLinkCount} / {totalLinkCount} links</span>
          <span className={active ? 'text-amber-400' : 'text-slate-600'}>
            {active ? 'Filtered view' : 'Full graph'}
          </span>
        </div>
        <TimelineScrubber
          arcs={arcs}
          value={filters.arcId}
          onChange={(arcId) => onChange({ ...filters, arcId })}
        />
      </div>
    </section>
  );
}
