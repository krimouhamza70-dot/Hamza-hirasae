#!/usr/bin/env python3
"""
بناء حزم البيانات لتطبيق «الإمام» من المصادر المفتوحة الموثقة.

المصادر (تُنزَّل مسبقاً بواسطة build/fetch_sources.sh):
  - القرآن الكريم: نص Tanzil (الرسم الإملائي المشكول) عبر fawazahmed0/quran-api
  - الكتب التسعة (عدا أحمد والدارمي) والأربعون النووية والقدسية: fawazahmed0/hadith-api
    مع أحكام المحدثين (الألباني وغيره) المرفقة بالنسخة الإنجليزية من نفس المستودع
  - ترقيم صحيح مسلم: ترقيم محمد فؤاد عبد الباقي (arabicnumber) من نسخة ind-muslim
  - رياض الصالحين، بلوغ المرام، الأدب المفرد: elmasri-tayeb/hadith-json
  - التفاسير: spa5k/tafsir_api (السعدي، ابن كثير، ابن عثيمين، المختصر)
  - فتاوى ابن باز: rn0x/binbaz_database (مكشوطة من binbaz.org.sa مع روابطها)
  - مجموع فتاوى ابن تيمية: hernanda-git/majmu_al_fatawa (من kutub.io)

المخرجات: ملفات JS في app/data تُحمَّل عبر <script> حتى تعمل من file:// دون خادم.
"""
import ast, glob, json, os, re, sys, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get('IMAM_RAW', '/home/user/raw')
EXT = os.environ.get('IMAM_EXT', '/home/user/ext')
OUT = os.path.join(ROOT, 'app', 'data')

def w(path, key, obj):
    path = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('IMAM.reg(%s,%s);' % (json.dumps(key), json.dumps(obj, ensure_ascii=False, separators=(',', ':'))))
    return os.path.getsize(path)

def load(p):
    with open(p, encoding='utf-8-sig') as f:
        return json.load(f)

manifest = {'hadith': [], 'tafsir': [], 'fatwa': [], 'books': [], 'built': None}

# ------------------------------------------------------------------ القرآن
def build_quran():
    q = load(f'{RAW}/q-simple.json')['quran']
    info = load(f'{RAW}/qinfo.json')
    names = [
        'الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس']
    surahs = []
    for ch in info['chapters']:
        n = ch['chapter']
        surahs.append({'n': n, 'name': names[n-1], 'rev': 'مكية' if ch['revelation'] == 'Mecca' else 'مدنية',
                       'count': len(ch['verses']), 'juz': ch['verses'][0]['juz'], 'page': ch['verses'][0]['page']})
    ayat = [[] for _ in range(114)]
    BASM = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ '
    for v in q:
        t = v['text']
        # بعض النسخ تُلصق البسملة بأول آية من السورة؛ البسملة ليست آية إلا في الفاتحة
        if v['verse'] == 1 and v['chapter'] not in (1, 9):
            ws = t.split(' ')
            if re.sub(r'[\u064B-\u0670\u0671]', '', ' '.join(ws[:4])).replace('ٱ', 'ا') in ('بسم الله الرحمن الرحيم', 'بسم اللّه الرحمن الرحيم') or re.sub(r'[^\u0621-\u064A ]', '', ' '.join(ws[:4])) == 'بسم الله الرحمن الرحيم':
                t = ' '.join(ws[4:])
            else:
                print('basmala?', v['chapter'], ' '.join(ws[:4]))
        ayat[v['chapter']-1].append(t)
    assert sum(map(len, ayat)) == 6236, 'عدد الآيات غير صحيح'
    for i, s in enumerate(surahs):
        assert len(ayat[i]) == s['count']
    sz = w('quran.js', 'quran', {'surahs': surahs, 'ayat': ayat,
            'source': 'نص المصحف برواية حفص عن عاصم – الرسم الإملائي المشكول (Tanzil Quran Text, quran-simple) عبر مستودع fawazahmed0/quran-api'})
    print('quran', sz)

