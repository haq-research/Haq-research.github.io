import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './worker.mjs'

const origin = 'https://haq-research.github.io'
const limiter = {limit:async()=>({success:true})}
const env = {ORIGIN:origin,GITHUB_TOKEN:'test',TURNSTILE_SECRET:'test',POSTS:limiter,READS:limiter}
const input = {id:crypto.randomUUID(),author:'Sam',message:'Hello 👋',parent_id:null,token:'pass',is_author:true}
function send(data, config=env, site=origin) {
  return worker.fetch(new Request('https://example.org/api/comments/test',{
    headers:{Origin:site,'CF-Connecting-IP':'127.0.0.1','Content-Type':'application/json'},
    method:data?'POST':'GET',body:JSON.stringify(data)
  }),config)
}
test('guest writes, conflicting updates, replay, replies and readback',async t=>{
  let storage = {schema_version:1,post_id:'test',comments:[]}
  let writes = 0
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if (url.includes('siteverify')) return Response.json({success:options.body.get('response')==='pass',hostname:new URL(origin).hostname})
    assert.match(url,/\/database\/comments\/test.json/)
    if (options.method !== 'PUT') return Response.json({sha:String(writes),content:Buffer.from(JSON.stringify(storage)).toString('base64')})
    const update = JSON.parse(options.body)
    assert.equal(update.branch,'comments-data')
    assert.equal(update.sha,String(writes))
    if (++writes === 1) {
      storage.comments.push({...input,id:crypto.randomUUID(),message:'Concurrent'})
      return new Response(null,{status:409})
    }
    storage = JSON.parse(Buffer.from(update.content,'base64').toString())
    return Response.json({})
  })
  assert.equal((await send(input)).status,200)
  assert.equal((await send(input)).status,200)
  assert.equal(writes,2)
  assert.equal(storage.comments.length,2)
  assert.equal(storage.comments[1].is_author,false)
  assert.equal(storage.comments[1].message,input.message)
  const reply = {...input,id:crypto.randomUUID(),parent_id:input.id}
  assert.equal((await send(reply)).status,200)
  assert.equal((await send({...reply,id:crypto.randomUUID(),parent_id:reply.id})).status,400)
  assert.deepEqual(await (await send()).json(),storage)
  assert.equal((await send({...input,token:'bad'})).status,403)
})
test('reject invalid requests before GitHub',async()=>{
  assert.equal((await send(input,env,'https://example.com')).status,403)
  assert.equal((await send({...input,message:' '})).status,400)
  assert.equal((await send({...input,message:'x'.repeat(2001)})).status,400)
  assert.equal((await send({...input,token:''})).status,403)
  assert.equal((await send(input,{...env,POSTS:{limit:async()=>({success:false})}})).status,429)
})
