# Hylo 内置主题开发

主题是完整且独立的配色方案，只属于 `light` 或 `dark`，不需要配对。用户仅选择外观模式、浅色主题和深色主题；点缀色、高亮、图谱色板和浮层材质由主题负责。第一版只开发内置主题，不开放用户导入、脚本、布局或主题继承。


## 新建主题

复制 `internal/ui/theme/themes/default-light.json` 或 `default-dark.json`，修改 `id`、`name` 和 `mode`。文件自动注册，不需要改 Go、Rust 或组件代码。`version: 1` 表示当前 JSON 接口版本，`$schema` 提供编辑器补全。

JSON 的 `tokens` 使用可读语义名称，例如 `content-background`、`text-primary`、`floating-selected-background`，不使用组件内部的 `--bg`、`--ink` 等 CSS 名称。

默认主题只填写 17 个核心角色，其余角色自动使用当前明暗模式的公共默认规则。它们并不继承 `default-light` 或 `default-dark` 主题；修改默认主题文件不会改变其他主题。特殊设计只需添加可选覆盖，Paper 展示了完整示例。

```json
{
  "floating-background": "#FDFBF7",
  "floating-selected-background": "#EBEFE6",
  "floating-preview-background": "var(--content-background)",
  "search-background": "var(--floating-background)"
}
```

以上是 `tokens` 的局部示例。`var(--角色名)` 只能引用公开语义角色，不能引用内部 CSS 或布局参数。完整列表、类型、必填状态、用途和默认来源见 [主题变量参考](theme-tokens.md)。

## Nord

