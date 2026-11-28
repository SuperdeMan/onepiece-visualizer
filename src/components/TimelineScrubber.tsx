import { BookOpen, Globe2, X } from 'lucide-react';
import type { Arc } from '../lib/schema';
import { arcName } from '../lib/atlas';
interface Props {
  arcs: Arc[];
  value: string;
  onChange(id: string): void;
  onClose(): void;
}
export default function TimelineScrubber({
  arcs,
  value,
  onChange,
  onClose,
}: Props) {
  return (
    <nav className="arc-nav" aria-label="剧情篇章">
      <div className="rail-heading">
        <BookOpen size={15} />
        <h2>篇章航线</h2>
        <button
          className="icon phone-only"
          onClick={onClose}
          aria-label="关闭篇章"
        >
          <X />
        </button>
      </div>
      <button
        className={'all-arcs ' + (value === 'all' ? 'active' : '')}
        onClick={() => onChange('all')}
        aria-pressed={value === 'all'}
      >
        <Globe2 size={16} />
        全部篇章
      </button>
      <ol>
        {arcs.map((arc) => (
          <li key={arc.id}>
            <button
              onClick={() => onChange(arc.id)}
              aria-pressed={value === arc.id}
              className={value === arc.id ? 'active' : ''}
            >
              <i />
              <span>{arcName(arc)}</span>
              <small>{arc.chapters}</small>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
