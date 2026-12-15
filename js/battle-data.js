/* =========================================================
   闪光宝贝 · SHINING BABIES — battle-data.js
   Story Mode Chapters (4 Stages per Chapter, Stage 4 = BOSS),
   Progressive Matchup Formats (1v1 -> 2v1 -> 2v2 -> 3v3),
   Enemy Units, 24 Card Skills (ATK / HEAL / DEF Shield) & Holy Skills
   ========================================================= */

/* ---------------- elements（星相） ---------------- */
const ELEMENTS = {
  light:  { id: 'light',  name: '光', en: 'LIGHT',  glyph: '✦', color: '#ffe08a', deep: '#ff9f45', rgb: '255,224,138' },
  shadow: { id: 'shadow', name: '影', en: 'SHADOW', glyph: '☾', color: '#c9a6ff', deep: '#7a4dff', rgb: '201,166,255' },
  flame:  { id: 'flame',  name: '焰', en: 'FLAME',  glyph: '✹', color: '#ff8a6b', deep: '#ff3d6e', rgb: '255,138,107' },
  frost:  { id: 'frost',  name: '冰', en: 'FROST',  glyph: '❆', color: '#8fe9ff', deep: '#3aa8ff', rgb: '143,233,255' },
};

const COUNTERS = { light: 'shadow', shadow: 'flame', flame: 'frost', frost: 'light' };
const COUNTER_MUL = 1.32;
const WEAK_MUL = 0.88;

function elementEffect(atkEl, defEl) {
  if (COUNTERS[atkEl] === defEl) return COUNTER_MUL;
  if (COUNTERS[defEl] === atkEl) return WEAK_MUL;
  return 1;
}

/* ---------------- card -> element (all 24 cards) ---------------- */
const CARD_ELEMENT = {
  // 少女 12
  n_xiaoman:   'light',
  n_shuyu:     'shadow',
  r_yingxue:   'frost',
  r_mint:      'frost',
  r_neon:      'shadow',
  sr_shuangyue:'frost',
  sr_diemeng:  'shadow',
  sr_yuqin:    'light',
  ssr_xinglan: 'light',
  ssr_jiguang: 'frost',
  ssr_feiyan:  'flame',
  ur_guanghui: 'light',
  // 男角色 4
  r_boy_qiyue:     'light',
  r_boy_yuchen:    'shadow',
  sr_boy_linfeng:  'frost',
  ssr_boy_xuanyang:'flame',
  // 宠物 4
  pet_starfox:     'flame',
  pet_mochi:       'light',
  pet_shellturtle: 'frost',
  sr_pet_kirin:    'light',
  // 怪物 4
  mon_slime:       'frost',
  mon_golem:       'shadow',
  sr_mon_drake:    'flame',
  ssr_mon_aster:   'light',
};

/* ---------------- battle balance ---------------- */
const BATTLE = {
  playerBaseHp: 130,
  energyMax: 100,
  energyStart: 30,
  energyPerCard: 15,
  maxTeamSize: 3,
};

/* ---------------- player active skills ---------------- */
const PLAYER_SKILLS = [
  {
    id: 'holy_smite',
    name: '圣裁',
    fullName: '圣光裁决',
    cost: 40,
    icon: 'bolt',
    type: 'aoe',
    power: 36,
    desc: '降下圣殿裁决之光，对全体存活敌人造成星辉伤害。',
  },
  {
    id: 'sacred_heal',
    name: '圣愈',
    fullName: '圣愈祷言',
    cost: 35,
    icon: 'heart',
    type: 'heal',
    healPct: 0.30,
    desc: '吟唱祈福祷言，立即回复玩家 30% 整体生命值。',
  },
  {
    id: 'divine_radiance',
    name: '天罚',
    fullName: '穹顶天罚',
    cost: 75,
    icon: 'spark',
    type: 'super',
    power: 68,
    buffPct: 0.25,
    desc: '召唤神域极光轰击全体敌人，并使本回合友方伤害提升 25%。',
  },
];

