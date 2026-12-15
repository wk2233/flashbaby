/* =========================================================
   闪光宝贝 · SHINING BABIES — battle-data.js
   Story Mode Chapters, Religious Lore Stages, Enemy Boss/Minion Units,
   Card Battle Skills & Player Holy Skills
   ========================================================= */

/* ---------------- elements（星相） ---------------- */
const ELEMENTS = {
  light:  { id: 'light',  name: '光', en: 'LIGHT',  glyph: '✦', color: '#ffe08a', deep: '#ff9f45', rgb: '255,224,138' },
  shadow: { id: 'shadow', name: '影', en: 'SHADOW', glyph: '☾', color: '#c9a6ff', deep: '#7a4dff', rgb: '201,166,255' },
  flame:  { id: 'flame',  name: '焰', en: 'FLAME',  glyph: '✹', color: '#ff8a6b', deep: '#ff3d6e', rgb: '255,138,107' },
  frost:  { id: 'frost',  name: '冰', en: 'FROST',  glyph: '❆', color: '#8fe9ff', deep: '#3aa8ff', rgb: '143,233,255' },
};

const COUNTERS = { light: 'shadow', shadow: 'flame', flame: 'frost', frost: 'light' };
const COUNTER_MUL = 1.35;
const WEAK_MUL = 0.85;

function elementEffect(atkEl, defEl) {
  if (COUNTERS[atkEl] === defEl) return COUNTER_MUL;
  if (COUNTERS[defEl] === atkEl) return WEAK_MUL;
  return 1;
}

/* ---------------- card → element ---------------- */
const CARD_ELEMENT = {
  n_xiaoman: 'light',
  n_shuyu: 'shadow',
  r_yingxue: 'frost',
  r_mint: 'frost',
  r_neon: 'shadow',
  sr_shuangyue: 'frost',
  sr_diemeng: 'shadow',
  sr_yuqin: 'light',
  ssr_xinglan: 'light',
  ssr_jiguang: 'frost',
  ssr_feiyan: 'flame',
  ur_guanghui: 'light',
};

/* ---------------- battle balance ---------------- */
const BATTLE = {
  playerBaseHp: 120,
  energyMax: 100,
  energyStart: 25,
  energyPerCard: 14,
  maxTeamSize: 5,
};

/* ---------------- player active skills（玩家右侧可释放技能） ---------------- */
const PLAYER_SKILLS = [
  {
    id: 'holy_smite',
    name: '圣裁',
    fullName: '圣光裁决',
    cost: 40,
    icon: 'bolt',
    type: 'aoe',
    power: 34,
    desc: '降下圣殿裁决之光，对全体存活敌人造成星辉伤害。',
  },
  {
    id: 'sacred_heal',
    name: '圣愈',
    fullName: '圣愈祷言',
    cost: 35,
    icon: 'heart',
    type: 'heal',
    healPct: 0.28,
    desc: '吟唱祈福祷言，立即回复玩家 28% 整体生命值。',
  },
  {
    id: 'divine_radiance',
    name: '天罚',
    fullName: '穹顶天罚',
    cost: 75,
    icon: 'spark',
    type: 'super',
    power: 62,
    buffPct: 0.25,
    desc: '召唤神域极光轰击全体敌人，并使本回合友方伤害提升 25%。',
  },
];

