export const RELATION_TYPES = [
  'crew',
  'family',
  'ally',
  'enemy',
  'rival',
  'mentor',
  'lover',
  'compatriot',
] as const;

export const FRUIT_TYPES = [
  'logia',
  'paramecia',
  'zoan',
  'zoan-ancient',
  'zoan-mythical',
  'smile',
] as const;

export const HAKI_TYPES = ['见闻色', '武装色', '霸王色'] as const;
export const STATUS_TYPES = ['alive', 'dead', 'unknown'] as const;

export type RelationType = (typeof RELATION_TYPES)[number];
export type FruitType = (typeof FRUIT_TYPES)[number];
export type HakiType = (typeof HAKI_TYPES)[number];
export type CharacterStatus = (typeof STATUS_TYPES)[number];

export interface HistoryEntry {
  chapter: number;
  name?: string;
  aliases?: string[];
  description?: string;
  factions?: string[];
  bounty?: number | null;
  fruit?: Character['fruit'];
  status?: CharacterStatus;
}

export interface Edition {
  throughChapter: number;
  reviewedOn: string;
  chapterRevisions?: Record<string, number>;
  events: {
    chapter: number;
    characters: string[];
    title: string;
    text: string;
    source?: string;
  }[];
}

export interface Character {
  id: string;
  name: string;
  nameEn: string;
  aliases: string[];
  factions: string[];
  bounty: number | null;
  fruit: {
    name: string;
    type: FruitType;
    awakened: boolean;
  } | null;
  haki: HakiType[];
  origin: string | null;
  firstArc: string;
  lastArc: string | null;
  status: CharacterStatus;
  importance: number;
  description: string;
  bio: string | null;
  avatar: string;
  history?: HistoryEntry[];
  reference?: {
    title: string;
    revision: number;
    boxRevision?: number;
    language?: 'en' | 'zh';
    debut?: number;
  };
  bioCredit?: {
    kind: 'editorial' | 'minimax';
    inputHash: string;
    model?: string;
    requestHash?: string;
    reviewedInputHash?: string;
  };
  fruitState?: 'none' | 'undisclosed';
  bountyState?: 'undisclosed';
}

export interface Relation {
  source: string;
  target: string;
  type: RelationType;
  label: string;
  sinceArc: string;
  chapter?: number;
  evidence?: string;
  basis?: 'profiles';
}

export interface Faction {
  id: string;
  name: string;
  color: string;
  parent?: string;
}

export interface Arc {
  id: string;
  name: string;
  order: number;
  chapters: string;
}

export interface Narrative {
  kind: 'relation' | 'compare';
  ids: string[];
  model: string;
  inputHash: string;
  reviewedInputHash?: string;
  text: string;
}

export interface ProjectData {
  narratives?: Record<string, Narrative>;
  characters: Character[];
  relations: Relation[];
  factions: Faction[];
  arcs: Arc[];
  edition?: Edition;
}
