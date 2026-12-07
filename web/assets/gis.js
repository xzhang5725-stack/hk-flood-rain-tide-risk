/* ============================================================
 * 空间分析页 · 500m 网格 GIS + 三维地形
 * 数据：window.GIS（交付包 v10.3 真实经纬度 / DEM / 静态属性）
 * 空间统计（Gi* / Local Moran / KDE / 缓冲区）均在浏览器现场计算
 * ============================================================ */

/* ---------------- 基础常量 ---------------- */
// 数据包（pack-gis.js）在脚本之前已加载
if (!window.GIS && window.PACK_GIS && window.buildGis) window.buildGis(window.PACK_GIS);

const GM = window.GIS.meta;
const NX = GM.nx, NY = GM.ny, NN = GM.n, CELL = GM.cell;
const CI = window.GIS.cells.i, CJ = window.GIS.cells.j;
const CLON = window.GIS.cells.lon, CLAT = window.GIS.cells.lat;
const CSTPU = window.GIS.cells.stpu, CLU = window.GIS.cells.lu;
const NBR = window.GIS.nbr;
const F = window.GIS.fields;
const GOLD = window.GIS.golden;
const BUF = window.GIS.buffer;
const ST = window.GIS.stats;

const LON0 = GM.minLon, LAT0 = GM.minLat;
const DLON = (GM.maxLon - GM.minLon) / (NX - 1);
const DLAT = (GM.maxLat - GM.minLat) / (NY - 1);

/* 网格索引查找表 */
const CELL_AT = new Int32Array(NX * NY).fill(-1);
for (let n = 0; n < NN; n++) CELL_AT[CJ[n] * NX + CI[n]] = n;

/* ---------------- 色带 ---------------- */
const RAMPS = {
  risk:    [[0, '#f2f9fd'], [0.16, '#cbe6f2'], [0.36, '#ffe1a8'], [0.56, '#f5b06a'], [0.76, '#e4623c'], [1, '#9c1b28']],
  terrain: [[0, '#9fc194'], [0.12, '#c3d6a2'], [0.30, '#dcdfad'], [0.48, '#d2c498'], [0.66, '#bda37e'], [0.84, '#a89078'], [1, '#c9c0b2']],
  hydro:   [[0, '#20567f'], [0.28, '#57a0c4'], [0.52, '#a4d3de'], [0.74, '#f0e4c6'], [1, '#dcae84']],
  violet:  [[0, '#f5f2fc'], [0.34, '#c9bbe9'], [0.64, '#9a7ed3'], [1, '#563a99']],
  sunset:  [[0, '#fff7ec'], [0.28, '#fdca8a'], [0.58, '#f5865a'], [0.84, '#cf3c48'], [1, '#761430']],
  amber:   [[0, '#fffdf5'], [0.34, '#ffe8a3'], [0.68, '#f0b429'], [1, '#9d6400']],
  cool:    [[0, '#f0f9f7'], [0.30, '#b4e0d8'], [0.64, '#4fada0'], [1, '#0d5b53']],
  hit:     [[0, '#eef4f9'], [0.5, '#f4b6a4'], [1, '#d92b3a']],
};
const _hex2rgb = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const RAMP_RGB = {};
Object.keys(RAMPS).forEach(k => { RAMP_RGB[k] = RAMPS[k].map(([t, c]) => [t, _hex2rgb(c)]); });

function rampRgb(ramp, t) {
  const s = RAMP_RGB[ramp] || RAMP_RGB.risk;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i][0]) {
      const a = s[i - 1], b = s[i];
      const f = (t - a[0]) / Math.max(1e-9, b[0] - a[0]);
      return [0, 1, 2].map(k => Math.round(a[1][k] + (b[1][k] - a[1][k]) * f));
    }
  }
  return s[s.length - 1][1];
}
const cssRgb = (rgb, a) => a === undefined || a >= 1
  ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`
  : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
function rampCss(ramp, t, a) { return cssRgb(rampRgb(ramp, t), a); }

/* ---------------- 字段配置 ---------------- */
const FIELDS = [
  { k: 'risk', name: '复合暴露度', unit: '', ramp: 'risk', dec: 2, note: '透明加权合成指数' },
  { k: 'elev', name: '高程', unit: ' m', ramp: 'terrain', dec: 0, note: 'DEM 500m 均值' },
  { k: 'slope', name: '坡度', unit: '°', ramp: 'terrain', dec: 1, note: '地形坡度' },
  { k: 'hand', name: 'HAND 相对高程', unit: ' m', ramp: 'hydro', dec: 1, note: '距最近水系的高差' },
  { k: 'twi', name: '地形湿度指数', unit: '', ramp: 'hydro', dec: 2, note: 'TWI 越高越易汇水' },
  { k: 'svi', name: '社会脆弱性', unit: '', ramp: 'violet', dec: 2, note: 'SVI 综合指数' },
  { k: 'pop', name: '人口密度', unit: ' 人/km²', ramp: 'sunset', dec: 0, note: 'WorldPop 网格' },
  { k: 'imperv', name: '不透水面比例', unit: '', ramp: 'amber', dec: 2, note: '建成区硬化程度' },
  { k: 'dBlack', name: '距历史黑点', unit: ' m', ramp: 'cool', dec: 0, note: '最近黑点距离' },
  { k: 'dLow', name: '距低洼地', unit: ' m', ramp: 'cool', dec: 0, note: '最近低洼处距离' },
  { k: 'hit', name: '历史受淹命中', unit: '', ramp: 'hit', dec: 0, note: '弱监督标签 0/1' },
];
const FBY = {}; FIELDS.forEach(f => FBY[f.k] = f);

/* 分位域（避免长尾把色带压死） */
const FDOM = {};
FIELDS.forEach(f => {
  const arr = F[f.k].filter(v => v !== null && v !== undefined && !isNaN(v));
  const s = arr.slice().sort((a, b) => a - b);
  const q = p => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  FDOM[f.k] = { lo: f.k === 'hit' ? 0 : q(0.02), hi: f.k === 'hit' ? 1 : q(0.98), p50: q(0.5), mean: arr.reduce((a, b) => a + b, 0) / arr.length };
});
function normVal(k, v) {
  if (v === null || v === undefined || isNaN(v)) return null;
  const d = FDOM[k];
  return (v - d.lo) / Math.max(1e-9, d.hi - d.lo);
}
function fmtVal(k, v) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  const f = FBY[k] || { dec: 2, unit: '' };
  return v.toLocaleString('en-US', { maximumFractionDigits: f.dec, minimumFractionDigits: 0 }) + f.unit;
}
function legendGradient(ramp) {
  const stops = RAMPS[ramp] || RAMPS.risk;
  return 'linear-gradient(90deg,' + stops.map(([t, c]) => `${c} ${(t * 100).toFixed(0)}%`).join(',') + ')';
}
function cellOf(lon, lat) {
  const i = Math.floor((lon - LON0) / DLON), j = Math.floor((lat - LAT0) / DLAT);
  if (i < 0 || j < 0 || i >= NX || j >= NY) return -1;
  return CELL_AT[j * NX + i];
}

/* ============================================================
 * MapView：可缩放平移的网格地图（canvas 2D）
 * ============================================================ */
/* ============================================================
 * 底图瓦片：香港地政总署「香港地图服务」XYZ（免 key）
 * ============================================================ */
const TILE_SVC = { map: 'basemap', air: 'imagery' };
const TILE_CACHE = new Map();

function tileImage(kind, z, x, y, onload) {
  const key = kind + '/' + z + '/' + x + '/' + y;
  const c = TILE_CACHE.get(key);
  if (c) return c.ok ? c : null;
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.ok = false;
  im.onload = () => { im.ok = true; onload && onload(); };
  im.onerror = () => { im.bad = true; TILE_CACHE.delete(key); };
  im.src = 'https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/' + TILE_SVC[kind] +
    '/WGS84/' + z + '/' + x + '/' + y + '.png';
  TILE_CACHE.set(key, im);
  return null;
}

const lon2tileX = (lon, n) => (lon + 180) / 360 * n;
function lat2tileY(lat, n) {
  const r = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
}
const tileX2lon = (x, n) => x / n * 360 - 180;
const tileY2lat = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;

const ALL_VIEWS = [];

/* ---------------- 地名注记（用于判断"这是哪儿"） ---------------- */
const DISTRICTS = [
  ['中西区', 114.1540, 22.2860], ['湾仔', 114.1747, 22.2775], ['东区', 114.2260, 22.2843],
  ['南区', 114.1598, 22.2479], ['油尖旺', 114.1707, 22.3119], ['深水埗', 114.1622, 22.3322],
  ['九龙城', 114.1916, 22.3302], ['黄大仙', 114.1959, 22.3417], ['观塘', 114.2259, 22.3134],
  ['葵青', 114.1354, 22.3543], ['荃湾', 114.1137, 22.3710], ['屯门', 113.9767, 22.3911],
  ['元朗', 114.0324, 22.4445], ['北区', 114.1381, 22.4947], ['大埔', 114.1641, 22.4501],
  ['沙田', 114.1899, 22.3820], ['西贡', 114.2708, 22.3815], ['离岛区', 113.9450, 22.2615],
];
const TOWNS = [
  ['上水', 114.1280, 22.5015], ['粉岭', 114.1390, 22.4920], ['天水围', 113.9980, 22.4600],
  ['大埔墟', 114.1700, 22.4470], ['马鞍山', 114.2320, 22.4250], ['将军澳', 114.2600, 22.3080],
  ['东涌', 113.9420, 22.2880], ['机场', 113.9150, 22.3080], ['中环', 114.1580, 22.2820],
  ['铜锣湾', 114.1840, 22.2800], ['尖沙咀', 114.1720, 22.2970], ['旺角', 114.1690, 22.3190],
  ['香港仔', 114.1550, 22.2480], ['西贡市', 114.2730, 22.3820],
];

/* ---------------- 港铁主要线路（简化走向，定位参照；非官方精确线位） ---------------- */
const MTR_LINES = [
  { name: '荃湾线', color: '#e2231a', pts: [
    [114.1577,22.2849],[114.1667,22.2783],[114.1725,22.2970],[114.1720,22.3062],[114.1705,22.3122],
    [114.1690,22.3190],[114.1672,22.3240],[114.1630,22.3285],[114.1480,22.3320],[114.1370,22.3380],
    [114.1270,22.3420],[114.1100,22.3445],[114.1295,22.3620],[114.1140,22.3710]] },
  { name: '观塘线', color: '#00a651', pts: [
    [114.1705,22.3122],[114.1690,22.3190],[114.1672,22.3240],[114.1660,22.3350],[114.1780,22.3370],
    [114.1800,22.3420],[114.1930,22.3430],[114.2030,22.3420],[114.2130,22.3350],[114.2200,22.3260],
    [114.2250,22.3210],[114.2310,22.3130],[114.2360,22.3070],[114.2430,22.3020]] },
  { name: '港岛线', color: '#0075c2', pts: [
    [114.1270,22.2860],[114.1380,22.2865],[114.1470,22.2875],[114.1525,22.2875],[114.1577,22.2849],
    [114.1667,22.2783],[114.1785,22.2765],[114.1840,22.2800],[114.1920,22.2830],[114.1980,22.2870],
    [114.2020,22.2910],[114.2080,22.2930],[114.2140,22.2950],[114.2200,22.2965],[114.2280,22.2980],
    [114.2340,22.2980],[114.2400,22.2960]] },
  { name: '东铁线', color: '#53b4e5', pts: [
    [114.1667,22.2783],[114.1770,22.2820],[114.1800,22.3010],[114.1730,22.3185],[114.1780,22.3370],
    [114.1830,22.3720],[114.1900,22.3830],[114.2100,22.4110],[114.1700,22.4470],[114.1660,22.4530],
    [114.1390,22.4920],[114.1280,22.5015],[114.1140,22.5270]] },
  { name: '屯马线', color: '#8d5a2b', pts: [
    [113.9770,22.3910],[113.9990,22.4070],[114.0320,22.4440],[114.0270,22.4465],[113.9985,22.4605],
    [114.0410,22.4300],[114.1120,22.3720],[114.1270,22.3420],[114.1580,22.3240],[114.1710,22.3055],
    [114.1800,22.3010],[114.1890,22.3110],[114.1895,22.3180],[114.2000,22.3250],[114.2030,22.3420],
    [114.1990,22.3600],[114.1830,22.3720],[114.1860,22.3750],[114.2050,22.3830],[114.2150,22.3850],
    [114.2220,22.3930],[114.2260,22.4020],[114.2320,22.4180],[114.2360,22.4270]] },
  { name: '东涌线', color: '#f7943e', pts: [
    [114.1570,22.2855],[114.1690,22.3030],[114.1620,22.3170],[114.1580,22.3240],[114.1100,22.3445],
    [114.1070,22.3620],[113.9690,22.3120],[113.9420,22.2880]] },
  { name: '机场快线', color: '#00857a', pts: [
    [114.1570,22.2855],[114.1690,22.3030],[114.1070,22.3620],[113.9150,22.3080]] },
  { name: '将军澳线', color: '#7d4999', pts: [
    [114.2020,22.2910],[114.2080,22.2930],[114.2330,22.2965],[114.2430,22.3020],[114.2520,22.3070],
    [114.2620,22.3110],[114.2670,22.3170]] },
  { name: '南港岛线', color: '#a1c644', pts: [
    [114.1667,22.2783],[114.1705,22.2465],[114.1730,22.2515],[114.1830,22.2465],[114.1850,22.2405]] },
];
/* 主要换乘站（画白心圆点；放大后显示站名） */
const MTR_HUBS = [
  ['金钟', 114.1667, 22.2783], ['太子', 114.1672, 22.3240], ['九龙塘', 114.1780, 22.3370],
  ['钻石山', 114.2030, 22.3420], ['红磡', 114.1800, 22.3010], ['大围', 114.1830, 22.3720],
  ['美孚', 114.1270, 22.3420], ['南昌', 114.1580, 22.3240], ['北角', 114.2020, 22.2910],
  ['鲗鱼涌', 114.2080, 22.2930], ['油塘', 114.2330, 22.2965], ['调景岭', 114.2430, 22.3020],
  ['青衣', 114.1070, 22.3620], ['荃湾西', 114.1120, 22.3720],
];

/* 港铁线路绘制：白描边 + 线路色主线 + 换乘站圆点（放大后出站名） */
function drawMtrLines(ctx, view) {
  if (!view.showMtr) return;
  const k = view.k;
  const toXY = (lon, lat) => {
    const i = (lon - LON0) / DLON, j = (lat - LAT0) / DLAT;
    return [view.ox + (i + 0.5) * k, view.oy + (NY - j - 0.5) * k];
  };
  const lw = Math.max(1.1, k * 0.30);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const L of MTR_LINES) {
    ctx.beginPath();
    let started = false;
    for (const pt of L.pts) {
      const [x, y] = toXY(pt[0], pt[1]);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.lineWidth = lw + 2.4;
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.stroke();
    ctx.lineWidth = lw;
    ctx.strokeStyle = L.color;
    ctx.globalAlpha = 0.96;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const hr = Math.max(2.4, k * 0.4);
  for (const h of MTR_HUBS) {
    const [x, y] = toXY(h[1], h[2]);
    if (x < -20 || y < -20 || x > view.W + 20 || y > view.H + 20) continue;
    ctx.beginPath();
    ctx.arc(x, y, hr, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#23384c';
    ctx.stroke();
  }
  if (k >= 9) {
    const fs = Math.max(8.5, Math.min(11, k * 0.24));
    ctx.font = `700 ${fs.toFixed(1)}px "PingFang SC","Microsoft YaHei",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    for (const h of MTR_HUBS) {
      const [x, y] = toXY(h[1], h[2]);
      if (x < -30 || y < -12 || x > view.W + 30 || y > view.H + 12) continue;
      ctx.lineWidth = fs * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.92)';
      ctx.strokeText(h[0], x, y + hr + 2);
      ctx.fillStyle = 'rgba(31,74,110,.92)';
      ctx.fillText(h[0], x, y + hr + 2);
    }
  }
  ctx.restore();
}

