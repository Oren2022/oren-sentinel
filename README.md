# OREN Sentinel

在把 AI Agent、MCP 服务或 Skill 接入工作前，先用浏览器本地做一次快速静态自检。

**在线使用**：https://oren2022.github.io/oren-sentinel/

## 它做什么

- **MCP 配置**：危险启动命令、未固定版本、明文 HTTP/缺少认证、工具描述投毒与隐藏字符、跨服务同名工具、明文密钥
- **Skills 文件**：安装后立即执行、下载执行、自带依赖、凭据路径、外部发送
- **Agent 权限**：过宽权限、跳过确认、破坏性动作、「敏感读取 + 外发/执行」高危组合
- **敏感信息**：API Key、Token、私钥、密码、连接串与日志授权头（报告摘录自动脱敏）
- **提示词注入基线**：常见注入载荷、隐藏字符、隔离与人工确认规则缺失
- **报告**：风险等级、位置/行号、原因、可能影响、修复建议、规则编号、时间与引擎版本；支持 JSON/HTML 导出、复制脱敏摘要、本机脱敏历史摘要对比

## 隐私与边界

- **零上传**：纯静态前端应用，检测全部在浏览器本地运行；无后端、无数据库、无账号、无第三方脚本、无外部网络请求。
- **零执行**：不运行配置里的命令，不扫描整个磁盘，不读取环境变量，不调用任何模型。
- **静态检测的边界**：只能发现已知模式。「未发现已知风险模式」**不等于已证明安全**；不能检测运行时行为、远程服务的后续变更（rug pull），也不能替代人工审阅代码与权限。不使用虚假评分、虚假用户数或安全认证标识。

这与 CLI / CI 扫描器并不冲突：需要自动发现本机全部配置并接入流水线时，更适合 CLI 工具；OREN Sentinel 定位是**安装前 10 秒的零上传人工自检**。

## 本地运行

无需构建或安装依赖：

```bash
python3 -m http.server 8000 --directory site
# 打开 http://127.0.0.1:8000/
```

## OREN AI Autonomy Assessment（v0.5.0）

独立页面 `/autonomy/`：在浏览器本地分析 Python / JavaScript / TypeScript 源码或 ZIP 项目，由六个独立检测模块（目标自主性、持续自主性、自我认知、独立决策、自我改进、环境交互）输出证据、分数与不确定性，经交叉复核后按 `AAI = Σ(wᵢ × Sᵢ)` 计算 100 分制 AI Autonomy Index，并单独给出 Evidence Confidence、Consciousness Indicator Profile（意识相关计算指标，非意识概率、全部标注未验证）与 Runtime Verification（默认未执行）。支持中英文、证据定位、PDF/JSON 导出与本机脱敏历史趋势；用户源码不执行、不上传、不自动联网或安装依赖。标准版本 `AAI-STD-1.0.0` 与规范摘要绑定每份报告。

运行测试：

```bash
node --test tests/engine.test.js
node --test tests/autonomy.test.js
python3 tests/browser_test.py
python3 tests/autonomy_browser_test.py
python3 security/check.py
python3 scripts/privacy_check.py
python3 scripts/rsi_verify.py
```

## 目录

- `site/`：公开站点（唯一发布目录）
- `engine/`、`assets/`：确定性规则引擎与前端交互
- `tests/`：单元测试与浏览器端到端测试
- `security/`：静态安全扫描
- `research/`：市场与用户研究、传播草稿
- `docs/`：架构、每日手册、RSI 2.0、增长手册、决策记录
- `rsi/`、`reports/`、`logs/`、`releases/`：RSI 记录、日报、真实统计与稳定快照

## 反馈

欢迎通过 GitHub Issues 提交误报、漏报规则建议或真实使用场景。请不要在 Issue 中粘贴真实密钥、令牌或私有配置原文。
