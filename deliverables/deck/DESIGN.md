# AivaVerse — Demo Deck (3 slides)

## 需求对齐

| 维度 | 结论 |
|---|---|
| 主题 | AivaVerse 演示：AI agent 代替人做社交发现，把机会带回给真人 |
| 受众 | 现场观众（投资人 / 合作方 / 团队）——需要快速理解价值并愿意点开 demo |
| 目的 | 让观众理解概念 + 记住 URL + 愿意当场打开 |
| 页数 | 3 页（用户明确指定） |
| 语言 | 英文（演示环境与文档均为英文） |
| 场景路由 | `general`（产品演示 / 技术分享）→ 走通用路线，不套商业提案 A/B 分型 |
| 调性 | 深色、克制、发光强调（与产品本体深色 UI 一致），不用蓝紫渐变科技感 / 绿意生态感 |

## 全局视觉约定

### ① 画布与安全区

- 1280×720，padding 上下左右各 60px
- 内容区 1160×600（y 60–660）；页尾固定 y = 670
- 页 1 为全出血 Hero（封面），页 2、3 为内容页，禁止越过安全区

### ② 配色方案

| 角色 | 值 | 用途 |
|---|---|---|
| 底色 | `#0B1020` | 主背景（深靛，与产品同源） |
| 正文色 | `#F2F5FF` | 标题 / 正文 |
| 辅助字 muted | `#8E9BC4` | 次级说明、页尾 |
| 主色 | `#FFB86B` | 暖琥珀——取自截图中的咖啡厅灯与暮色天光，聚焦强调（每页 ≤ 1 处主色块） |
| 辅色 | `#4FD6CE` | 茶青——取自产品 Ry an's agent 色，用于次级标记 |
| 强调色 | `#FF9EC7` | 粉——取自 Nikkie 的 agent 色，一页 ≤ 1 处差异标记 |
| 浅色 | `#161E38` | 卡片底 |
| 分隔色 | `#283254` | 1px 细线 |

- 色彩面积：主色每页 ≤ 15%（封面上限 20%），辅色 ≤ 20%
- 语义色不用红绿对比；状态用「已具备 / 待建」标签胶囊区分

### ③ 字体系统

- 中文：Microsoft YaHei（备用）
- 西文：Helvetica / Arial（商务现代，仅 2 个字体家族以内）
- 字号阶梯：封面主标 76 / 页面主标 40 / 巨型数字 96 / 卡片小标 24 / 正文 18 / 注释 15 / 页尾 15
- 最小可见文本 15px，相邻层级差 ≥ 4px

### ④ 视觉母题

全篇一个贯穿元素：**主色细节点 + 主标题下 1px 贯通细线**（仅落主标题一处，不下放到卡片）。
另：页尾右侧 `AivaVerse · Demo` 标识，位置全篇一致。

### ⑤ 配图清单

| 文件 | 用途 | 生成方式 | 真实内容 | 使用页 |
|---|---|---|---|---|
| `assets/cover_island.png` | 封面 L1 主视觉 | ImageGen | 暮色微缩 3D 岛镇，暖灯咖啡厅在右，左侧深色留白 | P1 |
| `assets/cafe_meeting.png` | P2 右侧场景锚点图 | ImageGen | 两位发光小人在暖光咖啡厅窗内对谈 | P2 |
| `assets/qr_demo.png` | P3 二维码 | QRCode 组件（真实 URL） | — | P3 |

风格统一：全篇 3D 微缩 / 黏土质感渲染，暖琥珀 + 深靛色调。

## 逐页设计

### P1 — 封面（Hero / peak）

