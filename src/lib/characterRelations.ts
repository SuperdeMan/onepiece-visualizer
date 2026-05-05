import type { Arc, CharacterNode, RelationshipLink, RelationType } from '../data';

export interface CharacterRelationSummary {
  counterpart: CharacterNode;
  type: RelationType;
  label: string;
  sinceArc: string;
  relation: RelationshipLink;
}

function buildArcOrderMap(arcs: Arc[]) {
  return new Map(arcs.map((arc) => [arc.id, arc.order]));
}

function relationExistsByArc(link: RelationshipLink, arcId: string, arcOrders: Map<string, number>) {
  if (arcId === 'all') return true;

  const selectedOrder = arcOrders.get(arcId);
  const sinceOrder = arcOrders.get(link.sinceArc);

  if (selectedOrder === undefined || sinceOrder === undefined) return true;

  return sinceOrder <= selectedOrder;
}

export function getCharacterRelations(
  characterId: string,
  nodes: CharacterNode[],
  links: RelationshipLink[],
  arcId: string,
  arcs: Arc[],
): CharacterRelationSummary[] {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const arcOrders = buildArcOrderMap(arcs);

  return links
    .filter((link) => (
      (link.source === characterId || link.target === characterId) &&
      relationExistsByArc(link, arcId, arcOrders)
    ))
    .map((link) => {
      const counterpartId = link.source === characterId ? link.target : link.source;
      const counterpart = nodeById.get(counterpartId);

      if (!counterpart) return null;

      return {
        counterpart,
        type: link.type,
        label: link.label,
        sinceArc: link.sinceArc,
        relation: link,
      };
    })
    .filter((summary): summary is CharacterRelationSummary => summary !== null);
}
