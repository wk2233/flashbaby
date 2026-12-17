# 闪光宝贝 · 收藏展厅与星辉共鸣

更新日期 2026-12-17。本文概览当前网页改版，详细玩法见 [游戏设计](GAME_DESIGN.md)，入口与开发说明见 [网页玩法与开发导览](PROJECT_DESIGN_AND_GAMEPLAY.md)。

## 收藏展厅

「敦煌拾光」以飞天和青鳞的双展位开始。玩家手动翻开飞天纪念卡，再带飞天赢下第一关，便可从结算或首页翻开青鳞的纪念卡。双卡齐备后解锁「归途同辉」同框与故事。两张卡也可从其他可用途径收集。

卡集可预览待收藏的少女与灵宠。已拥有的少女和灵宠可分别设为首页展示，也可一键展示飞天和青鳞。展位独立于出战编队，主题纪念卡和普通卡池分别记录。冒险进度另有三张初始伙伴及首胜、培养与收集里程碑。

## 星辉共鸣抽卡

1. 开场以星引者的面部特写切入，镜头拉远至星空。角色与背景使用原创分层画面呈现。
2. 每张结果对应一颗流星。单抽一颗，十连十颗。镜头追随流星，星空和光点产生视差，流星分流到各自的卡位。
3. 全部落位后爆闪，按顺序翻开相纸画框。SR 与 SSR 有更醒目的光效，十连会短暂放大展示一张最高稀有度卡牌。

镜头和结果画框参考了用户提供的 [蓝色星原抽卡视频](https://www.bilibili.com/video/BV1ZUeM63Eq5/)。网页使用分层画面与运镜，星引者为通用引导角色，最终卡牌以实际抽取结果为准。

流星飞行镜头约 5 秒，之后进入翻牌和重点卡牌展示。演出可跳过，系统设置「减少动态效果」时直接显示结果。抽卡消耗、入库、历史与保底先结算再播放。每日首个单抽和新手首次十连免费，常驻与精选共用 50 抽 SSR 保底。

实现见 [抽卡流程](../js/game.js)、[流星运镜](../js/meteor-flight.js)、[相纸与结果展示样式](../css/gacha-cinematic.css)。原创场景素材位于 [assets/summon](../assets/summon/)。

## 养成和对决

星辉可用于升级和升星，重复卡可当作升星材料，SR 与 SSR 的同名重复卡可用于觉醒。对决包含 4 章 16 关，逐关增加上阵席位，支持轻触敌卡切换集火、预约圣能技能和一次合击。四章首领分别涉及周期重击、治疗、穿盾和暴走。关卡星级取历次最高值，首通、章节补给、复刷和每日奖励共同提供收藏与养成资源。

## 公开参考

- GamRef 公开案例的结算组织用于参考关卡评价、掉落和下一步行动的摆放。[GamRef MCP](https://gamref.com/mcp)
- 《Pokémon TCG Pocket》的开包展示和编队入口用作收藏演出与上手流程的参考。[Pokémon TCG Pocket](https://www.pokemon.com/us/pokemon-video-games/pokemon-trading-card-game-pocket)
- 《皇室战争》的重复卡升级和竞技场推进用作养成与关卡互相供给的参考。[卡牌与组牌](https://support.supercell.com/clash-royale/en/articles/cards-and-decks-6.html) · [Trophy Road](https://support.clashroyale.com/hc/en-us/articles/49484914645915-Trophy-Road)
- 《杀戮尖塔》的遭遇与成长结构用作主线完成后仍可复玩的参考。[Mega Crit](https://store.steampowered.com/app/646570/Slay_the_Spire/) · [Cornell GDI](https://www.cs.cornell.edu/courses/cs5152/2025sp/lectures/lecture14/slides-14.pdf)

## 验证记录

浏览器试玩覆盖主题双卡获取、同框解锁、独立展位和旧档恢复。抽卡试玩检查了桌面和手机布局、十连结果、重点卡牌展示、跳过、单抽结果与减少动态效果。浏览器检查未发现页面脚本错误。长期收藏体验仍需玩家试玩观察。
