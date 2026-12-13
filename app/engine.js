'use strict';
// Slot ids are row-major: a round of fields, then the next round.
const Relay = (() => {
  const norm = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const row = (d, s) => Math.floor(s / d.fields.length);
  const field = (d, s) => d.fields[s % d.fields.length];
  // Manual appointments keep the original fixture id. Exact grid matches
  // use the old encoding. Outside the grid, encode venue-local wall minutes.
  const horizon=90, DAY=1440, offset=DAY;
  const custom=(d,s)=>s>=offset*d.fields.length;
  const absolute=(d,s)=>custom(d,s)?row(d,s)-offset:d.start+row(d,s)*d.step;
  const dayOf=(d,s)=>Math.floor(absolute(d,s)/DAY);
  const minuteOf=(d,s)=>absolute(d,s)%DAY;
  const overlap=(d,a,b)=>a>=0 && b>=0 && Math.abs(absolute(d,a)-absolute(d,b))<d.step;
  function place(d,day,minute,f){
    const r=(minute-d.start)/d.step;
    const aligned=!day&&Number.isInteger(r)&&r>=0&&r<d.rounds;
    return (aligned?r:offset+day*DAY+minute)*d.fields.length+f;
  }
  function shortDay(d,day,year=false){
    const date=new Date(d.date+'T12:00:00Z');
    date.setUTCDate(date.getUTCDate()+day);
    return date.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',...(year?{year:'numeric'}:{})});
  }
  const clock=m=>(Math.floor(m/60)%12 || 12)+':'+String(m%60).padStart(2,'0')+(m%DAY<720?' AM':' PM');
  const time=(d,s)=>clock(minuteOf(d,s));
  const when=(d,s)=>s<0?'Pending a new slot':(dayOf(d,s)?shortDay(d,dayOf(d,s),true)+' · ':'')+time(d,s)+' · '+field(d,s);
  const sameField=(d,a,b)=>a%d.fields.length===b%d.fields.length;
  function closedAt(d,s){
    if(dayOf(d,s))return false;
    const blocks=d.closed.filter(t=>sameField(d,t,s));
    return blocks.length===d.rounds || blocks.some(t=>overlap(d,s,t));
  }
  function conflict(d,g,s,h,t){
    if(!overlap(d,s,t))return '';
    if(sameField(d,s,t))return field(d,s)+' is booked for '+h.a+' vs '+h.b+'.';
    const match=resources(g).find(k=>resources(h).includes(k));
    if(!match)return '';
    if(match.startsWith('staff:'))return 'Shared staff already booked for '+h.a+' vs '+h.b+'.';
    return [g.a,g.b].find(v=>norm(v)===match.slice(5))+' is already playing.';
  }
  const validOffset=(d,n)=> Date.parse(d.date)+n*86400000<=Date.UTC(2099,11,31);
  function restriction(d,g,s){
    const m=minuteOf(d,s),day=dayOf(d,s),f=s%d.fields.length;
    if(!Number.isInteger(s)||s<0||day<0||day>horizon||!validOffset(d,day)||s!==place(d,day,m,f))return 'Invalid time.';
    if(g.lock && s!==g.s)return 'Unlock this game first.';
    if(absolute(d,s)<absolute(d,g.s))return 'Before the original kickoff.';
    if(m+d.step>DAY)return 'The game would run past midnight.';
    if(closedAt(d,s))return field(d,s)+' is closed during this game.';
    return '';
  }
  // Block starts in (other start - duration, other end). The endpoints
  // are legal starts. This makes the same test work at minute precision.
  function calendar(d,p,g,f){
    if(!Number.isInteger(f)||f<0||f>=d.fields.length)throw Error('Choose a field.');
    const days=new Map();
    const blocks=[];
    const add=(day,start,end,why)=>blocks.push({day,start:Math.max(0,start),end:Math.min(DAY,end),why});
    const block=(s,why)=>add(dayOf(d,s),minuteOf(d,s)-d.step+1,minuteOf(d,s)+d.step,why);
    const cls=d.closed.filter(t=>t%d.fields.length===f);
    if(cls.length===d.rounds)add(0,0,DAY,d.fields[f]+' is closed all day.');
    else for(const s of cls)block(s,d.fields[f]+' is closed during this game.');
    add(0,0,minuteOf(d,g.s),'Before the original kickoff.');
    for(const h of d.games){
      const t=p.dest[h.s];
      if(h.s===g.s||t<0)continue;
      const target=place(d,dayOf(d,t),minuteOf(d,t),f);
      const why=conflict(d,g,target,h,t);
      if(why)block(t,why);
    }
    const regular=()=>{const x=Array(DAY).fill('');x.fill('The game would run past midnight.',DAY-d.step+1);return x;};
    const freeDay=regular();
    for(const {day,start,end,why} of blocks.reverse()){
      if(!days.has(day))days.set(day,regular());
      days.get(day).fill(why,start,end);
    }
    const pastLimit=Array(DAY).fill('Choose a date by December 31, 2099.');
    const list=day=>validOffset(d,day)?days.get(day)||freeDay:pastLimit;
    const reason=(day,m)=>g.lock?'Unlock this game first.':(!Number.isInteger(day)||day<0||day>horizon||!Number.isInteger(m)||m<0||m>=DAY)?'Invalid start.':list(day)[m];
    function next(day,m){
      if(g.lock)return null;
      for(let k=day;k<=horizon;k++){
        const start=list(k).indexOf('',k===day?m:0);
        if(start>=0)return {day:k,minute:start};
      }
      return null;
    }
    return {reason,next,dayOpen:day=>!g.lock&&list(day).includes(''),hourOpen:(day,h)=>{
      if(g.lock)return false;
      const i=list(day).indexOf('',h*60);return i>=0&&i<(h+1)*60;
    }};
  }
  function move(d,p,source,day,minute,f){
    const g=d.games.find(x=>x.s===source);
    if(!g)throw Error('Select a game.');
    const why=calendar(d,p,g,f).reason(day,minute);
    if(why)throw Error(why);
    const at=place(d,day,minute,f);
    const games=d.games.map(x=>x===g?{...g,at}:x);
    return validate({...d,games});
  }
  function resources(g) {
    return [g.a,g.b].map(t=>'team:'+norm(t)).concat(
      g.coach.split(',').map(norm).filter(Boolean).map(c=>'staff:'+c));
  }
  function sample() {
    const make=(s,a,b,coach='')=>({s,a,b,coach,lock:false});
    return {demo:true,name:'Riverside Cup',date:'2027-01-09',start:540,step:60,
      fields:['Oak','Maple','Cedar'],rounds:5,closed:[0,3,6,9,12],flex:false,
      games:[make(0,'Falcons','Foxes'),make(2,'Ravens','Hawks'),
             make(3,'Lynx','Storm'),make(4,'Kings','Lions'),
             make(6,'Comets','Otters','Blue'),make(7,'Bears','Sharks'),
             make(8,'Tigers','Wolves'),make(10,'Hawks','Lions','Blue'),
             make(13,'Kings','Ravens'),make(14,'Bears','Sharks B')]};
  }
  function validate(d) {
    function check(flag, reason) { if (!flag) throw Error(reason); }
    const label = (t,n=24) => typeof t==='string' && norm(t) && t.length<=n && !/[\u0000-\u001f]/.test(t);
    const int=(i,l,h)=> Number.isInteger(i)&&i>=l&&i<=h;
    check(d && label(d.name,48), 'Give the event a name of up to 48 characters.');
    check(typeof d.date==='string' && /^20\d\d-\d\d-\d\d$/.test(d.date) && !isNaN(Date.parse(d.date)) && new Date(d.date).toISOString().slice(0,10)===d.date,'Choose an event date between 2000 and 2099.');
    check(Array.isArray(d.fields)&&int(d.fields.length,1,4)&&d.fields.every(f=>label(f,16))&&new Set(d.fields.map(norm)).size===d.fields.length,'Use one to four different field names of up to 16 characters each.');
    check(int(d.rounds,1,10)&&int(d.step,10,180)&&int(d.start,0,1439)&&d.start+d.rounds*d.step<=1440,'Use 1–10 rounds of 10–180 minutes that finish by midnight.');
    const size=d.rounds*d.fields.length;
    check(Array.isArray(d.closed)&&d.closed.length<=size&&d.closed.every(s=>int(s,0,size-1))&&new Set(d.closed).size===d.closed.length&&typeof d.flex==='boolean','Invalid field closures.');
    check(Array.isArray(d.games)&&d.games.length<=size,'Too many games.');
    const used = new Set(), staff = new Set();
    for (const g of d.games) {
      check(g && int(g.s,0,size-1)&&!used.has(g.s),'Choose a free time and field.');
      check(label(g.a)&&label(g.b)&&norm(g.a)!==norm(g.b),'Enter two different team names, up to 24 characters each.');
      check(typeof g.coach==='string'&&(!g.coach||label(g.coach,60))&&typeof g.lock==='boolean','Check the shared staff tags.');
      used.add(g.s);
      for(const k of new Set(resources(g))) {
        const key=row(d,g.s)+'|'+k;
        check(!staff.has(key),'A team or shared staff member is already booked at '+time(d,g.s)+'.');
        staff.add(key);
      }
    }
    const manual=d.games.filter(g=>g.at!==undefined);
    for(const g of manual){
      const why=restriction(d,g,g.at);
      check(!why,why);
      for(const h of d.games){
        if(h===g)continue;
        const t=h.at!==undefined?h.at:h.lock&&!d.closed.includes(h.s)?h.s:-1;
        const clash=conflict(d,g,g.at,h,t);
        check(!clash,clash);
      }
    }
    return d;
  }
  function plan(d,budget=65000) {
    validate(d);
    const manual=d.games.filter(g=>g.at!==undefined), auto=d.games.filter(g=>g.at===undefined);
    const closed=new Set(d.closed);
    const all=Array.from({length:d.rounds*d.fields.length},(_,i)=>i)
      .filter(s=>!closed.has(s)&&!manual.some(g=>sameField(d,s,g.at)&&overlap(d,s,g.at)));
    const blocked=g=>closed.has(g.s)||manual.some(h=>conflict(d,g,g.s,h,h.at));
    const displaced=auto.filter(blocked), safe=auto.filter(g=>!blocked(g));
    const booked=manual.filter(g=>g.at!==g.s).length;
    const keys=new Map(d.games.map(g=>[g.s,new Set(resources(g))]));
    const conflicts=new Map(d.games.map(g=>[g.s,d.games.filter(h=>h!==g&&[...keys.get(h.s)].some(k=>keys.get(g.s).has(k))).map(h=>h.s)]));
    const start=Object.fromEntries(d.games.map(g=>[g.s,g.at??(blocked(g)?-1:g.s)]));
    let best={dest:start,saved:0,extra:0,delay:0,swaps:0},nodes=0,limited=false;
    const better=(saved,extra,delay,swaps)=>saved!==best.saved?saved>best.saved:
      extra!==best.extra?extra<best.extra:delay!==best.delay?delay<best.delay:swaps<best.swaps;
    const minRow=g=>row(d,g.s);
    // Enumerate which unaffected fixture (if any) may move. It must still play.
    function search(helper) {
      const extra=helper?1:0, dest={...start};
      if(helper) dest[helper.s]=-1;
      const fixed = new Set(safe.filter(g=>g!==helper).map(g=>g.s));
      const holes=all.filter(s=>!fixed.has(s));
      const fits=(g,s)=>!conflicts.get(g.s).some(i=>dest[i]>=0&&overlap(d,dest[i],s));
      const tasks=displaced.filter(g=>!g.lock).map(g=>({g,choices:holes.filter(s=>row(d,s)>=minRow(g)&&fits(g,s))}))
        .sort((a,b)=>a.choices.length-b.choices.length||b.g.s-a.g.s);
      if(helper) tasks.unshift({g:helper,choices:holes.filter(s=>s!==helper.s&&row(d,s)>=minRow(helper)&&fits(helper,s))});
      const used=new Set();
      function visit(i,saved,delay,swaps) {
        if(++nodes>budget){limited=true;return;}
        const maxSaved=saved+Math.min(holes.length-used.size,tasks.length-i);
        if(maxSaved<best.saved || (maxSaved===best.saved && (extra>best.extra ||
          (extra===best.extra && (delay>best.delay || (delay===best.delay && swaps>=best.swaps)))))) return;
        if(i===tasks.length){
          if(better(saved,extra,delay,swaps)) best={dest:{...dest},saved,extra,delay,swaps};
          return;
        }
        const {g,choices}=tasks[i];
        for(const s of choices){
          if(used.has(s)||!fits(g,s))continue;
          used.add(s);dest[g.s]=s;
          visit(i+1,saved+Number(g!==helper),delay+row(d,s)-minRow(g),swaps+Number(field(d,s)!==field(d,g.s)));
          used.delete(s);dest[g.s]=-1;
          if(limited)return;
        }
        if(g!==helper)visit(i+1,saved,delay,swaps);
      }
      visit(0,0,0,0);
    }
    search(null);
    const base=best.saved, direct=best;
    const ceiling=Math.min(displaced.filter(g=>!g.lock).length,all.length-safe.length);
    if(base<ceiling&&!limited)for(const g of safe) {
      if(g.lock)continue;
      search(g);
      if(limited)break;
    }
    const withExtra=best.saved;
    // Retain the no-helper optimum when the director declined a move.
    if(!d.flex && best.extra)best=direct;
    const delayMinutes=d.games.reduce((sum,g)=>{
      const t=best.dest[g.s];
      return sum+(t<0?0:absolute(d,t)-absolute(d,g.s));
    },0);
    return {...best,base:base+booked,withExtra:withExtra+booked,saved:best.saved+booked,
      delayMinutes,limited,total:displaced.length+booked,
      changes:d.games.filter(g=>best.dest[g.s]!==g.s).sort((a,b)=>a.s-b.s)};
  }
  function share(d,p,team='') {
    const games=d.games.filter(g=>!team||[g.a,g.b].some(n=>norm(n)===norm(team)))
      .map(g=>[g.a,g.b,g.s,p.dest[g.s]]);
    const data=JSON.stringify([d.name,d.date,d.start,d.step,d.fields,d.rounds,games]);
    return '#view='+btoa(Array.from(new TextEncoder().encode(data),b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function readShare(hash){
    if(!/^#view=[A-Za-z0-9_-]{1,24000}$/.test(hash))throw Error('Invalid schedule.');
    const [name,date,start,step,fields,rounds,games]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash.slice(6).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
    const d=validate({name,date,start,step,fields,rounds,closed:[],flex:false,
      games:games.map(([a,b,s])=>({a,b,s,coach:'',lock:false}))});
    const dest=Object.fromEntries(games.map(([a,b,s,t])=>[s,t]));
    validate({...d,games:d.games.map(g=>dest[g.s]===-1?g:{...g,at:dest[g.s]})});
    if(!games.every(([a,b,s,t])=>Number.isInteger(t)))throw Error('Invalid change.');
    return {d,dest};
  }
  return {calendar,move,dayOf,minuteOf,absolute,custom,place,overlap,shortDay,clock,horizon,closedAt,conflict,validate,sample,plan,share,readShare,field,time,row,norm,when,resources};
})();
if(typeof module!=='undefined')module.exports=Relay;
