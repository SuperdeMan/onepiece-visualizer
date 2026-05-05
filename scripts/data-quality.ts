import type { Character, ProjectData } from './data-pipeline';

export type QualityIssueCode = 'missing-avatar' | 'placeholder-name-en' | 'mojibake-text';

export interface QualityIssue {
  id: string;
  code: QualityIssueCode;
  field: keyof Character | 'avatarFile';
  message: string;
}

export interface QualityReport {
  totalCharacters: number;
  charactersWithLocalAvatars: number;
  issues: QualityIssue[];
}

export interface AuditProjectDataOptions {
  trustedNameById?: ReadonlyMap<string, string>;
}

const MOJIBAKE_PATTERN = /[ÃÂ]|[éèêë][\u0080-\u00ff]?|[æçå][\u0080-\u00ff]?|�/;

export function auditProjectData(
  data: ProjectData,
  avatarFiles: Set<string>,
  options: AuditProjectDataOptions = {},
): QualityReport {
  const issues: QualityIssue[] = [];
  let charactersWithLocalAvatars = 0;

  for (const character of data.characters) {
    const avatarFile = character.avatar.split('/').pop() ?? '';
    if (avatarFiles.has(avatarFile)) {
      charactersWithLocalAvatars += 1;
    } else {
      issues.push({
        id: character.id,
        code: 'missing-avatar',
        field: 'avatarFile',
        message: `Missing local avatar ${avatarFile}`,
      });
    }

    if (
      character.nameEn === titleizeId(character.id)
      && options.trustedNameById?.get(character.id) !== character.nameEn
    ) {
      issues.push({
        id: character.id,
        code: 'placeholder-name-en',
        field: 'nameEn',
        message: 'English name still looks like generated placeholder',
      });
    }

    const mojibakeField = findMojibakeField(character);
    if (mojibakeField) {
      issues.push({
        id: character.id,
        code: 'mojibake-text',
        field: mojibakeField,
        message: `Potential mojibake in ${mojibakeField}`,
      });
    }
  }

  return {
    totalCharacters: data.characters.length,
    charactersWithLocalAvatars,
    issues,
  };
}

function titleizeId(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function findMojibakeField(character: Character): keyof Character | null {
  const fields: (keyof Character)[] = ['name', 'nameEn', 'description', 'origin'];
  for (const field of fields) {
    const value = character[field];
    if (typeof value === 'string' && MOJIBAKE_PATTERN.test(value)) return field;
  }
  for (const alias of character.aliases) {
    if (MOJIBAKE_PATTERN.test(alias)) return 'aliases';
  }
  return null;
}
