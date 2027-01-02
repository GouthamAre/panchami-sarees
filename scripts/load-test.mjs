import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {Miniflare}=require(process.env.MF_PATH||'miniflare')
const mf=new Miniflare({host:"127.0.0.1",d1Persist:false,workers:[{name:"shop",modulesRules:[{type:"ESModule",include:["**/*.js"]}],modules:true,scriptPath:'dist/cloudflare/index.js',compatibilityDate:'2026-01-01',
 d1Databases:['DB'],bindings:{COD:'yes'},
 outboundService:()=>{throw Error('Outbound request blocked')}}]})
try{
 const db=await mf.getD1Database('DB','shop')
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 for(const file of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()){
  for(const sql of fs.readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint'))if(sql.trim())await db.prepare(sql).run()
 }
 const hash=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('base64')
 await q('INSERT INTO gmail_link(id,active,quota,seen) VALUES(1,?,?,?)',await hash('mock'),100,Date.now()).run()
 const size=1264728
 for(let i=0;i<50;i++){
  const meta=JSON.stringify({customMetadata:{name:'Silk '+i,price:'1000',fabric:'Silk'},httpMetadata:{contentType:'image/jpeg'}})
  await db.batch([q('INSERT INTO inventory VALUES(?,?)','item'+i,50000),q('INSERT INTO photo_index VALUES(?,?,?)','item'+i,meta,size)])
 }
 await db.batch([q('INSERT INTO photo_bytes VALUES(?,?,zeroblob(900000))','item0',0),q('INSERT INTO photo_bytes VALUES(?,?,zeroblob(?))','item0',1,size-900000)])
 const origin=await mf.ready
 assert.equal(origin.hostname,'127.0.0.1')
 let user=0
 async function send(path,body){
  const res=await (process.argv.includes('--sessions')?fetch:mf.dispatchFetch.bind(mf))(new URL(path,origin),{method:body?'POST':'GET',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.'+(user%200+1)},body:JSON.stringify(body)})
  const data=await res.arrayBuffer()
  if(!res.ok)throw Error(res.status+' '+Buffer.from(data).toString().slice(0,90))
  if(path==='/img/item0'){assert.equal(data.byteLength,size);return}
  return JSON.parse(Buffer.from(data).toString())
 }
 const cart={item0:1}
 async function run(kind,n){
  const start=performance.now(),times=[],errors=[]
  await Promise.all(Array.from({length:n},async()=>{
   const id=++user,t=performance.now()
   try{
    if(kind==='browse')assert.equal((await send('/list')).length,50)
    if(kind==='photo')await send('/img/item0')
    if(kind==='session'){
     assert.equal((await send('/list')).length,50)
     await send('/img/item0')
     assert.equal((await send('/options')).cod,true)
     assert.equal((await send('/store/quote',{cart})).total,1049)
    }
    if(kind==='buy'||kind==='session'){
     const d={method:'cod',cart,name:'Test Customer',address:'Example Street, Hyderabad',pin:'500001',state:'Telangana',phone:String(9000000000+id),email:'shopper'+id+'@example.invalid',total:1049,checkoutId:crypto.randomUUID(),accepted:'yes'}
     const order=await send('/store/buy',d)
     if(kind==='session')assert.equal((await send('/store/track',{id:order.id})).status,'Confirmed')
     assert.equal(order.amount,104900)
     assert.equal(order.mail,'Queued')
    }
   }catch(e){errors.push(e.message+" "+(e.cause?.code||""))}
   times.push(performance.now()-t)
  }))
  const elapsed=performance.now()-start
  times.sort((a,b)=>a-b)
  console.log(JSON.stringify({kind,n,errors:errors.length,first:errors[0],ms:Math.round(elapsed),p95:Math.ceil(times[Math.ceil(n*.95)-1]),rate:Math.round(n*1000/elapsed)}))
 }
 if(process.argv.includes('--sessions')){
  for(const size of [10,25,50,100])await run('session',size)
 }else{
 for(const [kind,sizes] of Object.entries({browse:[50,100,250,500],photo:[10,25,50],buy:[10,25,50,100,250,500]}))for(const n of sizes)await run(kind,n)
 await Promise.all([run('browse',150),run('photo',25),run('buy',25)])
 }
 const stats=await db.prepare(`SELECT count(*) orders,count(distinct json_extract(p.data,'$.email')) customers,
 (SELECT 50000-qty FROM inventory WHERE id='item0') reserved,
 (SELECT count(*) FROM gmail_jobs) queued,
 (SELECT count(*) FROM checkout_receipts) receipts,
 sum(CASE WHEN json_extract(j.data,'$.to')=json_extract(p.data,'$.email') THEN 1 ELSE 0 END) matched
 FROM purchases p LEFT JOIN gmail_jobs j ON p.id=j.oid`).first()
 console.log(stats)
 assert.equal(new Set(Object.values(stats)).size,1)
}finally{await mf.dispose()}
