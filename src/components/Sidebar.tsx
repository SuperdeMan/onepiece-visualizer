import { Award, Coins, Link2, MapPin, Shield, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Arc, CharacterNode, FACTION_COLORS, factions, RelationshipLink } from '../data';
import { getCharacterRelations } from '../lib/characterRelations';

interface SidebarProps {
  node: CharacterNode | null;
  nodes: CharacterNode[];
  links: RelationshipLink[];
  arcs: Arc[];
  arcId: string;
  onClose: () => void;
}

function formatBounty(bounty: number | null) {
  return bounty === null ? 'Unknown' : `${bounty.toLocaleString()} B`;
}

function getCurrentFaction(node: CharacterNode) {
  const id = node.factions[node.factions.length - 1];
  return factions.find((faction) => faction.id === id) ?? { id, name: id, color: FACTION_COLORS[id] ?? '#9ca3af' };
}

const RELATION_COLORS: Record<RelationshipLink['type'], string> = {
  crew: '#3b82f6',
  family: '#a855f7',
  ally: '#22c55e',
  enemy: '#ef4444',
  rival: '#f59e0b',
  mentor: '#06b6d4',
  lover: '#ec4899',
  compatriot: '#9ca3af',
};

export default function Sidebar({ node, nodes, links, arcs, arcId, onClose }: SidebarProps) {
  return (
    <AnimatePresence>
      {node && (() => {
        const currentFaction = getCurrentFaction(node);
        const relations = getCharacterRelations(node.id, nodes, links, arcId, arcs);

        return (
          <motion.aside
            initial={{ x: '100%', opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="pointer-events-auto absolute right-0 top-0 z-50 flex h-full w-80 flex-col border-l border-white/10 bg-neutral-950/90 text-slate-200 shadow-2xl backdrop-blur-md md:w-96"
          >
            <div className="relative border-b border-white/10 bg-slate-900/25 p-7 pb-6">
              <button
                onClick={onClose}
                className="absolute right-4 top-4 border border-white/10 p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close character panel"
                title="Close"
              >
                <X size={18} />
              </button>

              <div
                className="relative mb-4 h-16 w-16 overflow-hidden border-2 border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                style={{ borderColor: currentFaction.color }}
              >
                <div className="absolute inset-0 z-10 bg-gradient-to-tr from-black/60 to-transparent mix-blend-multiply" />
                {node.avatar ? (
                  <img src={node.avatar} alt={node.name} className="relative z-0 h-full w-full object-cover object-top" />
                ) : (
                  <div
                    className="relative z-0 flex h-full w-full items-center justify-center bg-white/10 text-2xl font-bold italic text-slate-900"
                    style={{ backgroundColor: currentFaction.color }}
                  >
                    {node.name.charAt(0)}
                  </div>
                )}
              </div>

              <div className="mb-2">
                <span className="mb-2 inline-block border border-white/10 bg-white/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  ID: {node.id.toUpperCase()}
                </span>
                <h2 className="text-3xl font-black italic leading-none tracking-tight text-white">
                  {node.name}
                </h2>
                <p className="mt-2 font-mono text-xs uppercase tracking-widest text-slate-500">
                  {node.nameEn}
                </p>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <span
                  className="h-2 w-2 shadow-[0_0_8px_currentColor]"
                  style={{ backgroundColor: currentFaction.color, color: currentFaction.color }}
                />
                <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: currentFaction.color }}>
                  {currentFaction.name}
                </span>
              </div>
            </div>

            <div className="custom-scrollbar flex-1 space-y-6 overflow-y-auto p-7 pt-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-3 text-xs">
                  <span className="flex items-center gap-2 font-bold uppercase tracking-widest text-slate-500">
                    <Coins size={14} /> Bounty
                  </span>
                  <span className="font-mono text-sm font-bold text-red-400">
                    {formatBounty(node.bounty)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/5 pb-3 text-xs">
                  <span className="flex items-center gap-2 font-bold uppercase tracking-widest text-slate-500">
                    <Award size={14} /> Importance
                  </span>
                  <span className="font-mono text-sm font-bold tracking-widest text-emerald-400">
                    {node.importance} <span className="text-[10px] text-slate-600">/ 10</span>
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/5 pb-3 text-xs">
                  <span className="flex items-center gap-2 font-bold uppercase tracking-widest text-slate-500">
                    <Sparkles size={14} /> Fruit
                  </span>
                  <span className="max-w-40 truncate text-right font-mono text-sm font-bold text-amber-300">
                    {node.fruit ? node.fruit.name : 'None'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/5 pb-3 text-xs">
                  <span className="flex items-center gap-2 font-bold uppercase tracking-widest text-slate-500">
                    <Shield size={14} /> Status
                  </span>
                  <span className="font-mono text-sm font-bold uppercase tracking-widest text-slate-300">
                    {node.status}
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <h3 className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <MapPin size={14} className="text-amber-500/70" />
                  Profile
                </h3>
                <p className="border-l-2 border-white/10 py-1 pl-4 text-xs leading-relaxed text-slate-300">
                  {node.description}
                </p>
              </div>

              <div className="pt-2">
                <h3 className="mb-3 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <span className="flex items-center gap-2">
                    <Link2 size={14} className="text-amber-500/70" />
                    Visible relations
                  </span>
                  <span className="font-mono text-slate-600">{relations.length}</span>
                </h3>
                {relations.length > 0 ? (
                  <div className="space-y-2">
                    {relations.map((relation) => (
                      <div key={`${relation.relation.source}-${relation.relation.target}-${relation.type}`} className="border border-white/10 bg-white/[0.03] p-3">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="min-w-0 truncate text-sm font-bold text-slate-100">
                            {relation.counterpart.name}
                          </span>
                          <span
                            className="shrink-0 border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest"
                            style={{ borderColor: RELATION_COLORS[relation.type], color: RELATION_COLORS[relation.type] }}
                          >
                            {relation.type}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                          {relation.label}
                        </p>
                        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-slate-600">
                          Since {relation.sinceArc}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-slate-500">
                    No visible relations in the current filter slice.
                  </p>
                )}
              </div>
            </div>
          </motion.aside>
        );
      })()}
    </AnimatePresence>
  );
}