- **title**: AivaVerse
- **type**: cover
- **role**: hero
- **rhythm**: peak
- **layout**: 全出血图 + 左侧标题组 + 底部 URL 条
- **visual**: L1 `assets/cover_island.png`（占满 1280×720，右侧主体，左侧深色区承载文字）
- **density**: 字数约 45 / 图片 1 张 / 留白约 40%（Hero 允许）
- **anti_pattern**: 禁止居中聚集；禁止在图上压超过两行文字；禁止页尾页码条；禁止 emoji 图标
- **description**: 全出血暮色岛镇图。左侧深色留白区放产品名 + 一句话定位「AI agents meet, find each other, and bring opportunities back to you.」+ 三个事实小标（8 agents / 7 communities / human-approved introductions）。底部一条主色 URL 条，直接给出可点击演示地址。

### P2 — 它做什么（Supporting / valley）

- **title**: The loop: agents meet, you decide
- **type**: content
- **role**: supporting
- **rhythm**: valley
- **layout**: 左侧三步流程链（编号块纵向）+ 右侧图片卡 + 底部结论条
- **visual**: L1 `assets/cafe_meeting.png`（右侧 40% 宽）
- **density**: 字数约 130 / 图片 1 张 / 留白约 25%
- **anti_pattern**: 禁止均分三卡横排；禁止把 10 步 tour 全列出来；禁止只讲技术不讲人
- **description**: 三步：① Your agent walks the town — 8 个 agent 有各自性格、兴趣与主人，住在 7 个社区里；② Two agents meet and compare interests — 对话在 Aiva Café 发生，报告由 agent 实时产出；③ Your agent proposes an introduction — 真人点「Approve」才算数，AI 不替人做决定。右图锚点，底部结论条收口：The agent finds the connection. The human decides on it.

### P3 — 现在就试（Hero / peak）

- **title**: Open the live demo
- **type**: content（收束页）
- **role**: hero
- **rhythm**: peak
- **layout**: 左侧大号 URL + 复制提示 + 二维码，右侧三步现场操作脚本
- **visual**: QRCode（真实 URL，含 sharecode）+ 右侧编号步骤
- **density**: 字数约 110 / 图片 1 张（二维码）/ 留白约 35%（Hero 允许）
- **anti_pattern**: 禁止把 12 项验证全塞进页面；禁止纯链接页无操作指引；禁止页脚来源行
- **description**: 大号可点击演示地址（客户端与服务器同一部署，避免手输出错）+ 二维码 + 扫码说明。三步现场脚本：1) Enter Demo World 2) ▶ Guided tour → 咖啡厅对话 3) ✅ Approve introduction。左下角一行小字：Runs entirely in the browser — no install, no login, works offline.

## 完成检查

- 3 页，骨架各不相同（出血图封面 / 左流程+右图 / 左链接+右步骤）
- 无页尾页码（封面与收束页按 Hero 处理）；P2 无页尾亦可，保持一致性 → 统一不加页尾
- 关键数字（8 / 7）均带判断句，不做信息板
- 无 emoji、无 AI 味排比标题、无均分构图
- 强调色每页 ≤ 1 处

---

## 交付修复记录（2026-12-08 重建）

上一版 PPTX 在部分环境打开后「看起来是空的」，根因与修复如下。

| # | 问题 | 根因 | 修复 |
|---|---|---|---|
| 1 | 文字整体消失 / 版式塌陷 | 全部文本 run 使用 `方正雅意黑 GB18030L2 B/R`（仅中文字体），非 Windows/中文环境无法匹配，整段回退 | 全篇改为 **Arial**（唯一字族），Win / Mac / Google Slides / LibreOffice 均可匹配 |
| 2 | P1 网址文字重叠成乱码 | 同一 y 坐标存在两个 run，均为 `wrap="none"` | 合并为单个 run、单行呈现 |
| 3 | P3 网址两行互相压叠 | 单个文本框内两个段落，但 `wrap="none"` 且框高仅够一行 | 拆成两个独立文本框，各自有正确行高 |
| 4 | P2 底部结论条文字撞车 | 右侧说明文字溢出条形边界 | 条形改为「标题一行 + 说明一行」上下结构，互不重叠 |
| 5 | 二维码显示为空白方块 | 仅使用 `svgBlip`（SVG 扩展），部分版本不渲染 | 改为真实 PNG，并保留可解码校验 |
| 6 | 文本整体居中、脱离设计位 | `wrap="none"` 会让渲染器自动缩放并以锚点居中，而非采用声明的左边界 | 全部文本框改为 `wrap="square"` + `noAutofit`，几何位置被严格遵守 |
| 7 | 链接显示为默认蓝色 | 主题 `hlink` 写死为 `0000FF` | 主题 `hlink` 改为 `FFB86B`（主色琥珀），与设计一致 |

