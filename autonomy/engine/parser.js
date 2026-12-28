/* OREN AI Autonomy Assessment - 本地静态代码解析器
 * 分析真实代码结构：词法清洗、函数/类识别、控制流、数据流、调用图、依赖图。
 * 不执行用户代码、不安装依赖、不发起任何网络请求。
 * 支持浏览器全局 window.ORENAutonomyParser 与 Node.js CommonJS。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ORENAutonomyParser = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX_FILES = 200;
  var MAX_FILE_BYTES = 512 * 1024;
  var MAX_TOTAL_BYTES = 4 * 1024 * 1024;
  var SUPPORTED_EXT = {
    '.py': 'python', '.pyw': 'python',
    '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'javascript',
    '.ts': 'typescript', '.tsx': 'typescript',
    '.md': 'markdown', '.json': 'json', '.yaml': 'yaml', '.yml': 'yaml', '.txt': 'text'
  };
  var CODE_LANGS = { python: 1, javascript: 1, typescript: 1 };
  var BINARY_EXT = {
    '.exe': 1, '.dll': 1, '.so': 1, '.dylib': 1, '.bin': 1, '.zip': 1, '.gz': 1,
    '.png': 1, '.jpg': 1, '.jpeg': 1, '.gif': 1, '.ico': 1, '.pdf': 1, '.woff': 1,
    '.woff2': 1, '.ttf': 1, '.mp3': 1, '.mp4': 1, '.pyc': 1, '.class': 1, '.wasm': 1
  };

  var IDENT = '[A-Za-z_$][A-Za-z0-9_$]*';

  function stripCommentsAndStrings(code, lang) {
    // 输出与原文等长、保留换行的 clean 文本；字符串与注释内容移到 strings 供语义识别，
    // 从而避免把注释或字符串中的 "if" / "while" 误判为真实控制流。
    var out = [];
    var strings = [];
    var i = 0, n = code.length;
    var line = 1;
    var py = lang === 'python';

    function blankUntilNewline(from) {
      var j = from;
      while (j < n && code[j] !== '\n') { out.push(' '); j++; }
      return j;
    }

    while (i < n) {
      var ch = code[i];
      if (ch === '\n') { out.push('\n'); line++; i++; continue; }
      // 注释
      if (py && ch === '#') {
        var start = i;
        i = blankUntilNewline(i);
        strings.push({ line: line, kind: 'comment', text: code.slice(start, i) });
        continue;
      }
      if (!py && ch === '/' && code[i + 1] === '/') {
        var s1 = i;
        i = blankUntilNewline(i);
        strings.push({ line: line, kind: 'comment', text: code.slice(s1, i) });
        continue;
      }
      if (!py && ch === '/' && code[i + 1] === '*') {
        var s2 = i, l2 = line;
        out.push('  '); i += 2;
        while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
          if (code[i] === '\n') { out.push('\n'); line++; } else out.push(' ');
          i++;
        }
        out.push('  '); i = Math.min(n, i + 2);
        strings.push({ line: l2, kind: 'comment', text: code.slice(s2, i) });
        continue;
      }
      // 字符串字面量（含 Python 三引号）
      var triple = py && (code.slice(i, i + 3) === '"""' || code.slice(i, i + 3) === "'''");
      var quote = triple ? code.slice(i, i + 3) : ch;
      if (triple || ch === '"' || ch === "'" || ch === '`') {
        var s3 = i, l3 = line;
        out.push(Array(quote.length + 1).join(' ')); i += quote.length;
        while (i < n) {
          if (code[i] === '\\') {
            out.push('  '); i = Math.min(n, i + 2); continue;
          }
          if (code.slice(i, i + quote.length) === quote) {
            out.push(Array(quote.length + 1).join(' ')); i += quote.length; break;
          }
          if (code[i] === '\n') { out.push('\n'); line++; } else out.push(' ');
          i++;
        }
        strings.push({ line: l3, kind: 'string', text: code.slice(s3, i) });
        continue;
      }
      out.push(ch);
      i++;
    }
    return { clean: out.join(''), strings: strings };
  }

  function lineIndent(lineText) {
    var m = /^(\s*)/.exec(lineText);
    return m ? m[1].replace(/\t/g, '    ').length : 0;
  }

  function extractSymbols(file, clean, lang) {
    var lines = clean.split('\n');
    var symbols = [];
    var py = lang === 'python';
    var defRe = py
      ? new RegExp('^\\s*(?:async\\s+)?def\\s+(' + IDENT + ')\\s*\\(([^)]*)\\)')
      : new RegExp('^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?(?:function\\s*\\*?\\s*(' + IDENT + ')\\s*\\(([^)]*)\\)|(?:const|let|var)\\s+(' + IDENT + ')\\s*=\\s*(?:async\\s*)?\\(([^)]*)\\)\\s*=>|(' + IDENT + ')\\s*\\(([^)]*)\\)\\s*\\{)');
    var classRe = py
      ? new RegExp('^\\s*class\\s+(' + IDENT + ')\\s*(?:\\([^)]*\\))?\\s*:')
      : new RegExp('^\\s*(?:export\\s+)?class\\s+(' + IDENT + ')\\b');

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var m = defRe.exec(line);
      var name = null, params = '';
      if (m) {
        if (py) { name = m[1]; params = m[2]; }
        else {
          name = m[1] || m[3] || m[5];
          params = m[2] || m[4] || m[6] || '';
        }
      }
      var cm = classRe.exec(line);
      if (cm) {
        symbols.push({
          file: file.path, line: i + 1, name: cm[1], kind: 'class',
          params: '', start: i + 1, end: lines.length, indent: lineIndent(line),
          bodyLines: [], decorators: []
        });
        continue;
      }
      if (name) {
        symbols.push({
          file: file.path, line: i + 1, name: name,
          kind: (py && lineIndent(line) > 0) ? 'method' : 'function',
          params: params, start: i + 1, end: lines.length, indent: lineIndent(line),
          bodyLines: [], decorators: []
        });
      }
    }

    // 确定每个符号的 body 范围：Python 按缩进回退，JS/TS 按花括号深度平衡
    for (var s = 0; s < symbols.length; s++) {
      var sym = symbols[s];
      if (py) {
        var base = sym.indent;
        for (var j = sym.start - 1; j < lines.length; j++) {
          if (j > sym.start - 1 && lines[j].trim() && lineIndent(lines[j]) <= base) break;
          sym.bodyLines.push(j + 1);
        }
        sym.end = sym.bodyLines.length ? sym.bodyLines[sym.bodyLines.length - 1] : sym.start;
      } else {
        var depth = 0, started = false;
        for (var k = sym.start - 1; k < lines.length; k++) {
          var t = lines[k];
          sym.bodyLines.push(k + 1);
          for (var c = 0; c < t.length; c++) {
            if (t[c] === '{') { depth++; started = true; }
            else if (t[c] === '}') { depth--; }
          }
          if (started && depth <= 0) {
            sym.end = k + 1;
            break;
          }
          // 无花括号的箭头单行函数
          if (!started && /=>/.test(t) && !/[{(]\s*$/.test(t)) {
            sym.end = k + 1; break;
          }
        }
        if (sym.end === lines.length && !started) sym.end = Math.min(lines.length, sym.start + 12);
      }
    }
    // 若类有缩进主体，修正类的结束行
    if (py) {
      for (var c2 = 0; c2 < symbols.length; c2++) {
        if (symbols[c2].kind !== 'class') continue;
        var cb = symbols[c2].indent;
        for (var q = symbols[c2].start; q < lines.length; q++) {
          if (lines[q].trim() && lineIndent(lines[q]) <= cb) { symbols[c2].end = q; break; }
        }
      }
    }
    return symbols;
  }

  function symbolAt(symbols, file, line) {
    var best = null;
    for (var i = 0; i < symbols.length; i++) {
      var s = symbols[i];
      if (s.file !== file || line < s.start || line > s.end) continue;
      if (!best || s.kind !== 'class' || best.kind === 'class') best = s;
    }
    return best;
  }

  // 收集词法 token 与结构事实
  function analyzeFile(file) {
    var lang = SUPPORTED_EXT[file.ext] || 'text';
    var stripped = stripCommentsAndStrings(file.content, lang);
    var clean = stripped.clean;
    var lines = clean.split('\n');
    var symbols = extractSymbols(file, clean, lang);
    var facts = [];
    var factsByLine = {};
    var dataFlow = [];
    var calls = [];
    var imports = [];
    var variables = {};

    function add(fact) {
      fact.file = file.path;
      fact.kind = fact.kind || 'control_flow';
      fact.strength = typeof fact.strength === 'number' ? fact.strength : 0.6;
      fact.symbol = (symbolAt(symbols, file.path, fact.line) || {}).name || '<module>';
      fact.snippet = (file.lines[fact.line - 1] || '').trim().slice(0, 180);
      facts.push(fact);
      if (!factsByLine[fact.line]) factsByLine[fact.line] = [];
      factsByLine[fact.line].push(fact);
    }

    var py = lang === 'python';
    var loopRe = py ? /^\s*(?:for|while)\b/ : /^\s*(?:for|while|do)\b|\b(?:for|while)\s*\(/;
    var branchRe = py ? /^\s*(?:if|elif|else|try|except|finally|match|case)\b/ : /^\s*(?:if|else|switch|case|try|catch|finally)\b|\bif\s*\(/;
    var tryRe = py ? /^\s*try\b/ : /\btry\s*\{/;
    var catchRe = py ? /^\s*except\b/ : /\bcatch\s*\(?/;
    var importRe = py
      ? /^\s*(?:from\s+([A-Za-z0-9_.]+)\s+)?import\s+([A-Za-z0-9_.,\s*]+)/
      : /^\s*import\s+(?:.+?\s+from\s+)?['"]([^'"]+)['"]|^\s*(?:const|let|var)\s+\w+\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/;
    var assignRe = py
      ? new RegExp('^\\s*(?:self\\.|cls\\.)?(' + IDENT + '(?:\\s*\\.\\s*' + IDENT + '|\\[[^\\]]+\\])*)\\s*(?::\\s*[A-Za-z0-9_\\[\\],\\s]+)?(?<![=!<>])=\\s*(.+)$')
      : new RegExp('^\\s*(?:(?:const|let|var)\\s+)?(?:this\\.)?(' + IDENT + '(?:\\s*\\.\\s*' + IDENT + '|\\[[^\\]]+\\])*)\\s*(?<![=!<>])=\\s*(.+)$');
    var callRe = new RegExp('\\b(' + IDENT + ')(?:\\s*\\.\\s*(' + IDENT + '))?\\s*\\(');

    function surrounding(linesArr, idx, radius) {
      var from = Math.max(0, idx - radius), to = Math.min(linesArr.length, idx + radius + 1);
      return linesArr.slice(from, to).join('\n');
    }

    for (var i = 0; i < lines.length; i++) {
      var lineNo = i + 1;
      var text = lines[i];
      if (!text.trim()) continue;
      var sym = symbolAt(symbols, file.path, lineNo);
      var symName = sym ? sym.name : '<module>';

      if (loopRe.test(text)) {
        add({ line: lineNo, family: 'loop', kind: 'control_flow', strength: 0.9,
          detail: '循环控制结构', data: text.trim().slice(0, 120) });
      }
      if (branchRe.test(text)) {
        add({ line: lineNo, family: 'branch', kind: 'control_flow', strength: 0.85,
          detail: '条件分支或异常处理', data: text.trim().slice(0, 120) });
      }
      if (tryRe.test(text)) add({ line: lineNo, family: 'try_block', kind: 'control_flow', strength: 0.9, detail: '异常捕获块' });
      if (catchRe.test(text)) add({ line: lineNo, family: 'catch_block', kind: 'control_flow', strength: 0.9, detail: '错误处理分支' });

      var im = importRe.exec(text);
      if (im) {
        var mod = im[1] || im[2] || '';
        imports.push({ file: file.path, line: lineNo, module: mod.trim(), symbol: symName });
        add({ line: lineNo, family: 'import', kind: 'dependency', strength: 0.95,
          detail: '外部依赖导入', data: mod.trim() });
      }

      var am = assignRe.exec(text);
      if (am && !/^\s*(?:if|elif|while|for|return|assert|with|def|class)\b/.test(text)) {
        var lhsPath = am[1].replace(/\s+/g, '');
        var lhs = lhsPath.split(/[.[]/)[0];
        var rhs = am[2];
        var reads = [];
        var rr = new RegExp('\\b(' + IDENT + ')\\b', 'g'), rm;
        while ((rm = rr.exec(rhs)) !== null) {
          if (rm[1] !== lhs && !/^(?:True|False|None|true|false|null|undefined|await|async|return|new|self|this)$/.test(rm[1])) {
            reads.push(rm[1]);
          }
        }
        if (!variables[lhs]) variables[lhs] = [];
        variables[lhs].push({ file: file.path, line: lineNo, symbol: symName, action: 'write', expr: rhs.slice(0, 140), path: lhsPath });
        reads.forEach(function (v) {
          if (!variables[v]) variables[v] = [];
          variables[v].push({ file: file.path, line: lineNo, symbol: symName, action: 'read', fromWrite: lhs });
        });
        dataFlow.push({ file: file.path, line: lineNo, symbol: symName, target: lhs, lhsPath: lhsPath, sources: reads });
        add({ line: lineNo, family: 'assignment', kind: 'data_flow', strength: 0.75,
          detail: '变量赋值与数据流', data: lhsPath + ' = ' + rhs.slice(0, 90), lhs: lhs, lhsPath: lhsPath, sources: reads });
      }

      var cm;
      var cr = new RegExp(callRe.source, 'g');
      while ((cm = cr.exec(text)) !== null) {
        var callee = cm[2] ? cm[1] + '.' + cm[2] : cm[1];
        if (/^(?:if|for|while|switch|catch|return|def|function|class|await|except|elif|with|assert|print|len|str|int|float|list|dict|set|bool|range|enumerate|zip|min|max|sum|sorted|isinstance|hasattr|getattr|setattr|type|open|super)$/.test(callee)) continue;
        calls.push({ file: file.path, line: lineNo, caller: symName, callee: callee });
        add({ line: lineNo, family: 'call', kind: 'call_graph', strength: 0.7,
          detail: '函数调用', data: callee, callee: callee });
      }
    }

    // 字符串与注释作为上下文证据（不参与控制流判定，仅用于识别提示词/工具名/文档声明）
    stripped.strings.forEach(function (st) {
      if (st.kind === 'string' && st.text.length >= 8) {
        facts.push({
          file: file.path, line: st.line, family: 'literal', kind: 'interface',
          strength: 0.35, detail: '字符串字面量', data: st.text.slice(1, 160),
          symbol: (symbolAt(symbols, file.path, st.line) || {}).name || '<module>',
          snippet: (file.lines[st.line - 1] || '').trim().slice(0, 180)
        });
      }
    });

    return {
      path: file.path, ext: file.ext, language: lang, size: file.size,
      lineCount: lines.length, code: file.code, lines: file.lines,
      clean: clean, symbols: symbols, facts: facts, factsByLine: factsByLine,
      dataFlow: dataFlow, calls: calls, imports: imports, variables: variables
    };
  }

  function normaliseFiles(input) {
    // input: [{path, content}] -> 安全检查 + 语言过滤
    var errors = [];
    var files = [];
    if (!Array.isArray(input) || !input.length) {
      return { ok: false, errors: ['未收到任何源文件'] };
    }
    var total = 0;
    for (var i = 0; i < input.length; i++) {
      var raw = input[i];
      var path = String(raw.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!path || path.indexOf('..') >= 0 || /^[A-Za-z]:/.test(path)) {
        errors.push('拒绝不安全路径: ' + path);
        continue;
      }
      if (path.split('/').some(function (seg) { return seg === '..' || seg === '.git'; })) {
        errors.push('拒绝路径穿越或内部目录: ' + path);
        continue;
      }
      var ext = ('.' + (path.split('.').pop() || '')).toLowerCase();
      if (path.indexOf('.') < 0) ext = '';
      if (BINARY_EXT[ext]) { errors.push('跳过二进制文件: ' + path); continue; }
      if (!SUPPORTED_EXT[ext]) { errors.push('不支持的文件类型: ' + path); continue; }
      var content = String(raw.content == null ? '' : raw.content);
      var bytes = content.length;
      if (bytes > MAX_FILE_BYTES) { errors.push('单文件过大（上限 512KB）: ' + path); continue; }
      total += bytes;
      if (total > MAX_TOTAL_BYTES) { errors.push('项目总大小超过 4MB 上限'); break; }
      if (files.length >= MAX_FILES) { errors.push('文件数超过 200 上限'); break; }
      files.push({ path: path, ext: ext, content: content, size: bytes, lines: content.split(/\r?\n/) });
    }
    if (!files.length) return { ok: false, errors: errors.length ? errors : ['没有可分析的受支持源文件'] };
    return { ok: true, files: files, errors: errors, totalBytes: total };
  }

  function buildModel(input) {
    var norm = normaliseFiles(input);
    if (!norm.ok) return norm;
    var parsed = norm.files.map(analyzeFile);
    var allFacts = [];
    var symbols = [];
    var calls = [];
    var imports = [];
    var dataFlow = [];
    var codeLines = 0;
    var langCount = {};
    parsed.forEach(function (p) {
      allFacts = allFacts.concat(p.facts);
      symbols = symbols.concat(p.symbols);
      calls = calls.concat(p.calls);
      imports = imports.concat(p.imports);
      dataFlow = dataFlow.concat(p.dataFlow);
      codeLines += p.lineCount;
      if (CODE_LANGS[p.language]) langCount[p.language] = (langCount[p.language] || 0) + p.lineCount;
    });
    var symbolNames = {};
    symbols.forEach(function (s) { symbolNames[s.name] = true; });
    calls.forEach(function (c) { c.resolved = !!symbolNames[c.callee]; });
    return {
      ok: true,
      errors: norm.errors,
      files: parsed,
      facts: allFacts,
      symbols: symbols,
      calls: calls,
      imports: imports,
      dataFlow: dataFlow,
      codeLines: codeLines,
      languageLines: langCount,
      totalBytes: norm.totalBytes
    };
  }

  // 安全地解压 ZIP（store 与 deflate-raw），无需第三方库，不执行任何归档内容
  async function readZip(arrayBuffer) {
    var view = new DataView(arrayBuffer);
    var bytes = new Uint8Array(arrayBuffer);
    if (bytes.length < 22) throw new Error('ZIP 文件不完整');
    // 查找 End of Central Directory
    var eocd = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('未找到 ZIP 中央目录');
    var count = view.getUint16(eocd + 10, true);
    var cdOffset = view.getUint32(eocd + 16, true);
    if (count > MAX_FILES) throw new Error('ZIP 文件数超过 200 上限');
    var decoder = new TextDecoder('utf-8');
    var out = [];
    var p = cdOffset;
    for (var n = 0; n < count; n++) {
      if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP 中央目录损坏');
      var flags = view.getUint16(p + 8, true);
      var method = view.getUint16(p + 10, true);
      var compSize = view.getUint32(p + 20, true);
      var uncompSize = view.getUint32(p + 24, true);
      var nameLen = view.getUint16(p + 28, true);
      var extraLen = view.getUint16(p + 30, true);
      var commentLen = view.getUint16(p + 32, true);
      var localOffset = view.getUint32(p + 42, true);
      var name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commentLen;
      if (flags & 0x1) throw new Error('不支持加密 ZIP');
      if (name.endsWith('/')) continue;
      if (uncompSize > MAX_FILE_BYTES) continue;
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('ZIP 本地头损坏');
      var lNameLen = view.getUint16(localOffset + 26, true);
      var lExtraLen = view.getUint16(localOffset + 28, true);
      var dataStart = localOffset + 30 + lNameLen + lExtraLen;
      var comp = bytes.subarray(dataStart, dataStart + compSize);
      var content;
      if (method === 0) content = decoder.decode(comp);
      else if (method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解压 deflate ZIP，请使用 store 模式打包或上传单个源文件');
        var ds = new DecompressionStream('deflate-raw');
        var stream = new Blob([comp]).stream().pipeThrough(ds);
        content = await new Response(stream).text();
      } else throw new Error('不支持的 ZIP 压缩方式: ' + method);
      out.push({ path: name, content: content });
    }
    return out;
  }

  return {
    MAX_FILES: MAX_FILES,
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    MAX_TOTAL_BYTES: MAX_TOTAL_BYTES,
    SUPPORTED_EXT: SUPPORTED_EXT,
    CODE_LANGS: CODE_LANGS,
    stripCommentsAndStrings: stripCommentsAndStrings,
    buildModel: buildModel,
    normaliseFiles: normaliseFiles,
    readZip: readZip
  };
});