/* ---------------- card battle skills（己方卡牌飞出释放技能） ---------------- */
const CARD_SKILLS = {
  n_xiaoman:   { name: '暖灯祈愿', type: 'healStrike', heal: 8,  mul: 1.0,  desc: '挥洒微光打击敌人，并为全队回复生命。' },
  n_shuyu:     { name: '静谧圣言', type: 'strike',     energy: 8, mul: 1.05, desc: '以圣典符文冲击敌阵，额外凝聚圣能。' },
  r_yingxue:   { name: '落樱净界', type: 'strike',     mul: 1.12, desc: '唤起樱风扫过棋盘，净化敌方魔灵。' },
  r_mint:      { name: '清泉洗礼', type: 'healStrike', heal: 10, mul: 1.05, desc: '清澈圣水激荡打击，并滋润己方生命。' },
  r_neon:      { name: '光纹脉冲', type: 'pierce',     mul: 1.18, desc: '高速脉冲直击敌方核心。' },
  sr_shuangyue:{ name: '霜月咏叹', type: 'aoe',        mul: 0.78, desc: '释放冰月寒潮，波及全体敌方单位。' },
  sr_diemeng:  { name: '幻蝶祝福', type: 'healStrike', heal: 16, mul: 1.12, desc: '蝶影穿行棋盘打击敌人，并回复较多生命。' },
  sr_yuqin:    { name: '天音共鸣', type: 'strike',     energy: 14, mul: 1.18, desc: '古琴圣音震荡全场，大幅回复玩家圣能。' },
  ssr_xinglan: { name: '星海圣歌', type: 'aoe',        mul: 0.92, desc: '群星坠落棋盘，对全体敌人造成高额星光伤害。' },
  ssr_jiguang: { name: '极光神舞', type: 'double',     mul: 0.72, desc: '极光化作双段斩击，连续两次飞掠打击敌人。' },
  ssr_feiyan:  { name: '业火审讯', type: 'pierce',     mul: 1.42, desc: '凤凰圣焰倾泻，对单体敌目标造成爆发重创。' },
  ur_guanghui: { name: '万华圣临', type: 'superAoe',   heal: 18, mul: 1.05, desc: '神域光辉笼罩棋盘，横扫全体敌人并回复生命。' },
};

