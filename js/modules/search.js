// =====================================================================
//  البحث — بحث فوري بالكلمة في جميع آيات القرآن الكريم (٦٢٣٦ آية)
//  وفي كتب الحديث المتاحة محلياً (الكتب التسعة المتوفرة + القدسية + النووية).
//  - تطبيع عربي يتجاهل التشكيل والهمزات والتاء المربوطة والألف المقصورة.
//  - عدة كلمات = يجب أن تحتوي النتيجة على جميعها (AND)، وعلامة "…" للعبارة المتصلة.
//  - تحميل كسول لكل كتاب مع مؤشر تقدّم، وتظهر النتائج تدريجياً فور جاهزية كل كتاب.
// =====================================================================
import { local, Q, store, $, $$, esc, arNum, normAr, debounce, toast, copy } from '../core/util.js';
import { t } from '../core/i18n.js';
import { shareCard } from './hadith.js';

// ذاكرة على مستوى الوحدة: لا يعاد تحميل الكتب أو تطبيعها عند العودة للصفحة
const CACHE = { quran: null, books: {} };
const PAGE = 50;

const GRADE_CLASS = (g) => /صحيح/.test(g) && !/ضعيف/.test(g) ? 'g-ok' : /حسن/.test(g) ? 'g-hasan' : /ضعيف|موضوع|منكر|باطل|شاذ/i.test(g) ? 'g-weak' : '';

async function loadQuran() {
  if (CACHE.quran) return CACHE.quran;
  const [simple, uth, meta] = await Promise.all([Q.simple(), Q.uthmani(), Q.meta()]);
  const rows = [];
  simple.forEach((sur, si) => sur.forEach((txt, ai) => {
    rows.push({ s: si + 1, a: ai + 1, txt, n: normAr(txt) + ' ' + normAr(uth[si][ai]) });
  }));
  return (CACHE.quran = { rows, meta });
}

async function loadBook(b) {
  if (CACHE.books[b.id]) return CACHE.books[b.id];
  let rows;
  if (b.id === 'nawawi') {
    const d = await local('hadith/nawawi.json');
    rows = d.map(h => ({ num: h.n, txt: h.ar, g: 'صحيح أو حسن (بحسب تخريج النووي)', n: normAr(h.ar) }));
  } else {
    const d = await local(`hadith/${b.id}.json`);
    rows = d.map(([num, txt, g]) => ({ num, txt, g: g || '', n: normAr(txt) }));
    // نفرّغ المصفوفة الأصلية ليجمعها المتصفح
    d.length = 0;
  }
  return (CACHE.books[b.id] = rows);
}

