/* ============================================================
 * 叙事页渲染逻辑
 * ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initCommon();
  renderKPIs();
  renderRainChart();
  renderGaps();
  renderComponents();
  renderDimensions();
  renderBoundaries();
  renderPipeline();
  renderSources();
  renderSamples();
  renderVarGroups();
  renderPerfChart();
  renderPerfTable();
  renderCalib();
  renderFindings();
  renderValidation();
  renderFA();
  renderTiers();
  renderSTPU();
  renderInsight();
  renderPopChart();
  renderBlackspots();
  renderWarnings();
  renderDepartments();
  renderLoop();
  renderOutputTiers();
  renderConstraints();
  renderPolicies();
  renderConclusions();
  renderLimitsOutlook();
});

/* ---- 关键数字 ---- */
function renderKPIs() {
  $('#kpiGrid').innerHTML = KEY_NUMBERS.map(k => `
    <div class="kpi-item">
      <div class="kpi-num"><span class="counter" data-count="${k.value}">0</span><span class="suf">${k.suffix}</span></div>
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-note">${k.note}</div>
    </div>`).join('');
}

/* ---- 雨量/警告趋势 ---- */
function renderRainChart() {
  const rt = RAINFALL_TREND;
  initChart($('#rainChart'), {
    tooltip: { ...chartBase().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (ps) => {
        const y = ps[0].axisValue;
        let s = `<b>${y}</b><br/>`;
        ps.forEach(p => { s += `${p.marker} ${p.seriesName}: <b>${p.value == null ? '—' : p.value + (p.seriesName.includes('雨量') ? ' mm' : ' 次')}</b><br/>`; });
        s += `<span style="opacity:.75;font-size:11px">${RAINFALL_TREND.notes[y] || ''}</span>`;
        return s;
      }
    },
    legend: { top: 0, textStyle: { color: PALETTE.inkLight, fontSize: 11.5 }, itemWidth: 14, itemHeight: 8 },
    grid: { left: 20, right: 20, top: 42, bottom: 10, containLabel: true },
    xAxis: { type: 'category', data: rt.years, axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false }, axisLabel: { color: PALETTE.ink, fontSize: 13, fontWeight: 700, margin: 12 } },
    yAxis: [
      { type: 'value', name: '年雨量 mm', nameTextStyle: { color: PALETTE.inkLight, fontSize: 10 }, min: 2000, max: 2700,
        splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
      { type: 'value', name: '警告次数', nameTextStyle: { color: PALETTE.inkLight, fontSize: 10 }, min: 0, max: 20,
        splitLine: { show: false }, axisLabel: { color: PALETTE.inkLight, fontSize: 10 } },
    ],
    series: [
      { name: '年雨量(mm)', type: 'bar', data: rt.annualRain, barWidth: 52,
        itemStyle: { borderRadius: [8, 8, 0, 0],
          color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [{ offset: 0, color: '#8ec0e8' }, { offset: 1, color: '#3d7cb0' }] } },
        label: { show: true, position: 'top', color: PALETTE.ink, fontWeight: 700, fontSize: 11.5,
          formatter: p => p.value == null ? '仅至6月' : p.value },
        markLine: { silent: true, symbol: 'none', label: { formatter: '常年值 2431', color: PALETTE.teal, fontSize: 10, position: 'insideEndTop' },
          lineStyle: { color: PALETTE.teal, type: 'dashed', width: 1.5 }, data: [{ yAxis: rt.normal }] } },
      { name: '红色警告(次)', type: 'line', yAxisIndex: 1, data: rt.redWarnings, smooth: 0.45, symbol: 'circle', symbolSize: 10,
        lineStyle: { color: PALETTE.mid, width: 3 }, itemStyle: { color: PALETTE.mid, borderColor: '#fff', borderWidth: 2 },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: 'rgba(232,154,60,.30)' }, { offset: 1, color: 'rgba(232,154,60,0)' }] } },
        label: { show: true, position: 'top', distance: 8, color: '#b06a12', fontWeight: 700, fontSize: 11,
          formatter: p => p.value == null ? '' : p.value + ' 次' } },
      { name: '黑色警告(次)', type: 'line', yAxisIndex: 1, data: rt.blackWarnings, smooth: 0.45, symbol: 'circle', symbolSize: 10,
        lineStyle: { color: PALETTE.high, width: 3 }, itemStyle: { color: PALETTE.high, borderColor: '#fff', borderWidth: 2 },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: 'rgba(230,57,70,.26)' }, { offset: 1, color: 'rgba(230,57,70,0)' }] } },
        label: { show: true, position: 'bottom', distance: 8, color: '#b02330', fontWeight: 700, fontSize: 11,
          formatter: p => p.value == null ? '' : p.value + ' 次' } },
    ],
  });
}

