import { useState } from 'react';
import { narratives } from '../data';
import type { Character } from '../lib/schema';
import type { CharacterRelationSummary } from '../lib/characterRelations';
import { formatBounty } from '../lib/atlas';

export default function ComparisonPanel({
  node,
  relations,
  historical,
}: {
  node: Character;
  relations: CharacterRelationSummary[];
  historical: boolean;
}) {
  const [id, setId] = useState('');
  const [opened, setOpened] = useState(false);
  const people = [
    ...new Map(
      relations.map((r) => [r.counterpart.id, r.counterpart]),
    ).values(),
  ];
  const other = people.find((c) => c.id === id);
  if (!people.length) return null;
  const pair = other ? [node.id, other.id].sort().join(':') : '';
  const comparison = historical ? undefined : narratives['compare:' + pair];
  const story = historical ? undefined : narratives['relation:' + pair];
  return (
    <details
      className="bio compare"
      onToggle={(e) => setOpened(e.currentTarget.open)}
    >
      <summary>人物对照与关系叙事</summary>
      {opened && (
        <label>
          选择对照人物
          <select
            aria-label="对照人物"
            value={other?.id ?? ''}
            onChange={(e) => setId(e.target.value)}
          >
            <option value="">选一位关联人物</option>
            {people.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {other && (
        <>
          <table>
            <thead>
              <tr>
                <th>资料</th>
                <th>{node.name}</th>
                <th>{other.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>赏金</th>
                <td>{formatBounty(node.bounty)}</td>
                <td>{formatBounty(other.bounty)}</td>
              </tr>
              <tr>
                <th>果实</th>
                <td>{node.fruit?.name ?? '本视图无记录'}</td>
                <td>{other.fruit?.name ?? '本视图无记录'}</td>
              </tr>
            </tbody>
          </table>
          <h4>两人的关系</h4>
          <p>
            {story?.text ??
              relations
                .filter((r) => r.counterpart.id === id)
                .map((r) => r.label + '（第 ' + r.relation.chapter + ' 话）')
                .join('。')}
          </p>
          {comparison && (
            <>
              <h4>人物对比</h4>
              <p>{comparison.text}</p>
            </>
          )}
          {(story || comparison) && (
            <small>{(story ?? comparison)?.model} · 离线校订稿</small>
          )}
        </>
      )}
    </details>
  );
}
