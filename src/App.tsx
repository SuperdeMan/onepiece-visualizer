import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Focus,
  GitBranch,
  Globe2,
  Layers,
  List,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { arcs, edition, factions, nodes, links } from './data';
import NetworkGraph, {
  type GraphCamera,
  type Viewport,
} from './components/NetworkGraph';
import FilterPanel from './components/FilterPanel';
import TimelineScrubber from './components/TimelineScrubber';
import Legend from './components/Legend';
import Sidebar from './components/Sidebar';
import {
  DEFAULT_GRAPH_FILTERS,
  filterGraph,
  neighborhood,
  type GraphFilters,
} from './lib/graphFilters';
import {
  arcName,
  chapterLimit,
  includesEdition,
  searchCharacters,
} from './lib/atlas';
import { getCharacterRelations } from './lib/characterRelations';

const compareNames = new Intl.Collator('zh-CN').compare;
function locationState() {
  const url = new URL(location.href),
    arcId = url.searchParams.get('arc') ?? 'all',
    id = url.searchParams.get('person');
  return {
    arcId: arcs.some((a) => a.id === arcId) ? arcId : 'all',
    id: nodes.some((n) => n.id === id) ? id : null,
  };
}
export default function App() {
  const [initial] = useState(locationState),
    [filters, setFilters] = useState<GraphFilters>({
      ...DEFAULT_GRAPH_FILTERS,
      arcId: initial.arcId,
    });
  const [selected, setSelected] = useState<string | null>(initial.id),
    [trail, setTrail] = useState<string[]>([]);
  const [query, setQuery] = useState(''),
    [searchOpen, setSearchOpen] = useState(false),
    [searchIndex, setSearchIndex] = useState(0);
  const [popup, setPopup] = useState<'filter' | 'legend' | 'arcs' | null>(null),
    [mode, setMode] = useState<'graph' | 'list'>('graph');
  const originalView = useRef<Viewport | null>(null);
  const graphRef = useRef<GraphCamera>(null),
    searchRef = useRef<HTMLInputElement>(null),
    closeRef = useRef<HTMLButtonElement>(null),
    returnFocus = useRef<HTMLElement | SVGElement | null>(null);
  const activeArc = arcs.find((a) => a.id === filters.arcId);
  const all = useMemo(
    () => filterGraph(nodes, links, filters, arcs, edition.throughChapter),
    [filters],
  );
  const [mapPerson, setMapPerson] = useState<string | null>(initial.id);
  const peopleById = useMemo(
    () => new Map(all.nodes.map((n) => [n.id, n])),
    [all.nodes],
  );
  const selectedNode = selected ? peopleById.get(selected) : undefined;
  const quickPerson = peopleById.get(
    activeArc?.id === 'elbaf' ? 'loki' : 'luffy',
  );
  const matches = useMemo(
    () =>
      searchCharacters(
        all.nodes,
        query,
        !!activeArc && !includesEdition(activeArc, edition.throughChapter),
      ),
    [all, query, activeArc],
  );
  const visible = useMemo(
    () => (selectedNode ? neighborhood(all, selectedNode.id) : all),
    [all, selectedNode],
  );
  const relations = useMemo(
    () =>
      selectedNode
        ? getCharacterRelations(
            selectedNode.id,
            all.nodes,
            all.links,
            filters.arcId,
            arcs,
          ).sort(
            (a, b) =>
              Number(b.type === 'crew') - Number(a.type === 'crew') ||
              b.counterpart.importance - a.counterpart.importance ||
              compareNames(a.counterpart.name, b.counterpart.name),
          )
        : [],
    [selectedNode, all, filters.arcId],
  );
  const activeFilterCount = Object.entries(filters).filter(
    ([k, v]) => !['arcId', 'query'].includes(k) && v !== 'all',
  ).length;
  function writeLocation(arcId: string, person: string | null) {
    const u = new URL(location.href);
    arcId === 'all'
      ? u.searchParams.delete('arc')
      : u.searchParams.set('arc', arcId);
    person
      ? u.searchParams.set('person', person)
      : u.searchParams.delete('person');
    if (u.href !== location.href) window.history.pushState(null, '', u);
  }
  function selectPerson(id: string) {
    if (!selectedNode) {
      returnFocus.current = document.activeElement as HTMLElement;
      originalView.current = graphRef.current?.capture() ?? null;
    }
    if (selected && selected !== id) setTrail((t) => [...t, selected]);
    setSelected(id);
    setPopup(null);
    setSearchOpen(false);
    setQuery('');
    writeLocation(filters.arcId, id);
  }
  function closePanel() {
    setSelected(null);
    setTrail([]);
    writeLocation(filters.arcId, null);
    requestAnimationFrame(() => {
      if (originalView.current) {
        graphRef.current?.restore(originalView.current);
        originalView.current = null;
      }
      const target = returnFocus.current;
      if (target?.isConnected && target !== document.body) target.focus();
      else searchRef.current?.focus();
    });
  }
  function backPerson() {
    const id = trail.at(-1);
    if (id) {
      setTrail((t) => t.slice(0, -1));
      setSelected(id);
      writeLocation(filters.arcId, id);
    }
  }
  function updateFilters(next: GraphFilters) {
    const valid =
      selected &&
      filterGraph(nodes, links, next, arcs, edition.throughChapter).nodes.some(
        (n) => n.id === selected,
      )
        ? selected
        : null;
    setSelected(valid);
    setTrail([]);
    setFilters(next);
    writeLocation(next.arcId, valid);
    setSearchOpen(false);
  }
  function chooseArc(id: string) {
    updateFilters({ ...filters, arcId: id });
    setPopup(null);
  }
  useEffect(() => {
    const nav = () => {
      const s = locationState();
      setSelected(s.id);
      setFilters({ ...DEFAULT_GRAPH_FILTERS, arcId: s.arcId });
      setTrail([]);
      setQuery('');
      setSearchOpen(false);
      setPopup(null);
    };
    window.addEventListener('popstate', nav);
    return () => window.removeEventListener('popstate', nav);
  }, []);
  useEffect(() => {
    const id = selectedNode?.id ?? null;
    if (!id) {
      setMapPerson(null);
      return;
    }

    // Show the dossier before the next map redraw on small devices.
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        if (document.activeElement !== closeRef.current)
          closeRef.current?.focus({ preventScroll: true });
        setMapPerson(id);
        graphRef.current?.focus(id);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [selectedNode?.id, mode]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          searchRef.current?.focus();
        } else if (popup) setPopup(null);
        else if (selectedNode) closePanel();
      } else if (
        e.key === '/' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function toggle(p: 'filter' | 'legend' | 'arcs') {
    setPopup((old) => (old === p ? null : p));
    setSearchOpen(false);
  }
  const storyEvents = edition.events.filter(
    (e) => !activeArc || e.chapter <= chapterLimit(activeArc),
  );
  const arcEvents = activeArc
    ? storyEvents.filter((e) => e.chapter >= parseInt(activeArc.chapters, 10))
    : [];
  const modeLabel = selectedNode
    ? selectedNode.name + '的关系'
    : activeArc
      ? arcName(activeArc) + '篇'
      : '全人物海图';
  return (
    <div className="atlas-app">
      <header className="masthead">
        <div className="brand">
          <span className="brand-icon">
            <Compass size={30} strokeWidth={1.5} />
          </span>
          <div>
            <h1>伟大航路</h1>
            <small lang="en">ONE PIECE ATLAS</small>
          </div>
        </div>
        <div
          className="search-box"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setSearchOpen(false);
          }}
        >
          <Search size={17} />
          <input
            ref={searchRef}
            type="search"
            aria-label="搜索人物"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={searchOpen && !!query}
            aria-controls="search-results"
            aria-activedescendant={
              searchOpen && matches[searchIndex]
                ? 'match-' + matches[searchIndex].id
                : undefined
            }
            value={query}
            placeholder="搜索人物、别名或果实"
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchIndex(0);
              setSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setSearchOpen(true);
                setSearchIndex((i) =>
                  Math.max(
                    0,
                    Math.min(
                      Math.min(8, matches.length) - 1,
                      i + (e.key === 'ArrowDown' ? 1 : -1),
                    ),
                  ),
                );
              }
              if (e.key === 'Enter' && matches[searchIndex]) {
                e.preventDefault();
                selectPerson(matches[searchIndex].id);
              }
            }}
          />
          <kbd>/</kbd>
          {searchOpen && query && (
            <ul role="listbox" id="search-results" className="search-results">
              {matches.slice(0, 8).map((n, i) => (
                <li
                  key={n.id}
                  id={'match-' + n.id}
                  aria-selected={i === searchIndex}
                  role="option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectPerson(n.id)}
                >
                  <strong>{n.name}</strong>
                  <small>{n.nameEn}</small>
                </li>
              ))}
              {!matches.length && (
                <li role="option" aria-selected={false}>
                  当前篇章与条件下没有匹配人物
                </li>
              )}
            </ul>
          )}
        </div>
        <div className="view-switch" aria-label="浏览方式">
          <button
            aria-label="关系海图"
            aria-pressed={mode === 'graph'}
            onClick={() => setMode('graph')}
          >
            <GitBranch size={15} />
            <span>关系海图</span>
          </button>
          <button
            aria-label="人物目录"
            aria-pressed={mode === 'list'}
            onClick={() => setMode('list')}
          >
            <List size={16} />
            <span>人物目录</span>
          </button>
        </div>
      </header>
      <main className="atlas-workspace">
        <div className={'rail ' + (popup === 'arcs' ? 'rail-open' : '')}>
          <TimelineScrubber
            arcs={arcs}
            value={filters.arcId}
            onChange={chooseArc}
            onClose={() => setPopup(null)}
          />
          <div className="edition-note">
            <Anchor size={15} />
            漫画取材至第 {edition.throughChapter} 话
          </div>
        </div>
        <div className="canvas-column">
          <div className="map-heading">
            <div>
              <div className="map-caption">
                <span className="live-dot" />
                {selectedNode
                  ? '人物关系'
                  : mode === 'graph'
                    ? '关系图谱'
                    : '角色检索'}
              </div>
              <h2>{mode === 'list' ? '人物目录' : modeLabel}</h2>
            </div>
            <div className="map-actions">
              <button
                className="phone-only"
                aria-label="选择篇章"
                onClick={() => toggle('arcs')}
              >
                <BookOpen size={16} />
                <span>{activeArc ? arcName(activeArc) : '篇章'}</span>
                <ChevronDown size={12} />
              </button>
              <button
                aria-expanded={popup === 'filter'}
                onClick={() => toggle('filter')}
              >
                <SlidersHorizontal size={15} />
                <span>筛选</span>
                {activeFilterCount > 0 && <b>{activeFilterCount}</b>}
              </button>
              <button
                aria-label="图例"
                aria-expanded={popup === 'legend'}
                onClick={() => toggle('legend')}
              >
                <Layers size={16} />
                <span className="desktop-only">图例</span>
              </button>
            </div>
          </div>
          <div className="map-surface">
            {mode === 'graph' && (
              <>
                <div className="chart-grid" aria-hidden="true" />
                <div className="chart-north" aria-hidden="true">
                  N<span>✧</span>
                </div>
                <NetworkGraph
                  ref={graphRef}
                  nodes={all.nodes}
                  links={all.links}
                  selected={mapPerson}
                  onSelect={selectPerson}
                />
                {!visible.nodes.length && (
                  <div className="empty">
                    <h3>此条件下尚未收录关系或人物</h3>
                    <button
                      onClick={() =>
                        updateFilters({
                          ...DEFAULT_GRAPH_FILTERS,
                          arcId: filters.arcId,
                        })
                      }
                    >
                      清除筛选
                    </button>
                  </div>
                )}
                {!selectedNode && (
                  <div className="map-shortcuts">
                    <button
                      aria-pressed={filters.factionId === 'faction-01'}
                      onClick={() => {
                        updateFilters({
                          ...filters,
                          factionId:
                            filters.factionId === 'faction-01'
                              ? 'all'
                              : 'faction-01',
                        });
                        requestAnimationFrame(() => graphRef.current?.fit());
                      }}
                    >
                      草帽一伙
                    </button>
                    {quickPerson && (
                      <button onClick={() => selectPerson(quickPerson.id)}>
                        定位{quickPerson.name.split('·').at(-1)}
                      </button>
                    )}
                  </div>
                )}
                <div className="camera-controls">
                  <button
                    aria-label="放大海图"
                    onClick={() => graphRef.current?.zoom(1.35)}
                  >
                    <Plus size={16} />
                  </button>
                  <button
                    aria-label="缩小海图"
                    onClick={() => graphRef.current?.zoom(1 / 1.35)}
                  >
                    <Minus size={16} />
                  </button>
                  <button
                    aria-label="适配全图"
                    onClick={() => graphRef.current?.fit()}
                  >
                    <Focus size={16} />
                  </button>
                </div>
              </>
            )}
            {mode === 'list' && (
              <div className="directory">
                {all.nodes.map((n) => (
                  <button
                    key={n.id}
                    data-character-id={n.id}
                    onClick={() => selectPerson(n.id)}
                  >
                    <img src={n.avatar} loading="lazy" alt="" />
                    <span>
                      <strong>{n.name}</strong>
                      <small>{n.nameEn || arcName(activeArc!)}</small>
                    </span>
                    {selected === n.id && <Check size={14} />}
                  </button>
                ))}
                {!all.nodes.length && <p>当前条件下没有收录人物。</p>}
              </div>
            )}
          </div>
          <div className="map-foot">
            <span>
              <Globe2 size={14} />
              {visible.nodes.length} 位人物 <i /> {visible.links.length} 条关系
            </span>
            <span>
              {activeArc ? '截至' + arcName(activeArc) + '篇' : '全篇章'}
              {activeArc
                ? ' · 第 ' +
                  (activeArc.chapters.endsWith('+')
                    ? parseInt(activeArc.chapters, 10) +
                      '–' +
                      edition.throughChapter
                    : activeArc.chapters) +
                  ' 话'
                : ''}
            </span>
          </div>
          {arcEvents.length > 0 && !selectedNode && (
            <details className="arc-events">
              <summary>本篇剧情记录 · {arcEvents.length}</summary>
              {arcEvents.map((event) => (
                <div className="arc-record" key={event.chapter}>
                  <p>
                    <a
                      href={
                        event.source ??
                        'https://onepiece.fandom.com/wiki/Special:PermanentLink/' +
                          edition.chapterRevisions?.[event.chapter]
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <b>
                        第 {event.chapter} 话 · {event.title}
                      </b>
                    </a>{' '}
                    {event.text}
                  </p>
                  <div className="event-people">
                    {event.characters.map((id) => {
                      const person = peopleById.get(id);
                      return (
                        person && (
                          <button key={id} onClick={() => selectPerson(id)}>
                            {person.name}
                          </button>
                        )
                      );
                    })}
                  </div>
                </div>
              ))}
            </details>
          )}
          {popup === 'filter' && (
            <FilterPanel
              filters={filters}
              factions={factions}
              onChange={updateFilters}
              onClose={() => setPopup(null)}
            />
          )}
          {popup === 'legend' && <Legend onClose={() => setPopup(null)} />}
        </div>
        {selectedNode && (
          <Sidebar
            key={selectedNode.id}
            node={selectedNode}
            arc={activeArc}
            arcs={arcs}
            factions={factions}
            relations={relations}
            events={storyEvents.filter((e) =>
              e.characters.includes(selectedNode.id),
            )}
            onClose={closePanel}
            onSelect={selectPerson}
            canBack={trail.length > 0}
            onBack={backPerson}
            closeButton={closeRef}
          />
        )}
        {popup && (
          <button
            className={
              'sheet-shade ' + (popup === 'arcs' ? 'mobile-shade' : '')
            }
            aria-label="收起浮层"
            onClick={() => setPopup(null)}
          />
        )}
      </main>
    </div>
  );
}
