import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Character, Faction, Relation, RelationType } from './data-pipeline';
import { loadProjectData, validateProjectData, writeDataIndex } from './data-pipeline';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHARACTERS_DIR = path.join(ROOT, 'data', 'characters');

const LOCAL_BIOS: Record<string, string> = {
  ace: '波特卡斯·D·艾斯是路飞与萨博的结拜兄弟，以“火拳”之名活跃于伟大航路。他曾加入白胡子海贼团，并在与黑胡子的冲突中被卷入顶上战争。关系图中，他连接着路飞、萨博、白胡子、马尔科、甚平、香克斯与海军阵营，是家族羁绊、海贼传承和时代冲突交汇的关键人物。',
  akainu: '萨卡斯基，又称赤犬，是坚持绝对正义的海军元帅，也是岩浆果实能力者。他与艾斯、白胡子等海贼有直接敌对关系，并与青雉、黄猿、藤虎、绿牛等海军高层构成权力核心。图谱中，他代表海军强硬路线，连接顶上战争、海军内部竞争和新世界秩序的重压。',
  alvida: '亚尔丽塔是路飞出海初期遭遇的海贼之一，后来与巴基形成同盟关系。她在图谱中主要承担东海篇早期敌对节点的作用，与路飞、克洛、克利克、阿龙等人物共同构成草帽团起航阶段的海贼压力。虽然重要性不及四皇与大将，她仍是路飞冒险开局的标志性对手。',
  aokiji: '库赞，又称青雉，曾是海军大将，后来离开海军并与黑胡子海贼团产生关联。他与赤犬的理念冲突直接体现海军内部正义观的分裂，也与卡普、斯摩格、黄猿等海军人物存在复杂联系。图谱中，青雉既属于旧海军秩序，又游离于新世界暗流之间，是立场最耐人寻味的强者之一。',
  apoo: '斯库拉奇曼·阿普是最恶世代成员之一，以音乐和声音能力制造战斗优势。香波地诸岛时期，他与路飞、罗、基德、波妮、贝基等人同台登场，后来在和之国篇与百兽海贼团相关联。图谱中，阿普主要连接超新星竞争网络和凯多阵营，是新生代海贼在强权下周旋的代表。',
  arlong: '阿龙是鱼人海贼阿龙一伙的首领，也是娜美故乡可可亚西村的压迫者。他与娜美的敌对关系推动了草帽团早期最重要的伙伴篇章之一，并与小八、甚平、费舍尔·泰格、霍迪·琼斯等鱼人角色形成历史脉络。图谱中，阿龙连接东海篇、鱼人族矛盾和娜美的个人成长。',
  'ashura-doji': '阿修罗童子是赤鞘九侠之一，曾追随光月御田，是和之国反抗凯多与黑炭大蛇统治的重要武士。他与锦卫门、犬岚、猫蝮蛇、传次郎、河松等人同属光月阵营。图谱中，他承担和之国旧臣网络的一环，体现御田遗志在漫长等待后的重新集结。',
  bartolomeo: '巴托洛米奥是草帽大船团成员，也是路飞的狂热崇拜者。他在德雷斯罗萨篇与卡文迪许、老蔡、雷欧等人共同站到草帽一方，构成路飞影响力向外扩张的重要证明。图谱中，巴托洛米奥既是同盟节点，也是草帽团声望的放大器，连接德雷斯罗萨事件与大船团体系。',
  beckman: '本·贝克曼是红发海贼团副船长，以沉稳判断力和强大战斗力著称。他与香克斯、耶稣布同属红发阵营，是四皇势力内部最核心的支柱之一。图谱中，贝克曼通过红发海贼团连接路飞的启蒙、罗杰海贼团的余波以及新世界顶级势力格局。',
  bege: '卡彭·贝基是最恶世代成员之一，兼具海贼船长与黑帮首领气质。万国篇中，他曾与草帽一伙短暂合作，对夏洛特家族的局势产生影响。图谱中，贝基连接超新星竞争网络、BIG MOM势力和临时同盟关系，体现新世界中利益合作与背叛并存的生存方式。',
  bepo: '贝波是红心海贼团成员，作为毛皮族白熊与航海士陪伴特拉法尔加·罗行动。他与罗的船员关系是红心海贼团最稳定的连接之一，也让罗的个人线索与佐乌、毛皮族世界产生轻微呼应。图谱中，贝波虽不是核心强者，却是罗阵营情感和团队感的重要节点。',
  bigmom: '夏洛特·玲玲，又称BIG MOM，是前四皇之一，也是夏洛特家族和大妈海贼团的中心。她与卡塔库栗、布琳、克力架、大福等子女构成庞大家族网络，并与路飞、凯多等人发生重大冲突或同盟。图谱中，她代表以血缘、婚姻和恐惧维系的新世界皇帝势力。',
  blackbeard: '马歇尔·D·蒂奇，即黑胡子，是黑胡子海贼团提督和现任四皇之一。他与艾斯、白胡子、香克斯、路飞等人都有关键敌对关系，并吸纳希留、青雉等强者进入阵营。图谱中，黑胡子是野心、背叛与新时代混乱的中心节点，也是未来冲突最强的牵引者之一。',
  blueno: '布鲁诺是CP9成员，门门果实能力者，曾在司法岛相关事件中阻挡草帽一伙。他与路奇、卡库、卡莉法、加布拉、斯潘达姆等人共同构成世界政府谍报机关的行动网络。图谱中，布鲁诺连接司法岛篇的政府阵营与罗宾救援线，是CP体系的实战型节点。',
  bonney: '乔艾莉·波妮是最恶世代成员之一，也是与巴索罗缪·大熊关系极深的人物。她的岁岁果实能力和身世线索，使她在蛋头岛篇与贝加庞克、五老星和世界政府产生强烈关联。图谱中，波妮连接超新星、大熊家族线和蛋头岛真相，是后期剧情的重要情感核心。',
  brook: '布鲁克是草帽海贼团音乐家，也是黄泉果实能力者。他以骷髅之身延续旧日约定，并在加入草帽团后成为团队中兼具幽默、速度与灵魂能力的成员。图谱中，布鲁克与路飞、索隆、山治、乔巴、罗宾、弗兰奇、甚平等构成草帽船员网络，也连接恐怖三桅帆船篇的记忆。',
  buggy: '巴基曾是罗杰海贼团见习船员，后来以意外和声望叠加成为新四皇，并在十字工会中站到聚光灯下。他与香克斯有旧识与竞争关系，也与鹰眼、克洛克达尔形成微妙同盟。图谱中，巴基是喜剧性与世界格局交错的节点，连接罗杰遗产、七武海余波和新四皇秩序。',
  'caesar-clown': '凯撒·库朗是庞克哈萨德篇的重要科学家，瓦斯果实能力者，曾围绕实验、武器和儿童事件制造危机。他与罗、路飞、斯摩格、达斯琪、莫奈、维尔戈等人在庞克哈萨德事件中产生密集关联。图谱中，凯撒连接科学黑幕、多弗朗明哥体系和新世界地下交易网络。',
  camie: '凯米是人鱼少女，在香波地群岛与鱼人岛相关篇章中成为草帽一伙的重要朋友。她与小八、迪巴鲁、雷利等人物一起推动路飞一行接触天龙人压迫与鱼人族现实。图谱中，凯米不是战斗核心，却是连接人鱼世界、香波地事件和草帽团友谊网络的温柔节点。',
  carrot: '加洛特是毛皮族少女，来自佐乌，曾随草帽一伙前往万国并参与关键行动。她与犬岚、猫蝮蛇、佩德洛、雷藏、锦卫门等佐乌阵营人物关系紧密。图谱中，加洛特连接毛皮族、光月阵营和草帽临时同盟，也承载了佩德洛牺牲后继续看向未来的情感线。',
  cavendish: '卡文迪许是俊美海贼团船长，也是草帽大船团成员之一。他在德雷斯罗萨篇与巴托洛米奥、老蔡、雷欧等人共同成为路飞阵营的外部力量。图谱中，卡文迪许连接竞技场、德雷斯罗萨反抗阵营和大船团体系，体现路飞人格魅力对独立海贼的吸引。',
  chopper: '托尼托尼·乔巴是草帽海贼团船医，吃下人人果实的驯鹿。他的成长受到希鲁鲁克和库蕾哈深刻影响，也在草帽团中承担医疗与伙伴支援职责。图谱中，乔巴连接路飞一伙的船员网络、磁鼓岛人物和草帽团情感核心，是团队中善良、专业与勇气并重的角色。',
  cobra: '奈菲鲁塔莉·寇布拉是阿拉巴斯坦国王，也是薇薇的父亲。他以爱民形象支撑阿拉巴斯坦线，并在世界政府与伊姆相关的后期谜团中占据关键位置。图谱中，寇布拉连接薇薇、阿拉巴斯坦王国、伊姆与世界政府秘密，是从地方王权通往世界真相的重要桥梁。',
  corazon: '柯拉松，本名罗西南迪，是多弗朗明哥的弟弟，也是特拉法尔加·罗生命中最重要的恩人之一。他的牺牲改变了罗的命运，并将罗与唐吉诃德家族的仇恨深深绑定。图谱中，柯拉松连接罗、多弗朗明哥和德雷斯罗萨篇的情感根源，是沉默却极有重量的导师型节点。',
  cracker: '夏洛特·克力架是BIG MOM海贼团甜点三将星之一，饼干果实能力者。他作为夏洛特家族的重要战力，在万国篇中与路飞发生直接冲突。图谱中，克力架连接BIG MOM家族、卡塔库栗、斯慕吉、布琳等万国阵营成员，是四皇家族军事力量的代表之一。',
  crocodile: '克洛克达尔是前王下七武海，曾以巴洛克工作社操纵阿拉巴斯坦危机，后来成为十字工会幕后核心之一。他与路飞、多弗朗明哥、巴基、鹰眼等人形成复杂关系。图谱中，克洛克达尔连接早期大反派、七武海体系和新世界地下权力，是野心型角色的典型节点。',
  daifuku: '夏洛特·大福是夏洛特家族成员，拥有蒸腾魔人相关能力，是BIG MOM海贼团的重要战斗人员。他与卡塔库栗、克力架、斯慕吉、佩罗斯佩罗、布琳等同属万国亲族网络。图谱中，大福强化了夏洛特家族的群像结构，体现BIG MOM势力以血缘组织战力的特点。',
  dalton: '多尔顿是磁鼓王国的守护者，后来成为樱花王国国王。他与乔巴、希鲁鲁克、库蕾哈、瓦波尔等人共同构成磁鼓岛事件的核心人物网络。图谱中，多尔顿代表被压迫国家中仍坚持责任感的守护者，是乔巴故乡线里从旧王权走向新秩序的关键节点。',
  denjiro: '传次郎是赤鞘九侠之一，长期潜伏等待复仇时机，是光月阵营极具忍耐力和执行力的武士。他与御田、锦卫门、桃之助、日和、阿修罗童子、河松等人共同承接和之国的反抗线。图谱中，传次郎连接旧臣伪装、复仇计划和最终反攻，是和之国篇的隐忍型节点。',
  diamante: '迪亚曼蒂是唐吉诃德家族最高干部之一，长期参与德雷斯罗萨的压迫体系，并与竞技场线和居鲁士、蕾贝卡等人物产生敌对关联。他与多弗朗明哥、托雷波尔、琵卡、砂糖、赛尼奥尔·皮克等同属家族干部网络。图谱中，迪亚曼蒂代表德雷斯罗萨篇的统治暴力。',
};

