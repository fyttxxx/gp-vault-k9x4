// 全球 16 国 48 个真实多级联赛金字塔、逐队校准真实实力值、分国家青训联赛与大洲杯赛对手池
// 供球员模式青训/B队/逐级升降级、私人俱乐部「创立/收购/更名/经济模拟」与 FM 主帅模式共用。

export const COUNTRY_PYRAMIDS = [
  {
    country: '英格兰', flag: '英格兰', region: '欧洲', nameBank: 'EN',
    domesticCup: '足总杯', superCup: '社区盾', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['nl_ns', 'national_league', 'league2', 'league1', 'championship', 'epl'], // 6级：英南北→英议联→英乙→英甲→英冠→英超
    foundCost: 1200000,
    bTeamPool: 'league1',
  },
  {
    country: '西班牙', flag: '西班牙', region: '欧洲', nameBank: 'ES',
    domesticCup: '国王杯', superCup: '西超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['segunda_rfef', 'primera_rfef', 'segunda', 'laliga'], // 4级：西协乙→西协甲→西乙→西甲
    foundCost: 2600000,
    bTeamPool: 'primera_rfef',
  },
  {
    country: '德国', flag: '德国', region: '欧洲', nameBank: 'DE',
    domesticCup: '德国杯', superCup: '德超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['regionalliga', 'liga3', 'bundesliga2', 'bundesliga'], // 4级：德地区→德丙→德乙→德甲
    foundCost: 2500000,
    bTeamPool: 'liga3',
  },
  {
    country: '意大利', flag: '意大利', region: '欧洲', nameBank: 'IT',
    domesticCup: '意杯', superCup: '意超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['seried', 'seriec', 'serieb', 'seriea'], // 4级：意丁→意丙→意乙→意甲
    foundCost: 2200000,
    bTeamPool: 'seriec',
  },
  {
    country: '法国', flag: '法国', region: '欧洲', nameBank: 'FR',
    domesticCup: '法国杯', superCup: '法超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['national2', 'national1', 'ligue2', 'ligue1'], // 4级：法丁→法丙→法乙→法甲
    foundCost: 2000000,
    bTeamPool: 'national1',
  },
  {
    country: '中国', flag: '中国', region: '亚洲', nameBank: 'CN',
    domesticCup: '足协杯', superCup: '超级杯', continental: '亚冠精英', youthCup: '亚洲青冠',
    chain: ['cmcl', 'cl2', 'cl1', 'csl'], // 4级：中冠→中乙→中甲→中超
    foundCost: 1000000,
    bTeamPool: 'cl2',
  },
  {
    country: '日本', flag: '日本', region: '亚洲', nameBank: 'JP',
    domesticCup: '天皇杯', superCup: '日超杯', continental: '亚冠精英', youthCup: '亚洲青冠',
    chain: ['j3', 'j2', 'j1'], // 3级：J3→J2→J1
    foundCost: 2400000,
    bTeamPool: 'j3',
  },
  {
    country: '巴西', flag: '巴西', region: '南美', nameBank: 'BR',
    domesticCup: '巴西杯', superCup: '巴超杯', continental: '南美解放者杯', youthCup: '南美青年杯',
    chain: ['seriec_br', 'serieb_br', 'brasileirao'], // 3级：巴丙→巴乙→巴甲
    foundCost: 2400000,
    bTeamPool: 'seriec_br',
  },
  {
    country: '韩国', flag: '韩国', region: '亚洲', nameBank: 'KR',
    domesticCup: '韩国杯', superCup: '韩超杯', continental: '亚冠精英', youthCup: '亚洲青冠',
    chain: ['k2', 'k1'], // 2级：K2→K1
    foundCost: 3500000,
    bTeamPool: 'k2',
  },
  {
    country: '荷兰', flag: '荷兰', region: '欧洲', nameBank: 'NL',
    domesticCup: '荷兰杯', superCup: '克鲁伊夫盾', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['eerste', 'eredivisie'], // 2级：荷乙→荷甲
    foundCost: 5500000,
    bTeamPool: 'eerste',
  },
  {
    country: '葡萄牙', flag: '葡萄牙', region: '欧洲', nameBank: 'PT',
    domesticCup: '葡萄牙杯', superCup: '葡超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['liga2_pt', 'primeira'], // 2级：葡甲→葡超
    foundCost: 5200000,
    bTeamPool: 'liga2_pt',
  },
  {
    country: '土耳其', flag: '土耳其', region: '欧洲', nameBank: 'TR',
    domesticCup: '土耳其杯', superCup: '土超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['tff1', 'superlig'], // 2级：土甲→土超
    foundCost: 4800000,
    bTeamPool: 'tff1',
  },
  {
    country: '比利时', flag: '比利时', region: '欧洲', nameBank: 'FR',
    domesticCup: '比利时杯', superCup: '比超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['challenger_be', 'belgian'], // 2级：比乙→比甲
    foundCost: 5000000,
    bTeamPool: 'challenger_be',
  },
  {
    country: '苏格兰', flag: '苏格兰', region: '欧洲', nameBank: 'EN',
    domesticCup: '苏总杯', superCup: '苏超杯', continental: '欧冠', youthCup: '青年欧冠',
    chain: ['scot_champ', 'scottish'], // 2级：苏冠→苏超
    foundCost: 3000000,
    bTeamPool: 'scot_champ',
  },
  {
    country: '阿根廷', flag: '阿根廷', region: '南美', nameBank: 'AR',
    domesticCup: '阿根廷杯', superCup: '阿超杯', continental: '南美解放者杯', youthCup: '南美青年杯',
    chain: ['primera_nac', 'argentina'], // 2级：阿乙→阿甲
    foundCost: 3800000,
    bTeamPool: 'primera_nac',
  },
  {
    country: '沙特', flag: '沙特阿拉伯', region: '亚洲', nameBank: 'SA',
    domesticCup: '沙特国王杯', superCup: '沙超杯', continental: '亚冠精英', youthCup: '亚洲青冠',
    chain: ['saudi_d1', 'saudi'], // 2级：沙甲→沙特联
    foundCost: 4500000,
    bTeamPool: 'saudi_d1',
  },
];