function drawPlaceLabels(ctx, view) {
  const k = view.k;
  const W = view.W, H = view.H;
  const toXY = (lon, lat) => {
    const i = (lon - LON0) / DLON, j = (lat - LAT0) / DLAT;
    return [view.ox + (i + 0.5) * k, view.oy + (NY - j - 0.5) * k];
  };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // 乡镇名：放大后才出现
  if (k >= 7) {
    const fs = Math.max(9, Math.min(12.5, 5.5 + k * 0.26));
    ctx.font = `600 ${fs.toFixed(1)}px "PingFang SC","Microsoft YaHei",sans-serif`;
    for (const t of TOWNS) {
      const [x, y] = toXY(t[1], t[2]);
      if (x < -30 || y < -16 || x > W + 30 || y > H + 16) continue;
      ctx.lineWidth = fs * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.strokeText(t[0], x, y);
      ctx.fillStyle = 'rgba(44,64,86,.78)';
      ctx.fillText(t[0], x, y);
    }
  }
  // 区名：始终显示
  const fs2 = Math.max(9.5, Math.min(14, 6.6 + k * 0.2));
  ctx.font = `800 ${fs2.toFixed(1)}px "PingFang SC","Microsoft YaHei",sans-serif`;
  const taken = [];
  for (const d of DISTRICTS) {
    const [x0, y0] = toXY(d[1], d[2]);
    if (x0 < -40 || y0 < -20 || x0 > W + 40 || y0 > H + 20) continue;
    const tw = ctx.measureText(d[0]).width, th = fs2 * 1.15;
    let x = x0, y = y0;
    for (let attempt = 0; attempt < 4; attempt++) {
      const box = [x - tw / 2 - 2, y - th / 2 - 1, x + tw / 2 + 2, y + th / 2 + 1];
      const hit = taken.some(t => !(box[2] < t[0] || box[0] > t[2] || box[3] < t[1] || box[1] > t[3]));
      if (!hit) { taken.push(box); break; }
      y += th + 2;
      if (attempt === 3) { x = NaN; }
    }
    if (isNaN(x)) continue;
    ctx.lineWidth = fs2 * 0.55;
    ctx.strokeStyle = 'rgba(255,255,255,.94)';
    ctx.strokeText(d[0], x, y);
    ctx.fillStyle = 'rgba(16,38,60,.88)';
    ctx.fillText(d[0], x, y);
  }
  ctx.restore();
}

/* 比例尺：随缩放变化，帮助判断实际尺度 */
function drawScaleBar(ctx, view) {
  const mPerCell = 500;
  const pxPerCell = view.k;
  const targetPx = 90;
  const rawKm = (targetPx / pxPerCell) * mPerCell / 1000;
  const steps = [0.5, 1, 2, 3, 5, 10, 20, 30];
  let km = steps[0];
  for (const s of steps) if (Math.abs(s - rawKm) < Math.abs(km - rawKm)) km = s;
  const wpx = km * 1000 / mPerCell * pxPerCell;
  const x = 14, y = view.H - 16;
  ctx.save();
  ctx.strokeStyle = 'rgba(20,44,68,.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + wpx, y);
  ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
  ctx.moveTo(x + wpx, y - 4); ctx.lineTo(x + wpx, y + 4);
  ctx.stroke();
  ctx.font = '600 10px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle = 'rgba(20,44,68,.72)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(km + ' km', x + wpx + 6, y + 4);
  ctx.restore();
}


/* ============================================================
 * 连续色场：把 500 m 网格栅格化后用 Catmull-Rom 插值放大，
 * 再用 1600 px 海岸线掩膜裁边 —— 不再出现正方形色块，也不会溢到海面
 * ============================================================ */
let COAST = new Image(), COAST_OK = false;
COAST.onload = () => { COAST_OK = true; ALL_VIEWS.forEach(v => v.schedule()); };
COAST.src = 'assets/coast.png';

const FR = 4;                  // 每格 4 像素（内部栅格分辨率）
const RW = NX * FR, RH = NY * FR;

const _RGBRE = /rgba?\(([^)]+)\)/;
function parseColor(str) {
  const m = _RGBRE.exec(str);
  if (!m) return [0, 0, 0, 0];
  const p = m[1].split(',').map(Number);
  return [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1];
}

const _WX = [], _IX = [], _WY = [], _IY = [];
(function buildWeights() {
  function one(n, W, I) {
    for (let a = 0; a < 4; a++) { W.push(new Float32Array(n)); I.push(new Int32Array(n)); }
    for (let t = 0; t < n; t++) {
      const s = (t + 0.5) / FR - 0.5;
      const i0 = Math.floor(s), f = s - i0;
      const f2 = f * f, f3 = f2 * f;
      const w = [
        -0.5 * f3 + f2 - 0.5 * f,
        1.5 * f3 - 2.5 * f2 + 1,
        -1.5 * f3 + 2 * f2 + 0.5 * f,
        0.5 * f3 - 0.5 * f2,
      ];
      for (let k = 0; k < 4; k++) {
        W[k][t] = w[k];
        I[k][t] = Math.min(n / FR - 1, Math.max(0, i0 - 1 + k));
      }
    }
  }
  one(RW, _WX, _IX);
  one(RH, _WY, _IY);
})();

