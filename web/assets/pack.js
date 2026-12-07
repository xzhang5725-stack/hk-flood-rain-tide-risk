/* ============================================================
 * 数据包解码：把 base64 二进制还原为前端可直接下标的数组
 * 说明：为压缩传输体积，数值字段按固定量化台阶存储，
 *      误差已控制在 1 米 / 0.2 个百分点 / 0.1% 以内。
 * ============================================================ */
(function () {
  'use strict';

  const RAW = { u8: 1, u16: 2, i16: 2, u32: 4 };

  function decode(pack) {
    const bin = atob(pack.b64);
    const L = bin.length;
    const buf = new Uint8Array(L);
    for (let k = 0; k < L; k++) buf[k] = bin.charCodeAt(k);
    const dv = new DataView(buf.buffer);

    const out = {};
    let off = 0;
    for (const [name, type, scale, origin, n, sent] of pack.lay) {
      if (type === 'bit') {
        const nb = (n + 7) >> 3;
        const a = new Uint8Array(n);
        for (let k = 0; k < n; k++) a[k] = (buf[off + (k >> 3)] >> (k & 7)) & 1;
        off += nb;
        out[name] = a;
        continue;
      }
      const w = RAW[type];
      const a = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const o = off + k * w;
        let v;
        if (type === 'u8') v = buf[o];
        else if (type === 'u16') v = dv.getUint16(o, true);
        else if (type === 'i16') v = dv.getInt16(o, true);
        else v = dv.getUint32(o, true);
        a[k] = (sent !== null && sent !== undefined && v === sent) ? NaN : v;
      }
      off += n * w;
      // 反量化
      if (scale !== 1) for (let k = 0; k < n; k++) a[k] *= scale;
      if (origin) for (let k = 0; k < n; k++) a[k] += origin;
      out[name] = a;
    }
    return out;
  }

  /* ---------------- 实时研判页 ---------------- */
  window.buildLive = function (pack) {
    const P = decode(pack);
    const n = pack.n;
    const meta = pack.ext || pack.meta;

    // 网格序号 → 行列号，按字符串传（每格 1 字符，避免数组序列化开销）
    const pi = new Array(n), pj = new Array(n);
    for (let k = 0; k < n; k++) {
      pi[k] = String.fromCharCode(P.i[k]);
      pj[k] = String.fromCharCode(P.j[k]);
    }
    window.GLITE = {
      meta: {
        nx: meta.nx || 126, ny: meta.ny || 91, n,
        minLon: meta.minLon, maxLon: meta.maxLon, minLat: meta.minLat, maxLat: meta.maxLat,
      },
      pi: pi.join(''),
      pj: pj.join(''),
    };
    window.RESP = {
      meta: pack.meta, beta: pack.beta, sc: pack.sc, rsc: pack.rsc,
      grid: { i: P.i, j: P.j, z0: P.z0, pop: P.pop, lowland: P.low, zhand: P.zhand, land: P.land },
    };
    return window.RESP;
  };

  /* ---------------- 空间分析页 ---------------- */
  window.buildGis = function (pack) {
    const P = decode(pack);
    const n = pack.n;
    const names = pack.stpu;
    const stpu = new Array(n);
    for (let k = 0; k < n; k++) stpu[k] = names[P.stpu[k]] || '';

    // 邻接表：规则 8 邻域，由 i/j 现场重建（与原始表逐格一致）
    const key = (i, j) => i * 1000 + j;
    const idx = new Map();
    for (let k = 0; k < n; k++) idx.set(key(P.i[k], P.j[k]), k);
    const nbr = new Array(n);
    for (let k = 0; k < n; k++) {
      const i = P.i[k], j = P.j[k];
      const a = [];
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const t = idx.get(key(i + di, j + dj));
          if (t !== undefined) a.push(t);
        }
      }
      nbr[k] = a;
    }

    window.GIS = {
      meta: pack.meta,
      stats: pack.stats,
      golden: pack.golden,
      buffer: pack.buffer,
      cells: { i: P.i, j: P.j, lon: P.lon, lat: P.lat, stpu, lu: P.lu },
      fields: {
        elev: P.elev, slope: P.slope, hand: P.hand, twi: P.twi, imperv: P.imperv,
        pop: P.pop, svi: P.svi, pct65: P.pct65, income: P.income,
        dPump: P.dPump, dBlack: P.dBlack, dLow: P.dLow, dTide: P.dTide,
        risk: P.risk, hit: P.hit,
      },
      nbr,
    };
    return window.GIS;
  };
})();
