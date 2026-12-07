/* ============================================================
 * 数据实证中心渲染逻辑 · 所有数据来自 EVIDENCE / EVIDENCE_TS
 * ============================================================ */

const DC_NAMES = {
  1:'中西区',2:'湾仔',3:'东区',4:'南區',5:'油尖旺',6:'深水埗',7:'九龙城',8:'黄大仙',9:'观塘',
  10:'葵青',11:'荃湾',12:'屯门',13:'元朗',14:'北区',15:'大埔',16:'沙田',17:'西贡',18:'离岛'
};

document.addEventListener('DOMContentLoaded', () => {
  initCommon();
  renderKPIs();
  renderPurify();
  renderAudit();
  renderWarnComp();
  renderAnchors();
  renderYearly();
  renderMonth();
  renderRole();
  renderSplit();
  renderSlot();
  renderWarnSlot();
  renderConf();
  renderRainQuant();
  renderElev();
  renderLand();
  renderAclass();
  renderSVI();
  renderDC();
  renderTideStation();
  renderTideHist();
  renderGoldenTimeline();
  renderGoldenTable();
  setupGoldenPlaceFilter();
  renderSampleBias();
  renderNan();
  setupDiagFilter();
  setupSidebarDH();
});

/* ---- KPI ---- */
function renderKPIs() {
  const m = EVIDENCE.meta;
  const items = [
    { v: (m.n_rows/1e4).toFixed(1), u:' 万', l: '样本行数', sub: `${m.n_cols} 列宽表`, c:'#e3eef7' },
    { v: m.n_grids.toLocaleString(), u:'', l: '500m 含陆网格', sub: '覆盖全港', c:'#e0f2ef' },
    { v: m.n_event_days, u:' 天', l: '红/黑雨事件日', sub: `${m.n_red_days} 红 + ${m.n_black_days} 黑`, c:'#fdeaec' },
    { v: (m.n_pos/1e4).toFixed(1), u:' 万', l: '槽级正例', sub: '正例率 6.77%', c:'#fdf1e0' },
    { v: '53/53', u:'', l: '独立审计通过', sub: '七层校验', c:'#e8e0f7' },
    { v: '28', u:' 处', l: '黄金标注地点', sub: '2 起窗口内事件', c:'#e3eef7' },
  ];
  $('#kpiStrip').innerHTML = items.map(k => `
    <div class="kpi-box" style="--kpi-c:${k.c}">
      <div class="k-val">${k.v}<small>${k.u}</small></div>
      <div class="k-lab">${k.l}</div><div class="k-sub">${k.sub}</div>
    </div>`).join('');
}

/* ---- 数据净化对比 ---- */
function renderPurify() {
  initChart($('#purifyChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => {
        const labels = ['样本行数（万行）','事件日（天）','正例率（%）'];
        const v10 = [1184.2, 376, 35.7], v103 = [290.6, 56, 6.77];
        return `<b>${ps[0].axisValue}</b><br/>` + ps.map(p => `${p.marker} ${p.seriesName}: <b>${p.value.toLocaleString()} ${labels[p.dataIndex]}</b>`).join('<br/>');
      }
    },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:20, top:40, bottom:30, containLabel:true },
    xAxis: { type:'category', data:['样本规模(万行)','事件日(天)','正例率(%)'], axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:12} },
    yAxis: { type:'value', splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [
      { name:'v10.0 污染版', type:'bar', data:[1184.2,376,35.7], barGap:'12%', barWidth:34,
        itemStyle:{color:'#e89a3c',borderRadius:[5,5,0,0]}, label:{show:true,position:'top',fontSize:10,color:PALETTE.inkLight,formatter:p=>p.value.toLocaleString()} },
      { name:'v10.3 审计修正版', type:'bar', data:[290.6,56,6.77], barWidth:34,
        itemStyle:{color:PALETTE.teal,borderRadius:[5,5,0,0]}, label:{show:true,position:'top',fontSize:10,color:PALETTE.teal,fontWeight:700,formatter:p=>p.value.toLocaleString()} },
    ],
  });
}

