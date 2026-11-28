import { X } from 'lucide-react';
import { factions } from '../data';
import { relationshipStyles } from '../lib/atlas';
export default function Legend({ onClose }: { onClose(): void }) {
  return (
    <section className="popup legend-sheet" aria-label="图例">
      <div className="sheet-title">
        <h2>图例</h2>
        <button className="icon" onClick={onClose} aria-label="关闭图例">
          <X />
        </button>
      </div>
      <h3>连线 · 人物关系</h3>
      <div className="legend-items">
        {Object.entries(relationshipStyles).map(([k, v]) => (
          <span key={k}>
            <i style={{ background: v.color }} />
            {v.name}
          </span>
        ))}
      </div>
      <h3>头像外圈 · 所属势力</h3>
      <div className="legend-items">
        {factions.map((f) => (
          <span key={f.id}>
            <i className="swatch-ring" style={{ borderColor: f.color }} />
            {f.name}
          </span>
        ))}
      </div>
    </section>
  );
}
