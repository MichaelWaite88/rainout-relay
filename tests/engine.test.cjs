const R=require('../app/engine.js'),test=require('node:test'),a=require('node:assert/strict');
test('rainout, extra move and protected coach',()=>{
 const d=R.sample(),base=R.plan(d);
 a.equal(base.saved,2);a.equal(base.dest[6],-1);a.equal(base.withExtra,3);
 const extra=R.plan({...d,flex:true});a.equal(extra.saved,3);a.equal(extra.extra,1);a.equal(extra.delay,1);
 a.equal(extra.dest[6],8);a.equal(extra.dest[8],11);
});
test('an empty or unaffected schedule is stable',()=>{
 const d={...R.sample(),closed:[],flex:true};a.deepEqual(R.plan(d).changes,[]);
 a.equal(R.plan({...d,games:[]}).saved,0);
});
test('locked games, full closure, bounded work',()=>{
 const d=R.sample();d.games[0].lock=true;d.flex=true;
 a.equal(R.plan(d).dest[0],-1);a.equal(R.plan(d,1).limited,true);
 d.closed=Array.from({length:15},(_,i)=>i);a.equal(R.plan(d).saved,0);
});
test('a late game never moves to a past opening',()=>{
 let d=R.sample();d.games=[d.games.at(-1)];d.closed=[12,13,14];
 a.equal(R.plan(d).saved,0);
});
test('reject overlaps and invalid inputs',()=>{
 const d=R.sample();d.games[0].coach=' Red, BLUE ';d.games[1].coach='blue';a.throws(()=>R.validate(d));
 d.games[1].coach='';d.games[0].b='  ravens ';a.throws(()=>R.validate(d));
 a.throws(()=>R.plan({...R.sample(),fields:['Oak','oak']}));a.throws(()=>R.validate({...R.sample(),date:'2027-02-30'}));
 a.throws(()=>R.readShare('#view=bork'));a.throws(()=>R.validate({...R.sample(),rounds:40}));
});
test('team links exclude staff and unrelated games, including Unicode',()=>{
 const d=R.sample();d.games[4].a='Étoiles';const h=R.share(d,R.plan(d),'étoiles');
 const share=R.readShare(h);a.equal(share.d.games.length,1);a.equal(share.d.games[0].a,'Étoiles');a.equal(share.dest[6],-1);
 a.ok(!JSON.stringify(share).includes('Blue'));a.ok(!JSON.stringify(share).includes('Lynx'));
});
test('360 closure patterns preserve availability, staff, uniqueness and locks',()=>{
 for(let i=0;i<360;i++) {
   let d=R.sample();d.flex=!!(i%2);d.closed=Array.from({length:15},(_,s)=>s).filter(s=>(i*4331+19)&(1<<s));
   d.games[i%10].lock=true;
   const p=R.plan(d),out=[];
   for(const g of d.games){
     const t=p.dest[g.s];a.ok(!d.closed.includes(t));
     if(!d.closed.includes(g.s))a.ok(t>=0);
     if(g.lock)a.equal(t,d.closed.includes(g.s)?-1:g.s);
     if(t>=0){a.ok(R.row(d,t)>=R.row(d,g.s));out.push({...g,s:t});}
   }
   R.validate({...d,games:out});a.ok(p.extra<=Number(d.flex));a.equal(out.length,d.games.length-p.total+p.saved);
 }
});

test('compare 256 small tournament plans with independent exhaustive enumeration', () => {
 // Two fields, three rounds. Games 0 and 4 share a coach. Games 1 and 2 share a team.
 const fixture = [
  [0, 'A', 'B', 'Staff'], [1, 'C', 'D', ''], [2, 'C', 'E', ''], [4, 'F', 'G', 'Staff']
 ];
 for(let mask=0;mask<64;mask++) for(const flex of [true,false]) for(const pin of [true,false]){
  const slots=[0,1,2,3,4,5];
  const closed=slots.filter(s=>mask&(1<<s)), open=slots.filter(s=>!closed.includes(s));
  const games=fixture.map(([s,a,b,coach])=>({s,a,b,coach,lock:pin&&s===2}));
  const day={...R.sample(),fields:['One','Two'],rounds:3,games,closed,flex};
  const round=s=>Math.floor(s/2);
  const candidates=games.map(g=>{
   if(g.lock)return [closed.includes(g.s)?-1:g.s];
   const times=open.filter(s=>round(s)>=round(g.s));
   return closed.includes(g.s)?[-1,...times]:flex?times:[g.s];
  });
  const cost=(missed,extra,delay,swaps)=>10000*missed+1000*extra+10*delay+swaps;
  let optimum=Infinity;
  for(const first of candidates[0])for(const second of candidates[1])
   for(const third of candidates[2])for(const fourth of candidates[3]){
    const done=[first,second,third,fourth], kept=done.filter(x=>x>=0);
    if(kept.length!==new Set(kept).size)continue;
    if(first>=0 && round(first)===round(fourth))continue;
    if(second>=0 && round(second)===round(third))continue;
    let extra=0,delay=0,swaps=0;
    done.forEach((t,i)=>{
     const s=games[i].s;
     if(t<0)return;
     if(t!==s&&!closed.includes(s))extra++;
     delay+=round(t)-round(s);
     if(t%2!==s%2)swaps++;
    });
    if(extra<=Number(flex))optimum=Math.min(optimum,cost(4-kept.length,extra,delay,swaps));
   }
  const got=R.plan(day);
  a.equal(cost(got.total-got.saved,got.extra,got.delay,got.swaps),optimum);
 }
});

