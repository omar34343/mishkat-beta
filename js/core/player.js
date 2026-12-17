// =====================================================================
//  المشغل الصوتي للتلاوات — مستوى الآية (EveryAyah) ومستوى السورة (MP3Quran)
//  يدعم: تحديد مدى الآيات، تكرار الآية، تكرار المدى، البسملة، التحميل،
//  ويبث حدث 'mishkat:ayah' لتظليل الآية الجارية في المصحف.
// =====================================================================
import { CONFIG } from '../config.js';
import { store, $, esc, pad3, remote, Q, toast, arNum } from './util.js';

const audio = new Audio();
audio.preload = 'auto';
const next = new Audio(); // تحميل مسبق للآية التالية
let queue = [], qi = 0, rep = 0, rangeRep = 0;
let opts = { reciter: store.get('reciter', 'ayyoub'), ayahRepeat: 1, rangeRepeat: 1, mode: 'ayah' };
let meta = null;
let gen = 0; // رقم الطلب الحالي؛ يلغي الطلبات القديمة المتداخلة

export const reciters = CONFIG.reciters;
export const getReciter = (id = opts.reciter) => reciters.find(r => r.id === id) || reciters[0];
export function setReciter(id) { opts.reciter = id; store.set('reciter', id); }
export const currentReciter = () => opts.reciter;

const ayahUrl = (r, s, a) => `${CONFIG.everyAyahBase}${r.ayah}/${pad3(s)}${pad3(a)}.mp3`;

// ---------- قرّاء بملف سورة + توقيتات آيات (مثل القرافي) ----------
// سبب الخلل السابق: كان القرافي بلا مصدر آية آية فيُحوَّل الطلب إلى playSurah فيبدأ من أول السورة.
// الحل: جلب توقيت بداية ونهاية كل آية من MP3Quran ثم تشغيل المقطع المحدد فقط من ملف السورة.
const timings = new Map();
// توقيتات الآيات تُحفظ في التخزين المحلي بعد أول جلب، فلا يتكرر الطلب ولا يتأثر التشغيل بانقطاع لاحق
async function fetchTiming(r, s) {
  const lsKey = `timing:${r.timed.read}:${s}`;
  const cached = store.get(lsKey);
  if (cached && cached[1]) return cached;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const arr = await remote(`${CONFIG.mp3QuranTiming}?surah=${s}&read=${r.timed.read}`);
      const m = {};
      (arr || []).forEach(x => { if (x.end_time > x.start_time) m[x.ayah] = [x.start_time, x.end_time]; });
      if (!m[1]) throw new Error('no timing');
      store.set(lsKey, m);
      return m;
    } catch (e) { lastErr = e; await new Promise(res => setTimeout(res, 600 * (attempt + 1))); }
  }
  throw lastErr;
}
async function timingFor(r, s) {
  const key = r.id + ':' + s;
  if (!timings.has(key)) {
    const p = fetchTiming(r, s);
    timings.set(key, p);
    p.catch(() => timings.delete(key));
  }
  return timings.get(key);
}
/** جلب مسبق لتوقيت سورة (يُستدعى عند فتح صفحة في المصحف والقارئ المختار يعتمد التوقيت) */
export function prefetchTiming(s) {
  const r = getReciter();
  if (r.timed) timingFor(r, s).catch(() => {});
}
const surahFile = (r, s) => r.timed.server + pad3(s) + '.mp3';

// ---------- مستوى السورة عبر MP3Quran ----------
let mp3List = null;
async function surahUrl(r, s) {
  if (!mp3List) {
    const d = await remote(CONFIG.mp3QuranApi);
    mp3List = d.reciters || [];
  }
  const hit = mp3List.find(x => r.match.some(m => x.name.includes(m)));
  if (!hit) throw new Error('لم يُعثر على القارئ في خدمة MP3Quran');
  // نفضّل المصحف المرتل الكامل لرواية حفص
  const ms = [...hit.moshaf].sort((a, b) => (b.surah_total || 0) - (a.surah_total || 0));
  const m = ms.find(x => String(x.surah_list).split(',').includes(String(s))) || ms[0];
  return m.server + pad3(s) + '.mp3';
}

// ---------- التشغيل ----------
/**
 * تشغيل مدى من الآيات
 * @param {number} s السورة  @param {number} a1 من آية  @param {number} a2 إلى آية
 */
