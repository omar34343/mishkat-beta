// =====================================================================
//  مشكاة الهدى — نواة التطبيق: الموجّه، القائمة، الإعدادات، الصفحة الرئيسية
// =====================================================================
import { CONFIG } from './config.js';
import { LANGS, t, setLang, lang, langInfo } from './core/i18n.js';
import { store, $, $$, esc, Q, hijri, greg, toast, arNum } from './core/util.js';
import { PROPHETIC, QURANIC } from './data/duas.js';

// ---------- الأقسام ----------
export const ROUTES = [
  { id: 'home',    ic: '⌂', group: 0 },
  { id: 'mushaf',  ic: '۞', group: 1 },
  { id: 'test',    ic: '◉', group: 1 },
  { id: 'khatma',  ic: '▦', group: 1 },
  { id: 'qmap',    ic: '⊛', group: 1 },
  { id: 'mutun',   ic: '✎', group: 1 },
  { id: 'salah',   ic: '۩', group: 2 },
  { id: 'hajj',    ic: '◈', group: 2 },
  { id: 'sim3d',   ic: '⬢', group: 2 },
  { id: 'times',   ic: '◷', group: 2 },
  { id: 'qibla',   ic: '➶', group: 2 },
  { id: 'azkar',   ic: '✿', group: 3 },
  { id: 'tasbih',  ic: '◌', group: 3 },
  { id: 'search',  ic: '⌕', group: 3, label: 'searchAll' },
  { id: 'hadith',  ic: '❝', group: 3, hidden: true }, // الأربعون النووية — يُفتح من صفحة البحث
  { id: 'fatwa',   ic: '؟', group: 3 },
  { id: 'zakat',   ic: '٪', group: 3 },
  { id: 'mirath',  ic: '⚖', group: 3 },
  { id: 'atlas',   ic: '⌖', group: 4 },
];
const GROUPS = { ar: ['', 'القرآن الكريم', 'العبادات', 'العلم والذكر', 'التاريخ'], en: ['', 'Quran', 'Worship', 'Knowledge & Dhikr', 'History'] };

// ---------- الخطوط ----------
export const UI_FONTS = [
  ['Tajawal', 'تجوال (حديث واضح)'], ['Cairo', 'القاهرة'], ['Noto Naskh Arabic', 'نسخ نوتو'], ['El Messiri', 'المسيري'],
  ['Noto Kufi Arabic', 'كوفي نوتو'], ['Markazi Text', 'مركزي'], ['Amiri', 'أميري (نسخ تراثي)'],
];
export const QURAN_FONTS = [
  ['KFGQPC Hafs', 'خط مصحف المدينة – حفص (مجمع الملك فهد)'], ['Amiri Quran', 'أميري قرآن (نسخ عثماني)'],
  ['Scheherazade New', 'شهرزاد (نسخ واضح)'], ['Noto Naskh Arabic', 'نسخ نوتو'], ['Lateef', 'لطيف'], ['Amiri', 'أميري'],
];
export const HEAD_FONTS = [['Reem Kufi', 'ريم كوفي'], ['Aref Ruqaa', 'عارف رقعة'], ['El Messiri', 'المسيري'], ['Noto Kufi Arabic', 'كوفي نوتو']];

const THEMES = [
  ['day', '#0f5b45', '#f7f5ef'], ['warm', '#d4a24c', '#1b1612'], ['emerald', '#0c3b2e', '#eef4f0'],
  ['gold', '#7a4f12', '#f6efe0'], ['custom', null, null],
];

const DEFAULTS = {
  lang: 'ar', theme: 'emerald', uiFont: 'Tajawal', quranFont: 'Amiri Quran', headFont: 'Reem Kufi',
  custom: { primary: '#14532d', accent: '#d4a017', bg: '#f4f1ea', ink: '#1b1b1b' }, quranSize: 100,
};
export const settings = Object.assign({}, DEFAULTS, store.get('settings', {}));
if (!LANGS.some(l => l.code === settings.lang)) settings.lang = 'ar';
export const saveSettings = () => store.set('settings', settings);

