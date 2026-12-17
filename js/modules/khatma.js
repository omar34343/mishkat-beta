// =====================================================================
//  مخطط وعدّاد الختمة اليومي — ورد التلاوة + جدول المراجعة للحفاظ
// =====================================================================
import { Q, store, $, $$, esc, arNum, todayKey, toast } from '../core/util.js';
import { t } from '../core/i18n.js';

const PRESETS = [[30, 'ختمة في شهر (جزء يومياً)'], [60, 'ختمة في شهرين'], [15, 'ختمة في 15 يوماً'], [10, 'ختمة في 10 أيام'], [7, 'ختمة في أسبوع (كالسلف: حزب مُفصّل)'], [3, 'ختمة في 3 أيام']];
const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 86400000);

function schedule(plan) {
  const per = (plan.end - plan.start + 1) / plan.days;
  return Array.from({ length: plan.days }, (_, i) => {
    const from = plan.start + Math.round(i * per), to = Math.min(plan.end, plan.start + Math.round((i + 1) * per) - 1);
    return { from, to: Math.max(from, to) };
  });
}

export function summary() {
  const p = store.get('khatma');
  if (!p) return null; // لا تُعرض بطاقة الختمة في الرئيسية إن لم توجد ختمة جارية
  const done = Object.keys(p.done || {}).length;
  const idx = Math.min(p.days - 1, Math.max(0, dayDiff(p.date, todayKey())));
  const s = schedule(p)[idx];
  return { title: `${arNum(Math.round(done / p.days * 100))}%`, sub: `ورد اليوم: ص ${arNum(s.from)}–${arNum(s.to)}` };
}