/* ---- 三大缺口 ---- */
function renderGaps() {
  $('#gapGrid').innerHTML = GAPS.map(g => `
    <div class="card gap-card reveal">
      <div class="gap-no">${g.no}</div>
      <h3><span class="idx">${g.no}</span>${g.title}</h3>
      <p>${g.desc}</p>
      <div class="gap-evidence">${g.evidence}</div>
    </div>`).join('');
  // 新增的 reveal 需要补观察
  setupReveal();
}

/* ---- 风险三分量 ---- */
function renderComponents() {
  $('#compGrid').innerHTML = RISK_COMPONENTS.map(c => `
    <div class="card comp-card">
      <div class="comp-icon" style="background:${c.color}">${c.icon === 'rain' ? '≋' : c.icon === 'people' ? '♧' : '✚'}</div>
      <div class="comp-name" style="color:${c.color}">${c.name}</div>
      <div class="comp-desc">${c.desc}</div>
    </div>`).join('');
}

/* ---- 四维度 ---- */
function renderDimensions() {
  $('#dimBox').innerHTML = FRAMEWORK_DIMS.map(d => `
    <div class="dim-row">
      <div class="dim-name">${d.dim}</div>
      <div class="dim-from">${d.from}</div>
      <div class="dim-arrow">→</div>
      <div class="dim-to">${d.to}</div>
      <div class="dim-detail">${d.detail}</div>
    </div>`).join('');
}

/* ---- 方法边界 ---- */
function renderBoundaries() {
  $('#boundaryBox').innerHTML = METHOD_BOUNDARIES.map((b, i) => `
    <div class="boundary-item"><span class="bi">${i + 1}</span><p>${b}</p></div>`).join('');
}

/* ---- 技术路线 ---- */
function renderPipeline() {
  $('#pipelineBox').innerHTML = PIPELINE.map(p => `
    <div class="pipe-step">
      <div class="pipe-circle">${p.step}</div>
      <div class="pipe-name">${p.name}</div>
      <div class="pipe-io">
        <b>输入</b>${p.input}
        <b style="margin-top:6px">产出</b>${p.output}
        <span class="tools">${p.tools}</span>
      </div>
    </div>`).join('');
}

/* ---- 数据来源 ---- */
function renderSources() {
  $('#sourceTable tbody').innerHTML = DATA_SOURCES.map(d => `
    <tr><td class="hl">${d.cat}</td><td>${d.src}</td><td>${d.use}<div style="font-size:11px;color:var(--ink-400);margin-top:3px">${d.content}</div></td></tr>`).join('');
}

/* ---- 样本 ---- */
function renderSamples() {
  $('#sampleGrid').innerHTML = SAMPLES.map(s => `
    <div class="card sample-card">
      <div class="sample-val">${s.value}</div>
      <div class="sample-label">${s.label}</div>
      <div class="sample-sub">${s.sub}</div>
    </div>`).join('');
}

