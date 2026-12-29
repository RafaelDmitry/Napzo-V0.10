import http from 'node:http'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {notebook} from './notebook.mjs'
import {serve} from './live.mjs'
import {googleOwner} from './google.mjs'
const port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||4173
const origin=new URL(process.env.NAPZO_ORIGIN||'http://localhost:'+port).origin
const clientId=process.env.GOOGLE_CLIENT_ID||''
const client=clientId?new (await import('google-auth-library')).OAuth2Client(clientId):null
const db=new DatabaseSync(clientId?'napzo.sqlite':':memory:')
db.exec(fs.readFileSync('drizzle/0001_usage.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0002_notebook.sql','utf8'))
const DB={
 prepare(q){return {bind(...args){return {first:()=>db.prepare(q).get(...args),all:()=>({results:db.prepare(q).all(...args)}),run:()=>db.prepare(q).run(...args)}}}},
 batch(statements){
  db.exec('BEGIN')
  try{const rows=statements.map(s=>s.run());db.exec('COMMIT');return rows}
  catch(error){db.exec('ROLLBACK');throw error}
 }
}
const types={html:'text/html; charset=utf-8',mjs:'text/javascript',js:'text/javascript',css:'text/css',json:'application/json',woff2:'font/woff2',webp:'image/webp',png:'image/png',svg:'image/svg+xml'}
http.createServer(async(req,res)=>{
 const u=new URL(req.url,origin)
 if (u.origin!==origin) {res.writeHead(400);res.end();return}
 if(u.pathname==='/api/account-config'){
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify({clientId,origin}));return
 }
 if(u.pathname==='/api/notebook'){
  if(!['GET','POST'].includes(req.method)){res.writeHead(405);res.end();return}
  let body=''
  if(req.method==='POST'){
   req.setEncoding('utf8')
   for await(const chunk of req){
    body+=chunk
    if(body.length>4096){res.writeHead(413);res.end();return}
   }
  }
  const request=new Request(u,{method:req.method,headers:req.headers,body:req.method==='POST'?body:undefined})
  const owner=await googleOwner(request,clientId,client)
  const r=await notebook(request,DB,owner)
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return
 }
 if(u.pathname==='/api/live'){
  const r=await serve(new Request(u),{DB})
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return
 }
 const file='web'+(u.pathname==='/'?'/index.html':u.pathname)
 if(!/^web\/[\w./-]+$/.test(file)||file.includes('..')||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',types[file.split('.').pop()]||'application/octet-stream');fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1')
