'use strict';
const webpush=require('web-push');
const crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const channels=['sms','email','push'];
function subscription(sub){
 let u;
 try{u=new URL(sub.endpoint);}catch{throw Error('Invalid push subscription.');}
 const safe=['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com'];
 if(u.protocol!=='https:'||!safe.includes(u.hostname)||u.username||u.password||u.port||u.hash||u.href.length>2048||
   !/^[A-Za-z0-9_-]{87}$/.test(sub.keys?.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth))throw Error('Unsupported push service or keys.');
 return {endpoint:u.href,keys:{p256dh:sub.keys.p256dh,auth:sub.keys.auth}};
}
function service(env,contacts={},http=fetch,push=webpush.sendNotification.bind(webpush)){
 const {TWILIO_ACCOUNT_SID:sid,TWILIO_AUTH_TOKEN:token,TWILIO_FROM:from,RESEND_API_KEY:key,RELAY_FROM:mail,VAPID_PUBLIC_KEY:pub,VAPID_PRIVATE_KEY:priv,VAPID_SUBJECT:subject,RELAY_PUBLIC_ORIGIN:origin}=env;
 const live=!!(env.RELAY_DELIVERY==='live'&&origin&&new URL(origin).protocol==='https:');
 const enabled=id=>({
  sms:!!(live&&sid&&token&&from&&/^\+[1-9]\d{7,14}$/.test(contacts[id]?.sms)),
  email:!!(live&&key&&mail&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacts[id]?.email)),
  push:!!(live&&pub&&priv&&subject)
 });
 function fingerprint(id,k,p){return hash(k==='push'?p.subscription?.endpoint||'':contacts[id]?.[k]||'');}
 function chosen(id,k,p){return !!(p?.[k]&&enabled(id)[k]&&fingerprint(id,k,p)===p[k]);}
 function preferences(db,id){
   const p=db.prefs?.[id],available=enabled(id);
   return {available,chosen:Object.fromEntries(channels.map(k=>[k,chosen(id,k,p)])),pub:available.push?pub:'',live,
    status:(db.jobs||[]).filter(j=>j.id===id).slice(-6).reverse().map(({channel,state,when})=>({channel,state,when}))};
 }
 function select(db,id,cmd){
   const opts=enabled(id),p={};
   if(cmd.push){
     p.subscription=subscription(cmd.subscription||db.prefs?.[id]?.subscription);
     if(Object.entries(db.prefs||{}).some(([other,v])=>id!==other&&v.subscription?.endpoint===p.subscription.endpoint))throw Error('Use a separate browser profile for each account.');
   }
   for(const k of channels)if(cmd[k]){
     if(!opts[k])throw Error('That channel has not been configured.');
     p[k]=fingerprint(id,k,p);
   }
   return {...db,prefs:{...db.prefs,[id]:p},jobs:(db.jobs||[]).filter(j=>j.id!==id||j.state!=='queued'||p[j.channel]===j.dest)};
 }
 function enqueue(db,list){
   const jobs=[...(db.jobs||[])];
   for(const {id} of list){
     const p=db.prefs?.[id];
     for(const k of channels)if(chosen(id,k,p))jobs.push({uid:crypto.randomUUID(),id,channel:k,dest:p[k],state:'queued',when:new Date().toISOString()});
   }
   return {...db,jobs:jobs.filter((j,i)=>j.state==='queued'||i>=jobs.length-500)};
 }
 async function deliver(db,job){
   const {id,channel:k}=job,p=db.prefs?.[id];
   if(!db.club.users.some(x=>x.id===id)||!chosen(id,k,p)||p[k]!==job.dest)return 'skipped';
   const message=`Rainout Relay: A schedule you follow changed. Sign in to check the latest update. ${origin}/`;
   const signal=AbortSignal.timeout(10000);
   try{
    if(k==='push'){
      await push(p.subscription,JSON.stringify({title:'Rainout Relay',body:'A schedule you follow changed. Sign in to check the latest update.'}),{TTL:900,timeout:10000,vapidDetails:{publicKey:pub,privateKey:priv,subject}});
      return 'accepted';
    }
    const r=k==='email'?await http('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':job.uid},body:JSON.stringify({from:mail,to:[contacts[id].email],subject:'Your park schedule changed',text:message}),signal,redirect:'error'}):
      await http(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(sid+':'+token).toString('base64')},body:new URLSearchParams({To:contacts[id].sms,From:from,Body:message+' Reply STOP to opt out.'}),signal,redirect:'error'});
    return r.ok?'accepted':'failed';
   }catch{return 'failed';}
 }
 return {preferences,select,enqueue,deliver};
}
module.exports={service,subscription};
