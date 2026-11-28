import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { biographyHash, createClient, generate, makeRequest, MODEL, narrativeKey, type GenerationKind } from '../src/lib/Codex';
import { parseEnvFile } from './env-file';
import { loadProjectData, writeDataIndex } from './data-pipeline';
const root=fileURLToPath(new URL('..',import.meta.url));
const arg=(key:string)=>process.argv.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3);
const kind=(arg('kind')??'bio') as GenerationKind;
if(!['bio','relation','compare'].includes(kind))throw Error('支持 bio、relation、compare');
const data=await loadProjectData();
const ids=(arg('ids')??'').split(',').map(s=>s.trim()).filter(Boolean);
const force=process.argv.includes('--force');
const limit=Number(arg('limit')??1),offset=Number(arg('offset')??0);
if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(offset)||offset<0)throw Error('limit 和 offset 必须是有效的整数');
const candidates=ids.length?ids:data.characters.filter(c=>!c.bio||c.bioCredit?.inputHash!==biographyHash(c)).map(c=>c.id).slice(offset,offset+limit);
const jobs=kind==='bio'?candidates.map(id=>[id]):[ids];
if(kind!=='bio'&&(ids.length!==2||ids[0]===ids[1]))throw Error('请用 --ids=人物一,人物二 指定不同的两位人物。');
if(jobs.length>10&&!process.argv.includes('--confirm-cost'))throw Error('超过 10 次，请先核定成本并使用 --confirm-cost。');
let apiKey=process.env.MINIMAX_API_KEY??'';
const keyFile=arg('env-file')??path.join(root,'.env.local');
const preview=process.argv.includes('--preview');
for(const job of jobs){
  const {request,hash}=makeRequest(data,kind,job);
  const character=data.characters.find(c=>c.id===job[0])!;
  const pairKey=kind==='bio'?'':narrativeKey(kind,job);
  const previous=data.narratives?.[pairKey];
  if(!force && (kind==='bio'?character.bio&&character.bioCredit?.kind==='minimax'&&character.bioCredit.inputHash===biographyHash(character):previous?.inputHash===hash)){console.log(job.join(' / ')+' · 已有缓存');continue;}
  if(!apiKey){try{apiKey=parseEnvFile(await fs.readFile(keyFile,'utf8')).MINIMAX_API_KEY??'';}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}}
  const output=await generate(createClient(apiKey),request);
  console.log(JSON.stringify({kind,ids:job,model:output.model,usage:output.usage,text:output.text}));
  if(preview)continue;
  if(kind==='bio'){
    const file=path.join(root,'data/characters',character.id+'.json');
    const current=JSON.parse(await fs.readFile(file,'utf8'));
    if(biographyHash(current)!==biographyHash(character))throw Error('人物资料在生成期间发生变化，请重新生成。');
    current.bio=output.text;current.bioCredit={kind:'minimax',model:MODEL,inputHash:biographyHash(current)};
    await fs.writeFile(file,JSON.stringify(current,null,2)+'\n');
  }else{
    const file=path.join(root,'data/narratives.json');
    const current=JSON.parse(await fs.readFile(file,'utf8'));
    current[pairKey]={kind,ids:[...job].sort(),model:MODEL,inputHash:hash,text:output.text};
    await fs.writeFile(file,JSON.stringify(current,null,2)+'\n');
  }
}
if(!preview)await writeDataIndex();
