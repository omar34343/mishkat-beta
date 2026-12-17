// =====================================================================
//  محرك اكتشاف العلاقات القرآنية — خريطة بصرية تفاعلية
//  اكتب أي كلمة ← يُستخرج جذرها من المعجم الصرفي للقرآن ← تُجمع آياتها ←
//  تُحسب العلاقات آلياً بتقاطع الآيات مع: القصص، والموضوعات، والإيمانيات،
//  والكلمات المقترنة بها (أكثر الجذور وروداً معها مرجّحة بندرتها).
//  كل عقدة قابلة للنقر: تعرض آياتها، أو تجعلها مركز خريطة جديدة.
// =====================================================================
import { local, Q, store, $, $$, esc, arNum, normAr, toast } from '../core/util.js';
import { STORIES, TOPICS } from '../data/quranmap.js';

let DB = null; // يُبنى مرة واحدة
async function loadDB() {
  if (DB) return DB;
  const [R, meta, uth, simple] = await Promise.all([local('quran/roots.json'), Q.meta(), Q.uthmani(), Q.simple()]);
  const offs = []; let n = 0; meta.surahs.forEach(s => { offs.push(n); n += s.ayahs; });
  const keyOf = []; meta.surahs.forEach((s, i) => { for (let a = 1; a <= s.ayahs; a++) keyOf.push([i + 1, a]); });
  const idx = (s, a) => offs[s - 1] + a - 1;
  const N = keyOf.length;
  // فهرس عكسي: آية ← جذورها
  const ayahRoots = Array.from({ length: N }, () => []);
  for (const [r, list] of Object.entries(R.roots)) for (const i of list) ayahRoots[i].push(r);
  const normWords = keyOf.map(([s, a]) => normAr(simple[s - 1][a - 1]).split(' '));
  const parseAt = (spec) => { const [s, rg] = spec.split(':'); const [a1, a2] = rg.split('-').map(Number); const out = []; for (let a = a1; a <= (a2 || a1); a++) out.push(idx(+s, a)); return out; };
  const stories = STORIES.map(st => ({ ...st, kind: 'story', set: new Set(st.at.flatMap(parseAt)) }));
  const topics = TOPICS.map(tp => {
    const set = new Set();
    (tp.roots || []).forEach(r => (R.roots[r] || []).forEach(i => set.add(i)));
    if (tp.re) normWords.forEach((ws, i) => { if (ws.some(w => tp.re.test(w))) set.add(i); });
    return { ...tp, kind: 'topic', set };
  });
  return (DB = { R, meta, uth, simple, keyOf, idx, N, ayahRoots, normWords, stories, topics });
}

// عدد الآيات بصيغة عربية سليمة
export const ayatN = (n) => n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? `${arNum(n)} آيات` : `${arNum(n)} آية`;
// استخراج الجذر (واللُّمَة إن أمكن) من كلمة يكتبها المستخدم بأي صيغة
function findRoot(db, input) {
  const w = normAr(input).replace(/\s+/g, '').replace(/ء/g, '');
  if (!w) return null;
  const { lex, roots, lexLem, lemRoot } = db.R;
  const cands = [w, w.replace(/^(?:و|ف)/, ''), w.replace(/^(?:و|ف)?(?:ب|ل|ك)?ال/, ''), 'ال' + w, w.replace(/ه$/, 'ة'), w + 'ه', 'ا' + w];
  for (const c of cands) if (lex[c]) { const L = lexLem[c]; return { root: lex[c], lemma: L && lemRoot[L] === lex[c] ? L : null }; }
  if (roots[w]) return { root: w, lemma: null };   // كُتب الجذر مباشرة
  return null;
}

