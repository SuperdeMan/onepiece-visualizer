import assert from 'node:assert/strict';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { preview } from 'vite';
import { verifyPortraitViews } from './browser-portraits.mjs';
const rosterSize = (
  await readdir(new URL('../data/characters/', import.meta.url))
).filter((f) => f.endsWith('.json')).length;
const require = createRequire(import.meta.url);
function loadBrowser() {
  for (const candidate of [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    path.join(
      os.homedir(),
      '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
    ),
  ].filter(Boolean)) {
    try {
      return require(candidate).chromium;
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  throw Error('请将 PLAYWRIGHT_PATH 指向可用的 Playwright 包目录。');
}
const chromium = loadBrowser();
const output = process.env.ATLAS_CAPTURE_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: process.platform === 'win32' ? 'msedge' : undefined },
);
const server = await preview({
  logLevel: 'silent',
  preview: { host: '127.0.0.1', port: 0, open: false },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const reports = [];
try {
  for (const [name, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
    ['mobile360', 360, 800],
    ['mobile430', 430, 900],
  ]) {
    const mobile = width < 700,
      ctx = await browser.newContext({
        viewport: { width, height },
        hasTouch: mobile,
        isMobile: mobile,
        deviceScaleFactor: 1,
        locale: 'zh-CN',
      });
    try {
      const p = await ctx.newPage(),
        errors = [],
        fetched = new Set();
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('response', (r) => {
        if (r.status() >= 400)
          errors.push(r.status() + ' ' + new URL(r.url()).pathname);
        if (r.url().includes('/avatars/')) fetched.add(r.url());
      });
      await p.goto(origin, { waitUntil: 'networkidle' });
      await p.locator('[data-node-id="luffy"]').waitFor();
      await p.evaluate(() => document.fonts.ready);
      const geometry = await p.evaluate(() => {
        const bounds = (s) => document.querySelector(s).getBoundingClientRect();
        const m = bounds('main'),
          s = bounds('.map-surface');
        let usable = s.width * s.height;
        for (const sel of [
          '.camera-controls',
          '.map-shortcuts',
          '.chart-north',
        ]) {
          const r = bounds(sel);
          usable -= r.width * r.height;
        }
        return {
          clearPct: Math.round((usable / (m.width * m.height)) * 100),
          horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      const initialAvatarRequests = fetched.size;
      assert.equal(await p.locator('[data-node-id]').count(), rosterSize);
      assert.equal(geometry.horizontalOverflow, 0);
      if (mobile) assert.ok(geometry.clearPct >= 60, JSON.stringify(geometry));
      assert.ok(
        initialAvatarRequests > 0 && initialAvatarRequests < rosterSize,
      );
      if (output)
        await p.screenshot({ path: path.join(output, name + '-home.png') });
      if (!['mobile', 'desktop'].includes(name)) {
        reports.push({ name, ...geometry, initialAvatarRequests });
        continue;
      }
      const center = await p
        .locator('[data-node-id="luffy"]')
        .evaluate((el) => {
          const r = el.querySelector('circle').getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        });
      if (mobile) await p.touchscreen.tap(center.x, center.y);
      else await p.mouse.click(center.x, center.y);
      await p
        .getByRole('heading', { name: '蒙奇·D·路飞', exact: true })
        .waitFor();
      await p.keyboard.press('Escape');
      await p.locator('aside').waitFor({ state: 'detached' });
      const search = p.getByRole('combobox', { name: '搜索人物' });
      await search.fill('Monkey D. Luffy');
      await search.press('Enter');
      await p.waitForFunction(
        () =>
          document.querySelector('.network')?.getAttribute('data-selected') ===
          'luffy',
      );
      const shown = await p.locator('[data-node-id]:visible').count();
      assert.ok(shown > 1 && shown < rosterSize);
      await p.getByRole('button', { name: /查看关系 ·/ }).click();
      await p
        .locator('.relation-list button')
        .filter({ hasText: '索隆' })
        .first()
        .click();
      await p
        .locator('aside')
        .getByRole('heading', { name: '罗罗诺亚·索隆', exact: true })
        .waitFor();
      assert.equal(new URL(p.url()).searchParams.get('person'), 'zoro');
      await p.getByRole('button', { name: '返回上一位人物' }).click();
      await p
        .locator('aside')
        .getByRole('heading', { name: '蒙奇·D·路飞', exact: true })
        .waitFor();
      await p.getByRole('button', { name: /查看关系 ·/ }).click();
      await p
        .locator('.relation-list button')
        .filter({ hasText: '索隆' })
        .first()
        .click();
      await p.reload();
      await p.locator('aside h2').waitFor();
      assert.match(await p.locator('aside h2').innerText(), /索隆/);
      await p.keyboard.press('Escape');
      await p.locator('aside').waitFor({ state: 'detached' });
      if (mobile) await p.getByRole('button', { name: '选择篇章' }).click();
      await p
        .getByRole('navigation', { name: '剧情篇章' })
        .getByRole('button', { name: /东海/ })
        .click();
      await search.fill('尼卡');
      await p.getByText('当前篇章与条件下没有匹配人物').waitFor();
      await search.fill('路飞');
      await search.press('Enter');
      const early = await p.locator('aside').innerText();
      assert.match(early, /橡胶果实/);
      assert.match(early, /3000 万贝里|3,000 万贝里/);
      assert.doesNotMatch(early, /30 亿贝里|尼卡形态|新四皇/);
      await p.getByRole('button', { name: '关闭人物档案' }).click();
      await p.getByRole('button', { name: '筛选', exact: true }).click();
      await p.getByLabel('恶魔果实', { exact: true }).selectOption('awakened');
      await p.getByRole('button', { name: '查看结果' }).click();
      await p
        .getByRole('heading', { name: '此条件下尚未收录关系或人物' })
        .waitFor();
      await p.getByRole('button', { name: '清除筛选' }).click();
      await p.goto(origin, { waitUntil: 'networkidle' });
      await p.getByRole('button', { name: '人物目录', exact: true }).click();
      assert.equal(await p.locator('.directory button').count(), rosterSize);
      await p.getByRole('button', { name: '关系海图', exact: true }).click();
      await p.getByRole('button', { name: '定位路飞' }).click();
      await p.locator('.compare summary').click();
      await p.getByLabel('对照人物').selectOption('zoro');
      assert.match(
        await p.locator('.compare').innerText(),
        /MiniMax-M3\.1-Flash/,
      );
      await p.keyboard.press('Escape');
      const client = await ctx.newCDPSession(p);
      if (mobile)
        await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      // Element Timing is the browser's paint timestamp for the actual profile text.
      // Keep a two-frame diagnostic separately from paint and from map convergence.
      await p.evaluate(() => {
        window.profileFrames = [];
        window.profilePaint = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.identifier === 'profile-readable' && entry.renderTime)
              window.profilePaint.push(entry.renderTime);
          }
        }).observe({ type: 'element', buffered: true });
      });
      const timing = [],
        twoFrame = [];
      for (let i = 0; i < 20; i++) {
        await p.waitForFunction(
          () =>
            !document.querySelector('aside') &&
            !document.querySelector('.network')?.dataset.selected,
        );
        await p.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        await p.evaluate(() => {
          document.addEventListener(
            'click',
            () => {
              window.profileStart = performance.now();
              const next = () => {
                if (document.querySelector('.profile-lead'))
                  requestAnimationFrame(() =>
                    window.profileFrames.push(performance.now()),
                  );
                else requestAnimationFrame(next);
              };
              requestAnimationFrame(next);
            },
            { capture: true, once: true },
          );
        });
        await p.getByRole('button', { name: '定位路飞' }).click();
        await p.waitForFunction(
          () =>
            window.profilePaint.at(-1) >= window.profileStart &&
            window.profileFrames.at(-1) >= window.profileStart,
          {},
          { timeout: 6000 },
        );
        const [paint, frames] = await p.evaluate(() => [
          window.profilePaint.at(-1) - window.profileStart,
          window.profileFrames.at(-1) - window.profileStart,
        ]);
        timing.push(paint);
        twoFrame.push(frames);
        await p.waitForFunction(
          () =>
            document.querySelector('.network')?.dataset.selected === 'luffy',
        );
        await p.getByRole('button', { name: '关闭人物档案' }).click();
      }
      await client.detach();
      if (output && name === 'desktop') {
        await p.getByRole('button', { name: '草帽一伙', exact: true }).click();
        await p.getByRole('button', { name: '定位路飞' }).click();
        await p.waitForFunction(
          () =>
            document
              .querySelector('.network')
              ?.getAttribute('data-selected') === 'luffy',
        );
        await p.getByRole('button', { name: '适配全图' }).click();
        await p.mouse.move(0, 0);
        await p.waitForTimeout(350);
        await p.screenshot({ path: path.join(output, 'desktop-feature.png') });
      }
      timing.sort((a, b) => a - b);
      const p95 = Math.round(timing[Math.ceil(timing.length * 0.95) - 1]);
      reports.push({
        name,
        ...geometry,
        initialAvatarRequests,
        p95Ms: p95,
        maxPaintMs: Math.round(timing.at(-1)),
        twoFramesP95Ms: Math.round(
          twoFrame.sort((a, b) => a - b)[Math.ceil(twoFrame.length * 0.95) - 1],
        ),
        samples: timing.length,
        cpuThrottle: mobile ? 4 : 1,
        errors,
      });
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
  }
  const portraitReport = await verifyPortraitViews(browser, origin, output);
  console.log(JSON.stringify({ portraitCoverage: portraitReport }));
  if (output)
    await writeFile(
      path.join(output, 'portrait-report.json'),
      JSON.stringify(portraitReport, null, 2),
    );
  console.log(JSON.stringify(reports, null, 2));
  if (output)
    await writeFile(
      path.join(output, 'browser-report.json'),
      JSON.stringify(reports, null, 2),
    );
  assert.ok(
    reports.filter((r) => r.samples).every((r) => r.p95Ms <= 200),
    '打开详情的 p95 超出 200 ms',
  );
} finally {
  await browser.close();
  await server.close();
}
