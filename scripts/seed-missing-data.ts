import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Character, Relation, RelationType } from './data-pipeline';
import { loadProjectData, validateProjectData, writeDataIndex } from './data-pipeline';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHARACTERS_DIR = path.join(ROOT, 'data', 'characters');
const RELATIONS_PATH = path.join(ROOT, 'data', 'relations.json');
const TARGET_CHARACTERS = 150;
const TARGET_RELATIONS = 400;
const UNORDERED_TYPES: RelationType[] = ['crew', 'family', 'ally', 'rival', 'lover', 'compatriot'];

interface SeedCharacter {
  id: string;
  name: string;
  nameEn: string;
  factions: string[];
  bounty?: number | null;
  firstArc: string;
  importance: number;
  description: string;
  fruit?: Character['fruit'];
  status?: Character['status'];
  origin?: string | null;
}

interface RelationGroup {
  ids: string[];
  type: RelationType;
  label: string;
  sinceArc: string;
}

const SEED_CHARACTERS: SeedCharacter[] = [
  { id: 'arlong', name: '阿龙', nameEn: 'Arlong', factions: ['faction-15'], bounty: 20000000, firstArc: 'romance-dawn', importance: 7, description: '阿龙一伙首领，娜美故乡可可亚西村的主要压迫者。' },
  { id: 'kuro', name: '克洛', nameEn: 'Kuro', factions: ['faction-15'], bounty: 16000000, firstArc: 'romance-dawn', importance: 5, description: '黑猫海贼团前船长，以管家身份潜伏在西罗布村。' },
  { id: 'don-krieg', name: '克利克', nameEn: 'Don Krieg', factions: ['faction-15'], bounty: 17000000, firstArc: 'romance-dawn', importance: 5, description: '东海克利克海贼舰队首领，以武器和数量压制敌人。' },
  { id: 'alvida', name: '亚尔丽塔', nameEn: 'Alvida', factions: ['faction-15'], bounty: 5000000, firstArc: 'romance-dawn', importance: 5, description: '路飞出海初期遭遇的海贼，后与巴基结盟。' },
  { id: 'kaya', name: '可雅', nameEn: 'Kaya', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 4, description: '西罗布村少女，乌索普早期重要友人。' },
  { id: 'zeff', name: '哲夫', nameEn: 'Zeff', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 6, description: '海上餐厅巴拉蒂老板，山治的恩人与料理师父。' },
  { id: 'kuina', name: '古伊娜', nameEn: 'Kuina', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 5, description: '索隆童年挚友，影响其成为世界第一剑豪的誓言。' },
  { id: 'tashigi', name: '达斯琪', nameEn: 'Tashigi', factions: ['faction-02'], firstArc: 'romance-dawn', importance: 6, description: '海军剑士，长期与斯摩格共同行动。' },
  { id: 'helmeppo', name: '贝鲁梅伯', nameEn: 'Helmeppo', factions: ['faction-02'], firstArc: 'romance-dawn', importance: 5, description: '海军成员，早期与克比一同接受卡普训练。' },
  { id: 'hiriluk', name: '希鲁鲁克', nameEn: 'Hiriluk', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 6, description: '磁鼓岛医生，乔巴精神上的父亲。' },
  { id: 'kureha', name: '库蕾哈', nameEn: 'Kureha', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 6, description: '磁鼓岛名医，乔巴的医学导师。' },
  { id: 'dalton', name: '多尔顿', nameEn: 'Dalton', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 5, description: '磁鼓王国守护者，后来成为樱花王国国王。' },
  { id: 'pell', name: '贝尔', nameEn: 'Pell', factions: ['faction-18'], firstArc: 'alabasta', importance: 5, description: '阿拉巴斯坦护卫队副官，隼之能力者。' },
  { id: 'igaram', name: '伊卡莱姆', nameEn: 'Igaram', factions: ['faction-18'], firstArc: 'alabasta', importance: 4, description: '阿拉巴斯坦王国护卫队长，薇薇的忠诚护卫。' },
  { id: 'kohza', name: '寇沙', nameEn: 'Kohza', factions: ['faction-18'], firstArc: 'alabasta', importance: 4, description: '阿拉巴斯坦反叛军首领，薇薇的童年伙伴。' },
  { id: 'mr-1-daz-bones', name: '达兹·波尼斯', nameEn: 'Daz Bones', factions: ['faction-07'], firstArc: 'alabasta', importance: 6, description: '原巴洛克工作社Mr.1，后与克洛克达尔一同行动。' },
  { id: 'mr-2-bon-clay', name: '冯·克雷', nameEn: 'Bentham', factions: ['faction-15'], firstArc: 'alabasta', importance: 7, description: '原巴洛克工作社Mr.2，多次帮助路飞一行。' },
  { id: 'mr-3-galdino', name: '加尔·迪诺', nameEn: 'Galdino', factions: ['faction-07'], firstArc: 'alabasta', importance: 5, description: '原巴洛克工作社Mr.3，蜡烛果实能力者。' },
  { id: 'enel', name: '艾尼路', nameEn: 'Enel', factions: ['faction-15'], firstArc: 'skypiea', importance: 8, description: '空岛篇主要敌人，自称神的响雷果实能力者。' },
  { id: 'wyper', name: '韦柏', nameEn: 'Wyper', factions: ['faction-15'], firstArc: 'skypiea', importance: 5, description: '香迪亚战士，继承祖先夺回故土的意志。' },
  { id: 'gan-fall', name: '甘·福尔', nameEn: 'Gan Fall', factions: ['faction-15'], firstArc: 'skypiea', importance: 5, description: '空岛前任神，后来协助草帽一伙。' },
  { id: 'noland', name: '蒙布朗·诺兰度', nameEn: 'Mont Blanc Noland', factions: ['faction-15'], firstArc: 'skypiea', importance: 5, description: '北海探险家，与卡尔葛拉的传说贯穿空岛篇。' },
  { id: 'kalgara', name: '卡尔葛拉', nameEn: 'Kalgara', factions: ['faction-15'], firstArc: 'skypiea', importance: 5, description: '香迪亚大战士，与诺兰度结下跨时代友情。' },
  { id: 'paulie', name: '包利', nameEn: 'Paulie', factions: ['faction-15'], firstArc: 'enies-lobby', importance: 5, description: '水之七岛船匠，卡雷拉公司重要成员。' },
  { id: 'iceburg', name: '艾斯巴古', nameEn: 'Iceburg', factions: ['faction-15'], firstArc: 'enies-lobby', importance: 5, description: '水之七岛市长兼卡雷拉公司社长，汤姆弟子。' },
  { id: 'tom', name: '汤姆', nameEn: 'Tom', factions: ['faction-15'], firstArc: 'enies-lobby', importance: 6, description: '传奇船匠，罗杰海贼团船只奥罗·杰克逊号建造者。' },
  { id: 'kokoro', name: '可可罗', nameEn: 'Kokoro', factions: ['faction-15'], firstArc: 'enies-lobby', importance: 4, description: '海上列车站长，水之七岛篇帮助草帽一伙。' },
  { id: 'kalifa', name: '卡莉法', nameEn: 'Kalifa', factions: ['faction-17'], firstArc: 'enies-lobby', importance: 5, description: 'CP9成员，泡泡果实能力者。' },
  { id: 'blueno', name: '布鲁诺', nameEn: 'Blueno', factions: ['faction-17'], firstArc: 'enies-lobby', importance: 5, description: 'CP9成员，门门果实能力者。' },
  { id: 'jabra', name: '加布拉', nameEn: 'Jabra', factions: ['faction-17'], firstArc: 'enies-lobby', importance: 5, description: 'CP9成员，犬犬果实狼形态能力者。' },
  { id: 'perona', name: '佩罗娜', nameEn: 'Perona', factions: ['faction-15'], firstArc: 'thriller-bark', importance: 6, description: '恐怖三桅帆船干部，幽灵果实能力者。' },
  { id: 'hogback', name: '霍古巴克', nameEn: 'Hogback', factions: ['faction-15'], firstArc: 'thriller-bark', importance: 4, description: '莫利亚麾下医生，参与制造僵尸军团。' },
  { id: 'ryuma', name: '龙马', nameEn: 'Ryuma', factions: ['faction-14'], firstArc: 'thriller-bark', importance: 6, description: '和之国传说武士，其遗体曾在恐怖三桅帆船登场。' },
  { id: 'duval', name: '迪巴鲁', nameEn: 'Duval', factions: ['faction-15'], firstArc: 'sabaody', importance: 4, description: '飞鱼骑士团首领，后来成为草帽一伙的协助者。' },
  { id: 'camie', name: '凯米', nameEn: 'Camie', factions: ['faction-15'], firstArc: 'sabaody', importance: 5, description: '人鱼少女，香波地与鱼人岛篇的重要友人。' },
  { id: 'hatchan', name: '小八', nameEn: 'Hatchan', factions: ['faction-15'], firstArc: 'romance-dawn', importance: 5, description: '原阿龙一伙干部，后来与草帽一伙和解。' },
  { id: 'fisher-tiger', name: '费舍尔·泰格', nameEn: 'Fisher Tiger', factions: ['faction-15'], firstArc: 'fishman-island', importance: 7, description: '太阳海贼团创始人，鱼人族解放象征。' },
  { id: 'hody-jones', name: '霍迪·琼斯', nameEn: 'Hody Jones', factions: ['faction-15'], firstArc: 'fishman-island', importance: 6, description: '新鱼人海贼团首领，鱼人岛篇主要敌人。' },
  { id: 'koala', name: '克尔拉', nameEn: 'Koala', factions: ['faction-06'], firstArc: 'fishman-island', importance: 6, description: '革命军成员，童年曾受太阳海贼团保护。' },
  { id: 'caesar-clown', name: '凯撒·库朗', nameEn: 'Caesar Clown', factions: ['faction-15'], firstArc: 'punk-hazard', importance: 7, description: '庞克哈萨德科学家，瓦斯果实能力者。' },
  { id: 'monet', name: '莫奈', nameEn: 'Monet', factions: ['faction-20'], firstArc: 'punk-hazard', importance: 5, description: '唐吉诃德家族成员，曾在庞克哈萨德协助凯撒。' },
  { id: 'vergo', name: '维尔戈', nameEn: 'Vergo', factions: ['faction-20'], firstArc: 'punk-hazard', importance: 6, description: '唐吉诃德家族最高干部，曾潜伏海军。' },
  { id: 'kinemon', name: '锦卫门', nameEn: 'Kinemon', factions: ['faction-14'], firstArc: 'punk-hazard', importance: 7, description: '和之国赤鞘九侠之一，桃之助的重要守护者。' },
  { id: 'momonosuke', name: '光月桃之助', nameEn: 'Kozuki Momonosuke', factions: ['faction-14'], firstArc: 'punk-hazard', importance: 7, description: '光月御田之子，和之国篇核心人物。' },
  { id: 'kanjuro', name: '勘十郎', nameEn: 'Kanjuro', factions: ['faction-14'], firstArc: 'dressrosa', importance: 6, description: '赤鞘九侠之一，后揭露为黑炭家内应。' },
  { id: 'raizo', name: '雷藏', nameEn: 'Raizo', factions: ['faction-14'], firstArc: 'zou', importance: 5, description: '赤鞘九侠之一，忍者身份连接佐乌与和之国。' },
  { id: 'inuarashi', name: '犬岚', nameEn: 'Inuarashi', factions: ['faction-14'], firstArc: 'zou', importance: 6, description: '毛皮族之王之一，赤鞘九侠成员。' },
  { id: 'nekomamushi', name: '猫蝮蛇', nameEn: 'Nekomamushi', factions: ['faction-14'], firstArc: 'zou', importance: 6, description: '毛皮族之王之一，赤鞘九侠成员。' },
  { id: 'carrot', name: '加洛特', nameEn: 'Carrot', factions: ['faction-15'], firstArc: 'zou', importance: 6, description: '毛皮族少女，曾随草帽一伙前往万国。' },
  { id: 'pedro', name: '佩德洛', nameEn: 'Pedro', factions: ['faction-15'], firstArc: 'zou', importance: 6, description: '毛皮族战士，万国篇为伙伴开路。' },
  { id: 'bartolomeo', name: '巴托洛米奥', nameEn: 'Bartolomeo', factions: ['faction-15'], firstArc: 'dressrosa', importance: 6, description: '草帽大船团成员，路飞的狂热崇拜者。' },
  { id: 'cavendish', name: '卡文迪许', nameEn: 'Cavendish', factions: ['faction-15'], firstArc: 'dressrosa', importance: 6, description: '俊美海贼团船长，草帽大船团成员。' },
  { id: 'sai', name: '赛', nameEn: 'Sai', factions: ['faction-15'], firstArc: 'dressrosa', importance: 5, description: '八宝水军栋梁，草帽大船团成员。' },
  { id: 'leo', name: '雷欧', nameEn: 'Leo', factions: ['faction-15'], firstArc: 'dressrosa', importance: 5, description: '咚塔塔族战士，草帽大船团成员。' },
  { id: 'kyros', name: '居鲁士', nameEn: 'Kyros', factions: ['faction-20'], firstArc: 'dressrosa', importance: 6, description: '德雷斯罗萨传奇斗士，蕾贝卡之父。' },
  { id: 'sugar', name: '砂糖', nameEn: 'Sugar', factions: ['faction-20'], firstArc: 'dressrosa', importance: 6, description: '唐吉诃德家族干部，童趣果实能力者。' },
  { id: 'senor-pink', name: '赛尼奥尔·皮克', nameEn: 'Senor Pink', factions: ['faction-20'], firstArc: 'dressrosa', importance: 5, description: '唐吉诃德家族干部，与弗兰奇激战。' },
  { id: 'trebol', name: '托雷波尔', nameEn: 'Trebol', factions: ['faction-20'], firstArc: 'dressrosa', importance: 6, description: '唐吉诃德家族最高干部之一。' },
  { id: 'pica', name: '琵卡', nameEn: 'Pica', factions: ['faction-20'], firstArc: 'dressrosa', importance: 6, description: '唐吉诃德家族最高干部，石石果实能力者。' },
  { id: 'diamante', name: '迪亚曼蒂', nameEn: 'Diamante', factions: ['faction-20'], firstArc: 'dressrosa', importance: 6, description: '唐吉诃德家族最高干部，斗牛竞技场相关敌人。' },
  { id: 'corazon', name: '柯拉松', nameEn: 'Corazon', factions: ['faction-20'], firstArc: 'dressrosa', importance: 7, description: '堂吉诃德·罗西南迪，特拉法尔加·罗的重要恩人。' },
  { id: 'bege', name: '卡彭·贝基', nameEn: 'Capone Bege', factions: ['faction-15'], firstArc: 'sabaody', importance: 6, description: '超新星之一，万国篇与草帽一伙短暂合作。' },
  { id: 'pudding', name: '夏洛特·布琳', nameEn: 'Charlotte Pudding', factions: ['faction-12'], firstArc: 'whole-cake', importance: 6, description: '夏洛特家族成员，与山治有重要情感纠葛。' },
  { id: 'perospero', name: '夏洛特·佩罗斯佩罗', nameEn: 'Charlotte Perospero', factions: ['faction-12'], firstArc: 'whole-cake', importance: 6, description: '夏洛特家族长子，糖果能力者。' },
  { id: 'cracker', name: '夏洛特·克力架', nameEn: 'Charlotte Cracker', factions: ['faction-12'], firstArc: 'whole-cake', importance: 6, description: '甜点三将星之一，饼干果实能力者。' },
  { id: 'smoothie', name: '夏洛特·斯慕吉', nameEn: 'Charlotte Smoothie', factions: ['faction-12'], firstArc: 'whole-cake', importance: 6, description: '甜点三将星之一，夏洛特家族干部。' },
  { id: 'oven', name: '夏洛特·欧文', nameEn: 'Charlotte Oven', factions: ['faction-12'], firstArc: 'whole-cake', importance: 5, description: '夏洛特家族成员，热热果实能力者。' },
  { id: 'daifuku', name: '夏洛特·大福', nameEn: 'Charlotte Daifuku', factions: ['faction-12'], firstArc: 'whole-cake', importance: 5, description: '夏洛特家族成员，蒸腾魔人能力者。' },
  { id: 'jack', name: '杰克', nameEn: 'Jack', factions: ['faction-11'], firstArc: 'zou', importance: 7, description: '百兽海贼团大看板之一，旱灾杰克。' },
  { id: 'queen', name: '奎因', nameEn: 'Queen', factions: ['faction-11'], firstArc: 'wano', importance: 7, description: '百兽海贼团大看板之一，疫灾奎因。' },
  { id: 'x-drake', name: 'X·德雷克', nameEn: 'X Drake', factions: ['faction-11'], firstArc: 'sabaody', importance: 6, description: '超新星之一，曾潜伏于百兽海贼团。' },
  { id: 'apoo', name: '斯库拉奇曼·阿普', nameEn: 'Scratchmen Apoo', factions: ['faction-11'], firstArc: 'sabaody', importance: 5, description: '超新星之一，和之国篇与百兽海贼团有关。' },
  { id: 'hawkins', name: '巴兹尔·霍金斯', nameEn: 'Basil Hawkins', factions: ['faction-11'], firstArc: 'sabaody', importance: 5, description: '超新星之一，稻草果实能力者。' },
  { id: 'tama', name: '玉儿', nameEn: 'Tama', factions: ['faction-14'], firstArc: 'wano', importance: 6, description: '和之国少女，团子能力在讨伐百兽中发挥关键作用。' },
  { id: 'hiyori', name: '光月日和', nameEn: 'Kozuki Hiyori', factions: ['faction-14'], firstArc: 'wano', importance: 6, description: '光月御田之女，桃之助的妹妹。' },
  { id: 'toki', name: '光月时', nameEn: 'Kozuki Toki', factions: ['faction-14'], firstArc: 'wano', importance: 6, description: '光月御田之妻，时间果实能力者。' },
  { id: 'orochi', name: '黑炭大蛇', nameEn: 'Kurozumi Orochi', factions: ['faction-14'], firstArc: 'wano', importance: 7, description: '和之国将军，凯多长期盟友。' },
  { id: 'ashura-doji', name: '阿修罗童子', nameEn: 'Ashura Doji', factions: ['faction-14'], firstArc: 'wano', importance: 5, description: '赤鞘九侠之一，和之国强大战士。' },
  { id: 'denjiro', name: '传次郎', nameEn: 'Denjiro', factions: ['faction-14'], firstArc: 'wano', importance: 5, description: '赤鞘九侠之一，长期潜伏等待复仇。' },
  { id: 'kawamatsu', name: '河松', nameEn: 'Kawamatsu', factions: ['faction-14'], firstArc: 'wano', importance: 5, description: '赤鞘九侠之一，河童外形的武士。' },
  { id: 'izo', name: '以藏', nameEn: 'Izo', factions: ['faction-03', 'faction-14'], firstArc: 'wano', importance: 5, description: '白胡子海贼团队长之一，出身和之国。' },
  { id: 'greenbull', name: '荒牧', nameEn: 'Ryokugyu', factions: ['faction-02'], firstArc: 'wano', importance: 8, description: '海军大将，代号绿牛。' },
  { id: 'vegapunk', name: '贝加庞克', nameEn: 'Vegapunk', factions: ['faction-16'], firstArc: 'egghead', importance: 9, description: '世界顶级科学家，蛋头岛篇核心人物。' },
  { id: 'shaka', name: '释迦', nameEn: 'Shaka', factions: ['faction-16'], firstArc: 'egghead', importance: 5, description: '贝加庞克卫星之一，代表正义。' },
  { id: 'lilith', name: '莉莉丝', nameEn: 'Lilith', factions: ['faction-16'], firstArc: 'egghead', importance: 5, description: '贝加庞克卫星之一，代表邪恶。' },
  { id: 'edison', name: '爱迪生', nameEn: 'Edison', factions: ['faction-16'], firstArc: 'egghead', importance: 4, description: '贝加庞克卫星之一，代表想法。' },
  { id: 'pythagoras', name: '毕达哥拉斯', nameEn: 'Pythagoras', factions: ['faction-16'], firstArc: 'egghead', importance: 4, description: '贝加庞克卫星之一，负责智慧相关工作。' },
  { id: 'atlas', name: '阿特拉斯', nameEn: 'Atlas', factions: ['faction-16'], firstArc: 'egghead', importance: 5, description: '贝加庞克卫星之一，代表暴力。' },
  { id: 'york', name: '约克', nameEn: 'York', factions: ['faction-16'], firstArc: 'egghead', importance: 6, description: '贝加庞克卫星之一，代表欲望。' },
  { id: 'stussy', name: '斯图西', nameEn: 'Stussy', factions: ['faction-17'], firstArc: 'whole-cake', importance: 6, description: 'CP0成员，蛋头岛篇揭露更复杂身份。' },
  { id: 'sentomaru', name: '战桃丸', nameEn: 'Sentomaru', factions: ['faction-02'], firstArc: 'sabaody', importance: 5, description: '科学部队成员，贝加庞克相关护卫。' },
];

