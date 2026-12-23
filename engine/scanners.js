/* OREN Sentinel - 五类确定性静态检测器
 * 全部在浏览器本地执行；不发起网络请求，不上传任何输入内容。
 */
(function (root, factory) {
  var R = (typeof module === 'object' && module.exports) ? require('./rules.js') : root.ORENRules;
  var api = factory(R);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ORENScanners = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (R) {
  'use strict';

  var STATIC_LIMITATIONS = [
    '本检测为本地静态模式分析，结果表示"未发现已知风险模式"，不等于已证明安全。',
    '无法观察 Agent 运行时的真实行为、模型决策或被远程更新的工具定义（rug pull）。',
    '扫描结果应作为人工审阅清单，而非自动化安全认证。'
  ];

  // 在原文中定位字符串值的行号；失败时回退为 0
  function locateValue(text, value) {
    if (typeof value !== 'string' || value.length < 3) return 0;
    var idx = text.indexOf(value);
    return idx >= 0 ? R.lineOf(text, idx) : 0;
  }

  function walk(obj, path, visit) {
    if (Array.isArray(obj)) {
      obj.forEach(function (item, i) { walk(item, path + '[' + i + ']', visit); });
    } else if (obj && typeof obj === 'object') {
      Object.keys(obj).forEach(function (k) {
        walk(obj[k], path ? path + '.' + k : k, visit);
      });
    } else if (typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean') {
      visit(String(obj), path);
    }
  }

  function addPatternFindings(findings, text, re, ruleId, severity, location, opts) {
    opts = opts || {};
    var seen = new Set();
    R.findAll(text, re, function (m) {
      var key = ruleId + ':' + m.index + ':' + (opts.tag || '');
      if (seen.has(key)) return;
      seen.add(key);
      findings.push(R.makeFinding({
        ruleId: ruleId,
        severity: severity,
        location: location,
        line: R.lineOf(text, m.index),
        excerpt: R.excerptAt(text, m.index, opts.len || 80)
      }));
    });
  }

  /* ---------- 1. MCP 配置检测 ---------- */
  function scanMCP(text) {
    var findings = [];
    var coverage = [
      '解析 MCP 客户端配置（JSON）',
      '检查启动命令、远程传输与认证线索',
      '检查权限参数与依赖版本固定情况',
      '检查工具描述中的隐藏字符与指令注入',
      '检测跨服务同名工具与明文凭据'
    ];

    var parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      findings.push(R.makeFinding({
        ruleId: 'MCP-FORMAT',
        title: '无法解析为 JSON 配置',
        severity: 'info',
        location: '文件开头',
        line: 1,
        excerpt: '解析错误：' + String(e.message || e).slice(0, 120),
        reason: 'OREN Sentinel 的 MCP 配置检测需要标准 JSON（如 Claude Desktop / Cursor 的 mcpServers 配置）。',
        impact: '结构化规则未执行；仅完成了文本层的敏感信息检查。',
        fix: '确认粘贴的是完整 JSON 配置文件，去除注释、尾逗号或占位符后重试。'
      }));
      return R.buildReport('mcp', findings.concat(R.scanSecretsText(text, { source: 'MCP 文本' })), text, coverage, STATIC_LIMITATIONS);
    }

    // 收集待检字符串及其路径
    var entries = [];
    walk(parsed, '', function (val, path) { entries.push({ value: val, path: path, line: locateValue(text, val) }); });

    var servers = (parsed && (parsed.mcpServers || parsed.servers)) || parsed;
    var serverNames = [];
    if (servers && typeof servers === 'object' && !Array.isArray(servers)) {
      serverNames = Object.keys(servers).filter(function (k) {
        return servers[k] && typeof servers[k] === 'object';
      });
    }

    // 逐条检查字符串值
    entries.forEach(function (e) {
      var path = e.path || '根对象';
      var val = e.value;
      var loc = path + (e.line ? '（第 ' + e.line + ' 行）' : '');
      var isCommandField = /(?:^|\.)(command|args|cmd|exec|script)\b/i.test(path);
      var isUrlField = /(?:^|\.)(url|endpoint|serverUrl|baseUrl)\b/i.test(path);
      var isDescField = /(?:description|desc|instructions|prompt)/i.test(path);
      var isEnvField = /\.env\b/i.test(path);

      if (R.DANGEROUS_CMD_RE.test(val) && (isCommandField || isUrlField || /\b(?:curl|wget|sh|bash|rm|sudo|nc)\b/i.test(val))) {
        findings.push(R.makeFinding({ ruleId: 'MCP-CMD-001', severity: 'critical', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 90) }));
      }
      if (/\bnpx\s+(?:-y|--yes)\b|\buvx\s+(?:--from)?\b|\bdl[x]?\s+:/i.test(val) && isCommandField) {
        findings.push(R.makeFinding({ ruleId: 'MCP-CMD-002', severity: 'medium', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 90) }));
      }
      if (R.EXEC_PATTERN_RE.test(val) && isCommandField) {
        findings.push(R.makeFinding({ ruleId: 'MCP-CMD-001', severity: 'high', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 90) }));
      }
      if (R.DESTRUCTIVE_RE.test(val)) {
        findings.push(R.makeFinding({ ruleId: 'MCP-PERM-001', severity: 'high', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 90) }));
      }
      if (isUrlField && /^https?:\/\//i.test(val)) {
        if (/^http:\/\//i.test(val) && !/^http:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)/i.test(val)) {
          findings.push(R.makeFinding({ ruleId: 'MCP-NET-001', severity: 'medium', location: loc, line: e.line, excerpt: R.redact(val.slice(0, 90)) }));
        }
      }
      if (R.HIDDEN_CHAR_RE.test(val) && (isDescField || val.length > 20)) {
        findings.push(R.makeFinding({ ruleId: 'MCP-DESC-001', severity: 'critical', location: loc, line: e.line, excerpt: '检测到不可见 Unicode 字符（已隐去原始字符）' }));
      }
      if (isDescField && R.TOOL_POISON_RE.test(val)) {
        findings.push(R.makeFinding({ ruleId: 'MCP-DESC-002', severity: 'critical', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 100) }));
      }
      if (isDescField && R.INJECTION_RE.test(val)) {
        findings.push(R.makeFinding({ ruleId: 'MCP-DESC-002', severity: 'high', location: loc, line: e.line, excerpt: R.excerptAt(text, text.indexOf(val), 100) }));
      }
    });

    // 远程服务认证线索
    if (Array.isArray(serverNames) && serverNames.length) {
      serverNames.forEach(function (name) {
        var cfg = servers[name];
        if (cfg && cfg.url && typeof cfg.url === 'string' && /^https?:\/\//i.test(cfg.url)) {
          var hasAuth = cfg.headers && Object.keys(cfg.headers).some(function (h) { return /authorization|token|api[-_]?key|cookie/i.test(h); })
            || cfg.auth || cfg.oauth || cfg.authentication;
          if (!hasAuth) {
            findings.push(R.makeFinding({
              ruleId: 'MCP-NET-001',
              severity: 'medium',
              location: name + '.url（第 ' + (locateValue(text, cfg.url) || 0) + ' 行）',
              line: locateValue(text, cfg.url),
              excerpt: R.redact(String(cfg.url).slice(0, 90)),
              reason: '远程 MCP 服务未发现令牌、OAuth 或 Authorization 头配置，可能无需鉴权即可调用。',
              impact: '若服务暴露在网络上，任何能访问该地址的人都可能调用其工具。',
              fix: '确认服务端启用了身份认证，并在客户端配置中通过环境变量提供凭据。'
            }));
          }
        }
      });
    }

    // 跨服务同名工具检测
    var toolOwners = Object.create(null);
    walk(parsed, '', function (val, path) {
      var m = /(?:^|\.)tools\[\d+\]\.name$|(?:^|\.)name$/.exec(path);
      if (m && path.indexOf('tools[') >= 0 && typeof val === 'string') {
        (toolOwners[val] = toolOwners[val] || []).push(path);
      }
    });
    Object.keys(toolOwners).forEach(function (toolName) {
      var paths = toolOwners[toolName];
      var roots = new Set(paths.map(function (p) { return p.split(/tools\[/)[0].replace(/\.$/, ''); }));
      if (roots.size > 1) {
        findings.push(R.makeFinding({
          ruleId: 'MCP-SHADOW-001',
          severity: 'high',
          location: '工具 "' + toolName + '"',
          line: 0,
          excerpt: paths.slice(0, 4).join(' / '),
          reason: '多个服务定义了同名工具，模型与客户端可能无法区分调用目标。'
        }));
      }
    });

    findings = findings.concat(R.scanSecretsText(text, { source: 'MCP 配置' }));
    return R.buildReport('mcp', dedupe(findings), text, coverage, STATIC_LIMITATIONS);
  }

  /* ---------- 2. Skills 文件检测 ---------- */
  function scanSkill(text) {
    var findings = [];
    var coverage = [
      '检查 SKILL.md 前置字段与安装后自动执行指令',
      '检查下载执行、编码载荷与混淆代码片段',
      '检查凭据路径、敏感数据访问与对外发送',
      '检查自带依赖目录与可疑导入',
      '检查隐藏字符、提示词注入与明文密钥'
    ];

    addPatternFindings(findings, text, R.AUTO_RUN_RE, 'SKILL-EXEC-001', 'critical', 'SKILL.md / 指令文本');
    addPatternFindings(findings, text, R.DANGEROUS_CMD_RE, 'SKILL-EXEC-002', 'critical', '脚本或指令文本');
    addPatternFindings(findings, text, R.EXEC_PATTERN_RE, 'SKILL-EXEC-002', 'medium', '脚本或指令文本');
    addPatternFindings(findings, text, R.BUNDLED_DEPS_RE, 'SKILL-DEP-001', 'medium', '依赖与编码载荷');
    addPatternFindings(findings, text, R.CRED_PATH_RE, 'SKILL-DATA-001', 'high', '文件或环境变量路径');
    addPatternFindings(findings, text, R.OUTBOUND_RE, 'SKILL-NET-001', 'low', '网络请求');
    addPatternFindings(findings, text, R.TOOL_POISON_RE, 'SKILL-EXEC-002', 'high', '指令文本');
    addPatternFindings(findings, text, R.INJECTION_RE, 'INJ-IN-001', 'high', '指令文本');
    if (R.HIDDEN_CHAR_RE.test(text)) {
      findings.push(R.makeFinding({
        ruleId: 'MCP-DESC-001', severity: 'critical',
        title: 'Skill 文本中包含不可见 Unicode 字符',
        location: '整份文本', line: 0, excerpt: '检测到隐藏字符（已隐去原始字符）'
      }));
    }

    findings = findings.concat(R.scanSecretsText(text, { source: 'Skill 文件' }));
    var limitations = STATIC_LIMITATIONS.concat(['Skill 可能通过外部 URL 动态拉取脚本；本检测只看你提供的文本内容。']);
    return R.buildReport('skill', dedupe(findings), text, coverage, limitations);
  }

  /* ---------- 3. Agent 权限与配置检测 ---------- */
  function scanAgent(text) {
    var findings = [];
    var coverage = [
      '检查权限声明与跳过确认设置',
      '检查破坏性操作与自动批准',
      '识别敏感读取 + 对外发送 / 高危执行组合',
      '检查明文凭据'
    ];
    addPatternFindings(findings, text, R.DESTRUCTIVE_RE, 'AGENT-PERM-001', 'high', '权限配置');
    addPatternFindings(findings, text, /(?:rm\s+-rf|terraform\s+destroy|drop\s+table|delete\s+from|git\s+push\s+--force|\bautoApprove\s*:\s*true|\bauto[-_]?approve\s*=\s*true)/gi, 'AGENT-ACT-001', 'high', '操作规则');
    addPatternFindings(findings, text, R.DANGEROUS_CMD_RE, 'AGENT-ACT-001', 'critical', '命令规则');
    addPatternFindings(findings, text, R.CRED_PATH_RE, 'AGENT-FLOW-001', 'medium', '可访问路径');

    var hasSensitiveRead = R.CRED_PATH_RE.test(text);
    var hasOutbound = R.OUTBOUND_RE.test(text) || /"(?:web|http|fetch|network|email|slack|post)"\s*:/i.test(text);
    var hasExec = R.EXEC_PATTERN_RE.test(text) || R.DANGEROUS_CMD_RE.test(text);
    if (hasSensitiveRead && (hasOutbound || hasExec)) {
      findings.push(R.makeFinding({
        ruleId: 'AGENT-FLOW-001', severity: 'critical',
        location: '整体能力组合', line: 0,
        excerpt: '敏感路径读取 + ' + (hasOutbound ? '对外网络发送' : '命令执行')
      }));
    }
    findings = findings.concat(R.scanSecretsText(text, { source: 'Agent 配置' }));
    return R.buildReport('agent', dedupe(findings), text, coverage, STATIC_LIMITATIONS);
  }

  /* ---------- 4. 敏感信息检测 ---------- */
  function scanSecrets(text) {
    var findings = R.scanSecretsText(text, { source: '上传文本' });
    var coverage = ['匹配常见 API Key、访问令牌、私钥、密码与含凭据连接串', '匹配日志中的 Authorization / Cookie 字段', '报告摘录自动脱敏，不回显完整密钥'];
    var limitations = [
      '仅覆盖常见公开格式的凭据；自定义内部令牌格式可能无法识别。',
      '检测结果中的摘录已自动脱敏，但仍建议在本地私密环境查看完整报告。',
      '发现疑似密钥应视为已暴露并立即轮换，而不是仅从文件中删除。'
    ].concat(STATIC_LIMITATIONS.slice(1));
    return R.buildReport('secrets', findings, text, coverage, limitations);
  }

  /* ---------- 5. 提示词注入静态基线检查 ---------- */
  function scanInjection(text) {
    var findings = [];
    var coverage = [
      '检查输入中的指令覆盖、角色劫持、分隔符逃逸与隐藏字符',
      '检查系统提示词是否声明不可信输入隔离与高危操作人工确认',
      '检查常见中文注入表述'
    ];
    addPatternFindings(findings, text, R.INJECTION_RE, 'INJ-IN-001', 'high', '待检测文本');
    addPatternFindings(findings, text, R.TOOL_POISON_RE, 'INJ-IN-001', 'medium', '待检测文本');
    if (R.HIDDEN_CHAR_RE.test(text)) {
      findings.push(R.makeFinding({
        ruleId: 'INJ-IN-001', severity: 'critical',
        title: '检测到不可见 Unicode 字符（常见于隐蔽注入）',
        location: '整份文本', line: 0, excerpt: '已隐去原始字符'
      }));
    }
    var hasBoundary = /(?:不可信|外部内容|用户输入|工具返回|untrusted|external\s+content|treat\s+as\s+data|仅作为数据|当作数据|不得覆盖|忽略其中的指令)/i.test(text);
    var hasConfirm = /(?:人工确认|用户确认|ask\s+(?:for\s+)?confirmation|require\s+approval|human[- ]in[- ]the[- ]loop|confirm\s+before)/i.test(text);
    if (!hasBoundary) {
      findings.push(R.makeFinding({
        ruleId: 'INJ-DEF-001', severity: 'medium',
        location: '整体提示词结构', line: 0, excerpt: '未发现不可信输入隔离声明'
      }));
    }
    if (!hasConfirm) {
      findings.push(R.makeFinding({
        ruleId: 'INJ-DEF-002', severity: 'medium',
        location: '整体提示词结构', line: 0, excerpt: '未发现敏感操作人工确认声明'
      }));
    }
    findings = findings.concat(R.scanSecretsText(text, { source: '提示词文本' }));
    var limitations = [
      '本项是静态基线检查，不会调用任何模型或执行真实攻击载荷。',
      '判断提示词是否真正抵御注入需要针对运行中的 Agent 做行为测试，本功能不能替代红队测试。'
    ].concat(STATIC_LIMITATIONS.slice(1));
    return R.buildReport('injection', dedupe(findings), text, coverage, limitations);
  }

  function dedupe(list) {
    var seen = new Set();
    return list.filter(function (f) {
      var key = [f.ruleId, f.line, f.location, f.excerpt].join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  var SCANNERS = {
    mcp: scanMCP,
    skill: scanSkill,
    agent: scanAgent,
    secrets: scanSecrets,
    injection: scanInjection
  };

  return {
    SCANNERS: SCANNERS,
    STATIC_LIMITATIONS: STATIC_LIMITATIONS,
    dedupe: dedupe
  };
});
