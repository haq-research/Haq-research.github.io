import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
if (!process.argv[2]) throw Error('Pass the comments-data worktree path')
const dir = join(process.argv[2], 'database/comments')
mkdirSync(dir, {recursive:true})
const ids = new Set()
for (const file of readdirSync('content/posts',{recursive:true})) {
  if (!file.endsWith('.md') || file.endsWith('_index.md')) continue
  const header = readFileSync(join('content/posts', file),'utf8').split('---')[1]
  if (/^comments: false *$/m.test(header)) continue
  const id = header?.match(/^comment_id: ([a-z0-9-]+)$/m)?.[1]
  if (!id || ids.has(id)) throw Error('Missing or duplicate comment_id in '+file)
  ids.add(id)
  const path = join(dir,id+'.json')
  try {
    writeFileSync(path,JSON.stringify({schema_version:1,post_id:id,comments:[]},null,2)+'\n',{flag:'wx'})
  } catch(e) { if(e.code !== 'EEXIST') throw e }
}
