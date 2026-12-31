import assert from 'node:assert/strict'
import app from '../worker/index.js'
process.env.DATA=':memory:'
delete process.env.ORIGIN
const {env:{DB,BUCKET}}=await import('../server.mjs')
const env={DB,BUCKET,COD:'yes'}
const q=(s,...a)=>DB.prepare(s).bind(...a)
const token=crypto.randomUUID(),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64')
q('INSERT INTO gmail_link(id,active,quota,seen) VALUES(1,?,?,?)',hash,100,Date.now()).run()
q('INSERT INTO shop_sessions VALUES(?,?)',hash,Date.now()+600000).run()
const id='sample-a'
await BUCKET.put(id,'demo',{customMetadata:{name:'Silk & Gold',price:'1500',fabric:'Silk'}})
q('INSERT INTO inventory VALUES(?,0)',id).run()
async function send(path,body,status=200){
 const res=await app.fetch(new Request('https://test.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Key':token,'X-Mail-Key':token},body:JSON.stringify(body)}),env)
 const data=await res.text()
 assert.equal(res.status,status,data.slice(0,120))
 return status===200?JSON.parse(data):null
}
const next=()=>send('/gmail-queue',{action:'next',quota:100})
const alert=(email,status)=>send('/restock',{product:id,email},status)
await alert('invalid',400)
await alert('Test@example.com')
await alert('test@example.com')
await alert('two@example.com')
const waiting=async auth=>app.fetch(new Request('https://test.invalid/api/restock-waiting',{headers:auth?{'X-Key':token}:{}}),env)
assert.equal((await waiting(false)).status,403)
assert.deepEqual((await (await waiting(true)).json()).map(x=>x.email),['test@example.com','two@example.com'])
const stats=async()=> (await app.fetch(new Request('https://test.invalid/api/restock-stats',{headers:{'X-Key':token}}),env)).json()
assert.equal((await app.fetch(new Request('https://test.invalid/api/restock-stats'),env)).status,403)
assert.deepEqual((await stats()).pending,[{product:id,waiting:2,retries:0}])
assert.deepEqual(await next(),{})
await send('/api/stock',{id,qty:3})
await alert('late@example.com',400)
const one=await next(),two=await next()
assert(one.subject.includes('Silk & Gold is back in stock'))
assert.notEqual(one.subject,two.subject)
assert(one.html.includes(one.subject.slice(-12)))
assert.equal(one.to,'test@example.com')
assert.equal(two.to,'two@example.com')
assert(one.text.includes('Silk & Gold')&&one.html.includes('https://panchamisarees.com/saree/sample-a')&&one.html.includes('₹1,500'))
assert.deepEqual(await next(),{})
for(const job of [one,two])await send('/gmail-queue',{action:'done',id:job.id,lease:job.lease,ok:true})
await send('/gmail-queue',{action:'done',id:one.id,lease:one.lease,ok:true})
assert.equal((await stats()).sent[0].sent,2)
assert.equal(q('SELECT COUNT(*) n FROM restock_alerts').first().n,0)
await send('/api/stock',{id,qty:0})
assert.equal(q("SELECT count(*) n FROM mail_log WHERE stage='Restock' AND outcome='Accepted'").first().n,2)
assert.deepEqual(await (await waiting(true)).json(),[])
await alert('new@example.com')
q('UPDATE inventory SET qty=qty+1').run()
let job=await next()
await send('/gmail-queue',{action:'done',id:job.id,lease:job.lease,ok:false})
assert.deepEqual(await next(),{})
assert.deepEqual((await stats()).pending,[{product:id,waiting:1,retries:1}])
assert.equal((await stats()).sent[0].sent,2)
q('UPDATE restock_alerts SET until_ms=0').run()
assert.equal((await next()).id,job.id)
console.log('Restock subscription, deduplication, inventory change, email payload, acknowledgement and retry passed')

env.RESEND_KEY='re_'+crypto.randomUUID()
env.FROM_EMAIL='orders@panchamisarees.com'
q('UPDATE restock_alerts SET until_ms=0').run()
let sent
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,'https://api.resend.com/emails')
 sent=JSON.parse(opts.body)
 return Response.json({id:'test'})
}
assert.deepEqual(await next(),{})
assert.equal(sent.from,'Panchami Sarees <orders@panchamisarees.com>')
assert.equal(sent.reply_to,'panchamisarees.hyd@gmail.com')
assert.equal((await stats()).sent[0].sent,3)
