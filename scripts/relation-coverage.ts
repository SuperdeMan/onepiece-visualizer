import { loadProjectData, ProjectData } from './data-pipeline';

export interface CharacterRelationDegree {
  id: string;
  name: string;
  importance: number;
  relationCount: number;
}

export interface RelationCoverageReport {
  totalCharacters: number;
  totalRelations: number;
  targetRelations: number;
  remainingRelations: number;
  averageRelationsPerCharacter: number;
  isolatedCharacters: CharacterRelationDegree[];
  lowDegreeCharacters: CharacterRelationDegree[];
}

function roundTwo(value: number) {
  return Math.round(value * 100) / 100;
}

export function auditRelationCoverage(data: ProjectData, targetRelations = 400): RelationCoverageReport {
  const degrees = new Map(data.characters.map((character) => [character.id, 0]));

  for (const relation of data.relations) {
    degrees.set(relation.source, (degrees.get(relation.source) ?? 0) + 1);
    degrees.set(relation.target, (degrees.get(relation.target) ?? 0) + 1);
  }

  const characterDegrees = data.characters
    .map((character) => ({
      id: character.id,
      name: character.name,
      importance: character.importance,
      relationCount: degrees.get(character.id) ?? 0,
    }))
    .sort((left, right) => (
      left.relationCount - right.relationCount ||
      right.importance - left.importance ||
      left.id.localeCompare(right.id)
    ));

  return {
    totalCharacters: data.characters.length,
    totalRelations: data.relations.length,
    targetRelations,
    remainingRelations: Math.max(0, targetRelations - data.relations.length),
    averageRelationsPerCharacter: roundTwo((data.relations.length * 2) / Math.max(1, data.characters.length)),
    isolatedCharacters: characterDegrees.filter((character) => character.relationCount === 0),
    lowDegreeCharacters: characterDegrees.slice(0, 20),
  };
}

if (process.argv[1]?.endsWith('relation-coverage.ts')) {
  const data = await loadProjectData();
  const report = auditRelationCoverage(data);

  console.log(JSON.stringify(report, null, 2));
}