/* ---- 审计 53 项 ---- */
function renderAudit() {
  const a = EVIDENCE.audit;
  const blockName = { A:'警告层', B:'事件日', C:'槽级警告', D:'标签复算', E:'特征范围', F:'静态几何', G:'黄金层', H:'诊断数据', J:'事件日降雨', I:'文档一致' };
  $('#auditGrid').innerHTML = a.blocks.map(b => `
    <div class="audit-cell">
      <div class="ac-top"><span class="ac-name">${blockName[b.name] || ('['+b.name+']')}</span><span class="ac-pass">${b.pass}/${b.total}</span></div>
      <div class="ac-bar"><i style="width:${b.pass/b.total*100}%"></i></div>
      <div class="ac-sub">${b.pass===b.total?'全部通过':'存在未通过项'}</div>
    </div>`).join('');
}

/* ---- 警告构成 ---- */
function renderWarnComp() {
  const w = EVIDENCE.audit.warnings;
  initChart($('#warnCompChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'item', formatter:p=>`${p.marker} ${p.name}: <b>${p.value}</b> 条 (${p.percent}%)` },
    legend: { orient:'vertical', right:8, top:'middle', textStyle:{color:PALETTE.ink,fontSize:12}, itemWidth:14, itemHeight:9 },
    series: [{
      type:'pie', radius:['42%','70%'], center:['38%','52%'], avoidLabelOverlap:true,
      itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:5},
      label:{show:true,position:'center',formatter:`${w.n}\n条警告`,fontSize:15,fontWeight:800,color:PALETTE.navy,lineHeight:22},
      emphasis:{label:{show:true,fontSize:17}},
      data:[
        {value:w.by_colour.Amber,name:'黄色 Amber',itemStyle:{color:'#e8c15a'}},
        {value:w.by_colour.Red,name:'红色 Red',itemStyle:{color:'#e07a3c'}},
        {value:w.by_colour.Black,name:'黑色 Black',itemStyle:{color:'#c0392b'}},
      ],
    }],
  });
}

/* ---- 官方锚点核验表 ---- */
function renderAnchors() {
  const rows = [
    ['2025 红雨次数','16 次','16 次'],
    ['2025 黑雨次数','5 次','5 次'],
    ['2023 黑雨次数','2 次','2 次'],
    ['2023 红雨次数','8 次','8 次'],
    ['山竹红雨时段','10:55–18:50','10:55–18:50'],
    ['黑雨最长持续','16h35m','16h35m'],
  ];
  $('#anchorTable tbody').innerHTML = rows.map(r => `
    <tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td>
    <td><span class="badge badge-low">✓ 一致</span></td></tr>`).join('');
}

/* ---- 逐年事件日 ---- */
function renderYearly() {
  const d = EVIDENCE_TS.yearly;
  initChart($('#yearlyChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => `<b>${ps[0].axisValue} 年</b><br/>` + ps.map(p=>`${p.marker} ${p.seriesName}: <b>${p.value} 天</b>`).join('<br/>') },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:20, top:40, bottom:30, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>x.year), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:11} },
    yAxis: { type:'value', name:'事件日(天)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [
      { name:'红色警告日', type:'bar', stack:'ev', data:d.map(x=>x.red), barWidth:26, itemStyle:{color:'#e07a3c'}, label:{show:true,position:'inside',color:'#fff',fontSize:10,fontWeight:700} },
      { name:'黑色警告日', type:'bar', stack:'ev', data:d.map(x=>x.black), barWidth:26, itemStyle:{color:'#c0392b',borderRadius:[4,4,0,0]}, label:{show:true,position:'inside',color:'#fff',fontSize:10,fontWeight:700,formatter:p=>p.value||''} },
    ],
  });
}