// 每个低/中级别俱乐部逐队标注基于真实战力校准的 str（绝不再全同分克隆体或误撞豪门！）
export const EXTRA_REAL_LEAGUE_POOLS = {
  // ===== 英格兰第 3 / 4 / 5 / 6 级 =====
  league1: [
    { name: '伯明翰', short: '伯明', str: 69 }, { name: '雷克瑟姆', short: '雷克', str: 68 },
    { name: '哈德斯菲尔德', short: '哈镇', str: 67 }, { name: '博尔顿', short: '博尔', str: 67 },
    { name: '查尔顿', short: '查尔', str: 66 }, { name: '威科姆', short: '威科', str: 66 },
    { name: '雷丁', short: '雷丁', str: 65 }, { name: '维冈竞技', short: '维冈', str: 64 },
    { name: '布莱克浦', short: '黑池', str: 65 }, { name: '罗瑟汉姆', short: '罗瑟', str: 65 },
    { name: '彼得堡联', short: '彼得', str: 64 }, { name: '巴恩斯利', short: '巴恩', str: 65 },
    { name: '布里斯托尔流浪', short: '布流', str: 62 }, { name: '斯托克波特', short: '斯港', str: 65 },
    { name: '埃克塞特城', short: '埃克', str: 62 }, { name: '莱顿东方', short: '莱顿', str: 63 },
    { name: '林肯城', short: '林肯', str: 63 }, { name: '北安普顿', short: '北安', str: 61 },
  ],
  league2: [
    { name: '沃尔索尔', short: '沃尔', str: 61 }, { name: '布拉德福德', short: '布拉', str: 61 },
    { name: '唐卡斯特', short: '唐卡', str: 60 }, { name: '维尔港', short: '维尔', str: 60 },
    { name: 'AFC温布尔登', short: '温网', str: 60 }, { name: '诺茨郡', short: '诺茨', str: 60 },
    { name: '切斯特菲尔德', short: '切斯', str: 59 }, { name: '索尔福德城', short: '索尔', str: 59 },
    { name: '米尔顿凯恩斯', short: '米凯', str: 59 }, { name: '克鲁', short: '克鲁', str: 58 },
    { name: '弗利特伍德', short: '弗利', str: 58 }, { name: '科尔切斯特', short: '科尔', str: 57 },
    { name: '卡莱尔联', short: '卡莱', str: 57 }, { name: '格林斯比', short: '格林', str: 57 },
    { name: '吉灵汉姆', short: '吉灵', str: 58 }, { name: '阿克灵顿', short: '阿克', str: 56 },
    { name: '斯温登', short: '斯温', str: 56 }, { name: '巴罗', short: '巴罗', str: 55 },
  ],
  national_league: [
    { name: '巴尼特', short: '巴尼', str: 55 }, { name: '约克城', short: '约克', str: 54 },
    { name: '格兰森林流浪', short: '格森', str: 54 }, { name: '奥尔德姆', short: '奥尔', str: 54 },
    { name: '盖茨黑德', short: '盖茨', str: 53 }, { name: '哈利法克斯', short: '哈法', str: 53 },
    { name: '罗奇代尔', short: '罗奇', str: 53 }, { name: '南安德联', short: '南安', str: 53 },
    { name: '伊斯特利', short: '伊斯', str: 52 }, { name: '阿尔特灵厄姆', short: '阿尔', str: 52 },
    { name: '沃金', short: '沃金', str: 51 }, { name: '哈特尔浦', short: '哈特', str: 52 },
    { name: '萨顿联', short: '萨顿', str: 52 }, { name: '达根汉姆', short: '达根', str: 51 },
    { name: '梅登黑德', short: '梅登', str: 50 }, { name: '伊奥维尔', short: '伊奥', str: 51 },
  ],
  nl_ns: [
    { name: '斯坎索普', short: '斯坎', str: 50 }, { name: '基德明斯特', short: '基德', str: 49 },
    { name: '托基联', short: '托基', str: 49 }, { name: '博勒姆伍德', short: '博勒', str: 49 },
    { name: '多金流浪', short: '多金', str: 48 }, { name: '巴斯城', short: '巴斯', str: 48 },
    { name: '切斯特', short: '切斯', str: 48 }, { name: '赫里福德', short: '赫里', str: 47 },
    { name: '南港', short: '南港', str: 47 }, { name: '达林顿', short: '达林', str: 47 },
    { name: '柯尔比', short: '柯尔', str: 46 }, { name: '法恩伯勒', short: '法恩', str: 46 },
    { name: '韦斯顿', short: '韦斯', str: 45 }, { name: '汉普顿', short: '汉普', str: 45 },
    { name: '斯劳镇', short: '斯劳', str: 45 }, { name: '威林联', short: '威林', str: 44 },
  ],
  // ===== 西班牙第 3 / 4 级 =====
  primera_rfef: [
    { name: 'FC安道尔', short: '安道', str: 65 }, { name: '庞费拉迪纳', short: '庞费', str: 64 },
    { name: '塔拉戈纳', short: '塔拉', str: 64 }, { name: '大力神', short: '大力', str: 63 },
    { name: '穆尔西亚', short: '穆尔', str: 63 }, { name: '伊比萨', short: '伊比', str: 64 },
    { name: '萨瓦德尔', short: '萨瓦', str: 62 }, { name: '韦尔瓦', short: '韦尔', str: 62 },
    { name: '阿尔科孔', short: '阿孔', str: 63 }, { name: '卢戈', short: '卢戈', str: 62 },
    { name: '洛格罗涅斯', short: '洛格', str: 61 }, { name: '巴达霍斯', short: '巴达', str: 60 },
    { name: '阿尔赫西拉斯', short: '阿西', str: 61 }, { name: '阿莫雷比埃塔', short: '阿莫', str: 62 },
    { name: '文化莱昂内萨', short: '莱昂', str: 64 }, { name: '梅里达', short: '梅里', str: 60 },
  ],
  segunda_rfef: [
    { name: '努曼西亚', short: '努曼', str: 59 }, { name: '庞特维德拉', short: '庞特', str: 58 },
    { name: '阿维莱斯', short: '阿维', str: 57 }, { name: '欧罗巴', short: '欧罗', str: 57 },
    { name: '桑特安德鲁', short: '桑特', str: 56 }, { name: '拉科鲁尼亚B', short: '拉B', str: 56 },
    { name: '阿尔梅里亚B', short: '阿B', str: 56 }, { name: '卡塞雷尼奥', short: '卡塞', str: 56 },
    { name: '瓜达拉哈拉西', short: '瓜拉', str: 55 }, { name: '塔拉维拉', short: '塔拉', str: 55 },
    { name: '利纳雷斯', short: '利纳', str: 55 }, { name: '萨拉曼卡', short: '萨拉', str: 56 },
    { name: '巴列阿雷斯', short: '巴列', str: 55 }, { name: '特鲁埃尔', short: '特鲁', str: 54 },
    { name: '科米利亚', short: '科米', str: 53 }, { name: '兰格雷奥', short: '兰格', str: 53 },
  ],
  // ===== 德国第 3 / 4 级 =====
  liga3: [
    { name: '德累斯顿迪纳摩', short: '德累', str: 65 }, { name: '比勒费尔德', short: '比勒', str: 64 },
    { name: '罗斯托克', short: '罗斯', str: 64 }, { name: '慕尼黑1860', short: '1860', str: 63 },
    { name: '因戈尔施塔特', short: '因戈', str: 63 }, { name: '萨尔布吕肯', short: '萨尔', str: 63 },
    { name: '韦恩威斯巴登', short: '韦恩', str: 62 }, { name: '奥斯纳布吕克', short: '奥斯', str: 62 },
    { name: '红白艾森', short: '艾森', str: 61 }, { name: '科特布斯', short: '科特', str: 61 },
    { name: '瓦尔德霍夫曼海姆', short: '曼海', str: 60 }, { name: '奥厄', short: '奥厄', str: 61 },
    { name: '维多利亚科隆', short: '维科', str: 60 }, { name: '费尔', short: '费尔', str: 59 },
    { name: '亚琛', short: '亚琛', str: 60 }, { name: '翁特哈兴', short: '翁特', str: 58 },
  ],
  regionalliga: [
    { name: '杜伊斯堡', short: '杜伊', str: 58 }, { name: '奥芬巴赫踢球者', short: '奥芬', str: 57 },
    { name: '施魏因富特', short: '施魏', str: 56 }, { name: '吕贝克', short: '吕贝', str: 56 },
    { name: '维尔茨堡', short: '维尔', str: 56 }, { name: '梅彭', short: '梅彭', str: 56 },
    { name: '奥伯豪森', short: '奥伯', str: 55 }, { name: '耶拿', short: '耶拿', str: 56 },
    { name: '洛克莱比锡', short: '洛莱', str: 55 }, { name: '埃尔福特', short: '埃尔', str: 55 },
    { name: '施泰因巴赫', short: '施泰', str: 54 }, { name: '巴贝斯堡', short: '巴贝', str: 54 },
    { name: '洪堡', short: '洪堡', str: 55 }, { name: '哈费尔泽', short: '哈费', str: 53 },
    { name: '茨维考', short: '茨维', str: 54 }, { name: '格雷夫斯瓦尔德', short: '格雷', str: 53 },
  ],
  // ===== 意大利第 3 / 4 级 =====
  seriec: [
    { name: '维琴察', short: '维琴', str: 63 }, { name: '帕多瓦', short: '帕多', str: 63 },
    { name: '贝内文托', short: '贝内', str: 62 }, { name: '阿韦利诺', short: '阿韦', str: 62 },
    { name: '佩斯卡拉', short: '佩斯', str: 62 }, { name: '卡塔尼亚', short: '卡塔', str: 62 },
    { name: '佩鲁贾', short: '佩鲁', str: 61 }, { name: '斯帕尔', short: '斯帕', str: 60 },
    { name: '特里埃斯蒂纳', short: '特里', str: 60 }, { name: '克罗托内', short: '克罗', str: 60 },
    { name: '恩特拉', short: '恩特', str: 60 }, { name: '阿斯科利', short: '阿斯', str: 60 },
    { name: '福贾', short: '福贾', str: 59 }, { name: '阿雷佐', short: '阿雷', str: 59 },
    { name: '诺瓦拉', short: '诺瓦', str: 58 }, { name: '莱科', short: '莱科', str: 58 },
  ],
  seried: [
    { name: '利沃诺', short: '利沃', str: 56 }, { name: '雷吉纳', short: '雷吉', str: 56 },
    { name: '皮亚琴察', short: '皮亚', str: 55 }, { name: '西耶纳', short: '西耶', str: 55 },
    { name: '拉文纳', short: '拉文', str: 55 }, { name: '安科纳', short: '安科', str: 54 },
    { name: '福尔利', short: '福尔', str: 54 }, { name: '格罗塞托', short: '格罗', str: 54 },
    { name: '圣贝内德托', short: '圣贝', str: 54 }, { name: '西拉库萨', short: '西拉', str: 53 },
    { name: '特拉帕尼', short: '特拉', str: 55 }, { name: '特雷维索', short: '特雷', str: 53 },
    { name: '普拉托', short: '普拉', str: 52 }, { name: '诺切里纳', short: '诺切', str: 53 },
    { name: '科莫B', short: '科B', str: 52 }, { name: '瓦雷泽', short: '瓦雷', str: 52 },
  ],
  // ===== 法国第 3 / 4 级 =====
  national1: [
    { name: '南锡', short: '南锡', str: 63 }, { name: '第戎', short: '第戎', str: 62 },
    { name: '索肖', short: '索肖', str: 62 }, { name: '瓦朗谢讷', short: '瓦朗', str: 62 },
    { name: '勒芒', short: '勒芒', str: 61 }, { name: '奥尔良', short: '奥尔', str: 60 },
    { name: '鲁昂', short: '鲁昂', str: 60 }, { name: '尼姆', short: '尼姆', str: 60 },
    { name: '孔卡诺', short: '孔卡', str: 59 }, { name: '奎维利', short: '奎维', str: 59 },
    { name: '布洛涅', short: '布洛', str: 59 }, { name: '凡尔赛', short: '凡尔', str: 58 },
    { name: '沙托鲁', short: '沙托', str: 58 }, { name: '维勒弗朗什', short: '维勒', str: 58 },
    { name: '欧巴涅', short: '欧巴', str: 57 }, { name: '巴黎13竞技', short: '巴13', str: 56 },
  ],
  national2: [
    { name: '戛纳', short: '戛纳', str: 55 }, { name: '波尔多', short: '波尔', str: 56 },
    { name: '圣马洛', short: '圣马', str: 54 }, { name: '色当', short: '色当', str: 54 },
    { name: '弗雷瑞斯', short: '弗雷', str: 53 }, { name: '科洛米耶', short: '科洛', str: 53 },
    { name: '安古莱姆', short: '安古', str: 53 }, { name: '布洛伊斯', short: '布洛', str: 52 },
    { name: '布尔日', short: '布尔', str: 52 }, { name: '桑德利斯', short: '桑德', str: 52 },
    { name: '格拉塞', short: '格拉', str: 52 }, { name: '阿夫朗什', short: '阿夫', str: 53 },
    { name: '埃皮纳勒', short: '埃皮', str: 53 }, { name: '穆林斯', short: '穆林', str: 51 },
    { name: '勒皮', short: '勒皮', str: 54 }, { name: '拉沙特尔', short: '拉沙', str: 50 },
  ],
  // ===== 中国第 3 / 4 级（中乙 / 中冠） =====
  cl2: [
    { name: '广东广州豹', short: '广州豹', str: 58 }, { name: '陕西联合', short: '陕西', str: 57 },
    { name: '大连鲲城', short: '鲲城', str: 56 }, { name: '深圳青年人', short: '深青', str: 55 },
    { name: '廊坊荣耀之城', short: '廊坊', str: 55 }, { name: '贵州筑城竞技', short: '贵州', str: 54 },
    { name: '湖南湘涛', short: '湘涛', str: 54 }, { name: '成都蓉城B', short: '蓉B', str: 52 },
    { name: '山东泰山B', short: '泰B', str: 53 }, { name: '上海海港B', short: '港B', str: 52 },
    { name: '湖北青年星', short: '鄂青', str: 51 }, { name: '赣州瑞狮', short: '赣州', str: 51 },
    { name: '西安崇德荣海', short: '西安', str: 50 }, { name: '泰安天贶', short: '泰安', str: 50 },
    { name: '泉州亚新', short: '泉州', str: 49 }, { name: '北京理工', short: '北理', str: 48 },
  ],
  cmcl: [
    { name: '广州安华', short: '安华', str: 49 }, { name: '厦门壹零贰陆', short: '厦门', str: 49 },
    { name: '上海赛更达', short: '赛更', str: 48 }, { name: '新疆雪域天成', short: '新疆', str: 48 },
    { name: '长春喜都', short: '喜都', str: 48 }, { name: '曲靖宜步', short: '曲靖', str: 47 },
    { name: '深圳二零二八', short: '2028', str: 49 }, { name: '广东铭途', short: '铭途', str: 48 },
    { name: '山西太理毅大', short: '太理', str: 46 }, { name: '江苏南房东晟', short: '南房', str: 47 },
    { name: '南京铁虎', short: '铁虎', str: 46 }, { name: '淄博大齐', short: '大齐', str: 46 },
    { name: '青海昆仑', short: '昆仑', str: 45 }, { name: '武汉小马过河', short: '小马', str: 45 },
    { name: '杭州钱唐', short: '钱唐', str: 47 }, { name: '宁波海曙', short: '海曙', str: 44 },
  ],
  // ===== 日本（J1 / J2 / J3） =====
  j1: [
    { name: '神户胜利船', short: '神户', str: 73 }, { name: '横滨水手', short: '横滨', str: 73 },
    { name: '川崎前锋', short: '川崎', str: 72 }, { name: '广岛三箭', short: '广岛', str: 73 },
    { name: '浦和红钻', short: '浦和', str: 72 }, { name: '鹿岛鹿角', short: '鹿岛', str: 72 },
    { name: '大阪樱花', short: '樱花', str: 71 }, { name: '町田泽维亚', short: '町田', str: 71 },
    { name: '大阪钢巴', short: '钢巴', str: 70 }, { name: 'FC东京', short: '东FC', str: 70 },
    { name: '名古屋鲸八', short: '名古', str: 70 }, { name: '柏太阳神', short: '柏太', str: 69 },
    { name: '东京绿茵', short: '绿茵', str: 68 }, { name: '京都不死鸟', short: '京都', str: 68 },
    { name: '福冈黄蜂', short: '福冈', str: 68 }, { name: '新潟天鹅', short: '新潟', str: 67 },
    { name: '湘南海洋', short: '湘南', str: 67 }, { name: '清水心跳', short: '清水', str: 68 },
  ],
  j2: [
    { name: '长崎成功丸', short: '长崎', str: 66 }, { name: '磐田喜悦', short: '磐田', str: 65 },
    { name: '仙台七夕', short: '仙台', str: 64 }, { name: '山形山神', short: '山形', str: 64 },
    { name: '千叶市原', short: '千叶', str: 63 }, { name: '大宫松鼠', short: '大宫', str: 63 },
    { name: '甲府风林', short: '甲府', str: 63 }, { name: '德岛漩涡', short: '德岛', str: 62 },
    { name: '大分三神', short: '大分', str: 62 }, { name: '水户蜀葵', short: '水户', str: 61 },
    { name: '熊本深红', short: '熊本', str: 61 }, { name: '山口雷诺法', short: '山口', str: 60 },
    { name: '秋田闪电', short: '秋田', str: 60 }, { name: '爱媛FC', short: '爱媛', str: 60 },
    { name: '藤枝MYFC', short: '藤枝', str: 59 }, { name: '磐城FC', short: '磐城', str: 60 },
  ],
  j3: [
    { name: '松本山雅', short: '松本', str: 58 }, { name: '金泽萨维根', short: '金泽', str: 57 },
    { name: '北九州向日葵', short: '北九', str: 57 }, { name: 'FC大阪', short: 'F大', str: 56 },
    { name: 'FC琉球', short: '琉球', str: 56 }, { name: '岐阜FC', short: '岐阜', str: 56 },
    { name: '富山胜利', short: '富山', str: 57 }, { name: '相模原SC', short: '相模', str: 55 },
    { name: '鸟取飞翔', short: '鸟取', str: 55 }, { name: '福岛联', short: '福岛', str: 54 },
    { name: '长野帕塞罗', short: '长野', str: 54 }, { name: '沼津青蓝', short: '沼津', str: 54 },
    { name: '赞岐釜玉海', short: '赞岐', str: 53 }, { name: '盛冈仙鹤', short: '盛冈', str: 53 },
    { name: '八户于南乡', short: '八户', str: 53 }, { name: '宫崎棒牛鸟', short: '宫崎', str: 52 },
  ],
  // ===== 韩国（K1 / K2） =====
  k1: [
    { name: '蔚山HD', short: '蔚山', str: 72 }, { name: '全北现代', short: '全北', str: 71 },
    { name: '浦项铁人', short: '浦项', str: 70 }, { name: '首尔FC', short: '首尔', str: 70 },
    { name: '江原FC', short: '江原', str: 69 }, { name: '金泉尚武', short: '金泉', str: 69 },
    { name: '光州FC', short: '光州', str: 68 }, { name: '大田市民', short: '大田', str: 67 },
    { name: '济州联', short: '济州', str: 67 }, { name: '大邱FC', short: '大邱', str: 67 },
    { name: '水原FC', short: '水FC', str: 66 }, { name: '安养FC', short: '安养', str: 65 },
  ],
  k2: [
    { name: '水原三星', short: '水三', str: 64 }, { name: '仁川联', short: '仁川', str: 64 },
    { name: '釜山偶像', short: '釜山', str: 62 }, { name: '首尔衣恋', short: '衣恋', str: 62 },
    { name: '全南天龙', short: '全南', str: 61 }, { name: '忠南牙山', short: '牙山', str: 61 },
    { name: '富川FC', short: '富川', str: 60 }, { name: '城南FC', short: '城南', str: 60 },
    { name: '金浦市民', short: '金浦', str: 59 }, { name: '安山绿人', short: '安山', str: 57 },
    { name: '天安城', short: '天安', str: 57 }, { name: '庆南FC', short: '庆南', str: 59 },
  ],
  // ===== 荷兰（荷甲 / 荷乙） =====
  eredivisie: [
    { name: '埃因霍温', short: 'PSV', str: 79 }, { name: '阿贾克斯', short: '阿贾', str: 77 },
    { name: '费耶诺德', short: '费耶', str: 77 }, { name: '阿尔克马尔', short: 'AZ', str: 75 },
    { name: '特温特', short: '特温', str: 74 }, { name: '乌得勒支', short: '乌得', str: 72 },
    { name: '海伦芬', short: '海伦', str: 70 }, { name: '鹿特丹斯巴达', short: '斯巴', str: 70 },
    { name: '前进之鹰', short: '前鹰', str: 70 }, { name: '奈梅亨', short: 'NEC', str: 70 },
    { name: '福图纳锡塔德', short: '福图', str: 68 }, { name: '兹沃勒', short: '兹沃', str: 68 },
    { name: '赫拉克勒斯', short: '赫拉', str: 67 }, { name: '布雷达', short: 'NAC', str: 67 },
    { name: '格罗宁根', short: '格罗', str: 68 }, { name: '威廉二世', short: '威廉', str: 67 },
  ],
  eerste: [
    { name: '坎布尔', short: '坎布', str: 66 }, { name: '海牙', short: '海牙', str: 65 },
    { name: '福伦丹', short: '福伦', str: 66 }, { name: '埃克塞尔西奥', short: '埃克', str: 65 },
    { name: '格拉夫夏普', short: '格拉', str: 65 }, { name: '维特斯', short: '维特', str: 64 },
    { name: '多德勒支', short: '多德', str: 63 }, { name: '埃门', short: '埃门', str: 64 },
    { name: '芬洛', short: '芬洛', str: 62 }, { name: '罗达JC', short: '罗达', str: 63 },
    { name: '登博思', short: '登博', str: 61 }, { name: '特尔斯达', short: '特尔', str: 61 },
    { name: '埃因霍温FC', short: '埃FC', str: 61 }, { name: '马斯特里赫特', short: 'MVV', str: 60 },
    { name: '赫尔蒙德', short: '赫尔', str: 60 }, { name: '奥斯', short: '奥斯', str: 59 },
  ],
  // ===== 葡萄牙（葡超 / 葡甲） =====
  primeira: [
    { name: '本菲卡', short: '本菲', str: 80 }, { name: '葡萄牙体育', short: '葡体', str: 80 },
    { name: '波尔图', short: '波尔', str: 79 }, { name: '布拉加', short: '布拉', str: 75 },
    { name: '吉马良斯', short: '吉马', str: 73 }, { name: '法马利康', short: '法马', str: 71 },
    { name: '里奥阿维', short: '里奥', str: 70 }, { name: '莫雷拉人', short: '莫雷', str: 70 },
    { name: '吉尔维森特', short: '吉尔', str: 70 }, { name: '埃斯托里尔', short: '埃斯', str: 69 },
    { name: '卡萨皮亚', short: '卡萨', str: 69 }, { name: '阿罗卡', short: '阿罗', str: 69 },
    { name: '圣克拉拉', short: '圣克', str: 69 }, { name: '博阿维斯塔', short: '博阿', str: 68 },
    { name: '法鲁人', short: '法鲁', str: 68 }, { name: '国民队', short: '国民', str: 67 },
  ],
  liga2_pt: [
    { name: '维泽拉', short: '维泽', str: 66 }, { name: '查韦斯', short: '查韦', str: 66 },
    { name: '波尔蒂芒人', short: '波尔蒂', str: 65 }, { name: '通德拉', short: '通德', str: 65 },
    { name: '马里蒂莫', short: '马里', str: 64 }, { name: '费雷拉', short: '费雷', str: 64 },
    { name: '莱里亚', short: '莱里', str: 63 }, { name: '维塞乌', short: '维塞', str: 63 },
    { name: '托伦斯', short: '托伦', str: 62 }, { name: '莱雄伊什', short: '莱雄', str: 62 },
    { name: '佩纳菲耶尔', short: '佩纳', str: 62 }, { name: '阿尔维卡', short: '阿维', str: 62 },
    { name: '费伦斯', short: '费伦', str: 61 }, { name: '马夫拉', short: '马夫', str: 60 },
    { name: '奥利维伦塞', short: '奥利', str: 59 }, { name: '阿卡德米卡', short: '阿卡', str: 60 },
  ],
  // ===== 土耳其 / 比利时 / 苏格兰（各 2 级） =====
  superlig: [
    { name: '加拉塔萨雷', short: '加拉塔', str: 78 }, { name: '费内巴切', short: '费内巴', str: 77 },
    { name: '贝西克塔斯', short: '贝西克', str: 75 }, { name: '特拉布宗体育', short: '特拉布', str: 73 },
    { name: '巴萨克赛尔', short: '巴萨克', str: 72 }, { name: '萨姆松体育', short: '萨姆松', str: 70 },
    { name: '埃尤普体育', short: '埃尤普', str: 69 }, { name: '哥兹塔比', short: '哥兹塔', str: 69 },
    { name: '安塔利亚体育', short: '安塔利', str: 68 }, { name: '卡斯帕萨', short: '卡斯帕', str: 68 },
    { name: '阿兰亚体育', short: '阿兰亚', str: 68 }, { name: '里泽体育', short: '里泽', str: 67 },
    { name: '科尼亚体育', short: '科尼亚', str: 67 }, { name: '锡瓦斯体育', short: '锡瓦斯', str: 67 },
    { name: '加济安泰普', short: '加济', str: 66 }, { name: '开塞利体育', short: '开塞利', str: 66 },
  ],
  tff1: [
    { name: '安卡拉古库', short: '安卡', str: 64 }, { name: '科贾埃利', short: '科贾', str: 64 },
    { name: '卡拉古姆鲁克', short: '卡拉古', str: 63 }, { name: '埃尔祖鲁姆', short: '埃尔祖', str: 62 },
    { name: '伊斯坦布尔体育', short: '伊斯体', str: 62 }, { name: '根克勒比利吉', short: '根克勒', str: 61 },
    { name: '萨卡里亚体育', short: '萨卡', str: 61 }, { name: '博卢体育', short: '博卢', str: 60 },
    { name: '马尼萨FK', short: '马尼萨', str: 60 }, { name: '阿达纳体育', short: '阿达纳', str: 59 },
    { name: '尤姆拉尼耶', short: '尤姆拉', str: 60 }, { name: '彭迪克体育', short: '彭迪克', str: 61 },
    { name: '班德尔马', short: '班德', str: 61 }, { name: '凯乔伦力量', short: '凯乔伦', str: 60 },
    { name: '乔鲁姆', short: '乔鲁姆', str: 60 }, { name: '尚勒乌尔法', short: '尚勒', str: 59 },
  ],
  belgian: [
    { name: '布鲁日', short: '布鲁日', str: 76 }, { name: '圣吉罗斯', short: '圣吉罗', str: 74 },
    { name: '安德莱赫特', short: '安德莱', str: 74 }, { name: '亨克', short: '亨克', str: 73 },
    { name: '根特', short: '根特', str: 72 }, { name: '安特卫普', short: '安特卫', str: 72 },
    { name: '色格拉布鲁日', short: '色格拉', str: 70 }, { name: '梅赫伦', short: '梅赫伦', str: 69 },
    { name: '标准列日', short: '标准列', str: 69 }, { name: '沙勒罗瓦', short: '沙勒罗', str: 68 },
    { name: '奥哈瓦里', short: '奥哈瓦', str: 67 }, { name: '圣图尔登', short: '圣图尔', str: 67 },
    { name: '维斯特洛', short: '维斯特', str: 68 }, { name: '登德尔', short: '登德尔', str: 65 },
    { name: '科特赖克', short: '科特赖', str: 65 }, { name: '比尔肖特', short: '比尔肖', str: 64 },
  ],
  challenger_be: [
    { name: '聚尔特瓦雷赫姆', short: '瓦雷赫', str: 64 }, { name: '莫伦贝克', short: '莫伦', str: 63 },
    { name: '欧本', short: '欧本', str: 62 }, { name: '洛默尔', short: '洛默尔', str: 62 },
    { name: '贝弗伦', short: '贝弗伦', str: 61 }, { name: '拉卢维耶尔', short: '拉卢维', str: 61 },
    { name: '帕特罗艾斯登', short: '帕特罗', str: 60 }, { name: '利亚斯', short: '利亚斯', str: 60 },
    { name: '列日RFC', short: '列日', str: 60 }, { name: '弗朗斯博朗', short: '弗朗斯', str: 59 },
    { name: '德恩泽', short: '德恩泽', str: 59 }, { name: '洛克伦', short: '洛克伦', str: 60 },
    { name: '萨兰', short: '萨兰', str: 58 }, { name: '达因泽', short: '达因泽', str: 58 },
  ],
  scottish: [
    { name: '凯尔特人', short: '凯尔特', str: 75 }, { name: '流浪者', short: '流浪者', str: 73 },
    { name: '阿伯丁', short: '阿伯丁', str: 68 }, { name: '哈茨', short: '哈茨', str: 68 },
    { name: '希伯尼安', short: '希伯尼', str: 67 }, { name: '邓迪联', short: '邓迪联', str: 66 },
    { name: '基尔马诺克', short: '基尔马', str: 66 }, { name: '马瑟韦尔', short: '马瑟韦', str: 65 },
    { name: '圣米伦', short: '圣米伦', str: 66 }, { name: '邓迪FC', short: '邓迪', str: 64 },
    { name: '罗斯郡', short: '罗斯郡', str: 63 }, { name: '圣约翰斯通', short: '圣约', str: 63 },
  ],
  scot_champ: [
    { name: '福尔柯克', short: '福尔柯', str: 61 }, { name: '利文斯顿', short: '利文斯', str: 61 },
    { name: '艾尔联', short: '艾尔联', str: 59 }, { name: '帕蒂克蓟', short: '帕蒂克', str: 59 },
    { name: '雷斯流浪', short: '雷斯', str: 59 }, { name: '邓弗姆林', short: '邓弗姆', str: 58 },
    { name: '莫顿', short: '莫顿', str: 58 }, { name: '女王公园苏', short: '女王苏', str: 58 },
    { name: '汉密尔顿', short: '汉密', str: 57 }, { name: '艾尔德里', short: '艾尔德', str: 56 },
    { name: '阿布罗斯', short: '阿布罗', str: 55 }, { name: '因弗内斯', short: '因弗内', str: 55 },
  ],
  // ===== 巴西（巴甲 / 巴乙 / 巴丙） =====
  brasileirao: [
    { name: '弗拉门戈', short: '弗拉', str: 79 }, { name: '帕尔梅拉斯', short: '帕尔', str: 78 },
    { name: '博塔弗戈', short: '博塔', str: 77 }, { name: '圣保罗', short: '圣保', str: 75 },
    { name: '科林蒂安', short: '科林', str: 75 }, { name: '巴西国际', short: '巴国', str: 75 },
    { name: '米内罗竞技', short: '米内', str: 75 }, { name: '弗鲁米嫩塞', short: '弗鲁', str: 74 },
    { name: '格雷米奥', short: '格雷', str: 74 }, { name: '克鲁塞罗', short: '克鲁', str: 74 },
    { name: '巴伊亚', short: '巴伊', str: 73 }, { name: '福塔莱萨', short: '福塔', str: 74 },
    { name: '达伽马', short: '伽马', str: 72 }, { name: '布拉甘蒂诺红牛', short: '红牛', str: 73 },
    { name: '巴拉纳竞技', short: '巴竞', str: 73 }, { name: '桑托斯', short: '桑托', str: 72 },
  ],
  serieb_br: [
    { name: '戈亚斯', short: '戈亚', str: 67 }, { name: '库里蒂巴', short: '库里', str: 67 },
    { name: '米拉索尔', short: '米拉', str: 66 }, { name: '累西腓体育', short: '累西', str: 66 },
    { name: '塞阿拉', short: '塞阿', str: 66 }, { name: '诺沃里桑蒂诺', short: '诺沃', str: 65 },
    { name: '美洲MG', short: '美MG', str: 65 }, { name: '阿瓦伊', short: '阿瓦', str: 64 },
    { name: '维拉诺瓦', short: '维拉', str: 63 }, { name: '庞特普雷塔', short: '庞特', str: 63 },
    { name: '沙佩科恩斯', short: '沙佩', str: 63 }, { name: 'CRB', short: 'CRB', str: 63 },
    { name: '帕桑杜', short: '帕桑', str: 62 }, { name: '瓜拉尼', short: '瓜拉', str: 62 },
    { name: '伊图阿诺', short: '伊图', str: 61 }, { name: '欧佩拉里奥', short: '欧佩', str: 62 },
  ],
  seriec_br: [
    { name: '沃尔塔雷东达', short: '沃尔塔', str: 59 }, { name: '阿特雷蒂克', short: '阿特雷', str: 58 },
    { name: '费罗维亚里亚', short: '费罗维', str: 58 }, { name: '雷莫', short: '雷莫', str: 58 },
    { name: '瑙蒂科', short: '瑙蒂科', str: 58 }, { name: '隆德里纳', short: '隆德', str: 57 },
    { name: '博塔弗戈PB', short: '博PB', str: 57 }, { name: '伊皮兰加', short: '伊皮兰', str: 57 },
    { name: 'CSA', short: 'CSA', str: 57 }, { name: 'ABC纳塔尔', short: 'ABC', str: 56 },
    { name: '菲盖伦斯', short: '菲盖', str: 56 }, { name: '圣贝尔纳多', short: '圣贝尔', str: 57 },
    { name: '汤本斯', short: '汤本斯', str: 56 }, { name: '卡希亚斯', short: '卡希亚', str: 55 },
    { name: '佛罗伦斯巴', short: '佛罗巴', str: 55 }, { name: '康菲安萨', short: '康菲', str: 54 },
  ],
  // ===== 阿根廷（阿甲 / 阿乙） =====
  argentina: [
    { name: '河床', short: '河床', str: 77 }, { name: '博卡青年', short: '博卡', str: 76 },
    { name: '竞技俱乐部', short: '竞技', str: 75 }, { name: '萨斯菲尔德', short: '萨斯', str: 74 },
    { name: '拉普拉塔大学生', short: '学生', str: 74 }, { name: '独立队', short: '独立', str: 73 },
    { name: '圣洛伦索', short: '圣洛', str: 73 }, { name: '塔勒瑞斯', short: '塔勒', str: 73 },
    { name: '罗萨里奥中央', short: '罗萨', str: 72 }, { name: '拉努斯', short: '拉努', str: 72 },
    { name: '飓风队', short: '飓风', str: 72 }, { name: '阿根廷青年人', short: '阿青', str: 71 },
    { name: '纽维尔老男孩', short: '纽维', str: 71 }, { name: '国防与司法', short: '国防', str: 71 },
    { name: '贝尔格拉诺', short: '贝尔', str: 70 }, { name: '班菲尔德', short: '班菲', str: 70 },
  ],
  primera_nac: [
    { name: '科隆竞技', short: '科隆', str: 65 }, { name: '圣马丁', short: '圣马', str: 64 },
    { name: '阿尔多西维', short: '阿尔', str: 64 }, { name: '基尔梅斯', short: '基尔', str: 63 },
    { name: '新芝加哥', short: '芝加', str: 63 }, { name: '阿特兰大', short: '阿特', str: 62 },
    { name: '查卡里塔', short: '查卡', str: 62 }, { name: '费罗', short: '费罗', str: 62 },
    { name: '帕特罗纳托', short: '帕特', str: 62 }, { name: '阿森纳萨兰迪', short: '萨兰', str: 61 },
    { name: '全男孩', short: '全男', str: 61 }, { name: '拉斐拉竞技', short: '拉斐', str: 60 },
    { name: '坦佩利', short: '坦佩', str: 60 }, { name: '门多萨独立', short: '门多', str: 62 },
    { name: '布朗海军', short: '布朗', str: 59 }, { name: '圣特尔莫', short: '圣特', str: 60 },
  ],
  // ===== 沙特（沙特联 / 沙甲） =====
  saudi: [
    { name: '利雅得新月', short: '新月', str: 81 }, { name: '吉达联合', short: '联合', str: 78 },
    { name: '利雅得胜利', short: '胜利', str: 78 }, { name: '吉达国民', short: '国民', str: 76 },
    { name: '胡拜尔库迪西亚', short: '库迪', str: 74 }, { name: '达曼协作', short: '协作', str: 72 },
    { name: '利雅得青年', short: '青年', str: 72 }, { name: '布赖代合作', short: '合作', str: 71 },
    { name: '赛哈特海湾', short: '海湾', str: 68 }, { name: '费哈', short: '费哈', str: 68 },
    { name: '达马克', short: '达马', str: 68 }, { name: '哈利季', short: '哈利', str: 67 },
    { name: '阿科多', short: '阿科', str: 66 }, { name: '哈森姆先锋', short: '先锋', str: 66 },
    { name: '利雅得体育', short: '利体', str: 66 }, { name: '麦加统一', short: '麦加', str: 66 },
  ],
  saudi_d1: [
    { name: '尼奥姆SC', short: '尼奥', str: 66 }, { name: '哈森姆', short: '哈森', str: 63 },
    { name: '阿巴', short: '阿巴', str: 62 }, { name: '纳杰马', short: '纳杰', str: 61 },
    { name: '塔伊', short: '塔伊', str: 61 }, { name: '阿达拉', short: '阿达', str: 60 },
    { name: '法萨里', short: '法萨', str: 60 }, { name: '巴廷', short: '巴廷', str: 59 },
    { name: '乌胡德', short: '乌胡', str: 59 }, { name: '杰贝拉因', short: '杰贝', str: 60 },
    { name: '阿拉比', short: '阿拉', str: 59 }, { name: '朱拜勒', short: '朱拜', str: 58 },
    { name: '布卡里亚', short: '布卡', str: 58 }, { name: '祖尔夫', short: '祖尔', str: 57 },
    { name: '萨法', short: '萨法', str: 57 }, { name: '阿因', short: '阿因', str: 57 },
  ],
};

