# 股析 (GuXi) — 股票智能分析 APP

> 📱 AI 驱动的股票实时行情与智能分析工具

---

## 功能特性

| 功能 | 说明 |
|------|------|
| 🔍 **智能搜索** | 支持代码/名称搜索，300ms 防抖自动联想 |
| 📊 **实时行情** | 价格/涨跌/市值/量能/估值等 20+ 指标 |
| 📈 **均线指标** | MA5 / MA10 / MA30 / MA60 自动计算 |
| 🤖 **AI 分析** | DeepSeek AI 多维分析（技术面/资金面/走势预判/操作建议） |
| ⭐ **自选收藏** | 本地收藏夹，一键查看关注股票 |
| 🕐 **搜索历史** | 自动记录，支持清除 |
| 🌙 **暗黑主题** | 深色 UI，护眼且省电 |

---

## 技术架构

```
股析 (GuXi)
├── 前端：HTML5 + CSS3 + Vanilla JS (SPA)
├── 行情数据：东方财富公开 API (JSON)
├── AI 引擎：DeepSeek Chat API
├── 本地存储：localStorage
└── UI 设计：移动优先 · 暗黑主题 · 375px 视口
```

---

## 快速开始

### 方式一：直接打开（推荐）

1. 双击 `index.html` 即可使用
2. 在设置中填入 DeepSeek API Key 激活 AI 分析
3. 无 API Key 时自动使用演示分析模式

### 方式二：本地服务器

```bash
# Python
python -m http.server 8080

# Node.js
npx serve .

# 然后访问 http://localhost:8080
```

### 方式三：代理服务器（解决 CORS 问题）

如果遇到跨域问题，启动代理服务器：

```bash
# 安装依赖
cd workbuddy版
npm install express cors node-fetch

# 启动代理
node server.js
```

然后编辑 `js/config.js`，将 API 地址改为代理地址。

---

## DeepSeek API Key 配置

1. 访问 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys)
2. 注册/登录后创建 API Key
3. 在 APP 设置中填入（齿轮图标 ⚙ → 设置）
4. 保存后即可使用 AI 深度分析

**费用参考**：每次分析约 500-800 tokens，按 DeepSeek 定价约 ¥0.01-0.03/次。

---

## 数据接口说明

| 接口 | 来源 | 说明 |
|------|------|------|
| 实时行情 | 东方财富 push2 API | 价格/涨跌/市值/量能等 |
| K线历史 | 东方财富 K线 API | 用于计算 MA 均线 |
| 搜索联想 | 东方财富搜索 API | 股票代码/名称模糊匹配 |
| AI 分析 | DeepSeek Chat API | 多维度智能分析 |

---

## 项目文件结构

```
workbuddy版/
├── index.html          # 主入口
├── css/
│   └── style.css       # 样式表（暗黑主题）
├── js/
│   ├── config.js       # 全局配置
│   ├── api.js          # 股票数据 API
│   ├── ai.js           # DeepSeek AI 分析
│   ├── storage.js      # 本地存储管理
│   └── app.js          # 主应用逻辑
├── server.js           # CORS 代理服务器（可选）
└── README.md           # 本文件
```

---

## 免责声明

⚠️ **重要提示**：

- 本工具所有行情数据来源于公开接口，仅供参考
- AI 分析结果由 DeepSeek 模型自动生成，不构成任何投资建议
- 股市有风险，投资需谨慎
- 过往表现不代表未来收益
- 数据可能存在延迟，请以交易所官方数据为准

---

## 浏览器兼容性

| 浏览器 | 支持 |
|--------|------|
| Chrome 90+ | ✅ |
| Safari 14+ | ✅ |
| Firefox 90+ | ✅ |
| Edge 90+ | ✅ |
| 移动端 Safari | ✅ |
| 移动端 Chrome | ✅ |

---

## 后续规划

- [ ] 分时图 / K 线图可视化
- [ ] 多股对比功能
- [ ] PWA 支持（离线使用）
- [ ] 消息推送（价格预警）
- [ ] 更多 AI 模型支持（通义千问、文心一言等）
- [ ] 国际化（港股/美股）

---

<p align="center">
  <sub>Built with ❤️ for stock investors · v1.0.0</sub>
</p>