// يحوّل الاستعلام إلى شروط: كلمات منفردة، أو عبارة بين علامتي تنصيص
function parseQuery(q) {
  const terms = [];
  q.replace(/["«“]([^"»”]+)["»”]/g, (_, ph) => { const n = normAr(ph); if (n) terms.push(n); return ' '; })
    .split(/\s+/).forEach(w => { const n = normAr(w); if (n) terms.push(...n.split(' ')); });
  return [...new Set(terms)].filter(x => x.length >= 2);
}

// تعبير نمطي يطابق المصطلح في النص المشكول (يسمح بالحركات وأشكال الهمزة بين الحروف)
const DIAC = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';
const VAR = { 'ا': '[اأإآٱ]', 'ي': '[يىئ]', 'و': '[وؤ]', 'ه': '[هة]' };
function hlRegex(terms) {
  const parts = terms.map(tm => tm.split('').map(c => c === ' ' ? `${DIAC}[\\s\\u06DD\\u06DE،,.]+` : (VAR[c] || c) + DIAC).join(''));
  return new RegExp(`(${parts.sort((a, b) => b.length - a.length).join('|')})`, 'g');
}
function highlight(text, re) {
  // نُهرّب النص أولاً ثم نضيف <mark> على المواضع المطابقة
  let out = '', last = 0;
  text.replace(re, (m, _g, off) => { out += esc(text.slice(last, off)) + '<mark>' + esc(m) + '</mark>'; last = off + m.length; return m; });
  return out + esc(text.slice(last));
}

export async function mount(view) {
  const index = (await local('hadith/index.json'));
  const st = Object.assign({ scope: 'all', books: index.map(b => b.id), q: '' }, store.get('search', {}));
  const save = () => store.set('search', st);
  const totalH = index.reduce((a, b) => a + b.count, 0);

  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('searchAll'))}</h1>
    <p>ابحث بكلمة أو أكثر في جميع آيات القرآن الكريم و${arNum(totalH)} حديثاً من كتب السنة. لا يلزم التشكيل، وضع العبارة بين علامتي تنصيص للبحث عنها متصلة.</p></div>
  <div class="card search-box">
    <div class="search-in"><span aria-hidden="true">⌕</span>
      <input type="search" id="sQ" placeholder="مثال: الصبر، أو: &quot;إنما الأعمال&quot;" value="${esc(st.q)}" autocomplete="off" enterkeyhint="search">
    </div>
    <div class="row" style="margin-top:10px">
      <div class="chips" id="sScope">
        <button class="chip" data-sc="all">الكل</button>
        <button class="chip" data-sc="quran">الآيات</button>
        <button class="chip" data-sc="hadith">الأحاديث</button>
      </div>
      <span class="spacer"></span>
      <details class="sbooks"><summary class="btn sm">كتب الحديث (<span id="sBooksN"></span>)</summary>
        <div class="sbooks-list">${index.map(b => `<label><input type="checkbox" value="${b.id}" ${st.books.includes(b.id) ? 'checked' : ''}> ${esc(b.name)} <small class="muted">${arNum(b.count)}</small></label>`).join('')}
          <div class="row"><button class="btn sm" id="sAll">تحديد الكل</button><button class="btn sm" id="sNone">إلغاء الكل</button></div>
          <p class="small muted">تحميل الكتب الكبيرة يتم مرة واحدة ثم تُحفظ للاستخدام دون اتصال.</p>
        </div>
      </details>
      <a class="btn sm ghost" href="#hadith">الأربعون النووية وبطاقات المشاركة ←</a>
    </div>
    <div class="sprog" id="sProg" hidden><div class="meter"><i id="sProgBar"></i></div><span class="small muted" id="sProgTxt"></span></div>
  </div>
  <div class="row" id="sSummary" style="margin:12px 2px"></div>
  <div id="sRes"></div>
  <div class="row" style="justify-content:center;margin:14px 0"><button class="btn" id="sMore" hidden>عرض المزيد</button></div>`;

  let token = 0, results = [], shown = 0, re = null;
  const resEl = $('#sRes');

  const syncUI = () => {
    $$('#sScope .chip').forEach(c => c.classList.toggle('on', c.dataset.sc === st.scope));
    $('.sbooks').style.display = st.scope === 'quran' ? 'none' : '';
    $('#sBooksN').textContent = arNum(st.books.length);
  };

  function card(r) {
    if (r.kind === 'q') {
      const sname = CACHE.quran.meta.surahs[r.s - 1].ar;
      return `<article class="card sres sres-q">
        <div class="sres-h"><span class="badge q">آية</span><b>${esc(sname)} : ${arNum(r.a)}</b><span class="spacer"></span>
          <a class="btn sm" href="#mushaf-${r.s}:${r.a}">افتح في المصحف</a>
          <button class="btn sm ghost" data-copyq="${r.s}:${r.a}">نسخ</button></div>
        <p class="quran sres-t">﴿${highlight(r.txt, re)}﴾</p></article>`;
    }
    const long = r.txt.length > 520;
    return `<article class="card sres">
      <div class="sres-h"><span class="badge">حديث</span><b>${esc(r.book)} — رقم ${arNum(r.num)}</b>
        ${r.g ? `<span class="badge ${GRADE_CLASS(r.g)}">${esc(r.g)}</span>` : ''}<span class="spacer"></span>
        <button class="btn sm ghost" data-copyh="${r.i}">نسخ</button><button class="btn sm ghost" data-card="${r.i}">بطاقة</button></div>
      <p class="sres-t ${long ? 'clip' : ''}">${highlight(r.txt, re)}</p>
      ${long ? `<button class="btn sm ghost" data-expand>عرض النص كاملاً</button>` : ''}</article>`;
  }
  function renderMore() {
    const slice = results.slice(shown, shown + PAGE);
    resEl.insertAdjacentHTML('beforeend', slice.map(card).join(''));
    shown += slice.length;
    $('#sMore').hidden = shown >= results.length;
  }
  function summary(done) {
    const nq = results.filter(r => r.kind === 'q').length, nh = results.length - nq;
    $('#sSummary').innerHTML = !st.q.trim() ? '' :
      `<b>${arNum(results.length)} نتيجة</b>${st.scope !== 'hadith' ? `<span class="badge q">الآيات: ${arNum(nq)}</span>` : ''}${st.scope !== 'quran' ? `<span class="badge">الأحاديث: ${arNum(nh)}</span>` : ''}${done ? '' : '<span class="spinner sm"></span>'}`;
  }
  // يضيف نتائج مصدر جديد دون إعادة رسم الموجود (تظهر النتائج فوراً)
  function append(list) {
    results.push(...list);
    if (shown < PAGE) renderMore(); else $('#sMore').hidden = false;
  }
  const match = (n, terms) => { for (const x of terms) if (!n.includes(x)) return false; return true; };

  async function run() {
    const my = ++token;
    const terms = parseQuery(st.q);
    results = []; shown = 0; resEl.innerHTML = ''; $('#sMore').hidden = true;
    if (!terms.length) {
      $('#sSummary').innerHTML = '';
      resEl.innerHTML = st.q.trim() ? `<div class="empty"><p>اكتب كلمة عربية من حرفين على الأقل.</p></div>`
        : `<div class="empty"><p>اكتب كلمة للبحث — مثل: <a href="#" data-try="الرحمة">الرحمة</a>، <a href="#" data-try="بر الوالدين">بر الوالدين</a>، <a href="#" data-try="&quot;من صام رمضان&quot;">"من صام رمضان"</a></p></div>`;
      return;
    }
    re = hlRegex(terms);
    summary(false);
    if (st.scope !== 'hadith') {
      const { rows } = await loadQuran(); if (my !== token) return;
      append(rows.filter(r => match(r.n, terms)).map(r => ({ kind: 'q', s: r.s, a: r.a, txt: r.txt })));
      summary(false);
    }
    if (st.scope !== 'quran') {
      const books = index.filter(b => st.books.includes(b.id));
      const need = books.filter(b => !CACHE.books[b.id]);
      let k = 0;
      if (need.length) { $('#sProg').hidden = false; }
      for (const b of books) {
        if (!CACHE.books[b.id]) {
          $('#sProgTxt').textContent = `جارٍ تحميل ${b.name}… (${arNum(++k)} من ${arNum(need.length)})`;
          $('#sProgBar').style.width = `${Math.round((k - 1) / need.length * 100)}%`;
        }
        let rows;
        try { rows = await loadBook(b); } catch { toast(`تعذّر تحميل ${b.name}`); continue; }
        if (my !== token) return;
        const base = results.length;
        append(rows.filter(r => match(r.n, terms)).map((r, j) => ({ kind: 'h', book: b.name, num: r.num, txt: r.txt, g: r.g, i: base + j })));
        summary(false);
        await new Promise(r => setTimeout(r)); // إفساح المجال للواجهة بين الكتب
      }
      $('#sProg').hidden = true;
    }
    if (my !== token) return;
    summary(true);
    if (!results.length) resEl.innerHTML = `<div class="empty"><p>لا توجد نتائج لـ «${esc(st.q)}». جرّب كلمة أقصر أو جذراً آخر.</p></div>`;
  }
  const runSoon = debounce(run, 280);

  $('#sQ').addEventListener('input', (e) => { st.q = e.target.value; save(); runSoon(); });
  $('#sQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  $('#sScope').onclick = (e) => { const c = e.target.closest('[data-sc]'); if (!c) return; st.scope = c.dataset.sc; save(); syncUI(); run(); };
  $('.sbooks-list').addEventListener('change', () => { st.books = $$('.sbooks-list input:checked').map(i => i.value); save(); syncUI(); run(); });
  $('#sAll').onclick = () => { $$('.sbooks-list input').forEach(i => i.checked = true); $('.sbooks-list').dispatchEvent(new Event('change')); };
  $('#sNone').onclick = () => { $$('.sbooks-list input').forEach(i => i.checked = false); $('.sbooks-list').dispatchEvent(new Event('change')); };
  $('#sMore').onclick = renderMore;
  resEl.addEventListener('click', (e) => {
    const tr = e.target.closest('[data-try]');
    if (tr) { e.preventDefault(); st.q = tr.dataset.try; $('#sQ').value = st.q; save(); return run(); }
    if (e.target.closest('[data-expand]')) { const b = e.target.closest('[data-expand]'); b.previousElementSibling.classList.remove('clip'); b.remove(); return; }
    const cq = e.target.closest('[data-copyq]');
    if (cq) { const r = results.find(x => x.kind === 'q' && `${x.s}:${x.a}` === cq.dataset.copyq); return copy(`﴿${r.txt}﴾ [${CACHE.quran.meta.surahs[r.s - 1].ar}: ${r.a}]`); }
    const ch = e.target.closest('[data-copyh]');
    if (ch) { const r = results[+ch.dataset.copyh]; return copy(`${r.txt}\n— ${r.book}، رقم ${r.num}${r.g ? ' (' + r.g + ')' : ''}`); }
    const cd = e.target.closest('[data-card]');
    if (cd) { const r = results[+cd.dataset.card]; shareCard({ text: r.txt.length > 420 ? r.txt.slice(0, 420) + '…' : r.txt, src: `${r.book} — رقم ${arNum(r.num)}${r.g ? ' • ' + r.g : ''}` }); }
  });

  syncUI();
  run();
  setTimeout(() => $('#sQ').focus({ preventScroll: true }), 50);
  return () => { token++; };
}
