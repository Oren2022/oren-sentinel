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
})();
