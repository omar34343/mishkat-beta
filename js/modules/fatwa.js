// =====================================================================
//  الفتاوى — بحث مفتاحي ودلالي في فتاوى الشيخ عبد العزيز بن باز رحمه الله
//  يحوّل «الفكرة/الإشكال» المكتوب بلغة طبيعية إلى استعلامات مركّزة،
//  ثم يرتّب النتائج بحسب قرب السؤال والجواب من مقصد السائل.
// =====================================================================
import { CONFIG } from '../config.js';
import { remote, store, $, $$, esc, normAr, toast } from '../core/util.js';
import { t } from '../core/i18n.js';

const STOP = new Set('ما ماذا هل كيف لماذا متى اين أين من في على عن الى إلى ان أن إن او أو ثم مع هذا هذه ذلك تلك التي الذي الذين انا أنا انت نحن هو هي عندي لدي لي له لها كان يكون صار اريد أريد ابغى أبغى ياشيخ يا شيخ سؤال اسأل أسأل عن حكم يجوز يجوز؟ جائز شرعا شرعاً بعض كل جدا جداً قد لقد لا لم لن ما زال وما ولا وهل فهل اذا إذا لو حتى بعد قبل عند'.split(/\s+/).map(normAr));
// مرادفات وصيغ شائعة لتوسيع الاستعلام دلالياً
const SYN = {
  'وسواس': ['الوسوسة', 'الوسواس القهري'], 'شك': ['الشك في الصلاة', 'سجود السهو'], 'نسيت': ['النسيان', 'سجود السهو'],
  'جنابه': ['الغسل', 'الجنابة'], 'حيض': ['الحائض', 'الحيض'], 'نفاس': ['النفساء'], 'قضاء': ['قضاء الصلاة', 'قضاء الصوم'],
  'بنك': ['الربا', 'الفوائد البنكية'], 'فوائد': ['الربا'], 'تامين': ['التأمين التجاري'], 'اسهم': ['الأسهم', 'زكاة الأسهم'],
  'سحر': ['السحر', 'الرقية الشرعية'], 'عين': ['العين', 'الرقية'], 'حلف': ['اليمين', 'كفارة اليمين'], 'نذر': ['النذر', 'الوفاء بالنذر'],
  'طلاق': ['الطلاق', 'الطلاق الثلاث'], 'ابي': ['بر الوالدين'], 'امي': ['بر الوالدين'], 'والدي': ['بر الوالدين'],
  'سفر': ['قصر الصلاة', 'الجمع بين الصلاتين', 'صلاة المسافر'], 'جمع': ['الجمع بين الصلاتين'], 'تارك': ['ترك الصلاة'],
  'موسيقي': ['الأغاني', 'المعازف'], 'اغاني': ['الأغاني', 'المعازف'], 'تصوير': ['التصوير'], 'دخان': ['التدخين'],
  'زكاه': ['الزكاة'], 'ذهب': ['زكاة الحلي'], 'حج': ['الحج'], 'عمره': ['العمرة'], 'احرام': ['الإحرام', 'محظورات الإحرام'],
  'صيام': ['الصيام'], 'رمضان': ['صيام رمضان'], 'افطر': ['الفطر في رمضان'], 'ميت': ['الجنائز', 'الميت'], 'قبر': ['زيارة القبور'],
  'توبه': ['التوبة'], 'ذنب': ['التوبة'], 'غيبه': ['الغيبة'], 'لحيه': ['اللحية'], 'حجاب': ['الحجاب'], 'صلاه': ['الصلاة'],
};

export function expand(text) {
  const n = normAr(text);
  const words = n.split(' ').filter(w => w.length > 1 && !STOP.has(w));
  const core = words.join(' ');
  const extra = new Set();
  for (const w of words) for (const [k, v] of Object.entries(SYN)) if (w.includes(k)) v.forEach(x => extra.add(x));
  const queries = [...new Set([text.trim(), core, ...[...extra].slice(0, 3)])].filter(q => q && q.length > 1).slice(0, 4);
  return { words, queries };
}
function score(r, words) {
  const hay = normAr(`${r.title} ${r.title} ${r.question} ${r.answer.slice(0, 1500)}`);
  return words.reduce((s, w) => s + (hay.includes(w) ? (normAr(r.title).includes(w) ? 3 : 1) : 0), 0);
}