/* ---- 变量组 ---- */
function renderVarGroups() {
  $('#varGrid').innerHTML = VARIABLE_GROUPS.map(g => `
    <div class="vargroup" style="border-color:${g.color}">
      <h4><span>${g.group}</span><span class="badge ${g.enterModel ? 'badge-blue' : 'badge-low'}">${g.enterModel ? '进入模型' : '不进模型'}</span></h4>
      <ul class="vlist">${g.vars.map(v => `<li style="color:${g.color}"><span style="color:var(--ink-700)">${v.name}</span><em>${v.meaning}</em></li>`).join('')}</ul>
    </div>`).join('');
}

/* ---- 模型性能图：条形 = ROC 排序能力，菱形 = PR 稀疏正样本能力，虚线 = 基线 ---- */
function renderPerfChart() {
  const models = MODEL_PERF;
  const rocBar = (m) => {
    const on = m.type === 'main';
    return {
      value: m.roc,
      itemStyle: {
        borderRadius: [0, 7, 7, 0],
        opacity: on ? 1 : (m.type === 'baseline' ? 0.9 : 0.42),
        color: on
          ? { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#2c6fa8' }, { offset: 1, color: '#17456e' }] }
          : '#a9c3d8',
      },
    };
  };
  initChart($('#perfChart'), {
    tooltip: { ...chartBase().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (ps) => {
        const m = models[models.length - 1 - ps[0].dataIndex];
        return `<b>${m.full}</b><br/>ROC-AUC <b>${m.roc}</b>　PR-AUC <b>${m.pr}</b><br/>Brier <b>${m.brier}</b>　召回/精确 <b>${m.recall}/${m.precision}</b><br/>τ=${m.tau}`;
      }
    },
    legend: { top: 0, textStyle: { color: PALETTE.inkLight, fontSize: 12 }, itemWidth: 14, itemHeight: 9 },
    grid: { left: 20, right: 74, top: 46, bottom: 34, containLabel: true },
    xAxis: { type: 'value', min: 0, max: 0.8, interval: 0.1,
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } },
      axisLabel: { color: PALETTE.inkLight, fontSize: 11, formatter: v => v.toFixed(1) } },
    yAxis: { type: 'category', data: models.map(m => m.short).reverse(),
      axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false },
      axisLabel: { color: PALETTE.ink, fontSize: 12, fontWeight: 600 } },
    series: [
      { name: 'ROC-AUC', type: 'bar', barWidth: 15,
        data: models.map(rocBar).reverse(),
        label: { show: true, position: 'right', color: PALETTE.navy, fontWeight: 800, fontSize: 11, formatter: p => p.value.toFixed(3) },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 0.5 }],
          lineStyle: { color: '#9db3c6', type: 'dashed', width: 1.2 },
          label: { show: false } } },
      { name: 'PR-AUC', type: 'scatter', symbol: 'diamond', symbolSize: 14,
        data: models.map(m => ({
          value: m.pr,
          itemStyle: { color: m.type === 'main' ? PALETTE.teal : '#f0b429', opacity: m.type === 'main' ? 1 : 0.62, borderColor: '#fff', borderWidth: 1.5 },
        })).reverse(),
        label: { show: true, position: 'bottom', distance: 7, color: PALETTE.inkLight, fontSize: 10, formatter: p => 'PR ' + p.value.toFixed(3) },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 0.085 }],
          lineStyle: { color: PALETTE.high, type: 'dashed', width: 1.2 },
          label: { show: false } } },
    ],
  });
}

/* ---- 性能表 ---- */
function renderPerfTable() {
  $('#perfTable tbody').innerHTML = MODEL_PERF.map(m => {
    const tag = m.type === 'main' ? '<span class="badge badge-blue">主模型</span>' : m.type === 'baseline' ? '<span class="badge badge-mid">基线</span>' : '<span class="badge badge-low">消融</span>';
    const hi = m.name === '逻辑回归基线' ? ' style="background:#fffbf2"' : m.type === 'main' ? ' style="background:#f2f8fc"' : '';
    return `<tr${hi}><td><div class="hl">${m.full}</div><div style="margin-top:4px">${tag}</div></td>
      <td class="num hl">${m.roc}</td><td class="num hl">${m.pr}</td><td class="num">${m.brier}</td>
      <td class="num">${m.recall} / ${m.precision}</td><td class="num">${m.tau}</td></tr>`;
  }).join('');
}