export async function playRange(s, a1, a2, { ayahRepeat = 1, rangeRepeat = 1, toEndOfSurah = false } = {}) {
  meta = meta || await Q.meta();
  const r = getReciter();
  const max = meta.surahs[s - 1].ayahs;
  a2 = toEndOfSurah ? max : Math.min(a2 || a1, max);
  const my = ++gen;
  if (r.timed) {
    let tm;
    try { tm = await timingFor(r, s); }
    catch {
      // لا نشغّل السورة من أولها بصمت؛ فهذا ما كان يُظهر القارئ وكأنه يبدأ من موضع خاطئ
      if (my === gen) toast('تعذّر جلب توقيت آيات القرافي (تحقق من الاتصال). اضغط ▶ مجدداً للمحاولة.');
      return;
    }
    if (my !== gen) return; // طلب أحدث ألغى هذا الطلب
    queue = [];
    const url = surahFile(r, s);
    // الآية 0 في التوقيت هي الاستعاذة/البسملة قبل الآية الأولى
    if (a1 === 1 && s !== 9 && tm[0] && tm[0][1] > 500) queue.push({ s, a: 0, bism: true, forS: s, url, t: tm[0] });
    for (let a = a1; a <= a2; a++) if (tm[a]) queue.push({ s, a, url, t: tm[a] });
  } else if (!r.ayah) return playSurah(s); // قارئ متاح بالسور الكاملة فقط
  else {
    queue = [];
    if (a1 === 1 && s !== 1 && s !== 9) queue.push({ s: 1, a: 1, bism: true, forS: s });
    for (let a = a1; a <= a2; a++) queue.push({ s, a });
  }
  opts.ayahRepeat = Math.max(1, ayahRepeat); opts.rangeRepeat = Math.max(1, rangeRepeat); opts.mode = 'ayah';
  qi = 0; rep = 0; rangeRep = 0;
  show(); playCurrent();
}

export async function playSurah(s) {
  const my = ++gen;
  meta = meta || await Q.meta();
  const r = getReciter();
  opts.mode = 'surah';
  clearSeekWait();
  try {
    const url = r.timed ? surahFile(r, s) : await surahUrl(r, s);
    if (my !== gen) return;
    queue = [{ s, a: 0, url }]; qi = 0;
    audio.src = url;
    await audio.play();
    show();
  } catch (e) {
    toast(e.message || 'تعذّر تشغيل التلاوة');
  }
}

// إلغاء أي انتظار قفز سابق (كان مستمع loadedmetadata القديم يقفز إلى آية سابقة إذا اختار المستخدم آية أخرى بسرعة)
let seekWait = null;
function clearSeekWait() {
  if (seekWait) { audio.removeEventListener('loadedmetadata', seekWait.onMeta); audio.removeEventListener('seeked', seekWait.onSeeked); seekWait = null; }
}
function playTimed(it) {
  clearSeekWait();
  const target = it.t[0] / 1000;
  const token = { tries: 0 };
  const onSeeked = () => {
    if (seekWait !== token) return;
    // تحقق من أن المتصفح وصل فعلاً إلى بداية الآية؛ وإلا نعيد القفز (حتى مرتين)
    if (Math.abs(audio.currentTime - target) > 0.6 && token.tries++ < 2) { audio.currentTime = target; return; }
    clearSeekWait();
    audio.play().catch(() => toast('تعذّر التشغيل — تحقق من الاتصال'));
  };
  const doSeek = () => {
    if (seekWait !== token) return;
    audio.pause();
    if (Math.abs(audio.currentTime - target) < 0.05) return onSeeked();
    audio.currentTime = target; // التشغيل يبدأ عند حدث seeked فقط، فلا يُسمع جزء من آية أخرى
  };
  token.onMeta = doSeek; token.onSeeked = onSeeked;
  seekWait = token;
  audio.addEventListener('seeked', onSeeked);
  if (audio.src !== it.url) {
    audio.preload = 'auto';
    audio.src = it.url;
    audio.addEventListener('loadedmetadata', doSeek, { once: true });
    audio.load();
  } else if (audio.readyState >= 1) doSeek();
  else audio.addEventListener('loadedmetadata', doSeek, { once: true });
}

function playCurrent() {
  const it = queue[qi];
  if (!it) return stop();
  const r = getReciter();
  if (it.t) playTimed(it);
  else {
    clearSeekWait();
    audio.src = it.url || ayahUrl(r, it.s, it.a);
    audio.play().catch(() => toast('تعذّر التشغيل — تحقق من الاتصال'));
  }
  // تحميل مسبق
  const n = queue[qi + 1];
  if (n && !n.url && r.ayah) next.src = ayahUrl(r, n.s, n.a);
  if (!it.bism) document.dispatchEvent(new CustomEvent('mishkat:ayah', { detail: { s: it.s, a: it.a } }));
  updateUi();
}

