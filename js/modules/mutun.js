// =====================================================================
//  المتون العلمية والمنظومات — نصوص مضبوطة بالشكل، مقسّمة أبياتاً وأبواباً،
//  مع مشغّل صوتي مدمج: اختيار القارئ، مقاطع الأبواب، تشغيل/إيقاف، السابق/التالي،
//  تكرار المقطع، السرعة، وتظليل الباب الجاري. ووضع للحفظ بإخفاء الشطر.
// =====================================================================
import { local, store, $, $$, esc, arNum, normAr, debounce, toast } from '../core/util.js';
import { t } from '../core/i18n.js';
import * as P from '../core/player.js';

export async function mount(view, ctx) {
  const index = await local('mutun/index.json');
  if (!ctx.arg) return renderIndex(view, index);
  if (ctx.arg === 'nawawi40') { location.hash = 'hadith'; return; }
  const m = await local(`mutun/${ctx.arg}.json`);
  return renderMatn(view, m);
}

function renderIndex(view, index) {
  const order = ['التجويد', 'القراءات', 'العقيدة', 'الحديث'];
  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('mutun'))}</h1><p>متون التجويد والقراءات والعقيدة والحديث، مضبوطة بالشكل ومقسّمة أبياتاً وأبواباً، مع الاستماع المباشر داخل الموقع</p></div>
  ${order.map(f => `<h2>${esc(f)}</h2><div class="grid">${index.filter(m => m.field === f).map(m => `
    <a class="card" href="${m.id === 'nawawi40' ? '#hadith' : '#mutun-' + m.id}" style="text-decoration:none;color:inherit">
      <h3 style="color:var(--primary)">${esc(m.title)}</h3><p class="muted small" style="margin:0">${esc(m.full)}</p>
      <p class="small" style="margin:.4em 0">${esc(m.author)}</p>
      <span class="badge">${arNum(m.count)} ${m.kind === 'poem' ? 'بيتاً' : m.kind === 'hadith' ? 'حديثاً' : 'فقرة'}</span>
      ${m.readers?.length ? `<span class="badge">♪ ${esc(m.readers.join(' • '))}</span>` : ''}
    </a>`).join('')}</div>`).join('')}`;
}

function renderMatn(view, m) {
  P.stop(); // إيقاف مشغّل القرآن العام حتى لا يتداخل الصوتان
  const st = Object.assign({ hide: 0, size: 22, cur: 0, reader: 0, track: 0, rate: 1, loop: false }, store.get('matn:' + m.id, {}));
  if (!m.audio?.[st.reader]) st.reader = 0;
  const save = () => store.set('matn:' + m.id, st);
  let n = 0;
  const body = m.kind === 'poem'
    ? m.sections.map((s, si) => `<section id="sec${si}" class="msec" data-sec="${si}">
        <div class="msec-head"><h3>${esc(s.title)}</h3><button class="btn sm ghost" data-playsec="${si}" hidden>▶ استمع للباب</button></div>
        ${s.verses.map(([a, b]) => { n++; return `<div class="verse" data-i="${n}"><span class="n">${arNum(n)}</span><span class="h1">${esc(a)}</span><span class="h2">${esc(b)}</span></div>`; }).join('')}</section>`).join('')
    : `<div class="prose">${m.paras.map((p, i) => `<p data-i="${i + 1}">${esc(p)}</p>`).join('')}</div>`;

  view.innerHTML = `
  <div class="page-head"><h1>${esc(m.title)}</h1><p>${esc(m.full)} — ${esc(m.author)}</p></div>
  <div class="card mplayer" id="mp">
    <div class="row"><b>الاستماع</b><span class="spacer"></span><a class="btn sm ghost" href="#mutun">→ ${esc(t('mutun'))}</a></div>
    <div class="chips" id="mpReaders">${m.audio.map((a, i) => `<button class="chip" data-r="${i}">${esc(a.reader)}</button>`).join('')}</div>
    <select id="mpTrack" aria-label="المقطع"></select>
    <div class="mp-ctrl">
      <button class="mb-btn" id="mpPrev" title="المقطع السابق" aria-label="المقطع السابق">⏮</button>
      <button class="mb-btn primary mp-main" id="mpPlay" aria-label="تشغيل">▶</button>
      <button class="mb-btn" id="mpNext" title="المقطع التالي" aria-label="المقطع التالي">⏭</button>
      <button class="mb-btn" id="mpLoop" title="تكرار المقطع" aria-label="تكرار المقطع" aria-pressed="false">🔁</button>
      <select id="mpRate" aria-label="السرعة" style="width:auto"><option value=".75">×0.75</option><option value="1">×1</option><option value="1.25">×1.25</option><option value="1.5">×1.5</option></select>
    </div>
    <div class="mp-prog"><span id="mpCur">0:00</span><input type="range" id="mpSeek" min="0" max="1000" value="0" aria-label="الموضع"><span id="mpDur">0:00</span></div>
    <div class="small muted" id="mpStatus"></div>
  </div>
  <div class="card" style="margin:12px 0">
    <div class="row">
      ${m.kind === 'poem' ? `<select id="mtSec" style="width:auto;max-width:260px">${m.sections.map((s, i) => `<option value="${i}">${esc(s.title)}</option>`).join('')}</select>
      <div class="chips" id="mtHide"><button class="chip" data-h="0">النص كاملاً</button><button class="chip" data-h="2">إخفاء العجز</button><button class="chip" data-h="1">إخفاء الصدر</button></div>
      <button class="btn sm" id="vPrev">→ البيت السابق</button><button class="btn sm" id="vNext">البيت التالي ←</button>` : ''}
      <label class="row small">الحجم<input type="range" id="mtSize" min="16" max="36" value="${st.size}" style="width:120px"></label>
      <input type="search" id="mtFind" placeholder="${esc(t('search'))}…" style="width:180px">
    </div>
  </div>
  <div class="card" id="mtBody">${body}</div>
  <p class="small muted">${esc(t('source'))}: ${esc(m.source)}. التسجيلات الصوتية من أرشيف الإنترنت والألوكة وتُشغَّل مباشرة من مصادرها.</p>`;

  const bodyEl = $('#mtBody');
  // ---------- المشغّل ----------
  const audio = new Audio(); audio.preload = 'metadata';
  const reader = () => m.audio[st.reader];
  const tracks = () => reader().tracks;
  const fmt = (x) => isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '0:00';
  function fillTracks() {
    $$('#mpReaders .chip').forEach(c => c.classList.toggle('on', +c.dataset.r === st.reader));
    $('#mpTrack').innerHTML = tracks().map((tr, i) => `<option value="${i}">${arNum(i + 1)}. ${esc(tr.t)}</option>`).join('');
    if (st.track >= tracks().length) st.track = 0;
    $('#mpTrack').value = st.track;
    // أزرار «استمع للباب» للأبواب التي لها مقطع خاص عند هذا القارئ
    $$('[data-playsec]', bodyEl).forEach(b => { b.hidden = !tracks().some(tr => tr.sec === +b.dataset.playsec); });
  }
  function load(i, autoplay) {
    st.track = (i + tracks().length) % tracks().length; save();
    const tr = tracks()[st.track];
    $('#mpTrack').value = st.track;
    audio.src = tr.u; audio.playbackRate = st.rate;
    $('#mpStatus').textContent = `${reader().reader} — ${tr.t}`;
    markSection(tr.sec);
    if (autoplay) audio.play().catch((e) => { if (e.name === 'NotAllowedError') toast('اضغط تشغيل للبدء'); });
  }
  function markSection(sec) {
    $$('.msec', bodyEl).forEach(s => s.classList.toggle('playing', sec != null && +s.dataset.sec === sec));
    if (sec != null && !audio.paused) $('#sec' + sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#mpReaders').onclick = (e) => { const c = e.target.closest('[data-r]'); if (!c) return; st.reader = +c.dataset.r; st.track = 0; save(); fillTracks(); load(0, !audio.paused); };
  $('#mpTrack').onchange = (e) => load(+e.target.value, true);
  $('#mpPlay').onclick = () => {
    if (!audio.src) load(st.track, false);
    if (audio.paused) audio.play().then(() => markSection(tracks()[st.track].sec)).catch(() => {}); // الخطأ يظهر في سطر الحالة مع رابط بديل
    else audio.pause();
  };
  $('#mpPrev').onclick = () => { if (audio.currentTime > 4) audio.currentTime = 0; else load(st.track - 1, true); };
  $('#mpNext').onclick = () => load(st.track + 1, true);
  $('#mpLoop').onclick = (e) => { st.loop = !st.loop; save(); e.currentTarget.classList.toggle('on', st.loop); e.currentTarget.setAttribute('aria-pressed', String(st.loop)); };
  $('#mpLoop').classList.toggle('on', st.loop);
  $('#mpRate').value = String(st.rate);
  $('#mpRate').onchange = (e) => { st.rate = +e.target.value; audio.playbackRate = st.rate; save(); };
  $('#mpSeek').oninput = (e) => { if (audio.duration) audio.currentTime = audio.duration * e.target.value / 1000; };
  audio.addEventListener('play', () => { $('#mpPlay').textContent = '⏸'; });
  audio.addEventListener('pause', () => { $('#mpPlay').textContent = '▶'; });
  audio.addEventListener('timeupdate', () => {
    $('#mpCur').textContent = fmt(audio.currentTime); $('#mpDur').textContent = fmt(audio.duration);
    if (audio.duration) $('#mpSeek').value = Math.round(audio.currentTime / audio.duration * 1000);
  });
  audio.addEventListener('waiting', () => { $('#mpStatus').textContent = 'جارٍ التحميل…'; });
  audio.addEventListener('playing', () => { const tr = tracks()[st.track]; $('#mpStatus').textContent = `${reader().reader} — ${tr.t}`; });
  audio.addEventListener('ended', () => { if (st.loop) { audio.currentTime = 0; audio.play(); } else if (st.track < tracks().length - 1) load(st.track + 1, true); });
  let alive = true;
  audio.addEventListener('error', () => {
    if (!alive || !audio.src) return;
    $('#mpPlay').textContent = '▶';
    $('#mpStatus').innerHTML = `تعذّر تشغيل هذا المقطع من مصدره الآن. <a href="${esc(tracks()[st.track].u)}" target="_blank" rel="noopener">افتح الملف مباشرة ↗</a>`;
  });
  bodyEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-playsec]'); if (!b) return;
    e.stopPropagation();
    const i = tracks().findIndex(tr => tr.sec === +b.dataset.playsec);
    if (i >= 0) load(i, true);
  });
  fillTracks();

  // ---------- العرض ووضع الحفظ ----------
  const applyHide = () => {
    $$('#mtHide .chip').forEach(c => c.classList.toggle('on', +c.dataset.h === st.hide));
    $$('.verse', bodyEl).forEach(v => { v.classList.toggle('hide', st.hide === 2); v.classList.toggle('hide1', st.hide === 1); });
  };
  const applySize = () => { $$('.verse, .prose p', bodyEl).forEach(el => el.style.fontSize = st.size + 'px'); };
  const setCur = (i) => {
    const vs = $$('.verse', bodyEl); if (!vs.length) return;
    st.cur = Math.max(1, Math.min(vs.length, i)); save();
    vs.forEach(v => v.classList.toggle('cur', +v.dataset.i === st.cur));
    vs[st.cur - 1].scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  applyHide(); applySize();
  if (st.cur) requestAnimationFrame(() => setCur(st.cur));
  $$('#mtHide .chip').forEach(c => c.onclick = () => { st.hide = +c.dataset.h; save(); applyHide(); });
  $('#mtSec')?.addEventListener('change', e => $('#sec' + e.target.value)?.scrollIntoView({ behavior: 'smooth' }));
  $('#vPrev')?.addEventListener('click', () => setCur((st.cur || 1) - 1));
  $('#vNext')?.addEventListener('click', () => setCur((st.cur || 0) + 1));
  $('#mtSize').oninput = e => { st.size = +e.target.value; save(); applySize(); };
  bodyEl.addEventListener('click', e => {
    const v = e.target.closest('.verse'); if (!v) return;
    if (v.classList.contains('hide') || v.classList.contains('hide1')) { v.classList.remove('hide', 'hide1'); setTimeout(applyHide, 4000); }
    setCur(+v.dataset.i);
  });
  $('#mtFind').oninput = debounce(e => {
    const q = normAr(e.target.value); if (!q) return;
    const hit = $$('.verse, .prose p', bodyEl).find(el => normAr(el.textContent).includes(q));
    if (hit) { hit.scrollIntoView({ block: 'center', behavior: 'smooth' }); hit.classList.add('cur'); setTimeout(() => hit.classList.remove('cur'), 2500); }
    else toast('لا نتيجة');
  }, 400);
  const onKey = (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setCur(st.cur + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCur(st.cur - 1); }
    if (e.key === ' ') { e.preventDefault(); $('#mpPlay').click(); }
  };
  document.addEventListener('keydown', onKey);
  return () => { alive = false; document.removeEventListener('keydown', onKey); audio.pause(); audio.removeAttribute('src'); audio.load(); };
}