test('manual makeup times persist through filtered team snapshots',()=>{
 const d=R.sample(),p=R.plan(d),cal=R.calendar(d,p,d.games[4],0);
 a.equal(cal.dayOpen(0),false);a.equal(cal.dayOpen(1),true);
 a.throws(()=>R.move(d,p,6,0,700,0),/closed/);
 const day=R.move(d,p,6,1,697,0),q=R.plan(day);
 a.equal(q.saved,3);a.equal(q.total,3);a.equal(q.delayMinutes,1477);
 a.equal(R.when(day,q.dest[6]),'Sun, Jan 10, 2027 · 11:37 AM · Oak');
 const copy=R.readShare(R.share(day,q,'comets'));
 a.equal(copy.dest[6],q.dest[6]);a.equal(copy.d.games.length,1);
 a.equal(copy.d.games[0].coach,'');
 a.deepEqual(R.plan(JSON.parse(JSON.stringify(day))).dest,q.dest);
});
test('half-open field, staff and team reservations gray out only conflicting minutes',()=>{
 const d=R.sample(),g=d.games[4],first=R.move(d,R.plan(d),10,1,11*60+27,1);
 const q=R.plan(first);
 for(let f=0;f<3;f++){
   const c=R.calendar(first,q,g,f);
   for(const m of [627,747])a.equal(c.reason(1,m),'');
   for(const m of [628,686,687,746])a.match(c.reason(1,m),f===1?/Maple/:/staff/);
   a.equal(c.hourOpen(1,11),false);
   a.equal(c.hourOpen(1,12),true);
   a.deepEqual(c.next(1,688),{day:1,minute:747});
   a.throws(()=>R.move(first,q,g.s,1,746,f));
 }
 const team=R.calendar(first,q,d.games[1],2);
 a.match(team.reason(1,700),/Hawks/);
 a.equal(team.reason(1,747),'');
 const other=R.calendar(first,q,d.games[2],0);
 a.equal(other.reason(1,700),'');
 const last=R.move(first,q,6,1,747,1);
 a.equal(R.plan(last).changes.length,4);
});
test('partial closures, later kickoffs and end-of-day boundaries',()=>{
 const d={...R.sample(),closed:[4],games:[R.sample().games[0]]};
 const p=R.plan(d),c=R.calendar(d,p,d.games[0],1);
 a.equal(c.reason(0,540),'');a.match(c.reason(0,541),/closed/);
 a.equal(c.reason(0,660),'');a.equal(c.hourOpen(0,10),false);
 a.equal(c.reason(0,1380),'');a.match(c.reason(0,1381),/midnight/);
 a.match(c.reason(0,539),/Before/);a.throws(()=>R.move(d,p,0,91,1100,2));
 a.throws(()=>R.move(d,p,0,2,1440,2));a.throws(()=>R.move(d,p,0,2,700,3));
 const x=R.move(d,p,0,0,723,2);a.equal(R.time(x,R.plan(x).dest[0]),'12:03 PM');
 d.games[0].lock=true;a.throws(()=>R.move(d,p,0,0,650,2),/Unlock/);
});
test('automatic repairs reserve the full span of manual moves',()=>{
 const d=R.sample(),p=R.plan(d);
 // Move the 9 AM game to Maple off the grid. Both 2 PM and 3 PM intersect.
 const x=R.move(d,p,0,0,14*60+15,1);
 x.rounds=7;x.closed.push(15,18);
 x.games.push({a:'West',b:'North',coach:'',lock:false,s:15});
 const q=R.plan(x);
 a.equal(q.dest[0],x.games[0].at);
 a.ok(![16,19].includes(q.dest[15]));
 a.equal(R.minuteOf(x,q.dest[0]),855);
 for(const g of x.games)for(const h of x.games)if(g!==h)
  a.equal(R.conflict(x,g,q.dest[g.s],h,q.dest[h.s]),'');
});
test('day arithmetic crosses months and years without moving kickoff hour',()=>{
 const d={...R.sample(),date:'2028-02-28'};
 a.equal(R.shortDay(d,1,true),'Tue, Feb 29, 2028');
 d.date='2027-12-31';a.equal(R.shortDay(d,1,true),'Sat, Jan 1, 2028');
});