function buildFieldRaster(cols) {
  const N = NX * NY;
  const PR = new Float32Array(N), PG = new Float32Array(N);
  const PB = new Float32Array(N), PA = new Float32Array(N);
  for (let n = 0; n < cols.length; n++) {
    const c = cols[n];
    if (!c) continue;
    const [r, g, b, a] = parseColor(c);
    if (a <= 0) continue;
    const p = (NY - 1 - CJ[n]) * NX + CI[n];
    PR[p] = r * a; PG[p] = g * a; PB[p] = b * a; PA[p] = a;
  }

  const cv = document.createElement('canvas');
  cv.width = RW; cv.height = RH;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(RW, RH);
  const d = img.data;

  // 预先取出行首指针，减少重复乘法
  const rowBase = new Int32Array(RH);
  for (let y = 0; y < RH; y++) {
    const iy = _IY[0][y];
    rowBase[y] = iy * NX;
  }

  let o = 0;
  for (let y = 0; y < RH; y++) {
    const wy0 = _WY[0][y], wy1 = _WY[1][y], wy2 = _WY[2][y], wy3 = _WY[3][y];
    const b0 = rowBase[y];
    const b1 = _IY[1][y] * NX, b2 = _IY[2][y] * NX, b3 = _IY[3][y] * NX;
    for (let x = 0; x < RW; x++) {
      const x0 = _IX[0][x], x1 = _IX[1][x], x2 = _IX[2][x], x3 = _IX[3][x];
      const wx0 = _WX[0][x], wx1 = _WX[1][x], wx2 = _WX[2][x], wx3 = _WX[3][x];
      let ar = 0, ag = 0, ab = 0, aa = 0;
      // 4x4 邻域，先横后纵
      let r0 = PR[b0 + x0] * wx0 + PR[b0 + x1] * wx1 + PR[b0 + x2] * wx2 + PR[b0 + x3] * wx3;
      let r1 = PR[b1 + x0] * wx0 + PR[b1 + x1] * wx1 + PR[b1 + x2] * wx2 + PR[b1 + x3] * wx3;
      let r2 = PR[b2 + x0] * wx0 + PR[b2 + x1] * wx1 + PR[b2 + x2] * wx2 + PR[b2 + x3] * wx3;
      let r3 = PR[b3 + x0] * wx0 + PR[b3 + x1] * wx1 + PR[b3 + x2] * wx2 + PR[b3 + x3] * wx3;
      ar = r0 * wy0 + r1 * wy1 + r2 * wy2 + r3 * wy3;

      const g0 = PG[b0 + x0] * wx0 + PG[b0 + x1] * wx1 + PG[b0 + x2] * wx2 + PG[b0 + x3] * wx3;
      const g1 = PG[b1 + x0] * wx0 + PG[b1 + x1] * wx1 + PG[b1 + x2] * wx2 + PG[b1 + x3] * wx3;
      const g2 = PG[b2 + x0] * wx0 + PG[b2 + x1] * wx1 + PG[b2 + x2] * wx2 + PG[b2 + x3] * wx3;
      const g3 = PG[b3 + x0] * wx0 + PG[b3 + x1] * wx1 + PG[b3 + x2] * wx2 + PG[b3 + x3] * wx3;
      ag = g0 * wy0 + g1 * wy1 + g2 * wy2 + g3 * wy3;

      const b0r = PB[b0 + x0] * wx0 + PB[b0 + x1] * wx1 + PB[b0 + x2] * wx2 + PB[b0 + x3] * wx3;
      const b1r = PB[b1 + x0] * wx0 + PB[b1 + x1] * wx1 + PB[b1 + x2] * wx2 + PB[b1 + x3] * wx3;
      const b2r = PB[b2 + x0] * wx0 + PB[b2 + x1] * wx1 + PB[b2 + x2] * wx2 + PB[b2 + x3] * wx3;
      const b3r = PB[b3 + x0] * wx0 + PB[b3 + x1] * wx1 + PB[b3 + x2] * wx2 + PB[b3 + x3] * wx3;
      ab = b0r * wy0 + b1r * wy1 + b2r * wy2 + b3r * wy3;

      const a0 = PA[b0 + x0] * wx0 + PA[b0 + x1] * wx1 + PA[b0 + x2] * wx2 + PA[b0 + x3] * wx3;
      const a1 = PA[b1 + x0] * wx0 + PA[b1 + x1] * wx1 + PA[b1 + x2] * wx2 + PA[b1 + x3] * wx3;
      const a2 = PA[b2 + x0] * wx0 + PA[b2 + x1] * wx1 + PA[b2 + x2] * wx2 + PA[b2 + x3] * wx3;
      const a3 = PA[b3 + x0] * wx0 + PA[b3 + x1] * wx1 + PA[b3 + x2] * wx2 + PA[b3 + x3] * wx3;
      aa = a0 * wy0 + a1 * wy1 + a2 * wy2 + a3 * wy3;

      if (aa > 0.004) {
        const inv = 1 / aa;
        d[o] = Math.min(255, ar * inv);
        d[o + 1] = Math.min(255, ag * inv);
        d[o + 2] = Math.min(255, ab * inv);
        d[o + 3] = Math.min(1, aa) * 255;
      } else {
        d[o + 3] = 0;
      }
      o += 4;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}


class MapView {
  constructor(canvas, opts) {
    opts = opts || {};
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.k = 4; this.ox = 0; this.oy = 0;
    this.alpha = opts.alpha === undefined ? 0.82 : opts.alpha;
    this.colors = null;
    this.showPts = true;
    this.showMtr = false;
    this.showRelief = opts.relief !== false;
    this.baseKind = opts.base || 'map';   // map | air | relief
    this.veil = opts.veil || 0;
    this.minK = 1; this.maxK = 40;
    this._raf = 0;
    ALL_VIEWS.push(this);
    this._drag = null;
    this._moved = 0;
    this.onHover = null; this.onClick = null; this.onLeave = null;
    this.img = new Image();
    this.img.src = 'assets/gis-relief.webp';
    this.img.onload = () => this.schedule();
    this._fit();
    this._bind();
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => { this._resize(); this.schedule(); });
      this._ro.observe(canvas.parentElement || canvas);
    }
    this._resize();
  }
  set colors(v) { this._colors = v; this._raster = null; }
  get colors() { return this._colors; }
  _resize() {
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.cv.width = Math.max(1, Math.round(r.width * dpr));
    this.cv.height = Math.max(1, Math.round(r.height * dpr));
    this.W = r.width; this.H = r.height;
    if (!this._userMoved) this._fit();
  }
  _fit() {
    const W = this.W || this.cv.clientWidth || 800;
    const H = this.H || this.cv.clientHeight || 500;
    const pad = 10;
    this.k = Math.min((W - pad * 2) / NX, (H - pad * 2) / NY);
    this.ox = (W - NX * this.k) / 2;
    this.oy = (H - NY * this.k) / 2;
    this._fitted = true;
  }
  fit() { this._userMoved = false; this._fit(); this.schedule(); }
  zoomBy(f, mx, my) {
    mx = mx === undefined ? this.W / 2 : mx;
    my = my === undefined ? this.H / 2 : my;
    const k2 = Math.min(this.maxK, Math.max(this.minK, this.k * f));
    const wx = (mx - this.ox) / this.k, wy = (my - this.oy) / this.k;
    this.k = k2;
    this.ox = mx - wx * k2;
    this.oy = my - wy * k2;
    this._userMoved = true;
    this.schedule();
  }
  _bind() {
    const cv = this.cv;
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      this.zoomBy(e.deltaY < 0 ? 1.16 : 1 / 1.16, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    cv.addEventListener('pointerdown', e => {
      this._drag = { x: e.clientX, y: e.clientY };
      this._moved = 0;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      if (this._drag) {
        const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y;
        this._moved += Math.abs(dx) + Math.abs(dy);
        this.ox += dx; this.oy += dy;
        this._userMoved = true;
        this._drag = { x: e.clientX, y: e.clientY };
        this.schedule();
        return;
      }
      if (this.onHover) this.onHover(e.clientX - r.left, e.clientY - r.top, e);
    });
    const end = e => {
      if (this._drag && this._moved < 4 && this.onClick) {
        const r = cv.getBoundingClientRect();
        this.onClick(e.clientX - r.left, e.clientY - r.top);
      }
      this._drag = null;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', () => { this._drag = null; });
    cv.addEventListener('pointerleave', () => { if (this.onLeave) this.onLeave(); });
  }
  cellAtScreen(sx, sy) {
    const gx = (sx - this.ox) / this.k, gy = NY - (sy - this.oy) / this.k;
    const i = Math.floor(gx), j = Math.floor(gy);
    if (i < 0 || j < 0 || i >= NX || j >= NY) return -1;
    return CELL_AT[j * NX + i];
  }
  ptsAtScreen() {
    return GOLD.map(p => {
      const i = (p.lon - LON0) / DLON, j = (p.lat - LAT0) / DLAT;
      return { x: this.ox + (i + 0.5) * this.k, y: this.oy + (NY - j - 0.5) * this.k, p };
    });
  }
  schedule() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.draw(); });
  }
  _tileZoom() {
    // 让一个 500 m 网格在屏幕上约占用 k 像素，反推合适的瓦片层级
    const z = Math.round(Math.log2(Math.max(1, this.k * 290)));
    return Math.max(9, Math.min(15, z));
  }
  /* 画地政总署瓦片底图；返回 false 表示仍有瓦片在路上 */
  _drawTiles(ctx) {
    const z = this._tileZoom(), n = 1 << z;
    const gx0 = (0 - this.ox) / this.k - 0.5;
    const gx1 = (this.W - this.ox) / this.k - 0.5;
    const gyT = NY - (0 - this.oy) / this.k - 0.5;
    const gyB = NY - (this.H - this.oy) / this.k - 0.5;
    const lonW = LON0 + Math.min(gx0, gx1) * DLON;
    const lonE = LON0 + Math.max(gx0, gx1) * DLON;
    const latN = LAT0 + Math.max(gyT, gyB) * DLAT;
    const latS = LAT0 + Math.min(gyT, gyB) * DLAT;

    const x0 = Math.floor(lon2tileX(lonW, n)), x1 = Math.floor(lon2tileX(lonE, n));
    const y0 = Math.floor(lat2tileY(latN, n)), y1 = Math.floor(lat2tileY(latS, n));
    if (x1 - x0 > 18 || y1 - y0 > 18) return false;   // 视野过宽（缩得很小）时不铺瓦片

    let all = true;
    for (let tx = x0; tx <= x1; tx++) {
      for (let ty = y0; ty <= y1; ty++) {
        const im = tileImage(this.baseKind, z, tx, ty, () => this.schedule());
        if (!im) { all = false; continue; }
        const w = tileX2lon(tx, n), e = tileX2lon(tx + 1, n);
        const nn = tileY2lat(ty, n), ss = tileY2lat(ty + 1, n);
        const px = this.ox + ((w - LON0) / DLON + 0.5) * this.k;
        const py = this.oy + (NY - (nn - LAT0) / DLAT - 0.5) * this.k;
        const pw = ((e - w) / DLON) * this.k;
        const ph = ((nn - ss) / DLAT) * this.k;
        ctx.drawImage(im, px, py, pw + 0.7, ph + 0.7);
      }
    }
    return all;
  }

  draw() {
    const ctx = this.ctx, dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.fillStyle = '#dcebf5';
    ctx.fillRect(0, 0, this.W, this.H);

    const mw = NX * this.k, mh = NY * this.k;
    let tilesOk = false;
    if (this.baseKind !== 'relief') {
      ctx.save();
      tilesOk = this._drawTiles(ctx);
      ctx.restore();
    }

    // 瓦片未到位时用晕渲图占位；选了「晕渲」则始终用它
    if (this.showRelief && this.img.complete && this.img.naturalWidth &&
        (this.baseKind === 'relief' || !tilesOk)) {
      ctx.globalAlpha = this.baseKind === 'relief' ? 1 : 0.9;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.img, this.ox, this.oy, mw, mh);
      ctx.globalAlpha = 1;
    }

    if (this.veil > 0) {
      ctx.globalAlpha = this.veil;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
    }

    if (this.colors) {
      if (!this._raster) this._raster = buildFieldRaster(this.colors);
      const mw = NX * this.k, mh = NY * this.k;
      const dpr = this.dpr || 1;
      if (!this._fcv) this._fcv = document.createElement('canvas');
      const fcv = this._fcv;
      const needW = Math.round(this.W * dpr), needH = Math.round(this.H * dpr);
      if (fcv.width !== needW || fcv.height !== needH) { fcv.width = needW; fcv.height = needH; }
      const fx = fcv.getContext('2d');
      fx.setTransform(1, 0, 0, 1, 0, 0);
      fx.clearRect(0, 0, needW, needH);
      fx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.imageSmoothingEnabled = true;
      fx.imageSmoothingQuality = 'high';
      fx.drawImage(this._raster, this.ox, this.oy, mw, mh);
      if (COAST_OK && COAST.naturalWidth) {
        fx.globalCompositeOperation = 'destination-in';
        fx.drawImage(COAST, this.ox, this.oy, mw, mh);
        fx.globalCompositeOperation = 'source-over';
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = this.alpha;
      ctx.drawImage(fcv, 0, 0);
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    drawMtrLines(ctx, this);

    if (this.showPts) {
      const pts = this.ptsAtScreen();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(255,255,255,.95)';
      for (const q of pts) {
        if (q.x < -20 || q.y < -20 || q.x > this.W + 20 || q.y > this.H + 20) continue;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#e63946';
        ctx.fill();
        ctx.stroke();
      }
    }

    drawPlaceLabels(ctx, this);
    drawScaleBar(ctx, this);
  }
}

