'use strict';
// Loopback review service. A single writer and atomic file replacement serialize updates.
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),os=require('node:os');
const Club=require('../app/access.js'),Park=require('../app/park.js');
const Relay=require('../app/live.js'),board=require('./board.cjs');
const env=process.env,zone=env.RELAY_TIME_ZONE||'America/Chicago';
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:zone});
const origin=env.RELAY_PUBLIC_ORIGIN;
if(origin&&(new URL(origin).protocol!=='https:'||new URL(origin).origin!==origin))throw Error('Use an exact HTTPS origin without a trailing slash.');
const contacts=env.RELAY_CONTACTS_FILE?JSON.parse(fs.readFileSync(env.RELAY_CONTACTS_FILE,'utf8')):{};
const delivery=require('./notify.cjs').service(env,contacts);
const code=()=>crypto.randomBytes(24).toString('base64url');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const uid=()=>crypto.randomBytes(12).toString('hex');
const port=Number(process.env.PORT||4180);
const dir=process.env.RELAY_PRIVATE_DIR||path.join(os.homedir(),'.rainout-relay-v3');
fs.mkdirSync(dir,{mode:0o700,recursive:true});
const pathDb=path.join(dir,'private.json');
const page=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8').replace('<html lang="en">','<html lang="en" data-access="local">');
const sessions=new Map();
const grants=new Map();
function save(db){
 const temp=pathDb+'.'+uid();
 fs.writeFileSync(temp,JSON.stringify(db),{mode:0o600,flag:'wx'});
 fs.renameSync(temp,pathDb);
}
let db,rootCode;
if(fs.existsSync(pathDb))db=JSON.parse(fs.readFileSync(pathDb));
else{
 db={club:Club.create(Park.demo(today())),keys:{}};
 rootCode=code();db.keys.owner=digest(rootCode);save(db);
}
if(process.argv.includes('--rotate-operator')){
 rootCode=code();db.keys.owner=digest(rootCode);save(db);
}
function store(next){save(next);db=next;}
let draining=false;
async function drain(){
 if(draining)return;
 draining=true;
 try{
   while(true){
     const job=db.jobs?.find(j=>j.state==='queued');
     if(!job)break;
     const update=state=>{if(db.jobs?.some(j=>j.uid===job.uid))store({...db,jobs:db.jobs.map(j=>j.uid===job.uid?{...j,state}:j)});};
     update('sending');
     update(await delivery.deliver(db,job));
   }
 }finally{draining=false;}
}
if(db.jobs?.some(j=>j.state==='sending'))store({...db,jobs:db.jobs.map(j=>j.state==='sending'?{...j,state:'unknown'}:j)});
void drain();
let checking=false;
async function checkWeather(){
 const location=db.location;
 if(!location||checking)return;
 checking=true;
 let watch;
 try{watch=await Relay.weather(location,(url,opts)=>fetch(url,{...opts,headers:{...opts.headers,'User-Agent':'RainoutRelay/3.1 ('+(origin||'local review')+')'}}));}
 catch{watch={location,checked:new Date().toISOString(),error:true,alerts:[]};}
 finally{checking=false;}
 if(db.location===location)store({...db,watch,lastCheck:Date.now()});
}
setInterval(()=>{if(db.location&&(!db.lastCheck||Date.now()-db.lastCheck>=30000))void checkWeather();},300000).unref();
if(db.location)void checkWeather();
function destroySessions(id){for(const [k,v] of sessions)if(v.id===id)sessions.delete(k);}
const byKey=(key)=>Object.keys(db.keys).find(k=>db.keys[k]===digest(key));
function handle(req,res,cmd){
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
 const key=/\brelay=([A-Za-z0-9_-]+)/.exec(req.headers.cookie||'')?.[1];
 const active=sessions.get(key);
 const id=active&&active.expires>Date.now()?active.id:null;
 const current=()=>{const view=Club.view(db.club,id);return {...view,inbox:Relay.inbox(db.club,id,view.data),delivery:delivery.preferences(db,id),zone,
   ...(id==='owner'?{board:db.board||'',location:db.location||'',watch:db.watch}: {})};};
 if(cmd.op==='login'){
   const recent=grants.get('tries')||[];
   const attempts=recent.filter(t=>t>Date.now()-60000);
   if(attempts.length>=15)return send(429,{error:'Wait a minute and try again.'});
   const user=byKey(String(cmd.key||''));
   if(!user){grants.set('tries',attempts.concat(Date.now()));return send(401,{error:'Access pass not recognized.'});}
   const token=code();sessions.delete(key);sessions.set(token,{id:user,expires:Date.now()+8*3600000});
   res.setHeader('Set-Cookie','relay='+token+'; Max-Age=28800; Path=/; HttpOnly; SameSite=Strict'+(origin?'; Secure':''));
   return send(200,{ok:true});
 }
 if(cmd.op==='logout'){
   sessions.delete(key);res.setHeader('Set-Cookie','relay=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict'+(origin?'; Secure':''));
   return send(200,{ok:true});
 }
 if(!id||!db.club.users.some(x=>x.id===id))return send(401,{error:'Sign in to see your schedule.'});
 if(cmd.op==='pulse')return send(200,{id,revision:db.club.revision,stamp:id==='owner'?db.watch?.checked:undefined});
 if(cmd.op==='state')return send(200,{state:current()});
 if(cmd.op==='channels'){
   store(delivery.select(db,id,cmd));return send(200,{state:current()});
 }
 if(cmd.op==='windows')return send(200,{ranges:Club.windows(db.club,id,cmd.id,cmd.place)});
 if(cmd.op==='pass'){
   if(id!=='owner'||cmd.id==='owner'||!db.club.users.some(x=>x.id===cmd.id))return send(403,{error:'Operator only.'});
   const pass=code();
   const next={...db,keys:{...db.keys,[cmd.id]:digest(pass)},prefs:{...db.prefs},jobs:(db.jobs||[]).filter(j=>j.id!==cmd.id)};
   delete next.prefs[cmd.id];store(next);destroySessions(cmd.id);
   return send(200,{pass});
 }
 if(db.club.revision!==cmd.revision)return send(409,{error:'Another member made a change. Refresh before saving.'});
 if(cmd.op==='watch'||cmd.op==='board'){
   if(id!=='owner')return send(403,{error:'Operator only.'});
   const club={...db.club,revision:db.club.revision+1};
   if(cmd.op==='watch'){
     const location=cmd.point?Relay.point(cmd.point):'';
     if(location&&(checking||db.lastCheck>Date.now()-30000))return send(429,{error:'Wait 30 seconds between weather checks.'});
     store({...db,club,location,watch:null,lastCheck:location?Date.now():db.lastCheck});
     if(location)void checkWeather();
   }else store({...db,club,board:cmd.enabled?(db.board||uid()):null});
   return send(200,{state:current()});
 }
 const club=Club.apply(db.club,id,cmd,uid);
 const keys={...db.keys};
 if(cmd.op==='park'&&cmd.replace){
   for(const x of Object.keys(keys))if(x!=='owner')delete keys[x];
 }else if(cmd.op==='revoke')delete keys[cmd.id];
 const changes=Relay.record(db.club,club,cmd);
 let next={...db,club,keys};
 if(cmd.op==='park'&&cmd.replace)next={club,keys};
 if(['user','revoke'].includes(cmd.op)&&cmd.id){
   next.prefs={...db.prefs};delete next.prefs[cmd.id];
   next.jobs=(db.jobs||[]).filter(j=>j.id!==cmd.id);
 }
 store(delivery.enqueue(next,changes));
 setImmediate(drain);
 if(cmd.op==='park'&&cmd.replace){for(const [k,v] of sessions)if(v.id!=='owner')sessions.delete(k);}
 if(cmd.op==='revoke'||cmd.op==='user'&&cmd.id)destroySessions(cmd.id);
 send(200,{state:current()});
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');
 if(!(origin?[new URL(origin).host]:['127.0.0.1:'+port,'localhost:'+port]).includes(req.headers.host)){res.writeHead(403);return res.end();}
 if(req.method==='GET'&&req.url==='/worker.js'){
   res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(__dirname,'../app/worker.js')));
 }
 if(req.method==='GET'&&req.url==='/app.webmanifest'){
   res.writeHead(200,{'Content-Type':'application/manifest+json'});return res.end(JSON.stringify({name:'Rainout Relay',short_name:'Relay',start_url:'/',display:'standalone',theme_color:'#113e34',background_color:'#f0f4ee'}));
 }
 if(req.method==='GET'&&db.board&&req.url.split('?')[0]==='/park/'+db.board){
   const day=new URL(req.url,'http://localhost').searchParams.get('date')||today();
   if(!/^20\d\d-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||Park.plus(day,0)!==day){res.writeHead(400);return res.end();}
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"});return res.end(board(db.club.data,day,zone));
 }
 if(req.method==='GET'&&['/' ,'/index.html'].includes(req.url)){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page.replace('</head>','<link rel="manifest" href="/app.webmanifest"></head>'));
 }
 if(req.method!=='POST'||req.url!=='/rpc'||req.headers.origin!==(origin||'http://'+req.headers.host)||req.headers['content-type']!=='application/json'){
   res.writeHead(403);return res.end();
 }
 try{
   let n=0;const chunks=[];
   for await(const chunk of req){n+=chunk.length;if(n>5500000)throw Error('Update too large.');chunks.push(chunk);}
   const cmd=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   handle(req,res,cmd);
 }catch(error){
   if(res.headersSent)return res.end();
   res.writeHead(400,{'Content-Type':'application/json'});
   res.end(JSON.stringify({error:error.code||error instanceof TypeError||error instanceof SyntaxError?'Update unavailable. Check your inputs.':error.message}));
 }
});
server.listen(port,'127.0.0.1',()=>{
 console.log('Private review on http://127.0.0.1:'+port);
 if(rootCode)console.log('Operator pass (save privately) '+rootCode);
 else console.log('Use your saved pass. To rotate the operator pass, stop this service and run npm start -- --rotate-operator.');
});
