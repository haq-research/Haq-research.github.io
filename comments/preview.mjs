// Build a self-contained review page outside the published Hugo site.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir = mkdtempSync(join(tmpdir(),'haq-preview-'))
execFileSync('hugo',['--noBuildLock','-d',dir],{env:{...process.env,
  HUGO_PARAMS_COMMENTSAPI:'https://example.invalid',HUGO_PARAMS_TURNSTILESITEKEY:'preview'}})
const files = readdirSync(dir,{recursive:true})
const read = file => readFileSync(join(dir,file),'utf8')
const html = read(files.find(f=>f.startsWith('blogs/agents-dont') && f.endsWith('/index.html')))
const section = html.match(/<section id="discussion"[\s\S]*?<\/section>/)[0]
const css = [...html.matchAll(/<link [^>]*href="([^"]+\.css)"[^>]*>/g)]
  .map(m => read(new URL(m[1],'https://example.invalid').pathname)).join('\n').replace(/@import [^;]*;/g,'')
const js = read(files.find(f=>f.startsWith('js/comments.') && f.endsWith('.js')))
  .replace('document.head.append(script)','script.onload()')
const result = join(dir,'review.html')
writeFileSync(result,`<!doctype html><html lang="en" data-theme="light"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Discussion preview</title>
<style>${css}
body{max-width:760px;margin:auto;padding:24px;font-family:system-ui,sans-serif}
#mode{color:var(--primary);text-decoration:underline;float:right}</style>
<button id="mode" onclick="const d=document.documentElement.dataset;d.theme=d.theme==='dark'?'light':'dark'">Switch theme</button>
<small>Local preview · Refresh to reset</small>
${section}
<script>
const demo = [
 {id:'1',author:'Rahul Sharma',message:'What happens when a rule contradicts the model’s recommendation?',created_at:'2026-12-27'},
 {id:'2',parent_id:'1',author:'Abdul HaQ',is_author:true,message:'For a hard constraint, the rule wins. I would also log the disagreement for review.',created_at:'2026-12-28'},
 {id:'3',author:'Priya Menon',message:'We use a separate policy check before an agent can issue a refund.',created_at:'2026-12-29'}
]
window.turnstile={render(el,o){this.o=o;o.callback('demo');return 1},reset(){this.o.callback('demo')}}
window.fetch=async (_,options)=>{
 if(options.body)demo.push({...JSON.parse(options.body),created_at:new Date().toISOString()})
 return Response.json({comments:demo})
}
</script><script>${js}</script></html>`)
console.log(result)
