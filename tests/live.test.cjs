'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const C=require('../app/access.js'),P=require('../app/park.js'),R=require('../app/live.js');
const {service,subscription}=require('../scripts/notify.cjs');
const board=require('../scripts/board.cjs');
const day='2026-12-12';
function fixture(){
 const start=C.create(P.demo(day));
 const cmd={op:'move',revision:0,date:day,place:'maple',id:'b0',start:540};
 const end=C.apply(start,'coach',cmd);
 const notices=R.record(start,end,cmd);
 return {start,end,cmd,notices};
}
test('one notice per affected account, previous field sees no destination',()=>{
 const {notices,end}=fixture();
 assert.equal(notices.filter(n=>n.id==='parent').length,1);
 assert.ok(!notices.some(n=>n.id==='outside'));
 assert.match(R.inbox(end,'parent',C.view(end,'parent').data)[0].rows[0],/Maple/);
 assert.deepEqual(R.inbox(end,'field',C.view(end,'field').data)[0].rows,[]);
 assert.ok(!JSON.stringify(end.inbox).includes('Maple'));
});
test('a correction, no change, unrelated hold and replacement',()=>{
 const {start,end,cmd}=fixture();
 assert.equal(R.changes(start,start,cmd).length,0);
 assert.equal(R.changes(start,end,{op:'post'}).length,0);
 const park={op:'park',revision:0,data:P.clone(start.data)};
 park.data.holds.push({id:'h',kind:'Maintenance',date:day,start:1150,end:1170,places:['oak'],note:''});
 const x=C.apply(start,'owner',park);
 const notices=R.record(start,x,park);
 assert.ok(notices.some(n=>n.id==='field'));
 assert.ok(!notices.some(n=>n.id==='other'));
 assert.equal(R.record(start,x,{op:'park',replace:true}).length,0);
 assert.deepEqual(x.inbox,{});
});
test('only public fields leave the visitor board and unsafe characters are escaped',()=>{
 const d=P.demo(day);d.name='<Example>';
 const text=board(d,day,'America/Chicago');
 assert.ok(text.includes('&lt;Example&gt;')&&text.includes('Oak Field'));
 for(const privateText of ['Falcons','Foxes','<Example>','Coach Blue','Junior doubles'])assert.equal(text.includes(privateText),false);
});
test('NWS filters expired or test alerts, enforces coordinates and rejects malformed feeds',async()=>{
 const f=async u=>{
  assert.equal(u,'https://api.weather.gov/alerts/active?point=36.0331,-86.7828');
  return {ok:true,json:async()=>({type:'FeatureCollection',features:[{properties:{status:'Test'}},{properties:{status:'Actual',expires:'2000-01-01'}},{properties:{status:'Actual',event:'Flood Warning'}}]})};
 };
 assert.equal((await R.weather('36.0331,-86.7828',f)).alerts.length,1);
 assert.throws(()=>R.point('999,888'));
 await assert.rejects(R.weather('35,-85',async()=>({ok:true,json:async()=>({})})));
});
const dummy={RELAY_PUBLIC_ORIGIN:'https://example.invalid',RELAY_DELIVERY:'live',TWILIO_ACCOUNT_SID:'demo',TWILIO_FROM:'+12025550100',TWILIO_AUTH_TOKEN:'example',RESEND_API_KEY:'example',RELAY_FROM:'test@example.invalid',VAPID_PUBLIC_KEY:'mock',VAPID_PRIVATE_KEY:'mock',VAPID_SUBJECT:'mailto:test@example.invalid'};
const people={parent:{sms:'+12025550110',email:'parent@example.invalid'}};
const sub={endpoint:'https://fcm.googleapis.com/fcm/send/example',keys:{auth:'A'.repeat(22),p256dh:'B'.repeat(87)}};
test('external delivery off by default, push endpoint restricted, consent required',()=>{
 const {end,notices}=fixture(),db={club:end};
 const s=service({},people);
 assert.throws(()=>s.select(db,'parent',{email:true}));
 assert.throws(()=>subscription({...sub,endpoint:'https://example.invalid'}));
 assert.deepEqual(s.enqueue(db,notices).jobs,[]);
 assert.deepEqual(service(dummy,people).enqueue(db,notices).jobs,[]);
});
test('mock SMS, email and browser push receive a private sign-in prompt only',async()=>{
 const {end,notices}=fixture(),captured=[];
 const s=service(dummy,people,async(url,opt)=>{captured.push([url,String(opt.body)]);return {ok:true};},async(sub,message)=>{captured.push([sub.endpoint,message]);});
 const db=s.enqueue(s.select({club:end},'parent',{email:true,push:true,sms:true,subscription:sub}),notices);
 assert.equal(db.jobs.length,3);
 for(const j of db.jobs)assert.equal(await s.deliver(db,j),'accepted');
 assert.equal(captured.length,3);
 assert.match(captured[0][0],/twilio/);assert.match(captured[1][0],/resend/);assert.match(captured[2][0],/fcm/);
 assert.ok(!/Falcons|Maple|Jordan|Riley/.test(JSON.stringify(captured)));
 const disabled=s.select(db,'parent',{});
 assert.equal(disabled.jobs.length,0);
 assert.equal(await s.deliver(disabled,db.jobs[0]),'skipped');
});
test('provider failure, revocation and changed contact details are handled',async()=>{
 const {end,notices}=fixture(),p=structuredClone(people);
 const s=service(dummy,p,async()=>{throw Error('offline');});
 const db=s.enqueue(s.select({club:end},'parent',{sms:true}),notices);
 assert.equal(await s.deliver(db,db.jobs[0]),'failed');
 p.parent.sms='+12025550111';assert.equal(await s.deliver(db,db.jobs[0]),'skipped');
 p.parent.sms=people.parent.sms;db.club.users=db.club.users.filter(x=>x.id!=='parent');
 assert.equal(await s.deliver(db,db.jobs[0]),'skipped');
});
