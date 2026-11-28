import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';
import type { Character, ProjectData } from './schema';

export const MODEL = 'MiniMax-M3.1-Flash';
export type GenerationKind = 'bio' | 'relation' | 'compare';
const instructions: Record<GenerationKind, string> = {
  bio: '为该角色写一段简体中文人物简介，以其具体选择或行动为主线，约 110–180 字。',
  relation:
    '写一段关于这两人的关系叙事，交代具体行为及所据话数，约 80–150 字。',
  compare:
    '用一段简体中文比较这两人的经历、力量或选择，仅比较材料明确给出的事实，约 80–150 字。',
};
export function biographyHash(c: Character) {
  const { bio, bioCredit, ...facts } = c;
  return createHash('sha256')
    .update(JSON.stringify(facts))
    .digest('hex')
    .slice(0, 16);
}
export function makeRequest(
  data: ProjectData,
  kind: GenerationKind,
  ids: string[],
) {
  const targets = ids.map((id) => {
    const c = data.characters.find((n) => n.id === id);
    if (!c) throw Error('未收录的人物 ' + id);
    const { bio, bioCredit, avatar, reference, ...facts } = c;
    return facts;
  });
  const relations = data.relations.filter((e) =>
    kind === 'bio'
      ? e.source === ids[0] || e.target === ids[0]
      : ids.includes(e.source) && ids.includes(e.target),
  );
  if (kind === 'relation' && !relations.length)
    throw Error('所选两人尚无已收录的直接关系。');
  const reference = {
    arcs: data.arcs.map((a) => [a.id, a.name, a.chapters]),
    factions: data.factions.map((f) => [f.id, f.name]),
    people: data.characters.map((c) => [c.id, c.name, c.nameEn]),
  };
  const input = {
    kind,
    targets,
    relations,
    events: data.edition?.events.filter((e) =>
      e.characters.some((id) => ids.includes(id)),
    ),
  };
  const prefix =
    '你是中文漫画人物图鉴的编辑。只采用所给事实，区分血缘、结义、收养、曾经同船和直接同盟。未记录不等于没有。漫画话数只可取自输入。正文仅允许提到本次 targets 和 relations 明确出现的人物、职位、行为、话数；下方全库索引只用于解析 ID，不是可添加的事实。不得自行给“两位四皇”等概称补姓名，不得推断副船长等职务。直接返回中文正文。以下是本版共用的人名、势力和篇章索引。\n' +
    JSON.stringify(reference);
  const request = {
    model: MODEL,
    max_tokens: 1800,
    output_config: { effort: 'low' as const },
    system: [
      {
        type: 'text' as const,
        text: prefix,
        cache_control: { type: 'ephemeral' as const },
      },
    ],
    messages: [
      {
        role: 'user' as const,
        content: instructions[kind] + '\n' + JSON.stringify(input),
      },
    ],
  };
  const hash = createHash('sha256')
    .update(JSON.stringify(request))
    .digest('hex')
    .slice(0, 16);
  return { request, hash };
}
export function createClient(apiKey: string) {
  if (!apiKey.trim()) throw Error('在线生成需要本地 MINIMAX_API_KEY。');
  return new Anthropic({
    apiKey,
    baseURL: 'https://api.minimax.cn/anthropic',
    maxRetries: 0,
    timeout: 90000,
  });
}
export async function generate(
  client: Anthropic,
  request: ReturnType<typeof makeRequest>['request'],
) {
  const response = await client.messages.create(request);
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join('\n');
  if (!text || response.stop_reason === 'max_tokens')
    throw Error('本次没有得到完整正文，内容未写入。');
  if (response.model.toLowerCase() !== MODEL.toLowerCase())
    throw Error('服务端返回了不同的模型 ' + response.model);
  return {
    text,
    model: response.model,
    usage: {
      input: response.usage.input_tokens,
      output: response.usage.output_tokens,
      cacheWrite: response.usage.cache_creation_input_tokens ?? 0,
      cacheRead: response.usage.cache_read_input_tokens ?? 0,
    },
  };
}
export function narrativeKey(kind: 'relation' | 'compare', ids: string[]) {
  return [kind, ...[...ids].sort()].join(':');
}