function onItemEnd() {
  if (opts.mode === 'surah') return stop();
  const it = queue[qi];
  if (!it.bism && ++rep < opts.ayahRepeat) return playCurrent();
  rep = 0;
  qi++;
  if (qi >= queue.length) {
    if (++rangeRep < opts.rangeRepeat) { qi = queue[0].bism ? 1 : 0; return playCurrent(); }
    return stop();
  }
  playCurrent();
}
audio.addEventListener('ended', onItemEnd);
// إيقاف المقطع عند نهاية الآية بدقة: فحص كل ٤٠ ملّي ثانية (حدث timeupdate يتأخر حتى ربع ثانية فتُسمع بداية الآية التالية)
setInterval(() => {
  const it = queue[qi];
  if (opts.mode !== 'ayah' || !it?.t || audio.paused || seekWait || audio.seeking) return;
  const now = audio.currentTime * 1000;
  if (now >= it.t[1] - 30 && now < it.t[1] + 5000) { audio.pause(); onItemEnd(); }
}, 40);
audio.addEventListener('timeupdate', () => {
  const p = $('#plProg');
  if (p && audio.duration) p.value = (audio.currentTime / audio.duration) * 100;
});
audio.addEventListener('error', () => { if (audio.src) toast('تعذّر تحميل الملف الصوتي'); });

export function stop() {
  gen++; clearSeekWait();
  audio.pause();
  document.dispatchEvent(new CustomEvent('mishkat:ayah', { detail: null }));
  const el = $('#player'); if (el) el.hidden = true;
}
export const isPlaying = () => !audio.paused;

// ---------- واجهة شريط المشغل ----------
function show() {
  const el = $('#player');
  el.hidden = false;
  el.innerHTML = `
    <button class="icon-btn" id="plPrev" aria-label="السابق">⏮</button>
    <button class="icon-btn" id="plToggle" aria-label="تشغيل/إيقاف">⏸</button>
    <button class="icon-btn" id="plNext" aria-label="التالي">⏭</button>
    <span class="now" id="plNow"></span>
    <input class="prog" id="plProg" type="range" min="0" max="100" value="0" aria-label="التقدم">
    <select id="plRec" aria-label="القارئ" style="width:auto">${reciters.map(r => `<option value="${r.id}" ${r.id === opts.reciter ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
    <a class="btn sm" id="plDl" target="_blank" rel="noopener" download>⤓</a>
    <button class="icon-btn" id="plClose" aria-label="إغلاق">✕</button>`;
  $('#plToggle').onclick = () => { audio.paused ? audio.play() : audio.pause(); updateUi(); };
  $('#plPrev').onclick = () => { if (opts.mode === 'ayah' && qi > 0) { qi--; rep = 0; playCurrent(); } else audio.currentTime = 0; };
  $('#plNext').onclick = () => { if (opts.mode === 'ayah' && qi < queue.length - 1) { qi++; rep = 0; playCurrent(); } };
  $('#plProg').oninput = e => { if (audio.duration) audio.currentTime = audio.duration * e.target.value / 100; };
  $('#plRec').onchange = e => {
    setReciter(e.target.value);
    const it = queue[qi];
    if (!it) return;
    const nr = getReciter();
    if (opts.mode === 'surah' || (!nr.ayah && !nr.timed)) playSurah(it.s);
    else if (nr.timed || it.t) playRange(it.s, Math.max(1, it.a), queue[queue.length - 1].a, { ayahRepeat: opts.ayahRepeat, rangeRepeat: opts.rangeRepeat });
    else { if (it.bism) qi++; playCurrent(); }
  };
  $('#plClose').onclick = stop;
  updateUi();
}
function updateUi() {
  const it = queue[qi]; if (!it) return;
  const r = getReciter();
  const sname = meta?.surahs[(it.bism ? it.forS : it.s) - 1]?.ar || '';
  const now = $('#plNow');
  if (now) now.textContent = `${r.name} — ${sname}${it.a && !it.bism ? ' : ' + arNum(it.a) : it.bism ? ' (البسملة)' : ''}`;
  const tg = $('#plToggle'); if (tg) tg.textContent = audio.paused ? '▶' : '⏸';
  const dl = $('#plDl'); if (dl) { dl.href = audio.src; dl.title = 'تحميل الملف'; }
}
audio.addEventListener('play', updateUi);
audio.addEventListener('pause', updateUi);

/** تشغيل ملف صوتي خارجي واحد (متون، أذكار…) */
export function playUrl(url, label = '') {
  opts.mode = 'surah';
  queue = [{ s: 0, a: 0, url }]; qi = 0;
  audio.src = url;
  audio.play().catch(() => toast('تعذّر التشغيل'));
  show();
  const now = $('#plNow'); if (now) now.textContent = label;
}
export { audio };
export const _audio = audio; // يُستخدم في الاختبارات الآلية فقط
