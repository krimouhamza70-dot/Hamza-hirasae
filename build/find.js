// أداة مساعدة للمراجعة: node build/find.js "عبارة" [bukhari,muslim] [n]
const path=require('path');const {norm}=require('../app/js/norm.js');const store={};global.IMAM={reg:(k,v)=>store[k]=v};
const q=norm(process.argv[2]);const cols=(process.argv[3]||'bukhari,muslim,riyad').split(',');const N=+(process.argv[4]||3);
if(cols[0]==='quran'){require('../app/data/quran.js');const Q=store.quran;let k=0;Q.ayat.forEach((s,i)=>s.forEach((a,j)=>{if(k<N*4&&norm(a).includes(q)){k++;console.log(`${i+1}:${j+1}`,Q.surahs[i].name,a)}}));process.exit()}
for(const c of cols){require(`../app/data/hadith/${c}.js`);const p=store['hadith:'+c];let k=0;for(const it of p.items){if(norm(it[2]).includes(q)){console.log(`--${c} #${it[1]} [${it[5]}] `+it[2].replace(/\s+/g,' ').slice(0,+(process.argv[5]||300)));if(++k>=N)break}}if(!k)console.log('--'+c+': لا شيء')}
