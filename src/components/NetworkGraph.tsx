import * as d3 from 'd3';
import { useEffect, useRef, useState } from 'react';
import { CharacterNode, FACTION_COLORS, RelationshipLink } from '../data';
import { getGraphPerformanceProfile } from '../lib/graphPerformance';

interface D3Node extends CharacterNode, d3.SimulationNodeDatum {
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

interface D3Link extends d3.SimulationLinkDatum<D3Node> {
  source: string | D3Node;
  target: string | D3Node;
  label: string;
  type: RelationshipLink['type'];
}

interface NetworkGraphProps {
  nodes: CharacterNode[];
  links: RelationshipLink[];
  onNodeClick: (node: CharacterNode | null) => void;
}

const LINK_COLORS: Record<RelationshipLink['type'], string> = {
  crew: '#3b82f6',
  family: '#a855f7',
  ally: '#22c55e',
  enemy: '#ef4444',
  rival: '#f59e0b',
  mentor: '#06b6d4',
  lover: '#ec4899',
  compatriot: '#9ca3af',
};

function getNodeColor(node: CharacterNode) {
  const currentFaction = node.factions[node.factions.length - 1];
  return FACTION_COLORS[currentFaction] ?? '#9ca3af';
}

export default function NetworkGraph({ nodes: graphNodes, links: graphLinks, onNodeClick }: NetworkGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observeWidth = () => {
      if (containerRef.current) {
        const nextDimensions = {
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        };

        setDimensions((currentDimensions) => {
          if (
            currentDimensions.width === nextDimensions.width &&
            currentDimensions.height === nextDimensions.height
          ) {
            return currentDimensions;
          }

          return nextDimensions;
        });
      }
    };

    observeWidth();

    const resizeObserver = new ResizeObserver(observeWidth);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (dimensions.width === 0 || dimensions.height === 0 || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = dimensions.width;
    const height = dimensions.height;
    const nodes: D3Node[] = graphNodes.map((node) => ({ ...node }));
    const links: D3Link[] = graphLinks.map((link) => ({ ...link }));
    const g = svg.append('g');
    const defs = svg.append('defs');
    const performanceProfile = getGraphPerformanceProfile({
      nodeCount: nodes.length,
      linkCount: links.length,
    });

    if (performanceProfile.enableNodeShadow) {
      const filter = defs.append('filter')
        .attr('id', 'drop-shadow')
        .attr('height', '150%')
        .attr('width', '150%');

      filter.append('feDropShadow')
        .attr('dx', '0')
        .attr('dy', '4')
        .attr('stdDeviation', '4')
        .attr('flood-opacity', '0.3')
        .attr('flood-color', '#000');
    }

    if (nodes.length === 0) return;

    const simulation = d3.forceSimulation(nodes)
      .stop()
      .alphaDecay(performanceProfile.alphaDecay)
      .velocityDecay(performanceProfile.velocityDecay)
      .force('link', d3.forceLink<D3Node, D3Link>(links).id((node) => node.id).distance(performanceProfile.linkDistance))
      .force('charge', d3.forceManyBody().strength(performanceProfile.chargeStrength).distanceMax(performanceProfile.chargeDistanceMax))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide<D3Node>().radius((node) => node.importance * 3 + 20));

    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('stroke-width', 1)
      .attr('stroke', (link) => LINK_COLORS[link.type])
      .attr('stroke-opacity', 0.4);

    const linkLabel = performanceProfile.showLinkLabels
      ? g.append('g')
        .selectAll('text')
        .data(links)
        .enter().append('text')
        .attr('class', 'link-label')
        .attr('fill', '#64748b')
        .attr('font-size', '10px')
        .attr('font-weight', 'bold')
        .style('text-transform', 'uppercase')
        .attr('letter-spacing', '0.05em')
        .attr('text-anchor', 'middle')
        .attr('dy', -5)
        .text((link) => link.label)
        .style('pointer-events', 'none')
        .style('opacity', 0.6)
      : null;

    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll<SVGGElement, D3Node>('g')
      .data(nodes)
      .enter().append('g')
      .style('cursor', 'pointer')
      .call(d3.drag<SVGGElement, D3Node>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    const linkedByIndex: Record<string, boolean> = {};
    links.forEach((link) => {
      const source = link.source as D3Node;
      const target = link.target as D3Node;
      linkedByIndex[`${source.id},${target.id}`] = true;
      linkedByIndex[`${target.id},${source.id}`] = true;
    });

    function isConnected(a: D3Node, b: D3Node) {
      return a.id === b.id || linkedByIndex[`${a.id},${b.id}`];
    }

    node.append('circle')
      .attr('r', (node) => node.importance * 3 + 8)
      .attr('fill', 'transparent')
      .attr('stroke', (node) => getNodeColor(node))
      .attr('stroke-width', 2)
      .style('filter', performanceProfile.enableNodeShadow ? 'url(#drop-shadow)' : 'none')
      .on('mouseover', function (_event, hovered) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr('r', hovered.importance * 3 + 12)
          .attr('stroke-width', 4)
          .attr('stroke', '#ffffff');

        link.style('stroke-opacity', (candidate) => (candidate.source === hovered || candidate.target === hovered) ? 1 : 0.05)
          .style('stroke-width', (candidate) => (candidate.source === hovered || candidate.target === hovered) ? 2 : 1);
        linkLabel?.style('opacity', (candidate) => (candidate.source === hovered || candidate.target === hovered) ? 1 : 0);
        node.style('opacity', (candidate) => isConnected(hovered, candidate) ? 1 : 0.2);
      })
      .on('mouseout', function (_event, hovered) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr('r', hovered.importance * 3 + 8)
          .attr('stroke-width', 2)
          .attr('stroke', getNodeColor(hovered));

        link.style('stroke-opacity', 0.4).style('stroke-width', 1);
        linkLabel?.style('opacity', 0.6);
        node.style('opacity', 1);
      })
      .on('click', (event, clicked) => {
        event.stopPropagation();
        onNodeClick(clicked);
      });

