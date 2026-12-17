// =====================================================================
//  اختبار الحفظ التفاعلي بالصوت — يقرأ المستخدم بصوته عبر الميكروفون
//  فيتعرّف النظام على التلاوة ويطابقها كلمةً كلمة مع نص المصحف، وينبّه
//  عند التوقف أو الخطأ، وينتقل بين الأسئلة بسلاسة. طول السؤال ≈ نصف وجه.
// =====================================================================
import { Q, store, $, $$, esc, arNum, normAr, toast, clamp } from '../core/util.js';
import { t } from '../core/i18n.js';
import * as P from '../core/player.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ---------- مقارنة الكلمات المسموعة بنص المصحف ----------
// تكلفة الإبدال بين الحروف المتقاربة صوتياً أقل (أخطاء شائعة في التعرّف الصوتي)
const NEAR = ['سصث', 'زذظ', 'ضظد', 'تط', 'هح', 'اعء', 'قك', 'يى'].map(x => new Set(x));
const subCost = (x, y) => x === y ? 0 : NEAR.some(g => g.has(x) && g.has(y)) ? 0.5 : 1;
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + subCost(a[i - 1], b[j - 1]));
  return d[a.length][b.length];
}
// تطبيع الكلمة المسموعة: حذف الهمزة المفردة والمد، وتوحيد الألف والياء والتاء المربوطة (normAr)
const normH = (w) => normAr(w).replace(/[ءآ]/g, '');
/** صور الكلمة العثمانية المقبولة: بحذف الألف الخنجرية أو تحويلها ألفاً، مع رسم إملائي لكلمات معروفة */
const RASM = [[/صلوه/g, 'صلاه'], [/زكوه/g, 'زكاه'], [/حيوه/g, 'حياه'], [/نجوه/g, 'نجاه'], [/مشكوه/g, 'مشكاه'], [/منوه/g, 'مناه'], [/غدوه/g, 'غداه'], [/ربوا/g, 'ربا']];
function forms(uthWord) {
  const base = uthWord.replace(/\u06E5|\u06E6/g, ''); // واو وياء صغيرتان
  const withAlif = base.replace(/\u0670/g, 'ا');
  const out = new Set();
  for (const v of [base, withAlif]) {
    let n = normAr(v).replace(/[ءآ]/g, '').replace(/\s+/g, '');
    out.add(n);
    let m = n; for (const [re, to] of RASM) m = m.replace(re, to); out.add(m);
    out.add(n.replace(/اا/g, 'ا'));
  }
  return [...out].filter(Boolean);
}
// إهمال حروف العطف والجر و«ال» الملتصقة عند المقارنة الثانية
const strip = (w) => w.replace(/^(و|ف)(?=...)/, '').replace(/^(ب|ل|ك)(?=ال..)/, '').replace(/^ال(?=..)/, '').replace(/^لل(?=..)/, '');
const tol = (len) => len >= 8 ? 2 : len >= 4 ? 1 : len >= 3 ? 0.5 : 0;
function same(h, fs) {
  for (const f of fs) {
    if (h === f) return true;
    const a = strip(h), b = strip(f);
    if (a === b) return true;
    if (lev(a, b) <= tol(Math.min(a.length, b.length))) return true;
  }
  return false;
}