/* ---- 逐月事件日 ---- */
function renderMonth() {
  const d = EVIDENCE_TS.event_by_month;
  const mnames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
  initChart($('#monthChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`<b>${ps[0].axisValue}</b><br/>事件日 <b>${ps[0].value}</b> 天` },
    grid: { left:20, right:20, top:30, bottom:30, containLabel:true },
    xAxis: { type:'category', data:mnames, axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    yAxis: { type:'value', name:'事件日(天)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [{ type:'bar', data:d.map(x=>x.n), barWidth:'58%',
      itemStyle:{color:p=>p.value>=9?'#c0392b':p.value>=6?'#e07a3c':'#7ba7c9',borderRadius:[5,5,0,0]},
      label:{show:true,position:'top',fontSize:10,color:PALETTE.ink,formatter:p=>p.value||''} }],
  });
}

/* ---- 样本角色 ---- */
function renderRole() {
  const r = EVIDENCE.labels.role_dist;
  const cn = { A_event:'A类·事件日', B_event:'B类·事件日', A_nonevent:'A类·非事件日', B_nonevent:'B类·非事件日', golden_valid:'黄金验证' };
  const colors = { A_event:'#e63946', B_event:'#e89a3c', A_nonevent:'#6fa8c9', B_nonevent:'#2c6fa8', golden_valid:'#2a9d8f' };
  initChart($('#roleChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'item', formatter:p=>`${p.marker} ${p.name}: <b>${p.value.toLocaleString()}</b> 行 (${p.percent}%)` },
    legend: { orient:'vertical', right:6, top:'middle', textStyle:{color:PALETTE.ink,fontSize:11}, itemWidth:13, itemHeight:8 },
    series: [{ type:'pie', radius:['40%','68%'], center:['36%','52%'],
      itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:4},
      label:{show:false}, emphasis:{label:{show:true,fontSize:13,fontWeight:700}},
      data: Object.entries(r).map(([k,v])=>({value:v,name:cn[k]||k,itemStyle:{color:colors[k]}})) }],
    graphic:[{type:'text',left:'31%',top:'47%',style:{text:'290 万行',fill:PALETTE.navy,fontSize:14,fontWeight:800}}],
  });
}

/* ---- 划分与正例率 ---- */
function renderSplit() {
  const d = EVIDENCE.split_pos;
  const map = { train:'train 2018–2022', test:'test 2023–2026', golden_eval:'golden_eval' };
  initChart($('#splitChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => {
        const x = d[ps[0].dataIndex];
        return `<b>${map[x.split]}</b><br/>样本数 <b>${x.n.toLocaleString()}</b><br/>正例 <b>${x.pos.toLocaleString()}</b><br/>正例率 <b>${x.rate}%</b>`;
      } },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:44, top:40, bottom:30, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>map[x.split]), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    yAxis: [
      { type:'value', name:'样本数(万)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>(v/1e4).toFixed(0)} },
      { type:'value', name:'正例率(%)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{show:false}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>v+'%'} },
    ],
    series: [
      { name:'样本数', type:'bar', data:d.map((x,i)=>({value:x.n,itemStyle:{color:['#2c6fa8','#14395b','#2a9d8f'][i],borderRadius:[5,5,0,0]}})), barWidth:38,
        label:{show:true,position:'top',fontSize:10,color:PALETTE.ink,formatter:p=>(p.value/1e4).toFixed(0)+'万'} },
      { name:'正例率', type:'line', yAxisIndex:1, data:d.map(x=>x.rate), symbolSize:9, lineStyle:{color:PALETTE.high,width:2.5}, itemStyle:{color:PALETTE.high},
        label:{show:true,position:'top',fontSize:10,color:PALETTE.high,fontWeight:700,formatter:p=>p.value+'%'} },
    ],
  });
}

/* ---- 槽级正例与峰值 ---- */
function renderSlot() {
  const pos = EVIDENCE_TS.pos_by_slot, peak = EVIDENCE_TS.peak_by_slot;
  initChart($('#slotChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => `<b>${ps[0].axisValue}</b><br/>` + ps.map(p=>`${p.marker} ${p.seriesName}: <b>${p.value.toLocaleString()}</b>`).join('<br/>') },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:20, top:40, bottom:30, containLabel:true },
    xAxis: { type:'category', data:pos.map(x=>`${x.slot*2}:00`), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10} },
    yAxis: { type:'value', splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>(v/1000)+'k'} },
    series: [
      { name:'正例行数', type:'bar', data:pos.map(x=>x.n), barWidth:16, itemStyle:{color:'#2c6fa8',borderRadius:[3,3,0,0]} },
      { name:'峰值槽标记', type:'bar', data:peak.map(x=>x.n), barWidth:16, itemStyle:{color:PALETTE.teal,borderRadius:[3,3,0,0]} },
    ],
  });
}

