import sheet from '../../data/portrait-atlas.json';
import type { Arc, Character } from './schema';

export const overview = {
  url: '/avatars/atlas/overview.webp?v=' + sheet.imageHash.slice(0, 16),
  size: sheet.tileSize,
  width: sheet.tileSize * sheet.columns,
  height: sheet.tileSize * sheet.rows,
  cells: sheet.paths.map((_, index) => ({
    index,
    x: (index % sheet.columns) * sheet.tileSize,
    y: Math.floor(index / sheet.columns) * sheet.tileSize,
  })),
};
const tiles = new Map(
  sheet.paths.map((file, index) => [file, overview.cells[index]]),
);
const variants: Record<string, { through: number; tile: number }[]> =
  sheet.variants;

export function portraitAtArc(character: Character, arc: Arc): string {
  const period = variants[character.id]?.find(
    (entry) => arc.order <= entry.through,
  );
  return period ? sheet.paths[period.tile] : character.avatar;
}
export function portraitTile(file: string) {
  return tiles.get(file);
}
