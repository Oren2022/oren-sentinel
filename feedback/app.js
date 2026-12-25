/* OREN Sentinel 反馈模板生成：严格本地运行，无网络请求、无动态执行。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $('fb-status');
  var outputEl = $('fb-output');

  function setStatus(msg, isError) {
    statusEl.textContent = msg || '';
    statusEl.className = 'status-text' + (isError ? ' is-error' : '');
  }

  function buildTemplate() {
    var type = $('fb-type').value;
    var detail = $('fb-detail').value.trim();
    var version = window.ORENRules ? window.ORENRules.ENGINE_VERSION : '未知';
    return [
      '## OREN Sentinel 反馈',
      '- 类型：' + type,
      '- 引擎版本：' + version,
      '- 日期：' + new Date().toISOString().slice(0, 10),
      '',
      '### 描述',
      detail || '（请在此补充具体情况）',
      '',
      '### 若为误报 / 漏报',
      '- 检测类型：',
      '- 规则编号：',
      '- 已脱敏的最小复现片段（请勿包含真实密钥或私有配置）：',
      '',
      '### 隐私确认',
      '已确认不包含真实 API Key、Token、密码或私有配置原文。'
    ].join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('copy unavailable'));
    });
  }

  $('fb-generate').addEventListener('click', function () {
    outputEl.value = buildTemplate();
    $('fb-output-block').hidden = false;
    setStatus('已在本地生成模板，请检查并复制后手动提交。');
  });

  $('fb-copy').addEventListener('click', function () {
    if (!outputEl.value) outputEl.value = buildTemplate();
    $('fb-output-block').hidden = false;
    copyText(outputEl.value).then(function () {
      setStatus('已复制反馈模板（本页未上传任何内容）。');
    }).catch(function () {
      setStatus('当前浏览器不支持自动复制，请手动选中下方模板复制。', true);
    });
    setTimeout(function () { setStatus(''); }, 5000);
  });

  var USAGE_KEY = 'oren_sentinel_usage_v1';
  var MODE_LABELS = { mcp: 'MCP 配置', skill: 'Skills 文件', agent: 'Agent 权限', secrets: '敏感信息', injection: '提示词注入' };

  $('fb-metrics').addEventListener('click', function () {
    var st = $('fb-metrics-status');
    var raw;
    try { raw = localStorage.getItem(USAGE_KEY); } catch (e) { raw = null; }
    var obj = null;
    if (raw) {
      try {
        var p = JSON.parse(raw);
        if (p && p.schema === 'oren_sentinel_usage_v1' && p.date && p.counts && typeof p.starts === 'number') obj = p;
      } catch (e) { obj = null; }
    }
    if (!obj) {
      st.textContent = '本机暂无匿名计数记录（一键演示不计入）。';
      $('fb-metrics-block').hidden = true;
      return;
    }
    var lines = [
      '[OREN-METRICS] 匿名聚合计数（自愿提交）',
      '- 日期：' + obj.date,
      '- 检测发起总数：' + obj.starts
    ];
    Object.keys(MODE_LABELS).forEach(function (k) {
      lines.push('- ' + MODE_LABELS[k] + '：' + Number(obj.counts[k] || 0));
    });
    lines.push('', '仅包含日期、检测类型与发起次数；不含输入内容、检测结果、密钥、IP、Cookie 或指纹。');
    $('fb-metrics-output').value = lines.join('\n');
    $('fb-metrics-block').hidden = false;
    st.textContent = '已在本地生成匿名计数，请检查后自行决定是否手动提交。';
  });
})();
