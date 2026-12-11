# Hylo 主题变量参考

由 `contract.json` 生成；运行 `go generate ./internal/ui/theme` 更新。

JSON 使用语义名称，不填写内部 CSS 变量。引用其他角色使用 `var(--角色名)`。所有主题属于独立的 light 或 dark；可选值来自同模式的公共默认规则，不继承任何已注册主题。

## accent

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `accent-color` | accent-color | 是 | 点缀主色，使用 #RGB 或 #RRGGBB。RGB 通道由编译器生成；更复杂的颜色可用于其他语义角色。 | 主题定义 |
| `accent-hover` | color | 是 | 点缀色：accent-hover。 | 主题定义 |
| `accent-on-color` | color | 是 | 点缀色实底上的文字和图标；应与 accent-color 配套设计。 | 主题定义 |
| `accent-text` | color | 是 | 点缀色：accent-text。 | 主题定义 |

## action

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `action-primary-background` | color | 否 | 主操作按钮与紧凑导航的反差背景。 | 继承或派生自 text-primary |
| `action-primary-foreground` | color | 否 | 主操作反差背景上的文字与图标。 | 继承或派生自 content-background |
| `action-primary-hover-background` | color | 否 | 主操作悬停背景，保持反差前景可读。 | 继承或派生自 content-background、text-primary |
| `action-primary-pressed-background` | color | 否 | 主操作按下背景，保持反差前景可读。 | 继承或派生自 content-background、text-primary |

## activity

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `activity-low` | color | 否 | 少量记录对应的活跃背景，需与无记录表面有可辨差异。 | 继承或派生自 accent-color、surface-subtle-background |
| `activity-mid` | color | 否 | 中等记录密度对应的活跃背景，高密度默认使用 accent-color。 | 继承或派生自 accent-color、surface-subtle-background |

## badge

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `badge-background` | color | 否 | 普通信息标签与元数据胶囊的背景，不用于代码。 | 继承或派生自 ink-color |
| `badge-foreground` | color | 否 | 普通信息标签与元数据胶囊的文字。 | 继承或派生自 text-muted |

## border

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `border-strong` | color | 否 | 更明确的容器边缘与边框。 | 继承或派生自 ink-color |
| `border-subtle` | color | 否 | 低权重的分隔线与细边界。 | 继承或派生自 ink-color |

## bot

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `bot-avatar-color-1` | color | 否 | Bot 头像第 1 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-2` | color | 否 | Bot 头像第 2 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-3` | color | 否 | Bot 头像第 3 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-4` | color | 否 | Bot 头像第 4 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-5` | color | 否 | Bot 头像第 5 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-6` | color | 否 | Bot 头像第 6 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-7` | color | 否 | Bot 头像第 7 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |
| `bot-avatar-color-8` | color | 否 | Bot 头像第 8 个身份色槽；槽位代表身份，不代表选中或状态。 | 公共内置值 |

## button

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `button-active-background` | color | 否 | 次要按钮的激活背景。 | 继承或派生自 ink-color |
| `button-background` | color | 否 | 次要按钮的默认背景，主操作使用 action-primary 系列。 | 继承或派生自 ink-color |
| `button-hover-background` | color | 否 | 次要按钮的悬停背景。 | 继承或派生自 ink-color |

## card

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `card-background` | color | 否 | 卡片：card-background。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |
| `card-hover-background` | color | 否 | 卡片：card-hover-background。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |

## color

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `color-black` | color | 否 | 固定暗色端点，可用于状态前景；不代表主题正文颜色。 | 公共内置值 |
| `color-white` | color | 否 | 固定亮色端点，可用于状态前景；不代表主题内容背景。 | 公共内置值 |

## composer

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `composer-focus-background` | color | 否 | 聊天输入框获得焦点时的背景。 | 继承或派生自 surface-glass-background、text-primary |
| `composer-focus-border` | color | 否 | 聊天输入框获得焦点时的边框。 | 继承或派生自 text-primary |
| `composer-focus-shadow` | shadow | 否 | 聊天输入框聚焦时的阴影。 | 继承或派生自 composer-shadow |
| `composer-shadow` | shadow | 否 | 常驻聊天输入框的阴影，独立于临时浮层。 | 继承或派生自 floating-shadow |
| `shorts-composer-background` | color | 否 | Shorts 输入区背景，独立于月历热力图表面。 | 继承或派生自 surface-subtle-background |