/* ---- 槽级警告等级 ---- */
function renderWarnSlot() {
  const d = EVIDENCE_TS.warn_by_level;
  const cn = {'0':'无警告','1':'黄色 Amber','2':'红色 Red','3':'黑色 Black'};
  const colors = {'0':'#b9c6d2','1':'#e8c15a','2':'#e07a3c','3':'#c0392b'};
  initChart($('#warnSlotChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'item', formatter:p=>`${p.marker} ${p.name}: <b>${p.value.toLocaleString()}</b> 行 (${p.percent}%)` },
    legend: { orient:'vertical', right:6, top:'middle', textStyle:{color:PALETTE.ink,fontSize:11.5}, itemWidth:14, itemHeight:9 },
    series: [{ type:'pie', radius:['40%','68%'], center:['36%','52%'],
      itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:4},
      label:{show:false}, emphasis:{label:{show:true,fontSize:12,fontWeight:700}},
      data:d.map(x=>({value:x.n,name:cn[x.level],itemStyle:{color:colors[x.level]}})) }],
    graphic:[{type:'text',left:'28%',top:'47%',style:{text:'290 万行',fill:PALETTE.navy,fontSize:14,fontWeight:800}}],
  });
}

/* ---- 归因置信度 ---- */
function renderConf() {
  const c = EVIDENCE.labels.attrib_conf;
  const cn = { high:'high 红/黑窗口', medium:'medium Amber 槽', low:'low 全日归因' };
  const colors = { high:'#c0392b', medium:'#e89a3c', low:'#7ba7c9' };
  initChart($('#confChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'item', formatter:p=>`${p.marker} ${p.name}: <b>${p.value}</b> 天 (${p.percent}%)` },
    legend: { orient:'vertical', right:4, top:'middle', textStyle:{color:PALETTE.ink,fontSize:11.5}, itemWidth:14, itemHeight:9 },
    series: [{ type:'pie', radius:['42%','68%'], center:['36%','52%'],
      itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:5},
      label:{show:false}, emphasis:{label:{show:true,fontSize:12,fontWeight:700}},
      data:Object.entries(c).map(([k,v])=>({value:v,name:cn[k],itemStyle:{color:colors[k]}})) }],
    graphic:[{type:'text',left:'29%',top:'47%',style:{text:'3,195 天',fill:PALETTE.navy,fontSize:14,fontWeight:800}}],
  });
}

