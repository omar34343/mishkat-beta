// =====================================================================
//  محرك الفرائض (قسمة المواريث) — منطق مستقل عن الواجهة وقابل للاختبار
//  يغطي: أصحاب الفروض، العصبات بالنفس وبالغير ومع الغير، الحجب (حرمان ونقصان)،
//  العَوْل، الردّ (على غير الزوجين)، العُمَريتين، الأكدرية، والجد مع الإخوة على قولين.
//  المذهب المعتمد في مواضع الخلاف: الحنبلي، مع خيار في مسألة الجد والإخوة.
// =====================================================================

// ---------- كسور دقيقة ----------
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const lcm = (a, b) => a / gcd(a, b) * b;
export class Fr {
  constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); this.n = n / g; this.d = d / g; }
  add(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = typeof o === 'number' ? new Fr(o) : o; return new Fr(this.n * o.n, this.d * o.d); }
  div(o) { o = typeof o === 'number' ? new Fr(o) : o; return new Fr(this.n * o.d, this.d * o.n); }
  cmp(o) { return this.n * o.d - o.n * this.d; }
  get zero() { return this.n === 0; }
  get v() { return this.n / this.d; }
  toString() { return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`; }
}
const F = (n, d) => new Fr(n, d);
const ZERO = F(0, 1), ONE = F(1, 1);
const sum = (arr) => arr.reduce((a, b) => a.add(b), ZERO);
const max = (...xs) => xs.reduce((a, b) => (b.cmp(a) > 0 ? b : a));

// ---------- تعريف الورثة ----------
// key, اسم المفرد، اسم الجمع، الجنس، أقصى عدد
export const HEIRS = [
  ['husband', 'الزوج', 'الزوج', 'm', 1], ['wife', 'الزوجة', 'الزوجات', 'f', 4],
  ['father', 'الأب', 'الأب', 'm', 1], ['mother', 'الأم', 'الأم', 'f', 1],
  ['gf', 'الجد (أبو الأب)', 'الجد', 'm', 1], ['gmM', 'الجدة (أم الأم)', 'الجدة لأم', 'f', 1], ['gmF', 'الجدة (أم الأب)', 'الجدة لأب', 'f', 1],
  ['son', 'الابن', 'الأبناء', 'm', 30], ['dau', 'البنت', 'البنات', 'f', 30],
  ['ss', 'ابن الابن', 'أبناء الابن', 'm', 30], ['sd', 'بنت الابن', 'بنات الابن', 'f', 30],
  ['fb', 'الأخ الشقيق', 'الإخوة الأشقاء', 'm', 30], ['fs', 'الأخت الشقيقة', 'الأخوات الشقيقات', 'f', 30],
  ['pb', 'الأخ لأب', 'الإخوة لأب', 'm', 30], ['ps', 'الأخت لأب', 'الأخوات لأب', 'f', 30],
  ['ms', 'الأخ/الأخت لأم', 'الإخوة لأم', 'x', 30],
  ['fbs', 'ابن الأخ الشقيق', 'أبناء الأخ الشقيق', 'm', 30], ['pbs', 'ابن الأخ لأب', 'أبناء الأخ لأب', 'm', 30],
  ['fu', 'العم الشقيق', 'الأعمام الأشقاء', 'm', 30], ['pu', 'العم لأب', 'الأعمام لأب', 'm', 30],
  ['fus', 'ابن العم الشقيق', 'أبناء العم الشقيق', 'm', 30], ['pus', 'ابن العم لأب', 'أبناء العم لأب', 'm', 30],
];
export const NAME = Object.fromEntries(HEIRS.map(h => [h[0], h[2]]));
const ASABA_ORDER = ['son', 'ss', 'father', 'gf', 'fb', 'pb', 'fbs', 'pbs', 'fu', 'pu', 'fus', 'pus'];

/**
 * @param {object} c أعداد الورثة {husband:1, wife:2, son:1, ...}
 * @param {object} opt { gfMode: 'exclude' | 'share' }  الجد يحجب الإخوة (اختيار ابن باز وابن عثيمين) أو يقاسمهم (الجمهور والمذاهب الثلاثة)
 * @returns {{ rows, base, notes, awl, radd, unallocated }}
 */
export function solve(c0, opt = {}) {
  const gfMode = opt.gfMode || 'exclude';
  const c = {}; for (const [k] of HEIRS) c[k] = Math.max(0, Math.floor(+c0[k] || 0));
  const notes = [], blocked = {}, share = {}, basis = {};
  const has = (k) => c[k] > 0;
  const block = (k, by) => { if (has(k) && !blocked[k]) blocked[k] = by; };
  const alive = (k) => has(k) && !blocked[k];

  // ---------- الحجب ----------
  const maleDesc = has('son') || (has('ss'));
  const anyDesc = has('son') || has('dau') || has('ss') || has('sd');
  const femDesc = has('dau') || has('sd');
  if (has('son')) { block('ss', 'الابن'); block('sd', 'الابن'); }
  if (!has('son') && c.dau >= 2 && !has('ss')) block('sd', 'البنتين فأكثر (استكملتا الثلثين)');
  if (has('father')) block('gf', 'الأب');
  if (has('mother')) { block('gmM', 'الأم'); block('gmF', 'الأم'); }
  // الأب لا يحجب أمه عند الحنابلة (الجدة لأب ترث مع ابنها)
  const maleAsc = has('father') || has('gf');
  // الإخوة لأم: يحجبهم الفرع الوارث مطلقاً والأصل الوارث الذكر
  if (anyDesc || maleAsc) block('ms', anyDesc ? 'الفرع الوارث' : (has('father') ? 'الأب' : 'الجد'));
  const gfBlocksSibs = has('gf') && !has('father') && gfMode === 'exclude';
  const sibBlocker = maleDesc ? (has('son') ? 'الابن' : 'ابن الابن') : has('father') ? 'الأب' : gfBlocksSibs ? 'الجد' : null;
  if (sibBlocker) ['fb', 'fs', 'pb', 'ps'].forEach(k => block(k, sibBlocker));
  // الأخت الشقيقة مع البنات عصبة مع الغير فتأخذ حكم الأخ الشقيق في الحجب
  const fsWithGhayr = alive('fs') && !has('fb') && femDesc && !maleDesc;
  if (!sibBlocker) {
    if (has('fb')) { block('pb', 'الأخ الشقيق'); block('ps', 'الأخ الشقيق'); }
    else if (fsWithGhayr) { block('pb', 'الأخت الشقيقة (عصبة مع البنات)'); block('ps', 'الأخت الشقيقة (عصبة مع البنات)'); }
    else if (c.fs >= 2 && !has('pb')) block('ps', 'الشقيقتين فأكثر (استكملتا الثلثين)');
  }
  // أبناء الإخوة والأعمام: يحجبهم كل عاصب أقرب، والجد، والأخت العاصبة مع الغير
  const psWithGhayr = alive('ps') && !has('pb') && femDesc && !maleDesc;
  const sisterAsaba = fsWithGhayr || psWithGhayr;
  for (let i = 0; i < ASABA_ORDER.length; i++) {
    const k = ASABA_ORDER[i]; if (!has(k) || blocked[k]) continue;
    // كل من بعده في الترتيب محجوب (مع مراعاة أن الجد لا يحجب الإخوة على قول الجمهور)
    for (let j = i + 1; j < ASABA_ORDER.length; j++) {
      const l = ASABA_ORDER[j];
      if (!has(l) || blocked[l]) continue;
      if (k === 'gf' && (l === 'fb' || l === 'pb') && gfMode === 'share') continue;
      if ((k === 'son' || k === 'ss') && (l === 'father' || l === 'gf')) continue; // الأب والجد يرثان بالفرض مع الفرع
      if (k === 'father' && l === 'gf') continue; // محجوب سابقاً
      blocked[l] = NAME[k];
    }
    if (!['son', 'ss', 'father', 'gf'].includes(k)) break;
  }
  if (sisterAsaba) ['fbs', 'pbs', 'fu', 'pu', 'fus', 'pus'].forEach(k => { if (has(k) && !blocked[k]) blocked[k] = 'الأخت العاصبة مع البنات'; });
  // الإخوة الأشقاء لا يحجبون إلا بما سبق؛ وابن الأخ يحجبه الإخوة لأب أيضاً (في الحلقة أعلاه)

  // ---------- أصحاب الفروض ----------
  const fard = {}; // key -> Fr (لكامل الفئة)
  const sibCount = c.fb + c.fs + c.pb + c.ps + c.ms; // يحجب الأم حجب نقصان ولو كانوا محجوبين
  if (has('husband')) { fard.husband = anyDesc ? F(1, 4) : F(1, 2); basis.husband = anyDesc ? 'الربع لوجود الفرع الوارث' : 'النصف لعدم الفرع الوارث'; }
  if (has('wife')) { fard.wife = anyDesc ? F(1, 8) : F(1, 4); basis.wife = (anyDesc ? 'الثمن لوجود الفرع الوارث' : 'الربع لعدم الفرع الوارث') + (c.wife > 1 ? ' — يشتركن فيه بالسوية' : ''); }
  const spouse = has('husband') ? 'husband' : has('wife') ? 'wife' : null;
  // العُمَريتان: زوج أو زوجة + أب + أم، بلا فرع وارث ولا جمع من الإخوة
  const umariyya = spouse && has('father') && has('mother') && !anyDesc && sibCount < 2;
  if (has('mother')) {
    if (anyDesc || sibCount >= 2) { fard.mother = F(1, 6); basis.mother = anyDesc ? 'السدس لوجود الفرع الوارث' : 'السدس لوجود جمع من الإخوة'; }
    else if (umariyya) { fard.mother = ONE.sub(fard[spouse]).mul(F(1, 3)); basis.mother = 'ثلث الباقي بعد فرض الزوج/الزوجة (المسألة العُمَرية)'; }
    else { fard.mother = F(1, 3); basis.mother = 'الثلث لعدم الفرع الوارث وعدم الجمع من الإخوة'; }
  }
  const grannies = ['gmM', 'gmF'].filter(alive);
  grannies.forEach(k => { fard[k] = F(1, 6).div(grannies.length); basis[k] = grannies.length > 1 ? 'تشترك الجدتان في السدس' : 'السدس'; });
  if (alive('ms')) { fard.ms = c.ms > 1 ? F(1, 3) : F(1, 6); basis.ms = c.ms > 1 ? 'الثلث يقتسمونه بالسوية (ذكرهم كأنثاهم)' : 'السدس للواحد'; }
  // البنات
  if (has('dau') && !has('son')) { fard.dau = c.dau > 1 ? F(2, 3) : F(1, 2); basis.dau = c.dau > 1 ? 'الثلثان للبنتين فأكثر' : 'النصف للواحدة'; }
  if (alive('sd') && !has('ss')) {
    if (has('dau')) { fard.sd = F(1, 6); basis.sd = 'السدس تكملة الثلثين مع البنت الواحدة'; }
    else { fard.sd = c.sd > 1 ? F(2, 3) : F(1, 2); basis.sd = c.sd > 1 ? 'الثلثان' : 'النصف'; }
  }
  // الأخوات (إن لم يُحجبن ولم يكنّ عصبة)
  const gfSharing = has('gf') && !has('father') && gfMode === 'share' && !maleDesc && (alive('fb') || alive('fs') || alive('pb') || alive('ps'));
  if (!gfSharing) {
    if (alive('fs') && !has('fb') && !fsWithGhayr) { fard.fs = c.fs > 1 ? F(2, 3) : F(1, 2); basis.fs = c.fs > 1 ? 'الثلثان' : 'النصف'; }
    if (alive('ps') && !has('pb') && !psWithGhayr && !(alive('fs') && fsWithGhayr)) {
      if (alive('fs') && c.fs === 1 && !has('fb')) { fard.ps = F(1, 6); basis.ps = 'السدس تكملة الثلثين مع الشقيقة'; }
      else if (!has('fs') || blocked.fs) { fard.ps = c.ps > 1 ? F(2, 3) : F(1, 2); basis.ps = c.ps > 1 ? 'الثلثان' : 'النصف'; }
    }
  }
  // الأب والجد
  const asc = has('father') ? 'father' : alive('gf') ? 'gf' : null;
  if (asc && anyDesc) { fard[asc] = F(1, 6); basis[asc] = maleDesc ? 'السدس فرضاً لوجود الفرع الوارث الذكر' : 'السدس فرضاً والباقي تعصيباً لوجود الفرع المؤنث'; }

  if (gfSharing) delete fard.gf; // نصيب الجد يُحسب بالأحظ أدناه

  // ---------- الأكدرية ----------
  const akdar = gfMode === 'share' && has('husband') && has('mother') && asc === 'gf' && !anyDesc
    && ((c.fs === 1 && !c.ps) || (c.ps === 1 && !c.fs)) && !c.fb && !c.pb && !c.ms && !has('wife') && !grannies.length;
  if (akdar) {
    const sis = c.fs ? 'fs' : 'ps';
    notes.push('المسألة الأكدرية: يُفرض للأخت النصف وللجد السدس وتعول إلى ٩، ثم يُجمع نصيباهما ويُقسم بينهما للذكر مثل حظ الأنثيين فتصح من ٢٧.');
    return finish({ husband: F(9, 27), mother: F(6, 27), gf: F(8, 27), [sis]: F(4, 27) }, { husband: 'النصف', mother: 'الثلث', gf: 'السدس ثم المقاسمة (الأكدرية)', [sis]: 'النصف ثم المقاسمة (الأكدرية)' }, { awl: true });
  }

  // ---------- العول ----------
  let fsum = sum(Object.values(fard));
  let awl = false;
  if (fsum.cmp(ONE) > 0) {
    awl = true;
    notes.push(`عالت المسألة: مجموع الفروض ${fsum} أكبر من الواحد، فتُنقص الأنصبة بالنسبة.`);
    for (const k in fard) fard[k] = fard[k].div(fsum);
    fsum = ONE;
  }
  let rest = ONE.sub(fsum);

  // ---------- الجد مع الإخوة على قول الجمهور (المقاسمة) ----------
  if (gfSharing) {
    const units = (b, s) => 2 * b + s;
    const allB = c.fb + c.pb, allS = c.fs + c.ps; // المعادّة: يُعدّ الإخوة لأب على الجد مع الأشقاء
    const others = Object.keys(fard).length > 0;
    const muq = rest.mul(2).div(units(allB, allS) + 2);
    const options = [['المقاسمة', muq], [others ? 'ثلث الباقي' : 'ثلث المال', others ? rest.div(3) : F(1, 3)]];
    if (others) options.push(['سدس المال', F(1, 6)]);
    let best = options[0]; for (const o of options) if (o[1].cmp(best[1]) > 0) best = o;
    let g = best[1];
    if (rest.cmp(g) < 0) { // لم يبق شيء: يُفرض له السدس بالعول
      g = F(1, 6); fard.gf = g; const s2 = sum(Object.values(fard)); for (const k in fard) fard[k] = fard[k].div(s2); awl = s2.cmp(ONE) > 0;
      rest = ZERO; basis.gf = 'السدس (ولو بالعول) ويسقط الإخوة';
      notes.push('لم يبق للإخوة شيء بعد فرض الجد.');
    } else {
      share.gf = (fard.gf || ZERO).add(g); delete fard.gf;
      basis.gf = `الأحظّ له: ${best[0]}`;
      rest = rest.sub(g);
      notes.push(`الجد مع الإخوة (قول الجمهور): يأخذ الأحظ من ${options.map(o => o[0]).join(' / ')}، والمختار له: ${best[0]}.`);
      // توزيع نصيب الإخوة
      const sibShare = rest;
      if (c.fb) splitAsaba(sibShare, { fb: [c.fb, 2], fs: [c.fs, 1] }, 'تعصيباً مع الجد (الإخوة لأب عُدّوا على الجد ثم سقطوا)');
      else if (c.fs) {
        const cap = c.fs > 1 ? F(2, 3) : F(1, 2);
        const fsTake = sibShare.cmp(cap) > 0 ? cap : sibShare;
        if (c.pb || c.ps) {
          share.fs = fsTake; basis.fs = 'تأخذ الشقيقة تمام فرضها من نصيب الإخوة (المعادّة)';
          const left = sibShare.sub(fsTake);
          if (!left.zero) splitAsaba(left, { pb: [c.pb, 2], ps: [c.ps, 1] }, 'الباقي بعد تمام فرض الشقيقة');
          else ['pb', 'ps'].forEach(k => { if (has(k)) blocked[k] = 'استغرقت الشقيقة نصيب الإخوة (المعادّة)'; });
        } else splitAsaba(sibShare, { fs: [c.fs, 1] }, 'تعصيباً مع الجد');
      } else splitAsaba(sibShare, { pb: [c.pb, 2], ps: [c.ps, 1] }, 'تعصيباً مع الجد');
      rest = ZERO;
    }
  }

  function splitAsaba(amount, groups, why) {
    const tot = Object.values(groups).reduce((a, [n, w]) => a + n * w, 0);
    if (!tot) return;
    for (const [k, [n, w]] of Object.entries(groups)) if (n) { share[k] = (share[k] || ZERO).add(amount.mul(F(n * w, tot))); basis[k] = (basis[k] ? basis[k] + ' + ' : '') + why; }
  }

  // ---------- العصبات ----------
  let asabaFound = false;
  if (rest.cmp(ZERO) > 0 && !gfSharing) {
    if (has('son')) { splitAsaba(rest, { son: [c.son, 2], dau: [c.dau, 1] }, c.dau ? 'تعصيباً بالغير: للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً'); asabaFound = true; }
    else if (alive('ss')) { splitAsaba(rest, { ss: [c.ss, 2], sd: [alive('sd') ? c.sd : 0, 1] }, alive('sd') && c.sd ? 'تعصيباً بالغير: للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً'); asabaFound = true; }
    else if (asc) { splitAsaba(rest, { [asc]: [1, 1] }, anyDesc ? 'الباقي تعصيباً' : 'الباقي تعصيباً (عصبة بالنفس)'); asabaFound = true; }
    else if (alive('fb')) { splitAsaba(rest, { fb: [c.fb, 2], fs: [c.fs, 1] }, c.fs ? 'تعصيباً بالغير مع الأخ الشقيق' : 'الباقي تعصيباً'); asabaFound = true; }
    else if (fsWithGhayr) { splitAsaba(rest, { fs: [c.fs, 1] }, 'عصبة مع الغير (مع البنات)'); asabaFound = true; }
    else if (alive('pb')) { splitAsaba(rest, { pb: [c.pb, 2], ps: [alive('ps') ? c.ps : 0, 1] }, alive('ps') && c.ps ? 'تعصيباً بالغير مع الأخ لأب' : 'الباقي تعصيباً'); asabaFound = true; }
    else if (psWithGhayr && !alive('fs')) { splitAsaba(rest, { ps: [c.ps, 1] }, 'عصبة مع الغير (مع البنات)'); asabaFound = true; }
    else for (const k of ['fbs', 'pbs', 'fu', 'pu', 'fus', 'pus']) if (alive(k)) { splitAsaba(rest, { [k]: [c[k], 1] }, 'الباقي تعصيباً'); asabaFound = true; break; }
  }
  if (asabaFound || gfSharing) rest = ZERO;
  // الأخ الشقيق في المشرَّكة (الحمارية): يسقط عند الحنابلة والحنفية
  if (has('husband') && (has('mother') || grannies.length) && alive('ms') && c.ms >= 2 && alive('fb') && !share.fb) {
    blocked.fb = 'استغراق الفروض (المسألة المشرَّكة: لا يُشرَّك الأشقاء مع الإخوة لأم عند الحنابلة والحنفية؛ ويُشرَّكون عند المالكية والشافعية)';
  }

  // ---------- الرد ----------
  let radd = false, unallocated = ZERO;
  if (rest.cmp(ZERO) > 0) {
    const elig = Object.keys(fard).filter(k => k !== 'husband' && k !== 'wife');
    if (elig.length) {
      radd = true;
      const base = sum(elig.map(k => fard[k]));
      const total = rest.add(base);
      elig.forEach(k => { fard[k] = fard[k].mul(total).div(base); basis[k] += ' + الردّ'; });
      notes.push('الردّ: بقي فائض بلا عاصب فرُدّ على أصحاب الفروض بنسبة فروضهم، ولا يُرد على الزوجين (مذهب الحنابلة والجمهور).');
    } else {
      unallocated = rest;
      notes.push('بقي فائض لا عاصب له ولا صاحب فرض يُرد عليه: يُعطى لذوي الأرحام إن وُجدوا (كالخال والعمة وأولاد البنات)، وعند عدمهم يُرد على الزوج/الزوجة عند بعض أهل العلم أو يكون لبيت المال. هذه الحالة تحتاج إلى مراجعة المحكمة أو أهل العلم.');
    }
  }
  return finish({ ...fard, ...mergeShares() }, basis, { awl, radd, unallocated });

  function mergeShares() { const o = {}; for (const k in share) o[k] = (fard[k] || ZERO).add(share[k]); return o; }

  function finish(parts, basisMap, { awl: aw = false, radd: rd = false, unallocated: un = ZERO } = {}) {
    // أصل المسألة وتصحيحها على عدد الرؤوس
    const keys = Object.keys(parts).filter(k => !parts[k].zero);
    let base = 1; keys.forEach(k => { base = lcm(base, parts[k].d); });
    if (!un.zero) base = lcm(base, un.d);
    let corr = base;
    keys.forEach(k => { const heads = c[k] || 1; const s = parts[k].mul(base).v; if (s % heads) { const g = gcd(Math.round(s), heads); corr = lcm(corr, base * heads / g); } });
    const rows = [];
    for (const [k, , , g] of HEIRS) {
      if (!c[k]) continue;
      const p = parts[k];
      if (p && !p.zero) rows.push({ k, name: NAME[k], count: c[k], gender: g, share: p, each: p.div(c[k]), sihham: p.mul(corr).v, basis: basisMap[k] || '' });
      else rows.push({ k, name: NAME[k], count: c[k], gender: g, share: ZERO, each: ZERO, sihham: 0, blocked: blocked[k] || (rest.zero ? 'لم يبق له شيء بعد الفروض' : 'لا يرث في هذه الحال'), basis: '' });
    }
    return { rows, base: corr, notes, awl: aw, radd: rd, unallocated: un };
  }
}
