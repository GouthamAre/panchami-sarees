import {DatabaseSync} from 'node:sqlite'
import {photos} from '../worker/photos.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0008_photos.sql','utf8'))
const adapter={prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {all(){return {results:stmt.all(...args)}},first(){return stmt.get(...args)}}}}},batch(ops){return ops.map(op=>op.all())}}
const store=photos(adapter)
const bytes=fs.readFileSync('dist/cloudflare/assets/img/English.png')
await store.put('a',bytes,{customMetadata:{name:'test'}})
assert.equal((await store.list()).objects[0].customMetadata.name,'test')
assert.deepEqual(Buffer.from((await store.get('a')).body),bytes)
await store.put('a',new Uint8Array([1,2]),{})
assert.equal((await store.get('a')).body.length,2)
await store.delete('a')
assert.equal(await store.get('a'),null)
console.log('Multi-part photo, metadata, replacement and deletion passed')