/* ============================================================
 * 三维地形（three.js）
 * ============================================================ */
const VF = 1;         // 垂直夸张倍数直接由滑块给出：y = elev * vexag
let T3 = null;

class Terrain3D {
  constructor(canvas) {
    this.cv = canvas;
    this.field = 'elev';
    this.U = 3;              // 每格细分数：3 → 167 m 三角网
    this.vexag = 16;
    this.theta = 0.46;
    this.phi = 0.80;
    this.radius = 88000;
    this.target = new THREE.Vector3(0, 0, 0);
    this.auto = true;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 200, 500000);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.46));
    const d1 = new THREE.DirectionalLight(0xfff6e8, 0.72); d1.position.set(0.62, 1.0, 0.55); this.scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xcfe6f7, 0.20); d2.position.set(-0.85, 0.45, -0.62); this.scene.add(d2);

    // 海平面
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(NX * CELL * 1.04, NY * CELL * 1.04),
      new THREE.MeshBasicMaterial({ color: 0x7ea3ba })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -6;
    this.scene.add(sea);

    this._buildVertexGrid();
    this._buildMesh();
    this._bind();
    this._resize();
    this.active = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver(es => { this.active = es[0].isIntersecting; }, { threshold: 0.02 })
        .observe(canvas);
    }
    if (window.ResizeObserver) new ResizeObserver(() => this._resize()).observe(canvas.parentElement || canvas);
    this._loop();
  }

  _buildVertexGrid() {
    // 基础格网：格角高程（由相邻 4 个格平均）
    const bx = NX + 1, by = NY + 1;
    const bh = new Float32Array(bx * by);
    const bok = new Uint8Array(bx * by);
    for (let y = 0; y <= NY; y++) {
      for (let x = 0; x <= NX; x++) {
        let sum = 0, cnt = 0;
        for (let dy = -1; dy <= 0; dy++) {
          for (let dx = -1; dx <= 0; dx++) {
            const ci = x + dx, cj = y + dy;
            if (ci < 0 || cj < 0 || ci >= NX || cj >= NY) continue;
            const n = CELL_AT[cj * NX + ci];
            if (n < 0) continue;
            sum += F.elev[n] || 0; cnt++;
          }
        }
        const vi = y * bx + x;
        if (cnt > 0) { bok[vi] = 1; bh[vi] = sum / cnt; }
      }
    }
    // 两遍 3x3 平滑，压掉 500 m 单格尖刺
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(bh);
      for (let y = 1; y < NY; y++) {
        for (let x = 1; x < NX; x++) {
          const vi = y * bx + x;
          if (!bok[vi]) continue;
          let acc = 0, wsum = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const jj = (y + dy) * bx + (x + dx);
              if (!bok[jj]) continue;
              const wt = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0) ? 2 : 1;
              acc += bh[jj] * wt; wsum += wt;
            }
          }
          if (wsum > 0) out[vi] = acc / wsum;
        }
      }
      bh.set(out);
    }

    // 细化：每个 500 m 格再分 U x U，双线性取高程 → 山体不再是斜面折片
    const U = this.U;
    this.VX = NX * U + 1; this.VY = NY * U + 1;
    this.vh = new Float32Array(this.VX * this.VY);
    this.vok = new Uint8Array(this.VX * this.VY);
    for (let Y = 0; Y < this.VY; Y++) {
      const sy = Y / U, j0 = Math.min(NY - 1, Math.floor(sy)), fy = sy - j0;
      for (let X = 0; X < this.VX; X++) {
        const sx = X / U, i0 = Math.min(NX - 1, Math.floor(sx)), fx = sx - i0;
        const a = j0 * bx + i0, b = a + 1, c = a + bx, d = c + 1;
        const vi = Y * this.VX + X;
        // 只要四角里有一格有效就成点，避免岸线出现锯齿状碎齿
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy, w11 = fx * fy;
        let hsum = 0, wsum = 0;
        if (bok[a]) { hsum += bh[a] * w00; wsum += w00; }
        if (bok[b]) { hsum += bh[b] * w10; wsum += w10; }
        if (bok[c]) { hsum += bh[c] * w01; wsum += w01; }
        if (bok[d]) { hsum += bh[d] * w11; wsum += w11; }
        if (wsum <= 0.0001) continue;
        this.vok[vi] = 1;
        this.vh[vi] = hsum / wsum;
      }
    }
    // 细化网格再做两遍轻平滑：山脊圆润，不再是折纸状尖锥
    const VX = this.VX, VY = this.VY;
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(this.vh);
      for (let Y = 1; Y < VY - 1; Y++) {
        for (let X = 1; X < VX - 1; X++) {
          const vi = Y * VX + X;
          if (!this.vok[vi]) continue;
          let acc = 0, ws = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const jj = vi + dy * VX + dx;
              if (!this.vok[jj]) continue;
              const w = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0) ? 2 : 1;
              acc += this.vh[jj] * w; ws += w;
            }
          }
          if (ws) out[vi] = acc / ws;
        }
      }
      this.vh.set(out);
    }
  }

  _buildMesh() {
    const U = this.U, VX = this.VX, VY = this.VY;
    const pos = [], col = [], idx = [];
    for (let Y = 0; Y < VY; Y++) {
      for (let X = 0; X < VX; X++) {
        const vi = Y * VX + X;
        const wx = ((X / U) - NX / 2) * CELL;
        const wz = (NY / 2 - (Y / U)) * CELL;
        const h = this.vok[vi] ? this.vh[vi] * this.vexag * VF : 0;
        pos.push(wx, h, wz);
        col.push(0.82, 0.87, 0.92);
      }
    }
    for (let Y = 0; Y < VY - 1; Y++) {
      for (let X = 0; X < VX - 1; X++) {
        const i = Math.floor(X / U), j = Math.floor(Y / U);
        if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
        if (CELL_AT[j * NX + i] < 0) continue;
        const a = Y * VX + X, b = a + 1, d = (Y + 1) * VX + X, c = d + 1;
        if (!(this.vok[a] && this.vok[b] && this.vok[c] && this.vok[d])) continue;
        idx.push(a, c, b, a, d, c);
      }
    }
    // 去掉外围孤立碎块：整格有效且邻域足够才成面
    const keep = [];
    for (let Y = 0; Y < VY - 1; Y++) {
      for (let X = 0; X < VX - 1; X++) {
        const i = Math.floor(X / U), j = Math.floor(Y / U);
        if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
        if (CELL_AT[j * NX + i] < 0) continue;
        let nb = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ii = i + dx, jj = j + dy;
            if (ii < 0 || jj < 0 || ii >= NX || jj >= NY) continue;
            if (CELL_AT[jj * NX + ii] >= 0) nb++;
          }
        }
        if (nb >= 5) keep.push(Y, X);
      }
    }
    const idx2 = [];
    for (let k = 0; k < keep.length; k += 2) {
      const Y = keep[k], X = keep[k + 1];
      const a = Y * VX + X, b = a + 1, d = (Y + 1) * VX + X, c = d + 1;
      idx2.push(a, c, b, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(VX * VY * 2), 2));
    g.setIndex(idx2);
    g.computeVertexNormals();
    this.geo = g;
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.scene.add(this.mesh);
    this._buildLabels();
    this.updateColors();
  }

  /* 三维空间里的区名标牌：始终朝向相机，用来定位"这是哪一片" */
  _buildLabels() {
    const grp = new THREE.Group();
    this.labelSprites = [];
    const mk = (text, big) => {
      const pad = 18, fs = big ? 54 : 44;
      const cvs = document.createElement('canvas');
      const ctx = cvs.getContext('2d');
      const f = `${big ? 800 : 700} ${fs}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ctx.font = f;
      const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
      const h = fs + pad * 2;
      cvs.width = w; cvs.height = h;
      const c2 = cvs.getContext('2d');
      c2.font = f;
      c2.textAlign = 'center';
      c2.textBaseline = 'middle';
      c2.lineJoin = 'round';
      c2.lineWidth = 9;
      c2.strokeStyle = 'rgba(255,255,255,.95)';
      c2.strokeText(text, w / 2, h / 2);
      c2.fillStyle = big ? '#12314d' : '#2f4a63';
      c2.fillText(text, w / 2, h / 2);
      const tex = new THREE.CanvasTexture(cvs);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, depthTest: false, depthWrite: false,
      }));
      const scl = big ? 2400 : 1900;
      sp.scale.set(scl * w / h, scl, 1);
      return sp;
    };

    for (const d of DISTRICTS) {
      const i = (d[1] - LON0) / DLON, j = (d[2] - LAT0) / DLAT;
      if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
      const n = CELL_AT[Math.round(j) * NX + Math.round(i)];
      if (n < 0) continue;
      const wx = (i - NX / 2) * CELL;
      const wz = (NY / 2 - j) * CELL;
      const wy = (F.elev[n] || 0) * this.vexag + 3200;
      const sp = mk(d[0], true);
      sp.position.set(wx, wy, wz);
      grp.add(sp);
      this.labelSprites.push({ sprite: sp, text: d[0] });
    }
    this.labelGroup = grp;
    this.scene.add(grp);
  }

  _vertFieldValue(X, Y) {
    const cx = X - 0.5, cy = Y - 0.5;
    const i0 = Math.floor(cx), j0 = Math.floor(cy);
    const fx = cx - i0, fy = cy - j0;
    let sum = 0, wsum = 0;
    for (let dj = 0; dj <= 1; dj++) {
      for (let di = 0; di <= 1; di++) {
        const i = i0 + di, j = j0 + dj;
        if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
        const n = CELL_AT[j * NX + i];
        if (n < 0) continue;
        const v = F[this.field][n];
        if (v === null || v === undefined || isNaN(v)) continue;
        const w = (di ? fx : 1 - fx) * (dj ? fy : 1 - fy);
        if (w <= 0.001) continue;
        sum += v * w; wsum += w;
      }
    }
    return wsum > 0.001 ? sum / wsum : null;
  }

  updateColors() {
    const f = FBY[this.field] || FBY.risk;
    const attr = this.geo.getAttribute('color');
    const arr = attr.array;
    const U = this.U;
    for (let Y = 0; Y < this.VY; Y++) {
      for (let X = 0; X < this.VX; X++) {
        const o = (Y * this.VX + X) * 3;
        const v = this._vertFieldValue(X / U, Y / U);
        if (v === null) { arr[o] = 0.82; arr[o + 1] = 0.87; arr[o + 2] = 0.92; continue; }
        const t = normVal(this.field, v);
        const c = rampRgb(f.ramp, t === null ? 0 : t);
        arr[o] = c[0] / 255; arr[o + 1] = c[1] / 255; arr[o + 2] = c[2] / 255;
      }
    }
    attr.needsUpdate = true;
  }

  setField(k) { this.field = k; this.updateColors(); }

  /* 航拍影像贴图：拼接地政总署 z12 正射影像，贴到地形曲面 */
  async _loadAerial() {
    if (this.tex) { return this.tex; }
    if (this._texP) return this._texP;
    const z = 11, n = 1 << z;
    const x0 = Math.floor(lon2tileX(GM.minLon, n)), x1 = Math.floor(lon2tileX(GM.maxLon, n));
    const y0 = Math.floor(lat2tileY(GM.maxLat, n)), y1 = Math.floor(lat2tileY(GM.minLat, n));
    const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#cfe3f0'; ctx.fillRect(0, 0, W, H);

    const jobs = [];
    for (let tx = x0; tx <= x1; tx++) {
      for (let ty = y0; ty <= y1; ty++) {
        jobs.push(new Promise(res => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => { ctx.drawImage(im, (tx - x0) * 256, (ty - y0) * 256); res(1); };
          im.onerror = () => res(0);
          im.src = 'https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/' + z + '/' + tx + '/' + ty + '.png';
        }));
      }
    }
    const timeout = new Promise(r => setTimeout(r, 3500));
    this._texP = Promise.race([Promise.all(jobs), timeout]).then(() => {
      // UV：顶点 (x,y) → 经纬度 → 拼接图像素
      const uv = this.geo.getAttribute('uv');
      const arr = uv.array;
      const U = this.U;
      for (let Y = 0; Y < this.VY; Y++) {
        for (let X = 0; X < this.VX; X++) {
          const vi = Y * this.VX + X, o = vi * 2;
          const lon = LON0 + (X / U) * DLON, lat = LAT0 + (Y / U) * DLAT;
          const px = (lon2tileX(lon, n) - x0) * 256;
          const py = (lat2tileY(lat, n) - y0) * 256;
          arr[o] = px / W;
          arr[o + 1] = 1 - py / H;
        }
      }
      uv.needsUpdate = true;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      this.tex = tex;
      this.useTex = true;
      this.mesh.material.map = tex;
      this.mesh.material.vertexColors = false;
      this.mesh.material.needsUpdate = true;
      return tex;
    });
    return this._texP;
  }

  setAerial(on) {
    if (!on) {
      if (!this.tex) return;
      this.mesh.material.map = null;
      this.mesh.material.vertexColors = true;
      this.mesh.material.needsUpdate = true;
      return;
    }
    const apply = () => {
      this.mesh.material.map = this.tex;
      this.mesh.material.vertexColors = false;
      this.mesh.material.needsUpdate = true;
    };
    if (this.tex) apply(); else this._loadAerial().then(apply);
  }
  setVexag(v) {
    this.vexag = v;
    const pos = this.geo.getAttribute('position');
    const arr = pos.array;
    for (let y = 0; y <= NY; y++) {
      for (let x = 0; x <= NX; x++) {
        const vi = y * this.VX + x;
        arr[vi * 3 + 1] = (this.vok[vi] ? this.vh[vi] * this.vexag * VF : 0);
      }
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  setView(theta, phi, radius) {
    this.theta = theta; this.phi = phi; this.radius = radius;
  }

  _resize() {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
  }

  _bind() {
    const cv = this.cv;
    let drag = null, moved = 0, last = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, btn: e.button };
      moved = 0; last = null;
      this.auto = false;
      const sw = document.getElementById('autoRot');
      if (sw) sw.classList.remove('on');
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      moved += Math.abs(dx) + Math.abs(dy);
      drag = { x: e.clientX, y: e.clientY, btn: drag.btn };
      if (drag.btn === 2) {
        const s = this.radius * 0.0016;
        this.target.x -= dx * s * Math.cos(this.theta);
        this.target.z += dx * s * Math.sin(this.theta);
        this.target.x -= dy * s * Math.sin(this.theta) * 0.6;
        this.target.z -= dy * s * Math.cos(this.theta) * 0.6;
      } else {
        this.theta -= dx * 0.006;
        this.phi = Math.max(0.10, Math.min(1.52, this.phi - dy * 0.005));
      }
      last = { x: e.clientX, y: e.clientY };
    });
    cv.addEventListener('pointerup', e => {
      const wasDrag = moved;
      drag = null;
      if (wasDrag < 5) this._pick(e);
    });
    cv.addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      this.radius = Math.max(22000, Math.min(260000, this.radius * (e.deltaY > 0 ? 1.09 : 1 / 1.09)));
    }, { passive: false });
  }

  _pick(e) {
    const r = this.cv.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, this.camera);
    const hit = rc.intersectObject(this.mesh, false);
    const tip = document.getElementById('glTip');
    if (!hit.length) { if (tip) tip.style.opacity = 0; return; }
    const p = hit[0].point;
    const i = Math.floor(p.x / CELL + NX / 2);
    const j = Math.floor(NY / 2 - p.z / CELL);
    if (i < 0 || j < 0 || i >= NX || j >= NY) return;
    const n = CELL_AT[j * NX + i];
    if (n < 0) return;
    showPick(n);
    if (tip) {
      tip.innerHTML = `<b>${FBY[this.field].name}</b> ${fmtVal(this.field, F[this.field][n])}<br>高程 ${fmtVal('elev', F.elev[n])} · 社区 ${CSTPU[n] || '—'}`;
      tip.style.left = Math.min(r.width - 240, e.clientX - r.left + 14) + 'px';
      tip.style.top = Math.max(8, e.clientY - r.top - 10) + 'px';
      tip.style.opacity = 1;
      clearTimeout(this._tt);
      this._tt = setTimeout(() => tip.style.opacity = 0, 3600);
    }
  }

  /* 屏幕空间避让：重叠的区名自动隐藏，保证任一视角都读得清 */
  _fitLabels() {
    const list = this.labelSprites;
    if (!list || !list.length) return;
    const cam = this.camera;
    const W = this.cv.clientWidth || 800, H = this.cv.clientHeight || 500;
    const fov = cam.fov * Math.PI / 180;
    const v = new THREE.Vector3();
    const placed = [];
    for (const it of list) {
      v.copy(it.sprite.position).project(cam);
      if (v.z > 1 || v.z < -1) { it.sprite.visible = false; continue; }
      const x = (v.x * 0.5 + 0.5) * W;
      const y = (-v.y * 0.5 + 0.5) * H;
      if (x < -60 || y < -30 || x > W + 60 || y > H + 30) { it.sprite.visible = false; continue; }
      const dist = cam.position.distanceTo(it.sprite.position);
      const hpx = it.sprite.scale.y * H / (2 * dist * Math.tan(fov / 2));
      const wpx = hpx * (it.sprite.scale.x / it.sprite.scale.y);
      const box = [x - wpx / 2, y - hpx / 2, x + wpx / 2, y + hpx / 2];
      let vis = true;
      for (const b of placed) {
        if (!(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3])) { vis = false; break; }
      }
      it.sprite.visible = vis;
      if (vis) placed.push(box);
    }
  }

  _loop() {
    const t = () => {
      requestAnimationFrame(t);
      if (!this.active) return;
      if (this.auto) this.theta += 0.0016;
      this._fitLabels();
      const sp = Math.sin(this.phi), cp = Math.cos(this.phi);
      this.camera.position.set(
        this.target.x + this.radius * sp * Math.sin(this.theta),
        this.target.y + this.radius * cp,
        this.target.z + this.radius * sp * Math.cos(this.theta)
      );
      this.camera.lookAt(this.target);
      this.renderer.render(this.scene, this.camera);
    };
    t();
  }
}

/* ============================================================
 * 空间统计
 * ============================================================ */
function giStar(vals) {
  const n = NN;
  let sum = 0, sum2 = 0, cnt = 0;
  for (let i = 0; i < n; i++) { const v = vals[i]; if (v === null || isNaN(v)) continue; sum += v; sum2 += v * v; cnt++; }
  const mean = sum / cnt;
  const sd = Math.sqrt(Math.max(1e-12, sum2 / cnt - mean * mean));
  const z = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nb = NBR[i];
    let s = vals[i] || 0;
    for (let t = 0; t < nb.length; t++) s += (vals[nb[t]] || 0);
    const W = 1 + nb.length;
    const den = sd * Math.sqrt(Math.max(1e-12, (cnt * W - W * W) / (cnt - 1)));
    z[i] = den > 1e-12 ? (s - mean * W) / den : 0;
  }
  return z;
}

function localMoran(vals, perms) {
  perms = perms || 99;
  const n = NN;
  let sum = 0, cnt = 0;
  for (let i = 0; i < n; i++) { const v = vals[i]; if (v === null || isNaN(v)) continue; sum += v; cnt++; }
  const mean = sum / cnt;
  const z0 = new Float32Array(n);
  let m2 = 0;
  for (let i = 0; i < n; i++) { z0[i] = (vals[i] || 0) - mean; m2 += z0[i] * z0[i]; }
  m2 /= cnt;

  const lag = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nb = NBR[i];
    let s = 0;
    for (let t = 0; t < nb.length; t++) s += z0[nb[t]];
    lag[i] = nb.length ? s / nb.length : 0;
  }
  const Ii = new Float32Array(n);
  for (let i = 0; i < n; i++) Ii[i] = (z0[i] * lag[i]) / Math.max(1e-12, m2);

  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += z0[i] * lag[i]; den += z0[i] * z0[i]; }
  const globalI = den > 0 ? num / den : 0;

  // 条件置换检验
  const perm = new Float32Array(n);
  const pval = new Float32Array(n).fill(1);
  const tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) tmp[i] = z0[i];
  let geq = new Uint16Array(n);
  for (let it = 0; it < perms; it++) {
    for (let i = n - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = tmp[i]; tmp[i] = tmp[j]; tmp[j] = t;
    }
    for (let i = 0; i < n; i++) {
      const nb = NBR[i];
      let s = 0;
      for (let t = 0; t < nb.length; t++) s += tmp[nb[t]];
      const lg = nb.length ? s / nb.length : 0;
      // 条件置换：中心格取原值，仅邻域被打乱
      const Ip = (z0[i] * lg) / Math.max(1e-12, m2);
      if (Math.abs(Ip) >= Math.abs(Ii[i])) geq[i]++;
    }
  }
  for (let i = 0; i < n; i++) pval[i] = (geq[i] + 1) / (perms + 1);
  return { Ii, lag, z0, pval, globalI, mean };
}

function kdeRaster(points, bw) {
  const out = new Float32Array(NN);
  const pts = points.map(p => ({ i: (p.lon - LON0) / DLON, j: (p.lat - LAT0) / DLAT }));
  const rb = bw / CELL * 3;
  for (const p of pts) {
    const i0 = Math.max(0, Math.floor(p.i - rb)), i1 = Math.min(NX - 1, Math.ceil(p.i + rb));
    const j0 = Math.max(0, Math.floor(p.j - rb)), j1 = Math.min(NY - 1, Math.ceil(p.j + rb));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const n = CELL_AT[j * NX + i];
        if (n < 0) continue;
        const dx = (i - p.i) * CELL, dy = (j - p.j) * CELL;
        const d2 = dx * dx + dy * dy;
        out[n] += Math.exp(-0.5 * d2 / (bw * bw));
      }
    }
  }
  let mx = 0;
  for (let n = 0; n < NN; n++) if (out[n] > mx) mx = out[n];
  if (mx > 0) for (let n = 0; n < NN; n++) out[n] /= mx;
  return { raster: out, max: mx };
}

/* ============================================================
 * 页面渲染
 * ============================================================ */
const UI = {};

function setupHeroFields() {
  // 3D 着色字段
  const box = document.getElementById('glFields');
  const GL_VARS = ['elev', 'risk', 'slope', 'hand', 'twi', 'svi', 'pop', 'imperv', 'dBlack'];
  box.innerHTML = GL_VARS.map(k =>
    `<div class="chip${k === 'elev' ? ' on' : ''}" data-k="${k}">${FBY[k].name}</div>`).join('');
  box.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
    const k = c.dataset.k;
    if (T3) T3.setField(k);
    updateLegend(k, 'glLegendName', 'glLegendBar', 'glLgMin', 'glLgMax');
  });

  // 航拍贴图开关
  const swAerial = document.getElementById('swtAerial');
  if (swAerial) {
    swAerial.onclick = () => {
      const on = !swAerial.classList.contains('on');
      swAerial.classList.toggle('on', on);
      if (!T3) return;
      if (on) swAerial.classList.add('busy');
      const done = () => swAerial.classList.remove('busy');
      T3.setAerial(on);
      if (on) {
        if (T3._texP) T3._texP.then(done); else setTimeout(done, 1200);
      }
    };
  }

  // 2D 图层
  const box2 = document.getElementById('mapFields');
  box2.innerHTML = FIELDS.map(f =>
    `<div class="chip${f.k === 'risk' ? ' on' : ''}" data-k="${f.k}">${f.name}</div>`).join('');
  box2.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    box2.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
    setMapLayer(c.dataset.k);
  });
}

function updateLegend(k, nameId, barId, minId, maxId) {
  const f = FBY[k], d = FDOM[k];
  document.getElementById(nameId).textContent = f.name;
  document.getElementById(barId).style.background = legendGradient(f.ramp);
  document.getElementById(minId).textContent = fmtVal(k, d.lo).trim() || '0';
  document.getElementById(maxId).textContent = fmtVal(k, d.hi).trim() || '1';
}

function showPick(n) {
  const rows = [
    ['所属社区', CSTPU[n] || '—'],
    ['高程', fmtVal('elev', F.elev[n])],
    ['坡度', fmtVal('slope', F.slope[n])],
    ['HAND', fmtVal('hand', F.hand[n])],
    ['人口密度', fmtVal('pop', F.pop[n])],
    ['社会脆弱性', fmtVal('svi', F.svi[n])],
    ['复合暴露度', fmtVal('risk', F.risk[n])],
    ['历史受淹', F.hit[n] ? '命中' : '未命中'],
    ['经纬度', `${CLON[n].toFixed(4)}, ${CLAT[n].toFixed(4)}`],
  ];
  document.getElementById('pickInfo').innerHTML = rows.map(r =>
    `<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
}

/* ---------- 03 Gi* ---------- */
const HOT_VARS = ['risk', 'hit', 'pop', 'svi'];

function histOption(z) {
  const step = 0.25, NB = 72, ZMIN = -9;
  const bins = [];
  for (let b = 0; b < NB; b++) bins.push({ lo: ZMIN + b * step, c: 0 });
  for (let n = 0; n < NN; n++) {
    const b = Math.floor((z[n] - ZMIN) / step);
    if (b >= 0 && b < NB) bins[b].c++;
  }
  const nameAt = zv => bins[Math.min(NB - 1, Math.max(0, Math.round((zv - ZMIN) / step)))].lo.toFixed(2);
  return {
    grid: { left: 48, right: 20, top: 30, bottom: 44, containLabel: true },
    tooltip: { trigger: 'axis', formatter: p => `z ≈ ${(+p[0].name).toFixed(2)}<br>网格数 ${p[0].value}` },
    xAxis: {
      type: 'category', name: 'z 值', nameLocation: 'middle', nameGap: 26,
      data: bins.map(b => b.lo.toFixed(2)),
      axisLabel: { interval: 15, fontSize: 10, color: PALETTE.inkLight },
      axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false },
    },
    yAxis: {
      type: 'value', name: '网格数', nameTextStyle: { fontSize: 11, color: PALETTE.inkLight },
      splitLine: { lineStyle: { color: '#eef3f8' } },
      axisLabel: { fontSize: 10, color: PALETTE.inkLight },
    },
    series: [{
      type: 'bar', barWidth: '92%',
      data: bins.map(b => ({
        value: b.c,
        itemStyle: {
          color: b.lo >= 2.575 ? '#be1a26' : b.lo >= 1.96 ? '#eb6e54' : b.lo <= -2.575 ? '#1c488c' : b.lo <= -1.96 ? '#4e7cbe' : '#c9d7e3',
          borderRadius: [2, 2, 0, 0],
        },
      })),
      markLine: {
        silent: true, symbol: 'none',
        label: { fontSize: 9.5, color: PALETTE.inkLight, position: 'insideEndTop', formatter: p => p.data.name },
        lineStyle: { type: 'dashed', width: 1 },
        data: [
          { xAxis: nameAt(1.96), name: '+1.96', lineStyle: { color: '#eb6e54' } },
          { xAxis: nameAt(-1.96), name: '−1.96', lineStyle: { color: '#4e7cbe' } },
        ],
      },
    }],
  };
}

