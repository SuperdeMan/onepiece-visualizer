import type {
  Arc,
  CharacterNode,
  RelationshipLink,
  RelationType,
  FruitType,
} from '../data';
import { characterAtArc, includesEdition, searchCharacters } from './atlas';
export type BountyFilter =
  | 'all'
  | 'known'
  | 'over-1b'
  | 'under-100m'
  | 'unknown';
export type FruitFilter =
  | 'all'
  | 'with-fruit'
  | 'without-fruit'
  | 'unrecorded'
  | 'awakened'
  | FruitType;
export interface GraphFilters {
  query: string;
  factionId: string;
  bounty: BountyFilter;
  fruit: FruitFilter;
  arcId: string;
  relationType: RelationType | 'all';
}
export interface FilteredGraph {
  nodes: CharacterNode[];
  links: RelationshipLink[];
}
export const DEFAULT_GRAPH_FILTERS: GraphFilters = {
  query: '',
  factionId: 'all',
  bounty: 'all',
  fruit: 'all',
  arcId: 'all',
  relationType: 'all',
};
export function getCurrentFactionId(node: CharacterNode) {
  return node.factions.at(-1) ?? '';
}
export function hasActiveFilters(filters: GraphFilters) {
  return Object.entries(DEFAULT_GRAPH_FILTERS).some(
    ([key, value]) => filters[key as keyof GraphFilters] !== value,
  );
}
function matchesBounty(value: number | null, filter: BountyFilter) {
  switch (filter) {
    case 'known':
      return value !== null;
    case 'unknown':
      return value === null;
    case 'over-1b':
      return value !== null && value >= 1e9;
    case 'under-100m':
      return value !== null && value < 1e8;
    default:
      return true;
  }
}
function matchesFruit(node: CharacterNode, filter: FruitFilter) {
  switch (filter) {
    case 'all':
      return true;
    case 'with-fruit':
      return node.fruit !== null;
    case 'without-fruit':
      return !node.fruit && node.fruitState === 'none';
    case 'unrecorded':
      return !node.fruit && node.fruitState !== 'none';
    case 'awakened':
      return !!node.fruit?.awakened;
    default:
      return node.fruit?.type === filter;
  }
}
export function filterGraph(
  nodes: CharacterNode[],
  links: RelationshipLink[],
  filters: GraphFilters,
  arcs: Arc[] = [],
  reviewedThrough?: number,
): FilteredGraph {
  const orders = new Map(arcs.map((a) => [a.id, a.order]));
  const arc = arcs.find((a) => a.id === filters.arcId);
  let visible = nodes
    .filter((n) => !arc || (orders.get(n.firstArc) ?? Infinity) <= arc.order)
    .map((n) => characterAtArc(n, arc, reviewedThrough))
    .filter(
      (n) =>
        (filters.factionId === 'all' ||
          n.factions.includes(filters.factionId)) &&
        matchesBounty(n.bounty, filters.bounty) &&
        matchesFruit(n, filters.fruit),
    );
  if (filters.query.trim())
    visible = searchCharacters(
      visible,
      filters.query,
      !!arc && !includesEdition(arc, reviewedThrough),
    );
  const ids = new Set(visible.map((n) => n.id));
  const edges = links.filter(
    (e) =>
      ids.has(e.source) &&
      ids.has(e.target) &&
      (!arc || (orders.get(e.sinceArc) ?? Infinity) <= arc.order) &&
      (filters.relationType === 'all' || e.type === filters.relationType),
  );
  if (filters.relationType !== 'all') {
    const connected = new Set(edges.flatMap((e) => [e.source, e.target]));
    visible = visible.filter((n) => connected.has(n.id));
  }
  return { nodes: visible, links: edges };
}
export function neighborhood(graph: FilteredGraph, id: string): FilteredGraph {
  const edges = graph.links.filter((e) => e.source === id || e.target === id);
  const ids = new Set([id, ...edges.flatMap((e) => [e.source, e.target])]);
  return { nodes: graph.nodes.filter((n) => ids.has(n.id)), links: edges };
}
