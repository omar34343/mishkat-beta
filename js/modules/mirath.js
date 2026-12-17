// =====================================================================
//  حاسبة المواريث — واجهة محرك الفرائض (js/core/faraid.js)
//  التركة ← تجهيز الميت ← الديون ← الوصية (بحد الثلث) ← قسمة الباقي على الورثة
// =====================================================================
import { store, $, $$, esc, arNum } from '../core/util.js';
import { solve, HEIRS } from '../core/faraid.js';

const GROUPS = [
  ['الزوجية', ['husband', 'wife']],
  ['الأصول', ['father', 'mother', 'gf', 'gmM', 'gmF']],
  ['الفروع', ['son', 'dau', 'ss', 'sd']],
  ['الإخوة', ['fb', 'fs', 'pb', 'ps', 'ms']],
  ['أبناء الإخوة والأعمام', ['fbs', 'pbs', 'fu', 'pu', 'fus', 'pus']],
];
const META = Object.fromEntries(HEIRS.map(([k, one, many, g, mx]) => [k, { one, many, g, mx }]));
const PRESETS = [
  ['زوجة وأب وأم وابن', { sex: 'm', wife: 1, father: 1, mother: 1, son: 1 }],
  ['زوج وأم وأب (العُمَرية)', { sex: 'f', husband: 1, mother: 1, father: 1 }],
  ['زوجة وبنتان وأب وأم (المنبرية)', { sex: 'm', wife: 1, dau: 2, father: 1, mother: 1 }],
  ['زوج وشقيقتان (عَوْل)', { sex: 'f', husband: 1, fs: 2 }],
  ['بنت وأم (ردّ)', { sex: 'm', dau: 1, mother: 1 }],
  ['ابنان وبنت وزوجة', { sex: 'm', wife: 1, son: 2, dau: 1 }],
];

const fmtMoney = (x, cur) => x.toLocaleString('ar-SA', { maximumFractionDigits: 2 }) + (cur ? ' ' + cur : '');
// كسر رأسي (البسط فوق المقام) حتى لا يلتبس اتجاه القراءة
const frac = (f) => f.zero ? '—' : f.d === 1 ? arNum(f.n) : `<span class="frac" aria-label="${arNum(f.n)} من ${arNum(f.d)}"><span>${arNum(f.n)}</span><span>${arNum(f.d)}</span></span>`;

