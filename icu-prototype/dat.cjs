// lists / repacks an ICU .dat archive: node dat.cjs in.dat [out.dat regex]
const fs=require('fs');const [,,i,o,re]=process.argv;const b=fs.readFileSync(i);
const h=b.readUInt16LE(0),n=b.readUInt32LE(h);const it=[];
for(let k=0;k<n;k++){const no=b.readUInt32LE(h+4+k*8),d=b.readUInt32LE(h+8+k*8);const e=b.indexOf(0,h+no);it.push({name:b.toString('latin1',h+no,e),d})}
it.forEach((x,k)=>x.data=b.subarray(h+x.d,k+1<n?h+it[k+1].d:b.length));
if(!o){const g={};for(const x of it){const p=x.name.split('/');const key=p.length>2?p[1]:'(root)';g[key]=(g[key]||0)+x.data.length}console.log(n,g);console.log(it.filter(x=>x.name.split('/').length==2).map(x=>[x.name,x.data.length]).filter(x=>!/^icudt\d+l\/[a-z]{2,3}(_\w+)?\.res$/.test(x[0])).join('\n'));process.exit()}
const r=new RegExp(re);const s=it.filter(x=>r.test(x.name.slice(x.name.indexOf('/')+1)));
let no=4+s.length*8;const names=s.map(x=>{const q=no;no+=x.name.length+1;return q});let off=(no+15)&~15;
const body=Buffer.alloc(off);body.writeUInt32LE(s.length,0);const parts=[];
s.forEach((x,k)=>{body.writeUInt32LE(names[k],4+k*8);body.write(x.name,names[k],'latin1');body.writeUInt32LE(off,8+k*8);const pad=(16-x.data.length%16)%16;parts.push(x.data,Buffer.alloc(pad,0xaa));off+=x.data.length+pad});
fs.writeFileSync(o,Buffer.concat([b.subarray(0,h),body,...parts]));console.log(s.length,'items',off+h,'bytes');