Nord 暗色主题采用[官方 16 色色板与用途说明](https://www.nordtheme.com/docs/colors-and-palettes/)。Polar Night 用于画布、控件和选中层级，Snow Storm 用于文字，Frost 用于点缀与交互，Aurora 用于状态和语法高亮。透明材质、遮罩与阴影只从官方色值派生；`ink-color` 是官方 `nord6`（`#ECEFF4`）转换为 OKLCH 后的等价表示，不是新增颜色。主题通过目录自动注册，可在设置中选择 Nord 作为深色主题。

## Catppuccin Latte

Catppuccin Latte 浅色主题采用[官方 Latte 色板](https://catppuccin.com/palette/)及[官方使用指南](https://github.com/catppuccin/catppuccin/blob/main/docs/style-guide.md)。Base 承载阅读画布，Mantle/Crust 区分外壳与次级表面；Mauve 为主点缀，Blue 用于链接与标签，Text/Subtext/Overlay 定义文字层次。热力图按同一 Mauve 色递增，零记录保留独立底色。半透明效果只从官方色值派生，`ink-color` 是官方 Text 转换为 OKLCH 的等价表示。

## Catppuccin Mocha

Catppuccin Mocha 深色主题采用[官方 Mocha 色板](https://catppuccin.com/palette/)及[官方使用指南](https://github.com/catppuccin/catppuccin/blob/main/docs/style-guide.md)。Base 承载阅读画布，Mantle 区分外壳，Surface 0–2 区分控件和交互层级；Mauve 用于主操作和活跃热力图，Blue 用于链接与标签。正文使用 Text，次要文字使用 Subtext 和 Overlay。阴影与遮罩从 Crust 派生；半透明颜色均来自官方色板，`ink-color` 是官方 Text 的等价 OKLCH 表示。

## Rosé Pine Dawn

Rosé Pine Dawn 浅色主题采用[官网当前 Dawn 色板](https://rosepinetheme.com/palette/)。Base 为奶油色画布，Surface 为浮层，Overlay 承载输入框和次级表面。Pine 用于主操作、链接和热力图，Rose 用于轻选中态与引用；Gold、Love、Foam、Iris 用于状态、语法和数据色板。正文采用官网当前 Text（`#464261`）；部分次要文字以 Text 的透明度区分层级，避免低活跃热力图上的文字过淡。所有透明材质从官方颜色派生，`ink-color` 是 Text 的等价 OKLCH 表示。

## Tokyo Night Moon

Tokyo Night Moon 深色主题采用[上游 Moon 色板](https://github.com/folke/tokyonight.nvim/blob/main/lua/tokyonight/colors/moon.lua)及[语法角色定义](https://github.com/folke/tokyonight.nvim/blob/main/lua/tokyonight/groups/base.lua)。`bg` 为阅读画布，`bg_dark` 为侧栏与代码背景，`bg_highlight` 承载控件和卡片；Blue 用于主操作、链接及活跃热力图，青色、紫色、绿色与橙色用于语法和数据色板。正文采用 `fg`，次要文字由其透明度区分；弱提示采用 `fg` 的透明度派生，兼顾画布和卡片上的对比度；代码注释采用 `fg_dark`。所有透明材质从上游色值派生，`ink-color` 是 `fg` 的等价 OKLCH 表示。

## Ayu Light

Ayu Light 采用[官方 ayu-colors](https://github.com/ayu-theme/ayu-colors) 9.1.0 发布包及其 [Light 定义](https://github.com/ayu-theme/ayu-colors/blob/master/themes/light.yaml)。颜色按官方生成结果读取：`surface.lift` 为阅读画布、`surface.base` 为侧栏、`surface.sunk` 为次级表面、输入框与零记录月历方块，`surface.over` 为浮层；`common.accent.tint` 为琥珀橙主操作及活跃热力图。正文使用 `editor.fg`，弱提示与注释从该色透明度派生以改善小字对比度。链接采用官方选区的蓝色源值 `#035bd6`，橙色按钮上的前景采用官方正文定义的深色源值 `#020a12`，保证可读性；两者均来自上游 YAML。焦点边界使用官方较深的 Orange l1，以保持浅色背景上的辨识度。语法和数据色板使用官方命名颜色，透明材质不新增色相，`ink-color` 是 `editor.fg` 的等价 OKLCH 表示。

## Ayu Mirage

Ayu Mirage 使用同一[官方 ayu-colors](https://github.com/ayu-theme/ayu-colors) 9.1.0 发布包的 [Mirage 色板](https://github.com/ayu-theme/ayu-colors/blob/master/themes/mirage.yaml)。`surface.lift` 为蓝灰阅读画布，`surface.base` 为侧栏与代码背景，`ui.panel.bg` 为卡片、输入框及零记录表面，`ui.popup.bg` 为深色浮层。`common.accent.tint` 为暖金色主操作及热力图，列表与浮层选中态从官方 `ui.selection.active` 的蓝灰源色派生，避免金色透明层在深色画布上偏褐。按钮按下采用官方 Yellow l3，链接使用 `syntax.entity` 的浅蓝色；语法和图谱从官方命名色映射。正文使用 `editor.fg`，次要文字和注释从官方正文色派生以兼顾较亮表面上的可读性。阴影黑色来自官方面板阴影的源色；所有透明色均保留官方 RGB，`ink-color` 是 `editor.fg` 的等价 OKLCH 表示。

## Horizon Peach

基于 [Horizon Bright 官方色板](https://horizontheme.netlify.app/)与[上游主题定义](https://github.com/jolaleye/horizon-theme-vscode/blob/master/themes/horizon-bright.json)的 Hylo 适配，不是原版角色映射。杏桃色 `#F9CBBE` 从原版控件色提升为外壳，阅读画布将官方暖白 `#FDF0ED` 以 35% 混入中性白，保留轻微暖色；输入、代码块、首页横幅及零记录方块统一使用 4% 官方墨色混入画布的柔和表面；莓红 `#DA103F` 用于主操作及热力图，紫色 `#8931B9` 用于链接。侧栏单独配置深色文字，选中项使用暖白透明层。外壳染色不透明度为 98%，保留完整色彩。有色色值来自官方色板或上游主题；中性白用于提亮，透明度、混色与 OKLCH 用于派生表面，不新增色相。

Horizon Peach 的 Bot 身份色独立于正文和状态色：使用上游终端色板的浅杏橙、亮蓝、青、绿、玫瑰与粉色，紫色和莓红以中性白提亮，保证深色眼睛在所有身份色上的辨识度。头像不沿用正文棕色或深青色，也不改变 Bot 的身份槽位和表情。

## 核心色与默认规则

- `ink-color` 是界面墨色基准，填写完整、不透明的 `oklch(L C H)` 颜色。编译器从它生成内部通道，边界和透明墨色不需要重复配置。默认 `text-primary` 继承墨色，必要时可以单独覆盖；Paper 为了精确保留现有配色使用了独立正文颜色。
- `accent-color` 使用 `#RGB` 或 `#RRGGBB`，RGB 通道自动生成。hover、点缀色上的前景、点缀文字是不同的设计角色，分别填写；不再维护 accent RGB 或 accent hue。
- `neutral-hue` 是与点缀色独立的中性色相，填写 0–360 的数字字符串。
- 其他颜色角色支持标准 CSS 颜色与 `var()`、`color-mix()` 等表达式。完整阴影角色使用合法的 CSS `box-shadow` 值，滤镜角色使用 `backdrop-filter` 值。编译器检查格式边界与引用；实际颜色语法、对比度和渲染效果仍需预览验证。
- 字体、字号、间距、圆角、动效与阴影几何尺度由组件固定，不属于主题 API。

公共默认规则提供标题、正文强调、状态色、语法高亮等合理默认值，主题仍可显式覆盖。Schema 自动补全会说明每个角色的类型与默认来源。

## 外壳材质

原生窗口统一使用 Sidebar 磨砂材质，主题通过 `shell-glass-background` 控制内容区外围间隙染色，`sidebar-glass-background` 独立控制侧栏染色，`shell-*-foreground` 控制文字，不选择原生材质。侧栏染色默认沿用外壳，不叠加第二层半透明底色；非 macOS 环境继续使用实体 `shell-background`。搜索保留独立的现有磨砂半透明表面。设置、确认和信息对话框使用实体阅读背景，内部导航使用次级实体背景。菜单和 Popover 统一使用现有 CSS 磨砂半透明表面。

展开侧栏的选中配色使用 `shell-selected-background` 和 `shell-selected-border`；默认沿用导航选中色且边界透明。折叠导航继续使用主操作反差色，页面列表和搜索的选中态各自独立。分组间距、缩进、图标槽位与父子层级由共享组件定义，所有主题共用。

## 表面与组件的边界

内容、导航列表和浮层是不同的表面，分别设计背景和文字。`list-*` 的文字组用于笔记列表与 Shorts 导航；`floating-*` 提供浮层的公共默认；`search-*` 是搜索组件的可选覆盖组，默认继承浮层角色。搜索的输入、结果和底栏共享连续背景，不开放分区拼色。

选中态分为主操作、控件、列表、导航与浮层轻选中，不要求它们使用同一颜色。编辑器工具栏的阅读模式与 AI 面板开关统一使用共享的轻量图标开关样式：激活时使用 `accent-text` 与 `tint-soft`，悬停时使用 `tint-md`；不沿用较重的通用控件选中背景。修改背景时同时检查对应 foreground 和次要文字。所有表面遵循主题整体的明暗模式，第一版不承诺任意子组件都能独立反转明暗。

阅读内容使用 `content-*`，CodeMirror 与 Markdown 共用同一色板；语法使用 `syntax-*`，图谱使用 `data-*`，记录密度使用 `activity-*`。图谱在渲染边界将 CSS 颜色解析为 RGBA。

分享卡片的明暗样式独立于应用主题：同明暗时继承应用高亮色，跨明暗时使用分享样式自己的高亮色。

## 单一契约与生成

唯一来源是 `internal/ui/theme/`：

| 文件 | 职责 |
| --- | --- |
| `themes/*.json` | 主题身份、17 个核心角色及可选覆盖 |
| `contract.json` | 唯一变量契约：公开名称、类型、用途、分组、默认规则、CSS 映射，以及不可覆盖的组件尺度 |
| `contract.go` | 契约检查、语义编译、颜色通道派生、Schema 与参考文档生成 |
| `theme.go` | 自动加载、身份与引用校验、确定性 CSS 与目录输出 |
| `runtime.js` | 浏览器与桌面共用的主题解析、切换与持久化接口 |
| `foundation.css` | 焦点、按下反馈、减少动态效果等公共行为 |
| `testdata/appearance-baseline.json` | 接口重构前的三套主题视觉变量基线，不随生成命令更新 |

`schema.json` 和 `docs/theme-tokens.md` 都是生成产物，不手动修改。契约有变化时运行：

```sh
go generate ./internal/ui/theme
make desktop-ui
go test ./internal/ui/theme ./internal/server/view
node --test internal/ui/theme/runtime.test.js
```

Go 页面直接使用相同编译结果；`make desktop-ui` 生成桌面壳的 `tokens.css` 和 `appearance.js`。一致性测试会发现过期产物。增加公开角色只修改契约，再让对应组件消费其内部 CSS 映射，不增加主题 ID 特判。

编译器拒绝未知字段、未知角色、缺失核心角色、布局覆盖、不支持的版本、危险 CSS 片段、未知引用与循环引用。原始色还会检查 Hex、OKLCH 与色相范围。

## 验证主题

运行开发服务后访问 `/dev/themes`，预览不会保存用户偏好。继续检查 Overview、笔记列表、Shorts、图谱、聊天、搜索、设置，以及桌面启动与服务器切换。覆盖默认、hover、pressed、selected、disabled 和 focus 状态，特别检查浮层叠加与正文对比度。

现有 Default Light、Default Dark、Paper 的完整视觉变量受基线测试保护。内部重构应保持基线不变；有意修改主题配色时逐项审查差异，不通过重新生成基线掩盖变化。

## 运行时与桌面偏好

偏好仍然只有 `mode`（`system/light/dark`）、`lightTheme` 和 `darkTheme`。`window.hyloAppearance` 提供 `preferences`、`snapshot`、`ready`、`set(patch)`、`subscribe(listener)` 和非持久化开发预览 `preview(id)`。

运行时先确定实际明暗，再选择主题，根节点同时设置 `data-theme` 和 `data-skin`，发布 `appearance:changed`。缺失或模式不符的 ID 回退到对应默认主题，但不会覆盖原偏好 ID。图谱更新色板时保留布局与视口，分享预览监听同模式换肤。

浏览器使用 `hylo-appearance` localStorage 并同步同源页面，首次兼容旧明暗偏好。桌面以 Tauri `appearance` 配置为唯一来源，原子合并补丁后广播；异常外观字段只重置外观，不影响服务器和密钥。System 模式保持原生窗口跟随系统，主题解析不回写用户选择。旧 `config.theme` 在加载时迁移到新模型。

### 浮层与对话框

搜索的输入、结果、预览与选中态保持现有主题定义。设置、确认和信息对话框固定使用实体背景，不复用搜索或菜单的半透明材质。主题可以调整遮罩配色，但不能把这些对话框切换成玻璃表面。原生外壳材质及浮层承载方式由组件统一管理。

## 设置中的主题预览

浅色与深色主题通过横向滚动卡片展示，目录自动生成选项，点击仍沿用统一的外观保存流程。缩略示意使用 `[data-theme-preview="主题 ID"]` 作用域，复用主题编译结果并在预览节点重置公共默认变量，避免预览继承当前应用主题的颜色。主题名称和选中标记留在预览作用域之外，使用当前设置界面的配色。

侧栏材质按主题分别处理：Nord 的侧栏染色不透明度为 84%，Tokyo Night Moon 为 88%，Ayu Mirage 为 90%；Catppuccin Latte 为 94%，Catppuccin Mocha 为 93%，Ayu Light 为 94%，保留轻微磨砂感。只改变官方底色的透明度，外壳间隙保留原值。Paper、Rosé Pine Dawn 和两款默认主题保持现状。
