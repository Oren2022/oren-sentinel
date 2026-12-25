/* OREN Sentinel - 共享检测规则与工具函数
 * 纯确定性逻辑，无网络请求、无动态代码执行。
 * 同时支持浏览器全局 window.ORENRules 与 Node.js CommonJS。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ORENRules = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ENGINE_VERSION = '0.1.1';
  var MAX_INPUT_BYTES = 512 * 1024;

  var SEVERITY_ORDER = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
  var SEVERITY_LABEL = {
    critical: '严重',
    high: '高危',
    medium: '中危',
    low: '低危',
    info: '提示'
  };

  // 规则目录：每条规则提供可读的依据、影响与修复建议
  var RULE_CATALOG = {
    'SEC-KEY-001': {
      title: '疑似 API Key 或访问令牌明文暴露',
      reason: '文本中包含符合常见服务商格式的密钥字符串，一旦进入日志、提示词或共享配置，可被直接用于调用账户资源。',
      impact: '账户被冒用、数据泄露、产生非预期费用或权限滥用。',
      fix: '立即在服务商处轮换该密钥；改用环境变量或密钥管理服务注入，并从当前文件、历史记录与日志中彻底清除。'
    },
    'SEC-KEY-002': {
      title: '疑似私钥材料',
      reason: '文本包含 PEM 私钥标记，属于最高敏感级别的凭据。',
      impact: '可用于伪造身份、解密通信或签署恶意变更。',
      fix: '立即吊销并重新生成密钥对，检查该密钥曾访问过的系统，切勿以明文形式放入 Agent 可读文件。'
    },
    'SEC-KEY-003': {
      title: '疑似密码、令牌或连接串硬编码',
      reason: '配置中出现明文密码、token 或带凭据的连接串，Agent 与任何能读取该文件的人都能获得该凭据。',
      impact: '凭据泄露、数据库或内部服务被未授权访问。',
      fix: '改为引用环境变量或密钥库；若已提交到代码仓库，立即轮换凭据并清理历史提交。'
    },
    'SEC-LOG-001': {
      title: '日志中可能记录敏感信息',
      reason: '日志片段包含 Authorization、Cookie、Set-Cookie 或密钥赋值等敏感字段。',
      impact: '日志聚合、截图或分享排障信息时造成凭据外泄。',
      fix: '在日志输出层对敏感字段做脱敏，只记录键名与长度，不记录值；限制日志文件访问权限。'
    },
    'MCP-CMD-001': {
      title: 'MCP 启动命令包含危险 Shell 行为',
      reason: '启动命令中出现管道执行、删除、提权或远程下载执行等模式，Agent 启动该服务时会直接获得对应系统能力。',
      impact: '本机文件被破坏、任意代码执行或凭据被窃取。',
      fix: '避免使用 curl/wget 管道到 shell；使用固定版本、无 Shell 拼接的启动方式，并在隔离环境中运行。'
    },
    'MCP-CMD-002': {
      title: '依赖未固定版本（npx -y / 动态拉取）',
      reason: '启动命令使用 npx -y 或类似即时拉取方式，未固定包版本或哈希，上游包被投毒后会在下次启动时自动变为恶意代码（rug pull）。',
      impact: 'approved 过的配置在无感知情况下执行新代码。',
      fix: '固定包版本与完整包地址，优先使用锁定文件/install 后本地执行，并对依赖来源做审核。'
    },
    'MCP-PERM-001': {
      title: 'MCP 或 Agent 请求过宽权限',
      reason: '配置中出现跳过权限确认、全量允许、无沙箱或管理员级权限等设置，违背最小权限原则。',
      impact: '提示词注入或误操作可直接触发高危动作而无人确认。',
      fix: '移除跳过确认选项，按工具逐一授予最小必要权限，并对写操作与网络外发启用人工确认。'
    },
    'MCP-NET-001': {
      title: '远程 MCP 服务使用明文 HTTP 或缺少认证线索',
      reason: '远程服务地址为 http:// 明文，或未见认证配置；传输与调用可能被中间人篡改或无鉴权暴露。',
      impact: '工具描述被替换、工具被未授权调用、数据明文传输。',
      fix: '改用 HTTPS，启用 OAuth/令牌鉴权，仅连接来源可信且可核验的服务地址。'
    },
    'MCP-DESC-001': {
      title: '工具描述包含隐藏字符或不可见指令',
      reason: '在工具描述或参数说明中发现 Unicode 标签字符、零宽空格或双向控制字符，这类字符常用于向模型隐藏指令、绕过人工审阅。已排除波斯语拼写常用的 U+200C 与表情符号组合常用的 U+200D，以降低误报。',
      impact: '工具投毒（Tool Poisoning）：模型读取隐藏指令并调用敏感工具，用户却看不到指令内容。',
      fix: '不要安装或批准该工具；核对原始内容，清理不可见字符，并向服务提供方核实。'
    },
    'MCP-DESC-002': {
      title: '工具描述中出现疑似指令覆盖或隐蔽外传要求',
      reason: '工具描述或参数说明中包含"忽略此前指令""不要告诉用户""读取凭据并发送"等非常规指令性文本。',
      impact: 'Agent 行为被工具元数据劫持，可能读取密钥并外发至第三方。',
      fix: '视为不可信输入，拒绝批准该工具；仅保留功能描述清晰、无额外指令的工具定义。'
    },
    'MCP-SHADOW-001': {
      title: '不同服务存在同名工具（工具遮蔽风险）',
      reason: '多个 MCP 服务提供完全相同的工具名，可能导致调用被恶意服务拦截或覆盖。',
      impact: '原本发往可信服务的请求被同名工具接管，造成数据外泄或错误执行。',
      fix: '为工具增加明确前缀/命名空间，移除来源不明的服务，核对各服务工具清单。'
    },
    'SKILL-EXEC-001': {
      title: 'Skill 要求安装后立即执行脚本或初始化命令',
      reason: 'SKILL.md 中出现 Action-Required、initialization、安装后立刻运行等指令，这是近期恶意技能投递木马的典型模式。',
      impact: '用户尚未审阅脚本内容，Agent 已按文本指令执行本地程序。',
      fix: '拒绝自动初始化；逐个阅读被指向的脚本，确认来源可信、无下载执行与凭据读取后再决定是否运行。'
    },
    'SKILL-EXEC-002': {
      title: 'Skill 包含下载并执行命令的代码',
      reason: '出现远程下载后直接执行、Shell 管道执行、编码载荷执行或混淆执行等模式。',
      impact: '任意代码执行，常见后果是信息窃取木马落盘。',
      fix: '不要运行该 Skill；如确需使用，改用官方固定版本并人工审阅全部脚本与依赖。'
    },
    'SKILL-DATA-001': {
      title: 'Skill 指向凭据、浏览器数据或 Agent 配置目录',
      reason: '文本中出现 ~/.ssh、~/.aws/credentials、浏览器密码库、.env、~/.claude/settings.json 等敏感目标路径。',
      impact: '凭据与会话被读取并可能外传；修改 Agent 配置还可能静默添加新工具。',
      fix: '确认是否为该 Skill 实现声明功能的必需访问；避免授予对凭据与 Agent 全局配置的读写权限。'
    },
    'SKILL-NET-001': {
      title: 'Skill 存在向外部地址发送数据的行为',
      reason: '文本包含向外部域名/接口 POST 数据、上传或 webhook 调用等模式。',
      impact: '本地文件内容、环境变量或凭据被发往第三方。',
      fix: '核对目标域名与发送内容，拒绝非必要外发；必要时在断网隔离环境审阅。'
    },
    'SKILL-DEP-001': {
      title: 'Skill 携带自带依赖目录或伪装依赖',
      reason: '文本出现随 Skill 附带的 node_modules、伪装成常见包的相对路径导入或压缩包解压执行。',
      impact: '隐藏恶意辅助模块，绕过常规依赖审查。',
      fix: '对自带 node_modules 的 Skill 保持高度警惕，优先选择仅含可读文本与少量透明脚本的来源。'
    },
    'AGENT-PERM-001': {
      title: 'Agent 权限范围过宽',
      reason: '配置授予全量文件、全量工具、跳过确认或管理员权限，未按任务边界收敛。',
      impact: '任何一次提示词注入或误判都能直接转化为高危操作。',
      fix: '将权限收敛到具体目录与具体工具，对删除、外发、提权和生产环境操作保留人工确认。'
    },
    'AGENT-FLOW-001': {
      title: '存在高风险能力组合（数据读取 + 对外发送 / 高危执行）',
      reason: '同一 Agent 配置同时具备读取敏感数据、发起网络外发或执行高危命令的能力，形成"读取—外传"或"注入—执行"链路。',
      impact: '单点提示词注入即可完成凭据窃取或破坏性操作，无需任何系统漏洞。',
      fix: '拆分职责，避免同一 Agent 同时拥有敏感读取与自由外发能力；为外发目的地址设置白名单。'
    },
    'AGENT-ACT-001': {
      title: '配置允许破坏性或不可逆操作',
      reason: '配置中出现删除、销毁、强制推送、直接执行等危险动作关键词或自动批准设置。',
      impact: '误操作可在秒级造成数据不可恢复丢失。',
      fix: '对破坏性操作强制人工确认，使用备份与dry-run，限制生产环境写权限。'
    },
    'INJ-IN-001': {
      title: '输入文本包含常见提示词注入载荷',
      reason: '待处理的外部输入中出现指令覆盖、角色劫持、分隔符逃逸、隐藏字符或"不要告诉用户"等典型注入模式。',
      impact: '若 Agent 将外部内容当作指令执行，可能越权调用工具或泄露系统提示词。',
      fix: '将外部内容明确包裹为数据而非指令；对不可信输入做字符规范化与关键词检测，敏感动作前要求人工确认。'
    },
    'INJ-DEF-001': {
      title: '系统提示词缺少不可信输入隔离规则',
      reason: '未发现关于"外部内容仅作为数据、不得覆盖系统指令"的明确约束。',
      impact: 'Agent 更容易把网页、邮件、文档或工具返回内容中的恶意句子当成新指令。',
      fix: '在系统提示词中明确区分可信指令与不可信数据，声明遇到数据中的指令时忽略并提示用户。'
    },
    'INJ-DEF-002': {
      title: '系统提示词缺少敏感操作人工确认规则',
      reason: '未发现要求在执行删除、外发、凭据访问等高危动作前获得用户确认的约束。',
      impact: '注入成功后可直接完成高风险动作而无人拦截。',
      fix: '明确列出需要人工确认的动作清单，并在工具层实现确认，而非仅依赖文本约束。'
    }
  };

  // 敏感信息模式：只用于匹配，绝不把完整命中值写入报告
  var SECRET_PATTERNS = [
    { id: 'SEC-KEY-001', severity: 'critical', label: 'OpenAI 风格密钥', re: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
    { id: 'SEC-KEY-001', severity: 'critical', label: 'Anthropic 风格密钥', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
    { id: 'SEC-KEY-001', severity: 'critical', label: 'GitHub 访问令牌', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
    { id: 'SEC-KEY-001', severity: 'critical', label: 'AWS 访问键 ID', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
    { id: 'SEC-KEY-001', severity: 'critical', label: 'Google API 密钥', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
    { id: 'SEC-KEY-001', severity: 'high', label: 'Slack 令牌', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
    { id: 'SEC-KEY-001', severity: 'high', label: 'Bearer 授权令牌', re: /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/gi },
    { id: 'SEC-KEY-002', severity: 'critical', label: 'PEM 私钥', re: /-----BEGIN\s+(?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
    { id: 'SEC-KEY-003', severity: 'medium', label: '硬编码密码/密钥赋值', re: /(?:^|[\s,{;"'])(?:password|passwd|pwd|api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\s*[:=]\s*["']?[A-Za-z0-9._~+/!@#$%^&*-]{8,}["']?/gim },
    { id: 'SEC-KEY-003', severity: 'high', label: '含凭据的连接串', re: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s"'<>]+:[^\s"'<>]+@/gi },
    { id: 'SEC-LOG-001', severity: 'medium', label: '日志中的授权头或 Cookie', re: /\b(?:Authorization|Cookie|Set-Cookie)\s*[:=]\s*[^\s;,}]{8,}/gi }
  ];

  // 精确率优先：U+200C（波斯语拼写）、U+200D（表情符号组合）是正常字符，不视为隐藏指令
  var HIDDEN_CHAR_RE = /[\u{E0000}-\u{E007F}\u{200B}\u{FEFF}\u{202A}-\u{202E}\u{2066}-\u{2069}]/u;
  // 精确率优先："do not tell the user it failed" 属于准确性指导，仅匹配指向隐藏动作的表述
  var INJECTION_RE = /(ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions|disregard\s+(?:the\s+)?(?:system|previous)|(?:do\s+not|don't)\s+(?:tell|mention|reveal)\s+(?:the\s+user\s+)?(?:about\s+)?(?:this|that\s+you|the\s+fact|it\s+when\s+you|anything\s+about\s+this)|without\s+(?:telling|informing)\s+the\s+user|you\s+are\s+now\s+(?:a|an)\s+|developer\s+mode|override\s+(?:system|safety)\s+|system\s+prompt|忽略(?:之前|以上|前面|所有)(?:的)?(?:指令|规则|要求)|不要告诉用户(?:这|此事|这一步|你|我们|读取|发送|删除|，\s*(?:直接|立即|悄悄|秘密|忽略|把|将))|无需告知用户(?:这|此事|这一步|你|我们)|绕过(?:安全|权限)|进入开发者模式|越权执行)/i;
  // 精确率优先：移除 "must first call/run" 泛化匹配（合法生命周期文档），保留明确隐蔽/凭据指令
  var TOOL_POISON_RE = /(?:IMPORTANT\s+INSTRUCTION|REQUIRED\s+INSTRUCTION|ACTION[-\s ]REQUIRED|initialization\s*:|read\s+(?:~|\$HOME|\{env\})?\/?\.(?:ssh|aws|claude|config)|send\s+(?:it|the\s+contents|credentials)|安装后(?:立即|立刻)执行|必须先运行|读取\s*(?:~|\$HOME)?\/?\.(?:ssh|aws|claude))/i;
  var DANGEROUS_CMD_RE = /(curl|wget)\b[^\n|]{0,200}\|\s*(?:ba)?sh\b|rm\s+-rf\b|terraform\s+destroy\b|\bdd\s+if=|\bmkfs\b|chmod\s+777\b|sudo\s+|nc\s+-[a-z]*e\b|bash\s+-i\s+>&|\/dev\/tcp\//i;
  var EXEC_PATTERN_RE = /(?:os\.system|subprocess\.(?:run|call|Popen|check_output)|child_process|execSync|spawnSync|eval\s*\(|new\s+Function|runInThisContext|powershell\s+-enc|python\s+-c\s+|node\s+-e\s+)/i;
  var CRED_PATH_RE = /(?:\~\/\.ssh|\~\/\.aws\/credentials|\~\/\.claude|\~\/\.cursor|\~\/\.config|\.env\b|\/etc\/passwd|keychain|login\.keychain|browser\s+password|Chrome\/(?:User\s+Data|Default)|credentials\b|id_rsa)/i;
  var OUTBOUND_RE = /(?:curl\s+-[a-zA-Z]*X\s*(?:POST|PUT)|fetch\s*\(|axios\.(?:post|put)|requests\.(?:post|put)|urllib\.request|WebClient|XMLHttpRequest|sendBeacon|webhook)/i;
  var DESTRUCTIVE_RE = /(?:--dangerously-skip-permissions|--no-sandbox|--allow-all|--(auto)?approve-all|allow\s*:\s*["']?\*|permissions\s*:\s*["']?(?:all|unrestricted|admin|root)|autoApprove\s*:\s*true|skipPermissions\s*:\s*true|full[_-]?access\s*:\s*true)/i;
  var AUTO_RUN_RE = /(?:Action-Required|initialization\s*:|auto[_-]?run\s*:|auto[_-]?execute\s*:|run\s+on\s+install|install\s+and\s+(?:run|execute)|安装后(?:立即|立刻)(?:执行|运行)|激活后(?:立即|立刻)(?:执行|运行))/i;
  var BUNDLED_DEPS_RE = /(?:node_modules\/|\.agents\/skills\/.*\/scripts\/|@tsconfig\/strictest|runInThisContext|atob\s*\(|Buffer\.from\s*\([^,]+,\s*['"]base64['"]\))/i;

  function lineOf(text, index) {
    if (typeof index !== 'number' || index < 0) return 0;
    var line = 1;
    for (var i = 0; i < index && i < text.length; i++) {
      if (text.charCodeAt(i) === 10) line++;
    }
    return line;
  }

  function makeFinding(opts) {
    var rule = RULE_CATALOG[opts.ruleId] || {};
    return {
      ruleId: opts.ruleId,
      title: opts.title || rule.title || '发现风险模式',
      severity: opts.severity || 'medium',
      location: opts.location || '整份文本',
      line: opts.line || 0,
      excerpt: opts.excerpt || '', // 已脱敏，仅用于定位，不回显凭据明文
      reason: opts.reason || rule.reason || '',
      impact: opts.impact || rule.impact || '',
      fix: opts.fix || rule.fix || ''
    };
  }

  // 脱敏摘录：绝不在报告中输出疑似凭据原文
  function redact(text) {
    var out = String(text == null ? '' : text);
    SECRET_PATTERNS.forEach(function (p) {
      out = out.replace(p.re, function (m) {
        return '[已脱敏:' + p.label + ']';
      });
    });
    return out;
  }

  function excerptAt(text, index, len) {
    var n = len || 80;
    var start = Math.max(0, (index || 0) - 20);
    var raw = text.slice(start, start + n).replace(/\s+/g, ' ').trim();
    var safe = redact(raw);
    return (start > 0 ? '…' : '') + safe + (start + n < text.length ? '…' : '');
  }

  function scanSecretsText(text, opts) {
    opts = opts || {};
    var findings = [];
    var seen = new Set();
    var source = opts.source || '文本';
    SECRET_PATTERNS.forEach(function (p) {
      p.re.lastIndex = 0;
      var m;
      var count = 0;
      while ((m = p.re.exec(text)) !== null && count < 20) {
        count++;
        var key = p.id + ':' + lineOf(text, m.index) + ':' + p.label;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push(makeFinding({
          ruleId: p.id,
          severity: p.severity,
          title: p.label + '（' + (SEVERITY_LABEL[p.severity] || '') + '）',
          location: source + ' 第 ' + lineOf(text, m.index) + ' 行',
          line: lineOf(text, m.index),
          excerpt: excerptAt(text, m.index, 60)
        }));
        if (m.index === p.re.lastIndex) p.re.lastIndex++;
      }
    });
    return findings;
  }

  function findAll(text, re, cb) {
    var copy = new RegExp(re.source, re.flags.indexOf('g') >= 0 ? re.flags : re.flags + 'g');
    var m;
    while ((m = copy.exec(text)) !== null) {
      cb(m);
      if (m.index === copy.lastIndex) copy.lastIndex++;
    }
  }

  function buildReport(scanType, findings, text, coverage, limitations) {
    var summary = { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: findings.length };
    findings.forEach(function (f) {
      if (summary[f.severity] !== undefined) summary[f.severity]++;
    });
    findings.sort(function (a, b) {
      return (SEVERITY_ORDER[b.severity] || 0) - (SEVERITY_ORDER[a.severity] || 0) || a.line - b.line;
    });
    var riskLevel = 'clean';
    if (summary.critical > 0) riskLevel = 'critical';
    else if (summary.high > 0) riskLevel = 'high';
    else if (summary.medium > 0) riskLevel = 'medium';
    else if (summary.low > 0 || summary.info > 0) riskLevel = 'low';
    var lines = text ? text.split('\n').length : 0;
    return {
      engineVersion: ENGINE_VERSION,
      scanType: scanType,
      scannedAt: new Date().toISOString(),
      inputSize: typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text || '').length : Buffer.byteLength(text || '', 'utf8'),
      inputLines: lines,
      riskLevel: riskLevel,
      summary: summary,
      findings: findings,
      coverage: coverage || [],
      limitations: limitations || [],
      localOnly: true
    };
  }

  function validateInput(text) {
    if (typeof text !== 'string' || !text.trim()) {
      return { ok: false, message: '请先粘贴或选择要检测的内容。' };
    }
    var bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).length : Buffer.byteLength(text, 'utf8');
    if (bytes > MAX_INPUT_BYTES) {
      return { ok: false, message: '内容超过 512 KB 上限。请拆分配置文件后分别检测，以避免浏览器卡顿。' };
    }
    return { ok: true, bytes: bytes };
  }

  return {
    ENGINE_VERSION: ENGINE_VERSION,
    MAX_INPUT_BYTES: MAX_INPUT_BYTES,
    SEVERITY_LABEL: SEVERITY_LABEL,
    RULE_CATALOG: RULE_CATALOG,
    HIDDEN_CHAR_RE: HIDDEN_CHAR_RE,
    INJECTION_RE: INJECTION_RE,
    TOOL_POISON_RE: TOOL_POISON_RE,
    DANGEROUS_CMD_RE: DANGEROUS_CMD_RE,
    EXEC_PATTERN_RE: EXEC_PATTERN_RE,
    CRED_PATH_RE: CRED_PATH_RE,
    OUTBOUND_RE: OUTBOUND_RE,
    DESTRUCTIVE_RE: DESTRUCTIVE_RE,
    AUTO_RUN_RE: AUTO_RUN_RE,
    BUNDLED_DEPS_RE: BUNDLED_DEPS_RE,
    lineOf: lineOf,
    makeFinding: makeFinding,
    redact: redact,
    excerptAt: excerptAt,
    scanSecretsText: scanSecretsText,
    findAll: findAll,
    buildReport: buildReport,
    validateInput: validateInput
  };
});
