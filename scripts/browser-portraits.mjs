import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const readJson = async (name) =>
  JSON.parse(await readFile(new URL('../' + name, import.meta.url), 'utf8'));
const [arcs, versions, sheet, files] = await Promise.all([
  readJson('data/arcs.json'),
  readJson('data/portrait-variants.json'),
  readJson('data/portrait-atlas.json'),
  readdir(new URL('../data/characters/', import.meta.url)),
]);
const characters = await Promise.all(
  files
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson('data/characters/' + f)),
);
const order = new Map(arcs.map((a) => [a.id, a.order]));
function expectedAt(c, arc) {
  return (
    versions
      .filter((v) => v.id === c.id && order.get(v.throughArc) >= arc.order)
      .sort((a, b) => order.get(a.throughArc) - order.get(b.throughArc))[0]
      ?.path ?? c.avatar
  );
}

async function checkPaint(page, id, expected) {
  // Inspect the rendered overview itself, even if this node has a high-resolution overlay.
  const style = await page.addStyleTag({
    content: '.portrait-detail{visibility:hidden!important}',
  });
  try {
    const bytes = await page
      .locator('[data-node-id="' + id + '"] .portrait-tile')
      .screenshot();
    const difference = await page.evaluate(
      async ({ captured, expected }) => {
        async function decoded(src) {
          const im = new Image();
          im.src = src;
          await im.decode();
          return im;
        }
        const [actual, source] = await Promise.all([
          decoded(captured),
          decoded(expected),
        ]);
        const w = actual.width,
          h = actual.height;
        function pixels(image) {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0, w, h);
          return ctx.getImageData(0, 0, w, h).data;
        }
        const result = pixels(actual),
          reference = pixels(source);
        let diff = 0,
          count = 0;
        for (let y = Math.ceil(h * 0.28); y < h * 0.72; y++)
          for (let x = Math.ceil(w * 0.28); x < w * 0.72; x++) {
            const i = (y * w + x) * 4;
            if (reference[i + 3] < 240) continue;
            for (let k = 0; k < 3; k++) {
              diff += Math.abs(result[i + k] - reference[i + k]);
              count++;
            }
          }
        return count ? diff / count : Infinity;
      },
      {
        captured: 'data:image/png;base64,' + bytes.toString('base64'),
        expected,
      },
    );
    assert.ok(
      difference < 32,
      id + ' thumbnail pixel mismatch: ' + difference.toFixed(1),
    );
    return Number(difference.toFixed(1));
  } finally {
    await style.evaluate((el) => el.remove());
  }
}