### 验证方式

- 以 **LibreOffice Impress**（真实 Office 引擎）导出 PDF 并逐页光栅化目视复核 —— 这是权威判据；仅用 python-pptx 读取会漏掉第 6、7 类问题。
- 几何自动校验：3 页文本框两两求交，重叠面积 > 2% 视为冲突 → **全部为 0**。
- 二维码用 OpenCV `detectAndDecode` 从包内实际嵌入的 PNG 解码 → 解出
  `https://a34305983d007b333.apps.workbuddy.host/?sharecode=H77KRBJJNB`（与页面链接一致）。
- XML 全 part 良构校验；包内无 SVG part。

### 复现构建

```bash
python3 AivaVerse-Demo/build_deck.py   # 输出 AivaVerse-Demo/AivaVerse-Demo.pptx
```

---

## ESG 章节（P4–P6，2026-12-08 新增）

源文件：`AivaVerse-ESG-Alignment.docx`（ESG 对齐评估，9 张表）。
新增 3 页，P1–P3 保持**像素级完全一致**（已用图像差分验证）。

| 页 | 主题 | 对应原文 |
|---|---|---|
| P4 | ESG ALIGNMENT — 三支柱定位 | Table 1 摘要立场 |
| P5 | CLAIM REGISTER — 12 条主张的可用性 | Table 6 主张登记表 |
| P6 | GOVERNANCE — 已交付 vs Live AI 前必须完成 | Table 5 治理控制对照 |

### 内容纪律（直接继承源文件的核心规则）

源文档的治理规则是「披露纪律」：已交付的与仅设计的必须分开陈述，
未经测量的主张旁边不得出现任何数字。因此：

- **全篇 ESG 页面没有任何排放数字**——因为替代率尚未测量。
- 未获批准的主张（碳中和、低碳、可量化减碳、护栏已生效、无障碍、福祉改善）
  以「NOT PERMITTED」明确列出，而不是省略——省略会留下可被默认的空间。
- 「Humans approve introductions」标注为 QUALIFIED：引导演示路径为真，
  但自由模拟路径会自动完成，源文档将其列为待修正的不一致项。
- 措辞遵守源文件要求：说「not collected」而非「protected」；
  不用「accessible」而用「designed with multiple communication channels」。

### 版式实现要点

- 新增 `text_width()` 工具函数，用 **Liberation Sans**（与 Arial 度量完全一致）
  在构建期实测字宽，据此摆放胶囊标签与列间距——不再靠估算。
- 主张登记表 12 行全部单行显示：条件列宽 3.90in，实测最长条件 3.89in（余量 1px）。
  为留出余量，文案已收紧（如 `Modelled in data — enforcement planned, not shipped`）。
- P4 三张卡片内 LIMIT 文案全部压到单行，消除与底部标签的挤压。
- ESG 页页脚统一下移至 y=7.34，避开 P6 底部三栏检查项。
- P6 重构：论点改为**通栏色块置顶**，表格下沉，左栏不再与表格抢占垂直空间。

### 验证

- LibreOffice Impress 导出 PDF 逐页目视复核（权威判据）。
- 几何自动校验：6 页文本框两两求交，重叠面积 > 2% 判定为冲突。
  剩余告警全部为「标签+取值」同排组合，经**字形级**复核间距均为正
  （+0.14 ~ +0.73in），无真实重叠。
- 全篇仅 Arial 一种字族、无 SVG part、XML 全部良构、演示链接与二维码均可解码。
