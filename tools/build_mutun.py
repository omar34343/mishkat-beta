#!/usr/bin/env python3
"""
مشكاة الهدى — بناء المتون المشكولة مع مسارات الصوت
المصادر:
  - تحفة الأطفال والمقدمة الجزرية (مشكولتان): بيانات موقع «محراب العلم» mehrabalilm.github.io
  - الشاطبية (1173 بيتاً مشكولة): hanizeidan-svg/qiraat ← me7me7/Shatibiya
  - الطحاوية والأصول الثلاثة: ضبط بالشكل في tools/mutun-src/*.txt، والآيات تُضبط آلياً من نص المصحف
الاستخدام: python3 tools/build_mutun.py <voc_dir>
"""
import json, os, re, sys
from urllib.parse import quote

VOC = sys.argv[1]
ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'data', 'mutun')
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
ARC = 'https://archive.org/download/'
arc = lambda item, f: ARC + item + '/' + quote(f)
DIA = re.compile(r'[\u064B-\u0652\u0670]')

def clean(s):
    s = s.replace('\u0640', '')            # التطويل
    return re.sub(r'\s+', ' ', s).strip()

def norm(s):
    s = re.sub(r'[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]', '', s)
    s = re.sub('[إأآٱا]', 'ا', s).replace('ى', 'ي').replace('ؤ', 'و').replace('ئ', 'ي').replace('ة', 'ه').replace('ء', '')
    return re.sub(r'[^\u0621-\u064A ]', ' ', s).split()

