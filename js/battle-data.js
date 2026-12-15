/* =========================================================
   闪光宝贝 · SHINING BABIES — battle-data.js
   Star Duel (星光对决) — static configuration for the
   single-player turn-based card battle mode.
   ========================================================= */

/* ---------------- elements（星相） ---------------- */
/* 四种星相：环相克  光 → 影 → 焰 → 冰 → 光 */
const ELEMENTS = {
  light: { id: 'light', name: '光', en: 'LIGHT', glyph: '✦', color: '#ffe08a', deep: '#ff9f45', rgb: '255,224,138' },
  shadow: { id: 'shadow', name: '影', en: 'SHADOW', glyph: '☾', color: '#c9a6ff', deep: '#7a4dff', rgb: '201,166,255' },
  flame: { id: 'flame', name: '焰', en: 'FLAME', glyph: '✹', color: '#ff8a6b', deep: '#ff3d6e', rgb: '255,138,107' },
  frost: { id: 'frost', name: '冰', en: 'FROST', glyph: '❆', color: '#8fe9ff', deep: '#3aa8ff', rgb: '143,233,255' },
};

/* counters[a] = 被 a 克制的属性 */
const COUNTERS = { light: 'shadow', shadow: 'flame', flame: 'frost', frost: 'light' };
const COUNTER_MUL = 1.5;
const WEAK_MUL = 0.75;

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
  playerHp: 60,
  enemyHp: 60,
  handSize: 5,
  energyStart: 0,
  energyPerTurn: 2,
  energyMax: 10,
  ultCost: 5,          // 能量大招消耗
  cardsPerTurn: 1,     // 每回合出牌次数
  winGems: 40,
  winStarlight: 15,
};

/* ---------------- signature skills（大招） ---------------- */
/* 每张卡拥有一个专属必杀，消耗能量 5 点触发 */
const CARD_SKILLS = {
  ur_guanghui: { name: '万华流光', desc: '对所有敌人造成 24 点真实伤害，并回复 6 点生命。' },
  ssr_xinglan: { name: '星海回响', desc: '造成 22 点伤害，随机弃掉对手 1 张手牌。' },
  ssr_jiguang: { name: '极光降临', desc: '造成 20 点伤害，并获得 1 点能量。' },
  ssr_feiyan:  { name: '绯红烬舞', desc: '造成 20 点伤害，并削减对手 2 点能量。' },
  sr_shuangyue:{ name: '霜月封印', desc: '造成 14 点伤害，对手下回合无法使用大招。' },
  sr_diemeng:  { name: '幻蝶迷梦', desc: '造成 12 点伤害，并回复 4 点生命。' },
  sr_yuqin:    { name: '月下清音', desc: '造成 12 点伤害，并抽 1 张牌。' },
  r_yingxue:   { name: '樱吹雪',   desc: '造成 9 点伤害。' },
  r_mint:      { name: '夏日零度', desc: '造成 9 点伤害。' },
  r_neon:      { name: '霓虹脉冲', desc: '造成 9 点伤害。' },
  n_xiaoman:   { name: '暖阳',     desc: '造成 6 点伤害，回复 2 点生命。' },
  n_shuyu:     { name: '静读',     desc: '造成 6 点伤害，抽 1 张牌。' },
};

/* 卡牌普攻：魅力值 → 伤害（见 battle.js calcDamage） */

/* ---------------- stages（关卡） ---------------- */
/* 每关：敌方阵容 + 敌方头衔 + 通关奖励 */
const STAGES = [
  {
    id: 'st1', name: '初试星光', sub: 'STAGE 01', rank: '入门',
    enemyName: '流萤', enemyTitle: '见习收藏家',
    line: '“让我看看，你的闪光宝贝有几分成色？”',
    enemyHp: 48,
    lineup: [
      { card: 'n_xiaoman', star: 1 },
      { card: 'n_shuyu', star: 1 },
      { card: 'n_shuyu', star: 1 },
    ],
    reward: { gems: 60, starlight: 20 },
    firstBonus: { tickets: 1 },
  },
  {
    id: 'st2', name: '霓虹回响', sub: 'STAGE 02', rank: '进阶',
    enemyName: '夜岚', enemyTitle: '霓虹猎人',
    line: '“雨夜的霓虹，从不属于弱者。”',
    enemyHp: 64,
    lineup: [
      { card: 'n_xiaoman', star: 2 },
      { card: 'r_yingxue', star: 1 },
      { card: 'r_mint', star: 1 },
    ],
    reward: { gems: 90, starlight: 30 },
    firstBonus: { tickets: 2 },
  },
  {
    id: 'st3', name: '雪夜试炼', sub: 'STAGE 03', rank: '困难',
    enemyName: '霜见', enemyTitle: '冰晶公主的亲卫',
    line: '“在冰封的王座前，跪下吧。”',
    enemyHp: 80,
    lineup: [
      { card: 'r_yingxue', star: 2 },
      { card: 'r_neon', star: 2 },
      { card: 'sr_shuangyue', star: 1 },
    ],
    reward: { gems: 120, starlight: 40 },
    firstBonus: { tickets: 3 },
  },
  {
    id: 'st4', name: '幻蝶之舞', sub: 'STAGE 04', rank: '精英',
    enemyName: '梦璃', enemyTitle: '幻境织梦师',
    line: '“嘘——你已经在我的梦里了。”',
    enemyHp: 96,
    lineup: [
      { card: 'r_neon', star: 3 },
      { card: 'sr_diemeng', star: 2 },
      { card: 'sr_yuqin', star: 2 },
    ],
    reward: { gems: 160, starlight: 50 },
    firstBonus: { tickets: 4 },
  },
  {
    id: 'st5', name: '星海歌姬', sub: 'STAGE 05', rank: '史诗',
    enemyName: '星璃', enemyTitle: '星海歌姬的应援团长',
    line: '“听——整片星海都在为她歌唱。”',
    enemyHp: 112,
    lineup: [
      { card: 'sr_shuangyue', star: 3 },
      { card: 'ssr_xinglan', star: 2 },
      { card: 'sr_diemeng', star: 3 },
    ],
    reward: { gems: 220, starlight: 60 },
    firstBonus: { tickets: 5 },
  },
  {
    id: 'st6', name: '极光终章', sub: 'STAGE 06', rank: '传说',
    enemyName: '凛汐', enemyTitle: '极光舞姬的宿敌',
    line: '“这一战，分出谁才是流光真正的主人。”',
    enemyHp: 130,
    lineup: [
      { card: 'ssr_jiguang', star: 3 },
      { card: 'ssr_feiyan', star: 3 },
      { card: 'ssr_xinglan', star: 3 },
    ],
    reward: { gems: 300, starlight: 80 },
    firstBonus: { tickets: 8 },
  },
];

/* ---------------- battle state defaults ---------------- */
function defaultBattleSave() {
  return {
    cleared: {},       // stageId → true
    claimed: {},       // stageId → true（首次通关额外奖励已领取）
    current: null,     // 当前进行中的关卡 id
    wins: 0,
    losses: 0,
    history: [],
  };
}

/* 敌方台词（开战 / 受伤 / 施放大招 / 败北） */
const ENEMY_LINES = {
  start: ['“准备好了吗？”', '“来吧，让我见识一下。”'],
  hit: ['“就这点程度？”', '“唔……有点意思。”', '“别得意的太早。”'],
  ult: ['“该认真了！”', '“受死吧！”', '“尝尝这招！”'],
  win: ['“果然还是太嫩了。”', '“下次再来吧。”'],
  lose: ['“竟然……输了？”', '“你……很强。”'],
};