# ------------------------------------------------------------------ الأحكام
GRADE_TOK = [
    ('Sahih - Bukhari And Muslim', 'صحيح، رواه البخاري ومسلم'), ('Bukhari And Muslim', 'البخاري ومسلم'),
    ('Through Last', 'عقب'), ('After', 'بعد'), ('Mukhtasar', 'مختصراً'),
    ('Sahih - Agreed Upon', 'صحيح متفق عليه'), ('Sahih Bukhari', 'صحيح، رواه البخاري'), ('Sahih Muslim', 'صحيح، رواه مسلم'),
    ('Agreed Upon', 'متفق عليه'), ('Mursal', 'مرسل'), ('Sanad', 'الإسناد'), ('Batil', 'باطل'), ('Malool', 'معلول'),
    ('Hasan Sahih', 'حسن صحيح'), ('Sahih Lighairihi', 'صحيح لغيره'), ('Hasan Lighairihi', 'حسن لغيره'),
    ('Very Daif', 'ضعيف جداً'), ('Mutawatir', 'متواتر'), ('Sahih', 'صحيح'), ('Hasan', 'حسن'),
    ('Daif', 'ضعيف'), ("Da'if", 'ضعيف'), ('Dhaif', 'ضعيف'), ('Mawdu', 'موضوع'), ("Maudu", 'موضوع'),
    ('Munkar', 'منكر'), ('Shadh', 'شاذ'), ('Isnaad', 'الإسناد'), ('Isnad', 'الإسناد'),
    ('Mauquf', 'موقوف'), ('Muquf', 'موقوف'), ('Mawquf', 'موقوف'), ('Maqtu', 'مقطوع'), ('Matn', 'المتن'),
    ('Hadith', ''), ('Marfu', 'مرفوع'),
]
GRADERS = {'Al-Albani': 'الألباني', 'Zubair Ali Zai': 'زبير علي زئي', 'Shuaib Al Arnaut': 'شعيب الأرناؤوط',
           'Ahmad Muhammad Shakir': 'أحمد شاكر', 'Bashar Awad Maarouf': 'بشار عواد معروف',
           'Muhammad Muhyi Al-Din Abdul Hamid': 'محمد محيي الدين عبد الحميد', 'Abu Ghuddah': 'عبد الفتاح أبو غدة',
           'Muhammad Fouad Abd al-Baqi': 'محمد فؤاد عبد الباقي', 'Salim al-Hilali': 'سليم الهلالي'}

def ar_grade(g):
    s = g.strip()
    out = s
    for en, ar in GRADE_TOK:
        out = re.sub(r'\b' + re.escape(en) + r'\b', ar, out, flags=re.I)
    out = re.sub(r'\s+', ' ', out).strip()
    if re.search(r'[A-Za-z]', out):
        return s  # لا نترجم ما لا نعرفه، يُعرض كما ورد
    # ترتيب: "صحيح الإسناد"
    return out

def grade_class(ar):
    if any(k in ar for k in ('موضوع', 'منكر', 'شاذ', 'ضعيف', 'مرسل', 'باطل', 'معلول')):
        return 'd'
    if 'الإسناد' in ar and ('صحيح' in ar or 'حسن' in ar):
        return 'i'  # صحيح/حسن الإسناد: حكم على السند
    if 'صحيح' in ar or 'متواتر' in ar:
        return 's'
    if 'حسن' in ar:
        return 'h'
    return 'u'

def strip_html(t):
    t = re.sub(r'<br\s*/?>', '\n', t)
    t = re.sub(r'<[^>]+>', '', t)
    return html.unescape(t).strip()

COLS = [
    ('bukhari', 'صحيح البخاري', 'الإمام محمد بن إسماعيل البخاري (ت 256هـ)', 'ترقيم فتح الباري (محمد فؤاد عبد الباقي)'),
    ('muslim', 'صحيح مسلم', 'الإمام مسلم بن الحجاج النيسابوري (ت 261هـ)', 'ترقيم محمد فؤاد عبد الباقي'),
    ('abudawud', 'سنن أبي داود', 'الإمام أبو داود سليمان بن الأشعث السجستاني (ت 275هـ)', 'ترقيم محمد محيي الدين عبد الحميد'),
    ('tirmidhi', 'جامع الترمذي', 'الإمام محمد بن عيسى الترمذي (ت 279هـ)', 'ترقيم أحمد شاكر'),
    ('nasai', 'سنن النسائي (المجتبى)', 'الإمام أحمد بن شعيب النسائي (ت 303هـ)', 'ترقيم عبد الفتاح أبو غدة'),
    ('ibnmajah', 'سنن ابن ماجه', 'الإمام محمد بن يزيد ابن ماجه القزويني (ت 273هـ)', 'ترقيم محمد فؤاد عبد الباقي'),
    ('malik', 'موطأ الإمام مالك', 'الإمام مالك بن أنس (ت 179هـ) – رواية يحيى الليثي', 'ترقيم النسخة الرقمية'),
    ('nawawi', 'الأربعون النووية', 'الإمام يحيى بن شرف النووي (ت 676هـ)', 'ترقيم المؤلف'),
    ('qudsi', 'الأحاديث القدسية الأربعون', 'جمع ونشر: مجموعة من الأحاديث القدسية', 'ترقيم النسخة الرقمية'),
]