def w(name, obj):
    p = os.path.join(OUT, name)
    open(p, 'w', encoding='utf-8').write(J(obj))
    print(name, os.path.getsize(p) // 1024, 'KB')

M = json.load(open(f'{VOC}/matn.json', encoding='utf-8'))
C = json.load(open(f'{VOC}/content.json', encoding='utf-8'))
JAZ_ITEM = '20230912_202309'

def poem_sections(verses, chapters):
    secs = []
    for ch in chapters:
        a, b = ch['range']
        secs.append({'title': ch['title'], 'verses': [[clean(v['h'][0]), clean(v['h'][1])] for v in verses if a <= v['n'] <= b]})
    return secs

# ---------- تحفة الأطفال ----------
tuhfa = {
    'id': 'tuhfa', 'title': 'تحفة الأطفال', 'full': 'تحفة الأطفال والغلمان في تجويد القرآن (الجمزورية)',
    'author': 'الشيخ سليمان بن حسين الجمزوري', 'field': 'التجويد', 'kind': 'poem',
    'sections': poem_sections(M['tuhfa'], C['tuhfa_lessons']),
    'source': 'نص مضبوط بالشكل (محراب العلم)',
    'audio': [
        {'reader': 'الشيخ سعد الغامدي', 'tracks': [{'t': 'المتن كاملاً', 'u': arc('20230827_20230827_1808', '1  متن تحفة الأطفال بصوت الشيخ سعد الغامدي.mp3'), 'sec': None}]},
        {'reader': 'الشيخ علي المالكي', 'tracks': [{'t': 'المتن كاملاً', 'u': arc('ali_almalikey_libya_hotmail_20150724_0400', 'تحفة الأطفال.mp3'), 'sec': None}]},
    ],
}

# ---------- المقدمة الجزرية ----------
jch = C['jaz_chapters']
ayman = ['المقدمة', 'مقدمة المنظومة', 'باب مخارج الحروف', 'باب الصفات', 'باب التجويد', 'باب التفخيم والترقيق', 'باب الراءات',
         'باب اللامات', 'باب الضاد والظاء', 'باب التحذيرات', 'باب الميم والنون المشددتين والميم الساكنة', 'باب حكم التنوين والنون الساكنة',
         'باب المد والقصر', 'باب معرفة الوقوف', 'باب المقطوع والموصول وحكم التاء', 'باب التاءات', 'باب همز الوصل', 'الخاتمة']
# ربط مقاطع الشيخ أيمن سويد بأبواب النص (فهرس الباب لكل مقطع)
ayman_sec = [0, 0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18]
ghamdi = []
seen = set()
for i, ch in enumerate(jch):
    for k in ('audio', 'audio2'):
        f = ch.get(k)
        if f and f not in seen and not f.startswith('000'):
            seen.add(f); ghamdi.append({'t': ch['title'] + ' (مكرر للحفظ)', 'u': arc(JAZ_ITEM, f), 'sec': i})
jaz = {
    'id': 'jazariyya', 'title': 'المقدمة الجزرية', 'full': 'المقدمة فيما يجب على قارئ القرآن أن يعلمه',
    'author': 'الإمام محمد بن محمد بن الجزري (ت 833هـ)', 'field': 'التجويد', 'kind': 'poem',
    'sections': poem_sections(M['jaz'], jch),
    'source': 'نص مضبوط بالشكل بتحقيق د. غانم قدوري الحمد (محراب العلم)',
    'audio': [
        {'reader': 'د. أيمن رشدي سويد', 'tracks': [{'t': t, 'u': arc('Mokadima_Jazaria_uP_bY_mUSLEm', f'{i + 1:02d}_uP_bY_mUSLEm.mp3'), 'sec': ayman_sec[i]} for i, t in enumerate(ayman)]},
        {'reader': 'الشيخ سعد الغامدي', 'tracks': [{'t': 'المتن كاملاً', 'u': arc(JAZ_ITEM, '000  1  متن الجزرية بصوت الشيخ سعد الغامدي.mp3'), 'sec': None}] + ghamdi},
    ],
}

# ---------- الشاطبية ----------
S = json.load(open(f'{VOC}/shat.json', encoding='utf-8'))
secs, idx = [], {}
for v in S:
    if v['bab'] not in idx:
        idx[v['bab']] = len(secs); secs.append({'title': v['bab'], 'verses': []})
    secs[idx[v['bab']]]['verses'].append([clean(v['sadr']), clean(v['ajz'])])
sufi_titles = ['المقدمة', 'باب الاستعاذة', 'باب البسملة', 'سورة أم القرآن', 'باب الإدغام الكبير', 'باب إدغام الحرفين المتقاربين في كلمة وفي كلمتين',
    'باب هاء الكناية', 'باب المد والقصر', 'باب الهمزتين من كلمة', 'باب الهمزتين من كلمتين', 'باب الهمز المفرد', 'باب نقل حركة الهمزة إلى الساكن قبلها',
    'باب وقف حمزة وهشام على الهمز', 'باب الإظهار والإدغام', 'ذكر ذال إذ', 'ذكر دال قد', 'ذكر تاء التأنيث', 'ذكر لام هل وبل',
    'باب اتفاقهم في إدغام إذ وقد وتاء التأنيث وهل', 'باب حروف قربت مخارجها', 'باب أحكام النون الساكنة والتنوين', 'باب الفتح والإمالة وبين اللفظين',
    'باب مذهب الكسائي في إمالة هاء التأنيث في الوقف', 'باب مذاهبهم في الراءات', 'باب اللامات', 'باب الوقف على أواخر الكلم', 'باب الوقف على مرسوم الخط',
    'باب مذاهبهم في ياءات الإضافة', 'باب ياءات الزوائد', 'فرش الحروف: سورة البقرة', 'سورة آل عمران', 'سورة النساء', 'سورة المائدة', 'سورة الأنعام',
    'سورة الأعراف', 'سورة الأنفال', 'سورة التوبة', 'سورة يونس', 'سورة هود', 'سورة يوسف', 'سورة الرعد', 'سورة إبراهيم', 'سورة الحجر', 'سورة النحل',
    'سورة الإسراء', 'سورة الكهف', 'سورة مريم', 'سورة طه', 'سورة الأنبياء', 'سورة الحج', 'سورة المؤمنون', 'سورة النور', 'سورة الفرقان', 'سورة الشعراء',
    'سورة النمل', 'سورة القصص', 'سورة العنكبوت', 'من سورة الروم إلى سورة سبأ', 'سورة سبأ وفاطر', 'سورة يس', 'سورة الصافات', 'سورة ص', 'سورة الزمر',
    'سورة المؤمن', 'سورة فصلت', 'سورة الشورى والزخرف والدخان', 'سورة الشريعة والأحقاف', 'من سورة محمد إلى سورة الرحمن', 'سورة الرحمن',
    'سورتا الواقعة والحديد', 'من سورة المجادلة إلى سورة ن', 'من سورة ن إلى سورة القيامة', 'من سورة القيامة إلى سورة النبأ', 'من سورة النبأ إلى سورة العلق',
    'من سورة العلق إلى آخر القرآن', 'باب التكبير', 'باب مخارج الحروف وصفاتها']
assert len(sufi_titles) == 77
# المصدر النصي يضم «سورة النمل» إلى باب الشعراء، فالمقطع 55 يتبع الباب 54
sufi_sec = [i if i < 54 else (53 if i == 54 else i - 1) for i in range(77)]
assert len(secs) == 76, len(secs)
shat = {
    'id': 'shatibiyya', 'title': 'الشاطبية', 'full': 'حرز الأماني ووجه التهاني في القراءات السبع',
    'author': 'الإمام القاسم بن فيره الشاطبي (ت 590هـ)', 'field': 'القراءات', 'kind': 'poem', 'sections': secs,
    'source': 'نص مضبوط بالشكل كاملاً (me7me7/Shatibiya عبر hanizeidan-svg/qiraat)',
    'audio': [
        {'reader': 'الشيخ عبد الرشيد صوفي', 'tracks': [{'t': t, 'u': arc('Herz_Al_Ameni_uP_bY_mUSLEm', f'{i + 1:03d}_uP_bY_mUSLEm.mp3'), 'sec': sufi_sec[i]} for i, t in enumerate(sufi_titles)]},
        {'reader': 'الشيخ مشاري راشد العفاسي', 'tracks': [{'t': 'المتن كاملاً (3 ساعات و24 دقيقة)', 'u': arc('mtn-al-shatebiya_202212', 'mtn-al-shatebiya.mp3'), 'sec': None}]},
    ],
}

# ---------- ضبط الآيات آلياً في المتون النثرية ----------
simple = json.load(open(os.path.join(ROOT, 'data/quran/simple.json'), encoding='utf-8'))
TOK, NT = [], []
for s, sura in enumerate(simple):
    for a, ay in enumerate(sura):
        if s > 0 and a == 0:  # أول آية في غير الفاتحة تبدأ بالبسملة في هذا النص
            ay = ay.replace('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ', '', 1) if not (s == 0) else ay
        for wd in ay.split():
            n = norm(wd)
            if not n: continue
            TOK.append(wd); NT.append(n[0])
first = {}
for i, n in enumerate(NT): first.setdefault(n, []).append(i)

def lev(a, b):
    if abs(len(a) - len(b)) > 1: return 9
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (ca != cb))
    return d[-1]
