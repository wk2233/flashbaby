/* =========================================================
   闪光宝贝 · SHINING BABIES — data.js
   All static game configuration.
   ========================================================= */

const RARITY = {
  R:   { key:'R',   name:'稀有·银卡',     rate:75, order:1, dust:10, color:'#b8c4d4', color2:'#eef3fa' },
  SR:  { key:'SR',  name:'超稀有·金闪',   rate:20, order:2, dust:30, color:'#f5a623', color2:'#fff0b3' },
  SSR: { key:'SSR', name:'传说·彩金流光', rate:5,  order:3, dust:80, color:'#ffd166', color2:'#7df9ff' },
};

const SERIES = {
  daily: {
    id:'daily', name:'日常物语', en:'DAILY STORY', color:'#ffb38a',
    desc:'烟火人间，皆是温柔',
    reward:{ gems:300, starlight:80 },
  },
  fantasy: {
    id:'fantasy', name:'霓虹幻想', en:'NEON FANTASY', color:'#a78bfa',
    desc:'梦与霓虹交织的夜',
    reward:{ gems:400, tickets:2, starlight:120 },
  },
  divine: {
    id:'divine', name:'星之神域', en:'DIVINE STARS', color:'#ffd166',
    desc:'群星之上的神明少女',
    reward:{ gems:600, tickets:3, starlight:200 },
  },
};

const CARDS = [
  {
    id:'n_xiaoman', name:'小满', title:'邻家女孩', series:'daily', rarity:'R', charm:150,
    img:'assets/webp/n_xiaoman.webp',
    quote:'“今天也辛苦啦，来杯热可可吗？”',
    intro:'住隔壁的温柔女孩，总在傍晚的咖啡馆靠窗位置，把一天里最后一点阳光留给你。',
  },
  {
    id:'n_shuyu', name:'书瑶', title:'图书馆少女', series:'daily', rarity:'R', charm:160,
    img:'assets/webp/n_shuyu.webp',
    quote:'“嘘——这一页，刚好写到心动。”',
    intro:'旧图书馆三楼的常客，指尖总沾着一点墨香。她说书里夹着的干花，是去年的春天。',
  },
  {
    id:'r_yingxue', name:'樱雪', title:'樱花少女', series:'daily', rarity:'R', charm:190,
    img:'assets/webp/r_yingxue.webp',
    quote:'“花瓣落下的速度，是每秒五厘米。”',
    intro:'四月的风经过她身边时会自动放慢。她抱着一小束樱枝，像是抱着整个春天。',
  },
  {
    id:'r_mint', name:'薄荷', title:'夏日汽水', series:'daily', rarity:'R', charm:200,
    img:'assets/webp/r_mint.webp',
    quote:'“气泡升起来的时候，夏天就开始了。”',
    intro:'泳池边最清凉的那一抹薄荷绿，玻璃杯壁上凝着水珠，也凝着整个夏天的光。',
  },
  {
    id:'r_neon', name:'霓虹', title:'夜行代码', series:'fantasy', rarity:'R', charm:210,
    img:'assets/webp/r_neon.webp',
    quote:'“雨夜的霓虹，是这座城市的心跳。”',
    intro:'穿梭在赛博街区的情报师，夹克上的光条会随她的心情变换颜色。',
  },
  {
    id:'sr_shuangyue', name:'霜月', title:'雪国公主', series:'fantasy', rarity:'SR', charm:380,
    img:'assets/webp/sr_shuangyue.webp',
    quote:'“雪落无声，而我听见了你的名字。”',
    intro:'永冬之国的王女，掌心里养着一片不会融化的初雪。她很少笑，笑起来却像整座冰宫都亮了灯。',
  },
  {
    id:'sr_diemeng', name:'蝶梦', title:'幻蝶之舞', series:'fantasy', rarity:'SR', charm:400,
    img:'assets/webp/sr_diemeng.webp',
    quote:'“梦里的蝴蝶，会替我记得你。”',
    intro:'紫色暮光里的梦境旅人，每一只蓝闪蝶都是她未说出口的心事。',
  },
  {
    id:'sr_yuqin', name:'玉琴', title:'月下琴音', series:'fantasy', rarity:'SR', charm:420,
    img:'assets/webp/sr_yuqin.webp',
    quote:'“一曲未终，月色已满衣。”',
    intro:'青瓦飞檐下抚琴的女子，弦音落处，梅枝上的月光便碎成一地流金。',
  },
  {
    id:'ssr_xinglan', name:'星澜', title:'星海歌姬', series:'divine', rarity:'SSR', charm:680,
    img:'assets/webp/ssr_xinglan.webp',
    quote:'“把整片星海，唱给你听。”',
    intro:'巡演于银河之间的歌姬，她的每一首歌，都会让一片新的星座亮起来。',
  },
  {
    id:'ssr_jiguang', name:'极光', title:'极光舞姬', series:'divine', rarity:'SSR', charm:700,
    img:'assets/webp/ssr_jiguang.webp',
    quote:'“极光是天空为我亮起的灯。”',
    intro:'雪山之巅的舞者，她抬手的瞬间，整片夜幕便垂下绿紫色的绸缎。',
  },
  {
    id:'ssr_feiyan', name:'绯焰', title:'烈焰女王', series:'divine', rarity:'SSR', charm:720,
    img:'assets/webp/ssr_feiyan.webp',
    quote:'“灰烬之上，才配谈重生。”',
    intro:'以余烬为冠的女王，身后展开的火焰羽翼，是一只涅槃了九次的凤凰。',
  },
  {
    id:'ur_guanghui', name:'光辉', title:'流光女神', series:'divine', rarity:'SSR', charm:860,
    img:'assets/webp/ur_guanghui.webp',
    quote:'“万般色彩，皆因你而闪耀。”',
    intro:'所有色彩的源头。她降临之时，光便有了形状——传说集齐十二位闪光宝贝的人，能看见她真正的笑容。',
  },
];