const RELATION_GROUPS: RelationGroup[] = [
  { ids: ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook', 'jinbe'], type: 'crew', label: '草帽一伙同船伙伴', sinceArc: 'romance-dawn' },
  { ids: ['roger', 'rayleigh', 'oden', 'shanks', 'buggy'], type: 'crew', label: '罗杰海贼团成员', sinceArc: 'romance-dawn' },
  { ids: ['whitebeard', 'marco', 'jozu', 'ace', 'izo', 'oden'], type: 'crew', label: '白胡子海贼团同伴', sinceArc: 'marineford' },
  { ids: ['shanks', 'beckman', 'yasopp'], type: 'crew', label: '红发海贼团同伴', sinceArc: 'romance-dawn' },
  { ids: ['akainu', 'aokiji', 'kizaru', 'fujitora', 'greenbull', 'garp', 'sengoku', 'smoker', 'tashigi', 'koby', 'helmeppo', 'kong', 'sentomaru'], type: 'ally', label: '海军体系同僚', sinceArc: 'romance-dawn' },
  { ids: ['dragon', 'sabo', 'ivankov', 'kuma', 'koala'], type: 'crew', label: '革命军同伴', sinceArc: 'marineford' },
  { ids: ['imu', 'saturn', 'mars', 'warcury', 'nusjuro', 'jupiter'], type: 'ally', label: '世界政府最高权力体系', sinceArc: 'egghead' },
  { ids: ['lucci', 'kaku', 'kalifa', 'blueno', 'jabra', 'spandam', 'stussy'], type: 'ally', label: 'CP机关相关成员', sinceArc: 'enies-lobby' },
  { ids: ['vivi', 'cobra', 'pell', 'igaram', 'kohza'], type: 'ally', label: '阿拉巴斯坦王国阵营', sinceArc: 'alabasta' },
  { ids: ['crocodile', 'mr-1-daz-bones', 'mr-2-bon-clay', 'mr-3-galdino'], type: 'ally', label: '巴洛克工作社相关成员', sinceArc: 'alabasta' },
  { ids: ['doflamingo', 'vergo', 'monet', 'sugar', 'senor-pink', 'trebol', 'pica', 'diamante', 'corazon'], type: 'ally', label: '唐吉诃德家族相关成员', sinceArc: 'dressrosa' },
  { ids: ['riku', 'viola', 'rebecca', 'kyros', 'leo', 'cavendish', 'bartolomeo', 'sai'], type: 'ally', label: '德雷斯罗萨解放同盟', sinceArc: 'dressrosa' },
  { ids: ['bigmom', 'katakuri', 'perospero', 'cracker', 'smoothie', 'oven', 'daifuku', 'pudding'], type: 'family', label: '夏洛特家族成员', sinceArc: 'whole-cake' },
  { ids: ['kaido', 'king', 'queen', 'jack', 'x-drake', 'apoo', 'hawkins', 'orochi'], type: 'ally', label: '百兽海贼团及和之国盟友', sinceArc: 'wano' },
  { ids: ['oden', 'momonosuke', 'hiyori', 'toki', 'kinemon', 'kanjuro', 'raizo', 'inuarashi', 'nekomamushi', 'ashura-doji', 'denjiro', 'kawamatsu', 'izo'], type: 'ally', label: '光月家与赤鞘阵营', sinceArc: 'wano' },
  { ids: ['law', 'bepo'], type: 'crew', label: '红心海贼团同伴', sinceArc: 'sabaody' },
  { ids: ['kid', 'killer'], type: 'crew', label: '基德海贼团同伴', sinceArc: 'sabaody' },
  { ids: ['blackbeard', 'shiryu', 'aokiji'], type: 'crew', label: '黑胡子海贼团相关成员', sinceArc: 'marineford' },
  { ids: ['vegapunk', 'shaka', 'lilith', 'edison', 'pythagoras', 'atlas', 'york', 'sentomaru'], type: 'ally', label: '蛋头岛科学阵营', sinceArc: 'egghead' },
  { ids: ['arlong', 'hatchan', 'hody-jones', 'fisher-tiger', 'jinbe'], type: 'ally', label: '鱼人族与太阳海贼团相关人物', sinceArc: 'fishman-island' },
  { ids: ['moria', 'perona', 'hogback'], type: 'ally', label: '恐怖三桅帆船相关成员', sinceArc: 'thriller-bark' },
  { ids: ['enel', 'wyper', 'gan-fall', 'noland', 'kalgara'], type: 'ally', label: '空岛篇核心关联人物', sinceArc: 'skypiea' },
  { ids: ['law', 'kid', 'killer', 'bonney', 'bege', 'x-drake', 'apoo', 'hawkins'], type: 'rival', label: '最恶世代同期竞争者', sinceArc: 'sabaody' },
  { ids: ['luffy', 'alvida', 'kuro', 'don-krieg', 'arlong'], type: 'enemy', label: '东海篇直接敌对', sinceArc: 'romance-dawn' },
  { ids: ['luffy', 'camie', 'hatchan', 'duval', 'rayleigh'], type: 'ally', label: '香波地群岛协同行动', sinceArc: 'sabaody' },
  { ids: ['franky', 'tom', 'iceburg', 'paulie', 'kokoro'], type: 'ally', label: '水之都造船师关联', sinceArc: 'enies-lobby' },
  { ids: ['luffy', 'law', 'smoker', 'tashigi', 'caesar-clown', 'monet', 'vergo', 'kinemon', 'momonosuke'], type: 'ally', label: '庞克哈萨德事件关联', sinceArc: 'punk-hazard' },
  { ids: ['inuarashi', 'nekomamushi', 'carrot', 'pedro', 'raizo', 'kinemon'], type: 'ally', label: '佐乌与毛皮族关联', sinceArc: 'zou' },
  { ids: ['zoro', 'ryuma', 'moria', 'perona', 'hogback', 'brook'], type: 'ally', label: '恐怖三桅帆船事件关联', sinceArc: 'thriller-bark' },
  { ids: ['luffy', 'ace', 'tama', 'yamato', 'momonosuke'], type: 'ally', label: '和之国承诺与继承关联', sinceArc: 'wano' },
  { ids: ['chopper', 'hiriluk', 'kureha', 'dalton', 'wapol'], type: 'ally', label: '磁鼓岛事件关联', sinceArc: 'romance-dawn' },
];

const EXTRA_RELATIONS: Relation[] = [
  { source: 'zoro', target: 'kuina', type: 'rival', label: '童年剑术对手与誓言源头', sinceArc: 'romance-dawn' },
  { source: 'zoro', target: 'tashigi', type: 'rival', label: '外貌相似引发的剑士纠葛', sinceArc: 'romance-dawn' },
  { source: 'sanji', target: 'zeff', type: 'mentor', label: '料理与骑士道的恩师', sinceArc: 'romance-dawn' },
  { source: 'usopp', target: 'kaya', type: 'ally', label: '西罗布村时期的重要友人', sinceArc: 'romance-dawn' },
  { source: 'nami', target: 'arlong', type: 'enemy', label: '可可亚西村压迫者与被压迫者', sinceArc: 'romance-dawn' },
  { source: 'chopper', target: 'hiriluk', type: 'family', label: '精神上的父子', sinceArc: 'romance-dawn' },
  { source: 'chopper', target: 'kureha', type: 'mentor', label: '医学导师', sinceArc: 'romance-dawn' },
  { source: 'law', target: 'corazon', type: 'mentor', label: '改变罗命运的恩人', sinceArc: 'dressrosa' },
  { source: 'sanji', target: 'pudding', type: 'lover', label: '万国篇情感纠葛', sinceArc: 'whole-cake' },
  { source: 'momonosuke', target: 'hiyori', type: 'family', label: '光月兄妹', sinceArc: 'wano' },
  { source: 'oden', target: 'toki', type: 'lover', label: '夫妻', sinceArc: 'wano' },
  { source: 'oden', target: 'momonosuke', type: 'family', label: '父子', sinceArc: 'wano' },
  { source: 'oden', target: 'hiyori', type: 'family', label: '父女', sinceArc: 'wano' },
  { source: 'kaido', target: 'orochi', type: 'ally', label: '和之国长期统治同盟', sinceArc: 'wano' },
  { source: 'kaido', target: 'momonosuke', type: 'enemy', label: '光月家与百兽的核心敌对', sinceArc: 'wano' },
  { source: 'bigmom', target: 'pudding', type: 'family', label: '母女', sinceArc: 'whole-cake' },
  { source: 'neptune', target: 'fisher-tiger', type: 'ally', label: '鱼人族解放与王国关联', sinceArc: 'fishman-island' },
  { source: 'jinbe', target: 'fisher-tiger', type: 'mentor', label: '太阳海贼团的继承关系', sinceArc: 'fishman-island' },
  { source: 'koala', target: 'fisher-tiger', type: 'ally', label: '被太阳海贼团保护的少女', sinceArc: 'fishman-island' },
  { source: 'vegapunk', target: 'kizaru', type: 'ally', label: '科学部队与海军大将的旧识', sinceArc: 'egghead' },
  { source: 'vegapunk', target: 'bonney', type: 'ally', label: '围绕熊改造真相的关键关联', sinceArc: 'egghead' },
  { source: 'kuma', target: 'vegapunk', type: 'ally', label: '改造与记忆研究相关人物', sinceArc: 'egghead' },
  { source: 'saturn', target: 'vegapunk', type: 'enemy', label: '蛋头岛事件中的直接敌对', sinceArc: 'egghead' },
];

function relationKey(relation: Relation) {
  const pair = UNORDERED_TYPES.includes(relation.type)
    ? [relation.source, relation.target].sort().join('<->')
    : `${relation.source}->${relation.target}`;
  return `${relation.type}:${pair}`;
}

function toCharacter(seed: SeedCharacter): Character {
  return {
    id: seed.id,
    name: seed.name,
    nameEn: seed.nameEn,
    aliases: [seed.name, seed.nameEn, seed.id],
    factions: seed.factions,
    bounty: seed.bounty ?? null,
    fruit: seed.fruit ?? null,
    haki: [],
    origin: seed.origin ?? null,
    firstArc: seed.firstArc,
    lastArc: null,
    status: seed.status ?? 'alive',
    importance: seed.importance,
    description: seed.description,
    bio: null,
    avatar: `/avatars/${seed.id}.webp`,
  };
}

function pairwiseRelations(group: RelationGroup, availableIds: Set<string>): Relation[] {
  const ids = group.ids.filter((id) => availableIds.has(id));
  const relations: Relation[] = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      relations.push({
        source: ids[i],
        target: ids[j],
        type: group.type,
        label: group.label,
        sinceArc: group.sinceArc,
      });
    }
  }
  return relations;
}

