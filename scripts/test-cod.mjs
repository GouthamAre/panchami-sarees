import assert from 'node:assert/strict'
import vm from 'node:vm'
import app from '../worker/index.js'
process.env.DATA=':memory:'
delete process.env.ORIGIN
const {env:{DB,BUCKET}}=await import('../server.mjs')
const env={DB,BUCKET,COD:'yes'}
globalThis.fetch=()=>{throw Error('Network not allowed')}
const q=(s,...v)=>DB.prepare(s).bind(...v)
const call=(path,body,key)=>app.fetch(new Request('https://test.invalid'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(key?{'X-Key':key}:{})},body:body?JSON.stringify(body):undefined}),env)
async function ok(...args){let r=await call(...args),s=await r.text();assert.equal(r.status,200,s.slice(0,120));return JSON.parse(s)}
async function scripts(path,key){
 let s=await(await call(path,null,key)).text()
 assert.match(s,/<script>/)
 for(let m of s.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1])
 return s
}
let home=await scripts('/')
for(let x of ['name=accepted','checkoutId=crypto.randomUUID()','...data,checkoutId','href="/policies"'])assert(home.includes(x))
for (const route of ['/', '/saree/test']) {
 const storefront=await scripts(route)
 assert(storefront.match(/<header>[\s\S]*?<\/header>/)[0].includes('src="/img/Telugu"'))
 assert(storefront.match(/<footer[\s\S]*?<\/footer>/)[0].includes('src="/img/English"'))
 assert(!storefront.includes('brand.innerHTML='))
}
await scripts('/admin')
assert.equal((await call('/api/dashboard',{})).status,403)
q('INSERT INTO gmail_link(id,active,quota,seen) VALUES(1,?,?,?)','fixture',80,Date.now()).run()
let password=crypto.randomUUID()
async function login(reset=false){
 if(!reset){
  const before=q("SELECT COUNT(*) AS n FROM gmail_jobs").first().n
  const {session}=await ok('/admin-auth',{password})
  assert(session)
  assert.equal(q("SELECT COUNT(*) AS n FROM gmail_jobs").first().n,before)
  return session
 }
 let {challenge}=await ok('/admin-auth',{reset:true})
 let code=JSON.parse(q('SELECT data FROM gmail_jobs WHERE id=?',challenge).first().data).text.match(/\d{8}/)[0]
 let auth={challenge,password,code,reset:true}
 assert.equal((await call('/admin-auth',{...auth,code:code==='00000000'?'11111111':'00000000'})).status,403)
 let {session}=await ok('/admin-auth',auth)
 assert.equal((await call('/admin-auth',auth)).status,403)
 return session
}
assert.equal((await call('/admin-auth',{password})).status,403)
let key=await login(true)
{
 const html=await scripts('/api/login',key)
 assert(html.includes('id="rzForm"')&&html.includes('form.onsubmit=async event'))
 assert(!home.includes('id="rzForm"'))
 const path='/api/razorpay-test',body={id:'rzp_test_abcdefghi',secret:crypto.randomUUID(),action:'create'}
 assert.equal((await call(path,body)).status,403)
 assert.equal((await call(path,{...body,id:'rzp_live_abcdefghi'},key)).status,400)
 const original=globalThis.fetch
 const link='plink_123456789'
 let amount_paid=100
 globalThis.fetch=async(url,opts)=>{
  const create=opts.method==='POST'
  assert.equal(url,'https://api.razorpay.com/v1/payment_links'+(create?'':'/'+link))
  if(create)assert.equal(JSON.parse(opts.body).amount,100)
  return Response.json({description:'Panchami Sarees - Test only',id:link,amount:100,currency:'INR',amount_paid,short_url:'https://rzp.io/i/example',status:'paid'})
 }
 try{
  assert.deepEqual(await ok(path,body,key),{link,url:'https://rzp.io/i/example'})
  const verify={...body,link,action:'check'}
  assert.deepEqual(await ok(path,verify,key),{status:'paid'})
  amount_paid=1
  assert.equal((await call(path,verify,key)).status,400)
 }finally{globalThis.fetch=original}
}
assert((await scripts('/api/login',key)).includes('async function signOut'))
await ok('/admin-out',{},key)
assert.equal((await call('/api/dashboard',{},key)).status,403)
q("UPDATE gmail_link SET quota=0").run()
key=await login()
q("UPDATE gmail_link SET quota=80").run()
console.log('Admin sign-in, code replay, sign-out, client scripts passed')
for(let id of ['test','CHANDU']){
 await BUCKET.put(id,'demo',{customMetadata:{name:id,price:'1000'}})
 q('INSERT INTO inventory VALUES(?,?)',id,2).run()
}
assert.equal((await ok('/list')).length,1)
assert.equal((await ok('/api/catalogue',null,key)).length,2)
let d={method:'cod',cart:{test:1},name:'Test Shopper',address:'Example Street, Hyderabad',pin:'500001',state:'Telangana',phone:'9876543210',email:'test@example.invalid',total:1049,checkoutId:crypto.randomUUID(),accepted:'yes'}
const buy='/store/buy',stock=()=>q("SELECT qty FROM inventory WHERE id='test'").first().qty
{
 const adminPage=await scripts('/api/login',key)
 assert(adminPage.includes('id="start56"'))
 assert(adminPage.includes("el('rzTest').open)clearTest()}\n document.getElementById('start56')")||adminPage.includes("document.getElementById('start56').onclick"))
 for(const part of ['testOptions56();setPayment()', "if(['test','testqr'].includes(data.method)){await payTest56(data)",'id=testDone56','id=retry56'])assert(home.includes(part),part)
 const start='/api/test-start',create='/store/test-order',verify='/store/test-verify'
 const creds={id:'rzp_test_abcdefghi',secret:crypto.randomUUID()}
 assert.equal((await call(start,creds)).status,403)
 assert.equal((await call(start,{...creds,id:'rzp_live_abcdefgh'},key)).status,400)
 const {pass}=await ok(start,creds,key)
 const request={...d,method:'test',pass}
 assert.equal((await call(create,{...request,pass:''})).status,403)
 assert.equal((await call(create,{...request,total:1})).status,400)
 const count=()=>q('SELECT count(*) AS n FROM purchases').first().n
 const before=[stock(),count()],original=globalThis.fetch
 let status='authorized'
 globalThis.fetch=async(url,opts)=>{
  if(opts.method==='POST'){
   assert.equal(JSON.parse(opts.body).amount,104900)
   return Response.json({id:'order_123456',currency:'INR',amount:104900})
  }
  return Response.json({id:'pay_123456',order_id:'order_123456',currency:'INR',amount:104900,status})
 }
 try{
  const mockOrder=globalThis.fetch
  globalThis.fetch=async(url,opts)=>{
   assert.equal(url,'https://api.razorpay.com/v1/payments/qr_codes')
   const body=JSON.parse(opts.body)
   assert.equal(body.payment_amount,104900)
   return Response.json({...body,id:'qr_123456',status:'active',image_url:'https://rzp.io/i/mock'})
  }
  const preview=await ok(create,{...request,method:'testqr'})
  assert.equal(preview.qr,'qr_123456')
  assert.deepEqual([stock(),count()],before)
  globalThis.fetch=mockOrder
  const order=await ok(create,request)
  assert.equal(order.order,'order_123456')
  const {createHmac}=await import('node:crypto')
  const proof={pass,razorpay_order_id:order.order,razorpay_payment_id:'pay_123456',razorpay_signature:createHmac('sha256',creds.secret).update('order_123456|pay_123456').digest('hex')}
  assert.equal((await call(verify,proof)).status,400)
  status='captured'
  assert.equal((await call(verify,{...proof,razorpay_signature:'0'.repeat(64)})).status,400)
  assert.equal((await ok(verify,proof)).verified,true)
  assert.deepEqual([stock(),count()],before)
  q("UPDATE shop_settings SET value=json_set(value,'$.expires',0) WHERE key LIKE 'rz56:%'").run()
  assert.equal((await call(verify,proof)).status,403)
 }finally{globalThis.fetch=original}
}
for(const [pin,state] of [['110001','Delhi'],['560001','Karnataka'],['500072','Telangana'],['400001','Maharashtra'],['600001','Tamil Nadu']]){
 assert.equal((await (await call('/delivery/'+pin)).json()).state,state)
}
const shortAddress=await call(buy,{...d,address:'Hyd, Hyd',town:'Hyd'})
assert.equal(shortAddress.status,400)
assert.match(await shortAddress.text(),/house number/)
for(let v of [{method:'online'},{accepted:''},{phone:'0000000000'},{total:1},{pin:'110001'},{cart:{CHANDU:1}}])assert.equal((await call(buy,{...d,...v})).status,400)
let [a,b]=await Promise.all([ok(buy,d),ok(buy,d)])
assert.equal(a.id,b.id);assert.equal(stock(),1)
assert.equal((await call(buy,{...d,checkoutId:crypto.randomUUID()})).status,400)
assert.equal((await call(buy,{...d,name:'Other'})).status,400)
assert.equal(q("SELECT COUNT(*) n FROM gmail_jobs WHERE stage='Confirmed'").first().n,1)
const refreshed=await ok('/api/dashboard',{},key)
assert.equal(refreshed.orders.length,1)
assert.equal(refreshed.orders[0].id,a.id)
const notice=JSON.parse(q("SELECT data FROM gmail_jobs WHERE stage='Confirmed'").first().data)
assert(notice.text.includes('9000091299')&&notice.html.includes('9000091299'))
assert.equal(notice.html.split('#track=').length,2)
let pack={id:a.id,status:'Packed'}
assert.equal((await call('/api/update',pack,key)).status,400)
{
 const html=await scripts('/api/login',key)
 assert(html.includes('sender,domainSender,gmail,lastSeen,quota')&&html.includes('resendPanel.hidden=false')&&html.includes('orders@panchamisarees.com'))
 env.MAIL_WRAP_KEY=crypto.randomUUID().replaceAll('-','').slice(0,32)
 const sender='orders@panchamisarees.com',token='re_'+crypto.randomUUID()
 await ok('/api/mail-settings',{sender,token},key)
 const original=globalThis.fetch
 let payload
 globalThis.fetch=async(url,opts)=>{
  assert.equal(url,'https://api.resend.com/emails')
  assert.equal(opts.headers.Authorization,'Bearer '+token)
  payload=JSON.parse(opts.body)
  return Response.json({id:'test'})
 }
 try{
  await ok('/api/update',{...pack,phoneVerified:true},key)
  assert.equal(payload.from,'Panchami Sarees <'+sender+'>')
  assert.equal(payload.reply_to,'panchamisarees.hyd@gmail.com')
  assert(payload.text.includes('https://panchamisarees.com/#track='))
  assert.equal((await ok('/api/dashboard',{},key)).domainSender,sender)
 }finally{globalThis.fetch=original;await ok('/api/mail-settings',{remove:true},key)}
}
let cancel={id:a.id,status:'Cancelled'}
await ok('/api/update',cancel,key)
assert.equal((await call('/api/update',cancel,key)).status,400)
assert.equal(stock(),2)
assert.equal((await ok('/store/track',{id:a.id})).status,'Cancelled')
console.log('Catalogue, COD validation, concurrent duplicate, email queue, phone check, packing, cancellation and restock passed')
q("UPDATE inventory SET qty=1").run()
let results=await Promise.all(['One','Two'].map(name=>call(buy,{...d,name,checkoutId:crypto.randomUUID()})))
assert.deepEqual(results.map(x=>x.status).sort(),[200,400])
assert.equal(stock(),0)
q('UPDATE shop_sessions SET expires=0').run()
assert.equal((await call('/api/dashboard',{},key)).status,403)
console.log('Last piece contention and expired session passed')
q('UPDATE inventory SET qty=15').run()
const other={...d,phone:'9876543201',checkoutId:crypto.randomUUID(),cart:{test:11},total:11049}
assert.equal((await call(buy,other)).status,400)
assert.equal(stock(),15)
q("INSERT INTO discounts VALUES ('SAVE',10)").run()
const discounted={...other,code:'SAVE',total:9949}
assert.deepEqual(await ok('/store/quote',discounted),{total:9949,pct:10,deliveryFee:49})
const discountedOrder=await ok(buy,discounted)
assert.equal(stock(),4)
const oldPassword=password
password=crypto.randomUUID()
q('DELETE FROM shop_limits').run()
const oldKey=await loginWithOld()
async function loginWithOld(){return (await ok('/admin-auth',{password:oldPassword})).session}
key=await login(true)
assert.equal((await call('/api/dashboard',{},oldKey)).status,403)
assert.equal((await call('/admin-auth',{password:oldPassword})).status,403)
key=await login()
await ok('/api/update',{id:discountedOrder.id,status:'Cancelled'},key)
assert.equal(stock(),15)
assert.equal((await call(buy,discounted)).status,400)
assert.equal((await call('/admin-auth',{password:'incorrect passphrase'})).status,403)
const attempts=[]
for(let i=0;i<13;i++)attempts.push((await call('/admin-auth',{password:'short'})).status)
assert(attempts.includes(429))
console.log('COD ceiling, coupon, password reset, cancellation before packing and sign-in limits passed')