def build_hadith_fawaz():
    muslim_ab = {x['hadithnumber']: x.get('arabicnumber') for x in load(f'{RAW}/x-muslim-ind.json')['hadiths']}
    elm = f'{EXT}/hadith-json/db/by_book/the_9_books'
    for cid, name, author, numbering in COLS:
        d = load(f'{RAW}/h-{cid}.json')
        en = load(f'{RAW}/he-{cid}.json')['hadiths']
        engrades = {x['hadithnumber']: x['grades'] for x in en}
        secs = {int(k): v for k, v in d['metadata']['sections'].items()}
        # أسماء الكتب بالعربية بمطابقة العنوان الإنجليزي مع مستودع hadith-json
        arnames = {}
        ep = f'{elm}/{cid}.json'
        if os.path.exists(ep):
            chs = load(ep)['chapters']
            byen = {c['english'].strip().lower(): c['arabic'].strip() for c in chs}
            for k, v in secs.items():
                a = byen.get(v.strip().lower())
                if a:
                    arnames[k] = re.sub(r'\s+', ' ', a)
        if cid == 'muslim':
            arnames.setdefault(0, 'المقدمة')
        books = []
        bidx = {}
        for k in sorted(secs):
            if not secs[k].strip() and k != 0:
                continue
            bidx[k] = len(books)
            books.append(arnames.get(k) or secs[k] or 'المقدمة')
        items = []
        for x in d['hadiths']:
            t = strip_html(x['text'])
            if not t:
                continue
            n = x['hadithnumber']
            if cid == 'muslim':
                ab = muslim_ab.get(n)
                dn = str(int(float(ab))) if ab not in (None, '') else ''
            else:
                dn = str(n)
            b = bidx.get(x['reference']['book'], -1)
            if cid in ('bukhari', 'muslim'):
                g, gt, gall = 's', 'صحيح', []
            else:
                grs = engrades.get(n, [])
                gall = [[GRADERS.get(z['name'], z['name']), ar_grade(z['grade'])] for z in grs]
                alb = [z for z in gall if z[0] == 'الألباني']
                prim = alb[0] if alb else (gall[0] if gall else None)
                if prim:
                    gt = '%s (%s)' % (prim[1], prim[0])
                    g = grade_class(prim[1])
                else:
                    gt, g = 'لم يُذكر حكم في المصدر', 'u'
            items.append([n, dn, t, b, g, gt, gall])
        meta = {'id': cid, 'name': name, 'author': author, 'numbering': numbering, 'books': books,
                'source': 'نص المتون من مستودع fawazahmed0/hadith-api (المصدر: sunnah.com وغيره)، والأحكام كما وردت في المستودع نفسه.'}
        sz = w(f'hadith/{cid}.js', 'hadith:' + cid, {'meta': meta, 'items': items})
        manifest['hadith'].append({'id': cid, 'name': name, 'count': len(items), 'size': sz, 'author': author,
                                   'graded': cid not in ('bukhari', 'muslim', 'nawawi', 'qudsi')})
        print(cid, len(items), sz)

def build_hadith_elm():
    base = f'{EXT}/hadith-json/db/by_book/other_books'
    for fid, cid, name, author in [('riyad_assalihin', 'riyad', 'رياض الصالحين', 'الإمام يحيى بن شرف النووي (ت 676هـ)'),
                                   ('bulugh_almaram', 'bulugh', 'بلوغ المرام من أدلة الأحكام', 'الحافظ ابن حجر العسقلاني (ت 852هـ)'),
                                   ('aladab_almufrad', 'adab', 'الأدب المفرد', 'الإمام محمد بن إسماعيل البخاري (ت 256هـ)')]:
        d = load(f'{base}/{fid}.json')
        chs = d['chapters']
        cidx = {c['id']: i for i, c in enumerate(chs)}
        books = [re.sub(r'\s+', ' ', c['arabic'].replace('ـ', '')) for c in chs]
        items = []
        for x in d['hadiths']:
            t = x['arabic'].replace('‏', '').strip()
            t = re.sub(r'[ \t]+', ' ', t)
            if not t:
                continue
            g, gt = 'u', 'انظر التخريج الوارد في النص'
            if cid == 'riyad':
                if 'متفق عليه' in t or re.search(r'رواه\s+(البخاري|مسلم)', t):
                    g, gt = 's', 'صحيح (بحسب تخريج النووي في النص)'
                else:
                    gt = 'انظر تخريج النووي في آخر النص'
            elif cid == 'bulugh':
                m = re.search(r'\d\s*-\s*(صحيح|حسن|ضعيف جدا|ضعيف|منكر|موضوع)', t)
                if m:
                    gt = m.group(1) + ' (حكم المحقق في الحاشية)'
                    g = grade_class(m.group(1))
            elif cid == 'adab':
                gt = 'لم يُذكر حكم في هذه النسخة'
            items.append([x['idInBook'], str(x['idInBook']), t, cidx.get(x['chapterId'], -1), g, gt, []])
        meta = {'id': cid, 'name': name, 'author': author, 'numbering': 'ترقيم تسلسلي في هذه النسخة الرقمية (قد يختلف عن بعض الطبعات)',
                'books': books, 'source': 'مستودع elmasri-tayeb/hadith-json (المصدر: sunnah.com)'}
        sz = w(f'hadith/{cid}.js', 'hadith:' + cid, {'meta': meta, 'items': items})
        manifest['hadith'].append({'id': cid, 'name': name, 'count': len(items), 'size': sz, 'author': author, 'graded': cid == 'bulugh'})
        print(cid, len(items), sz)