/* ---------------- religious enemy units（小妖怪 & 主BOSS） ---------------- */
function enemyPortraitSvg(u) {
  const isBoss = !!u.isBoss;
  const c1 = u.color || '#c9a6ff';
  const c2 = u.color2 || '#ffd166';
  const bg = u.bg || '#1a0e36';
  let motif = '';
  switch (u.motif) {
    case 'candle':
      motif =
        '<path d="M100 42 C114 64 114 80 100 92 C86 80 86 64 100 42 Z" fill="' + c2 + '"/>' +
        '<path d="M100 54 C107 68 107 78 100 86 C93 78 93 68 100 54 Z" fill="#fff8dc"/>' +
        '<rect x="78" y="96" width="44" height="92" rx="10" fill="#2d1e42" stroke="' + c1 + '" stroke-width="2.5"/>' +
        '<circle cx="91" cy="126" r="5" fill="' + c2 + '"/><circle cx="109" cy="126" r="5" fill="' + c2 + '"/>' +
        '<path d="M88 144 Q100 152 112 144" fill="none" stroke="' + c1 + '" stroke-width="2.5" stroke-linecap="round"/>';
      break;
    case 'bell':
      motif =
        '<path d="M100 44 L112 60 L100 72 L88 60 Z" fill="' + c2 + '"/>' +
        '<path d="M68 158 C68 104 78 72 100 72 C122 72 132 104 132 158 L142 172 L58 172 Z" fill="#21163b" stroke="' + c1 + '" stroke-width="2.5"/>' +
        '<circle cx="100" cy="178" r="9" fill="' + c2 + '"/>' +
        '<path d="M84 118 L96 124 L84 130 M116 118 L104 124 L116 130" fill="none" stroke="' + c2 + '" stroke-width="2.4" stroke-linecap="round"/>';
      break;
    case 'acolyte':
      motif =
        '<polygon points="100,46 132,102 124,186 76,186 68,102" fill="#241b3c" stroke="' + c1 + '" stroke-width="2.5"/>' +
        '<circle cx="100" cy="88" r="20" fill="#171029" stroke="' + c2 + '" stroke-width="2"/>' +
        '<path d="M90 86 L97 89 L90 92 M110 86 L103 89 L110 92" stroke="' + c2 + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M100 118 L100 154 M86 132 L114 132" stroke="' + c2 + '" stroke-width="2.6" stroke-linecap="round"/>';
      break;
    case 'thorn':
      motif =
        '<circle cx="100" cy="118" r="46" fill="none" stroke="' + c1 + '" stroke-width="3" stroke-dasharray="10 6"/>' +
        '<path d="M62 82 L82 96 L74 70 M138 82 L118 96 L126 70 M60 152 L82 136 L70 164 M140 152 L118 136 L130 164" stroke="' + c2 + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="100" cy="118" r="24" fill="#1d0d30" stroke="' + c2 + '" stroke-width="2"/>' +
        '<ellipse cx="91" cy="115" rx="4" ry="6" fill="' + c2 + '"/><ellipse cx="109" cy="115" rx="4" ry="6" fill="' + c2 + '"/>';
      break;
    case 'crow':
      motif =
        '<path d="M40 94 Q72 64 100 94 Q128 64 160 94 Q134 114 100 108 Q66 114 40 94 Z" fill="#1e1338" stroke="' + c1 + '" stroke-width="2.4"/>' +
        '<circle cx="100" cy="108" r="22" fill="#140b29" stroke="' + c2 + '" stroke-width="2"/>' +
        '<polygon points="100,114 93,128 107,128" fill="' + c2 + '"/>' +
        '<circle cx="91" cy="103" r="3.5" fill="#ff5f7e"/><circle cx="109" cy="103" r="3.5" fill="#ff5f7e"/>' +
        '<ellipse cx="100" cy="156" rx="22" ry="18" fill="none" stroke="' + c2 + '" stroke-width="2"/>';
      break;
    case 'phantom':
      motif =
        '<path d="M100 50 C130 50 144 82 140 132 L146 184 L122 170 L100 186 L78 170 L54 184 L60 132 C56 82 70 50 100 50 Z" fill="#1c143a" stroke="' + c1 + '" stroke-width="2.4"/>' +
        '<circle cx="88" cy="104" r="5" fill="' + c2 + '"/><circle cx="112" cy="104" r="5" fill="' + c2 + '"/>' +
        '<path d="M84 62 L100 76 L116 62" fill="none" stroke="' + c2 + '" stroke-width="2"/>';
      break;
    case 'shard':
      motif =
        '<polygon points="100,40 134,116 100,192 66,116" fill="#1f1848" stroke="' + c1 + '" stroke-width="2.6"/>' +
        '<polygon points="100,66 120,116 100,166 80,116" fill="none" stroke="' + c2 + '" stroke-width="2"/>' +
        '<circle cx="100" cy="116" r="9" fill="' + c2 + '"/>';
      break;
    case 'keeper':
      motif =
        '<path d="M100 46 L142 74 L132 178 L100 194 L68 178 L58 74 Z" fill="#1b143b" stroke="' + c1 + '" stroke-width="2.6"/>' +
        '<circle cx="100" cy="106" r="24" fill="none" stroke="' + c2 + '" stroke-width="2.2"/>' +
        '<path d="M100 76 L100 136 M74 106 L126 106" stroke="' + c2 + '" stroke-width="2.2"/>' +
        '<circle cx="100" cy="106" r="6" fill="#fff"/>';
      break;
    case 'cherub':
      motif =
        '<path d="M44 104 Q68 68 92 104 Q72 126 44 104 Z M156 104 Q132 68 108 104 Q128 126 156 104 Z" fill="#2a194d" stroke="' + c1 + '" stroke-width="2"/>' +
        '<circle cx="100" cy="106" r="26" fill="#180e33" stroke="' + c2 + '" stroke-width="2.4"/>' +
        '<ellipse cx="100" cy="70" rx="22" ry="6" fill="none" stroke="' + c2 + '" stroke-width="2.2"/>' +
        '<circle cx="91" cy="106" r="4" fill="' + c2 + '"/><circle cx="109" cy="106" r="4" fill="' + c2 + '"/>';
      break;
    case 'boss_warden':
      motif =
        '<ellipse cx="100" cy="52" rx="44" ry="12" fill="none" stroke="' + c2 + '" stroke-width="3"/>' +
        '<path d="M40 116 L66 84 L74 148 Z M160 116 L134 84 L126 148 Z" fill="#2b143b" stroke="' + c1 + '" stroke-width="2.4"/>' +
        '<path d="M100 66 L134 114 L120 192 L80 192 L66 114 Z" fill="#1f1033" stroke="' + c2 + '" stroke-width="2.8"/>' +
        '<path d="M84 104 L95 110 L84 114 M116 104 L105 110 L116 114" stroke="#ff6f8e" stroke-width="2.8" stroke-linecap="round"/>' +
        '<path d="M100 128 L100 172 M84 146 L116 146" stroke="' + c2 + '" stroke-width="3" stroke-linecap="round"/>';
      break;
    case 'boss_archbishop':
      motif =
        '<path d="M100 32 L116 66 L142 54 L128 84 L72 84 L58 54 L84 66 Z" fill="none" stroke="' + c2 + '" stroke-width="2.6"/>' +
        '<circle cx="100" cy="104" r="30" fill="#160a2c" stroke="' + c1 + '" stroke-width="2.8"/>' +
        '<path d="M90 88 A16 16 0 1 0 114 116 A12 12 0 1 1 90 88 Z" fill="' + c2 + '"/>' +
        '<path d="M58 192 L76 134 L124 134 L142 192 Z" fill="#1f1038" stroke="' + c1 + '" stroke-width="2.6"/>' +
        '<circle cx="100" cy="160" r="10" fill="none" stroke="' + c2 + '" stroke-width="2.2"/>';
      break;
    case 'boss_seraph':
    default:
      motif =
        '<path d="M22 76 Q64 44 92 98 Q56 118 22 76 Z M178 76 Q136 44 108 98 Q144 118 178 76 Z" fill="#2c1248" stroke="' + c2 + '" stroke-width="2.4"/>' +
        '<path d="M32 132 Q68 106 94 132 Q66 156 32 132 Z M168 132 Q132 106 106 132 Q134 156 168 132 Z" fill="#220e3b" stroke="' + c1 + '" stroke-width="2.2"/>' +
        '<circle cx="100" cy="54" r="24" fill="none" stroke="' + c2 + '" stroke-width="2.6"/>' +
        '<polygon points="100,72 130,118 100,192 70,118" fill="#1b0b34" stroke="' + c2 + '" stroke-width="2.8"/>' +
        '<path d="M100 94 L106 114 L126 120 L106 126 L100 146 L94 126 L74 120 L94 114 Z" fill="' + c2 + '"/>';
      break;
  }

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260">' +
      '<defs>' +
        '<radialGradient id="eg" cx="50%" cy="42%" r="60%">' +
          '<stop offset="0%" stop-color="' + c1 + '" stop-opacity="0.48"/>' +
          '<stop offset="65%" stop-color="' + bg + '" stop-opacity="0.96"/>' +
          '<stop offset="100%" stop-color="#070414"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect width="200" height="260" fill="url(#eg)"/>' +
      '<path d="M26 248 L26 96 Q26 24 100 24 Q174 24 174 96 L174 248" fill="none" stroke="' + c2 + '" stroke-opacity="0.34" stroke-width="' + (isBoss ? '3' : '2') + '"/>' +
      '<circle cx="100" cy="116" r="' + (isBoss ? '72' : '56') + '" fill="none" stroke="' + c1 + '" stroke-opacity="0.32" stroke-dasharray="5 5" stroke-width="1.5"/>' +
      motif +
    '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const ENEMY_UNITS = {
  candle_imp: {
    id: 'candle_imp', name: '伪光烛灵', title: '圣堂小妖', isBoss: false,
    el: 'flame', motif: 'candle', color: '#ff8a6b', color2: '#ffd166', bg: '#261028',
    skillName: '灰烬烛火',
  },
  bell_wisp: {
    id: 'bell_wisp', name: '钟楼音魅', title: '回廊小妖', isBoss: false,
    el: 'shadow', motif: 'bell', color: '#b894ff', color2: '#7df9ff', bg: '#160d33',
    skillName: '哀钟震响',
  },
  stone_acolyte: {
    id: 'stone_acolyte', name: '石像小侍', title: '祭坛侍从', isBoss: false,
    el: 'light', motif: 'acolyte', color: '#d7c38a', color2: '#fff0b3', bg: '#1e162e',
    skillName: '祈石冲撞',
  },
  boss_bell_warden: {
    id: 'boss_bell_warden', name: '阿撒托', title: '守钟堕落圣徒 · BOSS', isBoss: true,
    el: 'shadow', motif: 'boss_warden', color: '#ff5f87', color2: '#ffd166', bg: '#2b0d2d',
    skillName: '末日丧钟',
  },

  thorn_spirit: {
    id: 'thorn_spirit', name: '荆棘悔灵', title: '苦修小妖', isBoss: false,
    el: 'shadow', motif: 'thorn', color: '#c084fc', color2: '#f472b6', bg: '#1d0d34',
    skillName: '苦痛藤刺',
  },
  censor_crow: {
    id: 'censor_crow', name: '香炉暗鸦', title: '圣歌小妖', isBoss: false,
    el: 'flame', motif: 'crow', color: '#fb7185', color2: '#fcd34d', bg: '#260e2a',
    skillName: '余烬鸦鸣',
  },
  choir_phantom: {
    id: 'choir_phantom', name: '诵诗幽影', title: '咏叹小妖', isBoss: false,
    el: 'frost', motif: 'phantom', color: '#7df9ff', color2: '#c4b5fd', bg: '#10183a',
    skillName: '寒夜圣咏',
  },
  boss_moon_archbishop: {
    id: 'boss_moon_archbishop', name: '塞勒涅', title: '晦月大司祭 · BOSS', isBoss: true,
    el: 'frost', motif: 'boss_archbishop', color: '#7df9ff', color2: '#e9d5ff', bg: '#121242',
    skillName: '月蚀忏悔录',
  },

  seraph_shard: {
    id: 'seraph_shard', name: '圣辉碎灵', title: '天阶小妖', isBoss: false,
    el: 'light', motif: 'shard', color: '#ffe08a', color2: '#ffffff', bg: '#24183d',
    skillName: '金耀棱刺',
  },
  seal_keeper: {
    id: 'seal_keeper', name: '七印石卫', title: '神殿守卫', isBoss: false,
    el: 'frost', motif: 'keeper', color: '#67e8f9', color2: '#fde68a', bg: '#111b40',
    skillName: '圣印镇压',
  },
  eclipse_cherub: {
    id: 'eclipse_cherub', name: '蚀翼小天使', title: '圣座侍从', isBoss: false,
    el: 'flame', motif: 'cherub', color: '#fda4af', color2: '#fde047', bg: '#291136',
    skillName: '堕羽星坠',
  },
  boss_fallen_seraph: {
    id: 'boss_fallen_seraph', name: '梅塔特隆', title: '终末炽天使 · BOSS', isBoss: true,
    el: 'light', motif: 'boss_seraph', color: '#ff6ec7', color2: '#ffd166', bg: '#2c0d3d',
    skillName: '神罚七重天',
  },
};