// 从全部低/中级联赛提取精确俱乐部实力表，彻底杜绝子串误撞豪门！
export const LOWER_CLUB_STRENGTH_MAP = Object.freeze(
  Object.values(EXTRA_REAL_LEAGUE_POOLS).reduce((acc, list) => {
    for (const c of list) {
      if (c?.name && typeof c.str === 'number' && acc[c.name] === undefined) {
        acc[c.name] = c.str;
      }
    }
    return acc;
  }, {})
);

// 按国家严格隔离的青年联赛池（中国出身绝不再踢欧洲青年联赛！）
export const YOUTH_POOLS_BY_COUNTRY = {
  中国: [
    { name: '山东泰山U19', short: '泰山' }, { name: '上海申花U19', short: '申花' },
    { name: '浙江FCU19', short: '浙江' }, { name: '北京国安U19', short: '国安' },
    { name: '上海海港U19', short: '海港' }, { name: '成都蓉城U19', short: '蓉城' },
    { name: '河南FCU19', short: '河南' }, { name: '大连英博U19', short: '大连' },
    { name: '梅州客家U19', short: '梅州' }, { name: '青岛海牛U19', short: '海牛' },
    { name: '武汉三镇U19', short: '三镇' }, { name: '恒大足校U19', short: '恒大' },
    { name: '天津津门虎U19', short: '津门' }, { name: '深圳新鹏城U19', short: '新鹏' },
  ],
  英格兰: [
    { name: '曼城U19', short: '曼城' }, { name: '利物浦U19', short: '利物浦' },
    { name: '阿森纳U19', short: '枪手' }, { name: '切尔西U19', short: '切尔西' },
    { name: '曼联U19', short: '曼联' }, { name: '热刺U19', short: '热刺' },
    { name: '纽卡斯尔U19', short: '纽卡' }, { name: '阿斯顿维拉U19', short: '维拉' },
    { name: '布莱顿U19', short: '海鸥' }, { name: '西汉姆U19', short: '铁锤' },
    { name: '埃弗顿U19', short: '埃弗顿' }, { name: '南安普顿U19', short: '圣徒' },
  ],
  西班牙: [
    { name: '瓦伦西亚U19', short: '瓦伦' }, { name: '塞维利亚U19', short: '塞维' },
    { name: '毕尔巴鄂U19', short: '毕巴' }, { name: '马德里竞技U19', short: '马竞' },
    { name: '比利亚雷亚尔U19', short: '黄潜' }, { name: '皇家贝蒂斯U19', short: '贝蒂斯' },
    { name: '赫塔菲U19', short: '赫塔菲' }, { name: '塞尔塔U19', short: '塞尔塔' },
    { name: '莱万特U19', short: '莱万' }, { name: '奥萨苏纳U19', short: '奥萨苏纳' },
    { name: '西班牙人U19', short: '西人' }, { name: '皇家社会U19', short: '皇社' },
  ],
  德国: [
    { name: '拜仁慕尼黑U19', short: '拜仁' }, { name: '多特蒙德U19', short: '多特' },
    { name: '勒沃库森U19', short: '药厂' }, { name: '莱比锡红牛U19', short: '莱比锡' },
    { name: '斯图加特U19', short: '斯图加特' }, { name: '法兰克福U19', short: '法兰克福' },
    { name: '门兴U19', short: '门兴' }, { name: '沃尔夫斯堡U19', short: '狼堡' },
    { name: '弗赖堡U19', short: '弗赖堡' }, { name: '霍芬海姆U19', short: '霍村' },
    { name: '沙尔克04U19', short: '沙尔克' }, { name: '不来梅U19', short: '不来梅' },
  ],
  意大利: [
    { name: '国际米兰U19', short: '国米' }, { name: 'AC米兰U19', short: '米兰' },
    { name: '尤文图斯U19', short: '尤文' }, { name: '那不勒斯U19', short: '那不勒斯' },
    { name: '亚特兰大U19', short: '亚特兰大' }, { name: '罗马U19', short: '罗马' },
    { name: '拉齐奥U19', short: '拉齐奥' }, { name: '佛罗伦萨U19', short: '佛罗伦萨' },
    { name: '博洛尼亚U19', short: '博洛尼亚' }, { name: '都灵U19', short: '都灵' },
    { name: '恩波利U19', short: '恩波利' }, { name: '乌迪内斯U19', short: '乌迪内斯' },
  ],
  法国: [
    { name: '巴黎圣日耳曼U19', short: '巴黎' }, { name: '里昂U19', short: '里昂' },
    { name: '摩纳哥U19', short: '摩纳哥' }, { name: '里尔U19', short: '里尔' },
    { name: '马赛U19', short: '马赛' }, { name: '尼斯U19', short: '尼斯' },
    { name: '雷恩U19', short: '雷恩' }, { name: '朗斯U19', short: '朗斯' },
    { name: '南特U19', short: '南特' }, { name: '图卢兹U19', short: '图卢兹' },
    { name: '兰斯U19', short: '兰斯' }, { name: '斯特拉斯堡U19', short: '斯特拉斯堡' },
  ],
  日本: [
    { name: '大阪樱花U19', short: '樱花' }, { name: '神户胜利船U19', short: '神户' },
    { name: '横滨水手U19', short: '横滨' }, { name: '川崎前锋U19', short: '川崎' },
    { name: '浦和红钻U19', short: '浦和' }, { name: '鹿岛鹿角U19', short: '鹿岛' },
    { name: '广岛三箭U19', short: '广岛' }, { name: 'FC东京U19', short: '东FC' },
    { name: '大阪钢巴U19', short: '钢巴' }, { name: '名古屋鲸八U19', short: '名古' },
    { name: '柏太阳神U19', short: '柏太' }, { name: '清水心跳U19', short: '清水' },
  ],
  韩国: [
    { name: '蔚山HDU19', short: '蔚山' }, { name: '全北现代U19', short: '全北' },
    { name: '浦项铁人U19', short: '浦项' }, { name: '首尔FCU19', short: '首尔' },
    { name: '水原三星U19', short: '水三' }, { name: '仁川联U19', short: '仁川' },
    { name: '江原FCU19', short: '江原' }, { name: '大田市民U19', short: '大田' },
    { name: '济州联U19', short: '济州' }, { name: '大邱FCU19', short: '大邱' },
  ],
  荷兰: [
    { name: '阿贾克斯U19', short: '阿贾克斯' }, { name: '埃因霍温U19', short: 'PSV' },
    { name: '费耶诺德U19', short: '费耶诺德' }, { name: '阿尔克马尔U19', short: 'AZ' },
    { name: '特温特U19', short: '特温特' }, { name: '乌得勒支U19', short: '乌得勒支' },
    { name: '海伦芬U19', short: '海伦芬' }, { name: '斯巴达U19', short: '斯巴达' },
    { name: '奈梅亨U19', short: 'NEC' }, { name: '兹沃勒U19', short: '兹沃勒' },
    { name: '格罗宁根U19', short: '格罗宁根' }, { name: '布雷达U19', short: 'NAC' },
  ],
  葡萄牙: [
    { name: '本菲卡U19', short: '本菲' }, { name: '波尔图U19', short: '波尔' },
    { name: '葡萄牙体育U19', short: '葡体' }, { name: '布拉加U19', short: '布拉' },
    { name: '吉马良斯U19', short: '吉马' }, { name: '博阿维斯塔U19', short: '博阿' },
    { name: '法马利康U19', short: '法马' }, { name: '里奥阿维U19', short: '里奥' },
    { name: '吉尔维森特U19', short: '吉尔' }, { name: '莫雷拉人U19', short: '莫雷' },
    { name: '埃斯托里尔U19', short: '埃斯' }, { name: '国民队U19', short: '国民' },
  ],
  巴西: [
    { name: '桑托斯U19', short: '桑托' }, { name: '弗拉门戈U19', short: '弗拉' },
    { name: '帕尔梅拉斯U19', short: '帕尔' }, { name: '圣保罗U19', short: '圣保' },
    { name: '科林蒂安U19', short: '科林' }, { name: '弗鲁米嫩塞U19', short: '弗鲁' },
    { name: '格雷米奥U19', short: '格雷' }, { name: '博塔弗戈U19', short: '博塔' },
    { name: '米内罗竞技U19', short: '米内' }, { name: '巴西国际U19', short: '巴国' },
    { name: '克鲁塞罗U19', short: '克鲁' }, { name: '达伽马U19', short: '伽马' },
  ],
  阿根廷: [
    { name: '河床U19', short: '河床' }, { name: '博卡青年U19', short: '博卡' },
    { name: '竞技俱乐部U19', short: '竞技' }, { name: '独立队U19', short: '独立' },
    { name: '圣洛伦索U19', short: '圣洛' }, { name: '萨斯菲尔德U19', short: '萨斯' },
    { name: '拉普拉塔大学生U19', short: '学生' }, { name: '罗萨里奥中央U19', short: '罗萨' },
    { name: '纽维尔老男孩U19', short: '纽维' }, { name: '拉努斯U19', short: '拉努' },
    { name: '塔勒瑞斯U19', short: '塔勒' }, { name: '阿根廷青年人U19', short: '阿青' },
  ],
  沙特: [
    { name: '利雅得新月U19', short: '新月' }, { name: '利雅得胜利U19', short: '胜利' },
    { name: '吉达联合U19', short: '联合' }, { name: '吉达国民U19', short: '国民' },
    { name: '利雅得青年U19', short: '青年' }, { name: '达曼协作U19', short: '协作' },
    { name: '胡拜尔库迪西亚U19', short: '库迪' }, { name: '布赖代合作U19', short: '合作' },
    { name: '赛哈特海湾U19', short: '海湾' }, { name: '费哈U19', short: '费哈' },
    { name: '哈利季U19', short: '哈利' }, { name: '达马克U19', short: '达马' },
  ],
  土耳其: [
    { name: '加拉塔萨雷U19', short: '加拉' }, { name: '费内巴切U19', short: '费内' },
    { name: '贝西克塔斯U19', short: '贝西' }, { name: '特拉布宗体育U19', short: '特拉' },
    { name: '巴萨克赛尔U19', short: '巴萨' }, { name: '萨姆松体育U19', short: '萨姆' },
    { name: '安塔利亚体育U19', short: '安塔' }, { name: '科尼亚体育U19', short: '科尼' },
  ],
  比利时: [
    { name: '布鲁日U19', short: '布鲁' }, { name: '安德莱赫特U19', short: '安德' },
    { name: '亨克U19', short: '亨克' }, { name: '根特U19', short: '根特' },
    { name: '安特卫普U19', short: '安特' }, { name: '圣吉罗斯U19', short: '圣吉' },
    { name: '标准列日U19', short: '标准' }, { name: '梅赫伦U19', short: '梅赫' },
  ],
  苏格兰: [
    { name: '凯尔特人U19', short: '凯尔' }, { name: '流浪者U19', short: '流浪' },
    { name: '阿伯丁U19', short: '阿伯' }, { name: '哈茨U19', short: '哈茨' },
    { name: '希伯尼安U19', short: '希伯' }, { name: '邓迪联U19', short: '邓迪' },
    { name: '基尔马诺克U19', short: '基尔' }, { name: '马瑟韦尔U19', short: '马瑟' },
  ],
};