// الكلمات المقترنة: أكثر الجذور وروداً مع الآيات المختارة، مرجّحة بندرتها (TF-IDF)
const STOP = new Set(['قول', 'كون', 'أتي', 'جعل', 'شيأ', 'أله', 'ربب', 'علم', 'نفس', 'يوم', 'أرض', 'سمو', 'أهل', 'عند', 'بين']);
function coRoots(db, set, exclude) {
  const tf = new Map();
  for (const i of set) for (const r of db.ayahRoots[i]) if (r !== exclude) tf.set(r, (tf.get(r) || 0) + 1);
  const out = [];
  for (const [r, c] of tf) {
    if (c < 2) continue;
    const df = db.R.roots[r].length;
    const score = c / set.size * Math.log(db.N / df) * (STOP.has(r) ? .35 : 1);
    out.push({ r, c, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 10);
}
function related(db, set, list, skipId) {
  return list.filter(x => x.id !== skipId).map(x => {
    let c = 0; for (const i of set) if (x.set.has(i)) c++;
    return { x, c, score: c / Math.sqrt(x.set.size * set.size || 1) };
  }).filter(o => o.c > 0).sort((a, b) => b.score - a.score).slice(0, 8);
}

export async function mount(view, ctx) {
  view.innerHTML = `
  <div class="page-head"><h1>العلاقات القرآنية</h1><p>اكتب أي كلمة من القرآن لترى خريطة تربطها بآياتها وجذرها ومشتقاتها، وبالقصص والموضوعات والمعاني الإيمانية المتصلة بها.</p></div>
  <div class="card qm-search">
    <form class="search-in" id="qmForm"><span aria-hidden="true">⌕</span><input type="search" id="qmQ" placeholder="مثال: صبر، صدقة، تقوى، رحمة…" autocomplete="off" enterkeyhint="search"><button class="btn primary sm">اكتشف</button></form>
    <div class="chips" id="qmEx" style="margin-top:8px">${['صبر', 'صدقة', 'تقوى', 'رحمة', 'نور', 'توبة', 'شكر', 'ماء', 'علم', 'جنة'].map(w => `<button class="chip" data-w="${w}">${w}</button>`).join('')}</div>
    <div class="qm-crumbs small" id="qmCrumbs"></div>
  </div>
  <div class="qm">
    <div class="qm-stage card" id="qmStage">
      <svg id="qmSvg" role="img" aria-label="خريطة العلاقات"></svg>
      <div class="qm-zoom"><button class="mb-btn" data-z="1.2" aria-label="تكبير">+</button><button class="mb-btn" data-z="0.83" aria-label="تصغير">−</button><button class="mb-btn" data-z="0" aria-label="إعادة الضبط">⟲</button></div>
      <div class="qm-legend small"><span><i style="--c:var(--qm-ayat)"></i>الآيات</span><span><i style="--c:var(--qm-story)"></i>القصص</span><span><i style="--c:var(--qm-topic)"></i>الموضوعات</span><span><i style="--c:var(--qm-faith)"></i>الإيمانيات</span><span><i style="--c:var(--qm-word)"></i>كلمات مقترنة</span></div>
    </div>
    <aside class="qm-panel card" id="qmPanel"><div class="empty"><p>انقر على أي عقدة في الخريطة لعرض تفاصيلها وآياتها.</p></div></aside>
  </div>`;

  const db = await loadDB();
  const svg = $('#qmSvg'), panel = $('#qmPanel');
  let center = null, trail = [];
  const W = 1100, H = 820;
  let vb = { x: 0, y: 0, w: W, h: H }, fit0 = null;
  const setVB = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  setVB();

  // ---------- مراكز الاستكشاف ----------
  function centerRoot(root, label, lemma = null) {
    const list = lemma ? db.R.lemIdx[lemma] : db.R.roots[root];
    const set = new Set(list || []);
    return { kind: 'root', id: lemma ? root + '|' + lemma : root, label: label || root, sub: lemma ? `${lemma} — جذر ${root}` : `الجذر: ${root}`, set, root, lemma };
  }
  const centerOf = (x) => ({ kind: x.kind, id: x.id, label: x.title, sub: x.kind === 'story' ? 'قصة قرآنية' : x.cat === 'faith' ? 'موضوع إيماني' : 'موضوع قرآني', set: x.set, ref: x });

  function explore(c, push = true) {
    center = c;
    if (push) { trail = trail.filter(t => !(t.kind === c.kind && t.id === c.id)); trail.push(c); if (trail.length > 7) trail.shift(); }
    $('#qmCrumbs').innerHTML = trail.length > 1 ? 'مسار الاستكشاف: ' + trail.map((t, i) => `<button class="link" data-tr="${i}">${esc(t.label)}</button>`).join(' ← ') : '';
    store.set('qmLast', { kind: c.kind, id: c.id, label: c.label });
    draw();
    showCenter();
  }

  // ---------- الرسم ----------
  const HUBS = [
    { k: 'ayat', title: 'الآيات', color: 'var(--qm-ayat)' },
    { k: 'story', title: 'القصص', color: 'var(--qm-story)' },
    { k: 'topic', title: 'الموضوعات', color: 'var(--qm-topic)' },
    { k: 'faith', title: 'الإيمانيات', color: 'var(--qm-faith)' },
    { k: 'word', title: 'كلمات مقترنة', color: 'var(--qm-word)' },
  ];
  let nodes = [];
  function draw() {
    const c = center;
    const skip = c.kind === 'root' ? null : c.id;
    const st = related(db, c.set, db.stories, skip);
    const tp = related(db, c.set, db.topics.filter(x => x.cat === 'topic'), skip);
    const fa = related(db, c.set, db.topics.filter(x => x.cat === 'faith'), skip);
    const co = coRoots(db, c.set, c.root);
    // آيات مختارة: أوائل المواضع ثم انتشار عبر السور
    const ay = [...c.set].sort((a, b) => a - b);
    const pickAy = ay.length <= 6 ? ay : Array.from({ length: 6 }, (_, i) => ay[Math.floor(i * (ay.length - 1) / 5)]);
    const kids = {
      ayat: pickAy.map(i => { const [s, a] = db.keyOf[i]; return { type: 'ayah', i, label: `${db.meta.surahs[s - 1].ar.replace(/[\u064B-\u0652]/g, '')} ${arNum(a)}`, w: 1 }; }),
      story: st.map(o => ({ type: 'story', ref: o.x, label: o.x.title, w: o.score, c: o.c })),
      topic: tp.map(o => ({ type: 'topic', ref: o.x, label: o.x.title, w: o.score, c: o.c })),
      faith: fa.map(o => ({ type: 'topic', ref: o.x, label: o.x.title, w: o.score, c: o.c })),
      word: co.map(o => ({ type: 'root', root: o.r, label: db.R.lem[o.r]?.[0] || o.r, sub: o.r, w: o.score, c: o.c })),
    };
    const cx = W / 2, cy = H / 2;
    const live = HUBS.filter(h => kids[h.k].length);
    nodes = [];
    let edges = '', html = '';
    const sector = Math.PI * 2 / Math.max(1, live.length);
    live.forEach((h, hi) => {
      const ang = -Math.PI / 2 + hi * sector;
      const hx = cx + Math.cos(ang) * 200, hy = cy + Math.sin(ang) * 170;
      edges += `<path class="qm-e hub" d="M${cx},${cy} L${hx},${hy}" style="--c:${h.color}"/>`;
      const list = kids[h.k], m = list.length;
      const maxW = Math.max(...list.map(x => x.w)) || 1;
      list.forEach((k, ki) => {
        const spread = Math.min(sector * .94, .3 * m);
        const a2 = ang + (m === 1 ? 0 : -spread / 2 + spread * ki / (m - 1));
        const rr = 340 + (ki % 3) * 52;
        const x = cx + Math.cos(a2) * rr * 1.25, y = cy + Math.sin(a2) * rr * .95;
        const lw = Math.min(200, 30 + Math.min(18, k.label.length) * 9.5);
        nodes.push({ ...k, hub: h.k, x, y, lw, hx, hy, color: h.color, strength: .6 + 2.6 * (k.w / maxW) });
      });
      const count = h.k === 'ayat' ? ` (${arNum(c.set.size)})` : '';
      html += `<g class="qm-n hubn" data-hub="${h.k}" tabindex="0" role="button" transform="translate(${hx},${hy})" style="--c:${h.color}"><circle r="48"/><text y="5">${esc(h.title)}</text>${count ? `<text class="cnt" y="22">${count}</text>` : ''}</g>`;
    });
    // إبعاد العقد المتداخلة (تكرارات بسيطة لدفع المستطيلات بعيداً عن بعضها وعن المركز والمحاور)
    const fixed = [{ x: cx, y: cy, lw: 140, h: 140 }, ...live.map((h, hi) => { const ang = -Math.PI / 2 + hi * sector; return { x: cx + Math.cos(ang) * 200, y: cy + Math.sin(ang) * 170, lw: 90, h: 90 }; })];
    for (let it = 0; it < 60; it++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const others = [...nodes.slice(i + 1).map(b => [b, false]), ...fixed.map(f => [f, true])];
        for (const [b, isFixed] of others) {
          const dx = b.x - a.x, dy = b.y - a.y;
          const ox = (a.lw + b.lw) / 2 + 8 - Math.abs(dx), oy = (46 + (b.h || 46)) / 2 + 4 - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            moved = true;
            if (ox < oy * 1.6) { const sx = (dx > 0 ? -1 : 1) * ox / (isFixed ? 1 : 2); a.x += sx; if (!isFixed) b.x -= sx; }
            else { const sy = (dy > 0 ? -1 : 1) * oy / (isFixed ? 1 : 2); a.y += sy; if (!isFixed) b.y -= sy; }
          }
        }
      }
      if (!moved) break;
    }
    nodes.forEach((k, id) => {
      const { x, y, hx, hy, lw } = k;
      edges += `<path class="qm-e" d="M${hx},${hy} Q${(hx + x) / 2 + (cy - y) * .06},${(hy + y) / 2 + (x - cx) * .06} ${x},${y}" style="--c:${k.color};stroke-width:${k.strength.toFixed(2)}"/>`;
      html = `<g class="qm-n kid" data-n="${id}" tabindex="0" role="button" aria-label="${esc(k.label)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" style="--c:${k.color}">
        <rect x="${-lw / 2}" y="-17" width="${lw}" height="34" rx="17"/><text y="5">${esc(k.label.length > 18 ? k.label.slice(0, 17) + '…' : k.label)}</text>
        ${k.c ? `<text class="cnt" y="31">${ayatN(k.c)}</text>` : ''}</g>` + html;
    });
    const cl = c.label.length > 14 ? c.label.slice(0, 13) + '…' : c.label;
    const subTxt = c.sub.length > 24 ? c.sub.slice(0, 23) + '…' : c.sub;
    html += `<g class="qm-n ctr" data-center="1" tabindex="0" role="button" transform="translate(${cx},${cy})"><circle r="62"/><text y="2" class="big">${esc(cl)}</text><text y="26" class="cnt">${esc(subTxt)}</text></g>`;
    svg.innerHTML = `<g class="qm-world">${edges}${html}</g>`;
    // ملاءمة الإطار لحدود الخريطة الفعلية حتى تكون العقد بأكبر حجم مقروء
    try { const bb = svg.querySelector('.qm-world').getBBox(), pad = 24; vb = { x: bb.x - pad, y: bb.y - pad, w: bb.width + pad * 2, h: bb.height + pad * 2 }; fit0 = { ...vb }; setVB(); } catch {}
    svg.classList.remove('in'); void svg.getBoundingClientRect(); svg.classList.add('in');
  }

  // ---------- اللوحة الجانبية ----------
  function rootHighlighter(root, lemma = center?.lemma) {
    if (!root) return (w) => esc(w);
    return (w) => {
      const n1 = normAr(w), n2 = normAr(w.replace(/\u0670/g, 'ا'));
      const hit = lemma ? (db.R.lexLem[n1] === lemma || db.R.lexLem[n2] === lemma) : (db.R.lex[n1] === root || db.R.lex[n2] === root);
      return hit ? `<mark>${esc(w)}</mark>` : esc(w);
    };
  }
  function ayahList(list, root, limit = 40) {
    const hl = rootHighlighter(root);
    const shown = list.slice(0, limit);
    return `<ol class="qm-ayat">${shown.map(i => { const [s, a] = db.keyOf[i]; return `<li><p class="quran">${db.uth[s - 1][a - 1].split(' ').map(hl).join(' ')} ﴿${arNum(a)}﴾</p>
      <div class="row small"><span class="muted">${esc(db.meta.surahs[s - 1].ar)} : ${arNum(a)}</span><span class="spacer"></span><a class="btn sm ghost" href="#mushaf-${s}:${a}">المصحف</a></div></li>`; }).join('')}</ol>
      ${list.length > limit ? `<button class="btn sm" data-more="${limit}">عرض المزيد (${arNum(list.length - limit)})</button>` : ''}`;
  }
  let panelList = [], panelRoot = null;
  function setPanel(head, list, root, extra = '') {
    panelList = list; panelRoot = root;
    panel.innerHTML = `${head}${extra}<h4>${ayatN(list.length)}</h4>${ayahList(list, root)}`;
    panel.scrollTop = 0;
  }
  function showCenter() {
    const c = center, sorted = [...c.set].sort((a, b) => a - b);
    if (c.kind === 'root') {
      const lem = db.R.lem[c.root] || [], forms = db.R.forms[c.root] || [];
      const nS = new Set(sorted.map(i => db.keyOf[i][0])).size;
      setPanel(`<h3>${esc(c.label)}</h3><p class="muted">${c.lemma ? `الصيغة <b>${esc(c.lemma)}</b> من الجذر <b>${esc(c.root)}</b>` : `الجذر <b>${esc(c.root)}</b>`} — وردت في ${ayatN(sorted.length)} في ${arNum(nS)} ${nS > 2 && nS <= 10 ? 'سور' : 'سورة'}.</p>
        ${c.lemma ? `<button class="btn sm" data-widen="${esc(c.root)}">توسيع إلى الجذر «${esc(c.root)}» بكل مشتقاته (${ayatN(db.R.roots[c.root].length)})</button>` : ''}
        ${lem.length ? `<div class="small" style="margin-top:8px">مشتقات الجذر (انقر للتخصيص): ${lem.map(l => `<button class="badge ${l === c.lemma ? 'on' : ''}" data-lem="${esc(l)}" ${db.R.lemIdx[l] ? '' : 'disabled'}>${esc(l)}</button>`).join(' ')}</div>` : ''}
        ${forms.length ? `<div class="small" style="margin-top:6px">من صيغه في المصحف: <span class="quran">${forms.map(esc).join('، ')}</span></div>` : ''}`, sorted, c.root);
    } else if (c.kind === 'text') {
      setPanel(`<h3>${esc(c.label)}</h3><p class="muted">لم يُعرف لهذه الكلمة جذر في المعجم الصرفي (قد تكون علَماً أو أداة)، فعُرضت الآيات التي وردت فيها نصاً: ${ayatN(sorted.length)}.</p>`, sorted, null);
    } else {
      const r = c.ref;
      setPanel(`<h3>${esc(r.title)}</h3><p>${esc(r.d || '')}</p>${r.at ? `<p class="small muted">المواضع: ${r.at.map(x => { const [s, rg] = x.split(':'); return `<a href="#mushaf-${s}:${rg.split('-')[0]}">${esc(db.meta.surahs[s - 1].ar)} ${arNum(rg.replace('-', '–'))}</a>`; }).join('، ')}</p>` : ''}`, sorted, null);
    }
  }
  function showNode(n) {
    const c = center;
    if (n.type === 'ayah') {
      const [s, a] = db.keyOf[n.i];
      return setPanel(`<h3>${esc(db.meta.surahs[s - 1].ar)} : ${arNum(a)}</h3>`, [n.i], c.root);
    }
    if (n.type === 'root') {
      const both = (db.R.roots[n.root] || []).filter(i => c.set.has(i));
      return setPanel(`<h3>${esc(n.label)} <small class="muted">(${esc(n.root)})</small></h3><p class="muted">اقترنت بـ«${esc(c.label)}» في ${ayatN(both.length)}.</p>
        <button class="btn primary sm" data-go-root="${esc(n.root)}">اجعلها مركز الخريطة ←</button>`, both, n.root);
    }
    const r = n.ref, both = [...r.set].filter(i => c.set.has(i)).sort((a, b) => a - b);
    setPanel(`<h3>${esc(r.title)}</h3><p>${esc(r.d || '')}</p>
      <p class="muted small">يتقاطع مع «${esc(c.label)}» في ${ayatN(both.length)}${r.kind === 'story' ? ` من ${ayatN(r.set.size)} في مواضع القصة` : ''}.</p>
      ${r.at ? `<p class="small">مواضع القصة: ${r.at.map(x => { const [s, rg] = x.split(':'); return `<a href="#mushaf-${s}:${rg.split('-')[0]}">${esc(db.meta.surahs[s - 1].ar)} ${arNum(rg.replace('-', '–'))}</a>`; }).join('، ')}</p>` : ''}
      <button class="btn primary sm" data-go-ref="${r.kind}:${r.id}">استكشف ${r.kind === 'story' ? 'القصة' : 'الموضوع'} في خريطة جديدة ←</button>`, both, c.root);
  }

  // ---------- التفاعل ----------
  const refBy = (kind, id) => (kind === 'story' ? db.stories : db.topics).find(x => x.id === id);
  svg.addEventListener('click', (e) => {
    const g = e.target.closest('.qm-n'); if (!g || dragMoved) return;
    $$('.qm-n.sel', svg).forEach(x => x.classList.remove('sel')); g.classList.add('sel');
    if (g.dataset.center) return showCenter();
    if (g.dataset.hub) {
      const hk = g.dataset.hub;
      if (hk === 'ayat') return showCenter();
      const list = nodes.filter(n => n.hub === hk);
      panel.innerHTML = `<h3>${esc(HUBS.find(h => h.k === hk).title)} المتصلة بـ«${esc(center.label)}»</h3><ul class="qm-rank">${list.map((n, i) => `<li><button class="link" data-pick="${nodes.indexOf(n)}">${esc(n.label)}</button> <small class="muted">${n.c ? ayatN(n.c) : ''}</small></li>`).join('')}</ul>`;
      return;
    }
    showNode(nodes[+g.dataset.n]);
  });
  svg.addEventListener('dblclick', (e) => {
    const g = e.target.closest('.qm-n.kid'); if (!g) return;
    const n = nodes[+g.dataset.n];
    if (n.type === 'root') explore(centerRoot(n.root, n.label));
    else if (n.ref) explore(centerOf(n.ref));
  });
  svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  panel.addEventListener('click', (e) => {
    const gr = e.target.closest('[data-go-root]'); if (gr) return explore(centerRoot(gr.dataset.goRoot, (db.R.forms[gr.dataset.goRoot]?.[0] || gr.dataset.goRoot)));
    const gf = e.target.closest('[data-go-ref]'); if (gf) { const [k, id] = gf.dataset.goRef.split(':'); return explore(centerOf(refBy(k, id))); }
    const wd = e.target.closest('[data-widen]'); if (wd) return explore(centerRoot(wd.dataset.widen, (db.R.forms[wd.dataset.widen]?.[0] || wd.dataset.widen)));
    const lm = e.target.closest('[data-lem]'); if (lm && !lm.disabled) return explore(centerRoot(db.R.lemRoot[lm.dataset.lem], lm.dataset.lem, lm.dataset.lem));
    const pk = e.target.closest('[data-pick]'); if (pk) return showNode(nodes[+pk.dataset.pick]);
    const mo = e.target.closest('[data-more]');
    if (mo) { const lim = +mo.dataset.more + 40; mo.parentElement.querySelector('.qm-ayat')?.remove(); mo.insertAdjacentHTML('beforebegin', ayahList(panelList, panelRoot, lim)); mo.remove(); }
  });
  $('#qmCrumbs').addEventListener('click', (e) => { const b = e.target.closest('[data-tr]'); if (b) explore(trail[+b.dataset.tr], false); });
  function search(q) {
    const f = findRoot(db, q);
    if (f) return explore(centerRoot(f.root, q.trim(), f.lemma && db.R.lemIdx[f.lemma] ? f.lemma : null));
    // لا جذر: بحث نصي في الآيات
    const nq = normAr(q); if (!nq) return;
    const set = new Set(); db.normWords.forEach((ws, i) => { if (ws.join(' ').includes(nq)) set.add(i); });
    if (!set.size) return toast(`لم ترد «${q}» في القرآن الكريم بهذه الصيغة. جرّب صيغة أخرى أو الجذر.`);
    explore({ kind: 'text', id: nq, label: q.trim(), sub: 'بحث نصي', set, root: null });
  }
  $('#qmForm').onsubmit = (e) => { e.preventDefault(); search($('#qmQ').value); };
  $('#qmEx').onclick = (e) => { const b = e.target.closest('[data-w]'); if (b) { $('#qmQ').value = b.dataset.w; search(b.dataset.w); } };

  // تكبير وتحريك
  let drag = null, dragMoved = false;
  const zoom = (f, px = vb.x + vb.w / 2, py = vb.y + vb.h / 2) => {
    if (!f) { vb = fit0 ? { ...fit0 } : { x: 0, y: 0, w: W, h: H }; return setVB(); }
    const nw = Math.min(W * 2.5, Math.max(W * .25, vb.w / f)), k = nw / vb.w;
    vb = { x: px - (px - vb.x) * k, y: py - (py - vb.y) * k, w: nw, h: vb.h * k }; setVB();
  };
  $$('.qm-zoom [data-z]').forEach(b => b.onclick = () => zoom(+b.dataset.z));
  const toSvg = (e) => { const r = svg.getBoundingClientRect(); return { x: vb.x + (e.clientX - r.left) / r.width * vb.w, y: vb.y + (e.clientY - r.top) / r.height * vb.h }; };
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const p = toSvg(e); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y); }, { passive: false });
  svg.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; dragMoved = false; });
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return; const r = svg.getBoundingClientRect();
    const dx = (e.clientX - drag.x) / r.width * vb.w, dy = (e.clientY - drag.y) / r.height * vb.h;
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) { dragMoved = true; svg.setPointerCapture(e.pointerId); }
    if (dragMoved) { vb.x = drag.vx - dx; vb.y = drag.vy - dy; setVB(); }
  });
  const endDrag = () => { drag = null; setTimeout(() => { dragMoved = false; }, 0); };
  svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);

  // البداية: من الرابط #qmap-كلمة أو آخر استكشاف
  const arg = ctx.arg ? decodeURIComponent(ctx.arg) : '';
  const last = store.get('qmLast');
  if (arg) { $('#qmQ').value = arg; search(arg); }
  else if (last && last.kind !== 'root' && last.kind !== 'text') { const r = refBy(last.kind, last.id); if (r) explore(centerOf(r)); else search('صبر'); }
  else { $('#qmQ').value = last?.label || 'صبر'; search(last?.label || 'صبر'); }
  return () => {};
}