export async function mount(view) {
  const meta = await Q.meta();
  const pages = await Q.pages();
  const surahOfPage = (pg) => { const w = pages[pg - 1].l.flatMap(l => l[1]).find(x => x[0] === 0); return meta.surahs[w[2] - 1].ar; };
  let plan = store.get('khatma');
  let rev = store.get('review', { newPerDay: 1, reviewJuz: 1, memorizedTo: 30, dir: 'fromNas', log: {} });

  function render() {
    view.innerHTML = `
    <div class="page-head"><h1>${esc(t('khatma'))}</h1><p>نظّم وردك اليومي من القرآن، وتابع إنجازك، ورتّب مراجعة محفوظك</p></div>
    <div class="tabs"><button class="on" data-t="plan">ورد الختمة</button><button data-t="rev">جدول المراجعة</button><button data-t="bm">العلامات المحفوظة</button></div>
    <div id="kBody"></div>`;
    $$('.tabs button', view).forEach(b => b.onclick = () => { $$('.tabs button', view).forEach(x => x.classList.toggle('on', x === b)); ({ plan: renderPlan, rev: renderRev, bm: renderBm })[b.dataset.t](); });
    renderPlan();
  }

  function renderPlan() {
    const box = $('#kBody');
    if (!plan) {
      box.innerHTML = `<div class="card"><h3>ابدأ ختمة جديدة</h3>
        <div class="chips" id="kPre">${PRESETS.map(([d, n]) => `<button class="chip" data-d="${d}">${esc(n)}</button>`).join('')}</div>
        <div class="grid" style="margin-top:12px">
          <label class="field">عدد الأيام<input type="number" id="kDays" min="1" max="365" value="30"></label>
          <label class="field">من صفحة<input type="number" id="kFrom" min="1" max="604" value="1"></label>
          <label class="field">إلى صفحة<input type="number" id="kTo" min="1" max="604" value="604"></label>
          <label class="field">تاريخ البدء<input type="date" id="kDate" value="${todayKey()}"></label>
        </div>
        <p class="muted" id="kPreview"></p>
        <button class="btn primary" id="kStart">${esc(t('start'))}</button></div>`;
      const prev = () => { const d = +$('#kDays').value || 30, n = (+$('#kTo').value - +$('#kFrom').value + 1); $('#kPreview').textContent = `≈ ${arNum((n / d).toFixed(1))} صفحة يومياً (نحو ${arNum(Math.round(n / d * 2.2))} دقيقة).`; };
      $$('#kPre .chip').forEach(b => b.onclick = () => { $('#kDays').value = b.dataset.d; prev(); $$('#kPre .chip').forEach(x => x.classList.toggle('on', x === b)); });
      ['#kDays', '#kFrom', '#kTo'].forEach(s => $(s).oninput = prev); prev();
      $('#kStart').onclick = () => {
        plan = { days: +$('#kDays').value || 30, start: +$('#kFrom').value || 1, end: +$('#kTo').value || 604, date: $('#kDate').value || todayKey(), done: {} };
        if (plan.end < plan.start) return toast('نطاق الصفحات غير صحيح');
        store.set('khatma', plan); renderPlan();
      };
      return;
    }
    const sch = schedule(plan);
    const today = Math.max(0, dayDiff(plan.date, todayKey()));
    const done = Object.keys(plan.done).length;
    const behind = sch.slice(0, Math.min(today, plan.days)).filter((_, i) => !plan.done[i]).length;
    let streak = 0; for (let i = Math.min(today, plan.days - 1); i >= 0 && plan.done[i]; i--) streak++;
    box.innerHTML = `
      <div class="grid">
        <div class="card"><div class="muted small">${esc(t('progress'))}</div><div class="stat-big">${arNum(Math.round(done / plan.days * 100))}%</div><div class="meter"><i style="width:${done / plan.days * 100}%"></i></div></div>
        <div class="card"><div class="muted small">ورد اليوم (اليوم ${arNum(Math.min(today + 1, plan.days))})</div><div class="stat-big">${today < plan.days ? `ص ${arNum(sch[today].from)}–${arNum(sch[today].to)}` : 'انتهت المدة'}</div>
          ${today < plan.days ? `<div class="row"><a class="btn sm primary" href="#mushaf-p${sch[today].from}">اقرأ الآن</a><button class="btn sm" data-done="${today}">${plan.done[today] ? '✓ تم' : 'تمّ الورد'}</button></div>` : ''}</div>
        <div class="card"><div class="muted small">أيام متتالية</div><div class="stat-big">${arNum(streak)}</div><div class="muted small">${behind ? `متأخر ${arNum(behind)} ورد` : 'على الخطة ✓'}</div></div>
      </div>
      <div class="row" style="margin:14px 0"><h3 style="margin:0">الجدول</h3><span class="spacer"></span><button class="btn sm" id="kNew">ختمة جديدة</button></div>
      <div class="scroll card"><table><thead><tr><th>اليوم</th><th>التاريخ</th><th>الصفحات</th><th>يبدأ من</th><th></th></tr></thead><tbody>
      ${sch.map((s, i) => { const d = new Date(plan.date + 'T12:00'); d.setDate(d.getDate() + i);
        return `<tr ${i === today ? 'style="background:var(--surface2);font-weight:700"' : ''}><td>${arNum(i + 1)}</td><td class="small">${esc(d.toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'short' }))}</td>
          <td><a href="#mushaf-p${s.from}">${arNum(s.from)}–${arNum(s.to)}</a></td><td class="small">${esc(surahOfPage(s.from))}</td>
          <td><button class="btn sm ${plan.done[i] ? 'primary' : ''}" data-done="${i}">${plan.done[i] ? '✓' : '○'}</button></td></tr>`; }).join('')}
      </tbody></table></div>`;
    $$('[data-done]', box).forEach(b => b.onclick = () => {
      const i = +b.dataset.done; plan.done[i] ? delete plan.done[i] : (plan.done[i] = Date.now());
      store.set('khatma', plan);
      if (Object.keys(plan.done).length === plan.days) toast('مبارك! أتممت الختمة — اللهم تقبّل');
      renderPlan();
    });
    $('#kNew').onclick = () => { if (confirmBox()) { plan = null; store.del('khatma'); renderPlan(); } };
  }
  const confirmBox = () => true; // التأكيد يتم بزر صريح؛ الختمة السابقة تُستبدل

  function renderRev() {
    const box = $('#kBody');
    const day = todayKey();
    // تقسيم المحفوظ إلى أجزاء، ومراجعة عدد من الأجزاء يومياً بالتناوب
    const juzList = rev.dir === 'fromNas' ? Array.from({ length: rev.memorizedTo }, (_, i) => 30 - i) : Array.from({ length: rev.memorizedTo }, (_, i) => i + 1);
    const cycle = Math.ceil(juzList.length / rev.reviewJuz);
    const dayIdx = Math.floor(new Date(day + 'T12:00') / 86400000) % Math.max(1, cycle);
    const todays = juzList.slice(dayIdx * rev.reviewJuz, dayIdx * rev.reviewJuz + rev.reviewJuz);
    box.innerHTML = `<div class="grid two">
      <div class="card"><h3>إعداد المراجعة</h3>
        <label class="field">عدد الأجزاء المحفوظة<input type="number" id="rTo" min="1" max="30" value="${rev.memorizedTo}"></label>
        <label class="field">اتجاه الحفظ<select id="rDir"><option value="fromNas" ${rev.dir === 'fromNas' ? 'selected' : ''}>من سورة الناس (جزء عمّ فما قبله)</option><option value="fromBaqara" ${rev.dir !== 'fromNas' ? 'selected' : ''}>من سورة البقرة</option></select></label>
        <label class="field">أجزاء المراجعة يومياً<input type="number" id="rJ" min="1" max="10" value="${rev.reviewJuz}"></label>
        <label class="field">صفحات الحفظ الجديد يومياً<input type="number" id="rN" min="0" max="20" value="${rev.newPerDay}"></label>
        <p class="small muted">تكتمل دورة المراجعة كل ${arNum(cycle)} يوماً.</p></div>
      <div class="card"><h3>مراجعة اليوم</h3>
        <ul class="list">${todays.map(j => `<li class="row"><b>${esc(t('juz'))} ${arNum(j)}</b><span class="spacer"></span><a class="btn sm" href="#mushaf-p${meta.juz[j - 1][2]}">افتح</a><a class="btn sm" href="#test">اختبر نفسي</a></li>`).join('')}</ul>
        <button class="btn primary" id="rDone">${rev.log[day] ? '✓ أنجزت مراجعة اليوم' : 'تمّت المراجعة'}</button>
        <p class="small muted">أيام المراجعة المنجزة: ${arNum(Object.keys(rev.log).length)}</p></div></div>`;
    const upd = () => { rev.memorizedTo = +$('#rTo').value || 1; rev.dir = $('#rDir').value; rev.reviewJuz = +$('#rJ').value || 1; rev.newPerDay = +$('#rN').value || 0; store.set('review', rev); renderRev(); };
    ['#rTo', '#rDir', '#rJ', '#rN'].forEach(s => $(s).onchange = upd);
    $('#rDone').onclick = () => { rev.log[day] ? delete rev.log[day] : (rev.log[day] = 1); store.set('review', rev); renderRev(); };
  }

  function renderBm() {
    const bm = store.get('bookmarks', []);
    $('#kBody').innerHTML = bm.length ? `<ul class="list card">${bm.map((b, i) => `<li class="row"><b>${esc(meta.surahs[b.s - 1].ar)} : ${arNum(b.a)}</b><span class="muted small">${esc(t('page'))} ${arNum(b.page)}</span><span class="spacer"></span><a class="btn sm" href="#mushaf-${b.s}:${b.a}">افتح</a><button class="btn sm" data-del="${i}">حذف</button></li>`).join('')}</ul>`
      : `<div class="empty">لا توجد علامات بعد — اضغط «☆ علامة» عند أي آية في المصحف.</div>`;
    $$('[data-del]').forEach(b => b.onclick = () => { bm.splice(+b.dataset.del, 1); store.set('bookmarks', bm); renderBm(); });
  }
  render();
}