Object.values(ENEMY_UNITS).forEach((u) => {
  u.img = enemyPortraitSvg(u);
});

/* ---------------- 故事模式章节与宗教背景关卡 ---------------- */
const CHAPTERS = [
  {
    id: 'ch1',
    num: 'CHAPTER I',
    roman: 'Ⅰ',
    name: '晨钟圣殿',
    sub: 'SANCTUARY OF DAWN',
    religionTag: '圣光教廷 · 晨祷秘境',
    desc: '曾响彻大地的晨祷金钟已然蒙尘，虚假的烛火在石廊间摇曳。点亮圣坛第一缕星辉，驱散盘踞于礼拜堂的迷失妖灵。',
    color: '#ffd166',
    stages: [
      {
        id: 'c1_s1', chapterId: 'ch1', num: '1-1', name: '灰烬圣阶', rank: '朝圣初阶',
        lore: '朝圣者踏入圣殿前必经九十九级白石圣阶，传说凡心存杂念者，皆会在此遇见伪光化作的烛火精怪。',
        enemies: [
          { unit: 'candle_imp', hp: 240, atk: 14 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '伪光烛灵', title: '圣堂小妖', text: '“嘻嘻……迷途的信徒，这盏虚假的烛光，可比你的星火温暖得多呀？”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“圣典有言，凡借神名摇曳的幻火，终将在晨曦下熄灭。”' },
          { side: 'enemy', speaker: '伪光烛灵', title: '圣堂小妖', text: '“那就试着用你的闪光宝贝，吹熄我这第一簇灰烬之火吧！”' },
        ],
        reward: { gems: 70, starlight: 45 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c1_s2', chapterId: 'ch1', num: '1-2', name: '彩窗回廊', rank: '礼拜堂',
        lore: '彩色玻璃窗描绘着古神降临星光的圣迹，如今夜色渗入回廊，三只游荡的烛火小妖占据了圣歌长椅。',
        enemies: [
          { unit: 'candle_imp', hp: 165, atk: 12 },
          { unit: 'candle_imp', hp: 165, atk: 12 },
          { unit: 'candle_imp', hp: 165, atk: 12 },
        ],
        dialogues: [
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“彩窗上的圣徽正在黯淡，它们把回廊里的祈祷声吞噬了。”' },
          { side: 'enemy', speaker: '伪光烛灵群', title: '圣堂小妖', text: '“别唱什么圣歌啦！快融入我们的烛影舞步中吧！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“伙伴们，列阵！用最纯粹的流光，重映彩窗的圣辉！”' },
        ],
        reward: { gems: 90, starlight: 60 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c1_s3', chapterId: 'ch1', num: '1-3', name: '钟楼祷告室', rank: '圣音秘室',
        lore: '高耸钟楼是凡人与神明沟通的咽喉，被邪祟染指的音魅以哀鸣替代晨祷，扰乱了整座圣殿的秩序。',
        enemies: [
          { unit: 'bell_wisp', hp: 205, atk: 15 },
          { unit: 'bell_wisp', hp: 205, atk: 15 },
          { unit: 'bell_wisp', hp: 205, atk: 15 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '钟楼音魅', title: '回廊小妖', text: '“听啊，铜钟已哑，神明不再垂怜这座古老的石头牢笼了……”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“只要还有一道星火未熄，晨钟就一定会再次被敲响！”' },
          { side: 'enemy', speaker: '钟楼音魅', title: '回廊小妖', text: '“狂妄！让哀钟的回响撕碎你的祈祷吧！”' },
        ],
        reward: { gems: 110, starlight: 75 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c1_s4', chapterId: 'ch1', num: '1-4', name: '晨钟主祭坛', rank: '章节终战 · BOSS',
        isBossStage: true,
        lore: '圣殿最深处的主祭坛。昔日守钟圣徒阿撒托因怀疑信仰而堕落，如今率领两尊石像侍从镇守熄灭的圣火台。',
        enemies: [
          { unit: 'stone_acolyte', hp: 185, atk: 15 },
          { unit: 'boss_bell_warden', hp: 420, atk: 24 },
          { unit: 'stone_acolyte', hp: 185, atk: 15 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '阿撒托', title: '守钟堕落圣徒 · BOSS', text: '“止步吧，年幼的朝圣者。我守望这口古钟百年，却从未等来神谕。”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“神谕并非高悬天际的施舍，而是闪耀在每位并肩作战的宝贝心中。”' },
          { side: 'enemy', speaker: '阿撒托', title: '守钟堕落圣徒 · BOSS', text: '“石像侍从，护卫祭坛！若你的光芒真能穿透长夜，便以此钟为证！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“接下这记圣光裁决吧，让晨钟重新响彻圣殿！”' },
        ],
        reward: { gems: 180, starlight: 110 },
        firstBonus: { tickets: 3 },
      },
    ],
  },
  {
    id: 'ch2',
    num: 'CHAPTER II',
    roman: 'Ⅱ',
    name: '晦月修道院',
    sub: 'ABBEY OF THE VEILED MOON',
    religionTag: '苦修秘教 · 晦月忏悔',
    desc: '隐没于苍白雾海中的晦月修道院，曾是圣徒忏悔净心之地。如今月蚀教团倒悬圣徽，令整座修道院堕入无尽忏悔的幻梦。',
    color: '#a78bfa',
    stages: [
      {
        id: 'c2_s1', chapterId: 'ch2', num: '2-1', name: '忏悔石门', rank: '外院试炼',
        lore: '修道院外门刻满赎罪箴言，唯有一株吸食愧疚之念成长的荆棘悔灵盘踞石门之前，审视每一位来访者的过往。',
        enemies: [
          { unit: 'thorn_spirit', hp: 420, atk: 20 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '荆棘悔灵', title: '苦修小妖', text: '“跪下忏悔吧……你的心底难道没有一丝动摇与悔恨么？”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“真正的虔诚不是沉溺于过去的阴影，而是带着伤痕继续发光。”' },
          { side: 'enemy', speaker: '荆棘悔灵', title: '苦修小妖', text: '“那就以我的荆棘试炼你的信念！”' },
        ],
        reward: { gems: 130, starlight: 90 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c2_s2', chapterId: 'ch2', num: '2-2', name: '静默修道廊', rank: '苦修长廊',
        lore: '戒律规定修道士须在此保持千年静默，如今三只荆棘妖灵缠绕廊柱，任何踏入者都会被拖入无声的苦修幻象。',
        enemies: [
          { unit: 'thorn_spirit', hp: 250, atk: 18 },
          { unit: 'thorn_spirit', hp: 250, atk: 18 },
          { unit: 'thorn_spirit', hp: 250, atk: 18 },
        ],
        dialogues: [
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“长廊尽头的银月圣泉被荆棘封死了，我们得迅速突破这里。”' },
          { side: 'enemy', speaker: '荆棘悔灵群', title: '苦修小妖', text: '“噤声……静默即是救赎，不要唤醒沉睡的圣歌！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“以星辉破开荆棘，前方的银月正在等待重燃！”' },
        ],
        reward: { gems: 150, starlight: 105 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c2_s3', chapterId: 'ch2', num: '2-3', name: '提炉圣歌厅', rank: '焚香祈殿',
        lore: '沉香弥漫的穹顶歌厅内，原本用于供奉圣灵的金香炉被三只暗鸦妖精占据，灰烟化作遮蔽月色的黑幕。',
        enemies: [
          { unit: 'censor_crow', hp: 290, atk: 21 },
          { unit: 'censor_crow', hp: 290, atk: 21 },
          { unit: 'censor_crow', hp: 290, atk: 21 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '香炉暗鸦', title: '圣歌小妖', text: '“嘎嘎！圣香早已燃尽，现在升起的只有执念的余烬！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“黑烟遮不住真正的星辰，驱散这些扰乱圣歌的暗鸦！”' },
          { side: 'enemy', speaker: '香炉暗鸦', title: '圣歌小妖', text: '“休想靠近大司祭的忏悔堂！”' },
        ],
        reward: { gems: 180, starlight: 120 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c2_s4', chapterId: 'ch2', num: '2-4', name: '晦月忏悔堂', rank: '章节终战 · BOSS',
        isBossStage: true,
        lore: '晦月修道院的核心圣所。执掌月蚀圣典的大司祭塞勒涅端坐黑曜石教座，左右侍立着两具咏叹寒夜圣歌的幽影。',
        enemies: [
          { unit: 'choir_phantom', hp: 260, atk: 21 },
          { unit: 'boss_moon_archbishop', hp: 640, atk: 30 },
          { unit: 'choir_phantom', hp: 260, atk: 21 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '塞勒涅', title: '晦月大司祭 · BOSS', text: '“能穿越苦修长廊来到此处……你心中的星光，倒真有几分纯粹。”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“塞勒涅司祭，请归还被封印的星辉圣典，晦月不该成为人们自我囚禁的牢笼。”' },
          { side: 'enemy', speaker: '塞勒涅', title: '晦月大司祭 · BOSS', text: '“圣典只属于能承受月蚀寒夜的强者。诵诗幽影，随我吟唱终末忏悔曲！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“那就让我们的光芒，把这轮晦月重新点亮成满月吧！”' },
        ],
        reward: { gems: 260, starlight: 160 },
        firstBonus: { tickets: 4 },
      },
    ],
  },
  {
    id: 'ch3',
    num: 'CHAPTER III',
    roman: 'Ⅲ',
    name: '穹顶神域',
    sub: 'EMPYREAN CATHEDRAL',
    religionTag: '七重天穹 · 启示圣座',
    desc: '云海尽头矗立着古老宗教传说中的七重穹顶神域。唯有通过终末炽天使的启示试炼，星光宝贝的真辉才能照遍万界。',
    color: '#7df9ff',
    stages: [
      {
        id: 'c3_s1', chapterId: 'ch3', num: '3-1', name: '七印阶梯', rank: '云海天梯',
        lore: '由纯白圣石砌成的通天阶梯，漂浮的圣辉碎灵是神域最忠实的考验者，它会衡量朝圣者每一分共鸣之力。',
        enemies: [
          { unit: 'seraph_shard', hp: 680, atk: 26 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '圣辉碎灵', title: '天阶小妖', text: '“凡尘的星火，也想踏上七印天梯，觐见天穹圣座吗？”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“我们走过晨钟圣殿与晦月修道院，今日正是为回应天穹的召唤而来！”' },
          { side: 'enemy', speaker: '圣辉碎灵', title: '天阶小妖', text: '“既如此，便接下天阶的第一道金耀棱刺！”' },
        ],
        reward: { gems: 200, starlight: 135 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c3_s2', chapterId: 'ch3', num: '3-2', name: '圣咏金廊', rank: '天穹走廊',
        lore: '金色浮雕记录着创世最初的七道圣光，三道圣辉碎灵交织出光之结界，唯有默契的团队连携方能穿过。',
        enemies: [
          { unit: 'seraph_shard', hp: 360, atk: 24 },
          { unit: 'seraph_shard', hp: 360, atk: 24 },
          { unit: 'seraph_shard', hp: 360, atk: 24 },
        ],
        dialogues: [
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“穹顶的金光越来越炽烈了，大家注意调动圣愈与圣裁的节奏。”' },
          { side: 'enemy', speaker: '圣辉碎灵阵', title: '天阶小妖', text: '“光芒若不能融为一体，便会被神域的圣咏彻底折射消散！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“一起冲破圣咏金廊！”' },
        ],
        reward: { gems: 240, starlight: 160 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c3_s3', chapterId: 'ch3', num: '3-3', name: '启示石碑林', rank: '秘约圣林',
        lore: '七座镌刻神谕的巨大石碑静立云巅，古老的七印石卫守望于此，等待真正能读懂启示的持灯人。',
        enemies: [
          { unit: 'seal_keeper', hp: 410, atk: 27 },
          { unit: 'seal_keeper', hp: 410, atk: 27 },
          { unit: 'seal_keeper', hp: 410, atk: 27 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '七印石卫', title: '神殿守卫', text: '“七印未解，圣座不启。展现你与闪光宝贝之间最深的羁绊吧。”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“每一次升星与并肩作战，都是我们刻在星海上的誓约！”' },
          { side: 'enemy', speaker: '七印石卫', title: '神殿守卫', text: '“好！若能击碎我等圣印，前方便是终末圣座！”' },
        ],
        reward: { gems: 280, starlight: 190 },
        firstBonus: { tickets: 3 },
      },
      {
        id: 'c3_s4', chapterId: 'ch3', num: '3-4', name: '终末圣座', rank: '神域终章 · BOSS',
        isBossStage: true,
        lore: '穹顶神域至高祭坛。六翼炽天使梅塔特隆立于万丈流光之中，两侧翼护着两只相同的蚀翼小天使，降下最终的宗教启示试炼。',
        enemies: [
          { unit: 'eclipse_cherub', hp: 380, atk: 27 },
          { unit: 'boss_fallen_seraph', hp: 980, atk: 36 },
          { unit: 'eclipse_cherub', hp: 380, atk: 27 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '梅塔特隆', title: '终末炽天使 · BOSS', text: '“欢迎来到七重天穹的终点，星光司祭。你的旅途已令诸天星辰为你喝彩。”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“炽天使大人，我携全部闪光宝贝的祈愿而来，请赐予我们最终的启示试炼！”' },
          { side: 'enemy', speaker: '梅塔特隆', title: '终末炽天使 · BOSS', text: '“甚好！蚀翼侍从，展开天穹光翼！让世间见证流光与圣火交锋的奇迹！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“全员闪耀吧！在终末圣座上，奏响属于我们的星光圣歌！”' },
        ],
        reward: { gems: 420, starlight: 260 },
        firstBonus: { tickets: 6 },
      },
    ],
  },
];

const STAGES = CHAPTERS.reduce((acc, ch) => acc.concat(ch.stages), []);

/* ---------------- battle state defaults ---------------- */
function defaultBattleSave() {
  return {
    cleared: {},
    claimed: {},
    current: null,
    wins: 0,
    losses: 0,
    history: [],
  };
}
