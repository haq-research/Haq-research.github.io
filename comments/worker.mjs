const branch = 'comments-data'
const base = 'https://api.github.com/repos/haq-research/Haq-research.github.io/contents/database/comments/'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const validId = value => typeof value === 'string' && uuid.test(value)
const clean = value => typeof value === 'string' ? value.trim() : ''

function encode(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data,null,2)+'\n')
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

async function body(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request.body) {
    size += chunk.length
    if (size > 20000) throw Error()
    chunks.push(chunk)
  }
  return JSON.parse(await new Blob(chunks).text())
}

export default {
  async fetch(request, env) {
    const headers = {
      'Access-Control-Allow-Origin': env.ORIGIN,
      'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type',
      'Cache-Control':'no-store'
    }
    const fail = (status,error) => Response.json({error},{status,headers})
    const ok = data => Response.json(data,{headers})
    const post = new URL(request.url).pathname.match(/^\/api\/comments\/([a-z0-9-]{1,100})$/)?.[1]
    if (!post) return fail(404,'Unknown article.')
    if (request.headers.get('Origin') !== env.ORIGIN) return fail(403,'Invalid origin.')
    if (request.method === 'OPTIONS') return new Response(null,{headers,status:204})
    const writing = request.method === 'POST'
    if (!writing && request.method !== 'GET') return fail(405,'Unsupported method.')
    const ip = request.headers.get('CF-Connecting-IP')
    try {
      if (!env.GITHUB_TOKEN || !ip) return fail(503,'Comments are unavailable.')
      const limiter = writing ? env.POSTS : env.READS
      if (!(await limiter.limit({key:ip})).success) return fail(429,'Please wait a minute before retrying.')
      let comment
      if (writing) {
        if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return fail(415,'Expected JSON.')
        const input = await body(request).catch(() => null)
        const author = clean(input?.author), message = clean(input?.message)
        if (!author || author.length > 60 || /[\x00-\x1f\u202a-\u202e]/.test(author) ||
            !message || message.length > 2000 || !validId(input.id) ||
            !(input.parent_id === null || validId(input.parent_id))) return fail(400,'Check your name, message and reply.')
        if (!env.TURNSTILE_SECRET || !clean(input.token) || input.token.length > 2048) return fail(403,'Verification required.')
        const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
          method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:input.token,remoteip:ip})
        })
        const check = await verification.json()
        if (!verification.ok || !check.success || check.hostname !== new URL(env.ORIGIN).hostname)
          return fail(403,'Verification failed. Please retry.')
        comment = {id:input.id,parent_id:input.parent_id,author,message,
          created_at:new Date().toISOString(),updated_at:null,is_author:false}
      }
      const url = base + post + '.json'
      const auth = {Authorization:'Bearer '+env.GITHUB_TOKEN,'User-Agent':'haq-discussions','Content-Type':'application/json'}
      for (let attempt=0; attempt<4; attempt++) {
        const result = await fetch(url+'?ref='+branch,{headers:auth,cache:'no-store'})
        if (result.status === 404) return fail(404,'Discussion unavailable for this article.')
        if (!result.ok) throw Error()
        const file = await result.json()
        const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))))
        if (data.post_id !== post || data.schema_version !== 1 || !Array.isArray(data.comments)) throw Error()
        if (!writing) return ok(data)
        const existing = data.comments.find(c => c.id === comment.id)
        if (existing) {
          if (['author','message','parent_id'].every(key => existing[key] === comment[key])) return ok(data)
          return fail(409,'Please edit your comment and retry.')
        }
        if (comment.parent_id && !data.comments.some(c => c.id === comment.parent_id && !c.parent_id))
          return fail(400,'That discussion is unavailable. Reload and try again.')
        data.comments.push(comment)
        const content = encode(data)
        if (content.length > 1300000) return fail(507,'This discussion is full.')
        const update = await fetch(url,{method:'PUT',headers:auth,body:JSON.stringify({
          branch,sha:file.sha,content,message:'Add comment on '+post
        })})
        if (update.ok) return ok(data)
        if (update.status !== 409 && update.status !== 422) throw Error()
      }
      return fail(409,'Discussion is busy. Please retry.')
    } catch {
      return fail(503,'Comments are temporarily unavailable. Please retry.')
    }
  }
}