# ------------------------------------------------------------------ التفاسير
TAFSIR = [
    ('ar-tafsir-as-saadi', 'saadi', 'تيسير الكريم الرحمن في تفسير كلام المنان (تفسير السعدي)', 'الشيخ عبد الرحمن بن ناصر السعدي (ت 1376هـ)'),
    ('tafsir-ibn-uthaymeen', 'uthaymeen', 'تفسير الشيخ ابن عثيمين', 'الشيخ محمد بن صالح العثيمين (ت 1421هـ)'),
    ('ar-tafsir-ibn-kathir', 'ibnkathir', 'تفسير القرآن العظيم (تفسير ابن كثير)', 'الحافظ إسماعيل بن عمر بن كثير (ت 774هـ)'),
    ('tafsir-ibn-al-qayyim', 'ibnqayyim', 'تفسير ابن القيم (مجموع من كتبه)', 'الإمام محمد بن أبي بكر ابن قيم الجوزية (ت 751هـ)'),
    ('ar-tafsir-al-mukhtasar', 'mukhtasar', 'المختصر في تفسير القرآن الكريم', 'مركز تفسير للدراسات القرآنية'),
]

def build_tafsir():
    for slug, tid, name, author in TAFSIR:
        d = f'{RAW}/tafsir/{slug}'
        if not os.path.isdir(d):
            print('skip', slug); continue
        total = 0; surahs = []
        for s in range(1, 115):
            p = f'{d}/{s}.json'
            try:
                arr = load(p)
            except Exception:
                arr = []
            texts, m = [], {}
            for x in arr:
                t = (x.get('text') or '').strip()
                if not t:
                    continue
                if not texts or texts[-1] != t:
                    texts.append(t)
                m[x['ayah']] = len(texts) - 1
            if texts:
                surahs.append(s)
                total += w(f'tafsir/{tid}/{s}.js', f'tafsir:{tid}:{s}', {'t': texts, 'm': m})
        manifest['tafsir'].append({'id': tid, 'name': name, 'author': author, 'surahs': surahs, 'size': total,
                                   'source': 'مستودع spa5k/tafsir_api'})
        print(tid, len(surahs), total)

# ------------------------------------------------------------------ فتاوى ابن باز
def build_binbaz():
    base = f'{EXT}/binbaz_database/database'
    series = [('nur_ealaa_aldarb', 'nur', 'فتاوى نور على الدرب'), ('fatawaa_aldurus', 'durus', 'فتاوى الدروس'),
              ('fatawaa_aljamie_alkabir', 'jami', 'فتاوى الجامع الكبير')]
    allcats = {}
    for fid, sid, sname in series:
        d = load(f'{base}/{fid}.json')
        rows = []
        for x in d:
            cats = x.get('categories') or []
            if isinstance(cats, str):
                try:
                    cats = ast.literal_eval(cats)
                except Exception:
                    cats = [cats]
            cats = [c.strip() for c in cats if c and c.strip()]
            for c in cats:
                allcats[c] = allcats.get(c, 0) + 1
            q = (x.get('question') or '').strip(); a = (x.get('answer') or '').strip()
            if not a:
                continue
            rows.append([f'{sid}{x["id"]}', (x.get('title') or '').strip(), q, a, x.get('link') or '', cats, x.get('audio') or ''])
        CH = 2500
        for i in range(0, len(rows), CH):
            part = i // CH
            sz = w(f'fatwa/binbaz-{sid}-{part}.js', f'fatwa:binbaz-{sid}-{part}', rows[i:i+CH])
            manifest['fatwa'].append({'id': f'binbaz-{sid}-{part}', 'scholar': 'binbaz', 'series': sname, 'count': len(rows[i:i+CH]), 'size': sz})
        print('binbaz', sid, len(rows))
    manifest['fatwaCats'] = sorted(allcats.items(), key=lambda kv: -kv[1])
    books = load(f'{base}/books_ar.json')
    manifest['binbazBooks'] = [{'title': b['title'], 'link': b['link'], 'pdf': [p['link'] for p in (b.get('pdf') or [])][:60]} for b in books]

