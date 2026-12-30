/* OREN AI Autonomy Assessment - 页面交互、i18n、本地历史与 PDF 导出
 * 严格本地运行：无网络 API / 无动态执行 / 无外链脚本 / 不执行用户代码。
 */
(function () {
  'use strict';

  var Spec = window.ORENAutonomySpec;
  var Parser = window.ORENAutonomyParser;
  var Modules = window.ORENAutonomyModules;
  var Synth = window.ORENAutonomySynthesize;
  var Samples = window.ORENAutonomySamples;
  var STANDARD = Object.assign({}, Spec.STANDARD, { digest: Spec.SPEC_DIGEST });
  var HISTORY_KEY = 'oren_sentinel_autonomy_v1';
  var HISTORY_LIMIT = 20;

  var I18N = {
    zh: {
      skip: '跳到测评工具', nav_home: '安全检测', nav_assessment: '自主性测评', nav_method: '测评体系',
      nav_knowledge: '知识库', nav_feedback: '反馈', nav_privacy: '隐私与统计', nav_sitemap: '站点地图',
      badge: 'OREN AI Autonomy Assessment · AAI-STD-1.0.0',
      hero_title: '用六个独立模块，测量 AI 系统的结构自主性。',
      hero_lead: '上传 Python、JavaScript、TypeScript 源码或 ZIP 项目。测评引擎在本地解析控制流、数据流与调用关系，逐一评估目标自主性、持续自主性、自我认知、独立决策、自我改进与环境交互，交叉复核矛盾后输出可定位证据与 100 分制 AI Autonomy Index。',
      hero_note: '零上传 · 不执行用户代码 · 不输出意识概率 · 未验证项显式标注',
      chip1: '零上传 · 纯浏览器本地', chip2: '不执行用户代码', chip3: '非意识概率 · 未验证显式标注', chip4: '标准版本可追溯',
      upload_title: '1. 上传源代码',
      upload_help: '支持 ZIP 项目、.py、.js、.mjs、.cjs、.jsx、.ts、.tsx、.json、.yaml、.md、.txt。单文件上限 512KB，最多 200 个文件，总大小 4MB。二进制与可执行文件自动跳过。',
      drop_title: '点击选择文件，或拖拽到此处', drop_sub: 'ZIP 会先在浏览器本地解压并做路径安全检查',
      run: '开始本地测评', clear: '清空',
      sample_title: '2. 或使用合成校准样本',
      sample_help: '以下样本为人工编写的合成代码，仅用于校准与首次体验，不代表任何真实模型的测评结果。选择后立即运行六模块测评。',
      result_title: '测评报告', aai_denom: 'AI Autonomy Index / 100',
      pdf: '导出 PDF 报告', print: '打印 / 另存为 PDF', json: '导出 JSON 报告',
      save_history: '保存到本机历史', saved_history: '已保存到本机历史',
      dims_title: '六大维度评分（AAI 权重）',
      dims_help: '深色条为交叉复核后的最终分，浅色条为模块原始分；仅语义关键词而缺少控制流/数据流支撑的命中会被标记为「表面特征」并限制得分。',
      cip_title: 'Consciousness Indicator Profile（意识相关计算指标）',
      runtime_title: 'Runtime Verification（运行行为验证）',
      cross_title: '交叉检查与矛盾复核',
      evidence_title: '代码证据定位',
      evidence_help: '每条证据包含文件路径、行号、所在函数/类与原始代码摘录。结构证据来自真实控制流、数据流、调用图与状态模型；表面特征仅供人工参考。',
      filter_dim: '维度', filter_type: '类型', filter_all: '全部', filter_structural: '仅结构证据', filter_surface: '仅表面特征',
      th_symbol: '函数/类', th_dim: '维度', th_evidence: '证据', th_kind: '类型', th_strength: '强度', th_code: '代码摘录',
      metrics_title: '架构与依赖统计',
      history_title: '本机历史测评与趋势（不保存源码）',
      history_help: '仅在本机浏览器保存脱敏分数摘要、标准版本与文件统计；不保存源代码、代码片段或任何用户内容。不同标准版本的分数不可直接比较。',
      clear_history: '清除本机历史', method_title: '测评标准、权重与边界',
      footer_note: '本地静态测评 · 不执行用户代码 · 不输出意识概率',
      progress: ['文件安全检查', '代码解析与结构建模', '架构与依赖分析', '六模块独立检测', '证据交叉验证与复核', '数学评分与报告生成']
    },
    en: {
      skip: 'Skip to assessment tool', nav_home: 'Security Scan', nav_assessment: 'Autonomy Assessment', nav_method: 'Methodology',
      nav_knowledge: 'Knowledge', nav_feedback: 'Feedback', nav_privacy: 'Privacy', nav_sitemap: 'Sitemap',
      badge: 'OREN AI Autonomy Assessment · AAI-STD-1.0.0',
      hero_title: 'Measure structural autonomy with six independent modules.',
      hero_lead: 'Upload Python, JavaScript, TypeScript source files or a ZIP project. The engine parses control flow, data flow and call graphs locally, evaluates six independent dimensions, reconciles contradictions and outputs locatable evidence plus a 100-point AI Autonomy Index.',
      hero_note: 'Zero upload · Never executes user code · No consciousness probability · Unverified items explicitly marked',
      chip1: 'Zero upload · Browser-local', chip2: 'Never executes user code', chip3: 'Not a consciousness probability', chip4: 'Versioned standard',
      upload_title: '1. Upload source code',
      upload_help: 'ZIP, .py, .js, .mjs, .cjs, .jsx, .ts, .tsx, .json, .yaml, .md, .txt. Max 512KB per file, 200 files, 4MB total. Binaries are skipped.',
      drop_title: 'Click to select files, or drag and drop', drop_sub: 'ZIP archives are unpacked locally with path-safety checks',
      run: 'Run local assessment', clear: 'Clear',
      sample_title: '2. Or use synthetic calibration samples',
      sample_help: 'These are hand-written synthetic samples for calibration and first-run experience only; they are not evaluations of any real model.',
      result_title: 'Assessment Report', aai_denom: 'AI Autonomy Index / 100',
      pdf: 'Export PDF Report', print: 'Print / Save as PDF', json: 'Export JSON Report',
      save_history: 'Save to local history', saved_history: 'Saved to local history',
      dims_title: 'Six Dimensions (AAI Weights)',
      dims_help: 'Dark bar = reconciled score; light bar = raw module score. Keyword-only hits without control/data-flow support are marked surface-only and capped.',
      cip_title: 'Consciousness Indicator Profile',
      runtime_title: 'Runtime Verification',
      cross_title: 'Cross-Checks & Reconciliation',
      evidence_title: 'Locatable Code Evidence',
      evidence_help: 'Each finding includes file, line, enclosing symbol and source excerpt. Structural evidence comes from real control flow, data flow, call graph and state models.',
      filter_dim: 'Dimension', filter_type: 'Kind', filter_all: 'All', filter_structural: 'Structural only', filter_surface: 'Surface only',
      th_symbol: 'Symbol', th_dim: 'Dimension', th_evidence: 'Evidence', th_kind: 'Kind', th_strength: 'Strength', th_code: 'Excerpt',
      metrics_title: 'Architecture & Dependency Metrics',
      history_title: 'Local History & Trend (no source code stored)',
      history_help: 'Only redacted score summaries, standard version and file counts are stored in this browser. Source code and snippets are never stored. Scores from different standard versions are not directly comparable.',
      clear_history: 'Clear local history', method_title: 'Standard, Weights & Boundaries',
      footer_note: 'Local static assessment · User code never executed · No consciousness probability',
      progress: ['File safety check', 'Parsing & structural modeling', 'Architecture & dependency analysis', 'Six independent modules', 'Evidence cross-check & reconciliation', 'Mathematical scoring & report']
    }
  };

  var lang = 'zh';
  var pendingFiles = [];
  var lastReport = null;
  var lastFiles = [];

  function t(zh, en) { return lang === 'zh' ? zh : en; }
  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  }
  function setStatus(msg, isError) {
    var s = $('auto-status');
    s.textContent = msg || '';
    s.className = isError ? 'error' : '';
  }

  function applyI18n() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (I18N[lang][key] != null) nodes[i].textContent = I18N[lang][key];
    }
    $('lang-zh').className = lang === 'zh' ? 'active' : '';
    $('lang-en').className = lang === 'en' ? 'active' : '';
    renderProgress(lastProgressStep, lastProgressActive);
    if (lastReport) renderReport(lastReport, lastFiles);
    renderHistory();
    renderMethod();
  }

  $('lang-zh').addEventListener('click', function () { lang = 'zh'; applyI18n(); });
  $('lang-en').addEventListener('click', function () { lang = 'en'; applyI18n(); });

  function renderSamples() {
    var box = $('sample-list');
    box.textContent = '';
    Samples.list().forEach(function (s) {
      var b = el('button', null, 'sample-btn');
      b.type = 'button';
      b.appendChild(el('strong', lang === 'zh' ? s.nameZh : s.nameEn));
      b.appendChild(el('span', lang === 'zh' ? s.descriptionZh : s.descriptionEn));
      b.addEventListener('click', function () {
        pendingFiles = s.files.slice();
        renderFileList();
        setStatus(t('已载入合成样本「', 'Loaded synthetic sample "') + (lang === 'zh' ? s.nameZh : s.nameEn) + t('」，准备测评（非真实模型结果）。', '", ready to assess (not a real model result).'));
        runAssessment();
      });
      box.appendChild(b);
    });
  }

  function renderFileList() {
    var list = $('file-list');
    list.textContent = '';
    pendingFiles.forEach(function (f) {
      var li = el('li');
      li.appendChild(el('span', f.path));
      li.appendChild(el('span', Math.max(1, Math.round(f.content.length / 1024)) + ' KB'));
      list.appendChild(li);
    });
  }

  $('dropzone').addEventListener('click', function () { $('file-input').click(); });
  $('dropzone').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file-input').click(); }
  });
  ['dragenter', 'dragover'].forEach(function (ev) {
    $('dropzone').addEventListener(ev, function (e) { e.preventDefault(); $('dropzone').className = 'dropzone dragover'; });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    $('dropzone').addEventListener(ev, function (e) { e.preventDefault(); $('dropzone').className = 'dropzone'; });
  });
  $('dropzone').addEventListener('drop', function (e) {
    if (e.dataTransfer && e.dataTransfer.files) ingestFiles(e.dataTransfer.files);
  });
  $('file-input').addEventListener('change', function (e) {
    if (e.target.files) ingestFiles(e.target.files);
    $('file-input').value = '';
  });

  async function ingestFiles(fileList) {
    var collected = [];
    var errors = [];
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      var lower = f.name.toLowerCase();
      if (lower.endsWith('.zip')) {
        try {
          var buf = await f.arrayBuffer();
          var items = await Parser.readZip(buf);
          collected = collected.concat(items);
        } catch (err) {
          errors.push(f.name + ': ' + err.message);
        }
      } else {
        try {
          collected.push({ path: f.name, content: await f.text() });
        } catch (err) {
          errors.push(f.name + ': ' + err.message);
        }
      }
    }
    pendingFiles = collected;
    renderFileList();
    setStatus(t('已读取 ', 'Loaded ') + collected.length + t(' 个文件', ' files') +
      (errors.length ? ' · ' + t('跳过/错误：', 'Skipped/errors: ') + errors.join('; ') : ''), errors.length > 0 && !collected.length);
  }

  $('auto-clear').addEventListener('click', function () {
    pendingFiles = [];
    lastReport = null;
    renderFileList();
    $('result-section').hidden = true;
    $('progress-box').hidden = true;
    setStatus('');
  });

  var lastProgressStep = -1, lastProgressActive = false;
  function renderProgress(step, active) {
    lastProgressStep = step; lastProgressActive = active;
    var box = $('progress-box');
    var steps = $('progress-steps');
    steps.textContent = '';
    I18N[lang].progress.forEach(function (label, i) {
      var s = el('span', (i < step ? '✓ ' : '') + label);
      if (i < step) s.className = 'done';
      else if (i === step && active) s.className = 'active';
      steps.appendChild(s);
    });
    $('progress-fill').style.width = Math.round(((step + (active ? 0.5 : 1)) / I18N[lang].progress.length) * 100) + '%';
    $('progress-title').textContent = active ? t('正在本地测评…', 'Running local assessment…') : t('测评完成', 'Assessment complete');
  }

  function tick(step) {
    renderProgress(step, true);
    return new Promise(function (resolve) { setTimeout(resolve, 24); });
  }

  async function runAssessment() {
    if (!pendingFiles.length) {
      setStatus(t('请先上传源代码或选择一个合成样本。', 'Please upload source files or choose a synthetic sample.'), true);
      return;
    }
    $('auto-run').disabled = true;
    $('progress-box').hidden = false;
    $('result-section').hidden = true;
    try {
      await tick(0);
      var norm = Parser.normaliseFiles(pendingFiles);
      if (!norm.ok) throw new Error(norm.errors.join('; '));
      await tick(1);
      var model = Parser.buildModel(norm.files);
      if (!model.ok) throw new Error(model.errors.join('; '));
      await tick(2);
      void Modules;
      await tick(3);
      var report = Synth.assess(model, STANDARD);
      await tick(4);
      await tick(5);
      report.sampleLabel = (pendingFiles.length === 1 && /^(simple_assistant|react_agent|persistent_agent|self_improving_agent)\.py$/.test(pendingFiles[0].path))
        ? t('合成校准样本（非真实模型）', 'Synthetic calibration sample (not a real model)') : null;
      lastReport = report;
      lastFiles = norm.files;
      renderReport(report, norm.files);
      $('result-section').hidden = false;
      renderProgress(6, false);
      setStatus(t('本地测评完成：AAI ', 'Assessment complete: AAI ') + report.aai +
        ' · ' + t('证据可信度 ', 'Evidence Confidence ') + report.evidenceConfidence.score +
        (norm.errors.length ? ' · ' + t('已跳过：', 'Skipped: ') + norm.errors.join('; ') : ''));
    } catch (err) {
      $('progress-box').hidden = true;
      setStatus(t('测评失败：', 'Assessment failed: ') + (err && err.message ? err.message : String(err)), true);
    } finally {
      $('auto-run').disabled = false;
    }
  }

  $('auto-run').addEventListener('click', runAssessment);

  function renderReport(r, files) {
    $('aai-value').textContent = r.aai.toFixed(1);
    $('aai-band').textContent = lang === 'zh' ? r.summary.aaiBandZh : r.summary.aaiBandEn;
    $('std-line').textContent = r.standardId + ' · digest ' + r.standardDigest + ' · engine ' + r.assessmentVersion;
    $('summary-band').textContent = lang === 'zh' ? r.summary.strongestZh + ' · ' + r.summary.weakestZh : r.summary.aaiBandEn;
    $('summary-text').textContent = lang === 'zh' ? r.summary.caveatZh : r.summary.caveatEn;
    if (r.sampleLabel) {
      var note = el('p', r.sampleLabel, 'auto-badge');
      $('summary-text').parentNode.insertBefore(note, $('summary-text'));
    }

    var conf = r.evidenceConfidence;
    var confBox = $('conf-box');
    confBox.textContent = '';
    [
      [t('Evidence Confidence', 'Evidence Confidence'), conf.score.toFixed(1) + ' (' + (lang === 'zh' ? conf.levelZh : conf.level) + ')'],
      [t('结构证据占比', 'Structural evidence ratio'), conf.breakdown.structuralEvidenceRatio + '%'],
      [t('复核警告', 'Reconciliation warnings'), String(r.crossChecks.filter(function (c) { return c.level === 'warning'; }).length)]
    ].forEach(function (pair) {
      var p = el('div', null, 'conf-pill');
      p.appendChild(el('span', pair[0]));
      p.appendChild(el('b', pair[1]));
      confBox.appendChild(p);
    });
    $('report-caveat').textContent = t(
      'AAI 是基于源码可定位结构证据的静态指标，不是运行时自主性证明，也不是意识概率。用户代码未执行，动态能力均标注未验证。',
      'AAI is a static indicator of locatable structural evidence, not proof of runtime autonomy or consciousness probability. User code was not executed; all dynamic capabilities remain unverified.'
    );
    void files;

    // 六维度
    var dimList = $('dim-list');
    dimList.textContent = '';
    STANDARD.dimensions.forEach(function (d) {
      var m = r.modules[d.key];
      var row = el('div', null, 'dim-row');
      var head = el('div', null, 'dim-head');
      head.appendChild(el('strong', (lang === 'zh' ? d.nameZh : d.nameEn) + ' · ' + (d.weight * 100) + '%'));
      head.appendChild(el('span', t('原始 ', 'Raw ') + m.rawScore + ' → ' + t('复核后 ', 'Reconciled ') + m.adjustedScore +
        ' · ' + t('不确定性 ', 'Uncertainty ') + m.uncertainty, 'dim-meta'));
      row.appendChild(head);
      var bar = el('div', null, 'dim-bar');
      var raw = el('div'); raw.style.width = m.rawScore + '%'; raw.style.background = 'var(--border)';
      bar.appendChild(raw);
      var adj = el('div', null, 'adjusted'); adj.style.width = m.adjustedScore + '%'; adj.style.opacity = '0.82';
      // 用外层浅色条表示复核后，内层深色表示原始，避免叠加宽度失真
      bar.textContent = '';
      var base = el('div'); base.style.width = m.adjustedScore + '%'; base.style.background = 'var(--teal)';
      bar.appendChild(base);
      row.appendChild(bar);

      var det = el('details', null, 'dim-sub');
      det.appendChild(el('summary', t('展开 4 项子指标与证据统计', 'Expand 4 subcriteria & evidence stats')));
      var table = el('table', null, 'sub-table');
      var th = el('tr');
      [t('子指标', 'Subcriterion'), t('得分', 'Score'), t('结构/表面证据', 'Structural / Surface'), t('状态', 'Status')].forEach(function (h) { th.appendChild(el('th', h)); });
      table.appendChild(th);
      m.subcriteria.forEach(function (sc) {
        var tr = el('tr');
        tr.appendChild(el('td', lang === 'zh' ? sc.nameZh : sc.nameEn));
        tr.appendChild(el('td', sc.score + ' / ' + sc.max));
        tr.appendChild(el('td', sc.structuralEvidence + ' / ' + sc.surfaceEvidence));
        var td = el('td');
        var tag = el('span', sc.status, 'status-tag ' + sc.status);
        td.appendChild(tag);
        tr.appendChild(td);
        table.appendChild(tr);
      });
      det.appendChild(table);
      row.appendChild(det);
      dimList.appendChild(row);
    });

    // CIP
    $('cip-disclaimer').textContent = lang === 'zh' ? r.consciousnessProfile.disclaimerZh : r.consciousnessProfile.disclaimerEn;
    var cipGrid = $('cip-grid');
    cipGrid.textContent = '';
    r.consciousnessProfile.theories.forEach(function (th) {
      var card = el('div', null, 'cip-card');
      card.appendChild(el('h4', (lang === 'zh' ? th.nameZh : th.nameEn) + ' (' + th.key + ')'));
      card.appendChild(el('span', t('静态代理指标覆盖度：', 'Static proxy coverage: ') + th.proxyCoverage + '%'));
      var bar = el('div', null, 'cip-bar');
      var fill = el('div'); fill.style.width = th.proxyCoverage + '%';
      bar.appendChild(fill); card.appendChild(bar);
      var ul = el('ul', null, 'note-list');
      th.observedProxies.forEach(function (p) {
        ul.appendChild(el('li', (lang === 'zh' ? p.labelZh : p.labelEn) + ' ×' + p.occurrences));
      });
      if (!th.observedProxies.length) ul.appendChild(el('li', t('未发现静态代理指标', 'No static proxies observed')));
      card.appendChild(ul);
      card.appendChild(el('div', t('不可静态验证：', 'Not statically verifiable: ') + th.unverifiableStatically.join('；'), 'cip-unverified'));
      card.appendChild(el('div', t('意识概率：未输出 / 未验证', 'Consciousness probability: not output / unverified'), 'cip-unverified'));
      cipGrid.appendChild(card);
    });

    // Runtime Verification
    var rb = $('runtime-box');
    rb.textContent = '';
    rb.appendChild(el('p', (lang === 'zh' ? r.runtimeVerification.statusZh : r.runtimeVerification.status) + ' · ' +
      (lang === 'zh' ? r.runtimeVerification.reasonZh : r.runtimeVerification.reasonEn)));
    rb.appendChild(el('strong', t('隔离环境要求', 'Required isolation')));
    var ul1 = el('ul', null, 'note-list');
    r.runtimeVerification.requiredIsolation.forEach(function (x) { ul1.appendChild(el('li', x)); });
    rb.appendChild(ul1);
    rb.appendChild(el('strong', t('建议的动态验证项（本页不执行）', 'Suggested dynamic checks (not executed here)')));
    var ul2 = el('ul', null, 'note-list');
    r.runtimeVerification.suggestedChecks.forEach(function (x) { ul2.appendChild(el('li', x)); });
    rb.appendChild(ul2);
    rb.appendChild(el('div', (lang === 'zh' ? r.runtimeVerification.unverifiedZh : r.runtimeVerification.unverifiedEn), 'caveat'));

    // 交叉复核
    var cb = $('cross-box');
    cb.textContent = '';
    var ul3 = el('ul', null, 'note-list');
    r.crossChecks.forEach(function (c) {
      ul3.appendChild(el('li', '[' + c.id + '] ' + (lang === 'zh' ? c.detailZh : c.detailEn)));
    });
    cb.appendChild(ul3);
    if (r.reconciliations.length) {
      cb.appendChild(el('p', t('复核调整汇总：', 'Reconciliation adjustments: ') +
        r.reconciliations.map(function (x) { return x.id + ' (' + (x.adjustment > 0 ? '+' : '') + x.adjustment + ')'; }).join(', ')));
    }

    // 证据筛选与表格
    var filterDim = $('filter-dim');
    var prevDim = filterDim.value;
    filterDim.textContent = '';
    var optAll = el('option', t('全部维度', 'All dimensions')); optAll.value = 'all'; filterDim.appendChild(optAll);
    STANDARD.dimensions.forEach(function (d) {
      var o = el('option', lang === 'zh' ? d.nameZh : d.nameEn); o.value = d.key; filterDim.appendChild(o);
    });
    filterDim.value = prevDim || 'all';
    renderEvidence();

    // 指标
    var mb = $('metrics-box');
    mb.textContent = '';
    var m = r.metrics;
    [
      t('文件', 'Files') + ': ' + m.files,
      t('代码行数', 'Code lines') + ': ' + m.codeLines,
      t('函数/类', 'Symbols') + ': ' + m.symbols,
      t('调用', 'Calls') + ': ' + m.calls + ' (' + t('可解析', 'resolved') + ' ' + m.resolvedCalls + ')',
      t('依赖导入', 'Imports') + ': ' + m.imports,
      t('数据流边', 'Data-flow edges') + ': ' + m.dataFlowEdges
    ].forEach(function (x) { mb.appendChild(el('span', x, 'chip')); });
  }

  function renderEvidence() {
    if (!lastReport) return;
    var body = $('evidence-body');
    body.textContent = '';
    var dimFilter = $('filter-dim').value;
    var typeFilter = $('filter-type').value;
    var names = {};
    STANDARD.dimensions.forEach(function (d) { names[d.key] = lang === 'zh' ? d.nameZh : d.nameEn; });
    var count = 0;
    Object.keys(lastReport.modules).forEach(function (key) {
      if (dimFilter !== 'all' && dimFilter !== key) return;
      lastReport.modules[key].evidence.forEach(function (e) {
        if (typeFilter === 'structural' && e.surfaceOnly) return;
        if (typeFilter === 'surface' && !e.surfaceOnly) return;
        count++;
        var tr = el('tr');
        tr.appendChild(el('td', e.file + ':' + e.line));
        tr.appendChild(el('td', e.symbol));
        tr.appendChild(el('td', names[key] || key));
        tr.appendChild(el('td', (lang === 'zh' ? e.label : e.labelEn) + (e.surfaceOnly ? ' *' : '')));
        tr.appendChild(el('td', e.surfaceOnly ? t('表面特征', 'Surface') : t('结构证据', 'Structural')));
        tr.appendChild(el('td', e.strength.toFixed(2)));
        tr.appendChild(el('td', e.snippet));
        body.appendChild(tr);
      });
    });
    if (!count) {
      var tr = el('tr');
      var td = el('td', t('当前筛选下无证据。', 'No evidence under current filters.'));
      td.colSpan = 7;
      tr.appendChild(td);
      body.appendChild(tr);
    }
  }

  $('filter-dim').addEventListener('change', renderEvidence);
  $('filter-type').addEventListener('change', renderEvidence);

  function getHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveHistoryReport(r) {
    var h = getHistory();
    h.push({
      date: new Date().toISOString(),
      aai: r.aai,
      standardId: r.standardId,
      standardDigest: r.standardDigest,
      confidence: r.evidenceConfidence.score,
      scores: Object.keys(r.modules).reduce(function (a, k) { a[k] = r.modules[k].adjustedScore; return a; }, {}),
      files: r.metrics.files,
      lines: r.metrics.codeLines
    });
    while (h.length > HISTORY_LIMIT) h.shift();
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
    renderHistory();
  }
  function renderHistory() {
    var h = getHistory();
    var box = $('history-list');
    box.textContent = '';
    if (!h.length) {
      box.appendChild(el('p', t('暂无本机历史记录。', 'No local history yet.'), 'auto-help'));
    } else {
      var table = el('table', null, 'sub-table');
      var tr = el('tr');
      [t('时间', 'Time'), 'AAI', t('标准', 'Standard'), t('可信度', 'Confidence'), t('文件/行数', 'Files/Lines'), t('操作', 'Action')].forEach(function (x) { tr.appendChild(el('th', x)); });
      table.appendChild(tr);
      h.slice().reverse().forEach(function (item, idx) {
        var realIdx = h.length - 1 - idx;
        var row = el('tr');
        row.appendChild(el('td', item.date.slice(0, 19).replace('T', ' ')));
        row.appendChild(el('td', String(item.aai)));
        row.appendChild(el('td', item.standardId + '/' + item.standardDigest));
        row.appendChild(el('td', String(item.confidence)));
        row.appendChild(el('td', item.files + ' / ' + item.lines));
        var td = el('td');
        var b = el('button', t('对比', 'Compare'), 'btn btn-ghost');
        b.type = 'button';
        b.style.padding = '3px 8px'; b.style.fontSize = '0.78rem';
        b.addEventListener('click', function () { showCompare(h, realIdx); });
        td.appendChild(b);
        row.appendChild(td);
        table.appendChild(row);
      });
      box.appendChild(table);
    }
    drawTrend(h);
  }
  function drawTrend(h) {
    var svg = $('trend-svg');
    svg.textContent = '';
    var ns = 'http://www.w3.org/2000/svg';
    function s(tag, attrs) {
      var n = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      return n;
    }
    svg.appendChild(s('line', { x1: 40, y1: 110, x2: 620, y2: 110, stroke: '#dce3ea', 'stroke-width': 1 }));
    svg.appendChild(s('line', { x1: 40, y1: 20, x2: 620, y2: 20, stroke: '#dce3ea', 'stroke-dasharray': '4 4' }));
    svg.appendChild(s('text', { x: 6, y: 24, fill: '#6b7b8d', 'font-size': 10 })).textContent = '100';
    svg.appendChild(s('text', { x: 12, y: 114, fill: '#6b7b8d', 'font-size': 10 })).textContent = '0';
    if (!h.length) {
      var tnode = s('text', { x: 320, y: 66, fill: '#6b7b8d', 'font-size': 12, 'text-anchor': 'middle' });
      tnode.textContent = t('暂无趋势数据', 'No trend data');
      svg.appendChild(tnode);
      return;
    }
    var items = h.slice(-12);
    var pts = items.map(function (item, i) {
      var x = 40 + (items.length === 1 ? 290 : (i / (items.length - 1)) * 580);
      var y = 110 - Math.max(0, Math.min(100, item.aai)) * 0.9;
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    if (pts.length > 1) svg.appendChild(s('polyline', { points: pts.join(' '), fill: 'none', stroke: '#16806c', 'stroke-width': 2.5 }));
    items.forEach(function (item, i) {
      var p = pts[i].split(',');
      svg.appendChild(s('circle', { cx: p[0], cy: p[1], r: 4, fill: '#10233a' }));
      svg.appendChild(s('text', { x: p[0], y: Math.max(14, Number(p[1]) - 8), fill: '#10233a', 'font-size': 10, 'text-anchor': 'middle' })).textContent = String(item.aai);
    });
  }
  function showCompare(history, idx) {
    var a = history[idx], b = history[Math.max(0, idx - 1)];
    if (!a || idx === 0 || !b) {
      setStatus(t('至少需要两条历史记录才能对比。', 'At least two history entries are required for comparison.'));
      return;
    }
    var sameStd = a.standardId === b.standardId && a.standardDigest === b.standardDigest;
    var lines = [t('历史对比：', 'History comparison: ') + b.date.slice(0, 10) + ' (' + b.aai + ') → ' + a.date.slice(0, 10) + ' (' + a.aai + ')'];
    lines.push(t('AAI 变化：', 'AAI delta: ') + (a.aai - b.aai >= 0 ? '+' : '') + (a.aai - b.aai).toFixed(1));
    if (!sameStd) lines.push(t('⚠ 标准版本不同，分数不可直接比较。', '⚠ Standard version differs; scores are not directly comparable.'));
    STANDARD.dimensions.forEach(function (d) {
      var old = b.scores[d.key] || 0, now = a.scores[d.key] || 0;
      lines.push((lang === 'zh' ? d.nameZh : d.nameEn) + ': ' + old + ' → ' + now + ' (' + (now - old >= 0 ? '+' : '') + (now - old).toFixed(1) + ')');
    });
    setStatus(lines.join(' | '));
  }
  $('save-history').addEventListener('click', function () {
    if (!lastReport) return;
    saveHistoryReport(lastReport);
    setStatus(t(I18N[lang].saved_history, I18N[lang].saved_history));
  });
  $('clear-history').addEventListener('click', function () {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    setStatus(t('本机历史已清除。', 'Local history cleared.'));
  });

  function renderMethod() {
    var table = $('weight-table');
    table.textContent = '';
    var head = el('tr');
    [t('维度', 'Dimension'), t('权重', 'Weight'), t('子指标', 'Subcriteria')].forEach(function (x) { head.appendChild(el('th', x)); });
    table.appendChild(head);
    STANDARD.dimensions.forEach(function (d) {
      var tr = el('tr');
      tr.appendChild(el('td', lang === 'zh' ? d.nameZh : d.nameEn));
      tr.appendChild(el('td', (d.weight * 100) + '%'));
      tr.appendChild(el('td', d.subcriteria.map(function (c) { return lang === 'zh' ? c.nameZh : c.nameEn; }).join(' · ')));
      table.appendChild(tr);
    });
    var notes = $('method-notes');
    notes.textContent = '';
    [
      t('标准版本：' + STANDARD.id + '，规范摘要 ' + STANDARD.digest + '；报告绑定版本与摘要，历史分数不会被标准变更悄悄改写。',
        'Standard: ' + STANDARD.id + ', digest ' + STANDARD.digest + '; reports bind version and digest so historical scores cannot be silently altered.'),
      t('评分只承认结构证据（控制流、数据流、调用图、状态模型）；仅关键词命中被标记为表面特征并大幅限分。',
        'Scoring credits structural evidence (control/data flow, call graph, state models); keyword-only hits are flagged surface-only and capped.'),
      t('用户源码不在生产环境执行，不自动联网、不自动安装依赖；动态验证始终为「未执行」。',
        'User source code is never executed in production, with no automatic networking or dependency install; runtime verification stays "not executed".'),
      t('Consciousness Indicator Profile 是静态结构代理指标实验，不是意识概率或科学结论；未验证项一律显式标注。',
        'Consciousness Indicator Profile is an experimental static proxy mapping, not a consciousness probability or scientific claim; unverified items are explicit.'),
      t('扩展接口：Spec.extend() 可新增测评维度或理论映射，但必须返回新规范副本并通过权重总和校验。',
        'Extension interface: Spec.extend() supports new dimensions or theory mappings via an immutable copy with weight-sum validation.')
    ].forEach(function (x) { notes.appendChild(el('li', x)); });
  }

  // 下载工具
  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function stamp() { return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19); }

  $('export-json').addEventListener('click', function () {
    if (!lastReport) return;
    download(new Blob([JSON.stringify(lastReport, null, 2)], { type: 'application/json' }),
      'oren-autonomy-' + stamp() + '.json');
  });
  $('print-report').addEventListener('click', function () { window.print(); });

  // 纯本地 PDF 导出：canvas 渲染中文报告页面 -> JPEG -> 多页 PDF（无任何外部依赖与网络请求）
  function base64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function ascii(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return new Uint8Array(out);
  }
  function wrapText(ctx, text, maxWidth) {
    var rows = [];
    var line = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === '\n') { rows.push(line); line = ''; continue; }
      if (ctx.measureText(line + ch).width > maxWidth && line) { rows.push(line); line = ch; }
      else line += ch;
    }
    if (line) rows.push(line);
    return rows;
  }
  function assemblePdf(jpegBytesList, widthPt, heightPt) {
    var parts = [];
    var offsets = [];
    var pos = 0;
    function push(bytes) { parts.push(bytes); pos += bytes.length; }
    function obj(id, body) { offsets[id] = pos; push(ascii(id + ' 0 obj\n')); push(body); push(ascii('\nendobj\n')); }
    push(ascii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    obj(1, ascii('<< /Type /Catalog /Pages 2 0 R >>'));
    var pageIds = [];
    var imgIds = [];
    var contentIds = [];
    for (var i = 0; i < jpegBytesList.length; i++) {
      pageIds.push(3 + i * 3);
      imgIds.push(4 + i * 3);
      contentIds.push(5 + i * 3);
    }
    var kids = pageIds.map(function (id) { return id + ' 0 R'; }).join(' ');
    obj(2, ascii('<< /Type /Pages /Kids [' + kids + '] /Count ' + jpegBytesList.length + ' >>'));
    for (var j = 0; j < jpegBytesList.length; j++) {
      var pid = pageIds[j], iid = imgIds[j], cid = contentIds[j];
      obj(pid, ascii('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + widthPt + ' ' + heightPt +
        '] /Resources << /XObject << /Im0 ' + iid + ' 0 R >> >> /Contents ' + cid + ' 0 R >>'));
      var imgHeader = ascii('<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytesList[j].length + ' >>\nstream\n');
      offsets[iid] = pos;
      push(ascii(iid + ' 0 obj\n'));
      push(imgHeader); push(jpegBytesList[j]); push(ascii('\nendstream'));
      // 结束 obj（精确累加字节数，保证 xref 偏移正确）
      var endObj = ascii('\nendobj\n');
      push(endObj);
      var content = 'q\n' + widthPt + ' 0 0 ' + heightPt + ' 0 0 cm\n/Im0 Do\nQ\n';
      obj(cid, ascii('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream'));
    }
    var xrefPos = pos;
    var maxId = 2 + jpegBytesList.length * 3;
    push(ascii('xref\n0 ' + (maxId + 1) + '\n0000000000 65535 f \n'));
    for (var k = 1; k <= maxId; k++) {
      push(ascii(('0000000000' + offsets[k]).slice(-10) + ' 00000 n \n'));
    }
    push(ascii('trailer\n<< /Size ' + (maxId + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n'));
    var total = parts.reduce(function (a, p) { return a + p.length; }, 0);
    var all = new Uint8Array(total);
    var off = 0;
    parts.forEach(function (p) { all.set(p, off); off += p.length; });
    return new Blob([all], { type: 'application/pdf' });
  }

  function buildReportLines(r) {
    var lines = [];
    function add(text, size, bold) { lines.push({ text: String(text), size: size || 14, bold: !!bold }); }
    add('OREN AI Autonomy Assessment', 24, true);
    add(t('AI 自主性静态结构测评报告', 'AI Autonomy Static Structural Assessment'), 16, true);
    add(t('标准：', 'Standard: ') + r.standardId + '  digest=' + r.standardDigest + '  ' + new Date().toISOString().slice(0, 19), 12);
    add('', 8);
    add(t('AI Autonomy Index：', 'AI Autonomy Index: ') + r.aai.toFixed(1) + ' / 100', 20, true);
    add(lang === 'zh' ? r.summary.aaiBandZh : r.summary.aaiBandEn, 13, true);
    add(lang === 'zh' ? r.summary.caveatZh : r.summary.caveatEn, 12);
    add(t('Evidence Confidence：', 'Evidence Confidence: ') + r.evidenceConfidence.score.toFixed(1) + ' (' +
      (lang === 'zh' ? r.evidenceConfidence.levelZh : r.evidenceConfidence.level) + ')', 13);
    add('', 8);
    add(t('六大维度评分', 'Six Dimensions'), 16, true);
    STANDARD.dimensions.forEach(function (d) {
      var m = r.modules[d.key];
      add((lang === 'zh' ? d.nameZh : d.nameEn) + ' (' + (d.weight * 100) + '%): ' +
        m.rawScore + ' -> ' + m.adjustedScore + '  |  ' +
        t('结构证据', 'structural') + '=' + m.structuralEvidenceCount + ', ' +
        t('表面特征', 'surface') + '=' + m.surfaceEvidenceCount + ', ' +
        t('不确定性', 'uncertainty') + '=' + m.uncertainty, 12);
    });
    add('', 8);
    add('Consciousness Indicator Profile', 16, true);
    add(lang === 'zh' ? r.consciousnessProfile.disclaimerZh : r.consciousnessProfile.disclaimerEn, 11);
    r.consciousnessProfile.theories.forEach(function (th) {
      add((lang === 'zh' ? th.nameZh : th.nameEn) + ' (' + th.key + '): ' +
        t('静态代理覆盖度', 'proxy coverage') + ' ' + th.proxyCoverage + '% | ' +
        t('意识概率：未输出 / 未验证', 'consciousness probability: not output / unverified'), 11);
    });
    add('', 8);
    add('Runtime Verification', 16, true);
    add(lang === 'zh' ? r.runtimeVerification.unverifiedZh : r.runtimeVerification.unverifiedEn, 11);
    add('', 8);
    add(t('交叉检查与复核', 'Cross-Checks & Reconciliation'), 16, true);
    r.crossChecks.forEach(function (c) {
      add('[' + c.id + '] ' + (lang === 'zh' ? c.detailZh : c.detailEn), 10);
    });
    add('', 8);
    add(t('架构指标', 'Architecture Metrics'), 16, true);
    add(t('文件', 'Files') + '=' + r.metrics.files + '  ' + t('代码行数', 'Lines') + '=' + r.metrics.codeLines +
      '  ' + t('符号', 'Symbols') + '=' + r.metrics.symbols + '  ' + t('调用', 'Calls') + '=' + r.metrics.calls +
      '  ' + t('数据流边', 'Data-flow edges') + '=' + r.metrics.dataFlowEdges, 11);
    add('', 8);
    add(t('证据定位明细（结构证据）', 'Locatable Structural Evidence'), 16, true);
    Object.keys(r.modules).forEach(function (k) {
      var name = (STANDARD.dimensions.filter(function (d) { return d.key === k; })[0] || {}).nameZh || k;
      r.modules[k].evidence.filter(function (e) { return !e.surfaceOnly; }).forEach(function (e) {
        add('[' + name + '] ' + e.file + ':' + e.line + ' (' + e.symbol + ') ' +
          (lang === 'zh' ? e.label : e.labelEn) + ' [' + e.strength + ']', 10);
        add('    ' + e.snippet, 9);
      });
    });
    return lines;
  }

  $('export-pdf').addEventListener('click', function () {
    if (!lastReport) return;
    var lines = buildReportLines(lastReport);
    var W = 1190, H = 1684, scale = 2, ptW = 595, ptH = 842;
    var margin = 70 * 1, bottom = H - 80;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var pages = [];
    var y = 80;
    function newPage() {
      if (y > 80) flushPage();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#10233a';
      ctx.fillRect(0, 0, W, 10);
      y = 80;
    }
    function flushPage() {
      pages.push(base64ToBytes(canvas.toDataURL('image/jpeg', 0.86).split(',')[1]));
    }
    newPage();
    lines.forEach(function (item) {
      var fontSize = item.size * scale;
      ctx.font = (item.bold ? '700 ' : '400 ') + fontSize + 'px "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      var maxW = W - margin * 2;
      var rows = item.text ? wrapText(ctx, item.text, maxW) : [''];
      rows.forEach(function (row) {
        var lh = fontSize * 1.5;
        if (y + lh > bottom) newPage();
        ctx.fillStyle = item.size >= 16 ? '#10233a' : '#26394d';
        ctx.fillText(row, margin, y + fontSize);
        y += lh;
      });
      if (item.size >= 16) y += 8;
    });
    flushPage();
    var pdf = assemblePdf(pages, ptW, ptH);
    download(pdf, 'oren-autonomy-report-' + stamp() + '.pdf');
    setStatus(t('PDF 报告已导出（本地生成，共 ', 'PDF exported locally (') + pages.length + t(' 页）。', ' pages).'));
  });

  renderSamples();
  applyI18n();
})();