    node.append('clipPath')
      .attr('id', (node) => `clip-${node.id}`)
      .append('circle')
      .attr('r', (node) => node.importance * 3 + 4);

    node.append('circle')
      .attr('r', (node) => node.importance * 3 + 4)
      .attr('fill', '#0f172a')
      .attr('stroke', 'none');

    node.append('image')
      .attr('xlink:href', (node) => node.avatar)
      .attr('x', (node) => -(node.importance * 3 + 4))
      .attr('y', (node) => -(node.importance * 3 + 4))
      .attr('width', (node) => (node.importance * 3 + 4) * 2)
      .attr('height', (node) => (node.importance * 3 + 4) * 2)
      .attr('clip-path', (node) => `url(#clip-${node.id})`)
      .attr('preserveAspectRatio', 'xMidYMin slice')
      .attr('opacity', 0.9);

    node.append('circle')
      .attr('r', (node) => node.importance * 3 + 4)
      .attr('fill', (node) => getNodeColor(node))
      .attr('opacity', 0.25)
      .style('mix-blend-mode', 'overlay')
      .attr('stroke', 'none');

    node.append('text')
      .text((node) => node.name)
      .attr('x', 0)
      .attr('y', (node) => node.importance * 3 + 24)
      .attr('text-anchor', 'middle')
      .attr('fill', '#cbd5e1')
      .attr('font-size', (node) => `${Math.max(9, node.importance * 1.1)}px`)
      .attr('font-weight', 'bold')
      .style('text-transform', 'uppercase')
      .attr('letter-spacing', '0.05em')
      .style('text-shadow', '0px 2px 4px rgba(0,0,0,0.8), 0 0 10px rgba(0,0,0,0.5)');

    let animationFrame: number | null = null;

    const updatePositions = () => {
      animationFrame = null;

      link
        .attr('x1', (link) => (link.source as D3Node).x ?? 0)
        .attr('y1', (link) => (link.source as D3Node).y ?? 0)
        .attr('x2', (link) => (link.target as D3Node).x ?? 0)
        .attr('y2', (link) => (link.target as D3Node).y ?? 0);

      linkLabel
        ?.attr('x', (link) => (((link.source as D3Node).x ?? 0) + ((link.target as D3Node).x ?? 0)) / 2)
        .attr('y', (link) => (((link.source as D3Node).y ?? 0) + ((link.target as D3Node).y ?? 0)) / 2);

      node.attr('transform', (node) => `translate(${node.x},${node.y})`);
    };

    simulation.on('tick', () => {
      if (animationFrame !== null) return;
      animationFrame = requestAnimationFrame(updatePositions);
    });

    if (performanceProfile.preTickCount > 0) {
      simulation.tick(performanceProfile.preTickCount);
      updatePositions();
    } else {
      simulation.restart();
    }

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);
    svg.call(zoom.translateTo, width / 2, height / 2);
    svg.on('click', () => onNodeClick(null));

    function dragstarted(event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, draggedNode: D3Node) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      draggedNode.fx = draggedNode.x;
      draggedNode.fy = draggedNode.y;
    }

    function dragged(event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, draggedNode: D3Node) {
      draggedNode.fx = event.x;
      draggedNode.fy = event.y;
    }

    function dragended(event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, draggedNode: D3Node) {
      if (!event.active) simulation.alphaTarget(0);
      draggedNode.fx = null;
      draggedNode.fy = null;
    }

    return () => {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
      }
      simulation.stop();
    };
  }, [dimensions, graphLinks, graphNodes, onNodeClick]);

  return (
    <div ref={containerRef} className="absolute inset-0 z-0 h-full w-full cursor-grab overflow-hidden bg-transparent text-slate-200 active:cursor-grabbing">
      <svg ref={svgRef} className="h-full w-full" />
      {graphNodes.length === 0 && (
        <div className="absolute left-1/2 top-1/2 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 border border-white/10 bg-neutral-950/90 p-5 text-center text-sm text-slate-400 backdrop-blur-md">
          <span className="mb-2 block text-xs font-bold uppercase tracking-widest text-slate-200">No matches</span>
          Adjust the current filters to bring nodes back into view.
        </div>
      )}
      <div className="pointer-events-none absolute bottom-20 right-5 border border-white/10 bg-neutral-950/70 p-3 font-mono text-[10px] uppercase tracking-wider text-slate-500 backdrop-blur-md">
        <span className="mb-1 block font-sans text-xs font-bold text-slate-300">Graph controls</span>
        Drag nodes // wheel zoom // click node for details
      </div>
    </div>
  );
}