/* ---- 校准说明 ---- */
function renderCalib() {
  $('#calibNote').innerHTML = `<b>Brier 分数 ${CALIBRATION.brier}</b> 高于常数阳性率参考值 ${CALIBRATION.reference}，不足以说明概率校准效果良好。${CALIBRATION.text}`;
}

/* ---- 四点发现 ---- */
function renderFindings() {
  $('#findingsBox').innerHTML = FINDINGS.map(f => `
    <div class="find-card" style="border:1px solid var(--line-soft);border-radius:10px;margin-bottom:12px">
      <div class="find-top"><div class="find-no">${f.no}</div><span class="badge badge-blue">${f.tag}</span></div>
      <h4>${f.title}</h4><p>${f.desc}</p>
    </div>`).join('');
}

/* ---- 验证说明 ---- */
function renderValidation() {
  $('#valBox').innerHTML = VALIDATION_NOTES.map((v, i) => `
    <div class="boundary-item"><span class="bi">${i + 1}</span><p>${v}</p></div>`).join('');
}

/* ---- 归因链条 ---- */
function renderFA() {
  $('#faBox').innerHTML = FEATURE_ACTIONS.map(f => {
    const cls = f.level === 'high' ? 'badge-high' : f.level === 'mid' ? 'badge-mid' : f.level === 'low' ? 'badge-low' : 'badge-blue';
    return `<div class="fa-row">
      <div class="fa-box fa-signal"><span class="badge ${cls}" style="background:rgba(255,255,255,.15);color:#fff">${f.level === 'none' ? '外部' : '信号'}</span><br/>${f.signal}</div>
      <div class="fa-arrow">→</div>
      <div class="fa-box fa-meaning">${f.meaning}</div>
      <div class="fa-arrow">→</div>
      <div class="fa-box fa-action">${f.action}</div>
    </div>`;
  }).join('');
}

/* ---- 风险分级 ---- */
function renderTiers() {
  $('#tierGrid').innerHTML = RISK_TIERS.map(t => `
    <div class="card card-pad reveal" style="border-top:4px solid ${t.color}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span style="font-weight:800;font-size:17px;color:${t.color}">${t.level}</span>
        <span class="badge" style="background:${t.color}18;color:${t.color}">${t.pct}</span>
      </div>
      <div style="font-size:13px;color:var(--ink-700);line-height:1.7">${t.action}</div>
    </div>`).join('');
  setupReveal();
}

/* ---- STPU 清单 ---- */
function renderSTPU() {
  $('#stpuTable tbody').innerHTML = HIGH_RISK_STPUS.map(s => {
    const svi = s.svi != null ? `${s.svi} <span style="color:var(--ink-400);font-size:11px">(${s.sviRank}/211)</span>` : '<span style="color:var(--ink-400)">待补充</span>';
    const score = s.score != null ? `${s.score} <span style="color:var(--ink-400);font-size:11px">(第${s.scoreRank})</span>` : '<span style="color:var(--ink-400)">评分降序</span>';
    const pop = s.pop != null ? s.pop.toLocaleString('en-US') : '<span style="color:var(--ink-400)">待补充</span>';
    return `<tr><td><span class="rank-pill">${s.order}</span></td><td class="hl">${s.id}</td><td class="num">${pop}</td><td class="num">${svi}</td><td class="num">${score}</td><td style="font-size:12px;color:var(--ink-500)">${s.note}</td></tr>`;
  }).join('');
}

/* ---- 洞察横幅 ---- */
function renderInsight() {
  $('#insightBox').innerHTML = `<h4>${SCORE_VS_POP.insight}</h4><p>${SCORE_VS_POP.desc}</p>`;
}

