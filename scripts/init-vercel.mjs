import fs from 'node:fs'
import {createClient} from '@libsql/client'
if(!process.env.TURSO_DATABASE_URL||!process.env.TURSO_AUTH_TOKEN)throw Error('Database connection required')
const db=createClient({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN})
if((await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")).rows.length)throw Error('Use an empty database only')
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())await db.executeMultiple(fs.readFileSync('drizzle/'+file,'utf8'))
await db.execute('CREATE TABLE photos(id TEXT PRIMARY KEY,photo BLOB,meta TEXT)')
db.close()
