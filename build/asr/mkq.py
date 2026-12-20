import json,urllib.request,urllib.parse
SRC=[('uthaymeen','124_20240804','محمد بن صالح بن عثيمين'),('fawzan','20200217_20200217_1156','صالح بن فوزان الفوزان'),('sudais','httpwww.archive.orgcreate_1','عبدالرحمن السديس'),('shuraim','ansarel7abib_404','سعود بن إبراهيم الشريم'),('binbaz','Khottab_ibn-Baz','عبد العزيز بن عبد الله بن باز')]
lists=[]
for key,ident,who in SRC:
    d=json.load(urllib.request.urlopen('https://archive.org/metadata/'+ident))
    fs=[f for f in d['files'] if f['name'].lower().endswith('.mp3') and 600<=float(f.get('length') or 0)<=2400]
    fs.sort(key=lambda f:f['name'])
    lists.append([dict(k=key,who=who,item=ident,server=d['workable_servers'][0] if key!='uthaymeen' else 'ia601900.us.archive.org',dir=d['dir'],name=f['name'],len=float(f['length']),title_item=d['metadata'].get('title')) for f in fs])
    print(key,len(fs))
q=[];i=0
while any(lists):
    for l in lists:
        if l: q.append(l.pop(0))
json.dump(q,open('queue.json','w'),ensure_ascii=False,indent=0)
print(len(q),'total hours audio',round(sum(x['len'] for x in q)/3600,1))