const CARD_MAP = {};
CARDS.forEach(c => { CARD_MAP[c.id] = c; });

/* 等级 */
const LEVEL_MAX = 50;
function levelUpCost(lv) {
  return { starlight: 12 + Math.max(1, lv) * 6 };
}
function levelMultiplier(lv) {
  return 1 + (Math.max(1, lv) - 1) * 0.06;
}

/* 星级（支持碎片+星辉，或纯星辉自主升星） */
const STAR_MAX = 5;
const STAR_MUL = [1, 1.18, 1.38, 1.62, 1.92];      // index = star - 1
const STAR_COST = {                                 // key = 当前星级
  1: { starlight: 40,  shardStarlight: 20,  shard: 1 },
  2: { starlight: 90,  shardStarlight: 45,  shard: 1 },
  3: { starlight: 180, shardStarlight: 90,  shard: 1 },
  4: { starlight: 320, shardStarlight: 160, shard: 1 },
};

/* 称号 */
const TITLES = [
  { min: 0,    name: '初来乍到' },
  { min: 500,  name: '闪光新星' },
  { min: 1500, name: '星辉收藏家' },
  { min: 3500, name: '流光鉴赏家' },
  { min: 6000, name: '闪耀大师' },
  { min: 9000, name: '万华之主' },
];

/* 卡池 */
const POOLS = {
  standard: {
    id:'standard', name:'星辉常驻', en:'STANDARD POOL', up:null,
    accent:'#ff9ecb', glow:'rgba(255,95,162,.5)',
    desc:'常驻卡池，包含全部 12 位 R / SR / SSR 闪光宝贝。十连必得 1~2 张 SSR。',
  },
  limited: {
    id:'limited', name:'月华限定', en:'LIMITED POOL', up:'ssr_jiguang',
    accent:'#7df9ff', glow:'rgba(94,231,255,.5)',
    desc:'限定 UP 卡池：极光 占 SSR 出率的 50%。十连必得 1~2 张 SSR。',
  },
};

const PULL_COST = { single: 60, ten: 540, tenTickets: 10 };

/* 保底 */
const PITY = { ssr: 10, ssrSoftStart: 8, tenMinSSR: 1, tenMaxSSR: 2 };

/* 签到 */
const SIGNIN_REWARDS = [
  { day:1, type:'gems',      amount:100 },
  { day:2, type:'tickets',   amount:1 },
  { day:3, type:'gems',      amount:150 },
  { day:4, type:'tickets',   amount:2 },
  { day:5, type:'gems',      amount:200 },
  { day:6, type:'starlight', amount:60 },
  { day:7, type:'sr',        amount:1 },
];

