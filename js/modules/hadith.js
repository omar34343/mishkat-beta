// =====================================================================
//  المكتبة الحديثية المختصرة — الأربعون النووية بالتخريج والترجمة
//  مع شرح مبسّط، وبطاقات دعوية أنيقة قابلة للمشاركة (PNG).
// =====================================================================
import { local, $, $$, esc, arNum, modal, copy, toast, normAr, debounce } from '../core/util.js';
import { t, lang } from '../core/i18n.js';

const SHARH = ['النية أساس قبول العمل؛ فلا يُقبل عمل إلا بالإخلاص لله، ويُثاب المرء على ما نواه.',
  'بيان مراتب الدين الثلاث: الإسلام والإيمان والإحسان، مع شيء من أمارات الساعة.',
  'أركان الإسلام الخمسة التي يقوم عليها بناؤه، ومن هدم شيئاً منها فقد أخلّ بدينه.',
  'أطوار خلق الإنسان وكتابة رزقه وأجله وعمله وشقي أم سعيد، والعبرة بالخواتيم.',
  'كل عبادة محدثة لا أصل لها في الشرع مردودة على صاحبها؛ فالاتباع شرط قبول العمل.',
  'الحلال بيّن والحرام بيّن، واتقاء الشبهات حماية للدين والعرض، وصلاح القلب صلاح الجسد كله.',
  'النصيحة عماد الدين: لله ولكتابه ولرسوله ولأئمة المسلمين وعامتهم.',
  'عصمة دم من شهد الشهادتين وأقام الصلاة وآتى الزكاة إلا بحق الإسلام، وحسابه على الله.',
  'اجتناب المنهي عنه كلية، وفعل المأمور به بحسب الاستطاعة، والتحذير من كثرة السؤال والاختلاف.',
  'الله طيب لا يقبل إلا طيباً، وأكل الحرام من أعظم موانع إجابة الدعاء.',
  'ترك ما يوقع في الريبة والشك إلى ما لا شك فيه، طمأنينةً للقلب وحفظاً للدين.',
  'من كمال إسلام المرء أن يترك ما لا يعنيه من الأقوال والأفعال.',
  'كمال الإيمان أن تحب لأخيك المسلم من الخير ما تحب لنفسك.',
  'حرمة دم المسلم إلا في حالات ثلاث محددة شرعاً يتولاها القضاء الشرعي لا الأفراد.',
  'من علامات الإيمان: حفظ اللسان إلا من خير، وإكرام الجار، وإكرام الضيف.',
  'الوصية بترك الغضب وضبط النفس عنده، لأنه مفتاح كثير من الشرور.',
  'الإحسان مطلوب في كل شيء حتى في القتل المشروع والذبح، رحمةً بالخلق.',
  'تقوى الله في السر والعلن، واتباع السيئة بالحسنة تمحها، ومخالقة الناس بخلق حسن.',
  'احفظ حدود الله يحفظك، واجعل سؤالك واستعانتك بالله وحده، وآمن بأن الأقدار مكتوبة.',
  'الحياء خلق يمنع من القبائح، ومن فقده لم يبالِ بما يفعل.',
  'جماع الدين في كلمتين: الإيمان بالله ثم الاستقامة على طاعته.',
  'أداء الفرائض وتحليل الحلال وتحريم الحرام طريق موصل إلى الجنة.',
  'فضائل الطهارة والذكر والصلاة والصدقة والصبر، والقرآن حجة لك أو عليك، وكل امرئ يسعى لنفسه.',
  'حديث قدسي في تحريم الظلم، وسعة فضل الله، وافتقار الخلق إليه في الهداية والطعام والمغفرة.',
  'أبواب الصدقة كثيرة: التسبيح والتكبير والأمر بالمعروف، بل المباح بالنية الصالحة.',
  'على كل مفصل في الإنسان صدقة كل يوم: الإصلاح بين الناس، والإعانة، والكلمة الطيبة، وإماطة الأذى.',
  'البر حسن الخلق، والإثم ما حاك في النفس وكرهت أن يطلع عليه الناس.',
  'الوصية بتقوى الله والسمع والطاعة، ولزوم السنة وسنة الخلفاء الراشدين، والتحذير من البدع.',
  'أركان الإسلام وأبواب الخير كالصوم والصدقة وقيام الليل، وخطر اللسان على صاحبه.',
  'الوقوف عند حدود الله، وأداء فرائضه، وترك البحث عما سكت عنه رحمةً بالعباد.',
  'الزهد في الدنيا سبب لمحبة الله، والزهد فيما عند الناس سبب لمحبتهم.',
  'قاعدة شرعية كلية: لا يجوز إيقاع الضرر بالنفس ولا بالغير.',
  'البيّنة على المدّعي واليمين على من أنكر؛ أصل عظيم في القضاء وحفظ الحقوق.',
  'تغيير المنكر بحسب الاستطاعة: باليد لمن ملك ذلك، ثم باللسان، ثم بالقلب.',
  'حقوق الأخوة الإسلامية: تحريم الحسد والتباغض والتدابر واحتقار المسلم، والتقوى محلها القلب.',
  'الجزاء من جنس العمل: من نفّس كربة أو ستر مسلماً أو يسّر على معسر، وفضل طلب العلم ومجالس القرآن.',
  'سعة رحمة الله: الحسنة تُضاعف والسيئة لا تُكتب إلا مثلها، والهمّ بالحسنة يُكتب حسنة.',
  'حديث قدسي: الفرائض أحب ما يُتقرّب به إلى الله، ثم النوافل تُورث محبته وتأييده.',
  'رفع الإثم عن هذه الأمة في الخطأ والنسيان وما أُكرهوا عليه.',
  'كن في الدنيا كأنك غريب أو عابر سبيل، واغتنم صحتك وحياتك قبل فواتها.',
  'لا يكمل الإيمان حتى يكون هوى المرء تبعاً لما جاء به النبي ﷺ.',
  'حديث قدسي في سعة مغفرة الله لمن دعاه ورجاه واستغفره ولقيه لا يشرك به شيئاً.'];

