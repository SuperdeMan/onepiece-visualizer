import assert from 'node:assert/strict';
import test from 'node:test';
import { loadProjectData } from './data-pipeline';
import { verifyPortraitAssets } from './portrait-quality';
import { characterAtArc, characterSourceUrl } from '../src/lib/atlas';
import { portraitTile } from '../src/lib/portraits';
import { parseWikiCharacter } from './wiki-parser';

test('every chapter projection has a real thumbnail and the file-backed portrait for its period', async () => {
  const data = await loadProjectData(),
    coverage = await verifyPortraitAssets(data);
  const profiles = new Map(data.characters.map((c) => [c.id, c]));
  assert.equal(coverage.characters, data.characters.length);
  assert.ok(coverage.periodImages > 0);
  const at = (id: string, arc: string) =>
    characterAtArc(profiles.get(id)!, data.arcs.find((a) => a.id === arc)!);
  for (const arc of data.arcs)
    for (const c of data.characters) {
      if (data.arcs.find((a) => a.id === c.firstArc)!.order <= arc.order)
        assert.ok(
          portraitTile(characterAtArc(c, arc).avatar),
          arc.id + ' / ' + c.id,
        );
    }
  const luffy = profiles.get('luffy')!,
    east = data.arcs[0],
    latest = data.arcs.at(-1)!;
  assert.equal(
    characterAtArc(luffy, latest, data.edition!.throughChapter).bio,
    luffy.bio,
  );
  assert.equal(
    characterAtArc(luffy, east, data.edition!.throughChapter).bio,
    null,
  );
  assert.equal(
    characterAtArc(luffy, east, data.edition!.throughChapter).bounty,
    30_000_000,
  );
  assert.equal(
    at('luffy', 'romance-dawn').avatar,
    '/avatars/period/luffy-pre.webp',
  );
  assert.equal(at('luffy', 'elbaf').avatar, '/avatars/luffy.webp');
  assert.equal(
    at('garp', 'romance-dawn').avatar,
    '/avatars/period/garp-mask.webp',
  );
  assert.equal(
    at('shamrock', 'wano').avatar,
    '/avatars/period/shamrock-cloak.webp',
  );
  assert.equal(at('shamrock', 'elbaf').name, '费加兰德·夏姆洛克');
  assert.equal(at('denjiro', 'elbaf').name, '传次郎');
  assert.equal(profiles.get('dorry')!.firstArc, 'alabasta');
  assert.equal(profiles.get('saul')!.firstArc, 'enies-lobby');
  assert.equal(profiles.get('loki')!.firstArc, 'elbaf');
  assert.equal(profiles.get('gaban')!.reference?.debut, 19);
  assert.ok(
    data.relations.some(
      (e) =>
        e.source === 'hajrudin' && e.target === 'gerd' && e.chapter === 901,
    ),
  );
});
test('supplementary English Wiki records link to their own revision and preserve the Chinese editorial name', () => {
  const ref = {
    title: 'Shepherd Sommers',
    revision: 123,
    language: 'en' as const,
  };
  assert.equal(
    characterSourceUrl(ref),
    'https://onepiece.fandom.com/wiki/Special:PermanentLink/123',
  );
  assert.equal(
    characterSourceUrl({ ...ref, language: 'zh' }),
    'https://onepiece.fandom.com/zh/wiki/Special:PermanentLink/123',
  );
  const parsed = parseWikiCharacter(
    '<h1>Shepherd Sommers</h1><h3>First Appearance</h3>Chapter 1140',
    { id: 'sommers', wikiSlug: ref.title, language: 'en' },
  );
  assert.equal(parsed.character.name, undefined);
  assert.equal(parsed.character.firstArc, 'elbaf');
});
