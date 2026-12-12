const P=require('../app/park.js'),C=require('../app/access.js'),a=require('node:assert/strict'),test=require('node:test');
const date='2026-12-12',init=()=>C.create(P.demo(date));
const apply=(s,id,c)=>C.apply(s,id,{revision:s.revision,...c},()=> 'new'+s.revision);
const request={op:'move',id:'b0',date,start:540,place:'maple'};
test('parents have read-only schedules and no private staff data',()=>{
 const s=init(),v=C.view(s,'other');
 a.equal(v.data.bookings.length,1);a.equal(v.changes.length,0);a.ok(!JSON.stringify(v).includes('Coach Blue'));
 a.ok(!v.people.some(x=>x.id==='outside'));a.ok(!v.data.queue);
 for(const op of ['move','park','user','group','pass','revoke'])a.throws(()=>apply(s,'parent',{...request,op,data:s.data}));
 a.throws(()=>C.windows(s,'parent','b0','oak'));
});
test('coaches can move their own games only, with fixed metadata',()=>{
 const s=init(),v=C.view(s,'coach');a.equal(v.changes.length,1);
 a.ok(v.data.bookings.some(x=>x.id==='b1'));
 a.throws(()=>apply(s,'coach',{...request,id:'b1'}));
 a.throws(()=>apply(s,'coach',{...request,length:99}));
 a.throws(()=>apply(s,'coach',{...request,place:'cedar'}));
 a.throws(()=>apply(s,'coach',{...request,start:600}),/unavailable/);
 a.throws(()=>apply(s,'coach',{...request,date:'2027-12-01'}));
 const next=apply(s,'coach',request);
 a.deepEqual(next.data.bookings[0],{...s.data.bookings[0],place:'maple'});
 a.equal(next.audit.length,1);
 a.equal(C.view(next,'parent').data.bookings.find(x=>x.id==='b0').place,'maple');
 a.equal(C.view(next,'field').data.bookings.some(x=>x.id==='b0'),false);
 a.throws(()=>C.apply(next,'coach',{...request,revision:0},()=> 'unused'),/changed/);
});
test('an admin is scoped by league or explicit venue assignments',()=>{
 const s=init();a.equal(apply(s,'admin',request).data.bookings[0].place,'maple');
 a.throws(()=>apply(s,'admin',{...request,id:'b7',place:'birch'}));
 a.throws(()=>apply(s,'admin',{op:'park',data:s.data}));
 const adj=apply(s,'owner',{op:'user',id:'admin',role:'Admin',groups:['field_oak'],name:'Casey'});
 a.throws(()=>apply(adj,'admin',request));
 a.ok(apply(adj,'admin',{...request,place:'oak',start:950}));
});
test('comments require current membership and direct messages require both sides',()=>{
 const s=init(),comment={op:'post',body:'New time?',room:'falcons',to:''};
 const c=apply(s,'parent',comment);
 a.equal(C.view(c,'other').posts.length,1);
 a.equal(C.view(c,'league').posts.length,0);
 a.throws(()=>apply(c,'other',{op:'remove',id:c.posts[0].id}));
 a.throws(()=>apply(c,'parent',{...comment,room:'tennis'}));
 a.throws(()=>apply(c,'parent',{...comment,to:'outside'}));
 a.throws(()=>apply(c,'parent',{...comment,to:'league'}));
 const dm=apply(c,'parent',{...comment,to:'coach',body:'Direct'});
 for(const id of ['owner','league','other','admin','outside'])a.ok(!C.view(dm,id).posts.some(x=>x.body==='Direct'));
 for(const id of ['coach','parent'])a.ok(C.view(dm,id).posts.some(x=>x.body==='Direct'));
 const blocked=apply(dm,'coach',{op:'block',room:'falcons',to:'parent'});
 a.throws(()=>apply(blocked,'parent',{...comment,to:'coach'}));
 a.ok(!C.view(blocked,'coach').posts.some(x=>x.body==='Direct'));
});
test('league and field chats never grant authority or include outsiders',()=>{
 const s=init();
 for(const [room,to] of [['soccer','league'],['field_oak','field']]){
   const x=apply(s,'parent',{op:'post',room,to,body:'Shared group'});
   a.equal(C.view(x,to).posts.length,1);a.equal(C.view(x,'outside').posts.length,0);
   a.equal(C.view(x,to).changes.length,0);
 }
});
test('revocation, membership changes and park replacement remove access',()=>{
 const s=init(),dm=apply(s,'parent',{op:'post',room:'falcons',to:'coach',body:'Hello'});
 const x=apply(dm,'owner',{op:'user',id:'coach',name:'Jordan',role:'Coach',groups:['comets']});
 a.equal(C.view(x,'coach').posts.length,0);a.equal(C.view(x,'parent').posts.length,0);
 const y=apply(x,'owner',{op:'revoke',id:'coach'});
 a.throws(()=>C.view(y,'coach'));a.throws(()=>apply(y,'coach',request));
 const z=apply(y,'owner',{op:'park',data:{...s.data,sample:false},replace:true});
 a.equal(z.users.length,1);a.equal(z.posts.length,0);
});