function setupHotspot() {
  const map = new MapView(document.getElementById('hotCanvas'), { alpha: 0.92, relief: true, veil: 0.42 });
  map.showPts = true;
  UI.hotMap = map;

  const box = document.getElementById('hotFields');
  box.innerHTML = HOT_VARS.map((k, i) =>
    `<div class="chip${i === 0 ? ' on' : ''}" data-k="${k}">${FBY[k].name}</div>`).join('');

  const hist = initChart(document.getElementById('hotHist'), histOption(new Float32Array(NN)));
  const cap = document.getElementById('hotCaption');

  function render(k) {
    const z = giStar(F[k]);
    UI.giZ = z;
    const cols = new Array(NN).fill(null);
    let n99 = 0, n95 = 0, nc95 = 0;
    for (let n = 0; n < NN; n++) {
      const v = z[n];
      if (v > 2.575) { cols[n] = 'rgba(190,26,38,.92)'; n99++; n95++; }
      else if (v > 1.96) { cols[n] = 'rgba(235,110,84,.86)'; n95++; }
      else if (v > 1.645) cols[n] = 'rgba(244,175,138,.74)';
      else if (v < -2.575) { cols[n] = 'rgba(28,72,140,.92)'; nc95++; }
      else if (v < -1.96) { cols[n] = 'rgba(78,124,190,.86)'; nc95++; }
      else if (v < -1.645) cols[n] = 'rgba(158,196,226,.72)';
      else cols[n] = 'rgba(228,235,242,.45)';
    }
    map.colors = cols;
    map.schedule();
    hist.setOption(histOption(z), true);

    document.getElementById('hotN99').textContent = n99.toLocaleString();
    document.getElementById('hotN95').textContent = n95.toLocaleString();
    document.getElementById('coldN95').textContent = nc95.toLocaleString();
    const share = (n95 + nc95) / NN * 100;
    document.getElementById('hotShare').textContent = share.toFixed(1) + '%';

    if (cap) {
      cap.style.display = 'block';
      cap.innerHTML = share > 40
        ? `<b>${FBY[k].name}</b>在当前分辨率下呈<b>极强的成片性</b>：${share.toFixed(1)}% 的网格统计显著。这说明该指标在地理上是区域性的，而非点状偶发——但它也意味着"东西南北都有显著区"，需要结合具体格网数值一起读，不能只看颜色。`
        : `<b>${FBY[k].name}</b>的显著格占 ${share.toFixed(1)}%，热点集中在少数成片区域。红蓝越集中，越适合按"片区"而不是"单点"去调度资源。`;
    }
  }

  box.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
    render(c.dataset.k);
  });

  render('risk');
}

