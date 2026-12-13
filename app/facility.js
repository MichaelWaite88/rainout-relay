(async()=>{

'use strict';
if(document.documentElement.dataset.access!=='local'&&(location.hash==='#tournament'||location.hash.startsWith('#view=')))return;
const $=id=>document.getElementById(id),P=Park,root=$('main'),modal=$('modal'),H=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const paths={
 plus:'M5 12h14M12 5v14',x:'M6 6l12 12M18 6 6 18',back:'M15 6l-6 6 6 6',forward:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',next:'M4 12h16m-6-6 6 6-6 6',
 star:'M12 3l3 6 6 .9-4.5 4.4 1.1 6-5.6-3-5.6 3 1-6L3 10l6-1z',
 cal:'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M7 14h2m4 0h2m-8 3h2',
 search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 clock:'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 share:'M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
 rain:'M6 15a5 5 0 0 1 1-10 6 6 0 0 1 11 3 4 4 0 0 1 0 8M10 14l-3 6m8-6-3 6',
 field:'M2 5h20v14H2zM12 5v14M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 9h3v6H2M22 9h-3v6h3',
 court:'M3 4h18v16H3zM6 4v16M18 4v16M3 12h18M6 7h12M6 17h12M12 7v10',
 home:'M3 10l9-7 9 7v11H3zM9 21v-8h6v8',menu:'M4 6h16M4 12h16M4 18h16',
 undo:'M8 4l-5 5 5 5M4 9h11a6 6 0 0 1 0 12h-3',check:'M4 13l5 5L20 6',
 file:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5'
};
const ic=(k,n=17)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="${paths[k]}"/></svg>`;
const B=(act,txt,cls='secondary',atts='')=>`<button type="button" data-act="${act}" class="${cls}" ${atts}>${txt}</button>`;
const ib=(act,icon,title,cls='vicon')=>B(act,ic(icon,18),cls,`aria-label="${H(title)}" title="${H(title)}"`);
const opts=(list,sel)=>list.map(x=>{const [key,val]=Array.isArray(x)?x:[x,x];return `<option value="${H(key)}" ${key===sel?'selected':''}>${H(val)}</option>`;}).join('');
const sel=(id,name,list,v)=>`<label class="lab">${name}<select id="${id}">${opts(list,v)}</select></label>`;
const inp=(id,name,val='',type='text',more='')=>`<label class="lab">${name}<input id="${id}" type="${type}" value="${H(val)}" ${more}></label>`;
const dayInput=(id,v)=>inp(id,'Date',v,'date','min="2000-01-01" max="2099-12-31"');
const get=id=>$(id).value.trim();
const tm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const readTime=id=>{const [h,m]=get(id).split(':').map(Number);return 60*h+m;};
const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('');
const localDate=()=>new Date().toLocaleDateString('sv-SE');
const nice=(date)=>P.fmt(date,{month:'short',day:'numeric',year:'numeric'});
const line=(b)=>P.clock(b.start)+' – '+P.clock(b.start+b.length);
const secure=document.documentElement.dataset.access==='local';
const KEY='rainout-relay-venue-2';
let originalRecord=null,storageConflict=false;
let d,day,view='day',filter='All',sport='',fav=new Set(),history=[],timer,stored=true,action={},safeToSave=true;
if(!secure)try{
 const raw=originalRecord=localStorage.getItem(KEY);
 if(raw){const a=JSON.parse(raw);d=P.validate(a.data);day=P.validDay(a.day)?a.day:d.home;fav=new Set(a.fav||[]);}
}catch{safeToSave=false;stored=false;}
if(!d){d=P.demo(localDate());day=d.home;}
/* COMMUNITY */
// Keep a stale second tab from replacing work already saved by another tab.
function stale(){
 if(secure||!safeToSave)return false;
 try{
   const other=localStorage.getItem(KEY);
   if(other!==originalRecord&&JSON.stringify(JSON.parse(other)?.data)!==JSON.stringify(JSON.parse(originalRecord)?.data)){
     storageConflict=true;stored=false;
     return true;
   }
 }catch{stored=false;}
 return false;
}
function keepCalendar(data){
 if(!safeToSave||storageConflict)return;
 try{
   const snapshot=JSON.stringify({data,day,fav:[...fav]});
   localStorage.setItem(KEY,snapshot);originalRecord=snapshot;stored=true;
 }catch{stored=false;}
}
function save(){
 if(!safeToSave||secure||clubState?.user.role!=='Operator')return;
 if(!stale()&&!groupsChanged())keepCalendar(d);
}
function toast(t){
 const e=modal.open?$('feedback'):$('toast');if(!e)return;
 e.textContent=t;clearTimeout(timer);timer=setTimeout(()=>{e.textContent='';},4100);
}
function popup(title,body,cls=''){
 action={};modal.className='vmodal '+cls;
 modal.innerHTML=`<div class="modalhead"><h2 id="heading">${title}</h2>${ib('close','x','Close','icon')}</div>${body}<div id="feedback" role="alert"></div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function commit(data,msg,date=day,reset=false,replace=false,undoing=false){
 P.validate(data);
 if(clubState.user.role!=='Operator')throw Error('Operator only.');
 const nextIds=new Set(data.bookings.map(b=>b.id));
 const links=replace||undoing?[]:clubState.rooms.filter(g=>g.type!=='Field')
    .flatMap(g=>g.bookings.filter(id=>!nextIds.has(id)).map(id=>[g.id,id]));
 const changeSet={op:'park',data,replace,restoreLinks:undoing?.links||[]};
 if(secure)return secureSave(changeSet,msg,date,reset,undoing,links);
 offlineChange(changeSet);
 finish(data,msg,date,reset,undoing,links,replace);
}
function finish(data,msg,date,reset,undoing,links,replace){
 if(replace){history=[];fav=new Set();}
 else if(!undoing){
   history.push({d,day,fav:[...fav],links});
   if(history.length>20)history.shift();
 }else{
   history.pop();fav=new Set(undoing.fav);
 }
 d=data;day=date;modal.close();
 if(reset){filter='All';sport='';view='day';}
 render();if(msg)toast(msg);
}
function addLog(data,name,date,body){
 data.log=[{name,date,body},...data.log].slice(0,50);return data;
}
function download(name,text,type='text/plain'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('Copied. Nothing was sent.');}
 catch{popup('Copy text',`<textarea id="clip" aria-label="Text to copy" readonly>${H(text)}</textarea>`);$('clip').select();}
}
const vName=id=>P.space(d,id).name;
const spaceIcon=v=>v.kind==='Court'||v.kind==='Gym'?'court':'field';
const availableSports=()=>P.sports(d.venues.flatMap(v=>v.sports).join(', '));
const vKey=(id)=>d.venues.findIndex(v=>v.id===id)%5;
const here=()=>d.venues.filter(v=>filter==='All'||(filter==='Fields'?['Field','Diamond'].includes(v.kind):filter==='Courts'?['Court','Gym'].includes(v.kind):filter==='Indoor'?v.indoor:fav.has(v.id))).filter(v=>!sport||P.fits(v,sport));
const visible=(date,ids)=>P.dayList(d,date).filter(b=>ids.includes(b.place)&&(!sport||P.norm(b.sport)===P.norm(sport)));
function dayStrip(){
 const start=P.plus(day,-((new Date(day+'T12:00Z').getUTCDay()+6)%7));
 return Array.from({length:7},(_,i)=>P.plus(start,i)).filter(P.validDay);
}
function calendarDay(venues){
 if(!venues.length)return '<div class="blank">No matching spaces. '+B('clear','Clear filters','link')+'</div>';
 const start=Math.floor(Math.min(...venues.map(v=>v.open))/60)*60,end=Math.ceil(Math.max(...venues.map(v=>v.close))/60)*60;
 const height=1.08;
 const items=P.dayList(d,day);
 const rows=venues.map(v=>{
   const group=items.filter(x=>x.place===v.id),holds=d.holds.filter(h=>h.date===day&&h.places.includes(v.id)&&h.start<end&&h.end>start);
   const stars=ib('star:'+v.id,'star',fav.has(v.id)?'Unfavorite '+v.name:'Favorite '+v.name,'vsfav '+(fav.has(v.id)?'on':''));
   const header=`<div class="vhead">${B('editspace:'+v.id,`<strong>${H(v.name)}</strong><small>${v.indoor?'Indoor':'Outdoor'} · ${H(v.kind)}</small>`,'place')}${stars}</div>`;
   const px=(s,e)=>`top:${(s-start)*height}px;height:${Math.max(1,(e-s)*height)}px;`;
   let body='';
   if(v.open>start)body+=`<div class="off" style="${px(start,v.open)}"></div>`;
   if(v.close<end)body+=`<div class="off" style="${px(v.close,end)}"></div>`;
   body+=holds.map(h=>B('hold:'+h.id,ic('rain',14)+H(h.kind),'vhold',`style="${px(Math.max(start,h.start),Math.min(end,h.end))}" title="${H(h.kind)}"`)).join('');
   body+=group.map(b=>{
     const fade=sport&&P.norm(b.sport)!==P.norm(sport);
     const label=`${b.title} · ${line(b)} · ${b.sport}`;
     const block=B('book:'+b.id,`<strong>${H(b.title)}</strong><small>${H(line(b).replaceAll(' AM','a').replaceAll(' PM','p'))}</small>${b.length>=65?`<small>${H(b.sport)} · ${H(b.kind)}</small>`:''}`,'vevent '+(fade?'faded':''),`title="${H(label)}" aria-label="${H(label)}" style="${px(b.start,b.start+b.length)}"`);
     return block+(v.buffer?`<div class="turn" style="${px(b.start+b.length,b.start+b.length+v.buffer)}" title="${v.buffer} min turnover"></div>`:'');
   }).join('');
   return `<div class="lane hue${vKey(v.id)}">${header}<div class="vtrack" data-lane="${v.id}" data-start="${start}" data-height="${height}">${body}</div></div>`;
 }).join('');
 const axis=Array.from({length:(end-start)/60},(_,i)=>`<div>${P.clock(start+60*i).replace(':00','')}</div>`).join('');
 return `<div class="venuegrid" style="--places:${venues.length};--unit:${height*60}px"><div class="trackinner"><div class="vaxis"><div class="vhead">${ic('clock')}</div>${axis}</div>${rows}</div></div>`;
}
function listRow(b){
 return B('book:'+b.id,`<span><b>${P.clock(b.start)}</b><small>${b.length} min</small></span><span><strong>${H(b.title)}</strong><small>${H(vName(b.place))} · ${H(b.sport)} · ${b.kind}${b.series?' · Weekly':''}</small></span>${ic('forward',15)}`,'vlistrow hue'+vKey(b.place));
}
function agenda(ds,venues){
 if(!venues.length)return '<div class="blank">No matching spaces. '+B('clear','Clear filters','link')+'</div>';
 const ids=venues.map(v=>v.id);
 return ds.map(date=>{
   const items=visible(date,ids);
   return `<section class="vday">${ds.length>1?`<div class="vdaytop">${B('day:'+date,H(P.fmt(date))+' · '+items.length,'link')}${ib('addday:'+date,'plus','Book this day')}</div>`:''}
   ${(ds.length>1?d.holds:[]).filter(h=>h.date===date&&h.places.some(i=>ids.includes(i))).map(h=>B('hold:'+h.id,ic('rain')+H(h.kind)+' · '+P.clock(h.start)+' – '+P.clock(h.end),'warnline')).join('')}
   ${items.map(listRow).join('')||`<div class="blank">No matching bookings. ${B('addday:'+date,'Book a space','link')}</div>`}</section>`;
 }).join('');
}
function exampleClosure(){
 if(secure||!d.sample||day!==d.home||d.holds.some(h=>h.date===day)||!P.space(d,'oak'))return null;
 const h={id:'',kind:'Weather delay',date:day,start:540,end:660,note:'',places:d.venues.filter(v=>!v.indoor).map(v=>v.id)};
 return P.affected(d,h).length?h:null;
}
function render(){
 if(clubState.user.role!=='Operator')return memberScreen();
 save();document.body.classList.add('facility');document.title=d.name+' · Rainout Relay';
 if(!availableSports().includes(sport))sport='';
 const week=dayStrip(),venues=here(),items=P.dayList(d,day);
 const waiting=d.bookings.filter(x=>x.pending).length,holds=d.holds.filter(x=>x.date===day);
 $('nav').innerHTML=B('guest',ic('share')+'<span>Visitor view</span>','flat visitor','aria-label="Visitor view"')+B('weather',ic('rain')+'Weather','secondary weathernav')+B('new',ic('plus')+'<span class="longname">New booking</span><span class="compactname">Book</span>','primary')+ib('menu','menu','Manage park and tools');
 const spots=d.venues.filter(v=>v.indoor).length,example=exampleClosure();
 const subtitle=[d.venues.length+' spaces',spots?spots+' indoor':'',items.length+(items.length===1?' booking':' bookings'),holds.length?holds.length+(holds.length===1?' advisory':' advisories'):''].filter(Boolean).join(' · ');
 root.innerHTML=`<section class="vhero ${holds.length?'storm':''}"><div class="art">${$('scenery').innerHTML}</div>
 <div class="eyebrow"><b></b>${d.sample?'Example park':'Facility calendar'}</div>
 ${B('manage',H(d.name)+ic('down',21),'vtitle')}<p>${subtitle}</p>
 ${example?B('trial',ic('rain',17)+'Try a rainout '+ic('forward',14),'trial'):''}</section>
 ${accessBar()}
 <div class="vtoolbar"><div class="datecluster">${ib('prev','back','Previous week')}<label class="vdate">${ic('cal')}${nice(day)}<input aria-label="Jump to date" id="jumpdate" type="date" min="2000-01-01" max="2099-12-31" value="${day}"></label>${ib('next','forward','Next week')}${B('today','Today','link vtoday')}</div>
 <div class="seg vseg">${['day','week'].map(k=>B('view:'+k,k==='day'?'Day':'Week','','aria-pressed="'+(view===k)+'"')).join('')}</div>
 ${B('find',ic('search')+'Find a time','primary finddesk')}${history.length?ib('undo','undo','Undo last change'):''}</div>
 <div class="weekstrip">${week.map(x=>B('select:'+x,`<small>${P.fmt(x,{weekday:'short'})}</small><b>${Number(x.slice(-2))}</b>`,'',`aria-pressed="${x===day}" aria-label="${P.fmt(x)}"`)).join('')}</div>
 <div class="vfilter">${['All','Fields','Courts','Indoor','Stars'].map(k=>B('filter:'+k,k==='Stars'?ic('star',16):k,'chip',`aria-pressed="${filter===k}" aria-label="${k==='Stars'?'Favorites':k}"`)).join('')}
 <select id="sportfilter" aria-label="Filter by sport">${opts([['','All sports'],...availableSports()],sport)}</select>
 ${B('inbox','Requests'+(d.queue.length?' · '+d.queue.length:''),'link queuebtn')}${B('log','Updates','link')}</div>
 <div class="phonefind">${B('find',ic('search')+'Find a time','secondary')}${B('inbox','Requests'+(d.queue.length?' · '+d.queue.length:''),'secondary')}${B('log','Updates','secondary')}</div>
 ${waiting?B('inbox',waiting+' awaiting a new time '+ic('next'),'warnline'):''}
 ${(view==='day'?holds:[]).map(h=>B('hold:'+h.id,ic('rain')+H(h.kind)+' · '+P.clock(h.start)+' – '+P.clock(h.end)+' · '+h.places.length+' space'+(h.places.length===1?'':'s')+ic('next'),'warnline')).join('')}
 ${view==='day'?`<div class="desktopday">${calendarDay(venues)}</div><div class="mobileday">${agenda([day],venues)}</div>`:agenda(week,venues)}
 <div class="vfooter">${secure?'Saved on the private service':storageConflict?'Another tab changed the calendar. Reload to continue.':stored?'Saved in this browser':'Storage unavailable · export a backup'}${B('export','Export backup','link')}${B('manage','Manage spaces','link')}${secure?'':B('tournament','Tournament planner','link')}</div>`;
 $('jumpdate').onchange=()=>{if($('jumpdate').value&&$('jumpdate').validity.valid){day=get('jumpdate');render();}};
 $('sportfilter').onchange=()=>{sport=get('sportfilter');render();};
}


function wheelHTML(){
 return `<div class="wheelheads"><span>Day</span><span>Hour</span><span>Minute</span></div><div class="wheels" id="vWheels"><div class="band"></div>${['Day','Hour','Minute'].map((s,i)=>`<div class="reel" role="listbox" aria-label="${s}" tabindex="0" id="wr${i}"></div>`).join('')}</div>`;
}
function mountWheels(base,initial,read,changed,getSlots){
 const els=[0,1,2].map(i=>$('wr'+i)),n=[91,24,60],values=[0,0,0];
 const dates=Array.from({length:n[0]},(_,i)=>P.plus(base,i));
 let before='',slots=[];
 const height=()=>els[0].firstElementChild.offsetHeight;
 const enabled=(c,i)=>c===0?slots[i].length>0:c===1?slots[values[0]].some(([a,z])=>z>=i*60&&a<i*60+60):slots[values[0]].some(([a,z])=>a<=values[1]*60+i&&z>=values[1]*60+i);
 function update(force=false){
   const key=values.join('/');
   if(!force&&key===before)return;
   before=key;
   els.forEach((el,c)=>{
     el.setAttribute('aria-activedescendant','w'+c+'-'+values[c]);
     Array.from(el.children).forEach((r,i)=>{
       const ok=enabled(c,i),on=values[c]===i;
       r.classList.toggle('center',on);
       if(r.getAttribute('aria-disabled')!==String(!ok))r.setAttribute('aria-disabled',String(!ok));
       if(r.getAttribute('aria-selected')!==String(ok&&on))r.setAttribute('aria-selected',String(ok&&on));
     });
   });
   $('vWheels').classList.toggle('blocked',!enabled(2,values[2]));
   changed(dates[values[0]],values[1]*60+values[2]);
 }
 const sync=()=>{
   if(!modal.open||!els[0].isConnected||!height())return;
   els.forEach((r,c)=>values[c]=Math.max(0,Math.min(n[c]-1,Math.round(r.scrollTop/height()))));update();
 };
 const jump=(c,i)=>{values[c]=i;els[c].scrollTop=i*height();};
 function position(date,m){
   const i=dates.indexOf(date);
   if(i<0)throw Error('Choose a day within this 90-day window.');
   jump(0,i);jump(1,Math.floor(m/60));jump(2,m%60);update(true);
 }
 function reload(draw=true){const b=read();slots=getSlots?getSlots():dates.map(x=>P.windows(d,b,x));if(draw)update(true);}
 els.forEach((r,c)=>{
   r.innerHTML=Array.from({length:n[c]},(_,i)=>`<div id="w${c}-${i}" role="option" data-index="${i}">${[()=>P.fmt(dates[i]),()=>(i%12||12)+(i<12?' AM':' PM'),()=>String(i).padStart(2,'0')][c]()}</div>`).join('');
   r.onscroll=sync;
   r.onclick=e=>{if(e.target.dataset.index!==undefined&&enabled(c,+e.target.dataset.index)){jump(c,+e.target.dataset.index);update();}};
   r.onkeydown=e=>{
     const delta={ArrowUp:-1,ArrowDown:1,PageUp:-5,PageDown:5}[e.key];if(!delta)return;
     e.preventDefault();let i=values[c]+delta;
     while(i>=0&&i<n[c]&&!enabled(c,i))i+=Math.sign(delta);
     if(i>=0&&i<n[c]){jump(c,i);update();}
   };
 });
 reload(false);position(initial.date,initial.start);
 return {reload,position,sync,end:dates.at(-1)};
}


function booking(input={},request=''){
 const editing=d.bookings.find(x=>x.id===input.id);
 const base=editing?.date||input.date||day;
 const chosen=P.space(d,input.place)||here()[0]||d.venues[0];
 const b={id:uid(),date:base,title:'',start:chosen.open,place:chosen.id,length:60,kind:'Rental',sport:P.fits(chosen,sport)?sport:chosen.sports[0],tags:'',series:'',...input,pending:false};
 if(request)b.id=uid();
 if(!editing&&!request&&input.start===undefined){
   const ids=here().map(v=>v.id);
   const next=P.first(d,{...b,start:0},6,ids.length?ids:[b.place])[0];
   if(next)Object.assign(b,next);
 }
 b.sport=availableSports().find(s=>P.norm(s)===P.norm(b.sport))||b.sport;
 const matching=()=>d.venues.filter(v=>P.fits(v,b.sport)).map(v=>[v.id,v.name]);
 const current=editing?`<div class="curr">${editing.pending?'Awaiting a new time':H(P.when(d,editing))}</div>`:'';
 const presets=[...new Set([30,45,60,75,90,120,b.length])].sort((a,b)=>a-b);
 popup(editing?'Edit booking':request?'Book from waitlist':'New booking',`${current}
 <div class="vg21">${inp('vtitle','Booking name',b.title,'text','placeholder="Team, group or activity" maxlength="64"')}${sel('vkind','Type',P.types,b.kind)}</div>
 <div class="vg3">${sel('vsport','Sport',availableSports(),b.sport)}${sel('vplace','Space',matching(),b.place)}
 <label class="lab">Minutes<input type="number" id="vlength" min="1" max="1440" value="${b.length}" list="times"><datalist id="times">${presets.map(v=>`<option value="${v}"></option>`).join('')}</datalist></label></div>
 <div class="timecaption"><span id="hours"></span><span>Gray = unavailable</span></div>
 ${wheelHTML()}<div class="slotresult"><div id="vwhy" role="status"></div>${B('soon','Next free','link','id="soon"')}</div>
 <div class="${editing?'':'vg21'}">${inp('vtags','Shared teams or staff',b.tags,'text','maxlength="160" placeholder="Falcons, Coach Blue"')}
 ${editing?'':sel('vrepeat','Repeat',[[1,'Once'],...[2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,20,26,52].map(i=>[i,i+' weeks'])],1)}</div>
 <div id="vseries"></div><div id="indoorOption" hidden></div><div class="vacts">${editing?B('cancelbook','Cancel booking','danger'):B('queue','Waitlist','secondary','id="queue"')}${B('savebooking',editing?'Save changes':'Save booking','primary','id="savebooking"')}</div>
 ${editing?.series?'<small>Editing changes this occurrence only.</small>':''}`,'bookingmodal wide');
 const origId=b.id;
 const count=()=>editing?1:+get('vrepeat');
 let series=[],problem='';
 function read(){
   b.length=Number(get('vlength'));b.tags=get('vtags');b.title=get('vtitle');b.kind=get('vkind');
   b.sport=get('vsport');b.place=get('vplace');return b;
 }
 function status(date,m){
   read();b.date=date;b.start=m;
   const v=P.space(d,b.place);
   $('hours').textContent=P.clock(v.open).replace(':00','')+'–'+P.clock(v.close).replace(':00','')+(v.buffer?' · '+v.buffer+'m reset':'');
   series=P.series(d,b,count());const blocked=series.filter(s=>s.why);
   problem=series[0].why;
   $('vwhy').innerHTML=`<b>${P.fmt(date)} · ${b.length>0&&b.length<=1440?line(b):P.clock(m)}</b><small class="${problem?'rust':'ok'}">${H(problem||'Available · '+v.name)}</small>`;
   $('vseries').innerHTML=count()===1?'':`<div class="mininote">${count()-blocked.length} of ${count()} weekly dates available${blocked.length?'. '+blocked.slice(0,3).map(t=>H(P.fmt(t.x.date)+' · '+t.why)).join('<br>')+(blocked.length>3?' and '+(blocked.length-3)+' more':'')+`<label><input type="checkbox" id="skip"> Save only the available dates</label>`:''}</div>`;
   $('savebooking').disabled=!!blocked.length;
   if($('skip'))$('skip').onchange=()=>$('savebooking').disabled=!$('skip').checked||blocked.length===series.length;
   if($('queue'))$('queue').hidden=!problem||!!request||count()>1;
   $('soon').hidden=!problem;
   const alt=$('indoorOption');
   alt.hidden=true;
   if(!v.indoor&&b.length>0&&b.length<=1440){
     const inside=d.venues.filter(x=>x.indoor&&P.fits(x,b.sport)).map(x=>x.id);
     const option=P.first(d,b,0,inside)[0];
     if(option){
       alt.hidden=false;
       alt.innerHTML=B('inside',ic('home',15)+'Indoor option · '+H(vName(option.place))+' · '+P.clock(option.start)+' '+ic('next',15),'link')+'<small>Available for this date only. No backup is held.</small>';
       action.inside=()=>{$('vplace').value=option.place;wheel.reload(false);wheel.position(option.date,option.start);};
     }
   }
 }
 const wheel=mountWheels(base,b,read,status);
 $('vsport').onchange=()=>{
   b.sport=get('vsport');$('vplace').innerHTML=opts(matching(),b.place);wheel.reload();
 };
 for(const k of ['vlength','vplace','vtags','vrepeat'])if($(k))$(k).oninput=()=>wheel.reload();
 action.soon=()=>{
   const next=P.first(d,read(),P.span(b.date,wheel.end),[b.place])[0];
   if(next)wheel.position(next.date,next.start);else toast('No opening in this window. Choose another space or duration.');
 };
 function titleOK(){read();if(!b.title){$('vtitle').focus();toast('Add a booking name.');return false;}return true;}
 action.queue=()=>{
   wheel.sync();if(!titleOK())return;
   if(!problem||!P.validDay(b.date)||!Number.isInteger(b.length)||b.length<1||b.length>1440)return toast('Check the request.');
   const row={...b,id:uid(),series:''};
   commit({...d,queue:d.queue.concat(row)},'Waitlisted · no message sent.');
 };
 action.savebooking=()=>{
   wheel.sync();if(!titleOK())return;
   const rows=P.series(d,b,count()),free=rows.filter(t=>!t.why).map(t=>t.x);
   if(!free.length||(free.length!==rows.length&&!$('skip')?.checked))return toast('Check the conflicting dates.');
   const data={...d,bookings:d.bookings.filter(t=>t.id!==origId).concat(free),queue:d.queue.filter(x=>x.id!==request)};
   const x=free[0],msg=(editing?'Updated · ':'Booked · ')+x.title;
   addLog(data,msg,x.date,[d.name,msg,...(editing?['Was '+P.when(d,editing)]:[]),...free.map(t=>P.when(data,t)+' – ends '+P.clock(t.start+t.length))].join('\n'));
   commit(data,free.length>1?free.length+' weekly bookings saved.':msg,x.date,true);
 };
 action.cancelbook=()=>{
   const family=d.bookings.filter(x=>x.series&&x.series===b.series&&x.date>=editing.date);
   popup('Cancel booking?',`<p>${H(editing.title)} · ${H(P.when(d,editing))}</p>${B('onecancel','Cancel this booking','secondary full')}${family.length>1?B('futurecancel','Cancel this and later dates ('+family.length+')','danger full'):''}`);
   function remove(rows){
     const data={...d,bookings:d.bookings.filter(x=>!rows.includes(x))};
     addLog(data,'Canceled · '+editing.title,day,[d.name,...rows.map(x=>x.title+' canceled · '+P.when(d,x))].join('\n'));
     const open=data.queue.filter(x=>!P.issue(data,x)).length;
     commit(data,rows.length+' canceled.'+(open?' '+open+' waitlist requests now fit.':''));
   }
   action.onecancel=()=>remove([editing]);action.futurecancel=()=>remove(family);
 };
}
function find(){
 const initial=here()[0]||d.venues[0];
 popup('Find a time',`<div class="vg2">${sel('fsport','Sport',availableSports(),sport||initial.sports[0])}${inp('flength','Minutes',60,'number','min="1" max="1440"')}</div>
 <div class="vg2">${dayInput('fdate',day)}${inp('ftime','At or after',tm(initial.open),'time')}</div>
 <div class="vg2">${sel('fwhere','Preference',['Any space','Indoor only','Outdoor only','Favorites'],filter==='Indoor'?'Indoor only':filter==='Stars'?'Favorites':'Any space')}${inp('ftags','Shared teams or staff','','text','placeholder="Optional tags" maxlength="160"')}</div>
 <div class="vsub">First opening per space · next 7 days</div><div id="found"></div>`);
 let results=[];
 function search(){
   const b={id:'',date:get('fdate'),start:readTime('ftime'),length:+get('flength'),sport:get('fsport'),tags:get('ftags')};
   if(!b.date||!$('fdate').validity.valid||!Number.isInteger(b.start)||!Number.isInteger(b.length)||b.length<1||b.length>1440){$('found').textContent='Check the date, time and duration.';return;}
   const ids=d.venues.filter(v=>[true,v.indoor,!v.indoor,fav.has(v.id)][$('fwhere').selectedIndex]).map(x=>x.id);
   results=P.first(d,b,6,ids);
   $('found').innerHTML=results.map((x,i)=>B('take:'+i,`<span><strong>${H(vName(x.place))}</strong><small>${P.fmt(x.date)} · ${line(x)} · ${P.space(d,x.place).indoor?'Indoor':'Outdoor'}</small></span>${ic('next')}`,'toolrow')).join('')||'<p>No matching openings. Try a different space or duration.</p>';
 }
 modal.querySelectorAll('input,select').forEach(el=>el.oninput=search);search();
 action.take=i=>booking({...results[i],id:uid()});
}


function weather(old){
 const h=old||{id:uid(),kind:'Weather delay',date:day,start:540,end:660,note:'',places:d.venues.filter(x=>!x.indoor).map(x=>x.id)};
 popup('Weather & closures',`${B('monitor',H(summaryWatch(clubState.watch)),'link')}<div class="vg2">${sel('impactkind','Status',P.conditions,h.kind)}${dayInput('impactdate',h.date)}</div>
 <div class="vg2">${inp('impactstart','From',tm(h.start),'time')}${inp('impactend','Reopen at',tm(h.end%1440),'time')}</div>
 <div class="timeshortcuts">${B('fullday','All day','chip')}${[30,60,120].map(n=>B('delay:'+n,'+'+n+' min','chip')).join('')}</div>
 <div class="vsub">Affected spaces</div>
 <div class="vchecks">${d.venues.map(v=>`<label><input type="checkbox" value="${v.id}" ${h.places.includes(v.id)?'checked':''}><span>${H(v.name)}<small>${v.indoor?'Indoor':'Outdoor'}</small></span></label>`).join('')}</div>
 ${inp('wnote','Visitor notice (optional)',h.note,'text','maxlength="180" placeholder="Next update at 10 AM"')}
 <div id="impactline" class="mininote"></div>
 ${B('compare','Compare recovery plans '+ic('next'),'primary full','id="compare"')}
 <small>The space becomes bookable at the end of this window. Midnight means the end of this date.</small>`,'wide');
 function getHold(){
   const end=readTime('impactend');
   return {...h,date:get('impactdate'),kind:get('impactkind'),start:readTime('impactstart'),end:end===0?1440:end,note:get('wnote'),places:Array.from(modal.querySelectorAll('.vchecks input:checked'),x=>x.value)};
 }
 function review(){
   const x=getHold();
   const ok=x.end>x.start&&x.places.length&&x.date&&$('impactdate').validity.valid;
   $('compare').disabled=!ok;
   $('impactline').textContent=ok?P.affected(d,x).length+' bookings affected · '+x.places.length+' spaces · '+P.clock(x.start)+' – '+P.clock(x.end):'Select spaces and a valid time window.';
 }
 modal.querySelectorAll('select,input').forEach(x=>x.oninput=review);
 action.delay=n=>{$('impactend').value=tm(Math.min(1440,readTime('impactstart')+Number(n))%1440);review();};
 action.fullday=()=>{$('impactstart').value='00:00';$('impactend').value='00:00';review();};
 action.compare=()=>plans(getHold());
 review();
}
function plans(h,trial=false){
 const modes=[['soon','Earliest openings'],['stay','Same spaces'],['clock','Same start times'],['hold','Hold for review']];
 const results=modes.map(([name])=>P.impact(d,h,name));
 const n=results[0].metrics.total;
 popup('Compare recovery plans',`<p>${trial?'Rain closes the outdoor spaces':P.fmt(h.date)} · ${P.clock(h.start)} – ${P.clock(h.end)} · ${n} affected</p>
 <div class="planoptions">${modes.map(([k,label],i)=>{
   const m=results[i].metrics;
   return B('option:'+i,`<b>${label}</b><span>${i===3?n+' pending':m.saved+' scheduled'+(m.saved?' · '+(m.days?m.days+' later':'same day'):'')}</span><small>${i===3?'Resolve each manually':m.same+' on time · '+m.moves+(m.moves===1?' switch':' switches')}</small>`,'planopt','id="mode'+i+'"');
 }).join('')}</div><div id="planresult" aria-live="polite"></div>
 <div class="vacts">${B('revise',trial?'Edit closure':'Back')}${B('apply','Apply plan','primary')}</div>
 <small>Checks the next seven days. Games interrupted mid-play are rebooked for their full duration. ${secure?"Applying updates the visitor link and alerts affected accounts.":"Applying updates the preview inbox."}</small>`,'wide');
 let selected=0;
 function show(i){
   selected=+i;
   for(let j=0;j<results.length;j++)$('mode'+j).setAttribute('aria-pressed',String(j===selected));
   const {metrics:m,changes}=results[selected];
   const stay=results[1].metrics;
   const benefit=selected===0&&stay.saved===m.saved&&m.saved===m.total&&stay.delay>m.delay?
     `<div class="benefit"><strong>${(stay.delay-m.delay).toLocaleString()} fewer minutes of delay</strong><span>${stay.delay.toLocaleString()} min on the original spaces · ${m.delay.toLocaleString()} min with moves</span></div>`:'';
   const summary=benefit||(!m.total?'No bookings need to move.':!m.saved?'<b>'+m.total+' pending</b> · Choose a new time for each booking.':'<b>'+(m.total-m.saved)+' pending</b> · '+m.delay.toLocaleString()+' min total delay on placed bookings');
   $('planresult').innerHTML=`<div class="mininote">${summary}</div>
     <div class="impactdetails" role="region" aria-label="Booking changes" tabindex="0">${changes.map(({before:a,after:b})=>`<div class="impactrow"><b>${H(a.title)}</b>${!b.pending&&b.start===a.start&&b.date===a.date?'<em class="ontime">On time</em>':''}<small>${H(P.when(d,a))}</small><span class="${b.pending?'rust':'ok'}">→ ${H(P.when(d,b))}</span></div>`).join('')||'<p>Applying this closure will block new bookings in the selected window.</p>'}</div>`;
 }
 action.option=show;action.revise=()=>weather(h);
 action.apply=()=>{
   const {copy:data,changes}=results[selected];
   const title=h.kind+' · '+P.fmt(h.date);
   const head=[d.name,title+' · '+P.clock(h.start)+' – '+P.clock(h.end),h.places.map(vName).join(', '),h.note].filter(Boolean);
   const msgs=changes.map(({before:a,after:b})=>a.title+' · '+P.when(d,a)+' → '+P.when(d,b));
   addLog(data,title,h.date,head.concat(msgs).join('\n'));
   const saved=commit(data,'',h.date,true);
   const review=()=>message(data.log[0],changes.map((c,i)=>[c.before.title,head.concat(msgs[i]).join('\n')]));
   if(saved)saved.then(ok=>{if(ok)review();});else review();
 };
 show(0);
}
function hold(id){
 const h=d.holds.find(x=>x.id===id);
 popup(H(h.kind),`<p>${P.fmt(h.date)} · ${P.clock(h.start)} – ${P.clock(h.end)}</p><b>${H(h.places.map(vName).join(', '))}</b><p>${H(h.note)}</p>
 <p>Removing this restriction frees the space. Existing bookings keep their revised times.</p>${B('reopen','Remove restriction','primary full')}${B('inbox','Review pending bookings','secondary full')}`);
 action.reopen=()=>{
   const data={...d,holds:d.holds.filter(x=>x.id!==id)};
   addLog(data,'Restriction removed',h.date,[d.name,P.fmt(h.date)+' · '+h.kind+' lifted for '+h.places.map(vName).join(', '),'Check the updated schedule for bookings.'].join('\n'));
   commit(data,'Restriction removed. Check other advisories.');
 };
}
function message(entry,singles=[]){
 popup('Review update',`<p>${H(entry.name)}</p>${singles.length?sel('aud','Audience',[['all','All affected bookings'],...singles.map(([name],i)=>[String(i),name])],'all'):''}
 <textarea id="msgbody" aria-label="Schedule update" readonly></textarea><div class="vacts">${B('savetext','Save text')}${B('copytext','Copy update','primary')}</div>
 <small>This message is for manual sharing. Check Alerts for schedule updates.</small>`);
 $('msgbody').value=entry.body;
 if($('aud'))$('aud').oninput=()=>$('msgbody').value=get('aud')==='all'?entry.body:singles[+get('aud')][1];
 action.copytext=()=>copy($('msgbody').value);action.savetext=()=>download('Park-update.txt',$('msgbody').value);
}
function updates(){
 popup('Recent updates',`<p>Review and copy the latest 50 changes.</p>${d.log.map((e,i)=>B('message:'+i,`<span>${H(e.name)}<small>${nice(e.date)}</small></span>${ic('forward')}`,'toolrow')).join('')||'<div class="blank">No changes yet.</div>'}`);
 action.message=i=>message(d.log[i]);
}
function inbox(){
 const pending=d.bookings.filter(b=>b.pending);
 popup('Requests & makeups',`${B('loadrequest',ic('file')+'Open visitor request','secondary full')}<input type="file" hidden id="requestfile" accept=".json,application/json"><div class="vsub">Awaiting a new time · ${pending.length}</div>
 ${pending.map(x=>B('book:'+x.id,`<span>${H(x.title)}<small>${P.fmt(x.date)} · ${H(vName(x.place))}</small></span>${ic('next')}`,'toolrow')).join('')||'<small>No bookings on hold.</small>'}
 <div class="vsub">Waitlist · ${d.queue.length}</div>
 ${d.queue.map(x=>`<div class="qrow">${B('offer:'+x.id,`<span>${H(x.title)}<small>${H(P.when(d,x))}</small><small class="${P.issue(d,x)?'rust':'ok'}">${P.issue(d,x)?'Check another time':'Requested time is open'}</small></span>${ic('next')}`,'toolrow')}${ib('drop:'+x.id,'x','Remove request')}</div>`).join('')||'<small>Choose a blocked time in New booking to add a request. Waitlisted times stay unreserved.</small>'}`);
 action.loadrequest=()=>$('requestfile').click();
 $('requestfile').onchange=e=>{
   const file=e.target.files[0];e.target.value='';
   if(!file)return;
   if(file.size>5000)return toast('Choose a visitor request file.');
   loadRequest(file);
 };
 action.offer=id=>booking(d.queue.find(x=>x.id===id),id);
 action.drop=id=>{commit({...d,queue:d.queue.filter(x=>x.id!==id)},'Request removed.');};
}
function visitorRequestUI(){
 'use strict';
 const $=id=>document.getElementById(id),n=id=>$(id).value;
 let context;
 function check(){
   const [h,m]=n('start').split(':').map(Number),time=h*60+m,len=Number(n('len'));
   const valid=Number.isInteger(time)&&time>=context.from&&Number.isInteger(len)&&len>0&&time+len<=context.to;
   $('save').disabled=!valid||!n('title').trim();
   $('note').textContent=valid?'Subject to confirmation by the operator.':'Choose a time and duration within the open period.';
   return valid;
 }
 document.querySelectorAll('[data-free]').forEach(btn=>btn.onclick=()=>{
   const v=btn.closest('section'),r=$('ask');
   context={place:v.dataset.id,from:+btn.dataset.from,to:+btn.dataset.to};
   $('where').textContent=v.dataset.name+' · '+btn.textContent.trim();
   $('sport').replaceChildren(...v.dataset.sports.split(',').map(s=>new Option(s,s)));
   $('start').value=String(Math.floor(context.from/60)).padStart(2,'0')+':'+String(context.from%60).padStart(2,'0');
   $('len').value=Math.min(60,context.to-context.from);
   check();r.showModal();
 });
 $('ask').oninput=check;
 $('exit').onclick=()=>$('ask').close();
 $('save').onclick=()=>{
   if(!check()||!n('title').trim())return;
   const [h,m]=n('start').split(':').map(Number);
   const req={format:'relay-request-1',park:$('park').textContent,date:$('park').dataset.date,place:context.place,start:h*60+m,length:+n('len'),sport:n('sport'),title:n('title').trim()};
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(req)],{type:'application/json'}));
   a.download='Request-'+req.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   $('note').textContent='Share the downloaded request file with the park. No booking has been made.';
 };
}
function requestShell(body,nonce){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'nonce-${nonce}';base-uri 'none';form-action 'none'"><title>${H(d.name)}</title>
 <style>*{box-sizing:border-box;overflow-wrap:anywhere}body{font:16px/1.5 system-ui;color:#123e34;background:#f3f6f1;margin:20px auto;padding:0 16px;max-width:730px}
 section,dialog{background:white;padding:17px;border-radius:14px;margin:12px 0;break-inside:avoid;border:1px solid #d9e4dc;color:#123e34}h3,h1{margin:0}section div{border-top:1px solid #ddd;margin-top:10px;padding-top:8px}.rust{color:#a34328}
 button{cursor:pointer;background:#ebf7eb;border:1px solid #a2cdb5;border-radius:10px;color:#13533e;font:600 14px system-ui;padding:11px;margin:3px 3px 3px 0}dialog{margin:auto;width:min(430px,94%)}dialog::backdrop{background:#132f2b99}input,select{display:block;width:100%;min-width:0;border:1px solid #b1c8bd;border-radius:8px;padding:10px;font:16px system-ui}label{display:block;font-size:14px;margin:9px 0}#save{background:#124234;color:white}#save:disabled{opacity:.45}#note{font-weight:600;font-size:14px}</style>
 <h1 id="park" data-date="${day}">${H(d.name)}</h1><b>${nice(day)} · Local venue time</b><p>Select an opening to prepare a request. Send the downloaded file to the organizer for review. This snapshot cannot reserve a time.</p>${body}
 <dialog id="ask"><h3>Request a booking</h3><b id="where"></b><label>Group or activity name<input id="title" maxlength="64" placeholder="No contact details"></label><label>Sport<select id="sport"></select></label>
 <label>Start<input type="time" id="start"></label><label>Minutes<input type="number" min="1" id="len"></label><p id="note"></p>
 <button id="exit">Close</button><button id="save">Download request</button></dialog>
 <script nonce="${nonce}">(${visitorRequestUI.toString()})()<\/script></html>`;
}
function loadRequest(file){
 return file.text().then(text=>{
   const r=JSON.parse(text);
   if(r?.format!=='relay-request-1'||r.park!==d.name||!P.space(d,r.place)||!r.sport)throw Error('This request is for another park.');
   const x={id:uid(),date:r.date,start:r.start,place:r.place,length:r.length,sport:r.sport,title:r.title,kind:'Rental',tags:'',series:''};
   if(!Number.isInteger(x.start)||!Number.isInteger(x.length)||x.start+x.length>1440)throw Error('Check requested time.');
   P.validate({...d,queue:[...d.queue,x]});
   const reason=P.issue(d,x);
   popup('Review request',`<b>${H(x.title)} · ${H(x.sport)}</b><p>${H(P.when(d,x))} · ${x.length} min</p>
   <div class="mininote">${H(reason||'Still available. Confirm details before saving.')}</div>
   ${B('checknew',reason?'Find another opening':'Review booking','primary full')}${B('standby','Add to waitlist','secondary full')}`);
   action.checknew=()=>booking(x);action.standby=()=>commit({...d,queue:d.queue.concat(x)},'Added to requests.');
 }).catch(e=>toast('Could not load this request. Check the file and park.'));
}


function visitor(){
 popup('Visitor view',`<p>${H(d.name)} · ${nice(day)}</p>${sel('which','Show',[['all','All spaces'],...d.venues.map(v=>[v.id,v.name])],'all')}
 <div id="public" role="region" aria-label="Visitor schedule" tabindex="0"></div><div class="vacts">${B('ics','Calendar file')}${B('snapshot','Save visitor page','primary')}</div>
 <small>Visitors can download a request from the saved page. Open their file in Requests. Booking names and notices are visible. Calendar imports are one-time snapshots.</small>`,'wide');
 let body,items;
 function preview(){
   const id=get('which'),vs=d.venues.filter(x=>id==='all'||x.id===id);
   items=P.dayList(d,day).filter(x=>id==='all'||x.place===id);
   body=vs.map(v=>{
     const rows=items.filter(x=>x.place===v.id);
     const alerts=d.holds.filter(x=>x.date===day&&x.places.includes(v.id));
     const open=P.windows(d,{id:'',place:v.id,sport:v.sports[0],date:day,length:1,tags:''});
     const slots=open.map(([start,end])=>`<button data-free data-from="${start}" data-to="${end+1}">${P.clock(start)} – ${P.clock(end+1)}</button>`).join('');
     return `<section data-id="${v.id}" data-name="${H(v.name)}" data-sports="${H(v.sports.join(','))}"><h3>${H(v.name)} · ${v.indoor?'Indoor':'Outdoor'}</h3><small>Hours ${P.clock(v.open)} – ${P.clock(v.close)}</small>
     ${alerts.map(h=>`<p class="rust">${H(h.kind)} · ${P.clock(h.start)} – ${P.clock(h.end)} ${H(h.note)}</p>`).join('')}
     ${rows.map(x=>`<div><strong>${H(x.title)}</strong> · ${H(x.sport)}<br>${line(x)}</div>`).join('')||'<div>No confirmed bookings</div>'}<div><b>Open for requests</b><br>${slots||'No openings'}</div></section>`;
   }).join('');
   const pending=d.bookings.filter(x=>x.pending&&x.date===day&&(id==='all'||x.place===id));
   if(pending.length)body+='<section><h3>Awaiting a new time</h3>'+pending.map(x=>`<div>${H(x.title)} · ${H(vName(x.place))}</div>`).join('')+'</section>';
   $('public').innerHTML=body;
   $('public').querySelectorAll('button').forEach(x=>{x.disabled=true;x.title='Open the saved visitor page to request a time.';});
 }
 $('which').oninput=preview;preview();
 action.ics=()=>items.length?download('Schedule-'+day+'.ics',P.calendar(d,items),'text/calendar'):toast('No confirmed bookings on this date.');
 action.snapshot=()=>download('Visitor-'+day+'.html',requestShell(body,uid()+uid()),'text/html');
}


function editspace(id,fresh=false){
 const old=P.space(d,id),v=old||{id:uid(),name:'',kind:'Field',sports:['Soccer'],indoor:false,open:480,close:1200,buffer:0};
 const removable=old&&!d.bookings.concat(d.queue).some(x=>x.place===id)&&!d.holds.some(h=>h.places.includes(id))&&d.venues.length>1;
 popup(fresh?'Set up your park':old?'Edit space':'Add a space',`${fresh?inp('parkname','Park or club name','','text','maxlength="50"')+'<div class="mininote">This replaces the calendar and removes members and conversations. '+B('export','Back up current calendar','link')+'</div>':''}
 ${inp('spname','Space name',v.name,'text','placeholder="Court 1" maxlength="30"')}
 <div class="vg2">${sel('spkind','Type',P.surfaces,v.kind)}${sel('spindoor','Location',['Outdoor','Indoor'],v.indoor?'Indoor':'Outdoor')}</div>
 ${inp('spsports','Sports, separated by commas',v.sports.join(', '),'text','maxlength="300"')}
 <div class="vg2">${inp('spopen','Opens',tm(v.open),'time')}${inp('spclose','Closes',tm(v.close%1440),'time')}</div>
 ${inp('spbuffer','Turnover after each booking (minutes)',v.buffer,'number','min="0" max="90"')}
 <small>Daily venue hours. A midnight closing time means the end of the day. Turnover must fit before closing.</small>
 ${B('storespace',fresh?'Create park & first space':'Save space','primary full')}${removable?B('deletespace','Remove empty space','danger full'):''}`);
 action.storespace=()=>{
   const x={...v,name:get('spname'),kind:get('spkind'),sports:P.sports(get('spsports')),indoor:get('spindoor')==='Indoor',open:readTime('spopen'),close:readTime('spclose')===0?1440:readTime('spclose'),buffer:+get('spbuffer')};
   if(!get('spbuffer'))throw Error('Enter a turnover time, including 0.');
   const data=fresh?{version:2,name:get('parkname'),home:localDate(),sample:false,venues:[x],bookings:[],queue:[],log:[],holds:[]}:{...d,venues:old?d.venues.map(o=>o.id===id?x:o):d.venues.concat(x)};
   const saved=commit(data,'Space saved.',fresh?data.home:day,true,fresh);
   if(fresh){if(saved)saved.then(ok=>{if(ok)manage();});else manage();}
 };
 if(removable)action.deletespace=()=>commit({...d,venues:d.venues.filter(x=>x.id!==id)},'Space removed.',day,true);
}
function manage(){
 popup('Manage spaces',`${inp('parkname','Park or club name',d.name,'text','maxlength="50"')}<div class="vacts">${B('rename','Save name')}${B('addspace',ic('plus')+'Add space','primary')}</div>
 ${d.venues.map(v=>`<div class="qrow">${B('editspace:'+v.id,`<span>${H(v.name)}<small>${H(v.sports.join(' · '))}</small><small>${v.indoor?'Indoor':'Outdoor'} · ${P.clock(v.open)} – ${P.clock(v.close)} · ${v.buffer} min turnover</small></span>${ic('forward')}`,'toolrow')}${ib('favmanage:'+v.id,'star','Toggle favorite','vsfav '+(fav.has(v.id)?'on':''))}</div>`).join('')}
 ${B('createpark','Start a new park','secondary full')}`);
 action.rename=()=>commit({...d,name:get('parkname')},'Park name saved.');
}
function restore(data){
 P.validate(data);
 popup('Replace calendar?',`<p>Load ${H(data.name)} with ${data.venues.length} spaces and ${data.bookings.length} bookings. Replacing the calendar also removes member access and conversations. Your tournament planner is separate.</p>${B('export','Save current backup','secondary full')}${B('replace','Replace calendar','primary full')}`);
 action.replace=()=>{commit(data,'Calendar loaded.',data.home,true,true);};
}
function tournamentCopy(imported){
 const raw=imported||localStorage.getItem('rainout-relay-1');
 if(!raw)throw Error('Open the tournament planner and save a schedule first.');
 const board=Relay.validate(typeof raw==='string'?JSON.parse(raw):raw),p=Relay.plan(board);
 popup('Use tournament schedule',`<p>${H(board.name)} · ${board.games.length} fixtures. This copies the proposed times into a facility calendar. Pending games go to Requests. The original planner stays intact.</p>
 ${inp('tsport','Sport for these fields','Soccer','text','maxlength="32"')}${B('prepare','Review replacement','primary full')}`);
 action.prepare=()=>{
   const sp=get('tsport');if(!sp||sp.includes(','))throw Error('Choose a single sport.');
   const venues=board.fields.map(name=>({id:uid(),name,kind:'Field',sports:[sp],indoor:false,open:0,close:1440,buffer:0}));
   const bookings=board.games.map(g=>{
     const t=p.dest[g.s]<0?g.s:p.dest[g.s];
     return {id:uid(),title:g.a+' vs '+g.b,kind:'Game',tags:[g.a,g.b,g.coach].filter(Boolean).join(', '),sport:sp,place:venues[t%venues.length].id,date:P.plus(board.date,Relay.dayOf(board,t)),start:Relay.minuteOf(board,t),length:board.step,pending:p.dest[g.s]<0};
   });
   const holds=board.closed.map(t=>({id:uid(),date:board.date,start:Relay.minuteOf(board,t),end:Relay.minuteOf(board,t)+board.step,places:[venues[t%venues.length].id],kind:'Closed',note:''}));
   restore({version:2,name:board.name,home:board.date,sample:!!board.demo,venues,bookings,holds,queue:[],log:[]});
 };
}
function toolsMenu(){
 const link=(k,i,s)=>B(k,ic(i)+s+ic('forward',14),'menulink');
 popup('Park tools',`<small>${H(d.name)} · ${d.sample?'Fictional example':'Private calendar'}</small>
 ${link('manage','field','Manage spaces & hours')}${link('createpark','plus','Start a new park')}
 ${link('guest','share','Visitor page & calendar file')}${link('inbox','clock','Requests & makeups')}${link('log','cal','Recent updates')}
 ${secure?'':link('tournament','field','Tournament planner')+link('importboard','next','Copy tournament to calendar')}
 ${link('export','file','Save backup')}${link('import','share','Restore backup or tournament')}${link('reset','undo','Load example park')}
 <input hidden id="loadfile" type="file" accept=".json,application/json">
 <p class="hint">${secure?'Authorized members share this park through the private service.':'One park is saved in this browser. Changes stay on this device.'} Keep a backup before switching parks. Calendar times are local to the venue. The operator supplies weather decisions and sends any updates.</p>`);
 $('loadfile').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   try{if(file.size>5000000)throw Error('Too large');const data=JSON.parse(await file.text());if(data.games&&data.fields)tournamentCopy(data);else restore(data);}catch{toast('Choose a valid facility backup under 5 MB.');}
 };
 action.import=()=>$('loadfile').click();
}
function favorite(id){if(fav.has(id))fav.delete(id);else fav.add(id);render();}
function go(date){if(!/^20\d\d-/.test(date))throw Error('Choose a date from 2000 to 2099.');day=date;render();}
const ops={
 ...communityActions,...liveActions,
 trial:()=>{const h=exampleClosure();if(h)plans({...h,id:uid()},true);},
 close:()=>modal.close(),menu:toolsMenu,manage,editspace,createpark:()=>editspace('',true),addspace:()=>editspace(''),
 prev:()=>go(P.plus(day,-7)),next:()=>go(P.plus(day,7)),select:go,today:()=>go(localDate()),day:x=>{view='day';go(x);},view:v=>{view=v;render();},
 filter:k=>{filter=k;render();},clear:()=>{filter='All';sport='';render();},new:()=>booking(),addday:date=>booking({date}),
 find,book:id=>booking(d.bookings.find(x=>x.id===id)),weather:()=>weather(),hold,inbox,log:updates,guest:visitor,
 star:favorite,favmanage:id=>{favorite(id);manage();},reset:()=>restore(P.demo(localDate())),
 export:()=>download('Park-'+day+'.json',JSON.stringify(d,null,2),'application/json'),
 tournament:()=>{location.hash='tournament';location.reload();},importboard:tournamentCopy,
 undo:()=>{const old=history.at(-1);if(old)return commit(old.d,'Change undone.',old.day,true,false,old);}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]'),lane=e.target.closest('[data-lane]');
 try{
   if(busyWrite)return;
   if(b&&!b.disabled){
     const [k,v]=b.dataset.act.split(':');const fn=(modal.open&&action[k])||ops[k];if(fn)Promise.resolve(fn(v)).catch(err=>toast(err.message));
   }else if(lane&&e.target===lane&&!modal.open){
     const id=lane.dataset.lane,v=P.space(d,id);
     const start=+lane.dataset.start+Math.floor((e.clientY-lane.getBoundingClientRect().top)/Number(lane.dataset.height));
     booking({place:id,start:Math.min(1439,Math.max(v.open,start)),sport:sport||v.sports[0]});
   }
 }catch(error){toast(error.message);}
});
window.addEventListener('hashchange',()=>{if(!secure&&(location.hash==='#tournament'||location.hash.startsWith('#view=')))location.reload();});
await bootClub();
})();
