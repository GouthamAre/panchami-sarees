import assert from 'node:assert/strict'
import {createClient} from '@libsql/client'
import {storage} from '../lib/storage.js'
import app from '../worker/index.js'
import handler from '../api/store.js'
import fs from 'node:fs'
const client=createClient({url:':memory:'})
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())await client.executeMultiple(fs.readFileSync('drizzle/'+file,'utf8'))
await client.execute('CREATE TABLE photos(id TEXT PRIMARY KEY,photo BLOB,meta TEXT)')
const env={...storage(client),COD:'yes'}
const {DB,BUCKET}=env
await BUCKET.put('a','demo',{httpMetadata:{contentType:'image/jpeg'},customMetadata:{name:'Test',price:'1000',fabric:'Silk'}})
await DB.batch([DB.prepare('INSERT INTO inventory VALUES(?,?)').bind('a',1)])
async function call(path,body){return app.fetch(new Request('https://example.com'+path,body?{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{}),env)}
assert.equal((await (await call('/list')).json())[0].name,'Test')
assert.equal(await (await call('/img/a')).text(),'demo')
assert.equal((await call('/api/catalogue')).status,403)
const order={method:'cod',cart:{a:1},name:'Test Shopper',address:'Example Street, Hyderabad',pin:'500001',state:'Telangana',phone:'9876543210',email:'test@example.invalid',total:1049,checkoutId:crypto.randomUUID(),accepted:'yes'}
const response=await call('/store/buy',order)
assert.equal(response.status,200,(await response.text()).slice(0,100))
assert.equal((await DB.prepare('SELECT qty FROM inventory').first()).qty,0)
assert.equal((await DB.prepare('SELECT count(*) n FROM purchases').first()).n,1)
client.close()
delete process.env.TURSO_DATABASE_URL
assert.equal((await handler.fetch(new Request('https://example.com/'))).status,503)
console.log('Storage, photos, authorization, COD, inventory and missing configuration passed')
