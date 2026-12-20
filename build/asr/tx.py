import sys,time,json
from faster_whisper import WhisperModel
m=WhisperModel('/home/user/ext/asr/turbo',device='cpu',compute_type='int8',cpu_threads=4)
t=time.time()
segs,info=m.transcribe(sys.argv[1],language='ar',beam_size=1,vad_filter=True,condition_on_previous_text=False)
out=[[round(s.start,1),round(s.end,1),s.text.strip()] for s in segs]
json.dump({'dur':info.duration,'segs':out},open(sys.argv[2],'w'),ensure_ascii=False)
print('dur',round(info.duration),'s  took',round(time.time()-t),'s')
