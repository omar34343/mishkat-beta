#!/usr/bin/env python3
"""
يبني فهرس الجذور القرآنية لمحرك «العلاقات القرآنية» من ملف الصرف (Quranic Arabic Corpus عبر mustafa0x/quran-morphology).
الاستخدام: python3 tools/build_quranmap.py <quran-morphology.txt>
الإخراج: data/quran/roots.json
  {
    "roots": { "صبر": [ayahIndex, ...] },          # أرقام الآيات (0..6235) مرتبة بلا تكرار
    "forms": { "صبر": ["ٱلصَّبْرِ", ...] },          # أشهر الصيغ الواردة (للعرض)
    "lex":   { "الصبر": "صبر", ... },                # الكلمة المطبّعة ← الجذر (للبحث بأي صيغة)
    "lem":   { "صبر": ["صَبْر", "صابِر", ...] }       # اللُّمَات (المشتقات) لكل جذر
  }
"""
import json, re, sys, collections, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta = json.load(open(os.path.join(ROOT, 'data/quran/meta.json')))
uth = json.load(open(os.path.join(ROOT, 'data/quran/uthmani.json')))
simple = json.load(open(os.path.join(ROOT, 'data/quran/simple.json')))
offs, n = [], 0
for s in meta['surahs']: offs.append(n); n += s['ayahs']

DIAC = re.compile('[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]')
def norm(w):
    w = DIAC.sub('', w)
    w = re.sub('[إأآٱا]', 'ا', w).replace('ى', 'ي').replace('ؤ', 'و').replace('ئ', 'ي').replace('ة', 'ه')
    return re.sub('[^\u0621-\u064A]', '', w)

word_root = {}          # (s,a,w) -> root
word_lem = {}
word_form = collections.defaultdict(str)  # (s,a,w) -> نص الكلمة في المدونة (للتحقق من المحاذاة)
for line in open(sys.argv[1], encoding='utf-8'):
    p = line.rstrip('\n').split('\t')
    if len(p) < 4: continue
    s, a, w, _ = map(int, p[0].split(':'))
    word_form[(s, a, w)] += p[1]
    m = re.search(r'ROOT:([^|]+)', p[3]); l = re.search(r'LEM:([^|]+)', p[3])
    if m: word_root[(s, a, w)] = m.group(1)
    if m and l: word_lem[(s, a, w)] = l.group(1)

noroot = set()   # كلمات وردت بلا جذر (أعلام وأدوات) فلا تُنسب لجذر عبر التجريد
for s_ in range(114):
    for a_ in range(len(uth[s_])):
        for w_, x in enumerate(uth[s_][a_].split(), 1):
            if (s_ + 1, a_ + 1, w_) not in word_root: noroot.add(norm(x)); noroot.add(re.sub('^(?:[وف])?(?:[بلك])?(?:ال)?', '', norm(x)))
def lev(a, b):
    if abs(len(a) - len(b)) > 3: return 9
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p_, d[0] = d[0], i
        for j, y in enumerate(b, 1): p_, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p_ + (x != y))
    return d[-1]
def aligned(s, a, w, uw):
    f = word_form.get((s, a, w))
    return bool(f) and lev(norm(f.replace('\u0670', 'ا')), norm(uw.replace('\u0670', 'ا'))) <= 2
skipped = 0
roots = collections.defaultdict(set); forms = collections.defaultdict(collections.Counter)
lemIdx = collections.defaultdict(set); lexLem = collections.defaultdict(collections.Counter); lemRoot = {}
lex = collections.defaultdict(collections.Counter); lem = collections.defaultdict(collections.Counter)
mismatch = 0
for (s, a, w), r in word_root.items():
    idx = offs[s - 1] + a - 1
    roots[r].add(idx)
    words = uth[s - 1][a - 1].split()
    if w - 1 < len(words) and not aligned(s, a, w, words[w - 1]): skipped += 1
    elif w - 1 < len(words):
        uw = words[w - 1].replace('\u200f', ''); forms[r][uw] += 1 if len(norm(uw)) > 1 else 0; lex[norm(uw)][r] += 1
        lex[norm(uw.replace('\u0670', 'ا'))][r] += 1
    else: mismatch += 1
    if (s, a, w) in word_lem:
        L = word_lem[(s, a, w)]; lem[r][L] += 1; lemIdx[L].add(idx); lemRoot[L] = r
        if w - 1 < len(words) and aligned(s, a, w, words[w - 1]):
            lexLem[norm(words[w - 1])][L] += 1; lexLem[norm(words[w - 1].replace('\u0670', 'ا'))][L] += 1
# الصيغ الإملائية من النص البسيط: نربطها بالجذر إذا تطابق عدد الكلمات في الآية
for s in range(114):
    for a in range(len(uth[s])):
        sw, uw = simple[s][a].split(), uth[s][a].split()
        if len(sw) != len(uw): continue
        for w, x in enumerate(sw, 1):
            r = word_root.get((s + 1, a + 1, w))
            if r and aligned(s + 1, a + 1, w, uw[w - 1]) and lev(norm(x), norm(uw[w - 1].replace('\u0670', 'ا'))) <= 2: lex[norm(x)][r] += 1
# صيغ مجرّدة من السوابق (و، ف، ب، ل، ك، ال) ومُعرّفة بـ«ال» ليجد البحثُ «الصبر» و«التقوى» ونحوهما
PRE = re.compile('^(?:[وف])?(?:[بلك])?(?:ال)?')
extra = collections.defaultdict(collections.Counter)
for k, c in list(lex.items()):
    core = PRE.sub('', k)
    if len(core) >= 2:
        for v in (core, 'ال' + core):
            for r, cnt in c.items(): extra[v][r] += cnt
for k, c in extra.items():
    if k in noroot and k not in lex: continue
    for r, cnt in c.items(): lex[k][r] += cnt * 0.5
extraL = collections.defaultdict(collections.Counter)
for k, c in list(lexLem.items()):
    core = PRE.sub('', k)
    if len(core) >= 2:
        for v in (core, 'ال' + core):
            if v in noroot and v not in lexLem: continue
            for L, cnt in c.items(): extraL[v][L] += cnt
for k, c in extraL.items():
    for L, cnt in c.items(): lexLem[k][L] += cnt * 0.5
out = {
  'roots': {r: sorted(v) for r, v in roots.items()},
  'forms': {r: [f for f, _ in c.most_common(6)] for r, c in forms.items()},
  'lex': {k: c.most_common(1)[0][0] for k, c in lex.items() if k},
  'lem': {r: [f for f, _ in c.most_common(8)] for r, c in lem.items()},
  # اللُّمَة (الصيغة المعجمية) لتمييز «صَدَقَة» عن «صِدْق» داخل الجذر الواحد
  'lemIdx': {L: sorted(v) for L, v in lemIdx.items() if len(lem[lemRoot[L]]) > 1},
  'lexLem': {k: c.most_common(1)[0][0] for k, c in lexLem.items() if k and len(lem[lemRoot[c.most_common(1)[0][0]]]) > 1},
  'lemRoot': {L: r for L, r in lemRoot.items() if len(lem[r]) > 1},
}
json.dump(out, open(os.path.join(ROOT, 'data/quran/roots.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('misaligned words skipped', skipped)
print('roots', len(out['roots']), 'lex', len(out['lex']), 'word mismatches', mismatch,
      'KB', os.path.getsize(os.path.join(ROOT, 'data/quran/roots.json')) // 1024)
