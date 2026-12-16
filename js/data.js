/* =========================================================
   闪光宝贝 · SHINING BABIES — data.js
   All static game configuration (24 cards: Girl / Boy / Pet / Monster,
   50-pull SSR pity, Star-up with duplicate fodder & SR/SSR Awakening).
   ========================================================= */

const RARITY = {
  R:   { key:'R',   name:'稀有·银卡',     rate:85, order:1, dust:10, color:'#b8c4d4', color2:'#eef3fa' },
  SR:  { key:'SR',  name:'超稀有·金闪',   rate:13, order:2, dust:30, color:'#f5a623', color2:'#fff0b3' },
  SSR: { key:'SSR', name:'传说·彩金流光', rate:2,  order:3, dust:80, color:'#ffd166', color2:'#7df9ff' },
};

const CARD_TYPES = {
  girl:    { id:'girl',    name:'少女',   color:'#ff9ecb' },
  boy:     { id:'boy',     name:'男角色', color:'#7df9ff' },
  pet:     { id:'pet',     name:'宠物',   color:'#a7f3d0' },
  monster: { id:'monster', name:'怪物',   color:'#fca5a5' },
};

const CARD_ROLES = {
  atk:  { id:'atk',  short:'攻', name:'攻击', color:'#ff7d9c', bg:'rgba(255,95,126,.88)' },
  heal: { id:'heal', short:'疗', name:'治疗', color:'#6ee7b7', bg:'rgba(16,185,129,.88)' },
  def:  { id:'def',  short:'防', name:'防御', color:'#7dd3fc', bg:'rgba(56,189,248,.88)' },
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
  companion: {
    id:'companion', name:'灵宠魔影', en:'SOUL COMPANIONS', color:'#7df9ff',
    desc:'萌宠奇兽与少年守护者',
    reward:{ gems:450, tickets:2, starlight:140 },
  },
  divine: {
    id:'divine', name:'星之神域', en:'DIVINE STARS', color:'#ffd166',
    desc:'群星之上的神明与圣盾',
    reward:{ gems:650, tickets:3, starlight:220 },
  },
  abyss: {
    id:'abyss', name:'深渊巨影', en:'ABYSS LORDS', color:'#ff6b4a',
    desc:'镇守关底的五尊灾厄',
    reward:{ gems:720, tickets:3, starlight:260 },
  },
  style: {
    id:'style', name:'万象风华', en:'MANY STYLES', color:'#f9a8d4',
    desc:'五种截然不同的闪耀',
    reward:{ gems:520, tickets:2, starlight:170 },
  },
};

const _svgArt = (typeof CARD_ART_SVG !== 'undefined') ? CARD_ART_SVG : {};