export async function mount(view) {
  const st = Object.assign({ sex: 'm', heirs: {}, estate: '', funeral: '', debts: '', will: '', cur: 'ريال', gfMode: 'exclude' }, store.get('mirath', {}));
  const save = () => store.set('mirath', st);

  view.innerHTML = `
  <div class="page-head"><h1>حاسبة المواريث</h1><p>قسمة التركة على الورثة وفق أحكام الفرائض: أصحاب الفروض، والعصبات، والحجب، والعول، والردّ.</p></div>
  <div class="warn small">هذه الحاسبة أداة تعليمية مساعدة. القسمة الشرعية الملزمة تكون عن طريق المحكمة أو أهل العلم، ولا سيما في الحالات الخاصة المذكورة أسفل الصفحة.</div>
  <div class="mir">
    <section class="card mir-form">
      <h3>١. المتوفّى</h3>
      <div class="chips" id="mSex"><button class="chip" data-sex="m">رجل</button><button class="chip" data-sex="f">امرأة</button></div>
      <h3 style="margin-top:14px">٢. التركة <small class="muted">(اختياري)</small></h3>
      <div class="mir-money">
        <label>إجمالي التركة<input type="number" min="0" step="any" id="mEst" inputmode="decimal"></label>
        <label>تكاليف التجهيز والدفن<input type="number" min="0" step="any" id="mFun" inputmode="decimal"></label>
        <label>الديون<input type="number" min="0" step="any" id="mDebt" inputmode="decimal"></label>
        <label>الوصية لغير وارث<input type="number" min="0" step="any" id="mWill" inputmode="decimal"></label>
        <label>العملة<input id="mCur" maxlength="12"></label>
      </div>
      <h3 style="margin-top:14px">٣. الورثة الأحياء</h3>
      <div class="row small" style="margin-bottom:6px"><span class="muted">أمثلة:</span>${PRESETS.map((p, i) => `<button class="btn sm ghost" data-pre="${i}">${esc(p[0])}</button>`).join('')}<button class="btn sm" id="mClear">مسح الكل</button></div>
      <div id="mHeirs"></div>
      <details class="mir-opt"><summary>مسألة الجد مع الإخوة</summary>
        <label class="row"><input type="radio" name="gf" value="exclude"> الجد يحجب الإخوة كالأب — قول أبي بكر الصديق وابن عباس، واختيار ابن تيمية وابن باز وابن عثيمين</label>
        <label class="row"><input type="radio" name="gf" value="share"> الجد يقاسم الإخوة الأشقاء ولأب بالأحظ (مع المعادّة والأكدرية) — قول زيد بن ثابت ومذهب الجمهور</label>
      </details>
    </section>
    <section class="mir-out" id="mOut"></section>
  </div>
  <details class="card mir-assume" open>
    <summary><b>الافتراضات وحدود الحاسبة</b></summary>
    <ul>
      <li>يُفترض أن جميع الورثة المدخلين أحياء وقت الوفاة، ومسلمون، وليس بأحدهم مانع من موانع الإرث (القتل، اختلاف الدين، الرق).</li>
      <li>تُخرج من التركة بالترتيب: مؤنة التجهيز، ثم الديون، ثم الوصية لغير وارث في حدود الثلث (ما زاد عليه موقوف على إجازة الورثة)، ثم يُقسم الباقي.</li>
      <li>مواضع الخلاف: يُعمل بمذهب الحنابلة: لا يُرد على الزوجين، وترث الجدة لأب مع ابنها (الأب)، ولا يُشرَّك الأشقاء مع الإخوة لأم في المشرَّكة. ومسألة الجد والإخوة بحسب اختيارك أعلاه.</li>
      <li>لا تشمل الحاسبة: ذوي الأرحام، والحمل، والمفقود، والخنثى المشكل، والغرقى والهدمى، والمناسخات (وفاة وارث قبل القسمة)، وتوريث الجدات البعيدات. هذه الحالات تُراجع فيها المحكمة أو أهل العلم.</li>
    </ul>
  </details>`;

  const heirsBox = $('#mHeirs');
  function renderHeirs() {
    heirsBox.innerHTML = GROUPS.map(([g, keys]) => {
      const ks = keys.filter(k => !(k === 'husband' && st.sex === 'm') && !(k === 'wife' && st.sex === 'f'));
      return `<fieldset class="mir-grp"><legend>${esc(g)}</legend>${ks.map(k => {
        const m = META[k], v = st.heirs[k] || 0;
        return m.mx === 1
          ? `<label class="mir-h ${v ? 'on' : ''}"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}> ${esc(m.one)}</label>`
          : `<div class="mir-h ${v ? 'on' : ''}"><span>${esc(m.many)}</span><div class="stepper"><button type="button" data-dec="${k}" aria-label="إنقاص">−</button><input type="number" min="0" max="${m.mx}" value="${v}" data-k="${k}" aria-label="${esc(m.many)}"><button type="button" data-inc="${k}" aria-label="زيادة">+</button></div></div>`;
      }).join('')}</fieldset>`;
    }).join('');
  }
  function setHeir(k, v) { const mx = META[k].mx; st.heirs[k] = Math.max(0, Math.min(mx, Math.floor(+v || 0))); if (!st.heirs[k]) delete st.heirs[k]; save(); renderHeirs(); calc(); }
  heirsBox.addEventListener('click', (e) => {
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
    if (inc) setHeir(inc.dataset.inc, (st.heirs[inc.dataset.inc] || 0) + 1);
    if (dec) setHeir(dec.dataset.dec, (st.heirs[dec.dataset.dec] || 0) - 1);
  });
  heirsBox.addEventListener('change', (e) => { const i = e.target.closest('[data-k]'); if (!i) return; setHeir(i.dataset.k, i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value); });

  const money = [['mEst', 'estate'], ['mFun', 'funeral'], ['mDebt', 'debts'], ['mWill', 'will'], ['mCur', 'cur']];
  money.forEach(([id, k]) => { const el = $('#' + id); el.value = st[k]; el.oninput = () => { st[k] = el.value; save(); calc(); }; });
  $$('#mSex [data-sex]').forEach(b => b.onclick = () => { st.sex = b.dataset.sex; delete st.heirs[st.sex === 'm' ? 'husband' : 'wife']; save(); syncSex(); renderHeirs(); calc(); });
  const syncSex = () => $$('#mSex [data-sex]').forEach(b => b.classList.toggle('on', b.dataset.sex === st.sex));
  $$('input[name="gf"]').forEach(r => { r.checked = r.value === st.gfMode; r.onchange = () => { st.gfMode = r.value; save(); calc(); }; });
  $$('[data-pre]').forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.pre][1]; st.sex = p.sex; st.heirs = Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'sex')); save(); syncSex(); renderHeirs(); calc(); });
  $('#mClear').onclick = () => { st.heirs = {}; save(); renderHeirs(); calc(); };

  function calc() {
    const out = $('#mOut');
    const heirs = { ...st.heirs }; if (st.sex === 'm') delete heirs.husband; else delete heirs.wife;
    if (!Object.keys(heirs).length) { out.innerHTML = `<div class="card empty"><p>أضف الورثة لعرض القسمة.</p></div>`; return; }
    const r = solve(heirs, { gfMode: st.gfMode });
    // المبالغ
    const n = (x) => Math.max(0, +x || 0);
    const gross = n(st.estate), fun = n(st.funeral), debt = n(st.debts);
    const afterDebt = Math.max(0, gross - fun - debt);
    const willReq = n(st.will), willCap = afterDebt / 3, will = Math.min(willReq, willCap);
    const net = afterDebt - will;
    const hasMoney = gross > 0;
    const cur = st.cur;
    const rows = r.rows.filter(x => !x.share.zero), out0 = r.rows.filter(x => x.share.zero);
    const pct = (f) => (f.v * 100).toLocaleString('ar-SA', { maximumFractionDigits: 2 }) + '٪';
    out.innerHTML = `
    ${hasMoney ? `<div class="card mir-ledger">
      <div><span>إجمالي التركة</span><b>${fmtMoney(gross, cur)}</b></div>
      ${fun ? `<div><span>− تجهيز الميت</span><b>${fmtMoney(fun, cur)}</b></div>` : ''}
      ${debt ? `<div><span>− الديون</span><b>${fmtMoney(debt, cur)}</b></div>` : ''}
      ${willReq ? `<div><span>− الوصية${willReq > willCap ? ` (طُلب ${fmtMoney(willReq, cur)} ونُفّذ الثلث فقط)` : ''}</span><b>${fmtMoney(will, cur)}</b></div>` : ''}
      <div class="tot"><span>الصافي للقسمة على الورثة</span><b>${fmtMoney(net, cur)}</b></div>
      ${gross < fun + debt ? '<div class="warn small">الديون والتجهيز تستغرق التركة؛ لا يبقى للورثة شيء.</div>' : ''}
    </div>` : ''}
    <div class="card">
      <div class="row"><h3 style="margin:0">القسمة</h3><span class="spacer"></span>
        <span class="badge">أصل المسألة وتصحيحها: ${arNum(r.base)}</span>${r.awl ? '<span class="badge g-weak">عَوْل</span>' : ''}${r.radd ? '<span class="badge g-hasan">ردّ</span>' : ''}</div>
      <div class="mir-bar">${rows.map((x, i) => `<i style="flex:${x.share.v};--h:${(i * 47) % 360}" title="${esc(x.name)}"></i>`).join('')}${!r.unallocated.zero ? `<i class="un" style="flex:${r.unallocated.v}" title="غير موزّع"></i>` : ''}</div>
      <div class="scroll"><table class="mir-tab"><thead><tr><th>الوارث</th><th>العدد</th><th>النصيب</th><th>النسبة</th><th>السهام من ${arNum(r.base)}</th>${hasMoney ? '<th>المبلغ</th><th>لكل فرد</th>' : '<th>لكل فرد</th>'}<th>سبب الاستحقاق</th></tr></thead><tbody>
      ${rows.map((x, i) => `<tr><td><i class="dot" style="--h:${(i * 47) % 360}"></i>${esc(x.name)}</td><td>${arNum(x.count)}</td><td>${frac(x.share)}</td><td>${pct(x.share)}</td><td>${arNum(x.sihham)}${x.count > 1 ? ` <small class="muted">(${arNum(x.sihham / x.count)} لكلٍّ)</small>` : ''}</td>
        ${hasMoney ? `<td><b>${fmtMoney(net * x.share.v, cur)}</b></td><td>${fmtMoney(net * x.each.v, cur)}</td>` : `<td>${frac(x.each)}</td>`}<td class="small">${esc(x.basis)}</td></tr>`).join('')}
      ${!r.unallocated.zero ? `<tr class="un"><td>غير موزّع</td><td>—</td><td>${frac(r.unallocated)}</td><td>${pct(r.unallocated)}</td><td>${arNum(r.unallocated.mul(r.base).v)}</td>${hasMoney ? `<td>${fmtMoney(net * r.unallocated.v, cur)}</td><td>—</td>` : '<td>—</td>'}<td class="small">انظر الملاحظة أدناه</td></tr>` : ''}
      </tbody></table></div>
      ${out0.length ? `<h4>لا يرثون في هذه المسألة</h4><ul class="mir-blocked">${out0.map(x => `<li><b>${esc(x.name)}</b> (${arNum(x.count)}): ${/^(لم|لا|استغراق|استغرقت)/.test(x.blocked) ? esc(x.blocked) : 'محجوب بـ' + esc(x.blocked)}</li>`).join('')}</ul>` : ''}
      ${r.notes.length ? `<h4>ملاحظات على المسألة</h4><ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    </div>`;
  }
  syncSex(); renderHeirs(); calc();
  return () => {};
}