assert(home.includes('Delivery · ₹49')&&home.includes('<span>₹49</span>')&&!home.includes('Delivery included'))
assert.equal(a.amount,104900)
assert.equal(discountedOrder.amount,994900)
assert(home.includes('సంప్రదాయంలో ఒదిగిన స్త్రీ సౌందర్యం')&&!home.includes('The art of six yards'))
for(const link of ['tel:+919000091299','https://www.google.com/maps/place/Panchami+saree%E2%80%99s/data=!4m2!3m1!1s0x3bcb93811ba9e2df:0xe0fcd7781a5c7303!18m1!1e1','mailto:panchamisarees.hyd@gmail.com'])assert(home.includes('href="'+link+'"'))
assert(home.includes('id="storeContact"')&&home.includes('class="toTop"'))
assert(home.includes('<small lang=te>పంచమి చీరలు</small><h1 lang=te aria-label="సంప్రదాయంలో ఒదిగిన స్త్రీ సౌందర్యం">'))
assert(!home.includes('హైదరాబాద్'))
assert.match(home,/<div class=ribbon><span>Hyderabad, India<\/span>.*<span>Panchami Sarees<\/span><\/div>/)

assert(home.includes('id="wishTop"')&&home.includes('rapidHeartTap()'))
assert(home.includes('id="zoomLevel"')&&home.includes('function scalePhoto'))
assert(home.includes('</section><section id="storeContact"'))