let hafsLoaded = false;
async function ensureHafs() {
  if (hafsLoaded) return;
  try {
    const f = new FontFace('KFGQPC Hafs', `url(${CONFIG.hafsFontUrl})`);
    document.fonts.add(await f.load());
    hafsLoaded = true;
  } catch { toast('تعذّر تحميل خط مصحف المدينة — سيُستخدم خط بديل'); }
}

export function applySettings() {
  const r = document.documentElement;
  r.dataset.theme = settings.theme;
  if (settings.theme === 'custom') {
    r.style.setProperty('--primary', settings.custom.primary);
    r.style.setProperty('--accent', settings.custom.accent);
    r.style.setProperty('--bg', settings.custom.bg);
    r.style.setProperty('--ink', settings.custom.ink);
  } else ['--primary', '--accent', '--bg', '--ink'].forEach(p => r.style.removeProperty(p));
  r.style.setProperty('--ui-font', `'${settings.uiFont}', 'Inter', system-ui, sans-serif`);
  r.style.setProperty('--head-font', `'${settings.headFont}', '${settings.uiFont}', sans-serif`);
  if (settings.quranFont === 'KFGQPC Hafs') ensureHafs();
  r.style.setProperty('--quran-font', `'${settings.quranFont}', 'Amiri Quran', 'Amiri', serif`);
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(r).getPropertyValue('--hero').trim() || '#0c3b2e';
  setLang(settings.lang);
}

// ---------- القائمة الجانبية ----------
function renderNav() {
  const g = GROUPS[lang()] || GROUPS.en;
  let html = '', last = -1;
  for (const r of ROUTES) {
    if (r.hidden) continue;
    if (r.group !== last && g[r.group]) html += `<div class="group">${esc(g[r.group])}</div>`;
    last = r.group;
    html += `<a href="#${r.id}" data-route="${r.id}"><span class="ic">${r.ic}</span><span>${esc(t(r.label || r.id))}</span></a>`;
  }
  $('#sidenav').innerHTML = html;
  markNav();
}
function markNav() {
  const cur = currentRoute().id, id = cur === 'hadith' ? 'search' : cur;
  $$('#sidenav a').forEach(a => a.classList.toggle('on', a.dataset.route === id));
}

