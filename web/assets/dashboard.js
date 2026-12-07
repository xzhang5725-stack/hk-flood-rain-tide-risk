/* ============================================================
 * 数据看板交互逻辑
 * ============================================================ */

const MODEL_COLORS = {
  'XGBoost 主模型': '#14395b', '仅 POWER 降雨': '#4a90c2', '潮位＋静态特征': '#6fa8c9',
  '仅降雨＋时间': '#9dc4dc', '去潮位': '#2a9d8f', '逻辑回归基线': '#e89a3c',
};

let radarChart, ablationChart, scatterChart, prRecallChart, bubbleChart, sankeyChart, deptChart, loopChart;
// 默认高亮 3 个关键模型，避免首屏雷达图过密；其余可勾选
let selectedModels = new Set(['XGBoost 主模型', '去潮位', '逻辑回归基线']);
let perfSort = { key: 'roc', dir: -1 };

document.addEventListener('DOMContentLoaded', () => {
  initCommon();
  renderKPIs();
  renderModelChecks();
  radarChart = renderRadar();
  ablationChart = renderAblation();
  scatterChart = renderScatter();
  prRecallChart = renderPRRecall();
  renderPerfTable();
  bubbleChart = renderBubble();
  renderCandidates();
  sankeyChart = renderSankey();
  renderWarnTabs();
  deptChart = renderDeptNetwork();
  loopChart = renderLoopChart();
  renderMapTabs();
  setupSidebar();
});

/* ---- KPI ---- */
function renderKPIs() {
  const items = [
    { v: '0.751', s: '', l: '主模型 ROC-AUC', sub: '时间外推测试集', c: '#e3eef7' },
    { v: '0.184', s: '', l: '主模型 PR-AUC', sub: '基线 0.085', c: '#e0f2ef' },
    { v: '6', s: ' 个', l: '高风险高脆弱候选', sub: '双阈值交集', c: '#fdeaec' },
    { v: '5,517', s: '', l: '500m 建模网格', sub: '207 STPU 映射', c: '#fdf1e0' },
    { v: '56', s: ' 个', l: '红/黑雨事件窗口', sub: '弱监督标签来源', c: '#e8e0f7' },
  ];
  $('#kpiStrip').innerHTML = items.map(k => `
    <div class="kpi-box" style="--kpi-c:${k.c}">
      <div class="k-val">${k.v}<small>${k.s}</small></div>
      <div class="k-lab">${k.l}</div>
      <div class="k-sub">${k.sub}</div>
    </div>`).join('');
}

/* ---- 模型勾选 ---- */
function renderModelChecks() {
  $('#modelChecks').innerHTML = MODEL_PERF.map(m => `
    <div class="chk ${selectedModels.has(m.name) ? 'on' : 'off'}" data-m="${esc(m.name)}">
      <span class="swatch" style="background:${MODEL_COLORS[m.name]}"></span>${m.name}
    </div>`).join('');
  $$('#modelChecks .chk').forEach(c => {
    c.addEventListener('click', () => {
      const name = c.dataset.m;
      if (selectedModels.has(name)) { selectedModels.delete(name); c.classList.remove('on'); c.classList.add('off'); }
      else { selectedModels.add(name); c.classList.add('on'); c.classList.remove('off'); }
      if (selectedModels.size === 0) { selectedModels.add(name); c.classList.add('on'); c.classList.remove('off'); }
      radarChart.setOption(buildRadarOption());
    });
  });
}

