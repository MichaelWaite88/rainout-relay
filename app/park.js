'use strict';
const Park=(()=>{
  const fmt=(date,ops={month:'short',day:'numeric',weekday:'short'})=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...ops});
  const plus=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  const span=(date,other)=>Math.round((Date.parse(other)-Date.parse(date))/86400000);
  const clock=m=>(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m%1440<720?' AM':' PM');
  const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
  const tokens=s=>[...new Set(s.split(',').map(norm).filter(Boolean))];
  const sports=(s)=>[...new Map(s.split(',').map(x=>x.trim()).filter(Boolean).map(x=>[norm(x),x])).values()];
  const space=(d,id)=>d.venues.find(v=>v.id===id);
  const fits=(v,s)=>v.sports.some(x=>norm(x)===norm(s));
  const overlap=(a,b,x,y)=>a<y&&x<b;
  const sort=(a,b)=>a.date.localeCompare(b.date)||a.start-b.start||a.place.localeCompare(b.place);
  const dayList=(d,date)=>d.bookings.filter(b=>!b.pending&&b.date===date).sort(sort);
  const when=(d,b)=>b.pending?'Awaiting a new time':fmt(b.date)+' · '+clock(b.start)+' · '+space(d,b.place).name;
  const types=['Game','Practice','Rental','Lesson','Open play','Tournament','Event'];
  const surfaces=['Field','Court','Gym','Diamond','Rink','Other'];
  const conditions=['Weather delay','Closed','Maintenance'];
  const clone=d=>JSON.parse(JSON.stringify(d));
  function demo(date){
    const venues=[
      ['oak','Oak Field','Field',false,'Soccer, Lacrosse',10],
      ['maple','Maple Field','Field',false,'Soccer, Lacrosse',0],
      ['cedar','Cedar Court','Court',false,'Tennis, Pickleball',0],
      ['birch','Birch Court','Court',true,'Tennis, Pickleball',5],
      ['summit','Summit Gym','Gym',true,'Basketball, Volleyball',10]
    ].map(([id,name,kind,indoor,sp,buffer])=>({id,name,kind,indoor,sports:sports(sp),open:480,close:1200,buffer}));
    const bookings=[],add=(place,start,length,title,sport,kind,tags='',day=0,series='')=>{
      bookings.push({id:'b'+bookings.length,place,date:plus(date,day),start,length,title,sport,kind,tags,series});
    };
    add('oak',540,60,'Falcons vs Foxes','Soccer','Game','Falcons, Foxes, Coach Blue');
    add('oak',630,75,'Comets training','Soccer','Practice','Comets');
    add('oak',840,90,'Lacrosse clinic','Lacrosse','Lesson','Coach Green');
    add('maple',480,60,'Academy training','Soccer','Practice','Academy');
    add('maple',600,60,'Tigers vs Wolves','Soccer','Game','Tigers, Wolves');
    add('maple',720,60,'Hawks vs Lions','Soccer','Game','Hawks, Lions, Coach Blue');
    add('maple',990,75,'Junior league','Lacrosse','Game','Junior');
    add('cedar',540,75,'Morning doubles','Tennis','Rental','Loop');
    add('cedar',630,60,'Pickleball social','Pickleball','Open play');
    add('cedar',960,90,'Doubles ladder','Tennis','Game','Ladder');
    add('birch',710,60,'Tennis lessons','Tennis','Lesson','Coach May');
    add('birch',795,75,'Open court','Pickleball','Open play');
    add('summit',540,90,'Thunder practice','Basketball','Practice','Thunder');
    add('summit',735,90,'Volley club','Volleyball','Rental','Valley');
    for(let i=0;i<6;i++)add('summit',1050,60,'Hoops academy','Basketball','Lesson','Academy',i*7,'hoops');
    for(let i=1;i<7;i++){
      add(i%2?'oak':'maple',540+30*(i%3),60,'Goalkeeper clinic','Soccer','Lesson','Coach Lee',i);
      add(i%2?'birch':'cedar',885,60,'Junior doubles','Tennis','Practice','Juniors',i);
    }
    return {version:2,name:'Riverside Sports Park',sample:true,home:date,venues,bookings,holds:[],queue:[],log:[]};
  }
  function busy(d,v,date,b){
    const blocks=[];
    const shared=tokens(b.tags);
    for(const x of d.bookings){
      if(x.pending||x.date!==date||x.id===b.id)continue;
      if(x.place===v.id)blocks.push([x.start,x.start+x.length+v.buffer,v.buffer,'Booked · '+x.title+(v.buffer?' (includes '+v.buffer+' min turnover)':'')]);
      else if(shared.length){
        const name=tokens(x.tags).find(tag=>shared.includes(tag));
        if(name)blocks.push([x.start,x.start+x.length,0,'Shared team or staff · '+x.title]);
      }
    }
    // Turnover separates bookings. A closure can overlap idle reset time.
    for(const h of d.holds)if(h.date===date&&h.places.includes(v.id))blocks.push([h.start,h.end,0,h.kind+' · '+clock(h.start)+' – '+clock(h.end)]);
    return blocks;
  }
  // A legal interval represents consecutive starting minutes, inclusive.
  const validDay=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&!isNaN(Date.parse(x))&&plus(x,0)===x;
  function windows(d,b,date=b.date,id=b.place){
    if(!validDay(date))return [];
    const v=space(d,id);
    if(!v||!fits(v,b.sport)||!Number.isInteger(b.length)||b.length<1)return [];
    let intervals=[[v.open,v.close-b.length-v.buffer]].filter(([x,y])=>x<=y);
    for(const [start,end,pad] of busy(d,v,date,b)){
      const lo=start-b.length-pad,hi=end;
      intervals=intervals.flatMap(([x,y])=>[[x,Math.min(y,lo)],[Math.max(x,hi),y]].filter(([a,z])=>a<=z));
      if(!intervals.length)break;
    }
    return intervals;
  }
  function issue(d,b){
    if(!validDay(b.date))return 'Choose a date from 2000 to 2099.';
    const v=space(d,b.place);
    if(!v||!fits(v,b.sport))return 'Choose a space that supports this sport.';
    if(!Number.isInteger(b.length)||b.length<1||!Number.isInteger(b.start))return 'Check the time and duration.';
    if(b.start<v.open||b.start+b.length+v.buffer>v.close)return 'Outside operating hours'+(v.buffer?' including '+v.buffer+' min turnover':'')+'.';
    return busy(d,v,b.date,b).find(([s,e,pad])=>overlap(b.start,b.start+b.length+pad,s,e))?.[3]||'';
  }
  function first(d,b,days=0,ids=d.venues.map(v=>v.id),sameClock=false){
    const result=[];
    for(const id of ids){
      const v=space(d,id);
      if(!v||!fits(v,b.sport))continue;
      for(let day=0;day<=days;day++){
        const date=plus(b.date,day);
        const min=day&&!sameClock?0:b.start;
        const window=windows(d,b,date,id).find(([l,r])=>r>=min&&(!sameClock||l<=b.start));
        if(window){result.push({...b,date,place:id,start:Math.max(window[0],min),pending:false});break;}
      }
    }
    return result.sort((a,z)=>a.date.localeCompare(z.date)||a.start-z.start||Number(z.place===b.place)-Number(a.place===b.place)||Number(space(d,z.place).indoor)-Number(space(d,a.place).indoor));
  }
  function series(d,b,count){
    return Array.from({length:count},(_,i)=>{
      const x={...b,date:plus(b.date,7*i),id:i?b.id+'_'+i:b.id,series:count>1?b.id:b.series||'',pending:false};
      return {x,why:issue(d,x)};
    });
  }
  function affected(d,h){
    return dayList(d,h.date).filter(b=>h.places.includes(b.place)&&overlap(b.start,b.start+b.length,h.start,h.end));
  }
  function impact(d,h,mode){
    const hit=affected(d,h),moving=new Set(hit.map(b=>b.id));
    const copy={...d,holds:[...d.holds,h],bookings:d.bookings.filter(b=>!moving.has(b.id))};
    const changes=[];
    const ids=d.venues.map(v=>v.id);
    const order=[...hit].sort((a,z)=>a.start-z.start||z.length-a.length);
    for(const b of order){
      // A booking already in progress needs a fresh, full-length slot.
      const earliest=mode==='clock'&&b.start<h.start?{...b,date:plus(b.date,1)}:{...b,start:Math.max(b.start,h.start)};
      const choices=mode==='hold'?[]:first(copy,earliest,mode==='clock'&&b.start<h.start?6:7,mode==='stay'?[b.place]:ids,mode==='clock');
      const dest=choices[0]||{...b,pending:true};
      copy.bookings.push(dest);changes.push({before:b,after:dest});
    }
    const placed=changes.filter(c=>!c.after.pending);
    const metrics={saved:placed.length,total:hit.length,same:placed.filter(c=>c.after.date===c.before.date&&c.after.start===c.before.start).length,
      days:placed.filter(c=>c.before.date!==c.after.date).length,moves:placed.filter(c=>c.before.place!==c.after.place).length,
      delay:placed.reduce((t,c)=>t+1440*span(c.before.date,c.after.date)+c.after.start-c.before.start,0)};
    return {copy,metrics,changes};
  }
  function validate(d){
    function check(x,reason='Invalid facility data.'){if(!x)throw Error(reason);}
    const num=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
    const str=(t,n=70,empty=false)=>typeof t==='string'&&(empty||t.trim().length>0)&&t.length<=n&&!/[\u0000-\u001f]/.test(t);
    const date=validDay;
    const id=x=>typeof x==='string'&&/^[\w-]{1,65}$/.test(x);
    check(d?.version===2&&str(d.name,50)&&date(d.home)&&typeof d.sample==='boolean');
    const used=new Set();
    for(const [a,n] of [[d.venues,60],[d.bookings,5000],[d.holds,1000],[d.queue,500]]){
      check(Array.isArray(a)&&a.length<=n);
      for(const x of a){check(x&&id(x.id)&&!used.has(x.id));used.add(x.id);}
    }
    check(d.venues.length>0,'Keep at least one space.');
    const names=new Set();
    for(const v of d.venues){
      check(str(v.name,30)&&!names.has(norm(v.name)),'Give each space a unique name.');
      names.add(norm(v.name));
      check(surfaces.includes(v.kind)&&typeof v.indoor==='boolean');
      check(Array.isArray(v.sports)&&v.sports.length>0&&v.sports.length<=24&&v.sports.every(x=>str(x,32)),'Enter at least one sport, up to 32 characters each.');
      check(num(v.open,0,1439)&&num(v.close,v.open+1,1440)&&num(v.buffer,0,90)&&v.open+v.buffer<v.close,'Check opening, closing and turnover times.');
    }
    for(const h of d.holds){
      check(date(h.date)&&num(h.start,0,1439)&&num(h.end,h.start+1,1440),'Choose a valid closure period.');
      check(Array.isArray(h.places)&&h.places.length&&h.places.every(i=>space(d,i))&&conditions.includes(h.kind)&&str(h.note,180,true),'Choose at least one space.');
    }
    const partial={...d,bookings:[]};
    for(const b of [...d.bookings,...d.queue]){
      check(str(b.title,64)&&str(b.tags,160,true)&&types.includes(b.kind)&&str(b.sport,32)&&date(b.date)&&num(b.start,0,1439)&&num(b.length,1,1440)&&(!b.series||id(b.series))&&(b.pending===undefined||typeof b.pending==='boolean'),'Check the title, day, sport and duration.');
      check(space(d,b.place)&&fits(space(d,b.place),b.sport),'A booking or waitlist request needs its original sport and space.');
      if(!b.pending&&!d.queue.includes(b)){
        const reason=issue(partial,b);check(!reason,b.title+' · '+reason);
        partial.bookings.push(b);
      }
    }
    check(Array.isArray(d.log)&&d.log.length<=50&&d.log.every(x=>str(x.name,120)&&typeof x.body==='string'&&x.body.length<500000&&date(x.date)));
    return d;
  }
  // Floating venue-local iCalendar values. No personal tags are exported.
  function calendar(d,items){
    const esc=t=>t.replace(/\\/g,'\\\\').replace(/[;\u002c]/g,x=>'\\'+x).replace(/\r?\n/g,'\\n');
    const dt=(date,min)=>(min===1440?plus(date,1):date).replaceAll('-','')+'T'+String(Math.floor(min/60)%24).padStart(2,'0')+String(min%60).padStart(2,'0')+'00';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rainout Relay//Venue//EN','CALSCALE:GREGORIAN'];
    const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    for(const b of items.filter(x=>!x.pending)){
      lines.push('BEGIN:VEVENT','UID:'+b.id+'@rainout-relay.local','DTSTAMP:'+stamp,'DTSTART:'+dt(b.date,b.start),'DTEND:'+dt(b.date,b.start+b.length),'SUMMARY:'+esc(b.title),'LOCATION:'+esc(d.name+' · '+space(d,b.place).name),'END:VEVENT');
    }
    const fold=s=>{let n=0,t='';for(const ch of s){const bytes=new TextEncoder().encode(ch).length;if(n+bytes>75){t+='\r\n ';n=1;}t+=ch;n+=bytes;}return t;};
    return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
  }
  return {validDay,fmt,plus,span,clock,norm,tokens,sports,space,fits,overlap,sort,dayList,when,types,surfaces,conditions,clone,demo,windows,issue,first,series,affected,impact,validate,calendar};
})();
if(typeof module!=='undefined')module.exports=Park;