{
 assert(home.includes('onclick="goHome()">Home'))
 assert(home.includes('id="wishHome" onclick="goHome()"'))
 assert(home.includes("window.addEventListener('popstate',restoreShopView)"))
 let time=0,logo,top=false
 const location=new URL('https://example.org/')
 const ctx={location,saved:false,likes:['silk'],wishButton:{},performance:{now:()=>time},
 history:{pushState:(_,__,url)=>location.href=new URL(url,location),replaceState:(_,__,url)=>location.href=new URL(url,location)},
 document:{getElementById:()=>({focus(){},addEventListener:(_,fn)=>logo=fn})},
 window:{scrollTo:()=>top=true},requestAnimationFrame:fn=>fn(),detail:{open:false},
 routeProduct(){ctx.detail.open=false},collection:{scrollIntoView:()=>top=false},
 resetShop(){},toggleRefine(){},render(){},stockOnly:{}}
 vm.runInNewContext(home.slice(home.indexOf('let lastWishAction='),home.indexOf('function showRecent()')),ctx)
 const check=active=>{
  assert.equal(ctx.saved,active)
  assert.equal(location.hash,active?'#wishlist':'')
  assert.equal(top,!active)
  assert.deepEqual(ctx.likes,['silk'])
 }
 ctx.wishButton.onclick();ctx.wishButton.onclick();check(true)
 time+=600;ctx.wishButton.onclick();check(false)
 time+=600;ctx.wishButton.onclick();check(true)
 location.hash='';ctx.restoreShopView();check(false)
 location.hash='wishlist';ctx.restoreShopView();check(true)
 ctx.detail.open=true;ctx.restoreShopView();check(true)
 logo({preventDefault(){}});check(false)
 ctx.restoreShopView();check(false)
 location.hash='wishlist';ctx.restoreShopView();ctx.goHome();check(false)
}
