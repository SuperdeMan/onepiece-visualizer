# CLAUDE.md — onepiece-visualizer

> 海贼王全人物关系图谱。这份文件是项目宪法，所有约定先于实现。变更顺序：先改本文件 → 再改代码。

## 项目目标

- 用力导向图可视化海贼王核心 150 人的人物关系
- 支持搜索、筛选（势力 / 果实 / 赏金 / 篇章）、剧情时间轴切片
- 支持 Claude API 生成角色长简介与关系叙事

## 技术栈（不要随意替换）

- React 19 + TypeScript + Vite + Tailwind 4
- D3.js v7 力导向（节点超过 300 再考虑切 Canvas/WebGL，现在不过度设计）
- `@anthropic-ai/sdk` 调 Claude `claude-sonnet-4-6`，必须开启 prompt caching
- 数据脚本用 `tsx` 直接跑，不引 ts-node

## 目录结构（路径与命名约定）

```
data/
  characters/{id}.json      # 一人一文件，id = 拼音/英文小写，连字符分隔（如 monkey-d-luffy）
  relations.json            # 全部关系边
  factions.json             # 势力元数据：{ id, name, color, parent? }
  arcs.json                 # 篇章顺序：[{ id, name, order, chapters }]
  _failed.json              # 爬虫失败记录（gitignore 不忽略，便于重试）
public/avatars/{id}.webp    # 本地头像，宽 256 即可
scripts/                    # 数据管线，全部用 tsx 跑
src/
  data/index.ts             # 构建产出，禁止手改（build-data 生成）
  components/               # 视图组件
  hooks/                    # 业务 hook
  lib/                      # claude.ts / utils
```

**禁止**：在 `src/data/` 下手写或修改 `.ts` 数据文件；数据修改一律改 `data/**/*.json` 后跑 `npm run build:data`。

## 数据 Schema（权威定义）

### Character

```ts
interface Character {
  id: string;                   // monkey-d-luffy
  name: string;                 // 蒙奇·D·路飞（中文官方译名）
  nameEn: string;               // Monkey D. Luffy
  aliases: string[];            // 搜索关键词，含外号、昵称
  factions: string[];           // factions.id 数组，按时间顺序，当前势力放最后
  bounty: number | null;        // 贝里数值，未知用 null
  fruit: {
    name: string;               // 橡胶果实
    type: 'logia' | 'paramecia' | 'zoan' | 'zoan-ancient' | 'zoan-mythical' | 'smile';
    awakened: boolean;
  } | null;
  haki: ('见闻色' | '武装色' | '霸王色')[];
  origin: string | null;        // 出身地
  firstArc: string;             // arcs.id，首次登场
  lastArc: string | null;       // null = 仍活跃
  status: 'alive' | 'dead' | 'unknown';
  importance: number;           // 1-10，决定节点视觉大小
  description: string;          // 一句话简介，必填
  bio: string | null;           // Claude 生成的长文，可空
  avatar: string;               // /avatars/{id}.webp
}
```

### Relation

```ts
interface Relation {
  source: string;               // character.id
  target: string;               // character.id
  type: RelationType;           // 8 种枚举见下
  label: string;                // 短描述（"船长-副船长"）
  sinceArc: string;             // arcs.id，关系建立的篇章
}
```

### 关系类型（RelationType，8 种，唯一权威列表）

| 代码 | 中文 | 颜色 | 含义 |
|---|---|---|---|
| `crew` | 同船 | `#3b82f6` 蓝 | 同船员关系 |
| `family` | 家族 | `#a855f7` 紫 | 血缘 / 收养 |
| `ally` | 同盟 | `#22c55e` 绿 | 协同作战 / 政治同盟 |
| `enemy` | 敌对 | `#ef4444` 红 | 直接敌对 |
| `rival` | 对手 | `#f59e0b` 琥珀 | 竞争 / 不分善恶 |
| `mentor` | 师徒 | `#06b6d4` 青 | 教学 / 训练 |
| `lover` | 恋慕 | `#ec4899` 粉 | 恋人 / 单恋 |
| `compatriot` | 同乡 | `#9ca3af` 灰 | 同出身 / 同组织过往 |

新增类型必须先改本文件。

### 篇章（arcs.id，固定顺序，不要乱排）

```
romance-dawn        # 罗格镇/东海篇
alabasta            # 阿拉巴斯坦
skypiea             # 空岛
enies-lobby         # 司法岛（含 Water 7）
thriller-bark       # 恐怖三桅帆船
sabaody             # 香波地诸岛
marineford          # 顶上战争（含女儿岛/推进城）
fishman-island      # 鱼人岛
punk-hazard         # 庞克哈萨德
dressrosa           # 德雷斯罗萨
zou                 # 佐乌
whole-cake          # 全蛋岛
wano                # 和之国
egghead             # 蛋头岛
elbaf               # 艾尔巴夫
```

### 果实类型（fruit.type）

唯一枚举：`logia` | `paramecia` | `zoan` | `zoan-ancient` | `zoan-mythical` | `smile`。无果实 = `fruit: null`。

## 命令（验证与构建）

```bash
npm run dev               # 启动开发服务器
npm run build             # 生产构建
npm run lint              # tsc --noEmit 类型检查
npm run validate          # 校验 data/**/*.json schema 与引用完整性
npm run build:data        # data/**/*.json → src/data/index.ts
npm run fetch:wiki        # 爬取 zh.onepiece.fandom.com（依赖 target-list.ts）
npm run fetch:avatars     # 下载头像 → public/avatars/，转 webp
```

**改完任何数据或代码后必须主动跑** `npm run lint && npm run validate`，不要只改不验。

## 工程纪律（项目特定）

- **数据是源头**：UI bug 大概率是数据问题，先验数据再改组件
- **关系边对称性**：`crew/family/ally/rival/lover/compatriot` 是无向的，不要重复写双向；`enemy/mentor` 视情况
- **图片必须本地化**：禁止在节点 `imageUrl` 字段直接写 wiki CDN，必须落到 `public/avatars/`
- **Claude API**：所有调用走 `src/lib/claude.ts`，必须开 prompt caching；返回的 `bio` 写回 JSON 落盘，避免重复计费
- **API key 管理**：`.env.local` 存 `ANTHROPIC_API_KEY`，进 .gitignore，**永不提交**
- **爬虫限速**：每请求间隔 ≥ 1500ms，失败重试 ≤ 3 次，最终失败写 `data/_failed.json`

## 红线（即使在 auto-accept 模式也必须先问）

- 删除 `data/characters/*.json` 或 `public/avatars/*`
- 修改 `.env.local` / `.env.example`
- `git push` / `git reset --hard` / 强制推送
- 安装新的 npm 包到 dependencies（devDependencies 也要先说）
- 部署到生产环境 / 公开发布
- 调用 Claude API 进行批量操作（>10 次）前先告知预估成本

## 当前里程碑

- [x] **M1** 项目骨架：CLAUDE.md + Vite 工程 + 视觉骨架跑通
- [ ] **M2** 数据管线：schema + build-data + validate + 迁移现有 68 人
- [ ] **M3** 爬虫：5 人端到端跑通
- [ ] **M4** 全量 150 人爬取与人工校对
- [ ] **M5** 关系数据补全到 ≥ 400 条
- [ ] **M6** 搜索 + 筛选 + Sidebar 扩充
- [ ] **M7** 时间轴 + 篇章过滤
- [ ] **M8** Claude 集成（简介 / 叙事 / 对比）
- [ ] **M9** 性能优化 + 部署
