import assert from 'node:assert/strict'

import app from '../worker/index.js'
process.env.DATA=':memory:'
delete process.env.ORIGIN
const {env:{DB,BUCKET}}=await import('../server.mjs')
const env={DB,BUCKET,COD:'yes'}
globalThis.fetch=()=>{throw Error('Network not allowed')}
const q=(s,...v)=>DB.prepare(s).bind(...v)
const call=(path,body,key)=>app.fetch(new Request('https://test.invalid'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:body?JSON.stringify(body):undefined}),env)
async function ok(...args){let r=await call(...args),s=await r.text();assert.equal(r.status,200,s.slice(0,120));return JSON.parse(s)}
const secret=crypto.randomUUID()
const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))).toString('base64')
q('INSERT INTO shop_sessions VALUES(?,?)',digest,Date.now()+600000).run()
q('INSERT INTO gmail_link(id,active,quota,seen) VALUES(1,?,?,?)','fixture',100,Date.now()).run()
await BUCKET.put('test','demo',{customMetadata:{name:'Saree',price:'1000'}})
q("INSERT INTO inventory VALUES('test',32)").run()
const shoppers=Array.from({length:48},(_,i)=>({method:'cod',cart:{test:1},name:'Customer '+i,address:'Example Street, Hyderabad',pin:'500001',state:'Telangana',phone:String(9876543200+i),email:'shopper'+i+'@example.invalid',total:1049,checkoutId:crypto.randomUUID(),accepted:'yes'}))
const responses=await Promise.all(shoppers.map(d=>call('/store/buy',d)))
const stock=()=>q("SELECT qty FROM inventory WHERE id='test'").first().qty
assert.equal(responses.filter(x=>x.ok).length,32)
assert.equal(stock(),0)
const orders=q('SELECT data FROM purchases').all().results.map(x=>JSON.parse(x.data))
assert.equal(orders.length,32)
for(const [i,r] of responses.entries())if(r.ok){
 const {id}=await r.json()
 assert.equal(orders.find(x=>x.id===id).phone,shoppers[i].phone)
}
console.log('48 concurrent clients, 32 pieces, 32 correct orders, no overselling')
for(const [i,{id,phone}] of orders.slice(0,4).entries()){
 const update=(status,more={})=>ok('/api/update',{id,status,...more},secret)
 const track=()=>ok('/store/track',{id})
 const body={id,phone,reason:'Wrong colour'}
 const request=()=>call('/store/return',body)
 assert.equal((await request()).status,400)
 await update('Packed',{phoneVerified:true})
 assert.equal((await call('/api/update',{id,status:'Shipped',awb:'X1,Y2'},secret)).status,400)
 await update('Shipped',{awb:'  d12345678 ',...(i===0?{url:'https://example.org'}:{})})
 const shipped=await track()
 assert.equal(shipped.courier,'DTDC')
 assert.equal(shipped.awb,'D12345678')
 assert.equal(shipped.url,'https://www.dtdc.com/track-your-shipment/?awb=D12345678')
 const mail=JSON.parse(q("SELECT data FROM gmail_jobs WHERE oid=? AND stage='Shipped'",id).first().data)
 for(const part of [mail.text,mail.html])assert(part.includes(shipped.url)&&part.includes('DTDC consignment number: D12345678'))
 await update('Delivered')
 assert.equal((await track()).canReturn,true)
 if(i===3){
 q("UPDATE purchases SET data=json_set(data,'$.events.Delivered',?) WHERE id=?",new Date(Date.now()-8*86400000).toISOString(),id).run()
 assert.equal((await request()).status,400)
 continue
 }
 assert.equal((await call('/store/return',{...body,phone:'0000000000'})).status,400)
 assert.equal((await Promise.all([request(),request()])).filter(x=>x.ok).length,1)
 assert.equal((await track()).status,'Return requested')
 if(i===2){await update('Return declined');continue}
 await update('Return approved')
 const receive=()=>call('/api/update',{id,status:'Returned',restock:i===0},secret)
 assert.equal((await Promise.all([receive(),receive()])).filter(x=>x.ok).length,1)
 assert.equal(stock(),1)
 assert.equal((await call('/api/update',{id,status:'Refunded'},secret)).status,400)
 await update('Refunded',{refundConfirmed:true})
 const info=await track()
 assert.equal(info.status,'Refunded')
 assert(!info.phone&&!info.returnReason)
 assert.equal(q("SELECT COUNT(*) n FROM gmail_jobs WHERE oid=? AND stage='Refunded'",id).first().n,1)
}
console.log('Return eligibility, phone checks, duplicate requests, restocking, rejection, refund and notification queue passed')

