// أداة مساعدة: node build/ftitles2.js كلمة1 كلمة2 … — عناوين فتاوى ابن باز التي تحتوي إحدى الكلمات
const fs=require('fs'),path=require('path');const {norm}=require('../app/js/norm.js');const st={};global.IMAM={reg:(k,v)=>st[k]=v};
const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../app/data/manifest.json')));
for(const f of man.fatwa){require('../app/data/fatwa/'+f.id+'.js');}
for(const w of process.argv.slice(2)){const n=norm(w);const hits=[];for(const f of man.fatwa)for(const r of st['fatwa:'+f.id])if(norm(r[1]).includes(n))hits.push(r[0]+' | '+r[1]+' | '+r[3].length);console.log('## '+w+' ('+hits.length+')');hits.sort((a,b)=>a.length-b.length).slice(0,7).forEach(h=>console.log('  '+h))}
