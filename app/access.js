'use strict';
const Club=(()=>{
 const P=typeof module!=='undefined'?require('./park.js'):Park;
 const guard=(test,msg='You do not have access to that action.')=>{if(!test)throw Error(msg);};
 const member=(s,id)=>s.users.find(x=>x.id===id);
 const groups=s=>s.groups.concat(s.data.venues.map(v=>({id:'field_'+v.id,name:v.name,type:'Field',bookings:s.data.bookings.filter(b=>b.place===v.id).map(b=>b.id)})));
 const belongs=(u,g)=>!!u&&!!g&&(u.role==='Operator'||u.groups.includes(g.id));
 const getRooms=(s,u)=>groups(s).filter(g=>belongs(u,g));
 const safeText=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n&&!/[\0-\x1f]/.test(x);
 function create(data){
   const s={data,revision:0,users:[{id:'owner',name:'Park operator',role:'Operator',groups:[]}],groups:[],posts:[],audit:[],blocked:[]};
   if(data.sample&&data.venues.some(v=>v.id==='oak')){
     s.groups=[
       {id:'falcons',name:'Falcons',type:'Team',bookings:['b0']},
       {id:'comets',name:'Comets',type:'Team',bookings:['b1']},
       {id:'soccer',name:'Junior soccer',type:'League',bookings:data.bookings.filter(b=>b.sport==='Soccer').map(b=>b.id)},
       {id:'tennis',name:'Racquet league',type:'League',bookings:data.bookings.filter(b=>b.sport==='Tennis').map(b=>b.id)}
     ];
     const soccer=['falcons','soccer','field_oak'];
     s.users.push(...[
       ['admin','Casey','Admin',['soccer']],['coach','Jordan','Coach',soccer],
       ['parent','Riley','Parent',soccer],['other','Drew','Parent',['falcons']],
       ['league','Alex','Parent',['soccer']],['field','Morgan','Parent',['field_oak']],
       ['coach2','Sam','Coach',['comets','soccer']],['outside','Taylor','Parent',['tennis']]
     ].map(([id,name,role,groups])=>({id,name,role,groups})));
   }
   return s;
 }
 const eligible=(s,u,b)=>{
   if(!b||!['Coach','Admin'].includes(u.role))return [];
   const rows=getRooms(s,u).filter(g=>g.bookings.includes(b.id));
   const full=rows.some(g=>g.type==='Team'||(u.role==='Admin'&&g.type==='League'));
   const fieldsOnly=u.role==='Admin'&&rows.some(g=>g.type==='Field');
   return s.data.venues.filter(v=>P.fits(v,b.sport)&&(full||(fieldsOnly&&u.groups.includes('field_'+v.id)))).map(v=>v.id);
 };
 const blocked=(s,a,b)=>s.blocked.some(([x,y])=>x===a&&y===b||x===b&&y===a);
 function view(s,id){
   const u=member(s,id);guard(u);
   const owner=u.role==='Operator',rooms=getRooms(s,u),d=s.data;
   const visible=d.bookings.filter(b=>rooms.some(g=>g.bookings.includes(b.id)));
   const changes=owner?[]:visible.map(b=>({id:b.id,places:eligible(s,u,b)})).filter(x=>x.places.length);
   const showVenue=v=>rooms.some(g=>g.id==='field_'+v.id)||visible.some(b=>b.place===v.id)||changes.some(c=>c.places.includes(v.id));
   const venues=d.venues.filter(showVenue);
   const data=owner?d:{name:d.name,home:d.home,venues,
     bookings:visible.map(({id,place,title,date,start,length,sport,kind,pending})=>({id,place,title,date,start,length,sport,kind,pending:!!pending})),
     holds:d.holds.map(h=>({date:h.date,kind:h.kind,note:h.note,start:h.start,end:h.end,places:h.places.filter(i=>venues.some(v=>v.id===i))})).filter(h=>h.places.length)};
   const people=s.users.filter(x=>owner||x.id===id||rooms.some(g=>belongs(x,g))).map(x=>owner?x:{id:x.id,name:x.name,role:x.role,groups:rooms.filter(g=>belongs(x,g)).map(g=>g.id)});
   const posts=s.posts.filter(x=>rooms.some(g=>g.id===x.room)&&(!x.to||((x.to===id||x.by===id)&&belongs(member(s,x.by),rooms.find(g=>g.id===x.room))&&belongs(member(s,x.to),rooms.find(g=>g.id===x.room))&&!blocked(s,x.by,x.to))));
   return {revision:s.revision,user:u,data,rooms,people,posts,changes,audit:owner?s.audit:[],muted:s.blocked.filter(x=>x[0]===id).map(x=>x[1])};
 }
 function windows(s,id,bid,place){
   const u=member(s,id),b=s.data.bookings.find(b=>b.id===bid);
   guard(u&&eligible(s,u,b).includes(place));
   return Array.from({length:91},(_,n)=>P.windows(s.data,b,P.plus(b.date,n),place));
 }
 function apply(input,id,a,uuid,now=new Date().toISOString()){
   guard(a&&a.revision===input.revision,'The calendar or inbox changed. Refresh before saving.');
   let s=P.clone(input);
   const u=member(s,id);guard(u);
   const owner=u.role==='Operator';
   const rooms=getRooms(s,u);
   const audit=body=>{s.audit=[{when:now,name:u.name,body},...s.audit].slice(0,250);};
   const room=rooms.find(x=>x.id===a.room);
   const selection=()=>{guard(Array.isArray(a.groups)&&a.groups.length&&a.groups.every(i=>rooms.some(g=>g.id===i)),'Assign at least one group.');return [...new Set(a.groups)];};
   switch(a.op){
     case 'park':{
       guard(owner);
       P.validate(a.data);
       if(a.replace){s=create(a.data);s.revision=input.revision;}
       else{
         s.data=a.data;
         for(const g of s.groups)g.bookings=g.bookings.filter(i=>s.data.bookings.some(b=>b.id===i));
         // Reattach returning fixtures to existing teams and leagues only.
         if(a.restoreLinks?.length){
           const prior=new Set(input.data.bookings.map(b=>b.id));
           const nowIds=new Set(s.data.bookings.map(b=>b.id));
           for(const [gid,bid] of a.restoreLinks){
             const room=s.groups.find(g=>g.id===gid);
             guard(room&&nowIds.has(bid)&&!prior.has(bid),'Refresh the calendar before restoring assignments.');
             if(!room.bookings.includes(bid))room.bookings.push(bid);
           }
         }
         const valid=groups(s).map(g=>g.id);
         for(const m of s.users)m.groups=m.groups.filter(x=>valid.includes(x));
       }
       audit(a.replace?'Replaced the facility calendar and reset memberships.':'Updated the facility calendar.');break;
     }
     case 'move':{
       guard(Object.keys(a).every(k=>['revision','op','id','date','start','place'].includes(k)));
       const b=s.data.bookings.find(b=>b.id===a.id);
       guard(eligible(s,u,b).includes(a.place));
       guard(typeof a.date==='string'&&/^20\d\d-\d\d-\d\d$/.test(a.date)&&P.span(b.date,a.date)>=0&&P.span(b.date,a.date)<=90&&Number.isInteger(a.start),'Select a time within the 90-day window.');
       const next={...b,date:a.date,start:a.start,place:a.place,...(b.pending?{pending:false}:{})};
       guard(!P.issue(s.data,next),'That time is unavailable. Check turnover and shared teams or staff.');
       const body=b.title+' · '+P.when(s.data,b)+' → '+P.when(s.data,next);
       Object.assign(b,next);P.validate(s.data);audit(body);
       s.data.log=[{name:'Moved · '+b.title,body,date:b.date},...s.data.log].slice(0,50);
       break;
     }
     case 'group':{
       guard(owner&&['Team','League'].includes(a.type)&&safeText(a.name,42));
       guard(Array.isArray(a.bookings)&&a.bookings.every(i=>s.data.bookings.some(b=>b.id===i)));
       const old=s.groups.find(g=>g.id===a.id);
       guard(!a.id||old);
       const g={id:a.id||uuid(),name:a.name.trim(),type:old?.type||a.type,bookings:[...new Set(a.bookings)]};
       guard(!s.groups.some(x=>x.id!==g.id&&x.type===g.type&&P.norm(x.name)===P.norm(g.name)),'That group name is already used.');
       if(old)Object.assign(old,g);else s.groups.push(g);
       audit('Updated '+g.type+' · '+g.name);break;
     }
     case 'user':{
       guard(owner&&['Parent','Coach','Admin'].includes(a.role)&&safeText(a.name,38));
       const old=member(s,a.id);guard(!a.id||(old&&old.role!=='Operator'));
       const accounts=selection();
       if(a.role==='Coach')guard(rooms.some(g=>accounts.includes(g.id)&&g.type==='Team'),'Assign the coach to at least one team.');
       const x={id:old?.id||uuid(),role:a.role,name:a.name.trim(),groups:accounts};
       guard(!s.users.some(y=>x.id!==y.id&&P.norm(x.name)===P.norm(y.name)),'Choose a distinct display name.');
       if(old)Object.assign(old,x);else s.users.push(x);
       audit('Updated '+x.role+' · '+x.name);break;
     }
     case 'revoke':{
       guard(owner&&a.id!=='owner'&&member(s,a.id));
       audit('Revoked access for '+member(s,a.id).name);
       s.users=s.users.filter(x=>x.id!==a.id);
       s.posts=s.posts.filter(x=>x.by!==a.id&&x.to!==a.id);
       s.blocked=s.blocked.filter(x=>!x.includes(a.id));break;
     }
     case 'post':{
       guard(room&&safeText(a.body,600)&&typeof a.to==='string');
       if(a.to){
         guard(['Parent','Coach'].includes(u.role)&&['Parent','Coach'].includes(member(s,a.to)?.role));
         const target=member(s,a.to);
         guard(target&&a.to!==id&&belongs(target,room)&&!blocked(s,id,a.to),'Recipient unavailable in this group.');
       }
       s.posts.push({id:uuid(),room:room.id,by:id,to:a.to,body:a.body.trim(),when:now});
       guard(s.posts.length<=10000,'Message archive full. Remove older posts first.');break;
     }
     case 'remove':{
       const p=s.posts.find(x=>x.id===a.id);
       guard(p&&rooms.some(g=>g.id===p.room)&&(p.by===id||(!p.to&&owner)));
       s.posts=s.posts.filter(x=>x!==p);break;
     }
     case 'block':{
       guard(room&&a.to!==id&&belongs(member(s,a.to),room));
       if(s.blocked.some(x=>x[0]===id&&x[1]===a.to))s.blocked=s.blocked.filter(x=>x[0]!==id||x[1]!==a.to);
       else s.blocked.push([id,a.to]);break;
     }
     default:throw Error('Unknown action.');
   }
   s.revision++;return s;
 }
 return {create,view,apply,windows};
})();
if(typeof module!=='undefined')module.exports=Club;