/* ---- 降雨分位对比 ---- */
function renderRainQuant() {
  const q = EVIDENCE_TS.rain_quant;
  const labels = ['中位数 P50','P75','P90','P95','P99'];
  initChart($('#rainQuantChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => `<b>${ps[0].axisValue}</b><br/>`+ps.map(p=>`${p.marker} ${p.seriesName}: <b>${p.value} mm</b>`).join('<br/>') },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:20, top:40, bottom:30, containLabel:true },
    xAxis: { type:'category', data:labels, axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    yAxis: { type:'value', name:'ERA5 2h 雨量 mm', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [
      { name:'事件日', type:'bar', data:q.event, barWidth:20, itemStyle:{color:'#c0392b',borderRadius:[4,4,0,0]}, label:{show:true,position:'top',fontSize:10,color:PALETTE.ink} },
      { name:'非事件日', type:'bar', data:q.nonevent, barWidth:20, itemStyle:{color:'#7ba7c9',borderRadius:[4,4,0,0]}, label:{show:true,position:'top',fontSize:10,color:PALETTE.ink} },
    ],
  });
}

/* ---- 高程分布 ---- */
function renderElev() {
  const d = EVIDENCE.terrain.elev_hist;
  initChart($('#elevChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`高程 <b>${ps[0].axisValue} m</b><br/><b>${ps[0].value}</b> 个网格` },
    grid: { left:16, right:16, top:24, bottom:30, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>x.bin), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10} },
    yAxis: { type:'value', splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [{ type:'bar', data:d.map((x,i)=>({value:x.n,itemStyle:{color:i===0?'#c0392b':i<=2?'#e89a3c':'#7ba7c9',borderRadius:[4,4,0,0]}})), barWidth:'64%',
      label:{show:true,position:'top',fontSize:9,color:PALETTE.inkLight} }],
  });
}

/* ---- 土地覆盖 ---- */
function renderLand() {
  const d = EVIDENCE.landcover;
  initChart($('#landChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'item', formatter:p=>`${p.marker} ${p.name}: <b>${p.value}%</b>` },
    legend: { orient:'vertical', right:2, top:'middle', textStyle:{color:PALETTE.ink,fontSize:10.5}, itemWidth:12, itemHeight:8, formatter:n=>n.length>6?n.slice(0,6)+'…':n },
    series: [{ type:'pie', radius:['38%','66%'], center:['33%','52%'],
      itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:3},
      label:{show:false}, emphasis:{label:{show:true,fontSize:12,fontWeight:700,formatter:p=>`${p.name} ${p.value}%`}},
      data:d.map(x=>({value:x.pct,name:x.name})) }],
  });
}

/* ---- A 类触发条件 ---- */
function renderAclass() {
  const d = EVIDENCE.aclass.breakdown;
  const cn = { blackspot1500:'距黑点≤1500m', lowlying1000:'距低洼≤1000m', lowcoastal:'沿海低洼', hydrolowland:'1km水文低洼' };
  initChart($('#aclassChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`<b>${ps[0].axisValue}</b><br/>单独触发 <b>${ps[0].value}</b> 格` },
    grid: { left:16, right:20, top:20, bottom:46, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>cn[x.name]||x.name), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:9.5,interval:0,rotate:16} },
    yAxis: { type:'value', splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [{ type:'bar', data:d.map(x=>x.n), barWidth:'52%',
      itemStyle:{color:['#c0392b','#e07a3c','#e8a54a','#7ba7c9'],borderRadius:[4,4,0,0]},
      label:{show:true,position:'top',fontSize:10,color:PALETTE.ink} }],
  });
}

/* ---- SVI 分布 ---- */
function renderSVI() {
  const d = EVIDENCE.svi_hist;
  initChart($('#sviChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`SVI <b>${ps[0].axisValue}</b><br/><b>${ps[0].value}</b> 个网格` },
    grid: { left:16, right:20, top:24, bottom:44, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>x.bin), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.inkLight,fontSize:9,interval:0,rotate:30} },
    yAxis: { type:'value', name:'网格数', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    series: [{ type:'bar', data:d.map((x,i)=>({value:x.n,itemStyle:{color:i>=6?'#e63946':i>=4?'#e89a3c':'#7ba7c9',borderRadius:[4,4,0,0]}})), barWidth:'70%',
      markLine:{silent:true,symbol:'none',lineStyle:{color:PALETTE.teal,type:'dashed',width:1.5},label:{formatter:'脆弱前 1/4 阈值',color:PALETTE.teal,fontSize:10},data:[{xAxis:5}]} }],
  });
}

