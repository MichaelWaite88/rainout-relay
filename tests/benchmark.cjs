'use strict';
// Fixed grid of synthetic closures on the same example day. Each starts from the untouched schedule.
const P=require('../app/park.js'),assert=require('node:assert/strict');
const day='2026-12-12',d=P.demo(day),venues=d.venues.filter(x=>!x.indoor).map(x=>x.id);
let count=0,affected=0,noEffect=0,advantage=0,draw=0,worse=0,unpaired=0,totalSame=0,totalFlex=0;
const rows=[];
for(let mask=1;mask<8;mask++)for(let start=480;start<=1080;start+=15)for(const duration of [30,60,90,120,180,240]){
 const h={id:'storm',date:day,kind:'Weather delay',places:venues.filter((v,i)=>mask & 1<<i),note:'',start,end:start+duration};
 const result=['soon','stay','clock','hold'].map(mode=>{
   const r=P.impact(d,h,mode),{copy,metrics,changes}=r;
   P.validate(copy);assert.equal(copy.bookings.length,d.bookings.length);
   const old=d.bookings.filter(x=>x.date===day&&h.places.includes(x.place)&&x.start<h.end&&x.start+x.length>h.start);
   assert.deepEqual(changes.map(x=>x.before.id).sort(),old.map(x=>x.id).sort());
   const affected=new Set(old.map(x=>x.id));let total=0;
   for(const x of copy.bookings){
    const orig=d.bookings.find(b=>b.id===x.id);
    if(!affected.has(x.id)){assert.deepEqual(x,orig);continue;}
    assert.equal(x.length,orig.length);assert.equal(x.sport,orig.sport);
    if(mode==='hold')assert.ok(x.pending);
    if(x.pending)continue;
    const difference=(Date.parse(x.date)-Date.parse(orig.date))/60000+x.start-orig.start;
    assert.ok(difference>=0);total+=difference;
    if(mode==='stay')assert.equal(x.place,orig.place);
    if(mode==='clock')assert.equal(x.start,orig.start);
   }
   assert.equal(total,metrics.delay);
   // Check played bookings directly without invoking the app's overlap or validity routines.
   const placed=copy.bookings.filter(x=>!x.pending);
   for(const [i,b] of placed.entries()){
    const v=d.venues.find(v=>v.id===b.place);
    assert.ok(v.sports.includes(b.sport)&&b.start>=v.open&&b.start+b.length+v.buffer<=v.close);
    if(b.date===day&&h.places.includes(b.place))assert.ok(b.start>=h.end||b.start+b.length<=h.start);
    for(const other of placed.slice(i+1)){
     if(b.date!==other.date)continue;
     const same=b.place===other.place, tags=x=>x.tags.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
     const pad=same?v.buffer:0;
     if(same||tags(b).some(t=>tags(other).includes(t)))assert.ok(b.start+b.length+pad<=other.start||other.start+other.length+pad<=b.start);
    }
   }
   return metrics;
 });
 const [f,s]=result;count++;
 if(!f.total)noEffect++;
 else if(f.saved!==f.total||s.saved!==s.total)unpaired++;
 else {affected++;totalFlex+=f.delay;totalSame+=s.delay;if(f.delay<s.delay)advantage++;else if(f.delay===s.delay)draw++;else worse++;}
 rows.push([h.places.join('+'),start,duration,f.total,f.saved,s.saved,f.delay,s.delay,s.delay-f.delay]);
}
if(process.argv.includes('--csv')){
 console.log('outdoors,startMinute,duration,affected,placedEarliest,placedOriginal,delayEarliest,delayOriginal,minutesDifference');
 for(const row of rows)console.log(row.join(','));
}else console.log(JSON.stringify({scenarios:count,plans:count*4,noEffect,unpaired,affected,advantage,draw,worse,totalSame,totalFlex},null,2));