/* ---- 评分 vs 人口：横条 + 全港均值参考线，一眼看出"高分小区人并不多" ---- */
function renderPopChart() {
  const d = SCORE_VS_POP.data;
  const HK_AVG = 35133; // 2021 普查全港 7,413,070 人 ÷ 211 个小区
  const sviOf = { 'STPU 115': 1.170, 'STPU 217': 0.700, 'STPU 211': 0.815 };
  initChart($('#popChart'), {
    tooltip: { ...chartBase().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (ps) => {
        const r = d[d.length - 1 - ps[0].dataIndex];
        return `<b>${r.id}</b>（评分第 ${r.scoreRank}）<br/>常住人口 <b>${r.pop.toLocaleString()}</b> 人<br/>SVI（社会脆弱性）<b>${sviOf[r.id] ?? '—'}</b><br/>全港小区均值 <b>≈ 35,133</b> 人`;
      }
    },
    grid: { left: 20, right: 86, top: 18, bottom: 12, containLabel: true },
    xAxis: { type: 'value', min: 0, max: 40000,
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } },
      axisLabel: { color: PALETTE.inkLight, fontSize: 10.5, formatter: v => (v / 10000) ? (v / 10000) + '万' : 0 } },
    yAxis: { type: 'category', data: d.map(x => x.id).reverse(),
      axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false },
      axisLabel: { color: PALETTE.ink, fontSize: 12.5, fontWeight: 700 } },
    series: [
      { name: '常住人口', type: 'bar', data: d.map(x => ({
          value: x.pop,
          itemStyle: {
            borderRadius: [0, 8, 8, 0],
            color: (sviOf[x.id] ?? 0) >= 1
              ? { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#e88d94' }, { offset: 1, color: '#d8555f' }] }
              : { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#8ec0e8' }, { offset: 1, color: '#3d7cb0' }] },
          },
        })).reverse(), barWidth: 26,
        label: { show: true, position: 'right', color: PALETTE.ink, fontWeight: 800, fontSize: 12.5,
          formatter: p => p.value.toLocaleString() + ' 人' },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: HK_AVG }],
          lineStyle: { color: PALETTE.mid, type: 'dashed', width: 1.6 },
          label: { show: false } } },
    ],
  });
  /* 备注色点：红=高脆弱(Q4) 蓝=中低 */
  const note = $('#popChartNote');
  if (note) {
    note.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#d8555f;vertical-align:-1px"></span> SVI≥1（全港前 8）　<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#3d7cb0;vertical-align:-1px"></span> SVI&lt;1　<span style="display:inline-block;width:14px;border-top:2px dashed #e89a3c;vertical-align:3px"></span> 橙色虚线 = 全港小区均值 ≈ 3.5 万人（2021 普查人口 ÷ 211 个小区）`;
  }
}

/* ---- 黑点清单 ---- */
function renderBlackspots() {
  $('#blackTable tbody').innerHTML = BLACKSPOTS.map(b => `
    <tr><td><span class="rank-pill">${b.order}</span></td>
    <td><div class="hl">${b.name}</div><div style="font-size:11px;color:var(--ink-400);margin-top:3px">非官方黑点登记</div></td>
    <td class="num">${b.stpu}</td>
    <td class="num">${b.risk}</td>
    <td style="font-size:12px">人口 ${b.pop}；65+ ${b.elderly}；SVI ${b.sviQ}</td>
    <td style="font-size:12px;color:var(--ink-500)">${b.status}</td></tr>`).join('');
}

/* ---- 三级预警 ---- */
function renderWarnings() {
  $('#warnGrid').innerHTML = WARNING_LEVELS.map(w => `
    <div class="warn-card reveal" style="border-top-color:${w.color}">
      <div class="warn-head"><div class="warn-lv" style="background:${w.color}">${w.level}</div><h4>${w.name}</h4></div>
      <div class="warn-block"><div class="lbl">建议触发条件</div><div class="val">${w.trigger}</div></div>
      <div class="warn-block"><div class="lbl">建议行动</div><div class="val">${w.action}</div></div>
      <div class="warn-block" style="margin-bottom:0"><div class="lbl">主责 / 协作</div><div class="val" style="font-size:12px;color:var(--ink-500)">${w.dept}</div></div>
    </div>`).join('');
  setupReveal();
}

