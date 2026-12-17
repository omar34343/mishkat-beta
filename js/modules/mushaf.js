// =====================================================================
//  المصحف الشريف — طبعة مجمع الملك فهد (مصحف المدينة 1441هـ، خطوط QCF4)
//  عرض سطري مطابق للمطبوع (15 سطراً)، تقليب واقعي كالمصحف الورقي العربي،
//  تفسير، أسباب نزول، ترجمات متعددة اللغات، ومشغل تلاوات.
// =====================================================================
import { CONFIG } from '../config.js';
import { Q, $, $$, esc, arNum, store, clamp, remote, modal, copy, toast, local } from '../core/util.js';
import { t, langInfo, LANGS } from '../core/i18n.js';
import * as P from '../core/player.js';

// التفاسير العربية المتاحة (spa5k/tafsir_api) — الميسر محلي للعمل دون اتصال
const TAFASIR = [
  ['muyassar', 'التفسير الميسر (مجمع الملك فهد)'],
  ['ar-tafsir-al-mukhtasar', 'المختصر في التفسير'],
  ['ar-tafseer-al-saddi', 'تفسير السعدي'],
  ['ar-tafsir-ibn-kathir', 'تفسير ابن كثير'],
  ['ar-tafsir-al-tabari', 'تفسير الطبري'],
  ['ar-tafsir-al-baghawi', 'تفسير البغوي'],
  ['ar-tafseer-al-qurtubi', 'تفسير القرطبي'],
  ['ar-tafsir-al-wasit', 'التفسير الوسيط (طنطاوي)'],
  ['ar-tafsir-al-jalalayn', 'تفسير الجلالين'],
  ['tafsir-ibn-uthaymeen', 'تفسير ابن عثيمين'],
  ['adwa-al-bayan', 'أضواء البيان (الشنقيطي)'],
  ['asseraj-fi-bayan-gharib-alquran', 'السراج في بيان غريب القرآن'],
];
// ترجمات التفسير (المختصر/السعدي/ابن كثير) بلغات متعددة
const TAFSIR_TR = [
  ['en-tafsir-al-mukhtasar', 'English — Al-Mukhtasar'], ['en-al-jalalayn', 'English — Al-Jalalayn'], ['en-tafsir-ibn-kathir', 'English — Ibn Kathir'],
  ['french-mokhtasar', 'Français — Al-Mukhtasar'], ['turkish-mokhtasar', 'Türkçe — Al-Muhtasar'], ['tr-tafsir-ibne-kathir', 'Türkçe — İbn Kesîr'],
  ['indonesian-mokhtasar', 'Indonesia — Al-Mukhtasar'], ['persian-mokhtasar', 'فارسی — المختصر'], ['russian-mokhtasar', 'Русский — Аль-Мухтасар'],
  ['tafsir-as-saadi-russian', 'Русский — Ас-Саади'], ['bengali-mokhtasar', 'বাংলা — আল-মুখতাসার'], ['bn-tafisr-fathul-majid', 'বাংলা — ফাতহুল মাজীদ'],
  ['ur-tafseer-ibn-e-kaseer', 'اردو — ابن کثیر'], ['ur-tafsir-as-saadi-urdu', 'اردو — السعدی'], ['italian-mokhtasar', 'Italiano — Al-Mukhtasar'],
  ['chinese-mokhtasar', '中文 — 古兰经简明注释'], ['japanese-mokhtasar', '日本語 — 簡潔な注釈'], ['vietnamese-mokhtasar', 'Tiếng Việt — Al-Mukhtasar'],
  ['bosnian-mokhtasar', 'Bosanski — Al-Mukhtasar'], ['tagalog-mokhtasar', 'Tagalog — Al-Mukhtasar'], ['malayalam-mokhtasar', 'മലയാളം — Al-Mukhtasar'],
  ['sq-saadi', 'Shqip — Es-Sadi'], ['khmer-mokhtasar', 'ខ្មែរ — Al-Mukhtasar'], ['assamese-mokhtasar', 'অসমীয়া — Al-Mukhtasar'],
];
const ASBAB = 'en-asbab-al-nuzul-by-al-wahidi';

