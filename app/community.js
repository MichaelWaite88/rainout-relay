
const DISK='relay-groups-v2';
let originalGroups=null;
function groupsChanged(){
 if(secure||!safeToSave)return false;
 try{return originalGroups!==localStorage.getItem(DISK);}catch{return false;}
}
let clubState,offlineDb,busyWrite=false,activeGroup='',activePeer='',memberFilter='';
const owner=()=>clubState?.user.role==='Operator';
function offlinePersist(){
 if(!safeToSave||storageConflict)return;
 if(groupsChanged()||stale())throw Error('Another tab saved changes. Reload this tab to continue.');
 try{const {data,...records}=offlineDb;const raw=JSON.stringify(records);localStorage.setItem(DISK,raw);originalGroups=raw;}catch{stored=false;}
}
function offlineChange(a){
 if(stale()||storageConflict||groupsChanged())throw Error('Another tab changed the calendar. Reload to see it before saving.');
 if(!safeToSave&&a.op==='park'&&a.replace)safeToSave=true;
 const next=Club.apply(offlineDb,clubState.user.id,{revision:clubState.revision,...a},uid);
 ParkLive.record(offlineDb,next,a);
 if(a.op==="revoke"&&next.channels)delete next.channels[a.id];
 offlineDb=next;clubState=offlineView(next,clubState.user.id);
 offlinePersist();
 keepCalendar(next.data);
 return clubState;
}
async function rpc(cmd){
 const response=await fetch('/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd),cache:'no-store'});
 const payload=await response.json();
 if(!response.ok){
   if(response.status===401&&cmd.op!=='login'){signedOut();return null;}
   if(response.status===409){history=[];throw Error('Someone made a change. Close this window and tap Refresh.');}
   throw Error(payload.error);
 }
 return payload;
}
function signedOut(){
 modal.close();modal.innerHTML='';action={};clubState=null;d=null;history=[];document.body.classList.add('facility');$('nav').innerHTML='';
 document.title='Rainout Relay · Sign in';
 root.innerHTML=`<div class="loginbox"><div class="vsub">PRIVATE PARK ACCESS</div><h1>Sign in to your park</h1><p>Use the private pass issued by the park operator.</p>${inp('secret','Access pass','','password','autocomplete="current-password"')} ${B('login','Sign in','primary full')}<p class="hint">First setup? The operator pass appears in the local server terminal.</p></div>`;
 $('secret').onkeydown=e=>{if(e.key==='Enter')communityActions.login().catch(e=>toast(e.message));};
}
async function bootClub(){
 if(secure){
   const response=await rpc({op:'state'});if(!response)return;
   clubState=response.state;d=clubState.data;day=d.sample?d.home:localDate();
 }else{
   try{
     const meta=JSON.parse(originalGroups=localStorage.getItem(DISK));
     offlineDb=meta?{...meta,data:d}:Club.create(d);
     clubState=offlineView(offlineDb,'owner');
   }catch{offlineDb=Club.create(d);clubState=offlineView(offlineDb,'owner');}
 }
 render();
}
async function secureSave(changeSet,msg,date,reset,undoing,links){
 busyWrite=true;
 try{
   const resp=await rpc({...changeSet,revision:clubState.revision});
   if(!resp)return false;
   clubState=resp.state;finish(clubState.data,msg,date,reset,undoing,links,changeSet.replace);return true;
 }catch(err){toast(err.message);return false;}finally{busyWrite=false;}
}
async function change(cmd){
 busyWrite=true;
 try{
   if(secure){
     const resp=await rpc({revision:clubState.revision,...cmd});if(!resp)return false;
     clubState=resp.state;
   }else offlineChange(cmd);
   if(['group','user','revoke'].includes(cmd.op))history=[];
   d=clubState.data;render();return true;
 }finally{busyWrite=false;}
}
async function refreshClub(){
 if(secure){const r=await rpc({op:'state'});if(!r)return;clubState=r.state;}
 else clubState=offlineView(offlineDb,clubState.user.id);
 d=clubState.data;history=[];render();
}
// Refresh only idle views. Do not replace an unsaved form or silently change its revision.
let polling=false;
async function checkSession(){
 if(!secure||!clubState||busyWrite||polling||document.hidden)return;
 polling=true;
 try{
   const response=await rpc({op:'pulse'});
   if(!response||!clubState)return;
   if(response.id!==clubState.user.id){location.reload();return;}
   const changed=response.revision!==clubState.revision||response.stamp!==clubState.watch?.checked;
   if(!changed||busyWrite)return;
   const thread=modal.open&&$('feed');
   if(modal.open&&!thread)return;
   const old=clubState;
   const result=await rpc({op:'state'});
   if(!result||busyWrite||old!==clubState||result.state.user.id!==old.user.id)return;
   if(thread&&thread!==$('feed')||!thread&&modal.open)return;
   if(thread&&!modal.open)return;
   const draft=$('body')?.value,focused=document.activeElement===$('body'),pos=$('body')?.selectionStart;
   const room=activeGroup,peer=activePeer;
   clubState=result.state;d=clubState.data;history=[];render();
   if(thread){
     messages();
     if(room===activeGroup&&peer===activePeer&&$('body')&&draft){
       $('body').value=draft;
       if(focused){$('body').focus();$('body').setSelectionRange(pos,pos);}
     }
   }
 }catch{}finally{polling=false;}
}
if(secure){
 setInterval(checkSession,3000);
 document.addEventListener('visibilitychange',checkSession);
}
function accessBar(){
 const role=clubState.user.role;
 return `<div class="accessbar"><span class="rolepill">${H(role)}${secure?'':' preview'}</span>
 ${!secure?B('switcher','Try roles','link'):''}${owner()?B('people','Access','link'):''}${B('talk','Messages','link')}
 ${secure?ib('reload','undo','Refresh')+B('leave','Sign out','link'):''}</div>${featureBar()}`;
}
function switcher(){
 if(secure)return;
 popup('Preview a role',`<div class="mininote">Example accounts share this browser. Use fictional details only. For separate sign-ins, use the local server included with the source.</div>
 ${offlineDb.users.map(x=>B('assume:'+x.id,`<span>${H(x.name)} · ${x.role}<small>${x.id==='owner'?'Park setup, reservations and weather':H(offlineView(offlineDb,x.id).rooms.map(g=>g.name).join(' · '))}</small></span>${ic(x.id===clubState.user.id?'check':'forward')}`,'toolrow')).join('')}`);
 action.assume=id=>{
   clubState=offlineView(offlineDb,id);d=clubState.data;activeGroup=activePeer=memberFilter='';history=[];
   modal.close();render();window.scrollTo(0,0);
 };
}
function memberScreen(){
 document.body.classList.add('facility');
 document.title=d.name+' · My schedule';
 $('nav').innerHTML=B('talk','Messages','primary');
 const u=clubState.user;
 const r=clubState.rooms.find(x=>x.id===memberFilter);
 const items=d.bookings.filter(x=>!r||r.bookings.includes(x.id)).sort(P.sort);
 const can=id=>clubState.changes.some(x=>x.id===id);
 const intro=u.role==='Parent'?'View only · Parents can comment and send private messages.':u.role==='Coach'?'Only games assigned to your teams can be moved.':'You can change the space and time on assigned bookings.';
 const dates=[...new Set(items.map(x=>x.date))];
 root.innerHTML=`<div class="membermain"><section class="vhero"><div class="art">${$('scenery').innerHTML}</div><div class="eyebrow">${H(d.name)}</div>
 <h1 class="vtitle">My schedule</h1><p>${H(u.name)} · ${u.role}</p></section>${accessBar()}
 <p class="memberintro">${intro}</p>
 ${sel('memberfilter','Group',[['','All my groups'],...clubState.rooms.map(g=>[g.id,g.type+' · '+g.name])],memberFilter)}
 ${d.holds.map(h=>`<div class="mininote">${H(h.kind)} · ${nice(h.date)} · ${P.clock(h.start)} – ${P.clock(h.end)}<br>${H(h.places.map(vName).join(', '))} ${H(h.note)}</div>`).join('')}
 ${dates.map(date=>`<section class="vday"><div class="vdaytop"><b>${nice(date)}</b></div>${items.filter(x=>x.date===date).map(x=>`<div class="memberrow"><div><b>${H(x.title)}</b><small>${x.pending?'Awaiting a new time':line(x)+' · '+H(vName(x.place))}</small><small>${H(x.sport)} · ${x.kind}</small></div>${can(x.id)?B('adjust:'+x.id,'Move','secondary'):''}</div>`).join('')}</section>`).join('')||'<div class="blank">No assigned bookings yet.</div>'}</div>`;
 $('memberfilter').oninput=()=>{memberFilter=get('memberfilter');memberScreen();};
}
async function adjust(id){
 const rights=clubState.changes.find(x=>x.id===id);
 if(!rights)return;
 const old=d.bookings.find(x=>x.id===id);
 const b={...old};
 const ranges=async place=>secure?(await rpc({op:'windows',id,place}))?.ranges:Club.windows(offlineDb,clubState.user.id,id,place);
 let availability=await ranges(b.place);
 if(!availability)return;
 popup('Change field or time',`<b>${H(b.title)}</b><p>${H(P.when(d,b))} · ${b.length} minutes</p>
 ${sel('memberplace','Field or court',rights.places.map(v=>[v,vName(v)]),b.place)}
 ${wheelHTML()}<div id="movehint" class="mininote"></div><small>Gray starts are unavailable. The sport, teams and duration are fixed. This changes one booking only.</small>
 ${B('savemove','Save change','primary full','id="savemove"')}`,'bookingmodal');
 const wheels=mountWheels(old.date,b,()=>b,(date,start)=>{
   b.date=date;b.start=start;
   const open=availability[P.span(old.date,date)]?.some(([left,right])=>start>=left&&start<=right);
   $('movehint').textContent=nice(date)+' · '+line(b)+' · '+(open?'Available':'Unavailable');
   $('savemove').disabled=!open||(!old.pending&&b.date===old.date&&b.start===old.start&&b.place===old.place);
 },()=>availability);
 $('memberplace').onchange=async()=>{
   const place=get('memberplace');
   $('savemove').disabled=true;$('memberplace').disabled=true;
   try{
     const next=await ranges(place);if(!next||!$('memberplace'))return;
     availability=next;b.place=place;wheels.reload();
   }catch(e){toast(e.message);if($('memberplace'))$('memberplace').value=b.place;}
   finally{if($('memberplace'))$('memberplace').disabled=false;}
 };
 action.savemove=async()=>{
   wheels.sync();if($('savemove').disabled||$('memberplace').disabled)return;
   if(await change({op:'move',id,place:b.place,start:b.start,date:b.date})){modal.close();toast('Schedule updated.');}
 };
}
function managePeople(){
 if(!owner())return;
 const users=clubState.people.filter(x=>x.id!=='owner');
 popup('Access & assignments',`<p>Only the park operator grants access. Give adults the smallest set of groups they need. Field groups follow that space’s bookings.</p>
 <div class="vacts">${B('addroom','New group')}${B('adduser','Add member','primary')}</div>
 <div class="vsub">Teams & leagues</div>${clubState.rooms.filter(g=>g.type!=='Field').map(g=>B('editroom:'+g.id,`<span>${H(g.name)}<small>${g.type} · ${g.bookings.length} assigned</small></span>${ic('forward')}`,'toolrow')).join('')||'<small>Create a team and assign bookings before adding a coach.</small>'}
 <div class="vsub">Members</div>${users.map(u=>B('edituser:'+u.id,`<span>${H(u.name)} · ${u.role}<small>${H(clubState.rooms.filter(x=>u.groups.includes(x.id)).map(x=>x.name).join(', '))}</small></span>${ic('forward')}`,'toolrow')).join('')||'<small>No member accounts yet.</small>'}
 ${B('audit','View change history','secondary full')}
 <small>${secure?'Open a member to generate a private sign-in pass.':'Preview only. This file has no private sign-ins.'}</small>`,'wide');
}
function groupEdit(id){
 const g=clubState.rooms.find(x=>x.id===id);
 popup(g?'Edit group':'Create group',`${inp('roomname','Name',g?.name||'','text','maxlength="42"')}${g?'':sel('gtype','Group type',['Team','League'],'Team')}
 <div class="vsub">Assign bookings</div>
 <div class="assignlist">${d.bookings.slice().sort(P.sort).map(x=>`<label><input type="checkbox" value="${x.id}" ${g?.bookings.includes(x.id)?'checked':''}><span>${H(x.title)}<small>${H(P.when(d,x))}</small></span></label>`).join('')||'<small>No bookings yet. Assign them here after creation.</small>'}</div>
 ${B('storegroup','Save group','primary full')}`);
 action.storegroup=async()=>{
   const bookings=Array.from(modal.querySelectorAll('.assignlist input:checked'),el=>el.value);
   if(await change({op:'group',id,name:get('roomname'),type:g?.type||get('gtype'),bookings}))managePeople();
 };
}
function userEdit(id){
 const person=clubState.people.find(x=>x.id===id);
 popup(person?'Member access':'New member',`<div class="vg2">${inp('username','Display name',person?.name||'','text','maxlength="38"')}${sel('urole','Role',['Parent','Coach','Admin'],person?.role||'Parent')}</div>
 ${secure&&person?'<small>Account ID · '+H(person.id)+'</small>':''}<p>Parents can view and communicate. Coaches move only team bookings. Admins can move assigned bookings. Field-only admins stay within assigned spaces.</p>
 <div class="assignlist">${clubState.rooms.map(g=>`<label><input type="checkbox" value="${g.id}" ${person?.groups.includes(g.id)?'checked':''}><span>${g.type} · ${H(g.name)}</span></label>`).join('')}</div>
 <small>Members can read the comment history in each selected group. Choose groups carefully.</small>
 ${B('storeuser','Save permissions','primary full')}${person&&secure?B('pass','Issue or replace access pass','secondary full'):''}${person?B('revoke','Revoke access','danger full'):''}`);
 action.storeuser=async()=>{
   const groups=Array.from(modal.querySelectorAll('.assignlist input:checked'),el=>el.value);
   const name=get('username');if(!name)throw Error('Enter a display name.');
   if(await change({op:'user',id,name,role:get('urole'),groups})){
     if(secure)userEdit(clubState.people.find(x=>x.name===name).id);else managePeople();
   }
 };
 action.revoke=()=>{
   popup('Revoke access?',`<p>Remove ${H(person.name)} and their posts from this park. This cannot be undone.</p>${B('confirmrevoke','Revoke access','danger full')}`);
   action.confirmrevoke=async()=>{if(await change({op:'revoke',id}))managePeople();};
 };
 action.pass=async()=>{
   const r=await rpc({op:'pass',id});if(!r)return;
   popup('Private sign-in pass',`<p>For ${H(person.name)} only. The previous pass has been retired. Save this one privately. Nothing has been sent.</p><textarea id="newpass" aria-label="Private sign-in pass" readonly></textarea>${B('copykey','Copy pass','primary full')}`);
   $('newpass').value=r.pass;action.copykey=()=>copy(r.pass);
 };
}


function messages(){
 const {user,rooms,people,posts}=clubState;
 if(!rooms.length){popup('Messages','<p>Ask the operator for a group assignment.</p>');return;}
 const group=rooms.find(g=>g.id===activeGroup)||rooms[0];activeGroup=group.id;
 const allowed=people.filter(x=>x.id!==user.id&&x.groups.includes(group.id)&&['Parent','Coach'].includes(x.role)&&['Parent','Coach'].includes(user.role));
 const peer=allowed.find(x=>x.id===activePeer);activePeer=peer?.id||'';
 const blocked=clubState.muted.includes(activePeer);
 const feed=posts.filter(x=>x.room===activeGroup&&(!peer?!x.to:(x.to===activePeer&&x.by===user.id||x.to===user.id&&x.by===activePeer)));
 popup('Messages',`<div class="vg2">${sel('channel','Group',rooms.map(g=>[g.id,g.type+' · '+g.name]),activeGroup)}
 ${sel('recipient','Audience',[['','Group comments'],...allowed.map(x=>[x.id,x.name+' · '+x.role])],activePeer)}</div>
 <div class="mininote">${peer?'Direct message · '+H(peer.name)+' and you':H(group.name)+' · Visible to this group and the park operator'}</div>
 <div id="feed" role="region" aria-label="Conversation" tabindex="0">${feed.map(x=>{
   const person=people.find(y=>y.id===x.by);
   return `<div class="bubble ${x.by===user.id?'self':''}"><strong>${H(person?.name||'Former member')}</strong><small>${H(new Date(x.when).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))}</small><p>${H(x.body)}</p>
   ${x.by===user.id||owner()&&!x.to?B('deletepost:'+x.id,'Remove','link'):''}</div>`;
 }).join('')||'<div class="blank">No messages yet.</div>'}</div>
 <div class="vg2">${B('refreshchat','Refresh','link')}${peer?B('mute',blocked?'Unblock messages':'Block messages','link'):''}</div>
 ${blocked?'<div class="mininote">Direct messages blocked.</div>':`<label class="lab">${peer?'Message':'Comment'}<textarea id="body" maxlength="600" placeholder="Leave out personal details"></textarea></label>
 ${B('sendpost',secure?(peer?'Send message':'Post comment'):'Save in preview','primary full')}`}
 <small>${secure?'Private service · replies refresh automatically.':'Simulation only · no messages leave this browser.'}</small>`,'wide');
 $('feed').scrollTop=$('feed').scrollHeight;
 $('channel').onchange=()=>{activeGroup=get('channel');activePeer='';messages();};
 $('recipient').onchange=()=>{activePeer=get('recipient');messages();};
 action.sendpost=async()=>{
   const body=get('body').replace(/\s+/g,' ');
   if(!body)return toast('Write a message first.');
   if(await change({op:'post',room:activeGroup,to:activePeer,body}))messages();
 };
 action.refreshchat=async()=>{
   const box=$('body'),room=activeGroup,peer=activePeer;
   await refreshClub();
   if(!clubState||!modal.open||box!==$('body'))return;
   const draft=box?.value;
   messages();
   if(draft&&room===activeGroup&&peer===activePeer&&$('body'))$('body').value=draft;
 };
 action.deletepost=async id=>{if(await change({op:'remove',id}))messages();};
 action.mute=async()=>{if(await change({op:'block',room:activeGroup,to:activePeer}))messages();};
}
const communityActions={
 login:async()=>{if(await rpc({op:'login',key:get('secret')}))location.reload();},
 leave:async()=>{await rpc({op:'logout'});location.reload();},
 reload:async()=>{await refreshClub();if(clubState)toast('Updated.');},
 switcher,adjust,talk:messages,people:managePeople,editroom:groupEdit,addroom:()=>groupEdit(),
 edituser:userEdit,adduser:()=>userEdit(),audit:()=>popup('Change history',clubState.audit.map(x=>`<div class="impactrow"><b>${H(x.name)} · ${H(new Date(x.when).toLocaleString())}</b><br>${H(x.body)}</div>`).join('')||'<p>No changes recorded yet.</p>')
};