export async function verifyPortraitViews(browser, origin, output) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: 'zh-CN',
  });
  const result = { arcs: [], samplePixelDifferences: {} };
  const errors = [];
  try {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    for (const arc of arcs) {
      await page.goto(origin + '/?arc=' + arc.id, { waitUntil: 'networkidle' });
      const expected = characters.filter(
        (c) => order.get(c.firstArc) <= arc.order,
      );
      const rows = await page.locator('[data-node-id]').evaluateAll((nodes) =>
        nodes.map((n) => {
          const fill = n.querySelector('.portrait-tile')?.getAttribute('fill');
          const pattern = fill?.startsWith('url(#')
            ? document.getElementById(fill.slice(5, -1))
            : null;
          const box = pattern?.getAttribute('viewBox')?.split(' ').map(Number);
          return {
            id: n.dataset.nodeId,
            x: box?.[0],
            y: box?.[1],
            file: n.querySelector('.portrait-detail')?.getAttribute('href'),
          };
        }),
      );
      assert.equal(rows.length, expected.length, arc.id);
      const byId = new Map(rows.map((n) => [n.id, n]));
      for (const c of expected) {
        const row = byId.get(c.id),
          file = expectedAt(c, arc);
        assert.ok(
          row && row.x != null && row.y != null,
          arc.id + ' missing picture ' + c.id,
        );
        const slot =
          (row.y / sheet.tileSize) * sheet.columns + row.x / sheet.tileSize;
        assert.equal(sheet.paths[slot], file, arc.id + ' thumbnail ' + c.id);
        if (row.file)
          assert.equal(row.file, file, arc.id + ' full-size ' + c.id);
      }
      await page.getByRole('button', { name: '人物目录', exact: true }).click();
      const directory = await page
        .locator('.directory button[data-character-id]')
        .evaluateAll((items) =>
          items.map((el) => [
            el.dataset.characterId,
            el.querySelector('img')?.getAttribute('src'),
          ]),
        );
      assert.equal(directory.length, expected.length, arc.id);
      const entries = new Map(directory);
      for (const c of expected)
        assert.equal(entries.get(c.id), expectedAt(c, arc));
      const lookup = arc.id === 'elbaf' ? 'loki' : 'luffy',
        chosen = expected.find((c) => c.id === lookup);
      await page
        .locator('.directory [data-character-id="' + lookup + '"]')
        .click();
      const profile = page.locator('.character-intro img');
      await profile.waitFor();
      if (arc.id === 'elbaf') {
        assert.equal(await page.locator('aside .source-link').count(), 1);
        assert.match(
          await page.locator('aside .facts').innerText(),
          /26 亿贝里/,
        );
      }

      assert.equal(await profile.getAttribute('src'), expectedAt(chosen, arc));
      assert.equal(
        await profile.evaluate(async (im) => {
          await im.decode();
          return im.naturalWidth;
        }),
        256,
      );
      result.arcs.push({
        arc: arc.id,
        people: expected.length,
        graph: rows.length,
        directory: directory.length,
      });
    }
    result.decoded = await page.evaluate(async (paths) => {
      for (let i = 0; i < paths.length; i += 12)
        await Promise.all(
          paths.slice(i, i + 12).map(async (path) => {
            const im = new Image();
            im.src = path;
            await im.decode();
            if (im.naturalWidth !== 256 || im.naturalHeight !== 256)
              throw Error(path + ' dimensions');
          }),
        );
      return paths.length;
    }, sheet.paths);
    await page.goto(origin + '/?arc=elbaf&person=luffy', {
      waitUntil: 'networkidle',
    });
    const navigate = async (name) => {
      await page
        .getByRole('navigation', { name: '剧情篇章' })
        .getByRole('button', { name })
        .click();
    };
    await navigate(/东海/);
    await page.waitForFunction(
      () =>
        document.querySelector('.character-intro img')?.getAttribute('src') ===
        '/avatars/period/luffy-pre.webp',
    );
    result.samplePixelDifferences.east = await checkPaint(
      page,
      'luffy',
      '/avatars/period/luffy-pre.webp',
    );
    await navigate(/艾尔巴夫/);
    await page.waitForFunction(
      () =>
        document.querySelector('.character-intro img')?.getAttribute('src') ===
        '/avatars/luffy.webp',
    );
    await page.getByRole('button', { name: '关闭人物档案' }).click();
    await page.getByRole('button', { name: '定位洛基' }).click();
    await page.waitForFunction(
      () => document.querySelector('.network')?.dataset.selected === 'loki',
    );
    result.samplePixelDifferences.elbaf = await checkPaint(
      page,
      'loki',
      '/avatars/loki.webp',
    );
    if (output) {
      await page.getByRole('button', { name: '适配全图' }).click();
      await page.mouse.move(0, 0);
      await page.screenshot({ path: path.join(output, 'elbaf-desktop.png') });
    }
    await page.getByRole('button', { name: '关闭人物档案' }).click();
    await page.locator('.arc-events summary').click();
    await page
      .locator('.event-people')
      .getByRole('button', { name: '哈古瓦尔·D·萨乌罗', exact: true })
      .first()
      .click();
    await page.waitForFunction(
      () =>
        document.querySelector('.character-intro img')?.getAttribute('src') ===
        '/avatars/saul.webp',
    );
    assert.equal(new URL(page.url()).searchParams.get('person'), 'saul');
    assert.deepEqual(errors, []);
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
    });
    try {
      const m = await mobile.newPage();
      await m.goto(origin + '/?arc=elbaf', { waitUntil: 'networkidle' });
      assert.equal(
        await m.locator('.portrait-tile').count(),
        characters.length,
      );
      await m.getByRole('button', { name: '定位洛基' }).tap();
      await m.locator('.character-intro img').waitFor();
      assert.equal(
        await m.locator('.character-intro img').getAttribute('src'),
        '/avatars/loki.webp',
      );
      if (output)
        await m.screenshot({ path: path.join(output, 'elbaf-mobile.png') });
    } finally {
      await mobile.close();
    }
    // A single unavailable atlas must still leave real file-backed portraits in the SVG.
    const fallback = await context.newPage();
    await fallback.route('**/avatars/atlas/overview.webp*', (route) =>
      route.abort(),
    );
    await fallback.goto(origin + '/?arc=romance-dawn', {
      waitUntil: 'networkidle',
    });
    await fallback.waitForFunction(
      () =>
        !document.querySelector('.portrait-tile') &&
        document
          .querySelector('[data-node-id="luffy"] .portrait-detail')
          ?.getAttribute('href') === '/avatars/period/luffy-pre.webp',
    );
    result.missingAtlasFallback = await fallback
      .locator('.portrait-detail[href]')
      .count();
    return result;
  } finally {
    await context.close();
  }
}