export const ASIA_CONTINENTAL_POOL = [
  { name: '神户胜利船', short: '神户', str: 73 }, { name: '横滨水手', short: '横滨', str: 73 },
  { name: '川崎前锋', short: '川崎', str: 72 }, { name: '浦和红钻', short: '浦和', str: 72 },
  { name: '广岛三箭', short: '广岛', str: 73 }, { name: '鹿岛鹿角', short: '鹿岛', str: 72 },
  { name: '蔚山HD', short: '蔚山', str: 72 }, { name: '全北现代', short: '全北', str: 71 },
  { name: '浦项铁人', short: '浦项', str: 70 }, { name: '首尔FC', short: '首尔', str: 70 },
  { name: '利雅得新月', short: '新月', str: 81 }, { name: '利雅得胜利', short: '胜利', str: 78 },
  { name: '吉达联合', short: '联合', str: 78 }, { name: '吉达国民', short: '国民', str: 76 },
  { name: '萨德', short: '萨德', str: 71 }, { name: '杜海勒', short: '杜海', str: 69 },
  { name: '波斯波利斯', short: '波斯', str: 68 }, { name: '武里南联', short: '武里', str: 64 },
  { name: '墨尔本城', short: '墨城', str: 66 }, { name: '悉尼FC', short: '悉尼', str: 65 },
  { name: '曼谷联', short: '曼谷', str: 62 }, { name: '柔佛DT', short: '柔佛', str: 67 },
];

