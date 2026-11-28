import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { Character, Relation } from '../lib/schema';
import { FACTION_COLORS } from '../data';
import { relationshipStyles } from '../lib/atlas';

interface Point extends d3.SimulationNodeDatum { id: string; faction: string; size: number; x: number; y: number; }
interface Edge extends d3.SimulationLinkDatum<Point> { source: Point; target: Point; curve: number; }
export interface GraphCamera { fit(): void; zoom(factor: number): void; focus(id: string): void; }
interface Props { nodes: Character[]; links: Relation[]; selected: string | null; historical: boolean; onSelect(id: string): void; }
const factionNames = Object.keys(FACTION_COLORS);
function anchor(faction: string) {
  const i = factionNames.indexOf(faction);
  if (i < 1) return [0, 0];
  const angle = i * 2.39996, distance = 110 + 49 * Math.sqrt(i);
  return [Math.cos(angle) * distance * 1.4, Math.sin(angle) * distance];
}
function seed(id: string) { return Array.from(id).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17); }
function radius(n: Character) { return 6 + n.importance * 1.65; }

const NetworkGraph = forwardRef<GraphCamera, Props>(function NetworkGraph({nodes, links, selected, historical, onSelect}, ref) {
  const svg = useRef<SVGSVGElement>(null), layer = useRef<SVGGElement>(null);
  const points = useRef(new Map<string, Point>()), live = useRef<Point[]>([]);
  const simulation = useRef<d3.Simulation<Point, Edge> | null>(null);
  const zoom = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const camera = useRef(d3.zoomIdentity), size = useRef({w: 0,h: 0});
  const didFit = useRef(false), detailLevel = useRef(false);
  const [portraits, setPortraits] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const focused = selected ?? hover;
  const neighbours = new Set<string>(focused ? [focused] : []);
  if (focused) for (const e of links) { if (e.source===focused) neighbours.add(e.target); if(e.target===focused) neighbours.add(e.source); }
  const renderState = useRef({ nodes, selected });
  useLayoutEffect(() => { renderState.current = {nodes, selected}; }, [nodes,selected]);

  function refreshPortraits() {
    const {w,h}=size.current, t=camera.current;
    const priority = [...renderState.current.nodes].sort((a,b)=>b.importance-a.importance || a.id.localeCompare(b.id));
    const eligible = priority.filter(n=>{const p=points.current.get(n.id); if(!p)return false;
      const x=t.applyX(p.x), y=t.applyY(p.y);return x>=-30&&x<=w+30&&y>=-30&&y<=h+30;});
    const limit = live.current.length<=55 || t.k>=1.35 ? 150 : (w<600?18:36);
    const next = new Set(eligible.slice(0,limit).map(n=>n.id));
    if(renderState.current.selected) next.add(renderState.current.selected);
    const rich = t.k >= 1.35;
    const levelChanged = rich !== detailLevel.current; detailLevel.current = rich;
    setPortraits(old=>!levelChanged && old.size===next.size && [...next].every(id=>old.has(id)) ? old : next);
  }
  function transform(t: d3.ZoomTransform) {
    if (svg.current && zoom.current) d3.select(svg.current).call(zoom.current.transform,t);
  }
  function fit() {
    const {w,h}=size.current, list=live.current;
    if(!list.length || !w || !h) return;
    const left=d3.min(list,p=>p.x-p.size)!,right=d3.max(list,p=>p.x+p.size)!;
    const top=d3.min(list,p=>p.y-p.size)!,bottom=d3.max(list,p=>p.y+p.size)!;
    const k=Math.max(.18,Math.min(1.55,(w-45)/Math.max(right-left,1),(h-90)/Math.max(bottom-top,1)));
    transform(d3.zoomIdentity.translate(w/2,h/2+8).scale(k).translate(-(left+right)/2,-(top+bottom)/2));
  }
  useImperativeHandle(ref,()=>({fit,zoom(factor){ if(svg.current && zoom.current) d3.select(svg.current).call(zoom.current.scaleBy,factor); },
    focus(id){ const p=points.current.get(id),{w,h}=size.current;if(p)transform(d3.zoomIdentity.translate(w/2,h/2).scale(Math.max(1.25,camera.current.k)).translate(-p.x,-p.y)); }
  }));

  useLayoutEffect(()=>{
    const el=svg.current!;
    const behavior=d3.zoom<SVGSVGElement,unknown>().scaleExtent([.15,4]).on('zoom',event=>{
      camera.current=event.transform;layer.current?.setAttribute('transform',event.transform.toString());
    }).on('end',refreshPortraits);
    zoom.current=behavior;d3.select(el).call(behavior).on('dblclick.zoom',null);
    const resize=()=>{const prev=size.current;const w=el.clientWidth,h=el.clientHeight;size.current={w,h};
      if(!prev.w){fit();}else if(w && h){const t=camera.current;transform(d3.zoomIdentity.translate(t.x+(w-prev.w)/2,t.y+(h-prev.h)/2).scale(t.k));} };
    resize();const observer=new ResizeObserver(resize);observer.observe(el);
    return ()=>{observer.disconnect();d3.select(el).on('.zoom',null);zoom.current=null;};
  },[]);

  useLayoutEffect(()=>{
    const el=svg.current!, cache=points.current;
    const list=nodes.map(n=>{
      const faction=n.factions.at(-1)??'', [x,y]=anchor(faction);
      let p=cache.get(n.id);
      if(!p){const angle=seed(n.id)*.01;p={id:n.id,faction,size:radius(n),x:x+Math.cos(angle)*65,y:y+Math.sin(angle)*65};cache.set(n.id,p);}
      p.faction=faction;p.size=radius(n);return p;
    });
    live.current=list;
    const pairs=new Map<string,number>();
    const edges: Edge[]=links.map(e=>{const key=[e.source,e.target].sort().join('|'), i=pairs.get(key)??0;pairs.set(key,i+1);return {source:cache.get(e.source)!,target:cache.get(e.target)!,curve:i%2===1?18*Math.ceil(i/2):-18*Math.ceil(i/2)};});
    const nodeEls=Array.from(el.querySelectorAll<SVGGElement>('[data-node-id]'));
    const edgeEls=Array.from(el.querySelectorAll<SVGPathElement>('.graph-link'));
    const draw=()=>{list.forEach((p,i)=>nodeEls[i]?.setAttribute('transform','translate('+p.x+','+p.y+')'));
      edges.forEach((edge,i)=>{const a=edge.source,b=edge.target;let path='M'+a.x+','+a.y;
        if(edge.curve){const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy)||1;path+=' Q'+((a.x+b.x)/2-edge.curve*dy/dist)+','+((a.y+b.y)/2+edge.curve*dx/dist)+' '+b.x+','+b.y;}
        else path+=' L'+b.x+','+b.y;edgeEls[i]?.setAttribute('d',path);});};
    if(!simulation.current) simulation.current=d3.forceSimulation<Point,Edge>().stop();
    const sim=simulation.current;sim.stop().force('link',null).nodes(list).alphaDecay(.12).velocityDecay(.53)
      .force('link',d3.forceLink<Point,Edge>(edges).distance(96).strength(.065))
      .force('charge',d3.forceManyBody<Point>().strength(-150).distanceMax(220))
      .force('x',d3.forceX<Point>(p=>anchor(p.faction)[0]).strength(.10))
      .force('y',d3.forceY<Point>(p=>anchor(p.faction)[1]).strength(.10))
      .force('collision',d3.forceCollide<Point>(p=>p.size+8).iterations(2));
    sim.alpha(didFit.current ? .18 : 1).tick(didFit.current?5:38);draw();
    if(!didFit.current&&list.length){fit();didFit.current=true;}
    refreshPortraits();
    const drag=d3.drag<SVGGElement,unknown>().container(()=>layer.current!).on('start',function(){const p=cache.get(this.dataset.nodeId!)!;p.fx=p.x;p.fy=p.y;sim.alphaTarget(.12).restart();})
      .on('drag',function(event){const p=cache.get(this.dataset.nodeId!)!;p.fx=event.x;p.fy=event.y;})
      .on('end',function(){const p=cache.get(this.dataset.nodeId!)!;p.fx=null;p.fy=null;sim.alphaTarget(0);});
    d3.selectAll(nodeEls).call(drag);
    sim.on('tick',draw).on('end',refreshPortraits).restart();
    return ()=>{sim.stop();d3.selectAll(nodeEls).on('.drag',null);};
  },[nodes,links]);
  useEffect(()=>{refreshPortraits();},[selected]);
  return <svg ref={svg} className="network" aria-label="可缩放的人物关系海图">
    <defs><clipPath id="portrait-mask" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs>
    <g ref={layer}><g fill="none" aria-hidden="true">{links.map(e=><path className="graph-link" key={[e.source,e.target,e.type].join(':')} stroke={relationshipStyles[e.type].color} strokeWidth={focused&&(e.source===focused||e.target===focused)?2.4:1.15} opacity={focused?(e.source===focused||e.target===focused ? .86 : .07):.28}/>)}</g>
    <g>{nodes.map((n,index)=>{const r=radius(n), active=n.id===focused, near=neighbours.has(n.id),color=FACTION_COLORS[n.factions.at(-1)??'']??'#9baeb3';
      const label=active||near||nodes.length<=32||(portraits.has(n.id)&&(n.importance>=9||detailLevel.current));
      return <g key={n.id} data-node-id={n.id} className="graph-node" role="button" tabIndex={n.id===(selected??nodes[0]?.id)?0:-1} aria-label={'查看'+n.name} opacity={focused && !near ? .42 : 1}
        onMouseEnter={()=>setHover(n.id)} onMouseLeave={()=>setHover(null)} onClick={e=>{if(!e.defaultPrevented){e.stopPropagation();onSelect(n.id);}}}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(n.id);}else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=(index+(e.key==='ArrowRight'?1:-1)+nodes.length)%nodes.length;svg.current?.querySelector<SVGGElement>('[data-node-id="'+nodes[next].id+'"]')?.focus();}}}>
        <title>{n.name}</title><circle r={r+4} fill="transparent"/><circle r={r} fill="#233d49" stroke={active?'#f3c77d':color} strokeWidth={active?3:1.7}/>
        {!historical&&portraits.has(n.id)?<image href={n.avatar} x={2-r} y={2-r} width={r*2-4} height={r*2-4} clipPath="url(#portrait-mask)" preserveAspectRatio="xMidYMin slice"/>:<circle r={Math.max(3,r*.47)} fill={color} opacity=".82"/>}
        {label&&<text className="node-label" y={r+13} textAnchor="middle">{n.name.split('·').at(-1)}</text>}
      </g>;})}</g></g></svg>;
});
export default NetworkGraph;