const TR_KEY = { en: 'eng', fr: 'fra', tr: 'tur', bn: 'ben' };

export async function mount(view) {
  const items = await local('hadith/nawawi.json');
  const trk = TR_KEY[lang()] || (lang() === 'ar' ? null : 'eng');
  view.innerHTML = `
  <div class="page-head"><h1>الأربعون النووية</h1><p><a href="#search">← ${esc(t('searchAll'))} في جميع كتب الحديث والآيات</a> • للإمام النووي — نصوص مشكولة بتخريجها، مع شرح مبسّط وترجمة، وبطاقة دعوية لكل حديث</p></div>
  <div class="row" style="margin-bottom:12px"><input type="search" id="hSearch" placeholder="${esc(t('search'))}…" style="flex:1">
    <select id="hTr" style="width:auto"><option value="">بدون ترجمة</option><option value="eng">English</option><option value="fra">Français</option><option value="tur">Türkçe</option><option value="ben">বাংলা</option></select></div>
  <div id="hList" class="grid" style="grid-template-columns:1fr"></div>
  <p class="small muted">المصدر: نص الأربعين النووية وترجماتها من مشروع hadith-api المفتوح. التخريج مأخوذ من نص الإمام النووي نفسه في آخر كل حديث.</p>`;
  $('#hTr').value = trk || '';
  const render = (q = '') => {
    const tr = $('#hTr').value;
    const nq = normAr(q);
    $('#hList').innerHTML = items.filter(h => !nq || normAr(h.ar + SHARH[h.n - 1]).includes(nq)).map(h => `
      <article class="card" data-n="${h.n}">
        <div class="row"><span class="badge">الحديث ${arNum(h.n)}</span><span class="spacer"></span>
          <button class="btn sm" data-copy>نسخ</button><button class="btn sm primary" data-card>بطاقة دعوية</button></div>
        <p class="ar" style="font-size:21px;line-height:2.05;margin:.6em 0">${esc(h.ar)}</p>
        <div class="note"><b>شرح مبسّط:</b> ${esc(SHARH[h.n - 1] || '')}</div>
        ${tr && h.tr[tr] ? `<p dir="ltr" style="text-align:left;margin-top:10px" class="muted">${esc(h.tr[tr])}</p>` : ''}
      </article>`).join('');
  };
  $('#hList').addEventListener('click', e => {
    const card = e.target.closest('[data-n]'); if (!card) return;
    const h = items[+card.dataset.n - 1];
    const body = h.ar.replace(/\s*(رَوَاهُ|رواه)[\s\S]*$/, '');
    if (e.target.closest('[data-copy]')) copy(h.ar);
    if (e.target.closest('[data-card]')) shareCard({ text: body.length > 420 ? body.slice(0, 420) + '…' : body, src: `الأربعون النووية — الحديث ${arNum(h.n)}${h.takhrij ? ' • ' + h.takhrij.replace(/[\[\]]/g, '').slice(0, 80) : ''}` });
  });
  $('#hSearch').oninput = debounce(e => render(e.target.value), 250);
  $('#hTr').onchange = () => render($('#hSearch').value);
  render();
}

