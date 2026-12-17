// =====================================================================
//  المسبحة الإلكترونية
//  - نقرة على الدائرة الكبيرة، أو مفتاح المسافة/Enter، أو أي ضغطة على الشاشة في وضع «ملء الشاشة»
//  - اهتزاز خفيف مع كل تسبيحة، واهتزاز أوضح عند تمام الدورة
//  - أذكار جاهزة + أذكار مخصصة، وهدف ٣٣ / ١٠٠ / ١٠٠٠ / مفتوح / عدد مخصص
//  - «تسبيح دبر الصلاة»: ٣٣ تسبيحة + ٣٣ تحميدة + ٣٣ تكبيرة + تمام المئة
//  - العداد الحالي، الدورات، وإجمالي كل ذكر والإجمالي الكلي، وتصفير آمن بالتأكيد
// =====================================================================
import { store, $, $$, esc, arNum, toast, modal } from '../core/util.js';

const PRESETS = [
  { id: 'subhan', ar: 'سُبْحَانَ اللَّهِ', virtue: 'من قالها مع التحميد والتكبير دبر كل صلاة ٣٣ مرة وختم المئة بالتهليل غُفرت خطاياه (مسلم ٥٩٧)' },
  { id: 'hamd', ar: 'الْحَمْدُ لِلَّهِ', virtue: '«والحمد لله تملأ الميزان» (مسلم ٢٢٣)' },
  { id: 'kabbir', ar: 'اللَّهُ أَكْبَرُ', virtue: 'من الباقيات الصالحات' },
  { id: 'tahlil', ar: 'لَا إِلَهَ إِلَّا اللَّهُ', virtue: '«أفضل الذكر لا إله إلا الله» (الترمذي ٣٣٨٣، حسنه الألباني)' },
  { id: 'subhanbi', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', virtue: 'من قالها في يوم مئة مرة حُطّت خطاياه وإن كانت مثل زبد البحر (البخاري ٦٤٠٥)' },
  { id: 'azim', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', virtue: 'كلمتان خفيفتان على اللسان ثقيلتان في الميزان (البخاري ٧٥٦٣)' },
  { id: 'istighfar', ar: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', virtue: 'كان النبي ﷺ يستغفر في اليوم أكثر من سبعين مرة (البخاري ٦٣٠٧)' },
  { id: 'hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', virtue: 'كنز من كنوز الجنة (البخاري ٦٣٨٤)' },
  { id: 'salat', ar: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ', virtue: '«من صلى عليّ واحدة صلى الله عليه بها عشراً» (مسلم ٤٠٨)' },
  { id: 'tahlil100', ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', virtue: 'من قالها في يوم مئة مرة كانت له عدل عشر رقاب (البخاري ٣٢٩٣)' },
];
// تسبيح دبر الصلاة (مسلم ٥٩٧)
const AFTER_PRAYER = [['subhan', 33], ['hamd', 33], ['kabbir', 33], ['tahlil100', 1]];
const GOALS = [33, 100, 1000, 0];

export async function mount(view) {
  const st = Object.assign({ cur: 'subhan', goal: 33, count: 0, rounds: 0, totals: {}, custom: [], seq: false, seqI: 0, sound: false, haptic: true }, store.get('tasbih', {}));
  const save = () => store.set('tasbih', st);
  const all = () => [...PRESETS, ...st.custom];
  const zikr = () => all().find(z => z.id === st.cur) || PRESETS[0];
  const goal = () => st.seq ? AFTER_PRAYER[st.seqI][1] : st.goal;

  view.innerHTML = `
  <div class="page-head"><h1>المسبحة الإلكترونية</h1><p>انقر على الدائرة أو اضغط المسافة للتسبيح، واختر الذكر والهدف.</p></div>
  <div class="tsb">
    <section class="card tsb-main">
      <div class="tsb-zikr" id="tZikr"></div>
      <div class="tsb-virtue small muted" id="tVirtue"></div>
      <button class="tsb-bead" id="tBead" aria-label="سبّح">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" class="trk"/><circle cx="100" cy="100" r="88" class="prg" id="tRing"/></svg>
        <span class="tsb-num" id="tNum">٠</span>
        <span class="tsb-of small" id="tOf"></span>
      </button>
      <div class="tsb-meta">
        <span>الدورات: <b id="tRounds">٠</b></span>
        <span>إجمالي هذا الذكر: <b id="tTotal">٠</b></span>
        <span>الإجمالي الكلي: <b id="tAll">٠</b></span>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn" id="tUndo">↶ تراجع</button>
        <button class="btn" id="tReset">تصفير العداد</button>
        <button class="btn" id="tFull">⛶ ملء الشاشة</button>
      </div>
    </section>
    <aside class="card tsb-side">
      <h3>الهدف</h3>
      <div class="chips" id="tGoals">${GOALS.map(g => `<button class="chip" data-g="${g}">${g ? arNum(g) : 'مفتوح'}</button>`).join('')}
        <label class="row small">مخصص <input type="number" id="tGoalC" min="1" max="100000" style="width:90px"></label></div>
      <label class="switch" style="margin-top:10px"><input type="checkbox" id="tSeq"> <span>تسبيح دبر الصلاة (٣٣ + ٣٣ + ٣٣ + تمام المئة)</span></label>
      <h3 style="margin-top:16px">الذكر</h3>
      <div class="tsb-list" id="tList"></div>
      <form class="row" id="tAdd" style="margin-top:10px"><input id="tNew" placeholder="أضف ذكراً مخصصاً…" maxlength="160" style="flex:1"><button class="btn sm primary">إضافة</button></form>
      <h3 style="margin-top:16px">الإعدادات</h3>
      <label class="switch"><input type="checkbox" id="tHaptic"> <span>اهتزاز خفيف (في الأجهزة الداعمة)</span></label>
      <label class="switch"><input type="checkbox" id="tSound"> <span>صوت نقرة خفيف</span></label>
      <button class="btn sm ghost" id="tWipe" style="margin-top:10px">تصفير جميع الإجماليات…</button>
    </aside>
  </div>`;

  const bead = $('#tBead'), ring = $('#tRing');
  const C = 2 * Math.PI * 88;
  ring.style.strokeDasharray = C;
  let actx = null;
  const click = (hi) => {
    if (!st.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = hi ? 880 : 1300; o.type = 'sine';
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(hi ? .25 : .12, t0 + .005); g.gain.exponentialRampToValueAtTime(.0001, t0 + (hi ? .35 : .06));
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + .4);
    } catch {}
  };
  const buzz = (p) => { if (st.haptic) try { navigator.vibrate?.(p); } catch {} };

  function paint() {
    const z = zikr(), g = goal();
    $('#tZikr').textContent = z.ar;
    $('#tVirtue').textContent = z.virtue || '';
    $('#tNum').textContent = arNum(st.count);
    $('#tOf').textContent = g ? `من ${arNum(g)}` : 'عدّ مفتوح';
    ring.style.strokeDashoffset = g ? C * (1 - Math.min(1, st.count / g)) : C * (1 - (st.count % 100) / 100);
    $('#tRounds').textContent = arNum(st.rounds);
    $('#tTotal').textContent = arNum(st.totals[z.id] || 0);
    $('#tAll').textContent = arNum(Object.values(st.totals).reduce((a, b) => a + b, 0));
    $$('#tGoals [data-g]').forEach(b => b.classList.toggle('on', !st.seq && +b.dataset.g === st.goal));
    $('#tGoalC').value = !GOALS.includes(st.goal) ? st.goal : '';
    $('#tSeq').checked = st.seq; $('#tHaptic').checked = st.haptic; $('#tSound').checked = st.sound;
    $('#tList').innerHTML = all().map(x => `<div class="tsb-item ${x.id === st.cur ? 'on' : ''}" data-z="${esc(x.id)}">
      <span>${esc(x.ar)}</span><small class="muted">${arNum(st.totals[x.id] || 0)}</small>
      ${x.custom ? `<button class="icon-btn sm" data-del="${esc(x.id)}" aria-label="حذف">✕</button>` : ''}</div>`).join('');
    if (st.seq) $('#tVirtue').textContent = `تسبيح دبر الصلاة — المرحلة ${arNum(st.seqI + 1)} من ${arNum(AFTER_PRAYER.length)}. ${zikr().virtue || ''}`;
  }

  let history = [];
  function tick() {
    const z = zikr();
    history.push({ count: st.count, rounds: st.rounds, cur: st.cur, seqI: st.seqI, zid: z.id });
    if (history.length > 50) history.shift();
    st.count++; st.totals[z.id] = (st.totals[z.id] || 0) + 1;
    const g = goal();
    bead.classList.remove('pop'); void bead.offsetWidth; bead.classList.add('pop');
    if (g && st.count >= g) {
      st.rounds++; buzz([40, 60, 40]); click(true);
      if (st.seq) {
        st.seqI = (st.seqI + 1) % AFTER_PRAYER.length;
        st.cur = AFTER_PRAYER[st.seqI][0]; st.count = 0;
        toast(st.seqI === 0 ? 'تمّ تسبيح دبر الصلاة — تقبّل الله' : `انتقل إلى: ${zikr().ar}`);
      } else { toast(`أتممت ${arNum(g)} — بارك الله فيك`); st.count = 0; }
    } else { buzz(12); click(false); }
    save(); paint();
  }
  function undo() {
    const h = history.pop(); if (!h) return;
    if (st.totals[h.zid]) st.totals[h.zid]--;
    const { zid, ...prev } = h; Object.assign(st, prev); save(); paint();
  }
  bead.addEventListener('pointerdown', (e) => { e.preventDefault(); tick(); });
  bead.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); });
  const onKey = (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tick(); }
    if ((e.key === 'z' || e.key === 'Backspace') && !e.repeat) { e.preventDefault(); undo(); }
    if (e.key === 'Escape' && document.body.classList.contains('tsb-full')) toggleFull(false);
  };
  document.addEventListener('keydown', onKey);
  $('#tUndo').onclick = undo;
  $('#tReset').onclick = () => {
    const m = modal('تصفير العداد', `<p>سيُصفَّر العداد الحالي (${arNum(st.count)}) والدورات (${arNum(st.rounds)}). تبقى الإجماليات محفوظة.</p>
      <div class="row"><button class="btn primary" data-ok>نعم، صفّر</button><button class="btn" data-x>إلغاء</button></div>`);
    $('[data-ok]', m.body).onclick = () => { st.count = 0; st.rounds = 0; st.seqI = 0; if (st.seq) st.cur = AFTER_PRAYER[0][0]; history = []; save(); paint(); m.close(); };
  };
  $('#tWipe').onclick = () => {
    const m = modal('تصفير جميع الإجماليات', `<p>سيُحذف سجل جميع التسبيحات لكل الأذكار. لا يمكن التراجع عن هذا. اكتب <b>تصفير</b> للتأكيد:</p>
      <input id="wipeIn" autocomplete="off"><div class="row" style="margin-top:10px"><button class="btn primary" data-ok disabled>تصفير الكل</button><button class="btn" data-x>إلغاء</button></div>`);
    const ok = $('[data-ok]', m.body);
    $('#wipeIn', m.body).oninput = (e) => { ok.disabled = e.target.value.trim() !== 'تصفير'; };
    ok.onclick = () => { st.totals = {}; st.count = 0; st.rounds = 0; history = []; save(); paint(); m.close(); toast('تم تصفير الإجماليات'); };
  };
  $('#tGoals').onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b) return; st.goal = +b.dataset.g; st.seq = false; st.count = 0; save(); paint(); refocus(); };
  $('#tGoalC').onchange = (e) => { const v = Math.round(+e.target.value); if (v >= 1) { st.goal = v; st.seq = false; st.count = 0; save(); paint(); } };
  // بعد تغيير أي إعداد يعود التركيز إلى المسبحة لتعمل المسافة للتسبيح
  const refocus = () => bead.focus({ preventScroll: true });
  $('#tSeq').onchange = (e) => { st.seq = e.target.checked; st.seqI = 0; st.count = 0; if (st.seq) st.cur = AFTER_PRAYER[0][0]; save(); paint(); refocus(); };
  $('#tHaptic').onchange = (e) => { st.haptic = e.target.checked; save(); refocus(); };
  $('#tSound').onchange = (e) => { st.sound = e.target.checked; save(); refocus(); };
  $('#tList').onclick = (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { st.custom = st.custom.filter(x => x.id !== del.dataset.del); if (st.cur === del.dataset.del) st.cur = 'subhan'; save(); return paint(); }
    const it = e.target.closest('[data-z]'); if (!it) return;
    st.cur = it.dataset.z; st.seq = false; st.count = 0; history = []; save(); paint(); refocus();
  };
  $('#tAdd').onsubmit = (e) => {
    e.preventDefault(); const v = $('#tNew').value.trim(); if (!v) return;
    const id = 'c' + Date.now().toString(36);
    st.custom.push({ id, ar: v, custom: true }); st.cur = id; st.seq = false; st.count = 0;
    $('#tNew').value = ''; save(); paint();
  };
  // ملء الشاشة: أي نقرة في الصفحة تسبيحة
  const fullTap = (e) => { if (e.target.closest('#tFull, .tsb-exit')) return; e.preventDefault(); tick(); };
  function toggleFull(on = !document.body.classList.contains('tsb-full')) {
    document.body.classList.toggle('tsb-full', on);
    if (on) { document.addEventListener('pointerdown', fullTap); view.insertAdjacentHTML('beforeend', '<button class="btn tsb-exit">✕ خروج</button>'); $('.tsb-exit').onclick = () => toggleFull(false); }
    else { document.removeEventListener('pointerdown', fullTap); $('.tsb-exit')?.remove(); }
  }
  $('#tFull').onclick = () => toggleFull(true);
  paint();
  bead.focus({ preventScroll: true });
  return () => { document.removeEventListener('keydown', onKey); toggleFull(false); };
}
