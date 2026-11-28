import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import * as d3 from 'd3';
import { getGraphPerformanceProfile } from '../lib/graphPerformance';
import type { Character, Relation } from '../lib/schema';
import { FACTION_COLORS } from '../data';
import GraphMarks, { nodeRadius, OverviewPatterns } from './GraphMarks';
import { overview } from '../lib/portraits';

interface Point extends d3.SimulationNodeDatum {
  id: string;
  faction: string;
  size: number;
  x: number;
  y: number;
}
interface Edge extends d3.SimulationLinkDatum<Point> {
  source: Point;
  target: Point;
  curve: number;
}
export interface Viewport {
  x: number;
  y: number;
  k: number;
}
export interface GraphCamera {
  capture(): Viewport;
  restore(view: Viewport): void;
  fit(): void;
  zoom(factor: number): void;
  focus(id: string): void;
}
interface Props {
  nodes: Character[];
  links: Relation[];
  selected: string | null;
  onSelect(id: string): void;
}
const factionNames = Object.keys(FACTION_COLORS);
function anchor(faction: string) {
  const i = factionNames.indexOf(faction);
  if (i < 1) return [0, 0];
  const angle = i * 2.39996,
    distance = 110 + 49 * Math.sqrt(i);
  return [Math.cos(angle) * distance * 1.4, Math.sin(angle) * distance];
}
function seed(id: string) {
  return Array.from(id).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17);
}

