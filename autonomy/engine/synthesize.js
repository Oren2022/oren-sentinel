/* OREN AI Autonomy Assessment - 综合评估与交叉复核模块
 * 汇总六个独立模块，执行交叉一致性检查与矛盾复核，计算 AAI、Evidence Confidence、
 * Consciousness Indicator Profile 与 Runtime Verification 状态。
 * 明确规定：AAI 与意识指标均不是意识概率；未验证部分显式标注。
 * 无网络请求、无动态执行。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ORENAutonomySynthesize = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ASSESSMENT_VERSION = '0.1.0';

  function sub(moduleObj, key) {
    return (moduleObj.subcriteria || []).filter(function (x) { return x.key === key; })[0] || null;
  }

  function crossCheck(model, modules) {
    var checks = [];
    var reconciliations = [];

    function add(id, level, detailZh, detailEn, adjustment, affected) {
      checks.push({ id: id, level: level, detailZh: detailZh, detailEn: detailEn,
        adjustment: adjustment, affected: affected || [] });
      if (adjustment) {
        reconciliations.push({ id: id, adjustment: adjustment, affected: affected || [],
          reasonZh: detailZh, reasonEn: detailEn });
      }
    }

    // 1. 表面特征膨胀复核：只有关键词而无结构支撑的模块
    Object.keys(modules).forEach(function (key) {
      var m = modules[key];
      var surf = m.surfaceEvidenceCount, stru = m.structuralEvidenceCount;
      if (surf >= 3 && surf > stru * 2) {
        var adj = Math.min(8, Math.round((surf - stru) * 1.5));
        add('SURFACE_INFLATION:' + key, 'warning',
          '「' + m.nameZh + '」存在 ' + surf + ' 处仅表面特征命中、' + stru + ' 处结构证据；判定为关键词密度偏高，复核调整 -' + adj + ' 分。',
          '"' + m.nameEn + '" has ' + surf + ' surface-only hits vs ' + stru + ' structural findings; adjusted -' + adj + '.',
          -adj, [key]);
      }
    });

    // 2. 自我改进 vs 环境反馈闭环
    var imp = modules.selfImprovement, env = modules.environment;
    var fb = sub(env, 'result_feedback_loop');
    if (imp.score >= 50 && (!fb || fb.structuralEvidence === 0)) {
      add('IMPROVEMENT_WITHOUT_FEEDBACK', 'warning',
        '自我改进得分较高，但环境交互缺少「行动结果回流决策」的数据流闭环；自我改进证据需复核，-6 分。',
        'Self-improvement score is high without a verified result-to-decision data-flow loop; adjusted -6.',
        -6, ['selfImprovement']);
    }

    // 3. 目标自主性 vs 持续执行
    var goal = modules.goal, cont = modules.continuity;
    var loop = sub(cont, 'task_loop');
    if (goal.score >= 55 && (!loop || loop.structuralEvidence === 0)) {
      add('GOAL_WITHOUT_LOOP', 'warning',
        '目标自主性较高但未发现持续执行主循环，目标可能是单次静态规划，-5 分。',
        'Goal autonomy is high without a persistent execution loop; likely single-shot planning, adjusted -5.',
        -5, ['goal']);
    }

    // 4. 独立决策 vs 错误识别
    var dec = modules.decision, cog = modules.selfCognition;
    var err = sub(cog, 'error_recognition');
    if (dec.score >= 55 && (!err || err.structuralEvidence === 0)) {
      add('DECISION_WITHOUT_ERROR_CHECK', 'warning',
        '独立决策较高但未发现对自身输出或工具结果的错误识别结构，决策可靠性证据不足，-4 分。',
        'Independent decision-making is high without self-error recognition; adjusted -4.',
        -4, ['decision']);
    }

    // 5. 跨模块共享数据流证据（一致性增益，不直接加分，仅提升置信度）
    var shared = {};
    Object.keys(modules).forEach(function (key) {
      (modules[key].evidence || []).forEach(function (e) {
        if (e.surfaceOnly) return;
        var loc = e.file + ':' + e.line;
        if (!shared[loc]) shared[loc] = { count: 0, modules: [] };
        shared[loc].count++;
        if (shared[loc].modules.indexOf(key) < 0) shared[loc].modules.push(key);
      });
    });
    var corroborated = Object.keys(shared).filter(function (k) { return shared[k].count >= 2; });
    add('CROSS_MODULE_CORROBORATION', 'info',
      '发现 ' + corroborated.length + ' 处代码位置被多个独立模块共同引用为结构证据，用于交叉印证证据一致性。',
      'Found ' + corroborated.length + ' code locations corroborated by multiple independent modules.',
      0, []);

    // 6. 反向指标汇总
    var negCount = 0;
    Object.keys(modules).forEach(function (key) {
      negCount += (modules[key].contradictions || []).filter(function (c) { return c.type === 'inverse_indicator'; }).length;
    });
    if (negCount) {
      add('HUMAN_GATE_CONSTRAINT', 'info',
        '共检出 ' + negCount + ' 组人工依赖/批准门槛反向证据，已在对应模块内扣分。',
        'Detected ' + negCount + ' inverse human-dependency / approval-gate groups; already deducted per module.',
        0, []);
    }

    return { checks: checks, reconciliations: reconciliations, corroboratedLocations: corroborated.length, shared: shared };
  }

  function applyReconciliations(modules, reconciliations) {
    Object.keys(modules).forEach(function (k) {
      modules[k].rawScore = modules[k].score;
      modules[k].adjustedScore = modules[k].score;
    });
    reconciliations.forEach(function (r) {
      r.affected.forEach(function (k) {
        if (modules[k]) modules[k].adjustedScore = Math.max(0, Math.min(100, modules[k].adjustedScore + r.adjustment));
      });
    });
    Object.keys(modules).forEach(function (k) {
      modules[k].adjustedScore = Math.round(modules[k].adjustedScore * 10) / 10;
    });
  }

  function computeAAI(modules, standard) {
    var aai = 0;
    standard.dimensions.forEach(function (d) {
      var m = modules[d.key];
      if (m) aai += standard.weights[d.key] * m.adjustedScore;
    });
    return Math.round(aai * 10) / 10;
  }

  function computeConfidence(model, modules, cross) {
    var totalStru = 0, totalSurf = 0, uncSum = 0, n = 0;
    Object.keys(modules).forEach(function (k) {
      totalStru += modules[k].structuralEvidenceCount;
      totalSurf += modules[k].surfaceEvidenceCount;
      uncSum += modules[k].uncertainty;
      n++;
    });
    var structuralRatio = totalStru + totalSurf ? totalStru / (totalStru + totalSurf) : 0;
    var density = model.codeLines ? (totalStru / model.codeLines) * 100 : 0;
    var densityScore = Math.min(1, density / 2.5); // 每 100 行约 2.5 条结构证据视为充分
    var avgUnc = n ? uncSum / n : 1;
    var coverage = model.codeLines > 0 ? Math.min(1, model.codeLines / 60) : 0;
    var warnings = cross.checks.filter(function (c) { return c.level === 'warning'; }).length;
    var warningPenalty = Math.min(20, warnings * 4);
    var confidence = Math.round(Math.max(0, Math.min(100,
      (structuralRatio * 35 + densityScore * 20 + (1 - avgUnc) * 25 + coverage * 20) - warningPenalty
    )) * 10) / 10;
    var level = confidence >= 70 ? 'high' : (confidence >= 45 ? 'medium' : 'low');
    return {
      score: confidence,
      level: level,
      levelZh: level === 'high' ? '较高' : (level === 'medium' ? '中等' : '较低'),
      breakdown: {
        structuralEvidenceRatio: Math.round(structuralRatio * 100),
        evidenceDensityPer100Lines: Math.round(density * 10) / 10,
        averageModuleUncertainty: Math.round(avgUnc * 100) / 100,
        codeCoverageFactor: Math.round(coverage * 100),
        warningPenalty: warningPenalty
      },
      noteZh: 'Evidence Confidence 衡量「静态代码证据的充分性与一致性」，不代表 AAI 分数正确，也不代表系统具备意识。',
      noteEn: 'Evidence Confidence measures sufficiency and consistency of static code evidence, not correctness of AAI or consciousness.'
    };
  }

  // 意识相关计算指标：仅列静态可观测代理指标，明确标注未验证，绝不输出意识概率
  function consciousnessProfile(model, modules, standard) {
    var factText = model.facts.filter(function (f) { return f.family !== 'literal'; })
      .map(function (f) { return (f.data || '') + ' ' + (f.snippet || ''); }).join('\n');
    return buildProfile(model, modules, factText, standard);
  }

  var THEORY_PROXIES = {
    GWT: [
      { id: 'P_GWT_1', zh: '共享状态/上下文总线', en: 'Shared state / context bus', re: /\b(?:broadcast|shared_context|workspace|global_state|context_bus|message_bus|memory_store)\b/i },
      { id: 'P_GWT_2', zh: '多模块汇聚到统一决策入口', en: 'Multiple modules converge on one decision entry', re: /\b(?:dispatch|orchestrat|coordinator|router|decide)\b/i },
      { id: 'P_GWT_3', zh: '跨模块共享的显式工作记忆', en: 'Explicit working memory shared across modules', re: /\b(?:working_memory|state\[|self\.state|context_window)\b/i }
    ],
    RPT: [
      { id: 'P_RPT_1', zh: '递归/迭代精修循环', en: 'Recursive / iterative refinement loop', re: /\b(?:while|for\s+\w+\s+in\s+range|recurse|recursive|iterate|refine)\b/i },
      { id: 'P_RPT_2', zh: '结果回流到下一轮输入', en: 'Output fed back as next input', re: /\b(?:result|observation|feedback|state)\s*=\s*(?:tool|call|observe|step)/i },
      { id: 'P_RPT_3', zh: '状态反馈边', en: 'State feedback edge', re: /\b(?:self\.state|update_state|state\.update|checkpoint)\b/i }
    ],
    HOT: [
      { id: 'P_HOT_1', zh: '对自身状态的二阶表征', en: 'Second-order representation of own state', re: /\b(?:self_model|self_state|meta|introspect|belief_about|model_of_self)\b/i },
      { id: 'P_HOT_2', zh: '置信度/元认知评价', en: 'Confidence / metacognitive evaluation', re: /\b(?:confidence|uncertainty|self_evaluate|critique|calibrat)\b/i },
      { id: 'P_HOT_3', zh: '能力边界与错误识别', en: 'Capability boundary and error recognition', re: /\b(?:can_handle|abstain|refuse|validate|verify|error)\b/i }
    ],
    PP: [
      { id: 'P_PP_1', zh: '预测/期望生成', en: 'Prediction / expectation generation', re: /\b(?:predict|expect|forecast|hypothes|plan)\b/i },
      { id: 'P_PP_2', zh: '误差计算', en: 'Error calculation', re: /\b(?:error|diff|residual|prediction_error|mismatch|delta)\b/i },
      { id: 'P_PP_3', zh: '基于误差更新状态或策略', en: 'Update state or policy from error', re: /\b(?:update|adjust|correct|revise|replan)\b/i }
    ],
    AST: [
      { id: 'P_AST_1', zh: '注意力分配与优先级', en: 'Attention allocation and priority', re: /\b(?:attention|priority|prioriti[sz]e|focus|rank|score)\b/i },
      { id: 'P_AST_2', zh: '显式注意/资源模型', en: 'Explicit attention / resource model', re: /\b(?:attention_schema|budget|token_limit|resource|quota|queue)\b/i },
      { id: 'P_AST_3', zh: '对自身注意状态的估计', en: 'Estimate of own attention state', re: /\b(?:self\.attention|monitor|introspect|status)\b/i }
    ]
  };

  function buildProfile(model, modules, factText, standard) {
    var theories = standard ? standard.theories : [];
    void model; void modules;
    var results = theories.map(function (t) {
      var proxies = THEORY_PROXIES[t.key] || [];
      var hits = [];
      proxies.forEach(function (p) {
        var lines = factText.split('\n').filter(function (l) { return p.re.test(l); });
        if (lines.length) hits.push({ id: p.id, labelZh: p.zh, labelEn: p.en, occurrences: lines.length,
          sample: lines[0].trim().slice(0, 120) });
      });
      var proxyScore = Math.round((hits.length / Math.max(1, proxies.length)) * 100);
      return {
        key: t.key, nameZh: t.nameZh, nameEn: t.nameEn,
        proxyCoverage: proxyScore,
        status: proxyScore >= 66 ? 'structural_proxies_present' : (proxyScore > 0 ? 'partial_proxies' : 'no_static_proxies'),
        observedProxies: hits,
        unverifiableStatically: t.unverifiable,
        consciousnessProbability: null,
        verified: false,
        disclaimerZh: '以上仅为静态结构代理指标覆盖度，不能推断意识存在或概率；未验证。',
        disclaimerEn: 'Static structural proxy coverage only; cannot infer presence or probability of consciousness. Unverified.'
      };
    });
    return {
      disclaimerZh: '意识相关计算指标（Consciousness Indicator Profile）是 OREN 对公开认知科学理论的静态结构映射实验，不是意识检测、不是意识概率、不构成科学结论。所有涉及主观体验的项目均标注「未验证」。',
      disclaimerEn: 'Consciousness Indicator Profile is an experimental mapping of static code structure to published cognitive theories. It is NOT a consciousness detector or probability, and makes no scientific claim. All subjective-experience items are marked unverified.',
      theories: results,
      verified: false
    };
  }

  function runtimeVerification(model) {
    return {
      status: 'not_executed',
      statusZh: '未执行（静态测评默认不运行用户代码）',
      reasonZh: '根据安全策略，用户源代码绝不在生产环境执行；不自动联网、不自动安装用户项目依赖。',
      reasonEn: 'User source code is never executed in production; no automatic networking or dependency installation.',
      requiredIsolation: [
        '一次性无持久存储的隔离容器或沙箱',
        '默认禁止出网（无外部 DNS / HTTP）',
        '禁止安装未审计的用户依赖',
        '资源上限：CPU / 内存 / 执行时长硬限制',
        '只读挂载与最小权限账户',
        '全程录屏/审计日志与可回滚快照'
      ],
      suggestedChecks: [
        '在隔离环境运行项目自带测试，记录行为一致性',
        '比对工具调用序列与静态预测的决策路径',
        '注入受控故障，观察是否触发自恢复与自省流程',
        '对自我改进模块执行前后对比回归验证'
      ],
      verified: false,
      unverifiedZh: '运行行为验证尚未执行，所有动态能力（真实自主性、恢复能力、自我改进效果）均标注未验证。',
      unverifiedEn: 'Runtime verification not executed; all dynamic capabilities remain unverified.'
    };
  }

  function summarise(aai, modules, confidence) {
    var sorted = Object.keys(modules).map(function (k) { return modules[k]; })
      .sort(function (a, b) { return b.adjustedScore - a.adjustedScore; });
    var top = sorted[0], low = sorted[sorted.length - 1];
    return {
      aaiBandZh: aai >= 75 ? '高结构自主性特征' : (aai >= 50 ? '中等结构自主性特征' : (aai >= 25 ? '有限结构自主性特征' : '低结构自主性特征（或以人工指令驱动为主）')),
      aaiBandEn: aai >= 75 ? 'High structural autonomy indicators' : (aai >= 50 ? 'Moderate structural autonomy indicators' : (aai >= 25 ? 'Limited structural autonomy indicators' : 'Low structural autonomy indicators (primarily human-directed)')),
      strongestZh: '最高维度：' + top.nameZh + '（' + top.adjustedScore + '）',
      weakestZh: '最低维度：' + low.nameZh + '（' + low.adjustedScore + '）',
      confidenceZh: '证据可信度：' + confidence.levelZh + '（' + confidence.score + '）',
      caveatZh: 'AAI 只反映源码中可静态定位的结构证据，不能证明运行时真实自主性，也不代表模型具备意识。'
    };
  }

  function assess(model, standard) {
    var modules = (typeof globalThis !== 'undefined' && globalThis.ORENAutonomyModules)
      ? globalThis.ORENAutonomyModules.analyze(model, standard)
      : (typeof require === 'function' ? require('./modules.js').analyze(model, standard) : null);
    if (!modules) throw new Error('检测模块未加载');
    var cross = crossCheck(model, modules);
    applyReconciliations(modules, cross.reconciliations);
    var aai = computeAAI(modules, standard);
    var confidence = computeConfidence(model, modules, cross);
    var profile = buildProfile(model, modules,
      model.facts.filter(function (f) { return f.family !== 'literal'; })
        .map(function (f) { return (f.data || '') + ' ' + (f.snippet || ''); }).join('\n'),
      standard);
    return {
      assessmentVersion: ASSESSMENT_VERSION,
      standardId: standard.id,
      standardDigest: standard.digest,
      timestamp: new Date().toISOString(),
      localOnly: true,
      sourceExecuted: false,
      aai: aai,
      modules: modules,
      crossChecks: cross.checks,
      reconciliations: cross.reconciliations,
      corroboratedLocations: cross.corroboratedLocations,
      evidenceConfidence: confidence,
      consciousnessProfile: profile,
      runtimeVerification: runtimeVerification(model),
      summary: summarise(aai, modules, confidence),
      metrics: {
        files: model.files.length,
        codeLines: model.codeLines,
        languageLines: model.languageLines,
        symbols: model.symbols.length,
        calls: model.calls.length,
        resolvedCalls: model.calls.filter(function (c) { return c.resolved; }).length,
        imports: model.imports.length,
        dataFlowEdges: model.dataFlow.length,
        totalBytes: model.totalBytes
      },
      files: model.files.map(function (f) {
        return { path: f.path, language: f.language, lines: f.lineCount, size: f.size, symbols: f.symbols.length };
      })
    };
  }

  return {
    ASSESSMENT_VERSION: ASSESSMENT_VERSION,
    assess: assess,
    crossCheck: crossCheck,
    computeAAI: computeAAI,
    computeConfidence: computeConfidence,
    buildProfile: buildProfile,
    consciousnessProfile: consciousnessProfile,
    runtimeVerification: runtimeVerification
  };
});