/* ---- 雷达图 ---- */
function buildRadarOption() {
  const ms = MODEL_PERF.filter(m => selectedModels.has(m.name));
  // 归一化：Brier 反向（越小越好）；其余正向。统一 0-1 映射到 0-100
  const normalize = (v, min, max, invert = false) => {
    let n = (v - min) / (max - min);
    if (invert) n = 1 - n;
    return +(n * 100).toFixed(0);
  };
  return {
    color: ms.map(m => MODEL_COLORS[m.name]),
    tooltip: { ...chartBase().tooltip, trigger: 'item',
      formatter: (p) => {
        const m = MODEL_PERF.find(x => x.name === p.name);
        return `<b>${m.full}</b><br/>ROC ${m.roc} · PR ${m.pr} · Brier ${m.brier}<br/>召回 ${m.recall} · 精确 ${m.precision}`;
      }
    },
    legend: { show: false },
    radar: {
      indicator: [
        { name: 'ROC-AUC', max: 100 }, { name: 'PR-AUC', max: 100 },
        { name: '校准(Brier反向)', max: 100 }, { name: '召回率', max: 100 }, { name: '精确率', max: 100 },
      ],
      center: ['50%', '54%'], radius: '66%',
      axisName: { color: PALETTE.ink, fontSize: 11.5, fontWeight: 600 },
      splitLine: { lineStyle: { color: PALETTE.line } },
      splitArea: { areaStyle: { color: ['#fff', '#fafcfe'] } },
      axisLine: { lineStyle: { color: PALETTE.line } },
    },
    series: [{
      type: 'radar', symbolSize: 5,
      data: ms.map(m => ({
        name: m.name,
        value: [
          normalize(m.roc, 0.6, 0.8), normalize(m.pr, 0.1, 0.3),
          normalize(m.brier, 0.07, 0.17, true), normalize(m.recall, 0.2, 0.6), normalize(m.precision, 0.1, 0.4),
        ],
        lineStyle: { width: 2, color: MODEL_COLORS[m.name] },
        itemStyle: { color: MODEL_COLORS[m.name] },
        areaStyle: { opacity: ms.length > 3 ? 0.06 : 0.13, color: MODEL_COLORS[m.name] },
      })),
    }],
  };
}
function renderRadar() { return initChart($('#radarChart'), buildRadarOption()); }

