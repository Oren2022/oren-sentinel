/* OREN Sentinel 隐私页：仅本机读取与清除，无网络请求、无动态执行。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var USAGE_KEY = 'oren_sentinel_usage_v1';
  var HISTORY_KEY = 'oren_sentinel_history_v1';
  var AUTONOMY_KEY = 'oren_sentinel_autonomy_v1';
  var MODES = [
    ['mcp', 'MCP 配置'],
    ['skill', 'Skills 文件'],
    ['agent', 'Agent 权限'],
    ['secrets', '敏感信息'],
    ['injection', '提示词注入']
  ];

  function readUsage() {
    try {
      var raw = localStorage.getItem(USAGE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || obj.schema !== 'oren_sentinel_usage_v1') return null;
      return obj;
    } catch (e) { return null; }
  }

  function renderUsage() {
    var obj = readUsage();
    var el = $('local-usage');
    if (!obj || !obj.counts || !obj.starts) {
      el.textContent = '暂无本机检测记录';
      return;
    }
    var parts = [];
    for (var i = 0; i < MODES.length; i++) {
      var n = Number(obj.counts[MODES[i][0]] || 0);
      if (n > 0) parts.push(MODES[i][1] + ' ' + n + ' 次');
    }
    el.textContent = (obj.date || '未知日期') + '：共 ' + obj.starts + ' 次（' + (parts.join('、') || '无类型明细') + '）';
  }

  $('clear-local').addEventListener('click', function () {
    try {
      localStorage.removeItem(USAGE_KEY);
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(AUTONOMY_KEY);
      renderUsage();
      $('clear-status').textContent = '已清除本机匿名计数、历史摘要与自主性测评历史。';
    } catch (e) {
      $('clear-status').textContent = '清除失败：当前浏览器禁用了本地存储。';
    }
  });

  renderUsage();
})();