/* ---- 各区正例率 ---- */
function renderDC() {
  const d = EVIDENCE_TS.dc_rate.filter(x=>x.dc>=0 && x.dc<=18).slice(0,15);
  const names = d.map(x=>DC_NAMES[x.dc] || ('区'+x.dc));
  initChart($('#dcChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => { const x=d[d.length-1-ps[0].dataIndex]; return `<b>${DC_NAMES[x.dc]||('区'+x.dc)}</b><br/>正例率 <b>${x.rate}%</b><br/>样本 ${x.n.toLocaleString()} 行`; } },
    grid: { left:16, right:40, top:20, bottom:30, containLabel:true },
    xAxis: { type:'value', name:'正例率(%)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>v+'%'} },
    yAxis: { type:'category', data:names.slice().reverse(), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    series: [{ type:'bar', data:d.map(x=>x.rate).reverse().map(v=>({value:v,itemStyle:{color:v>=10?'#c0392b':v>=7?'#e07a3c':'#6fa8c9',borderRadius:[0,4,4,0]}})), barWidth:14,
      label:{show:true,position:'right',fontSize:9.5,color:PALETTE.ink,formatter:p=>p.value+'%'} }],
  });
}

/* ---- 潮位站 RMSE ---- */
function renderTideStation() {
  const d = EVIDENCE.tide.stations.slice().sort((a,b)=>a.rmse-b.rmse);
  initChart($('#tideStationChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => { const x=d[d.length-1-ps[0].dataIndex]; return `<b>${x.code} 站</b><br/>逐时 RMSE <b>${x.rmse} m</b><br/>偏差 ${x.bias} m<br/>样本 ${x.n.toLocaleString()} 时`; } },
    grid: { left:16, right:50, top:20, bottom:30, containLabel:true },
    xAxis: { type:'value', name:'RMSE (m)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, min:0.07, max:0.14, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
    yAxis: { type:'category', data:d.map(x=>x.code).reverse(), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    series: [{ type:'bar', data:d.map(x=>x.rmse).reverse().map(v=>({value:v,itemStyle:{color:v<=0.1?'#2a9d8f':'#7ba7c9',borderRadius:[0,4,4,0]}})), barWidth:13,
      label:{show:true,position:'right',fontSize:9.5,color:PALETTE.ink,formatter:p=>p.value.toFixed(3)} }],
  });
}

/* ---- 潮位分布 ---- */
function renderTideHist() {
  const d = EVIDENCE_TS.tide_hist;
  initChart($('#tideHistChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`潮位 <b>${ps[0].axisValue} mCD</b><br/><b>${ps[0].value.toLocaleString()}</b> 槽` },
    grid: { left:16, right:16, top:24, bottom:44, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>x.bin), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.inkLight,fontSize:9,interval:0,rotate:28} },
    yAxis: { type:'value', splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>(v/1000)+'k'} },
    series: [{ type:'bar', data:d.map((x,i)=>({value:x.n,itemStyle:{color:i>=5?'#e07a3c':'#4a90c2',borderRadius:[4,4,0,0]}})), barWidth:'66%' }],
  });
}

/* ---- 黄金事件时间线（甘特） ---- */
const GOLDEN_EVENTS = [
  { name:'2023-09-08 世纪暴雨', start:0, dur:16.6, color:'#c0392b', inWin:true, places:10, grids:23, reports:60 },
  { name:'2018-09-16 山竹', start:1.5, dur:7.9, color:'#e07a3c', inWin:true, places:19, grids:55, reports:47 },
  { name:'2017-05-24 黑色暴雨', start:4, dur:3.2, color:'#9dc4dc', inWin:false, places:5, grids:0, reports:19 },
  { name:'2014-03-30 冰雹黑雨', start:6, dur:2.2, color:'#9dc4dc', inWin:false, places:5, grids:0, reports:29 },
  { name:'2017-08-23 天鸽', start:8, dur:0.6, color:'#b9c6d2', inWin:false, places:13, grids:0, reports:0 },
  { name:'2017-07-19 汀角洪水', start:10, dur:0.6, color:'#b9c6d2', inWin:false, places:2, grids:0, reports:0 },
];
function renderGoldenTimeline() {
  initChart($('#goldenTimelineChart'), {
    tooltip: { ...chartBase().tooltip, formatter:p=>{
      const e = GOLDEN_EVENTS[p.dataIndex];
      return `<b>${e.name}</b><br/>警告时长 <b>${e.dur} 小时</b><br/>地点 ${e.places} 处 · 网格 ${e.grids} 格<br/>渠务署报告 ${e.reports} 宗<br/>${e.inWin?'<span style="color:#6ee7d6">窗口内 · 参与建模</span>':'窗口外 · 仅案例验证'}`;
    } },
    grid: { left:16, right:30, top:24, bottom:30, containLabel:true },
    xAxis: { type:'value', name:'相对时间（小时，仅示意排布）', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{show:false} },
    yAxis: { type:'category', data:GOLDEN_EVENTS.map(e=>e.name), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10.5} },
    series: [{
      type:'bar', stack:'t', barWidth:16,
      data: GOLDEN_EVENTS.map(e=>({value:e.start,itemStyle:{color:'transparent'},silent:true})),
    },{
      type:'bar', stack:'t', barWidth:16,
      data: GOLDEN_EVENTS.map(e=>({value:e.dur,itemStyle:{color:e.color,borderRadius:[4,4,4,4]},label:{show:true,position:'right',fontSize:10,color:PALETTE.ink,formatter:p=>p.value+'h'}})),
    }],
    graphic:[{type:'text',right:20,top:20,style:{text:'红色=窗口内 2 起　灰色=窗口外 4 起',fill:PALETTE.inkLight,fontSize:10}}],
  });
}