const NetworkGraph = forwardRef<GraphCamera, Props>(function NetworkGraph(
  { nodes, links, selected, onSelect },
  ref,
) {
  const svg = useRef<SVGSVGElement>(null),
    layer = useRef<SVGGElement>(null);
  const points = useRef(new Map<string, Point>()),
    live = useRef<Point[]>([]);
  const simulation = useRef<d3.Simulation<Point, Edge> | null>(null);
  const zoom = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const camera = useRef(d3.zoomIdentity),
    size = useRef({ w: 0, h: 0 });
  const didFit = useRef(false);
  const images = useRef(new Map<string, SVGImageElement>());
  const choose = useRef(onSelect);
  const [atlasFailed, setAtlasFailed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const active = selected ?? hover;
  const renderState = useRef({ nodes, links, selected });
  useLayoutEffect(() => {
    choose.current = onSelect;
    renderState.current = { nodes, links, selected };
  }, [nodes, links, selected, onSelect]);

  function refreshPortraits() {
    const state = renderState.current;
    const { w, h } = size.current,
      t = camera.current;
    const available = state.selected
      ? new Set([
          state.selected,
          ...state.links
            .filter(
              (e) => e.source === state.selected || e.target === state.selected,
            )
            .map((e) => (e.source === state.selected ? e.target : e.source)),
        ])
      : null;
    const priority = state.nodes
      .filter((n) => {
        if (available && !available.has(n.id)) return false;
        if (
          n.id !== state.selected &&
          (nodeRadius(n) * 2 - 4) * t.k * window.devicePixelRatio <=
            overview.size
        )
          return false;
        const p = points.current.get(n.id);
        if (!p) return false;
        const x = t.applyX(p.x),
          y = t.applyY(p.y);
        return x >= -30 && x <= w + 30 && y >= -30 && y <= h + 30;
      })
      .sort((a, b) => b.importance - a.importance || a.id.localeCompare(b.id));
    const profile = getGraphPerformanceProfile({
      nodeCount: state.nodes.length,
      linkCount: state.links.length,
    });
    const limit =
      available || t.k >= 1.35
        ? state.nodes.length
        : w < 600
          ? profile.mobilePortraits
          : profile.desktopPortraits;
    for (const n of priority.slice(0, limit)) {
      const img = images.current.get(n.id);
      if (img && img.getAttribute('href') !== n.avatar)
        img.setAttribute('href', n.avatar);
    }
    svg.current?.classList.toggle('zoomed', t.k >= 1.35);
  }
  function transform(t: d3.ZoomTransform) {
    if (svg.current && zoom.current)
      d3.select(svg.current).call(zoom.current.transform, t);
  }
  function fit() {
    const { w, h } = size.current;
    const state = renderState.current;
    const id = state.selected;
    const visible = id
      ? new Set([
          id,
          ...state.links
            .filter((edge) => edge.source === id || edge.target === id)
            .map((edge) => (edge.source === id ? edge.target : edge.source)),
        ])
      : null;
    const list = visible
      ? live.current.filter((point) => visible.has(point.id))
      : live.current;
    if (!list.length || !w || !h) return;
    const left = d3.min(list, (p) => p.x - p.size)!,
      right = d3.max(list, (p) => p.x + p.size)!;
    const top = d3.min(list, (p) => p.y - p.size)!,
      bottom = d3.max(list, (p) => p.y + p.size)!;
    const k = Math.max(
      0.18,
      Math.min(
        1.55,
        (w - 45) / Math.max(right - left, 1),
        (h - 90) / Math.max(bottom - top, 1),
      ),
    );
    transform(
      d3.zoomIdentity
        .translate(w / 2, h / 2 + 8)
        .scale(k)
        .translate(-(left + right) / 2, -(top + bottom) / 2),
    );
  }
  useImperativeHandle(ref, () => ({
    fit,
    capture() {
      const { w, h } = size.current,
        t = camera.current;
      return { x: t.invertX(w / 2), y: t.invertY(h / 2), k: t.k };
    },
    restore(v) {
      const { w, h } = size.current;
      transform(
        d3.zoomIdentity
          .translate(w / 2, h / 2)
          .scale(v.k)
          .translate(-v.x, -v.y),
      );
    },
    zoom(factor) {
      if (svg.current && zoom.current)
        d3.select(svg.current).call(zoom.current.scaleBy, factor);
    },
    focus(id) {
      const p = points.current.get(id),
        { w, h } = size.current;
      if (p)
        transform(
          d3.zoomIdentity
            .translate(w / 2, w < 720 ? h * 0.23 : h / 2)
            .scale(Math.max(1.15, camera.current.k))
            .translate(-p.x, -p.y),
        );
    },
  }));

  useLayoutEffect(() => {
    const el = svg.current!;
    const behavior = d3
      .zoom<SVGSVGElement, unknown>()
      .extent((): [[number, number], [number, number]] => [
        [0, 0],
        [size.current.w, size.current.h],
      ])
      .scaleExtent([0.15, 4])
      .on('zoom', (event) => {
        camera.current = event.transform;
        layer.current?.setAttribute('transform', event.transform.toString());
      })
      .on('end', refreshPortraits);
    zoom.current = behavior;
    d3.select(el).call(behavior).on('dblclick.zoom', null);
    const resize = () => {
      const prev = size.current;
      const w = el.clientWidth,
        h = el.clientHeight;
      size.current = { w, h };
      if (!prev.w) {
        fit();
      } else if (w && h) {
        const t = camera.current;
        transform(
          d3.zoomIdentity
            .translate(t.x + (w - prev.w) / 2, t.y + (h - prev.h) / 2)
            .scale(t.k),
        );
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => {
      observer.disconnect();
      d3.select(el).on('.zoom', null);
      zoom.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const el = svg.current!,
      cache = points.current;
    images.current = new Map(
      Array.from(
        el.querySelectorAll<SVGImageElement>(
          '[data-node-id] > .portrait-detail',
        ),
        (img) => [img.parentElement!.getAttribute('data-node-id')!, img],
      ),
    );
    const list = nodes.map((n) => {
      const faction = n.factions.at(-1) ?? '',
        [x, y] = anchor(faction);
      let p = cache.get(n.id);
      if (!p) {
        const angle = seed(n.id) * 0.01;
        p = {
          id: n.id,
          faction,
          size: nodeRadius(n),
          x: x + Math.cos(angle) * 65,
          y: y + Math.sin(angle) * 65,
        };
        cache.set(n.id, p);
      }
      p.faction = faction;
      p.size = nodeRadius(n);
      return p;
    });
    live.current = list;
    const pairs = new Map<string, number>();
    const edges: Edge[] = links.map((e) => {
      const key = [e.source, e.target].sort().join('|'),
        i = pairs.get(key) ?? 0;
      pairs.set(key, i + 1);
      return {
        source: cache.get(e.source)!,
        target: cache.get(e.target)!,
        curve: i % 2 === 1 ? 18 * Math.ceil(i / 2) : -18 * Math.ceil(i / 2),
      };
    });
    const nodeEls = Array.from(
      el.querySelectorAll<SVGGElement>('[data-node-id]'),
    );
    const edgeEls = Array.from(
      el.querySelectorAll<SVGPathElement>('.graph-link'),
    );
    const draw = () => {
      list.forEach((p, i) =>
        nodeEls[i]?.setAttribute(
          'transform',
          'translate(' + p.x + ',' + p.y + ')',
        ),
      );
      edges.forEach((edge, i) => {
        const a = edge.source,
          b = edge.target;
        let path = 'M' + a.x + ',' + a.y;
        if (edge.curve) {
          const dx = b.x - a.x,
            dy = b.y - a.y,
            dist = Math.hypot(dx, dy) || 1;
          path +=
            ' Q' +
            ((a.x + b.x) / 2 - (edge.curve * dy) / dist) +
            ',' +
            ((a.y + b.y) / 2 + (edge.curve * dx) / dist) +
            ' ' +
            b.x +
            ',' +
            b.y;
        } else path += ' L' + b.x + ',' + b.y;
        edgeEls[i]?.setAttribute('d', path);
      });
    };
    if (!simulation.current)
      simulation.current = d3.forceSimulation<Point, Edge>().stop();
    const sim = simulation.current;
    sim
      .stop()
      .force('link', null)
      .nodes(list)
      .alphaDecay(0.12)
      .velocityDecay(0.53)
      .force(
        'link',
        d3.forceLink<Point, Edge>(edges).distance(96).strength(0.065),
      )
      .force(
        'charge',
        d3.forceManyBody<Point>().strength(-150).distanceMax(220),
      )
      .force('x', d3.forceX<Point>((p) => anchor(p.faction)[0]).strength(0.1))
      .force('y', d3.forceY<Point>((p) => anchor(p.faction)[1]).strength(0.1))
      .force(
        'collision',
        d3.forceCollide<Point>((p) => p.size + 8).iterations(2),
      );
    const profile = getGraphPerformanceProfile({
      nodeCount: list.length,
      linkCount: edges.length,
    });
    sim
      .alpha(didFit.current ? 0.18 : 1)
      .tick(didFit.current ? profile.updateTicks : profile.initialTicks);
    draw();
    if (!didFit.current && list.length) {
      const { w, h } = size.current,
        p = cache.get('luffy');
      if (w < 600 && p)
        transform(
          d3.zoomIdentity
            .translate(w / 2, h / 2)
            .scale(0.99)
            .translate(-p.x, -p.y),
        );
      else fit();
      didFit.current = true;
    }
    refreshPortraits();
    const drag = d3
      .drag<SVGGElement, unknown>()
      .container(() => layer.current!)
      .on('start', function () {
        const p = cache.get(this.dataset.nodeId!)!;
        p.fx = p.x;
        p.fy = p.y;
        sim.alphaTarget(0.12).restart();
      })
      .on('drag', function (event) {
        const p = cache.get(this.dataset.nodeId!)!;
        p.fx = event.x;
        p.fy = event.y;
      })
      .on('end', function () {
        const p = cache.get(this.dataset.nodeId!)!;
        p.fx = null;
        p.fy = null;
        sim.alphaTarget(0);
      });
    d3.selectAll(nodeEls).call(drag);
    sim.on('tick', draw).on('end', refreshPortraits).restart();
    return () => {
      sim.stop();
      d3.selectAll(nodeEls).on('.drag', null);
    };
  }, [nodes, links]);
  useEffect(() => {
    refreshPortraits();
  }, [selected]);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const target = selected ?? nodes[0]?.id;
    if (!target) return;
    const entry = el.querySelector<SVGGElement>(
      '[data-node-id="' + CSS.escape(target) + '"]',
    );
    entry?.setAttribute('tabindex', '0');
    return () => entry?.setAttribute('tabindex', '-1');
  }, [selected, nodes]);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el || !active) return;
    const marked = el.querySelectorAll('.near-' + CSS.escape(active));
    marked.forEach((mark) => mark.classList.add('in-focus'));
    const center = el.querySelector(
      '[data-node-id="' + CSS.escape(active) + '"]',
    );
    center?.classList.add('current-person');
    return () => {
      marked.forEach((mark) => mark.classList.remove('in-focus'));
      center?.classList.remove('current-person');
    };
  }, [active, nodes, links]);
  return (
    <svg
      ref={svg}
      className={
        'network' + (selected ? ' selected' : active ? ' hovering' : '')
      }
      data-selected={selected ?? undefined}
      aria-label="可缩放的人物关系海图"
    >
      <defs>
        <image
          id="overview-portraits"
          onError={() => setAtlasFailed(true)}
          href={overview.url}
          width={overview.width}
          height={overview.height}
        />
        <OverviewPatterns />
        <clipPath id="portrait-mask" clipPathUnits="objectBoundingBox">
          <circle cx=".5" cy=".5" r=".5" />
        </clipPath>
      </defs>
      <g ref={layer}>
        <GraphMarks
          nodes={nodes}
          links={links}
          fallbackToFiles={atlasFailed}
          choose={choose}
          hover={setHover}
        />
      </g>
    </svg>
  );
});
export default NetworkGraph;