/* ---- 部门卡 ---- */
function renderDepartments() {
  const icons = { tools: '⚙', heart: '✚', chat: '❝', cloud: '☁' };
  $('#deptGrid').innerHTML = DEPARTMENTS.map(d => `
    <div class="card dept-card reveal">
      <div class="dept-head">
        <div class="dept-icon" style="background:${d.color}">${icons[d.icon] || '◈'}</div>
        <div><h4>${d.name}</h4><div class="role">${d.role}</div></div>
      </div>
      <ul>${d.points.map(p => `<li>${p}</li>`).join('')}</ul>
      <div class="dept-bottom">◈ ${d.bottom}</div>
    </div>`).join('');
  setupReveal();
}

/* ---- 闭环 ---- */
function renderLoop() {
  $('#loopGrid').innerHTML = CLOSED_LOOP.map((l, i) => `
    <div class="card loop-card">
      <div class="loop-stage"><span class="n">${i + 1}</span>${l.stage}</div>
      <div class="loop-line"><b>输入 / 产品</b>${l.input}</div>
      <div class="loop-line"><b>主要动作</b>${l.action}</div>
      <div class="loop-trace">留痕：${l.trace}</div>
    </div>`).join('');
}

/* ---- 成果分层 ---- */
function renderOutputTiers() {
  $('#tierBox').innerHTML = OUTPUT_TIERS.map(t => `
    <div class="tier-row">
      <div class="tier-name" style="background:${t.color}">${t.tier}</div>
      <div class="tier-content">${t.content}</div>
      <div class="tier-caution">${t.caution}</div>
    </div>`).join('');
}

/* ---- 约束 ---- */
function renderConstraints() {
  const icons = { database: '▤', scale: '⚖', activity: '∿', users: '♧' };
  $('#constraintGrid').innerHTML = CONSTRAINTS.map(c => `
    <div class="card constraint-card reveal">
      <div class="constraint-head"><div class="constraint-icon" style="background:${c.color}">${icons[c.icon] || '◈'}</div><h4>${c.title}</h4></div>
      <ul>${c.points.map(p => `<li>${p}</li>`).join('')}</ul>
    </div>`).join('');
  setupReveal();
}

/* ---- 政策 ---- */
function renderPolicies() {
  $('#policyGrid').innerHTML = POLICIES.map(p => `
    <div class="card policy-card reveal" style="border-top-color:${p.color}">
      <div class="policy-no">POLICY ${p.no}</div>
      <h4>${p.title}</h4>
      <div class="policy-dir">${p.direction}</div>
      <div class="policy-owner">责任主体：${p.owner}</div>
      <ul>${p.points.map(x => `<li>${x}</li>`).join('')}</ul>
    </div>`).join('');
  setupReveal();
}

/* ---- 结论 ---- */
function renderConclusions() {
  $('#conclGrid').innerHTML = CONCLUSIONS.map((c, i) => `
    <div class="card concl-card"><div class="concl-n">${String(i + 1).padStart(2, '0')}</div><p>${c}</p></div>`).join('');
}

/* ---- 局限与展望 ---- */
function renderLimitsOutlook() {
  const li = (arr, color) => arr.map(x => `<li style="position:relative;padding:8px 0 8px 20px;font-size:13px;color:var(--ink-700);line-height:1.65;border-bottom:1px dashed var(--line-soft)"><span style="position:absolute;left:0;top:8px;color:${color};font-weight:900">${color === PALETTE.high ? '×' : '✓'}</span>${x}</li>`).join('');
  $('#limitBox').innerHTML = li(LIMITATIONS, PALETTE.high);
  $('#outlookBox').innerHTML = li(OUTLOOK, PALETTE.teal);
}