async function main() {
  const data = await loadProjectData();
  const existingIds = new Set(data.characters.map((character) => character.id));
  const neededCharacters = Math.max(0, TARGET_CHARACTERS - data.characters.length);
  const charactersToAdd = SEED_CHARACTERS
    .filter((seed) => !existingIds.has(seed.id))
    .slice(0, neededCharacters)
    .map(toCharacter);

  for (const character of charactersToAdd) {
    await fs.writeFile(path.join(CHARACTERS_DIR, `${character.id}.json`), `${JSON.stringify(character, null, 2)}\n`, 'utf8');
    existingIds.add(character.id);
  }

  const relationKeys = new Set(data.relations.map(relationKey));
  const relations = [...data.relations];
  const relationCandidates = [
    ...EXTRA_RELATIONS,
    ...RELATION_GROUPS.flatMap((group) => pairwiseRelations(group, existingIds)),
  ];

  for (const relation of relationCandidates) {
    if (!existingIds.has(relation.source) || !existingIds.has(relation.target)) continue;
    const key = relationKey(relation);
    if (relationKeys.has(key)) continue;
    relations.push(relation);
    relationKeys.add(key);
  }

  await fs.writeFile(RELATIONS_PATH, `${JSON.stringify(relations, null, 2)}\n`, 'utf8');
  await writeDataIndex();

  const nextData = await loadProjectData();
  const result = validateProjectData(nextData);
  if (result.errors.length > 0) {
    throw new Error(result.errors.join('\n'));
  }

  console.log(JSON.stringify({
    addedCharacters: charactersToAdd.length,
    totalCharacters: nextData.characters.length,
    totalRelations: nextData.relations.length,
  }, null, 2));
}

await main();
