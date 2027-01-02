import app from '../worker/index.js'
import assert from 'node:assert/strict'
process.env.DATA=':memory:'
const {env}=await import('../server.mjs')
const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('fixture'))).toString('base64')
env.DB.prepare('INSERT INTO shop_sessions VALUES(?,?)').bind(hash,Date.now()+600000).run()
const req=(path,key='fixture',body)=>app.fetch(new Request('https://test'+path,{method:body?'POST':'GET',headers:{'X-Key':key,'Content-Type':'application/json'},body:JSON.stringify(body)}),env)
const credentials={username:'helper',password:crypto.randomUUID()}
const account={...credentials,approved:false,create:true,rights:['couponForm']}
const save=async d=>assert.equal((await req('/api/staff','fixture',d)).status,200)
const login=()=>req('/admin-auth','',credentials)
await save(account)
assert.equal((await login()).status,403)
Object.assign(account,{create:false,approved:true,password:''})
await save(account)
const {session}=await (await login()).json()
assert.ok(session)
const html=await (await req('/api/login',session)).text()
assert.ok(html.includes('data-view=couponForm')&&!html.includes('data-view=orderPane')&&!html.includes('Staff access'))
for(const [path,data] of [['staff'],['staff',account],['catalogue'],['update',{}],['stock',{}],['mail-settings',{}],['new',{}],['categories'],['restock-waiting']]){
 assert.equal((await req('/api/'+path,session,data)).status,403,path)
}
assert.deepEqual(await (await req('/api/dashboard',session,{})).json(),{coupons:[],orders:[]})
assert.equal((await req('/api/cod',session,{enabled:true})).status,403)
await save({...account,approved:false})
assert.equal((await req('/api/login',session)).status,403)
assert.equal((await login()).status,403)
assert.equal((await req('/options')).status,200)
assert.equal((await (await req('/options')).json()).cod,false)
assert.ok((await (await req('/')).text()).includes('Enquire on WhatsApp'))
console.log('Staff permissions, approval, revocation and COD-off checks passed')
assert.ok(!html.includes('id=codSwitch'))

for(const enabled of [true,false]){
 assert.equal((await req('/api/cod','fixture',{enabled})).status,200)
 assert.equal((await (await req('/options')).json()).cod,enabled)
 assert.equal((await (await req('/')).text()).includes('Proceed to checkout'),enabled)
 assert.ok((await (await req('/api/login')).text()).includes('aria-checked="'+enabled+'" id=codSwitch'))
}
console.log('Owner COD switch passed')

