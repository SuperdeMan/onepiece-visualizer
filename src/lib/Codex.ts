import Anthropic from '@anthropic-ai/sdk';
import type { CharacterNode } from '../data';
import type { CharacterRelationSummary } from './characterRelations';

export const CODEX_MODEL = 'Codex-sonnet-4-6';
export const PROMPT_CACHING_BETA = 'prompt-caching-2024-07-31';

const BIO_SYSTEM_PROMPT = [
  'You write concise, accurate One Piece character biographies for a relationship graph.',
  'Use only the structured character and relation data provided by the user.',
  'Write in Simplified Chinese.',
  'Return one polished biography paragraph, 180-260 Chinese characters.',
  'Do not invent unprovided canon facts.',
].join('\n');

export interface CodexTextBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

export interface CodexMessageRequest {
  model: string;
  max_tokens: number;
  betas: string[];
  system: CodexTextBlock[];
  messages: Array<{
    role: 'user';
    content: CodexTextBlock[];
  }>;
}

export interface TextResponseLike {
  content: Array<{ type: string; text?: string }>;
}

function characterPayload(character: CharacterNode, relations: CharacterRelationSummary[]) {
  return {
    id: character.id,
    name: character.name,
    nameEn: character.nameEn,
    aliases: character.aliases,
    factions: character.factions,
    bounty: character.bounty,
    fruit: character.fruit,
    haki: character.haki,
    origin: character.origin,
    firstArc: character.firstArc,
    lastArc: character.lastArc,
    status: character.status,
    importance: character.importance,
    description: character.description,
    relations: relations.map((relation) => ({
      counterpartId: relation.counterpart.id,
      counterpartName: relation.counterpart.name,
      counterpartNameEn: relation.counterpart.nameEn,
      type: relation.type,
      label: relation.label,
      sinceArc: relation.sinceArc,
    })),
  };
}

export function buildCharacterBioRequest(
  character: CharacterNode,
  relations: CharacterRelationSummary[],
): CodexMessageRequest {
  return {
    model: CODEX_MODEL,
    max_tokens: 900,
    betas: [PROMPT_CACHING_BETA],
    system: [{
      type: 'text',
      text: BIO_SYSTEM_PROMPT,
      cache_control: { type: 'ephemeral' },
    }],
    messages: [{
      role: 'user',
      content: [{
        type: 'text',
        text: JSON.stringify(characterPayload(character, relations), null, 2),
      }],
    }],
  };
}

export function createCodexClient(apiKey = process.env.ANTHROPIC_API_KEY) {
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is required to generate bios.');
  }

  return new Anthropic({ apiKey });
}

export function extractTextContent(response: TextResponseLike) {
  return response.content
    .filter((block): block is { type: 'text'; text: string } => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text.trim())
    .filter(Boolean)
    .join('\n');
}

export async function generateCharacterBio(
  client: Anthropic,
  character: CharacterNode,
  relations: CharacterRelationSummary[],
) {
  const request = buildCharacterBioRequest(character, relations);
  const response = await client.beta.messages.create(request);

  return extractTextContent(response);
}
