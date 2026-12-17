#!/usr/bin/env python3
"""
مشكاة الهدى — بناء مكتبة الأحاديث للبحث
المصدر: fawazahmed0/hadith-api (النصوص العربية المشكولة + أحكام المحدّثين)
الإخراج: data/hadith/<collection>.json = [[رقم، النص، الحكم]]
الاستخدام: python3 tools/build_hadith.py <dir_with_ara_json>
"""
import json, os, re, sys

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'hadith')
BOOKS = [  # المعرّف، الاسم، الحكم الافتراضي
    ('bukhari', 'صحيح البخاري', 'صحيح'), ('muslim', 'صحيح مسلم', 'صحيح'), ('abudawud', 'سنن أبي داود', None),
    ('tirmidhi', 'جامع الترمذي', None), ('nasai', 'سنن النسائي', None), ('ibnmajah', 'سنن ابن ماجه', None),
    ('malik', 'موطأ مالك', None), ('qudsi', 'الأحاديث القدسية الأربعون', None),
]
G = {'sahih': 'صحيح', 'hasan': 'حسن', 'hasan sahih': 'حسن صحيح', "da'if": 'ضعيف', 'daif': 'ضعيف', 'da`if': 'ضعيف', 'maudu': 'موضوع',
     "maudu'": 'موضوع', 'munkar': 'منكر', 'shadh': 'شاذ', 'sahih lighairihi': 'صحيح لغيره', 'hasan lighairihi': 'حسن لغيره',
     'sahih mauquf': 'صحيح موقوف', 'sahih maqtu': 'صحيح مقطوع', 'hasan mauquf': 'حسن موقوف', "da'if jiddan": 'ضعيف جداً',
     'sahih in chain': 'صحيح الإسناد', 'hasan in chain': 'حسن الإسناد', 'very daif': 'ضعيف جداً', "very da'if": 'ضعيف جداً',
     'mauquf sahih': 'موقوف صحيح', 'maqtu sahih': 'مقطوع صحيح', 'mauquf daif': 'موقوف ضعيف', 'maqtu daif': 'مقطوع ضعيف',
     'mauquf hasan': 'موقوف حسن', 'maqtu hasan': 'مقطوع حسن', 'isnaad sahih': 'إسناده صحيح', 'isnaad hasan': 'إسناده حسن', 'isnaad daif': 'إسناده ضعيف'}
NAMES = {'albani': 'الألباني', 'muhyi': 'محمد محيي الدين عبد الحميد', 'bashar': 'بشار عواد معروف', 'zubair': 'زبير علي زئي',
         'hilali': 'سليم الهلالي', 'arnaut': 'شعيب الأرناؤوط', 'darussalam': 'دار السلام'}

def ar_grade(gs, default):
    if default: return default
    pick = next((g for g in gs if 'albani' in g['name'].lower()), gs[0] if gs else None)
    if not pick: return ''
    raw = pick['grade'].strip()
    key = re.sub(r'\s+', ' ', raw.lower().replace('’', "'")).strip(' .')
    ar = G.get(key) or next((v for k, v in sorted(G.items(), key=lambda x: -len(x[0])) if key.startswith(k)), raw)
    who = next((v for k, v in NAMES.items() if k in pick['name'].lower()), pick['name'])
    return f'{ar} ({who})'

index = []
for cid, name, default in BOOKS:
    d = json.load(open(f'{SRC}/{cid}.json', encoding='utf-8'))
    rows = []
    for h in d['hadiths']:
        t = re.sub(r'[\u200f\u200e]', '', h['text']).strip()
        if not t: continue
        n = h['hadithnumber']
        n = int(n) if float(n).is_integer() else n
        rows.append([n, t, ar_grade(h.get('grades') or [], default)])
    p = os.path.join(OUT, f'{cid}.json')
    json.dump(rows, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    index.append({'id': cid, 'name': name, 'count': len(rows), 'kb': os.path.getsize(p) // 1024})
    print(cid, len(rows), os.path.getsize(p) // 1024, 'KB')
index.append({'id': 'nawawi', 'name': 'الأربعون النووية', 'count': 42, 'kb': 0})
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