// Exercise the Gmail bridge without sending a message to an external service.
q('UPDATE gmail_link SET active=?',digest).run()
const bridge=async body=>(await app.fetch(new Request('https://test.invalid/gmail-queue',{method:'POST',headers:{'Content-Type':'application/json','X-Mail-Key':secret},body:JSON.stringify(body)}),env)).json()
const next=()=>bridge({action:'next',quota:100})
const done=(job,ok)=>bridge({action:'done',id:job.id,lease:job.lease,ok})
const jobs=q('SELECT oid,stage,data FROM gmail_jobs ORDER BY rowid').all().results
for(const order of orders){
 const timeline=JSON.parse(q('SELECT data FROM purchases WHERE id=?',order.id).first().data)
 const stages=jobs.filter(j=>j.oid===order.id)
 assert.deepEqual(stages.map(j=>j.stage),['Confirmed',...Object.keys(timeline.events||{})])
 for(const j of stages){
  const message=JSON.parse(j.data)
  assert.equal(message.to,order.email)
  assert(message.html.includes('#track='+order.id))
 }
}
assert.deepEqual(await bridge({action:'next',quota:0}),{})
const first=await next()
assert.equal((await done(first,false)).retry,true)
const second=await next()
assert.notEqual(second.to,first.to)
await done(second,true)
q('UPDATE gmail_jobs SET until_ms=0 WHERE id=?',first.id).run()
const retry=await next()
assert.equal(retry.id,first.id)
await done(retry,true)
for(let i=2;i<jobs.length;i++){
 const job=await next()
 assert.ok(job.id)
 await done(job,true)
}
assert.equal(q('SELECT COUNT(*) n FROM gmail_jobs').first().n,0)
assert.equal(q("SELECT COUNT(*) n FROM mail_log WHERE outcome='Accepted'").first().n,jobs.length)
console.log(jobs.length,'mock Gmail acknowledgements, status sequence, recipient, tracking links, quota pause and retry passed')

// Synthetic courier feed, isolated from the deployed store.
const parcel=orders[6],id=parcel.id,awb='D98765432'
for(const status of ['Packed','Shipped'])await ok('/api/update',{id,status,awb,phoneVerified:true},secret)
const now=Date.now()
q("UPDATE purchases SET data=json_set(data,'$.events.Shipped',?) WHERE id=?",new Date(now-600000).toISOString(),id).run()
const feedKey=crypto.randomUUID()
const push=(status,n,key=feedKey,number=awb)=>app.fetch(new Request('https://test.invalid/integrations/dtdc/events',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({awb:number,status,occurredAt:new Date(now-300000+n*1000).toISOString()})}),env)
assert.equal((await push('DELIVERED',0)).status,404)
env.DTDC_WEBHOOK_TOKEN=feedKey
assert.equal((await push('DELIVERED',0,'bad')).status,403)
assert.equal((await push('UNDELIVERED',0)).status,400)
assert.equal((await push('DELIVERED',0,feedKey,'D12345678')).status,409)
const stages=['PICKED_UP','IN_TRANSIT','DELAYED','OUT_FOR_DELIVERY','DELIVERY_ATTEMPTED','OUT_FOR_DELIVERY','DELIVERED']
for(const [i,stage] of stages.entries()){
 assert.equal((await push(stage,i)).status,200)
 assert.equal((await (await push(stage,i)).json()).ignored,true)
 const current=await ok('/store/track',{id})
 const admin=(await ok('/api/dashboard',{},secret)).orders.find(o=>o.id===id)
 assert.equal(current.status,admin.status)
 assert.equal(current.status.toUpperCase().replaceAll(' ','_'),stage)
 assert.equal(admin.mailState,'Queued')
 assert.equal(current.canReturn,stage==='DELIVERED')
}
assert.equal((await (await push('IN_TRANSIT',50)).json()).ignored,true)
assert.equal((await ok('/store/track',{id})).status,'Delivered')
const queued=q('SELECT data FROM gmail_jobs WHERE oid=? ORDER BY rowid',id).all().results
assert.equal(queued.length,stages.length+2)
for(const job of queued)assert.equal(JSON.parse(job.data).to,parcel.email)
console.log('Courier authentication, timestamps, repeated attempts, status sync, delivery, returns and email queue passed')
