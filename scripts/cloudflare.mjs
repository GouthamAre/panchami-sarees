import fs from 'node:fs'
const src=fs.readFileSync('worker/index.js','utf8')
const line=src.slice(0,src.indexOf('\n'))
const assets=[...line.matchAll(/"([\w-]+)":\s*"([A-Za-z0-9+/=]+)"/g)]
if(assets.length!==7)throw Error('Check embedded assets')
fs.mkdirSync('dist/cloudflare/assets/img',{recursive:true})
for(const [,name,bytes] of assets){
 const ext=['English','Telugu'].includes(name)?'png':'jpg'
 fs.writeFileSync('dist/cloudflare/assets/img/'+name+'.'+ext,Buffer.from(bytes,'base64'))
}
const images=Object.fromEntries(assets.map(([,name])=>[name,['English','Telugu'].includes(name)?'png':'jpg']))
const code=src.slice(line.length).replace(/^if\(Object.hasOwn\(images,k\)\).*$/m,"if(Object.hasOwn(images,k))return env.ASSETS.fetch(new URL('/img/'+k+'.'+images[k],r.url))")
if(!code.includes('env.ASSETS.fetch'))throw Error('Check image route')
fs.writeFileSync('dist/cloudflare/app.js','const images='+JSON.stringify(images)+code)
fs.copyFileSync('worker/entry.template','dist/cloudflare/index.js')