// ---------- لوحة الإعدادات ----------
function renderSettings() {
  const opt = (list, val) => list.map(([v, n]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(n)}</option>`).join('');
  $('#settings').innerHTML = `
    <div class="row"><h2 style="margin:0">${esc(t('settings'))}</h2><span class="spacer"></span><button class="icon-btn" data-close aria-label="${esc(t('close'))}">✕</button></div>
    <h3>${esc(t('language'))}</h3>
    <select id="sLang">${LANGS.map(l => `<option value="${l.code}" ${l.code === settings.lang ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
    <h3>${esc(t('theme'))}</h3>
    <div class="swatches">${THEMES.map(([id, p, b]) => `<button class="swatch ${settings.theme === id ? 'on' : ''}" data-theme-id="${id}" style="background:${p ? `linear-gradient(135deg, ${p} 50%, ${b} 50%)` : 'conic-gradient(#e74c3c,#f1c40f,#2ecc71,#3498db,#9b59b6,#e74c3c)'}">${esc(t({ day: 'tDay', warm: 'tWarm', emerald: 'tEmerald', gold: 'tGold', custom: 'tCustom' }[id]))}</button>`).join('')}</div>
    <div id="customBox" class="grid" style="margin-top:10px;grid-template-columns:repeat(2,1fr)" ${settings.theme === 'custom' ? '' : 'hidden'}>
      <label class="field">${esc(t('primary'))}<input type="color" id="cPrimary" value="${settings.custom.primary}"></label>
      <label class="field">${esc(t('accent'))}<input type="color" id="cAccent" value="${settings.custom.accent}"></label>
      <label class="field">${esc(t('background'))}<input type="color" id="cBg" value="${settings.custom.bg}"></label>
      <label class="field">النص<input type="color" id="cInk" value="${settings.custom.ink}"></label>
    </div>
    <h3>${esc(t('uiFont'))}</h3><select id="sUi">${opt(UI_FONTS, settings.uiFont)}</select>
    <h3>خط العناوين</h3><select id="sHead">${opt(HEAD_FONTS, settings.headFont)}</select>
    <h3>${esc(t('quranFont'))}</h3><select id="sQuran">${opt(QURAN_FONTS, settings.quranFont)}</select>
    <p class="quran" id="fontPreview" style="font-size:26px;margin:.4em 0">ٱللَّهُ نُورُ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضِۚ مَثَلُ نُورِهِۦ كَمِشۡكَوٰةٖ فِيهَا مِصۡبَاحٌۖ</p>
    <p class="small muted">صفحات المصحف تُعرض دائماً بخط طبعة مجمع الملك فهد (QCF4) المطابق للمصحف الورقي.</p>
    <h3>حجم النص القرآني</h3><input type="range" id="sSize" min="80" max="160" step="5" value="${settings.quranSize}">
    <div class="row" style="margin-top:18px"><button class="btn" id="sReset">${esc(t('reset'))}</button></div>
    <p class="small muted" style="margin-top:20px">مشكاة الهدى ${CONFIG.version} — تُحفظ التفضيلات في متصفحك تلقائياً.</p>`;
  const s = $('#settings');
  s.querySelector('[data-close]').onclick = toggleSettings;
  $('#sLang', s).onchange = e => { settings.lang = e.target.value; commit(true); };
  $$('[data-theme-id]', s).forEach(b => b.onclick = () => { settings.theme = b.dataset.themeId; commit(); renderSettings(); });
  const bindC = (id, k) => { $(id, s).oninput = e => { settings.custom[k] = e.target.value; commit(); }; };
  bindC('#cPrimary', 'primary'); bindC('#cAccent', 'accent'); bindC('#cBg', 'bg'); bindC('#cInk', 'ink');
  $('#sUi', s).onchange = e => { settings.uiFont = e.target.value; commit(); };
  $('#sHead', s).onchange = e => { settings.headFont = e.target.value; commit(); };
  $('#sQuran', s).onchange = e => { settings.quranFont = e.target.value; commit(); };
  $('#sSize', s).oninput = e => { settings.quranSize = +e.target.value; document.documentElement.style.fontSize = ''; document.documentElement.style.setProperty('--qscale', settings.quranSize / 100); commit(); };
  $('#sReset', s).onclick = () => { Object.assign(settings, structuredClone(DEFAULTS), { lang: settings.lang }); commit(true); renderSettings(); };
}
function commit(rerender = false) {
  saveSettings(); applySettings();
  if (rerender) { renderNav(); renderSettings(); route(); updateDate(); }
}
function toggleSettings() {
  const s = $('#settings'), open = !s.classList.contains('open');
  if (open) renderSettings();
  s.classList.toggle('open', open);
  s.setAttribute('aria-hidden', String(!open));
}

// ---------- الموجّه ----------
let cleanup = null;
function currentRoute() {
  const [id, ...rest] = (location.hash.slice(1) || 'home').split('-');
  return { id: ROUTES.some(r => r.id === id) ? id : 'home', arg: rest.join('-') };
}
export const ctx = { settings, saveSettings, t, lang, langInfo, navigate: (h) => { location.hash = h; } };

async function route() {
  const { id, arg } = currentRoute();
  if (typeof cleanup === 'function') { try { cleanup(); } catch {} }
  cleanup = null;
  const view = $('#view');
  document.body.classList.remove('nav-open');
  markNav();
  document.title = `${t(id === 'home' ? 'appName' : (ROUTES.find(r => r.id === id)?.label || id))} | ${t('appName')}`;
  view.innerHTML = `<div class="empty"><span class="spinner"></span><p>${esc(t('loading'))}</p></div>`;
  try {
    if (id === 'home') cleanup = await renderHome(view);
    else {
      const mod = await import(`./modules/${id}.js`);
      cleanup = await mod.mount(view, { ...ctx, arg });
    }
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="warn">تعذّر تحميل القسم: ${esc(e.message)}</div>`;
  }
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// ---------- الصفحة الرئيسية + الدعاء المتغير ----------
// الأدعية في js/data/duas.js: نبوية صحيحة قصيرة + قرآنية قصيرة
const DUA_POOL = [...PROPHETIC.map((d, i) => ({ k: 'p' + i, p: d })), ...QURANIC.map((q, i) => ({ k: 'q' + i, q }))];
function pickDua(skip = new Set()) {
  // يتغير في كل زيارة/تحديث، مع تجنّب تكرار آخر دعاء ظهر ومع استبعاد ما لا يتسع لسطرين
  const last = store.get('lastDuaK', '');
  const pool = DUA_POOL.filter(d => !skip.has(d.k) && d.k !== last);
  const d = (pool.length ? pool : DUA_POOL)[Math.floor(Math.random() * (pool.length || DUA_POOL.length))];
  store.set('lastDuaK', d.k);
  return d;
}

async function renderHome(view, tried = new Set()) {
  const d = pickDua(tried);
  let text, src, link = '', s, a1, a2;
  if (d.p) { text = d.p.ar; src = d.p.src; }
  else {
    [s, a1, a2] = d.q;
    const [meta, uth] = await Promise.all([Q.meta(), Q.uthmani()]);
    const sur = meta.surahs[s - 1];
    text = ''; for (let a = a1; a <= a2; a++) text += `${uth[s - 1][a - 1]} ﴿${arNum(a)}﴾ `;
    src = `${t('surah')} ${sur.ar} — ${t('ayah')} ${a1 === a2 ? arNum(a1) : arNum(a1) + '–' + arNum(a2)}`;
    link = `<a class="btn" href="#mushaf-${s}:${a1}">${esc(t('mushaf'))} ←</a>`;
  }
  const last = store.get('lastPage', 1);
  const tiles = ROUTES.filter(r => r.id !== 'home' && !r.hidden).map(r => `<a href="#${r.id}"><span class="ic">${r.ic}</span><b>${esc(t(r.label || r.id))}</b><small>${esc(DESC[r.id] || '')}</small></a>`).join('');

  view.innerHTML = `
  <section class="hero" aria-label="${esc(t('welcomeDua'))}">
    <span class="label">${esc(t('welcomeDua'))}</span>
    <div class="dua" title="${esc(text)}">${esc(text.trim())}</div>
    <div class="dua-tr" id="duaTr"></div>
    <div class="src">${esc(t('source'))}: ${esc(src)}</div>
    <div class="row">${link}<button class="btn" id="newDua">↻ دعاء آخر</button></div>
  </section>
  <div class="home-strip">
    <div class="card" id="homeNext"><div class="muted small">${esc(t('nextPrayer'))}</div><div class="stat-big">—</div><div class="muted small" id="homeNextSub"></div></div>
    <div class="card"><div class="muted small">متابعة القراءة</div><div class="stat-big">${esc(t('page'))} ${arNum(last)}</div><a class="btn sm" href="#mushaf-p${last}">${esc(t('explore'))}</a></div>
    ${store.get('khatma') ? `<div class="card" id="homeKhatma"><div class="muted small">${esc(t('khatma'))}</div><div class="stat-big">—</div></div>` : ''}
  </div>
  <h2 style="margin-top:26px">${esc(t('explore'))}</h2>
  <nav class="quick">${tiles}</nav>`;

  // لا يتجاوز الدعاء سطرين: إن زاد عن سطرين على هذه الشاشة اختير دعاء أقصر
  const duaEl = $('.hero .dua', view);
  const lh = parseFloat(getComputedStyle(duaEl).lineHeight) || 40;
  if (duaEl.scrollHeight > lh * 2.3 && tried.size < DUA_POOL.length - 1) { tried.add(d.k); return renderHome(view, tried); }
  // إعادة الفحص بعد تحميل الخطوط (قد يتغير عرض النص)
  document.fonts?.ready.then(() => { if (duaEl.isConnected && duaEl.scrollHeight > lh * 2.3 && tried.size < DUA_POOL.length - 1) { tried.add(d.k); renderHome(view, tried); } });
  $('#newDua').onclick = () => renderHome(view);
  // ترجمة الدعاء بحسب لغة الواجهة (القرآني من ترجمة المعاني، والنبوي بالإنجليزية لغير العربية)
  const li = langInfo();
  if (lang() !== 'ar') {
    if (d.p) $('#duaTr').textContent = d.p.en;
    else if (li.qt) Q.translation(li.qt, s).then(tr => {
      const out = []; for (let a = a1; a <= a2; a++) out.push(tr[a - 1]);
      const el = $('#duaTr'); if (el) { el.dir = li.dir; el.textContent = out.join(' '); }
    }).catch(() => {});
  }
  // الصلاة القادمة
  import('./modules/times.js').then(m => m.nextPrayerSummary?.()).then(sum => {
    if (!sum) return;
    const box = $('#homeNext'); if (!box) return;
    box.querySelector('.stat-big').textContent = `${sum.name} ${sum.time}`;
    $('#homeNextSub').textContent = `${sum.city} — ${sum.left}`;
  }).catch(() => {});
  if (store.get('khatma')) import('./modules/khatma.js').then(m => m.summary?.()).then(sm => {
    const box = $('#homeKhatma'); if (!box || !sm) return;
    box.querySelector('.stat-big').textContent = sm.title;
    box.insertAdjacentHTML('beforeend', `<div class="muted small">${esc(sm.sub)}</div><a class="btn sm" href="#khatma">${esc(t('explore'))}</a>`);
  }).catch(() => {});
}
const DESC = {
  mushaf: 'طبعة مجمع الملك فهد، تفسير، ترجمات، تلاوات', test: 'تسميع بصوتك وتقييم فوري', khatma: 'ورد يومي ومتابعة الإنجاز',
  mutun: 'الجزرية، التحفة، الشاطبية وغيرها', salah: 'الفروض والنوافل والصلوات الخاصة', hajj: 'المناسك خطوة بخطوة',
  sim3d: 'ادخل إلى المشهد وعِش المنسك', times: 'مواقيت دقيقة لكل المدن', qibla: 'بوصلة وحساب دقيق',
  azkar: 'حصن المسلم مع عدّاد', search: 'بحث فوري في آيات القرآن وكتب الحديث التسعة', tasbih: 'عدّاد تسبيح بأهداف وأذكار مخصصة', mirath: 'قسمة التركة بالفروض والعصبات والحجب', qmap: 'خريطة تربط الكلمة بآياتها وقصصها وموضوعاتها', atlas: 'الدول والأعلام والغزوات على خريطة زمنية', fatwa: 'بحث في فتاوى الشيخ ابن باز', zakat: 'نقد وذهب وتجارة وزروع وأنعام',
};

// ---------- التاريخ ووضع التركيز ----------
function updateDate() {
  const l = lang();
  $('#todayDate').textContent = `${hijri(new Date(), l === 'ar' ? 'ar-SA' : l)} • ${greg(new Date(), l)}`;
}
function toggleFocus(force) {
  const on = force ?? !document.body.classList.contains('focus');
  document.body.classList.toggle('focus', on);
  let b = $('.exit-focus');
  if (!b) {
    b = document.createElement('button');
    b.className = 'btn exit-focus'; b.textContent = '✕ ' + t('focus');
    b.onclick = () => toggleFocus(false);
    document.body.appendChild(b);
  }
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
export { toggleFocus };

// ---------- الإقلاع ----------
applySettings();
document.documentElement.style.setProperty('--qscale', settings.quranSize / 100);
renderNav();
updateDate();
$('#menuBtn').onclick = () => { const o = document.body.classList.toggle('nav-open'); $('#menuBtn').setAttribute('aria-expanded', String(o)); };
$('#navScrim').onclick = () => document.body.classList.remove('nav-open');
$('#settingsBtn').onclick = toggleSettings;
$('#focusBtn').onclick = () => toggleFocus();
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
