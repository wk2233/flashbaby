# 统一界面样式

界面以深色星域为背景，使用深蓝面板、暖金主操作和浅色正文。章节场景与卡牌保留原画。首页、卡集、任务、对决、卡池和补给共用颜色、描边与操作状态。

## 按钮

[ui-system.css](../css/ui-system.css) 定义公共颜色与按钮状态。按钮使用 CSS 背景、圆角和描边，按文字内容确定宽度。主操作使用暖金色，次操作使用深色。图标独立绘制，避免把同一张装饰图拉伸到不同尺寸。提供禁用、键盘焦点与悬停状态。

手机主要操作尽量保持 44 CSS 像素以上的触控高度。并排按钮保留间距，短屏优先显示主要行动。安全区由应用外壳统一处理，导航占据独立空间。

## 页面

- [home-portrait.css](../css/home-portrait.css) 将观星台场景用于有限高度的远征横幅。首页展示下一关、实际出战伙伴、今日事项、纪念展厅和鉴赏入口。伙伴使用圆形小头像，首页不展示大卡牌。
- [atlas-portrait.css](../css/atlas-portrait.css) 将章节、节点、摘要和挑战放在同屏。完整情报使用可滚动详情弹层。
- [battle-dialogue.css](../css/battle-dialogue.css) 将双方阵容分列显示，对白区固定在场景底部。可点击下一句、点击场景推进或跳过剧情。
- [battle-tactics.css](../css/battle-tactics.css) 在开战时显示圆形增益选项、随机推荐和 5 秒倒计时。选择后恢复战斗提示。
- [battle.js](../js/battle.js) 负责剧情推进、增益选择与战斗逻辑。战场底部中央为圆形蓄力与合击按钮，技能和速度操作分布在两侧。
- [task-refine.css](../css/task-refine.css) 将每日任务、里程碑、签到和成就分开显示，补给按每日领取和其他途径分组。

## 参考

通过 [GamRef](https://gamref.com/mcp) 查看《女王之刃：WHITE TRIANGLE》主界面 `cmxl47h7h0dqnbib9h4b7h44h`，参考主操作、次级入口与活动展示的层级。首页按本项目竖屏布局使用现有素材，避免照搬角色大图。另参考《One Piece: Demon Saga》战斗画面 `cmxj44eiv08llosu1bl6vvl2r`、《超能世界》商店 `cmxj63j0a0cbaosu1ja804sst` 和《三国令》任务页 `cmxj5uuoi0bxxosu16lpw2hau`。

## 验证

产品定位、单屏布局与安全区验收见 [竖屏体验与产品方案](PORTRAIT_PRODUCT_PLAN.md)。检查不同手机尺寸、系统安全区、键盘焦点和减少动态效果模式。
