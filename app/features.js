function offlineView(s,id){
 const view=Club.view(s,id);return {...view,inbox:ParkLive.inbox(s,id,view.data),delivery:{chosen:s.channels?.[id]||{},available:{},live:false,status:[]},watch:s.watch};
}
const stamp=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function summaryWatch(w){
 if(!w)return secure&&clubState.location?'Checking advisories…':'U.S. weather alerts';
 if(w.error)return 'Weather check unavailable';
 if(Date.now()-Date.parse(w.checked)>660000||Date.now()-Date.parse(w.updated)>1800000)return 'Weather data may be stale';
 return w.alerts.length?w.alerts.length+' NWS alert'+(w.alerts.length===1?'':'s'):'No active alerts returned';
}
// Reevaluate age even when the app is idle, including a disconnected review device.
setInterval(()=>{
 const w=clubState?.watch;
 if(w&&owner()){
   const label=document.querySelector('.features [data-act="monitor"] span');
   if(label)label.textContent=summaryWatch(w);
   if($('weatherLabel'))$('weatherLabel').textContent=summaryWatch(w);
 }
},30000);
function featureBar(){
 const count=clubState.inbox.length,w=clubState.watch;
 return `<div class="features">${B('alerts',`Alerts${count?' · '+count:''}`,'feat')}
 ${owner()?B('monitor',ic('rain',17)+`<span>${H(summaryWatch(w))}</span>`,'feat grow '+(w&&(w.error||w.alerts?.length)?'warn':''))+B('qr','Park QR','feat'):''}
 ${owner()?'':`<small>${secure?'Park time · '+H(clubState.zone):'Private role preview'}</small>`}</div>`;
}
async function pushChoice(){
 if(!('serviceWorker' in navigator)||!('Notification' in window)||!('PushManager' in window))throw Error('Use a supported browser or an installed home screen app.');
 if(await Notification.requestPermission()!=='granted')throw Error('Notification permission was declined.');
 await navigator.serviceWorker.register('/worker.js');
 const r=await navigator.serviceWorker.ready;
 const key=clubState.delivery.pub.replace(/-/g,'+').replace(/_/g,'/');
 const sub=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(key),x=>x.charCodeAt(0))});
 return sub.toJSON();
}
function alertsPanel(){
 const t=clubState.delivery,items=clubState.inbox;
 const channels=[['sms','Text message'],['email','Email'],['push','Browser push']];
 const desc=secure?(t.live?'Only verified, configured channels can be enabled.':'External delivery is off. Your in-app updates are active.'):'Preview only. Choose channels to simulate preferences. Nothing leaves this browser.';
 popup('Schedule alerts',`<div class="mininote">${desc}</div>
 <div class="vsub">Latest changes</div><div class="recents" role="region" aria-label="Latest changes" tabindex="0">${items.map(a=>`<div class="notice"><strong>${H(a.title)}</strong><small>${H(stamp(a.when))}${a.count?' · '+a.count+' affected':''}</small>${a.rows.map(r=>`<div class="alertline">${H(r)}</div>`).join('')}</div>`).join('')||'<p>Changes to your schedule will appear here.</p>'}</div>
 <small>Check your schedule for current times. Only your assigned groups are included.</small>
 <div class="vsub">My delivery preferences</div>
 ${channels.map(([id,label])=>`<label class="channel"><input type="checkbox" id="notify${id}" ${t.chosen[id]?'checked':''} ${secure&&!t.available[id]?'disabled':''}>${label}<small>${!secure?'Preview':!t.available[id]?'Setup needed':id==='push'?'This browser':'Verified address'}</small></label>`).join('')}
 <small>By enabling texts, you agree to schedule alerts. Frequency varies. Message and data rates may apply. Reply STOP to opt out.</small>
 ${B('savealerts',secure?'Save preferences':'Save preview preferences','primary full')}
 ${t.status.length?'<div class="vsub">Delivery attempts</div>'+t.status.map(x=>`<p>${H(x.channel)} · ${H(x.state)} · ${H(stamp(x.when))}</p>`).join('')+'<small>Accepted means the provider took the request. Receipt is unconfirmed.</small>':''}`);
 action.savealerts=async()=>{
   const options=Object.fromEntries(channels.map(([id])=>[id,$('notify'+id).checked]));
   if(secure){
     if(options.push&&!t.chosen.push)options.subscription=await pushChoice();
     const r=await rpc({op:'channels',...options});if(!r)return;
     clubState=r.state;d=clubState.data;
     if(t.chosen.push&&!options.push&&'serviceWorker'in navigator){
       const reg=await navigator.serviceWorker.getRegistration().catch(()=>null);
       const sub=await reg?.pushManager.getSubscription();if(sub)await sub.unsubscribe().catch(()=>{});
     }
   }else{
     offlineDb.channels={...offlineDb.channels,[clubState.user.id]:options};
     offlinePersist();clubState=offlineView(offlineDb,clubState.user.id);
   }
   modal.close();render();toast('Preferences saved.');
 };
}
function monitor(){
 if(!owner())return;
 const w=clubState.watch;
 const loc=clubState.location||w?.location||(d.sample?'36.0331,-86.7828':'');
 popup('Weather watch',`<div class="vsub">National Weather Service · U.S.</div>
 <div class="mininote"><b id="weatherLabel">${H(summaryWatch(w))}</b>${w?`<br>Checked ${H(stamp(w.checked))} · ${H(w.location)}${w.updated?'<br>Feed updated '+H(stamp(w.updated)):''}`:''}</div>
 ${w?.alerts?.map(a=>`<div class="notice"><strong>${H(a.name)}</strong><p>${H(a.text)}</p>${a.expires?`<small>Expires ${H(stamp(a.expires))}</small>`:''}</div>`).join('')||''}
 ${inp('point','Park latitude, longitude',loc,'text','placeholder="36.0331,-86.7828"')}
 <small>${d.sample?'Sample location near Brentwood, TN. ':''}Checking sends these coordinates to weather.gov. ${secure?'The service checks every five minutes until stopped.':'This preview checks once, while online.'}</small>
 ${B('checkweather',secure&&clubState.location?'Refresh weather':secure?'Start monitoring':'Check now','secondary full')}
 ${secure&&clubState.location?B('stopweather','Stop monitoring','link'):''}
 <p>An empty feed does not mean conditions are safe. Follow local safety procedures. Only the operator can change the schedule.</p>
 ${B('reviewweather','Review closures','primary full')}`);
 action.checkweather=async()=>{
   const location=ParkLive.point(get('point'));
   if(secure){
     if(!await change({op:'watch',point:location}))return;
     monitor();await pollWeather();
   }else{
     if(offlineDb.lastCheck>Date.now()-30000)throw Error('Wait 30 seconds between checks.');
     offlineDb.lastCheck=Date.now();offlinePersist();
     const initial=offlineDb;
     toast('Checking weather.gov…');
     let watch;
     try{watch=await ParkLive.weather(location);}catch{watch={location,checked:new Date().toISOString(),error:true,alerts:[]};}
     if(offlineDb!==initial||!owner())return;
     offlineDb.watch=watch;clubState.watch=watch;offlinePersist();render();
     if($('point'))monitor();
   }
 };
 action.stopweather=async()=>{if(await change({op:'watch',point:''}))monitor();};
 action.reviewweather=()=>weather();
}
async function pollWeather(){
 for(let i=0;i<13&&$('point')&&clubState?.location&&!clubState.watch;i++){
   await new Promise(resolve=>setTimeout(resolve,900));
   if(!$('point')||get('point')!==clubState.location)return;
   const r=await rpc({op:'state'});if(!r||!$('point')||!owner())return;
   if(r.state.watch){clubState=r.state;d=clubState.data;render();monitor();return;}
 }
}
function shareQR(){
 if(!owner())return;
 const url=secure&&clubState.board?location.origin+'/park/'+clubState.board:'';
 const board=ParkLive.board(d,day);
 const status=board.lines.map(x=>x.name+' · '+x.status).join('\n');
 const payload=url||[board.name,day,'Status snapshot',status].join('\n');
 const tooLong=new TextEncoder().encode(payload).length>1000;
 let svg='';
 if(!tooLong){
   qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
   const qr=qrcode(0,'M');qr.addData(payload);qr.make();
   svg=qr.createSvgTag({cellSize:6,margin:24,scalable:true});
 }
 popup('Park QR',`<div class="vsub">${H(d.name)}</div>
 <div class="mininote">${url?'Read-only link · Refreshes every minute. '+(location.protocol==='http:'?'Local review only. Phones need a hosted HTTPS address.':'Anyone with this link can see space status, sports and times.'):'Status snapshot · '+nice(day)+'. Scanning shows closure text. It will not update.'}</div>
 ${svg?`<div class="qrbox">${svg}</div>`:'<p>Too much text for a reliable scan. Use a live link or the visitor page.</p>'}
 ${url?`<p class="boardurl">${H(url)}</p>`:''}
 <div class="vacts">${svg?B('saveqr','Save QR code','secondary'):''}${B('copyqr',url?'Copy link':'Copy status','primary')}</div>
 ${secure?`<small>${url?'Disabling the link retires this code.':'Enable a read-only link for anyone who has it. Shows park and space names, sports, times and closure status. Member and booking names are hidden.'}</small>${B('flipboard',url?'Disable visitor link':'Enable visitor link',url?'danger full':'secondary full')}`:'<small>For a link that updates with the schedule, use the private service and enable a visitor link.</small>'}`);
 action.saveqr=()=>download('Park-QR.svg',svg,'image/svg+xml');
 action.copyqr=()=>copy(payload);
 action.flipboard=async()=>{if(secure&&await change({op:'board',enabled:!url}))shareQR();};
}
const liveActions={qr:shareQR,monitor,alerts:alertsPanel};