/* ---------------- card battle skills (all 24 cards) ---------------- */
const CARD_SKILLS = {
  // 少女 12
  n_xiaoman:   { name: '暖灯祈愿', type: 'healStrike', heal: 14, mul: 0.95, desc: '挥洒微光打击敌人，并为全队回复生命。' },
  n_shuyu:     { name: '静谧圣言', type: 'strike',     energy: 10, mul: 1.05, desc: '以圣典符文冲击敌阵，额外凝聚圣能。' },
  r_yingxue:   { name: '落樱净界', type: 'strike',     mul: 1.15, desc: '唤起樱风扫过棋盘，净化敌方魔灵。' },
  r_mint:      { name: '清泉洗礼', type: 'healStrike', heal: 16, mul: 1.00, desc: '清澈圣水激荡打击，并滋润己方生命。' },
  r_neon:      { name: '光纹脉冲', type: 'pierce',     mul: 1.20, desc: '高速脉冲直击敌方核心。' },
  sr_shuangyue:{ name: '霜月咏叹', type: 'aoe',        mul: 0.85, desc: '释放冰月寒潮，波及全体敌方单位。' },
  sr_diemeng:  { name: '幻蝶祝福', type: 'healStrike', heal: 26, mul: 1.08, desc: '蝶影穿行棋盘打击敌人，并回复较多生命。' },
  sr_yuqin:    { name: '天音共鸣', type: 'healStrike', heal: 20, energy: 14, mul: 1.10, desc: '古琴圣音振荡全场，兼顾治疗与大量圣能补给。' },
  ssr_xinglan: { name: '星海圣歌', type: 'superAoe',   heal: 28, mul: 0.92, desc: '群星坠落棋盘，群体伤害并治愈全队生命。' },
  ssr_jiguang: { name: '极光神舞', type: 'double',     mul: 0.78, desc: '极光化作双段斩击，连续两次飞掠打击敌人。' },
  ssr_feiyan:  { name: '业火审讯', type: 'pierce',     mul: 1.48, desc: '凤凰圣焰倾泻，对单体敌目标造成爆发重创。' },
  ur_guanghui: { name: '万华圣临', type: 'superAoe',   heal: 34, mul: 1.04, desc: '神域光辉笼罩棋盘，横扫全体敌人并赋予高额治疗。' },

  // 男角色 4
  r_boy_qiyue:     { name: '星盾守护', type: 'shieldStrike', shield: 20, mul: 0.96, desc: '持盾冲锋打击敌人，并为全队提供星纹护盾。' },
  r_boy_yuchen:    { name: '星晶弹幕', type: 'strike',       energy: 10, mul: 1.12, desc: '投射折射星晶光束，精准打击并额外回复圣能。' },
  sr_boy_linfeng:  { name: '疾风二连', type: 'double',       mul: 0.68, desc: '化作青金残影，高速斩出两段疾风剑气。' },
  ssr_boy_xuanyang:{ name: '圣盾壁垒', type: 'shieldStrike', shield: 52, mul: 1.05, desc: '举起黄金巨盾震击敌人，并铸就巨额圣盾护佑全队。' },

  // 宠物 4
  pet_starfox:     { name: '星尾扑击', type: 'strike',       mul: 1.16, desc: '敏捷跃起扑击敌阵，造成灵巧单体伤害。' },
  pet_mochi:       { name: '云团呼噜', type: 'healStrike',   heal: 18, mul: 0.94, desc: '带着蓬松云气轻撞敌人，同时温柔回复全队生命。' },
  pet_shellturtle: { name: '琉璃龟甲', type: 'shieldStrike', shield: 22, mul: 0.92, desc: '凝结晶莹琉璃护盾，有效抵御敌方反击。' },
  sr_pet_kirin:    { name: '祥云护佑', type: 'shieldStrike', shield: 34, heal: 12, mul: 1.02, desc: '祥瑞光环同时提供护盾与轻量回血。' },

  // 怪物 4
  mon_slime:       { name: '凝胶缓冲', type: 'shieldStrike', shield: 19, mul: 0.92, desc: '软弹身躯冲撞敌人并凝结缓冲粘液盾。' },
  mon_golem:       { name: '岩盾重砸', type: 'shieldStrike', shield: 24, mul: 0.98, desc: '石拳重击目标并激活符文岩甲护盾。' },
  sr_mon_drake:    { name: '晶焰吐息', type: 'aoe',          mul: 0.86, desc: '喷吐绯红晶焰，对敌方全体造成灼烧打击。' },
  ssr_mon_aster:   { name: '星环铁壁', type: 'shieldStrike', shield: 56, mul: 1.02, isAoe: true, desc: '召唤星环震荡全体敌人，并展开超厚星环护盾。' },
};