# ------------------------------------------------------------------ مجموع الفتاوى
def build_majmu():
    base = f'{EXT}/majmu_al_fatawa/tomes'
    vols = []
    for dpath in sorted(glob.glob(f'{base}/tome_*')):
        tid = os.path.basename(dpath).replace('tome_', '')
        pages = load(f'{dpath}/pages.json')
        pages.sort(key=lambda p: p['page_id'])
        rows = []
        for i, p in enumerate(pages, 1):
            t = (p.get('original_text') or '').strip()
            fn = (p.get('original_footnote') or '').strip()
            rows.append([i, t, fn])
        head = rows[0][1][:120] if rows else ''
        sz = w(f'majmu/{tid}.js', f'majmu:{tid}', rows)
        vols.append({'id': tid, 'pages': len(rows), 'size': sz})
    manifest['books'].append({'id': 'majmu', 'name': 'مجموع الفتاوى', 'author': 'شيخ الإسلام أحمد بن عبد الحليم ابن تيمية (ت 728هـ)',
                              'compiler': 'جمع وترتيب: عبد الرحمن بن محمد بن قاسم وابنه محمد',
                              'vols': vols,
                              'note': 'ترقيم الصفحات هنا تسلسلي داخل كل مجلد بحسب النسخة الرقمية (kutub.io) وقد يختلف يسيراً عن ترقيم الطبعة الورقية، فيُراجع المطبوع عند التوثيق الدقيق.',
                              'source': 'مستودع hernanda-git/majmu_al_fatawa (kutub.io، الكتاب 7289)'})
    print('majmu', len(vols))

# ------------------------------------------------------------------ فهرس كتب ابن عثيمين على موقعه
def build_uthaymeen_catalog():
    base = f'{EXT}/binothaimeen.net/binothaimeen.net/content'
    out = {}
    for f in glob.glob(f'{base}/*.html'):
        t = open(f, encoding='utf-8', errors='ignore').read()
        m = re.search(r'<title>(.*?)</title>', t, re.S)
        if not m:
            continue
        title = html.unescape(m.group(1)).split(' - ', 1)
        if len(title) < 2:
            continue
        title = re.sub(r'\s+', ' ', title[1]).strip()
        if not title or len(title) > 140:
            continue
        cid = os.path.basename(f)[:-5]
        out.setdefault(title, 'https://binothaimeen.net/content/' + cid)
    manifest['uthaymeenBooks'] = [{'title': k, 'link': v} for k, v in sorted(out.items())]
    print('uthaymeen catalog', len(out))

if __name__ == '__main__':
    import datetime
    steps = sys.argv[1:] or ['quran', 'hadith', 'tafsir', 'binbaz', 'majmu', 'uth']
    mp = os.path.join(OUT, 'manifest.json')
    if os.path.exists(mp) and steps != ['quran', 'hadith', 'tafsir', 'binbaz', 'majmu', 'uth']:
        old = load(mp)
        manifest.update({k: v for k, v in old.items()})
        for s in steps:
            if s == 'hadith': manifest['hadith'] = []
            if s == 'tafsir': manifest['tafsir'] = []
            if s == 'binbaz': manifest['fatwa'] = []
            if s == 'majmu': manifest['books'] = []
    if 'quran' in steps: build_quran()
    if 'hadith' in steps: build_hadith_fawaz(); build_hadith_elm()
    if 'tafsir' in steps: build_tafsir()
    if 'binbaz' in steps: build_binbaz()
    if 'majmu' in steps: build_majmu()
    if 'uth' in steps: build_uthaymeen_catalog()
    manifest['built'] = datetime.date.today().isoformat()
    json.dump(manifest, open(mp, 'w', encoding='utf-8'), ensure_ascii=False)
    w('manifest.js', 'manifest', manifest)
    print('done')
