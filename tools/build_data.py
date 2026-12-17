#!/usr/bin/env python3
"""
مشكاة الهدى — سكربت بناء البيانات
يحوّل المصادر الموثّقة (المحمّلة في مجلد raw/) إلى ملفات JSON مضغوطة داخل data/.

المصادر:
  - نص المصحف (رسم عثماني، حفص) ونسخة إملائية للمطابقة الصوتية: fawazahmed0/quran-api
    (أصل النص: مجمع الملك فهد / تنزيل)
  - بيانات صفحات المصحف سطراً سطراً (طبعة المدينة 1441هـ، QCF4): حزمة quran-qcf4 (MIT للبيانات)
  - التفسير الميسر (مجمع الملك فهد): spa5k/tafsir_api
  - حصن المسلم بالمراجع: osamayy/azkar-db
  - الأربعون النووية (عربي/إنجليزي/فرنسي/تركي/بنغالي): fawazahmed0/hadith-api
  - المتون: مستودع OpenITI (منقول عن المكتبة الشاملة)
الاستخدام:
  python3 tools/build_data.py <raw_dir> <qcf4_package_dir>
"""
import json, os, re, sys

RAW, QCF = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))

def w(path, obj):
    p = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(J(obj))
    print(f'{path}: {os.path.getsize(p)//1024} KB')

# ---------- 1) فهرس السور والآيات ----------
info = json.load(open(f'{RAW}/info.json'))
surahs = []
for c in info['chapters']:
    vs = c['verses']
    surahs.append({
        'n': c['chapter'], 'ar': re.sub(r'^سُوْرَةُ\s*', '', c['arabicname']).strip(),
        'en': c['name'], 'tr': c['englishname'], 'type': 'm' if c['revelation'] == 'Mecca' else 'd',
        'ayahs': len(vs), 'page': vs[0]['page'], 'juz': vs[0]['juz'],
        'sajda': [v['verse'] for v in vs if v['sajda']]
    })
# بداية كل جزء (سورة:آية) وصفحته
juz_start = {}
for c in info['chapters']:
    for v in c['verses']:
        juz_start.setdefault(v['juz'], [c['chapter'], v['verse'], v['page']])
meta = {'surahs': surahs, 'juz': [juz_start[i] for i in range(1, 31)]}

# ---------- 2) نصوص المصحف ----------
def load_text(name):
    q = json.load(open(f'{RAW}/{name}.json'))['quran']
    out = [[] for _ in range(114)]
    for v in q:
        out[v['chapter'] - 1].append(v['text'])
    return out
uth = load_text('ara-quranuthmanihaf')
simple = load_text('ara-quransimple')
# صفحة/جزء/حزب لكل آية: [page, juz]
pj = [[[v['page'], v['juz']] for v in c['verses']] for c in info['chapters']]
w('quran/meta.json', meta)
w('quran/uthmani.json', uth)
w('quran/simple.json', simple)
w('quran/pagejuz.json', pj)

# ---------- 3) صفحات المصحف سطراً سطراً (QCF4) ----------
pages = []
for i in range(1, 605):
    d = json.load(open(f'{QCF}/pages/{i:03d}.json'))
    lines = []
    for ln in d['lines']:
        ws = []
        for x in ln['words']:
            t = x['type']
            if t in ('word', 'end'):
                s, a = x['verse_key'].split(':')
                ws.append([0 if t == 'word' else 1, x['char'], int(s), int(a)])
            elif t == 'surah_header':
                ws.append([2, x['char'], x['sura']])
            elif t == 'bismillah':
                ws.append([3, x['char'], x['font']])
            else:
                ws.append([4, x['char'], x.get('font', d['font'])])
        lines.append([ln['line'], ws])
    pages.append({'f': d['font'], 'l': lines})
w('quran/mushaf-pages.json', pages)

# ---------- 4) التفسير الميسر (للعمل دون اتصال) ----------
mu = []
for s in range(1, 115):
    arr = json.load(open(f'{RAW}/muyassar/{s}.json'))
    arr = sorted(arr, key=lambda x: x.get('ayah', 0))
    mu.append([x['text'].strip() for x in arr])
w('quran/tafsir-muyassar.json', mu)

# ---------- 5) فهرس ترجمات معاني القرآن ----------
eds = json.load(open(f'{RAW}/qeditions.json'))
cat = {}
for k, v in eds.items():
    if v['language'] == 'Arabic' and 'tafseer' not in v['name'] and 'jalal' not in v['name']:
        continue
    cat.setdefault(v['language'], []).append({'id': v['name'], 'by': v['author'], 'dir': v['direction']})
w('quran/translations.json', cat)

# ---------- 6) الأذكار (حصن المسلم) ----------
az = json.load(open(f'{RAW}/azkar.json'))
groups = {}
order = []
for r in az['rows']:
    cat_, zekr, desc, count, ref = r[0].strip(), r[1], r[2], r[3], r[4]
    if cat_ not in groups:
        groups[cat_] = []
        order.append(cat_)
    try:
        cnt = int(count) if count not in (None, '') else 1
    except Exception:
        cnt = 1
    groups[cat_].append({'t': zekr.strip(), 'd': (desc or '').strip(), 'c': max(cnt, 1), 'r': (ref or '').strip()})
w('azkar.json', [{'cat': c, 'items': groups[c]} for c in order])

# ---------- 7) الأربعون النووية ----------
def nawawi(lang):
    d = json.load(open(f'{RAW}/{lang}-nawawi.json'))
    return {h['hadithnumber']: h['text'].strip() for h in d['hadiths'] if h['hadithnumber']}