/* ---------- 04 LISA ---------- */
const LISA_VARS = ['risk', 'hit', 'pop', 'svi'];

function moranOption(res) {
  const data = [[], [], [], []];
  for (let n = 0; n < NN; n++) {
    const zi = res.z0[n], lg = res.lag[n];
    const q = zi > 0 ? (lg > 0 ? 0 : 2) : (lg < 0 ? 1 : 3);
    data[q].push([zi, lg]);
  }
  const cols = ['rgba(214,45,45,.5)', 'rgba(44,94,168,.45)', 'rgba(247,151,60,.55)', 'rgba(150,196,224,.5)'];
  const names = ['高—高', '低—低', '高—低', '低—高'];
  return {
    grid: { left: 56, right: 24, top: 34, bottom: 48, containLabel: true },
    tooltip: { formatter: p => `偏差 ${p.value[0].toFixed(3)}<br>邻域 ${p.value[1].toFixed(3)}` },
    legend: { data: names, top: 0, itemWidth: 9, itemHeight: 9, textStyle: { fontSize: 10.5, color: PALETTE.inkLight } },
    xAxis: {
      name: '中心格偏差 (z)', nameLocation: 'middle', nameGap: 26, nameTextStyle: { fontSize: 10.5, color: PALETTE.inkLight },
      splitLine: { lineStyle: { color: '#eef3f8' } }, axisLine: { lineStyle: { color: PALETTE.line } },
      axisLabel: { fontSize: 9.5, color: PALETTE.inkLight },
    },
    yAxis: {
      name: '邻域滞后', nameLocation: 'middle', nameGap: 38, nameTextStyle: { fontSize: 10.5, color: PALETTE.inkLight },
      splitLine: { lineStyle: { color: '#eef3f8' } }, axisLine: { lineStyle: { color: PALETTE.line } },
      axisLabel: { fontSize: 9.5, color: PALETTE.inkLight },
    },
    series: names.map((nm, i) => ({
      name: nm, type: 'scatter', symbolSize: 3.2, large: true, largeThreshold: 800,
      itemStyle: { color: cols[i] }, data: data[i],
      markLine: i === 0 ? {
        silent: true, symbol: 'none',
        lineStyle: { color: '#c8d6e2', type: 'dashed', width: 1 },
        data: [{ xAxis: 0 }, { yAxis: 0 }],
      } : undefined,
    })),
  };
}

