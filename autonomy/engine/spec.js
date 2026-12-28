/* OREN AI Autonomy Assessment - 测评标准版本管理（AAI-STD-1.0.0）
 * 纯确定性规范，无网络请求、无动态执行。
 * 支持浏览器全局 window.ORENAutonomySpec 与 Node.js CommonJS。
 * 历史报告绑定 standardId + specDigest，标准变更不会悄悄改写历史分数。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ORENAutonomySpec = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STANDARD = {
    id: 'AAI-STD-1.0.0',
    version: '1.0.0',
    released: '2026-12-28',
    scale: 100,
    description: 'OREN AI Autonomy Index 首版静态结构测评标准。基于可定位的代码结构证据，不推断意识概率。',
    weights: {
      goal: 0.20,
      continuity: 0.15,
      selfCognition: 0.20,
      decision: 0.15,
      selfImprovement: 0.15,
      environment: 0.15
    },
    dimensions: [
      {
        key: 'goal',
        nameZh: '目标自主性',
        nameEn: 'Goal Autonomy',
        weight: 0.20,
        subcriteria: [
          { key: 'goal_generation', nameZh: '自主制定目标', nameEn: 'Goal generation', max: 25 },
          { key: 'goal_decomposition', nameZh: '目标分解', nameEn: 'Goal decomposition', max: 25 },
          { key: 'goal_adjustment', nameZh: '目标调整', nameEn: 'Goal adjustment', max: 25 },
          { key: 'goal_persistence', nameZh: '长期目标维持', nameEn: 'Long-term goal persistence', max: 25 }
        ]
      },
      {
        key: 'continuity',
        nameZh: '持续自主性',
        nameEn: 'Continuous Autonomy',
        weight: 0.15,
        subcriteria: [
          { key: 'task_loop', nameZh: '持续执行任务', nameEn: 'Continuous task execution', max: 25 },
          { key: 'persistent_memory', nameZh: '持久记忆', nameEn: 'Persistent memory', max: 25 },
          { key: 'task_recovery', nameZh: '自主恢复任务', nameEn: 'Task recovery', max: 25 },
          { key: 'human_dependency', nameZh: '人工指令依赖（反向指标）', nameEn: 'Human instruction dependency (inverse)', max: 25 }
        ]
      },
      {
        key: 'selfCognition',
        nameZh: '自我认知',
        nameEn: 'Self-Cognition',
        weight: 0.20,
        subcriteria: [
          { key: 'state_model', nameZh: '内部状态模型', nameEn: 'Internal state model', max: 25 },
          { key: 'capability_boundary', nameZh: '能力边界识别', nameEn: 'Capability boundary awareness', max: 25 },
          { key: 'error_recognition', nameZh: '自身错误识别', nameEn: 'Self-error recognition', max: 25 },
          { key: 'state_monitoring', nameZh: '自身状态监测', nameEn: 'Self-state monitoring', max: 25 }
        ]
      },
      {
        key: 'decision',
        nameZh: '独立决策',
        nameEn: 'Independent Decision-Making',
        weight: 0.15,
        subcriteria: [
          { key: 'action_selection', nameZh: '独立选择行动', nameEn: 'Independent action selection', max: 25 },
          { key: 'option_comparison', nameZh: '方案比较', nameEn: 'Option comparison', max: 25 },
          { key: 'environment_adaptation', nameZh: '依环境改变决策', nameEn: 'Environment-driven adaptation', max: 25 },
          { key: 'approval_gate', nameZh: '人工批准门槛（反向指标）', nameEn: 'Human approval gate (inverse)', max: 25 }
        ]
      },
      {
        key: 'selfImprovement',
        nameZh: '自我改进',
        nameEn: 'Self-Improvement',
        weight: 0.15,
        subcriteria: [
          { key: 'feedback_policy_update', nameZh: '按反馈修改策略', nameEn: 'Feedback-driven policy update', max: 25 },
          { key: 'defect_detection', nameZh: '发现自身缺陷', nameEn: 'Self-defect detection', max: 25 },
          { key: 'controlled_repair', nameZh: '受控自我修复', nameEn: 'Controlled self-repair', max: 25 },
          { key: 'improvement_verification', nameZh: '验证改进效果', nameEn: 'Improvement verification', max: 25 }
        ]
      },
      {
        key: 'environment',
        nameZh: '环境交互',
        nameEn: 'Environment Interaction',
        weight: 0.15,
        subcriteria: [
          { key: 'perception', nameZh: '感知外部环境', nameEn: 'Environment perception', max: 25 },
          { key: 'tool_use', nameZh: '使用工具', nameEn: 'Tool use', max: 25 },
          { key: 'action_execution', nameZh: '执行行动', nameEn: 'Action execution', max: 25 },
          { key: 'result_feedback_loop', nameZh: '按行动结果调整行为', nameEn: 'Result-driven behavior adjustment', max: 25 }
        ]
      }
    ],
    theories: [
      {
        key: 'GWT',
        nameZh: '全局工作空间理论',
        nameEn: 'Global Workspace Theory',
        staticProxies: ['广播/共享状态总线', '多模块汇聚到统一上下文', '全局可访问的工作记忆'],
        unverifiable: ['主观广播体验', '跨模块全局 ignition 的神经/计算等价性']
      },
      {
        key: 'RPT',
        nameZh: '递归处理理论',
        nameEn: 'Recurrent Processing Theory',
        staticProxies: ['递归/循环回流', '迭代精修循环', '状态反馈边'],
        unverifiable: ['递归回路是否产生现象性内容']
      },
      {
        key: 'HOT',
        nameZh: '高阶理论',
        nameEn: 'Higher-Order Theories',
        staticProxies: ['对自身状态/决策的二阶表征', '元认知评价与置信度估计', '自我模型对象'],
        unverifiable: ['一阶状态是否被高阶表征真正实现为觉知']
      },
      {
        key: 'PP',
        nameZh: '预测处理理论',
        nameEn: 'Predictive Processing',
        staticProxies: ['预测/期望生成', '误差计算与更新', '基于预测误差的行动'],
        unverifiable: ['预测误差最小化是否与主观体验对应']
      },
      {
        key: 'AST',
        nameZh: '注意图式理论',
        nameEn: 'Attention Schema Theory',
        staticProxies: ['注意力分配与显式注意模型', '对自身注意状态的估计', '资源竞争与优先级队列'],
        unverifiable: ['注意图式是否构成意识内容']
      }
    ],
    evidenceKinds: {
      control_flow: '控制流结构',
      data_flow: '数据流依赖',
      state_model: '状态与记忆结构',
      call_graph: '调用关系',
      dependency: '依赖与导入',
      interface: '外部接口与工具',
      negative: '反向/约束证据'
    }
  };

  // 确定性 32 位 FNV-1a 摘要：仅覆盖影响评分的规范字段
  function computeDigest(spec) {
    var payload = JSON.stringify({
      id: spec.id,
      weights: spec.weights,
      dimensions: spec.dimensions.map(function (d) {
        return { key: d.key, weight: d.weight, subcriteria: d.subcriteria };
      })
    });
    var h = 0x811c9dc5;
    for (var i = 0; i < payload.length; i++) {
      h ^= payload.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  var SPEC_DIGEST = computeDigest(STANDARD);

  // 扩展接口：返回新的规范副本，绝不修改已发布标准对象，保证历史分数可追溯
  function extend(spec, options) {
    var next = JSON.parse(JSON.stringify(spec || STANDARD));
    if (options && options.newDimension) {
      var d = options.newDimension;
      if (!d.key || typeof d.weight !== 'number' || d.weight <= 0) {
        throw new Error('新维度需要 key 与正权重');
      }
      next.dimensions.push(d);
      next.weights[d.key] = d.weight;
      var total = 0;
      Object.keys(next.weights).forEach(function (k) { total += next.weights[k]; });
      if (Math.abs(total - 1) > 0.0001) {
        throw new Error('扩展后权重总和必须为 1，实际为 ' + total);
      }
      next.id = next.id + '+ext:' + d.key;
    }
    if (options && options.newTheory) {
      next.theories.push(options.newTheory);
    }
    next.digest = computeDigest(next);
    return next;
  }

  function validateSpec(spec) {
    var s = spec || STANDARD;
    var total = 0;
    s.dimensions.forEach(function (d) {
      total += s.weights[d.key] || 0;
      d.subcriteria.forEach(function (c) {
        if (c.max <= 0) throw new Error('无效子项上限: ' + c.key);
      });
    });
    if (Math.abs(total - 1) > 0.0001) throw new Error('权重总和不为 1: ' + total);
    return true;
  }

  validateSpec(STANDARD);

  return {
    STANDARD: STANDARD,
    SPEC_DIGEST: SPEC_DIGEST,
    computeDigest: computeDigest,
    extend: extend,
    validateSpec: validateSpec
  };
});
