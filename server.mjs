import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import fs from 'node:fs'
import app from './worker/index.js'
const db=new DatabaseSync(process.env.DATA||'/data/shop.db')
db.exec(fs.readFileSync('drizzle/0000_store.sql','utf8').replaceAll('--> statement-breakpoint',''))
db.exec('CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,photo BLOB,meta TEXT)')
db.exec(fs.readFileSync('drizzle/0001_details.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0002_email.sql','utf8').replaceAll('--> statement-breakpoint',''))
db.exec(fs.readFileSync('drizzle/0003_gmail.sql','utf8').replaceAll('--> statement-breakpoint',''))
db.exec(fs.readFileSync('drizzle/0004_categories.sql','utf8'))
const DB={prepare(sql){let s=db.prepare(sql),args=[];return {bind(...v){args=v;return this},run(){return s.columns().length?this.all():{meta:s.run(...args)}},first(){return s.get(...args)},all(){return {results:s.all(...args)}}}},batch(a){db.exec('BEGIN IMMEDIATE');try{let res=a.map(x=>x.run());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}}
const BUCKET={list(){return {objects:db.prepare('SELECT id,meta FROM photos ORDER BY id').all().map(x=>({key:x.id,...JSON.parse(x.meta)}))}},head(id){let row=db.prepare('SELECT meta FROM photos WHERE id=?').get(id);return row?JSON.parse(row.meta):undefined},get(id){let x=db.prepare('SELECT * FROM photos WHERE id=?').get(id);return x&&{body:x.photo,...JSON.parse(x.meta)}},async put(id,body,meta){let photo=new Uint8Array(await new Response(body).arrayBuffer());db.prepare('INSERT OR REPLACE INTO photos VALUES(?,?,?)').run(id,photo,JSON.stringify(meta))},delete(id){db.prepare('DELETE FROM photos WHERE id=?').run(id)}}
export const env={...process.env,DB,BUCKET}
if(process.env.ORIGIN)createServer(async(req,res)=>{
try{let body=[],size=0
for await(let chunk of req){size+=chunk.length;if(size>32000000){res.writeHead(413);return res.end()}body.push(chunk)}
let r=await app.fetch(new Request(process.env.ORIGIN+req.url,{method:req.method,headers:req.headers,body:size?Buffer.concat(body):undefined}),env)
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
}catch{res.writeHead(500);res.end('Request failed')}}).listen(8080)






db.exec(fs.readFileSync('drizzle/0005_cod.sql','utf8').replaceAll('--> statement-breakpoint',''))

db.exec(fs.readFileSync('drizzle/0006_restock.sql','utf8'))

db.exec(fs.readFileSync('drizzle/0007_restock_counts.sql','utf8'))

db.exec(fs.readFileSync('drizzle/0009_staff.sql','utf8').replaceAll('--> statement-breakpoint',''))
