// Keep uploads in D1 so no metered R2 subscription is necessary.
export function photos(db){
 const q=(sql,...values)=>db.prepare(sql).bind(...values)
 const meta=row=>({key:row.id,size:row.size,...JSON.parse(row.meta)})
 return {
  async list({cursor=''}={}){
   const rows=(await q('SELECT * FROM photo_index WHERE id>? ORDER BY id LIMIT 101',cursor).all()).results
   const objects=rows.slice(0,100).map(meta)
   return {objects,truncated:rows.length>100,cursor:objects.at(-1)?.key}
  },
  async head(key){
   const row=await q('SELECT * FROM photo_index WHERE id=?',key).first()
   return row&&meta(row)
  },
  async get(key){
   const [index,parts]=await db.batch([q('SELECT * FROM photo_index WHERE id=?',key),q('SELECT data FROM photo_bytes WHERE id=? ORDER BY part',key)])
   const row=index.results[0]
   if(!row)return null
   const body=new Uint8Array(row.size)
   let offset=0
   for(const part of parts.results){body.set(part.data,offset);offset+=part.data.length}
   return {...meta(row),body}
  },
  async put(key,stream,options){
   const data=await new Response(stream).arrayBuffer()
   const ops=[q('DELETE FROM photo_bytes WHERE id=?',key),q('INSERT OR REPLACE INTO photo_index VALUES(?,?,?)',key,JSON.stringify(options),data.byteLength)]
   for(let i=0;i<data.byteLength;i+=900000)ops.push(q('INSERT INTO photo_bytes VALUES(?,?,?)',key,i,data.slice(i,i+900000)))
   await db.batch(ops)
  },
  async delete(key){
   await db.batch([q('DELETE FROM photo_bytes WHERE id=?',key),q('DELETE FROM photo_index WHERE id=?',key)])
  }
 }
}
