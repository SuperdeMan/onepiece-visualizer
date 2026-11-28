# 人物图谱维护

## 更正角色或关系

角色真源为 `data/characters/{id}.json`，关系真源为 `data/relations.json`，篇章和版本分别在 `data/arcs.json`、`data/edition.json`。修改契约时先更新项目 AGENTS.md，再改共享类型 `src/lib/schema.ts`、校验和源 JSON。执行 `npm run build:data` 后运行 `npm run check`。生成文件 `src/data/index.ts` 由脚本维护。

提交纠错时给出人物 ID 或关系两端、旧值、拟改值和来源卷话或修订号。正文用自己的话写。人物出处可以从详情的「人物资料出处」打开固定修订。优先使用中文 Wiki，缺少独立中文人物页时记录英语版修订及漫画话数，单独修订的信息框另存 `boxRevision`。头像有独立的[来源清单](../public/avatars/_sources.json)。

## 篇章与证据

- 时间线显示读者截至该篇章末已知的事实。角色的 `firstArc` 对应有出处的首登。角色死亡或退出活动以后，读者仍能回看已建立的历史关系。
- `history` 按话数排列，字段仅在有时间依据时填入。早期使用化名的人物可在后续条目中恢复真名。包含本版校订截止话数的篇章使用该版完整档案。更早篇章继续按揭示话数筛选姓名、果实和悬赏。海图、目录和档案共用篇章投影。发生变装、年龄或身份揭示时，优先使用该时期已有出处的肖像。
- 关系的 `chapter` 定位剧情或所在时期，`sinceArc` 须等到两端均已登场。标为 `basis: profiles` 的同船、亲缘等成员关系由两端资料交叉支持。单恋从倾慕者指向对象，师徒从教师指向学生。单纯同篇出现无法确立直接同盟。
- `bounty: null` 或空霸气列表表示当前无记录。明确未公布的悬赏可以标记 `bountyState: undisclosed`，有依据的无果实人物可以标记 `fruitState: none`。
- 在 `edition.events` 收录与现有角色相关的关键场景。艾尔巴夫已补入洛基、先王哈拉尔德、巨兵船长、萨乌罗与贾巴、神之骑士团等 20 人；另以独立档案补入参与本篇的莉莉丝与她的研究来源贝加庞克本体。东利与布洛基初登于小花园，按本项目分组归入阿拉巴斯坦。打开篇章的剧情记录可以直接选中相关人物。[官方篇章](https://one-piece.com/story/elbaph/index.html)
- [636 条旧关系的逐项去向](../data/review/relations.json)与[76 份简介的纠错记录](../data/review/biographies.json)均已保留。旧的补边命令现用于查阅复核统计。

## 采集候选差异

```sh
npm run fetch:wiki -- --limit=5
npm run fetch:wiki -- --offset=5 --limit=5
npm run fetch:wiki -- --limit=1 --apply=origin
npm run fetch:avatars -- --ids=luffy,zoro
npm run fetch:avatars -- --period --ids=luffy,zoro
npm run build:portraits
```

Wiki 名单来自人物的固定出处。英语补充页的采集只提出可转换的话数、金额差异，中文译名继续由编辑维护。前两项输出候选差异。核对来源和译名后，第三项可更新指定字段。缺失值不会覆盖已有资料。失败项记入 `data/_failed.json`，成功重试会清除同阶段旧失败。请求间隔至少 1.5 秒，每项最多尝试三次。已配置代理的环境使用 curl；头像转换另需 Python 与 Pillow。

事实更新后应复核已有长文。来源指纹过期会使校验失败，撤下 `bioCredit` 可以先收起待核文稿。

### 头像与缩览

默认图在 `public/avatars/{id}.webp`，下载清单保留源文件名、来源 URL 与本地 SHA-256。按 `data/portrait-variants.json` 中的 `throughArc` 选择历史图片；有多个版本时取覆盖当前篇章的最早一项，之后使用默认图。复抓沿用核对过的文件来源。

运行 `npm run audit:avatar-sources` 可以在线复查 MediaWiki 文件与固定来源修订。文件改名或被替换时，命令会列出需要复核的记录。

主图先加载一张本地 WebP 缩略图表。选中人物或放大到缩略图分辨率以上，再按需读取单人图。目录与档案直接读取该时期的单人图。更新肖像后运行 `npm run build:portraits`、`npm run build:data` 与 `npm run check`；构建校验会核对实际图片、缩略图表与槽位指纹。浏览器测试会解码全部头像、走完所有篇章，并截图对照实际绘制的头像像素。

## 可选的 MiniMax 生成

模型为 `MiniMax-M3.1-Flash`，通过 MiniMax 国内官方 Anthropic 兼容接口调用。只有离线脚本读取 `MINIMAX_API_KEY`。可使用进程环境或项目忽略的 `.env.local`，也可以通过 `MINIMAX_ENV_FILE` 或 Git 本地配置指定已有环境文件。以下示例仅登记文件路径。根目录的 `.env.example` 提供空值模板。

```sh
git config --local onepiece.minimaxEnvFile "/path/to/existing/.env"
npm run gen:bios -- --kind=bio --ids=hancock
npm run gen:bios -- --kind=relation --ids=luffy,zoro
npm run gen:bios -- --kind=compare --ids=luffy,zoro
```

共享人名和篇章索引可被服务商缓存。终端用量中 `cacheRead` 是实际命中 token 数，读取或写入均可能为零。也可用 `--env-file=路径` 显式选取本次密钥来源。超过十次调用前先估算成本，再显式传入 `--confirm-cost`。

文本先写入 [AI 草稿](../data/review/ai-drafts.json)，相同输入复用已有结果。需要新稿时可传入 `--force`。核对人物、职位、战斗对象和话数后，在草稿中修正文稿并执行采纳命令。

```sh
npm run gen:bios -- --kind=relation --ids=luffy,zoro --accept
```

扩充名录会改变模型共享索引。正文和事实重新校订后，可用相同的 kind、ids 与 `--review-published` 记录本次复核的输入指纹，再运行 `npm run build:data`。该操作保留最初生成指纹与用量。

采纳会核对输入指纹，再将文稿落盘。该步骤使用现有草稿，不发送模型请求。全篇章和已读至校订截止话数的详情展示经过采纳的文本，更早篇章仅显示本切片的资料。[MiniMax 官方接口](https://platform.minimax.cn/docs/api-reference/text-anthropic-api)

## 浏览器验收

先执行 `npm run build`，再运行 `npm run test:browser`。脚本临时启动本地生产预览并在结束时关闭。使用本机可用的 Playwright，可用 `PLAYWRIGHT_PATH` 指向包目录、`CHROMIUM_PATH` 指向浏览器；Windows 默认使用 Edge。`ATLAS_CAPTURE_DIR` 可指定截图目录。
