import {createClient} from '@libsql/client/web'
import {storage} from '../lib/storage.js'
import app from '../worker/index.js'
let bindings
export default {
 async fetch(request){
  const {TURSO_DATABASE_URL:url,TURSO_AUTH_TOKEN:authToken,COD,RESEND_KEY,FROM_EMAIL,MAIL_WRAP_KEY,BACKUP_PUBLIC_KEY}=process.env
  if(!url||!authToken)return new Response('Panchami Sarees is temporarily unavailable. Please try again later.',{status:503,headers:{'Cache-Control':'no-store'}})
  bindings??=storage(createClient({url,authToken}))
  const headers=new Headers(request.headers)
  headers.set('CF-Connecting-IP',headers.get('x-vercel-forwarded-for')?.split(',')[0]||'unknown')
  const response=await app.fetch(new Request(request,{headers}),{...bindings,COD,RESEND_KEY,FROM_EMAIL,MAIL_WRAP_KEY,BACKUP_PUBLIC_KEY})
  response.headers.set('Cache-Control','private, no-store')
  return response
 }
}
