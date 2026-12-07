/* ============================================================
 * 实时研判页 · HKO 开放数据 + OpenStreetMap + 2 小时响应面推演
 * 所有计算在浏览器现场完成，无后端
 * ============================================================ */
(function () {
  'use strict';

  // 数据包（pack-live.js）在脚本之前已加载，此处解码成运行时结构
  if (!window.GLITE && window.PACK_LIVE && window.buildLive) window.buildLive(window.PACK_LIVE);

  const GM = window.GLITE.meta;
  const NX = GM.nx, NY = GM.ny, NN = GM.n;
  const PI = window.GLITE.pi, PJ = window.GLITE.pj;
  const CI = new Uint8Array(NN), CJ = new Uint8Array(NN);
  for (let n = 0; n < NN; n++) { CI[n] = PI.charCodeAt(n); CJ[n] = PJ.charCodeAt(n); }
  const R = window.RESP;

  /* ---------------- 1. 网格索引与响应面数组 ---------------- */
  const KEY = n => CI[n] * 1000 + CJ[n];
  const look = new Map();
  for (let k = 0; k < R.grid.i.length; k++) look.set(R.grid.i[k] * 1000 + R.grid.j[k], k);

  const Z0 = new Float32Array(NN);
  const LOW = new Uint8Array(NN);
  const ZH = new Float32Array(NN);
  const POP = new Float32Array(NN);
  const LAND = new Float32Array(NN);
  const HAS = new Uint8Array(NN);
  for (let n = 0; n < NN; n++) {
    const k = look.get(KEY(n));
    if (k === undefined) continue;
    Z0[n] = R.grid.z0[k];
    LOW[n] = R.grid.lowland[k];
    ZH[n] = R.grid.zhand[k];
    POP[n] = R.grid.pop[k] || 0;
    LAND[n] = R.grid.land[k] === undefined ? 1 : R.grid.land[k];
    HAS[n] = 1;
  }

  const B = R.beta, RS = R.rsc;

  /* 给定情景，算出整场概率 */
  function field(rain2h, tide, r6, r24, surge) {
    const rlo = Math.min(rain2h, 15) / 15;
    const rhi = Math.max(0, Math.min(rain2h - 15, 125)) / 125;
    const r6n = (Math.log1p(Math.max(0, r6)) - RS.r6[0]) / RS.r6[1];
    const r24n = (Math.log1p(Math.max(0, r24)) - RS.r24[0]) / RS.r24[1];
    const tn = (tide - RS.tide[0]) / RS.tide[1];
    const sn = (surge - RS.surge[0]) / RS.surge[1];
    const base = B.r_lo * rlo + B.r_hi * rhi + B.tide * tn + B.surge * sn + B.r6n * r6n + B.r24n * r24n;
    const out = new Float32Array(NN);
    for (let n = 0; n < NN; n++) {
      if (!HAS[n]) continue;
      const z = Z0[n] + base
        + B.r_hiXlow * (rhi * LOW[n])
        + B.r_hiXhand * (rhi * ZH[n])
        + B.tideXlow * (tn * LOW[n]);
      out[n] = 1 / (1 + Math.exp(-z));
    }
    return out;
  }

  /* 无雨基线：只有被这场雨明显推高的格子才着色，避免晴天也一片红 */
  let P0 = null;
  function rebase(tide) { P0 = field(0, tide, 0, 0, 0); }
  const vis = n => HAS[n] && LAND[n] >= 0.25;
  const lifted = (p, n) => p[n] >= Math.max(0.045, (P0 ? P0[n] : 0) * 1.45);
  function thresholds(p) {
    const vals = [];
    for (let n = 0; n < NN; n++) if (vis(n)) vals.push(p[n]);
    vals.sort((a, b) => a - b);
    const q = t => vals[Math.min(vals.length - 1, Math.max(0, Math.floor(t * vals.length)))];
    return { n: vals.length, q50: q(.5), q75: q(.75), q90: q(.9), q98: q(.98) };
  }
  function summarize(p, th) {
    th = th || thresholds(p);
    let sum = 0, cnt = 0, hi = 0, pop = 0, top = 0;
    for (let n = 0; n < NN; n++) {
      if (!vis(n)) continue;
      sum += p[n]; cnt++;
      if (p[n] >= th.q90 && lifted(p, n)) { hi++; pop += POP[n]; }
      if (p[n] >= th.q98 && lifted(p, n)) top++;
    }
    return { mean: cnt ? sum / cnt : 0, hi, pop, top, n: cnt };
  }

  /* ---------------- 2. 色带 ---------------- */
  const RAMP = [[0, [242, 249, 253]], [0.16, [203, 230, 242]], [0.36, [255, 225, 168]],
                [0.56, [245, 176, 106]], [0.76, [228, 98, 60]], [1, [156, 27, 40]]];
  function ramp(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    for (let i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        const a = RAMP[i - 1], b = RAMP[i];
        const f = (t - a[0]) / Math.max(1e-9, b[0] - a[0]);
        return [0, 1, 2].map(j => Math.round(a[1][j] + (b[1][j] - a[1][j]) * f));
      }
    }
    return RAMP[RAMP.length - 1][1];
  }

  /* ---------------- 3. 概率场 → 连续色场（双线性插值 + 海岸线掩膜） ---------------- */
  // 每格 RES 个像素。逐像素对 500 m 网格做双线性插值，色带连续过渡，
  // 因此不会出现整齐的正方形色块；再用 1600 px 的真实海岸线掩膜裁边。
  const RES_FULL = 10, RES_FAST = 6;   // 拖动时用低分辨率，松手后补一张细的
  let RES = RES_FULL;
  let CW = NX * RES, CH = NY * RES;

  const ABS_MIN = 0.045;   // 绝对概率下限，避免小雨时用分位硬造出"高风险"

  // 连续色带查找表
  const NL = 256;
  const LUT = new Uint8Array(NL * 4);
  for (let i = 0; i < NL; i++) {
    const t = i / (NL - 1);
    const c = ramp(t);
    LUT[i * 4] = c[0]; LUT[i * 4 + 1] = c[1]; LUT[i * 4 + 2] = c[2];
    LUT[i * 4 + 3] = Math.round(242 * Math.min(1, Math.pow(t, 0.9) * 1.18));
  }

  const CANVAS = {};
  let MASK = new Image(), maskReady = false;
  MASK.onload = () => {
    maskReady = true;
    Object.keys(CANVAS).forEach(k => {
      const c = CANVAS[k];
      if (!c.last) return;
      paint(k, c.last.p, c.last.th, c.last.res);
    });
  };
  MASK.src = 'assets/coast.png';

  const FJ = new Float32Array(NX * NY);   // 画布行序的强度场（0 = 不着色）

  function paint(key, p, th, res) {
    res = res || RES_FULL;
    RES = res; CW = NX * res; CH = NY * res;
    let c = CANVAS[key];
    if (!c) {
      const mk = () => { const e = document.createElement('canvas'); e.width = CW; e.height = CH; return e; };
      c = CANVAS[key] = { el: mk(), out: mk(), overlay: null, url: null, last: null, res: res, img: null };
    }
    if (c.res !== res) {
      c.res = res;
      c.el.width = CW; c.el.height = CH;
      c.out.width = CW; c.out.height = CH;
      c.img = null;
    }
    c.last = { p, th, res };

    const t0 = Math.max(ABS_MIN, th.q50);
    const t1 = Math.max(t0 + 1e-4, th.q98);

    FJ.fill(0);
    for (let n = 0; n < NN; n++) {
      if (!vis(n) || !lifted(p, n)) continue;
      let v = (p[n] - t0) / (t1 - t0);
      if (v <= 0) continue;
      FJ[(NY - 1 - CJ[n]) * NX + CI[n]] = v > 1.1 ? 1.1 : v;
    }

    const ctx = c.el.getContext('2d');
    if (!c.img) c.img = ctx.createImageData(CW, CH);
    const img = c.img;
    const d = img.data;
    const inv = 1 / RES;
    let o = 0;
    for (let py = 0; py < CH; py++) {
      const fy = (py + 0.5) * inv - 0.5;
      const y0 = Math.floor(fy), wy = fy - y0;
      const ya = y0 < 0 ? 0 : y0 > NY - 1 ? NY - 1 : y0;
      const yb = y0 + 1 < 0 ? 0 : y0 + 1 > NY - 1 ? NY - 1 : y0 + 1;
      const rA = ya * NX, rB = yb * NX;
      for (let px = 0; px < CW; px++) {
        const fx = (px + 0.5) * inv - 0.5;
        const x0 = Math.floor(fx), wx = fx - x0;
        const xa = x0 < 0 ? 0 : x0 > NX - 1 ? NX - 1 : x0;
        const xb = x0 + 1 < 0 ? 0 : x0 + 1 > NX - 1 ? NX - 1 : x0 + 1;
        const v = (FJ[rA + xa] * (1 - wx) + FJ[rA + xb] * wx) * (1 - wy)
                + (FJ[rB + xa] * (1 - wx) + FJ[rB + xb] * wx) * wy;
        if (v <= 0.006) { d[o + 3] = 0; o += 4; continue; }
        const gi = (v >= 1 ? NL - 1 : (v * (NL - 1)) | 0) * 4;
        d[o] = LUT[gi]; d[o + 1] = LUT[gi + 1]; d[o + 2] = LUT[gi + 2];
        d[o + 3] = v > 1 ? Math.min(255, LUT[gi + 3] * 1.06) : LUT[gi + 3];
        o += 4;
      }
    }
    ctx.putImageData(img, 0, 0);

    // 按真实岸线裁剪，避免色场溢到海面
    const ox = c.out.getContext('2d');
    ox.clearRect(0, 0, CW, CH);
    ox.globalCompositeOperation = 'source-over';
    ox.drawImage(c.el, 0, 0);
    if (maskReady) {
      ox.globalCompositeOperation = 'destination-in';
      ox.imageSmoothingEnabled = true;
      ox.drawImage(MASK, 0, 0, CW, CH);
      ox.globalCompositeOperation = 'source-over';
    }

    c.url = c.out.toDataURL('image/png');
    if (c.overlay) c.overlay.setUrl(c.url);
    return c;
  }

  /* ---------------- 4. 地图 ---------------- */
  // 网格经纬度是格心，叠加层要铺到格边，否则整体偏移半格（约 250 m）
  const DLO = (GM.maxLon - GM.minLon) / (NX - 1);
  const DLA = (GM.maxLat - GM.minLat) / (NY - 1);
  const BOUNDS = [[GM.minLat - DLA / 2, GM.minLon - DLO / 2],
                  [GM.maxLat + DLA / 2, GM.maxLon + DLO / 2]];
  const CENTER = [(GM.minLat + GM.maxLat) / 2, (GM.minLon + GM.maxLon) / 2];

  function makeMap(id) {
    const m = L.map(id, {
      center: CENTER, zoom: 11, minZoom: 10, maxZoom: 16,
      zoomControl: false, attributionControl: true, preferCanvas: true,
    });
    // 底图：香港地政总署「香港地图服务」XYZ 瓦片（免 API Key，官方数据）
    const hkAtt = '底图 © 香港特别行政区政府地政总署';
    const base = L.tileLayer('https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/{z}/{x}/{y}.png', {
      maxZoom: 16, maxNativeZoom: 16,
      bounds: [[22.05, 113.70], [22.70, 114.60]],
      attribution: hkAtt,
      errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    }).addTo(m);
    const aerial = L.tileLayer('https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png', {
      maxZoom: 16, maxNativeZoom: 16,
      bounds: [[22.05, 113.70], [22.70, 114.60]],
      attribution: hkAtt,
      errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    });
    // 底图加载失败时回落到 OpenStreetMap
    let fallback = null;
    base.on('tileerror', function () {
      if (fallback) return;
      fallback = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 16, attribution: '© OpenStreetMap contributors',
      }).addTo(m);
      base.remove();
    });
    m._base = base;
    m._aerial = aerial;
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    return m;
  }

  const mapNow = makeMap('mapNow');
  const mapFc = makeMap('mapFc');

  /* 底图切换：矢量地图 / 航拍影像 */
  function addBaseSwitch(m) {
    const Ctl = L.Control.extend({
      options: { position: 'topleft' },
      onAdd() {
        const box = L.DomUtil.create('div', 'base-sw');
        box.innerHTML = '<button data-t="map">地图</button><button data-t="air">影像</button>';
        L.DomEvent.disableClickPropagation(box);
        const btns = [...box.querySelectorAll('button')];
        btns[0].classList.add('on');
        btns.forEach(b => b.addEventListener('click', () => {
          const air = b.dataset.t === 'air';
          if (air) { if (m.hasLayer(m._base)) m.removeLayer(m._base); m._aerial.addTo(m); }
          else { if (m.hasLayer(m._aerial)) m.removeLayer(m._aerial); m._base.addTo(m); }
          btns.forEach(x => x.classList.toggle('on', x === b));
          // 底图换过要重新把风险层提到最上
          Object.values(CANVAS).forEach(c => c.overlay && c.overlay.bringToFront());
        }));
        return box;
      },
    });
    new Ctl().addTo(m);
  }
  addBaseSwitch(mapNow);
  addBaseSwitch(mapFc);

  function attachOverlay(map, c) {
    if (c.overlay && c.overlay._map === map) {
      c.overlay.setUrl(c.url);           // 复用同一图层，避免反复创建/销毁
      c.overlay.bringToFront();
      return;
    }
    if (c.overlay) map.removeLayer(c.overlay);
    c.overlay = L.imageOverlay(c.url, BOUNDS, { opacity: 1, interactive: false }).addTo(map);
    c.overlay.bringToFront();
  }

  /* ---------------- 5. 18 区 ---------------- */
  const ZONES = [
    ['中西区', 22.2866, 114.1498], ['湾仔', 22.2775, 114.1747], ['东区', 22.2843, 114.2260],
    ['南区', 22.2479, 114.1598], ['油尖旺', 22.3119, 114.1707], ['深水埗', 22.3322, 114.1622],
    ['九龙城', 22.3302, 114.1916], ['黄大仙', 22.3417, 114.1959], ['观塘', 22.3134, 114.2259],
    ['葵青', 22.3543, 114.1354], ['荃湾', 22.3710, 114.1137], ['屯门', 22.3911, 113.9767],
    ['元朗', 22.4445, 114.0324], ['北区', 22.4947, 114.1381], ['大埔', 22.4501, 114.1641],
    ['沙田', 22.3820, 114.1899], ['西贡', 22.3815, 114.2708], ['离岛区', 22.2615, 113.9450],
  ];
  const zoneLayer = L.layerGroup().addTo(mapNow);

  function rainColor(v) {
    if (v <= 0) return '#94a3b8';
    if (v < 5) return '#60a5fa';
    if (v < 15) return '#2c6fa8';
    if (v < 30) return '#e89a3c';
    if (v < 50) return '#e4623c';
    return '#b3202f';
  }

  function drawZones(data) {
    zoneLayer.clearLayers();
    const mx = Math.max(1, ...data.map(d => d.v));
    data.forEach(d => {
      const z = ZONES.find(z => z[0] === d.name);
      if (!z) return;
      const col = rainColor(d.v);
      const sz = 10 + Math.sqrt(d.v / mx) * 26;
      const html = d.v >= 3
        ? `<div class="zp"><span class="zp-ring" style="--c:${col};width:${sz * 2}px;height:${sz * 2}px"></span>
             <span class="zp-core" style="--c:${col};width:${sz}px;height:${sz}px"></span>
             <span class="zp-lab">${d.name} <b>${d.v}</b></span></div>`
        : `<div class="zp"><span class="zp-core" style="--c:${col};width:8px;height:8px;opacity:.55"></span>
             <span class="zp-lab dim">${d.name}</span></div>`;
      L.marker([z[1], z[2]], {
        icon: L.divIcon({ className: 'zp-wrap', html, iconSize: [0, 0], iconAnchor: [0, 0] }),
        interactive: false, keyboard: false,
      }).addTo(zoneLayer);
    });
  }

  /* ---------------- 6. 状态 ---------------- */
  const state = {
    zones: [], rain1h: 0, temp: null, hum: null, dayRain: null,
    updated: null, warn: '无警告', tide: 1.5, tideSrc: '默认值',
    online: false, rain2h: 0,
  };
  window.__live = state;
  window.__liveRender = { now: () => renderNow(), fc: () => renderFc() };

  const $id = id => document.getElementById(id);

  /* ---------------- 7. HKO 数据拉取 ---------------- */
  const HKO = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php';
  const HKO2 = 'https://data.weather.gov.hk/weatherAPI/opendata/opendata.php';

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function hhmm(iso) {
    if (!iso) return '--:--';
    const d = new Date(iso);
    if (isNaN(d)) return '--:--';
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  async function fetchJSON(url, ms = 9000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  async function loadNow() {
    try {
      const d = await fetchJSON(HKO + '?dataType=rhrread&lang=sc');
      const rain = (d.rainfall && d.rainfall.data) || [];
      state.zones = rain.map(x => ({ name: x.place, v: Number(x.max) || 0 }));
      state.rain1h = Math.max(0, ...state.zones.map(z => z.v));
      const tp = (d.temperature && d.temperature.data) || [];
      const hq = tp.find(x => /天文台/.test(x.place)) || tp[0];
      state.temp = hq ? hq.value : null;
      const hu = (d.humidity && d.humidity.data) || [];
      state.hum = hu.length ? hu[0].value : null;
      const pick = src => {
        if (!src) return null;
        const arr = Array.isArray(src) ? src : (src.data || []);
        const vals = arr.map(x => Number(x.max ?? x.value) || 0).filter(v => isFinite(v));
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      };
      state.dayRain = pick(d.rainfallFrom00To12) ?? pick(d.rainfall);
      state.updated = d.updateTime;
      state.online = true;
    } catch (e) {
      console.warn('实时数据获取失败，使用快照', e);
      state.online = false;
      if (!state.zones.length) {
        state.zones = FALLBACK.zones.map(z => ({ name: z[0], v: z[1] }));
        state.rain1h = Math.max(0, ...state.zones.map(z => z.v));
        state.temp = FALLBACK.temp; state.hum = FALLBACK.hum;
        state.dayRain = FALLBACK.dayRain; state.updated = FALLBACK.updated;
      }
    }

    try {
      const w = await fetchJSON(HKO + '?dataType=warninginfo&lang=sc');
      const list = (w.details || []).map(x => x.warningStatement || '').filter(Boolean);
      if (!list.length) state.warn = '无警告';
      else if (list.some(s => /黑色/.test(s))) state.warn = '黑色暴雨';
      else if (list.some(s => /紅色|红色/.test(s))) state.warn = '红色暴雨';
      else if (list.some(s => /黃色|黄色/.test(s))) state.warn = '黄色暴雨';
      else state.warn = list[0].slice(0, 8);
    } catch (e) { /* 保持默认 */ }

    await loadTide();
    renderNow();
    const st = $id('sTide');
    if (st && !st.dataset.touched) st.value = Math.min(3.2, Math.max(0.3, state.tide));
    renderFc();
  }

  async function loadTide() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1, day = now.getDate(), h = now.getHours();
    try {
      const j = await fetchJSON(`${HKO2}?dataType=HHOT&lang=zh&rformat=json&station=TPK&year=${y}&month=${m}`, 8000);
      const row = (j.data || []).find(r => Number(r[1]) === day);
      if (row) {
        const v1 = Number(row[2 + h]);
        const v2 = Number(row[2 + Math.min(24, h + 2)]);
        const v = isFinite(v1) ? v1 : null;
        state.tide = isFinite(v2) ? v2 : (v || 1.5);
        state.tideSrc = `大埔滘站 ${pad(h)}:00 → ${pad(Math.min(24, h + 2))}:00 预报 ${state.tide.toFixed(2)} m`;
      }
    } catch (e) { state.tideSrc = '潮汐接口暂不可用，使用默认值 1.50 m'; }
  }

  /* ---------------- 8. 渲染「现在」---------------- */
  function renderNow() {
    const rain2 = Math.min(140, state.rain1h * 2);   // 以实时雨强持续 2h 外推
    rebase(state.tide);
    const p = field(rain2, state.tide, state.rain1h * 2, state.rain1h * 6, 0);
    const th = thresholds(p);
    const s = summarize(p, th);

    const c = paint('now', p, th);
    attachOverlay(mapNow, c);
    drawZones(state.zones);

    $id('kRain').textContent = state.rain1h.toFixed(0);
    const top = state.zones.slice().sort((a, b) => b.v - a.v)[0];
    $id('kRainSub').textContent = top ? `最高在 ${top.name}` : '过去 1 小时';
    $id('kTemp').textContent = state.temp === null ? '--' : state.temp.toFixed(0);
    $id('kHum').textContent = state.hum === null ? '--' : state.hum;
    $id('kDay').textContent = state.tide ? state.tide.toFixed(2) : '--';
    $id('kWarn').textContent = state.warn;
    $id('kWarn').style.color = state.warn === '无警告' ? 'var(--teal-600)' : 'var(--risk-high)';
    $id('kWarnSub').textContent = state.warn === '无警告' ? '当前无暴雨警告生效' : '天文台已发出信号';

    $id('stObs').textContent = hhmm(state.updated);
    $id('mcUpd').textContent = hhmm(state.updated);
    $id('mcRain').textContent = state.rain1h.toFixed(0);
    $id('stWarn').textContent = state.online ? ('信号 · ' + state.warn) : '⚠ 接口不可达 · 显示离线快照';
    $id('stSrc').textContent = state.online
      ? '数据 HKO Open Data · 底图 © 地政总署'
      : '离线快照 · 底图 © 地政总署';
    // 无雨时明确说明为何地图不着色，避免被当成加载失败
    const hint = $id('mapHint');
    if (hint) hint.style.display = s.hi === 0 ? 'block' : 'none';

    if ($id('rMean')) $id('rMean').textContent = (s.mean * 100).toFixed(0) + '%';
    $id('rHi').innerHTML = s.hi.toLocaleString('en-US') + '<small>个</small>';
    if ($id('rPop')) $id('rPop').innerHTML = (s.pop / 10000).toFixed(1) + '<small>万</small>';

    // 分区排行
    const sorted = state.zones.slice().sort((a, b) => b.v - a.v);
    const mx = Math.max(1, sorted[0] ? sorted[0].v : 1);
    $id('zoneList').innerHTML = sorted.map(z => {
      const w = Math.max(2, (z.v / mx) * 100);
      return `<div class="zone-row">
        <span class="nm">${z.name}</span>
        <span class="track"><span class="fill" style="width:${w}%;background:${rainColor(z.v)}"></span></span>
        <span class="vv">${z.v.toFixed(0)}</span></div>`;
    }).join('');

    // 时间轴实时值
    $id('tlNowStat').textContent = `实时刷新 · 最高 ${state.rain1h.toFixed(0)} mm/h`;

    // 推演默认值跟随实时
    const sr = $id('sRain');
    if (sr && !sr.dataset.touched) {
      sr.value = Math.min(140, Math.round(state.rain1h * 2 / 5) * 5);
      state.rain2h = +sr.value;
    }
    const st = $id('sTide');
    if (st && !st.dataset.touched) st.value = Math.min(3.2, Math.max(0.3, state.tide));

    renderFc();
  }

  /* ---------------- 9. 渲染「未来」---------------- */
  let raf = null;
  function renderFc(fast) {
    const sr = $id('sRain'), st = $id('sTide');
    const rain2 = +sr.value;
    const tide = +st.value;
    state.rain2h = rain2;

    $id('vRain').textContent = rain2;
    $id('vTide').textContent = tide.toFixed(1);
    $id('tideNote').textContent = state.tideSrc;
    $id('fcRain').textContent = rain2;
    $id('fcTide').textContent = tide.toFixed(2);
    $id('fcName').textContent = rain2 === 0 ? '无雨' : rain2 <= 60 ? '黄雨量级' : rain2 <= 100 ? '红雨量级' : '黑雨量级';

    rebase(tide);
    const p = field(rain2, tide, rain2 * 0.7, rain2 * 1.6, 0);
    const th = thresholds(p);
    const s = summarize(p, th);
    const c = paint('fc', p, th, fast ? RES_FAST : RES_FULL);
    attachOverlay(mapFc, c);

    $id('fPop').innerHTML = (s.pop / 10000).toFixed(1) + '<small>万</small>';
    $id('fHi').innerHTML = s.hi.toLocaleString('en-US') + '<small>个</small>';
    if ($id('fTop')) $id('fTop').innerHTML = s.top.toLocaleString('en-US') + '<small>个</small>';

    // 高风险社区（按网格概率×人口取前 6 组）
    const zones = new Map();
    const THQ = th;
    for (let n = 0; n < NN; n++) {
      if (!vis(n) || p[n] < THQ.q90 || !lifted(p, n)) continue;
      const z = nearestZone(GM.minLon + CI[n] * (GM.maxLon - GM.minLon) / (NX - 1),
                            GM.minLat + CJ[n] * (GM.maxLat - GM.minLat) / (NY - 1));
      if (!z) continue;
      const o = zones.get(z) || { p: 0, pop: 0, n: 0 };
      o.p += p[n]; o.pop += POP[n]; o.n++;
      zones.set(z, o);
    }
    const rows = [...zones.entries()].sort((a, b) => b[1].pop - a[1].pop).slice(0, 6);
    $id('townList').innerHTML = rows.length
      ? rows.map(([nm, o], i) => `<div class="town-row">
          <span class="rk">${i + 1}</span><span class="nm">${nm}</span>
          <span class="pv">${(o.pop / 10000).toFixed(1)} 万人 · ${o.n} 格</span></div>`).join('')
      : `<div class="town-row"><span class="nm" style="color:var(--ink-400)">该情景下无网格进入前 10%</span></div>`;

    if (curveChart) {
      curveChart.setOption({
        series: [{ markLine: { data: [{ xAxis: rain2 }] } }],
      });
    }
  }

  function nearestZone(lon, lat) {
    let best = null, bd = 1e9;
    ZONES.forEach(z => {
      const d = (z[1] - lat) ** 2 + (z[2] - lon) ** 2;
      if (d < bd) { bd = d; best = z[0]; }
    });
    return bd < 0.012 ? best : null;
  }

  /* ---------------- 10. 响应曲线 ---------------- */
  let curveChart = null;
  function loadECharts(cb) {
    if (window.echarts) return cb();
    if (loadECharts._p) { loadECharts._q.push(cb); return; }
    loadECharts._p = true; loadECharts._q = [cb];
    const SRC = [
      'https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js',
      'https://unpkg.com/echarts@5.5.1/dist/echarts.min.js',
      'vendor/echarts.min.js',
    ];
    let i = 0;
    const next = () => {
      if (i >= SRC.length) { console.warn('echarts 加载失败'); return; }
      const sc = document.createElement('script');
      sc.src = SRC[i++];
      sc.onload = () => { loadECharts._q.forEach(f => f()); loadECharts._q = []; };
      sc.onerror = next;
      document.head.appendChild(sc);
    };
    next();
  }
  function drawCurve() {
    const el = $id('curveChart');
    if (!el || !window.echarts) return;
    const xs = [];
    for (let r = 0; r <= 140; r += 5) xs.push(r);

    function curve(lv) {
      return xs.map(x => {
        const rlo = Math.min(x, 15) / 15, rhi = Math.max(0, Math.min(x - 15, 125)) / 125;
        let z = B.r_lo * rlo + B.r_hi * rhi + B.r_hiXlow * (rhi * lv) + B.tideXlow * 0;
        // 加平均静态基线（用全港低洼/非低洼平均 z0）
        z += avgZ0(lv);
        return +(1 / (1 + Math.exp(-z))).toFixed(4);
      });
    }
    const avgLow = avgZ0(1), avgNon = avgZ0(0);

    curveChart = echarts.init(el);
    curveChart.setOption({
      textStyle: { fontFamily: '"PingFang SC","Microsoft YaHei",sans-serif', color: '#2b4258' },
      grid: { left: 56, right: 26, top: 54, bottom: 48, containLabel: true },
      legend: { top: 2, right: 4, itemWidth: 16, itemHeight: 9, itemGap: 18, textStyle: { fontSize: 11.5 } },
      tooltip: {
        trigger: 'axis', backgroundColor: 'rgba(15,42,68,.95)', borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 12 },
        formatter: p => `${p[0].axisValue} mm / 2h<br/>` +
          p.map(s => `${s.marker}${s.seriesName}：${(s.value * 100).toFixed(1)}%`).join('<br/>'),
      },
      xAxis: {
        type: 'category', name: '未来 2 小时雨量 (mm)', nameLocation: 'middle', nameGap: 30,
        data: xs, axisLine: { lineStyle: { color: '#dbe5ee' } },
        axisLabel: { fontSize: 11, interval: 3 }, nameTextStyle: { fontSize: 12, color: '#5a6f83' },
      },
      yAxis: {
        type: 'value', name: '受淹概率', max: 1, nameTextStyle: { fontSize: 12, color: '#5a6f83' },
        axisLabel: { formatter: v => (v * 100).toFixed(0) + '%', fontSize: 11 },
        splitLine: { lineStyle: { color: '#eaf0f6' } },
      },
      series: [
        {
          name: '低洼格 · 填海与河口岸', type: 'line', smooth: true, symbol: 'none',
          data: curve(1), lineStyle: { width: 3.2, color: '#e63946' },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(230,57,70,.26)' }, { offset: 1, color: 'rgba(230,57,70,.02)' }]) },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: '#14395b', type: 'dashed', width: 1.4, opacity: .55 },
            label: { show: false },
            data: [{ xAxis: state.rain2h }],
          },
        },
        {
          name: '坡地格 · 山地与高台', type: 'line', smooth: true, symbol: 'none',
          data: curve(0), lineStyle: { width: 2.4, color: '#2c6fa8' },
        },
      ],
    });
    window.addEventListener('resize', () => curveChart.resize());
  }
  function avgZ0(lv) {
    let s = 0, c = 0;
    for (let n = 0; n < NN; n++) {
      if (!HAS[n] || LOW[n] !== lv) continue;
      s += Z0[n]; c++;
    }
    return c ? s / c : -4;
  }

  /* ---------------- 11. 事件绑定 ---------------- */
  function bind() {
    const sr = $id('sRain'), st = $id('sTide');
    const onDrag = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = null; renderFc(true); });
    };
    const onSettle = () => { renderFc(false); };
    sr.addEventListener('input', () => {
      sr.dataset.touched = '1';
      document.querySelectorAll('.preset').forEach(b => b.classList.toggle('on', +b.dataset.r === +sr.value));
      onDrag();
    });
    sr.addEventListener('change', onSettle);
    st.addEventListener('input', () => { st.dataset.touched = '1'; onDrag(); });
    st.addEventListener('change', onSettle);
    const rp = $id('replay23');
    if (rp) rp.addEventListener('click', () => {
      sr.value = 140; sr.dataset.touched = '1';
      st.value = 2.7; st.dataset.touched = '1';
      document.querySelectorAll('.preset').forEach(x => x.classList.toggle('on', x.dataset.r === '140'));
      renderFc();
      if ($id('replayNote')) $id('replayNote').style.display = 'flex';
    });
    document.querySelectorAll('.preset').forEach(b => {
      b.addEventListener('click', () => {
        sr.value = b.dataset.r;
        sr.dataset.touched = '1';
        document.querySelectorAll('.preset').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        renderFc();
      });
    });
  }

  /* ---------------- 12. 时钟与时间轴 ---------------- */
  function clock() {
    const d = new Date();
    const s = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    const e = $id('stClock');
    if (e) e.textContent = s;
  }

  function animateTimeline() {
    const pr = $id('tlProg');
    if (!pr) return;
    const io = new IntersectionObserver(es => {
      es.forEach(en => { if (en.isIntersecting) { pr.style.width = '66%'; io.disconnect(); } });
    }, { threshold: 0.3 });
    io.observe(pr.parentElement);
  }

  /* ---------------- 13. 启动 ---------------- */
  function boot() {
    bind();
    // 曲线图离开首屏，等滚到附近再拉 echarts（省 1 MB 首屏体积）
    const cEl = $id('curveChart');
    if (cEl && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        es.forEach(en => { if (en.isIntersecting) { loadECharts(drawCurve); io.disconnect(); } });
      }, { rootMargin: '300px' });
      io.observe(cEl);
    } else setTimeout(drawCurve, 1200);
    animateTimeline();
    clock(); setInterval(clock, 1000);

    // 先用快照算一版，避免等待网络时空白
    state.zones = FALLBACK.zones.map(z => ({ name: z[0], v: z[1] }));
    state.rain1h = Math.max(0, ...state.zones.map(z => z.v));
    state.temp = FALLBACK.temp; state.hum = FALLBACK.hum;
    state.dayRain = FALLBACK.dayRain; state.updated = FALLBACK.updated;
    renderNow();

    loadNow();
    setInterval(loadNow, 5 * 60 * 1000);   // 每 5 分钟自动刷新
  }

  /* ---------------- 14. 离线快照（接口不可达时兜底）---------------- */
  const FALLBACK = {
    zones: [['中西区', 0], ['湾仔', 0], ['东区', 0], ['南区', 0], ['油尖旺', 0], ['深水埗', 0],
            ['九龙城', 0], ['黄大仙', 0], ['观塘', 0], ['葵青', 0], ['荃湾', 0], ['屯门', 0],
            ['元朗', 0], ['北区', 0], ['大埔', 0], ['沙田', 0], ['西贡', 0], ['离岛', 0]],
    temp: null, hum: null, dayRain: null, updated: null,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
