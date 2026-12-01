#!/usr/bin/env python3
"""
تحويل كتب OpenITI (نصوص المكتبة الشاملة المفتوحة) إلى حزم «الإمام»:
فتاوى اللجنة الدائمة، مجموع فتاوى ابن باز، فتاوى ابن عثيمين، مجموع فتاوى الفوزان،
كتب الإمام محمد بن عبد الوهاب، زاد المعاد وغيرها.

علامة الصفحة في OpenITI (PageV01P053) تأتي في نهاية الصفحة، فالنص الذي قبلها يقع في تلك الصفحة.
كل وحدة (فتوى أو فصل) تُحفظ مع: العنوان، النص، المجلد، صفحة البداية، صفحة النهاية، رقم الفتوى إن وُجد.

المصدر: https://github.com/OpenITI  (يُنزَّل بـ build/fetch_sources.sh)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OITI = os.environ.get('IMAM_OITI', '/home/user/ext/oiti')
OUT = os.path.join(ROOT, 'app', 'data', 'books')

# mode: qa = حدود الوحدات علامات السؤال/الفتوى (العناوين الآلية تُدمج في النص)
#       heads = حدود الوحدات العناوين (### |)
BOOKS = [
  dict(id='lajna', file='1450AH/data/1450LajnaDaima/1450LajnaDaima.Fatawa/1450LajnaDaima.Fatawa.Shamela0008381-ara1', kind='fatwa', mode='qa',
       name='فتاوى اللجنة الدائمة للبحوث العلمية والإفتاء – المجموعة الأولى', scholar='اللجنة الدائمة للبحوث العلمية والإفتاء',
       short='فتاوى اللجنة الدائمة', edition='جمع وترتيب: أحمد بن عبد الرزاق الدويش – رئاسة إدارة البحوث العلمية والإفتاء، الرياض – 26 جزءاً (ترقيم موافق للمطبوع)'),
  dict(id='binbaz-majmu', file='1425AH/data/1420IbnBaz/1420IbnBaz.MajmucFatawa/1420IbnBaz.MajmucFatawa.Shamela0021537-ara1', kind='fatwa', mode='heads',
       name='مجموع فتاوى ومقالات متنوعة – ابن باز', scholar='الشيخ عبد العزيز بن باز رحمه الله', short='مجموع فتاوى ابن باز',
       edition='أشرف على جمعه وطبعه: محمد بن سعد الشويعر – 30 جزءاً (ترقيم موافق للمطبوع)'),
  dict(id='uthaymeen-majmu', file='1425AH/data/1421MuhammadCuthaymin/1421MuhammadCuthaymin.MajmucFatawa/1421MuhammadCuthaymin.MajmucFatawa.Shamela0012293-ara1', kind='fatwa', mode='heads',
       name='مجموع فتاوى ورسائل فضيلة الشيخ محمد بن صالح العثيمين', scholar='الشيخ محمد بن صالح العثيمين رحمه الله', short='مجموع فتاوى ابن عثيمين',
       edition='جمع وترتيب: فهد بن ناصر السليمان – دار الوطن، دار الثريا – 26 جزءاً'),
  dict(id='uthaymeen-nur', file='1425AH/data/1421MuhammadCuthaymin/1421MuhammadCuthaymin.FatawaNurCalaDarb/1421MuhammadCuthaymin.FatawaNurCalaDarb.Shamela0002300-ara1', kind='fatwa', mode='heads',
       name='فتاوى نور على الدرب – ابن عثيمين', scholar='الشيخ محمد بن صالح العثيمين رحمه الله', short='فتاوى نور على الدرب لابن عثيمين', edition='مؤسسة الشيخ محمد بن صالح العثيمين الخيرية'),
  dict(id='uthaymeen-arkan', file='1425AH/data/1421MuhammadCuthaymin/1421MuhammadCuthaymin.FatawaArkanIslam/1421MuhammadCuthaymin.FatawaArkanIslam.Shamela0009924-ara1', kind='fatwa', mode='heads',
       name='فتاوى أركان الإسلام – ابن عثيمين', scholar='الشيخ محمد بن صالح العثيمين رحمه الله', short='فتاوى أركان الإسلام', edition='جمع وترتيب: فهد بن ناصر السليمان'),
  dict(id='fawzan-majmu', file='1450AH/data/1450SalihFawzan/1450SalihFawzan.MajmucFatawa/1450SalihFawzan.MajmucFatawa.Shamela0008612-ara1', kind='fatwa', mode='heads',
       name='مجموع فتاوى فضيلة الشيخ صالح بن فوزان الفوزان', scholar='الشيخ صالح بن فوزان الفوزان', short='مجموع فتاوى الفوزان', edition='جزءان (ترقيم موافق للمطبوع)'),
  dict(id='tawhid', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.Tawhid/1206IbnCabdWahhab.Tawhid.Shamela0011318-ara1', kind='book', mode='heads',
       name='كتاب التوحيد الذي هو حق الله على العبيد', scholar='الإمام محمد بن عبد الوهاب رحمه الله', short='كتاب التوحيد', edition='نسخة المكتبة الشاملة'),
  dict(id='usul', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.ThalathatUsul/1206IbnCabdWahhab.ThalathatUsul.Shamela0011126-ara1', kind='book', mode='heads',
       name='ثلاثة الأصول وأدلتها', scholar='الإمام محمد بن عبد الوهاب رحمه الله', short='ثلاثة الأصول', edition='نسخة المكتبة الشاملة'),
  dict(id='qawaid', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.QawacidArbaca/1206IbnCabdWahhab.QawacidArbaca.Shamela0008524-ara1', kind='book', mode='heads',
       name='القواعد الأربع', scholar='الإمام محمد بن عبد الوهاب رحمه الله', short='القواعد الأربع', edition='نسخة المكتبة الشاملة'),
  dict(id='kashf', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.KashfShubuhat/1206IbnCabdWahhab.KashfShubuhat.Shamela0030850-ara1', kind='book', mode='heads',
       name='كشف الشبهات', scholar='الإمام محمد بن عبد الوهاب رحمه الله', short='كشف الشبهات', edition='نسخة المكتبة الشاملة'),
  dict(id='shurut', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.ShurutSalat/1206IbnCabdWahhab.ShurutSalat.Shamela0011266-ara1', kind='book', mode='heads',
       name='شروط الصلاة وأركانها وواجباتها', scholar='الإمام محمد بن عبد الوهاب رحمه الله', short='شروط الصلاة', edition='نسخة المكتبة الشاملة'),
  dict(id='zad', file='0775AH/data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.ZadMacad/0751IbnQayyimJawziyya.ZadMacad.Shamela0021713-ara1', kind='book', mode='heads',
       name='زاد المعاد في هدي خير العباد', scholar='الإمام ابن قيم الجوزية رحمه الله', short='زاد المعاد', edition='نسخة المكتبة الشاملة'),
  dict(id='dawa', file='0775AH/data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.DaWaDawa/0751IbnQayyimJawziyya.DaWaDawa.ShamAY0038516-ara1', kind='book', mode='heads',
       name='الداء والدواء (الجواب الكافي)', scholar='الإمام ابن قيم الجوزية رحمه الله', short='الداء والدواء', edition='تحقيق: محمد أجمل الإصلاحي – دار عالم الفوائد'),
  dict(id='wabil', file='0775AH/data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.WabilSayyib/0751IbnQayyimJawziyya.WabilSayyib.Shamela0000216-ara1', kind='book', mode='heads',
       name='الوابل الصيب من الكلم الطيب', scholar='الإمام ابن قيم الجوزية رحمه الله', short='الوابل الصيب', edition='نسخة المكتبة الشاملة'),
  dict(id='ibnbadis-tafsir', file='1375AH/data/1359CabdHamidIbnBadis/1359CabdHamidIbnBadis.Tafsir/1359CabdHamidIbnBadis.Tafsir.ShamAY0000055-ara1', kind='book', mode='heads',
       name='مجالس التذكير من كلام الحكيم الخبير (تفسير ابن باديس)', scholar='العلامة عبد الحميد بن باديس رحمه الله', short='تفسير ابن باديس', edition='نسخة المكتبة الشاملة'),
  dict(id='sharia-journal', file='RAW19/4315.bok.json', kind='book', mode='shamela', vol_label='العدد',
       name='جريدة «الشريعة النبوية المحمدية» – لسان حال جمعية العلماء المسلمين الجزائريين', scholar='جمعية العلماء المسلمين الجزائريين (بإشراف ابن باديس)', short='جريدة الشريعة',
       edition='قسنطينة 1352هـ / 1933م – تصدرها الجمعية تحت إشراف رئيسها عبد الحميد بن باديس، ويرأس تحريرها العقبي والزاهري'),
  dict(id='umda', file='0600AH/data/0600CabdGhaniMaqdisi/0600CabdGhaniMaqdisi.CumdatAhkam/0600CabdGhaniMaqdisi.CumdatAhkam.Shamela0006075-ara1', kind='book', mode='heads',
       name='عمدة الأحكام من كلام خير الأنام', scholar='الحافظ عبد الغني المقدسي رحمه الله', short='عمدة الأحكام', edition='نسخة المكتبة الشاملة'),
  dict(id='albani-adab-sahih', file='1425AH/data/1420MuhammadNasirDinAlbani/1420MuhammadNasirDinAlbani.SahihAdabMufrad/1420MuhammadNasirDinAlbani.SahihAdabMufrad.Shamela0001341-ara1', kind='book', mode='heads',
       name='صحيح الأدب المفرد', scholar='الشيخ محمد ناصر الدين الألباني رحمه الله', short='صحيح الأدب المفرد', edition='نسخة المكتبة الشاملة'),
  dict(id='albani-adab-daif', file='1425AH/data/1420MuhammadNasirDinAlbani/1420MuhammadNasirDinAlbani.DacifAdabMufrad/1420MuhammadNasirDinAlbani.DacifAdabMufrad.Shamela0001346-ara1', kind='book', mode='heads',
       name='ضعيف الأدب المفرد', scholar='الشيخ محمد ناصر الدين الألباني رحمه الله', short='ضعيف الأدب المفرد', edition='نسخة المكتبة الشاملة'),
]

PAGE = re.compile(r'PageV(\d+)P(\d+)')
QA_START = re.compile(r'^(السؤال\s+\S+(\s+\S+){0,3}\s+من\s+(ال)?فتوى\s+رقم|(ال)?فتوى\s+رقم\s*\(|س\s*\d*\s*:)')
FNO = re.compile(r'فتوى\s+رقم\s*\(\s*(\d+)\s*\)')

def clean(t):
    t = re.sub(r'\bms\d+\b', '', t)
    t = re.sub(r'<[^>]+>', '', t)
    t = t.replace('@QB@', '﴿').replace('@QE@', '﴾')
    return re.sub(r'[ \t]+', ' ', t).strip()

def parse(path):
    """يعيد قائمة أسطر منطقية: (نوع، نص، مجلد، صفحة)"""
    txt = open(path, encoding='utf-8').read()
    i = txt.find('#META#Header#End#')
    txt = txt[i + len('#META#Header#End#'):] if i >= 0 else txt
    # دمج أسطر الاستمرار ~~ مع السطر السابق
    txt = re.sub(r'\n~~', ' ', txt)
    items = []  # [kind, text]
    for line in txt.split('\n'):
        line = line.rstrip()
        if not line.strip():
            continue
        if line.startswith('### '):
            items.append(['h', re.sub(r'^###\s*\|+\s*(AUTO\s+)?', '', line)])
        elif line.startswith('#'):
            items.append(['p', line.lstrip('#').strip()])
        else:
            items.append(['p', line.strip()])
    # إسناد الصفحات: العلامة تأتي في نهاية الصفحة
    out = []
    pending = []
    for kind, t in items:
        parts = PAGE.split(t)
        # parts: نص، مجلد، صفحة، نص، ...
        seg = parts[0]
        if seg.strip():
            pending.append([kind, seg])
        k = 1
        while k < len(parts):
            v, p = int(parts[k]), int(parts[k + 1])
            for x in pending:
                out.append((x[0], clean(x[1]), v, p))
            pending = []
            rest = parts[k + 2]
            if rest.strip():
                pending.append([kind, rest])
            k += 3
    lastv, lastp = (out[-1][2], out[-1][3] + 1) if out else (1, 1)
    for x in pending:
        out.append((x[0], clean(x[1]), lastv, lastp))
    return [x for x in out if x[1] and x[1] not in ('صفحة فارغة',)]

def units(lines, mode):
    res = []
    cur = None
    section = ''
    def flush():
        if cur and cur['t'].strip():
            res.append(cur)
    for kind, t, v, p in lines:
        if mode == 'qa':
            if kind == 'h':
                section = t
                if cur: cur['t'] += ' ' + t  # العناوين الآلية قد تقطع الجملة
                continue
            if QA_START.match(t) and not (cur and re.match(r'^س\s*\d*\s*:', t) and re.search(r'فتوى\s+رقم[^\n]*:?\s*$', cur['t'][-80:])):
                flush()
                cur = {'title': '', 'sec': section, 't': t, 'v': v, 'p': p, 'pe': p, 've': v}
            elif cur is None:
                cur = {'title': '', 'sec': section, 't': t, 'v': v, 'p': p, 'pe': p, 've': v}
            else:
                cur['t'] += '\n' + t
                cur['pe'], cur['ve'] = p, v
        else:
            if kind == 'h':
                flush()
                cur = {'title': t, 'sec': section, 't': '', 'v': v, 'p': p, 'pe': p, 've': v}
                if not re.match(r'^\(?\d+\)?\s*(سئل|س\s*:)', t) and len(t) < 60:
                    section = t
                continue
            if cur is None:
                cur = {'title': '', 'sec': section, 't': '', 'v': v, 'p': p, 'pe': p, 've': v}
            cur['t'] += ('\n' if cur['t'] else '') + t
            cur['pe'], cur['ve'] = p, v
    flush()
    # دمج الوحدات القصيرة جداً (عناوين أبواب بلا نص) في التالية
    merged = []
    carry = None
    for u in res:
        if carry:
            u['sec'] = u['sec'] or carry['title']
            if len(carry['t']) < 40 and carry['title'] and not u['title']:
                u['title'] = carry['title']
            elif carry['t'].strip():
                u['t'] = carry['t'] + '\n' + u['t']
            u['v'], u['p'] = carry['v'], carry['p']
            carry = None
        if len(u['t']) < 40:
            carry = u
            continue
        merged.append(u)
    if carry and carry['t'].strip():
        merged.append(carry)
    for u in merged:
        if not u['title']:
            q = re.sub(r'^(السؤال[^:]*:|الفتوى رقم[^:]*:)\s*', '', u['t'].split('\n')[0])
            m = re.search(r'س\s*\d*\s*:\s*(.*)', u['t'])
            u['title'] = (m.group(1) if m else q)[:110].strip()
        m = FNO.search(u['t'][:200])
        u['no'] = m.group(1) if m else ''
    return merged

def w(path, key, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('IMAM.reg(%s,%s);' % (json.dumps(key), json.dumps(obj, ensure_ascii=False, separators=(',', ':'))))
    return os.path.getsize(path)

def shamela_units(path):
    """ملف الشاملة الخام (bok.json): وحدة لكل صفحة، وعنوانها من فهرس الكتاب"""
    d = json.load(open(path, encoding='utf-8'))
    bkey = [k for k in d if re.match(r'^b\d+$', k)][0]
    tkey = [k for k in d if re.match(r'^t\d+$', k)]
    toc = sorted(((t['id'], t['tit']) for t in (d[tkey[0]] if tkey else [])), key=lambda x: x[0])
    units = []
    for x in d[bkey]:
        t = clean((x.get('nass') or '').replace('\r', '\n'))
        t = re.sub(r'^[_ـ…\s]+$', '', t, flags=re.M)
        t = re.sub(r'\n{2,}', '\n', t).strip()
        if len(t) < 40:
            continue
        title = ''
        for tid, tt in toc:
            if tid <= x['id']: title = tt
            else: break
        v = int(x['part']) if str(x.get('part') or '').isdigit() else 1
        p = int(x['page']) if str(x.get('page') or '').isdigit() else 0
        units.append({'title': title or ('صفحة %d' % p), 't': t, 'v': v, 'p': p, 'pe': p, 'sec': title, 'no': ''})
    return units

def main():
    only = set(sys.argv[1:])
    meta = []
    for b in BOOKS:
        if only and b['id'] not in only:
            continue
        path = os.path.join(OITI, b['file'])
        if not os.path.exists(path):
            print('مفقود', b['id']); continue
        us = shamela_units(path) if b['mode'] == 'shamela' else units(parse(path), b['mode'])
        rows = [[u['title'], u['t'], u['v'], u['p'], u['pe'], u['sec'], u['no']] for u in us]
        # تقسيم إلى أجزاء ~4MB
        parts, cur, size = [], [], 0
        for r in rows:
            cur.append(r); size += len(r[1]) * 2
            if size > 4_000_000:
                parts.append(cur); cur, size = [], 0
        if cur: parts.append(cur)
        total = 0
        for i, prt in enumerate(parts):
            total += w(os.path.join(OUT, b['id'], f'{i}.js'), f'book:{b["id"]}:{i}', prt)
        toc = []
        last = None
        for i, r in enumerate(rows):
            if b['kind'] == 'book' or r[5] != last:
                toc.append([i, r[0] if b['kind'] == 'book' else r[5], r[2], r[3]])
                last = r[5]
        m = {k: b[k] for k in ('id', 'kind', 'name', 'scholar', 'short', 'edition')}
        if b.get('vol_label'): m['volLabel'] = b['vol_label']
        m.update(parts=len(parts), units=len(rows), size=total, vols=max(r[2] for r in rows), src='OpenITI: ' + os.path.basename(b['file']))
        w(os.path.join(OUT, b['id'], 'toc.js'), f'booktoc:{b["id"]}', toc[:6000])
        meta.append(m)
        print(f"{b['id']:18} units={len(rows):6} parts={len(parts)} size={total//1024}KB vols={m['vols']}")
    mp = os.path.join(ROOT, 'app', 'data', 'manifest.json')
    man = json.load(open(mp, encoding='utf-8'))
    old = {x['id']: x for x in man.get('libbooks', [])}
    for m in meta: old[m['id']] = m
    order = [b['id'] for b in BOOKS]
    man['libbooks'] = sorted(old.values(), key=lambda x: order.index(x['id']) if x['id'] in order else 99)
    json.dump(man, open(mp, 'w', encoding='utf-8'), ensure_ascii=False)
    w(os.path.join(ROOT, 'app', 'data', 'manifest.js'), 'manifest', man)

if __name__ == '__main__':
    main()