function setupLISA() {
  const map = new MapView(document.getElementById('lisaCanvas'), { alpha: 0.95, relief: true, veil: 0.46 });
  map.showPts = true;
  UI.lisaMap = map;

  const box = document.getElementById('lisaFields');
  box.innerHTML = LISA_VARS.map((k, i) =>
    `<div class="chip${i === 0 ? ' on' : ''}" data-k="${k}">${FBY[k].name}</div>`).join('');

  const scatter = initChart(document.getElementById('moranScatter'), moranOption(localMoran(F.risk, 8)));
  const cap = document.getElementById('lisaCaption');

  function render(k) {
    const res = localMoran(F[k], 99);
    UI.lisa = res;
    const cols = new Array(NN).fill(null);
    let hh = 0, ll = 0, hl = 0, lh = 0;
    for (let n = 0; n < NN; n++) {
      const sig = res.pval[n] <= 0.05;
      const zi = res.z0[n], lg = res.lag[n];
      let c = 'rgba(228,235,242,.42)';
      if (sig) {
        if (zi > 0 && lg > 0) { c = 'rgba(214,45,45,.92)'; hh++; }
        else if (zi < 0 && lg < 0) { c = 'rgba(44,94,168,.9)'; ll++; }
        else if (zi > 0 && lg < 0) { c = 'rgba(247,151,60,.95)'; hl++; }
        else { c = 'rgba(150,196,224,.85)'; lh++; }
      }
      cols[n] = c;
    }
    map.colors = cols;
    map.schedule();
    scatter.setOption(moranOption(res), true);

    document.getElementById('lisaHH').textContent = hh.toLocaleString();
    document.getElementById('lisaLL').textContent = ll.toLocaleString();
    document.getElementById('lisaHL').textContent = hl.toLocaleString();
    document.getElementById('moranTag').textContent = '全局 I = ' + res.globalI.toFixed(4);

    if (cap) {
      const strong = res.globalI > 0.6;
      cap.innerHTML = `全局 Moran's I = <b>${res.globalI.toFixed(3)}</b>（期望值 ${(-1 / (NN - 1)).toFixed(4)}）。`
        + (strong
          ? `远高于随机分布的期望值，说明<b>${FBY[k].name}</b>存在强烈的正空间自相关：相邻网格彼此相似，风险是"连片"而不是"撒点"。`
          : `高于随机期望，说明<b>${FBY[k].name}</b>存在中等强度的空间聚集。`)
        + (hl === 0
          ? ' 当前变量下<b>没有</b>统计显著的高—低异常格——这类"孤岛高分"被强聚集性掩盖了，只有在切换变量或放大到更细尺度时才可能出现。'
          : ` 其中 <b>${hl}</b> 个高—低异常格最值得单独核查：它们自身高、周边低，是多边形平均最容易抹平的对象。`);
    }
  }

  box.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
    render(c.dataset.k);
  });

  render('risk');
}

/* ---------- 05 KDE ---------- */
function setupKDE() {
  const map = new MapView(document.getElementById('kdeCanvas'), { alpha: 0.9, relief: true, veil: 0.38 });
  map.showPts = true;
  UI.kdeMap = map;

  const dates = [...new Set(GOLD.map(p => p.date))].sort();
  const active = new Set(dates);
  const box = document.getElementById('kdeDates');
  box.innerHTML = dates.map(d => `<div class="chip on" data-d="${d}">${d.slice(2)}</div>`).join('');
  box.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    const d = c.dataset.d;
    if (active.has(d)) { active.delete(d); c.classList.remove('on'); }
    else { active.add(d); c.classList.add('on'); }
    redraw();
  });

  document.getElementById('kdeLgRamp').style.background =
    'linear-gradient(90deg,#eaf6f3 0%,#b7e2da 25%,#4fada0 55%,#f0b429 80%,#d92b3a 100%)';

  let bw = 1200;
  function redraw() {
    const pts = GOLD.filter(p => active.has(p.date));
    const r = kdeRaster(pts, bw);
    const cols = new Array(NN).fill(null);
    for (let n = 0; n < NN; n++) {
      const v = r.raster[n];
      if (v < 0.02) { cols[n] = null; continue; }
      let rgb;
      if (v < 0.25) rgb = [183 + (79 - 183) * (v / 0.25), 226, 218];
      else if (v < 0.55) rgb = [79 + (42 - 79) * ((v - 0.25) / 0.3), 173 + (120 - 173) * ((v - 0.25) / 0.3), 160 + (90 - 160) * ((v - 0.25) / 0.3)];
      else if (v < 0.8) rgb = [240, 180 + (60 - 180) * ((v - 0.55) / 0.25), 66 + (40 - 66) * ((v - 0.55) / 0.25)];
      else rgb = [217, 43 + (120 - 43) * ((v - 0.8) / 0.2), 58];
      cols[n] = cssRgb(rgb.map(x => Math.round(x)), Math.min(0.95, 0.15 + v * 0.9));
    }
    map.colors = cols;
    map.schedule();

    // 热点前三：密度峰的最近事件点
    const peaks = [];
    for (let n = 0; n < NN; n++) peaks.push([r.raster[n], n]);
    peaks.sort((a, b) => b[0] - a[0]);
    const picked = [];
    for (const [v, n] of peaks) {
      if (picked.length >= 3) break;
      if (picked.some(q => Math.hypot(CI[q] - CI[n], CJ[q] - CJ[n]) < 4)) continue;
      picked.push(n);
    }
    document.getElementById('kdeTop').innerHTML = picked.map(n => {
      let best = null, bd = 1e9;
      for (const p of pts) {
        const d = Math.hypot((p.lon - LON0) / DLON - CI[n], (p.lat - LAT0) / DLAT - CJ[n]);
        if (d < bd) { bd = d; best = p; }
      }
      return `<div class="row"><span>${best ? best.place.split(' ')[0] : CSTPU[n]}</span><b>${(r.raster[n] * 100).toFixed(0)}%</b></div>`;
    }).join('') || '—';
  }
  UI.kdeRedraw = redraw;

  const bwEl = document.getElementById('kdeBw');
  bwEl.addEventListener('input', () => {
    bw = +bwEl.value;
    document.getElementById('kdeBwV').textContent = (bw / 1000).toFixed(1) + 'km';
    redraw();
  });
  redraw();
}

