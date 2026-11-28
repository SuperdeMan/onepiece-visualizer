import { useEffect, useRef, type RefObject } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, GitBranch, X } from 'lucide-react';
import type { Arc, Character, Edition, Faction } from '../lib/schema';
import type { CharacterRelationSummary } from '../lib/characterRelations';
import { arcName, formatBounty, fruitNames, relationshipStyles, storyUrl } from '../lib/atlas';

interface Props { node: Character; relations: CharacterRelationSummary[]; arc?: Arc; arcs: Arc[]; factions: Faction[]; events: Edition['events']; onClose():void; onSelect(id:string):void; onBack():void; canBack:boolean; closeButton:RefObject<HTMLButtonElement|null>; }
export default function Sidebar({node,relations,arc,arcs,factions,events,onClose,onSelect,onBack,canBack,closeButton}:Props) {
 const scroll=useRef<HTMLDivElement>(null);useEffect(()=>{scroll.current?.scrollTo(0,0);},[node.id]);
 const faction=factions.find(f=>f.id===node.factions.at(-1));
 const names=new Map(arcs.map(a=>[a.id,arcName(a)]));
 return <aside className="character-panel" aria-label="人物档案"><div className="panel-bar"><span>人物档案</span><div>{canBack&&<button onClick={onBack} aria-label="返回上一位人物"><ArrowLeft size={15}/>返回</button>}<button ref={closeButton} className="icon" onClick={onClose} aria-label="关闭人物档案"><X size={17}/></button></div></div>
 <div className="panel-scroll" ref={scroll}><header className="character-intro">
 {arc?<span className="historic-initial" aria-hidden="true">{node.name.slice(-1)}</span>:<img src={node.avatar} alt="" width="70" height="70"/>}
 <div><small>{faction?.name ?? (arc?'篇章档案':'势力待核')}</small><h2>{node.name}</h2>{node.nameEn&&<p lang="en">{node.nameEn}</p>}</div></header>
 <p className="profile-lead">{node.description}</p><dl className="facts">
 <div><dt>悬赏金额</dt><dd>{node.bounty===null&&node.bountyState==='undisclosed'?'原作未公布':formatBounty(node.bounty)}</dd></div>
 <div><dt>恶魔果实</dt><dd>{node.fruit?node.fruit.name:node.fruitState==='none'?'已确认无果实':'本视图无记录'}{node.fruit&&<small>{fruitNames[node.fruit.type]}{node.fruit.awakened?' · 已觉醒':''}</small>}</dd></div>
 {!arc&&<><div><dt>出身</dt><dd>{node.origin??'尚待核对'}</dd></div><div><dt>霸气</dt><dd>{node.haki.join('、')||'尚无记录'}</dd></div></>}
 <div><dt>首次登场</dt><dd>{names.get(node.firstArc)}{node.reference?.debut?' · 第 '+node.reference.debut+' 话':''}</dd></div>
 {node.status!=='unknown'&&<div><dt>状态</dt><dd>{node.status==='alive'?'在世':'已故'}</dd></div>}</dl>
 {arc&&<p className="reading-note">资料仅显示截至「{arcName(arc)}」已收录的事实。</p>}
 {node.bio&&node.bioCredit&&<details className="bio"><summary>人物长简介</summary><p>{node.bio}</p><small>{node.bioCredit.kind==='editorial'?'图鉴编辑整理':node.bioCredit.model+' · 编辑核准'}</small></details>}
 {node.reference&&<a className="source-link" href={'https://onepiece.fandom.com/zh/wiki/Special:PermanentLink/'+node.reference.revision} target="_blank" rel="noreferrer">人物资料出处 <ArrowUpRight size={13}/></a>}
 {events.length>0&&<section className="story-events"><h3>剧情记录</h3>{events.map(e=><p key={e.chapter}><b>第 {e.chapter} 话 · {e.title}</b>{e.text}</p>)}</section>}
 <section><h3 className="rel-heading"><GitBranch size={16}/>人物关系 <span>{relations.length}</span></h3>{relations.length===0&&<p className="reading-note">当前条件下没有收录关系。</p>}
 <ul className="relation-list">{relations.map(r=><li key={[r.relation.source,r.relation.target,r.type].join(':')}><button onClick={()=>onSelect(r.counterpart.id)}><span className="relation-dot" style={{background:relationshipStyles[r.type].color}}/><strong>{r.counterpart.name}</strong><small>{relationshipStyles[r.type].name}</small><ChevronRight size={14}/></button><p>{r.label}{r.relation.evidence&&r.relation.evidence!==r.label?'。'+r.relation.evidence:''}</p><a href={storyUrl(r.sinceArc)} target="_blank" rel="noreferrer">{names.get(r.sinceArc)}{r.relation.chapter?' · 漫画第 '+r.relation.chapter+' 话':''} ↗</a></li>)}</ul></section>
 </div></aside>;
}
