import { useEffect, useMemo, useState } from 'react';
import { Activity, Database } from 'lucide-react';
import FilterPanel from './components/FilterPanel';
import NetworkGraph from './components/NetworkGraph';
import Sidebar from './components/Sidebar';
import Legend from './components/Legend';
import { CharacterNode, arcs, factions, links as initialLinks, nodes as initialNodes } from './data';
import { DEFAULT_GRAPH_FILTERS, filterGraph, GraphFilters } from './lib/graphFilters';

export default function App() {
  const [selectedNode, setSelectedNode] = useState<CharacterNode | null>(null);
  const [filters, setFilters] = useState<GraphFilters>(DEFAULT_GRAPH_FILTERS);
  const filteredGraph = useMemo(
    () => filterGraph(initialNodes, initialLinks, filters, arcs),
    [filters],
  );

  useEffect(() => {
    if (selectedNode && !filteredGraph.nodes.some((node) => node.id === selectedNode.id)) {
      setSelectedNode(null);
    }
  }, [filteredGraph.nodes, selectedNode]);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-neutral-950 font-sans text-slate-200">
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: 'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
      </div>

      <header className="relative z-30 flex items-center justify-between border-b border-white/10 bg-neutral-950/85 px-5 py-4 backdrop-blur-md lg:px-8">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center border border-amber-300/60 bg-amber-400 text-neutral-950 shadow-[0_0_18px_rgba(251,191,36,0.35)]">
            <span className="text-xl font-black">OP</span>
          </div>
          <div>
            <h1 className="text-lg font-bold uppercase tracking-tight text-white lg:text-xl">One Piece Visualizer</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500">M7 timeline slicing</p>
          </div>
        </div>

        <div className="hidden items-center gap-5 font-mono text-[10px] uppercase tracking-widest text-slate-500 sm:flex">
          <span className="flex items-center gap-2">
            <Database size={14} className="text-slate-400" />
            JSON source
          </span>
          <span className="flex items-center gap-2 text-emerald-400/80">
            <Activity size={14} />
            D3 force graph
          </span>
        </div>
      </header>

      <main className="relative z-0 flex flex-1 overflow-hidden">
        <FilterPanel
          filters={filters}
          factions={factions}
          arcs={arcs}
          visibleNodeCount={filteredGraph.nodes.length}
          totalNodeCount={initialNodes.length}
          visibleLinkCount={filteredGraph.links.length}
          totalLinkCount={initialLinks.length}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_GRAPH_FILTERS)}
        />
        <NetworkGraph
          nodes={filteredGraph.nodes}
          links={filteredGraph.links}
          onNodeClick={setSelectedNode}
        />
        <Legend />
        <Sidebar
          node={selectedNode}
          nodes={filteredGraph.nodes}
          links={filteredGraph.links}
          arcs={arcs}
          arcId={filters.arcId}
          onClose={() => setSelectedNode(null)}
        />
      </main>

      <footer className="relative z-30 flex h-12 items-center justify-between border-t border-white/10 bg-neutral-950/90 px-5 font-mono text-[10px] uppercase tracking-widest text-slate-500 backdrop-blur-md lg:px-8">
        <div className="flex gap-6 uppercase">
          <span>Visible nodes: {filteredGraph.nodes.length}</span>
          <span>Visible links: {filteredGraph.links.length}</span>
          <span className="hidden sm:inline">Source: data/**/*.json</span>
        </div>
        <div className="hidden tracking-widest text-amber-400/80 sm:block">
          Force graph online // Grand Line data map
        </div>
      </footer>
    </div>
  );
}
