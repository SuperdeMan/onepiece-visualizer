import { memo, type RefObject } from 'react';
import type { Character, Relation } from '../lib/schema';
import { FACTION_COLORS } from '../data';
import { relationshipStyles } from '../lib/atlas';
import { overview, portraitTile } from '../lib/portraits';

type Props = {
  nodes: Character[];
  fallbackToFiles: boolean;
  links: Relation[];
  choose: RefObject<(id: string) => void>;
  hover: (id: string | null) => void;
};
export const OverviewPatterns = memo(function OverviewPatterns() {
  return (
    <>
      {overview.cells.map((cell) => (
        <pattern
          key={cell.index}
          id={'portrait-cell-' + cell.index}
          width="1"
          height="1"
          patternUnits="objectBoundingBox"
          viewBox={[cell.x, cell.y, overview.size, overview.size].join(' ')}
        >
          <use href="#overview-portraits" />
        </pattern>
      ))}
    </>
  );
});

export const nodeRadius = (c: Character) => 6 + c.importance * 1.65;
export default memo(function GraphMarks({
  nodes,
  links,
  choose,
  hover,
  fallbackToFiles,
}: Props) {
  const nearby = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
  for (const link of links) {
    nearby.get(link.source)?.add(link.target);
    nearby.get(link.target)?.add(link.source);
  }
  return (
    <>
      <g fill="none" aria-hidden="true">
        {links.map((e) => (
          <path
            key={[e.source, e.target, e.type].join(':')}
            className={'graph-link near-' + e.source + ' near-' + e.target}
            stroke={relationshipStyles[e.type].color}
            strokeWidth={1.15}
            opacity={0.28}
          />
        ))}
      </g>
      <g>
        {nodes.map((n, index) => {
          const tile = fallbackToFiles ? undefined : portraitTile(n.avatar);
          const r = nodeRadius(n),
            color = FACTION_COLORS[n.factions.at(-1) ?? ''] ?? '#9baeb3';
          return (
            <g
              key={n.id}
              data-node-id={n.id}
              className={
                'graph-node ' +
                [...nearby.get(n.id)!].map((id) => 'near-' + id).join(' ')
              }
              role="button"
              tabIndex={index === 0 ? 0 : -1}
              aria-label={'查看' + n.name}
              onMouseEnter={() => hover(n.id)}
              onMouseLeave={() => hover(null)}
              onClick={(e) => {
                if (!e.defaultPrevented) {
                  e.stopPropagation();
                  choose.current(n.id);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  choose.current(n.id);
                }
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const svg = e.currentTarget.ownerSVGElement!;
                  const selected = svg.dataset.selected;
                  const available = Array.from(
                    svg.querySelectorAll<SVGGElement>(
                      selected
                        ? '.graph-node.near-' + CSS.escape(selected)
                        : '.graph-node',
                    ),
                  );
                  const current = available.indexOf(e.currentTarget);
                  available[
                    (current +
                      (e.key === 'ArrowRight' ? 1 : -1) +
                      available.length) %
                      available.length
                  ]?.focus();
                }
              }}
            >
              <title>{n.name}</title>
              <circle r={r + 4} fill="transparent" />
              <circle
                className="node-ring"
                r={r}
                fill="#233d49"
                stroke={color}
                strokeWidth={1.7}
              />
              {!tile && (
                <text
                  className="monogram"
                  textAnchor="middle"
                  dy=".34em"
                  fontSize={r * 0.86}
                  fill={color}
                >
                  {n.name.split('·').at(-1)?.slice(0, 1)}
                </text>
              )}
              {tile && (
                <circle
                  className="portrait-tile"
                  aria-hidden="true"
                  r={r - 2}
                  fill={'url(#portrait-cell-' + tile.index + ')'}
                />
              )}
              <image
                key={n.avatar}
                className="portrait-detail"
                href={!tile ? n.avatar : undefined}
                x={2 - r}
                y={2 - r}
                width={r * 2 - 4}
                height={r * 2 - 4}
                clipPath="url(#portrait-mask)"
                preserveAspectRatio="xMidYMin slice"
              />
              <text
                className={
                  'node-label ' +
                  (n.importance >= 9 || nodes.length <= 32 ? 'featured' : '')
                }
                y={r + 13}
                textAnchor="middle"
              >
                {n.name.split('·').at(-1)}
              </text>
            </g>
          );
        })}
      </g>
    </>
  );
});
