// node test.cjs <path to better-sqlite3> <path to extension>
const S=require(process.argv[2]),ext=process.argv[3];const d=new S(':memory:');
const t0=performance.now();d.loadExtension(ext,'sqlite3_icu_init');d.prepare("select icu_load_collation('root@colNumeric=yes','NAME_SORT')").run();
console.log(process.platform,process.arch,'node',process.version,'load ms',(performance.now()-t0).toFixed(1));
const names=['Zorro','Élite','apple','Apple','Part 10','Part 2','eagle','Fox','Øre','Ñandú','nap','Łódź','lodz','Über','umbra','straße','strasse','Čapek','cap','Жизнь','アニメ','日本','Æon','  spazio','9 vite','10 cose',"L'amica",'La vita','emoji 🎬',''];
d.exec('create table t(n text)');const ins=d.prepare('insert into t values(?)');names.forEach(n=>ins.run(n));
const db=d.prepare('select n from t order by n collate NAME_SORT, rowid').pluck().all();
const js=names.toSorted(new Intl.Collator(undefined,{numeric:true}).compare);
console.log('ICU :',db.join(' | '));console.log('same as JS Intl:',JSON.stringify(db)===JSON.stringify(js));if(JSON.stringify(db)!==JSON.stringify(js)){process.exitCode=1;console.log('Intl:',js.join(" | "))}
// speed, 100k names
d.exec('create table big(id integer primary key,n text)');const w=['Élite','apple','Zorro','Part','the','Ñandú','Fox','ore','Über','night'];let x=7;const r=()=>(x=(x*1103515245+12345)&0x7fffffff);
d.transaction(()=>{const p=d.prepare('insert into big(n) values(?)');for(let i=0;i<1e5;i++)p.run(`${w[(r()>>8)%10]} ${w[(r()>>8)%10]} ${(r()>>8)%5000}`)})();
const time=(l,f)=>{const a=[];for(let i=0;i<5;i++){const t=performance.now();f();a.push(performance.now()-t)}a.sort((p,q)=>p-q);console.log(l.padEnd(34),a[2].toFixed(0)+' ms')};
time('page of 50, order by NOCASE',()=>d.prepare('select n from big order by n collate nocase limit 50').all());
time('page of 50, order by ICU',()=>d.prepare('select n from big order by n collate NAME_SORT limit 50').all());
time('all 100k, order by NOCASE',()=>d.prepare('select n from big order by n collate nocase').all());
time('all 100k, order by ICU',()=>d.prepare('select n from big order by n collate NAME_SORT').all());
time('all 100k, sorted in JS',()=>d.prepare('select n from big').pluck().all().sort(new Intl.Collator(undefined,{numeric:true}).compare));
const p=new S(':memory:');p.exec('create table big as select 1 id, \'x\' n');p.exec('delete from big');
const rows=d.prepare('select id,n from big').all();p.transaction(()=>{const q=p.prepare('insert into big values(?,?)');rows.forEach(o=>q.run(o.id,o.n))})();
time("LIKE '%fox%' without extension",()=>p.prepare("select count(*) from big where n like '%fox%'").get());
time("LIKE '%fox%' with extension",()=>d.prepare("select count(*) from big where n like '%fox%'").get());
console.log("'É' LIKE 'é' without/with:",p.prepare("select 'É' like 'é' v").get().v,d.prepare("select 'É' like 'é' v").get().v);
