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

## 核心色与默认规则

- `ink-color` 是界面墨色基准，填写完整、不透明的 `oklch(L C H)` 颜色。编译器从它生成内部通道，边界和透明墨色不需要重复配置。默认 `text-primary` 继承墨色，必要时可以单独覆盖；Paper 为了精确保留现有配色使用了独立正文颜色。
- `accent-color` 使用 `#RGB` 或 `#RRGGBB`，RGB 通道自动生成。hover、点缀色上的前景、点缀文字是不同的设计角色，分别填写；不再维护 accent RGB 或 accent hue。
- `neutral-hue` 是与点缀色独立的中性色相，填写 0–360 的数字字符串。
- 其他颜色角色支持标准 CSS 颜色与 `var()`、`color-mix()` 等表达式。完整阴影角色使用合法的 CSS `box-shadow` 值，滤镜角色使用 `backdrop-filter` 值。编译器检查格式边界与引用；实际颜色语法、对比度和渲染效果仍需预览验证。
- 字体、字号、间距、圆角、动效与阴影几何尺度由组件固定，不属于主题 API。

公共默认规则提供标题、正文强调、状态色、语法高亮等合理默认值，主题仍可显式覆盖。Schema 自动补全会说明每个角色的类型与默认来源。

## 外壳材质

原生窗口统一使用 Sidebar 磨砂材质，主题只通过 `shell-glass-background` 染色及 `shell-*-foreground` 控制文字，不选择原生材质。搜索保留独立的现有磨砂半透明表面。设置、确认和信息对话框使用实体阅读背景，内部导航使用次级实体背景。菜单和 Popover 统一使用现有 CSS 磨砂半透明表面。

展开侧栏的选中配色使用 `shell-selected-background` 和 `shell-selected-border`；默认沿用导航选中色且边界透明。折叠导航继续使用主操作反差色，页面列表和搜索的选中态各自独立。分组间距、缩进、图标槽位与父子层级由共享组件定义，所有主题共用。

## 表面与组件的边界

内容、导航列表和浮层是不同的表面，分别设计背景和文字。`list-*` 的文字组用于笔记列表与 Shorts 导航；`floating-*` 提供浮层的公共默认；`search-*` 是搜索组件的可选覆盖组，默认继承浮层角色。搜索的输入、结果和底栏共享连续背景，不开放分区拼色。

选中态分为主操作、控件、列表、导航与浮层轻选中，不要求它们使用同一颜色。修改背景时同时检查对应 foreground 和次要文字。所有表面遵循主题整体的明暗模式，第一版不承诺任意子组件都能独立反转明暗。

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
