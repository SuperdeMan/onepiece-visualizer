import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterToArcId, parseBounty, parseWikiCharacter } from './wiki-parser';

const cn = {
  luffy: '\u8499\u5947\u00b7D\u00b7\u8def\u98de',
  luffyTaiwan: '\u8499\u5176\u00b7D\u00b7\u9b6f\u592b',
  englishName: '\u82f1\u6587\u540d',
  alias: '\u522b\u540d',
  bounty: '\u60ac\u8d4f\u91d1',
  devilFruit: '\u6076\u9b54\u679c\u5b9e',
  haki: '\u9738\u6c14',
  origin: '\u51fa\u8eab\u5730',
  firstAppearance: '\u521d\u6b21\u767b\u573a',
  mainlandName: '\u5927\u9646\u540d\u79f0',
  strawHat: '\u8349\u5e3d\u5c0f\u5b50',
  fifthEmperor: '\u7b2c\u4e94\u4f4d\u6d77\u4e0a\u7687\u5e1d',
  berry: '\u8d1d\u91cc',
  rubberFruit: '\u6a61\u80f6\u679c\u5b9e',
  zoanMythical: '\u52a8\u7269\u7cfb \u5e7b\u517d\u79cd',
  awakened: '\u5df2\u89c9\u9192',
  observation: '\u89c1\u95fb\u8272',
  armament: '\u6b66\u88c5\u8272',
  conqueror: '\u9738\u738b\u8272',
  windmill: '\u4e1c\u6d77 \u98ce\u8f66\u6751',
  mangaChapterOne: '\u6f2b\u753b\u7b2c1\u8bdd',
  unknown: '\u672a\u77e5',
} as const;

const html = `
  <html>
    <head>
      <meta property="og:image" content="https://static.wikia.nocookie.net/onepiece/images/luffy.webp" />
    </head>
    <body>
      <h1 class="page-header__title">${cn.luffyTaiwan}</h1>
      <aside class="portable-infobox">
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.englishName}</h3>
          <div class="pi-data-value">Monkey D. Luffy</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.mainlandName}</h3>
          <div class="pi-data-value">${cn.luffy}</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.alias}</h3>
          <div class="pi-data-value">${cn.strawHat}<br />${cn.fifthEmperor}</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.bounty}</h3>
          <div class="pi-data-value">3,000,000,000 ${cn.berry}</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.devilFruit}</h3>
          <div class="pi-data-value">${cn.rubberFruit}\uff08${cn.zoanMythical}\uff0c${cn.awakened}\uff09</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.haki}</h3>
          <div class="pi-data-value">${cn.observation}\u3001${cn.armament}\u3001${cn.conqueror}</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.origin}</h3>
          <div class="pi-data-value">${cn.windmill}</div>
        </section>
        <section class="pi-item pi-data">
          <h3 class="pi-data-label">${cn.firstAppearance}</h3>
          <div class="pi-data-value">${cn.mangaChapterOne}</div>
        </section>
      </aside>
    </body>
  </html>
`;

test('parses common bounty formats', () => {
  assert.equal(parseBounty(`3,000,000,000 ${cn.berry}`), 3000000000);
  assert.equal(
    parseBounty(`3,000,000,000 ${cn.berry} [15] 1,500,000,000 ${cn.berry}`),
    3000000000,
  );
  assert.equal(parseBounty(`1,032,000,000[33]`), 1032000000);
  assert.equal(parseBounty(`500 ${cn.berry}[2]`), 500);
  assert.equal(parseBounty(`30\u5104${cn.berry}`), 3000000000);
  assert.equal(parseBounty(`11\u51041100\u842c${cn.berry}`), 1111000000);
  assert.equal(parseBounty(`3\u51046600\u842c${cn.berry}`), 366000000);
  assert.equal(parseBounty(`5\u5104${cn.berry}[2]`), 500000000);
  assert.equal(
    parseBounty(`6600\u842c${cn.berry} 3\u51046600\u842c${cn.berry}`),
    366000000,
  );
  assert.equal(
    parseBounty(
      `7700\u842c${cn.berry} 3\u51043000\u842c${cn.berry} 10\u51043200\u842c${cn.berry}`,
    ),
    1032000000,
  );
  assert.equal(parseBounty(cn.unknown), null);
});

test('preserves modern composite units and refuses ambiguous truncated amounts', () => {
  assert.equal(parseBounty('3亿2千万贝里'), 320_000_000);
  assert.equal(parseBounty('3亿6,600万贝里'), 366_000_000);
  assert.equal(parseBounty('3亿6600'), null);
});

test('maps chapter numbers to arc ids', () => {
  assert.equal(chapterToArcId(1), 'romance-dawn');
  assert.equal(chapterToArcId(700), 'dressrosa');
  assert.equal(chapterToArcId(1127), 'elbaf');
});

test('extracts character fields from portable infobox html', () => {
  const parsed = parseWikiCharacter(html, {
    id: 'monkey-d-luffy',
    wikiSlug: cn.luffy,
  });

  assert.equal(parsed.character.name, cn.luffy);
  assert.equal(parsed.character.nameEn, 'Monkey D. Luffy');
  assert.deepEqual(parsed.character.aliases, [cn.strawHat, cn.fifthEmperor]);
  assert.equal(parsed.character.bounty, 3000000000);
  assert.deepEqual(parsed.character.fruit, {
    name: cn.rubberFruit,
    type: 'zoan-mythical',
    awakened: true,
  });
  assert.deepEqual(parsed.character.haki, [
    cn.observation,
    cn.armament,
    cn.conqueror,
  ]);
  assert.equal(parsed.character.origin, cn.windmill);
  assert.equal(parsed.character.firstArc, 'romance-dawn');
  assert.equal(
    parsed.avatarSourceUrl,
    'https://static.wikia.nocookie.net/onepiece/images/luffy.webp',
  );
});