/* 每日任务 */
const DAILY_TASKS = [
  { id:'login', name:'今日登录', desc:'登录游戏即可完成',            points:20, reward:{ gems:20 } },
  { id:'pull',  name:'闪耀一抽', desc:'在卡池中抽卡 1 次',           points:30, reward:{ gems:30 } },
  { id:'view',  name:'欣赏宝贝', desc:'查看任意 3 张卡牌详情',       points:20, reward:{ starlight:20 }, target:3 },
  { id:'star',  name:'升星养成', desc:'任意卡牌升星 1 次',           points:30, reward:{ gems:30 } },
];
const DAILY_CHEST = { gems:100, tickets:1 };

/* 成就 */
const ACHIEVEMENTS = [
  { id:'collect4',  name:'初露锋芒', desc:'收集 4 位闪光宝贝',        metric:'owned',    target:4,    reward:{ gems:120 } },
  { id:'collect8',  name:'星辉收藏家', desc:'收集 8 位闪光宝贝',      metric:'owned',    target:8,    reward:{ gems:220 } },
  { id:'collect12', name:'万华卡集', desc:'集齐全部 12 位闪光宝贝',    metric:'owned',    target:12,   reward:{ gems:600, tickets:3 } },
  { id:'firstSSR',  name:'彩金降临', desc:'获得任意 1 张 SSR 彩金流光卡', metric:'ssr',    target:1,    reward:{ gems:300 } },
  { id:'star5',     name:'极致闪耀', desc:'任意卡牌升至 5 星',        metric:'maxstar',  target:5,    reward:{ gems:260, starlight:100 } },
  { id:'power6000', name:'闪耀大师', desc:'闪耀值达到 6000',          metric:'power',    target:6000, reward:{ gems:300, tickets:2 } },
  { id:'pulls100',  name:'星辉常客', desc:'累计抽卡 100 次',          metric:'pulls',    target:100,  reward:{ gems:400, tickets:2 } },
  { id:'fivestar3', name:'完美收藏', desc:'拥有 3 张 5 星卡牌',        metric:'fivestar', target:3,    reward:{ gems:500, tickets:5 } },
];

/* 商城 */
const GEM_PACKS = [
  { id:'g60',   rmb:6,   gems:60,   bonus:0 },
  { id:'g300',  rmb:30,  gems:300,  bonus:30 },
  { id:'g680',  rmb:68,  gems:680,  bonus:80 },
  { id:'g1280', rmb:128, gems:1280, bonus:180 },
  { id:'g3280', rmb:328, gems:3280, bonus:500 },
  { id:'g6480', rmb:648, gems:6480, bonus:1200 },
];

const MONTHLY_CARD = {
  id:'monthly', name:'闪耀月卡', rmb:30, days:30,
  instant:{ gems:300 },
  daily:{ gems:100, tickets:1 },
};

const NEWBIE_PACK = {
  id:'newbie', name:'新手闪耀礼包', rmb:6, tag:'超值',
  items:{ gems:300, tickets:3, sr:1 },
  desc:'300 钻石 + 星券 ×3 + 随机 SR 卡牌 ×1',
};

const LIMITED_PACK = {
  id:'limited', name:'月华限定礼包', rmb:18, tag:'限时',
  items:{ gems:600, tickets:10, starlight:150 },
  desc:'600 钻石 + 星券 ×10 + 星辉 ×150',
};

/* 免费福利（模拟激励视频） */
const FREE_WELFARE = {
  adGems:  { daily:3, gems:60 },
  adPull:  { daily:2 },
};

const NOTICES = [
  '新卡池「月华限定」开启，SSR 极光 概率 UP 中',
  '新手首次十连免费，每 10 抽必得 1~2 张 SSR 彩金流光卡',
  '每日签到第 7 天可领取随机 SR 金闪卡牌',
  '卡池以 R 银卡为主、少量 SR 金闪，每 10 抽必保底 SSR',
  '故事模式「晨钟圣殿 / 晦月修道院 / 穹顶神域」全面开放',
];
