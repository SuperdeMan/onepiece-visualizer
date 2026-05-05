import type { Arc, CharacterNode, RelationshipLink, RelationType } from '../data';

export type BountyFilter = 'all' | 'known' | 'over-1b' | 'under-100m' | 'unknown';
export type FruitFilter = 'all' | 'with-fruit' | 'without-fruit' | 'awakened';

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

export function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase();
}

export function getCurrentFactionId(node: CharacterNode) {
  return node.factions[node.factions.length - 1] ?? '';
}

function matchesQuery(node: CharacterNode, query: string) {
  if (!query) return true;

  const searchFields = [
    node.id,
    node.name,
    node.nameEn,
    node.description,
    node.origin ?? '',
    node.fruit?.name ?? '',
    ...node.aliases,
  ];

  return searchFields.some((field) => normalizeSearch(field).includes(query));
}

function matchesFaction(node: CharacterNode, factionId: string) {
  return factionId === 'all' || node.factions.includes(factionId);
}

function matchesBounty(node: CharacterNode, bounty: BountyFilter) {
  if (bounty === 'all') return true;
  if (bounty === 'known') return node.bounty !== null;
  if (bounty === 'unknown') return node.bounty === null;
  if (bounty === 'over-1b') return node.bounty !== null && node.bounty >= 1_000_000_000;
  if (bounty === 'under-100m') return node.bounty !== null && node.bounty < 100_000_000;
  return true;
}

function matchesFruit(node: CharacterNode, fruit: FruitFilter) {
  if (fruit === 'all') return true;
  if (fruit === 'with-fruit') return node.fruit !== null;
  if (fruit === 'without-fruit') return node.fruit === null;
  if (fruit === 'awakened') return node.fruit?.awakened === true;
  return true;
}

function buildArcOrderMap(arcs: Arc[]) {
  return new Map(arcs.map((arc) => [arc.id, arc.order]));
}

function matchesArcWindow(node: CharacterNode, arcId: string, arcOrders: Map<string, number>) {
  if (arcId === 'all') return true;

  const selectedOrder = arcOrders.get(arcId);
  const firstOrder = arcOrders.get(node.firstArc);
  const lastOrder = node.lastArc ? arcOrders.get(node.lastArc) : null;

  if (selectedOrder === undefined || firstOrder === undefined) return true;

  return firstOrder <= selectedOrder && (lastOrder === null || lastOrder === undefined || lastOrder >= selectedOrder);
}

function relationExistsByArc(link: RelationshipLink, arcId: string, arcOrders: Map<string, number>) {
  if (arcId === 'all') return true;

  const selectedOrder = arcOrders.get(arcId);
  const sinceOrder = arcOrders.get(link.sinceArc);

  if (selectedOrder === undefined || sinceOrder === undefined) return true;

  return sinceOrder <= selectedOrder;
}

function matchesRelationType(link: RelationshipLink, relationType: RelationType | 'all') {
  return relationType === 'all' || link.type === relationType;
}

export function hasActiveFilters(filters: GraphFilters) {
  return (
    normalizeSearch(filters.query) !== '' ||
    filters.factionId !== DEFAULT_GRAPH_FILTERS.factionId ||
    filters.bounty !== DEFAULT_GRAPH_FILTERS.bounty ||
    filters.fruit !== DEFAULT_GRAPH_FILTERS.fruit ||
    filters.arcId !== DEFAULT_GRAPH_FILTERS.arcId ||
    filters.relationType !== DEFAULT_GRAPH_FILTERS.relationType
  );
}

export function filterGraph(
  nodes: CharacterNode[],
  links: RelationshipLink[],
  filters: GraphFilters,
  arcs: Arc[] = [],
): FilteredGraph {
  const query = normalizeSearch(filters.query);
  const arcOrders = buildArcOrderMap(arcs);
  const visibleNodes = nodes.filter((node) => (
    matchesQuery(node, query) &&
    matchesFaction(node, filters.factionId) &&
    matchesBounty(node, filters.bounty) &&
    matchesFruit(node, filters.fruit) &&
    matchesArcWindow(node, filters.arcId, arcOrders)
  ));
  const visibleIds = new Set(visibleNodes.map((node) => node.id));
  const visibleLinks = links.filter((link) => (
    visibleIds.has(link.source) &&
    visibleIds.has(link.target) &&
    relationExistsByArc(link, filters.arcId, arcOrders) &&
    matchesRelationType(link, filters.relationType)
  ));

  return {
    nodes: visibleNodes,
    links: visibleLinks,
  };
}
