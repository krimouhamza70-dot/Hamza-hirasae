# يفرّغ قائمة queue.json تسجيلاً تسجيلاً؛ يتخطى ما فُرّغ؛ يحفظ out/<k>/<n>.json
import json,os,time,urllib.parse,urllib.request,hashlib,traceback
from faster_whisper import WhisperModel
Q=json.load(open('/home/user/ext/asr/queue.json'))
m=WhisperModel('/home/user/ext/asr/turbo',device='cpu',compute_type='int8',cpu_threads=4)
for i,x in enumerate(Q):
    h=hashlib.sha1((x['item']+'/'+x['name']).encode()).hexdigest()[:10]
    out='/home/user/ext/asr/out/%s/%s.json'%(x['k'],h)
    if os.path.exists(out): continue
    os.makedirs(os.path.dirname(out),exist_ok=True)
    url='https://%s%s/%s'%(x['server'],x['dir'],urllib.parse.quote(x['name']))
    tmp='/home/user/ext/asr/audio/cur.mp3'
    try:
        t0=time.time(); urllib.request.urlretrieve(url,tmp)
        segs,info=m.transcribe(tmp,language='ar',beam_size=1,vad_filter=True,condition_on_previous_text=False)
        S=[[round(s.start,1),round(s.end,1),s.text.strip()] for s in segs]
        json.dump(dict(x,src='https://archive.org/details/%s'%x['item'],file_url='https://archive.org/download/%s/%s'%(x['item'],urllib.parse.quote(x['name'])),dur=info.duration,segs=S,model='whisper-large-v3-turbo'),open(out+'.tmp','w'),ensure_ascii=False)
        os.replace(out+'.tmp',out)
        print(time.strftime('%H:%M'),i,x['k'],x['name'][:40],round(info.duration),'s in',round(time.time()-t0),'s',flush=True)
    except Exception as e:
        print('ERR',i,x['name'],e,flush=True)
