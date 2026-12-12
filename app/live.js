'use strict';
const ParkLive=(()=>{
 const C=typeof module!=='undefined'?require('./access.js'):Club;
 const P=typeof module!=='undefined'?require('./park.js'):Park;
 function changes(before,after,cmd){
   if(!['move','park'].includes(cmd.op)||cmd.replace)return [];
   const notices=[];
   for(const {id} of after.users){
     const prev=C.view(before,id).data,next=C.view(after,id).data;
     const rows=[],ids=[];
     const oldById=new Map(prev.bookings.map(b=>[b.id,b])),existing=new Set(next.bookings.map(b=>b.id));
     const placed=(d,b)=>[b.date,b.start,b.length,b.place,b.pending===true,b.title,b.sport,b.kind,P.space(d,b.place)?.name];
     for(const b of next.bookings){
       const old=oldById.get(b.id);
       const label=(d,x)=>x.pending?'awaiting a new time':P.when(d,x);
       if(!old||JSON.stringify(placed(prev,old))!==JSON.stringify(placed(next,b))){
         ids.push(b.id);
         rows.push(`${b.title} · ${label(next,b)}`);
       }
     }
     if(prev.bookings.some(a=>!existing.has(a.id)))rows.push('A booking left your schedule. Check your current list.');
     const member=after.users.find(x=>x.id===id);
     const holds=d=>d.holds.flatMap(h=>{
       const places=h.places.filter(v=>member.role==='Operator'||member.groups.includes('field_'+v)||[...prev.bookings,...next.bookings].some(b=>b.place===v&&b.date===h.date&&b.start<h.end&&b.start+b.length+(P.space(d,v)?.buffer||0)>h.start));
       return places.length?[[h.kind,places,h.date,h.start,h.end,h.note]]:[];
     });
     const weather=JSON.stringify(holds(prev))!==JSON.stringify(holds(next));
     if(rows.length||weather)notices.push({id,ids:ids.slice(0,6),title:weather?'Facility status changed':'Schedule updated',rows:rows.slice(0,6),more:Math.max(0,rows.length-6)});
   }
   return notices;
 }
 function record(before,after,cmd,now=new Date().toISOString()){
   if(cmd.replace&&cmd.op==='park'){after.inbox={};return [];}
   after.inbox={...before.inbox};
   if(['user','revoke'].includes(cmd.op)&&cmd.id)delete after.inbox[cmd.id];
   if(cmd.op==='group')after.inbox={};
   const list=changes(before,after,cmd);
   for(const item of list){
     // Persist no booking details. Re-check visibility before displaying the current schedule.
     const notice={ids:item.ids,title:item.title,when:now,count:item.rows.length+item.more};
     after.inbox[item.id]=[notice,...(after.inbox[item.id]||[])].slice(0,20);
   }
   return list;
 }
 function inbox(s,id,visible){
   return (s.inbox?.[id]||[]).map(({ids,...a})=>({...a,rows:(ids||[]).map(key=>visible.bookings.find(b=>b.id===key)).filter(Boolean).map(b=>b.title+' · '+P.when(visible,b))}));
 }
 function point(raw){
   if(typeof raw!=='string'||!/^[-+]?\d{1,2}(\.\d{1,6})?,\s*[-+]?\d{1,3}(\.\d{1,6})?$/.test(raw.trim()))throw Error('Enter latitude, longitude in decimal degrees.');
   const [a,b]=raw.split(',').map(Number);if(Math.abs(a)>90||Math.abs(b)>180)throw Error('Coordinates outside the valid range.');
   return [a,b].map(x=>x.toFixed(4)).join(',');
 }
 async function weather(raw,fetcher=fetch){
   const location=point(raw);
   const r=await fetcher('https://api.weather.gov/alerts/active?point='+location,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/geo+json'}});
   if(!r.ok)throw Error('NWS unavailable.');
   const data=await r.json();
   if(!Array.isArray(data.features)||data.type!=='FeatureCollection')throw Error('Invalid advisory feed.');
   const alerts=data.features.map(f=>f.properties).filter(a=>a?.status==='Actual'&&a.messageType!=='Cancel'&&(!a.expires||Date.parse(a.expires)>Date.now())).map(a=>({name:String(a.event||'Weather advisory').slice(0,110),text:String(a.headline||'').slice(0,240),expires:a.expires})).slice(0,12);
   return {location,checked:new Date().toISOString(),updated:data.updated,alerts};
 }
 function board(d,date){
   const lines=d.venues.map(v=>{
     const holds=d.holds.filter(h=>h.date===date&&h.places.includes(v.id)).sort((a,b)=>a.start-b.start);
     return {name:v.name,status:holds.map(h=>`${h.kind} ${P.clock(h.start)} – ${P.clock(h.end)}`).join(' · ')||'No closure posted',
       bookings:d.bookings.filter(b=>b.date===date&&b.place===v.id&&!b.pending).sort(P.sort).map(b=>`${P.clock(b.start)} – ${P.clock(b.start+b.length)} · ${b.sport}`)};
   });
   return {name:d.name,date,lines};
 }
 return {changes,record,inbox,point,weather,board};
})();
if(typeof module!=='undefined')module.exports=ParkLive;