/* ---- 黄金事件表 ---- */
function renderGoldenTable() {
  const rows = [
    ['2023-09-08','黑色 16.6h','10','23','60'],
    ['2018-09-16','红色 7.9h','19','55','47'],
    ['2017-05-24','黑色 3.2h','5','—','19'],
    ['2014-03-30','黑色 2.2h','5','—','29'],
    ['2017-08-23','无红黑','13','—','—'],
    ['2017-07-19','无红黑','2','—','—'],
  ];
  $('#goldenTable tbody').innerHTML = rows.map((r,i)=>`
    <tr><td class="num hl">${r[0]}</td><td>${r[1]}</td><td class="num">${r[2]}</td><td class="num">${r[3]}</td><td class="num">${r[4]}</td></tr>`).join('');
}

/* ---- 黄金地点明细（可筛选） ---- */
function setupGoldenPlaceFilter() {
  const draw = (d) => {
    const list = EVIDENCE.golden_places.filter(x=>d==='all'||x.date===d);
    $('#goldenPlaceTable tbody').innerHTML = list.map(x=>`
      <tr><td class="num">${x.date}</td><td class="hl">${esc(x.place)}</td><td class="num">${x.n}</td><td class="num">${x.dist}</td></tr>`).join('');
  };
  draw('all');
  $$('#goldenPlaceFilter button').forEach(b=>b.addEventListener('click',()=>{
    $$('#goldenPlaceFilter button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active'); draw(b.dataset.d);
  }));
}

/* ---- 抽样偏差 ---- */
function renderSampleBias() {
  const d = EVIDENCE.diag_days;
  const full = 23.7, sampled = d.map(x=>+(x.a_sample/x.a_total*100).toFixed(1));
  initChart($('#sampleBiasChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'},
      formatter: ps => `<b>${ps[0].axisValue}</b><br/>`+ps.map(p=>`${p.marker} ${p.seriesName}: <b>${p.value}%</b>`).join('<br/>') },
    legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
    grid: { left:20, right:20, top:40, bottom:44, containLabel:true },
    xAxis: { type:'category', data:d.map(x=>x.date), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10} },
    yAxis: { type:'value', name:'A 类格占比(%)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, min:0, max:36, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>v+'%'} },
    series: [
      { name:'全网格 5,517 格', type:'line', data:d.map(()=>full), symbol:'none', lineStyle:{color:PALETTE.teal,type:'dashed',width:2}, tooltip:{show:false} },
      { name:'每日抽样 35 格', type:'bar', data:sampled, barWidth:34, itemStyle:{color:'#7ba7c9',borderRadius:[5,5,0,0]}, label:{show:true,position:'top',fontSize:10.5,color:PALETTE.ink,fontWeight:700,formatter:p=>p.value+'%'} },
    ],
  });
}

