# 伟大航路 · 海贼王人物关系图谱

从一个角色出发，沿着同船、亲缘、师徒与敌对关系看他遇见过谁。选择漫画篇章后，海图、搜索和人物档案会一起切换到当时已经揭示的资料。

![草帽一伙的关系海图与人物档案](public/atlas-preview.webp)

<!-- atlas-stats:start -->
**172 位人物 · 595 条关系 · 46 个势力 · 15 个有记录的篇章**

选录至漫画第 1199 话，最近校订于 2026-11-29。
<!-- atlas-stats:end -->

[打开艾尔巴夫篇的洛基档案](http://127.0.0.1:3000/?arc=elbaf&person=loki) · [本次名单与头像核验](docs/portrait-coverage-2026-11-29.md)

## 开始探索

使用 Node.js 22.12+ 的 22.x 版本或 Node.js 24+。本项目验证使用 Node.js 22.15.0 与 npm 10.9.2。

```sh
npm ci
npm run dev
```

打开 [本地海图](http://127.0.0.1:3000/)。角色、头像和已校订文本随项目提供，浏览图谱无需 API key。

- 搜索「路飞」或 `Monkey D. Luffy`，按 Enter。点「查看关系」，沿同船关系打开索隆，再点「返回」。地址栏可以保存或分享当前角色与篇章。
- 选择「东海」再看路飞，查看当时的果实名称和悬赏。全篇章模式包含后期剧情。「人物目录」支持键盘选择。
- 在「人物对照与关系叙事」中选择关联人物。路飞与索隆提供经校订的 MiniMax 叙事和对比，其余组合可比较已收录的事实。

<details><summary>查看手机端实图</summary>

<img src="docs/atlas-mobile.webp" alt="手机上的人物海图，篇章与筛选按需展开" width="320">

</details>

## 开发与数据

React 19、TypeScript 7、Vite 8、Tailwind CSS 4、D3 7。网站构建为静态文件。数据源位于 `data/`，每位角色独立一份 JSON，本地头像位于 `public/avatars/`。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 类型、数据、测试、索引与统计一致性、生产构建和体积预算 |
| `npm run build:data` | 从源 JSON 重新生成索引并同步本页统计 |
| `npm run test:browser` | 在生产构建上验证桌面、移动、搜索、剧透边界及交互耗时 |
| `npm run audit:data` | 核对头像来源、图片指纹、篇章缩略图与文本质量 |
| `npm run audit:relations` | 查看孤立节点和关系覆盖 |

[数据维护、纠错与 MiniMax 接入](docs/data-maintenance.md) · [11 月 28 日基线验收](docs/verification-2026-11-28.md)

## 来源与授权

剧情以漫画话数定位，角色资料保留中文 Wiki 修订号。关系详情提供漫画线索，成员关系也可查看两端人物资料。[官方篇章目录](https://one-piece.com/story/index.html) · [漫画连载](https://www.viz.com/shonenjump/chapters/one-piece) · [头像来源清单](public/avatars/_sources.json)

项目代码采用 [MIT License](LICENSE)。角色、头像和原作设定的权利归各权利方所有。
