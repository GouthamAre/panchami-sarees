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
 await update('Shipped',{awb:'TEST123',url:'https://example.org'})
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