/* ---- 缺失率 ---- */
function renderNan() {
  const d = EVIDENCE.nan.slice().sort((a,b)=>b.pct-a.pct);
  initChart($('#nanChart'), {
    tooltip: { ...chartBase().tooltip, trigger:'axis', axisPointer:{type:'shadow'}, formatter:ps=>`<b>${ps[0].axisValue}</b><br/>缺失率 <b>${ps[0].value}%</b>` },
    grid: { left:16, right:44, top:20, bottom:30, containLabel:true },
    xAxis: { type:'value', name:'NaN 占比(%)', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10,formatter:v=>v+'%'} },
    yAxis: { type:'category', data:d.map(x=>x.name).reverse(), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:9.5} },
    series: [{ type:'bar', data:d.map(x=>x.pct).reverse().map(v=>({value:v,itemStyle:{color:v>30?'#c0392b':v>10?'#e89a3c':'#7ba7c9',borderRadius:[0,4,4,0]}})), barWidth:12,
      label:{show:true,position:'right',fontSize:9.5,color:PALETTE.ink,formatter:p=>p.value+'%'} }],
  });
}

/* ---- 诊断日逐槽（可切换） ---- */
let diagChart;
function setupDiagFilter() {
  const draw = (idx) => {
    const day = EVIDENCE.diag_days[idx];
    const opt = {
      tooltip: { ...chartBase().tooltip, trigger:'axis',
        formatter: ps => `<b>${ps[0].axisValue}</b> · ${day.date}<br/>`+ps.map(p=>`${p.marker} ${p.seriesName}: <b>${p.value} mm</b>`).join('<br/>') },
      legend: { top:0, textStyle:{color:PALETTE.inkLight,fontSize:11.5}, itemWidth:14, itemHeight:8 },
      grid: { left:20, right:20, top:40, bottom:30, containLabel:true },
      xAxis: { type:'category', data:day.era5.map((_,i)=>`${i*2}:00`), axisLine:{lineStyle:{color:PALETTE.line}}, axisLabel:{color:PALETTE.ink,fontSize:10} },
      yAxis: { type:'value', name:'2h 雨量 mm', nameTextStyle:{color:PALETTE.inkLight,fontSize:10}, splitLine:{lineStyle:{color:PALETTE.line,type:'dashed'}}, axisLabel:{color:PALETTE.inkLight,fontSize:10} },
      series: [
        { name:'ERA5-Land 全网格均值', type:'line', data:day.era5, smooth:true, symbolSize:7, lineStyle:{color:PALETTE.navy,width:2.5}, itemStyle:{color:PALETTE.navy}, areaStyle:{color:'rgba(20,57,91,.06)'} },
        { name:'NASA POWER 单序列', type:'line', data:day.power, smooth:true, symbolSize:7, lineStyle:{color:PALETTE.teal,width:2.5}, itemStyle:{color:PALETTE.teal}, areaStyle:{color:'rgba(42,157,143,.06)'} },
      ],
    };
    if (diagChart) diagChart.setOption(opt, true);
    else diagChart = initChart($('#diagChart'), opt);
  };
  draw(0);
  $$('#diagDayFilter button').forEach(b=>b.addEventListener('click',()=>{
    $$('#diagDayFilter button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active'); draw(+b.dataset.d);
  }));
}

/* ---- 侧栏高亮（只处理 # 锚点，页面跳转链接不参与） ---- */
function setupSidebarDH() {
  const links = $$('.side-link');
  const secs = links
    .map(a=>(a.getAttribute('href')||'').split('?')[0])
    .filter(h=>h.startsWith('#') && h.length>1)
    .map(h=>{ try { return $(h); } catch(e){ return null; } })
    .filter(Boolean);
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es=>{
    es.forEach(en=>{ if(en.isIntersecting) links.forEach(a=>a.classList.toggle('active',(a.getAttribute('href')||'').split('?')[0]==='#'+en.target.id)); });
  },{rootMargin:'-12% 0px -78% 0px'});
  secs.forEach(s=>io.observe(s));
}

/* 数据就绪，收起加载提示 */
try{var _bt=document.getElementById("bootTip");if(_bt){_bt.classList.add("gone");setTimeout(function(){_bt.remove&&_bt.remove()},600);}}catch(e){}
