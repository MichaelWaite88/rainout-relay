'use strict';
const Relay=require('../app/live.js'),Park=require('../app/park.js');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
module.exports=function board(d,day,zone){
 const data=Relay.board(d,day);
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><meta name="robots" content="noindex"><title>${esc(data.name)} · Daily schedule</title>
 <style>*{box-sizing:border-box}body{background:#f0f4ee;font:16px/1.5 system-ui;color:#113e34;max-width:760px;padding:3vw;margin:auto;overflow-wrap:anywhere}header,article{border-radius:18px;padding:20px;margin:14px 0;background:white}header{color:white;background:#113e34}h1,h2{line-height:1.2;margin:4px 0 8px}small{color:#beee8b;font-weight:700;letter-spacing:1px}p{margin:5px 0}strong{display:block;padding:6px 10px;background:#ffedc2;margin-bottom:12px;border-radius:8px}nav{display:flex;justify-content:space-between}a{color:inherit;padding:10px 8px;font-weight:600}</style>
 <header><small>RAINOUT RELAY${d.sample?' · EXAMPLE PARK':''}</small><h1>${esc(data.name)}</h1>${Park.fmt(day,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</header>
 <nav><a href="?date=${Park.plus(day,-1)}">← Previous</a><a href="?">Today</a><a href="?date=${Park.plus(day,1)}">Next →</a></nav>
 ${data.lines.map(x=>`<article><h2>${esc(x.name)}</h2>${x.status==='No closure posted'?'<p>'+x.status+'</p>':'<strong>'+esc(x.status)+'</strong>'}${x.bookings.map(b=>`<p>${esc(b)}</p>`).join('')||'<p>No confirmed bookings</p>'}</article>`).join('')}
 <footer>Park time · ${esc(zone)} · Refreshes every minute<br>Check local conditions with staff before play.</footer></html>`;
};