const CARDS = [
  /* ---------- 原有 12 张少女卡（补全类型与攻/疗/防特色） ---------- */
  {
    id:'n_xiaoman', name:'小满', title:'邻家女孩', series:'daily', type:'girl', role:'heal', rarity:'R', charm:150,
    img:'assets/webp/n_xiaoman.webp',
    trait:'暖心治疗 · 攻击同时稳定回复全队生命',
    quote:'“今天也辛苦啦，来杯热可可吗？”',
    intro:'住隔壁的温柔女孩，总在傍晚的咖啡馆靠窗位置，把一天里最后一点阳光留给你。',
  },
  {
    id:'n_shuyu', name:'书瑶', title:'图书馆少女', series:'daily', type:'girl', role:'atk', rarity:'R', charm:160,
    img:'assets/webp/n_shuyu.webp',
    trait:'圣能加速 · 单体打击并额外凝聚圣能',
    quote:'“嘘——这一页，刚好写到心动。”',
    intro:'旧图书馆三楼的常客，指尖总沾着一点墨香。她说书里夹着的干花，是去年的春天。',
  },
  {
    id:'r_yingxue', name:'樱雪', title:'樱花少女', series:'daily', type:'girl', role:'atk', rarity:'R', charm:190,
    img:'assets/webp/r_yingxue.webp',
    trait:'落樱连击 · 清爽稳定的前排单体输出',
    quote:'“花瓣落下的速度，是每秒五厘米。”',
    intro:'四月的风经过她身边时会自动放慢。她抱着一小束樱枝，像是抱着整个春天。',
  },
  {
    id:'r_mint', name:'薄荷', title:'夏日汽水', series:'daily', type:'girl', role:'heal', rarity:'R', charm:200,
    img:'assets/webp/r_mint.webp',
    trait:'清泉续航 · 攻击附带轻量群体回血',
    quote:'“气泡升起来的时候，夏天就开始了。”',
    intro:'泳池边最清凉的那一抹薄荷绿，玻璃杯壁上凝着水珠，也凝着整个夏天的光。',
  },
  {
    id:'r_neon', name:'霓虹', title:'夜行代码', series:'fantasy', type:'girl', role:'atk', rarity:'R', charm:210,
    img:'assets/webp/r_neon.webp',
    trait:'脉冲穿刺 · 对高防单体造成较高穿透伤害',
    quote:'“雨夜的霓虹，是这座城市的心跳。”',
    intro:'穿梭在赛博街区的情报师，夹克上的光条会随她的心情变换颜色。',
  },
  {
    id:'sr_shuangyue', name:'霜月', title:'雪国公主', series:'fantasy', type:'girl', role:'atk', rarity:'SR', charm:380,
    img:'assets/webp/sr_shuangyue.webp',
    trait:'群伤清场 · 释放寒潮波及敌方全员',
    quote:'“雪落无声，而我听见了你的名字。”',
    intro:'永冬之国的王女，掌心里养着一片不会融化的初雪。她很少笑，笑起来却像整座冰宫都亮了灯。',
  },
  {
    id:'sr_diemeng', name:'蝶梦', title:'幻蝶之舞', series:'fantasy', type:'girl', role:'heal', rarity:'SR', charm:400,
    img:'assets/webp/sr_diemeng.webp',
    trait:'强力治疗 · 打击敌人并大幅回复生命',
    quote:'“梦里的蝴蝶，会替我记得你。”',
    intro:'紫色暮光里的梦境旅人，每一只蓝闪蝶都是她未说出口的心事。',
  },
  {
    id:'sr_yuqin', name:'玉琴', title:'月下琴音', series:'fantasy', type:'girl', role:'heal', rarity:'SR', charm:420,
    img:'assets/webp/sr_yuqin.webp',
    trait:'圣能共鸣 · 兼顾团队回复与大量圣能补给',
    quote:'“一曲未终，月色已满衣。”',
    intro:'青瓦飞檐下抚琴的女子，弦音落处，梅枝上的月光便碎成一地流金。',
  },
  {
    id:'ssr_xinglan', name:'星澜', title:'星海歌姬', series:'divine', type:'girl', role:'heal', rarity:'SSR', charm:680,
    img:'assets/webp/ssr_xinglan.webp',
    trait:'SSR 治疗核心 · 群体星光打击同时治愈全队',
    quote:'“把整片星海，唱给你听。”',
    intro:'巡演于银河之间的歌姬，她的每一首歌，都会让一片新的星座亮起来。',
  },
  {
    id:'ssr_jiguang', name:'极光', title:'极光舞姬', series:'divine', type:'girl', role:'atk', rarity:'SSR', charm:700,
    img:'assets/webp/ssr_jiguang.webp',
    trait:'SSR 攻击核心 · 极光双段连斩爆发破敌',
    quote:'“极光是天空为我亮起的灯。”',
    intro:'雪山之巅的舞者，她抬手的瞬间，整片夜幕便垂下绿紫色的绸缎。',
  },
  {
    id:'ssr_feiyan', name:'绯焰', title:'烈焰女王', series:'divine', type:'girl', role:'atk', rarity:'SSR', charm:720,
    img:'assets/webp/ssr_feiyan.webp',
    trait:'SSR 单体攻坚 · 高倍率业火审讯斩杀 BOSS',
    quote:'“灰烬之上，才配谈重生。”',
    intro:'以余烬为冠的女王，身后展开的火焰羽翼，是一只涅槃了九次的凤凰。',
  },
  {
    id:'ur_guanghui', name:'光辉', title:'流光女神', series:'divine', type:'girl', role:'heal', rarity:'SSR', charm:820,
    img:'assets/webp/ur_guanghui.webp',
    trait:'SSR 全能治疗 · 横扫敌阵并赋予高额圣愈',
    quote:'“万般色彩，皆因你而闪耀。”',
    intro:'所有色彩的源头。她降临之时，光便有了形状——传说集齐闪光宝贝的人，能看见她真正的笑容。',
  },

  /* ---------- 新增 12 张卡：男角色 / 宠物 / 怪物 ---------- */
  {
    id:'r_boy_qiyue', name:'启越', title:'见习星骑', series:'daily', type:'boy', role:'def', rarity:'R', charm:175,
    img:_svgArt.r_boy_qiyue || 'assets/webp/n_xiaoman.webp',
    trait:'初阶护盾 · 出击并为全队展开星纹护盾',
    quote:'“站到我身后，这面星盾不会碎。”',
    intro:'圣殿骑士团最年轻的见习生，哪怕盾牌还带着划痕，也永远挡在伙伴身前。',
  },
  {
    id:'r_boy_yuchen', name:'语尘', title:'星术学徒', series:'fantasy', type:'boy', role:'atk', rarity:'R', charm:195,
    img:_svgArt.r_boy_yuchen || 'assets/webp/n_shuyu.webp',
    trait:'星晶飞弹 · 稳定单体法术伤害并蓄能',
    quote:'“星轨的每一次折射，我都算得清清楚楚。”',
    intro:'总是戴着单片星镜的少年魔导士，擅长把散落的星尘凝成高能脉冲。',
  },
  {
    id:'sr_boy_linfeng', name:'凛风', title:'疾风剑客', series:'fantasy', type:'boy', role:'atk', rarity:'SR', charm:410,
    img:_svgArt.sr_boy_linfeng || 'assets/webp/sr_shuangyue.webp',
    trait:'疾风二连 · 高速两段风刃连续追击',
    quote:'“风停的时候，胜负早就决定了。”',
    intro:'游走于霓虹高塔间的自由剑客，剑锋过处只留下一道青金残影。',
  },
  {
    id:'ssr_boy_xuanyang', name:'玄阳', title:'圣盾统帅', series:'divine', type:'boy', role:'def', rarity:'SSR', charm:710,
    img:_svgArt.ssr_boy_xuanyang || 'assets/webp/ur_guanghui.webp',
    trait:'SSR 防御统帅 · 展开巨额黄金圣盾护佑全队',
    quote:'“只要我举起圣盾，长夜便无法越雷池一步。”',
    intro:'统御神域近卫的黄金骑士长，炽金光翼与巨盾是他守护契约的永恒象征。',
  },

  {
    id:'pet_starfox', name:'星尾狐', title:'流光萌宠', series:'companion', type:'pet', role:'atk', rarity:'R', charm:180,
    img:_svgArt.pet_starfox || 'assets/webp/r_yingxue.webp',
    trait:'星尾扑击 · 敏捷灵巧的单体突袭输出',
    quote:'“嗷呜——尾巴尖上的星星可不能乱摸！”',
    intro:'诞生于陨星草甸的小灵狐，高兴时蓬松尾巴会洒出温柔的粉色星粉。',
  },
  {
    id:'pet_mochi', name:'云团喵', title:'治愈云宠', series:'companion', type:'pet', role:'heal', rarity:'R', charm:185,
    img:_svgArt.pet_mochi || 'assets/webp/r_mint.webp',
    trait:'呼噜治愈 · 轻撞敌人并为全队柔和回血',
    quote:'“喵呜~ 趴在云朵上，伤痛就会飞走啦。”',
    intro:'踩着蓬松浮云旅行的软萌小猫，脖子上的四叶草铃铛一响就会带来好心情。',
  },
  {
    id:'pet_shellturtle', name:'琉璃龟', title:'晶壳灵宠', series:'companion', type:'pet', role:'def', rarity:'R', charm:170,
    img:_svgArt.pet_shellturtle || 'assets/webp/n_xiaoman.webp',
    trait:'琉璃护甲 · 凝结水蓝晶盾抵挡伤害',
    quote:'“慢慢来没关系，我的背壳超硬的！”',
    intro:'栖息在星泉浅滩的小水龟，背甲折射出清澈的琉璃光晕。',
  },
  {
    id:'sr_pet_kirin', name:'玉角灵麟', title:'祥瑞圣宠', series:'companion', type:'pet', role:'def', rarity:'SR', charm:395,
    img:_svgArt.sr_pet_kirin || 'assets/webp/sr_yuqin.webp',
    trait:'祥云守护 · 赐予厚实护盾并小幅回血',
    quote:'“玉角轻鸣，万邪退散，祥云护体。”',
    intro:'古圣殿画卷中走出的瑞兽幼崽，踏云而行，是队伍最可靠的守护灵。',
  },

  {
    id:'mon_slime', name:'星露史莱姆', title:'果冻魔灵', series:'companion', type:'monster', role:'def', rarity:'R', charm:165,
    img:_svgArt.mon_slime || 'assets/webp/r_mint.webp',
    trait:'弹性缓冲 · 吸收冲击并生成轻量粘液盾',
    quote:'“咕噜噜……弹走所有坏家伙！”',
    intro:'吞食过晨露星晶的蓝宝石史莱姆，性格温顺，喜欢模仿人类挥手。',
  },
  {
    id:'mon_golem', name:'符文魔像', title:'石卫魔物', series:'companion', type:'monster', role:'def', rarity:'R', charm:190,
    img:_svgArt.mon_golem || 'assets/webp/r_neon.webp',
    trait:'岩壁壁垒 · 重击并生成坚实符文护盾',
    quote:'“指令确认：守护契约者，直到石核碎裂。”',
    intro:'古代神殿遗迹苏醒的石偶护卫，胸口的金色符文仍在忠诚跳动。',
  },
  {
    id:'sr_mon_drake', name:'绯晶幼龙', title:'龙裔魔兽', series:'companion', type:'monster', role:'atk', rarity:'SR', charm:415,
    img:_svgArt.sr_mon_drake || 'assets/webp/sr_diemeng.webp',
    trait:'晶焰吐息 · 群体灼烧打击敌方全体',
    quote:'“别看我小，我的晶体龙息可是超烫的！”',
    intro:'背生红晶翼的幼年宝石龙，一旦认主就会用最炽烈的龙炎为你开路。',
  },
  {
    id:'ssr_mon_aster', name:'穹盾巨兽', title:'星环巨像', series:'divine', type:'monster', role:'def', rarity:'SSR', charm:705,
    img:_svgArt.ssr_mon_aster || 'assets/webp/ssr_feiyan.webp',
    trait:'SSR 终极壁垒 · 群体震荡并铸就超厚星环护盾',
    quote:'“星环旋转之处，一切灾厄皆成尘埃。”',
    intro:'沉睡于七重天穹之下的星核守护巨兽，周身环绕的星环能挡下陨石冲击。',
  },

  /* ---------- 新生成闪卡：宠物 / 妖怪 / Boss / 男性 / 风格美女 ---------- */
  {
    id:'pet_xingrong', name:'星绒', title:'星云灵猫', series:'companion', type:'pet', role:'heal', rarity:'R', charm:185,
    img:'assets/cards/generated/pet_xingrong.jpg',
    trait:'星绒抚慰 · 轻击敌人并为全队回复生命',
    quote:'“额心的星，会替你记住温柔。”',
    intro:'栖在星云窗台的银白长毛猫，高兴时毛尖会洒出细碎的星屑。',
  },
  {
    id:'pet_yanwan', name:'焰丸', title:'灯会火狐', series:'companion', type:'pet', role:'atk', rarity:'R', charm:190,
    img:'assets/cards/generated/pet_yanwan.jpg',
    trait:'焰尾扑击 · 灵巧的单体火焰突袭',
    quote:'“尾巴尖着火了？那是在打招呼！”',
    intro:'灯会夜里最亮的一小团赤狐，铃铛一响，火星就跟着跳。',
  },
  {
    id:'pet_shuangli', name:'霜梨', title:'雪夜枭宠', series:'companion', type:'pet', role:'def', rarity:'R', charm:175,
    img:'assets/cards/generated/pet_shuangli.jpg',
    trait:'霜羽结界 · 展开冰羽护盾抵挡伤害',
    quote:'“围巾借你，风就吹不到了。”',
    intro:'蹲在结霜窗台的圆滚雪鸮，蓝围巾底下藏着一整晚的安静。',
  },
  {
    id:'pet_qinglin', name:'青鳞', title:'茶杯小龙', series:'companion', type:'pet', role:'heal', rarity:'SR', charm:400,
    img:'assets/cards/generated/pet_qinglin.jpg',
    trait:'青鳞吐息 · 群体滋润并稳定回复',
    quote:'“莲池刚好够我游一圈。”',
    intro:'蜷在瓷茶杯里的翡翠小龙，吐出的雾气会开成一朵莲。',
  },
  {
    id:'pet_yinglu', name:'萤鹿', title:'暮野幼鹿', series:'companion', type:'pet', role:'atk', rarity:'R', charm:180,
    img:'assets/cards/generated/pet_yinglu.jpg',
    trait:'萤角冲撞 · 稳定的前排单体输出',
    quote:'“跟着角上的光走，就不会迷路。”',
    intro:'黄昏草甸上的幼鹿，鹿角挂着不会熄的萤火。',
  },
  {
    id:'yokai_jiuwei', name:'九尾灯狐', title:'神社狐兽', series:'companion', type:'monster', role:'atk', rarity:'SR', charm:420,
    img:'assets/cards/generated/yokai_jiuwei.jpg',
    trait:'九尾灯火 · 灯焰波及敌方全体',
    quote:'“九盏灯都亮了，你还要往前走吗？”',
    intro:'夜神社前的白狐，九条尾巴各自悬着一盏不肯灭的灯。',
  },
  {
    id:'yokai_kappa', name:'河童', title:'荷塘水妖', series:'companion', type:'monster', role:'def', rarity:'R', charm:170,
    img:'assets/cards/generated/yokai_kappa.jpg',
    trait:'河童水皿 · 水膜护盾吸收冲击',
    quote:'“头顶这盘水，可不能洒。”',
    intro:'月下荷塘的绿皮河童，笑起来一口尖牙，脾气却不算坏。',
  },
  {
    id:'yokai_boruo', name:'般若', title:'怒面鬼罗', series:'companion', type:'monster', role:'atk', rarity:'SR', charm:430,
    img:'assets/cards/generated/yokai_boruo.jpg',
    trait:'般若怒斩 · 高倍率单体鬼斩',
    quote:'“花瓣落下之前，怨就已经到了。”',
    intro:'雷雨与白花之间的鬼面，双角撕开夜色，赤目锁死来者。',
  },
  {
    id:'yokai_huashu', name:'花树妖', title:'樱苔树精', series:'companion', type:'monster', role:'heal', rarity:'SR', charm:405,
    img:'assets/cards/generated/yokai_huashu.jpg',
    trait:'花树回春 · 打击敌人并回复较多生命',
    quote:'“根还在，春天就会回来。”',
    intro:'鸟居下苏醒的古树，苔发里开满不肯谢的樱。',
  },
  {
    id:'yokai_jiangshi', name:'僵尸', title:'月下官僵', series:'companion', type:'monster', role:'atk', rarity:'R', charm:188,
    img:'assets/cards/generated/yokai_jiangshi.jpg',
    trait:'符纸僵击 · 僵直的单体突进打击',
    quote:'“……符还没掉，你先别跑。”',
    intro:'青雾坟场里蹦出来的官袍僵尸，额上的符纸是它唯一的刹车。',
  },
  {
    id:'boss_ronghe', name:'熔核龙王', title:'火山灾厄', series:'abyss', type:'monster', role:'atk', rarity:'SSR', charm:740,
    img:'assets/cards/generated/boss_ronghe.jpg',
    trait:'SSR 熔核攻坚 · 超高倍率单体熔火',
    quote:'“整座火山，都是我的心跳。”',
    intro:'黑曜鳞甲裂开岩浆的龙王，神殿在它脚下只是一粒余烬。',
  },
  {
    id:'boss_shuanghai', name:'霜骸巨像', title:'冰原泰坦', series:'abyss', type:'monster', role:'def', rarity:'SSR', charm:730,
    img:'assets/cards/generated/boss_shuanghai.jpg',
    trait:'SSR 霜骸壁垒 · 超厚冰盾并震击敌人',
    quote:'“独眼睁开的时候，暴风雪才算开始。”',
    intro:'冰原废殿中央的骨与冰巨像，一颗蓝眼照亮整片暴风雪。',
  },
  {
    id:'boss_xukong', name:'虚空观星者', title:'星环巨眼', series:'abyss', type:'monster', role:'atk', rarity:'SSR', charm:750,
    img:'assets/cards/generated/boss_xukong.jpg',
    trait:'SSR 虚空凝视 · 群体星环打击',
    quote:'“被看见的人，会先失去方向。”',
    intro:'神殿穹顶上的巨眼，金环与星翼一起缓慢转动。',
  },
  {
    id:'boss_leiting', name:'雷霆机神', title:'黑金魔神', series:'abyss', type:'monster', role:'atk', rarity:'SSR', charm:735,
    img:'assets/cards/generated/boss_leiting.jpg',
    trait:'SSR 雷霆连斩 · 两段高额雷击',
    quote:'“雨停之前，不会有第二个人站着。”',
    intro:'风暴里走下来的黑金机甲，长枪一落，山脊就被劈开。',
  },
  {
    id:'boss_shenyuan', name:'深渊祀主', title:'沉没主教', series:'abyss', type:'monster', role:'def', rarity:'SSR', charm:728,
    img:'assets/cards/generated/boss_shenyuan.jpg',
    trait:'SSR 深渊潮汐 · 群体震荡并展开厚盾',
    quote:'“潮水会替我记住每一个名字。”',
    intro:'沉没教堂的多目祀主，珊瑚冠与触手披风一起发光。',
  },
  {
    id:'male_baize', name:'白泽', title:'竹林剑客', series:'daily', type:'boy', role:'atk', rarity:'SR', charm:410,
    img:'assets/cards/generated/male_baize.jpg',
    trait:'白泽剑气 · 清冽稳定的单体剑击',
    quote:'“竹叶停的时候，剑已经收回去了。”',
    intro:'月下竹林的墨发剑客，衣摆上的银纹比刀光更安静。',
  },
  {
    id:'male_jinqi', name:'烬骑', title:'余烬骑士', series:'fantasy', type:'boy', role:'def', rarity:'SR', charm:425,
    img:'assets/cards/generated/male_jinqi.jpg',
    trait:'烬骑守阵 · 重击并铸就余烬护盾',
    quote:'“甲还热着，就还能再挡一次。”',
    intro:'黄昏战场上的赤发骑士，黑甲裂缝里流着不肯灭的火。',
  },
  {
    id:'male_chaofeng', name:'潮风', title:'海边旅人', series:'daily', type:'boy', role:'heal', rarity:'R', charm:195,
    img:'assets/cards/generated/male_chaofeng.jpg',
    trait:'潮风治愈 · 轻击并回复全队',
    quote:'“日落还没走完，伤就可以先歇一歇。”',
    intro:'栈桥尽头笑得很大声的青年，衬衫上全是海风和盐。',
  },
  {
    id:'male_xinghang', name:'星航', title:'银河舰长', series:'divine', type:'boy', role:'heal', rarity:'SSR', charm:710,
    img:'assets/cards/generated/male_xinghang.jpg',
    trait:'SSR 星航祷歌 · 群体星击并治愈全队',
    quote:'“航线还在，大家就还能回家。”',
    intro:'白金舰长披风后面是一整面银河，他很少提高音量。',
  },
  {
    id:'male_yema', name:'夜码', title:'霓虹黑客', series:'fantasy', type:'boy', role:'atk', rarity:'SR', charm:415,
    img:'assets/cards/generated/male_yema.jpg',
    trait:'夜码脉冲 · 穿透护甲的单体数据斩',
    quote:'“雨一停，这条街的后门就关了。”',
    intro:'霓虹雨夜里的黑客，青发丝和光屏一起闪。',
  },
  {
    id:'beauty_feitian', name:'飞天', title:'敦煌散花', series:'style', type:'girl', role:'heal', rarity:'SSR', charm:760,
    img:'assets/cards/generated/beauty_feitian.jpg',
    trait:'SSR 飞天散花 · 群体祝福并回复大量生命',
    quote:'“飘带转一圈，花就落到你肩上。”',
    intro:'石青与朱砂之间起舞的飞天，莲与光环跟着她一起转。',
  },
  {
    id:'beauty_gothic', name:'哥特', title:'玫瑰夜夫人', series:'style', type:'girl', role:'atk', rarity:'SR', charm:440,
    img:'assets/cards/generated/beauty_gothic.jpg',
    trait:'玫瑰刺 · 高倍率单体夜袭',
    quote:'“月光照到第三朵玫瑰时，你就已经输了。”',
    intro:'教堂与红玫瑰之间的黑天鹅绒，红酒色的眼睛很少眨眼。',
  },
  {
    id:'beauty_jishi', name:'机师', title:'橙焰驾驶员', series:'style', type:'girl', role:'atk', rarity:'SR', charm:418,
    img:'assets/cards/generated/beauty_jishi.jpg',
    trait:'机师连射 · 两段利落的驾驶舱火力',
    quote:'“座舱盖合上之后，就只听我的。”',
    intro:'橙色飞行服的机师，身后那台机甲比夜还高。',
  },
  {
    id:'beauty_yulin', name:'雨林', title:'羽冠祭司', series:'style', type:'girl', role:'heal', rarity:'SR', charm:435,
    img:'assets/cards/generated/beauty_yulin.jpg',
    trait:'雨林祝祷 · 强力治疗并小幅群体打击',
    quote:'“雨还在下，叶子就会把伤盖住。”',
    intro:'热带暴雨里的祭司，羽冠和面纹都在发光。',
  },
  {
    id:'beauty_shizhuang', name:'时装', title:'夜城主理', series:'style', type:'girl', role:'atk', rarity:'R', charm:210,
    img:'assets/cards/generated/beauty_shizhuang.jpg',
    trait:'时装裁击 · 干脆的单体切割',
    quote:'“这一刀，只留在布料上看不见的地方。”',
    intro:'玻璃幕墙前的短发主理人，白礼服比夜色更干净。',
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

/* 觉醒（仅 SR / SSR，消耗 1 张相同卡牌重复卡 + 星辉） */
const AWAKE_MAX = 5;
function awakeMultiplier(awake = 0) {
  return 1 + Math.max(0, awake) * 0.20;
}
function awakeCost(curAwake = 0) {
  return { dupes: 1, starlight: 60 + Math.max(0, curAwake) * 50 };
}

/* 星级（支持消耗任意不同重复卡升星，或高额星辉自主升星） */
const STAR_MAX = 5;
const STAR_MUL = [1, 1.18, 1.38, 1.62, 1.92];
const STAR_COST = {
  1: { fodder: 1, starlight: 20, pureStarlight: 60 },
  2: { fodder: 2, starlight: 40, pureStarlight: 120 },
  3: { fodder: 2, starlight: 75, pureStarlight: 220 },
  4: { fodder: 3, starlight: 130, pureStarlight: 380 },
};

/* 称号 */
const TITLES = [
  { min: 0,     name: '初来乍到' },
  { min: 600,   name: '闪光新星' },
  { min: 1800,  name: '星辉收藏家' },
  { min: 4200,  name: '流光鉴赏家' },
  { min: 7500,  name: '闪耀大师' },
  { min: 12000, name: '万华之主' },
];

/* 卡池 */
const POOLS = {
  standard: {
    id:'standard', name:'星辉常驻', en:'STANDARD POOL', up:null,
    accent:'#ff9ecb', glow:'rgba(255,95,162,.5)',
    desc:'包含少女、男角色、宠物、妖怪与 Boss 全部卡牌。飞入时先显示普通卡背，十连保底 SR，50 抽必出 SSR。',
  },
  limited: {
    id:'limited', name:'月华限定', en:'LIMITED POOL', up:'ssr_jiguang',
    accent:'#7df9ff', glow:'rgba(94,231,255,.5)',
    desc:'限定 UP 卡池：SSR「极光」占 SSR 出率的 50%。十连保底 SR，50 抽必出 SSR。',
  },
};

const PULL_COST = { single: 60, ten: 540, tenTickets: 10 };

/* 50 抽保底配置 */
const PITY = { ssr: 50, ssrSoftStart: 40 };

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
  { id:'star',  name:'升星养成', desc:'任意卡牌升星或觉醒 1 次',     points:30, reward:{ gems:30 } },
];
const DAILY_CHEST = { gems:100, tickets:1 };

/* 成就 */
const ACHIEVEMENTS = [
  { id:'collect4',  name:'初露锋芒',   desc:'收集 4 张不同闪光卡牌',       metric:'owned',    target:4,    reward:{ gems:120 } },
  { id:'collect12', name:'星辉收藏家', desc:'收集 12 张不同闪光卡牌',      metric:'owned',    target:12,   reward:{ gems:260, tickets:2 } },
  { id:'collect24', name:'万华全图鉴', desc:'集齐全部闪光卡牌',          metric:'owned',    target:49,   reward:{ gems:800, tickets:5 } },
  { id:'firstSSR',  name:'彩金降临',   desc:'获得任意 1 张 SSR 彩金流光卡', metric:'ssr',     target:1,    reward:{ gems:300 } },
  { id:'star5',     name:'极致闪耀',   desc:'任意卡牌升至 5 星',           metric:'maxstar',  target:5,    reward:{ gems:260, starlight:100 } },
  { id:'power6000', name:'闪耀大师',   desc:'闪耀值达到 6000',             metric:'power',    target:6000, reward:{ gems:300, tickets:2 } },
  { id:'pulls100',  name:'星辉常客',   desc:'累计抽卡 100 次',             metric:'pulls',    target:100,  reward:{ gems:400, tickets:2 } },
  { id:'fivestar3', name:'完美收藏',   desc:'拥有 3 张 5 星卡牌',           metric:'fivestar', target:3,    reward:{ gems:500, tickets:5 } },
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
  '新卡池「月华限定」开启，SSR 极光 概率 UP 中，50 抽必得 SSR',
  '新闪卡已入库：宠物、妖怪、Boss、男性与五种风格美女，可在卡池与第 Ⅳ 章实战',
  '重复卡牌可作为任意主卡升星材料，同卡 SR/SSR 更可进行觉醒突破',
  '对决上阵数量只增不减：1 → 2 → 3 → 4 → 5，开打前可以调整阵容',
];
