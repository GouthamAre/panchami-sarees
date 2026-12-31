export function storage(client){
 const result=r=>({results:r.rows.map(row=>Object.fromEntries(Object.entries(row))),meta:{changes:r.rowsAffected}})
 const DB={
  prepare(sql){
   const stmt={sql,args:[],bind(...args){this.args=args;return this},
    async all(){return result(await client.execute({sql,args:this.args}))},
    async first(){return (await this.all()).results[0]??null},
    run(){return this.all()}}
   return stmt
  },
  async batch(items){return (await client.batch(items.map(({sql,args})=>({sql,args})),'write')).map(result)}
 }
 const query=(s,...args)=>DB.prepare(s).bind(...args)
 const BUCKET={
  async list({cursor=''}={}){
   const {results}=await query('SELECT id,meta FROM photos WHERE id>? ORDER BY id LIMIT 101',cursor).all()
   const objects=results.slice(0,100).map(row=>({key:row.id,...JSON.parse(row.meta)}))
   return {objects,truncated:results.length>100,cursor:objects.at(-1)?.key}
  },
  async head(id){const row=await query('SELECT meta FROM photos WHERE id=?',id).first();return row&&JSON.parse(row.meta)},
  async get(id){const row=await query('SELECT photo,meta FROM photos WHERE id=?',id).first();return row&&{body:new Uint8Array(row.photo),...JSON.parse(row.meta)}},
  async put(id,body,meta){await query('INSERT OR REPLACE INTO photos VALUES(?,?,?)',id,await new Response(body).arrayBuffer(),JSON.stringify(meta)).run()},
  async delete(id){await query('DELETE FROM photos WHERE id=?',id).run()}
 }
 return {DB,BUCKET}
}
