/* ============================================================
 * 共用工具：主题、图表、动画、灯箱
 * ============================================================ */

const PALETTE = {
  navy: '#14395b', navyDeep: '#0f2a44', blue: '#2c6fa8', blueLight: '#4a90c2',
  teal: '#2a9d8f', tealLight: '#4fd1c5',
  high: '#e63946', mid: '#e89a3c', low: '#2a9d8f',
  ink: '#2b4258', inkLight: '#5a6f83', line: '#dbe5ee',
  bg: '#ffffff',
};

const ECHARTS_FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';

/* 统一图表基础配置 */
function chartBase() {
  return {
    textStyle: { fontFamily: ECHARTS_FONT, color: PALETTE.ink },
    animationDuration: 900,
    animationEasing: 'cubicOut',
    grid: { left: 52, right: 24, top: 46, bottom: 44, containLabel: true },
    tooltip: {
      backgroundColor: 'rgba(15,42,68,.95)', borderWidth: 0,
      textStyle: { color: '#fff', fontSize: 12.5, fontFamily: ECHARTS_FONT },
      padding: [10, 14], extraCssText: 'border-radius:9px;box-shadow:0 8px 24px rgba(0,0,0,.2)',
    },
  };
}

/* 初始化所有图表，响应式 */
const _charts = [];
function initChart(el, option) {
  if (!el) return null;
  const c = echarts.init(el, null, { renderer: 'canvas' });
  c.setOption({ ...chartBase(), ...option });
  _charts.push(c);
  return c;
}
window.addEventListener('resize', () => _charts.forEach(c => c.resize()));

/* 滚动揭示 */
function setupReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach(e => e.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  els.forEach(e => io.observe(e));
}

/* 数字滚动 */
function animateCounter(el, target, suffix = '') {
  const dur = 1400, start = performance.now();
  const step = (now) => {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    const val = Math.round(target * eased);
    el.textContent = val.toLocaleString('en-US') + (p === 1 ? suffix : '');
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function setupCounters(root = document) {
  const els = root.querySelectorAll('[data-count]');
  if (!('IntersectionObserver' in window)) {
    els.forEach(e => animateCounter(e, +e.dataset.count, e.dataset.suffix || ''));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        animateCounter(en.target, +en.target.dataset.count, en.target.dataset.suffix || '');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.5 });
  els.forEach(e => io.observe(e));
}

/* 灯箱 */
function setupLightbox() {
  const lb = document.getElementById('lightbox');
  const img = document.getElementById('lbImg');
  if (!lb) return;
  document.querySelectorAll('[data-zoom]').forEach(el => {
    el.addEventListener('click', () => { img.src = el.src; lb.classList.add('open'); });
  });
  const close = () => lb.classList.remove('open');
  document.getElementById('lbClose')?.addEventListener('click', close);
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

/* 导航高亮（只处理 # 锚点链接，页面跳转链接与带查询参数的链接不参与） */
function setupNavHighlight() {
  const links = document.querySelectorAll('.nav-links a');
  if (!links.length) return;
  const sections = [...links]
    .map(a => (a.getAttribute('href') || '').split('?')[0])
    .filter(h => h.startsWith('#') && h.length > 1)
    .map(h => { try { return document.querySelector(h); } catch (e) { return null; } })
    .filter(Boolean);
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        links.forEach(a => {
          const h = (a.getAttribute('href') || '').split('?')[0];
          a.classList.toggle('active', h === '#' + en.target.id);
        });
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => io.observe(s));
}

/* 通用小工具 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function pct(n) { return (n * 100).toFixed(1) + '%'; }

/* 让站内页面跳转继承当前查询参数（线上分享的 sharecode 必须保留，否则 403） */
function inheritQueryOnNav() {
  const qs = window.location.search;
  if (!qs) return;
  document.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href');
    // 只处理本项目的页面锚点，跳过外部链接、锚点、资源
    if (/^(index|dashboard|data-hub|gis|live)\.html(#.*)?$/.test(href)) {
      a.setAttribute('href', href + (href.includes('?') ? '&' : '?') + qs.slice(1));
    }
  });
}

/* 页面通用初始化 */
function initCommon() {
  inheritQueryOnNav();
  setupReveal();
  setupCounters();
  setupLightbox();
  setupNavHighlight();
}
