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
  # --- العلماء الذين اختارهم المستخدم (الإصدار 1.4.0)
  dict(id='mibrahim-fatawa', file='1400AH/data/1389MuhammadAlShaykh/1389MuhammadAlShaykh.FatawaWaRasail/1389MuhammadAlShaykh.FatawaWaRasail.Shamela0008476-ara1', kind='fatwa', mode='heads', name='فتاوى ورسائل سماحة الشيخ محمد بن إبراهيم آل الشيخ', scholar='الشيخ محمد بن إبراهيم آل الشيخ رحمه الله', short='فتاوى محمد بن إبراهيم', edition='جمع وترتيب: محمد بن عبد الرحمن بن قاسم – 13 جزءاً'),
  dict(id='afifi-tawhid', file='1425AH/data/1415CabdRazzaqCafifi/1415CabdRazzaqCafifi.MudhakkiratTawhid/1415CabdRazzaqCafifi.MudhakkiratTawhid.Sham19Y0030863-ara1', kind='book', mode='heads', name='مذكرة التوحيد', scholar='الشيخ عبد الرزاق عفيفي رحمه الله', short='مذكرة التوحيد', edition='نسخة المكتبة الشاملة'),
  dict(id='jibrin-fatawa', vol_label='الرسالة', file='1450AH/data/1430IbnJibrin/1430IbnJibrin.Fatawa/1430IbnJibrin.Fatawa.Shamela0004482-ara1', kind='fatwa', mode='heads', name='فتاوى الشيخ عبد الله بن جبرين', scholar='الشيخ عبد الله بن جبرين رحمه الله', short='فتاوى ابن جبرين', edition='نسخة المكتبة الشاملة (مجموعة رسائل في الفتاوى)'),
  dict(id='wadii-tarajim', file='1425AH/data/1422MuqbilWadici/1422MuqbilWadici.TarajimRijal/1422MuqbilWadici.TarajimRijal.Shamela0029879-ara1', kind='book', mode='heads', name='تراجم رجال الدارقطني في سننه الذين لم يترجم لهم في التقريب ولا في رجال الحاكم', scholar='الشيخ مقبل بن هادي الوادعي رحمه الله', short='تراجم رجال الدارقطني', edition='نسخة المكتبة الشاملة'),
  dict(id='ghunayman-minhaj', file='1450AH/data/1450CabdAllahGhunayman/1450CabdAllahGhunayman.MukhtasarMinhajSunna/1450CabdAllahGhunayman.MukhtasarMinhajSunna.Shamela0021512-ara1', kind='book', mode='heads', name='مختصر منهاج السنة لابن تيمية', scholar='الشيخ عبد الله الغنيمان', short='مختصر منهاج السنة', edition='نسخة المكتبة الشاملة'),
  dict(id='hamad-tawba', file='1450AH/data/1450MuhammadIbnIbrahimHamad/1450MuhammadIbnIbrahimHamad.Tawba/1450MuhammadIbnIbrahimHamad.Tawba.ShamAY0035131-ara1', kind='book', mode='heads', name='التوبة', scholar='الشيخ محمد بن إبراهيم الحمد', short='التوبة للحمد', edition='نسخة المكتبة الشاملة'),
  dict(id='shakir-baith', file='1400AH/data/1377AhmadMuhammadShakir/1377AhmadMuhammadShakir.BacithHathith/1377AhmadMuhammadShakir.BacithHathith.Shamela0021571-ara1', kind='book', mode='heads', name='الباعث الحثيث شرح اختصار علوم الحديث', scholar='الشيخ أحمد محمد شاكر رحمه الله', short='الباعث الحثيث', edition='نسخة المكتبة الشاملة'),
  dict(id='shakir-maqalat', file='1400AH/data/1377AhmadMuhammadShakir/1377AhmadMuhammadShakir.JamharatMaqalat/1377AhmadMuhammadShakir.JamharatMaqalat.Sham19Y0020642-ara1', kind='book', mode='heads', name='جمهرة مقالات العلامة أحمد محمد شاكر', scholar='الشيخ أحمد محمد شاكر رحمه الله', short='جمهرة مقالات أحمد شاكر', edition='نسخة المكتبة الشاملة'),
  dict(id='khidr-amal', file='1400AH/data/1377MuhammadKhidrHusayn/1377MuhammadKhidrHusayn.AcmalKamila/1377MuhammadKhidrHusayn.AcmalKamila.Sham19Y0014579-ara1', kind='book', mode='heads', name='الأعمال الكاملة للإمام محمد الخضر حسين', scholar='الشيخ محمد الخضر حسين رحمه الله', short='الأعمال الكاملة للخضر حسين', edition='نسخة المكتبة الشاملة'),
  dict(id='luhaidan-adl', file='1350AH/data/1350SalihLahidan/1350SalihLahidan.WujubCadl/1350SalihLahidan.WujubCadl.Shamela0031475-ara1', kind='book', mode='heads', name='وجوب العدل', scholar='صالح اللحيدان (بحسب نسبة مشروع OpenITI)', short='وجوب العدل', edition='رسالة قصيرة؛ لم يُذكر اسم المؤلف في نصها، والنسبة من فهرسة المشروع'),
  dict(id='abduh-tawhid', file='1325AH/data/1323MuhammadCabduh/1323MuhammadCabduh.RisalatTawhid/1323MuhammadCabduh.RisalatTawhid.ShamAY0033867-ara1', kind='book', mode='heads', name='رسالة التوحيد', scholar='الشيخ محمد عبده', short='رسالة التوحيد لمحمد عبده', edition='نسخة المكتبة الشاملة'),
  dict(id='nawawi-adhkar', file='0700AH/data/0676Nawawi/0676Nawawi.Adhkar/0676Nawawi.Adhkar.Shamela0010639-ara1', kind='book', mode='heads', name='الأذكار', scholar='الإمام النووي رحمه الله', short='الأذكار للنووي', edition='نسخة المكتبة الشاملة'),
  dict(id='nawawi-muslim', file='0700AH/data/0676Nawawi/0676Nawawi.MinhajFiSharhMuslim/0676Nawawi.MinhajFiSharhMuslim.Shamela0001711-ara1', kind='book', mode='heads', name='المنهاج شرح صحيح مسلم بن الحجاج', scholar='الإمام النووي رحمه الله', short='شرح النووي على مسلم', edition='نسخة المكتبة الشاملة'),
  dict(id='nawawi-tibyan', file='0700AH/data/0676Nawawi/0676Nawawi.Tibyan/0676Nawawi.Tibyan.Shamela0001969-ara1', kind='book', mode='heads', name='التبيان في آداب حملة القرآن', scholar='الإمام النووي رحمه الله', short='التبيان للنووي', edition='نسخة المكتبة الشاملة'),
  dict(id='nawawi-bustan', file='0700AH/data/0676Nawawi/0676Nawawi.BustanCarifin/0676Nawawi.BustanCarifin.Shamela0012719-ara1', kind='book', mode='heads', name='بستان العارفين', scholar='الإمام النووي رحمه الله', short='بستان العارفين', edition='نسخة المكتبة الشاملة'),
  dict(id='dhahabi-kabair', file='0750AH/data/0748Dhahabi/0748Dhahabi.Kabair/0748Dhahabi.Kabair.Shamela0006848-ara1', kind='book', mode='heads', name='الكبائر', scholar='الإمام الذهبي رحمه الله', short='الكبائر للذهبي', edition='نسخة المكتبة الشاملة'),
  dict(id='dhahabi-siyar', file='0750AH/data/0748Dhahabi/0748Dhahabi.SiyarAclamNubala/0748Dhahabi.SiyarAclamNubala.Shamela0022669-ara2', kind='book', mode='heads', name='سير أعلام النبلاء', scholar='الإمام الذهبي رحمه الله', short='سير أعلام النبلاء', edition='نسخة المكتبة الشاملة'),
  dict(id='dhahabi-uluww', file='0750AH/data/0748Dhahabi/0748Dhahabi.Culuww/0748Dhahabi.Culuww.JK001205-ara1', kind='book', mode='heads', name='العلو للعلي الغفار', scholar='الإمام الذهبي رحمه الله', short='العلو للذهبي', edition='نسخة المكتبة الشاملة'),
  dict(id='ibnkathir-bidaya', file='0775AH/data/0774IbnKathir/0774IbnKathir.Bidaya/0774IbnKathir.Bidaya.Shamela0023708-ara4', kind='book', mode='heads', name='البداية والنهاية', scholar='الحافظ ابن كثير رحمه الله', short='البداية والنهاية', edition='دار الفكر 1407هـ'),
  dict(id='ibnkathir-qisas', file='0775AH/data/0774IbnKathir/0774IbnKathir.QisasAnbiya/0774IbnKathir.QisasAnbiya.Shamela0000932-ara1', kind='book', mode='heads', name='قصص الأنبياء', scholar='الحافظ ابن كثير رحمه الله', short='قصص الأنبياء لابن كثير', edition='نسخة المكتبة الشاملة'),
  dict(id='ibnkathir-fadail', file='0775AH/data/0774IbnKathir/0774IbnKathir.FadailQuran/0774IbnKathir.FadailQuran.Shamela0022800-ara1', kind='book', mode='heads', name='فضائل القرآن', scholar='الحافظ ابن كثير رحمه الله', short='فضائل القرآن لابن كثير', edition='مكتبة ابن تيمية 1416هـ'),
  dict(id='ibnkathir-nihaya', file='0775AH/data/0774IbnKathir/0774IbnKathir.NihayaFiFitan/0774IbnKathir.NihayaFiFitan.Shamela0011818-ara1', kind='book', mode='heads', name='النهاية في الفتن والملاحم', scholar='الحافظ ابن كثير رحمه الله', short='النهاية في الفتن والملاحم', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-jami', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.JamicCulumWaHikam/0795IbnRajabHanbali.JamicCulumWaHikam.Shamela0010443-ara1', kind='book', mode='heads', name='جامع العلوم والحكم في شرح خمسين حديثاً من جوامع الكلم', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='جامع العلوم والحكم', edition='تحقيق: محمد الأحمدي أبو النور'),
  dict(id='rajab-lataif', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.LataifMacarif/0795IbnRajabHanbali.LataifMacarif.Shamela0011363-ara1', kind='book', mode='heads', name='لطائف المعارف فيما لمواسم العام من الوظائف', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='لطائف المعارف', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-qubur', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.AhwalQubur/0795IbnRajabHanbali.AhwalQubur.Shamela0010900-ara1', kind='book', mode='heads', name='أهوال القبور وأحوال أهلها إلى النشور', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='أهوال القبور', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-takhwif', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.TakhwifMinNar/0795IbnRajabHanbali.TakhwifMinNar.Shamela0004033-ara1', kind='book', mode='heads', name='التخويف من النار والتعريف بحال دار البوار', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='التخويف من النار', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-fath', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.FathBariFiSharhSahihBukhari/0795IbnRajabHanbali.FathBariFiSharhSahihBukhari.Shamela0000137-ara1', kind='book', mode='heads', name='فتح الباري شرح صحيح البخاري (ابن رجب)', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='فتح الباري لابن رجب', edition='مكتبة الغرباء الأثرية – المدينة النبوية'),
  dict(id='rajab-rasail', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.MajmucRasail/0795IbnRajabHanbali.MajmucRasail.Shamela0095735-ara1', kind='book', mode='heads', name='مجموع رسائل الحافظ ابن رجب الحنبلي', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='مجموع رسائل ابن رجب', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-kurba', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.KashfKurba/0795IbnRajabHanbali.KashfKurba.Shamela0010782-ara1', kind='book', mode='heads', name='كشف الكربة في وصف حال أهل الغربة', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='كشف الكربة', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-maghfira', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.AsbabMaghfira/0795IbnRajabHanbali.AsbabMaghfira.Shamela0000200-ara1', kind='book', mode='heads', name='الأسباب الموجبة للمغفرة (شرح حديث: يا ابن آدم لو بلغت ذنوبك عنان السماء)', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='أسباب المغفرة', edition='نسخة المكتبة الشاملة'),
  dict(id='rajab-ilm', file='0800AH/data/0795IbnRajabHanbali/0795IbnRajabHanbali.FadlCilmSalaf/0795IbnRajabHanbali.FadlCilmSalaf.Shamela0000132-ara1', kind='book', mode='heads', name='فضل علم السلف على علم الخلف', scholar='الحافظ ابن رجب الحنبلي رحمه الله', short='فضل علم السلف', edition='نسخة المكتبة الشاملة'),
  dict(id='hajar-fath', file='0875AH/data/0852IbnHajarCasqalani/0852IbnHajarCasqalani.FathBari/0852IbnHajarCasqalani.FathBari.Shamela0001673-ara1', kind='book', mode='heads', name='فتح الباري شرح صحيح البخاري', scholar='الحافظ ابن حجر العسقلاني رحمه الله', short='فتح الباري', edition='نسخة المكتبة الشاملة'),
  dict(id='hajar-nuzha', file='0875AH/data/0852IbnHajarCasqalani/0852IbnHajarCasqalani.NuzhatNazar/0852IbnHajarCasqalani.NuzhatNazar.Shamela0001565-ara1', kind='book', mode='heads', name='نزهة النظر في توضيح نخبة الفكر', scholar='الحافظ ابن حجر العسقلاني رحمه الله', short='نزهة النظر', edition='نسخة المكتبة الشاملة'),
  dict(id='hajar-khisal', file='0875AH/data/0852IbnHajarCasqalani/0852IbnHajarCasqalani.KhisalMukaffira/0852IbnHajarCasqalani.KhisalMukaffira.ShamAY0034819-ara1', kind='book', mode='heads', name='الخصال المكفرة للذنوب المقدمة والمؤخرة', scholar='الحافظ ابن حجر العسقلاني رحمه الله', short='الخصال المكفرة', edition='نسخة المكتبة الشاملة'),
  dict(id='durar-saniyya', file='1450AH/data/1450CulamaNajd/1450CulamaNajd.DurarSaniyya/1450CulamaNajd.DurarSaniyya.Shamela0003055-ara1', kind='fatwa', mode='heads', name='الدرر السنية في الأجوبة النجدية', scholar='علماء نجد الأعلام', short='الدرر السنية', edition='جمع: عبد الرحمن بن محمد بن قاسم – 16 مجلداً'),
  dict(id='khudayr-sharh-alfiyyat-tabsira', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhAlfiyyatTabsira/1450CabdKarimKhudayr.SharhAlfiyyatTabsira.Shamela0023769-ara1', kind='book', mode='heads', name='شرح ألفية العراقي – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح ألفية العراقي للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-arbacina-nawawi', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhArbacinaNawawi/1450CabdKarimKhudayr.SharhArbacinaNawawi.Shamela0023423-ara1', kind='book', mode='heads', name='شرح الأربعين النووية – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح الأربعين النووية للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-bulugh-maram', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhBulughMaram/1450CabdKarimKhudayr.SharhBulughMaram.Shamela0022644-ara1', kind='book', mode='heads', name='شرح بلوغ المرام – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح بلوغ المرام للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-cumdat-ahkam', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhCumdatAhkam/1450CabdKarimKhudayr.SharhCumdatAhkam.Shamela0022645-ara1', kind='book', mode='heads', name='شرح عمدة الأحكام – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح عمدة الأحكام للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-ikhtisar-culum-hadith', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhIkhtisarCulumHadith/1450CabdKarimKhudayr.SharhIkhtisarCulumHadith.Shamela0023361-ara1', kind='book', mode='heads', name='شرح اختصار علوم الحديث – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح اختصار علوم الحديث للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-kitab-fitan', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhKitabFitan/1450CabdKarimKhudayr.SharhKitabFitan.Shamela0021741-ara1', kind='book', mode='heads', name='شرح كتاب الفتن من صحيح البخاري – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح كتاب الفتن من صحيح البخاري للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-kitab-hajj', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhKitabHajj/1450CabdKarimKhudayr.SharhKitabHajj.Shamela0023422-ara1', kind='book', mode='heads', name='شرح كتاب الحج من صحيح مسلم – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح كتاب الحج من صحيح مسلم للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-kitab-siyam', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhKitabSiyam/1450CabdKarimKhudayr.SharhKitabSiyam.Shamela0023745-ara1', kind='book', mode='heads', name='شرح كتاب الصيام من عمدة الفقه – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح كتاب الصيام من عمدة الفقه للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-kitab-tawhid', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhKitabTawhid/1450CabdKarimKhudayr.SharhKitabTawhid.Shamela0021709-ara1', kind='book', mode='heads', name='شرح كتاب التوحيد – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح كتاب التوحيد للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-muharrir', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhMuharrir/1450CabdKarimKhudayr.SharhMuharrir.Shamela0006366-ara1', kind='book', mode='heads', name='شرح المحرر في الحديث – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح المحرر في الحديث للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-muqaddimat-sunan-ibn-maja', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhMuqaddimatSunanIbnMaja/1450CabdKarimKhudayr.SharhMuqaddimatSunanIbnMaja.Shamela0027247-ara1', kind='book', mode='heads', name='شرح مقدمة سنن ابن ماجه – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح مقدمة سنن ابن ماجه للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-muqaddimat-tafsir-suyuti', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhMuqaddimatTafsirSuyuti/1450CabdKarimKhudayr.SharhMuqaddimatTafsirSuyuti.Shamela0025851-ara1', kind='book', mode='heads', name='شرح مقدمة التفسير للسيوطي – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح مقدمة التفسير للسيوطي للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-muwatta-malik', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhMuwattaMalik/1450CabdKarimKhudayr.SharhMuwattaMalik.Shamela0012399-ara1', kind='book', mode='heads', name='شرح الموطأ – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح الموطأ للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-nukhbat-fikr', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhNukhbatFikr/1450CabdKarimKhudayr.SharhNukhbatFikr.Shamela0025955-ara1', kind='book', mode='heads', name='شرح نخبة الفكر – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح نخبة الفكر للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-sharh-sunan-tirmidhi', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.SharhSunanTirmidhi/1450CabdKarimKhudayr.SharhSunanTirmidhi.Shamela0023777-ara1', kind='book', mode='heads', name='شرح سنن الترمذي – الخضير', scholar='الشيخ عبد الكريم الخضير', short='شرح سنن الترمذي للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-tacliq-cala-tafsir-jalalayn', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.TacliqCalaTafsirJalalayn/1450CabdKarimKhudayr.TacliqCalaTafsirJalalayn.Shamela0023842-ara1', kind='book', mode='heads', name='التعليق على تفسير الجلالين – الخضير', scholar='الشيخ عبد الكريم الخضير', short='التعليق على تفسير الجلالين للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='khudayr-tacliq-cala-tafsir-qurtubi', vol_label='الدرس', file='1450AH/data/1450CabdKarimKhudayr/1450CabdKarimKhudayr.TacliqCalaTafsirQurtubi/1450CabdKarimKhudayr.TacliqCalaTafsirQurtubi.Shamela0026047-ara1', kind='book', mode='heads', name='التعليق على تفسير القرطبي – الخضير', scholar='الشيخ عبد الكريم الخضير', short='التعليق على تفسير القرطبي للخضير', edition='دروس مفرغة من موقع الشيخ'),
  dict(id='umda', file='0600AH/data/0600CabdGhaniMaqdisi/0600CabdGhaniMaqdisi.CumdatAhkam/0600CabdGhaniMaqdisi.CumdatAhkam.Shamela0006075-ara1', kind='book', mode='heads',
       name='عمدة الأحكام من كلام خير الأنام', scholar='الحافظ عبد الغني المقدسي رحمه الله', short='عمدة الأحكام', edition='نسخة المكتبة الشاملة'),
  dict(id='albani-adab-sahih', file='1425AH/data/1420MuhammadNasirDinAlbani/1420MuhammadNasirDinAlbani.SahihAdabMufrad/1420MuhammadNasirDinAlbani.SahihAdabMufrad.Shamela0001341-ara1', kind='book', mode='heads',
       name='صحيح الأدب المفرد', scholar='الشيخ محمد ناصر الدين الألباني رحمه الله', short='صحيح الأدب المفرد', edition='نسخة المكتبة الشاملة'),
  dict(id='albani-adab-daif', file='1425AH/data/1420MuhammadNasirDinAlbani/1420MuhammadNasirDinAlbani.DacifAdabMufrad/1420MuhammadNasirDinAlbani.DacifAdabMufrad.Shamela0001346-ara1', kind='book', mode='heads',
       name='ضعيف الأدب المفرد', scholar='الشيخ محمد ناصر الدين الألباني رحمه الله', short='ضعيف الأدب المفرد', edition='نسخة المكتبة الشاملة'),
  # --- الشروح والدروس التي اختارها المستخدم (الإصدار 1.6.0)
  dict(id='sharh-tawhid-taysir', file='1250AH/data/1233SulaymanSibtIbnCabdWahhab/1233SulaymanSibtIbnCabdWahhab.Taysir/1233SulaymanSibtIbnCabdWahhab.Taysir.Shamela0002378-ara1', kind='book', mode='heads', name='تيسير العزيز الحميد في شرح كتاب التوحيد', scholar='الشيخ سليمان بن عبد الله بن محمد بن عبد الوهاب رحمه الله (ت 1233هـ)', short='تيسير العزيز الحميد', edition='نسخة المكتبة الشاملة (ترقيم موافق للمطبوع)', retitle=True, cat='sharh'),
  dict(id='sharh-tawhid-fathmajid', file='RAW19/2386.bok.json', kind='book', mode='shamela', name='فتح المجيد شرح كتاب التوحيد', scholar='الشيخ عبد الرحمن بن حسن آل الشيخ رحمه الله (ت 1285هـ)', short='فتح المجيد', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='sharh-tawhid-saadi', file='RAW19/8529.bok.json', kind='book', mode='shamela', name='القول السديد في مقاصد التوحيد', scholar='العلامة عبد الرحمن بن ناصر السعدي رحمه الله (ت 1376هـ)', short='القول السديد للسعدي', edition='دار النفائس', cat='sharh'),
  dict(id='sharh-tawhid-duwaish', file='RAW19/7593.bok.json', kind='book', mode='shamela', name='التوضيح المفيد لمسائل كتاب التوحيد', scholar='الشيخ عبد الله بن محمد الدويش رحمه الله (ت 1409هـ)', short='التوضيح المفيد للدويش', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='fawzan-usul', file='RAW19/8600.bok.json', kind='book', mode='shamela', name='شرح الأصول الثلاثة', scholar='العلامة صالح بن فوزان الفوزان', short='شرح الأصول الثلاثة للفوزان', edition='مؤسسة الرسالة – الطبعة الأولى 1427هـ', cat='sharh'),
  dict(id='uthaymeen-wasitiyya', file='RAW19/96858.bok.json', kind='book', mode='shamela', name='مذكرة على العقيدة الواسطية', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='مذكرة الواسطية لابن عثيمين', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='abbad-jibril', file='RAW19/11259.bok.json', kind='book', mode='shamela', name='شرح حديث جبريل في تعليم الدين', scholar='العلامة عبد المحسن بن حمد العباد البدر', short='شرح حديث جبريل للعباد', edition='نسخة المكتبة الشاملة', retitle='num', cat='sharh'),
  dict(id='saadi-durra', file='RAW19/7614.bok.json', kind='book', mode='shamela', name='الدرة البهية شرح القصيدة التائية في حل المشكلة القدرية', scholar='العلامة عبد الرحمن بن ناصر السعدي رحمه الله', short='الدرة البهية للسعدي', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='badr-tadhkira', file='RAW19/11093.bok.json', kind='book', mode='shamela', name='تذكرة المؤتسي شرح عقيدة الحافظ عبد الغني المقدسي', scholar='الشيخ عبد الرزاق بن عبد المحسن البدر', short='تذكرة المؤتسي للبدر', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='ibnabilizz-tahawiyya', file='RAW19/10777.bok.json', kind='book', mode='shamela', name='شرح العقيدة الطحاوية', scholar='الإمام ابن أبي العز الحنفي رحمه الله (ت 792هـ)', short='شرح الطحاوية لابن أبي العز', edition='طبعة وزارة الشؤون الإسلامية والأوقاف السعودية', cat='sharh'),
  dict(id='uthaymeen-riyad', file='RAW19/9260.bok.json', kind='book', mode='shamela', name='شرح رياض الصالحين', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='شرح رياض الصالحين لابن عثيمين', edition='دار الوطن – الرياض 1426هـ (ترقيم موافق للمطبوع)', cat='sharh'),
  dict(id='uthaymeen-arbain', file='RAW19/21812.bok.json', kind='book', mode='shamela', name='شرح الأربعين النووية', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='شرح الأربعين لابن عثيمين', edition='دار الثريا', retitle=True, cat='sharh'),
  dict(id='binbaz-ifham', file='RAW19/13282.bok.json', kind='book', mode='shamela', name='الإفهام في شرح عمدة الأحكام', scholar='العلامة عبد العزيز بن باز رحمه الله', short='الإفهام لابن باز', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='uthaymeen-bulugh', file='RAW19/29558.bok.json', kind='book', mode='shamela', name='فتح ذي الجلال والإكرام بشرح بلوغ المرام', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='فتح ذي الجلال لابن عثيمين', edition='المكتبة الإسلامية', cat='sharh'),
  dict(id='uthaymeen-muqaddima', file='RAW19/21521.bok.json', kind='book', mode='shamela', name='شرح مقدمة التفسير لابن تيمية', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='شرح مقدمة التفسير لابن عثيمين', edition='نسخة المكتبة الشاملة', cat='sharh'),
  dict(id='jibrin-umda', file='RAW19/7723.bok.json', kind='book', mode='shamela', name='شرح عمدة الأحكام', scholar='الشيخ عبد الله بن عبد الرحمن بن جبرين رحمه الله', short='شرح العمدة لابن جبرين', edition='دروس صوتية قام بتفريغها موقع الشبكة الإسلامية (islamweb)', vol_label='الدرس', cat='durus'),
  dict(id='humaid-durus', file='RAW19/7735.bok.json', kind='book', mode='shamela', name='دروس الشيخ صالح بن حميد', scholar='الشيخ صالح بن عبد الله بن حميد – إمام المسجد الحرام', short='دروس ابن حميد', edition='دروس صوتية قام بتفريغها موقع الشبكة الإسلامية (islamweb)', vol_label='الدرس', cat='durus'),
  dict(id='shuraim-durus', file='RAW19/7741.bok.json', kind='book', mode='shamela', name='دروس الشيخ سعود الشريم', scholar='الشيخ سعود بن إبراهيم الشريم – إمام المسجد الحرام سابقاً', short='دروس الشريم', edition='دروس صوتية قام بتفريغها موقع الشبكة الإسلامية (islamweb)', vol_label='الدرس', cat='durus'),
  dict(id='abbad-durus', file='RAW19/36993.bok.json', kind='book', mode='shamela', name='دروس الشيخ عبد المحسن العباد', scholar='العلامة عبد المحسن بن حمد العباد البدر', short='دروس العباد', edition='دروس صوتية قام بتفريغها موقع الشبكة الإسلامية (islamweb)', vol_label='الدرس', cat='durus'),
  dict(id='uthaymeen-zad-audio', file='RAW19/142264.bok.json', kind='book', mode='shamela', name='الشرح الصوتي لزاد المستقنع', scholar='العلامة محمد بن صالح العثيمين رحمه الله', short='الشرح الصوتي لزاد المستقنع', edition='تفريغ مكتوب لشرحين صوتيين للشيخ على زاد المستقنع', vol_label='الشرح', cat='durus'),
  dict(id='shinqiti-zad', file='RAW19/7696.bok.json', kind='book', mode='shamela', name='شرح زاد المستقنع', scholar='الشيخ محمد بن محمد المختار الشنقيطي', short='شرح الزاد للشنقيطي', edition='دروس صوتية قام بتفريغها موقع الشبكة الإسلامية (islamweb)', vol_label='الدرس', cat='durus'),
  # --- كتب الخطب المتقدمة (الإصدار 1.5.0): kind=khutab تظهر في قسم «خطب العلماء»
  dict(id='kh-abuubaid', file='RAW19/26510.bok.json', kind='khutab', group='classic', mode='shamela',
       name='الخطب والمواعظ', scholar='الإمام أبو عُبيد القاسم بن سلّام (ت 224هـ)', short='الخطب والمواعظ لأبي عبيد',
       edition='تحقيق: د. رمضان عبد التواب – مكتبة الثقافة الدينية – الطبعة الأولى (ترقيم موافق للمطبوع)'),
  dict(id='kh-ibnabdulwahhab', file='1225AH/data/1206IbnCabdWahhab/1206IbnCabdWahhab.KhutabMinbariyya/1206IbnCabdWahhab.KhutabMinbariyya.Shamela0007612-ara1', kind='khutab', group='classic', mode='heads',
       name='الخطب المنبرية', scholar='شيخ الإسلام محمد بن عبد الوهاب (ت 1206هـ)', short='الخطب المنبرية لابن عبد الوهاب',
       edition='ضمن مؤلفات الشيخ الإمام محمد بن عبد الوهاب – جامعة الإمام محمد بن سعود الإسلامية'),
  dict(id='kh-ibnjawzi', file='0600AH/data/0597IbnJawzi/0597IbnJawzi.TadhkiraFiWacz/0597IbnJawzi.TadhkiraFiWacz.Shamela0006858-ara1', kind='khutab', group='classic', mode='heads',
       name='التذكرة في الوعظ', scholar='الإمام أبو الفرج ابن الجوزي (ت 597هـ)', short='التذكرة في الوعظ لابن الجوزي',
       edition='نسخة المكتبة الشاملة – مواعظ مجالس، لا خطب جمعة بالمعنى الدقيق'),
]

PAGE = re.compile(r'PageV(\d+)P(\d+)')
QA_START = re.compile(r'^(السؤال\s+\S+(\s+\S+){0,3}\s+من\s+(ال)?فتوى\s+رقم|(ال)?فتوى\s+رقم\s*\(|س\s*\d*\s*:)')
FNO = re.compile(r'فتوى\s+رقم\s*\(\s*(\d+)\s*\)')

def clean(t):
    t = re.sub(r'\bms\d+\b', '', t)
    t = re.sub(r'<[^>]+>', '', t)
    t = t.replace('@QB@', '﴿').replace('@QE@', '﴾')
    t = re.sub(r'CHECK\s*\[([^\]]*)\]', r'\1', t)  # علامة مراجعة في OpenITI
    t = re.sub(r'(?:(?<=\s)|^)CHECK\s+(?=[\d\u0600-\u06FF*])\*?\s*', '', t)
    t = re.sub(r'(?<=[\u0621-\u064A])a(?![a-zA-Z])', ' ﷺ', t)  # رمز خط الشاملة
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
            # وحدة طويلة بلا عناوين: تُقسم عند بداية صفحة جديدة حفاظاً على دقة الإحالة
            if len(cur['t']) > 6000 and (p != cur['pe'] or v != cur['ve']):
                flush()
                base = re.sub(r'\s*\(تابع\)$', '', cur['title']) if cur['title'] else ''
                cur = {'title': (base + ' (تابع)') if base else '', 'sec': cur['sec'] or section, 't': '', 'v': v, 'p': p, 'pe': p, 've': v}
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
        if b.get('retitle'):  # عناوين عامة أو رقمية («1-»، «الشرح»، عنوان واحد للكتاب كله) تُستبدل بعنوان من النص
            from collections import Counter
            common = Counter(r[0] for r in rows).most_common(1)[0][0] if rows else ''
            prev = ''
            for r in rows:
                t0 = re.sub(r'^(CHECK|AUTO)\s*', '', r[0].replace('(تابع)', '').strip())
                generic = (not re.search(r'[\u0621-\u064A]', t0) or re.match(r'^(الشرح|صفحة \d+|من فوائد هذا الحديث:?\.?)$', t0)
                           or (t0 == common and len(rows) > 20))
                if not generic:
                    r[0] = re.sub(r'^[\-–\s\[]+|[\]\s]+$', '', r[0]); prev = r[0]; continue
                m = re.search(r'^(الحديث (?:ال)?\S+(?: \S+){0,3})', r[1], re.M)
                if not m and b['retitle'] == 'num':
                    m = re.search(r'^(\d+\s*[ـ\-–]\s*\S.{0,70})', r[1], re.M)
                if m:
                    prev = m.group(1).strip().rstrip(':') ; r[0] = prev
                elif prev:
                    r[0] = prev + ' (تابع)'
                else:
                    r[0] = ' '.join(r[1].split()[:8]) + '…'
        if b['kind'] == 'khutab':
            rows = [r for r in rows if r[0].strip() not in ('الغلاف', 'مقدمة المحقق')]
        if b['kind'] == 'khutab':  # عناوين الخطب المكررة («خطبة له أيضا») تُميَّز برقمها وأول كلماتها
            n = 0
            for r in rows:
                n += 1
                if not r[0].strip() or re.match(r'^(خطبة له أيضا|خطبة أيضا|خطبة أخرى|صفحة \d+)$', r[0].strip()):
                    r[0] = 'الخطبة %d: %s' % (n, ' '.join(r[1].split()[:7]))
                r[5] = ''
                r.append({})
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
            if b['kind'] in ('book', 'khutab') or r[5] != last:
                toc.append([i, r[0] if b['kind'] in ('book', 'khutab') else r[5], r[2], r[3]])
                last = r[5]
        m = {k: b[k] for k in ('id', 'kind', 'name', 'scholar', 'short', 'edition')}
        if b.get('group'): m['group'] = b['group']
        if b.get('cat'): m['cat'] = b['cat']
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
