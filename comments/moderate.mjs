// Run against a clean, up-to-date comments-data worktree. Review and push via Git.
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
const [dir,post,action,id,text] = process.argv.slice(2)
if (!dir || !post || !/^[a-z0-9-]+$/.test(post) || !['reply','remove'].includes(action))
  throw Error('Usage: node comments/moderate.mjs WORKTREE POST reply|remove COMMENT_ID [TEXT]')
const git = (...args) => execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim()
if (git('branch','--show-current') !== 'comments-data' || git('status','--porcelain')) throw Error('Expected clean comments-data branch')
const path = join(dir,'database/comments',post+'.json')
const data = JSON.parse(readFileSync(path,'utf8'))
const target = data.comments.find(c=>c.id===id)
if (!target) throw Error('Unknown comment')
if (action === 'reply') {
  if (!text?.trim() || text.trim().length>2000) throw Error('Expected 1–2000 characters')
  data.comments.push({id:crypto.randomUUID(),parent_id:target.parent_id || id,author:'Abdul HaQ',
    message:text.trim(),created_at:new Date().toISOString(),updated_at:null,is_author:true})
} else if (data.comments.some(c=>c.parent_id===id)) {
  Object.assign(target,{author:'Removed',message:'[Comment removed]',is_author:false,updated_at:new Date().toISOString()})
} else {
  data.comments = data.comments.filter(c=>c.id!==id)
}
writeFileSync(path,JSON.stringify(data,null,2)+'\n')