/* ---------- 06 缓冲区 ---------- */
function setupBuffer() {
  const rows = BUF.slice(0, 18);
  document.getElementById('bufCount').textContent = BUF.length + ' 个事件点';
  const tb = document.querySelector('#bufTable tbody');
  tb.innerHTML = BUF.map(b => {
    const cls = b.risk500 >= 0.7 ? 'hi' : b.risk500 >= 0.5 ? 'mid' : 'lo';
    return `<tr>
      <td>${b.place}</td>
      <td class="num" style="white-space:nowrap">${b.date}</td>
      <td class="num">${b.n500}</td>
      <td class="num"><span class="badge ${cls}">${b.risk500.toFixed(3)}</span></td>
      <td class="num">${b.risk1000.toFixed(3)}</td>
      <td class="num">${(b.hi1000 * 100).toFixed(0)}%</td>
    </tr>`;
  }).join('');

  initChart(document.getElementById('bufChart'), {
    grid: { left: 96, right: 30, top: 34, bottom: 30, containLabel: true },
    legend: { top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11, color: PALETTE.inkLight } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: {
      type: 'value', max: 1, name: '平均暴露度', nameLocation: 'middle', nameGap: 26,
      nameTextStyle: { fontSize: 10.5, color: PALETTE.inkLight },
      splitLine: { lineStyle: { color: '#eef3f8' } },
      axisLabel: { fontSize: 10, color: PALETTE.inkLight },
    },
    yAxis: {
      type: 'category', inverse: true,
      data: rows.map(b => b.place.split(' ')[0]),
      axisLabel: { fontSize: 10.5, color: PALETTE.ink, width: 84, overflow: 'truncate' },
      axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false },
    },
    series: [
      {
        name: '500 m 缓冲', type: 'bar', barWidth: 6, barGap: '30%',
        itemStyle: { color: '#2a9d8f', borderRadius: [0, 3, 3, 0] },
        data: rows.map(b => b.risk500),
      },
      {
        name: '1 km 缓冲', type: 'bar', barWidth: 6,
        itemStyle: { color: '#8fc4e4', borderRadius: [0, 3, 3, 0] },
        data: rows.map(b => b.risk1000),
      },
    ],
  });
}

/* ---------- 07 剖面 ---------- */
function setupProfile() {
  const chart = initChart(document.getElementById('profChart'), {});
  const rowsEl = document.getElementById('profRow');

  function draw(j) {
    const xs = [], elev = [], risk = [];
    for (let i = 0; i < NX; i++) {
      const n = CELL_AT[j * NX + i];
      xs.push((i * 0.5).toFixed(1));
      if (n < 0) { elev.push(null); risk.push(null); }
      else { elev.push(F.elev[n]); risk.push(+(F.risk[n] * 100).toFixed(1)); }
    }
    const lat = (LAT0 + j * DLAT).toFixed(2);
    document.getElementById('profLabel').textContent = `北纬 ${lat}°`;
    document.getElementById('profRowV').textContent = 'j=' + j;
    chart.setOption({
      grid: { left: 56, right: 58, top: 42, bottom: 46, containLabel: true },
      legend: { top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11, color: PALETTE.inkLight } },
      tooltip: { trigger: 'axis', formatter: p => {
        const L = [`距西边界 ${p[0].axisValue} km`];
        p.forEach(s => L.push(`${s.marker}${s.seriesName} ${s.value === null ? '—' : s.value}`));
        return L.join('<br>');
      } },
      xAxis: {
        type: 'category', data: xs, boundaryGap: false,
        name: '东西向距离 (km)', nameLocation: 'middle', nameGap: 26,
        nameTextStyle: { fontSize: 10.5, color: PALETTE.inkLight },
        axisLabel: { interval: 19, fontSize: 9.5, color: PALETTE.inkLight },
        axisLine: { lineStyle: { color: PALETTE.line } }, axisTick: { show: false },
      },
      yAxis: [
        {
          type: 'value', name: '高程 (m)', nameTextStyle: { fontSize: 10.5, color: '#8a6a52' },
          splitLine: { lineStyle: { color: '#eef3f8' } },
          axisLabel: { fontSize: 9.5, color: PALETTE.inkLight },
        },
        {
          type: 'value', name: '暴露度 ×100', max: 100, nameTextStyle: { fontSize: 10.5, color: '#c0392b' },
          splitLine: { show: false },
          axisLabel: { fontSize: 9.5, color: PALETTE.inkLight },
        },
      ],
      series: [
        {
          name: '高程', type: 'line', data: elev, smooth: 0.35, symbol: 'none',
                  lineStyle: { width: 1.4, color: '#9c8a74', type: 'dashed' },
          areaStyle: { color: 'rgba(150,128,105,.13)' },
        },
        {
          name: '复合暴露度', type: 'line', yAxisIndex: 1, data: risk, smooth: 0.3, symbol: 'none',
          lineStyle: { width: 2, color: '#d9463f' },
          areaStyle: { color: 'rgba(217,70,63,.12)' },
        },
      ],
    }, true);
  }
  rowsEl.addEventListener('input', () => draw(+rowsEl.value));
  UI.profileDraw = draw;
  draw(+rowsEl.value);
}

/* ---------- 02 主地图 ---------- */
function setMapLayer(k) {
  UI.mapField = k;
  const f = FBY[k];
  const cols = new Array(NN).fill(null);
  for (let n = 0; n < NN; n++) {
    const t = normVal(k, F[k][n]);
    if (t === null) { cols[n] = null; continue; }
    cols[n] = rampCss(f.ramp, t, 0.9);
  }
  UI.map.colors = cols;
  UI.map.schedule();
  updateLegend(k, 'mapLgTitle', 'mapLgRamp', 'mapLgMin', 'mapLgMax');

  const d = FDOM[k];
  const arr = F[k].filter(v => v !== null && !isNaN(v)).slice().sort((a, b) => a - b);
  const q = p => arr[Math.min(arr.length - 1, Math.round(p * (arr.length - 1)))];
  document.getElementById('layerStat').innerHTML = [
    ['中位数', fmtVal(k, d.p50)],
    ['均值', fmtVal(k, d.mean)],
    ['P10', fmtVal(k, q(0.10))],
    ['P90', fmtVal(k, q(0.90))],
    ['说明', f.note],
  ].map(r => `<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
}

function setupMainMap() {
  const map = new MapView(document.getElementById('mapCanvas'), { alpha: 0.72, relief: true });
  UI.map = map;

  const tip = document.getElementById('mapTip');
  map.onHover = (x, y, e) => {
    const n = map.cellAtScreen(x, y);
    if (n < 0) { tip.style.opacity = 0; return; }
    const k = UI.mapField || 'risk';
    tip.innerHTML = `<b>${CSTPU[n] || '未知社区'}</b><br>${FBY[k].name} ${fmtVal(k, F[k][n])}<br>高程 ${fmtVal('elev', F.elev[n])} · 人口 ${(F.pop[n] || 0).toLocaleString()}`;
    tip.style.left = Math.min(map.W - 200, x + 14) + 'px';
    tip.style.top = Math.max(6, y - 8) + 'px';
    tip.style.opacity = 1;
  };
  map.onLeave = () => { tip.style.opacity = 0; };
  map.onClick = (x, y) => {
    const n = map.cellAtScreen(x, y);
    if (n >= 0) showPick(n);
  };

  document.getElementById('zoomIn').onclick = () => map.zoomBy(1.35);
  document.getElementById('zoomOut').onclick = () => map.zoomBy(1 / 1.35);
  document.getElementById('zoomFit').onclick = () => map.fit();
  const swPts = document.getElementById('swtPts');
  document.getElementById('togglePts').onclick = () => {
    map.showPts = !map.showPts;
    swPts.classList.toggle('on', map.showPts);
    map.schedule();
  };
  swPts.onclick = () => {
    map.showPts = !map.showPts;
    swPts.classList.toggle('on', map.showPts);
    map.schedule();
  };
  /* 港铁线路开关：主地图独有 */
  map.showMtr = true;
  const swMtr = document.getElementById('swtMtr');
  if (swMtr) {
    const togMtr = () => {
      map.showMtr = !map.showMtr;
      swMtr.classList.toggle('on', map.showMtr);
      map.schedule();
    };
    swMtr.onclick = togMtr;
    const btnMtr = document.getElementById('toggleMtr');
    if (btnMtr) btnMtr.onclick = togMtr;
  }
  const baseSeg = document.getElementById('baseSeg');
  if (baseSeg) {
    baseSeg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        const kind = b.dataset.b;
        baseSeg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        ALL_VIEWS.forEach(v => { v.baseKind = kind; v.schedule(); });
      };
    });
  }
  const alpha = document.getElementById('mapAlpha');
  alpha.addEventListener('input', () => {
    map.alpha = +alpha.value / 100;
    document.getElementById('mapAlphaV').textContent = alpha.value + '%';
    map.schedule();
  });

  setMapLayer('risk');
}

/* ---------- 3D 面板交互 ---------- */
function setupTerrainUI() {
  const vex = document.getElementById('vexag');
  vex.addEventListener('input', () => {
    const v = +vex.value;
    document.getElementById('vexagV').textContent = v.toFixed(1) + '×';
    T3.setVexag(v);
  });
  const sw = document.getElementById('autoRot');
  sw.onclick = () => { T3.auto = !T3.auto; sw.classList.toggle('on', T3.auto); };
  document.querySelectorAll('[data-view]').forEach(b => {
    b.onclick = () => {
      const v = b.dataset.view;
      if (v === 'top') T3.setView(0, 0.14, 86000);
      else if (v === 'tilt') T3.setView(0.46, 0.80, 88000);
      else T3.setView(-0.30, 1.16, 40000);
      T3.target.set(v === 'harbour' ? 3000 : 0, 0, v === 'harbour' ? 3000 : 0);
    };
  });
  updateLegend('elev', 'glLegendName', 'glLegendBar', 'glLgMin', 'glLgMax');
}

/* ============================================================
 * 初始化
 * ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  initCommon();
  setupHeroFields();

  try {
    T3 = new Terrain3D(document.getElementById('gl3d'));
    setupTerrainUI();
  } catch (err) {
    console.warn('[3D] WebGL 不可用：', err);
    const stage = document.querySelector('#g-3d .gl-stage');
    if (stage) stage.innerHTML = '<div style="display:grid;place-items:center;height:100%;padding:32px;text-align:center;font-size:13px;line-height:1.9;color:#5a6f83">'
      + '当前浏览器或显卡不支持 WebGL，三维地形无法渲染。<br>下方的二维图层地图、热点分析与空间自相关不受影响，可继续浏览。</div>';
  }

  setupMainMap();
  setupHotspot();
  setupLISA();
  setupKDE();
  setupBuffer();
  setupProfile();
});

/* 数据就绪，收起加载提示 */
try{var _bt=document.getElementById("bootTip");if(_bt){_bt.classList.add("gone");setTimeout(function(){_bt.remove&&_bt.remove()},600);}}catch(e){}