/* ---- 消融对比 ---- */
function renderAblation() {
  const ms = MODEL_PERF.filter(m => m.type !== 'baseline');
  return initChart($('#ablationChart'), {
    tooltip: { ...chartBase().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: ps => `<b>${ps[0].axisValue}</b><br/>` + ps.map(p => `${p.marker} ${p.seriesName}: <b>${p.value}</b>`).join('<br/>') },
    legend: { top: 0, textStyle: { color: PALETTE.inkLight, fontSize: 11 }, itemWidth: 14, itemHeight: 8 },
    grid: { left: 16, right: 20, top: 40, bottom: 60, containLabel: true },
    xAxis: { type: 'category', data: ms.map(m => m.short), axisLabel: { color: PALETTE.ink, fontSize: 10.5, interval: 0, rotate: 18 }, axisLine: { lineStyle: { color: PALETTE.line } } },
    yAxis: { type: 'value', min: 0.6, max: 0.8, splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    series: [
      { name: 'ROC-AUC', type: 'bar', data: ms.map(m => m.roc), barWidth: 18,
        itemStyle: { color: p => MODEL_COLORS[MODEL_PERF.find(x => x.short === ms[p.dataIndex].short).name], borderRadius: [4,4,0,0] },
        label: { show: true, position: 'top', fontSize: 9.5, color: PALETTE.inkLight, formatter: p => p.value } },
      { name: 'PR-AUC', type: 'bar', data: ms.map(m => m.pr), barWidth: 18,
        itemStyle: { color: p => { const c = MODEL_COLORS[MODEL_PERF.find(x => x.short === ms[p.dataIndex].short).name]; return c === '#14395b' ? '#2a9d8f' : '#8fc9c0'; }, borderRadius: [4,4,0,0] },
        label: { show: true, position: 'top', fontSize: 9.5, color: PALETTE.inkLight, formatter: p => p.value } },
    ],
  });
}

/* ---- ROC vs PR 散点（基线反超） ---- */
function renderScatter() {
  const data = MODEL_PERF.map(m => ({
    name: m.short, value: [m.roc, m.pr, m.brier], full: m.full, type: m.type,
    itemStyle: { color: MODEL_COLORS[m.name], opacity: m.type === 'baseline' ? 1 : 0.85,
      borderColor: m.type === 'baseline' ? PALETTE.high : '#fff', borderWidth: m.type === 'baseline' ? 2.5 : 1 },
    symbolSize: m.type === 'baseline' ? 24 : 18,
  }));
  return initChart($('#rocPrScatter'), {
    tooltip: { ...chartBase().tooltip, formatter: p => `<b>${p.data.full}</b><br/>ROC ${p.value[0]} · PR ${p.value[1]}<br/>Brier ${p.value[2]}` },
    grid: { left: 46, right: 24, top: 26, bottom: 44 },
    xAxis: { type: 'value', name: 'ROC-AUC', min: 0.62, max: 0.79, nameLocation: 'middle', nameGap: 26,
      nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 }, splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    yAxis: { type: 'value', name: 'PR-AUC', min: 0.1, max: 0.32, nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    series: [
      { type: 'scatter', data, label: { show: true, position: 'top', formatter: p => p.name, fontSize: 10, color: PALETTE.ink } },
      { type: 'line', data: [[0.64, 0.085], [0.79, 0.085]], symbol: 'none', lineStyle: { color: PALETTE.high, type: 'dashed', width: 1 },
        tooltip: { show: false }, silent: true },
    ],
    graphic: [{ type: 'text', right: 28, top: 34, style: { text: '虚线 = PR-AUC 基线 0.085', fill: PALETTE.high, fontSize: 10 } }],
  });
}

/* ---- 精确率—召回率权衡 ---- */
function renderPRRecall() {
  const ms = MODEL_PERF;
  return initChart($('#prRecallChart'), {
    tooltip: { ...chartBase().tooltip, trigger: 'item',
      formatter: p => `<b>${p.data.full}</b><br/>召回率 ${p.value[0]} · 精确率 ${p.value[1]}<br/>阈值 τ=${p.data.tau}` },
    legend: { show: false },
    grid: { left: 46, right: 26, top: 26, bottom: 44 },
    xAxis: { type: 'value', name: '召回率 Recall', min: 0, max: 0.62, nameLocation: 'middle', nameGap: 26,
      nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 }, splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10, formatter: v => (v * 100).toFixed(0) + '%' } },
    yAxis: { type: 'value', name: '精确率 Precision', min: 0.1, max: 0.42, nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10, formatter: v => (v * 100).toFixed(0) + '%' } },
    series: [{
      type: 'scatter', symbolSize: 18,
      data: ms.map(m => ({ name: m.short, full: m.full, tau: m.tau, value: [m.recall, m.precision],
        itemStyle: { color: MODEL_COLORS[m.name], borderColor: '#fff', borderWidth: 1.5 },
        label: { show: true, position: 'right', formatter: `${m.short} τ${m.tau}`, fontSize: 9.5, color: PALETTE.inkLight } })),
      markArea: { silent: true, itemStyle: { color: 'rgba(42,157,143,.06)' },
        data: [[{ xAxis: 0.5, yAxis: 0.1, name: '低漏报区（召回>50%）' }, { xAxis: 0.62, yAxis: 0.25 }]] },
    }],
  });
}

/* ---- 性能表排序 ---- */
function renderPerfTable() {
  const sorted = [...MODEL_PERF].sort((a, b) => {
    const k = perfSort.key;
    if (k === 'name') return a.name.localeCompare(b.name) * perfSort.dir;
    return (a[k] - b[k]) * perfSort.dir;
  });
  $('#perfDt tbody').innerHTML = sorted.map(m => `
    <tr><td class="hl">${m.short}</td><td class="num">${m.roc}</td><td class="num">${m.pr}</td>
    <td class="num">${m.brier}</td><td class="num">${m.recall}</td><td class="num">${m.precision}</td></tr>`).join('');
  $$('#perfDt thead th').forEach(th => {
    th.onclick = () => {
      const k = th.dataset.k;
      perfSort.dir = perfSort.key === k ? -perfSort.dir : -1;
      perfSort.key = k;
      renderPerfTable();
    };
  });
}

