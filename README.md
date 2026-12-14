# 塔罗入门课 · Tarot Starter

面向零基础学习者的塔罗入门学习站：**78 张牌 × 6 个维度的原创解读**、**476 道分级练习**、**8 种常见牌阵**、每日抽牌与本地学习进度。

纯静态网页（HTML / CSS / 原生 JS），无框架、无构建、无后端、无第三方依赖——双击 `index.html` 即可使用。

> 不注册、不登录、不填任何 API Key，全部学习功能可用。AI 深度解读是可选增强，用户自备 Key，不填就走内置模板。

**在线演示：** <https://tarot-tool-site.pages.dev/> （Cloudflare Pages，国内可直连）  
**备用：** <https://marpistime.github.io/tarot_tool/> · 本地双击 `index.html`（`*.github.io` 在国内直连不稳定）

---

## 页面一览

| 页面 | 文件 | 内容 |
| --- | --- | --- |
| 首页 | `index.html` | 六阶段学习路径（从认识牌到独立解读） |
| 学习进度 | `progress.html` | 按月热力图、按周柱状图、五条进度条、每日学习记录 |
| 牌卡学习 | `cards.html` | 绪论、22 张大牌、四元素、四种小牌、78 张单张精讲、常见牌阵 |
| 闯关练习 | `challenge.html` | 简单题、中等选择题、中等简答题、困难题四类 |
| 每日抽牌 | `daily.html` | 8 种牌阵，自用 / 练习双模式，支持手动选牌 |
| 设置 | `settings.html` | 题量、模块显示、答题记录、API 配置 |
| 教程 | `guide.html` | 自填 API Key 的申请与配置说明 |

## 内容规模

- **78 张牌**（22 张大阿尔克那 + 56 张小阿尔克那），每张 6 个维度：关键词、画面意象、核心含义、正位解读、逆位解读、感情与事业提示
- **8 个牌阵**：圣三角、时间之流、二选一、六芒星、马蹄铁、关系金字塔、凯尔特十字（简化）、身心灵三态，每个含牌阵定位、适用场景、位置含义、解读方法、常见误区
- **476 道题**：简单 156 ｜ 中等选择 120 ｜ 中等简答 80 ｜ 困难 120

以上数字为脚本实测（`handbook.cards` 78 个键、`BANK.spreads` 8 项、`BANK.easy/medium/hard` 156/200/120，其中 medium 按 `isChoice` 拆分为 120 选择 + 80 简答）。

## 运行

无需安装任何东西：

1. 拿到整个文件夹（保持内部目录结构不变）
2. 双击 `index.html`，用 Edge / Chrome 打开

也可以起一个本地静态服务器：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

## AI 深度解读（可选）

在「设置」页填入自己的 API Key，可切换：

| 平台 | 说明 |
| --- | --- |
| Groq | 免费额度，OpenAI 兼容接口 |
| OpenRouter | 免费额度，OpenAI 兼容接口 |
| Gemini | Google AI Studio 免费额度，走 `streamGenerateContent` |
| DeepSeek | 按量付费，OpenAI 兼容接口 |
| 自定义 | 任意 OpenAI 兼容端点 |

- 教程页（`guide.html`）写有各家申请 Key 的步骤
- 请求从浏览器直接发往所选平台，经 `fetch` + `ReadableStream` 解析 SSE 流式输出，本项目不经过任何自有服务器
- Key 仅保存在浏览器 `localStorage`，不上传；不填时所有解读走本地模板，功能完整

## 数据与隐私

- 全部状态存在浏览器本地：`localStorage` 的 `tarotPrototypeStateV3`（学习进度、答题记录、错题、抽卡记录、设置）
- 无 Cookie、无统计脚本、无第三方资源、无网络请求（AI 解读除外，且只发往用户自己配置的平台）
- 换浏览器或清理浏览器数据后进度会重置

## 目录结构

```
tarot_tool/
├── index.html            首页 · 六阶段学习路径
├── progress.html         学习进度
├── cards.html            牌卡学习
├── challenge.html        闯关练习
├── daily.html            每日抽牌
├── settings.html         设置
├── guide.html            API 配置教程
├── styles.css            全站样式
├── app.js                核心逻辑：状态存取、六阶段计算、抽牌、答题、AI 流式解读
├── data.js               卡片索引、四元素、牌阵定义、阶段等基础数据
├── handbook.js           绪论 + 四元素 + 78 张牌解读正文
├── bank.js               8 个牌阵教学 + 476 道题
├── images.js             牌 ID → 图片路径映射
├── assets/
│   ├── cards/            78 张牌面（183×314 JPG）
│   └── card-back.jpg     牌背（850×1451）
├── 使用说明.txt           给普通使用者的纯文本说明
├── LICENSE               代码许可（MIT）
├── NOTICE.md             文字内容与图像素材的来源 / 授权声明
└── README.md
```

## 实现说明

- **多页 + 单状态层**：7 个 HTML 页面共用 `styles.css` 与 `app.js`，状态统一收在 `localStorage` 的一个 JSON 对象里，`loadState()` / `saveState()` 两个入口读写
- **题库结构**：`BANK.easy`（填空/判断）、`BANK.medium`（`isChoice` 区分选择与简答）、`BANK.hard`（牌阵案例题：题面 + 牌线 + 位置 + 结论 + 建议 + 所属牌阵）
- **抽牌**：本地随机从 78 张中不放回抽取，练习模式下可手动指定每张牌
- **AI 解读**：四家预设只在前端切换 base URL / model；请求统一为 `messages` 数组，流式增量写入页面
- **无构建步骤**：改完源码刷新即可生效，没有依赖需要安装

## 版权与许可

| 对象 | 授权 | 文件 |
| --- | --- | --- |
| 程序代码（页面结构、样式、交互逻辑） | MIT | [`LICENSE`](LICENSE) |
| 解读文字、牌阵教学、476 道题、教程文案 | © 2026 Marpistime，保留所有权利，仅限个人学习 | [`NOTICE.md`](NOTICE.md) |
| 78 张牌面、牌背 | 公有领域（1909 年 Rider–Waite–Smith 初版，Wikimedia Commons） | [`NOTICE.md`](NOTICE.md) |

**MIT 只覆盖代码，不覆盖 `handbook.js` / `bank.js` 中的文字内容**，详见 `NOTICE.md`。

站内所有牌义、牌阵说明、题目与教程均为原创整理，取材自塔罗数百年流传中形成的公共领域牌名、编号、象征体系与通行牌意框架，未使用任何受版权保护的出版物内容。

本网站是塔罗**文化象征体系的入门学习资料**，不提供测算、预测、改运、吉凶断语，也不构成医疗、法律、财务或心理建议。

## 已知限制

- 以桌面浏览器为主要适配对象；手机端未做专门适配
- 学习进度仅保存在本机浏览器，无法跨设备同步
- AI 深度解读依赖用户自备 Key 与对应平台的可用性；不配置不影响任何基础功能
- GitHub Pages 的 `*.github.io` 域名在国内访问不稳定，分享时可能需要备用托管地址