ar = nawawi('ara')
tr = {l: nawawi(l) for l in ('eng', 'fra', 'tur', 'ben')}
items = []
for n in sorted(ar):
    txt = ar[n]
    m = re.search(r'(رواه|رَوَاهُ|أخرجه|حديث حسن|حَدِيثٌ حَسَنٌ)[\s\S]*$', txt)
    items.append({'n': n, 'ar': txt, 'takhrij': m.group(0).strip() if m else '',
                  'tr': {k: v.get(n, '') for k, v in tr.items()}})
w('hadith/nawawi.json', items)

# ---------- 8) المتون ----------
def clean(s):
    s = re.sub(r'PageV\d+P\d+', '', s)
    s = re.sub(r'~~', ' ', s)
    s = re.sub(r'\bms\d+\b', '', s)
    s = re.sub(r'\(\d+\)', '', s)
    return re.sub(r'\s+', ' ', s).strip()

def poem(path, skip_until=None):
    """يحوّل نص OpenITI المنظوم إلى أقسام وأبيات [صدر، عجز]"""
    sections, cur = [], None
    started = skip_until is None
    for raw in open(path, encoding='utf-8'):
        line = raw.rstrip('\n')
        if '#META#' in line:
            continue
        if line.startswith('###'):
            title = clean(re.sub(r'^###\s*[|$]+\s*', '', line))
            title = re.sub(r'^\$?\s*\d+\s*-\s*', '', title)
            if title:
                cur = {'title': title, 'verses': []}
                sections.append(cur)
            continue
        if ' ... ' in line:
            started = True
            body = clean(line.lstrip('# '))
            a, b = [clean(x) for x in body.split(' ... ', 1)]
            if cur is None:
                cur = {'title': '', 'verses': []}
                sections.append(cur)
            cur['verses'].append([a, b])
    return [s for s in sections if s['verses']]

def prose(path, start_pat=None):
    paras, buf, started = [], [], start_pat is None
    for raw in open(path, encoding='utf-8'):
        if '#META#' in raw or raw.startswith('######'):
            continue
        line = raw.rstrip('\n')
        if not started and start_pat and re.search(start_pat, line):
            started = True
        if not started:
            continue
        if line.startswith('~~'):
            buf.append(line[2:])
        elif line.startswith('#'):
            if buf:
                paras.append(clean(' '.join(buf)))
            buf = [re.sub(r'^#+\s*[|$]?\s*', '', line)]
    if buf:
        paras.append(clean(' '.join(buf)))
    out = []
    for p in paras:
        p = p.replace('@QB@', '﴿').replace('@QE@', '﴾').replace('^ (', '﴿').replace(') ^', '﴾')
        out += [x.strip(' |') for x in p.split(' | ')]
    return [p for p in out if p and len(p) > 1 and not re.fullmatch(r'\d+', p)]

M = f'{RAW}/mutun'
src = 'المكتبة الشاملة عبر مستودع OpenITI'
mutun = [
    {'id': 'jazariyya', 'title': 'المقدمة الجزرية', 'full': 'المقدمة فيما يجب على قارئ القرآن أن يعلمه',
     'author': 'الإمام محمد بن محمد بن الجزري (ت 833هـ)', 'field': 'التجويد', 'kind': 'poem',
     'sections': poem(f'{M}/jazariyya.txt'), 'source': src},
    {'id': 'tuhfa', 'title': 'تحفة الأطفال', 'full': 'تحفة الأطفال والغلمان في تجويد القرآن (الجمزورية)',
     'author': 'الشيخ سليمان الجمزوري (ق 12هـ)', 'field': 'التجويد', 'kind': 'poem',
     'sections': poem(f'{M}/tuhfa.txt'), 'source': src},
    {'id': 'shatibiyya', 'title': 'الشاطبية', 'full': 'حرز الأماني ووجه التهاني في القراءات السبع',
     'author': 'الإمام القاسم بن فيره الشاطبي (ت 590هـ)', 'field': 'القراءات', 'kind': 'poem',
     'sections': poem(f'{M}/shatibiyya.txt'), 'source': src},
    {'id': 'tahawiyya', 'title': 'العقيدة الطحاوية', 'full': 'متن العقيدة الطحاوية',
     'author': 'الإمام أبو جعفر الطحاوي (ت 321هـ)', 'field': 'العقيدة', 'kind': 'prose',
     'paras': prose(f'{M}/tahawiyya.txt', r'بسم الله'), 'source': src},
    {'id': 'usul', 'title': 'الأصول الثلاثة', 'full': 'ثلاثة الأصول وأدلتها',
     'author': 'الشيخ محمد بن عبد الوهاب (ت 1206هـ)', 'field': 'العقيدة', 'kind': 'prose',
     'paras': prose(f'{M}/usul.txt', r'بسم الله الرحمن الرحيم'), 'source': src},
]
index = []
for m in mutun:
    if m['kind'] == 'poem':
        m['count'] = sum(len(s['verses']) for s in m['sections'])
    else:
        m['count'] = len(m['paras'])
    w(f"mutun/{m['id']}.json", m)
    index.append({k: m[k] for k in ('id', 'title', 'full', 'author', 'field', 'kind', 'count', 'source')})
index.append({'id': 'nawawi40', 'title': 'الأربعون النووية', 'full': 'الأربعون حديثاً النووية',
              'author': 'الإمام يحيى بن شرف النووي (ت 676هـ)', 'field': 'الحديث', 'kind': 'hadith',
              'count': len(items), 'source': 'fawazahmed0/hadith-api'})
w('mutun/index.json', index)
print('done')
