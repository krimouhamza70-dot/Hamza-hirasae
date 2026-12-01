// node build/ftitles.js "regex on normalized title" [n]
const {norm}=require('../app/js/norm.js');const s={};global.IMAM={reg:(k,v)=>s[k]=v};const m=require('../app/data/manifest.json');
const re=new RegExp(process.argv[2]);let k=0;
for(const f of m.fatwa){require('../app/data/fatwa/'+f.id+'.js');for(const r of s['fatwa:'+f.id]){if(re.test(norm(r[1]))&&k++<(+process.argv[3]||25))console.log(r[0],r[1],'|',r[3].length)}}