// ---------- مولّد البطاقات الدعوية ----------
export async function shareCard({ text, src, quran = false }) {
  const S = 1080;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const hero = css.getPropertyValue('--hero').trim() || '#0c3b2e';
  const accent = css.getPropertyValue('--accent').trim() || '#c9a227';
  g.fillStyle = hero; g.fillRect(0, 0, S, S);
  // زخرفة هندسية
  g.globalAlpha = .12; g.strokeStyle = '#fff'; g.lineWidth = 1.4;
  for (let y = 0; y < S + 90; y += 90) for (let x = 0; x < S + 90; x += 90) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 20 : 45; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.closePath(); g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(40, 40, S - 80, S - 80);
  g.lineWidth = 2; g.strokeRect(58, 58, S - 116, S - 116);
  const qf = quran ? "'Amiri Quran', 'Amiri', serif" : "'Amiri', serif";
  await document.fonts.load(`48px ${qf}`).catch(() => {});
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.direction = 'rtl';
  // التفاف الأسطر
  let size = 58, lines;
  do {
    g.font = `${size}px ${qf}`;
    lines = []; let cur = '';
    for (const w of text.split(/\s+/)) {
      const test = cur ? cur + ' ' + w : w;
      if (g.measureText(test).width > S - 220 && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    size -= 3;
  } while (lines.length * size * 1.9 > S - 380 && size > 26);
  const lh = (size + 3) * 1.9;
  let y = S / 2 - (lines.length * lh) / 2 + lh * 0.6;
  lines.forEach(l => { g.fillText(l, S / 2, y); y += lh; });
  g.fillStyle = accent; g.font = `34px 'El Messiri', 'Tajawal', sans-serif`;
  g.fillText(src, S / 2, S - 150);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `28px 'Reem Kufi', sans-serif`;
  g.fillText('مشكاة الهدى', S / 2, S - 95);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const url = URL.createObjectURL(blob);
  const m = modal('بطاقة دعوية', `<img src="${url}" alt="بطاقة" style="width:100%;border-radius:14px">
    <div class="row" style="margin-top:12px"><a class="btn primary" href="${url}" download="mishkat-card.png">⤓ ${esc(t('download'))}</a>
    <button class="btn" id="shBtn">مشاركة</button><button class="btn" id="cpBtn">نسخ النص</button></div>`);
  $('#cpBtn', m.el).onclick = () => copy(`${text}\n— ${src}`);
  $('#shBtn', m.el).onclick = async () => {
    try {
      const file = new File([blob], 'mishkat-card.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: src });
      else { await navigator.share?.({ text: `${text}\n— ${src}` }); }
    } catch { toast('المشاركة غير متاحة — استخدم زر التحميل'); }
  };
}