eq = lambda x, y: x == y or (len(x) > 3 and lev(x, y) <= 1)

missed = []
def vocalize_quote(q):
    if len(DIA.findall(q)) > len(q) * 0.2: return q  # مشكولة أصلاً
    qt = norm(q)
    if not qt: return q
    best = (None, -1)
    starts = set(first.get(qt[0], [])) | set(i - 1 for i in first.get(qt[1], [])) if len(qt) > 1 else set(first.get(qt[0], []))
    for st in starts:
        if st < 0: continue
        k = sum(1 for i, t in enumerate(qt) if st + i < len(NT) and eq(t, NT[st + i]))
        if k > best[1]: best = (st, k)
        if k == len(qt): break
    if best[0] is not None and best[1] >= len(qt) - max(1, len(qt) // 8):
        return ' '.join(TOK[best[0]:best[0] + len(qt)])
    missed.append(q); return q

def prose(name):
    paras = []
    for line in open(os.path.join(ROOT, 'tools/mutun-src', name + '.txt'), encoding='utf-8'):
        line = line.strip()
        if not line: continue
        line = re.sub(r'﴿([^﴾]+)﴾', lambda m: '﴿' + vocalize_quote(m.group(1).strip()) + '﴾', line)
        paras.append(line)
    return paras

AL = 'https://www.alukah.net/Content/Download.aspx?format=mp3&MType=4&FileID='
tah = {'id': 'tahawiyya', 'title': 'العقيدة الطحاوية', 'full': 'متن العقيدة الطحاوية', 'author': 'الإمام أبو جعفر الطحاوي (ت 321هـ)',
       'field': 'العقيدة', 'kind': 'prose', 'paras': prose('tahawiyya'),
       'source': 'نص الشيخ الألباني (المكتب الإسلامي) — ضُبط بالشكل في مشكاة الهدى، والآيات من نص المصحف',
       'audio': [{'reader': 'الشيخ سليمان بن محمد الشويهي', 'tracks': [{'t': f'الجزء {i + 1}', 'u': AL + str(3445 + i), 'sec': None} for i in range(5)]}]}
usul = {'id': 'usul', 'title': 'الأصول الثلاثة', 'full': 'ثلاثة الأصول وأدلتها', 'author': 'الشيخ محمد بن عبد الوهاب (ت 1206هـ)',
        'field': 'العقيدة', 'kind': 'prose', 'paras': prose('usul'),
        'source': 'ضُبط بالشكل في مشكاة الهدى، والآيات من نص المصحف',
        'audio': [{'reader': 'الشيخ سليمان بن محمد الشويهي', 'tracks': [{'t': 'المتن كاملاً', 'u': AL + '3452', 'sec': None}]}]}

index = []
for m in (jaz, tuhfa, shat, tah, usul):
    m['count'] = sum(len(s['verses']) for s in m['sections']) if m['kind'] == 'poem' else len(m['paras'])
    w(m['id'] + '.json', m)
    index.append({k: m[k] for k in ('id', 'title', 'full', 'author', 'field', 'kind', 'count', 'source')} | {'readers': [a['reader'] for a in m['audio']]})
index.append({'id': 'nawawi40', 'title': 'الأربعون النووية', 'full': 'الأربعون حديثاً النووية', 'author': 'الإمام يحيى بن شرف النووي (ت 676هـ)',
              'field': 'الحديث', 'kind': 'hadith', 'count': 42, 'source': 'fawazahmed0/hadith-api', 'readers': []})
w('index.json', index)
print('quotes not matched:', len(missed)); [print('  -', q[:70]) for q in missed]