export async function mount(view) {
  const hist = store.get('fatwaHist', []);
  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('fatwa'))}</h1><p>ابحث بكلمة مفتاحية، أو اكتب ما يدور في ذهنك من سؤال أو إشكال بأسلوبك، فنستخرج لك فتاوى الشيخ عبد العزيز بن باز رحمه الله ذات الصلة من موقعه الرسمي</p></div>
  <form class="card" id="fForm">
    <textarea id="fQ" placeholder="مثال: أشك كثيراً في عدد الركعات وأنا أصلي، فماذا أفعل؟  أو: حكم الفوائد البنكية" style="min-height:90px"></textarea>
    <div class="row" style="margin-top:10px">
      <button class="btn primary" type="submit">${esc(t('search'))}</button>
      <div class="chips">${['سجود السهو', 'زكاة الحلي', 'قصر الصلاة للمسافر', 'الوسوسة في الطهارة', 'بر الوالدين', 'التأمين'].map(x => `<button type="button" class="chip" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    </div>
    <p class="small muted" id="fExp"></p>
  </form>
  <div id="fRes" style="margin-top:14px"></div>
  ${hist.length ? `<div class="card" style="margin-top:14px"><b>عمليات بحث سابقة:</b> <div class="chips" style="margin-top:6px">${hist.map(h => `<button class="chip" data-q="${esc(h)}">${esc(h)}</button>`).join('')}</div></div>` : ''}
  <div class="note" style="margin-top:14px">الفتاوى منقولة كما هي من <a href="${CONFIG.binbazSite}" target="_blank" rel="noopener">الموقع الرسمي لسماحة الشيخ ابن باز</a> مع رابط كل فتوى للتوثيق. نتائج البحث الآلي قد لا تطابق حالتك تماماً؛ ففي النوازل الخاصة يُرجع إلى أهل العلم.</div>`;

  const run = async (text) => {
    if (!text.trim()) return;
    $('#fQ').value = text;
    const { words, queries } = expand(text);
    $('#fExp').textContent = `الكلمات الدالّة: ${words.join('، ') || '—'} • الاستعلامات: ${queries.join(' | ')}`;
    store.set('fatwaHist', [text, ...hist.filter(h => h !== text)].slice(0, 8));
    const box = $('#fRes');
    const google = `https://www.google.com/search?q=${encodeURIComponent('site:binbaz.org.sa/fatwas ' + (words.join(' ') || text))}`;
    if (!CONFIG.fatwaProxy) {
      box.innerHTML = `<div class="card"><h3>البحث المباشر في موقع الشيخ</h3>
        <p>لم يُفعَّل خادم الوكيل بعد (ملف <code>worker/fatwa-proxy.js</code>)؛ لذا تُفتح نتائج البحث في الموقع مباشرة:</p>
        <div class="row"><a class="btn primary" target="_blank" rel="noopener" href="${google}">ابحث في فتاوى ابن باز ↗</a>
        ${queries.slice(1).map(q => `<a class="chip" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent('site:binbaz.org.sa/fatwas ' + q)}">${esc(q)}</a>`).join('')}</div>
        <p class="small muted">بعد نشر العامل ووضع رابطه في <code>js/config.js</code> ستظهر الفتاوى هنا مباشرة بالسؤال والجواب والمصدر.</p></div>`;
      return;
    }
    box.innerHTML = `<div class="empty"><span class="spinner"></span><p>${esc(t('loading'))}</p></div>`;
    try {
      const all = new Map();
      const res = await Promise.allSettled(queries.map(q => remote(`${CONFIG.fatwaProxy}/search?q=${encodeURIComponent(q)}`)));
      res.forEach(r => r.status === 'fulfilled' && (r.value.results || []).forEach(x => all.set(x.url, x)));
      const list = [...all.values()].map(r => ({ ...r, s: score(r, words) })).sort((a, b) => b.s - a.s);
      box.innerHTML = list.length ? list.map(r => `
        <article class="card" style="margin-bottom:10px">
          <h3 style="color:var(--primary)">${esc(r.title)}</h3>
          ${r.question ? `<p><b>السؤال:</b> ${esc(r.question)}</p>` : ''}
          <details><summary class="btn sm">الجواب</summary><p class="tafsir-text">${esc(r.answer)}</p></details>
          <div class="row small" style="margin-top:8px"><span class="badge">صلة: ${'●'.repeat(Math.min(5, r.s))}${'○'.repeat(Math.max(0, 5 - r.s))}</span>
            <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(t('source'))}: binbaz.org.sa ↗</a></div>
        </article>`).join('') : `<div class="card">لم نجد نتائج مطابقة. <a target="_blank" rel="noopener" href="${google}">جرّب البحث في الموقع مباشرة ↗</a></div>`;
    } catch {
      box.innerHTML = `<div class="warn">${esc(t('offlineNote'))}. <a target="_blank" rel="noopener" href="${google}">افتح البحث في الموقع ↗</a></div>`;
    }
  };
  $('#fForm').onsubmit = (e) => { e.preventDefault(); run($('#fQ').value); };
  view.addEventListener('click', e => { const c = e.target.closest('[data-q]'); if (c) run(c.dataset.q); });
}
