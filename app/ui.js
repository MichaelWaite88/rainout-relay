(()=>{
 
'use strict';
if(document.documentElement.dataset.access==='local'||(!location.hash.startsWith('#view=')&&location.hash!=='#tournament'))return;
const $=id=>document.getElementById(id), elt=$('main'), modal=$('modal'), R=Relay;
const html=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const paths={
  plus:'M12 5v14M5 12h14',x:'M6 6l12 12M6 18 18 6',down:'M5 9l7 7 7-7',
  edit:'M13 6l5 5m-14 9 5-1L21 7l-5-5L4 14Z',right:'M4 12h16M14 6l6 6-6 6',
  undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',calendar:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',check:'M4 13l5 5L20 6',
  rain:'M6 15a5 5 0 0 1 1-10 6 6 0 0 1 11 3 4 4 0 0 1 0 8M10 14l-3 6m8-6-3 6',
  field:'M2 5h20v14H2zM12 5v14M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M2 10h3v4H2m20 0h-3v-4h3',
  copy:'M7 7h13v14H7zM4 17H3V3h13v1',download:'M12 3v12M6 9l6 6 6-6M4 17v4h16v-4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01',
  print:'M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7z',
  share:'M15 8 9 12l6 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
};
const icon=(k,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const btn=(key,text,cls='',atts='')=>`<button type="button" class="${cls}" data-do="${key}" ${atts}>${text}</button>`;
const key='rainout-relay-1';
const clone=x=>JSON.parse(JSON.stringify(x));
const dateLabel=x=>new Date(x+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
let undo=[],d=R.sample(),p,view='plan',team='',toastID,persistent=true;
try{let saved=localStorage.getItem(key);if(saved)d=R.validate(JSON.parse(saved));}catch{persistent=false;}
function notice(msg){
  const t=modal.open?$('notice'):$('toast');
  t.textContent=msg;t.hidden=false;clearTimeout(toastID);
  toastID=setTimeout(()=>{t.textContent='';},3700);
}
function popup(title,body,wide=false){
  modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="modalhead"><h2 id="heading">${title}</h2>${btn('exit',icon('x',22),'icon','aria-label="Close"')}</div>${body}<div id="notice" role="status"></div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function commit(next,resetView=true){
  R.validate(next); undo.push(clone(d));if(undo.length>35)undo.shift();d=next;
  if(resetView)view='plan';modal.close();render();
}
const count=(i,s)=>`${i} ${s}${i===1?'':'s'}`;
const match=g=>`${html(g.a)} <span class="vs">vs</span> ${html(g.b)}`;
const label=g=>`${g.a} vs ${g.b}`;
function save(){
  try{localStorage.setItem(key,JSON.stringify(d));persistent=true;}catch{persistent=false;}
}
function badge(n){
  const colors=['#dc6735','#146d62','#536baf','#993c58','#8d6909','#46803f','#895196','#47779b'];
  const i=[...R.norm(n)].reduce((a,b)=>a+b.charCodeAt(0),0)%colors.length;
  return `<span class="crest" style="--team:${colors[i]}" aria-hidden="true"></span>`;
}
function hero(x,shared=false){
  return `<section class="hero"><div class="art">${$('scenery').innerHTML}</div>
  <div class="eyebrow"><b></b>${shared?'Shared schedule':x.demo?'Example tournament':'Tournament schedule'}</div>
  <h1>${html(x.name)}${shared?'':btn('edit',icon('edit'),'edit','aria-label="Edit schedule"')}</h1>
  <div class="meta"><span>${icon('calendar')}${dateLabel(x.date)}</span><span>${icon('field')}${count(x.fields.length,'field')}</span><span>${icon('clock')}${x.step} min</span></div></section>`;
}

function reschedule(s){
  const games=d.games.slice().sort((a,b)=>Number(p.dest[a.s]>=0)-Number(p.dest[b.s]>=0)||a.s-b.s);
  let game=games.find(g=>g.s===s&&!g.lock)||games.find(g=>!g.lock);
  if(!game){notice('Unlock a game to reschedule it.');return;}
  const options=games.map(g=>`<option value="${g.s}" ${g===game?'selected':''} ${g.lock?'disabled':''}>${html(label(g))}${g.lock?' · Locked':p.dest[g.s]<0?' · Pending':''}</option>`).join('');
  const fields=d.fields.map((f,i)=>`<option value="${i}">${html(f)}</option>`).join('');
  const cols=['Day','Hour','Minute'];
  popup('Reschedule game',`<div class="pickinputs">
    <label class="lab">Game<select id="pickgame">${options}</select></label>
    <label class="lab">Field<select id="pickfield">${fields}</select></label></div>
    <div class="prior" id="prior"></div>
    <div class="wheelheads">${cols.map(k=>`<span>${k}</span>`).join('')}</div>
    <div class="wheels" id="wheels"><div class="band"></div>${cols.map((k,i)=>`<div class="reel" tabindex="0" aria-label="${k}" id="reel${i}" role="listbox"></div>`).join('')}</div>
    <div class="keyline"><span><i></i>Unavailable</span><span>${d.step} min · Venue time</span></div>
    <div class="pickstate" id="pickstate" aria-live="polite"><div><b id="chosentime"></b><span id="why"></span></div>
    <button type="button" id="nexttime" class="link">Next available</button></div>
    <button type="button" id="savetime" class="primary full">Save new time ${icon('right',18)}</button>
    <button type="button" class="link full" id="autotime">Return this game to automatic scheduling</button>`);
  modal.classList.add('picker');
  const holder=$('wheels'),reels=cols.map((_,i)=>$('reel'+i)),pickfield=$('pickfield');
  const counts=[R.horizon+1,24,60];
  const names=[i=>R.shortDay(d,i),i=>(i%12||12)+(i<12?' AM':' PM'),i=>String(i).padStart(2,'0')];
  let cal,f;
  const vals=[0,0,0];
  let lastKey='',lastProblem='';
  const height=()=>reels[0].firstElementChild.offsetHeight;
  const mins=()=>vals[1]*60+vals[2];
  const active=(col,i)=>col===0?cal.dayOpen(i):col===1?cal.hourOpen(vals[0],i):!cal.reason(vals[0],vals[1]*60+i);
  function refresh(force=false){
    const key=vals.join('/');
    if(!force&&lastKey===key)return;
    lastKey=key;
    const day=vals[0],m=mins(),problem=cal.reason(day,m);
    reels.forEach((r,c)=>{
      const current=vals[c];
      r.setAttribute('aria-activedescendant','item'+c+'-'+current);
      Array.from(r.children).forEach((el,i)=>{
        const enabled=active(c,i);
        const chosen=i===current;
        if(el.getAttribute('aria-disabled')!==String(!enabled))el.setAttribute('aria-disabled',String(!enabled));
        if(el.getAttribute('aria-selected')!==String(chosen&&enabled))el.setAttribute('aria-selected',String(chosen&&enabled));
        el.classList.toggle('center',chosen);
      });
    });
    const t=R.place(d,day,m,f);
    const old=p.dest[game.s];
    const unchanged=t===old;
    $('savetime').disabled=!!problem||unchanged;
    $('nexttime').hidden=!problem||!cal.next(day,m);
    holder.classList.toggle('blocked',!!problem);
    $('pickstate').classList.toggle('blocked',!!problem);
    $('chosentime').textContent=R.shortDay(d,day)+' · '+R.clock(m)+' – '+R.clock(m+d.step);
    const msg=problem||(unchanged?'Current kickoff. Scroll to change it.':'Available on this board · '+d.fields[f]);
    if(force||msg!==lastProblem){$('why').textContent=msg;lastProblem=msg;}
  }
  function jump(c,i){
    vals[c]=Math.max(0,Math.min(counts[c]-1,i));
    reels[c].scrollTop=vals[c]*height();
  }
  function sync(){
    if(!modal.open||!holder.isConnected||!height())return;
    reels.forEach((r,c)=>vals[c]=Math.max(0,Math.min(counts[c]-1,Math.round(r.scrollTop/height()))));
    refresh();
  }
  reels.forEach((r,c)=>{
    r.innerHTML=Array.from({length:counts[c]},(_,i)=>`<div role="option" id="item${c}-${i}" data-pos="${i}">${names[c](i)}</div>`).join('');
    r.addEventListener('scroll',sync,{passive:true});
    r.onclick=e=>{
      const option=e.target.closest('[role=option]');
      if(!option||option.getAttribute('aria-disabled')==='true')return;
      jump(c,+option.dataset.pos);refresh();
    };
    r.onkeydown=e=>{
      const dir={ArrowDown:1,ArrowUp:-1,PageDown:5,PageUp:-5,Home:-counts[c],End:counts[c]}[e.key];
      if(!dir)return;
      e.preventDefault();
      let i=Math.min(counts[c]-1,Math.max(0,vals[c]+dir));
      let step=dir>0?1:-1;
      if(e.key==='Home'||e.key==='End')step=-step;
      while(i>=0&&i<counts[c]&&!active(c,i))i+=step;
      if(i>=0&&i<counts[c]){jump(c,i);refresh();}
    };
  });
  function position(day,m){
    jump(0,day);jump(1,Math.floor(m/60));jump(2,m%60);refresh(true);
  }
  function chooseGame(){
    game=games.find(g=>g.s===+$('pickgame').value);
    const t=p.dest[game.s],initial=t<0?game.s:t;
    f=initial%d.fields.length;
    pickfield.value=String(f);
    cal=R.calendar(d,p,game,f);
    let day=R.dayOf(d,initial),m=R.minuteOf(d,initial);
    if(t<0&&cal.reason(day,m)){
      // Prefer the same kickoff on a later day over a midnight makeup.
      const next=cal.next(day,m);
      if(next){
        if(next.day===day||cal.reason(next.day,m))m=next.minute;
        day=next.day;
      }
    }
    $('prior').textContent=(t<0?'Pending · Originally ':'Current · ')+(R.dayOf(d,initial)?'':R.shortDay(d,0)+' · ')+R.when(d,initial);
    $('autotime').hidden=game.at===undefined;
    position(day,m);
  }
  $('pickgame').onchange=chooseGame;
  pickfield.onchange=()=>{f=+pickfield.value;cal=R.calendar(d,p,game,f);refresh(true);};
  $('nexttime').onclick=()=>{
    const next=cal.next(vals[0],mins());
    if(next)position(next.day,next.minute);
  };
  $('savetime').onclick=()=>{
    sync();
    if($('savetime').disabled)return;
    try{
      const next=R.move(d,p,game.s,vals[0],mins(),f);
      commit(next);
      notice('Saved · '+R.when(d,p.dest[game.s]));
    }catch(e){notice(e.message);}
  };
  $('autotime').onclick=()=>{
    const next=clone(d);delete next.games.find(g=>g.s===game.s).at;commit(next);
  };
  chooseGame();
}
function pickedList(){
  if(view!=='plan')return '';
  const games=d.games.filter(g=>g.at!==undefined).sort((a,b)=>R.absolute(d,a.at)-R.absolute(d,b.at));
  if(!games.length)return '';
  return `<div class="choices"><div class="caps">Selected times</div>${games.map(g=>btn('schedule:'+g.s,`<span>${match(g)}<small>${html(R.when(d,g.at))}</small></span>${icon('edit',16)}`,'chosen')).join('')}</div>`;
}


function reason(g){
  if(g.lock)return 'Locked on a closed field. Unlock this game to allow a move.';
  const free=Array.from({length:d.fields.length*d.rounds},(_,i)=>i).filter(s=>!d.closed.includes(s)&&R.row(d,s)>=R.row(d,g.s)&&!Object.values(p.dest).some(t=>s%d.fields.length===t%d.fields.length&&R.overlap(d,s,t)));
  if(!free.length)return 'No open slot remains at or after kickoff.';
  const tags=R.resources(g);
  let conflicts=[];
  for(const s of free)for(const h of d.games){
    if(p.dest[h.s]<0||!R.overlap(d,p.dest[h.s],s)) continue;
    const k=R.resources(h).find(t=>tags.includes(t));
    if(k)conflicts.push((k.startsWith('staff:')?'Staff tag '+g.coach.split(',').find(v=>R.norm(v)===k.slice(6)):[g.a,g.b].find(v=>R.norm(v)===k.slice(5)))+' is booked at '+R.time(d,s)+'.');
  }
  return [...new Set(conflicts)].join(' ')||'Check field availability and staff tags.';
}
function grid(){
  const n=d.fields.length,planned=view==='plan';
  const heads=d.fields.map((f,k)=>{
    const c=d.closed.filter(s=>s%n===k).length;
    return btn('field:'+k,`<strong>${html(f)}</strong><small>${c?icon('rain',14):'<i></i>'}${c===d.rounds?'Closed':c?'Partial':'Open'} ${icon('down',13)}</small>`,c?'field shut':'field',`aria-label="Manage ${html(f)} field"`);
  });
  let out=`<div class="board" style="--cols:${n}"><div class="clockhead">${icon('clock')}</div>${heads.join('')}`;
  for(let i=0;i<d.rounds;i++){
    out+=`<div class="time">${R.time(d,i*n).replace(' ','<small>')}</small></div>`;
    for(let k=0;k<n;k++){
      const s=i*n+k,closed=d.closed.includes(s);
      const g=d.games.find(g=>(planned?p.dest[g.s]:g.s)===s);
      const partial=planned&&!g&&d.games.find(h=>h.at!==undefined&&R.custom(d,h.at)&&h.at%n===k&&R.overlap(d,h.at,s));
      if(partial){
        out+='<div class="slot">'+btn('schedule:'+partial.s,icon('clock',16)+'<span>Booked</span><em>'+R.time(d,partial.at)+'</em>','cell partial','aria-label="Reschedule '+html(label(partial))+'"')+'</div>';
        continue;
      }
      const moved=g&&planned&&s!==g.s;
      const desc=`${R.when(d,s)} ${closed?'closed ':''}${g?label(g):'empty'}`;
      let inside=g?`<span class="tm">${badge(g.a)}${html(g.a)}</span><span class="tm">${badge(g.b)}${html(g.b)}</span>${g.lock?`<em>${icon('lock',12)} Locked</em>`:moved?`<em>${icon('right',12)}${R.row(d,s)===R.row(d,g.s)?'From '+html(R.field(d,g.s)):'Was '+R.time(d,g.s)}</em>`:''}`
        :closed?`${icon('rain',20)}<span>Closed</span>`:icon('plus');
      out+=`<div class="slot">${btn('cell:'+s,inside,`cell ${closed?'closed ':''}${g?'game':'vacant'} ${moved?'moved':''}`,`aria-label="${html(desc)}"`)}</div>`;
    }
  }
  return out+'</div>';
}
function summary(){
  const pending=p.total-p.saved,boost=p.withExtra-p.base;
  const title=!p.total?(d.closed.length?'No games affected':'All fields clear'):pending?`${count(pending,'game')} pending`:'All games covered';
  const short=p.total?`${p.saved} of ${p.total} recovered`:'No games affected';
  const subhead=p.total?`${p.saved} of ${p.total} affected games have a slot.`:`${count(d.games.length,'game')} on the schedule.`;
  const change=g=>`<div class="change ${p.dest[g.s]<0?'pending':''}"><strong>${match(g)}</strong>
    <div class="fromto"><span>${html(R.when(d,g.s))}</span>${icon('right',15)}<b>${p.dest[g.s]<0?'Pending':html(R.when(d,p.dest[g.s]))}</b></div>
    ${p.dest[g.s]<0?`<small>${html(reason(g))}</small>`:''}</div>`;
  const flex=btn('flex',`<span><strong>Allow one extra move</strong><small>${boost?d.flex?'One unaffected game moves later or changes field.':'Save '+count(boost,'more game')+' by moving one unaffected game.':'Only used if it saves another game.'}</small></span><i class="switch"></i>`,'flex',`role="switch" aria-checked="${d.flex}"`);
  return `<aside>
    <div class="status" aria-live="polite"><div class="gauge" style="--percent:${p.total?100*p.saved/p.total:100}%;--ink:${pending?'#eb9d24':'#147357'}"><b>${p.total?p.saved+'/'+p.total:icon('check',26)}</b></div>
    <div><h2>${title}</h2><p>${subhead}</p></div></div>
    ${flex}
    ${btn('schedule',icon('clock',17)+'Reschedule game','secondary manualopen',d.games.some(g=>!g.lock)?'':'disabled')}
    <div class="results"><div class="caps">Proposed changes <b>${p.changes.length}</b></div>
    ${p.changes.length?p.changes.map(change).join(''):'<p class="hint">Choose a field name to close all or part of the day. Select a game to edit it or lock it in place.</p>'}</div>
    ${p.limited?'<p class="hint">Search limit reached. This is a feasible draft. A better arrangement may exist.</p>':''}
    <div class="action">${btn('updates',`<span class="phone">${short} · </span>Review updates ${icon('right',19)}`,'primary full',d.games.length?'':'disabled')}</div>
    </aside>`;
}
function render(){
  if(location.hash.startsWith('#view=')){renderShared();return;}
  document.title='Rainout Relay · '+d.name;
  save();p=R.plan(d);
  $('nav').innerHTML=btn('park','Calendar','link')+btn('help',icon('help')+'<span>How it works</span>','flat help','aria-label="How it works"')+btn('new',icon('plus')+'New schedule','primary');
  elt.innerHTML=hero(d)+`<div class="layout"><section class="left">
    <div class="bar"><h2>Field schedule</h2><div class="seg">${['original','plan'].map((i,k)=>btn(i,k?'Proposed':'Original','','aria-pressed="'+(view===i)+'"')).join('')}</div>
    ${btn('undo',icon('undo')+'<span>Undo</span>','undo','aria-label="Undo" '+(undo.length?'':'disabled'))}</div>
    ${pickedList()}${grid()}<div class="legend"><span><b></b>Moved</span><span><b></b>Closed</span><span>${icon('lock',13)}Locked</span>${btn('reset','Load example','link')}</div>
    <div class="save">${persistent?icon('check',14)+'Saved in this browser':'Storage unavailable. Export a backup before leaving.'}${btn('backup','Export file','link')} ${btn('openfile','Open file','link')}</div>
    </section>${summary()}</div>`;
}
function fieldDialog(k){
  const ids=Array.from({length:d.rounds},(_,i)=>i*d.fields.length+k);
  popup(html(d.fields[k])+' field',`<p>Mark the times this field is unavailable. The original schedule stays intact.</p>
    <div class="row">${btn('allday','Close all day','secondary')}${btn('reopen','Reopen all','secondary')}</div>
    <form id="fieldform">${ids.map(s=>`<label class="tick">${R.time(d,s)}<span><input type="checkbox" value="${s}" ${d.closed.includes(s)?'checked':''}> Closed</span></label>`).join('')}
    <button class="primary full">Apply field changes</button></form>`);
  $('fieldform').onsubmit=e=>{
    e.preventDefault();const next=clone(d);
    next.closed=[...d.closed.filter(s=>!ids.includes(s)),...Array.from(e.target.querySelectorAll('input:checked'),a=>+a.value)];
    const bumped=next.games.filter(g=>g.at!==undefined&&R.closedAt(next,g.at));
    for(const g of bumped)delete g.at;
    commit(next);
    if(bumped.length)notice('New closure affected '+count(bumped.length,'selected time')+'. Review the proposal.');
  };
}
const input=(name,title,value,max=24,type='text',attrs='')=>`<label class="lab">${title}<input type="${type}" name="${name}" maxlength="${max}" value="${html(value)}" ${attrs}></label>`;
function cellDialog(s){
  const g=d.games.find(g=>(view==='plan'?p.dest[g.s]:g.s)===s);
  const original=d.games.find(g=>g.s===s);
  if(!g && (original||d.closed.includes(s))){
    popup(html(R.when(d,s)),`<p>${d.closed.includes(s)?'Field closed.':'This slot opened because a game moved.'}</p>${original?`<p>${match(original)}<br>${html(R.when(d,p.dest[s]))}</p>${btn('game:'+s,'Edit original game','secondary full')}`:''}${btn('field:'+(s%d.fields.length),'Change availability','primary full')}`);
    return;
  }
  gameDialog(g?g.s:s);
}
function gameDialog(s){
  const g=d.games.find(g=>g.s===s);
  popup(g?'Edit original game':'Add game',`<p>${html(R.when(d,s))}${g&&p.dest[s]!==s?' → '+html(R.when(d,p.dest[s])):''}</p>
    ${g&&!g.lock?btn('schedule:'+g.s,icon('clock')+'Reschedule game','secondary full'):''}
    <form id="gameform">${input('a','First team',g?.a||'',24,'text','required')}${input('b','Second team',g?.b||'',24,'text','required')}
    ${input('coach','Shared staff tags (optional)',g?.coach||'',60,'text','placeholder="Blue, Ref 2"')}
    <small>Give games the same tag to prevent an overlap. Use labels in place of personal details.</small>
    <label class="tick"><span><input name="lock" type="checkbox" ${g?.lock?'checked':''}>Lock this time and field</span></label>
    <small>A locked game on a closed field stays pending.</small>
    <button class="primary full">${g?'Save changes':'Add game'}</button>
    ${g?btn('remove:'+s,'Remove game','danger full'):''}</form>`);
  $('gameform').onsubmit=e=>{
    e.preventDefault();let v=new FormData(e.target),next=clone(d);
    next.games=d.games.filter(g=>g.s!==s).concat({...(g&&!v.has('lock')&&g.at!==undefined?{at:g.at}:{}),s,a:v.get('a').trim(),b:v.get('b').trim(),coach:v.get('coach').trim(),lock:v.has('lock')});
    try{
      const candidate=next.games.at(-1);
      if(candidate.at===undefined){
        const other=next.games.find(h=>h.s!==s&&h.at!==undefined&&R.conflict(next,candidate,s,h,h.at));
        if(other)throw Error('This overlaps a selected time for '+label(other)+'.');
      }
      commit(next,false);
    }catch(e){notice(e.message);}
  };
}
function eventDialog(fresh){
  const x=fresh?{name:'',fields:['Field 1','Field 2','Field 3'],rounds:5,date:new Date().toLocaleDateString('sv-SE'),start:540,step:60}:d;
  const clock=String(Math.floor(x.start/60)).padStart(2,'0')+':'+String(x.start%60).padStart(2,'0');
  popup(fresh?'New schedule':'Edit schedule',`<form id="eventform">
    ${input('name','Tournament name',x.name,48,'text','required placeholder="Saturday league"')}
    ${input('date','Game day',x.date,10,'date','required')}
    ${input('fields','Field names, separated by commas',x.fields.join(', '),72,'text','required')}
    <div class="formrow">${input('start','First kickoff',clock,5,'time','required')}${input('step','Minutes per slot',x.step,3,'number','min="10" max="180" required')}${input('rounds','Rounds',x.rounds,2,'number','min="1" max="10" required')}</div>
    <p>${fresh?'This replaces the active board. Export it first to keep a permanent copy. Tap empty slots to add games.':'Changing times or field names updates existing games by row and column. Only empty rows or fields can be dropped.'}</p>
    <button class="primary full">${fresh?'Create empty schedule':'Save schedule'}</button></form>`);
  $('eventform').onsubmit=e=>{
    e.preventDefault();let v=Object.fromEntries(new FormData(e.target)),[hr,min]=v.start.split(':').map(Number);
    const fields=v.fields.split(',').map(s=>s.trim()),rounds=+v.rounds;
    function remap(s){let col=s%d.fields.length,r=R.row(d,s);return col>=fields.length||r>=rounds?-1:r*fields.length+col;}
    const next={name:v.name.trim(),date:v.date,step:+v.step,start:hr*60+min,fields,rounds,
      closed:fresh?[]:d.closed.map(remap).filter(s=>s>=0),games:fresh?[]:d.games.map(g=>({...g,s:remap(g.s)})),flex:fresh?false:d.flex};
    if(next.games.some(g=>g.s<0)){notice('Remove games from the last field or round before dropping it.');return;}
    if(!fresh){
      for(const [i,g] of d.games.entries()){
        if(g.at===undefined)continue;
        const col=g.at%d.fields.length;
        if(col>=fields.length){notice('A selected time still uses a field you removed.');return;}
        next.games[i].at=R.place(next,R.dayOf(d,g.at),R.minuteOf(d,g.at),col);
      }
    }
    try{commit(next);}catch(err){notice(err.message);}
  };
}

function download(filename,text,type='text/plain'){
  const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),12000);
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);notice('Copied to clipboard.');}
  catch{popup('Copy manually',`<textarea aria-label="Text to copy" readonly id="manual">${html(text)}</textarea>`);$('manual').select();}
}
function relevant(){return d.games.filter(g=>!team||[g.a,g.b].some(t=>R.norm(t)===team));}
function message(){
  const rows=relevant().filter(g=>team||g.s!==p.dest[g.s]||!p.total).sort((a,b)=>a.s-b.s);
  return [d.name+' · '+dateLabel(d.date),'All times local to the venue.',...rows.map(g=>label(g)+' — '+(g.s===p.dest[g.s]?'Unchanged · '+R.when(d,g.s):R.when(d,g.s)+' → '+R.when(d,p.dest[g.s]))),...(team||!p.total?[]:['All other games are unchanged.'])].join('\n');
}
function updates(){
  const names=[...new Map((p.total?p.changes:d.games).flatMap(g=>[g.a,g.b]).map(n=>[R.norm(n),n])).entries()].sort((a,b)=>a[0].localeCompare(b[0]));
  const pending=relevant().filter(g=>p.dest[g.s]<0).length;
  popup('Review updates',`<p>${count(p.changes.length,'change')} · ${count(d.games.length-p.changes.length,'game')} unchanged · ${p.delayMinutes} total minutes of delay</p>
  <label class="lab">Audience<select id="audience"><option value="">All teams</option>${names.map(([v,n])=>`<option value="${html(v)}" ${v===team?'selected':''}>${html(n)}</option>`).join('')}</select></label>
  ${pending?`<p class="warn">${count(pending,'game')} still pending. Review before sharing.</p>`:''}
  <div class="msg">${html(message())}</div>
  <div class="row">${btn('copy',icon('copy')+'Copy message','primary')}${btn('download',icon('download')+'Save text','secondary')}</div>
  ${btn('preview',icon('field')+'Preview team view','secondary full')}
  ${location.protocol.startsWith('http')?btn('link',icon('share')+'Copy schedule link','secondary full'):''}
  <p class="hint">The team view includes ${team?'only this team’s games':'the full schedule'}. Links are snapshots. Anyone with the link can read it. Send a new one after changes. ${location.protocol.startsWith('http')?'':'Link sharing requires a hosted copy.'}</p>`,true);
  $('audience').onchange=e=>{team=e.target.value;updates();$('audience').focus();};
}
function snapshot(data,print=false){
  const {d:x,dest}=data;
  const order=g=>dest[g.s]<0?Number.MAX_SAFE_INTEGER:R.absolute(x,dest[g.s]);
  const sorted=[...x.games].sort((a,b)=>order(a)-order(b));
  return `<div class="snap">${print?'':`<h3>${html(x.name)}</h3>`}<p>${dateLabel(x.date)} · Venue local time · ${x.step} min per slot</p>
    ${sorted.map(g=>`<div class="fixture"><div><strong>${match(g)}</strong>${g.s===dest[g.s]?'<small>Unchanged</small>':`<small>Was ${html(R.when(x,g.s))}</small>`}</div><b class="${dest[g.s]<0?'rust':''}">${html(R.when(x,dest[g.s]))}</b></div>`).join('')}
    <p>Snapshot only. Confirm you have the latest update from the organizer.</p></div>`;
}
function renderShared(){
  $('nav').innerHTML=btn('print',icon('print')+'Print','secondary')+btn('home','Planner','primary');
  try{const s=R.readShare(location.hash);document.title=s.d.name+' · Schedule';elt.innerHTML=hero(s.d,true)+snapshot(s,true);}
  catch{elt.innerHTML='<h2>Schedule unavailable</h2><p>Ask the organizer for a fresh link. The snapshot may be incomplete.</p>';}
}
const actions={
  park:()=>{location.hash='';location.reload();},schedule:reschedule,new:()=>eventDialog(true),edit:()=>eventDialog(false),game:gameDialog,cell:cellDialog,field:fieldDialog,
  original:()=>{view='original';render();},plan:()=>{view='plan';render();},
  undo:()=>{if(undo.length){d=undo.pop();view='plan';render();}},
  reset:()=>popup('Load example?',`<p>This replaces the current schedule with Riverside Cup. Export a backup to keep a separate copy.</p>${btn('demo','Load Riverside Cup','primary full')}`),
  demo:()=>commit(R.sample()),exit:()=>modal.close(),
  remove:s=>commit({...d,games:d.games.filter(g=>g.s!==s)},false),
  allday:()=>modal.querySelectorAll('input').forEach(c=>c.checked=true),
  reopen:()=>modal.querySelectorAll('input').forEach(c=>c.checked=false),
  flex:()=>{commit({...d,flex:!d.flex});document.querySelector('[data-do="flex"]').focus({preventScroll:true});},
  updates:()=>{team='';updates();},copy:()=>copy(message()),
  link:()=>copy(location.origin+location.pathname+R.share(d,p,team)),
  download:()=>download('game-update.txt',message()),
  preview:()=>popup('Team view',snapshot(R.readShare(R.share(d,p,team)))+btn('return','Back to updates','secondary full'),true),
  return:updates,print:()=>window.print(),home:()=>{location.hash='#tournament';},
  backup:()=>download('relay-'+d.date+'.json',JSON.stringify(d,null,2),'application/json'),
  openfile:()=>{
    popup('Open schedule',`<p>Choose an exported Rainout Relay JSON file. This replaces your board. Undo restores it.</p><input type="file" id="pick" accept=".json,application/json">`);
    $('pick').onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      try{
        if(f.size>50000)throw Error('File too large.');
        const raw=R.validate(JSON.parse(await f.text()));
        const {name,date,start,step,fields,rounds,closed,flex}=raw;
        commit({name,date,start,step,fields,rounds,closed,flex,games:raw.games.map(({a,b,s,coach,lock,at})=>({a,b,s,coach,lock,...(at===undefined?{}:{at})}))});
      }catch{notice('Check the file. Choose a valid Rainout Relay export under 50 KB.');}
    };
  },
  help:()=>popup('How it works',`<div class="how"><h3>1. Set up game day</h3><p>Start with the example or choose New schedule. Add games by tapping empty slots on the Original board. Use the same team spelling and staff tags throughout. All fields must be interchangeable.</p>
  <h3>2. Mark the rainout</h3><p>Tap a field name to close all day or specific slots. A locked game never moves. Lock completed games and close unused past slots. Only the organizer can confirm a field is fit for play.</p>
  <h3>3. Compare plans</h3><p>The planner looks for the most games it can save without earlier starts, overlapping teams or double-booked staff. A slot must include play, breaks and travel. There is no separate rest rule.</p>
  <p>Try allowing one extra move. It only shifts an unaffected game if that saves another. A pending game still needs your attention.</p>
  <h3>4. Choose a time</h3><p>Open Reschedule game and select a game and field. Scroll the day, hour and minute separately. Gray values have no openings. The planner checks this board’s fields, teams and staff for the full slot. Pick any minute on the event date or the next 90 days. Verify venue hours and external bookings yourself. A selected time overrides automatic placement until you release it or close its field.</p>
  <h3>5. Share changes</h3><p>Review updates, select a team and copy its message or share a snapshot. Nothing is sent automatically. Only one board is stored per browser. Export your file to keep a backup. Avoid personal data.</p></div>${btn('exit','Got it','primary full')}`,true)
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
  const [name,i]=b.dataset.do.split(':');actions[name](Number(i));
});
window.addEventListener('hashchange',()=>{
 if(location.hash!=='#tournament'&&!location.hash.startsWith('#view=')){location.reload();return;}
 modal.close();render();
});
render();
})();