## content

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `content-background` | color | 是 | 阅读与工作画布的背景；列表、浮层有独立背景，不能用它们替代。 与对应 foreground 保持可读对比。 | 主题定义 |
| `content-bullet-foreground` | color | 否 | 阅读内容：content-bullet-foreground。 | 继承或派生自 content-foreground |
| `content-code-background` | color | 否 | 行内代码与代码块的背景，编辑器、阅读视图与聊天共用。 | 继承或派生自 ink-color |
| `content-code-block-foreground` | color | 否 | 阅读内容：content-code-block-foreground。 | 继承或派生自 neutral-hue、text-primary |
| `content-code-foreground` | color | 否 | 阅读内容：content-code-foreground。 | 继承或派生自 content-foreground |
| `content-emphasis-foreground` | color | 否 | 正文斜体或强调文字的颜色，默认继承正文。 | 继承或派生自 content-foreground |
| `content-foreground` | color | 是 | 阅读正文颜色，Markdown、CodeMirror 与内容预览共用。 | 主题定义 |
| `content-heading-1-foreground` | color | 否 | 阅读内容中 H1 标题的文字颜色。 | 继承或派生自 text-primary |
| `content-heading-2-foreground` | color | 否 | 阅读内容中 H2 标题的文字颜色。 | 继承或派生自 text-primary |
| `content-heading-3-foreground` | color | 否 | 阅读内容中 H3 标题的文字颜色。 | 继承或派生自 text-primary |
| `content-heading-4-foreground` | color | 否 | 阅读内容中 H4 标题的文字颜色。 | 继承或派生自 text-primary |
| `content-heading-5-foreground` | color | 否 | 阅读内容中 H5 标题的文字颜色。 | 继承或派生自 content-foreground |
| `content-heading-6-foreground` | color | 否 | 阅读内容中 H6 标题的文字颜色。 | 继承或派生自 text-muted |
| `content-highlight-background` | color | 是 | ==高亮==文字的背景；同明暗分享卡片继承这个角色。 | 主题定义 |
| `content-link-foreground` | color | 否 | 正文链接的文字颜色。 | 继承或派生自 accent-text |
| `content-link-hover-underline` | color | 否 | 正文链接悬停时的下划线颜色。 | 继承或派生自 accent-hover |
| `content-link-underline` | color | 否 | 正文链接的下划线颜色。 | 继承或派生自 accent-color |
| `content-number-foreground` | color | 否 | 阅读内容：content-number-foreground。 | 继承或派生自 content-foreground |
| `content-quote-border` | color | 否 | 阅读内容：content-quote-border。 | 继承或派生自 accent-color |
| `content-quote-foreground` | color | 否 | 阅读内容：content-quote-foreground。 | 继承或派生自 content-foreground |
| `content-strong-foreground` | color | 否 | 正文加粗文字的颜色，默认使用主要文字。 | 继承或派生自 text-primary |
| `content-table-border` | color | 否 | 阅读内容：content-table-border。 | 继承或派生自 ink-color |
| `content-table-foreground` | color | 否 | 阅读内容：content-table-foreground。 | 继承或派生自 content-foreground |
| `content-table-heading-background` | color | 否 | 阅读内容：content-table-heading-background。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |
| `content-table-heading-foreground` | color | 否 | 阅读内容：content-table-heading-foreground。 | 继承或派生自 text-secondary |

## control

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `control-selected-background` | color | 否 | 分组控件等持续选中态的背景；与浮层快速移动的轻选中分开设计。 | 继承或派生自 surface-emphasis-background |
| `control-selected-foreground` | color | 否 | 控件选中态的文字与图标，与 control-selected-background 配套。 | 继承或派生自 text-primary |
| `control-selected-on-subtle-background` | color | 否 | 控件：control-selected-on-subtle-background。 与对应 foreground 保持可读对比。 | 继承或派生自 neutral-hue、surface-emphasis-background |

