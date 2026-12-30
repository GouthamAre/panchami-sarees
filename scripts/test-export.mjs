import assert from 'node:assert/strict'
import app from '../worker/index.js'
process.env.DATA=':memory:'
delete process.env.ORIGIN
const {env:{DB,BUCKET}}=await import('../server.mjs')
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
const env={DB,BUCKET,BACKUP_PUBLIC_KEY:JSON.stringify(await crypto.subtle.exportKey('jwk',keys.publicKey))}
const path='/backup/v1'
async function get(resource,age=0,signed=resource){
 const t=String(Date.now()-age)
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(t+'\n'+signed))
 return app.fetch(new Request('https://example.invalid'+resource,{headers:{'X-Backup-Time':t,'X-Backup-Signature':Buffer.from(signature).toString('base64')}}),env)
}
assert.equal((await app.fetch(new Request('https://example.invalid'+path),env)).status,404)
assert.equal((await get(path,200000)).status,404)
assert.equal((await get(path+'?photo=demo',0,path)).status,404)
await BUCKET.put('demo','photo',{customMetadata:{name:'sample'}})
DB.prepare("INSERT INTO inventory VALUES('demo',7)").run()
const result=await (await get(path)).json()
assert.deepEqual(Object.keys(result.tables),['purchases','inventory','product_details','categories','discounts','checkout_receipts'])
assert.equal(result.tables.inventory[0].qty,7)
assert.equal(result.photos[0].customMetadata.name,'sample')
assert.equal(await (await get(path+'?photo=demo')).text(),'photo')
console.log('Signed backup, image contents, expiry, access and table boundaries passed')
