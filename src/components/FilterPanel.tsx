import { X } from 'lucide-react';
import type { Faction } from '../lib/schema';
import { fruitNames, relationshipStyles } from '../lib/atlas';
import { DEFAULT_GRAPH_FILTERS, type GraphFilters } from '../lib/graphFilters';

interface Props {
  filters: GraphFilters;
  factions: Faction[];
  onChange(filters: GraphFilters): void;
  onClose(): void;
}
export default function FilterPanel({
  filters,
  factions,
  onChange,
  onClose,
}: Props) {
  const fields = [
    {
      key: 'factionId',
      title: '所属势力',
      options: factions.map((f) => [f.id, f.name]),
    },
    {
      key: 'relationType',
      title: '关系类型',
      options: Object.entries(relationshipStyles).map(([key, v]) => [
        key,
        v.name,
      ]),
    },
    {
      key: 'fruit',
      title: '恶魔果实',
      options: [
        ...Object.entries(fruitNames),
        ['awakened', '已觉醒'],
        ['with-fruit', '已知有果实'],
        ['without-fruit', '已确认无果实'],
        ['unrecorded', '本视图无果实记录'],
      ],
    },
    {
      key: 'bounty',
      title: '悬赏金额',
      options: [
        ['known', '已公布金额'],
        ['over-1b', '10 亿及以上'],
        ['under-100m', '低于 1 亿'],
        ['unknown', '本视图无金额'],
      ],
    },
  ] as const;
  return (
    <section className="popup filter-sheet" aria-label="筛选条件">
      <div className="sheet-title">
        <h2>筛选海图</h2>
        <button className="icon" aria-label="关闭筛选" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="filter-grid">
        {fields.map((f) => (
          <label key={f.key}>
            {f.title}
            <select
              aria-label={f.title}
              value={filters[f.key]}
              onChange={(e) =>
                onChange({ ...filters, [f.key]: e.target.value })
              }
            >
              <option value="all">全部</option>
              {f.options.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="sheet-actions">
        <button
          onClick={() =>
            onChange({ ...DEFAULT_GRAPH_FILTERS, arcId: filters.arcId })
          }
        >
          清除条件
        </button>
        <button className="primary" onClick={onClose}>
          查看结果
        </button>
      </div>
    </section>
  );
}