export async function mount(view) {
  const [meta, pages, pj, uth, simple] = await Promise.all([Q.meta(), Q.pages(), Q.pagejuz(), Q.uthmani(), Q.simple()]);
  const cfg = Object.assign({ juz: 1, dir: 'fromNas', count: 5, hidden: true, autoNext: true }, store.get('testCfg', {}));
  let quiz = null, recog = null, listening = false;

  // ---------- بناء الأسئلة: كل سؤال = آيات تبدأ في نصف صفحة ----------
  function halfSegments(pFrom, pTo) {
    const segs = [];
    for (let p = pFrom; p <= pTo; p++) {
      const first = new Map();
      pages[p - 1].l.forEach(([ln, ws]) => ws.forEach(w => { if (w[0] === 0) { const k = `${w[2]}:${w[3]}`; if (!first.has(k)) first.set(k, ln); } }));
      const starts = [...first.entries()].filter(([k]) => { const [s, a] = k.split(':').map(Number); return pj[s - 1][a - 1][0] === p; });
      for (const half of [0, 1]) {
        const keys = starts.filter(([, ln]) => half ? ln > 8 : ln <= 8).map(([k]) => k.split(':').map(Number));
        if (keys.length) segs.push({ page: p, half, keys });
      }
    }
    return segs;
  }
  function makeQuiz() {
    const juzNums = cfg.dir === 'fromNas' ? Array.from({ length: cfg.juz }, (_, i) => 30 - i) : Array.from({ length: cfg.juz }, (_, i) => i + 1);
    const pFrom = Math.min(...juzNums.map(j => meta.juz[j - 1][2]));
    const lastJ = Math.max(...juzNums);
    const pTo = lastJ === 30 ? 604 : meta.juz[lastJ][2] - 1;
    let segs = halfSegments(pFrom, pTo);
    // اختيار موزّع على النطاق كله (طبقي) مع عشوائية داخل كل طبقة
    const n = clamp(cfg.count, 1, segs.length);
    const chosen = [];
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * segs.length / n), b = Math.floor((i + 1) * segs.length / n);
      chosen.push(segs[a + Math.floor(Math.random() * Math.max(1, b - a))]);
    }
    chosen.sort(() => Math.random() - .5);
    return chosen.map(seg => {
      // ضمان حدّ أدنى من الكلمات (للآيات القصيرة) — نكمل بالآيات التالية
      const keys = [...seg.keys];
      let words = keys.flatMap(([s, a]) => normAr(simple[s - 1][a - 1]).split(' '));
      while (words.length < 14) {
        let [s, a] = keys[keys.length - 1];
        if (a < meta.surahs[s - 1].ayahs) a++; else if (s < 114) { s++; a = 1; } else break;
        keys.push([s, a]); words = words.concat(normAr(simple[s - 1][a - 1]).split(' '));
      }
      const display = keys.flatMap(([s, a]) => uth[s - 1][a - 1].split(/\s+/).map(w => ({ w, s, a })));
      return { page: seg.page, half: seg.half, keys, words, display, ptr: 0, marks: [], errSet: new Set(), hints: 0, score: null };
    });
  }

  // ---------- الشاشات ----------
  function renderSetup() {
    view.innerHTML = `
    <div class="page-head"><h1>${esc(t('test'))}</h1><p>حدّد نطاق الحفظ واتجاهه وعدد الأسئلة، ثم اقرأ بصوتك؛ يتابع النظام تلاوتك كلمةً كلمة وينبّهك عند الخطأ أو التوقف. طول كل سؤال قرابة نصف وجه.</p></div>
    ${SR ? '' : `<div class="warn">متصفحك لا يدعم التعرّف على الكلام. استخدم Chrome أو Edge على الحاسوب أو Android للتقييم الآلي، أو تابع بوضع التسميع الذاتي (تسجيل صوتك ثم مقارنته بالنص).</div>`}
    <div class="grid two" style="margin-top:12px">
      <div class="card">
        <label class="field">عدد الأجزاء (نطاق الحفظ)<input type="range" id="tJuz" min="1" max="30" value="${cfg.juz}"><b id="tJuzV"></b></label>
        <div class="field" style="margin-top:10px">اتجاه الحفظ
          <div class="chips"><button class="chip" data-dir="fromNas">من سورة الناس</button><button class="chip" data-dir="fromBaqara">من سورة البقرة</button></div></div>
        <label class="field" style="margin-top:10px">عدد الأسئلة<input type="number" id="tCount" min="1" max="50" value="${cfg.count}"></label>
        <label class="row small" style="margin-top:10px"><input type="checkbox" id="tHidden" ${cfg.hidden ? 'checked' : ''}> إخفاء النص حتى أتلوه (اختبار حقيقي)</label>
        <label class="row small"><input type="checkbox" id="tAuto" ${cfg.autoNext ? 'checked' : ''}> الانتقال التلقائي للسؤال التالي</label>
        <button class="btn primary" id="tGo" style="margin-top:12px;width:100%">${esc(t('start'))}</button>
      </div>
      <div class="card"><h3>كيف يعمل؟</h3><ol>
        <li>يظهر لك مطلع المقطع (أول كلمات الآية)، ويمكنك سماعه بصوت القارئ.</li>
        <li>اضغط زر الميكروفون واتلُ من حفظك بتؤدة وصوت واضح.</li>
        <li>تتلوّن الكلمات بالأخضر عند صحتها، وبالأحمر عند تجاوزها أو الخطأ فيها.</li>
        <li>إن توقفت أكثر من 5 ثوانٍ ظهر تنبيه بالكلمة التالية.</li>
        <li>في النهاية تحصل على تقرير بالدرجة ومواضع الضعف مع روابط مراجعتها في المصحف.</li></ol>
        <p class="small muted">التعرّف على التلاوة يعتمد على خدمة الكلام في متصفحك؛ قد لا يلتقط بعض أحكام التجويد، فالغرض ضبط الحفظ والترتيب لا الحكم على الأداء.</p></div>
    </div>`;
    const upd = () => {
      cfg.juz = +$('#tJuz').value; cfg.count = +$('#tCount').value || 5; cfg.hidden = $('#tHidden').checked; cfg.autoNext = $('#tAuto').checked;
      const js = cfg.dir === 'fromNas' ? `من الجزء ${arNum(30)} إلى ${arNum(31 - cfg.juz)}` : `من الجزء ${arNum(1)} إلى ${arNum(cfg.juz)}`;
      $('#tJuzV').textContent = `${arNum(cfg.juz)} — ${js}`;
      $$('[data-dir]').forEach(b => b.classList.toggle('on', b.dataset.dir === cfg.dir));
      store.set('testCfg', cfg);
    };
    $$('[data-dir]').forEach(b => b.onclick = () => { cfg.dir = b.dataset.dir; upd(); });
    ['#tJuz', '#tCount', '#tHidden', '#tAuto'].forEach(s => $(s).oninput = upd);
    upd();
    $('#tGo').onclick = () => { quiz = { qs: makeQuiz(), i: 0 }; renderQ(); };
  }

  let stallTimer = null, lastProgress = 0, recorder = null, chunks = [];
  function renderQ() {
    const q = quiz.qs[quiz.i];
    const [s0, a0] = q.keys[0];
    const sur = meta.surahs[s0 - 1];
    const lead = q.display.slice(0, Math.min(4, q.display.length)).map(d => d.w).join(' ');
    view.innerHTML = `
    <div class="tq">
      <header class="tq-head">
        <div><div class="tq-kicker">السؤال ${arNum(quiz.i + 1)} من ${arNum(quiz.qs.length)}</div>
          <div class="tq-where">${esc(sur.ar)} • ${esc(t('page'))} ${arNum(q.page)} • ${q.half ? 'النصف الثاني' : 'النصف الأول'}</div></div>
        <div class="tq-stats"><span class="tq-pill ok" id="qScore"></span><span class="tq-pill" id="qErr"></span></div>
      </header>
      <div class="tq-dots" aria-hidden="true">${quiz.qs.map((_, i) => `<i class="${i < quiz.i ? 'done' : i === quiz.i ? 'now' : ''}"></i>`).join('')}</div>
      <section class="tq-prompt">
        <div class="tq-label">ابدأ من قوله تعالى</div>
        <div class="tq-lead quran">${esc(lead)} …</div>
        <button class="btn sm ghost" id="qHear">▶ اسمع المطلع</button>
      </section>
      <section class="tq-mic">
        <button class="mic-btn" id="qMic" aria-label="ابدأ أو أوقف الاستماع"><svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a.9.9 0 1 0-1.8 0 4.2 4.2 0 0 1-8.4 0 .9.9 0 1 0-1.8 0 6 6 0 0 0 5.1 5.93V20H8.6a.9.9 0 1 0 0 1.8h6.8a.9.9 0 1 0 0-1.8h-2.5v-2.57A6 6 0 0 0 18 11.5Z"/></svg></button>
        <span class="tq-state" id="qState">${SR ? 'اضغط وابدأ التلاوة' : 'اضغط للتسجيل (تسميع ذاتي)'}</span>
      </section>
      <div class="tq-hint" id="qHint" hidden></div>
      <section class="tq-paper"><div class="recite" id="qText"></div></section>
      <div class="tq-legend small"><span><i class="lg ok"></i>صحيحة</span><span><i class="lg bad"></i>خطأ أو تجاوز</span><span><i class="lg cur"></i>موضعك الآن</span></div>
      <footer class="tq-actions">
        <button class="btn" id="qReveal">إظهار النص</button>
        <button class="btn" id="qSkip">تخطَّ</button>
        <span class="spacer"></span>
        <button class="btn primary" id="qNext">${quiz.i < quiz.qs.length - 1 ? t('next') : 'النتيجة'} ←</button>
      </footer>
      <div id="qSelf" class="row" style="margin-top:10px" hidden>
        <span class="muted small">قيّم تسميعك:</span><button class="btn sm" data-self="1">أتقنت</button><button class="btn sm" data-self="0.7">أخطاء يسيرة</button><button class="btn sm" data-self="0.3">لم أحفظ جيداً</button>
      </div>
      <audio id="qRec" controls hidden style="width:100%;margin-top:10px"></audio>
    </div>`;
    paint(q);
    $('#qHear').onclick = () => P.playRange(s0, a0, a0);
    $('#qMic').onclick = () => listening ? stopListen() : startListen(q);
    $('#qReveal').onclick = () => { q.revealed = true; paint(q); if (!SR) $('#qSelf').hidden = false; };
    $('#qSkip').onclick = () => { q.score = 0; q.err = q.display.length - q.marks.filter(x => x === 1).length; q.done = true; next(); };
    $('#qNext').onclick = () => { finishQ(q); next(); };
    $$('[data-self]').forEach(b => b.onclick = () => { q.score = +b.dataset.self; q.err = b.dataset.self === '1' ? 0 : b.dataset.self === '0.7' ? 2 : 5; q.done = true; next(); });
  }

  function paint(q) {
    $('#qText').innerHTML = q.display.map((d, i) => {
      const m = q.marks[i];
      const cls = m === 1 ? 'ok' : m === -1 ? 'bad' : (cfg.hidden && !q.revealed && i >= 4 ? 'hidden' : '');
      return `<span class="w ${cls} ${i === q.ptr && listening ? 'cur' : ''}">${esc(d.w)}</span>`;
    }).join(' ');
    const ok = q.marks.filter(x => x === 1).length;
    $('#qScore').textContent = `صحيح ${arNum(ok)} / ${arNum(q.display.length)}`;
    const err = mistakesOf(q);
    const e = $('#qErr'); e.textContent = `الأخطاء ${arNum(err)}`; e.classList.toggle('bad', err > 0);
  }
  const mistakesOf = (q) => (q.errSet?.size || 0) + (q.hints || 0);

  // ---------- صوت «طق» عند الخطأ (Web Audio، بلا ملفات) ----------
  let actx = null;
  function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch {} }
  function tick() {
    try {
      unlockAudio(); if (!actx) return;
      const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(1500, t0); o.frequency.exponentialRampToValueAtTime(500, t0 + .05);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.4, t0 + .004); g.gain.exponentialRampToValueAtTime(.0001, t0 + .07);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + .08);
    } catch {}
    navigator.vibrate?.(40);
  }

  // ---------- المطابقة ----------
  // تطبيع إضافي للمقارنة: حذف الهمزة المفردة (يُكتب في التعرّف الصوتي بأشكال مختلفة)
  const nw = (txt) => normAr(txt).split(' ').map(w => w.replace(/[ءآ]/g, '')).filter(Boolean);
  /**
   * يطابق الكلمات المسموعة بالكلمات المتوقعة بالترتيب.
   * - الكلمة الزائدة أو المكررة تُهمل (لا تُحسب خطأ).
   * - تجاوز كلمة أو إبدالها يُحسب خطأ فقط إذا تأكّد بالكلمة التي بعدها (strict) لتفادي الإنذار الكاذب.
   */
  function align(exp, heard, strict) {
    let p = 0, hi = 0; const marks = [];
    const sameAt = (h, i) => i < exp.length && same(h, exp[i]);
    while (hi < heard.length && p < exp.length) {
      const h = heard[hi], h2 = heard[hi + 1] ? h + heard[hi + 1] : null;
      if (sameAt(h, p)) { marks[p++] = 1; hi++; continue; }
      if (h2 && sameAt(h2, p)) { marks[p++] = 1; hi += 2; continue; }      // «يا أيها» ← «يَٰٓأَيُّهَا»
      if (p + 1 < exp.length && exp[p].some(a => exp[p + 1].some(b => same(h, [a + b])))) { marks[p++] = 1; marks[p++] = 1; hi++; continue; } // كلمتان التصقتا في التعرّف
      let jumped = false;
      for (let k = 1; k <= 3 && p + k < exp.length; k++) {
        if (!sameAt(h, p + k)) continue;
        const nxt = heard[hi + 1], last = p + k === exp.length - 1;
        const confirmed = last || (nxt && (sameAt(nxt, p + k + 1) || (heard[hi + 2] && sameAt(nxt + heard[hi + 2], p + k + 1))));
        if (confirmed || (!strict && !nxt)) {
          for (let j = p; j < p + k; j++) marks[j] = -1;
          marks[p + k] = 1; p += k + 1; hi++; jumped = true; break;
        }
      }
      if (!jumped) hi++;
    }
    return { marks, ptr: p };
  }

  async function startListen(q) {
    unlockAudio();
    q.errSet = q.errSet || new Set(); q.hints = q.hints || 0;
    const exp = q.display.map(d => forms(d.w));
    if (!SR) {
      // وضع التسميع الذاتي: تسجيل للاستماع ثم التقييم
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recorder = new MediaRecorder(stream); chunks = [];
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); const a = $('#qRec'); if (a) { a.src = URL.createObjectURL(new Blob(chunks)); a.hidden = false; } };
        recorder.start();
      } catch { return toast('لا يمكن الوصول إلى الميكروفون'); }
      listening = true; $('#qMic').classList.add('rec'); $('#qState').textContent = 'أسجّل… اتلُ الآن';
      return;
    }
    // ملاحظة: لا نفتح getUserMedia مع التعرّف الصوتي؛ فعلى أندرويد يستحوذ المسجّل على الميكروفون فلا يصل للتعرّف أي صوت
    listening = true;
    $('#qMic').classList.add('rec'); $('#qState').textContent = 'أستمع… اتلُ الآن';
    const sessions = []; let curFinal = '';
    const update = (interim) => {
      const finalText = [...sessions, curFinal].join(' ');
      const fin = align(exp, nw(finalText), true);
      const all = align(exp, nw(finalText + ' ' + interim), false);
      // الأخطاء تُحتسب من النص النهائي فقط
      fin.marks.forEach((m, i) => { if (m === -1 && !q.errSet.has(i)) { q.errSet.add(i); tick(); } });
      const marks = [];
      for (let i = 0; i < exp.length; i++) marks[i] = q.errSet.has(i) ? -1 : (all.marks[i] === 1 || fin.marks[i] === 1 ? 1 : undefined);
      const ptr = Math.max(fin.ptr, all.ptr);
      if (ptr > q.ptr) { lastProgress = Date.now(); $('#qHint').hidden = true; }
      q.marks = marks; q.ptr = Math.max(q.ptr, ptr);
      paint(q);
      if (fin.ptr >= exp.length || (all.ptr >= exp.length && !interim.trim())) { stopListen(); finishQ(q); if (cfg.autoNext) setTimeout(next, 1800); }
    };
    const begin = () => {
      recog = new SR();
      recog.lang = 'ar-SA'; recog.continuous = true; recog.interimResults = true; recog.maxAlternatives = 1;
      recog.onresult = (e) => {
        const finals = []; let interim = '';
        for (let i = 0; i < e.results.length; i++) {
          const tr = e.results[i][0].transcript.trim();
          if (e.results[i].isFinal) finals.push(tr); else interim += ' ' + tr;
        }
        // كروم أندرويد يعيد أحياناً النص التراكمي في كل نتيجة نهائية؛ نُبقي الأطول فقط
        const ded = [];
        for (const f of finals) { const l = ded[ded.length - 1]; if (l && normAr(f).startsWith(normAr(l))) ded[ded.length - 1] = f; else if (!l || !normAr(l).startsWith(normAr(f))) ded.push(f); }
        curFinal = ded.join(' ');
        const lastF = ded[ded.length - 1];
        if (lastF && normAr(interim).startsWith(normAr(lastF))) interim = interim.trim().slice(lastF.length);
        update(interim);
      };
      recog.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('اسمح بالوصول إلى الميكروفون من إعدادات المتصفح'); stopListen(); }
      };
      recog.onend = () => {
        if (curFinal) { sessions.push(curFinal); curFinal = ''; }
        if (listening) setTimeout(() => { if (listening) try { begin(); } catch {} }, 120); // متابعة الاستماع بعد الصمت
      };
      recog.start();
    };
    begin();
    lastProgress = Date.now();
    clearInterval(stallTimer);
    stallTimer = setInterval(() => {
      if (!listening) return;
      if (Date.now() - lastProgress > 5000 && q.ptr < q.display.length) {
        const h = $('#qHint'); h.hidden = false;
        h.innerHTML = `الكلمة التالية: <b class="quran">${esc(q.display[q.ptr].w)}</b> <span class="muted small">(تُحسب تنبيهاً)</span>`;
        q.hints++; tick(); paint(q); lastProgress = Date.now();
      }
    }, 1000);
  }
  function stopListen() {
    const was = listening;
    listening = false; clearInterval(stallTimer);
    try { recog?.stop(); } catch {}
    try { recorder?.state === 'recording' && recorder.stop(); } catch {}
    const mic = $('#qMic'); if (mic) { mic.classList.remove('rec'); $('#qState').textContent = SR ? 'توقف الاستماع — اضغط للمتابعة' : 'انتهى التسجيل — أظهر النص وقيّم نفسك'; }
    if (!SR && was) $('#qSelf').hidden = false;
  }
  function finishQ(q) {
    if (!SR) { q.done = true; return; }
    const total = q.display.length;
    const ok = q.marks.filter(x => x === 1).length;
    q.err = mistakesOf(q);
    // الدرجة: نسبة الكلمات الصحيحة، ويُخصم نصف كلمة عن كل تنبيه مساعدة
    q.score = Math.max(0, Math.min(1, (ok - (q.hints || 0) * 0.5) / total));
    q.done = true;
  }
  function next() {
    stopListen(); P.stop();
    const q = quiz.qs[quiz.i];
    if (!q.done) finishQ(q);
    if (quiz.i < quiz.qs.length - 1) { quiz.i++; renderQ(); } else renderResult();
  }
  function renderResult() {
    const qs = quiz.qs;
    const avg = qs.reduce((a, q) => a + (q.score || 0), 0) / qs.length;
    const final = Math.round(avg * 100);
    const errs = qs.reduce((a, q) => a + (q.err ?? mistakesOf(q)), 0);
    const grade = final >= 95 ? 'ممتاز — ما شاء الله تبارك الله' : final >= 85 ? 'جيد جداً' : final >= 70 ? 'جيد' : 'يحتاج إلى مراجعة';
    const hist = store.get('testHist', []); hist.unshift({ at: Date.now(), avg, errs, n: qs.length, juz: cfg.juz, dir: cfg.dir }); store.set('testHist', hist.slice(0, 30));
    view.innerHTML = `
    <div class="page-head"><h1>${esc(t('score'))}</h1><p>${esc(grade)}</p></div>
    <div class="grid">
      <div class="card result-big"><div class="muted">الدرجة النهائية</div><div class="stat-big">${arNum(final)} <small>/ ١٠٠</small></div><div class="meter"><i style="width:${final}%"></i></div></div>
      <div class="card result-big"><div class="muted">عدد الأخطاء</div><div class="stat-big ${errs ? 'bad-num' : ''}">${arNum(errs)}</div><div class="muted small">كلمات متجاوزة أو مبدلة + تنبيهات المساعدة</div></div>
      <div class="card result-big"><div class="muted">${esc(t('questions'))}</div><div class="stat-big">${arNum(qs.length)}</div></div>
    </div>
    <div class="scroll card" style="margin-top:14px"><table><thead><tr><th>#</th><th>الموضع</th><th>الدرجة</th><th>الأخطاء</th><th>الكلمات الخاطئة</th><th></th></tr></thead><tbody>
    ${qs.map((q, i) => { const [s, a] = q.keys[0]; const wrong = [...(q.errSet || [])].sort((x, y) => x - y).map(j => q.display[j]?.w).filter(Boolean);
      return `<tr><td>${arNum(i + 1)}</td><td>${esc(meta.surahs[s - 1].ar)} ${arNum(a)} — ص ${arNum(q.page)}</td><td>${arNum(Math.round((q.score || 0) * 100))}</td><td>${arNum(q.err ?? mistakesOf(q))}</td><td class="quran" style="font-size:18px">${esc(wrong.join('، ')) || '—'}</td><td><a class="btn sm" href="#mushaf-${s}:${a}">راجع</a></td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="row" style="margin-top:14px"><button class="btn primary" id="rAgain">اختبار جديد</button><button class="btn" id="rSame">إعادة نفس الأسئلة</button></div>`;
    $('#rAgain').onclick = renderSetup;
    $('#rSame').onclick = () => { quiz.qs.forEach(q => Object.assign(q, { ptr: 0, marks: [], errSet: new Set(), hints: 0, err: 0, score: null, revealed: false, done: false })); quiz.i = 0; renderQ(); };
  }

  renderSetup();
  return () => { stopListen(); };
}