const RELATION_TYPE_LABELS: Record<RelationType, string> = {
  crew: '同船',
  family: '家族',
  ally: '同盟',
  enemy: '敌对',
  rival: '对手',
  mentor: '师徒',
  lover: '恋慕',
  compatriot: '同乡',
};

function uniqueValues(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function getCounterpartId(characterId: string, relation: Relation) {
  if (relation.source === characterId) return relation.target;
  if (relation.target === characterId) return relation.source;
  return null;
}

function buildGeneratedBio(
  character: Character,
  charactersById: Map<string, Character>,
  relations: Relation[],
  factionsById: Map<string, Faction>,
  arcsById: Map<string, { name: string }>,
) {
  const arcName = arcsById.get(character.firstArc)?.name ?? character.firstArc;
  const factionNames = uniqueValues(character.factions.map((id) => factionsById.get(id)?.name ?? id)).slice(-2);
  const related = relations
    .map((relation) => ({ relation, counterpartId: getCounterpartId(character.id, relation) }))
    .filter((item): item is { relation: Relation; counterpartId: string } => item.counterpartId !== null)
    .map(({ relation, counterpartId }) => ({
      relation,
      counterpart: charactersById.get(counterpartId),
    }))
    .filter((item): item is { relation: Relation; counterpart: Character } => item.counterpart !== undefined)
    .slice(0, 5);

  const relationNames = uniqueValues(related.map((item) => item.counterpart.name)).slice(0, 4);
  const relationTypes = uniqueValues(related.map((item) => RELATION_TYPE_LABELS[item.relation.type])).slice(0, 3);
  const fruitText = character.fruit ? `拥有${character.fruit.name}` : '未记录恶魔果实能力';
  const factionText = factionNames.length > 0 ? `所属线索集中在${factionNames.join('、')}` : '所属势力仍待细分';
  const relationText = relationNames.length > 0
    ? `与${relationNames.join('、')}等形成${relationTypes.join('、')}关系`
    : '当前关系记录较少';

  return `${character.name}（${character.nameEn}）${character.description}${arcName}是其图谱登场切片，${factionText}，${fruitText}。在关系网络中，${relationText}，承担连接个人剧情、阵营冲突与篇章推进的节点作用。`;
}

async function main() {
  const data = await loadProjectData();
  const emptyTargets = data.characters.filter((character) => character.bio === null);
  const charactersById = new Map(data.characters.map((character) => [character.id, character]));
  const factionsById = new Map(data.factions.map((faction) => [faction.id, faction]));
  const arcsById = new Map(data.arcs.map((arc) => [arc.id, { name: arc.name }]));

  const updatedIds: string[] = [];

  for (const character of emptyTargets) {
    const bio = LOCAL_BIOS[character.id] ?? buildGeneratedBio(
      character,
      charactersById,
      data.relations,
      factionsById,
      arcsById,
    );

    const filePath = path.join(CHARACTERS_DIR, `${character.id}.json`);
    const nextCharacter = JSON.parse(await fs.readFile(filePath, 'utf8'));
    if (nextCharacter.bio !== null) continue;

    nextCharacter.bio = bio;
    await fs.writeFile(filePath, `${JSON.stringify(nextCharacter, null, 2)}\n`, 'utf8');
    updatedIds.push(character.id);
  }

  await writeDataIndex();

  const result = validateProjectData(await loadProjectData());
  if (result.errors.length > 0) {
    throw new Error(result.errors.join('\n'));
  }

  console.log(JSON.stringify({
    updated: updatedIds.length,
    ids: updatedIds,
  }, null, 2));
}

await main();
