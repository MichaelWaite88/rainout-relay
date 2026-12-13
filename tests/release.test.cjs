'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../app/park.js'),C=require('../app/access.js'),L=require('../app/live.js');
const date='2026-12-12';
const seed=()=>P.demo(date);
const storm={id:'h',date,kind:'Weather delay',note:'',places:['oak','maple','cedar'],start:540,end:660};
test('a game finished before a closure is never played twice, even during turnover',()=>{
 const data=seed();
 for(const start of [600,601,605,609]){
  const hold={...storm,start,end:615,places:['oak']};
  const r=P.impact(data,hold,'soon');
  a.equal(r.changes.length,0);P.validate(r.copy);
  a.deepEqual(P.dayList(r.copy,date),P.dayList(data,date));
  a.ok(!P.issue(r.copy,{...data.bookings[0],id:'later',start:615,length:5}));
 }
 const h={...storm,start:601,end:603,places:['oak']};
 const b={...data.bookings[0],id:'late',length:4,start:604};
 a.match(P.issue(P.impact(data,h,'soon').copy,b),/Booked/);
});
test('restoring a cancellation also restores team and league assignments and parent alerts',()=>{
 const s=C.create(seed());
 const data={...s.data,bookings:s.data.bookings.filter(b=>b.id!=='b0')};
 const gone=C.apply(s,'owner',{op:'park',revision:0,data});
 a.equal(C.view(gone,'other').data.bookings.length,0);
 const cmd={op:'park',revision:1,data:s.data,restoreLinks:[['falcons','b0'],['soccer','b0']]};
 const back=C.apply(gone,'owner',cmd);
 const notices=L.record(gone,back,cmd);
 a.ok(notices.some(n=>n.id==='other'));
 a.equal(C.view(back,'other').data.bookings[0].id,'b0');
 a.ok(C.view(back,'admin').changes.some(x=>x.id==='b0'));
 a.throws(()=>C.apply(gone,'parent',cmd));
 a.throws(()=>C.apply(gone,'owner',{...cmd,restoreLinks:[['falcons','b4']]}));
});
test('dates outside the supported calendar never appear as available',()=>{
 const s=seed(),b={...s.bookings[0],date:'2099-12-31'};
 for(const date of ['2100-01-01','1999-12-31','2027-02-29']){
  a.deepEqual(P.windows(s,b,date),[]);a.ok(P.issue(s,{...b,date}));
 }
 a.ok(P.series(s,b,2)[1].why);a.equal(P.validDay('2028-02-29'),true);
});
test('no movement for an empty closure and no new times when everything is held',()=>{
 const d=seed();
 for(const mode of ['soon','stay','clock','hold']){
  a.equal(P.impact(d,{...storm,start:0,end:480},mode).metrics.total,0);
 }
 const r=P.impact(d,storm,'hold');P.validate(r.copy);
 a.equal(r.metrics.saved,0);a.equal(r.copy.bookings.filter(x=>x.pending).length,5);
});
test('a midday closure can redirect one group indoors while a shared staff booking stays fixed',()=>{
 const d=seed(),b=d.bookings.find(x=>x.id==='b7');
 b.tags='Coach Blue';
 a.match(P.issue(d,b),/Shared/);
 b.tags='New coach';
 const r=P.impact(d,storm,'soon');
 a.equal(r.changes.find(x=>x.before.id==='b7').after.place,'birch');
 a.equal(r.changes.find(x=>x.before.id==='b0').after.start,660);
 P.validate(r.copy);
});
test('weather feed failures do not schedule changes and canceled alerts are excluded',async()=>{
 await a.rejects(L.weather('36,-86',async()=>({ok:false})));
 const a1=await L.weather('36,-86',async()=>({ok:true,json:async()=>({type:'FeatureCollection',features:[{properties:{status:'Actual',messageType:'Cancel',event:'Ended'}}]})}));
 a.deepEqual(a1.alerts,[]);
});
test('calendar export folds long names, rolls midnight into next day and omits private tags',()=>{
 const d=seed(),b={...d.bookings[0],date:'2026-12-31',place:'maple',start:1380,length:60,title:'Équipe 🏆'.repeat(6)};
 const ics=P.calendar(d,[b]);
 a.match(ics,/DTEND:20270101T000000/);a.ok(!ics.includes('Coach Blue'));
 for(const line of ics.split('\r\n'))a.ok(Buffer.byteLength(line)<=75);
 a.ok(ics.replaceAll('\r\n ','').includes(b.title));
});
test('tournament makeup dates also stop at the end of 2099',()=>{
 const R=require('../app/engine.js'),d={...R.sample(),date:'2099-12-31'};
 const b=d.games[0],c=R.calendar(d,R.plan(d),b,0);
 a.equal(c.dayOpen(1),false);a.equal(c.next(0,600),null);
 a.throws(()=>R.move(d,R.plan(d),b.s,1,660,0));
});
