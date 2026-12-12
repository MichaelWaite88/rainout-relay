const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const p=Number(process.env.PORT || 4180);
createServer((req,res)=>{
  if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(readFileSync('dist/index.html'));
}).listen(p,'127.0.0.1',()=>console.log('Local preview http://127.0.0.1:'+p));