export const SA_CONTINENTAL_POOL = [
  { name: '河床', short: '河床', str: 77 }, { name: '博卡青年', short: '博卡', str: 76 },
  { name: '弗拉门戈', short: '弗拉', str: 79 }, { name: '帕尔梅拉斯', short: '帕尔', str: 78 },
  { name: '圣保罗', short: '圣保', str: 75 }, { name: '科林蒂安', short: '科林', str: 75 },
  { name: '弗鲁米嫩塞', short: '弗鲁', str: 74 }, { name: '格雷米奥', short: '格雷', str: 74 },
  { name: '博塔弗戈', short: '博塔', str: 77 }, { name: '米内罗竞技', short: '米内', str: 75 },
  { name: '巴西国际', short: '巴国', str: 75 }, { name: '竞技俱乐部', short: '竞技', str: 75 },
  { name: '民族竞技', short: '民族', str: 71 }, { name: '百万富翁', short: '百万', str: 69 },
  { name: '佩尼亚罗尔', short: '佩尼', str: 72 }, { name: '科洛科洛', short: '科洛', str: 70 },
  { name: 'LDU基多', short: '基多', str: 70 }, { name: '奥林匹亚', short: '奥林', str: 69 },
];

// 48 个真实多级联赛完整金字塔元数据
export const LEAGUE_META_MAP = {
  // 英格兰 6 级
  epl: { name: '英格兰超级联赛(英超)', short: '英超', country: '英格兰', region: '欧洲', tierRank: 1, level: 'top', tier: 4, baseStr: 80, down: 'championship', downName: '英格兰冠军联赛(英冠)' },
  championship: { name: '英格兰冠军联赛(英冠)', short: '英冠', country: '英格兰', region: '欧洲', tierRank: 2, level: 'second', tier: 2, baseStr: 71, up: 'epl', upName: '英格兰超级联赛(英超)', down: 'league1', downName: '英格兰甲级联赛(英甲)' },
  league1: { name: '英格兰甲级联赛(英甲)', short: '英甲', country: '英格兰', region: '欧洲', tierRank: 3, level: 'third', tier: 1, baseStr: 65, up: 'championship', upName: '英格兰冠军联赛(英冠)', down: 'league2', downName: '英格兰乙级联赛(英乙)' },
  league2: { name: '英格兰乙级联赛(英乙)', short: '英乙', country: '英格兰', region: '欧洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 58, up: 'league1', upName: '英格兰甲级联赛(英甲)', down: 'national_league', downName: '英格兰议会全国联赛(英议联)' },
  national_league: { name: '英格兰议会全国联赛(英议联)', short: '英议联', country: '英格兰', region: '欧洲', tierRank: 5, level: 'fifth', tier: 1, baseStr: 52, up: 'league2', upName: '英格兰乙级联赛(英乙)', down: 'nl_ns', downName: '英格兰南北议联(英南北)' },
  nl_ns: { name: '英格兰南北议联(英南北)', short: '英南北', country: '英格兰', region: '欧洲', tierRank: 6, level: 'sixth', tier: 1, baseStr: 47, up: 'national_league', upName: '英格兰议会全国联赛(英议联)' },
  // 西班牙 4 级
  laliga: { name: '西班牙甲级联赛(西甲)', short: '西甲', country: '西班牙', region: '欧洲', tierRank: 1, level: 'top', tier: 4, baseStr: 79, down: 'segunda', downName: '西班牙乙级联赛(西乙)' },
  segunda: { name: '西班牙乙级联赛(西乙)', short: '西乙', country: '西班牙', region: '欧洲', tierRank: 2, level: 'second', tier: 2, baseStr: 69, up: 'laliga', upName: '西班牙甲级联赛(西甲)', down: 'primera_rfef', downName: '西班牙协甲联赛(西协甲)' },
  primera_rfef: { name: '西班牙协甲联赛(西协甲)', short: '西协甲', country: '西班牙', region: '欧洲', tierRank: 3, level: 'third', tier: 1, baseStr: 62, up: 'segunda', upName: '西班牙乙级联赛(西乙)', down: 'segunda_rfef', downName: '西班牙协乙联赛(西协乙)' },
  segunda_rfef: { name: '西班牙协乙联赛(西协乙)', short: '西协乙', country: '西班牙', region: '欧洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 56, up: 'primera_rfef', upName: '西班牙协甲联赛(西协甲)' },
  // 德国 4 级
  bundesliga: { name: '德国甲级联赛(德甲)', short: '德甲', country: '德国', region: '欧洲', tierRank: 1, level: 'top', tier: 4, baseStr: 79, down: 'bundesliga2', downName: '德国乙级联赛(德乙)' },
  bundesliga2: { name: '德国乙级联赛(德乙)', short: '德乙', country: '德国', region: '欧洲', tierRank: 2, level: 'second', tier: 2, baseStr: 69, up: 'bundesliga', upName: '德国甲级联赛(德甲)', down: 'liga3', downName: '德国丙级联赛(德丙)' },
  liga3: { name: '德国丙级联赛(德丙)', short: '德丙', country: '德国', region: '欧洲', tierRank: 3, level: 'third', tier: 1, baseStr: 61, up: 'bundesliga2', upName: '德国乙级联赛(德乙)', down: 'regionalliga', downName: '德国地区联赛(德地区)' },
  regionalliga: { name: '德国地区联赛(德地区)', short: '德地区', country: '德国', region: '欧洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 55, up: 'liga3', upName: '德国丙级联赛(德丙)' },
  // 意大利 4 级
  seriea: { name: '意大利甲级联赛(意甲)', short: '意甲', country: '意大利', region: '欧洲', tierRank: 1, level: 'top', tier: 4, baseStr: 78, down: 'serieb', downName: '意大利乙级联赛(意乙)' },
  serieb: { name: '意大利乙级联赛(意乙)', short: '意乙', country: '意大利', region: '欧洲', tierRank: 2, level: 'second', tier: 2, baseStr: 68, up: 'seriea', upName: '意大利甲级联赛(意甲)', down: 'seriec', downName: '意大利丙级联赛(意丙)' },
  seriec: { name: '意大利丙级联赛(意丙)', short: '意丙', country: '意大利', region: '欧洲', tierRank: 3, level: 'third', tier: 1, baseStr: 60, up: 'serieb', upName: '意大利乙级联赛(意乙)', down: 'seried', downName: '意大利丁级联赛(意丁)' },
  seried: { name: '意大利丁级联赛(意丁)', short: '意丁', country: '意大利', region: '欧洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 54, up: 'seriec', upName: '意大利丙级联赛(意丙)' },
  // 法国 4 级
  ligue1: { name: '法国甲级联赛(法甲)', short: '法甲', country: '法国', region: '欧洲', tierRank: 1, level: 'top', tier: 4, baseStr: 77, down: 'ligue2', downName: '法国乙级联赛(法乙)' },
  ligue2: { name: '法国乙级联赛(法乙)', short: '法乙', country: '法国', region: '欧洲', tierRank: 2, level: 'second', tier: 2, baseStr: 67, up: 'ligue1', upName: '法国甲级联赛(法甲)', down: 'national1', downName: '法国丙级联赛(法丙)' },
  national1: { name: '法国丙级联赛(法丙)', short: '法丙', country: '法国', region: '欧洲', tierRank: 3, level: 'third', tier: 1, baseStr: 60, up: 'ligue2', upName: '法国乙级联赛(法乙)', down: 'national2', downName: '法国丁级联赛(法丁)' },
  national2: { name: '法国丁级联赛(法丁)', short: '法丁', country: '法国', region: '欧洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 53, up: 'national1', upName: '法国丙级联赛(法丙)' },
  // 中国 4 级
  csl: { name: '中国超级联赛(中超)', short: '中超', country: '中国', region: '亚洲', tierRank: 1, level: 'top', tier: 2, baseStr: 66, down: 'cl1', downName: '中国足球甲级联赛(中甲)' },
  cl1: { name: '中国足球甲级联赛(中甲)', short: '中甲', country: '中国', region: '亚洲', tierRank: 2, level: 'second', tier: 1, baseStr: 59, up: 'csl', upName: '中国超级联赛(中超)', down: 'cl2', downName: '中国足球乙级联赛(中乙)' },
  cl2: { name: '中国足球乙级联赛(中乙)', short: '中乙', country: '中国', region: '亚洲', tierRank: 3, level: 'third', tier: 1, baseStr: 53, up: 'cl1', upName: '中国足球甲级联赛(中甲)', down: 'cmcl', downName: '中国足球冠军联赛(中冠)' },
  cmcl: { name: '中国足球冠军联赛(中冠)', short: '中冠', country: '中国', region: '亚洲', tierRank: 4, level: 'fourth', tier: 1, baseStr: 47, up: 'cl2', upName: '中国足球乙级联赛(中乙)' },
  // 日本 3 级
  j1: { name: '日本职业甲级联赛(J1)', short: 'J1', country: '日本', region: '亚洲', tierRank: 1, level: 'top', tier: 3, baseStr: 71, down: 'j2', downName: '日本职业乙级联赛(J2)' },
  j2: { name: '日本职业乙级联赛(J2)', short: 'J2', country: '日本', region: '亚洲', tierRank: 2, level: 'second', tier: 1, baseStr: 62, up: 'j1', upName: '日本职业甲级联赛(J1)', down: 'j3', downName: '日本职业丙级联赛(J3)' },
  j3: { name: '日本职业丙级联赛(J3)', short: 'J3', country: '日本', region: '亚洲', tierRank: 3, level: 'third', tier: 1, baseStr: 55, up: 'j2', upName: '日本职业乙级联赛(J2)' },
  // 巴西 3 级
  brasileirao: { name: '巴西甲级联赛(巴甲)', short: '巴甲', country: '巴西', region: '南美', tierRank: 1, level: 'top', tier: 3, baseStr: 75, down: 'serieb_br', downName: '巴西乙级联赛(巴乙)' },
  serieb_br: { name: '巴西乙级联赛(巴乙)', short: '巴乙', country: '巴西', region: '南美', tierRank: 2, level: 'second', tier: 1, baseStr: 64, up: 'brasileirao', upName: '巴西甲级联赛(巴甲)', down: 'seriec_br', downName: '巴西丙级联赛(巴丙)' },
  seriec_br: { name: '巴西丙级联赛(巴丙)', short: '巴丙', country: '巴西', region: '南美', tierRank: 3, level: 'third', tier: 1, baseStr: 57, up: 'serieb_br', upName: '巴西乙级联赛(巴乙)' },
  // 韩国 / 荷兰 / 葡萄牙 / 土耳其 / 比利时 / 苏格兰 / 阿根廷 / 沙特（各 2 级）
  k1: { name: '韩国K1联赛', short: 'K1', country: '韩国', region: '亚洲', tierRank: 1, level: 'top', tier: 2, baseStr: 69, down: 'k2', downName: '韩国K2联赛' },
  k2: { name: '韩国K2联赛', short: 'K2', country: '韩国', region: '亚洲', tierRank: 2, level: 'second', tier: 1, baseStr: 60, up: 'k1', upName: '韩国K1联赛' },
  eredivisie: { name: '荷兰甲级联赛(荷甲)', short: '荷甲', country: '荷兰', region: '欧洲', tierRank: 1, level: 'top', tier: 3, baseStr: 73, down: 'eerste', downName: '荷兰乙级联赛(荷乙)' },
  eerste: { name: '荷兰乙级联赛(荷乙)', short: '荷乙', country: '荷兰', region: '欧洲', tierRank: 2, level: 'second', tier: 1, baseStr: 63, up: 'eredivisie', upName: '荷兰甲级联赛(荷甲)' },
  primeira: { name: '葡萄牙超级联赛(葡超)', short: '葡超', country: '葡萄牙', region: '欧洲', tierRank: 1, level: 'top', tier: 3, baseStr: 74, down: 'liga2_pt', downName: '葡萄牙甲级联赛(葡甲)' },
  liga2_pt: { name: '葡萄牙甲级联赛(葡甲)', short: '葡甲', country: '葡萄牙', region: '欧洲', tierRank: 2, level: 'second', tier: 1, baseStr: 63, up: 'primeira', upName: '葡萄牙超级联赛(葡超)' },
  superlig: { name: '土耳其超级联赛(土超)', short: '土超', country: '土耳其', region: '欧洲', tierRank: 1, level: 'top', tier: 3, baseStr: 72, down: 'tff1', downName: '土耳其甲级联赛(土甲)' },
  tff1: { name: '土耳其甲级联赛(土甲)', short: '土甲', country: '土耳其', region: '欧洲', tierRank: 2, level: 'second', tier: 1, baseStr: 61, up: 'superlig', upName: '土耳其超级联赛(土超)' },
  belgian: { name: '比利时甲级联赛(比甲)', short: '比甲', country: '比利时', region: '欧洲', tierRank: 1, level: 'top', tier: 3, baseStr: 72, down: 'challenger_be', downName: '比利时乙级联赛(比乙)' },
  challenger_be: { name: '比利时乙级联赛(比乙)', short: '比乙', country: '比利时', region: '欧洲', tierRank: 2, level: 'second', tier: 1, baseStr: 60, up: 'belgian', upName: '比利时甲级联赛(比甲)' },
  scottish: { name: '苏格兰超级联赛(苏超)', short: '苏超', country: '苏格兰', region: '欧洲', tierRank: 1, level: 'top', tier: 3, baseStr: 68, down: 'scot_champ', downName: '苏格兰冠军联赛(苏冠)' },
  scot_champ: { name: '苏格兰冠军联赛(苏冠)', short: '苏冠', country: '苏格兰', region: '欧洲', tierRank: 2, level: 'second', tier: 1, baseStr: 58, up: 'scottish', upName: '苏格兰超级联赛(苏超)' },
  argentina: { name: '阿根廷职业联赛(阿甲)', short: '阿甲', country: '阿根廷', region: '南美', tierRank: 1, level: 'top', tier: 3, baseStr: 74, down: 'primera_nac', downName: '阿根廷乙级联赛(阿乙)' },
  primera_nac: { name: '阿根廷乙级联赛(阿乙)', short: '阿乙', country: '阿根廷', region: '南美', tierRank: 2, level: 'second', tier: 1, baseStr: 62, up: 'argentina', upName: '阿根廷职业联赛(阿甲)' },
  saudi: { name: '沙特职业联赛(沙特联)', short: '沙特联', country: '沙特', region: '亚洲', tierRank: 1, level: 'top', tier: 3, baseStr: 73, down: 'saudi_d1', downName: '沙特甲级联赛(沙甲)' },
  saudi_d1: { name: '沙特甲级联赛(沙甲)', short: '沙甲', country: '沙特', region: '亚洲', tierRank: 2, level: 'second', tier: 1, baseStr: 60, up: 'saudi', upName: '沙特职业联赛(沙特联)' },
};

export function getCountryPyramid(country) {
  return COUNTRY_PYRAMIDS.find((c) => c.country === country) || COUNTRY_PYRAMIDS[0];
}

// 将真实联赛金字塔层级映射为 0..3 的商业/赞助进度档（兼容赞助商/合伙人门槛）
export function getPoolCommercialIdx(poolKey, teamOvr = 65) {
  const meta = LEAGUE_META_MAP[poolKey];
  if (!meta) return 0;
  if (meta.tierRank >= 3) return 0;
  if (meta.tierRank === 2) return 1;
  return teamOvr >= 80 ? 3 : 2;
}

// 真实收购估值（英南北/中冠 80万~200万，英议联 180万~380万，英乙/中乙 350万~1200万，五大联赛豪门 9亿~22亿！）
export function calcAcquireClubCost(poolKey, clubStrength = 60) {
  const meta = LEAGUE_META_MAP[poolKey];
  if (!meta) return 30000000;
  const isTop5 = ['epl', 'laliga', 'bundesliga', 'seriea', 'ligue1'].includes(poolKey);
  let price = 8000000;
  if (meta.tierRank >= 6) {
    price = 800000 + Math.max(0, clubStrength - 43) * 140000;
  } else if (meta.tierRank === 5) {
    price = 1800000 + Math.max(0, clubStrength - 49) * 320000;
  } else if (meta.tierRank === 4) {
    price = meta.region === '亚洲'
      ? 900000 + Math.max(0, clubStrength - 44) * 180000
      : 3200000 + Math.max(0, clubStrength - 52) * 580000;
  } else if (meta.tierRank === 3) {
    price = meta.region === '亚洲'
      ? 2800000 + Math.max(0, clubStrength - 48) * 420000
      : 8500000 + Math.max(0, clubStrength - 57) * 1350000;
  } else if (meta.tierRank === 2) {
    price = ['cl1', 'j2', 'k2', 'serieb_br', 'primera_nac', 'saudi_d1', 'scot_champ'].includes(poolKey)
      ? 6200000 + Math.max(0, clubStrength - 55) * 950000
      : 24000000 + Math.max(0, clubStrength - 63) * 4200000;
  } else if (isTop5) {
    if (clubStrength >= 85) price = 950000000 + (clubStrength - 85) * 260000000;
    else if (clubStrength >= 80) price = 380000000 + (clubStrength - 80) * 110000000;
    else price = 110000000 + Math.max(0, clubStrength - 72) * 30000000;
  } else {
    price = 26000000 + Math.max(0, clubStrength - 64) * 8500000;
  }
  return Math.round(price / 200000) * 200000;
}

// ==================== 真实各国青年 / U21 / B队 梯队联赛体系 ====================

export const REAL_YOUTH_LEAGUE_LABELS = {
  中国: { U15: '中国U15中青赛(少年组)', U17: '中国U17精英联赛(中青赛)', U19: '中国U19青超联赛' },
  英格兰: { U15: '英超学院U15联赛(PDP U15)', U17: '英超U18联赛(U18 Premier)', U19: '英格兰U19青年联盟' },
  西班牙: { U15: '西班牙Cadete荣誉联赛(U15)', U17: '西班牙Juvenil B全国联赛(U17)', U19: '西班牙U19荣誉联赛(DHJ)' },
  德国: { U15: '德C青年地区联赛(C-Junioren)', U17: '德B青年联邦联赛(U17 Nachwuchsliga)', U19: '德A青年联邦联赛(U19 Nachwuchsliga)' },
  意大利: { U15: '意大利U15青年甲级(Campionato U15)', U17: '意大利U17青年联赛(Allievi)', U19: '意大利青年甲级联赛(Primavera 1)' },
  法国: { U15: '法国U15大区精英联赛', U17: '法国U17全国联赛(National U17)', U19: '法国U19全国联赛(National U19)' },
  日本: { U15: '日本高圆宫杯U15全国赛', U17: '日本高圆宫杯JFA U18王子联赛', U19: '日本高圆宫杯JFA U18超级联赛' },
  韩国: { U15: '韩国初中K联锦标赛(U15)', U17: '韩国K联赛U17青年锦标', U19: '韩国K联赛少年组(K League Junior U18)' },
  荷兰: { U15: '荷兰O15青年顶级联赛', U17: '荷兰O17青年顶级联赛', U19: '荷兰O19青年甲级(Eredivisie O19)' },
  葡萄牙: { U15: '葡萄牙U15全国锦标赛', U17: '葡萄牙U17全国锦标赛', U19: '葡萄牙U19青年锦标(Juniores A)' },
  巴西: { U15: '巴西Sub-15青年锦标赛', U17: '巴西Sub-17青年甲级', U19: '巴青甲联赛(Brasileirão Sub-20)' },
  阿根廷: { U15: '阿根廷Inferiores U15联赛', U17: '阿根廷Inferiores U17联赛', U19: '阿根廷青年甲级(Inferiores U20)' },
  沙特: { U15: '沙特U15青年超级联赛', U17: '沙特U17青年超级联赛', U19: '沙特U19青年超级联赛' },
  土耳其: { U15: '土耳其U15发展联赛', U17: '土耳其U17精英联赛', U19: '土耳其U19精英联赛(U19 Elit)' },
  比利时: { U15: '比利时U15青年联赛', U17: '比利时U17精英联赛', U19: '比利时U18/19精英联赛' },
  苏格兰: { U15: '苏格兰U15学院联赛', U17: '苏格兰U17发展联赛', U19: '苏格兰U18精英联赛(CAS)' },
};

// 真实青年杯赛名称（告别 U15/U17/U19 去踢成年足协杯/国王杯！）
export const REAL_YOUTH_CUP_NAMES = {
  中国: '中青赛足协杯',
  英格兰: '青年足总杯(FA Youth Cup)',
  西班牙: '青年国王杯(Copa del Rey Juvenil)',
  德国: '德国青年杯(DFB-Pokal Junioren)',
  意大利: '意大利青年杯(Coppa Primavera)',
  法国: '甘巴德拉青年杯(Gambardella)',
  日本: '日本青年俱乐部杯',
  韩国: '韩国全国青年杯',
  荷兰: '荷兰青年杯(KNVB O19)',
  葡萄牙: '葡萄牙青年杯',
  巴西: '圣保罗青年杯(Copinha)',
  阿根廷: '阿根廷青年杯',
  沙特: '沙特青年国王杯',
  土耳其: '土耳其青年杯',
  比利时: '比利时青年杯',
  苏格兰: '苏格兰青年杯(SFA Youth Cup)',
};

// 真实各国 U21 / B队 赛制配置（独立 U21 联赛 vs 嵌入成年低级别金字塔且受「禁止升入母队同级」铁律约束！）
export const REAL_RESERVE_LEAGUE_CONFIG = {
  英格兰: {
    kind: 'standalone', // 英格兰铁律：U21 不可进入 EFL 英甲/英乙！
    leagueName: '英超2联赛(PL2 · U21)',
    cupName: '英超国际杯(PL Cup)',
    suffix: 'U21',
    canPromoteToSenior: false,
    poolKey: null,
  },
  西班牙: {
    kind: 'pyramid',
    leagueName: '西班牙协甲联赛(Primera RFEF · B队)',
    cupName: '西班牙协甲杯',
    suffix: 'B队',
    canPromoteToSenior: false, // 巴萨竞技/卡斯蒂利亚不可升入西甲与母队同场
    poolKey: 'primera_rfef',
  },
  德国: {
    kind: 'pyramid',
    leagueName: '德国丙级联赛(3. Liga · 二队)',
    cupName: '德丙地区杯',
    suffix: '二队',
    canPromoteToSenior: false, // 拜仁二队/多特二队最高只到德丙
    poolKey: 'liga3',
  },
  意大利: {
    kind: 'pyramid',
    leagueName: '意大利丙级联赛(Serie C · U23)',
    cupName: '意丙杯(Coppa Serie C)',
    suffix: 'U23',
    canPromoteToSenior: false, // 尤文新一代/米兰未来不可升意甲
    poolKey: 'seriec',
  },
  法国: {
    kind: 'pyramid',
    leagueName: '法国丁级联赛(National 2 · 预备队)',
    cupName: '法丁预备队挑战杯',
    suffix: 'B队',
    canPromoteToSenior: false,
    poolKey: 'national2',
  },
  中国: {
    kind: 'pyramid',
    leagueName: '中国足球乙级联赛(中乙 · B队)',
    cupName: '中乙预备队挑战杯',
    suffix: 'B',
    canPromoteToSenior: false, // 山东泰山B/海港B/蓉城B不可升中甲/中超、不踢足协杯
    poolKey: 'cl2',
  },
  荷兰: {
    kind: 'pyramid',
    leagueName: '荷兰乙级联赛(Eerste Divisie · Jong)',
    cupName: '荷兰U21发展杯',
    suffix: '青年队',
    canPromoteToSenior: false, // Jong Ajax / Jong PSV 禁止升入荷甲
    poolKey: 'eerste',
  },
  葡萄牙: {
    kind: 'pyramid',
    leagueName: '葡萄牙甲级联赛(Liga Portugal 2 · B队)',
    cupName: '葡萄牙B队发展杯',
    suffix: 'B',
    canPromoteToSenior: false, // 本菲卡B/波尔图B禁止升入葡超
    poolKey: 'liga2_pt',
  },
  日本: {
    kind: 'standalone',
    leagueName: '日本J-Elite U21精英联赛',
    cupName: 'J-Elite青年杯',
    suffix: 'U21',
    canPromoteToSenior: false,
    poolKey: null,
  },
  韩国: {
    kind: 'standalone',
    leagueName: '韩国R-League预备队联赛',
    cupName: 'R-League预备杯',
    suffix: 'B',
    canPromoteToSenior: false,
    poolKey: null,
  },
  巴西: {
    kind: 'standalone',
    leagueName: '巴西Aspirantes U23发展联赛',
    cupName: '巴西U23挑战杯',
    suffix: 'U23',
    canPromoteToSenior: false,
    poolKey: null,
  },
  阿根廷: {
    kind: 'standalone',
    leagueName: '阿根廷预备队联赛(Torneo Proyección)',
    cupName: '阿根廷预备队杯',
    suffix: '预备队',
    canPromoteToSenior: false,
    poolKey: null,
  },
  沙特: {
    kind: 'standalone',
    leagueName: '沙特U21精英预备联赛',
    cupName: '沙特U21发展杯',
    suffix: 'U21',
    canPromoteToSenior: false,
    poolKey: null,
  },
  土耳其: {
    kind: 'standalone',
    leagueName: '土耳其U21发展联赛',
    cupName: '土耳其U21杯',
    suffix: 'U21',
    canPromoteToSenior: false,
    poolKey: null,
  },
  比利时: {
    kind: 'pyramid',
    leagueName: '比利时乙级联赛(Challenger Pro · U23)',
    cupName: '比利时U23杯',
    suffix: 'U23',
    canPromoteToSenior: false,
    poolKey: 'challenger_be',
  },
  苏格兰: {
    kind: 'standalone',
    leagueName: '苏格兰低地/预备队联赛(SPFL Reserve)',
    cupName: '苏格兰预备队杯',
    suffix: 'B',
    canPromoteToSenior: false,
    poolKey: null,
  },
};

// 真实世界知名的官方 B队 / U21 / 二队 命名
const OFFICIAL_RESERVE_NAMES = {
  巴塞罗那: { clubName: '巴萨竞技', shortName: '巴萨B' },
  皇家马德里: { clubName: '皇马卡斯蒂利亚', shortName: '皇马B' },
  马德里竞技: { clubName: '马竞B队', shortName: '马竞B' },
  塞维利亚: { clubName: '塞维利亚竞技', shortName: '塞维B' },
  皇家社会: { clubName: '皇家社会B队', shortName: '皇社B' },
  毕尔巴鄂: { clubName: '毕尔巴鄂竞技B', shortName: '毕巴B' },
  尤文图斯: { clubName: '尤文图斯新一代', shortName: '尤文NG' },
  AC米兰: { clubName: 'AC米兰未来', shortName: '米兰U23' },
  亚特兰大: { clubName: '亚特兰大U23', shortName: '亚特兰大U23' },
  国际米兰: { clubName: '国际米兰U23', shortName: '国米U23' },
  阿贾克斯: { clubName: '阿贾克斯青年队', shortName: 'Jong贾' },
  埃因霍温: { clubName: '埃因霍温青年队', shortName: 'JongP' },
  费耶诺德: { clubName: '费耶诺德U21', shortName: '费耶21' },
  阿尔克马尔: { clubName: 'AZ青年队', shortName: 'JongAZ' },
  拜仁慕尼黑: { clubName: '拜仁二队', shortName: '拜仁II' },
  多特蒙德: { clubName: '多特二队', shortName: '多特II' },
  斯图加特: { clubName: '斯图加特二队', shortName: '斯图II' },
  法兰克福: { clubName: '法兰克福二队', shortName: '法兰II' },
  曼彻斯特城: { clubName: '曼城U21', shortName: '曼城21' },
  曼城: { clubName: '曼城U21', shortName: '曼城21' },
  利物浦: { clubName: '利物浦U21', shortName: '利物21' },
  阿森纳: { clubName: '阿森纳U21', shortName: '枪手21' },
  切尔西: { clubName: '切尔西U21', shortName: '切尔21' },
  曼联: { clubName: '曼联U21', shortName: '曼联21' },
  热刺: { clubName: '热刺U21', shortName: '热刺21' },
  本菲卡: { clubName: '本菲卡B', shortName: '本菲B' },
  波尔图: { clubName: '波尔图B', shortName: '波尔B' },
  葡萄牙体育: { clubName: '葡萄牙体育B', shortName: '葡体B' },
  山东泰山: { clubName: '山东泰山B', shortName: '泰山B' },
  上海海港: { clubName: '上海海港B', shortName: '海港B' },
  成都蓉城: { clubName: '成都蓉城B', shortName: '蓉城B' },
};

export function getOfficialReserveClubName(baseName = '', country = '西班牙') {
  const clean = String(baseName || '').replace(/(U15|U17|U19|U21|U23|二队\/B队|二队|B队|B|青年队)$/g, '').trim() || baseName;
  if (OFFICIAL_RESERVE_NAMES[clean]) return OFFICIAL_RESERVE_NAMES[clean];
  const cfg = REAL_RESERVE_LEAGUE_CONFIG[country] || { suffix: 'B队' };
  return { clubName: `${clean}${cfg.suffix}`, shortName: `${clean.slice(0, 2)}${cfg.suffix.slice(0, 2)}` };
}

// 按实际梯队年龄段动态生成同龄对手池（U15 绝不再踢 U19，PL2 全部显示 U21！）
export function getYouthPoolForLevel(country = '中国', squadLevel = 'U19') {
  const raw = YOUTH_POOLS_BY_COUNTRY[country] || YOUTH_POOLS_BY_COUNTRY['中国'];
  if (squadLevel === '二队/B队') {
    const cfg = REAL_RESERVE_LEAGUE_CONFIG[country] || { suffix: 'U21' };
    return raw.map((o) => {
      const base = o.name.replace(/U19$/, '');
      const off = OFFICIAL_RESERVE_NAMES[base];
      return off
        ? { name: off.clubName, short: off.shortName }
        : { name: `${base}${cfg.suffix}`, short: o.short };
    });
  }
  const ageTag = (squadLevel === 'U15' || squadLevel === 'U17' || squadLevel === 'U19') ? squadLevel : 'U19';
  return raw.map((o) => ({
    name: o.name.replace(/U19$/, ageTag),
    short: o.short,
  }));
}