/* ---- 风险—脆弱性气泡 ---- */
function renderBubble() {
  const d = HIGH_RISK_STPUS;
  // 有完整评分排名的用排名；无的给一个PLACEHOLDER靠下位置
  const data = d.map(s => {
    const hasScore = s.scoreRank != null;
    const sviRank = s.sviRank != null ? s.sviRank : 105;
    const yRank = hasScore ? s.scoreRank : 26 + s.order;
    const pop = s.pop != null ? s.pop : 8000;
    return {
      name: s.id,
      value: [sviRank, yRank, pop],
      hasScore, svi: s.svi, pop: s.pop, score: s.score,
      itemStyle: {
        color: hasScore ? PALETTE.high : '#b9c6d2',
        opacity: hasScore ? 0.85 : 0.5,
        borderColor: hasScore ? '#fff' : '#8fa3b5',
        borderWidth: hasScore ? 2 : 1,
        borderType: hasScore ? 'solid' : 'dashed',
      },
      symbolSize: Math.max(18, Math.min(70, Math.sqrt(pop) / 6)),
      label: { show: true, position: 'top', formatter: s.id.replace('STPU ', '#'), fontSize: 10.5, color: PALETTE.ink, fontWeight: 700 },
    };
  });
  return initChart($('#riskBubble'), {
    tooltip: { ...chartBase().tooltip, formatter: p => {
      const d = p.data;
      return `<b>${d.name}</b><br/>脆弱排名 ${d.value[0] === 105 ? '待补充' : d.value[0]}/211${d.svi ? ' (SVI ' + d.svi + ')' : ''}<br/>评分排名 ${d.hasScore ? d.value[1] : '待补充'}${d.score ? ' (' + d.score + ')' : ''}<br/>常住人口 ${d.pop ? d.pop.toLocaleString() : '待补充'}`;
    } },
    grid: { left: 62, right: 40, top: 30, bottom: 54 },
    xAxis: { type: 'value', name: '社会脆弱性排名（← 越靠前越脆弱）', min: 0, max: 211, inverse: true,
      nameLocation: 'middle', nameGap: 30, nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    yAxis: { type: 'value', name: '测试期评分排名（↑ 越靠上评分越高）', min: 0, max: 30, inverse: true,
      nameTextStyle: { color: PALETTE.inkLight, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    series: [{
      type: 'scatter', data,
      markArea: { silent: true, itemStyle: { color: 'rgba(230,57,70,.07)' },
        data: [[{ xAxis: 0, yAxis: 0, name: '双高象限' }, { xAxis: 40, yAxis: 12 }]] },
      markLine: { silent: true, symbol: 'none', lineStyle: { color: PALETTE.teal, type: 'dashed', width: 1.2 },
        data: [{ xAxis: 40 }, { yAxis: 12 }] },
    }],
    graphic: [{ type: 'text', left: '12%', top: '16%', style: { text: '◤ 高脆弱 × 高评分\n    优先核查区', fill: PALETTE.high, fontSize: 12, fontWeight: 700, lineHeight: 18 } }],
  });
}

/* ---- 候选清单表 ---- */
function renderCandidates() {
  const q = ($('#listSearch').value || '').trim().toLowerCase();
  const active = $('#listFilter .active')?.dataset.f || 'all';
  let list = HIGH_RISK_STPUS.filter(s => {
    const matchQ = s.id.toLowerCase().includes(q);
    const complete = s.sviRank != null && s.pop != null;
    const matchF = active === 'all' || (active === 'data' && complete) || (active === 'pending' && !complete);
    return matchQ && matchF;
  });
  $('#candDt tbody').innerHTML = list.map(s => {
    const complete = s.sviRank != null && s.pop != null;
    const sviBar = s.sviRank != null ? `<span class="num">${s.sviRank}</span><span class="mini-bar"><i style="width:${(1 - s.sviRank / 211) * 100}%;background:${PALETTE.high}"></i></span>` : '<span style="color:var(--ink-400)">待补充</span>';
    return `<tr><td><span class="rank-pill">${s.order}</span></td><td class="hl">${s.id}</td>
      <td class="num">${s.pop ? s.pop.toLocaleString() : '—'}</td>
      <td class="num">${s.svi != null ? s.svi : '—'}</td>
      <td>${sviBar}</td><td class="num">${s.score != null ? s.score : '—'}</td>
      <td class="num">${s.scoreRank != null ? s.scoreRank : '—'}</td>
      <td><span class="badge ${complete ? 'badge-low' : 'badge-mid'}">${complete ? '完整' : '待补充'}</span></td></tr>`;
  }).join('');
  $('#listEmpty').style.display = list.length ? 'none' : 'block';
}
function setupListControls() {
  $('#listSearch').addEventListener('input', renderCandidates);
  $$('#listFilter button').forEach(b => b.addEventListener('click', () => {
    $$('#listFilter button').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    renderCandidates();
  }));
}

/* ---- 归因桑基图 ---- */
function renderSankey() {
  const signals = FEATURE_ACTIONS;
  const nodes = [], links = [], nodeIndex = {};
  const addNode = (name, color, level) => {
    const key = `${level}_${name}`;
    if (!(key in nodeIndex)) { nodeIndex[key] = nodes.length; nodes.push({ name: key, label: name, itemStyle: { color }, level }); }
    return nodeIndex[key];
  };
  const colors = ['#14395b', '#2c6fa8', '#4a90c2', '#6fa8c9', '#9dc4dc', '#b9c6d2'];
  signals.forEach((f, i) => {
    const s = addNode(f.signal, colors[i % colors.length], 0);
    const m = addNode(f.meaning.slice(0, 12) + (f.meaning.length > 12 ? '…' : ''), '#4a90c2', 1);
    const a = addNode(f.action.slice(0, 12) + (f.action.length > 12 ? '…' : ''), '#2a9d8f', 2);
    links.push({ source: s, target: m, value: 1 });
    links.push({ source: m, target: a, value: 1 });
  });
  return initChart($('#sankeyChart'), {
    tooltip: { ...chartBase().tooltip, formatter: p => {
      if (p.dataType === 'edge') {
        const src = nodes[p.data.source].label, tgt = nodes[p.data.target].label;
        return `<b>${esc(src)}</b> → <b>${esc(tgt)}</b>`;
      }
      const d = p.data;
      const orig = signals.find(f => f.signal === d.label) || signals.find(f => f.meaning.startsWith(d.label.slice(0, 8))) || signals.find(f => f.action.startsWith(d.label.slice(0, 8)));
      return `<b>${esc(d.label)}</b>` + (orig ? `<br/>${esc(d.level === 0 ? orig.signal : d.level === 1 ? orig.meaning : orig.action)}` : '');
    } },
    series: [{
      type: 'sankey', left: 14, right: 130, top: 16, bottom: 16,
      data: nodes, links, nodeWidth: 16, nodeGap: 10,
      emphasis: { focus: 'adjacency' },
      label: { color: PALETTE.ink, fontSize: 10.5, formatter: p => p.data.label },
      lineStyle: { color: 'gradient', opacity: 0.32, curveness: 0.5 },
      itemStyle: { borderWidth: 0, borderRadius: 3 },
      levels: [
        { depth: 0, itemStyle: { color: '#14395b' } },
        { depth: 1, itemStyle: { color: '#4a90c2' } },
        { depth: 2, itemStyle: { color: '#2a9d8f' } },
      ],
    }],
  });
}

/* ---- 三级预警交互 ---- */
function renderWarnTabs() {
  $('#warnTabs').innerHTML = WARNING_LEVELS.map(w => `
    <button class="warn-btn" data-lv="${w.level}" style="--wc:${w.color}">
      <div class="wn"><span class="dot"></span>${w.name}</div>
      <div style="font-size:11.5px;color:var(--ink-400);margin-top:6px">点击查看触发与行动 →</div>
    </button>`).join('');
  const show = (lv) => {
    const w = WARNING_LEVELS.find(x => x.level === lv);
    $$('#warnTabs .warn-btn').forEach(b => b.classList.toggle('active', +b.dataset.lv === lv));
    $('#warnDetail').style.background = `${w.color}0d`;
    $('#warnDetail').style.borderLeft = `4px solid ${w.color}`;
    $('#warnDetail').innerHTML = `
      <div class="wd-block"><div class="wd-label" style="color:${w.color}">建议触发条件</div><div class="wd-text">${w.trigger}</div></div>
      <div class="wd-block"><div class="wd-label" style="color:${w.color}">建议行动</div><div class="wd-text">${w.action}</div></div>
      <div class="wd-block"><div class="wd-label" style="color:${w.color}">主责 / 协作部门</div><div class="wd-text">${w.dept}</div></div>`;
  };
  $$('#warnTabs .warn-btn').forEach(b => b.addEventListener('click', () => show(+b.dataset.lv)));
  show(1);
}

/* ---- 部门协同网络 ---- */
function renderDeptNetwork() {
  const depts = DEPARTMENTS;
  const colors = depts.map(d => d.color);
  const nodes = [
    { name: '社区风险研判', x: 300, y: 150, symbolSize: 66, itemStyle: { color: '#14395b' }, label: { fontSize: 12, fontWeight: 700 } },
    ...depts.map((d, i) => {
      const ang = (i / depts.length) * Math.PI * 2 - Math.PI / 2;
      return { name: d.name, x: 300 + Math.cos(ang) * 175, y: 150 + Math.sin(ang) * 120,
        symbolSize: 46, itemStyle: { color: d.color }, label: { fontSize: 12, fontWeight: 700 } };
    }),
  ];
  const links = depts.map(d => ({ source: '社区风险研判', target: d.name,
    lineStyle: { color: d.color, width: 2, curveness: 0.1 } }));
  return initChart($('#deptNetwork'), {
    tooltip: { ...chartBase().tooltip, formatter: p => {
      if (p.dataType === 'edge') return `<b>${p.data.source}</b> → <b>${p.data.target}</b>`;
      const d = depts.find(x => x.name === p.name);
      return d ? `<b>${d.name}</b><br/>${d.role}` : `<b>社区风险研判</b><br/>跨部门决策支持核心`;
    } },
    series: [{
      type: 'graph', layout: 'none', coordinateSystem: null,
      data: nodes, links, roam: false, edgeSymbol: ['none', 'arrow'],
      edgeSymbolSize: [0, 9], label: { show: true, position: 'bottom', color: PALETTE.ink, distance: 6 },
      emphasis: { focus: 'adjacency', scale: 1.08 },
      lineStyle: { opacity: 0.55 },
    }],
  });
}

/* ---- 闭环流程 ---- */
function renderLoopChart() {
  return initChart($('#loopChart'), {
    tooltip: { ...chartBase().tooltip },
    series: [{
      type: 'funnel', top: 20, bottom: 20, left: '12%', width: '76%',
      min: 0, max: 100, minSize: '42%', maxSize: '100%', gap: 6,
      sort: 'none', label: { show: true, position: 'inside', color: '#fff', fontSize: 12, fontWeight: 700,
        formatter: p => p.name },
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      data: [
        { name: '常态更新 · 数据维护', value: 100, itemStyle: { color: '#14395b' } },
        { name: '雨前研判 · 会商预置', value: 88, itemStyle: { color: '#2c6fa8' } },
        { name: '雨中响应 · 巡查处置', value: 75, itemStyle: { color: '#e89a3c' } },
        { name: '雨后复盘 · 迭代阈值', value: 62, itemStyle: { color: '#2a9d8f' } },
      ],
    }],
    graphic: [{ type: 'text', left: 'center', bottom: 6, style: { text: '各环节全程留痕 · 可追溯复核', fill: PALETTE.inkLight, fontSize: 11 } }],
  });
}

/* ---- 地图 tab ---- */
const MAPS = [
  { name: '图4-1 历史点位', src: 'assets/fig4-1-history-points.webp',
    cap: '2014–2023 年 6 起可核证事件、36 处报道地点；蓝点按事件次数分 1/2/3 级，红叉为水浸黑点，橙三角为沿海低洼住宅区。仅记录已上报、可核证位置，非未来风险预测图。' },
  { name: '图4-2 核密度', src: 'assets/fig4-2-kde.webp',
    cap: '核密度按事件次数加权（6 起事件 54 次归因）。个案向北区、元朗、屯门新界北部河网区与九龙、港岛东密集城区聚集。反映历史聚集程度，非未来受淹概率。' },
  { name: '图4-3 模型预测', src: 'assets/fig4-3-prediction.webp',
    cap: '(a) 事件日平均风险 (b) 非事件日平均风险 (c) 差值＝模型对降雨的响应强度。高分值捕捉到地形与排水的固有易涝差异，而非单纯跟随降雨。全部为弱监督相对排序，非真实水浸概率。' },
];
function renderMapTabs() {
  $('#mapTabs').innerHTML = MAPS.map((m, i) => `<button class="map-tab ${i === 0 ? 'active' : ''}" data-i="${i}">${m.name}</button>`).join('');
  const show = (i) => {
    $$('#mapTabs .map-tab').forEach(b => b.classList.toggle('active', +b.dataset.i === i));
    $('#mapImg').src = MAPS[i].src;
    $('#mapCap').textContent = MAPS[i].cap;
  };
  $$('#mapTabs .map-tab').forEach(b => b.addEventListener('click', () => show(+b.dataset.i)));
  show(0);
  $('#mapImg').addEventListener('click', () => { $('#lbImg').src = $('#mapImg').src; $('#lightbox').classList.add('open'); });
  $('#lbClose').addEventListener('click', () => $('#lightbox').classList.remove('open'));
  $('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') $('#lightbox').classList.remove('open'); });
}

/* ---- 侧栏高亮（只处理 # 锚点，页面跳转链接不参与） ---- */
function setupSidebar() {
  const links = $$('.side-link');
  const secs = links
    .map(a => (a.getAttribute('href') || '').split('?')[0])
    .filter(h => h.startsWith('#') && h.length > 1)
    .map(h => { try { return $(h); } catch (e) { return null; } })
    .filter(Boolean);
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => {
    es.forEach(en => {
      if (en.isIntersecting) links.forEach(a => a.classList.toggle('active', (a.getAttribute('href') || '').split('?')[0] === '#' + en.target.id));
    });
  }, { rootMargin: '-15% 0px -75% 0px' });
  secs.forEach(s => io.observe(s));
}

/* ---- 重置 ---- */
function resetAll() {
  selectedModels = new Set(['XGBoost 主模型', '去潮位', '逻辑回归基线']);
  $$('#modelChecks .chk').forEach(c => {
    const on = selectedModels.has(c.dataset.m);
    c.classList.toggle('on', on); c.classList.toggle('off', !on);
  });
  radarChart.setOption(buildRadarOption());
  $('#listSearch').value = '';
  $$('#listFilter button').forEach((b, i) => b.classList.toggle('active', i === 0));
  perfSort = { key: 'roc', dir: -1 };
  renderPerfTable();
  renderCandidates();
}

// 初始化列表控件（DOMContentLoaded 内补充调用）
document.addEventListener('DOMContentLoaded', setupListControls);