/* ---------------- religious enemy units ---------------- */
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
  candle_elder: {
    id: 'candle_elder', name: '炽烛灵长', title: '回廊精英', isBoss: false,
    el: 'flame', motif: 'candle', color: '#ff5f87', color2: '#fff0b3', bg: '#30102d',
    skillName: '炽炎烛礼',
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

/* ---------------- 故事模式章节与圆形路径关卡 ---------------- */
const CHAPTERS = [
  {
    id: 'ch1',
    num: 'CHAPTER I',
    roman: 'Ⅰ',
    name: '晨钟圣殿',
    sub: 'SANCTUARY OF DAWN',
    religionTag: '圣光教廷 · 晨祷秘境',
    desc: '第 Ⅰ 章共 4 关 · 阵型从 1v1 逐步过渡到 3v3，第 4 关迎战守钟堕落圣徒 BOSS。',
    color: '#ffd166',
    stages: [
      {
        id: 'c1_s1', chapterId: 'ch1', num: '1-1', name: '灰烬圣阶', rank: '1v1 初试',
        allySlots: 1, format: '1v1',
        lore: '朝圣者踏入圣殿前的白石圣阶，只需派出 1 位主力即可驱散初遇的伪光烛灵。',
        enemies: [
          { unit: 'candle_imp', hp: 165, atk: 12 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '伪光烛灵', title: '圣堂小妖', text: '“嘻嘻……迷途的信徒，敢孤身一人踏上这级白石圣阶吗？”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“第一战，只需一位伙伴便足以吹熄你这簇虚假的灰烬之火！”' },
        ],
        reward: { gems: 70, starlight: 45 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c1_s2', chapterId: 'ch1', num: '1-2', name: '彩窗回廊', rank: '2v1 协战',
        allySlots: 2, format: '2v1',
        lore: '彩色玻璃窗前的炽烛灵长比普通小妖更为强韧，可上阵 2 张卡牌协同迎战！',
        enemies: [
          { unit: 'candle_elder', hp: 310, atk: 18 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '炽烛灵长', title: '回廊精英', text: '“单打独斗可穿不过回廊！我的炽炎烛礼会烧灼一切轻敌者！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“两位伙伴并肩上阵！用配合击破它的防御！”' },
        ],
        reward: { gems: 90, starlight: 60 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c1_s3', chapterId: 'ch1', num: '1-3', name: '钟楼祷告室', rank: '2v2 对阵',
        allySlots: 2, format: '2v2',
        lore: '两只钟楼音魅成双出现，以哀鸣回响夹击旅人，派出双人阵型稳扎稳打。',
        enemies: [
          { unit: 'bell_wisp', hp: 210, atk: 14 },
          { unit: 'bell_wisp', hp: 210, atk: 14 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '钟楼音魅', title: '回廊小妖', text: '“铜钟已哑，二重哀鸣将撕碎你的祈祷……”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“两两对阵，只要还有星火未熄，晨钟就一定会再次敲响！”' },
        ],
        reward: { gems: 110, starlight: 75 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c1_s4', chapterId: 'ch1', num: '1-4', name: '晨钟主祭坛', rank: '3v3 · BOSS',
        isBossStage: true,
        allySlots: 3, format: '3v3',
        lore: '圣殿深处主祭坛！守钟圣徒阿撒托率领两尊石像侍从出战，开启 3v3 全员对决！',
        enemies: [
          { unit: 'stone_acolyte', hp: 185, atk: 14 },
          { unit: 'boss_bell_warden', hp: 390, atk: 22 },
          { unit: 'stone_acolyte', hp: 185, atk: 14 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '阿撒托', title: '守钟堕落圣徒 · BOSS', text: '“止步吧，朝圣者。石像侍从，随我三阵齐列，试炼这束星光！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“三张主力全员出阵！接下这记圣光裁决，让晨钟重新响彻圣殿！”' },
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
    desc: '第 Ⅱ 章共 4 关 · 从 2v2 试炼推进至 3v3 满编，第 4 关迎战晦月大司祭塞勒涅 BOSS。',
    color: '#a78bfa',
    stages: [
      {
        id: 'c2_s1', chapterId: 'ch2', num: '2-1', name: '忏悔石门', rank: '2v2 外院',
        allySlots: 2, format: '2v2',
        lore: '修道院外门由两株荆棘悔灵把守，审视来访者的信念。',
        enemies: [
          { unit: 'thorn_spirit', hp: 250, atk: 17 },
          { unit: 'thorn_spirit', hp: 250, atk: 17 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '荆棘悔灵', title: '苦修小妖', text: '“双生荆棘已封锁石门，留下你的动摇与悔恨吧……”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“带着伤痕继续发光，才是真正的虔诚！”' },
        ],
        reward: { gems: 130, starlight: 90 },
        firstBonus: { tickets: 1 },
      },
      {
        id: 'c2_s2', chapterId: 'ch2', num: '2-2', name: '静默修道廊', rank: '3v2 突破',
        allySlots: 3, format: '3v2',
        lore: '苦修长廊首次开放 3 人编队，集中火力迅速击穿两只精锐荆棘悔灵。',
        enemies: [
          { unit: 'thorn_spirit', hp: 310, atk: 19 },
          { unit: 'censor_crow', hp: 310, atk: 20 },
        ],
        dialogues: [
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“三人成阵！以星辉破开苦修长廊的静默幻象！”' },
        ],
        reward: { gems: 150, starlight: 105 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c2_s3', chapterId: 'ch2', num: '2-3', name: '提炉圣歌厅', rank: '3v3 焚香',
        allySlots: 3, format: '3v3',
        lore: '三只香炉暗鸦盘旋歌厅穹顶，注意搭配治疗或防御护盾卡稳住血线。',
        enemies: [
          { unit: 'censor_crow', hp: 265, atk: 19 },
          { unit: 'censor_crow', hp: 265, atk: 19 },
          { unit: 'censor_crow', hp: 265, atk: 19 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '香炉暗鸦', title: '圣歌小妖', text: '“嘎嘎！黑烟遮月，休想靠近大司祭的忏悔堂！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“黑烟遮不住真正的星辰，全员齐上！”' },
        ],
        reward: { gems: 180, starlight: 120 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c2_s4', chapterId: 'ch2', num: '2-4', name: '晦月忏悔堂', rank: '3v3 · BOSS',
        isBossStage: true,
        allySlots: 3, format: '3v3',
        lore: '晦月修道院核心圣所。大司祭塞勒涅与两具诵诗幽影镇守月蚀教座。',
        enemies: [
          { unit: 'choir_phantom', hp: 245, atk: 20 },
          { unit: 'boss_moon_archbishop', hp: 560, atk: 28 },
          { unit: 'choir_phantom', hp: 245, atk: 20 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '塞勒涅', title: '晦月大司祭 · BOSS', text: '“圣典只属于能承受月蚀寒夜的强者。诵诗幽影，随我吟唱终末忏悔曲！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“把这轮晦月，重新点亮成满月吧！”' },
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
    desc: '第 Ⅲ 章共 4 关 · 高阶试炼全部 3v2 / 3v3，第 4 关终极迎战炽天使梅塔特隆 BOSS。',
    color: '#7df9ff',
    stages: [
      {
        id: 'c3_s1', chapterId: 'ch3', num: '3-1', name: '七印阶梯', rank: '3v2 云海',
        allySlots: 3, format: '3v2',
        lore: '通天白石阶梯前，两尊圣辉碎灵考验朝圣者主力队伍的爆发与续航。',
        enemies: [
          { unit: 'seraph_shard', hp: 390, atk: 24 },
          { unit: 'seraph_shard', hp: 390, atk: 24 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '圣辉碎灵', title: '天阶小妖', text: '“凡尘的星火，接下七印天梯的金耀棱刺！”' },
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“跨过天梯，迈向七重天穹！”' },
        ],
        reward: { gems: 200, starlight: 135 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c3_s2', chapterId: 'ch3', num: '3-2', name: '圣咏金廊', rank: '3v3 金廊',
        allySlots: 3, format: '3v3',
        lore: '三道圣辉碎灵交织光之结界，需充分利用升星/觉醒后的主力配合击破。',
        enemies: [
          { unit: 'seraph_shard', hp: 330, atk: 23 },
          { unit: 'seraph_shard', hp: 330, atk: 23 },
          { unit: 'seraph_shard', hp: 330, atk: 23 },
        ],
        dialogues: [
          { side: 'player', speaker: '星光司祭（你）', title: '流光传承者', text: '“注意调动圣愈、护盾与圣裁的节奏，冲破圣咏金廊！”' },
        ],
        reward: { gems: 240, starlight: 160 },
        firstBonus: { tickets: 2 },
      },
      {
        id: 'c3_s3', chapterId: 'ch3', num: '3-3', name: '启示石碑林', rank: '3v3 秘林',
        allySlots: 3, format: '3v3',
        lore: '古老七印石卫齐聚石碑林，等待真正能读懂启示的持灯人。',
        enemies: [
          { unit: 'seal_keeper', hp: 380, atk: 25 },
          { unit: 'seal_keeper', hp: 380, atk: 25 },
          { unit: 'seal_keeper', hp: 380, atk: 25 },
        ],
        dialogues: [
          { side: 'enemy', speaker: '七印石卫', title: '神殿守卫', text: '“七印未解，圣座不启。展现你与闪光宝贝最深的羁绊吧！”' },
        ],
        reward: { gems: 280, starlight: 190 },
        firstBonus: { tickets: 3 },
      },
      {
        id: 'c3_s4', chapterId: 'ch3', num: '3-4', name: '终末圣座', rank: '3v3 · 终极BOSS',
        isBossStage: true,
        allySlots: 3, format: '3v3',
        lore: '穹顶神域至高祭坛！六翼炽天使梅塔特隆率领双翼蚀翼小天使，降下最终启示试炼。',
        enemies: [
          { unit: 'eclipse_cherub', hp: 350, atk: 25 },
          { unit: 'boss_fallen_seraph', hp: 880, atk: 34 },
          { unit: 'eclipse_cherub', hp: 350, atk: 25 },
        ],
        dialogues: [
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
