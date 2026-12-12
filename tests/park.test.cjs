const P=require('../app/park.js'),test=require('node:test'),a=require('node:assert/strict');
const base='2026-12-12',sample=()=>P.validate(P.demo(base));
const storm={id:'rain',date:base,start:540,end:660,kind:'Weather delay',places:['oak','maple','cedar'],note:'Wet surface'};
const request={id:'request',place:'oak',date:base,start:480,length:50,tags:'',title:'Clinic',kind:'Lesson',sport:'Soccer'};
test('opening, closing and turnover boundaries apply in both directions',()=>{
 const d=sample();
 a.equal(P.issue(d,request),'');
 a.match(P.issue(d,{...request,length:51}),/Booked/);
 a.match(P.issue(d,{...request,start:479}),/hours/);
 a.equal(P.issue(d,{...request,start:1140}),'');
 a.match(P.issue(d,{...request,start:1141}),/hours/);
 a.match(P.issue(d,{...request,place:'birch'}),/sport/);
 a.equal(P.issue(d,{...request,start:610,length:10}),'');
 a.ok(P.issue(d,{...request,start:609,length:10}));
});
test('across-space team and staff conflicts and search results agree',()=>{
 const d=sample(),b={...request,place:'maple',start:540,length:60};
 a.equal(P.issue(d,b),'');
 a.match(P.issue(d,{...b,tags:'falcons'}),/Shared/);
 a.match(P.issue(d,{...b,tags:'COACH    Blue, second'}),/Shared/);
 a.equal(P.first(d,b,0)[0].start,540);
 a.equal(P.first(d,{...b,tags:'coach blue'},0)[0].start,660);
});
test('day and minute wheels match full conflict checks in 21,600 cases',()=>{
 const d=P.impact(sample(),storm,'soon').copy;
 for(const v of d.venues)for(const length of [15,60,93]){
   const b={...request,place:v.id,sport:v.sports[0],tags:'Coach Blue',length};
   const w=P.windows(d,b);
   for(let m=0;m<1440;m++)a.equal(w.some(([i,j])=>m>=i&&m<=j),!P.issue(d,{...b,start:m}));
 }
});
test('weekly preview flags the conflict and leaves other dates available',()=>{
 const d=sample(),rows=P.series(d,{...request,start:540,length:1},4);
 a.equal(rows[0].why.startsWith('Booked'),true);
 a.equal(rows.filter(i=>!i.why).length,3);
 a.equal(rows.at(-1).x.date,'2027-01-02');
 a.equal(new Set(rows.map(x=>x.x.series)).size,1);
});
test('rain comparison is reversible and retains unaffected bookings',()=>{
 const d=sample(),before=JSON.stringify(d);
 const fast=P.impact(d,storm,'soon'),stay=P.impact(d,storm,'stay'),clock=P.impact(d,storm,'clock'),hold=P.impact(d,storm,'hold');
 a.deepEqual(fast.metrics,{total:5,saved:5,same:2,days:0,moves:2,delay:280});
 a.equal(stay.metrics.delay,505);a.equal(stay.metrics.moves,0);
 a.equal(clock.metrics.days,3);a.ok(clock.changes.every(c=>c.after.start===c.before.start));
 a.equal(hold.metrics.saved,0);
 a.equal(JSON.stringify(d),before);
 for(const result of [fast,stay,clock,hold]){
   P.validate(result.copy);
   for(const b of d.bookings)if(!result.changes.some(c=>c.before.id===b.id))
    a.deepEqual(result.copy.bookings.find(x=>x.id===b.id),b);
 }
});
test('partial games restart in full and seven-day exhaustion remains visible',()=>{
 const d=sample(),h={...storm,places:['oak'],start:581,end:602};
 const partial=P.impact(d,h,'soon');a.equal(partial.changes.length,1);
 const b=partial.changes[0];a.equal(b.before.length,b.after.length);a.ok(b.after.start>=581);
 const all={...storm,places:['oak','maple'],start:0,end:1440};
 d.holds=Array.from({length:7},(_,i)=>({...all,id:'h'+i,date:P.plus(base,i+1)}));
 d.bookings=P.dayList(d,base);
 const pending=P.impact(d,all,'soon');
 a.equal(pending.metrics.saved,0);a.ok(pending.changes.every(c=>c.after.pending));
 P.validate(pending.copy);
});
test('every recovery mode respects booking and closure rules across shifts',()=>{
 for(let i=0;i<24;i++){
  const h={...storm,start:i*60,end:Math.min(1440,i*60+83)};
  for(const mode of ['soon','stay','clock','hold']){
    const r=P.impact(sample(),h,mode);
    P.validate(r.copy);
    for(const {before,after} of r.changes){
      a.ok(after.pending||after.date>before.date||after.start>=before.start);
      a.equal(before.length,after.length);
      a.equal(before.sport,after.sport);
    }
  }
 }
});
test('calendar file escapes names, omits pending and keeps tags private',()=>{
 const d=sample(),rows=[{...request,title:'Pair; A, B',tags:'PRIVATE'}, {...request,id:'b',pending:true}];
 const x=P.calendar(d,rows);
 a.match(x,/DTSTART:20261212T080000/);a.match(x,/DTEND:20261212T085000/);
 a.ok(x.includes('Pair\\; A\\, B'));a.ok(!x.includes('PRIVATE'));a.equal(x.split('BEGIN:VEVENT').length,2);
});
test('bad restores and changes to facility hours are rejected',()=>{
 const d=sample();
 a.throws(()=>P.validate({...d,venues:d.venues.concat(d.venues[0])}));
 a.throws(()=>P.validate({...d,home:'2026-02-31'}));
 a.throws(()=>P.validate({...d,holds:[storm]}));
 d.venues[0].open=660;a.throws(()=>P.validate(d),/hours/);
});