const fontLoads = new Map();
function loadFont(name) {
  if (!fontLoads.has(name)) {
    const f = new FontFace(name, `url(${CONFIG.mushafFontBase}${name}${name.endsWith('QBSML') ? '' : '_W'}.woff2)`);
    fontLoads.set(name, f.load().then(ff => { document.fonts.add(ff); return true; }).catch(() => false));
  }
  return fontLoads.get(name);
}

export async function mount(view, ctx) {
  const [meta, pages, pj, uth] = await Promise.all([Q.meta(), Q.pages(), Q.pagejuz(), Q.uthmani()]);
  const st = Object.assign({ single: innerWidth < 900, side: true, tafsir: 'muyassar', tab: 'tafsir', trEd: langInfo().qt || 'eng-ummmuhammad', trLang: null, tafTr: langInfo().tf || 'en-tafsir-al-mukhtasar' }, store.get('mushafState', {}));
  const saveSt = () => store.set('mushafState', st);
  let page = clamp(store.get('lastPage', 1), 1, 604);
  let sel = null; // {s, a}
  let playing = null;

  // معامل التوجيه: p123 أو 2:255
  if (ctx.arg) {
    const m1 = ctx.arg.match(/^p(\d+)$/), m2 = ctx.arg.match(/^(\d+):(\d+)$/);
    if (m1) page = clamp(+m1[1], 1, 604);
    else if (m2) { const s = +m2[1], a = +m2[2]; page = pj[s - 1]?.[a - 1]?.[0] || 1; sel = { s, a }; }
  }

  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('mushaf'))}</h1><p>مصحف المدينة النبوية — طبعة مجمع الملك فهد لطباعة المصحف الشريف (رواية حفص عن عاصم)</p></div>
  <div class="mbar" role="toolbar" aria-label="أدوات المصحف">
    <button class="mb-btn" id="tPrev" aria-label="${esc(t('prev'))}" title="${esc(t('prev'))}">→</button>
    <button class="mb-title" id="mGoto" aria-expanded="false" aria-haspopup="true">
      <b id="mSurahName"></b><small id="mInfo"></small><span class="mb-caret">▾</span></button>
    <button class="mb-btn" id="tNext" aria-label="${esc(t('next'))}" title="${esc(t('next'))}">←</button>
    <span class="spacer"></span>
    <button class="mb-btn primary" id="mPlayPage" title="تشغيل الصفحة" aria-label="تشغيل الصفحة">▶</button>
    <button class="mb-btn" id="mMore" aria-expanded="false" aria-haspopup="true" title="${esc(t('more'))}" aria-label="${esc(t('more'))}">⋯</button>
    <div class="mb-pop" id="popGoto" hidden>
      <h4>الانتقال إلى</h4>
      <label class="field">${esc(t('surah'))}<select id="mSurah">${meta.surahs.map(s => `<option value="${s.n}">${arNum(s.n)}. ${esc(s.ar)}</option>`).join('')}</select></label>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">
        <label class="field">${esc(t('juz'))}<select id="mJuz">${meta.juz.map((j, i) => `<option value="${i + 1}">${arNum(i + 1)}</option>`).join('')}</select></label>
        <label class="field">${esc(t('page'))}<input id="mPage" type="number" min="1" max="604" inputmode="numeric"></label>
      </div>
    </div>
    <div class="mb-pop" id="popMore" hidden>
      <h4>طريقة العرض</h4>
      <div class="seg" id="mView"><button data-v="1">صفحة واحدة</button><button data-v="2">صفحتان</button></div>
      <label class="switch"><input type="checkbox" id="mSide"> لوحة التفسير والترجمة</label>
      <h4>${esc(t('reciter'))}</h4>
      <select id="mRec">${P.reciters.map(r => `<option value="${r.id}" ${r.id === P.currentReciter() ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
      <button class="btn" id="mFocus" style="width:100%;margin-top:10px">◎ ${esc(t('focus'))}</button>
    </div>
  </div>
  <div class="mushaf-wrap ${st.side ? '' : 'no-side'}" id="mWrap">
    <div>
      <div class="book" id="book">
        <button class="book-nav next" id="bNext" aria-label="${esc(t('next'))}">‹</button>
        <div class="spread" id="spread"></div>
        <button class="book-nav prev" id="bPrev" aria-label="${esc(t('prev'))}">›</button>
      </div>
      <p class="small muted mhint">اسحب لتقليب الصفحة كالمصحف الورقي، واضغط أي كلمة لعرض تفسير آيتها.</p>
    </div>
    <aside class="side-panel card" id="side"></aside>
  </div>`;

  const spread = $('#spread', view);

  // ---------- بناء صفحة ----------
  function pageEl(n, side) {
    const pg = pages[n - 1];
    const el = document.createElement('div');
    el.className = `mpage ${side}`;
    el.dataset.page = n;
    const firstKey = pg.l.flatMap(l => l[1]).find(w => w[0] === 0);
    const sn = firstKey ? firstKey[2] : 1;
    const juz = firstKey ? pj[firstKey[2] - 1][firstKey[3] - 1][1] : 1;
    el.innerHTML = `<div class="mhead"><span>${esc(t('surah'))} ${esc(meta.surahs[sn - 1].ar)}</span><span>${esc(t('juz'))} ${arNum(juz)}</span></div>
      <div class="mlines" style="font-family:'${pg.f}'"></div><div class="mfoot">${arNum(n)}</div>`;
    const lines = el.querySelector('.mlines');
    const center = n <= 2;
    if (center) { lines.style.gridTemplateRows = `repeat(${pg.l.length}, auto)`; lines.style.alignContent = 'center'; lines.style.rowGap = '.55em'; }
    pg.l.forEach(([ln, ws], idx) => {
      const d = document.createElement('div');
      d.className = 'mline';
      d.style.gridRow = center ? idx + 1 : ln;
      const nextIsHeader = pg.l[idx + 1]?.[1]?.[0]?.[0] === 2;
      if (center || ws.some(w => w[0] >= 2) || (nextIsHeader && ws.length < 8) || (idx === pg.l.length - 1 && ws.length < 6)) d.classList.add('center');
      d.innerHTML = ws.map(w => {
        if (w[0] === 2) return `<span class="sh" style="font-family:QCF4_QBSML">${w[1]}</span>`;
        if (w[0] === 3) return `<span class="bism" style="font-family:'${w[2]}'">${w[1]}</span>`;
        if (w[0] === 4) return `<span style="font-family:'${w[2]}'">${w[1]}</span>`;
        return `<span class="w${w[0] ? ' end' : ''}" data-k="${w[2]}:${w[3]}">${w[1]}</span>`;
      }).join('');
      lines.appendChild(d);
    });
    return el;
  }

  // صفحة بديلة بالنص العثماني إن تعذّر تحميل خطوط المصحف
  function fallbackEl(n, side) {
    const pg = pages[n - 1];
    const el = document.createElement('div');
    el.className = `mpage ${side} fallback`;
    el.dataset.page = n;
    const keys = [], heads = new Set();
    pg.l.forEach(([, ws]) => ws.forEach(w => {
      if (w[0] === 2) heads.add(w[2]);
      if (w[0] === 0) { const k = `${w[2]}:${w[3]}`; if (keys[keys.length - 1] !== k) keys.push(k); }
    }));
    let html = '', seenS = new Set();
    for (const k of keys) {
      const [s, a] = k.split(':').map(Number);
      if (heads.has(s) && !seenS.has(s)) {
        seenS.add(s);
        html += `<span class="shead">سورة ${esc(meta.surahs[s - 1].ar)}</span>`;
        if (s !== 1 && s !== 9) html += `<span class="shead" style="border:0">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</span>`;
      }
      html += `<span class="w" data-k="${k}">${esc(uth[s - 1][a - 1])}</span> <span class="end">﴿${arNum(a)}﴾</span> `;
    }
    el.innerHTML = `<div class="mhead"><span>${esc(t('page'))} ${arNum(n)}</span><span class="small">عرض نصي بديل</span></div><div class="mlines"><div class="ftext">${html}</div></div><div class="mfoot">${arNum(n)}</div>`;
    return el;
  }

  async function build(n) {
    const pg = pages[n - 1];
    const fonts = new Set([pg.f, 'QCF4_QBSML']);
    pg.l.forEach(([, ws]) => ws.forEach(w => { if (w[0] >= 3 && w[2]) fonts.add(w[2]); }));
    const ok = (await Promise.all([...fonts].map(loadFont))).every(Boolean);
    return ok;
  }

  function fit(el) {
    // ملاءمة حجم الخط لعرض الصفحة كي يطابق السطر عرض الإطار
    const lines = el.querySelector('.mlines');
    if (!lines || el.classList.contains('fallback')) return;
    const W = lines.clientWidth;
    let fs = W / (+el.dataset.page <= 2 ? 12.5 : 18);
    lines.style.fontSize = fs + 'px';
    let max = 0;
    lines.querySelectorAll('.mline:not(.center)').forEach(l => {
      const w = [...l.children].reduce((a, c) => a + c.getBoundingClientRect().width, 0);
      max = Math.max(max, w);
    });
    if (max > 0) lines.style.fontSize = (fs * (W * 0.985) / max) + 'px';
    lines.querySelectorAll('.mline').forEach(l => { l.style.fontSize = 'inherit'; });
  }

  let rendering = 0;
  async function render(dir = 0) {
    const token = ++rendering;
    const nums = st.single ? [page] : (page % 2 ? [page, page + 1] : [page - 1, page]).filter(n => n >= 1 && n <= 604);
    const ok = (await Promise.all(nums.map(build))).every(Boolean);
    if (token !== rendering) return;
    // جلب مسبق لتوقيتات سور الصفحة للقارئ المعتمد على التوقيت
    meta.surahs.filter(x => nums.some(n => x.page <= n && (meta.surahs[x.n]?.page ?? 605) >= n)).slice(0, 4).forEach(x => P.prefetchTiming(x.n));
    const old = spread.cloneNode(true);
    spread.classList.toggle('single', st.single);
    spread.innerHTML = '';
    nums.forEach((n, i) => spread.appendChild((ok ? pageEl : fallbackEl)(n, st.single ? 'single' : (i === 0 ? 'right' : 'left'))));
    requestAnimationFrame(() => $$('.mpage', spread).forEach(fit));
    if (dir) flipAnim(old, dir);
    mark();
    const n0 = nums[0];
    const fk = pages[n0 - 1].l.flatMap(l => l[1]).find(w => w[0] === 0);
    const jz = pj[fk[2] - 1][fk[3] - 1][1];
    $('#mSurah', view).value = fk[2];
    $('#mJuz', view).value = jz;
    $('#mPage', view).value = page;
    $('#mSurahName', view).textContent = `${t('surah')} ${meta.surahs[fk[2] - 1].ar}`;
    $('#mInfo', view).textContent = `${t('page')} ${arNum(nums.join('–'))} · ${t('juz')} ${arNum(jz)}`;
    store.set('lastPage', page);
  }

  // حركة تقليب واقعية: الصفحة اليسرى تنقلب فوق الكعب إلى اليمين (للأمام) والعكس للخلف
  function flipAnim(old, dir) {
    const book = $('#book', view);
    const oldPages = $$('.mpage', old);
    if (!oldPages.length) return;
    const src = dir > 0 ? oldPages[oldPages.length - 1] : oldPages[0];
    const rect = spread.getBoundingClientRect(), bRect = book.getBoundingClientRect();
    const fl = document.createElement('div');
    fl.className = 'flipper';
    const pw = st.single ? rect.width : rect.width / 2;
    fl.style.width = pw + 'px';
    fl.style.height = rect.height + 'px';
    fl.style.top = (rect.top - bRect.top) + 'px';
    const leftX = rect.left - bRect.left;
    if (st.single) fl.style.left = leftX + 'px';
    else fl.style.left = (dir > 0 ? leftX : leftX + pw) + 'px';
    const front = src.cloneNode(true); front.classList.add('face');
    const np = $$('.mpage', spread);
    const nsrc = st.single ? np[0] : (dir > 0 ? np[0] : np[np.length - 1]);
    const back = nsrc ? nsrc.cloneNode(true) : document.createElement('div'); back.classList.add('face', 'back');
    fl.append(front, back);
    // للأمام: محور الدوران على الحافة اليمنى (الكعب) والدوران نحو اليمين
    fl.style.transformOrigin = dir > 0 ? 'right center' : 'left center';
    fl.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${dir > 0 ? 180 : -180}deg)` }],
      { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 650, easing: 'cubic-bezier(.4,.1,.2,1)' })
      .onfinish = () => fl.remove();
    book.appendChild(fl);
  }

  function go(delta) {
    const step = st.single ? 1 : 2;
    let np = page + delta * step;
    if (!st.single) np = np % 2 ? np : np - 1;
    np = clamp(np, 1, 604);
    if (np === page || (!st.single && Math.ceil(np / 2) === Math.ceil(page / 2))) return;
    page = np;
    render(delta);
  }
  const goto = (p) => { page = clamp(p, 1, 604); render(0); };

  // ---------- التحديد والتظليل ----------
  function mark() {
    $$('.w', spread).forEach(w => {
      w.classList.toggle('sel', !!sel && w.dataset.k === `${sel.s}:${sel.a}`);
      w.classList.toggle('play', !!playing && w.dataset.k === `${playing.s}:${playing.a}`);
    });
  }
  spread.addEventListener('click', e => {
    const w = e.target.closest('.w');
    if (!w) return;
    const [s, a] = w.dataset.k.split(':').map(Number);
    sel = { s, a };
    P.prefetchTiming(s); // تجهيز توقيت الآيات للقرافي قبل الضغط على التشغيل
    mark();
    if (!st.side) { st.side = true; saveSt(); syncMenu(); }
    renderSide();
  });
  spread.addEventListener('mouseover', e => {
    const w = e.target.closest('.w'); $$('.w.hl', spread).forEach(x => x.classList.remove('hl'));
    if (w) $$(`.w[data-k="${w.dataset.k}"]`, spread).forEach(x => x.classList.add('hl'));
  });

  // ---------- اللوحة الجانبية: تفسير/ترجمة/أسباب نزول/تلاوة ----------
  async function renderSide() {
    const side = $('#side', view);
    if (!sel) {
      side.innerHTML = `<h3>${esc(t('tafsir'))} • ${esc(t('translation'))}</h3><p class="muted">اختر آية من الصفحة لعرض تفسيرها وأسباب نزولها وترجمة معانيها، أو للاستماع إليها وتكرارها.</p>
        <h3>${esc(t('reciter'))}</h3>${reciterControls()}`;
      bindReciter(side);
      return;
    }
    const { s, a } = sel;
    const sur = meta.surahs[s - 1];
    const tabs = [['tafsir', t('tafsir')], ['tr', t('translation')], ['asbab', t('asbab')], ['tafTr', 'ترجمة التفسير'], ['listen', t('reciter')]];
    side.innerHTML = `
      <div class="row"><b>${esc(sur.ar)} : ${arNum(a)}</b><span class="spacer"></span>
        <button class="btn sm" id="sPrevA">‹</button><button class="btn sm" id="sNextA">›</button></div>
      <div class="ayah-box" style="margin:8px 0">${esc(uth[s - 1][a - 1])} ﴿${arNum(a)}﴾</div>
      <div class="row" style="margin-bottom:8px">
        <button class="btn sm primary" id="sPlay">▶ ${esc(t('play'))}</button>
        <button class="btn sm" id="sCopy">نسخ</button><button class="btn sm" id="sCard">بطاقة</button>
        <button class="btn sm" id="sBm">☆ علامة</button></div>
      <div class="tabs">${tabs.map(([id, n]) => `<button data-tab="${id}" class="${st.tab === id ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>
      <div id="sBody"></div>`;
    $$('[data-tab]', side).forEach(b => b.onclick = () => { st.tab = b.dataset.tab; saveSt(); renderSide(); });
    $('#sPrevA', side).onclick = () => moveSel(-1);
    $('#sNextA', side).onclick = () => moveSel(1);
    $('#sPlay', side).onclick = () => P.playRange(s, a, a);
    $('#sCopy', side).onclick = () => copy(`${uth[s - 1][a - 1]} ﴿${a}﴾ [${sur.ar}: ${a}]`);
    $('#sCard', side).onclick = () => import('./hadith.js').then(m => m.shareCard({ text: `${uth[s - 1][a - 1]} ﴿${arNum(a)}﴾`, src: `سورة ${sur.ar} — آية ${arNum(a)}`, quran: true }));
    $('#sBm', side).onclick = () => { const bm = store.get('bookmarks', []); bm.unshift({ s, a, page, at: Date.now() }); store.set('bookmarks', bm.slice(0, 100)); toast('حُفظت العلامة'); };
    const body = $('#sBody', side);
    body.innerHTML = `<div class="empty"><span class="spinner"></span></div>`;
    try {
      if (st.tab === 'tafsir') {
        body.innerHTML = `<select id="tfSel">${TAFASIR.map(([id, n]) => `<option value="${id}" ${id === st.tafsir ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><div class="tafsir-text" id="tfTxt" style="margin-top:10px"></div>`;
        $('#tfSel', body).onchange = e => { st.tafsir = e.target.value; saveSt(); renderSide(); };
        const txt = st.tafsir === 'muyassar' ? (await Q.muyassar())[s - 1][a - 1] : await Q.tafsir(st.tafsir, s, a);
        $('#tfTxt', body).textContent = txt || 'لا يوجد نص لهذه الآية في هذا التفسير.';
      } else if (st.tab === 'tr') {
        const cat = await local('quran/translations.json');
        const langs = Object.keys(cat).sort();
        const curLang = st.trLang || Object.entries(cat).find(([, v]) => v.some(e => e.id === st.trEd))?.[0] || 'English';
        body.innerHTML = `<div class="row"><select id="trL" style="flex:1">${langs.map(l => `<option ${l === curLang ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
          <select id="trE" style="flex:1">${cat[curLang].map(e => `<option value="${esc(e.id)}" ${e.id === st.trEd ? 'selected' : ''}>${esc(e.by)}</option>`).join('')}</select></div>
          <div class="tafsir-text" id="trTxt" style="margin-top:10px"></div><p class="small muted">${Object.values(cat).flat().length}+ ترجمة بـ ${langs.length} لغة.</p>`;
        $('#trL', body).onchange = e => { st.trLang = e.target.value; st.trEd = cat[e.target.value][0].id; saveSt(); renderSide(); };
        $('#trE', body).onchange = e => { st.trEd = e.target.value; saveSt(); renderSide(); };
        const ed = cat[curLang].find(e => e.id === st.trEd) || cat[curLang][0];
        const tr = await Q.translation(ed.id, s);
        const el = $('#trTxt', body); el.dir = ed.dir === 'rtl' ? 'rtl' : 'ltr'; el.textContent = tr[a - 1] || '';
      } else if (st.tab === 'asbab') {
        const txt = await Q.tafsir(ASBAB, s, a).catch(() => '');
        const gt = (tl) => `https://translate.google.com/?sl=en&tl=${tl}&op=translate&text=${encodeURIComponent(txt.slice(0, 4500))}`;
        body.innerHTML = txt ? `<p class="small muted">من «أسباب النزول» للإمام الواحدي (ت 468هـ) — النص المتاح مترجَم بالإنجليزية.</p>
          <div class="tafsir-text ltr" dir="ltr">${esc(txt)}</div>
          <div class="row" style="margin-top:10px"><span class="small muted">ترجمة فورية:</span>
          ${LANGS.filter(l => l.code !== 'en').slice(0, 8).map(l => `<a class="chip" target="_blank" rel="noopener" href="${gt(l.code)}">${esc(l.name)}</a>`).join('')}</div>
          <p class="small muted">الترجمة الآلية للاستئناس فقط.</p>`
          : `<p class="muted">لم يرد سبب نزول مسند لهذه الآية في كتاب الواحدي. راجع التفاسير بالمأثور (الطبري، ابن كثير) في تبويب التفسير.</p>`;
      } else if (st.tab === 'tafTr') {
        body.innerHTML = `<select id="ttSel">${TAFSIR_TR.map(([id, n]) => `<option value="${id}" ${id === st.tafTr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><div class="tafsir-text" id="ttTxt" style="margin-top:10px"></div>`;
        $('#ttSel', body).onchange = e => { st.tafTr = e.target.value; saveSt(); renderSide(); };
        const txt = await Q.tafsir(st.tafTr, s, a);
        const el = $('#ttTxt', body);
        const rtl = /^(ur|persian|fa)/.test(st.tafTr);
        el.dir = rtl ? 'rtl' : 'ltr'; el.classList.toggle('ltr', !rtl); el.textContent = txt || '—';
      } else if (st.tab === 'listen') {
        body.innerHTML = reciterControls(s, a);
        bindReciter(body, s, a);
      }
    } catch (e) {
      body.innerHTML = `<div class="note">${esc(t('offlineNote'))}. التفسير الميسر متاح دون اتصال.</div>`;
    }
  }

  function reciterControls(s = 1, a = 1) {
    const max = meta.surahs[s - 1].ayahs;
    return `<label class="field">${esc(t('reciter'))}<select id="rcSel">${P.reciters.map(r => `<option value="${r.id}" ${r.id === P.currentReciter() ? 'selected' : ''}>${esc(r.name)}${r.ayah || r.timed ? '' : ' (سور كاملة)'}</option>`).join('')}</select></label>
      <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:8px">
        <label class="field">${esc(t('from'))} ${esc(t('ayah'))}<input type="number" id="rcFrom" min="1" max="${max}" value="${a}"></label>
        <label class="field">${esc(t('to'))} ${esc(t('ayah'))}<input type="number" id="rcTo" min="1" max="${max}" value="${Math.min(max, a + 4)}"></label>
        <label class="field">تكرار كل آية<input type="number" id="rcRep" min="1" max="20" value="${store.get('rcRep', 1)}"></label>
        <label class="field">تكرار المدى<input type="number" id="rcRR" min="1" max="20" value="${store.get('rcRR', 1)}"></label>
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn primary" id="rcGo">▶ تشغيل المدى</button>
        <button class="btn" id="rcSurah">السورة كاملة</button>
      </div>
      <p class="small muted">التلاوات من EveryAyah (آية آية) وMP3Quran (سور كاملة). يمكن تحميل الملف الجاري من زر ⤓ في شريط المشغل.</p>`;
  }
  function bindReciter(root, s = sel?.s || 1) {
    $('#rcSel', root).onchange = e => P.setReciter(e.target.value);
    $('#rcGo', root).onclick = () => {
      const f = +$('#rcFrom', root).value, to = +$('#rcTo', root).value;
      const rep = +$('#rcRep', root).value, rr = +$('#rcRR', root).value;
      store.set('rcRep', rep); store.set('rcRR', rr);
      P.playRange(s, Math.min(f, to), Math.max(f, to), { ayahRepeat: rep, rangeRepeat: rr });
    };
    $('#rcSurah', root).onclick = () => P.playSurah(s);
  }

  function moveSel(d) {
    if (!sel) return;
    let { s, a } = sel;
    a += d;
    if (a < 1) { if (s === 1) return; s--; a = meta.surahs[s - 1].ayahs; }
    if (a > meta.surahs[s - 1].ayahs) { if (s === 114) return; s++; a = 1; }
    sel = { s, a };
    const np = pj[s - 1][a - 1][0];
    if (!visible(np)) goto(np); else mark();
    renderSide();
  }
  const visible = (p) => $$('.mpage', spread).some(el => +el.dataset.page === p);

  // متابعة التلاوة: تظليل الآية وتقليب الصفحة تلقائياً
  const onAyah = (e) => {
    playing = e.detail;
    if (playing) { const np = pj[playing.s - 1][playing.a - 1][0]; if (!visible(np)) { const dir = np > page ? 1 : 0; page = np; render(dir); } }
    mark();
  };
  document.addEventListener('mishkat:ayah', onAyah);

  // ---------- عناصر التحكم ----------
  // ---------- الشريط: قوائم منبثقة للتنقل والخيارات ----------
  const pops = { mGoto: $('#popGoto', view), mMore: $('#popMore', view) };
  const closePops = () => Object.entries(pops).forEach(([k, el]) => { el.hidden = true; $('#' + k, view).setAttribute('aria-expanded', 'false'); });
  Object.entries(pops).forEach(([k, el]) => $('#' + k, view).onclick = (e) => {
    e.stopPropagation(); const open = el.hidden; closePops(); el.hidden = !open; $('#' + k, view).setAttribute('aria-expanded', String(open));
  });
  Object.values(pops).forEach(el => el.addEventListener('click', e => e.stopPropagation()));
  const onDocClick = () => closePops();
  document.addEventListener('click', onDocClick);
  function syncMenu() {
    $$('#mView button', view).forEach(b => b.classList.toggle('on', (+b.dataset.v === 1) === st.single));
    $('#mSide', view).checked = st.side;
    $('#mWrap', view).classList.toggle('no-side', !st.side);
  }
  syncMenu();
  $('#mSurah', view).onchange = e => { goto(meta.surahs[e.target.value - 1].page); closePops(); };
  $('#mJuz', view).onchange = e => { goto(meta.juz[e.target.value - 1][2]); closePops(); };
  $('#mPage', view).onchange = e => { goto(+e.target.value || 1); closePops(); };
  $$('#mView button', view).forEach(b => b.onclick = () => { st.single = +b.dataset.v === 1; saveSt(); syncMenu(); render(0); });
  $('#mSide', view).onchange = (e) => { st.side = e.target.checked; saveSt(); syncMenu(); requestAnimationFrame(() => $$('.mpage', spread).forEach(fit)); };
  $('#mRec', view).onchange = (e) => { P.setReciter(e.target.value); if (sel) renderSide(); };
  $('#mFocus', view).onclick = () => { closePops(); import('../app.js').then(m => m.toggleFocus()); };
  $('#tNext', view).onclick = () => go(1);
  $('#tPrev', view).onclick = () => go(-1);
  $('#mPlayPage', view).onclick = () => {
    const k = pages[page - 1].l.flatMap(l => l[1]).filter(w => w[0] === 0);
    const f = k[0], l = k[k.length - 1];
    if (f[2] === l[2]) P.playRange(f[2], f[3], l[3]); else P.playRange(f[2], f[3], 0, { toEndOfSurah: true });
  };
  // في المصحف العربي: الصفحة التالية إلى اليسار
  $('#bNext', view).onclick = () => go(1);
  $('#bPrev', view).onclick = () => go(-1);
  const onKey = (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowLeft') go(1);
    if (e.key === 'ArrowRight') go(-1);
  };
  document.addEventListener('keydown', onKey);
  // السحب باللمس: السحب نحو اليمين = التالية (كما في تقليب المصحف)
  let sx = null, sy = 0;
  const book = $('#book', view);
  book.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  book.addEventListener('pointerup', e => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = Math.abs(e.clientY - sy);
    if (Math.abs(dx) > 60 && dy < 80) go(dx > 0 ? 1 : -1);
    sx = null;
  });
  const onResize = () => $$('.mpage', spread).forEach(fit);
  addEventListener('resize', onResize);

  await render(0);
  renderSide();
  return () => { document.removeEventListener('click', onDocClick); document.removeEventListener('keydown', onKey); document.removeEventListener('mishkat:ayah', onAyah); removeEventListener('resize', onResize); };
}
