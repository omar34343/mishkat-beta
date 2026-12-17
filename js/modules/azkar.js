// =====================================================================
//  الأذكار اليومية والمناسبات — من «حصن المسلم» مع المراجع وعدّاد تفاعلي
// =====================================================================
import { local, store, $, $$, esc, arNum, todayKey, copy, debounce, normAr } from '../core/util.js';
import { t } from '../core/i18n.js';

const QUICK = [
  ['أذكار الصباح', 'الصباح'], ['أذكار المساء', 'المساء'], ['أذكار النوم', 'النوم'], ['أذكار الاستيقاظ من النوم', 'الاستيقاظ'],
  ['الأذكار بعد السلام من الصلاة', 'بعد الصلاة'], ['أذكار الآذان', 'الأذان'], ['دعاء دخول المسجد', 'المسجد'],
  ['الدعاء قبل الطعام', 'الطعام'], ['دعاء الكرب', 'الكرب'], ['الاستغفار و التوبة', 'الاستغفار'],
];

export async function mount(view, ctx) {
  const data = await local('azkar.json');
  const day = todayKey();
  let prog = store.get('azkarProg', {});
  if (prog.day !== day) prog = { day, c: {} };
  const save = () => store.set('azkarProg', prog);
  const hour = new Date().getHours();
  let cat = decodeURIComponent(ctx.arg || '') || (hour >= 3 && hour < 12 ? 'أذكار الصباح' : hour >= 15 && hour < 22 ? 'أذكار المساء' : hour >= 22 || hour < 3 ? 'أذكار النوم' : 'أذكار الصباح');
  if (!data.some(g => g.cat === cat)) cat = data[0].cat;

  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('azkar'))}</h1><p>من كتاب «حصن المسلم» للشيخ سعيد بن وهف القحطاني — مع ذكر المصدر والعدد</p></div>
  <div class="chips" id="zQuick">${QUICK.filter(([c]) => data.some(g => g.cat === c)).map(([c, n]) => `<button class="chip" data-c="${esc(c)}">${esc(n)}</button>`).join('')}</div>
  <div class="row" style="margin:12px 0">
    <select id="zAll" style="flex:2">${data.map(g => `<option value="${esc(g.cat)}">${esc(g.cat)} (${arNum(g.items.length)})</option>`).join('')}</select>
    <input type="search" id="zSearch" placeholder="${esc(t('search'))}…" style="flex:1">
    <button class="btn" id="zReset">↺ تصفير</button>
  </div>
  <div class="card" style="margin-bottom:12px"><div class="row"><b id="zTitle"></b><span class="spacer"></span><span class="muted small" id="zStat"></span></div><div class="meter" style="margin-top:8px"><i id="zBar"></i></div></div>
  <div id="zList" class="grid" style="grid-template-columns:1fr"></div>`;

  function render(items, title) {
    $('#zTitle').textContent = title;
    $$('#zQuick .chip').forEach(b => b.classList.toggle('on', b.dataset.c === title));
    $('#zAll').value = data.some(g => g.cat === title) ? title : $('#zAll').value;
    $('#zList').innerHTML = items.map(({ it, key }) => {
      const n = prog.c[key] || 0, done = n >= it.c;
      return `<article class="card zekr" data-key="${esc(key)}">
        <div class="txt">${esc(it.t)}</div>
        ${it.d ? `<p class="muted small" style="margin:.6em 0 0">الفضل: ${esc(it.d)}</p>` : ''}
        <div class="row" style="margin-top:10px">
          <span class="badge">${esc(t('source'))}: ${esc(it.r || '—')}</span>
          <span class="badge">${esc(t('count'))}: ${arNum(it.c)}</span>
          <span class="spacer"></span>
          <button class="btn sm ghost" data-copy>نسخ</button>
          <button class="counter ${done ? 'done' : ''}" data-count aria-label="عدّ">${done ? '✓' : arNum(it.c - n)}</button>
        </div></article>`;
    }).join('') || `<div class="empty">لا نتائج</div>`;
    stat(items);
  }
  function stat(items) {
    const total = items.reduce((a, { it }) => a + it.c, 0);
    const done = items.reduce((a, { it, key }) => a + Math.min(it.c, prog.c[key] || 0), 0);
    $('#zStat').textContent = `${arNum(done)} / ${arNum(total)}`;
    $('#zBar').style.width = (total ? done / total * 100 : 0) + '%';
  }
  let current = [];
  const show = (c) => {
    cat = c;
    const g = data.find(x => x.cat === c);
    current = g.items.map((it, i) => ({ it, key: `${c}#${i}` }));
    render(current, c);
  };

  $('#zList').addEventListener('click', e => {
    const card = e.target.closest('.zekr'); if (!card) return;
    const key = card.dataset.key;
    const entry = current.find(x => x.key === key); if (!entry) return;
    if (e.target.closest('[data-copy]')) return copy(entry.it.t);
    if (e.target.closest('[data-count]')) {
      const n = Math.min(entry.it.c, (prog.c[key] || 0) + 1);
      prog.c[key] = n; save();
      const b = card.querySelector('[data-count]');
      const done = n >= entry.it.c;
      b.textContent = done ? '✓' : arNum(entry.it.c - n);
      b.classList.toggle('done', done);
      navigator.vibrate?.(done ? [40, 60, 40] : 15);
      if (done) { const nx = card.nextElementSibling; nx?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      stat(current);
    }
  });
  $$('#zQuick .chip').forEach(b => b.onclick = () => show(b.dataset.c));
  $('#zAll').onchange = e => show(e.target.value);
  $('#zReset').onclick = () => { current.forEach(({ key }) => delete prog.c[key]); save(); render(current, cat); };
  $('#zSearch').oninput = debounce(e => {
    const q = normAr(e.target.value);
    if (!q) return show(cat);
    current = [];
    data.forEach(g => g.items.forEach((it, i) => { if (normAr(it.t + ' ' + g.cat).includes(q)) current.push({ it, key: `${g.cat}#${i}` }); }));
    render(current.slice(0, 60), `نتائج البحث: ${e.target.value}`);
  }, 300);
  show(cat);
}