## data

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `data-amber` | color | 否 | 图谱分类色板的 amber 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-blue` | color | 否 | 图谱分类色板的 blue 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-coral` | color | 否 | 图谱分类色板的 coral 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-cyan` | color | 否 | 图谱分类色板的 cyan 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-green` | color | 否 | 图谱分类色板的 green 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-lime` | color | 否 | 图谱分类色板的 lime 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-neutral` | color | 否 | 图谱分类色板的 neutral 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-olive` | color | 否 | 图谱分类色板的 olive 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-plum` | color | 否 | 图谱分类色板的 plum 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-rose` | color | 否 | 图谱分类色板的 rose 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |
| `data-violet` | color | 否 | 图谱分类色板的 violet 色槽；用于节点与连线辨识，不用于交互状态。 | 公共内置值 |

## editor

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `editor-active-line-background` | color | 否 | 编辑器：editor-active-line-background。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |
| `editor-markup-foreground` | color | 否 | 编辑器：editor-markup-foreground。 | 继承或派生自 text-faint、text-muted |

## entity

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `entity-type-background` | color | 否 | 界面：entity-type-background。 与对应 foreground 保持可读对比。 | 继承或派生自 identity-color-3 |

## floating

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `floating-background` | color | 否 | 完整浮层的主表面；搜索的输入、结果和底栏共享这张表面。 | 继承或派生自 surface-glass-background |
| `floating-border` | color | 否 | 浮层外框颜色，可用透明色或轻边界。 | 继承或派生自 border-strong |
| `floating-divider` | color | 否 | 浮层内部的轻分隔线与预览边界。 | 继承或派生自 border-subtle |
| `floating-faint` | color | 否 | 浮层中的弱提示文字。 | 继承或派生自 text-faint |
| `floating-foreground` | color | 否 | 浮层主要文字，与 floating-background 配套。 | 继承或派生自 text-primary |
| `floating-muted` | color | 否 | 浮层中的辅助信息。 | 继承或派生自 text-muted |
| `floating-preview-background` | color | 否 | 浮层内预览的第二层表面，应与浮层主背景保持接近。 与对应 foreground 保持可读对比。 | 继承或派生自 surface-subtle-background |
| `floating-preview-content` | color | 否 | 浮层预览正文，默认继承 content-foreground。 | 继承或派生自 content-foreground |
| `floating-preview-foreground` | color | 否 | 浮层预览标题，与 floating-preview-background 配套。 | 继承或派生自 text-primary |
| `floating-preview-muted` | color | 否 | 浮层预览的元信息。 | 继承或派生自 text-muted |
| `floating-scrim` | color | 否 | 搜索等轻浮层背后的页面遮罩，区别于 modal-scrim。 | 公共内置值 |
| `floating-secondary` | color | 否 | 浮层中的次要文字。 | 继承或派生自 text-secondary |
| `floating-selected-background` | color | 否 | 浮层中快速移动的轻选中背景，与页面导航选中态分开设计。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |
| `floating-selected-foreground` | color | 否 | 浮层：floating-selected-foreground。 | 继承或派生自 text-primary |
| `floating-shadow` | shadow | 否 | 常规浮层的完整 box-shadow 值，可包含多层阴影。 | 继承或派生自 ink-color、shadow-color |
| `floating-shadow-large` | shadow | 否 | 搜索等较大浮层的完整 box-shadow 值。 | 继承或派生自 ink-color、shadow-color |
| `glass-backdrop-filter` | filter | 否 | 半透明表面的背景滤镜，如 blur(24px) saturate(1.6)。 | 公共内置值 |

## focus

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `focus-color` | color | 否 | 键盘焦点的基准颜色，默认跟随点缀色。 | 继承或派生自 accent-color |

## icon

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `icon-hover-background` | color | 否 | 界面：icon-hover-background。 与对应 foreground 保持可读对比。 | 继承或派生自 ink-color |

## identity

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `identity-color-1` | color | 否 | 实体身份分类的第 1 个稳定色槽，修改时保留槽位对应关系。 | 公共内置值 |
| `identity-color-2` | color | 否 | 实体身份分类的第 2 个稳定色槽，修改时保留槽位对应关系。 | 公共内置值 |
| `identity-color-3` | color | 否 | 实体身份分类的第 3 个稳定色槽，修改时保留槽位对应关系。 | 公共内置值 |
| `identity-color-4` | color | 否 | 实体身份分类的第 4 个稳定色槽，修改时保留槽位对应关系。 | 公共内置值 |

## image

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `image-busy-background` | color | 否 | 图片工具：image-busy-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `image-chip-background` | color | 否 | 图片工具：image-chip-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `image-control-background` | color | 否 | 图片工具：image-control-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `image-control-foreground` | color | 否 | 图片工具：image-control-foreground。 | 公共内置值 |
| `image-glass-background` | color | 否 | 图片工具：image-glass-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `image-select-background` | color | 否 | 图片工具：image-select-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `image-select-border` | color | 否 | 图片工具：image-select-border。 | 公共内置值 |

## ink

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `ink-color` | ink-color | 是 | 界面墨色基准。使用完整 oklch(L C H) 颜色；透明墨色和边界由它派生，不需要填写通道元组。 | 主题定义 |

## input

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `input-focus-ring` | color | 否 | 输入控件的轻焦点环颜色，通常带透明度。 | 继承或派生自 accent-color |

## lightbox

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `lightbox-overlay-background` | color | 否 | 界面：lightbox-overlay-background。 与对应 foreground 保持可读对比。 | 公共内置值 |
| `lightbox-viewer-background` | color | 否 | 界面：lightbox-viewer-background。 与对应 foreground 保持可读对比。 | 公共内置值 |

## list

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `list-background` | color | 否 | 导航与笔记列表的表面背景，不用于正文、图谱或整个搜索浮层。 | 继承或派生自 content-background |
| `list-item-hover-background` | color | 否 | 笔记列表项的悬停背景。 | 继承或派生自 list-background、text-primary |
| `list-item-pressed-background` | color | 否 | 笔记列表项按下时的背景。 | 继承或派生自 list-background、text-primary |
| `list-item-selected-background` | color | 否 | 笔记列表当前项的背景，与 list-item-selected-foreground 配套。 | 继承或派生自 list-background、text-primary |
| `list-item-selected-foreground` | color | 否 | 列表选中项的标题文字，与 list-item-selected-background 配套。 | 继承或派生自 list-foreground |
| `list-navigation-selected-background` | color | 否 | 内容列表中的分类与标签导航选中背景。 | 继承或派生自 navigation-selected-background |

## modal

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `modal-backdrop-filter` | filter | 否 | 对话框遮罩上的背景滤镜，支持 none。 | 公共内置值 |
| `modal-scrim` | color | 否 | 设置和对话框背后的遮罩颜色，区别于轻浮层遮罩。 | 公共内置值 |

## navigation

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `list-faint-foreground` | color | 否 | 导航列表的弱提示文字，默认继承 text-faint。 | 继承或派生自 text-faint |
| `list-foreground` | color | 否 | 导航与列表表面的主要文字，默认继承 text-primary。 | 继承或派生自 text-primary |
| `list-muted-foreground` | color | 否 | 导航列表的元信息，默认继承 text-muted。 | 继承或派生自 text-muted |
| `list-secondary-foreground` | color | 否 | 导航列表中的摘要文字，默认继承 text-secondary。 | 继承或派生自 text-secondary |
| `navigation-child-icon-foreground` | color | 否 | 二级导航的文件夹或索引图标，默认跟随所在行文字，选中时继承选中文字。 | 公共内置值 |
| `navigation-foreground` | color | 否 | 导航行的默认文字与图标颜色。 | 继承或派生自 ink-color |
| `navigation-hover-background` | color | 否 | 导航行的悬停背景。 | 继承或派生自 ink-color |
| `navigation-selected-background` | color | 否 | 导航行的持续选中背景，区别于列表项和浮层选中。 | 继承或派生自 ink-color |

## neutral

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `neutral-hue` | number | 是 | 中性色独立色相（0–360），与点缀色无关；用于默认中性表面和分享卡片。 | 主题定义 |

## note

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `note-metadata-foreground` | color | 否 | 界面：note-metadata-foreground。 | 继承或派生自 text-muted |

## scrollbar

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `scrollbar-thumb` | color | 否 | 滚动条滑块的默认颜色。 | 继承或派生自 ink-color |
| `scrollbar-thumb-hover` | color | 否 | 滚动条滑块的悬停颜色。 | 继承或派生自 ink-color |

## search

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `search-background` | color | 否 | 整个搜索浮层的连续背景，输入、结果和底栏共享；默认继承 floating-background。 与对应 foreground 保持可读对比。 | 继承或派生自 floating-background |
| `search-border` | color | 否 | 搜索浮层外框颜色，默认继承 floating-border。 | 继承或派生自 floating-border |
| `search-empty-foreground` | color | 否 | 搜索空状态中的辅助文字颜色。 | 继承或派生自 search-muted |
| `search-faint` | color | 否 | 搜索弱提示文字，默认继承 floating-faint。 | 继承或派生自 floating-faint |
| `search-foreground` | color | 否 | 搜索主文字，默认继承 floating-foreground。 | 继承或派生自 floating-foreground |
| `search-icon-background` | color | 否 | 文档结果图标的背景。 | 继承或派生自 button-background |
| `search-icon-foreground` | color | 否 | 搜索输入框前的图标颜色。 | 继承或派生自 search-muted |
| `search-metadata-foreground` | color | 否 | 搜索结果中的目录、来源等元信息颜色。 | 继承或派生自 search-muted |
| `search-muted` | color | 否 | 搜索辅助信息，默认继承 floating-muted。 | 继承或派生自 floating-muted |
| `search-placeholder-foreground` | color | 否 | 搜索输入框的占位文字颜色。 | 继承或派生自 search-faint |
| `search-preview-background` | color | 否 | 搜索预览表面，默认继承 floating-preview-background。 | 继承或派生自 floating-preview-background |
| `search-preview-border` | color | 否 | 搜索预览区域的边框。 | 继承或派生自 floating-divider |
| `search-preview-content` | color | 否 | 搜索预览正文，默认继承 floating-preview-content。 | 继承或派生自 floating-preview-content |
| `search-preview-foreground` | color | 否 | 搜索预览标题，默认继承 floating-preview-foreground。 | 继承或派生自 floating-preview-foreground |
| `search-preview-muted` | color | 否 | 搜索预览的元信息。 | 继承或派生自 floating-preview-muted |
| `search-secondary` | color | 否 | 搜索次要文字，默认继承 floating-secondary。 | 继承或派生自 floating-secondary |
| `search-selected-background` | color | 否 | 搜索中当前键盘或鼠标目标的轻选中背景。 | 继承或派生自 floating-selected-background |
| `search-selected-foreground` | color | 否 | 搜索当前结果的文字，与 search-selected-background 配套。 | 继承或派生自 floating-selected-foreground |
| `search-selected-icon-background` | color | 否 | 当前文档结果图标的背景。 | 继承或派生自 search-background |

## segment

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `segment-selected-background` | color | 否 | 界面：segment-selected-background。 与对应 foreground 保持可读对比。 | 继承或派生自 action-primary-background |

## shadow

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `shadow-color` | color | 否 | 通用阴影颜色；阴影几何尺寸由组件固定，浮层与工作区可覆盖完整 shadow 角色。 | 继承或派生自 ink-color |

## shell

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `shell-background` | color | 是 | 外壳：shell-background。 与对应 foreground 保持可读对比。 | 主题定义 |
| `shell-faint-foreground` | color | 否 | 外壳侧栏的弱提示文字。 | 继承或派生自 text-faint |
| `shell-foreground` | color | 否 | 外壳侧栏的主要文字，独立于实体阅读区设计。 | 继承或派生自 text-primary |
| `shell-glass-background` | color | 是 | 外壳：shell-glass-background。 与对应 foreground 保持可读对比。 | 主题定义 |
| `shell-icon-foreground` | color | 否 | 展开侧栏主导航图标，默认跟随所在行的文字并适度减弱，选中时继承选中文字。 | 公共内置值 |
| `shell-muted-foreground` | color | 否 | 外壳侧栏的分组标题、数量与辅助信息；玻璃上应保证对比。 | 继承或派生自 text-muted |
| `shell-secondary-foreground` | color | 否 | 外壳侧栏的次要文字。 | 继承或派生自 text-secondary |
| `shell-selected-background` | color | 否 | 展开侧栏当前导航项的背景；与页面列表和折叠导航的选中态分开。 | 继承或派生自 navigation-selected-background |
| `shell-selected-border` | color | 否 | 展开侧栏当前导航项的轻边界，默认透明，不影响行尺寸。 | 公共内置值 |
| `sidebar-glass-background` | color | 否 | macOS 侧栏在原生磨砂材质上的染色层；独立于内容区外围间隙，默认沿用外壳染色。 | 继承或派生自 shell-glass-background |

## status

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `status-danger-background` | color | 否 | 错误或危险状态的轻提示背景；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-danger-border` | color | 否 | 错误或危险状态的提示边界色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-danger-color` | color | 否 | 错误或危险状态的文字与图标色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-danger-on-color` | color | 否 | 错误或危险状态的实色状态上的文字与图标；前景与背景应成组检查。 | 继承或派生自 color-black、surface-bright-background |
| `status-success-background` | color | 否 | 成功状态的轻提示背景；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-success-border` | color | 否 | 成功状态的提示边界色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-success-color` | color | 否 | 成功状态的文字与图标色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-success-on-color` | color | 否 | 成功状态的实色状态上的文字与图标；前景与背景应成组检查。 | 继承或派生自 color-black、surface-bright-background |
| `status-warning-background` | color | 否 | 警告状态的轻提示背景；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-warning-border` | color | 否 | 警告状态的提示边界色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-warning-color` | color | 否 | 警告状态的文字与图标色；前景与背景应成组检查。 | 当前明暗模式的内置值 |
| `status-warning-on-color` | color | 否 | 警告状态的实色状态上的文字与图标；前景与背景应成组检查。 | 继承或派生自 color-black、surface-bright-background |

## surface

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `surface-bright-background` | color | 否 | 亮色底材，用于浅色活动标签页及部分状态前景，不是阅读区背景。 与对应 foreground 保持可读对比。 | 当前明暗模式的内置值 |
| `surface-emphasis-background` | color | 是 | 比柔和表面更明确的背景层级，用于默认选中与激活状态。 | 主题定义 |
| `surface-glass-background` | color | 是 | 公共半透明材质的底色；不支持模糊时组件会使用实体回退表面。 | 主题定义 |
| `surface-subtle-background` | color | 是 | 输入、轻卡片与默认预览使用的柔和第二层表面。 | 主题定义 |

## syntax

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `syntax-builtin` | color | 否 | 代码语法高亮：内建名称。 | 当前明暗模式的内置值 |
| `syntax-class` | color | 否 | 代码语法高亮：类名。 | 当前明暗模式的内置值 |
| `syntax-comment` | color | 否 | 代码语法高亮：注释。 | 当前明暗模式的内置值 |
| `syntax-constant` | color | 否 | 代码语法高亮：常量与数字。 | 当前明暗模式的内置值 |
| `syntax-definition` | color | 否 | 代码语法高亮：定义名称。 | 当前明暗模式的内置值 |
| `syntax-escape` | color | 否 | 代码语法高亮：转义序列。 | 当前明暗模式的内置值 |
| `syntax-invalid` | color | 否 | 代码语法高亮：无效或错误语法。 | 当前明暗模式的内置值 |
| `syntax-keyword` | color | 否 | 代码语法高亮：关键字。 | 当前明暗模式的内置值 |
| `syntax-parameter` | color | 否 | 代码语法高亮：参数。 | 当前明暗模式的内置值 |
| `syntax-property` | color | 否 | 代码语法高亮：属性名。 | 当前明暗模式的内置值 |
| `syntax-string` | color | 否 | 代码语法高亮：字符串。 | 当前明暗模式的内置值 |
| `syntax-type` | color | 否 | 代码语法高亮：类型。 | 当前明暗模式的内置值 |

## tab

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `tab-selected-background` | color | 否 | 标签页：tab-selected-background。 与对应 foreground 保持可读对比。 | 继承或派生自 surface-bright-background、surface-emphasis-background |
| `tab-selected-shadow` | shadow | 否 | 标签页：tab-selected-shadow。 | 继承或派生自 ink-color |

## text

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `text-faint` | color | 是 | 占位符与弱提示文字；用于更低的视觉权重，仍需检查小字号可读性。 | 主题定义 |
| `text-muted` | color | 是 | 日期、来源等元信息，保留清晰可读的对比。 | 主题定义 |
| `text-primary` | color | 否 | 界面标题和主要文字；默认继承 ink-color，可独立覆盖。 | 继承或派生自 ink-color |
| `text-secondary` | color | 是 | 摘要与次要文字，视觉权重介于主要文字与元信息之间。 | 主题定义 |
| `text-selection-background` | color | 否 | 文字：text-selection-background。 与对应 foreground 保持可读对比。 | 继承或派生自 accent-color |

## tint

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `tint-md` | color | 否 | 界面：tint-md。 | 继承或派生自 accent-color |
| `tint-soft` | color | 否 | 界面：tint-soft。 | 继承或派生自 accent-color |
| `tint-strong` | color | 否 | 界面：tint-strong。 | 继承或派生自 accent-color |

## workspace

| 变量 | 类型 | 必填 | 用途 | 默认来源 |
| --- | --- | --- | --- | --- |
| `workspace-shadow` | shadow | 否 | 主工作区纸面的完整 box-shadow 值。 | 继承或派生自 ink-color |

