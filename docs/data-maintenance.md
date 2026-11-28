# 人物图谱维护

## 更正角色或关系

角色真源为 `data/characters/{id}.json`，关系真源为 `data/relations.json`，篇章和版本分别在 `data/arcs.json`、`data/edition.json`。修改契约时先更新项目 AGENTS.md，再改共享类型 `src/lib/schema.ts`、校验和源 JSON。执行 `npm run build:data` 后运行 `npm run check`。生成文件 `src/data/index.ts` 由脚本维护。

提交纠错时给出人物 ID 或关系两端、旧值、拟改值和来源卷话或修订号。正文用自己的话写。人物出处可以在中文 Wiki 的 `Special:PermanentLink/<revision>` 查看，单独修订的信息框另存 `boxRevision`。头像有独立的[来源清单](../public/avatars/_sources.json)。

## 篇章与证据

- 时间线显示读者截至该篇章末已知的事实。角色的 `firstArc` 对应有出处的首登。角色死亡或退出活动以后，读者仍能回看已建立的历史关系。
- `history` 按话数排列，字段仅在有时间依据时填入。早期使用化名的人物可在后续条目中恢复真名。历史节点使用中性标记，搜索、着色和详情共用篇章投影。
- 关系的 `chapter` 定位剧情或所在时期，`sinceArc` 须等到两端均已登场。标为 `basis: profiles` 的同船、亲缘等成员关系由两端资料交叉支持。单恋从倾慕者指向对象，师徒从教师指向学生。单纯同篇出现无法确立直接同盟。
- `bounty: null` 或空霸气列表表示当前无记录。明确未公布的悬赏可以标记 `bountyState: undisclosed`，有依据的无果实人物可以标记 `fruitState: none`。
- 在 `edition.events` 收录与现有角色相关的关键场景。艾尔巴夫已有草帽一伙、罗宾、龙、香克斯等事件。扩容候选洛基可从[官方人物页](https://one-piece.com/character/loki/index.html)核对。东利与布洛基初登于小花园，按本项目分组归入阿拉巴斯坦。
- [636 条旧关系的逐项去向](../data/review/relations.json)与[76 份简介的纠错记录](../data/review/biographies.json)均已保留。旧的补边命令现用于查阅复核统计。

## 采集候选差异

```sh
npm run fetch:wiki -- --limit=5
npm run fetch:wiki -- --offset=5 --limit=5
npm run fetch:wiki -- --limit=1 --apply=origin
npm run fetch:avatars -- --ids=luffy,zoro
```

Wiki 名单来自人物的固定出处。前两项输出候选差异。核对来源和译名后，第三项可更新指定字段。缺失值不会覆盖已有资料。失败项记入 `data/_failed.json`，成功重试会清除同阶段旧失败。请求间隔至少 1.5 秒，每项最多尝试三次。已配置代理的环境使用 curl；头像转换另需 Python 与 Pillow。

事实更新后应复核已有长文。来源指纹过期会使校验失败，撤下 `bioCredit` 可以先收起待核文稿。

## 可选的 MiniMax 生成

模型为 `MiniMax-M3.1-Flash`，通过 MiniMax 国内官方 Anthropic 兼容接口调用。只有离线脚本读取 `MINIMAX_API_KEY`。可使用进程环境或项目忽略的 `.env.local`，也可以通过 `MINIMAX_ENV_FILE` 或 Git 本地配置指定已有环境文件。以下示例仅登记文件路径。旧版根目录模板使用的 `ANTHROPIC_API_KEY` 仅适用于早期配置；本版使用 `MINIMAX_API_KEY`。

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

采纳会核对输入指纹，再将文稿落盘。该步骤使用现有草稿，不发送模型请求。全篇章详情展示经过采纳的文本，历史视图仅显示本切片的资料。[MiniMax 官方接口](https://platform.minimax.cn/docs/api-reference/text-anthropic-api)

## 浏览器验收

先执行 `npm run build`，再运行 `npm run test:browser`。脚本临时启动本地生产预览并在结束时关闭。使用本机可用的 Playwright，可用 `PLAYWRIGHT_PATH` 指向包目录、`CHROMIUM_PATH` 指向浏览器；Windows 默认使用 Edge。`ATLAS_CAPTURE_DIR` 可指定截图目录。
